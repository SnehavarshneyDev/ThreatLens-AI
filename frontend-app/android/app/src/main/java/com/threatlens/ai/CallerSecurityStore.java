package com.threatlens.ai;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

final class CallerSecurityStore {
    private static final String PREFERENCES_NAME = "threatlens_caller_security";
    private static final String KEY_HISTORY_ENABLED = "event_history_enabled";
    private static final String KEY_EVENTS = "local_call_events";
    private static final String KEY_CALLER_REPORTS = "local_caller_reports";
    private static final String KEY_CALLER_LOOKUPS = "local_caller_lookups";
    private static final int MAX_EVENTS = 20;
    private static final int MAX_CALLER_REPORTS = 100;
    private static final int MAX_CALLER_LOOKUPS = 20;

    private CallerSecurityStore() {}

    static boolean isHistoryEnabled(Context context) {
        return preferences(context).getBoolean(KEY_HISTORY_ENABLED, false);
    }

    static synchronized void setHistoryEnabled(Context context, boolean enabled) {
        SharedPreferences.Editor editor = preferences(context)
            .edit()
            .putBoolean(KEY_HISTORY_ENABLED, enabled);
        if (!enabled) {
            editor.putString(KEY_EVENTS, "[]");
        }
        editor.apply();
    }

    static synchronized JSONArray getEvents(Context context) throws JSONException {
        return new JSONArray(preferences(context).getString(KEY_EVENTS, "[]"));
    }

    static synchronized void recordEvent(
        Context context,
        String callerNumber,
        CallerThreatClassifier.Classification classification,
        boolean testEvent
    ) throws JSONException {
        if (!isHistoryEnabled(context)) {
            return;
        }

        JSONArray previousEvents = getEvents(context);
        JSONArray recentEvents = new JSONArray();
        JSONObject event = new JSONObject();
        event.put("number", CallerThreatClassifier.maskNumber(callerNumber));
        event.put("category", classification.category);
        event.put("riskLevel", classification.riskLevel);
        event.put("riskScore", classification.riskScore);
        event.put("reason", classification.reason);
        event.put("sampleData", classification.sampleData);
        event.put("testEvent", testEvent);
        event.put("timestamp", System.currentTimeMillis());
        recentEvents.put(event);

        for (int index = 0; index < previousEvents.length() && index < MAX_EVENTS - 1; index++) {
            recentEvents.put(previousEvents.getJSONObject(index));
        }

        preferences(context)
            .edit()
            .putString(KEY_EVENTS, recentEvents.toString())
            .apply();
    }

    static synchronized void clearEvents(Context context) {
        preferences(context).edit().putString(KEY_EVENTS, "[]").apply();
    }

    static synchronized void recordCallerReport(
        Context context,
        String number,
        String category
    ) throws JSONException {
        String normalizedNumber = CallerNumberValidator.normalize(number);
        if (!CallerIntelligenceResolver.isReportCategory(category)) {
            throw new IllegalArgumentException("Choose a supported caller report category.");
        }

        JSONArray previousReports = callerReports(context);
        JSONArray recentReports = new JSONArray();
        JSONObject report = new JSONObject();
        report.put("normalizedNumber", normalizedNumber);
        report.put("category", category);
        report.put("timestamp", System.currentTimeMillis());
        recentReports.put(report);

        for (int index = 0; index < previousReports.length() && index < MAX_CALLER_REPORTS - 1; index++) {
            recentReports.put(previousReports.getJSONObject(index));
        }

        boolean persisted = preferences(context)
            .edit()
            .putString(KEY_CALLER_REPORTS, recentReports.toString())
            .commit();
        if (!persisted) {
            throw new IllegalStateException("The caller report could not be saved to device storage.");
        }
    }

    static synchronized ReportSummary getCallerReportSummary(
        Context context,
        String number
    ) throws JSONException {
        String normalizedNumber = CallerNumberValidator.normalize(number);
        JSONArray reports = callerReports(context);
        int reportCount = 0;
        String latestCategory = "";

        for (int index = 0; index < reports.length(); index++) {
            JSONObject report = reports.getJSONObject(index);
            if (normalizedNumber.equals(report.optString("normalizedNumber"))) {
                if (reportCount == 0) {
                    latestCategory = report.optString("category", "");
                }
                reportCount++;
            }
        }

        return new ReportSummary(reportCount, latestCategory);
    }

