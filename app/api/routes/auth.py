"""
Admin Authentication routes & JWT dependency with Bearer + HTTPS cookie support.
"""

import hashlib
import hmac
import json
import threading
import time
from datetime import datetime, timedelta
from typing import Any, Dict, Optional, Tuple
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database.session import SessionLocal, get_db
from app.database.models import AdminUser, SystemSetting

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


def hash_pw(pw: str) -> str:
    return hashlib.sha256(pw.encode("utf-8")).hexdigest()


def require_admin(
    request: Request,
    creds: Optional[HTTPAuthorizationCredentials] = Depends(_bearer_scheme),
) -> Dict[str, Any]:
    """Validates admin Bearer JWT (or HttpOnly session cookie)."""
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
        return payload
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired administrative session.",
        )


@router.get("/lockout-status")
def get_lockout_status(request: Request):
    """Returns remaining lockout seconds for the requesting client IP."""
    client_ip = _get_client_ip(request)
    remaining = _check_ip_lockout(client_ip)
    return {
        "locked": remaining > 0,
        "retry_after": remaining,
        "max_attempts": MAX_FAILED_LOGIN_ATTEMPTS,
    }


@router.post("/login")
def login(req: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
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
    user = db.query(AdminUser).filter(AdminUser.username == username).first()

    env_match = (
        hmac.compare_digest(username, settings.ADMIN_USERNAME)
        and hmac.compare_digest(req.password, settings.ADMIN_PASSWORD)
    )
    db_match = bool(user and user.is_active and hmac.compare_digest(user.password_hash, hash_pw(req.password)))

    if env_match and not db_match:
        # Auto-seed or sync configured .env admin credentials cleanly
        if not user:
            user = AdminUser(
                username=settings.ADMIN_USERNAME,
                password_hash=hash_pw(settings.ADMIN_PASSWORD),
                role="SUPER_ADMIN",
                is_active=True,
            )
            db.add(user)
        else:
            user.password_hash = hash_pw(settings.ADMIN_PASSWORD)
            user.is_active = True
        db.commit()
        db.refresh(user)
    elif not db_match:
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

    _clear_failed_attempts(client_ip)

    expire = datetime.utcnow() + timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": user.username,
        "role": user.role,
        "exp": expire,
    }
    token = jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)

    cookie_domain = (
        settings.COOKIE_DOMAIN
        if settings.APP_ENV == "production" and settings.COOKIE_DOMAIN
        else None
    )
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
        "username": user.username,
        "role": user.role,
    }


@router.post("/logout")
def logout(response: Response):
    cookie_domain = (
        settings.COOKIE_DOMAIN
        if settings.APP_ENV == "production" and settings.COOKIE_DOMAIN
        else None
    )
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        domain=cookie_domain,
        path="/",
    )
    return {"status": "logged_out"}
