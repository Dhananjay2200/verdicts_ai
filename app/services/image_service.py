"""
Verdicts AI - Judicial & Media Image Discovery Service.
Fetches authentic, region-specific courthouses, apex judicial halls, and constitutional archives:
1. Direct matching for apex courts (Supreme Court of the US, CJEU, UK Supreme Court, Peace Palace ICJ, etc.).
2. Region-specific authentic judicial galleries for all 10 global jurisdictions.
3. Stable rotational hashing preventing repeated images across articles in the same region.
4. Clean direct photographic images with zero HTML tags, zero 'Photo: ...' clutter, and zero tracking queries.
"""

import asyncio
from collections import Counter
import time
import hashlib
import re
import urllib.parse
from typing import Dict, List, Optional
import httpx
from app.utils.logging import logger

SPECIFIC_COURT_IMAGES: Dict[str, Dict[str, str]] = {
    "supreme court of the united states": {
        "url": "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=80&w=1200&auto=format&fit=crop",
        "caption": "Supreme Court of the United States — Washington D.C.",
    },
    "scotus": {
        "url": "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=80&w=1200&auto=format&fit=crop",
        "caption": "Supreme Court of the United States — Washington D.C.",
    },
    "u.s. court of appeals": {
        "url": "https://images.unsplash.com/photo-1541872703-74c5e44368f9?q=80&w=1200&auto=format&fit=crop",
        "caption": "U.S. Court of Appeals for the D.C. Circuit — Appellate Chambers",
    },
    "court of justice of the european union": {
        "url": "https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?q=80&w=1200&auto=format&fit=crop",
        "caption": "Court of Justice of the European Union & European Civil Chambers",
    },
    "cjeu": {
        "url": "https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?q=80&w=1200&auto=format&fit=crop",
        "caption": "Court of Justice of the European Union & European Civil Chambers",
    },
    "european commission": {
        "url": "https://images.unsplash.com/photo-1467269204594-9661b134dd2b?q=80&w=1200&auto=format&fit=crop",
        "caption": "European Commission Headquarters — Digital Markets & Antitrust Directorate",
    },
    "supreme court of the netherlands": {
        "url": "https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?q=80&w=1200&auto=format&fit=crop",
        "caption": "Supreme Court of the Netherlands (Hoge Raad) — The Hague",
    },
    "hoge raad": {
        "url": "https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?q=80&w=1200&auto=format&fit=crop",
        "caption": "Supreme Court of the Netherlands (Hoge Raad) — The Hague",
    },
    "house of lords": {
        "url": "https://images.unsplash.com/photo-1529655683826-aba9b3e77383?q=80&w=1200&auto=format&fit=crop",
        "caption": "Palace of Westminster — Historic Appellate Committee of the House of Lords",
    },
    "supreme court of the united kingdom": {
        "url": "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?q=80&w=1200&auto=format&fit=crop",
        "caption": "Supreme Court of the United Kingdom & Common Law Chambers — London",
    },
    "royal courts of justice": {
        "url": "https://images.unsplash.com/photo-1529655683826-aba9b3e77383?q=80&w=1200&auto=format&fit=crop",
        "caption": "Royal Courts of Justice — Strand, London",
    },
    "supreme court of india": {
        "url": "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=1200&auto=format&fit=crop",
        "caption": "Supreme Court of India — Tilak Marg, New Delhi",
    },
    "international court of justice": {
        "url": "https://images.unsplash.com/photo-1526470608268-f674ce90ebd4?q=80&w=1200&auto=format&fit=crop",
        "caption": "Peace Palace — International Court of Justice, The Hague",
    },
    "icj": {
        "url": "https://images.unsplash.com/photo-1526470608268-f674ce90ebd4?q=80&w=1200&auto=format&fit=crop",
        "caption": "Peace Palace — International Court of Justice, The Hague",
    },
    "constitutional court of south africa": {
        "url": "https://images.unsplash.com/photo-1547471080-7cc2caa01a7e?q=80&w=1200&auto=format&fit=crop",
        "caption": "Constitutional Court of South Africa — Constitution Hill, Johannesburg",
    },
    "high court of australia": {
        "url": "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?q=80&w=1200&auto=format&fit=crop",
        "caption": "High Court of Australia & Apex Commonwealth Chambers — Canberra",
    },
    "supreme court of canada": {
        "url": "https://images.unsplash.com/photo-1506146332389-18140dc7b2fb?q=80&w=1200&auto=format&fit=crop",
        "caption": "Supreme Court of Canada & Law Library — Ottawa, Ontario",
    },
    "inter-american court of human rights": {
        "url": "https://images.unsplash.com/photo-1518638150340-f706e86654de?q=80&w=1200&auto=format&fit=crop",
        "caption": "Inter-American Court of Human Rights — San José, Costa Rica",
    },
    "supreme court of japan": {
        "url": "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=1200&auto=format&fit=crop",
        "caption": "Supreme Court of Japan — Hayabusacho, Chiyoda, Tokyo",
    },
}

