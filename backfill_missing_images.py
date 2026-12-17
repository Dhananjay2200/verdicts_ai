"""Preview or fill missing published Verdicts covers, newest first."""
import argparse
import asyncio

from sqlalchemy import func
from app.database.models import VerdictArticle as Article
from app.services.image_identity import ImageIndex, reserve_image
from app.services.image_service import ImageService


async def confirmed_missing(client, url):
    """Only replace confirmed losses. Leave redirects, rate limits and outages alone."""
    import httpx
    import re
    from pathlib import Path
    from urllib.parse import urlsplit

    generated = re.fullmatch(r"/api/v1/admin-ops/public/generated-image/([\w-]+\.webp)", url)
    if generated:
        from app.services.legal_art import _GENERATED_IMAGES_DIR
        try:
            (Path(_GENERATED_IMAGES_DIR) / generated[1]).stat()
        except FileNotFoundError:
            return True
        except OSError:
            return False
        return False
    try:
        parts = urlsplit(url)
        if parts.scheme != "https" or parts.netloc.lower() not in {
            "upload.wikimedia.org", "thumb.wikimedia.org", "live.staticflickr.com",
            "images.pexels.com", "images.unsplash.com", "pd.w.org",
        }:
            return False
        async with client.stream("GET", url, follow_redirects=False) as response:
            return response.status_code in (404, 410)
    except (ValueError, httpx.HTTPError):
        return False


async def run(session, args):
    import httpx
    missing = func.trim(func.coalesce(Article.primary_image_url, "")) == ""
    with session() as db:
        query = db.query(Article.id, Article.title, Article.primary_image_url).filter(
            Article.status == "PUBLISHED")
        if args.article:
            query = query.filter(Article.id == args.article)
        query = query.order_by(Article.id.desc())
        blanks = query.filter(missing)
        rows = (blanks.limit(args.limit) if args.limit else blanks).all()
        candidates = (query.filter(~missing).all() if args.check_broken
                      and (not args.limit or len(rows) < args.limit) else [])

    if candidates:
        print(f"Checking up to {len(candidates)} published covers...", flush=True)
        checked = {}
        async with httpx.AsyncClient(timeout=6, headers=ImageService().headers) as client:
            for item in candidates:
                url = item.primary_image_url
                if url not in checked:
                    checked[url] = await confirmed_missing(client, url)
                    if url.startswith("https://"):
                        await asyncio.sleep(0.25)
                if checked[url]:
                    rows.append(item)
                    if args.limit and len(rows) >= args.limit:
                        break

    print(f"Selected {len(rows)} published articles with missing covers.")
    service = ImageService()
    saved = errors = 0
    for article_id, title, original_url in rows:
        print(f"VD-{article_id} {title[:90]}", flush=True)
        if not args.apply:
            continue
        try:
            with session() as db:
                row = db.query(Article).filter(Article.id == article_id,
                                               Article.status == "PUBLISHED",
                                               Article.primary_image_url == original_url).first()
                if not row:
                    continue
                topic = dict(topic_name=row.title, category=row.category, court_name=row.court,
                             jurisdiction=row.jurisdiction, country=row.country, region=row.region)
                summary, previous = row.summary, row.primary_image_url
                used = ImageIndex.load(db)

            image = await service.get_image_for_verdict(**topic, used=used)
            if not image and args.generate:
                from app.services.legal_art import LegalArt
                async with httpx.AsyncClient(timeout=30) as client:
                    image = await LegalArt().generate_ai_image(
                        client, topic["topic_name"], topic["category"], headline=topic["topic_name"],
                        article_content=summary, used=used)
            url = image.get("url") or image.get("image_url")
            if not url or not image.get("image_hash"):
                reasons = ", ".join(f"{name}: {count}" for name, count in service.stats.items())
                print("  No verified unique image available.", reasons or "No candidates.")
                print("  AI fallback returned no image." if args.generate else "  AI fallback disabled.")
                continue
            with session() as db:
                if not reserve_image(db, dict(image, image_url=url)):
                    print("  Already used elsewhere.")
                    continue
                changed = db.query(Article).filter_by(
                    id=article_id, status="PUBLISHED", primary_image_url=previous,
                    title=topic["topic_name"]).update(dict(
                        primary_image_url=url, image_hash=image["image_hash"],
                        image_caption=image.get("caption", ""),
                        image_attribution=image.get("attribution", "")))
                if changed:
                    db.commit()
                    saved += 1
                    print("  Saved", image.get("source") or "AI illustration")
                else:
                    print("  Article changed during search. Skipped.")
        except Exception as exc:
            errors += 1
            print("  Failed:", type(exc).__name__)
        finally:
            if article_id != rows[-1].id:
                await asyncio.sleep(1)
    if args.apply:
        print(f"Saved {saved}, skipped {len(rows)-saved-errors}, failed {errors}.")
    else:
        print("Preview only. Add --apply to save images.")
    return int(errors > 0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--article", type=int, help="Numeric article ID")
    parser.add_argument("--limit", type=int, help="Maximum number of missing covers to try")
    parser.add_argument("--check-broken", action="store_true",
                        help="Also check known image hosts for HTTP 404/410 and missing generated files")
    parser.add_argument("--apply", action="store_true", help="Search and save images")
    parser.add_argument("--generate", action="store_true", help="Allow AI fallback, may incur charges")
    options = parser.parse_args()
    if any(n is not None and n < 1 for n in (options.article, options.limit)):
        parser.error("Article ID and limit must be positive.")
    from app.database.session import SessionLocal
    raise SystemExit(asyncio.run(run(SessionLocal, options)))
