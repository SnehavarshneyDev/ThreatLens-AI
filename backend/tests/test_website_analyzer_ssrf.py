import ipaddress
import socket
import unittest
from unittest.mock import patch

import requests

from app.website_analyzer import (
    PinnedIPAdapter,
    WebsiteAnalyzeRequest,
    _is_public_address,
    analyze_website,
)


def address_record(address, port):
    family = socket.AF_INET6 if ":" in address else socket.AF_INET
    return (
        family,
        socket.SOCK_STREAM,
        socket.IPPROTO_TCP,
        "",
        (address, port, 0, 0) if family == socket.AF_INET6 else (address, port),
    )


class FakeResponse:
    def __init__(self, status_code, headers=None):
        self.status_code = status_code
        self.headers = headers or {}
        self.is_redirect = status_code in {301, 302, 303, 307, 308} and (
            "Location" in self.headers
        )
        self.closed = False

    def close(self):
        self.closed = True


class WebsiteAnalyzerSsrfTests(unittest.TestCase):
    def test_blocks_localhost_and_non_public_ip_literals_before_fetch(self):
        blocked_urls = [
            "http://localhost/",
            "http://service.local/",
            "http://127.0.0.1/",
            "http://10.0.0.1/",
            "http://169.254.169.254/",
            "http://192.0.2.1/",
            "http://224.0.0.1/",
            "http://[::1]/",
            "http://[fc00::1]/",
            "http://[fe80::1]/",
            "http://[2001:db8::1]/",
        ]

        with patch("app.website_analyzer.requests.Session.get") as fetch:
            for url in blocked_urls:
                with self.subTest(url=url):
                    result = analyze_website(WebsiteAnalyzeRequest(url=url))
                    self.assertIn("error", result)

        fetch.assert_not_called()

    def test_dns_results_must_all_be_public(self):
        records = [
            address_record("93.184.216.34", 443),
            address_record("10.0.0.8", 443),
        ]

        with (
            patch(
                "app.website_analyzer.socket.getaddrinfo",
                return_value=records,
            ),
            patch("app.website_analyzer.requests.Session.get") as fetch,
        ):
            result = analyze_website(
                WebsiteAnalyzeRequest(url="https://example.com/")
            )

        self.assertIn("non-public", result["error"])
        fetch.assert_not_called()

    def test_public_url_is_fetched_with_metadata_only(self):
        response = FakeResponse(
            200,
            {
                "Server": "example",
                "Strict-Transport-Security": "max-age=31536000",
            },
        )

        with (
            patch(
                "app.website_analyzer.socket.getaddrinfo",
                return_value=[address_record("93.184.216.34", 443)],
            ),
            patch(
                "app.website_analyzer.requests.Session.get",
                return_value=response,
            ) as fetch,
        ):
            result = analyze_website(
                WebsiteAnalyzeRequest(url="https://example.com/")
            )

        self.assertEqual(result["status_code"], 200)
        self.assertEqual(result["final_url"], "https://example.com/")
        self.assertTrue(result["security_headers"]["Strict-Transport-Security"])
        self.assertFalse(fetch.call_args.kwargs["allow_redirects"])
        self.assertTrue(fetch.call_args.kwargs["stream"])
        self.assertTrue(response.closed)

    def test_redirect_to_private_address_is_blocked_before_second_fetch(self):
        redirect = FakeResponse(
            302,
            {"Location": "http://127.0.0.1/admin"},
        )

        with (
            patch(
                "app.website_analyzer.socket.getaddrinfo",
                return_value=[address_record("93.184.216.34", 443)],
            ),
            patch(
                "app.website_analyzer.requests.Session.get",
                return_value=redirect,
            ) as fetch,
        ):
            result = analyze_website(
                WebsiteAnalyzeRequest(url="https://example.com/")
            )

        self.assertIn("non-public", result["error"])
        fetch.assert_called_once()
        self.assertTrue(redirect.closed)

    def test_public_redirect_destination_is_resolved_and_followed(self):
        responses = [
            FakeResponse(
                302,
                {"Location": "https://redirect.example.org/final"},
            ),
            FakeResponse(200, {"Server": "example"}),
        ]

        def resolve(host, port, type):
            address = (
                "93.184.216.34"
                if host == "example.com"
                else "93.184.216.35"
            )
            return [address_record(address, port)]

        with (
            patch(
                "app.website_analyzer.socket.getaddrinfo",
                side_effect=resolve,
            ) as resolver,
            patch(
                "app.website_analyzer.requests.Session.get",
                side_effect=responses,
            ) as fetch,
        ):
            result = analyze_website(
                WebsiteAnalyzeRequest(url="https://example.com/")
            )

        self.assertEqual(result["status_code"], 200)
        self.assertEqual(
            result["final_url"],
            "https://redirect.example.org/final",
        )
        self.assertTrue(result["redirected"])
        self.assertEqual(resolver.call_count, 2)
        self.assertEqual(fetch.call_count, 2)

    def test_dns_pin_preserves_original_host_for_tls_and_http_host_header(self):
        adapter = PinnedIPAdapter(
            "https",
            "example.com",
            443,
            "93.184.216.34",
            "example.com",
        )
        request = requests.Request(
            "GET",
            "https://example.com/path",
        ).prepare()

        with patch.object(
            adapter.poolmanager,
            "connection_from_host",
            return_value=object(),
        ) as connection_from_host:
            adapter.get_connection_with_tls_context(
                request,
                verify=True,
                proxies=None,
                cert=None,
            )

        pool_args = connection_from_host.call_args.kwargs
        self.assertEqual(pool_args["host"], "93.184.216.34")
        self.assertEqual(
            pool_args["pool_kwargs"]["server_hostname"],
            "example.com",
        )
        self.assertEqual(
            pool_args["pool_kwargs"]["assert_hostname"],
            "example.com",
        )

        adapter.add_headers(request)
        self.assertEqual(request.headers["Host"], "example.com")
        adapter.close()

    def test_special_and_mapped_addresses_are_not_public(self):
        addresses = [
            ipaddress.ip_address("100.64.0.1"),
            ipaddress.ip_address("::ffff:127.0.0.1"),
            ipaddress.ip_address("64:ff9b::a00:1"),
        ]

        for address in addresses:
            with self.subTest(address=str(address)):
                self.assertFalse(_is_public_address(address))


if __name__ == "__main__":
    unittest.main()
