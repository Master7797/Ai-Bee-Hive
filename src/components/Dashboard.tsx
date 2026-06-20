import React, { useState, useEffect } from "react";
import { SettingsStore } from "../types";
import { loadSettings } from "../lib/keys";
import { ApiTester } from "./ApiTester";
import { 
  Key, 
  Cpu, 
  Settings, 
  Activity, 
  Database, 
  Sparkles, 
  FolderGit2, 
  Zap, 
  HelpCircle,
  RefreshCw
} from "lucide-react";

interface DashboardProps {
  agentsCount: number;
  connectionsCount: number;
  filesCount: number;
  orchestratorModel: string;
  onOpenSettings: () => void;
  onApplyPreset?: (preset: string) => void;
}

export default function Dashboard({
  agentsCount,
  connectionsCount,
  filesCount,
  orchestratorModel,
  onOpenSettings,
  onApplyPreset
}: DashboardProps) {
  const [settings, setSettings] = useState<SettingsStore>(() => loadSettings());
  const [refreshKey, setRefreshKey] = useState(0);

  // Reload keys if localStorage settings were updated
  useEffect(() => {
    const handleStorageChange = () => {
      setSettings(loadSettings());
    };
    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, []);

  const handleRefreshAll = () => {
    setSettings(loadSettings());
    setRefreshKey(prev => prev + 1);
  };

  const obfuscateKey = (key: string | undefined): string => {
    if (!key) return "Unconfigured";
    const clean = key.trim();
    if (clean.length < 8) return "••••••••";
    return `${clean.substring(0, 6)}••••${clean.substring(clean.length - 4)}`;
  };

  const PRESET_SUGGESTIONS = [
    "Build a production-ready weather forecasting UI dashboard with mock charts",
    "Create a visual mind map generator and node exporter tool in React",
    "Design an advanced markdown document editor with live outline outline sync",
    "Construct an autonomous code auditor swarm that reviews security flaws in JS"
  ];

  return (
    <div id="hive-system-dashboard" className="flex-1 overflow-y-auto bg-[#F9F9FB] p-8 font-sans text-[#111111]">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Header Block */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E5E5E7] pb-6">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="text-xl">🐝</span>
              <h1 className="text-xl font-bold uppercase tracking-wider text-black">Hive OS System Control Hub</h1>
            </div>
            <p className="text-xs text-[#71717A] leading-relaxed">
              Visualize system health parameters, active model backends, and test custom BYOK API keys.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleRefreshAll}
              className="px-3.5 py-1.5 bg-white border border-[#E5E5E7] text-neutral-700 hover:text-black hover:border-black rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5"
              title="Refresh connection statuses"
            >
              <RefreshCw className="w-3.5 h-3.5 text-neutral-500" />
              <span>Refresh statuses</span>
            </button>
            <button
              onClick={onOpenSettings}
              className="px-3.5 py-1.5 bg-black text-white hover:bg-neutral-800 rounded-lg text-xs font-semibold cursor-pointer transition-all flex items-center gap-1.5 shadow-sm"
            >
              <Settings className="w-3.5 h-3.5 text-neutral-300" />
              <span>Configure Credentials</span>
            </button>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#E5E5E7] p-4 rounded-2xl shadow-xs">
            <div className="text-xs font-bold text-[#A1A1A1] uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-black" />
              <span>Chief Model</span>
            </div>
            <div className="text-xs font-mono font-bold text-black truncate mt-1.5" title={orchestratorModel || "gemini-3.5-flash"}>
              {orchestratorModel || "gemini-3.5-flash"}
            </div>
            <span className="text-[10px] text-[#71717A] block mt-1">Platform Orchestrator</span>
          </div>

          <div className="bg-white border border-[#E5E5E7] p-4 rounded-2xl shadow-xs">
            <div className="text-xs font-bold text-[#A1A1A1] uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-black" />
              <span>Active Agents</span>
            </div>
            <div className="text-2xl font-bold text-black mt-1">
              {agentsCount}
            </div>
            <span className="text-[10px] text-[#71717A] block mt-1">Micro-worker Nodes</span>
          </div>

          <div className="bg-white border border-[#E5E5E7] p-4 rounded-2xl shadow-xs">
            <div className="text-xs font-bold text-[#A1A1A1] uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-black" />
              <span>Streaming Wires</span>
            </div>
            <div className="text-2xl font-bold text-black mt-1">
              {connectionsCount}
            </div>
            <span className="text-[10px] text-[#71717A] block mt-1">Workflow Bridges</span>
          </div>

          <div className="bg-white border border-[#E5E5E7] p-4 rounded-2xl shadow-xs">
            <div className="text-xs font-bold text-[#A1A1A1] uppercase tracking-wider mb-1 flex items-center gap-1.5">
              <Database className="w-4 h-4 text-black" />
              <span>Workspace Files</span>
            </div>
            <div className="text-2xl font-bold text-black mt-1">
              {filesCount}
            </div>
            <span className="text-[10px] text-[#71717A] block mt-1">Sandbox context size</span>
          </div>
        </div>

        {/* Dynamic API Integrations Live Dashboard Section */}
        <div className="space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-black border-l-2 border-black pl-2 flex items-center gap-2">
            <Key className="w-4 h-4 text-black" />
            <span>Multi-Provider Credentials Live Connection Status</span>
          </h2>
          
          <div key={refreshKey} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. Gemini */}
            <div className="bg-white border border-[#E5E5E7] p-4 rounded-2xl flex flex-col justify-between space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-black flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-neutral-100 rounded text-xs font-mono font-semibold">Gemini API</span>
                  </h4>
                  <span className="text-[10px] text-neutral-400 mt-1 block">Google Generative AI</span>
                </div>
                <ApiTester provider="gemini" apiKey={settings.geminiKey || ""} autoTest={true} />
              </div>
              <div className="flex items-center justify-between bg-[#F9F9FB] px-3 py-2 rounded-xl text-neutral-600 border border-neutral-100 font-mono text-xs">
                <span>Key Obfuscated:</span>
                <span className="text-[#111111] font-semibold">{obfuscateKey(settings.geminiKey)}</span>
              </div>
            </div>

            {/* 2. OpenRouter */}
            <div className="bg-white border border-[#E5E5E7] p-4 rounded-2xl flex flex-col justify-between space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-black flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-neutral-100 rounded text-xs font-mono font-semibold">OpenRouter API</span>
                  </h4>
                  <span className="text-[10px] text-neutral-400 mt-1 block">Full LLM Suite Routing</span>
                </div>
                <ApiTester provider="openrouter" apiKey={settings.openRouterKey || ""} autoTest={true} />
              </div>
              <div className="flex items-center justify-between bg-[#F9F9FB] px-3 py-2 rounded-xl text-neutral-600 border border-neutral-100 font-mono text-xs">
                <span>Key Obfuscated:</span>
                <span className="text-[#111111] font-semibold">{obfuscateKey(settings.openRouterKey)}</span>
              </div>
            </div>

            {/* 3. OpenAI */}
            <div className="bg-white border border-[#E5E5E7] p-4 rounded-2xl flex flex-col justify-between space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-black flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-neutral-100 rounded text-xs font-mono font-semibold">OpenAI API</span>
                  </h4>
                  <span className="text-[10px] text-neutral-400 mt-1 block">GPT-4o, o3-mini backends</span>
                </div>
                <ApiTester provider="openai" apiKey={settings.openaiKey || ""} autoTest={true} />
              </div>
              <div className="flex items-center justify-between bg-[#F9F9FB] px-3 py-2 rounded-xl text-neutral-600 border border-neutral-100 font-mono text-xs">
                <span>Key Obfuscated:</span>
                <span className="text-[#111111] font-semibold">{obfuscateKey(settings.openaiKey)}</span>
              </div>
            </div>

            {/* 4. Anthropic */}
            <div className="bg-white border border-[#E5E5E7] p-4 rounded-2xl flex flex-col justify-between space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-black flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-neutral-100 rounded text-xs font-mono font-semibold">Anthropic Claude</span>
                  </h4>
                  <span className="text-[10px] text-neutral-400 mt-1 block">Claude-3.5 Sonnet pipeline</span>
                </div>
                <ApiTester provider="anthropic" apiKey={settings.anthropicKey || ""} autoTest={true} />
              </div>
              <div className="flex items-center justify-between bg-[#F9F9FB] px-3 py-2 rounded-xl text-neutral-600 border border-neutral-100 font-mono text-xs">
                <span>Key Obfuscated:</span>
                <span className="text-[#111111] font-semibold">{obfuscateKey(settings.anthropicKey)}</span>
              </div>
            </div>

            {/* 5. Groq */}
            <div className="bg-white border border-[#E5E5E7] p-4 rounded-2xl flex flex-col justify-between space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-black flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-neutral-100 rounded text-xs font-mono font-semibold">Groq Speed</span>
                  </h4>
                  <span className="text-[10px] text-neutral-400 mt-1 block">Llama-3 running on LPU</span>
                </div>
                <ApiTester provider="groq" apiKey={settings.groqKey || ""} autoTest={true} />
              </div>
              <div className="flex items-center justify-between bg-[#F9F9FB] px-3 py-2 rounded-xl text-neutral-600 border border-neutral-100 font-mono text-xs">
                <span>Key Obfuscated:</span>
                <span className="text-[#111111] font-semibold">{obfuscateKey(settings.groqKey)}</span>
              </div>
            </div>

            {/* 6. DeepSeek */}
            <div className="bg-white border border-[#E5E5E7] p-4 rounded-2xl flex flex-col justify-between space-y-3 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-black flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-neutral-100 rounded text-xs font-mono font-semibold">DeepSeek Deep</span>
                  </h4>
                  <span className="text-[10px] text-neutral-400 mt-1 block">Reasoning & Coding models</span>
                </div>
                <ApiTester provider="deepseek" apiKey={settings.deepseekKey || ""} autoTest={true} />
              </div>
              <div className="flex items-center justify-between bg-[#F9F9FB] px-3 py-2 rounded-xl text-neutral-600 border border-neutral-100 font-mono text-xs">
                <span>Key Obfuscated:</span>
                <span className="text-[#111111] font-semibold">{obfuscateKey(settings.deepseekKey)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Sandbox Empty Stage Presets Guidance */}
        {agentsCount === 0 && (
          <div className="bg-neutral-50 border border-dashed border-neutral-200 rounded-3xl p-6 text-center space-y-4">
            <div className="w-12 h-12 bg-white flex items-center justify-center rounded-full border border-neutral-200 mx-auto scale-95">
              💡
            </div>
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-black">Need a Preset Objective?</h3>
              <p className="text-xs text-[#71717A] mt-1.5 leading-relaxed max-w-lg mx-auto">
                No active multi-agent swarm is currently running. Enter an objective prompt in the Left Control Sidebar panel, or pick an idea to load:
              </p>
            </div>
            {onApplyPreset && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl mx-auto pt-2">
                {PRESET_SUGGESTIONS.map((preset, i) => (
                  <button
                    key={i}
                    onClick={() => onApplyPreset(preset)}
                    className="p-3 bg-white hover:bg-neutral-50 rounded-xl border border-neutral-200 text-left text-xs text-[#555555] hover:text-black hover:border-black transition-all font-sans cursor-pointer flex items-center gap-2"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span className="truncate">{preset}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
