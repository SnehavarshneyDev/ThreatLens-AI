from fastapi import APIRouter
from pydantic import BaseModel

from app.url_analysis import analyze_embedded_urls


router = APIRouter(
    prefix="/api/scam",
    tags=["Scam Message Detector"],
)


class ScamAnalyzeRequest(BaseModel):
    message: str


SCAM_KEYWORDS = [
    "congratulations",
    "you won",
    "winner",
    "lottery",
    "prize",
    "claim your reward",
    "free gift",
    "selected",
    "cash prize",
    "urgent",
    "immediately",
    "act now",
    "limited time",
    "verify",
    "account suspended",
    "account blocked",
    "otp",
    "password",
    "bank",
    "upi",
    "payment",
    "refund",
    "job offer",
    "work from home",
    "registration fee",
    "processing fee",
]


def analyze_scam_message(message: str):
    text = message.lower()
    url_analysis = analyze_embedded_urls(message)

    risk_score = 0
    reasons = []

    matched_keywords = [
        keyword
        for keyword in SCAM_KEYWORDS
        if keyword in text
    ]

    if matched_keywords:
        points = min(len(matched_keywords) * 8, 42)
        risk_score += points

        reasons.append(
            f"Suspicious language detected: "
            f"{', '.join(matched_keywords[:6])}"
        )

    url_count = len(url_analysis["findings"]) + url_analysis["omitted"]
    if url_count:
        risk_score += min(url_count * 15, 30)

        reasons.append(
            "Message contains one or more external links"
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
            "Message contains a non-secure HTTP link"
        )

    urgency_words = [
        "urgent",
        "immediately",
        "act now",
        "within 24 hours",
        "limited time",
        "as soon as possible",
    ]

    if any(word in text for word in urgency_words):
        risk_score += 10

        reasons.append(
            "Message uses urgency or pressure tactics"
        )

    sensitive_terms = [
        "otp",
        "password",
        "upi pin",
        "pin",
        "bank details",
        "card details",
        "verification code",
    ]

    if any(term in text for term in sensitive_terms):
        risk_score += 10

        reasons.append(
            "Message requests or references sensitive information"
        )

    fee_terms = [
        "registration fee",
        "processing fee",
        "pay now",
        "send money",
        "transfer money",
    ]

    if any(term in text for term in fee_terms):
        risk_score += 10

        reasons.append(
            "Message contains a possible payment or fee request"
        )

    risk_score = min(risk_score, 100)

    if risk_score >= 70:
        risk_level = "High Risk"
        verdict = "Likely Scam"
    elif risk_score >= 40:
        risk_level = "Medium Risk"
        verdict = "Suspicious"
    else:
        risk_level = "Low Risk"
        verdict = "Likely Safe"

    if not reasons:
        reasons.append(
            "No obvious scam indicators detected"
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
def analyze_scam(request: ScamAnalyzeRequest):
    result = analyze_scam_message(request.message)

    return {
        **result,
    }