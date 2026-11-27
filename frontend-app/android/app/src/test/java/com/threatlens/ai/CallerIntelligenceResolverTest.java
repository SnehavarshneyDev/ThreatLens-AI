package com.threatlens.ai;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class CallerIntelligenceResolverTest {
    @Test
    public void exactFictionalSampleMatchTakesPrecedenceOverLocalReports() {
        CallerIntelligenceResolver.LookupResult result =
            CallerIntelligenceResolver.resolve("12025550103", "SAFE", 2);

        assertEquals("SPAM", result.category);
        assertEquals(CallerIntelligenceResolver.SOURCE_SAMPLE_DATABASE, result.source);
        assertTrue(result.sampleData);
        assertEquals(2, result.reportCount);
        assertEquals("SAFE", result.latestReportCategory);
    }

    @Test
    public void latestDeviceReportIsReturnedAsUnverifiedLocalIntelligence() {
        CallerIntelligenceResolver.LookupResult result =
            CallerIntelligenceResolver.resolve("14155552671", "FRAUD", 3);

        assertEquals("FRAUD", result.category);
        assertEquals("CRITICAL", result.riskLevel);
        assertEquals(CallerIntelligenceResolver.SOURCE_LOCAL_REPORTS, result.source);
        assertFalse(result.sampleData);
        assertTrue(result.explanation.contains("unverified"));
        assertTrue(result.recommendation.contains("Do not share passwords"));
    }

    @Test
    public void telemarketingReportRemainsDistinctFromBusinessClassification() {
        CallerIntelligenceResolver.LookupResult result =
            CallerIntelligenceResolver.resolve("14155552671", "TELEMARKETING", 1);

        assertEquals("TELEMARKETING", result.category);
        assertEquals("MODERATE", result.riskLevel);
        assertEquals(CallerIntelligenceResolver.SOURCE_LOCAL_REPORTS, result.source);
    }

    @Test
    public void numberWithoutSampleMatchOrLocalReportRemainsUnknown() {
        CallerIntelligenceResolver.LookupResult result =
            CallerIntelligenceResolver.resolve("14155552671", "", 0);

        assertEquals("UNKNOWN", result.category);
        assertEquals("UNVERIFIED", result.riskLevel);
        assertEquals(CallerIntelligenceResolver.SOURCE_UNKNOWN, result.source);
        assertFalse(result.sampleData);
    }
}
