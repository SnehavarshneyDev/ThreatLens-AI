import unittest
import socket
from unittest.mock import patch

import requests

from app.email_analyzer import analyze_email_content
from app.scam_analyzer import analyze_scam_message
from app.scanner import ScanRequest, analyze_url, scan_url
from app.url_analysis import analyze_embedded_urls
from app.website_analyzer import WebsiteAnalyzeRequest, analyze_website


SUSPICIOUS_URL = "http://account-verify-login-bank-account.com/secure"


class SharedUrlAnalysisTests(unittest.TestCase):
    def test_scanner_helper_preserves_the_existing_route_result(self):
        request = ScanRequest(url=SUSPICIOUS_URL)

        self.assertEqual(
            scan_url(request),
            analyze_url(str(request.url)),
        )

    def test_email_and_scam_scores_include_the_highest_embedded_url_score(self):
        url_score = analyze_url(str(ScanRequest(url=SUSPICIOUS_URL).url)).risk_score
        email = analyze_email_content("", f"Review this link: {SUSPICIOUS_URL}")
        scam = analyze_scam_message(f"Review this link: {SUSPICIOUS_URL}")

        self.assertGreaterEqual(email["risk_score"], url_score)
        self.assertGreaterEqual(scam["risk_score"], url_score)
        self.assertEqual(email["url_findings"][0]["risk_score"], url_score)
        self.assertEqual(scam["url_findings"][0]["risk_score"], url_score)
        self.assertTrue(any("Highest embedded URL score" in reason for reason in scam["reasons"]))
        self.assertNotEqual(scam["verdict"], "Likely Safe")

    def test_embedded_urls_are_normalized_deduplicated_and_bounded(self):
        text = "https://example.com. https://example.com/ " + " ".join(
            f"https://site{index}.example/path" for index in range(6)
        )

        result = analyze_embedded_urls(text)

        self.assertEqual(len(result["findings"]), 5)
        self.assertEqual(result["findings"][0]["url"], "https://example.com/")
        self.assertEqual(result["omitted"], 2)
        self.assertEqual(result["skipped"], 0)

    def test_invalid_url_like_text_is_reported_as_skipped(self):
        result = analyze_embedded_urls("Please visit http://")

        self.assertEqual(result["findings"], [])
        self.assertEqual(result["skipped"], 1)

    def test_website_result_includes_the_shared_url_scan_when_fetch_fails(self):
        request = WebsiteAnalyzeRequest(url="https://example.com")
        failed_response = requests.RequestException("network unavailable")
        public_address = [
            (
                socket.AF_INET,
                socket.SOCK_STREAM,
                socket.IPPROTO_TCP,
                "",
                ("93.184.216.34", 443),
            )
        ]

        with (
            patch(
                "app.website_analyzer.socket.getaddrinfo",
                return_value=public_address,
            ),
            patch(
                "app.website_analyzer.requests.Session.get",
                side_effect=failed_response,
            ),
        ):
            result = analyze_website(request)

        expected = analyze_url(str(request.url)).model_dump()
        self.assertEqual(result["url_scan"], expected)
        self.assertIn("error", result)


if __name__ == "__main__":
    unittest.main()
