"""State and High Court searches share the same coverage map as the public filters."""
import json
import re
from pathlib import Path

COURTS = json.loads(Path(__file__).with_name("india_courts.json").read_text())


INDIA_CATEGORIES = {"Indian High Courts": "courts", "Indian State Laws": "laws"}


def india_slot(category, state):
    if category not in INDIA_CATEGORIES:
        return None
    if state not in COURTS:
        raise ValueError("Select an Indian state or union territory for this category.")
    return state, INDIA_CATEGORIES[category] == "courts"


def matches(text, name):
    pattern = re.escape(name).replace(r"\ and\ ", r"\s*(?:and|&)\s*")
    return re.search(r"\b" + pattern + r"\b", text, re.I)


async def state_news(service, slot, category):
    state, court_mode = slot
    court = COURTS[state]
    focus = f'"{court} High Court"' if court_mode else "law OR legislation OR ordinance OR amendment"
    query = f'India "{state}" {focus}'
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
