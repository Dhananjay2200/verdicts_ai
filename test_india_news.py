import unittest
from unittest.mock import AsyncMock

from app.services.india_news import COURTS, india_slot, state_news


class IndiaCoverage(unittest.IsolatedAsyncioTestCase):
    def test_selection(self):
        self.assertIsNone(india_slot("Privacy", "Gujarat"))
        self.assertEqual(india_slot("Indian High Courts", "Goa"), ("Goa", True))
        self.assertEqual(india_slot("Indian State Laws", "Goa"), ("Goa", False))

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
