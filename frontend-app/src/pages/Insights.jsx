import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Shield,
  AlertTriangle,
  Activity,
} from "lucide-react";
import { fetchScanHistory } from "../api";

function Insights() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const applyInsights = (data) => {
    setSummary(data.summary);
    setError("");
  };

  const showInsightsError = (loadError) => {
    console.error("Insights history error:", loadError);
    setError("Unable to load scan insights. Check the backend connection and try again.");
  };

  const retryInsights = async () => {
    setLoading(true);
    try {
      applyInsights(await fetchScanHistory());
    } catch (loadError) {
      showInsightsError(loadError);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    fetchScanHistory()
      .then((data) => {
        if (active) applyInsights(data);
      })
      .catch((loadError) => {
        if (active) showInsightsError(loadError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const elevatedRisk = (summary?.medium_risk ?? 0) + (summary?.high_risk ?? 0);

  return (
    <div className="min-h-full bg-[#05070d] text-white">
      <header className="border-b border-white/10 bg-[#080b12]/80">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-6 py-5">
          <button
            onClick={() => (window.location.href = "/dashboard")}
            className="rounded-lg border border-white/10 p-2 text-slate-400 transition hover:text-white"
          >
            <ArrowLeft size={19} />
          </button>

          <div>
            <h1 className="text-xl font-semibold">
              ThreatLens <span className="text-cyan-400">AI</span>
            </h1>
            <p className="text-sm text-slate-500">Saved scan insights</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8">
          <p className="text-sm font-medium text-cyan-400">
            SECURITY INTELLIGENCE
          </p>

          <h2 className="mt-2 text-3xl font-semibold tracking-tight">
            Security Insights
          </h2>

          <p className="mt-2 max-w-2xl text-slate-400">
            Review risk levels and analysis coverage from saved results. Counts
            include every supported analyzer and are not predictions.
          </p>
        </div>

        {/* Overview Cards */}
        <div className="grid gap-5 md:grid-cols-3">
          <InsightCard
            icon={<Activity size={21} />}
            title="Total Analyses"
            value={loading ? "..." : error ? "Unavailable" : summary.total}
            description="Saved results across analyzers"
          />

          <InsightCard
            icon={<AlertTriangle size={21} />}
            title="Elevated Risk"
            value={loading ? "..." : error ? "Unavailable" : elevatedRisk}
            description={
              loading
                ? "Loading saved results"
                : error
                ? "Unavailable"
                : `${summary.high_risk} high · ${summary.medium_risk} medium`
            }
          />

          <InsightCard
            icon={<Shield size={21} />}
            title="Average Risk"
            value={
              loading
                ? "..."
                : error
                ? "Unavailable"
                : summary.average_risk_score === null
                ? "—"
                : `${summary.average_risk_score}/100`
            }
            description="Across saved results; lower is less risk"
          />
        </div>

        {/* Risk Summary */}
        <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold">Risk Summary</h3>
              <p className="mt-1 text-sm text-slate-500">
                Counts use all saved analyses, not only the recent history list.
              </p>
            </div>

            <AlertTriangle size={21} className="text-slate-600" />
          </div>

          {loading ? (
            <div className="mt-6 flex h-40 items-center justify-center rounded-xl border border-white/10 bg-black/10 text-sm text-slate-500">
              Loading saved risk data...
            </div>
          ) : error ? (
            <div role="alert" className="mt-6 rounded-xl border border-red-400/20 bg-red-400/5 p-5">
              <p className="text-sm text-red-200">{error}</p>
              <button
                onClick={retryInsights}
                className="mt-4 rounded-lg bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950"
              >
                Try Again
              </button>
            </div>
          ) : summary.total === 0 ? (
            <div className="mt-6 flex h-40 items-center justify-center rounded-xl border border-dashed border-white/10 bg-black/10 text-center text-sm text-slate-500">
              Risk summaries will appear after your first saved analysis.
            </div>
          ) : (
            <div className="mt-6 space-y-5">
              {[
                { label: "Low Risk", count: summary.low_risk, color: "bg-emerald-400" },
                { label: "Medium Risk", count: summary.medium_risk, color: "bg-amber-400" },
                { label: "High Risk", count: summary.high_risk, color: "bg-red-400" },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-slate-300">{item.label}</span>
                    <span className="text-slate-400">{item.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${(item.count / summary.total) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-6">
          <h3 className="font-semibold">Analysis by Tool</h3>
          <p className="mt-1 text-sm text-slate-500">
            Saved result counts for each analyzer.
          </p>
          {loading ? (
            <p className="mt-5 text-sm text-slate-500">Loading analyzer counts...</p>
          ) : error ? (
            <p role="alert" className="mt-5 text-sm text-red-300">{error}</p>
          ) : Object.keys(summary.by_analyzer).length === 0 ? (
            <p className="mt-5 text-sm text-slate-500">No analyzer activity has been saved yet.</p>
          ) : (
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(summary.by_analyzer).map(([analyzer, count]) => (
                <div key={analyzer} className="rounded-xl border border-white/10 bg-black/20 p-4">
                  <p className="text-sm text-slate-400">{analyzer}</p>
                  <p className="mt-2 text-2xl font-semibold">{count}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Security Recommendations */}
        <section className="mt-8">
          <h3 className="mb-4 text-lg font-semibold">
            Security Recommendations
          </h3>

          <div className="grid gap-4 md:grid-cols-3">
            <Recommendation
              number="01"
              title="Verify unfamiliar links"
              text="Analyze suspicious URLs before opening or sharing them."
            />

            <Recommendation
              number="02"
              title="Review scan results"
              text="Check the reasons behind a threat score instead of relying only on a label."
            />

            <Recommendation
              number="03"
              title="Stay security aware"
              text="Learn common phishing and online scam patterns through the awareness hub."
            />
          </div>
        </section>
      </main>
    </div>
  );
}

function InsightCard({ icon, title, value, description }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="mb-5 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-cyan-400">
        {icon}
      </div>

      <p className="text-sm text-slate-400">{title}</p>

      <div className="mt-2 text-3xl font-semibold">{value}</div>

      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}

function Recommendation({ number, title, text }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-5">
      <span className="text-xs font-medium text-cyan-400">
        {number}
      </span>

      <h4 className="mt-3 text-sm font-semibold">{title}</h4>

      <p className="mt-2 text-xs leading-5 text-slate-500">{text}</p>
    </div>
  );
}

export default Insights;