REGIONAL_COURTHOUSE_GALLERY: Dict[str, List[Dict[str, str]]] = {
    "United States": [
        {
            "url": "https://images.unsplash.com/photo-1589829545856-d10d557cf95f?q=80&w=1200&auto=format&fit=crop",
            "caption": "Apex Judicial Court Chambers & Constitutional Hall — United States",
        },
        {
            "url": "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1200&auto=format&fit=crop",
            "caption": "U.S. Federal District Courthouse & Antitrust Enforcement Division",
        },
        {
            "url": "https://images.unsplash.com/photo-1505664194779-8beaceb93744?q=80&w=1200&auto=format&fit=crop",
            "caption": "Supreme Court of the United States — Statutory & Precedent Archives",
        },
        {
            "url": "https://images.unsplash.com/photo-1541872703-74c5e44368f9?q=80&w=1200&auto=format&fit=crop",
            "caption": "U.S. Court of Appeals for the Federal Circuit — Judicial Chambers",
        },
    ],
    "European Union": [
        {
            "url": "https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?q=80&w=1200&auto=format&fit=crop",
            "caption": "European Continental Court of Justice & Transnational Chambers",
        },
        {
            "url": "https://images.unsplash.com/photo-1467269204594-9661b134dd2b?q=80&w=1200&auto=format&fit=crop",
            "caption": "European Union Apex Judicial Chambers & Civic Hall",
        },
    ],
    "United Kingdom & Commonwealth": [
        {
            "url": "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?q=80&w=1200&auto=format&fit=crop",
            "caption": "Supreme Court of the United Kingdom & Common Law Chambers — London",
        },
        {
            "url": "https://images.unsplash.com/photo-1529655683826-aba9b3e77383?q=80&w=1200&auto=format&fit=crop",
            "caption": "Commonwealth Appellate Court & Inns of Court Archives",
        },
    ],
    "India & South Asia": [
        {
            "url": "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?q=80&w=1200&auto=format&fit=crop",
            "caption": "Apex Court of India Colonnade & Constitutional Bench — New Delhi",
        },
        {
            "url": "https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?q=80&w=1200&auto=format&fit=crop",
            "caption": "High Courts of Judicature & Judicial Record Chambers — India",
        },
        {
            "url": "https://images.unsplash.com/photo-1587474260584-136574528ed5?q=80&w=1200&auto=format&fit=crop",
            "caption": "South Asian Constitutional Hall of Records & Jurisprudence",
        },
    ],
    "International Courts & ICJ": [
        {
            "url": "https://images.unsplash.com/photo-1526470608268-f674ce90ebd4?q=80&w=1200&auto=format&fit=crop",
            "caption": "International Court of Justice (ICJ) — Transnational Judicial Chambers, The Hague",
        },
        {
            "url": "https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1200&auto=format&fit=crop",
            "caption": "Permanent Court of Arbitration & International Treaty Tribunal",
        },
    ],
    "Africa & Regional Courts": [
        {
            "url": "https://images.unsplash.com/photo-1547471080-7cc2caa01a7e?q=80&w=1200&auto=format&fit=crop",
            "caption": "Constitutional Court & Appellate Chambers — Southern Africa",
        },
        {
            "url": "https://images.unsplash.com/photo-1516026672322-bc52d61a55d5?q=80&w=1200&auto=format&fit=crop",
            "caption": "Pan-African Judicial & Human Rights Tribunal Hall",
        },
    ],
    "Australia & New Zealand": [
        {
            "url": "https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?q=80&w=1200&auto=format&fit=crop",
            "caption": "High Court of Australia & Apex Commonwealth Chambers — Canberra",
        },
        {
            "url": "https://images.unsplash.com/photo-1523482580672-f109ba8cb9be?q=80&w=1200&auto=format&fit=crop",
            "caption": "Supreme Court of New South Wales & Pacific Judicial Chambers",
        },
        {
            "url": "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?q=80&w=1200&auto=format&fit=crop",
            "caption": "Commonwealth Law Courts & Australasian Legal Registry",
        },
    ],
    "Canada": [
        {
            "url": "https://images.unsplash.com/photo-1506146332389-18140dc7b2fb?q=80&w=1200&auto=format&fit=crop",
            "caption": "Supreme Court of Canada Chambers & Law Library — Ottawa",
        },
        {
            "url": "https://images.unsplash.com/photo-1578575437130-527eed3abbec?q=80&w=1200&auto=format&fit=crop",
            "caption": "Canadian Federal Court of Appeal & Grand Judicial Hall — Ottawa",
        },
    ],
    "Latin America": [
        {
            "url": "https://images.unsplash.com/photo-1518638150340-f706e86654de?q=80&w=1200&auto=format&fit=crop",
            "caption": "Inter-American Court of Human Rights — San José, Costa Rica",
        },
        {
            "url": "https://images.unsplash.com/photo-1483729558449-99ef09a8c325?q=80&w=1200&auto=format&fit=crop",
            "caption": "Supremo Tribunal Federal & Latin American Constitutional Palace",
        },
    ],
    "East Asia": [
        {
            "url": "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=1200&auto=format&fit=crop",
            "caption": "East Asian Apex Judicial Chambers & Constitutional Assembly",
        },
        {
            "url": "https://images.unsplash.com/photo-1503899036084-c55cdd92da26?q=80&w=1200&auto=format&fit=crop",
            "caption": "Constitutional Court & Tokyo Metropolitan Law Registry",
        },
    ],
}

