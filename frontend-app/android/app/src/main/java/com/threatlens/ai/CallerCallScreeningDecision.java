package com.threatlens.ai;

final class CallerCallScreeningDecision {
    final boolean incoming;
    final CallerThreatClassifier.Classification classification;
    final boolean disallowCall;
    final boolean rejectCall;
    final boolean silenceCall;
    final boolean skipCallLog;
    final boolean skipNotification;

    private CallerCallScreeningDecision(
        boolean incoming,
        CallerThreatClassifier.Classification classification
    ) {
        this.incoming = incoming;
        this.classification = classification;
        this.disallowCall = false;
        this.rejectCall = false;
        this.silenceCall = false;
        this.skipCallLog = false;
        this.skipNotification = false;
    }

    static CallerCallScreeningDecision evaluate(boolean incoming, String callerNumber) {
        CallerThreatClassifier.Classification classification = incoming
            ? CallerThreatClassifier.classify(callerNumber)
            : null;
        return new CallerCallScreeningDecision(incoming, classification);
    }

    static CallerCallScreeningDecision forIncoming(
        CallerThreatClassifier.Classification classification
    ) {
        return new CallerCallScreeningDecision(true, classification);
    }

    boolean shouldRecordEvent() {
        return incoming && classification != null;
    }
}
