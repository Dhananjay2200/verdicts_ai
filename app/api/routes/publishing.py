"""
Publishing, Cache Telemetry, and Stats API Routes.
Zero-DB-session async fast-path on RAM cache hits for 1M+ concurrent readers.
"""

import json
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database.session import get_db, SessionLocal
from app.database.models import VerdictArticle
from app.api.routes.auth import require_admin
from app.services.cache_service import cache_service
from app.utils.logging import logger

router = APIRouter(prefix="/publishing", tags=["Publishing"])


class UpdateStatusRequest(BaseModel):
    article_id: int
    status: str  # "PUBLISHED", "IN_REVIEW", "DRAFT"


def _cache_headers(etag: str, is_gzip: bool = False) -> dict:
    headers = {
        "Cache-Control": "public, max-age=0, s-maxage=120, stale-while-revalidate=600, must-revalidate",
        "ETag": etag,
        "Vary": "Accept-Encoding",
        "X-Cache-Engine": "VerdictsAI-HighConcurrency-MemoryCache",
    }
    if is_gzip:
        headers["Content-Encoding"] = "gzip"
    return headers


from datetime import datetime


@router.post("/articles/{article_id}/image")
async def replace_image(article_id: int, _admin: dict = Depends(require_admin)):
    from app.graph.nodes import image_node
    from app.services.image_identity import reserve_image

    with SessionLocal() as db:
        row = db.get(VerdictArticle, article_id)
        if not row:
            raise HTTPException(404, "Article not found.")
        previous = row.primary_image_url
        state = {"topic": {"name":row.title, "category":row.category, "court_name":row.court,
                           "country":row.country, "region":row.region, "jurisdiction":row.jurisdiction},
                 "article": {"title":row.title, "summary":row.summary}}
    image = (await image_node(state)).get("image") or {}
    with SessionLocal() as db:
        image = reserve_image(db, {**image, "image_url":image.get("url")})
        if not image:
            raise HTTPException(409, "No new image found. The existing image was kept.")
        values = {"primary_image_url":image["image_url"], "image_caption":image.get("caption", ""),
                  "image_attribution":image.get("attribution", ""), "image_hash":image.get("image_hash")}
        changed = db.query(VerdictArticle).filter_by(id=article_id, primary_image_url=previous).update(values)
        if not changed:
            raise HTTPException(409, "Article changed. Refresh before trying again.")
        db.commit()
    cache_service.invalidate()
    return values


@router.get("/articles/pinned")
def get_pinned_article(_admin: dict = Depends(require_admin)):
    from app.database.models import SystemSetting
    with SessionLocal() as db:
        pin = db.query(SystemSetting).filter_by(key="desk_hero").first()
        val = (pin.value or "").strip() if pin else ""
        return {"id": int(val) if val.isdigit() else None}


@router.post("/articles/{article_id}/pin")
def pin_article(article_id: int, _admin: dict = Depends(require_admin)):
    from app.database.models import SystemSetting
    with SessionLocal() as db:
        if not db.query(VerdictArticle.id).filter_by(id=article_id, status="PUBLISHED").first():
            raise HTTPException(409, "Publish this article before pinning it.")
        pin = db.query(SystemSetting).filter_by(key="desk_hero").first()
        if pin is None:
            pin = SystemSetting(key="desk_hero", value="")
            db.add(pin)
        pinned = pin.value != str(article_id)
        pin.value = str(article_id) if pinned else ""
        db.commit()
    cache_service.invalidate()
    return {"pinned": pinned}


