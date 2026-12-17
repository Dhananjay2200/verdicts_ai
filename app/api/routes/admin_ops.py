"""
Admin Operations API Routes:
  - Source Requests Inbox (inspect article + stored sources, send sources by email, reject with reason)
  - Platform Settings (General, Publishing, Hero, Languages, Integrations + SMTP test, Notifications, Ads)
  - Editorial Users & Access Control (Invite, Roles, email codes, Login history)
"""

from __future__ import annotations

import re
import base64
import hashlib
import hmac
import json
import os
import secrets
import smtplib
import struct
import time
import uuid
from datetime import datetime, timezone
from email.message import EmailMessage
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse
from pydantic import BaseModel
from sqlalchemy import text

from app.api.routes.auth import require_admin, team_password_status
from app.config import get_settings
from app.database.models import VerdictArticle
from app.database.session import SessionLocal, engine
from app.services.scheduler_service import automation_manager

router = APIRouter(prefix="/admin-ops", tags=["Admin Operations"])

_TABLES_READY = False


def _ensure_tables() -> None:
    global _TABLES_READY
    if _TABLES_READY:
        return
    with engine.begin() as conn:
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS admin_source_requests (
                id SERIAL PRIMARY KEY,
                requester_name VARCHAR(160) DEFAULT '',
                requester_email VARCHAR(255) DEFAULT '',
                article_id INTEGER NULL,
                article_title VARCHAR(500) DEFAULT '',
                url VARCHAR(1000) DEFAULT '',
                jurisdiction_or_region VARCHAR(200) DEFAULT '',
                notes TEXT DEFAULT '',
                status VARCHAR(32) DEFAULT 'pending',
                rejection_reason TEXT DEFAULT '',
                sent_email_body TEXT DEFAULT '',
                handled_by VARCHAR(160) DEFAULT '',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS admin_platform_settings (
                id INTEGER PRIMARY KEY,
                settings_json TEXT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS admin_team_users (
                id SERIAL PRIMARY KEY,
                name VARCHAR(160) NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                role VARCHAR(32) NOT NULL DEFAULT 'Editor',
                totp_enabled BOOLEAN NOT NULL DEFAULT FALSE,
                totp_required BOOLEAN NOT NULL DEFAULT TRUE,
                totp_secret VARCHAR(128) DEFAULT '',
                status VARCHAR(32) NOT NULL DEFAULT 'active',
                last_active_at TIMESTAMP NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
        conn.execute(text("""
            CREATE TABLE IF NOT EXISTS admin_login_history (
                id SERIAL PRIMARY KEY,
                user_email VARCHAR(255) NOT NULL,
                role VARCHAR(32) DEFAULT 'Owner',
                ip_address VARCHAR(128) DEFAULT '',
                user_agent VARCHAR(500) DEFAULT '',
                method VARCHAR(64) DEFAULT 'password',
                success BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """))
    _TABLES_READY = True


def _mask_secret(val: Optional[str]) -> str:
    s = (val or "").strip()
    if not s:
        return ""
    if len(s) <= 8:
        return "*" * len(s)
    return f"{s[:4]}{'*' * min(12, len(s) - 8)}{s[-4:]}"


def _default_settings() -> Dict[str, Any]:
    s = get_settings()
    return {
        "general": {
            "siteName": "Verdicts",
            "domain": "verdicts.in",
            "logoLightUrl": "/brand/logo-light.svg",
            "logoDarkUrl": "/brand/logo-dark-transparent.svg",
            "socialYoutube": "https://youtube.com",
            "socialInstagram": "https://instagram.com",
            "socialFacebook": "https://facebook.com",
            "socialX": "https://x.com",
            "shareWhatsapp": "https://wa.me/?text={text}",
            "shareX": "https://twitter.com/intent/tweet?text={title}&url={url}",
            "shareFacebook": "https://www.facebook.com/sharer/sharer.php?u={url}",
            "shareInstagram": "https://www.instagram.com/",
            "grievanceOfficerName": "Editorial Grievance Desk",
            "grievanceOfficerEmail": "grievance@verdicts.in",
            "disclaimer": "General legal information, not legal advice. Consult a qualified lawyer for your situation.",
        },
        "publishing": {
            "dailyTarget": max(200, int(getattr(s, "DAILY_ARTICLE_LIMIT", 200) or 200)),
            "cadenceMinutes": 5,
            "cadenceMode": "interval",
            "categoryMix": "50% Verdict Briefs / 50% Legal News",
            "autoHoldSensitive": True,
        },
        "hero": {
            "halfLifeHours": 6,
            "maxHeroHours": 6,
            "layoutMode": "Editorial Lead + 3-Card Rail",
            "showSupremeCourtStrip": True,
        },
        "languages": {
            "enabledLanguages": ["en"],
            "limitMenu": False,
            "indexingEnabled": True,
        },
        "integrations": {
            "ga4Id": get_settings().GA4_MEASUREMENT_ID,
            "clarityId": "",
        },
        "notifications": {
            "recipientEmails": "admin@verdicts.in",
            "notifyOnFailure": True,
            "notifyOnQuota": True,
            "failureThreshold": 3,
        },
        "ads": {
            "headerSlot": False,
            "headerImageUrl": "",
            "headerTargetUrl": "",
            "inArticleSlot": False,
            "inArticleImageUrl": "",
            "inArticleTargetUrl": "",
            "sidebarSlot": False,
            "sidebarImageUrl": "",
            "sidebarTargetUrl": "",
            "footerSlot": False,
            "footerImageUrl": "",
            "footerTargetUrl": "",
            "adsTxt": "# Add your authorized digital sellers (ads.txt) entries here\n",
        },
    }


def _integration_status() -> List[Dict[str, Any]]:
    s = get_settings()
    keys = [
        ("NVIDIA NIM", getattr(s, "NVIDIA_API_KEY", "")),
        ("Tavily Research", getattr(s, "TAVILY_API_KEY", "")),
        ("Unsplash Media", getattr(s, "UNSPLASH_ACCESS_KEY", "")),
        ("Pexels Media", getattr(s, "PEXELS_API_KEY", "")),
        ("Google OAuth", getattr(s, "GOOGLE_CLIENT_ID", "")),
        ("SMTP Mailer", getattr(s, "SMTP_HOST", "")),
    ]
    return [
        {"name": name, "configured": bool((val or "").strip()), "masked": _mask_secret(val)}
        for name, val in keys
    ]


def _seed_initial_users(db) -> None:
    cfg = get_settings()
    email = cfg.ADMIN_EMAIL.strip().lower()
    if not email or not cfg.ADMIN_USERNAME:
        return
    db.execute(text("""
        INSERT INTO admin_team_users (name,email,role,status,totp_required)
        SELECT :name,:email,'Owner','active',FALSE
        WHERE NOT EXISTS (SELECT 1 FROM admin_team_users WHERE role='Owner')
        ON CONFLICT(email) DO NOTHING
    """), {"name":cfg.ADMIN_USERNAME, "email":email})
    db.commit()


class SourceRequestCreate(BaseModel):
    requester_name: str = ""
    requester_email: str = ""
    article_id: Optional[int] = None
    article_title: str = ""
    url: str = ""
    jurisdiction_or_region: str = ""
    notes: str = ""


class SendSourcesPayload(BaseModel):
    recipient_email: Optional[str] = None
    subject: Optional[str] = None
    body: str


class RejectRequestPayload(BaseModel):
    notify_existing: bool = False
    reason: str


@router.get("/source-requests")
def list_source_requests(_admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        rows = db.execute(text("""
            SELECT id, requester_name, requester_email, article_id, article_title, url,
                   jurisdiction_or_region, notes, status, rejection_reason, sent_email_body,
                   handled_by, created_at, updated_at
            FROM admin_source_requests
            ORDER BY id DESC
        """)).mappings().all()

        results = []
        for r in rows:
            item = dict(r)
            article_sources: List[Dict[str, str]] = []
            art = None
            if item.get("article_id"):
                art = db.query(VerdictArticle).filter(VerdictArticle.id == item["article_id"]).first()
            elif item.get("url"):
                slug_part = item["url"].rstrip("/").split("/")[-1]
                if slug_part:
                    art = db.query(VerdictArticle).filter(VerdictArticle.slug == slug_part, VerdictArticle.status == "PUBLISHED").first()
            if art:
                item["article_id"] = art.id
                item["article_title"] = item["article_title"] or art.title
                item["article_slug"] = art.slug
                from app.database.models import SystemSetting
                saved = db.query(SystemSetting).filter_by(key=f"article_sources:{art.id}").first()
                for source in json.loads(saved.value) if saved else []:
                    if str(source.get("url", "")).startswith(("https://","http://")):
                        article_sources.append({"label": source.get("title") or "Research", "value": source["url"]})
                if art.citation:
                    article_sources.append({"label": "Citation", "value": art.citation})
                if art.court:
                    article_sources.append({"label": "Court", "value": art.court})
                if art.jurisdiction:
                    article_sources.append({"label": "Jurisdiction", "value": art.jurisdiction})
                if art.primary_image_url:
                    article_sources.append({"label": "Media URL", "value": art.primary_image_url})
            item["stored_sources"] = article_sources
            results.append(item)
        return {"requests": results}
    finally:
        db.close()


_PUBLIC_SR_BUCKETS: Dict[str, List[float]] = {}


class PublicSourceRequestCreate(BaseModel):
    article_code_or_url: str
    requester_name: str
    requester_email: str
    reason: str = ""


@router.post("/public/source-request")
def create_public_source_request(payload: PublicSourceRequestCreate, request: Request):
    ip = (request.headers.get("cf-connecting-ip") or request.headers.get("x-forwarded-for") or (request.client.host if request.client else "unknown")).split(",")[0].strip()
    now = time.time()
    bucket = [t for t in _PUBLIC_SR_BUCKETS.get(ip, []) if now - t < 60]
    if len(bucket) >= 5:
        raise HTTPException(status_code=429, detail="Too many requests. Please wait a minute before trying again.")
    bucket.append(now)
    _PUBLIC_SR_BUCKETS[ip] = bucket

    code_or_url = payload.article_code_or_url.strip()
    if not code_or_url or not payload.requester_name.strip() or not _valid_address(payload.requester_email.strip()):
        raise HTTPException(status_code=400, detail="Please enter an article code/URL, your name, and a valid email.")

    _ensure_tables()
    db = SessionLocal()
    try:
        art = None
        code = re.fullmatch(r"VD-(?:[0-9]{6}-)?([0-9]{1,9})", code_or_url, re.I)
        if code:
            art = db.query(VerdictArticle).filter_by(id=int(code.group(1)), status="PUBLISHED").first()
        elif "/article/" in code_or_url:
            slug_part = code_or_url.split("/article/")[-1].split("?")[0].strip("/")
            if slug_part:
                art = db.query(VerdictArticle).filter(VerdictArticle.slug == slug_part, VerdictArticle.status == "PUBLISHED").first()
        db.execute(
            text("""
                INSERT INTO admin_source_requests
                (requester_name, requester_email, article_id, article_title, url, jurisdiction_or_region, notes, status)
                VALUES (:name, :email, :aid, :atitle, :url, :jur, :notes, 'pending')
            """),
            {
                "name": payload.requester_name.strip()[:160],
                "email": payload.requester_email.strip()[:255],
                "aid": art.id if art else None,
                "atitle": art.title if art else code_or_url[:300],
                "url": code_or_url[:500],
                "jur": art.jurisdiction if art and art.jurisdiction else "Global",
                "notes": payload.reason.strip()[:1000],
            },
        )
        db.commit()
        return {"ok": True, "message": "Source request received. Our editorial desk will email you the recorded sources."}
    finally:
        db.close()


@router.post("/source-requests")
def create_source_request(payload: SourceRequestCreate, _admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        art_title = payload.article_title.strip()
        if payload.article_id and not art_title:
            art = db.query(VerdictArticle).filter(VerdictArticle.id == payload.article_id).first()
            if art:
                art_title = art.title
        row = db.execute(
            text("""
                INSERT INTO admin_source_requests
                (requester_name, requester_email, article_id, article_title, url, jurisdiction_or_region, notes, status)
                VALUES (:name, :email, :aid, :atitle, :url, :jur, :notes, 'pending')
                RETURNING id, requester_name, requester_email, article_id, article_title, url,
                          jurisdiction_or_region, notes, status, rejection_reason, created_at
            """),
            {
                "name": payload.requester_name.strip(),
                "email": payload.requester_email.strip(),
                "aid": payload.article_id,
                "atitle": art_title,
                "url": payload.url.strip(),
                "jur": payload.jurisdiction_or_region.strip() or "General",
                "notes": payload.notes.strip(),
            },
        ).mappings().first()
        db.commit()
        return {"request": dict(row)}
    finally:
        db.close()


def _valid_address(address):
    return len(address) <= 255 and re.fullmatch(r"[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+", address)


def _send_smtp_mail(to_email: str, subject: str, body: str) -> Dict[str, Any]:
    from app.services.mail_transport import deliver
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["To"] = to_email
    msg.set_content(body)
    deliver(get_settings(), msg)
    return {"emailed": True, "note": "Email accepted by SMTP."}


@router.post("/source-requests/{req_id}/send-email")
def send_sources_by_email(req_id: int, payload: SendSourcesPayload, admin_user: dict = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        lock = " FOR UPDATE" if db.get_bind().dialect.name == "postgresql" else ""
        row = db.execute(text("SELECT * FROM admin_source_requests WHERE id = :id" + lock), {"id": req_id}).mappings().first()
        if not row:
            raise HTTPException(404, "Source request not found")
        if row["status"] != "pending":
            raise HTTPException(409, "This request was already handled.")
        to_email = (payload.recipient_email if payload.recipient_email is not None else row["requester_email"] or "").strip()
        subject = (payload.subject or f"Sources for: {row.get('article_title') or 'Article'}").strip()
        if not _valid_address(to_email) or not payload.body.strip() or not subject or re.search(r"[\r\n]", subject):
            raise HTTPException(400, "Enter a valid recipient, subject and message.")
        try:
            mail_status = _send_smtp_mail(to_email, subject, payload.body)
        except (OSError, ValueError, smtplib.SMTPException):
            raise HTTPException(502, "Email failed. Check SMTP configuration. The request remains pending.")
        if not mail_status["emailed"]:
            raise HTTPException(503, mail_status["note"])
        db.execute(
            text("""
                UPDATE admin_source_requests
                SET status = 'sent', sent_email_body = :body, handled_by = :admin, updated_at = CURRENT_TIMESTAMP
                WHERE id = :id
            """),
            {"id": req_id, "body": payload.body, "admin": admin_user["sub"][:160]},
        )
        db.commit()
        return {"status": "sent", **mail_status}
    finally:
        db.close()


@router.post("/source-requests/{req_id}/reject")
def reject_source_request(req_id: int, payload: RejectRequestPayload, admin_user: dict = Depends(require_admin)):
    _ensure_tables()
    if not payload.reason.strip():
        raise HTTPException(status_code=400, detail="Rejection reason is required")
    db = SessionLocal()
    try:
        # Claim the row until SMTP accepts the message. Closing without a
        # commit rolls back the decision if delivery fails.
        row = db.execute(text("""
            UPDATE admin_source_requests
            SET status = 'rejected', rejection_reason = :reason, handled_by = :admin,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = :id AND status = :expected AND COALESCE(sent_email_body, '') = ''
            RETURNING requester_email, article_title, article_id
        """), {"id": req_id, "reason": payload.reason.strip(), "admin": admin_user["sub"][:160],
               "expected": "rejected" if payload.notify_existing else "pending"}).mappings().first()
        if not row:
            if db.execute(text("SELECT id FROM admin_source_requests WHERE id=:id"), {"id": req_id}).first():
                raise HTTPException(409, "This request was already handled. Refresh the inbox.")
            raise HTTPException(404, "Source request not found")
        recipient = (row["requester_email"] or "").strip()
        if not recipient:
            if payload.notify_existing:
                raise HTTPException(400, "No requester email is on file.")
            db.commit()
            return {"status": "rejected", "emailed": False, "note": "Rejected without email. No address on file."}
        if not _valid_address(recipient):
            raise HTTPException(400, "Invalid requester email. No changes saved.")
        subject = f"Verdicts source request #{req_id} declined"
        article = f'Article: {row["article_title"]}\n\n' if row["article_id"] and row["article_title"] else ""
        body = (f"Hello,\n\nThank you for contacting Verdicts. We have declined your source request #{req_id}.\n\n"
                f"{article}Reason: {payload.reason.strip()}\n\nRegards,\nVerdicts Editorial Team")
        try:
            result = _send_smtp_mail(recipient, subject, body)
        except (OSError, ValueError, smtplib.SMTPException):
            raise HTTPException(502, "Rejection email failed. No changes saved. Check SMTP and retry.")
        if not result["emailed"]:
            raise HTTPException(503, "Rejection email failed. Check SMTP settings. No changes saved.")
        db.execute(text("UPDATE admin_source_requests SET sent_email_body=:body WHERE id=:id"),
                   {"body": body, "id": req_id})
        db.commit()
        return {"status": "rejected", "emailed": True, "note": f"Rejection email accepted by SMTP for {recipient}."}
    finally:
        db.close()


def search_bots_allowed():
    _ensure_tables()
    with SessionLocal() as db:
        raw = db.execute(text("SELECT settings_json FROM admin_platform_settings WHERE id=1")).scalar()
        saved = json.loads(raw) if raw else {}
        return saved.get("languages", {}).get("indexingEnabled", True) is True


@router.get("/public/site-config")
def get_public_site_config():
    _ensure_tables()
    defaults = _default_settings()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT settings_json FROM admin_platform_settings WHERE id = 1")).first()
        if row and row[0]:
            saved = json.loads(row[0])
            if isinstance(saved.get("general"), dict):
                defaults["general"].update(saved["general"])
            if isinstance(saved.get("ads"), dict):
                defaults["ads"].update(saved["ads"])
            for section in ("hero", "languages", "integrations"):
                if isinstance(saved.get(section), dict):
                    defaults[section].update(saved[section])
        from app.services.desk_report import legal_categories
        from app.services.translation import LANGUAGES
        menu = defaults["languages"]
        codes = menu.get("enabledLanguages", [])
        restricted = menu.get("limitMenu") is True
        gen = defaults["general"]
        ads = defaults["ads"]
        return {
            "legalCategories": legal_categories(db),
            "hero": {
                "halfLifeHours": int(defaults["hero"].get("halfLifeHours") or 12),
                "maxHeroHours": int(defaults["hero"].get("maxHeroHours") or 48),
                "layoutMode": defaults["hero"].get("layoutMode") or "Editorial Lead + 3-Card Rail",
                "showSupremeCourtStrip": defaults["hero"].get("showSupremeCourtStrip") is not False,
            },
            "ga4Id": defaults["integrations"].get("ga4Id", ""),
            "enabledLanguages": ["en", *(code for code in LANGUAGES if not restricted or code in codes)],
            "social": {
                "youtube": (gen.get("socialYoutube") or "").strip(),
                "instagram": (gen.get("socialInstagram") or "").strip(),
                "facebook": (gen.get("socialFacebook") or "").strip(),
                "x": (gen.get("socialX") or "").strip(),
            },
            "share": {
                "whatsapp": (gen.get("shareWhatsapp") or "").strip(),
                "x": (gen.get("shareX") or "").strip(),
                "facebook": (gen.get("shareFacebook") or "").strip(),
                "instagram": (gen.get("shareInstagram") or "").strip(),
            },
            "ads": {
                "headerSlot": bool(ads.get("headerSlot")),
                "headerImageUrl": (ads.get("headerImageUrl") or "").strip(),
                "headerTargetUrl": (ads.get("headerTargetUrl") or "").strip(),
                "inArticleSlot": bool(ads.get("inArticleSlot")),
                "inArticleImageUrl": (ads.get("inArticleImageUrl") or "").strip(),
                "inArticleTargetUrl": (ads.get("inArticleTargetUrl") or "").strip(),
                "sidebarSlot": bool(ads.get("sidebarSlot")),
                "sidebarImageUrl": (ads.get("sidebarImageUrl") or "").strip(),
                "sidebarTargetUrl": (ads.get("sidebarTargetUrl") or "").strip(),
                "footerSlot": bool(ads.get("footerSlot")),
                "footerImageUrl": (ads.get("footerImageUrl") or "").strip(),
                "footerTargetUrl": (ads.get("footerTargetUrl") or "").strip(),
            },
        }
    finally:
        db.close()


_AD_IMAGES_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "static", "ad_images"))


@router.post("/settings/ad-image")
async def upload_ad_image(request: Request, _admin: str = Depends(require_admin)):
    content_type = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    ext_map = {"image/png": ".png", "image/jpeg": ".jpg", "image/jpg": ".jpg", "image/webp": ".webp", "image/gif": ".gif"}
    ext = ext_map.get(content_type)
    if not ext:
        raise HTTPException(status_code=400, detail="Only PNG, JPG, WEBP, or GIF images are allowed.")
    data = await request.body()
    if not data or len(data) > 5 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image must be non-empty and under 5 MB.")
    os.makedirs(_AD_IMAGES_DIR, exist_ok=True)
    fname = f"ad_{uuid.uuid4().hex[:12]}{ext}"
    with open(os.path.join(_AD_IMAGES_DIR, fname), "wb") as f:
        f.write(data)
    return {"url": f"/api/v1/admin-ops/public/ad-image/{fname}"}


@router.get("/public/ad-image/{filename}")
def get_ad_image(filename: str):
    safe_name = os.path.basename(filename or "")
    if not safe_name or safe_name != filename:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    target = os.path.abspath(os.path.join(_AD_IMAGES_DIR, safe_name))
    if not target.startswith(_AD_IMAGES_DIR + os.sep) or not os.path.isfile(target):
        raise HTTPException(status_code=404, detail="Ad image not found.")
    return FileResponse(target)


@router.delete("/settings/ad-image")
def delete_ad_image(url: str = "", _admin: str = Depends(require_admin)):
    prefix = "/api/v1/admin-ops/public/ad-image/"
    if prefix in (url or ""):
        fname = os.path.basename(url.split(prefix, 1)[-1].split("?")[0])
        if fname:
            target = os.path.abspath(os.path.join(_AD_IMAGES_DIR, fname))
            if target.startswith(_AD_IMAGES_DIR + os.sep) and os.path.isfile(target):
                os.remove(target)
    return {"deleted": True}


@router.get("/settings")
def get_admin_settings(_admin: str = Depends(require_admin)):
    _ensure_tables()
    defaults = _default_settings()
    db = SessionLocal()
    try:
        row = db.execute(text("SELECT settings_json, updated_at FROM admin_platform_settings WHERE id = 1")).first()
        if row and row[0]:
            saved = json.loads(row[0])
            for section, vals in saved.items():
                if isinstance(vals, dict) and isinstance(defaults.get(section), dict):
                    defaults[section].update(vals)
        return {
            "settings": defaults,
            "integrations_status": _integration_status(),
            "updated_at": row[1].isoformat() if row and row[1] else None,
        }
    finally:
        db.close()


@router.put("/settings")
def save_admin_settings(payload: Dict[str, Any], _admin: str = Depends(require_admin)):
    _ensure_tables()
    settings_data = payload.get("settings") if isinstance(payload.get("settings"), dict) else payload
    if "languages" in settings_data:
        from app.services.translation import LANGUAGES
        menu = settings_data["languages"]
        codes = menu.get("enabledLanguages", []) if isinstance(menu, dict) else None
        if not isinstance(codes, list) or any(not isinstance(c, str) or c not in ("en", *LANGUAGES) for c in codes):
            raise HTTPException(400, "Select supported languages.")
        menu["enabledLanguages"] = list(dict.fromkeys(["en", *codes]))
    pub = settings_data.get("publishing", {})
    if "dailyTarget" in pub:
        pub["dailyTarget"] = max(200, int(pub["dailyTarget"] or 200))
    db = SessionLocal()
    try:
        serialized = json.dumps(settings_data)
        db.execute(
            text("""
                INSERT INTO admin_platform_settings (id, settings_json, updated_at)
                VALUES (1, :sj, CURRENT_TIMESTAMP)
                ON CONFLICT (id) DO UPDATE SET settings_json = EXCLUDED.settings_json, updated_at = CURRENT_TIMESTAMP
            """),
            {"sj": serialized},
        )
        db.commit()

        # Sync dailyTarget & cadenceMinutes to live automation manager if present
        if pub.get("dailyTarget") or pub.get("cadenceMinutes"):
            def _sync_auto(st: Dict[str, Any]) -> None:
                if pub.get("dailyTarget"):
                    st["daily_target"] = max(200, int(pub["dailyTarget"]))
                if pub.get("cadenceMinutes"):
                    st["interval_seconds"] = max(60, int(pub["cadenceMinutes"]) * 60)
            automation_manager._mutate_state(_sync_auto)

        return {"status": "saved", "settings": settings_data, "integrations_status": _integration_status()}
    finally:
        db.close()


@router.post("/settings/smtp-test")
def test_smtp_connection(payload: Dict[str, Any], _admin: str = Depends(require_admin)):
    s = get_settings()
    host = (getattr(s, "SMTP_HOST", "") or "").strip()
    if not host:
        return {"ok": False, "message": "SMTP_HOST is not configured in .env"}
    recipient = (payload.get("email") or getattr(s, "SMTP_FROM_EMAIL", "") or getattr(s, "SMTP_USERNAME", "")).strip()
    try:
        res = _send_smtp_mail(recipient, "Verdicts AI — SMTP Test", "SMTP connection test succeeded.")
        return {"ok": res["emailed"], "message": res["note"]}
    except Exception as exc:
        return {"ok": False, "message": f"SMTP test failed ({type(exc).__name__}). Check server logs."}


# ---------------- USERS & EMAIL VERIFICATION ----------------

class InviteUserPayload(BaseModel):
    email: str
    name: str = ""
    username: str = ""
    role: str = "Editor"


class UpdateRolePayload(BaseModel):
    role: str


@router.get("/users")
def list_admin_users(_admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        _seed_initial_users(db)
        users = db.execute(text("""
            SELECT id, name, email, role, status, last_active_at, created_at,
                   (SELECT username FROM verdict_team_logins WHERE member_id=admin_team_users.id) AS username
            FROM admin_team_users
            ORDER BY id ASC
        """)).mappings().all()
        history = db.execute(text("""
            SELECT id, user_email, role, ip_address, user_agent, method, success, created_at
            FROM admin_login_history
            ORDER BY id DESC
            LIMIT 50
        """)).mappings().all()
        return {"users": [dict(u) for u in users], "login_history": [dict(h) for h in history],
                "team_password_status": team_password_status()}
    finally:
        db.close()


@router.post("/users/invite")
def invite_admin_user(payload: InviteUserPayload, request: Request, admin_user: dict = Depends(require_admin)):
    _ensure_tables()
    email = payload.email.strip().lower()
    if not re.fullmatch(r"[^@\s,;<>]+@[^@\s,;<>]+[.][^@\s,;<>]+", email):
        raise HTTPException(status_code=400, detail="Valid email is required")
    role = payload.role if payload.role in ("Owner", "Editor", "Viewer") else "Editor"
    from app.database.models import TeamLogin, AdminUser
    username = payload.username.strip().lower()
    if not re.fullmatch(r"[a-z0-9_][a-z0-9_.-]{2,79}", username) or username == get_settings().ADMIN_USERNAME.lower():
        raise HTTPException(422, "Choose a distinct username of 3 to 80 letters, digits, dots, underscores or hyphens.")
    name = payload.name.strip() or username
    totp_required = False
    if email == get_settings().ADMIN_EMAIL.strip().lower():
        raise HTTPException(409, "Choose a separate team mailbox.")
    secret = ""
    db = SessionLocal()
    try:
        if db.get(TeamLogin, username) or db.query(AdminUser).filter_by(username=username).first():
            raise HTTPException(409, "Username already exists")
        existing = db.execute(text("SELECT id FROM admin_team_users WHERE email = :e"), {"e": email}).first()
        if existing:
            raise HTTPException(status_code=409, detail="User already exists")
        row = db.execute(
            text("""
                INSERT INTO admin_team_users (name, email, role, totp_enabled, totp_required, totp_secret, status)
                VALUES (:name, :email, :role, FALSE, :treq, :secret, 'invited')
                RETURNING id, name, email, role, status, last_active_at, created_at
            """),
            {"name": name, "email": email, "role": role, "treq": totp_required, "secret": secret},
        ).mappings().first()
        db.add(TeamLogin(username=username, member_id=row["id"]))
        db.execute(
            text("""
                INSERT INTO admin_login_history (user_email, role, ip_address, user_agent, method, success)
                VALUES (:email, :role, :ip, :ua, 'invited', TRUE)
            """),
            {
                "email": email,
                "role": role,
                "ip": request.client.host if request.client else "",
                "ua": f"Invited by {admin_user['sub']}",
            },
        )
        db.commit()
        return {"user": dict(row)}
    finally:
        db.close()


@router.patch("/users/{user_id}/role")
def update_user_role(user_id: int, payload: UpdateRolePayload, _admin: str = Depends(require_admin)):
    _ensure_tables()
    role = payload.role if payload.role in ("Owner", "Editor", "Viewer") else "Editor"
    totp_required = False
    db = SessionLocal()
    try:
        row = db.execute(
            text("""
                UPDATE admin_team_users
                SET role = :role, totp_required = :treq
                WHERE id = :id
                RETURNING id, name, email, role, status, last_active_at
            """),
            {"id": user_id, "role": role, "treq": totp_required},
        ).mappings().first()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        db.commit()
        return {"user": dict(row)}
    finally:
        db.close()


class UpdateEmailPayload(BaseModel):
    email: str


@router.patch("/users/{user_id}/email")
def update_user_email(user_id: int, payload: UpdateEmailPayload, _admin: str = Depends(require_admin)):
    _ensure_tables()
    email = (payload.email or "").strip().lower()
    if not re.fullmatch(r"[^@\s,;<>]+@[^@\s,;<>]+[.][^@\s,;<>]+", email):
        raise HTTPException(status_code=400, detail="Valid email is required")
    db = SessionLocal()
    try:
        dup = db.execute(
            text("SELECT id FROM admin_team_users WHERE LOWER(email) = :email AND id != :id"),
            {"email": email, "id": user_id},
        ).first()
        if dup:
            raise HTTPException(status_code=409, detail="That email is already assigned to another member.")
        row = db.execute(
            text("""
                UPDATE admin_team_users
                SET email = :email
                WHERE id = :id
                RETURNING id, name, email, role, status, last_active_at
            """),
            {"id": user_id, "email": email},
        ).mappings().first()
        if not row:
            raise HTTPException(status_code=404, detail="User not found")
        db.commit()
        return {"user": dict(row)}
    finally:
        db.close()


@router.delete("/users/{user_id}")
def delete_admin_user(user_id: int, _admin: str = Depends(require_admin)):
    _ensure_tables()
    db = SessionLocal()
    try:
        from app.database.models import TeamLogin
        db.query(TeamLogin).filter_by(member_id=user_id).delete()
        db.execute(text("DELETE FROM admin_team_users WHERE id = :id"), {"id": user_id})
        db.commit()
        return {"deleted": True}
    finally:
        db.close()

from fastapi import Query, Response

@router.get("/provider-health")
async def provider_health(response: Response, _admin=Depends(require_admin)):
    from app.services.provider_health import check_providers
    response.headers["Cache-Control"] = "no-store"
    return await check_providers()


@router.get("/ga4")
def ga4_report(response: Response, days: int = Query(30, ge=1, le=366), start: str = "",
               end: str = "", detailed: bool = True, _admin=Depends(require_admin)):
    from app.services.ga4 import report
    response.headers["Cache-Control"] = "no-store"
    return report(days, start, end, detailed=detailed)


@router.get("/server-usage")
def server_usage(response: Response, _admin=Depends(require_admin)):
    response.headers["Cache-Control"] = "private, no-store"
    try:
        import psutil
        import shutil
        cpu = psutil.cpu_percent(interval=.3)
        ram = psutil.virtual_memory()
        disk = shutil.disk_usage(os.getcwd())
    except (ImportError, OSError):
        raise HTTPException(503, "Server metrics unavailable.")

    def capacity(used, total):
        return {"used": used, "total": total, "percent": round(100 * used / total, 1)}

    memory = capacity(ram.total - ram.available, ram.total)
    storage = capacity(disk.used, disk.total)
    return {
        "sampledAt": datetime.now(timezone.utc).isoformat(),
        "cpu": {"percent": cpu, "cores": psutil.cpu_count()},
        "ram": memory, "disk": storage,
        "cpuPct": cpu, "ramPct": memory["percent"], "diskPct": storage["percent"],
        "dbConnections": getattr(engine.pool, "checkedout", lambda: None)(),
    }


@router.get("/image-usage")
def image_usage(response: Response, _admin=Depends(require_admin)):
    from collections import Counter
    from app.database.models import VerdictArticle as A
    from app.services.image_identity import image_key
    response.headers["Cache-Control"] = "private, no-store"
    with SessionLocal() as db:
        rows = db.query(A.id, A.title, A.primary_image_url, A.image_hash, A.image_caption,
                        A.image_attribution).filter(A.status == "PUBLISHED").order_by(A.id.desc()).all()
    keys = [image_key(row.primary_image_url) for row in rows]
    urls = Counter(k for k in keys if k)
    hashes = Counter(row.image_hash for row in rows if row.image_hash and row.primary_image_url)
    return [{"id":row.id, "title":row.title, "url":row.primary_image_url,
             "caption":row.image_caption, "credit":row.image_attribution,
             "uses":max(urls[key], hashes[row.image_hash]) if key else 0}
            for row,key in zip(rows,keys)]


@router.get("/desk-report")
def desk_report(response: Response, _admin=Depends(require_admin)):
    from app.services.desk_report import build_report
    response.headers["Cache-Control"] = "no-store"
    with SessionLocal() as db:
        return build_report(db)


@router.get("/categories")
def category_tracker(_admin=Depends(require_admin), summary: bool = False):
    from app.services.desk_report import legal_categories
    from app.database.models import VerdictArticle as A
    from datetime import datetime, timedelta
    from sqlalchemy import func
    with SessionLocal() as db:
        names = legal_categories(db)
        offset = timedelta(minutes=330)
        now = datetime.utcnow()
        start = (now+offset).replace(hour=0,minute=0,second=0,microsecond=0)-offset
        counts = dict(db.query(A.category,func.count(A.id)).filter(A.status=="PUBLISHED",
                      A.published_at>=start, A.published_at<=now).group_by(A.category).all())
        from app.database.models import SystemSetting
        from app.services.scheduler_service import AUTOMATION_STATE_KEY
        saved = db.query(SystemSetting).filter_by(key=AUTOMATION_STATE_KEY).first()
        state = json.loads(saved.value) if saved else {}
        target = int(state.get("daily_target") or get_settings().DAILY_ARTICLE_LIMIT)
        from app.services.desk_report import subtopics
        from app.services.india_news import COURTS, INDIA_CATEGORIES
        groups = subtopics(db)
        turn, index = divmod(int(state.get("total_runs") or 0),len(names))
        next_name = names[index]
        totals = dict(db.query(A.category, func.count(A.id)).filter(A.status=="PUBLISHED").group_by(A.category).all())
        rows = [{"name":name,"today":counts.get(name,0),"total":totals.get(name,0),"next":name == next_name,
                 "subtopics":groups.get(name,[]),
                 "stateOptions":list(COURTS) if name in INDIA_CATEGORIES else None,
                 "nextSubtopic":groups[name][(turn + int(i < index)) % len(groups[name])] if groups.get(name) else None,
                 "target":target//len(names)+int(i<target%len(names))} for i,name in enumerate(names)]
        if summary:
            return {"rows": rows, "publishedToday": sum(counts.values()), "dailyTarget": target}
        return rows



class CategoryTopics(BaseModel):
    name: str
    subtopics: list[str]


@router.put("/categories/subtopics")
def set_subtopics(payload: CategoryTopics, _admin=Depends(require_admin)):
    from app.database.models import SystemSetting
    from app.services.desk_report import legal_categories
    from app.services.india_news import COURTS, INDIA_CATEGORIES
    topics = [t.strip() for t in payload.subtopics]
    if payload.name in INDIA_CATEGORIES and (not topics or any(t not in COURTS for t in topics)):
        raise HTTPException(422, "Choose at least one Indian state or union territory.")
    if len(topics)>50 or any(not t or "," in t or len(t)>100 for t in topics) or len(set(t.casefold() for t in topics)) != len(topics):
        raise HTTPException(422, "Use up to 50 distinct topics of 1 to 100 characters each.")
    with SessionLocal() as db:
        if payload.name not in legal_categories(db):
            raise HTTPException(404, "Refresh categories and try again.")
        row = db.query(SystemSetting).filter_by(key="desk_subtopics").with_for_update().first()
        if row is None:
            row = SystemSetting(key="desk_subtopics", value="{}")
            db.add(row)
        groups = json.loads(row.value)
        groups[payload.name] = topics
        row.value = json.dumps(groups)
        db.commit()
    return {"saved": True}


@router.put("/categories")
def set_categories(names: list[str], _admin=Depends(require_admin)):
    from app.database.models import SystemSetting
    from app.services.india_news import INDIA_CATEGORIES
    canonical = {name.casefold(): name for name in INDIA_CATEGORIES}
    names = [canonical.get(name.strip().casefold(), name.strip()) for name in names]
    if not 1 <= len(names) <= 100 or any(not name or len(name)>100 for name in names) or len({n.casefold() for n in names}) != len(names):
        raise HTTPException(422, "Provide distinct, non-empty category names.")
    with SessionLocal() as db:
        from app.services.desk_report import subtopics
        groups = subtopics(db)
        for name in names:
            if name in INDIA_CATEGORIES and not groups[name]:
                from app.services.india_news import COURTS
                saved = db.query(SystemSetting).filter_by(key="desk_subtopics").first()
                if not saved:
                    saved = SystemSetting(key="desk_subtopics", value="{}")
                    db.add(saved)
                saved.value = json.dumps({**json.loads(saved.value), name: list(COURTS)})
        row = db.query(SystemSetting).filter_by(key="desk_categories_v2").first()
        if row is None:
            row = SystemSetting(key="desk_categories_v2")
            db.add(row)
        row.value = json.dumps(names)
        db.commit()
    return {"saved": True}


@router.get("/public/generated-image/{filename}")
def legal_illustration(filename: str):
    import re
    from app.services.legal_art import _GENERATED_IMAGES_DIR
    if not re.fullmatch(r"ai-[a-f0-9]{14}\.webp",filename):
        raise HTTPException(404,"Image unavailable")
    path = os.path.join(_GENERATED_IMAGES_DIR,filename)
    if not os.path.isfile(path):
        raise HTTPException(404,"Image unavailable")
    return FileResponse(path,media_type="image/webp")
