import React, { useState, useEffect } from "react";
import { Search, RefreshCw, X, Check, Cpu, Cloud, AlertCircle, Sparkles } from "lucide-react";
import { loadSettings } from "../lib/keys";

import { SettingsStore } from "../types";

interface ModelItem {
  id: string;
  name: string;
  provider: string;
  details?: string;
}

interface ModelPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectModel: (modelId: string) => void;
  selectedModel: string;
  initialProviderFilter?: string;
  currentSettings?: SettingsStore;
}

// Fallback / standard default models across all 7 major providers
const DEFAULT_MODELS: ModelItem[] = [
  // Google Gemini Group
  { id: "gemini-3.5-flash", name: "Google Gemini 3.5 Flash", provider: "Gemini", details: "Highly recommended fast default model" },
  { id: "gemini-1.5-pro", name: "Google Gemini 1.5 Pro", provider: "Gemini", details: "Complex reasoning & deep context window" },
  { id: "gemini-1.5-flash", name: "Google Gemini 1.5 Flash", provider: "Gemini", details: "Lightweight, ultra-fast generation model" },
  { id: "gemini-2.5-flash", name: "Google Gemini 2.5 Flash", provider: "Gemini", details: "Next-gen multimodal, ultra-fast agent execution" },
  { id: "gemini-2.5-pro", name: "Google Gemini 2.5 Pro", provider: "Gemini", details: "Advanced next-gen coding and logic reasoning model" },

  // Anthropic Claude Group
  { id: "claude-3-5-sonnet", name: "Anthropic Claude 3.5 Sonnet", provider: "Anthropic", details: "Superb coding and analysis agent engine" },
  { id: "claude-3-5-haiku", name: "Anthropic Claude 3.5 Haiku", provider: "Anthropic", details: "Balanced speed and logical execution precision" },
  { id: "claude-3-opus", name: "Anthropic Claude 3 Opus", provider: "Anthropic", details: "Deep reasoning and conceptual planning engine" },

  // OpenAI Group
  { id: "gpt-4o", name: "OpenAI GPT-4o Enterprise", provider: "OpenAI", details: "State-of-the-art general purpose intelligence" },
  { id: "gpt-4o-mini", name: "OpenAI GPT-4o Mini", provider: "OpenAI", details: "Resource-saver fast model for simple workflows" },
  { id: "o1", name: "OpenAI o1 Reasoning", provider: "OpenAI", details: "Complex scientific reasoning and deep math code generation" },
  { id: "o1-mini", name: "OpenAI o1 Mini", provider: "OpenAI", details: "Fast reasoning logic solver" },
  { id: "o3-mini", name: "OpenAI o3 Mini Reasoning", provider: "OpenAI", details: "Latest reasoning with low response latency" },

  // DeepSeek Group
  { id: "deepseek-chat", name: "DeepSeek V3 (Chat)", provider: "DeepSeek", details: "High capability, cost-efficient chat agent" },
  { id: "deepseek-reasoner", name: "DeepSeek R1 (Reasoner)", provider: "DeepSeek", details: "High fidelity chain of thought and code synthesis" },

  // Groq Group
  { id: "llama-3.3-70b-versatile", name: "Llama 3.3 70B (Groq)", provider: "Groq", details: "Groq high speed hardware-accelerated Llama model" },
  { id: "mixtral-8x7b-32768", name: "Mixtral 8x7B (Groq)", provider: "Groq", details: "Ultra-fast execution on Groq router" },
  { id: "gemma2-9b-it", name: "Gemma 2 9B (Groq)", provider: "Groq", details: "Efficient Google instruction-tuned engine on Groq" },

  // OpenRouter Group
  { id: "meta-llama/llama-3.3-70b-instruct", name: "Llama 3.3 70B (OpenRouter)", provider: "OpenRouter", details: "Router hosted state-of-the-art open source model" },
  { id: "mistralai/mistral-large", name: "Mistral Large (OpenRouter)", provider: "OpenRouter", details: "Premier European instruction-tuned agent model" },
  { id: "cohere/command-r-plus", name: "Command R+ (OpenRouter)", provider: "OpenRouter", details: "Optimized for tool calling, agents and complex workspace context" },

  // Ollama Cloud / Local Sandbox Group
  { id: "llama3-70b", name: "Ollama Llama3 70B (Local)", provider: "Ollama Cloud", details: "Local sandbox fallback model tag" },
  { id: "llama3:latest", name: "Ollama Llama 3 (Local)", provider: "Ollama Cloud", details: "Popular open-source LLM executed on user sandbox" },
  { id: "mistral:latest", name: "Ollama Mistral (Local)", provider: "Ollama Cloud", details: "Mistral 7B standard execution weights" },
  { id: "gemma2:latest", name: "Ollama Gemma 2 (Local)", provider: "Ollama Cloud", details: "Google Gemma 2 instruction model" },
];

