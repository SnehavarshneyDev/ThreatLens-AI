import unittest

from app.email_analyzer import EmailAnalyzeRequest, analyze_email
from app.scam_analyzer import (
    ScamAnalyzeRequest,
    analyze_scam,
    analyze_scam_message,
)


class AnalyzerPrivacyTests(unittest.TestCase):
    def test_email_response_does_not_echo_submitted_subject_or_body(self):
        subject = "private-subject-92731"
        body = "private-body-92731"

        response = analyze_email(EmailAnalyzeRequest(subject=subject, body=body))

        self.assertNotIn("subject", response)
        self.assertNotIn("body", response)
        self.assertNotIn(subject, repr(response))
        self.assertNotIn(body, repr(response))

    def test_scam_response_does_not_echo_submitted_message(self):
        message = "private-message-92731"

        response = analyze_scam(ScamAnalyzeRequest(message=message))

        self.assertNotIn("message", response)
        self.assertNotIn(message, repr(response))

    def test_prize_message_with_processing_fee_is_not_marked_likely_safe(self):
        result = analyze_scam_message(
            "Congratulations! You won a $500 gift card. "
            "Claim your reward now by paying a small processing fee."
        )

        self.assertGreaterEqual(result["risk_score"], 40)
        self.assertEqual(result["risk_level"], "Medium Risk")
        self.assertEqual(result["verdict"], "Suspicious")

    def test_neutral_message_remains_low_risk(self):
        result = analyze_scam_message(
            "Hi, are we still meeting for coffee tomorrow?"
        )

        self.assertEqual(result["risk_score"], 0)
        self.assertEqual(result["risk_level"], "Low Risk")
        self.assertEqual(result["verdict"], "Likely Safe")


if __name__ == "__main__":
    unittest.main()
