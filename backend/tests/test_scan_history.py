import unittest
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

from app.auth import get_current_user
from app.history import (
    HistoryItem,
    add_history,
    get_history,
    get_history_summary,
    router,
)


class ScanHistoryTests(unittest.TestCase):
    def test_legacy_history_request_defaults_to_url_scanner(self):
        item = HistoryItem(
            url="https://example.com/",
            verdict="Likely Safe",
            risk_score=20,
            risk_level="Low Risk",
        )

        self.assertEqual(item.analyzer_type, "URL Scanner")

    def test_add_history_stores_analyzer_type_and_generic_target(self):
        user = {"_id": "user-1"}
        item = HistoryItem(
            url="Email analysis",
            analyzer_type="Email Analyzer",
            verdict="Likely Phishing",
            risk_score=75,
            risk_level="High Risk",
        )

        with patch(
            "app.history.scan_history_collection.insert_one",
            return_value=SimpleNamespace(inserted_id="saved-id"),
        ) as insert_one:
            response = add_history(item, user)

        stored_record = insert_one.call_args.args[0]
        self.assertEqual(stored_record["analyzer_type"], "Email Analyzer")
        self.assertEqual(stored_record["url"], "Email analysis")
        self.assertEqual(stored_record["user_id"], "user-1")
        self.assertNotIn("message", stored_record)
        self.assertNotIn("user_id", response["record"])
        self.assertEqual(response["record"]["id"], "saved-id")

    def test_history_routes_require_an_authenticated_user(self):
        for route in router.routes:
            dependencies = route.dependant.dependencies
            self.assertTrue(
                any(dependency.call is get_current_user for dependency in dependencies)
            )

    def test_summary_aggregates_only_the_authenticated_users_records(self):
        aggregates = [
            iter([{
                "total": 4,
                "low_risk": 2,
                "medium_risk": 1,
                "high_risk": 1,
                "average_risk_score": 38.5,
            }]),
            iter([
                {"_id": "URL Scanner", "count": 2},
                {"_id": "Email Analyzer", "count": 2},
            ]),
        ]

        with patch(
            "app.history.scan_history_collection.aggregate",
            side_effect=aggregates,
        ) as aggregate:
            summary = get_history_summary("user-1")

        self.assertEqual(
            aggregate.call_args_list[0].args[0][0],
            {"$match": {"user_id": "user-1"}},
        )
        self.assertEqual(
            aggregate.call_args_list[1].args[0][0],
            {"$match": {"user_id": "user-1"}},
        )
        self.assertEqual(summary, {
            "total": 4,
            "low_risk": 2,
            "medium_risk": 1,
            "high_risk": 1,
            "average_risk_score": 38.5,
            "by_analyzer": {
                "URL Scanner": 2,
                "Email Analyzer": 2,
            },
        })

    def test_history_endpoint_returns_only_authenticated_users_records(self):
        collection = MagicMock()
        collection.find.return_value.sort.return_value.limit.return_value = [
            {
                "_id": "legacy-id",
                "url": "https://example.com/",
                "verdict": "Likely Safe",
                "risk_score": 20,
                "risk_level": "Low Risk",
                "user_id": "user-1",
                "scanned_at": "2026-01-01T00:00:00+00:00",
            }
        ]
        summary = {
            "total": 1,
            "low_risk": 1,
            "medium_risk": 0,
            "high_risk": 0,
            "average_risk_score": 20,
            "by_analyzer": {"URL Scanner": 1},
        }
        user = {"_id": "user-1"}

        with (
            patch("app.history.scan_history_collection", collection),
            patch(
                "app.history.get_history_summary",
                return_value=summary,
            ) as summary_mock,
        ):
            response = get_history(user)

        collection.find.assert_called_once_with({"user_id": "user-1"})
        summary_mock.assert_called_once_with("user-1")
        self.assertEqual(response["total"], 1)
        self.assertEqual(response["history"][0]["analyzer_type"], "URL Scanner")
        self.assertEqual(response["summary"], summary)


if __name__ == "__main__":
    unittest.main()
