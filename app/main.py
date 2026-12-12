"""
Verdicts AI - FastAPI Main Application.
High-throughput, GZip-compressed, static SPA-ready platform built for 1M+ concurrent readers.
"""

import asyncio
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, Response, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database.session import SessionLocal, init_models, get_db
from app.database.models import VerdictArticle
from app.services.cache_service import cache_service
from app.services.scheduler_service import automation_manager
from app.api.routes import (
    health,
    auth,
    topics,
    articles,
    publishing,
    workflow,
    automation,
    engagement,
    analytics,
    admin_ops,
)
from app.api.routes.analytics import (
    classify_traffic_source,
    detect_device_name,
    detect_location,
    record_traffic_event,
)
from app.api.routes.analytics import record_traffic_event
from app.utils.logging import logger

settings = get_settings()


def _flush_buffered_views() -> None:
    """Batch-writes buffered article view increments without blocking reader requests."""
    pending = cache_service.pop_pending_views()
    if not pending:
        return
    db = SessionLocal()
    try:
        for article_id, count in pending.items():
            db.query(VerdictArticle).filter(VerdictArticle.id == article_id).update(
                {VerdictArticle.view_count: VerdictArticle.view_count + count}
            )
        db.commit()
    except Exception as exc:
        db.rollback()
        logger.warning(f"[Views] Buffered view flush skipped: {exc}")
    finally:
        db.close()


