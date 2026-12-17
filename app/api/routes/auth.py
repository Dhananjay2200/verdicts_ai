"""
Admin Authentication routes & JWT dependency with Bearer + HTTPS cookie support.
"""

import re
import hashlib
import hmac
import json
import secrets
import smtplib
from app.services.mail_transport import deliver
import logging
import threading
import time
from email.message import EmailMessage
from datetime import datetime, timedelta
from typing import Any, Dict, Optional, Tuple
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database.session import SessionLocal, get_db
from app.database.models import AdminUser, EmailLoginCode, ReaderUser, SystemSetting

router = APIRouter(prefix="/auth", tags=["Auth"])
settings = get_settings()
SESSION_COOKIE_NAME = "verdicts_admin_session"
_bearer_scheme = HTTPBearer(auto_error=False)

AUTH_LOCKOUTS_KEY = "admin_auth_lockouts"
MAX_FAILED_LOGIN_ATTEMPTS = 3
LOCKOUT_DURATION_SECONDS = 120

_lockout_guard = threading.Lock()
_mem_lockouts: Dict[str, Dict[str, float]] = {}


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for") or request.headers.get("x-real-ip")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _read_lockouts() -> Dict[str, Dict[str, float]]:
    db = SessionLocal()
    try:
        row = db.query(SystemSetting).filter(SystemSetting.key == AUTH_LOCKOUTS_KEY).first()
        if row and row.value:
            data = json.loads(row.value)
            if isinstance(data, dict):
                return data
    except Exception:
        pass
    finally:
        db.close()
    return dict(_mem_lockouts)


def _write_lockouts(data: Dict[str, Dict[str, float]]) -> None:
    global _mem_lockouts
    now = time.time()
    cleaned = {
        k: v
        for k, v in data.items()
        if isinstance(v, dict) and (v.get("locked_until", 0) > now or v.get("attempts", 0) > 0)
    }
    _mem_lockouts = cleaned
    serialized = json.dumps(cleaned)
    db = SessionLocal()
    try:
        row = db.query(SystemSetting).filter(SystemSetting.key == AUTH_LOCKOUTS_KEY).first()
        if row:
            row.value = serialized
        else:
            db.add(SystemSetting(key=AUTH_LOCKOUTS_KEY, value=serialized))
        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()


def _check_ip_lockout(ip: str) -> int:
    with _lockout_guard:
        data = _read_lockouts()
        entry = data.get(ip)
        if not entry:
            return 0
        remaining = int(entry.get("locked_until", 0) - time.time())
        return max(0, remaining)


def _record_failed_attempt(ip: str) -> Tuple[int, int]:
    with _lockout_guard:
        data = _read_lockouts()
        now = time.time()
        entry = data.get(ip) or {"attempts": 0, "locked_until": 0}
        if entry.get("locked_until", 0) > now:
            return 0, max(1, int(entry["locked_until"] - now))
        attempts = int(entry.get("attempts", 0)) + 1
        if attempts >= MAX_FAILED_LOGIN_ATTEMPTS:
            data[ip] = {"attempts": 0, "locked_until": now + LOCKOUT_DURATION_SECONDS}
            _write_lockouts(data)
            return 0, LOCKOUT_DURATION_SECONDS
        data[ip] = {"attempts": attempts, "locked_until": 0}
        _write_lockouts(data)
        return MAX_FAILED_LOGIN_ATTEMPTS - attempts, 0


def _clear_failed_attempts(ip: str) -> None:
    with _lockout_guard:
        data = _read_lockouts()
        if ip in data:
            del data[ip]
            _write_lockouts(data)


class LoginRequest(BaseModel):
    username: str
    password: str
    code: str = ""


class EmailCodeRequest(BaseModel):
    email: str


class VerifyEmailCodeRequest(BaseModel):
    email: str
    code: str


class GoogleLoginRequest(BaseModel):
    credential: str


def _normalize_email(email: str) -> str:
    return email.strip().lower()


def _send_login_code(email: str, code: str) -> None:
    message = EmailMessage()
    message["Subject"] = "Your Verdict Desk sign-in code"
    message["To"] = email
    message.set_content(f"Your Verdict Desk sign-in code is {code}. It expires in 10 minutes.")
    try:
        deliver(settings, message)
    except ValueError:
        raise HTTPException(503, "Email sign-in is not configured yet.") from None
    except Exception as exc:
        logging.getLogger(__name__).error("Sign-in SMTP failure error=%s status=%s",
                                       type(exc).__name__, getattr(exc,"smtp_code",None))
        raise HTTPException(502, "We could not send the sign-in email. Please try again.") from None


