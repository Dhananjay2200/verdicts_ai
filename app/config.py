"""
Verdicts AI - Application Configuration Module.
"""

from functools import lru_cache
import json
import secrets
from typing import Any, List, Literal, Optional
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # App Settings
    APP_NAME: str = "Verdicts AI"
    APP_ENV: Literal["development", "testing", "production"] = "development"
    DEBUG: bool = False
    HOST: str = "127.0.0.1"
    PORT: int = 8088
    SITE_URL: str = "https://verdicts.in"
    FRONTEND_URL: str = "https://verdicts.in"
    ALLOWED_HOSTS: str = "admin.verdicts.in,verdicts.in,www.verdicts.in,127.0.0.1,localhost"
    CORS_ORIGINS: str = "https://verdicts.in,https://www.verdicts.in,http://127.0.0.1:5175,http://localhost:5175"

    @field_validator("DEBUG", mode="before")
    @classmethod
    def parse_debug(cls, v: Any) -> bool:
        if isinstance(v, bool):
            return v
        if isinstance(v, str):
            clean_val = v.strip().lower()
            if clean_val in ("true", "1", "t", "yes", "y", "dev", "development"):
                return True
            if clean_val in ("false", "0", "f", "no", "n", "release", "prod", "production"):
                return False
        return bool(v)

    # NVIDIA NIM / LLM Configuration
    NVIDIA_API_KEY: str = "nvapi-placeholder"
    NVIDIA_BASE_URL: str = "https://integrate.api.nvidia.com/v1"
    NVIDIA_MODEL_NAME: str = "nvidia/nemotron-3.5-bolt-e4b"
    LLM_TEMPERATURE: float = 0.7
    LLM_MAX_TOKENS: int = 4096
    LLM_TIMEOUT: int = 60

    # Research & Search API Configuration
    CLOUDFLARE_ACCOUNT_ID: str = ""
    CLOUDFLARE_API_TOKEN: str = ""
    CLOUDFLARE_IMAGE_MODEL: str = Field(default="@cf/black-forest-labs/flux-1-schnell", pattern=r"^@[\w-]+/[\w.-]+/[\w.-]+$")
    AWS_L4_IMAGE_ENDPOINT: str = ""
    GROQ_API_KEY: str = ""
    NVIDIA_FALLBACK_MODEL: str = ""
    GA4_MEASUREMENT_ID: str = ""
    GA4_PROPERTY_ID: str = ""
    GOOGLE_APPLICATION_CREDENTIALS: str = ""
    LECTO_API_KEY: str = ""
    LECTO_CHARACTER_LIMIT: int = 450000
    GOOGLE_TRANSLATE_API_KEY: str = ""
    GOOGLE_TRANSLATE_MONTHLY_CHARS: int = 450000
    TAVILY_API_KEY: str = ""
    TAVILY_SEARCH_DEPTH: str = "advanced"

    # Permitted Image Provider Keys (Wikimedia Commons is default free provider)
    UNSPLASH_ACCESS_KEY: str = ""
    PEXELS_API_KEY: str = ""

    # PostgreSQL Database Configuration
    DATABASE_URL: str = "postgresql+psycopg2://postgres:postgres@localhost:5432/verdicts_ai"
    DB_POOL_SIZE: int = 15
    DB_MAX_OVERFLOW: int = 30
    DB_ECHO: bool = False

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def sanitize_database_url(cls, v: Any) -> Any:
        """
        Normalizes Render/Heroku 'postgres://' schemes to 'postgresql://' for SQLAlchemy 2.0
        and auto-encodes special characters like '#' in database passwords.
        """
        if isinstance(v, str) and "://" in v:
            if v.startswith("postgres://"):
                v = "postgresql://" + v[len("postgres://"):]
            scheme, rest = v.split("://", 1)
            if "@" in rest:
                userinfo, hostinfo = rest.rsplit("@", 1)
                if ":" in userinfo:
                    user, pwd = userinfo.split(":", 1)
                    if "#" in pwd:
                        pwd = pwd.replace("#", "%23")
                    return f"{scheme}://{user}:{pwd}@{hostinfo}"
        return v

    # Production Limits & Quality Gates
    DAILY_ARTICLE_LIMIT: int = 200
    DEFAULT_QUALITY_THRESHOLD: float = 8.0
    AUTO_START_AUTOMATION: bool = True

    # Admin Portal Authentication & HTTPS Cookie Settings (Compulsory from .env)
    ADMIN_USERNAME: str = ""
    TEAM_PASSWORD: str = ""
    ADMIN_EMAIL: str = ""
    ADMIN_PASSWORD: str = ""
    JWT_SECRET_KEY: str = Field(default_factory=lambda: secrets.token_urlsafe(32))
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 15
    COOKIE_DOMAIN: str = ".verdicts.in"
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"
    COOKIE_SECURE: Optional[bool] = None

    # Public passwordless authentication
    GOOGLE_CLIENT_ID: str = ""
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = ""
    SMTP_USE_TLS: bool = True
    CONTACT_TO_EMAIL: str = ""

    @property
    def cookie_secure_flag(self) -> bool:
        if self.COOKIE_SECURE is not None:
            return self.COOKIE_SECURE
        return self.APP_ENV == "production"

    @property
    def cors_origins_list(self) -> List[str]:
        raw = (self.CORS_ORIGINS or "").strip()
        origins: List[str] = []
        if raw.startswith("["):
            try:
                parsed = json.loads(raw)
                if isinstance(parsed, list):
                    origins = [str(o).strip().rstrip("/") for o in parsed if str(o).strip()]
            except Exception:
                origins = []
        if not origins:
            origins = [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]

        if "*" in origins:
            return ["*"]

        for base in ("https://admin.verdicts.in", "https://verdicts.in", "https://www.verdicts.in", self.SITE_URL, self.FRONTEND_URL):
            clean = (base or "").strip().rstrip("/")
            if clean and clean not in origins:
                origins.append(clean)
        return origins

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


@lru_cache()
def get_settings() -> Settings:
    return Settings()
