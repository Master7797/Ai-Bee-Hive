import React, { useState } from "react";
import { SettingsStore } from "../types";
import { loadSettings, saveSettings } from "../lib/keys";
import { Shield, Eye, EyeOff, Save, Key, AlertCircle, Sparkles, Plus, Trash2, Search } from "lucide-react";
import ModelPicker from "./ModelPicker";
import { ApiTester } from "./ApiTester";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: (settings: SettingsStore) => void;
}

export default function SettingsModal({ isOpen, onClose, onSaved }: SettingsModalProps) {
  const [settings, setSettings] = useState<SettingsStore>(() => loadSettings());
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  const [isModelPickerOpen, setIsModelPickerOpen] = useState(false);
  const [modelPickerProviderFilter, setModelPickerProviderFilter] = useState("");
  const [copiedModelMessage, setCopiedModelMessage] = useState<string | null>(null);

  const [syncedModels, setSyncedModels] = useState<any[]>([]);

  React.useEffect(() => {
    try {
      const cached = localStorage.getItem("swarm_fetched_models");
      if (cached) {
        setSyncedModels(JSON.parse(cached));
      }
    } catch (e) {
      console.warn("Could not load cached synced models in SettingsModal:", e);
    }
  }, [isOpen]);

  const handleSearchModelsForProvider = (providerName: string) => {
    let filter = providerName;
    if (providerName === "gemini") filter = "Gemini";
    else if (providerName === "openrouter") filter = "OpenRouter";
    else if (providerName === "openai") filter = "OpenAI";
    else if (providerName === "anthropic") filter = "Anthropic";
    else if (providerName === "groq") filter = "Groq";
    else if (providerName === "deepseek") filter = "DeepSeek";
    else if (providerName === "ollama") filter = "Ollama Cloud";
    
    setModelPickerProviderFilter(filter);
    setIsModelPickerOpen(true);
  };

  const handleSelectModelFromPicker = (modelId: string) => {
    navigator.clipboard.writeText(modelId);
    setSettings((prev) => ({ ...prev, orchestratorModel: modelId }));
    setCopiedModelMessage(`Verified & selected model as Swarm Master: "${modelId}"`);
    setTimeout(() => setCopiedModelMessage(null), 3500);
  };

  // Custom Local Models addition state
  const [newModelName, setNewModelName] = useState("");
  const [newModelEndpoint, setNewModelEndpoint] = useState("http://localhost:11434");
  const [newModelApiKey, setNewModelApiKey] = useState("");

  if (!isOpen) return null;

  const handleSave = () => {
    saveSettings(settings);
    setSaveStatus("Settings saved successfully!");
    if (onSaved) onSaved(settings);
    setTimeout(() => {
      setSaveStatus(null);
      onClose();
    }, 1200);
  };

  const toggleShowKey = (provider: string) => {
    setShowKeys((prev) => ({ ...prev, [provider]: !prev[provider] }));
  };

  const updateSetting = (key: keyof SettingsStore, val: string) => {
    setSettings((prev) => ({ ...prev, [key]: val }));
  };

  const handleAddCustomModel = () => {
    if (!newModelName.trim() || !newModelEndpoint.trim()) return;
    const modelId = `custom-${newModelName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${Date.now()}`;
    const newModel = {
      id: modelId,
      name: newModelName.trim(),
      endpoint: newModelEndpoint.trim(),
      apiKey: newModelApiKey.trim() || undefined,
    };
    setSettings((prev) => ({
      ...prev,
      customLocalModels: [...(prev.customLocalModels || []), newModel],
    }));
    setNewModelName("");
    setNewModelApiKey("");
  };

  const handleDeleteCustomModel = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      customLocalModels: (prev.customLocalModels || []).filter((m) => m.id !== id),
    }));
  };

  return (
    <div id="settings-modal-overlay" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div
        id="settings-modal-card"
        className="w-full max-w-2xl bg-white border border-[#E5E5E7] rounded-3xl overflow-hidden shadow-xl flex flex-col max-h-[90vh] text-[#111111]"
      >
        {/* Header */}
        <div id="settings-modal-header" className="px-6 py-5 bg-black text-white flex items-center justify-between font-sans">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-[#222222] rounded-lg text-white border border-[#333333]">
              <Shield className="w-5 h-5" id="shield-icon" />
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
                Bring Your Own Key <span className="text-[9px] bg-[#333333] text-[#A1A1A1] font-mono px-2.5 py-0.5 rounded-full border border-[#444444]">BYOK</span>
              </h2>
              <p className="text-xs text-[#A1A1A1] mt-0.5 font-sans">Configure your private secure provider credentials</p>
            </div>
          </div>
          <button
            id="close-settings-btn"
            onClick={onClose}
            className="text-[#A1A1A1] hover:text-white p-2 rounded-full cursor-pointer transition-colors"
          >
            &times;
          </button>
        </div>

        {/* Content */}
        <div id="settings-modal-content" className="p-6 overflow-y-auto space-y-6 text-sm">
          {/* Privacy Note */}
          <div id="settings-privacy-note" className="p-4 bg-[#F9F9FB] border border-[#E5E5E7] rounded-2xl flex gap-3 text-xs leading-relaxed">
            <AlertCircle className="w-5 h-5 text-black shrink-0 mt-0.5" id="alert-icon" />
            <div>
              <span className="font-bold text-black font-sans uppercase tracking-wider text-[10px]">Zero-Database Storage Security Policy</span>
              <p className="text-[#71717A] mt-1 font-sans">
                Your keys are stored <span className="text-black font-semibold">locally in your browser</span> (<code className="bg-white border border-[#E5E5E7] px-1 py-0.5 rounded font-mono text-[10px]">localStorage</code>) and are never uploaded to a shared central database. Requests are relayed through our secure CORS <code className="bg-white border border-[#E5E5E7] px-1 py-0.5 rounded font-mono text-[10px]">/api/proxy</code> gateway only to bridge API queries to providers.
              </p>
            </div>
          </div>

          {/* Form */}
          <div id="settings-keys-form" className="space-y-4">
            {/* Chief AI Orchestrator Model Selection */}
            <div id="orchestrator-model-selection" className="space-y-2 bg-[#F9F9FB] border border-[#E5E5E7] p-4 rounded-2xl">
              <label className="text-xs font-bold text-black uppercase tracking-wider flex items-center justify-between font-sans">
                <span className="flex items-center gap-1.5 text-black">
                  <Sparkles className="w-4 h-4 text-black shrink-0 animate-pulse" />
                  Chief AI Orchestrator Model
                </span>
                <span className="text-[9px] bg-black text-white font-mono px-2 py-0.5 rounded-full border border-neutral-700">SWARM MASTER</span>
              </label>
              <p className="text-[11px] text-[#71717A] leading-relaxed font-sans mt-1">
                Select the AI model responsible for breaking down high-level objectives, constructing initial file skeletons, and spacing node topology flow coordinates. High general intelligence models (like Gemini Pro, Claude 3.5 Sonnet, GPT-4o) are highly recommended.
              </p>
              <select
                id="orchestrator-model-dropdown"
                value={settings.orchestratorModel || "gemini-3.5-flash"}
                onChange={(e) => updateSetting("orchestratorModel", e.target.value)}
                className="w-full mt-2 px-3 py-2 bg-white border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs text-black font-semibold rounded-xl outline-none cursor-pointer transition-colors"
              >
                {/* Dynamically loaded synced models if present */}
                {syncedModels.length > 0 ? (
                  <>
                    {["Gemini", "Anthropic", "OpenAI", "DeepSeek", "Groq", "OpenRouter", "Ollama Cloud"].map((prov) => {
                      const provModels = syncedModels.filter(m => m.provider === prov);
                      if (provModels.length === 0) return null;
                      return (
                        <optgroup key={prov} label={`Synced ${prov} Models (${provModels.length})`}>
                          {provModels.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </>
                ) : null}

                <optgroup label="Standard Gemini Models">
                  <option value="gemini-3.5-flash">Google Gemini 3.5 Flash (Default)</option>
                  <option value="gemini-1.5-pro">Google Gemini 1.5 Pro</option>
                  <option value="gemini-2.5-pro">Google Gemini 2.5 Pro</option>
                  <option value="gemini-1.5-flash">Google Gemini 1.5 Flash</option>
                </optgroup>
                <optgroup label="Standard OpenAI & Claude Engine">
                  <option value="gpt-4o">OpenAI GPT-4o</option>
                  <option value="claude-3-5-sonnet">Anthropic Claude 3.5 Sonnet</option>
                  <option value="deepseek-reasoner">DeepSeek R1 (Reasoner)</option>
                </optgroup>
                {/* Custom Local Models options */}
                {settings.customLocalModels && settings.customLocalModels.length > 0 ? (
                  <optgroup label="Custom Local Model Sandbox">
                    {settings.customLocalModels.map((clm) => (
                      <option key={clm.id} value={clm.name}>
                        {clm.name} (Local Host)
                      </option>
                    ))}
                  </optgroup>
                ) : null}
                {!["gemini-3.5-flash", "gemini-1.5-pro", "gemini-2.5-pro", "gemini-1.5-flash", "gpt-4o", "claude-3-5-sonnet", "deepseek-reasoner"].includes(settings.orchestratorModel || "gemini-3.5-flash") &&
                 !settings.customLocalModels?.some(clm => clm.name === settings.orchestratorModel) &&
                 !syncedModels.some(m => m.id === settings.orchestratorModel) && (
                  <optgroup label="Active Selected Model">
                    <option value={settings.orchestratorModel}>{settings.orchestratorModel}</option>
                  </optgroup>
                )}
              </select>
              
              <div className="mt-3">
                <label className="text-[10px] font-bold text-[#71717A] uppercase tracking-wider block mb-1">
                  Orchestrator Model Identifier (Direct Text Input)
                </label>
                <input
                  type="text"
                  value={settings.orchestratorModel || "gemini-3.5-flash"}
                  onChange={(e) => updateSetting("orchestratorModel", e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-mono text-black rounded-xl outline-none transition-colors"
                  placeholder="e.g. llama3.1:8b, llama-3-8b, Custom..."
                />
                <span className="text-[10px] text-neutral-400 mt-1 block">
                  You can type any exact model identifier here, or pick one from the search icon next to each key above.
                </span>
              </div>

              {/* Recommended models interactive list for Orchestrator */}
              <div className="mt-4 pt-3.5 border-t border-[#E5E5E7] space-y-2">
                <span className="text-[10px] font-bold text-[#71717A] uppercase tracking-wider block">
                  Recommended Orchestrator Engines (Click to apply)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash", provider: "Gemini", hasKey: !!settings.geminiKey, details: "Fast & Smart (Default)" },
                    { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", provider: "Gemini", hasKey: !!settings.geminiKey, details: "High-level reasoning" },
                    { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro", provider: "Gemini", hasKey: !!settings.geminiKey, details: "Extremely intelligent" },
                    { id: "gpt-4o", name: "GPT-4o", provider: "OpenAI", hasKey: !!settings.openaiKey, details: "Premium performance" },
                    { id: "gpt-4o-mini", name: "GPT-4o Mini", provider: "OpenAI", hasKey: !!settings.openaiKey, details: "Speed optimized" },
                    { id: "claude-3-5-sonnet", name: "Claude 3.5 Sonnet", provider: "Anthropic", hasKey: !!settings.anthropicKey, details: "Excellent coding logic" },
                    { id: "deepseek-reasoner", name: "DeepSeek R1", provider: "DeepSeek", hasKey: !!settings.deepseekKey, details: "Reasoning & Thinking" },
                    { id: "deepseek-chat", name: "DeepSeek Chat", provider: "DeepSeek", hasKey: !!settings.deepseekKey, details: "Budget friendly" },
                    { id: "llama3-70b", name: "Llama3 70B Local", provider: "Local", hasKey: true, details: "Offline fallback sandbox" },
                  ].map((model) => {
                    const isSelected = settings.orchestratorModel === model.id;
                    const isKeyConfigured = model.provider === "Gemini" || model.provider === "Local" || model.hasKey;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => updateSetting("orchestratorModel", model.id)}
                        className={`text-left p-2.5 rounded-xl border transition-all duration-150 cursor-pointer ${
                          isSelected
                            ? "bg-black border-black text-white shadow-xs"
                            : "bg-white hover:bg-[#F1F1F3] border-[#E5E5E7] text-neutral-800"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className={`text-[8px] uppercase font-bold px-1.5 py-0.2.5 rounded-sm ${
                            isSelected 
                              ? "bg-neutral-800 text-neutral-200" 
                              : "bg-[#F1F1F3] text-neutral-600"
                          }`}>
                            {model.provider}
                          </span>
                          <span className={`h-1.5 w-1.5 rounded-full ${isKeyConfigured ? "bg-emerald-500 animate-pulse" : "bg-neutral-350"}`} title={isKeyConfigured ? "API Key Configured" : "Requires Key setup below"}></span>
                        </div>
                        <div className="text-[11px] font-bold leading-tight mt-1.5 truncate">{model.name}</div>
                        <div className={`text-[8.5px] mt-0.5 truncate ${isSelected ? "text-neutral-400" : "text-[#71717A]"}`}>
                          {model.details}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <h3 className="text-[10px] uppercase font-bold tracking-[0.12em] text-[#A1A1A1] font-sans border-b border-[#E5E5E7] pb-1.5">Provider API Keys</h3>

            {/* Gemini */}
            <div id="field-gemini" className="space-y-1.5 bg-[#FDFDFE] p-3 rounded-2xl border border-[#E5E5E7]/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-semibold text-black flex items-center gap-2 font-sans">
                  <span>Google Gemini API Key</span>
                  <span className="text-[10px] text-[#A1A1A1] font-normal font-sans">(Recommended Default)</span>
                </label>
                <ApiTester provider="gemini" apiKey={settings.geminiKey} autoTest={false} />
              </div>
              <div className="relative flex items-center">
                <Key className="absolute left-3.5 w-4 h-4 text-[#A1A1A1]" />
                <input
                  type={showKeys["gemini"] ? "text" : "password"}
                  value={settings.geminiKey}
                  placeholder="Defaults to server's built-in key if empty"
                  onChange={(e) => updateSetting("geminiKey", e.target.value)}
                  className="w-full pl-10 pr-20 py-2 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-sans text-black rounded-xl outline-none transition-colors"
                />
                <div className="absolute right-3.5 flex items-center gap-1.5 bg-transparent">
                  <button
                    type="button"
                    onClick={() => toggleShowKey("gemini")}
                    className="p-1 hover:bg-black/5 text-[#71717A] hover:text-black rounded-lg cursor-pointer transition-colors"
                    title="Toggle Visibility"
                  >
                    {showKeys["gemini"] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSearchModelsForProvider("gemini")}
                    className="p-1.5 bg-black hover:bg-neutral-800 text-white rounded-lg cursor-pointer transition-all flex items-center justify-center"
                    title="Search & List Live Gemini Models"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* OpenRouter */}
            <div id="field-openrouter" className="space-y-1.5 bg-[#FDFDFE] p-3 rounded-2xl border border-[#E5E5E7]/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-semibold text-black flex items-center gap-2 font-sans">
                  <span>OpenRouter API Key</span>
                  <span className="text-[10px] text-[#A1A1A1] font-normal font-sans">(Access any model)</span>
                </label>
                <ApiTester provider="openrouter" apiKey={settings.openRouterKey} autoTest={false} />
              </div>
              <div className="relative flex items-center">
                <Key className="absolute left-3.5 w-4 h-4 text-[#A1A1A1]" />
                <input
                  type={showKeys["openrouter"] ? "text" : "password"}
                  value={settings.openRouterKey}
                  placeholder="sk-or-..."
                  onChange={(e) => updateSetting("openRouterKey", e.target.value)}
                  className="w-full pl-10 pr-20 py-2 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-sans text-black rounded-xl outline-none transition-colors"
                />
                <div className="absolute right-3.5 flex items-center gap-1.5 bg-transparent">
                  <button
                    type="button"
                    onClick={() => toggleShowKey("openrouter")}
                    className="p-1 hover:bg-black/5 text-[#71717A] hover:text-black rounded-lg cursor-pointer transition-colors"
                    title="Toggle Visibility"
                  >
                    {showKeys["openrouter"] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSearchModelsForProvider("openrouter")}
                    className="p-1.5 bg-black hover:bg-neutral-800 text-white rounded-lg cursor-pointer transition-all flex items-center justify-center"
                    title="Search & List Live OpenRouter Models"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* OpenAI */}
            <div id="field-openai" className="space-y-1.5 bg-[#FDFDFE] p-3 rounded-2xl border border-[#E5E5E7]/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-semibold text-black flex items-center gap-2 font-sans">
                  <span>OpenAI API Key</span>
                  <span className="text-[10px] text-[#A1A1A1] font-normal font-sans">(For GPT models)</span>
                </label>
                <ApiTester provider="openai" apiKey={settings.openaiKey} autoTest={false} />
              </div>
              <div className="relative flex items-center">
                <Key className="absolute left-3.5 w-4 h-4 text-[#A1A1A1]" />
                <input
                  type={showKeys["openai"] ? "text" : "password"}
                  value={settings.openaiKey}
                  placeholder="sk-..."
                  onChange={(e) => updateSetting("openaiKey", e.target.value)}
                  className="w-full pl-10 pr-20 py-2 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-sans text-black rounded-xl outline-none transition-colors"
                />
                <div className="absolute right-3.5 flex items-center gap-1.5 bg-transparent">
                  <button
                    type="button"
                    onClick={() => toggleShowKey("openai")}
                    className="p-1 hover:bg-black/5 text-[#71717A] hover:text-black rounded-lg cursor-pointer transition-colors"
                    title="Toggle Visibility"
                  >
                    {showKeys["openai"] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSearchModelsForProvider("openai")}
                    className="p-1.5 bg-black hover:bg-neutral-800 text-white rounded-lg cursor-pointer transition-all flex items-center justify-center"
                    title="Search & List Live OpenAI Models"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Anthropic */}
            <div id="field-anthropic" className="space-y-1.5 bg-[#FDFDFE] p-3 rounded-2xl border border-[#E5E5E7]/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-semibold text-black flex items-center gap-2 font-sans">
                  <span>Anthropic Claude API Key</span>
                  <span className="text-[10px] text-[#A1A1A1] font-normal font-sans">(For Claude models)</span>
                </label>
                <ApiTester provider="anthropic" apiKey={settings.anthropicKey} autoTest={false} />
              </div>
              <div className="relative flex items-center">
                <Key className="absolute left-3.5 w-4 h-4 text-[#A1A1A1]" />
                <input
                  type={showKeys["anthropic"] ? "text" : "password"}
                  value={settings.anthropicKey}
                  placeholder="sk-ant-..."
                  onChange={(e) => updateSetting("anthropicKey", e.target.value)}
                  className="w-full pl-10 pr-20 py-2 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-sans text-black rounded-xl outline-none transition-colors"
                />
                <div className="absolute right-3.5 flex items-center gap-1.5 bg-transparent">
                  <button
                    type="button"
                    onClick={() => toggleShowKey("anthropic")}
                    className="p-1 hover:bg-black/5 text-[#71717A] hover:text-black rounded-lg cursor-pointer transition-colors"
                    title="Toggle Visibility"
                  >
                    {showKeys["anthropic"] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSearchModelsForProvider("anthropic")}
                    className="p-1.5 bg-black hover:bg-neutral-800 text-white rounded-lg cursor-pointer transition-all flex items-center justify-center"
                    title="Search & List Live Claude Models"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Groq */}
            <div id="field-groq" className="space-y-1.5 bg-[#FDFDFE] p-3 rounded-2xl border border-[#E5E5E7]/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-semibold text-black flex items-center gap-2 font-sans">
                  <span>Groq API Key</span>
                  <span className="text-[10px] text-[#A1A1A1] font-normal font-sans">(Ultra-fast executing Llama)</span>
                </label>
                <ApiTester provider="groq" apiKey={settings.groqKey} autoTest={false} />
              </div>
              <div className="relative flex items-center">
                <Key className="absolute left-3.5 w-4 h-4 text-[#A1A1A1]" />
                <input
                  type={showKeys["groq"] ? "text" : "password"}
                  value={settings.groqKey}
                  placeholder="gsk-..."
                  onChange={(e) => updateSetting("groqKey", e.target.value)}
                  className="w-full pl-10 pr-20 py-2 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-sans text-black rounded-xl outline-none transition-colors"
                />
                <div className="absolute right-3.5 flex items-center gap-1.5 bg-transparent">
                  <button
                    type="button"
                    onClick={() => toggleShowKey("groq")}
                    className="p-1 hover:bg-black/5 text-[#71717A] text-xs hover:text-black rounded-lg cursor-pointer transition-colors"
                    title="Toggle Visibility"
                  >
                    {showKeys["groq"] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSearchModelsForProvider("groq")}
                    className="p-1.5 bg-black hover:bg-neutral-800 text-white rounded-lg cursor-pointer transition-all flex items-center justify-center"
                    title="Search & List Live Groq Models"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* DeepSeek */}
            <div id="field-deepseek" className="space-y-1.5 bg-[#FDFDFE] p-3 rounded-2xl border border-[#E5E5E7]/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-semibold text-black flex items-center gap-2 font-sans">
                  <span>DeepSeek API Key</span>
                  <span className="text-[10px] text-[#A1A1A1] font-normal font-sans">(C-Reasoner R1 / V3)</span>
                </label>
                <ApiTester provider="deepseek" apiKey={settings.deepseekKey} autoTest={false} />
              </div>
              <div className="relative flex items-center">
                <Key className="absolute left-3.5 w-4 h-4 text-[#A1A1A1]" />
                <input
                  type={showKeys["deepseek"] ? "text" : "password"}
                  value={settings.deepseekKey}
                  placeholder="sk-..."
                  onChange={(e) => updateSetting("deepseekKey", e.target.value)}
                  className="w-full pl-10 pr-20 py-2 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-sans text-black rounded-xl outline-none transition-colors"
                />
                <div className="absolute right-3.5 flex items-center gap-1.5 bg-transparent">
                  <button
                    type="button"
                    onClick={() => toggleShowKey("deepseek")}
                    className="p-1 hover:bg-black/5 text-[#71717A] text-xs hover:text-black rounded-lg cursor-pointer transition-colors"
                    title="Toggle Visibility"
                  >
                    {showKeys["deepseek"] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSearchModelsForProvider("deepseek")}
                    className="p-1.5 bg-black hover:bg-neutral-800 text-white rounded-lg cursor-pointer transition-all flex items-center justify-center"
                    title="Search & List Live DeepSeek Models"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Ollama Cloud */}
            <div id="field-ollama" className="space-y-1.5 bg-[#FDFDFE] p-3 rounded-2xl border border-[#E5E5E7]/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <label className="text-xs font-semibold text-black flex items-center gap-2 font-sans">
                  <span>Ollama Cloud API Key</span>
                  <span className="text-[10px] text-[#A1A1A1] font-normal font-sans">(For Ollama Cloud / Llama)</span>
                </label>
                <ApiTester provider="ollama" apiKey={settings.ollamaKey} autoTest={false} />
              </div>
              <div className="relative flex items-center">
                <Key className="absolute left-3.5 w-4 h-4 text-[#A1A1A1]" />
                <input
                  type={showKeys["ollama"] ? "text" : "password"}
                  value={settings.ollamaKey}
                  placeholder="Enter Ollama Cloud credentials / API key"
                  onChange={(e) => updateSetting("ollamaKey", e.target.value)}
                  className="w-full pl-10 pr-20 py-2 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-sans text-black rounded-xl outline-none transition-colors"
                />
                <div className="absolute right-3.5 flex items-center gap-1.5 bg-transparent">
                  <button
                    type="button"
                    onClick={() => toggleShowKey("ollama")}
                    className="p-1 hover:bg-black/5 text-[#71717A] text-xs hover:text-black rounded-lg cursor-pointer transition-colors"
                    title="Toggle Visibility"
                  >
                    {showKeys["ollama"] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSearchModelsForProvider("ollama")}
                    className="p-1.5 bg-black hover:bg-neutral-800 text-white rounded-lg cursor-pointer transition-all flex items-center justify-center"
                    title="Search & List Live Ollama Cloud Models"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Custom Local Models Configuration Section */}
            <div className="pt-6 border-t border-[#E5E5E7] space-y-4">
              <h3 className="text-[10px] uppercase font-bold tracking-[0.12em] text-[#A1A1A1] font-sans flex items-center gap-2">
                <span>Custom Local Models</span>
                <span className="text-[9px] bg-black text-white px-2 py-0.5 rounded-full font-bold">Local Host</span>
              </h3>
              
              <p className="text-xs text-[#71717A] leading-relaxed">
                Connect your workspace directly to LLMs running on your local machine (e.g. Ollama, LM Studio, Jan, or LocalAI). Ensure your local server is active and CORS is configured.
              </p>

              {/* List of currently added models */}
              {settings.customLocalModels && settings.customLocalModels.length > 0 ? (
                <div className="space-y-2 border border-[#E5E5E7] p-3 rounded-2xl bg-[#F9F9FB]">
                  {settings.customLocalModels.map((m) => (
                    <div key={m.id} className="flex items-center justify-between text-xs bg-white border border-[#E5E5E7] p-2.5 rounded-xl">
                      <div className="space-y-0.5 max-w-[80%]">
                        <div className="font-bold text-black flex items-center gap-2">
                          <span className="px-2 py-0.5 bg-black/10 rounded font-mono text-[10px]">{m.name}</span>
                          {m.apiKey ? <span className="text-[9px] bg-green-100 text-green-700 px-1.5 py-0.2 rounded font-sans">Keys On</span> : null}
                        </div>
                        <div className="text-[11px] text-[#71717A] truncate font-mono">{m.endpoint}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomModel(m.id)}
                        className="p-1.5 border border-red-200 hover:bg-red-50 text-red-600 hover:text-red-700 rounded-lg cursor-pointer transition-colors"
                        title="Delete custom model configuration"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-center border border-dashed border-[#E5E5E7] py-6 px-4 rounded-2xl text-[#71717A]">
                  No custom local models configured yet. Add one below to use it.
                </div>
              )}

              {/* Form to add a new model */}
              <div className="bg-[#F9F9FB] border border-[#E5E5E7] p-4 rounded-2xl space-y-3">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-black">Add New Local Model Setup</h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#71717A] uppercase font-semibold">Model ID Name (e.g. llama3)</label>
                    <input
                      type="text"
                      value={newModelName}
                      onChange={(e) => setNewModelName(e.target.value)}
                      placeholder="llama3, gemma2:2b, etc."
                      className="w-full px-3 py-2 bg-white border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-mono text-black rounded-xl outline-none transition-colors"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-[#71717A] uppercase font-semibold">Base URL Endpoint</label>
                    <input
                      type="text"
                      value={newModelEndpoint}
                      onChange={(e) => setNewModelEndpoint(e.target.value)}
                      placeholder="http://localhost:11434"
                      className="w-full px-3 py-2 bg-white border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-mono text-black rounded-xl outline-none transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-[#71717A] uppercase font-semibold">API Key / Auth Header Token (optional)</label>
                  <input
                    type="password"
                    value={newModelApiKey}
                    onChange={(e) => setNewModelApiKey(e.target.value)}
                    placeholder="Provide if your local endpoint requires bearer authentication"
                    className="w-full px-3 py-2 bg-white border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-sans text-black rounded-xl outline-none transition-colors"
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleAddCustomModel}
                    disabled={!newModelName.trim() || !newModelEndpoint.trim()}
                    className="px-4 py-2 bg-black hover:bg-[#222222] disabled:bg-opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-xl cursor-pointer transition-colors flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Local Model Setup</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div id="settings-modal-footer" className="p-5 border-t border-[#E5E5E7] bg-[#F9F9FB] flex items-center justify-between">
          <div className="flex items-center text-xs text-[#71717A] gap-1.5 font-sans">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Encrypted local runtime storage active.</span>
          </div>
          <div className="flex space-x-3">
            <button
              id="cancel-settings-btn"
              onClick={onClose}
              className="px-4 py-2 bg-white border border-[#E5E5E7] hover:bg-[#F9F9FB] text-[#71717A] hover:text-black rounded-lg text-sm transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="save-settings-btn"
              onClick={handleSave}
              className="px-5 py-2 bg-black hover:bg-[#222222] text-white font-semibold rounded-lg text-sm cursor-pointer flex items-center space-x-2 shadow-sm transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{saveStatus ? "Saving..." : "Save Settings"}</span>
            </button>
          </div>
        </div>
      </div>

      {copiedModelMessage && (
        <div id="settings-copied-toast" className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 bg-black text-white text-xs font-semibold rounded-2xl border border-neutral-800 shadow-2xl flex items-center gap-2.5 animate-bounce">
          <Sparkles className="w-4 h-4 text-amber-300 animate-pulse shrink-0" />
          <span>{copiedModelMessage}</span>
        </div>
      )}

      {/* Embedded Model Picker for BYOK live search */}
      <ModelPicker
        isOpen={isModelPickerOpen}
        onClose={() => setIsModelPickerOpen(false)}
        onSelectModel={handleSelectModelFromPicker}
        selectedModel={settings.orchestratorModel || "gemini-3.5-flash"}
        initialProviderFilter={modelPickerProviderFilter}
        currentSettings={settings}
      />
    </div>
  );
}
