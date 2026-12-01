"""
Admin Authentication routes & JWT dependency with Bearer + HTTPS cookie support.
"""

import hashlib
import hmac
from datetime import datetime, timedelta
from typing import Any, Dict, Optional
import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database.session import get_db
from app.database.models import AdminUser

router = APIRouter(prefix="/auth", tags=["Auth"])
settings = get_settings()
SESSION_COOKIE_NAME = "verdicts_admin_session"
_bearer_scheme = HTTPBearer(auto_error=False)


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


@router.post("/login")
def login(req: LoginRequest, response: Response, db: Session = Depends(get_db)):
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
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid administrative credentials.",
        )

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