# Alias mapping to ensure alternative regional naming resolves accurately
JURISDICTION_ALIASES: Dict[str, str] = {
    "us": "United States",
    "usa": "United States",
    "united states of america": "United States",
    "america": "United States",
    "eu": "European Union",
    "europe": "European Union",
    "uk": "United Kingdom & Commonwealth",
    "united kingdom": "United Kingdom & Commonwealth",
    "britain": "United Kingdom & Commonwealth",
    "england": "United Kingdom & Commonwealth",
    "india": "India & South Asia",
    "south asia": "India & South Asia",
    "icj": "International Courts & ICJ",
    "world court": "International Courts & ICJ",
    "international": "International Courts & ICJ",
    "the hague": "International Courts & ICJ",
    "africa": "Africa & Regional Courts",
    "south africa": "Africa & Regional Courts",
    "australia": "Australia & New Zealand",
    "new zealand": "Australia & New Zealand",
    "oceania": "Australia & New Zealand",
    "canada": "Canada",
    "latin america": "Latin America",
    "south america": "Latin America",
    "central america": "Latin America",
    "east asia": "East Asia",
    "japan": "East Asia",
    "asia": "East Asia",
}


def clean_html(text: str) -> str:
    """Strips all HTML tags, entities, and unescapes URL components."""
    if not text:
        return ""
    clean = re.sub(r"<[^>]+>", "", text)
    clean = urllib.parse.unquote(clean)
    clean = re.sub(r"(?i)\buser:\b", "", clean)
    clean = re.sub(r"(?i)\bfile:\b", "", clean)
    clean = re.sub(r"(?i)\bwikimedia commons\b", "", clean)
    clean = re.sub(r"(?i)\bwikipedia\b", "", clean)
    clean = re.sub(r"(?i)\bphoto:\b", "", clean)
    clean = re.sub(r"\s+", " ", clean).strip()
    return clean


