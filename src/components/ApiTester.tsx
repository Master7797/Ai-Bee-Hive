import React, { useState, useEffect } from "react";
import { CheckCircle2, XCircle, AlertTriangle, Loader2, Play } from "lucide-react";

export type KeyStatus = "idle" | "testing" | "valid" | "invalid" | "unreachable" | "empty";

export interface ApiTesterResult {
  status: KeyStatus;
  message: string;
}

// Low-level helper to probe keys via the server-side CORS proxy or direct fetches
export async function verifyApiKey(provider: string, key: string, endpointUrl?: string): Promise<ApiTesterResult> {
  if (!key || !key.trim()) {
    return { status: "empty", message: "No key configured. Using default server configurations." };
  }

  const trimmedKey = key.trim();

  try {
    let url = "";
    let headers: Record<string, string> = { "Content-Type": "application/json" };
    let method = "GET";
    let body: any = undefined;

    switch (provider.toLowerCase()) {
      case "gemini":
        // Direct test using public API or proxy
        url = `https://generativelanguage.googleapis.com/v1beta/models?key=${trimmedKey}`;
        method = "GET";
        break;

      case "openai":
        url = "https://api.openai.com/v1/models";
        headers = {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${trimmedKey}`
        };
        method = "GET";
        break;

      case "anthropic":
        // Anthropic GET /v1/messages with an invalid body to trigger 401 vs 400
        url = "https://api.anthropic.com/v1/messages";
        headers = {
          "Content-Type": "application/json",
          "x-api-key": trimmedKey,
          "anthropic-version": "2023-06-01"
        };
        method = "POST";
        body = {
          model: "claude-3-5-sonnet-20241022",
          messages: [{ role: "user", content: "Ping" }],
          max_tokens: 1
        };
        break;

      case "openrouter":
        url = "https://openrouter.ai/api/v1/auth/key";
        headers = {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${trimmedKey}`
        };
        method = "GET";
        break;

      case "groq":
        url = "https://api.groq.com/openai/v1/models";
        headers = {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${trimmedKey}`
        };
        method = "GET";
        break;

      case "deepseek":
        url = "https://api.deepseek.com/models";
        headers = {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${trimmedKey}`
        };
        method = "GET";
        break;

      case "ollama":
        // Fallback or custom endpoint check
        url = endpointUrl ? endpointUrl : "http://localhost:11434/api/tags";
        if (!/^https?:\/\//i.test(url)) {
          url = `http://${url}`;
        }
        if (!url.endsWith("/tags") && !url.endsWith("/api/tags") && !url.endsWith("/api/chat")) {
          url = url.replace(/\/$/, "") + "/api/tags";
        }
        headers = { "Content-Type": "application/json" };
        if (trimmedKey) {
          headers["Authorization"] = `Bearer ${trimmedKey}`;
        }
        method = "GET";
        break;

      default:
        return { status: "empty", message: "Unknown LLM key provider." };
    }

    // Direct proxy fetch on our server
    const proxyResp = await fetch(`/api/proxy?t=${Date.now()}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        url,
        headers,
        method,
        body
      })
    });

    if (!proxyResp.ok) {
      if (proxyResp.status === 401) {
        return { status: "invalid", message: "Authentication failed. Key is invalid or expired." };
      }
      return { status: "invalid", message: `Server error probing key: Access status ${proxyResp.status}` };
    }

    const contentType = proxyResp.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return { status: "unreachable", message: "Verification gateway returned an invalid format. Please refresh and retry." };
    }

    const proxyData = await proxyResp.json();
    const responseStatus = proxyData.status;

    // Check key status based on standard API provider response behaviors
    if (responseStatus === 401 || responseStatus === 403) {
      return { status: "invalid", message: "Key authentication failed (401/403)." };
    }

    if (provider.toLowerCase() === "gemini" && proxyData.data?.error) {
      const errCode = proxyData.data.error.code;
      if (errCode === 400 && proxyData.data.error.message?.includes("API key")) {
        return { status: "invalid", message: "Invalid API key for Gemini." };
      }
      return { status: "invalid", message: proxyData.data.error.message || "Gemini authentication error" };
    }

    if (provider.toLowerCase() === "anthropic") {
      // Anthropic 401 is unauthorized, if we got a 200 or 400 bad request (like invalid model name/params but not 401 auth), key is valid
      if (responseStatus === 400 || responseStatus === 200) {
        if (proxyData.data?.error?.type === "authentication_error") {
          return { status: "invalid", message: "Anthropic key authentication failed." };
        }
        return { status: "valid", message: "Anthropic key successfully verified!" };
      }
    }

    if (responseStatus >= 200 && responseStatus < 300) {
      return { status: "valid", message: "Integration authenticated successfully!" };
    }

    // Special offline handler for local Ollama pings
    if (responseStatus === 503 || proxyData.error?.includes("offline") || proxyData.error?.includes("unreachable")) {
      return { status: "unreachable", message: "Endpoint offline. Ensure local server has started and CORS is enabled." };
    }

    return { 
      status: "invalid", 
      message: proxyData.data?.error?.message || proxyData.error || `Integration returned error status ${responseStatus}` 
    };

  } catch (err: any) {
    console.error("Core ApiTester module error:", err);
    return { status: "unreachable", message: err.message || "Failed to make endpoint validation query." };
  }
}

interface ApiTesterProps {
  provider: string;
  apiKey: string;
  endpointUrl?: string;
  onStatusVerified?: (status: KeyStatus, message: string) => void;
  autoTest?: boolean;
}

export function ApiTester({ provider, apiKey, endpointUrl, onStatusVerified, autoTest = false }: ApiTesterProps) {
  const [status, setStatus] = useState<KeyStatus>("idle");
  const [info, setInfo] = useState<string>("");
  const [testing, setTesting] = useState(false);

  const performCheck = async () => {
    if (!apiKey || !apiKey.trim()) {
      setStatus("empty");
      setInfo("No custom key configured.");
      if (onStatusVerified) onStatusVerified("empty", "No key configured.");
      return;
    }

    setTesting(true);
    setStatus("testing");
    setInfo("Probing verification gateway...");

    const outcome = await verifyApiKey(provider, apiKey, endpointUrl);
    setStatus(outcome.status);
    setInfo(outcome.message);
    setTesting(false);

    if (onStatusVerified) {
      onStatusVerified(outcome.status, outcome.message);
    }
  };

  useEffect(() => {
    if (autoTest && apiKey) {
      performCheck();
    } else if (!apiKey) {
      setStatus("empty");
      setInfo("No credentials set.");
    }
  }, [apiKey, provider, endpointUrl]);

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5 font-sans select-none max-w-full sm:max-w-[70%]" id={`api-tester-${provider}`}>
      {/* Visual Status Indicator Pill */}
      <div className="flex items-center gap-1.5 shrink-0">
        {status === "empty" && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#A1A1A1] bg-[#F1F1F3] px-2 py-0.5 rounded-full border border-[#E5E5E7]">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-400" />
            <span>Unassigned</span>
          </span>
        )}
        {status === "testing" && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 animate-pulse">
            <Loader2 className="w-3 h-3 text-amber-500 animate-spin" />
            <span>Verifying</span>
          </span>
        )}
        {status === "valid" && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
            <span>Active</span>
          </span>
        )}
        {status === "invalid" && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
            <XCircle className="w-3 h-3 text-rose-500 shrink-0" />
            <span>Failed</span>
          </span>
        )}
        {status === "unreachable" && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#D97706] bg-[#FFFBEB] px-2 py-0.5 rounded-full border border-[#FDE68A]">
            <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
            <span>Offline</span>
          </span>
        )}
        {status === "idle" && (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-neutral-500 bg-neutral-50 px-2 py-0.5 rounded-full border border-neutral-200">
            <span className="w-1.5 h-1.5 rounded-full bg-neutral-500" />
            <span>Untested</span>
          </span>
        )}
      </div>

      {/* Connection verification button */}
      {apiKey && apiKey.trim() && (
        <button
          type="button"
          onClick={performCheck}
          disabled={testing}
          className="text-[9px] font-semibold text-black bg-white hover:bg-neutral-50 active:bg-neutral-100 border border-neutral-200 hover:border-black rounded-lg px-2 py-1 flex items-center gap-1 cursor-pointer transition-all uppercase tracking-wide select-none shrink-0"
          title={info || "Test connection status"}
        >
          {testing ? (
            <Loader2 className="w-2.5 h-2.5 animate-spin text-neutral-500" />
          ) : (
            <Play className="w-2 h-2 fill-black stroke-black shrink-0" />
          )}
          <span>Test Key</span>
        </button>
      )}

      {/* Simple debug error tooltip helper */}
      {info && status !== "empty" && status !== "idle" && (
        <span 
          className={`text-[9px] font-semibold font-sans max-w-[124px] sm:max-w-[150px] truncate px-1.5 py-0.5 rounded-md border transition-all duration-300 hover:max-w-[320px] hover:bg-white hover:shadow-xs select-text ${
            status === "valid" 
              ? "text-emerald-700 bg-emerald-50/40 border-emerald-100/80 hover:border-emerald-300" 
              : status === "invalid" 
              ? "text-rose-700 bg-rose-50/40 border-rose-100/80 hover:border-rose-300" 
              : "text-amber-700 bg-amber-50/40 border-amber-100/80 hover:border-amber-300"
          }`}
          title={info}
        >
          {info}
        </span>
      )}
    </div>
  );
}