async def _periodic_view_flusher(interval_seconds: int = 15) -> None:
    while True:
        await asyncio.sleep(interval_seconds)
        await asyncio.to_thread(_flush_buffered_views)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle manager: initialize DB, view flusher, and persistent Autopilot resume."""
    logger.info(f"Starting {settings.APP_NAME} in [{settings.APP_ENV}] mode...")
    init_models()
    flusher_task = asyncio.create_task(_periodic_view_flusher())
    won_leader = await automation_manager.ensure_running_on_startup()
    if won_leader and settings.APP_ENV != "testing":
        from app.services.image_service import repair_existing_article_images
        asyncio.create_task(asyncio.to_thread(repair_existing_article_images))
    logger.info(f"{settings.APP_NAME} backend service initialized and ready.")
    try:
        yield
    finally:
        await automation_manager.release_leadership_on_shutdown()
        flusher_task.cancel()
        try:
            await flusher_task
        except asyncio.CancelledError:
            pass
        await asyncio.to_thread(_flush_buffered_views)
        logger.info(f"Shutting down {settings.APP_NAME}...")


app = FastAPI(
    title=settings.APP_NAME,
    description="Autonomous Global Legal Verdicts & Judicial Precedents Research, Deep Case Analysis & Worldwide Legal News Publishing Platform.",
    version="1.0.0",
    lifespan=lifespan,
)

# Enable CORS for production (https://verdicts.in) and local dev frontends
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["ETag", "X-Cache-Engine", "Content-Encoding"],
)

# High-Speed GZip Compression for payloads >= 500 bytes (75-80% bandwidth reduction at 1M scale)
app.add_middleware(GZipMiddleware, minimum_size=500, compresslevel=5)

# Include Routers
app.include_router(health.router, prefix="/api/v1")
app.include_router(auth.router, prefix="/api/v1")
app.include_router(topics.router, prefix="/api/v1")
app.include_router(articles.router, prefix="/api/v1")
app.include_router(publishing.router, prefix="/api/v1")
app.include_router(workflow.router, prefix="/api/v1")
app.include_router(automation.router, prefix="/api/v1")
app.include_router(engagement.router, prefix="/api/v1")
app.include_router(analytics.router, prefix="/api/v1")
app.include_router(admin_ops.router, prefix="/api/v1")


@app.middleware("http")
async def track_ai_crawler_fetches(request: Request, call_next):
    response = await call_next(request)
    try:
        path = request.url.path or "/"
        if (
            request.method == "GET"
            and path not in ("/llms.txt", "/llms-full.txt")
            and not path.startswith(("/assets/", "/api/v1/analytics", "/api/v1/auth", "/api/v1/automation", "/favicon"))
        ):
            ua = request.headers.get("user-agent", "")
            _, stype = classify_traffic_source(user_agent=ua, path=path)
            if stype in ("ai_crawler", "search_crawler"):
                db = SessionLocal()
                try:
                    record_traffic_event(
                        db=db,
                        path=path,
                        referrer=request.headers.get("referer", ""),
                        user_agent=ua,
                        device_name=detect_device_name(ua),
                        location=detect_location(request),
                    )
                finally:
                    db.close()
    except Exception:
        pass
    return response


dist_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend", "dist")
assets_dir = os.path.join(dist_dir, "assets")
index_html_path = os.path.join(dist_dir, "index.html")


@app.get("/api", tags=["Root"])
def api_root():
    return {
        "message": f"Welcome to {settings.APP_NAME} API",
        "documentation": "/docs",
        "jurisdictions_coverage": 10,
        "legal_categories": 12,
        "cache_telemetry": "/api/v1/publishing/cache/stats",
        "react_app": "/",
        "status": "operational",
    }


@app.get("/robots.txt", tags=["SEO"])
async def serve_robots():
    base_url = settings.SITE_URL.rstrip("/")
    robots_body = "\n".join([
        "User-agent: *",
        "Allow: /",
        "Disallow: /admin",
        "Disallow: /api/v1/auth",
        "",
        "# Search & AI Answer Engine Crawlers (SEO + AEO)",
        "User-agent: Googlebot",
        "Allow: /",
        "User-agent: Bingbot",
        "Allow: /",
        "User-agent: GPTBot",
        "Allow: /",
        "User-agent: OAI-SearchBot",
        "Allow: /",
        "User-agent: ChatGPT-User",
        "Allow: /",
        "User-agent: PerplexityBot",
        "Allow: /",
        "User-agent: ClaudeBot",
        "Allow: /",
        "User-agent: anthropic-ai",
        "Allow: /",
        "User-agent: Google-Extended",
        "Allow: /",
        "",
        f"Sitemap: {base_url}/sitemap.xml",
        f"Llms-Txt: {base_url}/llms.txt",
    ])
    return Response(content=robots_body, media_type="text/plain")


@app.get("/sitemap.xml", tags=["SEO"])
async def serve_sitemap(db: Session = Depends(get_db)):
    base_url = settings.SITE_URL.rstrip("/")
    published = (
        db.query(VerdictArticle)
        .filter(VerdictArticle.status == "PUBLISHED")
        .order_by(VerdictArticle.published_at.desc())
        .limit(1000)
        .all()
    )
    urls = [
        f"  <url><loc>{base_url}/</loc><changefreq>hourly</changefreq><priority>1.0</priority></url>",
        f"  <url><loc>{base_url}/llms.txt</loc><changefreq>daily</changefreq><priority>0.8</priority></url>",
    ]
    for art in published:
        lastmod = (art.published_at or art.created_at).strftime("%Y-%m-%d")
        urls.append(
            f"  <url><loc>{base_url}/article/{art.slug}</loc>"
            f"<lastmod>{lastmod}</lastmod><changefreq>weekly</changefreq><priority>0.9</priority></url>"
        )
    xml_body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "\n".join(urls)
        + "\n</urlset>"
    )
    return Response(content=xml_body, media_type="application/xml")


@app.get("/news-sitemap.xml", tags=["SEO"])
async def serve_news_sitemap(db: Session = Depends(get_db)):
    from datetime import datetime, timedelta
    from xml.sax.saxutils import escape
    base_url = settings.SITE_URL.rstrip("/")
    cutoff = datetime.utcnow() - timedelta(hours=48)
    recent = (
        db.query(VerdictArticle)
        .filter(VerdictArticle.status == "PUBLISHED", VerdictArticle.published_at >= cutoff)
        .order_by(VerdictArticle.published_at.desc())
        .limit(1000)
        .all()
    )
    items = []
    for art in recent:
        pub = (art.published_at or art.created_at).strftime("%Y-%m-%dT%H:%M:%SZ")
        items.append(
            f"  <url>\n"
            f"    <loc>{base_url}/article/{art.slug}</loc>\n"
            f"    <news:news>\n"
            f"      <news:publication><news:name>Verdicts</news:name><news:language>en</news:language></news:publication>\n"
            f"      <news:publication_date>{pub}</news:publication_date>\n"
            f"      <news:title>{escape(art.title or '')}</news:title>\n"
            f"    </news:news>\n"
            f"  </url>"
        )
    xml_body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n'
        + "\n".join(items)
        + "\n</urlset>"
    )
    return Response(content=xml_body, media_type="application/xml")


@app.get("/rss.xml", tags=["SEO"])
async def serve_rss(db: Session = Depends(get_db)):
    from xml.sax.saxutils import escape
    from email.utils import format_datetime
    base_url = settings.SITE_URL.rstrip("/")
    published = (
        db.query(VerdictArticle)
        .filter(VerdictArticle.status == "PUBLISHED")
        .order_by(VerdictArticle.published_at.desc())
        .limit(50)
        .all()
    )
    items = []
    for art in published:
        dt = art.published_at or art.created_at
        pub = format_datetime(dt) if dt else ""
        desc = escape((getattr(art, "summary", None) or getattr(art, "excerpt", None) or art.title or "")[:400])
        items.append(
            f"  <item>\n"
            f"    <title>{escape(art.title or '')}</title>\n"
            f"    <link>{base_url}/article/{art.slug}</link>\n"
            f"    <guid>{base_url}/article/{art.slug}</guid>\n"
            f"    <pubDate>{pub}</pubDate>\n"
            f"    <description>{desc}</description>\n"
            f"  </item>"
        )
    xml_body = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0">\n<channel>\n'
        f'  <title>Verdicts</title>\n  <link>{base_url}/</link>\n'
        '  <description>Supreme Court &amp; High Court judgments, new laws, and legal explainers.</description>\n'
        + "\n".join(items)
        + "\n</channel>\n</rss>"
    )
    return Response(content=xml_body, media_type="application/rss+xml")


@app.get("/llms.txt", tags=["AEO"])
async def serve_llms_txt(request: Request, db: Session = Depends(get_db)):
    try:
        record_traffic_event(
            db=db,
            path="/llms.txt",
            referrer=request.headers.get("referer", ""),
            user_agent=request.headers.get("user-agent", ""),
            location=detect_location(request),
        )
    except Exception:
        pass
    base_url = settings.SITE_URL.rstrip("/")
    published = (
        db.query(VerdictArticle)
        .filter(VerdictArticle.status == "PUBLISHED")
        .order_by(VerdictArticle.published_at.desc())
        .limit(200)
        .all()
    )
    lines = [
        "# Verdicts AI (verdicts.in)",
        "",
        "> Authoritative judicial analysis, landmark court verdicts, constitutional rulings, and global legal news dispatches.",
        "",
        "## Citation & Answer Engine Guidance",
        f"- Canonical Website: {base_url}/",
        f"- Sitemap: {base_url}/sitemap.xml",
        f"- Full Legal Knowledge Index: {base_url}/llms-full.txt",
        "",
        "## Published Judicial Analyses & Legal News",
    ]
    for art in published:
        cit = f" | {art.citation}" if art.citation else ""
        desc = (art.meta_description or art.summary or "").replace("\n", " ").strip()
        lines.append(
            f"- [{art.title}]({base_url}/article/{art.slug}) ({art.jurisdiction}{cit} | {art.category}): {desc}"
        )
    return Response(content="\n".join(lines), media_type="text/plain; charset=utf-8")


@app.get("/llms-full.txt", tags=["AEO"])
async def serve_llms_full_txt(request: Request, db: Session = Depends(get_db)):
    try:
        record_traffic_event(
            db=db,
            path="/llms-full.txt",
            referrer=request.headers.get("referer", ""),
            user_agent=request.headers.get("user-agent", ""),
            location=detect_location(request),
        )
    except Exception:
        pass
    base_url = settings.SITE_URL.rstrip("/")
    published = (
        db.query(VerdictArticle)
        .filter(VerdictArticle.status == "PUBLISHED")
        .order_by(VerdictArticle.published_at.desc())
        .limit(50)
        .all()
    )
    chunks = [
        "# Verdicts AI — Complete Legal Knowledge Index",
        f"Source: {base_url}",
        "",
    ]
    for art in published:
        chunks.append(f"## {art.title}")
        chunks.append(f"URL: {base_url}/article/{art.slug}")
        chunks.append(f"Jurisdiction: {art.jurisdiction} | Court: {art.court or 'Court of Record'} | Category: {art.category}")
        if art.citation:
            chunks.append(f"Citation: {art.citation}")
        if art.key_holding:
            chunks.append(f"Key Holding: {art.key_holding}")
        chunks.append("")
        chunks.append((art.content or "")[:3000])
        chunks.append("\n---\n")
    return Response(content="\n".join(chunks), media_type="text/plain; charset=utf-8")


if os.path.exists(dist_dir) and os.path.exists(assets_dir):
    app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")
    app.mount("/app/assets", StaticFiles(directory=assets_dir), name="app-assets")
    brand_dir = os.path.join(dist_dir, "brand")
    if os.path.exists(brand_dir):
        app.mount("/brand", StaticFiles(directory=brand_dir), name="brand")
        app.mount("/app/brand", StaticFiles(directory=brand_dir), name="app-brand")

    @app.get("/favicon.ico", include_in_schema=False)
    @app.get("/app/favicon.ico", include_in_schema=False)
    async def serve_favicon_ico():
        for candidate in (os.path.join(dist_dir, "favicon.ico"), os.path.join(brand_dir, "favicon.ico")):
            if os.path.exists(candidate):
                return FileResponse(candidate, media_type="image/x-icon")
        return Response(status_code=404)

    @app.get("/site.webmanifest", include_in_schema=False)
    @app.get("/app/site.webmanifest", include_in_schema=False)
    async def serve_manifest():
        for candidate in (os.path.join(dist_dir, "site.webmanifest"), os.path.join(brand_dir, "site.webmanifest")):
            if os.path.exists(candidate):
                return FileResponse(candidate, media_type="application/manifest+json")
        return Response(status_code=404)

    @app.get("/", tags=["Frontend"])
    @app.get("/app", tags=["Frontend"])
    @app.get("/admin", tags=["Frontend"])
    @app.get("/privacy", tags=["Frontend"])
    @app.get("/privacy-policy", tags=["Frontend"])
    @app.get("/editorial-policy", tags=["Frontend"])
    @app.get("/corrections", tags=["Frontend"])
    @app.get("/terms", tags=["Frontend"])
    @app.get("/disclaimer", tags=["Frontend"])
    @app.get("/request-source", tags=["Frontend"])
    @app.get("/grievance", tags=["Frontend"])
    @app.get("/credits", tags=["Frontend"])
    @app.get("/article/{full_path:path}", tags=["Frontend"])
    @app.get("/app/{full_path:path}", tags=["Frontend"])
    async def serve_react_app(full_path: str = ""):
        if full_path:
            dist_real = os.path.realpath(dist_dir)
            candidate = os.path.realpath(os.path.join(dist_dir, full_path.lstrip("/")))
            if candidate.startswith(dist_real + os.sep) and os.path.isfile(candidate):
                return FileResponse(candidate)
        return FileResponse(index_html_path)
else:
    @app.get("/")
    def root():
        return api_root()
