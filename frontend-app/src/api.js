import { Capacitor } from "@capacitor/core";

const apiBaseUrl = Capacitor.isNativePlatform()
  ? "http://10.0.2.2:8000"
  : "https://threatlens-ai-8iz0.onrender.com";

function getAuthHeaders() {
  const token = sessionStorage.getItem("threatlens_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchScanHistory() {
  const response = await fetch(`${apiBaseUrl}/api/history/`, {
    headers: getAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(`History request failed (HTTP ${response.status}).`);
  }

  const data = await response.json();
  if (!Array.isArray(data.history) || !data.summary) {
    throw new Error("History response is missing its scan summary.");
  }

  return data;
}

export async function saveAnalysisHistory({ analyzerType, target, result }) {
  const response = await fetch(`${apiBaseUrl}/api/history/add`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
    },
    body: JSON.stringify({
      url: target,
      analyzer_type: analyzerType,
      verdict: result.verdict,
      risk_score: result.risk_score,
      risk_level: result.risk_level,
    }),
  });

  if (!response.ok) {
    throw new Error(`History save failed (HTTP ${response.status}).`);
  }
}

export default apiBaseUrl;