@router.post("/update-status")
def update_article_status(
    req: UpdateStatusRequest,
    db: Session = Depends(get_db),
    _admin: dict = Depends(require_admin),
):
    article = db.query(VerdictArticle).filter(VerdictArticle.id == req.article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found.")
    if req.status == "PUBLISHED" and article.status != "PUBLISHED":
        article.published_at = datetime.utcnow()
    article.status = req.status
    db.commit()
    cache_service.invalidate()
    return {"status": "success", "article_id": article.id, "new_status": article.status}


@router.post("/articles/{article_id}/toggle-status")
def toggle_article_status(
    article_id: int,
    db: Session = Depends(get_db),
    _admin: dict = Depends(require_admin),
):
    article = db.query(VerdictArticle).filter(VerdictArticle.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found.")
    if article.status != "PUBLISHED":
        article.published_at = datetime.utcnow()
    article.status = "IN_REVIEW" if article.status == "PUBLISHED" else "PUBLISHED"
    db.commit()
    cache_service.invalidate()
    return {"status": "success", "article_id": article.id, "new_status": article.status}


@router.delete("/articles/{article_id}")
def delete_article(
    article_id: int,
    db: Session = Depends(get_db),
    _admin: dict = Depends(require_admin),
):
    article = db.query(VerdictArticle).filter(VerdictArticle.id == article_id).first()
    if not article:
        raise HTTPException(status_code=404, detail="Article not found.")
    db.delete(article)
    db.commit()
    cache_service.invalidate()
    logger.info(f"Deleted Article ID {article_id}")
    return {"status": "success", "deleted_id": article_id}


@router.post("/batch-publish")
def batch_publish_in_review(
    db: Session = Depends(get_db),
    _admin: dict = Depends(require_admin),
):
    updated = db.query(VerdictArticle).filter(VerdictArticle.status == "IN_REVIEW").update(
        {"status": "PUBLISHED", "published_at": datetime.utcnow()}
    )
    db.commit()
    cache_service.invalidate()
    return {"status": "success", "published_count": updated}


@router.get("/stats")
async def get_publishing_stats(request: Request):
    """Returns dashboard statistics with zero-DB RAM caching, single-flight load, and ETag 304."""
    cache_key = "stats:system"
    accept_enc = request.headers.get("accept-encoding", "")
    payload_bytes, etag, is_gzip = cache_service.get_response_bytes(cache_key, accept_enc)
    if payload_bytes is None:
        def _load_stats():
            db = SessionLocal()
            try:
                total_articles = db.query(func.count(VerdictArticle.id)).scalar() or 0
                published = db.query(func.count(VerdictArticle.id)).filter(VerdictArticle.status == "PUBLISHED").scalar() or 0
                in_review = db.query(func.count(VerdictArticle.id)).filter(VerdictArticle.status == "IN_REVIEW").scalar() or 0
                verdicts = db.query(func.count(VerdictArticle.id)).filter(VerdictArticle.article_type == "VERDICT_BRIEF").scalar() or 0
                news = db.query(func.count(VerdictArticle.id)).filter(VerdictArticle.article_type == "LEGAL_NEWS").scalar() or 0
                avg_val = db.query(func.avg(VerdictArticle.score)).scalar()
                avg_score = round(float(avg_val), 2) if avg_val is not None else 9.0

                return {
                    "total_articles": total_articles,
                    "published": published,
                    "in_review": in_review,
                    "verdicts_count": verdicts,
                    "legal_news_count": news,
                    "average_score": avg_score,
                }
            finally:
                db.close()

        payload_bytes, etag, is_gzip = await run_in_threadpool(
            cache_service.get_or_load_response, cache_key, _load_stats, accept_enc
        )

    if_none_match = request.headers.get("if-none-match")
    if if_none_match and etag and if_none_match.strip() == etag:
        return Response(
            status_code=304,
            headers=_cache_headers(etag),
        )

    return Response(
        content=payload_bytes,
        media_type="application/json",
        headers=_cache_headers(etag, is_gzip=is_gzip),
    )


@router.get("/cache/stats")
def get_cache_telemetry():
    """Returns live in-memory cache metrics: hit ratio, requests count, and cached entries."""
    return cache_service.get_stats()


@router.post("/cache/flush")
def flush_cache(_admin: dict = Depends(require_admin)):
    """Manually invalidates the high-concurrency memory cache."""
    cache_service.invalidate()
    return {"message": "Memory cache successfully flushed.", "stats": cache_service.get_stats()}