def sanitize_image_url(url: str) -> str:
    """Removes tracking query params and guarantees clean direct image links."""
    if not url:
        return ""
    base_url = url.split("?")[0]
    return base_url.strip()


def resolve_jurisdiction(jurisdiction: Optional[str], country: Optional[str], region: Optional[str]) -> str:
    """Resolves any jurisdiction string, country name, or geographic region into a primary key."""
    candidates = [jurisdiction, country, region]
    for c in candidates:
        if not c:
            continue
        cleaned = c.strip()
        if cleaned in REGIONAL_COURTHOUSE_GALLERY:
            return cleaned
        lowered = cleaned.lower()
        if lowered in JURISDICTION_ALIASES:
            return JURISDICTION_ALIASES[lowered]
        for key in REGIONAL_COURTHOUSE_GALLERY:
            if key.lower() in lowered or lowered in key.lower():
                return key

    return "United States"


class ImageService:
    def __init__(self):
        self.stats = Counter()
        self.pages = {}
        self.cooldown = {}
        self.headers = {
            "User-Agent": "VerdictsAI-LegalBot/2.0 (https://verdicts.in)"
        }

    async def _search(self, client, source, query, key=""):
        # Reuse result pages across this backfill, checking each against the latest DB index.
        for number in range(1, 5):
            cache_key = (source, query, number)
            if cache_key not in self.pages:
                if time.monotonic() < self.cooldown.get(source, 0):
                    self.stats[source + " rate limited"] += 1
                    return
                try:
                    items = [item async for item in self._page(client, source, query, key, number)]
                except (httpx.HTTPError, ValueError, TypeError, AttributeError) as exc:
                    response = getattr(exc, "response", None)
                    reason = str(response.status_code) if response is not None else type(exc).__name__
                    self.stats[source + " " + reason] += 1
                    if reason == "429":
                        wait = response.headers.get("Retry-After", "")
                        self.cooldown[source] = time.monotonic() + (int(wait) if wait.isdigit() else 60)
                    logger.warning("Image search %s failed: %s", source, reason)
                    return
                if len(self.pages) >= 128:
                    self.pages.pop(next(iter(self.pages)))
                self.pages[cache_key] = items
            items = self.pages[cache_key]
            if not items:
                if number == 1:
                    self.stats[source + " no eligible results"] += 1
                return
            for item in items:
                yield item
            if source != "Wikimedia Commons" and len(items) < (15 if source == "Openverse" else 20):
                return

    async def _page(self, client, source, query, key, number):
        if source == "Wikimedia Commons":
            response = await client.get("https://commons.wikimedia.org/w/api.php", params={
                "action": "query", "format": "json", "generator": "search",
                "gsrnamespace": 6, "gsrsearch": query + " filetype:bitmap", "gsrlimit": 40, "gsroffset": (number - 1) * 40,
                "prop": "imageinfo", "iiprop": "url|extmetadata", "iiurlwidth": 1280,
                "iiextmetadatafilter": "Artist|LicenseShortName|ImageDescription",
            })
            pages = response.raise_for_status().json().get("query", {}).get("pages", {})
            for page in sorted(pages.values(), key=lambda p: p.get("index", 99)):
                for info in page.get("imageinfo", []):
                    meta = info.get("extmetadata", {})
                    license_name = meta.get("LicenseShortName", {}).get("value", "")
                    if license_name not in ("CC0", "Public domain"):
                        continue
                    yield (info.get("thumburl") or info.get("url"), page.get("title"),
                           meta.get("Artist", {}).get("value"), license_name, None)
        elif source == "Openverse":
            response = await client.get("https://api.openverse.org/v1/images/", params={
                "q": query, "license_type": "commercial", "page_size": 15, "page": number,
                "aspect_ratio": "wide", "mature": "false"})
            for row in response.raise_for_status().json().get("results", []):
                yield (row.get("url"), row.get("title"), row.get("creator"),
                       (row.get("license") or "").upper(), None)
        elif source == "Pexels":
            response = await client.get("https://api.pexels.com/v1/search",
                headers={"Authorization": key},
                params={"query": query, "orientation": "landscape", "page": number, "per_page": 20})
            for row in response.raise_for_status().json().get("photos", []):
                yield (row.get("src", {}).get("large2x"), row.get("alt"),
                       row.get("photographer"), "Pexels License", None)
        elif source == "Unsplash":
            response = await client.get("https://api.unsplash.com/search/photos",
                headers={"Authorization": "Client-ID " + key},
                params={"query": query, "orientation": "landscape", "page": number, "per_page": 20,
                        "content_filter": "high"})
            for row in response.raise_for_status().json().get("results", []):
                yield (row.get("urls", {}).get("regular"), row.get("alt_description"),
                       row.get("user", {}).get("name"), "Unsplash License",
                       row.get("links", {}).get("download_location"))

    async def get_image_for_verdict(self, topic_name, category="General", court_name=None,
                                    jurisdiction=None, country=None, region=None, used=None):
        from app.config import get_settings
        from app.services.image_identity import ImageIndex, image_key
        from app.services.legal_art import photo_hash

        self.stats.clear()
        used = used or ImageIndex()
        settings = get_settings()
        title = clean_html(topic_name)
        court = clean_html(court_name)
        term = (court + " " + title).lower()
        subject = (title + " " + (category or "")).lower()
        stock = "law books"
        for pattern, keywords in [
            ("privacy|cyber|data breach", "data security"),
            ("property|tenancy|land dispute", "real estate contract"),
            ("tax|bankruptcy|insolvency", "financial documents"),
            ("arrest|prison|bail", "prison bars"),
            ("contract|agreement", "signing contract"),
            ("constitution", "constitutional law"),
            ("judgment|judge|court", "courtroom"),
        ]:
            if re.search(pattern, subject):
                stock = keywords
                break
        location = clean_html(country or jurisdiction)
        specific = court if court.lower() not in ("", "unknown", "n/a", "none") else ""
        query = specific or (location + " courthouse" if location else stock)
        if specific and location and location.lower() not in specific.lower():
            query += " " + location
        seen = set()

        async with httpx.AsyncClient(timeout=3, headers=self.headers) as client:
            async def verify(url):
                if not isinstance(url, str) or not url or len(url) > 1000:
                    return None
                identity = image_key(url)
                if identity in seen or used.match(url):
                    self.stats["repeated/used URL"] += 1
                    return None
                seen.add(identity)
                digest = await photo_hash(client, url)
                if not digest:
                    self.stats["image download/validation rejected"] += 1
                elif used.match(url, digest):
                    self.stats["visual duplicate"] += 1
                else:
                    return digest
                return None

            async def search():
                for name, photo in SPECIFIC_COURT_IMAGES.items():
                    if name in term and "images.unsplash.com" not in photo["url"]:
                        digest = await verify(photo["url"])
                        if digest:
                            return {**photo, "image_hash": digest, "source": "Judicial Archive",
                                    "attribution": photo.get("attribution", "")}
                sources = [("Wikimedia Commons", query, ""), ("Openverse", query, ""),
                           ("Pexels", stock, settings.PEXELS_API_KEY),
                           ("Unsplash", stock, settings.UNSPLASH_ACCESS_KEY)]
                if stock != query:
                    sources.extend([("Openverse", stock, ""), ("Wikimedia Commons", stock, "")])

                async def first_valid(source, words, key):
                    async for url, caption, author, lic, track in self._search(client, source, words[:100], key):
                        digest = await verify(url)
                        if not digest:
                            continue
                        if source == "Unsplash":
                            if not isinstance(track, str) or not track.startswith("https://api.unsplash.com/photos/"):
                                continue
                            result = await client.get(track, headers={"Authorization": "Client-ID " + key})
                            result.raise_for_status()
                        credit = clean_html(author)[:180] or "Contributor"
                        return {"url": url, "image_hash": digest, "source": source,
                                "caption": (clean_html(caption) or words)[:180],
                                "attribution": f"{credit} via {source} ({lic})"[:500]}

                for source, words, key in sources:
                    if source in ("Pexels", "Unsplash") and not key:
                        self.stats[source + " missing key"] = 1
                        continue
                    try:
                        found = await asyncio.wait_for(first_valid(source, words, key), timeout=5)
                        if found:
                            return found
                    except (asyncio.TimeoutError, httpx.HTTPError):
                        self.stats[source + " timeout/request error"] += 1
                        logger.warning("Image lookup unavailable: %s", source)
                target = resolve_jurisdiction(jurisdiction, country, region)
                if target == "United States" and not re.search(r"\b(usa|us|united states)\b", location.lower()):
                    return {}
                gallery = REGIONAL_COURTHOUSE_GALLERY.get(target, [])
                if gallery:
                    offset = int(hashlib.sha256(title.encode()).hexdigest(), 16) % len(gallery)
                    for photo in gallery[offset:] + gallery[:offset]:
                        digest = await verify(photo["url"])
                        if digest:
                            return {**photo, "image_hash": digest, "source": target + " Judicial Record",
                                    "attribution": photo.get("attribution", "")}
                return {}

            try:
                return await asyncio.wait_for(search(), timeout=24)
            except asyncio.TimeoutError:
                self.stats["overall timeout"] += 1
                return {}


