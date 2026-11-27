package com.threatlens.ai;

final class CallerIntelligenceResolver {
    static final String SOURCE_SAMPLE_DATABASE = "SAMPLE_DATABASE";
    static final String SOURCE_LOCAL_REPORTS = "LOCAL_REPORTS";
    static final String SOURCE_UNKNOWN = "UNKNOWN";

    private CallerIntelligenceResolver() {}

    static boolean isReportCategory(String category) {
        return "SPAM".equals(category)
            || "FRAUD".equals(category)
            || "TELEMARKETING".equals(category)
            || "SAFE".equals(category);
    }

    static LookupResult resolve(String number, String latestReportCategory, int reportCount) {
        CallerThreatClassifier.Classification sampleClassification =
            CallerThreatClassifier.classify(number);

        if (sampleClassification.sampleData) {
            return new LookupResult(
                number,
                sampleClassification,
                SOURCE_SAMPLE_DATABASE,
                reportCount,
                latestReportCategory
            );
        }

        if (reportCount > 0 && isReportCategory(latestReportCategory)) {
            CallerThreatClassifier.Classification reportClassification =
                classificationForReport(latestReportCategory, reportCount);
            return new LookupResult(
                number,
                reportClassification,
                SOURCE_LOCAL_REPORTS,
                reportCount,
                latestReportCategory
            );
        }

        return new LookupResult(
            number,
            sampleClassification,
            SOURCE_UNKNOWN,
            reportCount,
            latestReportCategory
        );
    }

    private static CallerThreatClassifier.Classification classificationForReport(
        String category,
        int reportCount
    ) {
        String reason = "Latest on-device report: " + category + ". Based on "
            + reportCount + " user-submitted report(s) stored on this device; unverified and not shared globally.";

        switch (category) {
            case "FRAUD":
                return new CallerThreatClassifier.Classification(
                    category, "CRITICAL", 95, reason, false
                );
            case "SPAM":
                return new CallerThreatClassifier.Classification(
                    category, "HIGH", 80, reason, false
                );
            case "TELEMARKETING":
                return new CallerThreatClassifier.Classification(
                    category, "MODERATE", 55, reason, false
                );
            case "SAFE":
                return new CallerThreatClassifier.Classification(
                    category, "LOW", 10, reason, false
                );
            default:
                throw new IllegalArgumentException("Unsupported caller report category.");
        }
    }

    static final class LookupResult {
        final String number;
        final String category;
        final String riskLevel;
        final int riskScore;
        final String explanation;
        final String recommendation;
        final String source;
        final boolean sampleData;
        final int reportCount;
        final String latestReportCategory;
        final CallerThreatClassifier.Classification classification;

        LookupResult(
            String number,
            CallerThreatClassifier.Classification classification,
            String source,
            int reportCount,
            String latestReportCategory
        ) {
            this.number = CallerThreatClassifier.maskNumber(number);
            this.category = classification.category;
            this.riskLevel = classification.riskLevel;
            this.riskScore = classification.riskScore;
            this.explanation = classification.reason;
            this.recommendation = recommendationFor(classification.category);
            this.source = source;
            this.sampleData = classification.sampleData;
            this.reportCount = reportCount;
            this.latestReportCategory = reportCount > 0 ? latestReportCategory : "";
            this.classification = classification;
        }
    }

    private static String recommendationFor(String category) {
        switch (category) {
            case "FRAUD":
                return "Do not share passwords, verification codes, or payment details. Contact the organization through an official channel.";
            case "SPAM":
                return "Avoid sharing personal information. Ignore or block unwanted calls using your phone app.";
            case "TELEMARKETING":
                return "Treat this as an unverified local report. Decline or use your phone app's block or opt-out tools if unwanted.";
            case "SAFE":
                return "A local source marked this number safe; still verify unexpected requests independently.";
            case "BUSINESS":
                return "Verify the caller using the organization's official contact details before sharing information.";
            default:
                return "This caller is unverified. Do not share sensitive information; verify unexpected requests independently.";
        }
    }
}
