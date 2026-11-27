package com.threatlens.ai;

import java.util.regex.Pattern;

final class CallerNumberValidator {
    private static final Pattern ALLOWED_FORMAT = Pattern.compile("\\+?[0-9().\\s-]+");

    private CallerNumberValidator() {}

    static String normalize(String number) {
        if (number == null || number.trim().isEmpty()) {
            throw new IllegalArgumentException("Enter a phone number.");
        }

        String trimmed = number.trim();
        if (!ALLOWED_FORMAT.matcher(trimmed).matches()) {
            throw new IllegalArgumentException("Use digits and standard phone-number formatting only.");
        }

        String digits = trimmed.replaceAll("\\D", "");
        if (digits.length() < 7 || digits.length() > 15) {
            throw new IllegalArgumentException("Enter a phone number containing 7 to 15 digits.");
        }

        return digits;
    }
}