def _set_reader_session(response: Response, user: ReaderUser) -> Dict[str, str]:
    expire = datetime.utcnow() + timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    token = jwt.encode(
        {"sub": user.email, "role": "READER", "user_id": user.id, "exp": expire},
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    cookie_domain = settings.COOKIE_DOMAIN if settings.APP_ENV == "production" and settings.COOKIE_DOMAIN else None
    response.set_cookie(
        key="verdicts_reader_session", value=token, httponly=True,
        secure=settings.cookie_secure_flag, samesite=settings.COOKIE_SAMESITE,
        domain=cookie_domain, max_age=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60, path="/",
    )
    return {"email": user.email, "name": user.name or ""}


@router.post("/email/send-code")
def send_email_code(req: EmailCodeRequest, db: Session = Depends(get_db)):
    email = _normalize_email(req.email)
    if len(email) > 320 or "@" not in email:
        raise HTTPException(status_code=422, detail="Enter a valid email address.")
    record = db.query(EmailLoginCode).filter(EmailLoginCode.email == email).first()
    now = datetime.utcnow()
    if record and (now - record.created_at).total_seconds() < 60:
        raise HTTPException(status_code=429, detail="Please wait before requesting another code.")
    code = f"{secrets.randbelow(1_000_000):06d}"
    digest = hashlib.sha256(f"{email}:{code}".encode()).hexdigest()
    _send_login_code(email, code)
    if record:
        record.code_hash, record.expires_at, record.attempts, record.created_at = digest, now + timedelta(minutes=10), 0, now
    else:
        db.add(EmailLoginCode(email=email, code_hash=digest, expires_at=now + timedelta(minutes=10), attempts=0, created_at=now))
    db.commit()
    return {"status": "code_sent"}


@router.post("/email/verify-code")
def verify_email_code(req: VerifyEmailCodeRequest, response: Response, db: Session = Depends(get_db)):
    email = _normalize_email(req.email)
    record = db.query(EmailLoginCode).filter(EmailLoginCode.email == email).first()
    supplied = hashlib.sha256(f"{email}:{req.code.strip()}".encode()).hexdigest()
    if not record or record.expires_at < datetime.utcnow() or record.attempts >= 5 or not hmac.compare_digest(record.code_hash, supplied):
        if record and record.expires_at >= datetime.utcnow() and record.attempts < 5:
            record.attempts += 1
            db.commit()
        raise HTTPException(status_code=401, detail="That code is invalid or expired.")
    db.delete(record)
    user = db.query(ReaderUser).filter(ReaderUser.email == email).first()
    if not user:
        user = ReaderUser(email=email)
        db.add(user)
        db.flush()
    db.commit()
    db.refresh(user)
    return {"user": _set_reader_session(response, user)}


@router.get("/google/config")
def google_auth_config():
    from app.config import Settings
    live = Settings()
    return {"client_id": live.GOOGLE_CLIENT_ID or settings.GOOGLE_CLIENT_ID or ""}


@router.post("/google")
def google_login(req: GoogleLoginRequest, response: Response, db: Session = Depends(get_db)):
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(status_code=503, detail="Google sign-in is not configured yet.")
    try:
        from google.auth.transport import requests as google_requests
        from google.oauth2 import id_token
        claims = id_token.verify_oauth2_token(req.credential, google_requests.Request(), settings.GOOGLE_CLIENT_ID)
    except Exception as exc:
        raise HTTPException(status_code=401, detail="Google sign-in could not be verified.") from exc
    email = _normalize_email(claims.get("email", ""))
    if not email or not claims.get("email_verified") or not claims.get("sub"):
        raise HTTPException(status_code=401, detail="Google account email is not verified.")
    user = db.query(ReaderUser).filter(ReaderUser.email == email).first()
    if not user:
        user = ReaderUser(email=email, name=claims.get("name"), google_sub=claims["sub"])
        db.add(user)
    elif user.google_sub and user.google_sub != claims["sub"]:
        raise HTTPException(status_code=409, detail="This email is linked to a different Google account.")
    else:
        user.google_sub = claims["sub"]
        user.name = user.name or claims.get("name")
    db.commit()
    db.refresh(user)
    return {"user": _set_reader_session(response, user)}


@router.get("/reader/me")
def reader_me(request: Request, db: Session = Depends(get_db)):
    token = request.cookies.get("verdicts_reader_session")
    if not token:
        raise HTTPException(status_code=401, detail="Not signed in.")
    try:
        claims = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        if claims.get("role") != "READER":
            raise jwt.InvalidTokenError()
    except jwt.PyJWTError as exc:
        raise HTTPException(status_code=401, detail="Session expired.") from exc
    user = db.query(ReaderUser).filter(ReaderUser.id == claims.get("user_id")).first()
    if not user:
        raise HTTPException(status_code=401, detail="Session expired.")
    return {"email": user.email, "name": user.name or ""}


@router.post("/reader/logout")
def reader_logout(response: Response):
    cookie_domain = settings.COOKIE_DOMAIN if settings.APP_ENV == "production" and settings.COOKIE_DOMAIN else None
    response.delete_cookie(key="verdicts_reader_session", domain=cookie_domain, path="/")
    return {"status": "logged_out"}


class ContactMailRequest(BaseModel):
    email: str
    message: str = ""


@router.post("/contact")
def send_footer_contact_mail(req: ContactMailRequest):
    from app.config import Settings

    sender_email = (req.email or "").strip()
    if len(sender_email) > 320 or "@" not in sender_email:
        raise HTTPException(status_code=422, detail="Please enter a valid email address.")

    if not (req.message or "").strip():
        from app.services.newsletter_service import subscribe_user
        try:
            return subscribe_user(sender_email)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))

    cfg = Settings()

    host = (cfg.SMTP_HOST or "").strip()
    smtp_user = (cfg.SMTP_USERNAME or "").strip()
    smtp_pass = (cfg.SMTP_PASSWORD or "").strip()
    from_addr = (cfg.SMTP_FROM_EMAIL or smtp_user).strip()
    to_addr = (cfg.CONTACT_TO_EMAIL or from_addr or smtp_user).strip()

    if not host or not from_addr or not to_addr:
        raise HTTPException(
            status_code=503,
            detail="Mail service is not configured yet (set SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD, CONTACT_TO_EMAIL in .env).",
        )

    msg = EmailMessage()
    msg["Subject"] = f"[Verdict Desk] Reader message from {sender_email}"
    msg["From"] = from_addr
    msg["To"] = to_addr
    msg["Reply-To"] = sender_email
    body_text = (req.message or "").strip() or "(No message text provided — reader submitted their email in the footer.)"
    msg.set_content(
        f"Site: Verdict Desk ({cfg.SITE_URL})\n"
        f"From Email: {sender_email}\n"
        f"Sent At (UTC): {datetime.utcnow().isoformat()}Z\n\n"
        f"Message:\n{body_text}\n"
    )

    try:
        deliver(cfg, msg)
    except Exception as exc:
        raise HTTPException(status_code=502, detail="Could not send email right now. Please try again.") from exc

    return {"status": "sent", "to": to_addr}