export default function ModelPicker({ isOpen, onClose, onSelectModel, selectedModel, initialProviderFilter, currentSettings }: ModelPickerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [models, setModels] = useState<ModelItem[]>(() => {
    // Try to restore from localStorage cache if available
    try {
      const cached = localStorage.getItem("swarm_fetched_models");
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (e) {
      console.warn("Could not load cached models:", e);
    }
    return DEFAULT_MODELS;
  });

  const [loading, setLoading] = useState(false);
  const [fetchStatus, setFetchStatus] = useState<string>("");
  const [customInput, setCustomInput] = useState("");

  // Preset search filters and trigger auto-fetch if we open with specific keys
  useEffect(() => {
    if (isOpen) {
      if (initialProviderFilter) {
        setSearchQuery(initialProviderFilter);
      } else {
        setSearchQuery("");
      }
      
      // Also automatically trigger model scanning if we are inspecting a specific provider key
      const settings = currentSettings || loadSettings();
      const hasKeyForQuery = 
        (initialProviderFilter === "Gemini" && settings.geminiKey) ||
        (initialProviderFilter === "OpenRouter" && settings.openRouterKey) ||
        (initialProviderFilter === "OpenAI" && settings.openaiKey) ||
        (initialProviderFilter === "Anthropic" && settings.anthropicKey) ||
        (initialProviderFilter === "Groq" && settings.groqKey) ||
        (initialProviderFilter === "DeepSeek" && settings.deepseekKey) ||
        (initialProviderFilter === "Ollama Cloud" && settings.ollamaKey);

      if (hasKeyForQuery || initialProviderFilter) {
        handleFetchModels();
      }
    }
  }, [isOpen, initialProviderFilter]);

  const handleFetchModels = async () => {
    setLoading(true);
    setFetchStatus("Scanning active credentials...");
    const settings = currentSettings || loadSettings();
    const fetchedList: ModelItem[] = [];

    // Helper to request via proxy safely
    const proxyFetch = async (url: string, headers: Record<string, string>, method = "GET", body: any = null) => {
      const response = await fetch(`/api/proxy?t=${Date.now()}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ url, headers, method, body }),
      });
      if (!response.ok) {
        throw new Error(`Proxy call failed with status ${response.status}`);
      }
      const contentType = response.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        throw new Error("Proxy response format was not JSON. Please verify server status.");
      }
      const output = await response.json();
      return output.data;
    };

    // 1. Fetch Gemini models
    if (settings.geminiKey) {
      try {
        setFetchStatus("Fetching Google Gemini Models...");
        const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${settings.geminiKey}`;
        const data = await proxyFetch(url, { "Content-Type": "application/json" });
        if (data && Array.isArray(data.models)) {
          data.models.forEach((m: any) => {
            const cleanedId = m.name?.startsWith("models/") ? m.name.substring(7) : m.name;
            if (m.supportedGenerationMethods?.includes("generateContent")) {
              fetchedList.push({
                id: cleanedId,
                name: m.displayName || cleanedId,
                provider: "Gemini",
                details: `Max Input: ${m.inputTokenLimit || "N/A"} tokens`,
              });
            }
          });
        }
      } catch (e: any) {
        console.error("Gemini model fetch error:", e);
      }
    }

    // 2. Fetch OpenRouter models
    if (settings.openRouterKey) {
      try {
        setFetchStatus("Querying OpenRouter Registry...");
        const url = "https://openrouter.ai/api/v1/models";
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.data)) {
            data.data.forEach((m: any) => {
              fetchedList.push({
                id: m.id,
                name: m.name || m.id,
                provider: "OpenRouter",
                details: `${m.context_length ? `Context: ${m.context_length} tokens` : ""} pricing: ${m.pricing?.prompt || "N/A"}/1M`,
              });
            });
          }
        }
      } catch (e) {
        console.error("OpenRouter fetch error:", e);
      }
    }

    // 3. Fetch OpenAI models
    if (settings.openaiKey) {
      try {
        setFetchStatus("Scanning OpenAI Engine catalog...");
        const url = "https://api.openai.com/v1/models";
        const data = await proxyFetch(url, {
          "Authorization": `Bearer ${settings.openaiKey}`,
          "Content-Type": "application/json",
        });
        if (data && Array.isArray(data.data)) {
          data.data
            .filter((m: any) => m.id.includes("gpt-") || m.id.includes("o1-") || m.id.includes("o3-"))
            .forEach((m: any) => {
              fetchedList.push({
                id: m.id,
                name: m.id.toUpperCase(),
                provider: "OpenAI",
                details: "Official production OpenAI engine",
              });
            });
        }
      } catch (e) {
        console.error("OpenAI fetch error:", e);
      }
    }

    // 4. Fetch Anthropic Claude models list
    if (settings.anthropicKey) {
      try {
        setFetchStatus("Fetching Anthropic Claude models...");
        const url = "https://api.anthropic.com/v1/models";
        const data = await proxyFetch(url, {
          "x-api-key": settings.anthropicKey,
          "anthropic-version": "2023-06-01",
          "Content-Type": "application/json",
        }, "GET");
        if (data && Array.isArray(data.data)) {
          data.data.forEach((m: any) => {
            fetchedList.push({
              id: m.id,
              name: m.display_name || m.id,
              provider: "Anthropic",
              details: `Official Anthropic claude engine`,
            });
          });
        }
      } catch (e) {
        console.error("Anthropic fetch error:", e);
      }
    }

    // 5. Fetch DeepSeek models
    if (settings.deepseekKey) {
      try {
        setFetchStatus("Syncing DeepSeek API parameters...");
        const url = "https://api.deepseek.com/v1/models";
        const data = await proxyFetch(url, {
          "Authorization": `Bearer ${settings.deepseekKey}`,
          "Content-Type": "application/json",
        });
        if (data && Array.isArray(data.data)) {
          data.data.forEach((m: any) => {
            fetchedList.push({
              id: m.id,
              name: m.id === "deepseek-chat" ? "DeepSeek V3 (Chat)" : m.id === "deepseek-reasoner" ? "DeepSeek R1 (Reasoner)" : m.id,
              provider: "DeepSeek",
              details: "Fast developer inference endpoint",
            });
          });
        }
      } catch (e) {
        console.error("DeepSeek fetch error:", e);
      }
    }

    // 6. Fetch Groq models
    if (settings.groqKey) {
      try {
        setFetchStatus("Fetching Groq Llama/Mistral speeds...");
        const url = "https://api.groq.com/openai/v1/models";
        const data = await proxyFetch(url, {
          "Authorization": `Bearer ${settings.groqKey}`,
          "Content-Type": "application/json",
        });
        if (data && Array.isArray(data.data)) {
          data.data.forEach((m: any) => {
            fetchedList.push({
              id: m.id,
              name: m.id,
              provider: "Groq",
              details: `Active model owned by ${m.owned_by || "Groq"}`,
            });
          });
        }
      } catch (e) {
        console.error("Groq fetch error:", e);
      }
    }

    // 7. Fetch Ollama Cloud Registry
    if (settings.ollamaKey) {
      try {
        setFetchStatus("Syncing Ollama Cloud Registry...");
        const localUrl = "http://localhost:11434/api/tags";
        const data = await proxyFetch(localUrl, {
          "Authorization": `Bearer ${settings.ollamaKey}`,
          "Content-Type": "application/json"
        }).catch(() => null);
        if (data && Array.isArray(data.models)) {
          data.models.forEach((m: any) => {
            fetchedList.push({
              id: m.name,
              name: m.name,
              provider: "Ollama Cloud",
              details: `Cloud tag size: ${(m.size / (1024 * 1024 * 1024)).toFixed(2)} GB`,
            });
          });
        } else {
          // If local/remote offline, provide standard Ollama tags
          ["llama3.1:8b", "llama3.1:70b", "mistral:latest", "phi3:latest", "gemma2:latest"].forEach((mName) => {
            fetchedList.push({
              id: mName,
              name: mName,
              provider: "Ollama Cloud",
              details: "Cloud optimized fallback model key",
            });
          });
        }
      } catch (e) {
        console.error("Ollama cloud fetch error:", e);
      }
    }

    // 8. Fetch Ollama details from Custom Local Servers
    if (settings.customLocalModels && settings.customLocalModels.length > 0) {
      for (const locModel of settings.customLocalModels) {
        try {
          setFetchStatus(`Contacting local server: ${locModel.name}...`);
          let baseEndpoint = locModel.endpoint.trim();
          if (!/^https?:\/\//i.test(baseEndpoint)) {
            baseEndpoint = `http://${baseEndpoint}`;
          }
          
          const url = `${baseEndpoint}/api/tags`;
          const resp = await proxyFetch(url, { "Content-Type": "application/json" }).catch(() => null);
          
          if (resp && Array.isArray(resp.models)) {
            resp.models.forEach((m: any) => {
              fetchedList.push({
                id: m.name,
                name: m.name,
                provider: `Local (${locModel.name})`,
                details: `Details: size ${(m.size / (1024 * 1024 * 1024)).toFixed(2)} GB, format: ${m.details?.format || "N/A"}`,
              });
            });
          } else {
            fetchedList.push({
              id: locModel.name,
              name: `${locModel.name}`,
              provider: "Local Custom",
              details: `Direct endpoint proxy: ${locModel.endpoint}`,
            });
          }
        } catch (err) {
          console.error(`Ollama model tag scan failed for ${locModel.name}:`, err);
        }
      }
    }

    // Auto-scan default local sandbox if active
    try {
      const resp = await proxyFetch("http://localhost:11434/api/tags", { "Content-Type": "application/json" }).catch(() => null);
      if (resp && Array.isArray(resp.models)) {
        resp.models.forEach((m: any) => {
          fetchedList.push({
            id: m.name,
            name: m.name,
            provider: "Local Sandbox (Ollama)",
            details: `Size: ${(m.size / (1024 * 1024 * 1024)).toFixed(2)} GB, format: ${m.details?.format || "N/A"}`,
          });
        });
      }
    } catch (e) {
      // Ignore if local Ollama not running
    }

    // Combine any user local models or fallback models
    const combined = [...fetchedList, ...DEFAULT_MODELS];
    
    // Remove duplicates based on ID
    const uniqueMap = new Map<string, ModelItem>();
    combined.forEach((item) => {
      uniqueMap.set(item.id.toLowerCase(), item);
    });

    const finalModels = Array.from(uniqueMap.values());
    setModels(finalModels);

    // Save cache locally
    try {
      localStorage.setItem("swarm_fetched_models", JSON.stringify(finalModels));
    } catch (e) {
      console.warn("Could not write model catalog cache:", e);
    }

    setFetchStatus("Catalog sync completed successfully!");
    setTimeout(() => setFetchStatus(""), 2500);
    setLoading(false);
  };

  const handleAddCustomPayload = () => {
    if (!customInput.trim()) return;
    const modelId = customInput.trim();
    const isExist = models.some((m) => m.id.toLowerCase() === modelId.toLowerCase());
    
    if (!isExist) {
      const customItem: ModelItem = {
        id: modelId,
        name: modelId,
        provider: "User Custom Override",
        details: "Direct custom key entry",
      };
      const updated = [customItem, ...models];
      setModels(updated);
      try {
        localStorage.setItem("swarm_fetched_models", JSON.stringify(updated));
      } catch (e) {
        console.warn("Could not save updated list:", e);
      }
    }
    onSelectModel(modelId);
    setCustomInput("");
    onClose();
  };

  const filteredModels = models.filter((m) => {
    const query = searchQuery.toLowerCase();
    return (
      m.id.toLowerCase().includes(query) ||
      m.name.toLowerCase().includes(query) ||
      m.provider.toLowerCase().includes(query)
    );
  });

  if (!isOpen) return null;

  return (
    <div id="model-picker-overlay" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-fade-in">
      <div id="model-picker-card" className="w-full max-w-xl bg-white border border-[#E5E5E7] rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh] text-[#111111]">
        
        {/* Header */}
        <div id="model-picker-header" className="px-6 py-5 bg-black text-white flex items-center justify-between font-sans">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-[#222222] rounded-lg text-white border border-[#333333]">
              <Cpu className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
                Unified Model Registry <span className="text-[9px] bg-[#333333] text-[#A1A1A1] font-mono px-2.5 py-0.5 rounded-full border border-[#444444]">V2</span>
              </h2>
              <p className="text-xs text-[#A1A1A1] mt-0.5">Explore, search, sync and bind any dynamic LLM from APIs</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[#A1A1A1] hover:text-white p-2 rounded-full cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sync panel actions */}
        <div className="p-4 bg-[#F9F9FB] border-b border-[#E5E5E7] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#71717A] max-w-xs">
            <Sparkles className="w-4 h-4 text-black shrink-0" />
            <span>Connects live with your active key configs to scan available targets.</span>
          </div>
          <button
            onClick={handleFetchModels}
            disabled={loading}
            className="px-4 py-2 bg-black hover:bg-[#222222] disabled:bg-opacity-40 text-white font-semibold text-xs rounded-xl cursor-pointer transition-colors flex items-center justify-center gap-2 shadow-sm self-end sm:self-auto"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{loading ? "Searching APIs..." : "Sync Active Provider Models"}</span>
          </button>
        </div>

        {/* Search input bar */}
        <div className="px-6 pt-5 pb-3">
          <div className="relative flex items-center">
            <Search className="absolute left-3.5 w-4 h-4 text-[#A1A1A1]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by keywords (e.g., gemini, claude, deepseek, llama...)"
              className="w-full pl-10 pr-4 py-2.5 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-sans text-black rounded-xl outline-none transition-colors"
            />
          </div>
        </div>

        {/* Models list container */}
        <div className="flex-1 overflow-y-auto px-6 pb-4 space-y-4">
          {fetchStatus && (
            <div className="p-3 bg-blue-50 border border-blue-100 rounded-xl flex items-center gap-2.5 text-xs text-blue-700 animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>{fetchStatus}</span>
            </div>
          )}

          {/* List models categorized */}
          <div className="space-y-4 pt-1">
            {filteredModels.length === 0 ? (
              <div className="text-center py-10 text-xs text-[#71717A] border border-dashed border-[#E5E5E7] rounded-2xl">
                No matching models found. Sync above or register a custom model string below.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredModels.map((item) => {
                  const isSelected = selectedModel.toLowerCase() === item.id.toLowerCase();
                  const isLocal = item.provider.toLowerCase().includes("local") || item.provider.toLowerCase().includes("user");
                  
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        onSelectModel(item.id);
                        onClose();
                      }}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-start justify-between group ${
                        isSelected
                          ? "bg-black text-white border-black shadow-md shadow-black/5"
                          : "bg-white border-[#E5E5E7] hover:border-black hover:bg-[#F9F9FB]"
                      }`}
                    >
                      <div className="space-y-1 pr-2 truncate">
                        <div className="flex items-center gap-1.5 font-bold text-xs truncate">
                          {isLocal ? (
                            <Cpu className={`w-3 h-3 ${isSelected ? "text-white" : "text-[#71717A] group-hover:text-black"}`} />
                          ) : (
                            <Cloud className={`w-3 h-3 ${isSelected ? "text-white" : "text-[#71717A] group-hover:text-black"}`} />
                          )}
                          <span className="truncate">{item.name}</span>
                        </div>
                        <div className={`text-[10px] truncate ${isSelected ? "text-[#A1A1A1]" : "text-[#71717A]"}`}>
                          {item.details || "Ready to execute"}
                        </div>
                        <div className="inline-block">
                          <span className={`text-[9px] uppercase font-mono px-2 py-0.5 rounded-full font-bold ${
                            isSelected ? "bg-[#222222] text-[#A1A1A1]" : "bg-[#F1F1F3] text-black"
                          }`}>
                            {item.provider}
                          </span>
                        </div>
                      </div>

                      {isSelected ? (
                        <div className="p-1 bg-white text-black rounded-full shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      ) : (
                        <div className="p-1 bg-[#F1F1F3] group-hover:bg-black group-hover:text-white rounded-full shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Check className="w-3 h-3" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Custom string direct registry */}
        <div className="p-5 border-t border-[#E5E5E7] bg-[#F9F9FB] space-y-3">
          <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold tracking-[0.12em] text-[#71717A]">
            <AlertCircle className="w-3.5 h-3.5 text-black" />
            <span>Direct Custom Model ID Registry</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="e.g. gpt-4o-mini-2024-07-18, custom-finetune, ..."
              className="flex-1 px-3 py-2 bg-white border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-mono text-black rounded-xl outline-none transition-colors"
            />
            <button
              onClick={handleAddCustomPayload}
              disabled={!customInput.trim()}
              className="px-4 py-2 bg-black hover:bg-[#222222] disabled:bg-opacity-40 disabled:cursor-not-allowed text-white font-semibold text-xs rounded-xl cursor-pointer transition-colors"
            >
              Applyoverride
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