    static synchronized JSONArray getCallerReportsForUi(Context context) throws JSONException {
        JSONArray storedReports = callerReports(context);
        JSONArray visibleReports = new JSONArray();

        for (int index = 0; index < storedReports.length(); index++) {
            JSONObject storedReport = storedReports.getJSONObject(index);
            JSONObject visibleReport = new JSONObject();
            visibleReport.put(
                "number",
                CallerThreatClassifier.maskNumber(storedReport.optString("normalizedNumber"))
            );
            visibleReport.put("category", storedReport.optString("category", "UNKNOWN"));
            visibleReport.put("timestamp", storedReport.optLong("timestamp"));
            visibleReports.put(visibleReport);
        }

        return visibleReports;
    }

    static synchronized void clearCallerReports(Context context) {
        boolean cleared = preferences(context)
            .edit()
            .putString(KEY_CALLER_REPORTS, "[]")
            .commit();
        if (!cleared) {
            throw new IllegalStateException("The local caller reports could not be cleared.");
        }
    }

    static synchronized void recordCallerLookup(
        Context context,
        CallerIntelligenceResolver.LookupResult lookup
    ) throws JSONException {
        JSONArray previousLookups = callerLookups(context);
        JSONArray recentLookups = new JSONArray();
        JSONObject entry = new JSONObject();
        entry.put("number", lookup.number);
        entry.put("category", lookup.category);
        entry.put("riskLevel", lookup.riskLevel);
        entry.put("riskScore", lookup.riskScore);
        entry.put("source", lookup.source);
        entry.put("timestamp", System.currentTimeMillis());
        recentLookups.put(entry);

        for (int index = 0; index < previousLookups.length() && index < MAX_CALLER_LOOKUPS - 1; index++) {
            recentLookups.put(previousLookups.getJSONObject(index));
        }

        boolean persisted = preferences(context)
            .edit()
            .putString(KEY_CALLER_LOOKUPS, recentLookups.toString())
            .commit();
        if (!persisted) {
            throw new IllegalStateException("The caller lookup could not be saved to device storage.");
        }
    }

    static synchronized JSONArray getCallerLookupsForUi(Context context) throws JSONException {
        JSONArray storedLookups = callerLookups(context);
        JSONArray visibleLookups = new JSONArray();

        for (int index = 0; index < storedLookups.length(); index++) {
            JSONObject storedLookup = storedLookups.getJSONObject(index);
            JSONObject visibleLookup = new JSONObject();
            visibleLookup.put("number", storedLookup.optString("number", "Private / withheld"));
            visibleLookup.put("category", storedLookup.optString("category", "UNKNOWN"));
            visibleLookup.put("riskLevel", storedLookup.optString("riskLevel", "UNVERIFIED"));
            visibleLookup.put("riskScore", storedLookup.optInt("riskScore", 50));
            visibleLookup.put(
                "source",
                storedLookup.optString("source", CallerIntelligenceResolver.SOURCE_UNKNOWN)
            );
            visibleLookup.put("timestamp", storedLookup.optLong("timestamp"));
            visibleLookups.put(visibleLookup);
        }

        return visibleLookups;
    }

    static synchronized void clearCallerLookups(Context context) {
        boolean cleared = preferences(context)
            .edit()
            .putString(KEY_CALLER_LOOKUPS, "[]")
            .commit();
        if (!cleared) {
            throw new IllegalStateException("The local caller lookup history could not be cleared.");
        }
    }

    private static JSONArray callerReports(Context context) throws JSONException {
        return new JSONArray(preferences(context).getString(KEY_CALLER_REPORTS, "[]"));
    }

    private static JSONArray callerLookups(Context context) throws JSONException {
        return new JSONArray(preferences(context).getString(KEY_CALLER_LOOKUPS, "[]"));
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences(PREFERENCES_NAME, Context.MODE_PRIVATE);
    }

    static final class ReportSummary {
        final int count;
        final String latestCategory;

        ReportSummary(int count, String latestCategory) {
            this.count = count;
            this.latestCategory = latestCategory;
        }
    }
}
