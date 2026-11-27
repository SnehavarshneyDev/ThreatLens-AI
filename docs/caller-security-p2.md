# Caller Security P2 (Android)

ThreatLens AI's caller-security foundation is an Android-only `CallScreeningService` with a Capacitor bridge. Android 10 (API 29) or later is required to request the Call Screening role.

## Enable screening

1. Sign in to ThreatLens AI and open **Caller Security**.
2. Tap **Request Android role**.
3. Choose ThreatLens AI in Android's system role prompt and confirm.

The user must approve this role. ThreatLens AI does not grant itself access, read contacts, or request call-log permissions. Device manufacturers may vary in how they expose call screening.

## Automatic incoming-call classification

- When Android delivers an incoming call and the app holds the Call Screening role, the native service automatically checks its number without manual entry.
- Exact fictional sample matches take precedence; otherwise, the latest matching report saved on this device is used as unverified local intelligence.
- Unavailable, private, malformed, or unmatched numbers remain `UNKNOWN` unless a valid local report matches.
- This is immediate local/demo classification, not globally verified or real-world caller identification.
- Does not reject, silence, or block calls; every screened call is explicitly allowed.
- Sends Android the allow response before attempting optional local history storage.
- Android does not expose a supported way for this screening service to replace the system's incoming-call display with a custom classification. When history is opted in, the masked classification is visible in the app's local event list after refresh.

The sample numbers are from the fictional `555-0100` range. They are demo fixtures, not a real reputation database.

## Caller intelligence and local reports

The Android **Caller Intelligence** section searches the fictional sample directory and reports submitted on the current device. It shows a risk level, explanation, and safety recommendation. A sample match takes precedence over user reports; otherwise, the latest local report is shown as unverified. A number with no local data remains `UNKNOWN`.

Users can submit `SPAM`, `FRAUD`, `TELEMARKETING`, or `SAFE` reports. The normalized phone number and report are kept in private app preferences so future lookups can match them; reports are synchronously persisted, remain on the device after the app closes, and are excluded from Android cloud backup and device transfer. The app does not upload or share reports globally. The UI displays only a masked number and provides a clear-history action. Up to 100 recent reports are retained.

The 20 most recent lookups are persisted in private app preferences with only masked numbers, category, risk, source, and timestamp. Users can clear lookup history separately from reports. Local reports are user-submitted signals, not verified caller identity or a global reputation score. Telemarketing reports remain distinct from the sample classifier's `BUSINESS` category.

## Manual classifier demo

On the Android app's **Caller Security** page, enter a number and choose **Classify number**, or run one of the clearly labeled fictional demo numbers. The classifier checks the number locally and displays a masked result, category, risk level, and explanation. The unlisted demo number demonstrates the `UNKNOWN` result. This workflow does not place or simulate a call; it does not test the Android incoming-call service.

If optional event history is enabled, manual tests are saved as explicitly labeled demo events using the same masked, on-device storage as screened-call events.

## Emulator incoming-call demonstration

1. Install the app on an Android 10+ emulator with telephony support. Open **Caller Security**, request the Android Call Screening role, and approve the system prompt. Confirm the page says **Caller screening is enabled**.
2. Enable **Save masked events on this device**. This opt-in is required for screened events to persist and appear in the app.
3. From PowerShell or a terminal with `adb`, inject one of the fictional incoming numbers:

   ```text
   adb devices -l
   adb -s emulator-5554 emu gsm call +12025550103
   ```

   The sample fixtures are `0101` SAFE, `0102` BUSINESS, `0103` SPAM, and `0104` FRAUD; `0199` is an unlisted UNKNOWN fixture. Replace `emulator-5554` with the serial reported by `adb devices -l`.
4. After the call appears, end it from the emulator's phone UI or run `adb -s emulator-5554 emu gsm cancel +12025550103`. Return to Caller Security; the page refreshes its event history on foreground and shows the masked number, category, risk, and whether it was an incoming screening or a manual demo.

The emulator command can inject a GSM call, but the emulator must actually assign ThreatLens AI the Call Screening role for its service to receive it. Check the role status in the app; do not treat a simulated ringing call by itself as proof that classification ran. If the emulator image does not delegate GSM calls to screening services, use a physical Android device.

## Optional event history and privacy

Call-event history is off by default. If enabled from the page, the app stores up to 20 events in private on-device preferences, containing a masked number, category, risk level and score, explanation, sample-match indicator, event type, and timestamp. Manual test events are labeled separately from incoming-call screening events. Disabling history clears the stored events. No contact list, call log, or full caller number is uploaded to the backend.

The Caller Security page refreshes its event list when it returns to the foreground. This displays the latest opted-in screened-call events after a call; the system dialer remains responsible for the incoming-call screen. To demonstrate automatic classification, grant the Android role, enable local event history, then place an incoming call to the device from another phone or a telephony-capable emulator.

## Validation

Run classifier, lookup, and validation tests with `gradlew.bat testDebugUnitTest`. Run the local-storage test on a connected emulator with `gradlew.bat connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.class=com.threatlens.ai.CallerSecurityStoreInstrumentedTest`. A successful build verifies Android integration but does not prove that incoming-call screening works on every emulator or device. Test the role prompt and incoming-call behavior manually on a device/emulator that supports call screening; never treat demo classifications or user reports as real caller reputation.
