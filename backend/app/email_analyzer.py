from fastapi import APIRouter
from pydantic import BaseModel

from app.url_analysis import analyze_embedded_urls


router = APIRouter(
    prefix="/api/email",
    tags=["Email Phishing Analyzer"],
)


class EmailAnalyzeRequest(BaseModel):
    subject: str
    body: str


PHISHING_KEYWORDS = [
    "urgent",
    "verify",
    "verification",
    "account suspended",
    "account locked",
    "password",
    "confirm",
    "login",
    "signin",
    "security alert",
    "click here",
    "immediately",
    "update your account",
    "reset your password",
    "bank",
    "payment",
    "refund",
    "otp",
]


def analyze_email_content(subject: str, body: str):
    text = f"{subject} {body}".lower()
    url_analysis = analyze_embedded_urls(f"{subject} {body}")

    risk_score = 0
    reasons = []

    matched_keywords = [
        keyword
        for keyword in PHISHING_KEYWORDS
        if keyword in text
    ]

    if matched_keywords:
        points = min(len(matched_keywords) * 8, 40)
        risk_score += points

        reasons.append(
            f"Suspicious language detected: "
            f"{', '.join(matched_keywords[:5])}"
        )

    url_count = len(url_analysis["findings"]) + url_analysis["omitted"]
    if url_count:
        risk_score += min(url_count * 15, 30)

        reasons.append(
            "Email contains one or more clickable URLs"
        )

    highest_url_risk = url_analysis["highest_risk"]
    if highest_url_risk:
        # Use the stronger signal without counting the same link indicators twice.
        risk_score = max(risk_score, highest_url_risk["risk_score"])
        reasons.append(
            "Highest embedded URL score from the URL Scanner: "
            f"{highest_url_risk['risk_score']}/100 "
            f"({highest_url_risk['risk_level']})."
        )

    if "http://" in text:
        risk_score += 10

        reasons.append(
            "Email contains a non-secure HTTP link"
        )

    urgency_words = [
        "urgent",
        "immediately",
        "as soon as possible",
        "within 24 hours",
        "act now",
    ]

    if any(word in text for word in urgency_words):
        risk_score += 10

        reasons.append(
            "Email uses urgency or pressure tactics"
        )

    if (
        "password" in text
        or "otp" in text
        or "verification code" in text
    ):
        risk_score += 10

        reasons.append(
            "Email requests or references sensitive credentials"
        )

    risk_score = min(risk_score, 100)

    if risk_score >= 70:
        risk_level = "High Risk"
        verdict = "Likely Phishing"
    elif risk_score >= 40:
        risk_level = "Medium Risk"
        verdict = "Suspicious"
    else:
        risk_level = "Low Risk"
        verdict = "Likely Safe"

    if not reasons:
        reasons.append(
            "No obvious phishing indicators detected"
        )

    return {
        "risk_score": risk_score,
        "risk_level": risk_level,
        "verdict": verdict,
        "reasons": reasons,
        "url_findings": url_analysis["findings"],
        "urls_omitted": url_analysis["omitted"],
        "urls_skipped": url_analysis["skipped"],
    }


@router.post("/analyze")
def analyze_email(request: EmailAnalyzeRequest):
    result = analyze_email_content(
        request.subject,
        request.body,
    )

    return result