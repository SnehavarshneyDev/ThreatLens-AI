package com.threatlens.ai;

import android.app.role.RoleManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.os.Build;
import android.util.Log;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;
import org.json.JSONException;

@CapacitorPlugin(name = "CallerSecurity")
public final class CallerSecurityPlugin extends Plugin {
    private static final String TAG = "CallerSecurityPlugin";

    @PluginMethod
    public void getStatus(PluginCall call) {
        resolveStatus(call);
    }

    @PluginMethod
    public void requestScreeningRole(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("Android 10 or later is required for the Call Screening role.");
            return;
        }

        RoleManager roleManager = getContext().getSystemService(RoleManager.class);
        if (roleManager == null || !roleManager.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)) {
            call.reject("This device does not offer the Android Call Screening role.");
            return;
        }

        if (roleManager.isRoleHeld(RoleManager.ROLE_CALL_SCREENING)) {
            resolveStatus(call);
            return;
        }

        try {
            Intent roleRequest = roleManager.createRequestRoleIntent(RoleManager.ROLE_CALL_SCREENING);
            startActivityForResult(call, roleRequest, "screeningRoleResult");
        } catch (ActivityNotFoundException error) {
            Log.e(TAG, "The Android Call Screening role prompt could not be opened.", error);
            call.reject("Android could not open the Call Screening role prompt.");
        }
    }

    @ActivityCallback
    private void screeningRoleResult(PluginCall call, ActivityResult result) {
        resolveStatus(call);
    }

    @PluginMethod
    public void setEventHistoryEnabled(PluginCall call) {
        Boolean enabled = call.getBoolean("enabled");
        if (enabled == null) {
            call.reject("The enabled value is required.");
            return;
        }

        if (enabled && !hasScreeningRole()) {
            call.reject("Grant the Android Call Screening role before enabling local event history.");
            return;
        }

        CallerSecurityStore.setHistoryEnabled(getContext(), enabled);
        resolveStatus(call);
    }

    @PluginMethod
    public void clearEvents(PluginCall call) {
        CallerSecurityStore.clearEvents(getContext());
        resolveStatus(call);
    }

    @PluginMethod
    public void classifyTestNumber(PluginCall call) {
        String number = call.getString("number");
        if (number == null || number.trim().isEmpty()) {
            call.reject("Enter a phone number to classify.");
            return;
        }

        CallerThreatClassifier.Classification classification =
            CallerThreatClassifier.classify(number);
        boolean savedToHistory = CallerSecurityStore.isHistoryEnabled(getContext());

        if (savedToHistory) {
            try {
                CallerSecurityStore.recordEvent(getContext(), number, classification, true);
            } catch (JSONException error) {
                Log.e(TAG, "Could not save the opted-in caller test event.", error);
                call.reject("The number was classified, but its local test event could not be saved.");
                return;
            }
        }

        JSObject result = new JSObject();
        result.put("number", CallerThreatClassifier.maskNumber(number));
        result.put("category", classification.category);
        result.put("riskLevel", classification.riskLevel);
        result.put("riskScore", classification.riskScore);
        result.put("explanation", classification.reason);
        result.put("sampleData", classification.sampleData);
        result.put("savedToHistory", savedToHistory);
        result.put("testEvent", true);
        call.resolve(result);
    }

    @PluginMethod
    public void lookupCaller(PluginCall call) {
        String number;
        try {
            number = CallerNumberValidator.normalize(call.getString("number"));
        } catch (IllegalArgumentException error) {
            call.reject(error.getMessage());
            return;
        }

        try {
            CallerIntelligenceResolver.LookupResult result = resolveCallerIntelligence(number);
            CallerSecurityStore.recordCallerLookup(getContext(), result);
            JSObject response = new JSObject();
            response.put("lookup", createCallerIntelligenceResult(result));
            response.put("lookups", toJsArray(CallerSecurityStore.getCallerLookupsForUi(getContext())));
            call.resolve(response);
        } catch (JSONException error) {
            Log.e(TAG, "Could not read the local caller intelligence database.", error);
            call.reject("Could not read local caller intelligence.");
        } catch (RuntimeException error) {
            Log.e(TAG, "Could not complete the local caller lookup.", error);
            call.reject("Could not complete the local caller lookup.");
        }
    }

    @PluginMethod
    public void submitCallerReport(PluginCall call) {
        String number;
        try {
            number = CallerNumberValidator.normalize(call.getString("number"));
        } catch (IllegalArgumentException error) {
            call.reject(error.getMessage());
            return;
        }

        String category = call.getString("category");
        if (!CallerIntelligenceResolver.isReportCategory(category)) {
            call.reject("Choose Spam, Fraud, Telemarketing, or Safe as the report category.");
            return;
        }

        try {
            CallerSecurityStore.recordCallerReport(getContext(), number, category);
        } catch (JSONException error) {
            Log.e(TAG, "Could not serialize the local caller report.", error);
            call.reject("The local caller report could not be saved.");
            return;
        } catch (RuntimeException error) {
            Log.e(TAG, "Could not persist the local caller report.", error);
            call.reject("The local caller report could not be saved.");
            return;
        }

        try {
            CallerIntelligenceResolver.LookupResult lookup = resolveCallerIntelligence(number);
            CallerSecurityStore.recordCallerLookup(getContext(), lookup);
            JSObject response = new JSObject();
            response.put("lookup", createCallerIntelligenceResult(lookup));
            response.put("reports", toJsArray(CallerSecurityStore.getCallerReportsForUi(getContext())));
            response.put("lookups", toJsArray(CallerSecurityStore.getCallerLookupsForUi(getContext())));
            call.resolve(response);
        } catch (JSONException error) {
            Log.e(TAG, "The report was saved, but its caller lookup history could not be updated.", error);
            call.reject("Your report was saved on this device, but lookup history could not be updated.");
        } catch (RuntimeException error) {
            Log.e(TAG, "The report was saved, but its caller lookup history could not be updated.", error);
            call.reject("Your report was saved on this device, but lookup history could not be updated.");
        }
    }

    @PluginMethod
    public void getCallerReports(PluginCall call) {
        try {
            JSObject response = new JSObject();
            response.put("reports", toJsArray(CallerSecurityStore.getCallerReportsForUi(getContext())));
            call.resolve(response);
        } catch (JSONException error) {
            Log.e(TAG, "Could not read local caller reports.", error);
            call.reject("Could not read local caller reports.");
        }
    }

    @PluginMethod
    public void getCallerLookups(PluginCall call) {
        try {
            JSObject response = new JSObject();
            response.put("lookups", toJsArray(CallerSecurityStore.getCallerLookupsForUi(getContext())));
            call.resolve(response);
        } catch (JSONException error) {
            Log.e(TAG, "Could not read local caller lookup history.", error);
            call.reject("Could not read local caller lookup history.");
        }
    }

    @PluginMethod
    public void clearCallerLookups(PluginCall call) {
        try {
            CallerSecurityStore.clearCallerLookups(getContext());
            JSObject response = new JSObject();
            response.put("lookups", toJsArray(CallerSecurityStore.getCallerLookupsForUi(getContext())));
            call.resolve(response);
        } catch (JSONException error) {
            Log.e(TAG, "Could not read local caller lookup history after clearing it.", error);
            call.reject("Local caller lookup history was cleared, but it could not be refreshed.");
        } catch (RuntimeException error) {
            Log.e(TAG, "Could not clear local caller lookup history.", error);
            call.reject("Could not clear local caller lookup history.");
        }
    }

    @PluginMethod
    public void clearCallerReports(PluginCall call) {
        try {
            CallerSecurityStore.clearCallerReports(getContext());
            JSObject response = new JSObject();
            response.put("reports", toJsArray(CallerSecurityStore.getCallerReportsForUi(getContext())));
            call.resolve(response);
        } catch (JSONException error) {
            Log.e(TAG, "Could not read local caller reports after clearing them.", error);
            call.reject("Local caller reports were cleared, but the history could not be refreshed.");
        } catch (RuntimeException error) {
            Log.e(TAG, "Could not clear local caller reports.", error);
            call.reject("Could not clear local caller reports.");
        }
    }

    private CallerIntelligenceResolver.LookupResult resolveCallerIntelligence(String number)
        throws JSONException {
        CallerSecurityStore.ReportSummary reportSummary =
            CallerSecurityStore.getCallerReportSummary(getContext(), number);
        return CallerIntelligenceResolver.resolve(
            number,
            reportSummary.latestCategory,
            reportSummary.count
        );
    }

    private JSObject createCallerIntelligenceResult(
        CallerIntelligenceResolver.LookupResult result
    ) throws JSONException {
        JSObject response = new JSObject();
        response.put("number", result.number);
        response.put("category", result.category);
        response.put("riskLevel", result.riskLevel);
        response.put("riskScore", result.riskScore);
        response.put("explanation", result.explanation);
        response.put("recommendation", result.recommendation);
        response.put("source", result.source);
        response.put("sampleData", result.sampleData);
        response.put("reportCount", result.reportCount);
        response.put("latestReportCategory", result.latestReportCategory);
        return response;
    }

    private boolean hasScreeningRole() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            return false;
        }

        RoleManager roleManager = getContext().getSystemService(RoleManager.class);
        return roleManager != null
            && roleManager.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING)
            && roleManager.isRoleHeld(RoleManager.ROLE_CALL_SCREENING);
    }

    private void resolveStatus(PluginCall call) {
        try {
            call.resolve(createStatus());
        } catch (JSONException error) {
            Log.e(TAG, "Could not read local caller-security status.", error);
            call.reject("Could not read local caller-security status.");
        }
    }

    private JSObject createStatus() throws JSONException {
        JSObject status = new JSObject();
        boolean supported = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q;
        RoleManager roleManager = supported
            ? getContext().getSystemService(RoleManager.class)
            : null;
        boolean roleAvailable = roleManager != null
            && roleManager.isRoleAvailable(RoleManager.ROLE_CALL_SCREENING);

        status.put("supported", supported);
        status.put("roleAvailable", roleAvailable);
        status.put("roleHeld", roleAvailable && roleManager.isRoleHeld(RoleManager.ROLE_CALL_SCREENING));
        status.put("eventHistoryEnabled", CallerSecurityStore.isHistoryEnabled(getContext()));
        status.put("events", toJsArray(CallerSecurityStore.getEvents(getContext())));
        status.put("sampleCallers", sampleCallers());
        status.put("unknownDemoNumber", CallerThreatClassifier.UNKNOWN_DEMO_NUMBER);
        return status;
    }

    private JSArray toJsArray(JSONArray source) throws JSONException {
        JSArray result = new JSArray();
        for (int index = 0; index < source.length(); index++) {
            result.put(source.getJSONObject(index));
        }
        return result;
    }

    private JSArray sampleCallers() throws JSONException {
        JSArray result = new JSArray();
        for (CallerThreatClassifier.SampleCaller sample : CallerThreatClassifier.getSampleCallers()) {
            JSObject item = new JSObject();
            item.put("number", sample.number);
            item.put("label", sample.label);
            item.put("category", sample.classification.category);
            item.put("riskLevel", sample.classification.riskLevel);
            item.put("riskScore", sample.classification.riskScore);
            item.put("reason", sample.classification.reason);
            item.put("sampleData", true);
            result.put(item);
        }
        return result;
    }
}
