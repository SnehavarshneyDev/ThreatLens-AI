
import { useEffect, useLayoutEffect, useState } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";

import Auth from "./pages/Auth";
import AppLayout from "./layouts/AppLayout";

import Dashboard from "./pages/Dashboard";
import Scanner from "./pages/Scanner";
import WebsiteAnalyzer from "./pages/WebsiteAnalyzer";
import EmailAnalyzer from "./pages/EmailAnalyzer";
import ScamAnalyzer from "./pages/ScamAnalyzer";
import LinkAnalyzer from "./pages/LinkAnalyzer";
import History from "./pages/History";
import Insights from "./pages/Insights";
import Security from "./pages/Security";
import CallerSecurity from "./pages/CallerSecurity";
import apiBaseUrl from "./api";

function ScrollToTop() {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    const scrollingElement = document.scrollingElement;
    if (scrollingElement) {
      scrollingElement.scrollTop = 0;
    }
  }, [pathname]);

  return null;
}

function ProtectedRoute({ children }) {
  const [status, setStatus] = useState("checking");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function verifySession() {
      const token = sessionStorage.getItem("threatlens_token");

      if (!token) {
        if (active) setStatus("unauthenticated");
        return;
      }

      try {
        const response = await fetch(
          `${apiBaseUrl}/api/auth/me`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (response.status === 401 || response.status === 403) {
          sessionStorage.removeItem("threatlens_token");
          sessionStorage.removeItem("threatlens_user");
          if (active) setStatus("unauthenticated");
          return;
        }

        if (!response.ok) {
          throw new Error(`Session verification failed (HTTP ${response.status}).`);
        }

        const data = await response.json();

        sessionStorage.setItem(
          "threatlens_user",
          JSON.stringify(data.user)
        );

        if (active) setStatus("authenticated");
      } catch (error) {
        console.error("Session verification failed:", error);
        if (active) setStatus("unavailable");
      }
    }

    verifySession();

    return () => {
      active = false;
    };
  }, [retryCount]);

  if (status === "checking") {
    return (
      <div className="app-page-viewport flex items-center justify-center bg-[#070b14] text-slate-300">
        Verifying secure session...
      </div>
    );
  }

  if (status === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }

  if (status === "unavailable") {
    return (
      <div
        role="alert"
        className="app-page-viewport flex flex-col items-center justify-center gap-4 bg-[#070b14] px-6 text-center text-slate-300"
      >
        <p>Unable to verify your session. Check the backend connection and try again.</p>
        <button
          type="button"
          onClick={() => {
            setStatus("checking");
            setRetryCount((count) => count + 1);
          }}
          className="rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-semibold text-slate-950"
        >
          Try Again
        </button>
      </div>
    );
  }

  return children;
}

function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route
          path="/"
          element={<Navigate to="/dashboard" replace />}
        />

        <Route path="/login" element={<Auth />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/scanner" element={<Scanner />} />

          <Route
            path="/website-analyzer"
            element={<WebsiteAnalyzer />}
          />

          <Route
            path="/email-analyzer"
            element={<EmailAnalyzer />}
          />

          <Route
            path="/scam-analyzer"
            element={<ScamAnalyzer />}
          />

          <Route
            path="/link-analyzer"
            element={<LinkAnalyzer />}
          />

          <Route path="/history" element={<History />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/security" element={<Security />} />
          <Route path="/caller-security" element={<CallerSecurity />} />
        </Route>

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
