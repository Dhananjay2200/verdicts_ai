"""
LangGraph Nodes for Verdicts AI Pipeline.
"""

from typing import Dict, Any
from app.graph.state import VerdictState
from app.services.discovery_service import DiscoveryService, generate_canonical_key
from app.services.research_service import ResearchService
from app.services.writer_service import WriterService
from app.services.seo_service import SEOService
from app.services.image_service import ImageService
from app.services.evaluator_service import EvaluatorService
from app.services.publisher_service import PublisherService
from app.services.cache_service import cache_service
from app.database.session import SessionLocal
from app.database.models import VerdictTopic, VerdictArticle
from app.utils.logging import logger


async def discover_node(state: VerdictState) -> Dict[str, Any]:
    """Node 1: Discovers or validates a landmark legal verdict or news topic."""
    logger.info("[Workflow] Node 1: Running Discovery...")
    db = SessionLocal()
    try:
        service = DiscoveryService(db)
        if state.get("topic") and state["topic"].get("name"):
            t = state["topic"]
            canonical = generate_canonical_key(t["name"])
            topic_data = {
                "name": t["name"],
                "canonical_name": canonical,
                "category": t.get("category", "Constitutional & Democratic Law"),
                "jurisdiction": t.get("jurisdiction", "United States"),
                "court_name": t.get("court_name", "Supreme Court"),
                "case_citation": t.get("case_citation", "Judicial Record"),
                "bench": t.get("bench", ""),
                "vote_split": t.get("vote_split", ""),
                "key_holding": t.get("key_holding", ""),
                "decision_date": t.get("decision_date") or "",
                "article_type": state.get("article_type", "VERDICT_BRIEF"),
            }
        else:
            topic_data = await service.discover_new_verdict(
                target_jurisdiction=state.get("target_jurisdiction"),
                target_category=state.get("target_subtopic") or state.get("target_category"),
                article_type=state.get("article_type", "VERDICT_BRIEF"),
            )
            if state.get("target_subtopic"):
                topic_data["category"] = state["target_category"]
                topic_data["subtopic"] = state["target_subtopic"]
        return {"topic": topic_data, "errors": state.get("errors", [])}
    finally:
        db.close()


async def deduplicate_node(state: VerdictState) -> Dict[str, Any]:
    """
    Node 2: Deduplication Gate.
    - If article_type == "LEGAL_NEWS": Ensures this specific news story/angle isn't already covered.
    - If article_type == "VERDICT_BRIEF": Ensures only 1 definitive landmark guide per case exists.
    """
    logger.info("[Workflow] Node 2: Checking Deduplication...")
    topic = state.get("topic", {})
    article_type = state.get("article_type", topic.get("article_type", "VERDICT_BRIEF"))
    db = SessionLocal()
    try:
        from app.services.desk_dedup import prior_topic, blocked
        prior = prior_topic(db, topic)
        if prior:
            return prior
        if article_type == "LEGAL_NEWS":
            news_angle = state.get("news_angle", "Breaking News")
            news_slug_check = generate_canonical_key(f"{topic.get('name', '')} {news_angle}")
            existing_news = db.query(VerdictArticle).filter(
                VerdictArticle.slug.ilike(f"%{news_slug_check[:40]}%")
            ).first()

            if existing_news:
                logger.warning(f"[Workflow] Duplicate news story detected: '{news_angle}'. Rejecting.")
                return blocked(db, 2, "Existing story")
            return {"is_duplicate": False, "status": "NOVEL_NEWS_STORY"}
        else:
            canonical = topic.get("canonical_name", generate_canonical_key(topic.get("name", "")))
            existing_topic = db.query(VerdictTopic).filter(
                VerdictTopic.canonical_name == canonical,
                VerdictTopic.status == "GENERATED"
            ).first()

            if existing_topic:
                existing_article = db.query(VerdictArticle).filter(
                    VerdictArticle.topic_id == existing_topic.id
                ).first()
                if existing_article:
                    logger.warning(f"[Workflow] Duplicate landmark case detected: '{topic.get('name')}'. Ending pipeline.")
                    return blocked(db, 2, "Existing story")
            return {"is_duplicate": False, "status": "NOVEL_TOPIC"}
    finally:
        db.close()


async def research_node(state: VerdictState) -> Dict[str, Any]:
    """Node 3: Gathers authentic court records, statutes, and citations."""
    logger.info("[Workflow] Node 3: Synthesizing Multi-Source Legal Research...")
    topic = state.get("topic", {})
    service = ResearchService()
    research_data = await service.synthesize_research(topic)
    return {"research": research_data}


async def writer_node(state: VerdictState) -> Dict[str, Any]:
    """Node 4: Crafts 12-section judicial verdict guide or news dispatch."""
    logger.info("[Workflow] Node 4: Writing Authoritative Legal Analysis...")
    topic = state.get("topic", {})
    research = state.get("research", {})
    service = WriterService()
    article_data = await service.write_article(topic, research)
    return {"article": article_data}


