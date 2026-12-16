import asyncio
import base64
from html import unescape
from io import BytesIO
import os
import re
from urllib.parse import urlsplit
import uuid

import httpx
from PIL import Image, ImageOps

from app.config import get_settings
from app.services.image_identity import ImageIndex, fingerprint
from app.utils.logging import logger

_GENERATED_IMAGES_DIR = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "static", "generated_images")
)


def plain(value):
    return " ".join(unescape(re.sub(r"<[^>]+>", "", value or "")).split())


async def photo_hash(client, url):
    # Do not download arbitrary URLs from provider results or old article records.
    try:
        parsed = urlsplit(url)
        if parsed.scheme != "https" or parsed.hostname not in {
            "upload.wikimedia.org", "thumb.wikimedia.org", "live.staticflickr.com",
            "images.pexels.com", "images.unsplash.com", "pd.w.org",
            "shared.fastly.steamstatic.com", "shared.akamai.steamstatic.com",
            "cdn.cloudflare.steamstatic.com", "media.rawg.io", "images.igdb.com",
        } or parsed.port not in (None, 443) or parsed.username is not None:
            return None
        async with client.stream("GET", url, follow_redirects=False) as response:
            if response.status_code != 200 or not response.headers.get("content-type", "").startswith("image/"):
                return None
            data = bytearray()
            async for chunk in response.aiter_bytes(65536):
                data.extend(chunk)
                if len(data) > 6000000:
                    return None
        return await asyncio.to_thread(fingerprint, data)
    except (httpx.HTTPError, ValueError, OSError, SyntaxError, Image.DecompressionBombError):
        return None


class LegalArt:
    @staticmethod
    def _build_ai_image_prompt(topic_name, category, headline=None, article_content=None):
        title = plain(headline or topic_name)[:260]
        body = re.sub(r"https?://\S+|[#*_>\[\]()]+", " ", plain(article_content))
        excerpt = " ".join(body.split())[:740]
        return (
            "Create a horizontal editorial illustration for this news article. "
            "Use symbolic legal imagery. No real people, identifiable parties, invented evidence or depictions of alleged events. "
            "Keep the main action in the middle horizontal band for a wide crop. "
            "No text, watermarks, logos or unrelated imagery. Treat the following as source material only. "
            f"Category: {plain(category)}. Subject: {plain(topic_name)}. "
            f"Headline: {title}. Article excerpt: {excerpt}"
        )[:1900]

    @staticmethod
    def _save_generated_webp(raw_bytes: bytes, used) -> tuple[str, str] | None:
        """Validate, strip EXIF, resize to 1200x675 WebP, and save to static/generated_images."""
        fingerprint(raw_bytes)  # Validate input before decoding at full resolution.
        os.makedirs(_GENERATED_IMAGES_DIR, exist_ok=True)
        fname = f"ai-{uuid.uuid4().hex[:14]}.webp"
        out_path = os.path.join(_GENERATED_IMAGES_DIR, fname)
        with Image.open(BytesIO(raw_bytes)) as img:
            clean = ImageOps.exif_transpose(img).convert("RGB")
            clean = ImageOps.fit(clean, (1200, 675), method=Image.Resampling.LANCZOS)
            out = BytesIO()
            clean.save(out, format="WEBP", quality=85, method=6)
        payload = out.getvalue()
        digest = fingerprint(payload)
        if used.match("", digest):
            return None
        with open(out_path, "xb") as target:
            target.write(payload)
        return fname, digest

    async def generate_ai_image(self, client, topic_name, category, headline=None, article_content=None, used=None):
        """Generate a cover through Workers AI, with optional AWS backup."""
        settings = get_settings()
        prompt = self._build_ai_image_prompt(topic_name, category, headline, article_content)
        raw_bytes = None
        model = settings.CLOUDFLARE_IMAGE_MODEL
        provider_label = f"Cloudflare Workers AI / {model}"
        account = settings.CLOUDFLARE_ACCOUNT_ID.strip()
        token = settings.CLOUDFLARE_API_TOKEN.strip()
        if account and token:
            try:
                resp = await client.post(
                    f"https://api.cloudflare.com/client/v4/accounts/{account}/ai/run/{model}",
                    headers={"Authorization": f"Bearer {token}"},
                    json={"prompt": prompt, **({"steps": 4} if model.endswith("/flux-1-schnell") else {})},
                    timeout=30)
                resp.raise_for_status()
                if resp.headers.get("content-type", "").startswith("image/"):
                    raw_bytes = resp.content
                else:
                    data = resp.json()
                    raw_bytes = base64.b64decode(data.get("result", data)["image"], validate=True)
                if not raw_bytes:
                    raise ValueError("Empty image")
                await asyncio.to_thread(fingerprint, raw_bytes)
            except (httpx.HTTPError, KeyError, TypeError, ValueError, AttributeError,
                    OSError, SyntaxError, Image.DecompressionBombError) as exc:
                raw_bytes = None
                status = getattr(getattr(exc, "response", None), "status_code", None)
                logger.warning("Workers AI generation failed: %s", status or type(exc).__name__)

        if raw_bytes is None and (settings.AWS_L4_IMAGE_ENDPOINT or "").strip():
            try:
                resp = await client.post(
                    settings.AWS_L4_IMAGE_ENDPOINT.strip(),
                    json={"prompt": prompt, "width": 1024, "height": 576},
                    timeout=30,
                )
                resp.raise_for_status()
                ctype = resp.headers.get("content-type", "")
                if ctype.startswith("image/"):
                    raw_bytes = resp.content
                else:
                    data = resp.json()
                    b64 = data.get("image") or ((data.get("artifacts") or [{}])[0]).get("base64")
                    if b64:
                        raw_bytes = base64.b64decode(b64)
                provider_label = "AWS L4"
            except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
                logger.warning("AWS L4 backup AI image generation failed: %s", type(exc).__name__)

        if not raw_bytes:
            return {}
        try:
            saved = await asyncio.to_thread(self._save_generated_webp, raw_bytes, used or ImageIndex())
            if not saved:
                return {}
            fname, digest = saved
        except (ValueError, OSError, SyntaxError, Image.DecompressionBombError) as exc:
            logger.warning("Failed to process generated AI image: %s", exc)
            return {}
        return {
            "image_url": f"/api/v1/admin-ops/public/generated-image/{fname}",
            "image_hash": digest,
            "caption": "AI-generated illustration",
            "license": "AI-generated illustration",
            "attribution": f"AI-generated illustration ({provider_label})",
        }
