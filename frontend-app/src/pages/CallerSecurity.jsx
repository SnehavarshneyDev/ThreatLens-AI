import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Database,
  Flag,
  PhoneCall,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Capacitor } from "@capacitor/core";
import CallerSecurity from "../native/callerSecurity";

const CATEGORY_STYLES = {
  SAFE: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  BUSINESS: "border-blue-400/20 bg-blue-400/10 text-blue-300",
  SPAM: "border-amber-400/20 bg-amber-400/10 text-amber-300",
  FRAUD: "border-red-400/20 bg-red-400/10 text-red-300",
  TELEMARKETING: "border-orange-400/20 bg-orange-400/10 text-orange-300",
  UNKNOWN: "border-slate-400/20 bg-slate-400/10 text-slate-300",
};

const REPORT_CATEGORIES = [
  { value: "SPAM", label: "Spam" },
  { value: "FRAUD", label: "Fraud" },
  { value: "TELEMARKETING", label: "Telemarketing" },
  { value: "SAFE", label: "Safe" },
];

const CATEGORY_GUIDE = [
  { category: "SAFE", description: "Exact match in the local demo list." },
  { category: "BUSINESS", description: "Exact match in the local demo list." },
  { category: "SPAM", description: "Exact match in the local demo list." },
  { category: "FRAUD", description: "Exact match in the local demo list." },
  { category: "UNKNOWN", description: "No exact local match; not verified." },
];

const EMPTY_STATUS = {
  supported: false,
  roleAvailable: false,
  roleHeld: false,
  eventHistoryEnabled: false,
  events: [],
  sampleCallers: [],
  unknownDemoNumber: "",
};