class SubscribeRequest(BaseModel):
    email: str


@router.post("/subscribe")
def subscribe_newsletter(req: SubscribeRequest):
    from app.services.newsletter_service import subscribe_user
    try:
        return subscribe_user(req.email)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))


@router.get("/unsubscribe")
def unsubscribe_newsletter(token: str = ""):
    from fastapi.responses import HTMLResponse
    from app.services.newsletter_service import unsubscribe_by_token
    ok = unsubscribe_by_token(token)
    msg = "You have been unsubscribed from Verdicts updates." if ok else "Unsubscribe link is invalid or already used."
    return HTMLResponse(f"<html><body style='font-family:sans-serif;padding:40px;text-align:center'><h2>{msg}</h2></body></html>")


def hash_pw(pw: str) -> str:
    return hashlib.sha256(pw.encode("utf-8")).hexdigest()


from sqlalchemy import text
from app.database.models import TeamLogin


def team_password_status():
    if not settings.TEAM_PASSWORD.strip():
        return "missing"
    if settings.TEAM_PASSWORD == settings.ADMIN_PASSWORD:
        return "same_as_owner"
    return "configured"


def team_member(db, username):
    binding = db.get(TeamLogin, username.lower())
    if not binding:
        return None
    return db.execute(text("""SELECT id,email,role FROM admin_team_users
        WHERE id=:id AND status IN ('active','invited')"""),
        {"id":binding.member_id}).mappings().first()


def _mask_email(email: str) -> str:
    """Mask email showing starting and ending characters (e.g. dh***na@gmail.com)."""
    clean = (email or "").strip()
    if "@" not in clean:
        return "***"
    local, domain = clean.split("@", 1)
    if len(local) <= 2:
        masked_local = (local[:1] or "*") + "***"
    elif len(local) <= 4:
        masked_local = local[:1] + "***" + local[-1:]
    else:
        masked_local = local[:2] + "***" + local[-2:]
    return f"{masked_local}@{domain}"


