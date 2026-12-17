import unittest
from unittest.mock import AsyncMock

from app.services.india_news import COURTS, search_slot, state_news


class IndiaCoverage(unittest.IsolatedAsyncioTestCase):
    def test_rotation(self):
        state = {}
        slots = [search_slot(run, state) for run in range(1, 361)]
        self.assertEqual(slots.count(None), 288)
        self.assertEqual(len(set(COURTS.values())), 25)
        self.assertEqual({COURTS[s[0]] for s in slots if s and s[1]}, set(COURTS.values()))
        self.assertEqual({s[0] for s in slots if s and not s[1]}, set(COURTS))
        for desk in state["india_rotation"].values():
            self.assertEqual(desk["cycles"], 1)

    def test_disabled(self):
        state = {"india_rotation": {"courts": {"disabled": ["Allahabad"]}}}
        self.assertEqual(search_slot(5, state), ("Andhra Pradesh", True))
        state["india_rotation"]["courts"]["disabled"] = list(COURTS.values())
        self.assertFalse(search_slot(15, state)[1])
        state["india_rotation"]["laws"]["disabled"] = list(COURTS)
        self.assertIsNone(search_slot(20, state))

    async def test_matching(self):
        service = AsyncMock()
        service.fetch_latest_news.return_value = [
            {"title": title, "url": "https://example.org/story"} for title in (
                "Gujarat High Court hears appeal", "Gujarat passes new law",
                "Punjab and Haryana High Court hears appeal", "Bombay HC rules on Goa case",
                "Supreme Court hears Gujarat appeal")]
        async def find(state, mode=True):
            return await state_news(service, (state, mode), "Privacy")
        self.assertEqual([r["court_name"] for r in await find("Gujarat")], ["Gujarat High Court"])
        self.assertEqual([r["court_name"] for r in await find("Gujarat", False)], [""])
        self.assertEqual(await find("Punjab"), [])
        self.assertEqual(await find("Maharashtra"), [])
        self.assertEqual((await find("Goa"))[0]["region"], "Goa")
