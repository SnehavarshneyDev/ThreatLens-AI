package com.threatlens.ai;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

final class CallerThreatClassifier {
    static final String UNKNOWN_DEMO_NUMBER = "+1 202 555 0199";

    private static final List<SampleCaller> SAMPLE_CALLERS;
    private static final Map<String, SampleCaller> SAMPLE_CALLERS_BY_NUMBER;

    static {
        List<SampleCaller> samples = new ArrayList<>();
        samples.add(new SampleCaller(
            "+1 202 555 0101",
            "Demo Safe Caller",
            new Classification("SAFE", "LOW", 10, "Exact match in the fictional local sample directory.", true)
        ));
        samples.add(new SampleCaller(
            "+1 202 555 0102",
            "Demo Business Caller",
            new Classification("BUSINESS", "LOW", 15, "Exact match in the fictional local sample directory.", true)
        ));
        samples.add(new SampleCaller(
            "+1 202 555 0103",
            "Demo Spam Caller",
            new Classification("SPAM", "HIGH", 80, "Exact match in the fictional local sample directory.", true)
        ));
        samples.add(new SampleCaller(
            "+1 202 555 0104",
            "Demo Fraud Warning",
            new Classification("FRAUD", "CRITICAL", 95, "Exact match in the fictional local sample directory.", true)
        ));

        Map<String, SampleCaller> sampleMap = new HashMap<>();
        for (SampleCaller sample : samples) {
            sampleMap.put(normalizeNumber(sample.number), sample);
        }

        SAMPLE_CALLERS = Collections.unmodifiableList(samples);
        SAMPLE_CALLERS_BY_NUMBER = Collections.unmodifiableMap(sampleMap);
    }

    private CallerThreatClassifier() {}

    static Classification classify(String number) {
        SampleCaller sample = SAMPLE_CALLERS_BY_NUMBER.get(normalizeNumber(number));
        if (sample != null) {
            return sample.classification;
        }

        return new Classification(
            "UNKNOWN",
            "UNVERIFIED",
            50,
            "No exact local sample match. This caller is unverified.",
            false
        );
    }

    static List<SampleCaller> getSampleCallers() {
        return SAMPLE_CALLERS;
    }

    static String maskNumber(String number) {
        String digits = normalizeNumber(number);
        if (digits.isEmpty()) {
            return "Private / withheld";
        }
        if (digits.length() <= 4) {
            return "••••";
        }
        return "•••• " + digits.substring(digits.length() - 4);
    }

    private static String normalizeNumber(String number) {
        if (number == null) {
            return "";
        }
        return number.replaceAll("\\D", "");
    }

    static final class Classification {
        final String category;
        final String riskLevel;
        final int riskScore;
        final String reason;
        final boolean sampleData;

        Classification(String category, String riskLevel, int riskScore, String reason, boolean sampleData) {
            this.category = category;
            this.riskLevel = riskLevel;
            this.riskScore = riskScore;
            this.reason = reason;
            this.sampleData = sampleData;
        }
    }

    static final class SampleCaller {
        final String number;
        final String label;
        final Classification classification;

        SampleCaller(String number, String label, Classification classification) {
            this.number = number;
            this.label = label;
            this.classification = classification;
        }
    }
}
