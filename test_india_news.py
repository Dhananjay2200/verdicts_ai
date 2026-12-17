import unittest
from unittest.mock import AsyncMock

from app.services.india_news import COURTS, search_slot, state_news


class IndiaCoverage(unittest.IsolatedAsyncioTestCase):
    def test_rotation(self):
        slots = [search_slot(run) for run in range(1, 361)]
        self.assertEqual(slots.count(None), 288)
        self.assertEqual(len(set(COURTS.values())), 25)
        self.assertEqual(set(slots) - {None}, {(s, mode) for s in COURTS for mode in (True, False)})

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