def _ensure_admin_host(request: Request) -> None:
    if request.headers.get("host", "").lower() not in ("admin.verdicts.in", "admin.verdicts.in:443"):
        raise HTTPException(404, "Not found")
    origin = request.headers.get("origin")
    if origin and origin != "https://admin.verdicts.in":
        raise HTTPException(403, "Invalid admin origin.")


def _ensure_otp_table(db) -> None:
    db.execute(text("""
        CREATE TABLE IF NOT EXISTS admin_login_otps (
            identity_key VARCHAR(64) PRIMARY KEY,
            code_hash VARCHAR(64) NOT NULL,
            expires_at INTEGER NOT NULL,
            attempts INTEGER NOT NULL DEFAULT 0
        )
    """))


def _otp_digest(identity_key, code):
    return hmac.new(settings.JWT_SECRET_KEY.encode(),
                    f"login:{identity_key}:{code}".encode(), hashlib.sha256).hexdigest()


def _create_and_send_otp(db, identity_key: str, to_email: str, username: str) -> None:
    _ensure_otp_table(db)
    otp = f"{secrets.randbelow(1_000_000):06d}"
    now = int(time.time())
    digest = _otp_digest(identity_key, otp)
    saved = db.execute(text("""
        INSERT INTO admin_login_otps (identity_key, code_hash, expires_at, attempts)
        VALUES (:k, :h, :exp, 0)
        ON CONFLICT (identity_key) DO UPDATE
        SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0
        WHERE admin_login_otps.expires_at <= :cutoff
    """), {"k": identity_key, "h": digest, "exp": now+600, "cutoff": now+540})
    if saved.rowcount != 1:
        raise HTTPException(429, "Wait a minute before requesting another code.", headers={"Retry-After": "60"})
    db.commit()
    try:
        _send_login_code(to_email, otp)
    except Exception:
        db.execute(text("DELETE FROM admin_login_otps WHERE identity_key=:k AND code_hash=:h"),
                   {"k": identity_key, "h": digest})
        db.commit()
        raise


def _verify_email_otp(db, identity_key: str, code: str) -> bool:
    if not re.fullmatch("[0-9]{6}", code):
        return False
    _ensure_otp_table(db)
    params = {"k": identity_key, "now": int(time.time()), "h": _otp_digest(identity_key, code)}
    # Consume in the same transaction as the login audit. Concurrent attempts cannot both succeed.
    consumed = db.execute(text("""
        DELETE FROM admin_login_otps WHERE identity_key=:k AND code_hash=:h
        AND expires_at > :now AND attempts < 5
    """), params)
    if consumed.rowcount == 1:
        return True
    db.execute(text("""UPDATE admin_login_otps SET attempts=attempts+1
        WHERE identity_key=:k AND expires_at > :now AND attempts < 5"""), params)
    db.commit()
    return False


def require_admin(
    request: Request,
    creds: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> Dict[str, Any]:
    """Validates admin Bearer JWT (or HttpOnly session cookie)."""
    _ensure_admin_host(request)
    token = creds.credentials if creds and creds.credentials else request.cookies.get(SESSION_COOKIE_NAME)
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Administrative authentication required.",
        )
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
        if not payload.get("mfa") or payload.get("method") != "email_otp":
            raise HTTPException(401, "Sign in with your email code.")
        if payload.get("role") == "TEAM":
            with SessionLocal() as db:
                member = team_member(db, payload.get("sub", ""))
                if not member or member["id"] != payload.get("member") or not payload.get("mfa"):
                    raise HTTPException(401, "Sign in again.")
                role = member["role"]
                if role not in ("Owner","Editor","Viewer"):
                    raise HTTPException(403, "Access denied.")
                if role != "Owner" and any(part in request.url.path.split("/") for part in
                        ("users","settings","automation","newsletter","categories")):
                    if not (request.method == "GET" and request.url.path.endswith("/categories")):
                        raise HTTPException(403, "Owner access required.")
                if role == "Viewer" and request.method not in ("GET","HEAD"):
                    raise HTTPException(403, "Read-only access.")
                return payload
        if payload.get("sub") != settings.ADMIN_USERNAME:
            raise HTTPException(401, "Sign in again.")
        if payload.get("role") not in {"SUPER_ADMIN", "ADMIN"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Administrative authentication required.",
            )
        return payload
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired administrative session.",
        )