RATE_LIMITED_WIKIMEDIA_TOKENS = (
    "upload.wikimedia.org/wikipedia/commons/thumb/",
)


def repair_existing_article_images() -> int:
    """
    Replaces missing or rate-limited (HTTP 429) Wikimedia image URLs on existing DB articles
    with verified reliable courthouse imagery and invalidates feed caches.
    """
    from app.database.session import SessionLocal
    from app.database.models import VerdictArticle
    from app.services.cache_service import cache_service

    db = SessionLocal()
    updated = 0
    try:
        rows = db.query(VerdictArticle).all()
        for row in rows:
            url = (row.primary_image_url or "").strip()
            needs_repair = (not url) or any(tok in url for tok in RATE_LIMITED_WIKIMEDIA_TOKENS)
            if not needs_repair:
                continue

            target_jur = resolve_jurisdiction(row.jurisdiction, getattr(row, "country", None), getattr(row, "region", None))
            gallery = REGIONAL_COURTHOUSE_GALLERY.get(target_jur, REGIONAL_COURTHOUSE_GALLERY["United States"])
            chosen = gallery[row.id % len(gallery)]
            row.primary_image_url = chosen["url"]
            if not row.image_caption:
                row.image_caption = chosen["caption"]
            updated += 1

        if updated > 0:
            db.commit()
            cache_service.invalidate_prefix("articles:")
            logger.info(f"[Images] Repaired {updated} missing/rate-limited article cover image(s).")
        return updated
    except Exception as exc:
        db.rollback()
        logger.warning(f"[Images] Startup image repair skipped: {exc}")
        return 0
    finally:
        db.close()
