"""Verdicts-local duplicate checks. Events describe actual blocked attempts."""
from hashlib import sha256
from urllib.parse import urlsplit, parse_qsl, urlencode
import re
from datetime import datetime, timedelta
from app.database.models import DeskDecision, VerdictArticle, VerdictSource, VerdictTopic


def source_key(url):
    if not url:
        return None
    parts = urlsplit(url)
    if not parts.hostname or parts.scheme not in ("http", "https"):
        return None
    params = sorted((k, v) for k,v in parse_qsl(parts.query)
                    if not k.lower().startswith("utm_") and k.lower() not in ("fbclid", "gclid"))
    canonical = parts.hostname.removeprefix("www.") + parts.path.rstrip("/") + "?" + urlencode(params)
    return sha256(canonical.encode()).hexdigest()


DISCOVERY_SKIP = "Discovery: known headline"


def blocked(db, layer, reason):
    db.add(DeskDecision(layer=layer, reason=reason))
    db.commit()
    return {"is_duplicate": True, "status": "DUPLICATE_REJECTED"}


def prior_topic(db, topic):
    key = source_key(topic.get("source_url"))
    if key and db.get(VerdictSource, key):
        return blocked(db, 1, "Source URL")
    canonical = topic.get("canonical_name")
    if canonical and db.query(VerdictTopic.id).filter_by(canonical_name=canonical, status="GENERATED").first():
        return blocked(db, 2, "Topic key")


def shingles(content):
    words = re.findall(r"\w+", (content or "").casefold())
    return set(zip(*(words[i:] for i in range(5))))


def prior_article(db, state):
    article = state["article"]
    slug = (state.get("seo") or {}).get("slug")
    title = article.get("title", "").strip().casefold()
    if slug and db.query(VerdictArticle.id).filter_by(slug=slug).first():
        return blocked(db,4,"Slug")
    recent = datetime.utcnow() - timedelta(days=90)
    rows = db.query(VerdictArticle.title).filter(VerdictArticle.created_at >= recent)
    if title and any(title == row.title.strip().casefold() for row in rows):
        return blocked(db,4,"Title")
    current = shingles(article.get("content"))
    if len(current) >= 40:
        bodies = db.query(VerdictArticle.content).filter_by(status="PUBLISHED").order_by(
            VerdictArticle.published_at.desc()).limit(500)
        for row in bodies.yield_per(10):
            other = shingles(row.content)
            if len(current & other) > 0.30 * len(current | other):
                return blocked(db,3,"Five-word overlap")
