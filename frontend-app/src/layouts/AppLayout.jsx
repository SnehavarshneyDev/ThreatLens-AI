
import { useState } from "react";
import {
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  ShieldCheck,
  LayoutDashboard,
  ScanSearch,
  Globe,
  Mail,
  MessageSquareWarning,
  Link2,
  History,
  BarChart3,
  Shield,
  PhoneCall,
  LogOut,
  Menu,
  X,
  ChevronRight,
  UserRound,
} from "lucide-react";

const navigation = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "URL Scanner", path: "/scanner", icon: ScanSearch },
  {
    label: "Website Security",
    path: "/website-analyzer",
    icon: Globe,
  },
  { label: "Email Analyzer", path: "/email-analyzer", icon: Mail },
  {
    label: "Scam Detector",
    path: "/scam-analyzer",
    icon: MessageSquareWarning,
  },
  { label: "Link Safety", path: "/link-analyzer", icon: Link2 },
  { label: "Scan History", path: "/history", icon: History },
  { label: "Insights", path: "/insights", icon: BarChart3 },
  { label: "Security", path: "/security", icon: Shield },
  { label: "Caller Security", path: "/caller-security", icon: PhoneCall },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activePage =
    navigation.find((item) => item.path === location.pathname) ||
    navigation[0];

  let user = {};

  try {
    user = JSON.parse(sessionStorage.getItem("threatlens_user") || "{}");
  } catch {
    user = {};
  }

  function handleLogout() {
    sessionStorage.removeItem("threatlens_token");
    sessionStorage.removeItem("threatlens_user");
    navigate("/login", { replace: true });
  }

  return (
    <div className="app-layout-shell flex flex-col bg-[#070b14] text-slate-100 md:flex-row">
      <aside className="app-sidebar-scroll shrink-0 border-b border-white/[0.08] bg-[#0a101c] md:sticky md:top-0 md:flex md:w-64 md:self-start md:flex-col md:border-b-0 md:border-r md:border-white/[0.08]">
        <div className="flex items-center justify-between p-4 md:px-5 md:pb-5 md:pt-6">
          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-3 text-left"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-300/10">
              <ShieldCheck size={24} className="text-cyan-300" />
            </span>
            <span>
              <span className="block text-base font-bold tracking-tight">
                ThreatLens AI
              </span>
              <span className="mt-0.5 block text-[9px] tracking-[0.17em] text-slate-500">
                SECURITY INTELLIGENCE
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
            className="rounded-lg border border-white/10 p-2 text-slate-300 hover:bg-white/5 md:hidden"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
<div
  className={`${
    mobileMenuOpen ? "block" : "hidden"
  } px-3 pb-4 md:flex md:flex-1 md:flex-col md:px-4 md:min-h-0`}
>
        
          <p className="mb-3 mt-2 px-3 text-[10px] font-semibold tracking-[0.19em] text-slate-600">
            WORKSPACE
          </p>

          <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:flex md:flex-col">
            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-3 text-sm transition ${
                      isActive
                        ? "border-cyan-300/15 bg-cyan-300/[0.09] font-medium text-cyan-200"
                        : "border-transparent text-slate-400 hover:border-white/[0.06] hover:bg-white/[0.035] hover:text-slate-100"
                    }`
                  }
                >
                  <Icon size={17} className="shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-5 hidden rounded-xl border border-cyan-300/10 bg-cyan-300/[0.04] p-3 md:block">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              <span className="text-xs font-medium text-slate-300">
                Security workspace
              </span>
            </div>
            <p className="mt-2 text-[11px] leading-5 text-slate-500">
              Review scan results and investigate suspicious activity.
            </p>
          </div>

          <div className="mt-4 border-t border-white/[0.07] pt-4 md:mt-auto">
            <div className="mb-3 flex items-center gap-3 rounded-xl bg-white/[0.03] p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-800 text-cyan-200">
                <UserRound size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {user.name || "ThreatLens User"}
                </span>
                <span className="block truncate text-[11px] text-slate-500">
                  {user.email || "Security workspace"}
                </span>
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-slate-400 transition hover:bg-red-400/[0.06] hover:text-red-300"
            >
              <LogOut size={17} />
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex min-h-[72px] shrink-0 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#070b14]/95 px-5 py-3 backdrop-blur-xl sm:px-8">
          <div className="min-w-0">
            <p className="text-[10px] font-medium tracking-[0.19em] text-slate-500">
              THREATLENS AI / WORKSPACE
            </p>
            <h1 className="mt-1 truncate text-lg font-semibold tracking-tight sm:text-xl">
              {activePage.label}
            </h1>
          </div>

          <div className="hidden items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.025] px-3 py-2 sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-xs text-slate-400">Local environment</span>
          </div>

          <button
            type="button"
            onClick={() => navigate("/dashboard")}
            aria-label="Go to dashboard"
            className="rounded-lg border border-white/[0.08] p-2 text-slate-400 transition hover:bg-white/5 hover:text-white"
          >
            <ChevronRight size={18} className="rotate-180" />
          </button>
        </header>

        <main className="min-w-0 flex-1 px-0 pb-24">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

