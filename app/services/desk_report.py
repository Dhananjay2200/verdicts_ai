"""Aggregate real editorial activity."""
from collections import Counter
from app.config import get_settings
from datetime import datetime, timedelta
from sqlalchemy import func
from app.database.models import VerdictArticle as A, VerdictTopic as T, QualityAudit as Q


def build_report(db):
    state = db.query(SystemSetting).filter_by(key="automation_state").first()
    target = int((json.loads(state.value) if state else {}).get("daily_target") or get_settings().DAILY_ARTICLE_LIMIT)
    now = datetime.utcnow()
    start = now.replace(minute=0, second=0, microsecond=0) - timedelta(hours=23)
    hours = {start + timedelta(hours=i): dict(hour=(start + timedelta(hours=i, minutes=330)).strftime("%H:%M"),
             published=0, failed=0, target=target/24) for i in range(24)}
    for model, field, status, metric in [(A, A.published_at, "PUBLISHED", "published"),
                                          (T, T.updated_at, "FAILED", "failed")]:
        for (stamp,) in db.query(field).filter(field >= start, field <= now, model.status == status):
            hours[stamp.replace(minute=0, second=0, microsecond=0)][metric] += 1
    since = now - timedelta(hours=24)
    audits = db.query(Q.passed, Q.feedback).filter(Q.created_at >= since, Q.created_at <= now).all()
    reasons = Counter((msg or "Quality threshold")[:110] for ok, msg in audits if not ok)
    topics = db.query(T.id, T.name, T.status, T.category, T.updated_at).order_by(T.updated_at.desc()).limit(40)
    counts = db.query(A.category, func.count(A.id)).filter(A.status=="PUBLISHED").group_by(A.category).all()
    category_counts = {name: 0 for name in legal_categories(db)}
    for cat, count in counts:
        if cat:
            category_counts[cat] = count
    def repeated(field):
        groups = db.query(func.count(A.id).label("n")).filter(A.status=="PUBLISHED", field.isnot(None),
                  func.trim(field)!="").group_by(
                      func.trim(field) if field is A.primary_image_url else func.lower(func.trim(field))
                  ).subquery()
        return db.query(func.coalesce(func.sum(groups.c.n-1), 0)).scalar()
    from app.database.models import DeskDecision
    from app.services.desk_dedup import DISCOVERY_SKIP
    events = db.query(DeskDecision).filter(DeskDecision.created_at >= since, DeskDecision.created_at <= now)
    rejected = events.filter(DeskDecision.reason != DISCOVERY_SKIP)
    blocks = dict(rejected.with_entities(DeskDecision.layer, func.count(DeskDecision.id))
                  .group_by(DeskDecision.layer).all())
    last = rejected.with_entities(func.max(DeskDecision.created_at)).scalar()
    return dict(blocks=blocks, discoverySkips=events.filter(DeskDecision.reason == DISCOVERY_SKIP).count(),
                lastBlockedAt=last.isoformat() + "Z" if last else None,
                publishTimeline=list(hours.values()), passRate=round(100*sum(bool(ok) for ok,_ in audits)/len(audits)) if audits else None,
                failReasons=[dict(reason=k,count=v) for k,v in reasons.most_common(5)],
                topics=[dict(row._mapping) for row in topics], categories=category_counts,
                repeats={name: repeated(field) for name,field in [
                    ("Case name", A.case_name), ("Title", A.title), ("Slug", A.slug), ("Image URL", A.primary_image_url)]})

import json
from app.database.models import SystemSetting

def legal_categories(db):
    from app.services.discovery_service import CATEGORIES
    from app.services.india_news import INDIA_CATEGORIES
    saved = db.query(SystemSetting).filter_by(key="desk_categories_v2").first()
    if saved:
        return json.loads(saved.value)
    row = db.query(SystemSetting).filter_by(key="desk_categories").first()
    names = json.loads(row.value) if row else list(CATEGORIES)
    # Upgrade existing lists lazily. Explicit removals persist on the first save.
    groups = subtopics(db)
    for name in INDIA_CATEGORIES:
        if groups[name] and name not in names:
            names.append(name)
    return names


def subtopics(db):
    from app.services.india_news import COURTS, INDIA_CATEGORIES
    row = db.query(SystemSetting).filter_by(key="desk_subtopics").first()
    groups = json.loads(row.value) if row else {}
    old = db.query(SystemSetting).filter_by(key="automation_state").first()
    legacy = json.loads(old.value).get("india_rotation", {}) if old else {}
    for name, kind in INDIA_CATEGORIES.items():
        disabled = legacy.get(kind, {}).get("disabled", [])
        if not groups.get(name):
            groups[name] = [state for state, court in COURTS.items()
                            if (court if kind == "courts" else state) not in disabled]
    return groups


def cycle_selection(run):
    from app.database.session import SessionLocal
    with SessionLocal() as db:
        categories = legal_categories(db)
        turns, index = divmod(run - 1, len(categories))
        name = categories[index]
        children = subtopics(db).get(name, [])
        return name, children[turns % len(children)] if children else None


def cycle_category(run):
    return cycle_selection(run)[0]
