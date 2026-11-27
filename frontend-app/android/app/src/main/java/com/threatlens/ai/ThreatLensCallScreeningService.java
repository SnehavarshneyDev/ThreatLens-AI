package com.threatlens.ai;

import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Build;
import android.telecom.Call;
import android.telecom.CallScreeningService;
import android.util.Log;

import org.json.JSONException;

public final class ThreatLensCallScreeningService extends CallScreeningService {
    private static final String TAG = "ThreatLensCallScreening";

    @Override
    public void onScreenCall(Call.Details details) {
        respondToCall(details, allowCallResponse());

        CallerCallScreeningDecision decision;
        String callerNumber;
        try {
            boolean incoming = isIncomingCall(details);
            if (!incoming) {
                return;
            }

            callerNumber = getCallerNumber(details);
            decision = CallerCallScreeningDecision.forIncoming(classifyIncomingCaller(callerNumber));
        } catch (RuntimeException error) {
            Log.e(TAG, "Call was allowed, but local classification could not be completed.", error);
            return;
        }

        if (!decision.shouldRecordEvent()) {
            return;
        }

        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            Log.i(TAG, "Incoming call classified as " + decision.classification.category + "; allowed.");
        }

        try {
            if (CallerSecurityStore.isHistoryEnabled(this)) {
                CallerSecurityStore.recordEvent(
                    this,
                    callerNumber,
                    decision.classification,
                    false
                );
            }
        } catch (JSONException error) {
            Log.e(TAG, "Could not save the opted-in local call event.", error);
        } catch (RuntimeException error) {
            Log.e(TAG, "Could not access the opted-in local call history.", error);
        }
    }

    private boolean isIncomingCall(Call.Details details) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q
            && details.getCallDirection() == Call.Details.DIRECTION_INCOMING;
    }

    private String getCallerNumber(Call.Details details) {
        Uri handle = details.getHandle();
        if (handle == null || !"tel".equals(handle.getScheme())) {
            return null;
        }
        return handle.getSchemeSpecificPart();
    }

    private CallerThreatClassifier.Classification classifyIncomingCaller(String callerNumber) {
        if (callerNumber == null || callerNumber.trim().isEmpty()) {
            return CallerThreatClassifier.classify(callerNumber);
        }

        String normalizedNumber;
        try {
            normalizedNumber = CallerNumberValidator.normalize(callerNumber);
        } catch (IllegalArgumentException error) {
            return CallerThreatClassifier.classify(callerNumber);
        }

        CallerSecurityStore.ReportSummary reports;
        try {
            reports = CallerSecurityStore.getCallerReportSummary(this, normalizedNumber);
        } catch (JSONException | RuntimeException error) {
            Log.e(TAG, "Could not read local caller reports; using the sample classifier.", error);
            return CallerThreatClassifier.classify(normalizedNumber);
        }

        return CallerIntelligenceResolver.resolve(
            normalizedNumber,
            reports.latestCategory,
            reports.count
        ).classification;
    }

    private CallResponse allowCallResponse() {
        return responseFor(CallerCallScreeningDecision.evaluate(false, null));
    }

    private CallResponse responseFor(CallerCallScreeningDecision decision) {
        return new CallResponse.Builder()
            .setDisallowCall(decision.disallowCall)
            .setRejectCall(decision.rejectCall)
            .setSilenceCall(decision.silenceCall)
            .setSkipCallLog(decision.skipCallLog)
            .setSkipNotification(decision.skipNotification)
            .build();
    }
}
