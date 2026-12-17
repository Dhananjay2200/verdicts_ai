"""Preview or fill missing published Verdicts covers, newest first."""
import argparse
import asyncio

from sqlalchemy import func
from app.database.models import VerdictArticle as Article
from app.services.image_identity import ImageIndex, reserve_image
from app.services.image_service import ImageService


async def run(session, args):
    missing = func.trim(func.coalesce(Article.primary_image_url, "")) == ""
    with session() as db:
        query = db.query(Article.id, Article.title).filter(Article.status == "PUBLISHED", missing)
        if args.article:
            query = query.filter(Article.id == args.article)
        query = query.order_by(Article.id.desc())
        rows = (query.limit(args.limit) if args.limit else query).all()

    print(f"Selected {len(rows)} published articles with missing covers.")
    service = ImageService()
    saved = errors = 0
    for article_id, title in rows:
        print(f"VD-{article_id} {title[:90]}", flush=True)
        if not args.apply:
            continue
        try:
            with session() as db:
                row = db.query(Article).filter(Article.id == article_id,
                                               Article.status == "PUBLISHED", missing).first()
                if not row:
                    continue
                topic = dict(topic_name=row.title, category=row.category, court_name=row.court,
                             jurisdiction=row.jurisdiction, country=row.country, region=row.region)
                summary, previous = row.summary, row.primary_image_url
                used = ImageIndex.load(db)

            image = await service.get_image_for_verdict(**topic, used=used)
            if not image and args.generate:
                import httpx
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
    parser.add_argument("--apply", action="store_true", help="Search and save images")
    parser.add_argument("--generate", action="store_true", help="Allow AI fallback, may incur charges")
    options = parser.parse_args()
    if any(n is not None and n < 1 for n in (options.article, options.limit)):
        parser.error("Article ID and limit must be positive.")
    from app.database.session import SessionLocal
    raise SystemExit(asyncio.run(run(SessionLocal, options)))