@router.get("/lockout-status")
def get_lockout_status(request: Request):
    """Returns remaining lockout seconds for the requesting client IP."""
    _ensure_admin_host(request)
    client_ip = _get_client_ip(request)
    remaining = _check_ip_lockout(client_ip)
    return {
        "locked": remaining > 0,
        "retry_after": remaining,
        "max_attempts": MAX_FAILED_LOGIN_ATTEMPTS,
    }


@router.post("/login")
def login(req: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    _ensure_admin_host(request)
    client_ip = _get_client_ip(request)
    locked_remaining = _check_ip_lockout(client_ip)
    if locked_remaining > 0:
        mins, secs = divmod(locked_remaining, 60)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many failed login attempts. Please wait {mins}m {secs:02d}s before trying again.",
            headers={"Retry-After": str(locked_remaining)},
        )

    username = req.username.strip()
    owner = bool(username) and username == settings.ADMIN_USERNAME
    member = None if owner else team_member(db, username)
    is_owner_role = owner or bool(member and member.get("role") == "Owner")
    team_pw_ok = team_password_status() in ("configured", "same_as_owner")
    password = (settings.TEAM_PASSWORD if (member and team_pw_ok) else settings.ADMIN_PASSWORD) if is_owner_role else settings.TEAM_PASSWORD
    if member and not is_owner_role and not team_pw_ok:
        logging.getLogger(__name__).warning("Team login unavailable. Check TEAM_PASSWORD configuration.")
    valid = bool(password and (is_owner_role or (member and team_pw_ok))
                 and hmac.compare_digest(req.password.encode(), password.encode()))
    if valid:
        email = (settings.ADMIN_EMAIL if owner else member["email"]).strip().lower()
        if not re.fullmatch(r"[^@\s,;<>]+@[^@\s,;<>]+[.][^@\s,;<>]+", email):
            raise HTTPException(503, "Configure the account email before signing in.")
        if member and email == settings.ADMIN_EMAIL.strip().lower():
            raise HTTPException(409, "The team mailbox must differ from the owner mailbox.")
        identity = "owner" if owner else f"team:{member['id']}"
        key = hashlib.sha256(f"{identity}:{username.lower()}:{email}".encode()).hexdigest()
        if not req.code:
            _create_and_send_otp(db, key, email, username)
            return {"status":"otp_required", "masked_email":_mask_email(email)}
        valid = _verify_email_otp(db, key, req.code.strip())
    if not valid:
        attempts_left, lockout_sec = _record_failed_attempt(client_ip)
        if lockout_sec > 0:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many failed login attempts (3/3). Login locked for 2 minutes.",
                headers={"Retry-After": str(lockout_sec)},
            )
        attempt_word = "attempt" if attempts_left == 1 else "attempts"
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid administrative credentials. ({attempts_left} {attempt_word} remaining)",
        )


    expire = datetime.utcnow() + timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    login_name = username.lower() if member else settings.ADMIN_USERNAME
    login_role = "TEAM" if member else "SUPER_ADMIN"
    if owner:
        from app.api.routes.admin_ops import _ensure_tables
        _ensure_tables()
        db.execute(text("""INSERT INTO admin_login_history(user_email,role,ip_address,method,success)
                   VALUES(:email,'Owner',:ip,'email_otp',TRUE)"""), {"email":email,"ip":client_ip})
    if member:
        db.execute(text("UPDATE admin_team_users SET status='active', last_active_at=CURRENT_TIMESTAMP WHERE id=:id"), {"id":member["id"]})
        db.execute(text("""INSERT INTO admin_login_history(user_email,role,ip_address,method,success)
                   VALUES(:email,:role,:ip,'email_otp',TRUE)"""),
                   {"email":member["email"],"role":member["role"],"ip":client_ip})
    db.commit()
    _clear_failed_attempts(client_ip)
    payload = {
        "sub": login_name, "mfa": True, "method": "email_otp", "member": member["id"] if member else None,
        "role": login_role,
        "exp": expire,
    }
    token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)

    cookie_domain = None
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.cookie_secure_flag,
        samesite=settings.COOKIE_SAMESITE,
        domain=cookie_domain,
        max_age=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/",
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "username": login_name,
        "role": login_role,
    }


@router.post("/logout")
def logout(response: Response, request: Request):
    _ensure_admin_host(request)
    cookie_domain = None
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        domain=cookie_domain,
        path="/",
    )
    return {"status": "logged_out"}


@router.post("/newsletter/send-digest")
def trigger_newsletter_digest(_admin: str = Depends(require_admin)):
    from app.services.newsletter_service import send_digest_to_all
    return send_digest_to_all()