async def seo_node(state: VerdictState) -> Dict[str, Any]:
    """Node 5: Optimizes slugs, meta summaries, and legal taxonomy."""
    logger.info("[Workflow] Node 5: Generating SEO & Legal Metadata...")
    article = state.get("article", {})
    topic = state.get("topic", {})
    service = SEOService()
    
    slug = service.generate_slug(topic.get("name", article.get("title", "")), article.get("citation", ""))
    meta_desc = service.generate_meta_description(article)
    tags = service.generate_legal_tags(article)
    
    return {
        "seo": {
            "slug": slug,
            "meta_description": meta_desc,
            "tags": tags,
        }
    }


async def image_node(state: VerdictState) -> Dict[str, Any]:
    """Node 6: Retrieves authentic, region-specific judicial and court imagery."""
    logger.info("[Workflow] Node 6: Discovering Permitted Judicial Media...")
    topic = state.get("topic", {})
    service = ImageService()
    from app.services.image_identity import ImageIndex
    from app.services.legal_art import LegalArt, photo_hash
    import httpx
    with SessionLocal() as session:
        used = ImageIndex.load(session)
    image_data = await service.get_image_for_verdict(
        used=used,
        topic_name=topic.get("name", ""),
        category=topic.get("category", "General"),
        court_name=topic.get("court_name"),
        jurisdiction=topic.get("jurisdiction"),
        country=topic.get("country"),
        region=topic.get("region"),
    )
    async with httpx.AsyncClient(timeout=6) as client:
        if image_data.get("url"):
            digest = await photo_hash(client, image_data["url"])
            if not used.match(image_data["url"], digest):
                return {"image": {**image_data, "image_hash":digest}}
        article = state.get("article") or {}
        generated = await LegalArt().generate_ai_image(client, topic.get("name", ""), topic.get("category", ""),
                    headline=article.get("title"), article_content=article.get("summary"), used=used)
        return {"image": {**generated, "url": generated.get("image_url")}}


async def quality_node(state: VerdictState) -> Dict[str, Any]:
    """Node 7: 11-Dimension legal and editorial quality gate."""
    logger.info("[Workflow] Node 7: Evaluating 11-Dimension Quality Gate...")
    article = state.get("article", {})
    topic = state.get("topic", {})
    evaluator = EvaluatorService(threshold=8.0)
    evaluation = await evaluator.evaluate_article(article, topic)
    sources = (state.get("research") or {}).get("sources") or []
    if not any(str(source.get("url", "")).startswith(("https://","http://")) for source in sources):
        evaluation.update(passed=False, feedback="No source URL. Requires editorial review.", missing_sources=True)
    return {"evaluation": evaluation}


async def revision_node(state: VerdictState) -> Dict[str, Any]:
    """Node 8: Corrective revision loop if quality falls below 8.0."""
    logger.info("[Workflow] Node 8: Performing Targeted Judicial Revision...")
    article = state.get("article", {})
    topic = state.get("topic", {})
    rev_count = state.get("revision_count", 0) + 1
    
    research = dict(state.get("research") or {})
    feedback = (state.get("evaluation") or {}).get("feedback", "")
    research["synthesis"] = research.get("synthesis", "") + "\nEditorial feedback: " + str(feedback)
    article = await WriterService().write_article(topic, research)
    return {"article": article, "revision_count": rev_count}


async def publisher_node(state: VerdictState) -> Dict[str, Any]:
    """Node 9: Persists article to PostgreSQL, updates quotas, and invalidates cache."""
    logger.info("[Workflow] Node 9: Publishing Verdict Article...")
    db = SessionLocal()
    try:
        from app.services.desk_dedup import prior_article
        import asyncio
        def check_article():
            with SessionLocal() as check_db:
                return prior_article(check_db, state)
        prior = await asyncio.to_thread(check_article)
        if prior:
            return prior
        publisher = PublisherService(db)
        eval_data = state.get("evaluation", {})
        passed = eval_data.get("passed", False)
        mode = state.get("mode", "publish")
        status = "DRAFT" if mode == "draft" else "IN_REVIEW"
        if passed and mode != "draft":
            status = "READY" if mode == "buffer" else "PUBLISHED"

        eval_data["sources"] = (state.get("research") or {}).get("sources", [])
        article = await publisher.publish_article(
            topic_data=state.get("topic", {}),
            article_data=state.get("article", {}),
            seo_data=state.get("seo", {}),
            image_data=state.get("image", {}),
            eval_data=eval_data,
            status=status,
        )
        cache_service.invalidate()
        return {
            "published_article_id": article.id,
            "status": "SUCCESS" if status == "PUBLISHED" else status,
        }
    finally:
        db.close()
