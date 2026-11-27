import re

from pydantic import ValidationError

from app.scanner import ScanRequest, analyze_url


MAX_EMBEDDED_URLS = 5
URL_PATTERN = re.compile(r"""https?://[^\s<>"']*""", re.IGNORECASE)
TRAILING_URL_PUNCTUATION = ".,!?;:)]}"


def analyze_embedded_urls(text: str):
    candidates = []
    seen_urls = set()
    skipped = 0

    for match in URL_PATTERN.findall(text or ""):
        candidate = match.rstrip(TRAILING_URL_PUNCTUATION)
        if not candidate:
            continue

        try:
            normalized_url = str(ScanRequest(url=candidate).url)
        except ValidationError:
            skipped += 1
            continue

        if normalized_url in seen_urls:
            continue

        seen_urls.add(normalized_url)
        candidates.append(normalized_url)

    findings = []
    for url in candidates[:MAX_EMBEDDED_URLS]:
        scan = analyze_url(url)
        findings.append({
            "url": scan.url,
            "risk_score": scan.risk_score,
            "risk_level": scan.risk_level,
            "verdict": scan.verdict,
            "reasons": scan.reasons,
        })

    highest_risk = max(
        findings,
        key=lambda finding: finding["risk_score"],
        default=None,
    )
    return {
        "findings": findings,
        "highest_risk": highest_risk,
        "omitted": len(candidates) - len(findings),
        "skipped": skipped,
    }
