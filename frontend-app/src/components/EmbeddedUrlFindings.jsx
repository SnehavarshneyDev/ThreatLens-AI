const ACCENTS = {
  cyan: {
    border: "border-cyan-400/15",
    label: "text-cyan-300",
    bullet: "text-cyan-300",
  },
  violet: {
    border: "border-violet-400/15",
    label: "text-violet-300",
    bullet: "text-violet-300",
  },
};

function getRiskColor(score) {
  if (score >= 70) return "text-red-400";
  if (score >= 40) return "text-amber-400";
  return "text-emerald-400";
}

export default function EmbeddedUrlFindings({ result, accent = "cyan" }) {
  const findings = result?.url_findings || [];
  const omitted = result?.urls_omitted || 0;
  const skipped = result?.urls_skipped || 0;

  if (findings.length === 0 && omitted === 0 && skipped === 0) {
    return null;
  }

  const theme = ACCENTS[accent] || ACCENTS.cyan;

  return (
    <section
      aria-label="Embedded URL scan results"
      className={`mt-6 rounded-2xl border ${theme.border} bg-black/20 p-5`}
    >
      <div className="mb-4">
        <p className={`text-xs font-semibold tracking-[0.2em] ${theme.label}`}>
          URL SCANNER CROSS-CHECK
        </p>
        <h3 className="mt-1 text-base font-semibold text-slate-100">
          Embedded link assessments
        </h3>
        <p className="mt-2 text-xs leading-5 text-slate-400">
          The overall score is the higher of message indicators and the highest
          embedded URL score. URL signals are not added twice.
        </p>
      </div>

      <div className="space-y-3">
        {findings.map((finding) => (
          <article
            key={finding.url}
            className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4"
          >
            <p className="break-all text-sm font-medium text-slate-200">
              {finding.url}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className={`text-sm font-semibold ${getRiskColor(finding.risk_score)}`}>
                {finding.risk_score}/100
              </span>
              <span className={`text-xs ${getRiskColor(finding.risk_score)}`}>
                {finding.risk_level} · {finding.verdict}
              </span>
            </div>
            <ul className="mt-3 space-y-1.5">
              {finding.reasons.map((reason, index) => (
                <li
                  key={`${finding.url}-${index}`}
                  className="flex gap-2 text-xs leading-5 text-slate-400"
                >
                  <span className={theme.bullet}>•</span>
                  {reason}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      {omitted > 0 && (
        <p role="status" className="mt-3 text-xs leading-5 text-amber-200">
          {omitted} additional unique link{omitted === 1 ? " was" : "s were"} not
          assessed. The listed results do not cover those links.
        </p>
      )}
      {skipped > 0 && (
        <p role="status" className="mt-3 text-xs leading-5 text-amber-200">
          {skipped} URL-like entr{skipped === 1 ? "y was" : "ies were"} invalid
          and could not be assessed.
        </p>
      )}
      <p className="mt-3 text-[11px] leading-5 text-slate-500">
        URL scores are model-based indicators, not live reputation checks or a
        guarantee that a destination is safe.
      </p>
    </section>
  );
}
