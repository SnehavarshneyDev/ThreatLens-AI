import ipaddress
import socket
from urllib.parse import urljoin, urlsplit

import requests
from fastapi import APIRouter
from pydantic import BaseModel, HttpUrl
from requests.adapters import HTTPAdapter

from app.scanner import analyze_url


router = APIRouter(
    prefix="/api/website",
    tags=["Website Security Analyzer"],
)

MAX_REDIRECTS = 5
BLOCKED_IPV6_TRANSITION_NETWORKS = (
    ipaddress.ip_network("64:ff9b::/96"),
    ipaddress.ip_network("2002::/16"),
    ipaddress.ip_network("2001::/32"),
)
BLOCKED_HOST_SUFFIXES = (".localhost", ".local", ".internal", ".home.arpa")


class WebsiteAnalyzeRequest(BaseModel):
    url: HttpUrl


class UnsafeWebsiteTarget(ValueError):
    pass


def _is_public_address(address: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if isinstance(address, ipaddress.IPv6Address) and address.ipv4_mapped:
        address = address.ipv4_mapped

    if (
        not address.is_global
        or address.is_private
        or address.is_loopback
        or address.is_link_local
        or address.is_reserved
        or address.is_multicast
        or address.is_unspecified
    ):
        return False

    return not any(address in network for network in BLOCKED_IPV6_TRANSITION_NETWORKS)


def _normalize_hostname(hostname: str) -> str:
    try:
        return hostname.rstrip(".").encode("idna").decode("ascii").lower()
    except UnicodeError as exc:
        raise UnsafeWebsiteTarget("The website host name is invalid.") from exc


def _resolve_public_target(url: str) -> tuple[str, str, int, str, str]:
    parsed = urlsplit(url)
    scheme = parsed.scheme.lower()

    if scheme not in {"http", "https"} or not parsed.hostname:
        raise UnsafeWebsiteTarget("Only public HTTP and HTTPS websites can be checked.")

    if parsed.username is not None or parsed.password is not None:
        raise UnsafeWebsiteTarget("URLs containing credentials cannot be checked.")

    hostname = _normalize_hostname(parsed.hostname)
    if hostname == "localhost" or hostname.endswith(BLOCKED_HOST_SUFFIXES):
        raise UnsafeWebsiteTarget("Local and internal host names cannot be checked.")

    try:
        port = parsed.port
    except ValueError as exc:
        raise UnsafeWebsiteTarget("The website URL contains an invalid port.") from exc

    if port is None:
        port = 443 if scheme == "https" else 80
    if not 1 <= port <= 65535:
        raise UnsafeWebsiteTarget("The website URL contains an invalid port.")

    try:
        literal_address = ipaddress.ip_address(hostname)
    except ValueError:
        try:
            records = socket.getaddrinfo(
                hostname,
                port,
                type=socket.SOCK_STREAM,
            )
        except OSError as exc:
            raise UnsafeWebsiteTarget("The website host could not be resolved.") from exc

        addresses = []
        for record in records:
            try:
                address = ipaddress.ip_address(record[4][0])
            except (IndexError, ValueError) as exc:
                raise UnsafeWebsiteTarget(
                    "The website host returned an invalid network address."
                ) from exc
            addresses.append(address)
    else:
        addresses = [literal_address]

    if not addresses or any(not _is_public_address(address) for address in addresses):
        raise UnsafeWebsiteTarget("The website host resolves to a non-public address.")

    pinned_address = addresses[0].compressed
    host_header = f"[{hostname}]" if ":" in hostname else hostname
    if port != (443 if scheme == "https" else 80):
        host_header = f"{host_header}:{port}"

    return scheme, hostname, port, pinned_address, host_header


class PinnedIPAdapter(HTTPAdapter):
    def __init__(
        self,
        scheme: str,
        hostname: str,
        port: int,
        pinned_address: str,
        host_header: str,
    ):
        super().__init__(max_retries=0)
        self.scheme = scheme
        self.hostname = hostname
        self.port = port
        self.pinned_address = pinned_address
        self.host_header = host_header

    def get_connection_with_tls_context(
        self,
        request,
        verify,
        proxies=None,
        cert=None,
    ):
        if proxies and any(proxies.values()):
            raise UnsafeWebsiteTarget("Outbound proxy connections are not supported.")

        parsed = urlsplit(request.url)
        if (
            parsed.scheme.lower() != self.scheme
            or not parsed.hostname
            or _normalize_hostname(parsed.hostname) != self.hostname
            or (parsed.port or (443 if self.scheme == "https" else 80)) != self.port
        ):
            raise UnsafeWebsiteTarget("The website target changed after validation.")

        host_params, pool_kwargs = self.build_connection_pool_key_attributes(
            request,
            verify,
            cert,
        )
        host_params["host"] = self.pinned_address
        host_params["port"] = self.port

        if self.scheme == "https":
            pool_kwargs["server_hostname"] = self.hostname
            pool_kwargs["assert_hostname"] = self.hostname

        return self.poolmanager.connection_from_host(
            **host_params,
            pool_kwargs=pool_kwargs,
        )

    def add_headers(self, request, **kwargs):
        request.headers["Host"] = self.host_header


def _fetch_website_metadata(url: str) -> dict:
    current_url = url

    for redirect_count in range(MAX_REDIRECTS + 1):
        scheme, hostname, port, pinned_address, host_header = _resolve_public_target(
            current_url
        )
        session = requests.Session()
        session.trust_env = False
        session.mount(
            f"{scheme}://",
            PinnedIPAdapter(scheme, hostname, port, pinned_address, host_header),
        )
        response = None

        try:
            response = session.get(
                current_url,
                timeout=(5, 10),
                allow_redirects=False,
                stream=True,
                headers={"User-Agent": "ThreatLens-AI-Security-Scanner/1.0"},
            )

            location = response.headers.get("Location")
            if response.is_redirect and location:
                if redirect_count == MAX_REDIRECTS:
                    raise requests.TooManyRedirects(
                        f"Website redirected more than {MAX_REDIRECTS} times."
                    )
                current_url = urljoin(current_url, location)
                continue

            security_headers = {
                name: name in response.headers
                for name in (
                    "Content-Security-Policy",
                    "Strict-Transport-Security",
                    "X-Content-Type-Options",
                    "X-Frame-Options",
                )
            }

            return {
                "status_code": response.status_code,
                "final_url": current_url,
                "https": scheme == "https",
                "redirected": current_url != url,
                "security_headers": security_headers,
                "server": response.headers.get("Server"),
            }
        finally:
            if response is not None:
                response.close()
            session.close()

    raise requests.TooManyRedirects(
        f"Website redirected more than {MAX_REDIRECTS} times."
    )


@router.post("/analyze")
def analyze_website(request: WebsiteAnalyzeRequest):
    url = str(request.url)
    url_scan = analyze_url(url).model_dump()

    try:
        return {
            "url": url,
            "url_scan": url_scan,
            **_fetch_website_metadata(url),
        }
    except UnsafeWebsiteTarget as exc:
        return {
            "url": url,
            "url_scan": url_scan,
            "error": str(exc),
        }
    except requests.RequestException as exc:
        return {
            "url": url,
            "url_scan": url_scan,
            "error": str(exc),
        }
