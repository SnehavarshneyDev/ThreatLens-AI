package com.threatlens.ai;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class CallerCallScreeningDecisionTest {
    @Test
    public void classifiesIncomingSampleCallersAndAlwaysAllowsThem() {
        assertIncomingDecision("+1 202 555 0101", "SAFE");
        assertIncomingDecision("+1 202 555 0102", "BUSINESS");
        assertIncomingDecision("+1 202 555 0103", "SPAM");
        assertIncomingDecision("+1 202 555 0104", "FRAUD");
    }

    @Test
    public void missingOrUnlistedIncomingNumberIsUnknownAndAllowed() {
        CallerCallScreeningDecision missing =
            CallerCallScreeningDecision.evaluate(true, null);
        CallerCallScreeningDecision unlisted =
            CallerCallScreeningDecision.evaluate(true, "+1 415 555 2671");

        assertTrue(missing.shouldRecordEvent());
        assertEquals("UNKNOWN", missing.classification.category);
        assertAllowed(missing);

        assertTrue(unlisted.shouldRecordEvent());
        assertEquals("UNKNOWN", unlisted.classification.category);
        assertAllowed(unlisted);
    }

    @Test
    public void incomingDecisionUsesLocalReportClassificationAndStillAllowsCall() {
        CallerIntelligenceResolver.LookupResult lookup =
            CallerIntelligenceResolver.resolve("14155552671", "FRAUD", 2);
        CallerCallScreeningDecision decision =
            CallerCallScreeningDecision.forIncoming(lookup.classification);

        assertTrue(decision.shouldRecordEvent());
        assertEquals("FRAUD", decision.classification.category);
        assertFalse(decision.classification.sampleData);
        assertTrue(decision.classification.reason.contains("unverified"));
        assertAllowed(decision);
    }

    @Test
    public void nonIncomingCallHasNoClassificationAndIsAllowed() {
        CallerCallScreeningDecision decision =
            CallerCallScreeningDecision.evaluate(false, "+1 202 555 0104");

        assertFalse(decision.shouldRecordEvent());
        assertNull(decision.classification);
        assertAllowed(decision);
    }

    private void assertIncomingDecision(String number, String expectedCategory) {
        CallerCallScreeningDecision decision =
            CallerCallScreeningDecision.evaluate(true, number);

        assertTrue(decision.shouldRecordEvent());
        assertEquals(expectedCategory, decision.classification.category);
        assertAllowed(decision);
    }

    private void assertAllowed(CallerCallScreeningDecision decision) {
        assertFalse(decision.disallowCall);
        assertFalse(decision.rejectCall);
        assertFalse(decision.silenceCall);
        assertFalse(decision.skipCallLog);
        assertFalse(decision.skipNotification);
    }
}
