package com.threatlens.ai;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.content.Context;
import android.content.ContextWrapper;
import android.content.SharedPreferences;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class CallerSecurityStoreInstrumentedTest {
    @Test
    public void reportsPersistIndependentlyAndOnlyExposeMaskedNumbers() throws Exception {
        Context context = testContext("_caller_intelligence_test");
        CallerSecurityStore.clearCallerReports(context);
        CallerSecurityStore.clearCallerLookups(context);
        CallerSecurityStore.setHistoryEnabled(context, false);

        try {
            CallerSecurityStore.recordCallerReport(context, "12025550103", "SPAM");
            CallerSecurityStore.setHistoryEnabled(context, false);
            CallerSecurityStore.recordCallerLookup(
                context,
                CallerIntelligenceResolver.resolve("12025550103", "SPAM", 1)
            );

            CallerSecurityStore.ReportSummary summary =
                CallerSecurityStore.getCallerReportSummary(context, "12025550103");
            JSONArray reports = CallerSecurityStore.getCallerReportsForUi(context);
            JSONArray lookups = CallerSecurityStore.getCallerLookupsForUi(context);
            JSONObject visibleReport = reports.getJSONObject(0);
            JSONObject visibleLookup = lookups.getJSONObject(0);

            assertEquals(1, summary.count);
            assertEquals("SPAM", summary.latestCategory);
            assertEquals("•••• 0103", visibleReport.getString("number"));
            assertFalse(visibleReport.has("normalizedNumber"));
            assertEquals(1, lookups.length());
            assertEquals("•••• 0103", visibleLookup.getString("number"));
            assertEquals("SPAM", visibleLookup.getString("category"));
            assertFalse(visibleLookup.has("normalizedNumber"));

            CallerSecurityStore.clearCallerReports(context);
            assertEquals(0, CallerSecurityStore.getCallerReportSummary(context, "12025550103").count);
            CallerSecurityStore.clearCallerLookups(context);
            assertEquals(0, CallerSecurityStore.getCallerLookupsForUi(context).length());
        } finally {
            CallerSecurityStore.clearCallerReports(context);
            CallerSecurityStore.clearCallerLookups(context);
            context.deleteSharedPreferences("threatlens_caller_security_caller_intelligence_test");
        }
    }

    @Test
    public void callEventHistoryIsOptInMasksNumbersAndClearsWhenDisabled() throws Exception {
        Context context = testContext("_call_event_test");
        CallerSecurityStore.setHistoryEnabled(context, false);

        try {
            CallerThreatClassifier.Classification spam =
                CallerThreatClassifier.classify("+1 202 555 0103");
            CallerSecurityStore.recordEvent(context, "+1 202 555 0103", spam, false);
            assertEquals(0, CallerSecurityStore.getEvents(context).length());

            CallerSecurityStore.setHistoryEnabled(context, true);
            CallerSecurityStore.recordEvent(
                context,
                null,
                CallerThreatClassifier.classify(null),
                false
            );
            CallerSecurityStore.recordEvent(context, "+1 202 555 0103", spam, true);

            JSONArray events = CallerSecurityStore.getEvents(context);
            JSONObject manualTest = events.getJSONObject(0);
            JSONObject screenedCall = events.getJSONObject(1);
            assertEquals(2, events.length());
            assertEquals("•••• 0103", manualTest.getString("number"));
            assertTrue(manualTest.getBoolean("testEvent"));
            assertEquals("Private / withheld", screenedCall.getString("number"));
            assertEquals("UNKNOWN", screenedCall.getString("category"));
            assertFalse(screenedCall.getBoolean("testEvent"));

            CallerSecurityStore.setHistoryEnabled(context, false);
            assertFalse(CallerSecurityStore.isHistoryEnabled(context));
            assertEquals(0, CallerSecurityStore.getEvents(context).length());
        } finally {
            CallerSecurityStore.setHistoryEnabled(context, false);
            context.deleteSharedPreferences("threatlens_caller_security_call_event_test");
        }
    }

    private Context testContext(String preferenceSuffix) {
        Context targetContext = InstrumentationRegistry.getInstrumentation().getTargetContext();
        return new ContextWrapper(targetContext) {
            @Override
            public SharedPreferences getSharedPreferences(String name, int mode) {
                return super.getSharedPreferences(name + preferenceSuffix, mode);
            }
        };
    }
}
