
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  Shield,
  Eye,
  EyeOff,
  ArrowRight,
  LockKeyhole,
  Activity,
  ScanSearch,
  Sparkles,
} from "lucide-react";
import apiBaseUrl from "../api";

export default function Auth() {
  const navigate = useNavigate();

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isSignup = mode === "signup";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const endpoint = isSignup ? "/api/auth/signup" : "/api/auth/login";

      const payload = isSignup
        ? { name: name.trim(), email: email.trim(), password }
        : { email: email.trim(), password };

      const response = await fetch(`${apiBaseUrl}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        const detail = data.detail;
        const message = Array.isArray(detail)
          ? detail.map((item) => item.msg).join(", ")
          : detail;

        throw new Error(message || "Authentication failed. Please try again.");
      }

      sessionStorage.setItem("threatlens_token", data.access_token);
      sessionStorage.setItem("threatlens_user", JSON.stringify(data.user));

      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Backend se connection nahi ho raha. Please check if the server is running."
          : err.message || "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setPassword("");
  };

  return (
    <main className="app-page-viewport relative overflow-x-clip bg-[#05070d] text-slate-100">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-cyan-500/[0.09] blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-20 h-96 w-96 rounded-full bg-blue-600/[0.12] blur-[120px]" />

      <div className="app-page-viewport relative mx-auto grid w-full max-w-[1440px] lg:grid-cols-2">
        <section className="hidden flex-col justify-between px-12 py-10 lg:flex xl:px-20">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10">
              <ShieldCheck size={27} className="text-cyan-300" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">ThreatLens AI</h1>
              <p className="mt-0.5 text-[11px] tracking-[0.22em] text-slate-500">
                CYBER SAFETY PLATFORM
              </p>
            </div>
          </div>

          <div className="max-w-xl py-14">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-400/20 bg-cyan-400/[0.06] px-4 py-2 text-xs font-medium text-cyan-300">
              <Sparkles size={14} />
              AI-POWERED SECURITY INTELLIGENCE
            </div>

            <h2 className="text-5xl font-semibold leading-[1.15] tracking-tight xl:text-6xl">
              See the threat
              <br />
              before you{" "}
              <span className="bg-gradient-to-r from-cyan-300 to-blue-400 bg-clip-text text-transparent">
                trust it.
              </span>
            </h2>

            <p className="mt-6 max-w-lg text-base leading-8 text-slate-400">
              Analyze suspicious links, detect phishing indicators, and
              understand online risks through one unified security workspace.
            </p>

            <div className="mt-11 grid max-w-lg grid-cols-2 gap-3">
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                <ScanSearch className="mb-4 text-cyan-300" size={23} />
                <h3 className="text-sm font-semibold">Intelligent Scanning</h3>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Risk scoring with explainable indicators
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
                <Activity className="mb-4 text-blue-300" size={23} />
                <h3 className="text-sm font-semibold">Unified Security</h3>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Multiple analyzers in one workspace
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-slate-600">
            ThreatLens AI · See the Threat Before You Trust It.
          </p>
        </section>

        <section className="flex items-center justify-center px-5 py-10 sm:px-8 lg:px-12">
          <div className="w-full max-w-md">
            <div className="mb-8 flex items-center gap-3 lg:hidden">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/10">
                <ShieldCheck size={25} className="text-cyan-300" />
              </div>
              <div>
                <h1 className="text-lg font-bold">ThreatLens AI</h1>
                <p className="text-[10px] tracking-[0.18em] text-slate-500">
                  CYBER SAFETY PLATFORM
                </p>
              </div>
            </div>

            <div className="rounded-3xl border border-white/[0.09] bg-[#0b101b]/90 p-6 shadow-2xl shadow-black/30 backdrop-blur-xl sm:p-9">
              <div className="mb-7">
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-400/10 text-cyan-300">
                  <LockKeyhole size={22} />
                </div>

                <h2 className="text-2xl font-semibold tracking-tight">
                  {isSignup ? "Create your account" : "Welcome back"}
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {isSignup
                    ? "Join ThreatLens AI and explore your security workspace."
                    : "Sign in to access your security intelligence dashboard."}
                </p>
              </div>

              <div className="mb-6 grid grid-cols-2 rounded-xl border border-white/[0.08] bg-black/20 p-1">
                <button
                  type="button"
                  onClick={() => switchMode("login")}
                  className={`rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                    !isSignup
                      ? "bg-cyan-300 text-slate-950 shadow-lg shadow-cyan-950/20"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode("signup")}
                  className={`rounded-lg px-4 py-2.5 text-sm font-medium transition ${
                    isSignup
                      ? "bg-cyan-300 text-slate-950 shadow-lg shadow-cyan-950/20"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                {isSignup && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="mb-2 block text-sm font-medium text-slate-300"
                    >
                      Full name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={60}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder="Enter your full name"
                      className="w-full rounded-xl border border-white/10 bg-[#070b13] px-4 py-3.5 text-sm outline-none transition placeholder:text-slate-600 focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/10"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-2 block text-sm font-medium text-slate-300"
                  >
                    Email address
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    autoComplete="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-white/10 bg-[#070b13] px-4 py-3.5 text-sm outline-none transition placeholder:text-slate-600 focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-2 block text-sm font-medium text-slate-300"
                  >
                    Password
                  </label>

                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={
                        isSignup ? "new-password" : "current-password"
                      }
                      required
                      minLength={isSignup ? 8 : 1}
                      maxLength={128}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      placeholder={
                        isSignup ? "At least 8 characters" : "Enter your password"
                      }
                      className="w-full rounded-xl border border-white/10 bg-[#070b13] px-4 py-3.5 pr-12 text-sm outline-none transition placeholder:text-slate-600 focus:border-cyan-400/60 focus:ring-2 focus:ring-cyan-400/10"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-500 transition hover:text-cyan-300"
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm leading-6 text-red-300"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-300 to-blue-400 px-5 py-3.5 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-950/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading
                    ? "Please wait..."
                    : isSignup
                    ? "Create Account"
                    : "Sign In"}

                  {!loading && (
                    <ArrowRight
                      size={17}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  )}
                </button>
              </form>

              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1 bg-white/[0.08]" />
                <span className="text-[10px] tracking-[0.15em] text-slate-600">
                  SECURE ACCESS
                </span>
                <div className="h-px flex-1 bg-white/[0.08]" />
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <Shield size={16} className="mt-0.5 shrink-0 text-cyan-400" />
                <p className="text-xs leading-5 text-slate-500">
                  Passwords are hashed on the server. Keep your login details
                  private and never share your access token.
                </p>
              </div>
            </div>

            <p className="mt-6 text-center text-xs leading-5 text-slate-600">
              For authorized security analysis and educational use.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
