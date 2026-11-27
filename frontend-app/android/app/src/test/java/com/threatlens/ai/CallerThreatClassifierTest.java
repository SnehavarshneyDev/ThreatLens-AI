package com.threatlens.ai;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class CallerThreatClassifierTest {
    @Test
    public void classifiesOnlyExactFictionalSampleNumbers() {
        assertEquals("SAFE", CallerThreatClassifier.classify("+1 202 555 0101").category);
        assertEquals("LOW", CallerThreatClassifier.classify("+1 202 555 0101").riskLevel);
        assertEquals("BUSINESS", CallerThreatClassifier.classify("+1 202 555 0102").category);
        assertEquals("SPAM", CallerThreatClassifier.classify("+1 (202) 555-0103").category);
        assertEquals("HIGH", CallerThreatClassifier.classify("+1 (202) 555-0103").riskLevel);
        assertEquals("FRAUD", CallerThreatClassifier.classify("12025550104").category);
        assertEquals("CRITICAL", CallerThreatClassifier.classify("12025550104").riskLevel);
        assertEquals("UNKNOWN", CallerThreatClassifier.classify("+1 202 555 0199").category);
        assertEquals("UNVERIFIED", CallerThreatClassifier.classify("+1 202 555 0199").riskLevel);
    }

    @Test
    public void masksCallerNumbersBeforeTheyCanBeStored() {
        assertEquals("•••• 0101", CallerThreatClassifier.maskNumber("+1 202 555 0101"));
        assertEquals("Private / withheld", CallerThreatClassifier.maskNumber(null));
    }

    @Test
    public void identifiesSampleClassificationsAsFictional() {
        assertTrue(CallerThreatClassifier.classify("12025550101").sampleData);
        assertFalse(CallerThreatClassifier.classify("14155552671").sampleData);
    }
}