function CallerSecurityPage() {
  const isAndroid = Capacitor.getPlatform() === "android";
  const [status, setStatus] = useState(EMPTY_STATUS);
  const [statusLoading, setStatusLoading] = useState(isAndroid);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [testNumber, setTestNumber] = useState("");
  const [testResult, setTestResult] = useState(null);
  const [intelligenceNumber, setIntelligenceNumber] = useState("");
  const [intelligenceLoading, setIntelligenceLoading] = useState(false);
  const [intelligenceError, setIntelligenceError] = useState("");
  const [intelligenceNotice, setIntelligenceNotice] = useState("");
  const [intelligenceResult, setIntelligenceResult] = useState(null);
  const [recentLookups, setRecentLookups] = useState([]);
  const [callerReports, setCallerReports] = useState([]);
  const [reportCategory, setReportCategory] = useState("SPAM");
  const [confirmClearReports, setConfirmClearReports] = useState(false);
  const [confirmClearLookups, setConfirmClearLookups] = useState(false);

  useEffect(() => {
    let active = true;
    const refreshStatusOnResume = () => {
      if (!active || document.visibilityState !== "visible") return;

      CallerSecurity.getStatus()
        .then((nextStatus) => {
          if (active) setStatus(nextStatus);
        })
        .catch((loadError) => {
          if (active) {
            setError(loadError.message || "Unable to refresh screened-call activity.");
          }
        });
    };

    if (isAndroid) {
      CallerSecurity.getStatus()
        .then((nextStatus) => {
          if (active) {
            setStatus(nextStatus);
            setStatusLoading(false);
          }
        })
        .catch((loadError) => {
          if (active) {
            setError(loadError.message || "Unable to read call screening status.");
            setStatusLoading(false);
          }
        });
      document.addEventListener("visibilitychange", refreshStatusOnResume);

      CallerSecurity.getCallerReports()
        .then(({ reports }) => {
          if (active) setCallerReports(reports);
        })
        .catch((loadError) => {
          if (active) {
            setIntelligenceError(loadError.message || "Unable to read local caller reports.");
          }
        });

      CallerSecurity.getCallerLookups()
        .then(({ lookups }) => {
          if (active) setRecentLookups(lookups);
        })
        .catch((loadError) => {
          if (active) {
            setIntelligenceError(loadError.message || "Unable to read local caller lookup history.");
          }
        });
    }

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", refreshStatusOnResume);
    };
  }, [isAndroid]);

  const runAction = async (action, successMessage) => {
    setLoading(true);
    setError("");
    setNotice("");

    try {
      const nextStatus = await action();
      setStatus(nextStatus);
      if (successMessage) setNotice(successMessage);
    } catch (actionError) {
      setError(actionError.message || "The Android call screening action failed.");
    } finally {
      setLoading(false);
    }
  };

  const requestRole = () =>
    runAction(
      () => CallerSecurity.requestScreeningRole(),
      "Android returned from the role prompt. Check the status above."
    );

  const toggleEventHistory = (event) =>
    runAction(
      () => CallerSecurity.setEventHistoryEnabled({ enabled: event.target.checked }),
      event.target.checked
        ? "Masked call events will be saved on this device only."
        : "Local call-event history is off and saved events were cleared."
    );

  const clearEvents = () =>
    runAction(() => CallerSecurity.clearEvents(), "Local call-event history was cleared.");

  const refreshStatus = () =>
    runAction(() => CallerSecurity.getStatus(), "Caller screening status refreshed.");

  const runCallerTest = async (number) => {
    const enteredNumber = number.trim();
    if (!enteredNumber) {
      setError("Enter a phone number to classify.");
      return;
    }

    setLoading(true);
    setError("");
    setNotice("");
    setTestResult(null);

    try {
      const result = await CallerSecurity.classifyTestNumber({ number: enteredNumber });
      setTestResult(result);

      if (result.savedToHistory) {
        setNotice("Manual demo event saved locally with the optional history enabled.");
        try {
          setStatus(await CallerSecurity.getStatus());
        } catch (statusError) {
          setError(`Test completed, but local history could not be refreshed: ${statusError.message}`);
        }
      } else {
        setNotice("Manual test only. No incoming call was placed or simulated, and history is off.");
      }
    } catch (testError) {
      setError(testError.message || "The local caller test failed.");
    } finally {
      setLoading(false);
    }
  };

  const submitCallerTest = (event) => {
    event.preventDefault();
    runCallerTest(testNumber);
  };

  const runSampleTest = (number) => {
    setTestNumber(number);
    runCallerTest(number);
  };

  const runIntelligenceLookup = async (event) => {
    event.preventDefault();
    if (!intelligenceNumber.trim()) {
      setIntelligenceError("Enter a phone number to search.");
      return;
    }

    setIntelligenceLoading(true);
    setIntelligenceError("");
    setIntelligenceNotice("");

    try {
      const response = await CallerSecurity.lookupCaller({ number: intelligenceNumber });
      setIntelligenceResult(response.lookup);
      setRecentLookups(response.lookups);
    } catch (lookupError) {
      setIntelligenceError(lookupError.message || "The local caller lookup failed.");
    } finally {
      setIntelligenceLoading(false);
    }
  };

  const submitCallerReport = async (event) => {
    event.preventDefault();
    if (!intelligenceNumber.trim()) {
      setIntelligenceError("Enter a phone number before submitting a report.");
      return;
    }

    setIntelligenceLoading(true);
    setIntelligenceError("");
    setIntelligenceNotice("");

    try {
      const response = await CallerSecurity.submitCallerReport({
        number: intelligenceNumber,
        category: reportCategory,
      });
      setCallerReports(response.reports);
      setIntelligenceResult(response.lookup);
      setRecentLookups(response.lookups);
      setIntelligenceNotice(
        "Your report is saved privately on this device only. It is not verified or shared globally."
      );
      setConfirmClearReports(false);
    } catch (reportError) {
      setIntelligenceError(reportError.message || "The local caller report could not be saved.");
    } finally {
      setIntelligenceLoading(false);
    }
  };

  const clearCallerLookups = async () => {
    setIntelligenceLoading(true);
    setIntelligenceError("");
    setIntelligenceNotice("");

    try {
      const response = await CallerSecurity.clearCallerLookups();
      setRecentLookups(response.lookups);
      setConfirmClearLookups(false);
      setIntelligenceNotice("Your recent caller lookups were cleared from this device.");
    } catch (clearError) {
      setIntelligenceError(clearError.message || "Local caller lookup history could not be cleared.");
    } finally {
      setIntelligenceLoading(false);
    }
  };

  const clearCallerReports = async () => {
    setIntelligenceLoading(true);
    setIntelligenceError("");
    setIntelligenceNotice("");

    try {
      const response = await CallerSecurity.clearCallerReports();
      setCallerReports(response.reports);
      setIntelligenceResult(null);
      setConfirmClearReports(false);
      setIntelligenceNotice("Your locally stored caller reports were cleared.");
    } catch (clearError) {
      setIntelligenceError(clearError.message || "Local caller reports could not be cleared.");
    } finally {
      setIntelligenceLoading(false);
    }
  };

  const screeningSupported = isAndroid && status.supported && status.roleAvailable;
  const roleHeld = screeningSupported && status.roleHeld;

  return (
    <div className="min-h-full bg-[#05070d] text-white">
      <main className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.06] px-3 py-1.5 text-xs font-medium tracking-wide text-cyan-300">
              <PhoneCall size={14} />
              ANDROID CALL PROTECTION
            </div>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Caller Security
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-400 sm:text-base">
              A device-local foundation for identifying incoming callers. It uses
              fictional sample data and does not provide global or real-time caller
              reputation.
            </p>
          </div>
          {isAndroid && (
            <button
              type="button"
              onClick={refreshStatus}
              disabled={loading || statusLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300 transition hover:bg-white/5 disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          )}
        </div>

        {error && (
          <div role="alert" className="mb-5 rounded-xl border border-red-400/20 bg-red-400/[0.07] p-4 text-sm text-red-200">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="mb-5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4 text-sm text-emerald-200">
            {notice}
          </div>
        )}

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex gap-4">
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${
                roleHeld ? "bg-emerald-400/10 text-emerald-300" : "bg-amber-400/10 text-amber-300"
              }`}>
                {roleHeld ? <CheckCircle2 size={24} /> : <ShieldAlert size={24} />}
              </div>
              <div>
                <p className="text-sm font-medium text-slate-400">Android screening role</p>
                <h3 className="mt-1 text-xl font-semibold">
                  {statusLoading
                    ? "Checking screening status..."
                    : !isAndroid
                    ? "Available in the Android app"
                    : !status.supported
                    ? "Android 10 or later is required"
                    : !status.roleAvailable
                    ? "Call screening is unavailable on this device"
                    : roleHeld
                    ? "Caller screening is enabled"
                    : "Setup required"}
                </h3>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  {statusLoading
                    ? "Checking whether Android has assigned ThreatLens AI the Call Screening role."
                    : !isAndroid
                    ? "The native CallScreeningService runs only in the Capacitor Android app."
                    : roleHeld
                    ? "Incoming calls are classified automatically against local demo data and this device's unverified reports. Calls are always allowed; opted-in results appear below when you return to the app."
                    : "Android requires you to approve the Call Screening role in its system prompt. ThreatLens cannot grant this role itself."}
                </p>
              </div>
            </div>

            {isAndroid && screeningSupported && (
              <button
                type="button"
                onClick={requestRole}
                disabled={loading || roleHeld}
                className="shrink-0 rounded-xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {roleHeld ? "Screening enabled" : "Request Android role"}
              </button>
            )}
          </div>

          {isAndroid && !roleHeld && screeningSupported && (
            <ol className="mt-6 grid gap-3 border-t border-white/[0.08] pt-5 text-sm text-slate-400 sm:grid-cols-3">
              <li><span className="font-semibold text-slate-200">1.</span> Tap Request Android role.</li>
              <li><span className="font-semibold text-slate-200">2.</span> Select ThreatLens AI in Android settings.</li>
              <li><span className="font-semibold text-slate-200">3.</span> Confirm the system prompt.</li>
            </ol>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex gap-3">
              <div className="mt-0.5 text-cyan-300"><Database size={20} /></div>
              <div>
                <h3 className="font-semibold">Optional local event history</h3>
                <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-400">
                  Off by default. When enabled, masked numbers, classification
                  details and event type are kept on this device. Turning it off
                  clears saved events. Nothing is sent to the backend or your contacts.
                </p>
              </div>
            </div>
            <label className={`inline-flex shrink-0 items-center gap-3 text-sm ${
              roleHeld ? "text-slate-200" : "text-slate-500"
            }`}>
              <input
                type="checkbox"
                checked={status.eventHistoryEnabled}
                disabled={loading || (!roleHeld && !status.eventHistoryEnabled)}
                onChange={toggleEventHistory}
                className="h-4 w-4 accent-cyan-300"
              />
              Save masked events on this device
            </label>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-cyan-400/15 bg-cyan-400/[0.025] p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-cyan-300">
                <PhoneCall size={15} />
                LOCAL CLASSIFIER DEMO
              </div>
              <h3 className="text-xl font-semibold">Test a phone number</h3>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                Enter a number to check it against the fictional sample database.
                This is a manual lookup only; it does not place, receive, or
                simulate a phone call.
              </p>
            </div>
            <span className="rounded-full border border-amber-300/20 bg-amber-300/[0.06] px-3 py-1.5 text-xs text-amber-200">
              SAMPLE DATABASE ONLY
            </span>
          </div>

          <form onSubmit={submitCallerTest} className="flex flex-col gap-3 sm:flex-row">
            <label htmlFor="caller-test-number" className="sr-only">
              Phone number to test
            </label>
            <input
              id="caller-test-number"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              value={testNumber}
              onChange={(event) => setTestNumber(event.target.value)}
              placeholder="+1 202 555 0103"
              disabled={!isAndroid || loading}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#080b12] px-4 py-3.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-400/50 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!isAndroid || loading || !testNumber.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Shield size={17} />
              {loading ? "Checking locally..." : "Classify number"}
            </button>
          </form>

          {!isAndroid && (
            <p className="mt-3 text-xs text-slate-500">
              Manual classification uses the native Android classifier and is
              available in the installed app.
            </p>
          )}

          {testResult && (
            <div
              aria-live="polite"
              className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-[#080b12]"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] px-5 py-4">
                <div>
                  <p className="text-xs font-semibold tracking-widest text-cyan-300">
                    SAMPLE DATABASE RESULT
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Manual test - not an incoming call
                  </p>
                </div>
                <span className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  testResult.sampleData
                    ? "border-cyan-300/20 bg-cyan-300/10 text-cyan-200"
                    : "border-slate-400/20 bg-slate-400/10 text-slate-300"
                }`}>
                  {testResult.sampleData ? "SAMPLE DATABASE MATCH" : "NOT IN SAMPLE DATABASE"}
                </span>
              </div>

              <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  <p className="text-xs font-medium tracking-wide text-slate-500">
                    MASKED PHONE NUMBER
                  </p>
                  <p className="mt-1 text-lg font-semibold text-slate-100">
                    {testResult.number}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-slate-400">
                    {testResult.explanation}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                  <span className={`rounded-xl border px-4 py-3 text-sm font-bold ${
                    CATEGORY_STYLES[testResult.category] || CATEGORY_STYLES.UNKNOWN
                  }`}>
                    {testResult.category}
                  </span>
                  <div className="rounded-xl border border-white/[0.08] px-4 py-3">
                    <p className="text-[10px] font-medium tracking-widest text-slate-500">
                      RISK LEVEL
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-100">
                      {testResult.riskLevel}
                      <span className="ml-2 text-xs font-normal text-slate-500">
                        {testResult.riskScore}/100
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-white/[0.08] px-5 py-3 text-xs leading-5 text-slate-500">
                {testResult.savedToHistory
                  ? "This masked manual-test event was saved locally because event history is enabled."
                  : "This manual-test result was not saved; event history is off."}
                {" "}A manual test never triggers or represents real incoming-call detection.
              </div>
            </div>
          )}
        </section>

        <section className="mt-8 rounded-2xl border border-violet-400/15 bg-violet-400/[0.025] p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-3xl">
              <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-violet-300">
                <Search size={15} />
                CALLER INTELLIGENCE
              </div>
              <h3 className="text-xl font-semibold">Search local caller intelligence</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">
                Search the fictional sample directory and reports saved on this
                device. Reports are personal, unverified, and never shared globally.
              </p>
            </div>
            <span className="rounded-full border border-violet-300/20 bg-violet-300/[0.06] px-3 py-1.5 text-xs text-violet-200">
              DEVICE-LOCAL ONLY
            </span>
          </div>

          {intelligenceError && (
            <div role="alert" className="mb-4 rounded-xl border border-red-400/20 bg-red-400/[0.07] p-4 text-sm text-red-200">
              {intelligenceError}
            </div>
          )}
          {intelligenceNotice && (
            <div role="status" className="mb-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4 text-sm text-emerald-200">
              {intelligenceNotice}
            </div>
          )}

          <form onSubmit={runIntelligenceLookup} className="flex flex-col gap-3 sm:flex-row">
            <label htmlFor="caller-intelligence-number" className="sr-only">
              Phone number to search in local caller intelligence
            </label>
            <input
              id="caller-intelligence-number"
              type="tel"
              inputMode="tel"
              autoComplete="off"
              required
              value={intelligenceNumber}
              onChange={(event) => setIntelligenceNumber(event.target.value)}
              placeholder="+1 202 555 0103"
              disabled={!isAndroid || intelligenceLoading}
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#080b12] px-4 py-3.5 text-sm text-white outline-none placeholder:text-slate-600 focus:border-violet-400/50 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!isAndroid || intelligenceLoading || !intelligenceNumber.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-300 px-5 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-violet-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Search size={16} />
              {intelligenceLoading ? "Searching..." : "Check number"}
            </button>
          </form>

          {!isAndroid && (
            <p className="mt-3 text-xs text-slate-500">
              Local caller intelligence and report storage are available in the Android app.
            </p>
          )}

          {intelligenceResult ? (
            <div className="mt-5 rounded-2xl border border-white/10 bg-[#080b12]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
                <div>
                  <p className="text-xs font-semibold tracking-widest text-violet-300">
                    LOCAL INTELLIGENCE RESULT
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {intelligenceResult.source === "SAMPLE_DATABASE"
                      ? "Fictional sample database match"
                      : intelligenceResult.source === "LOCAL_REPORTS"
                      ? "Based on your latest unverified device report"
                      : "No local match"}
                  </p>
                </div>
                <span className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  CATEGORY_STYLES[intelligenceResult.category] || CATEGORY_STYLES.UNKNOWN
                }`}>
                  {intelligenceResult.category}
                </span>
              </div>

              <div className="grid gap-5 p-5 sm:grid-cols-[1fr_auto] sm:items-start">
                <div>
                  <p className="text-xs font-medium tracking-wide text-slate-500">
                    MASKED PHONE NUMBER
                  </p>
                  <p className="mt-1 text-lg font-semibold text-slate-100">
                    {intelligenceResult.number}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-slate-400">
                    {intelligenceResult.explanation}
                  </p>
                  {intelligenceResult.reportCount > 0 && (
                    <p className="mt-2 text-xs text-slate-500">
                      {intelligenceResult.reportCount} local report(s); latest:
                      {" "}{intelligenceResult.latestReportCategory}. These reports are not verified.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-white/[0.08] px-4 py-3">
                  <p className="text-[10px] font-medium tracking-widest text-slate-500">
                    RISK LEVEL
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-100">
                    {intelligenceResult.riskLevel}
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      {intelligenceResult.riskScore}/100
                    </span>
                  </p>
                </div>
              </div>

              <div className="border-t border-white/[0.08] bg-white/[0.02] px-5 py-4">
                <p className="text-xs font-semibold tracking-wide text-slate-300">
                  SAFETY RECOMMENDATION
                </p>
                <p className="mt-1 text-sm leading-6 text-slate-400">
                  {intelligenceResult.recommendation}
                </p>
              </div>
              <p className="border-t border-white/[0.08] px-5 py-3 text-xs leading-5 text-slate-500">
                Local/demo intelligence only. A sample match or user report does
                not verify a real-world caller identity or reputation.
              </p>
            </div>
          ) : (
            <div className="mt-5 flex gap-3 rounded-xl border border-dashed border-white/10 p-4 text-sm text-slate-500">
              <Search size={18} className="mt-0.5 shrink-0" />
              <p>Search a number to see its local category, risk, explanation, and safety recommendation.</p>
            </div>
          )}

          <form onSubmit={submitCallerReport} className="mt-5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <label htmlFor="caller-report-category" className="mb-2 block text-sm font-medium text-slate-200">
                  Submit a local report for this number
                </label>
                <select
                  id="caller-report-category"
                  value={reportCategory}
                  onChange={(event) => setReportCategory(event.target.value)}
                  disabled={!isAndroid || intelligenceLoading}
                  className="w-full rounded-xl border border-white/10 bg-[#080b12] px-4 py-3 text-sm text-white outline-none focus:border-violet-400/50 disabled:opacity-50"
                >
                  {REPORT_CATEGORIES.map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={!isAndroid || intelligenceLoading || !intelligenceNumber.trim()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-300/25 px-5 py-3 text-sm font-semibold text-violet-200 transition hover:bg-violet-300/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Flag size={16} />
                {intelligenceLoading ? "Saving..." : "Save local report"}
              </button>
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              Your report and number are stored in private app storage on this
              device so later searches can find it. Nothing is uploaded or shared.
            </p>
          </form>

          <div className="mt-7 grid gap-6 lg:grid-cols-2">
            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock3 size={15} className="text-slate-500" />
                  <h4 className="text-sm font-semibold text-slate-200">Recent lookups</h4>
                </div>
                {recentLookups.length > 0 && !confirmClearLookups && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearLookups(true)}
                    disabled={intelligenceLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-slate-400 hover:text-red-300 disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                    Clear
                  </button>
                )}
              </div>
              <p className="mb-3 text-xs text-slate-500">
                The 20 latest masked lookups are saved on this device.
              </p>
              {confirmClearLookups && (
                <div className="mb-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] p-3">
                  <p className="text-sm text-slate-200">Clear recent caller lookups from this device?</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={clearCallerLookups}
                      disabled={intelligenceLoading}
                      className="rounded-lg bg-red-400/15 px-3 py-2 text-xs font-medium text-red-200 disabled:opacity-50"
                    >
                      Clear lookups
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearLookups(false)}
                      disabled={intelligenceLoading}
                      className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 disabled:opacity-50"
                    >
                      Keep history
                    </button>
                  </div>
                </div>
              )}
              {recentLookups.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-slate-500">
                  No recent lookups yet. Numbers you check will appear here with masked digits.
                </p>
              ) : (
                <div className="space-y-2">
                  {recentLookups.map((lookup, index) => (
                    <div key={`${lookup.timestamp}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/10 p-3">
                      <div>
                        <p className="text-sm font-medium text-slate-200">{lookup.number}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {new Date(lookup.timestamp).toLocaleString()}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {lookup.riskLevel} risk · {lookup.riskScore}/100
                          {" · "}
                          {lookup.source === "SAMPLE_DATABASE"
                            ? "demo list"
                            : lookup.source === "LOCAL_REPORTS"
                            ? "local report"
                            : "no local match"}
                        </p>
                      </div>
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                        CATEGORY_STYLES[lookup.category] || CATEGORY_STYLES.UNKNOWN
                      }`}>
                        {lookup.category}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Flag size={15} className="text-slate-500" />
                  <h4 className="text-sm font-semibold text-slate-200">Saved local reports</h4>
                </div>
                {callerReports.length > 0 && !confirmClearReports && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearReports(true)}
                    disabled={intelligenceLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-slate-400 hover:text-red-300 disabled:opacity-50"
                  >
                    <Trash2 size={13} />
                    Clear
                  </button>
                )}
              </div>

              {confirmClearReports && (
                <div className="mb-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.05] p-3">
                  <p className="text-sm text-slate-200">Clear all caller reports saved on this device?</p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={clearCallerReports}
                      disabled={intelligenceLoading}
                      className="rounded-lg bg-red-400/15 px-3 py-2 text-xs font-medium text-red-200 disabled:opacity-50"
                    >
                      Clear reports
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearReports(false)}
                      disabled={intelligenceLoading}
                      className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300 disabled:opacity-50"
                    >
                      Keep reports
                    </button>
                  </div>
                </div>
              )}

              {callerReports.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/10 p-4 text-sm text-slate-500">
                  No reports saved. Reports you submit stay local and remain available after reopening the app.
                </p>
              ) : (
                <div className="space-y-2">
                  {callerReports.map((report, index) => (
                    <div key={`${report.timestamp}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/10 p-3">
                      <div>
                        <p className="text-sm font-medium text-slate-200">{report.number}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {new Date(report.timestamp).toLocaleString()}
                        </p>
                      </div>
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                        CATEGORY_STYLES[report.category] || CATEGORY_STYLES.UNKNOWN
                      }`}>
                        {report.category}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </section>

        <section className="mt-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-cyan-300">
                <Shield size={15} />
                LOCAL DEMO CLASSIFIER
              </div>
              <h3 className="text-xl font-semibold">Caller categories</h3>
            </div>
            <span className="rounded-full border border-amber-300/20 bg-amber-300/[0.06] px-3 py-1.5 text-xs text-amber-200">
              Fictional sample data only
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORY_GUIDE.map(({ category, description }) => (
              <div key={category} className="rounded-xl border border-white/10 bg-white/[0.025] p-4">
                <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  CATEGORY_STYLES[category]
                }`}>
                  {category}
                </span>
                <p className="mt-3 text-sm leading-5 text-slate-400">{description}</p>
              </div>
            ))}
          </div>

          {status.sampleCallers.length > 0 && (
            <div className="mt-4 overflow-hidden rounded-xl border border-white/10">
              <div className="border-b border-white/10 bg-white/[0.025] px-4 py-3 text-xs font-semibold tracking-wide text-slate-400">
                FICTIONAL DATABASE MATCHES - MANUAL TESTS ONLY
              </div>
              <div className="divide-y divide-white/[0.07]">
                {status.sampleCallers.map((caller) => (
                  <div key={caller.number} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div>
                      <p className="text-sm font-medium text-slate-200">{caller.label}</p>
                      <p className="mt-1 text-xs text-slate-500">{caller.number}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-slate-500">Demo score {caller.riskScore}/100</span>
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                        CATEGORY_STYLES[caller.category] || CATEGORY_STYLES.UNKNOWN
                      }`}>
                        {caller.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => runSampleTest(caller.number)}
                        disabled={!isAndroid || loading}
                        className="rounded-lg border border-cyan-300/20 px-3 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-300/10 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Run demo
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {status.unknownDemoNumber && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.025] p-4">
              <div>
                <p className="text-sm font-medium text-slate-200">Unlisted demo number</p>
                <p className="mt-1 text-xs text-slate-500">{status.unknownDemoNumber}</p>
                <p className="mt-1 text-xs text-slate-500">
                  Fictional number intentionally absent from the sample database.
                </p>
              </div>
              <button
                type="button"
                onClick={() => runSampleTest(status.unknownDemoNumber)}
                disabled={!isAndroid || loading}
                className="rounded-lg border border-slate-400/20 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Run UNKNOWN demo
              </button>
            </div>
          )}
        </section>

        <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 text-xs font-semibold tracking-widest text-slate-400">
                <Clock3 size={15} />
                ON-DEVICE ONLY
              </div>
              <h3 className="text-xl font-semibold">Recent local events</h3>
            </div>
            {status.events.length > 0 && (
              <button
                type="button"
                onClick={clearEvents}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-400 transition hover:border-red-400/30 hover:text-red-300 disabled:opacity-50"
              >
                <Trash2 size={14} />
                Clear history
              </button>
            )}
          </div>

          {!status.eventHistoryEnabled ? (
            <div className="flex gap-3 rounded-xl border border-white/[0.07] bg-black/10 p-4 text-sm text-slate-400">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-300" />
              <p>Local event history is off. Enable the opt-in above to save masked call detections on this device.</p>
            </div>
          ) : status.events.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/10 p-5 text-sm text-slate-500">
              No locally saved call events yet. Only calls delivered by Android to the screening service can appear here.
            </p>
          ) : (
            <div className="space-y-3">
              {status.events.map((callEvent, index) => (
                <div key={`${callEvent.timestamp}-${index}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-black/10 p-4">
                  <div className="flex items-center gap-3">
                    <PhoneCall size={18} className="text-slate-500" />
                    <div>
                      <p className="text-sm font-medium text-slate-200">{callEvent.number}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {new Date(callEvent.timestamp).toLocaleString()}
                        {" · "}
                        {callEvent.testEvent
                          ? "Manual demo test · not an incoming call"
                          : "Incoming call screened automatically"}
                        {" · "}
                        {callEvent.sampleData
                          ? "fictional sample match"
                          : callEvent.reason
                            && callEvent.reason.startsWith("Latest on-device report:")
                          ? "unverified local report"
                          : "no local match"}
                      </p>
                      <p className="mt-1 text-xs font-medium text-slate-400">
                        {callEvent.riskLevel || "UNVERIFIED"} risk
                        {Number.isFinite(callEvent.riskScore) ? ` · ${callEvent.riskScore}/100` : ""}
                      </p>
                      <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">
                        {callEvent.reason || "No classification explanation was recorded."}
                      </p>
                    </div>
                  </div>
                  <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    CATEGORY_STYLES[callEvent.category] || CATEGORY_STYLES.UNKNOWN
                  }`}>
                    {callEvent.category}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <p className="mt-6 text-xs leading-5 text-slate-500">
          Incoming calls are checked against exact fictional sample matches and
          reports stored on this device. Numbers without local data are UNKNOWN;
          results do not verify identity. Calls are always allowed and are never
          silenced or rejected.
        </p>
      </main>
    </div>
  );
}

export default CallerSecurityPage;
