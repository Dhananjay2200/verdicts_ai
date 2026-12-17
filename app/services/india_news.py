"""State and High Court searches share the same coverage map as the public filters."""
import json
import re
from pathlib import Path

COURTS = json.loads(Path(__file__).with_name("india_courts.json").read_text())


GROUPS = {"courts": sorted(set(COURTS.values())), "laws": sorted(COURTS)}


def rotation(state, group):
    desk = state.setdefault("india_rotation", {}).setdefault(group, {})
    enabled = [name for name in GROUPS[group] if name not in desk.get("disabled", [])]
    pending = [name for name in enabled if name not in desk.get("visited", [])]
    return desk, enabled, pending or enabled


def search_slot(run, state):
    """Reserve one search per fifth run, inside the scheduler's locked state update."""
    if run % 5:
        return None
    for group in (("courts", "laws") if run % 10 else ("laws", "courts")):
        desk, enabled, pending = rotation(state, group)
        if not pending:
            continue
        name = pending[0]
        if pending == enabled:
            desk["visited"] = []
        desk.setdefault("visited", []).append(name)
        if len(pending) == 1:
            desk["cycles"] = desk.get("cycles", 0) + 1
            desk["visited"] = []
        if group == "laws":
            return name, False
        states = [key for key, court in COURTS.items() if court == name]
        visits = desk.setdefault("courtVisits", {})
        index = visits.get(name, 0)
        visits[name] = index + 1
        return states[index % len(states)], True
    return None


def coverage(db, state, start, now):
    from sqlalchemy import func, case
    from app.database.models import VerdictArticle as A
    counts = db.query(A.court, A.region, func.count(A.id),
        func.sum(case(((A.published_at >= start) & (A.published_at <= now), 1), else_=0))
    ).filter(A.status == "PUBLISHED", A.jurisdiction.in_(["India", "India & South Asia"])).group_by(A.court, A.region)
    totals = {}
    aliases = {label.casefold(): name for name in GROUPS["courts"]
               for label in (name + " High Court", "High Court of " + name, name + " HC")}
    for court, region, total, today in counts:
        key = ("courts", aliases.get(court.strip().casefold())) if court else ("laws", region)
        row = totals.setdefault(key, {"total": 0, "today": 0})
        row["total"] += total
        row["today"] += today
    result = {}
    for group, names in GROUPS.items():
        desk, enabled, pending = rotation(state, group)
        result[group] = {
            "cycles": desk.get("cycles", 0), "progress": len(enabled) - len(pending),
            "enabled": len(enabled), "next": pending[0] if pending else None,
            "rows": [{"name": name, "enabled": name in enabled,
                      **totals.get((group, name), {"total": 0, "today": 0})} for name in names],
        }
    return result


def matches(text, name):
    pattern = re.escape(name).replace(r"\ and\ ", r"\s*(?:and|&)\s*")
    return re.search(r"\b" + pattern + r"\b", text, re.I)


async def state_news(service, slot, category):
    state, court_mode = slot
    court = COURTS[state]
    focus = f'"{court} High Court"' if court_mode else "law OR legislation OR ordinance OR amendment"
    query = f'India "{state}" {focus} {category.split("&")[0].strip()}'
    items = await service.fetch_latest_news(query=query, limit=10)
    results = []
    for item in items:
        title = item.get("title") or ""
        text = title + " " + (item.get("snippet") or "")
        if not item.get("url") or not title.strip():
            continue
        names = (court + " High Court", "High Court of " + court, court + " HC")
        named = any(matches(title, name) for name in names)
        # A shared court name alone cannot locate a story in one of its states.
        if list(COURTS.values()).count(court) > 1:
            for name in names:
                text = re.sub(re.escape(name).replace(r"\ and\ ", r"\s*(?:and|&)\s*"), "", text, flags=re.I)
        if court_mode and not named:
            continue
        if not court_mode and not re.search(r"\b(law|laws|legislation|bill|act|rules|ordinance|amendment|regulations?)\b", title, re.I):
            continue
        if not matches(text, state) and not (named and list(COURTS.values()).count(court) == 1):
            continue
        results.append({**item, "region": state, "court_name": court + " High Court" if named else ""})
    return results
