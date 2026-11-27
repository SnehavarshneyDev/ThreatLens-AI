package com.threatlens.ai;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.fail;

import org.junit.Test;

public class CallerNumberValidatorTest {
    @Test
    public void normalizesFormattedNumbersForLocalMatching() {
        assertEquals("12025550103", CallerNumberValidator.normalize("+1 (202) 555-0103"));
    }

    @Test
    public void rejectsEmptyMalformedAndOutOfRangeNumbers() {
        assertInvalid(null);
        assertInvalid("   ");
        assertInvalid("call 12025550103");
        assertInvalid("123456");
        assertInvalid("1234567890123456");
        assertInvalid("12+3456789");
    }

    private void assertInvalid(String number) {
        try {
            CallerNumberValidator.normalize(number);
            fail("Expected an invalid phone number to be rejected.");
        } catch (IllegalArgumentException expected) {
            // Expected validation failure.
        }
    }
}
