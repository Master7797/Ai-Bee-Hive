import React, { useState } from "react";
import { BudgetSettings, Agent, Connection, WorkspaceFile, ExecutionLog } from "../types";
import {
  Sparkles,
  Play,
  Pause,
  ChevronRight,
  Shield,
  Clock,
  Coins,
  Cpu,
  HelpCircle,
  FileCheck,
  Settings,
  CircleStop,
  Zap,
  Download,
  Upload,
  PanelLeftClose,
  AlertCircle,
} from "lucide-react";

import { getModelProviderInfo } from "../App";

interface SidebarMainProps {
  onOrchestrate: (prompt: string) => Promise<void>;
  isOrchestrating: boolean;
  onRunAll: () => void;
  onStep: () => void;
  onStop: () => void;
  onReset: () => void;
  executionStatus: "idle" | "running" | "paused" | "completed" | "failed";
  budget: BudgetSettings;
  onChangeBudget: (settings: Partial<BudgetSettings>) => void;
  onOpenSettings: () => void;
  topology: string;
  workflowNotes: string;
  hasKeysConfigured: boolean;
  hasWorkspace: boolean;
  orchestrationModelName?: string;
  agents?: Agent[];
  connections?: Connection[];
  files?: WorkspaceFile[];
  logs?: ExecutionLog[];
  onToggleSidebar?: () => void;
  onImportWorkflow?: (importedData: any) => boolean;
}

const PRESET_IDEAS = [
  "Build a habit tracker mobile app specifications and developers list.",
  "Research EV market trends in EU and create a structured research report.",
  "Outline and write a 3-chapter Sci-Fi saga about autonomous space bees.",
  "Conduct competitor analysis for a new AI writing assistant product launch.",
];

export default function SidebarMain({
  onOrchestrate,
  isOrchestrating,
  onRunAll,
  onStep,
  onStop,
  onReset,
  executionStatus,
  budget,
  onChangeBudget,
  onOpenSettings,
  topology,
  workflowNotes,
  hasKeysConfigured,
  hasWorkspace,
  orchestrationModelName = "gemini-3.5-flash",
  agents = [],
  connections = [],
  files = [],
  logs = [],
  onToggleSidebar,
  onImportWorkflow,
}: SidebarMainProps) {
  const [prompt, setPrompt] = useState("");
  const [showPresetHelp, setShowPresetHelp] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (onImportWorkflow) {
          onImportWorkflow(json);
        }
      } catch (err: any) {
        console.error(err);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isOrchestrating) return;
    onOrchestrate(prompt);
  };

  const handleApplyPreset = (preset: string) => {
    setPrompt(preset);
    setShowPresetHelp(false);
  };

  const handleExport = () => {
    if (!agents || agents.length === 0) return;
    
    const workflowData = {
      exportedAt: new Date().toISOString(),
      topology: topology || "Custom",
      workflowNotes: workflowNotes || "",
      orchestrationModel: orchestrationModelName,
      budget: {
        maxCost: budget.maxCost,
        maxTokens: budget.maxTokens,
        maxRuntime: budget.maxRuntime,
      },
      agents: agents.map((a) => ({
        id: a.id,
        name: a.name,
        role: a.role,
        objective: a.objective,
        model: a.model,
        systemInstruction: a.systemInstruction,
        tools: a.tools,
        x: a.x,
        y: a.y,
        status: a.status,
        output: a.output,
        error: a.error,
        history: a.history,
      })),
      connections: connections || [],
      files: files || [],
      logs: logs || [],
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(workflowData, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    
    const dateStr = new Date().toISOString().split("T")[0];
    const fileName = `swarm-workflow-${(topology || "custom").toLowerCase().replace(/\s+/g, "-")}-${dateStr}.json`;
    downloadAnchor.setAttribute("download", fileName);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div
      id="sidebar-main"
      className="w-80 border-r border-[#E5E5E7] bg-white flex flex-col h-full overflow-hidden shrink-0 select-none text-[#111111]"
    >
      {/* Brand Header */}
      <div id="sidebar-brand-header" className="p-6 border-b border-[#E5E5E7] bg-[#F9F9FB] flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded bg-black flex items-center justify-center text-white font-semibold text-sm">
            🐝
          </div>
          <div>
            <h1 className="text-sm font-sans font-bold text-black tracking-tight uppercase">AI Bee Hive</h1>
            <p className="text-[10px] text-[#71717A] tracking-wider font-mono">Multi-Agent Assembly</p>
          </div>
        </div>
        <div className="flex items-center space-x-1.5">
          <button
            onClick={onOpenSettings}
            title="BYOK Credentials"
            className={`p-2 rounded-lg cursor-pointer transition-all ${
              hasKeysConfigured
                ? "bg-[#F1F1F3] text-black border border-[#E5E5E7]"
                : "bg-[#F9F9FB] hover:bg-[#E5E5E7] text-[#71717A] hover:text-black border border-[#E5E5E7]"
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>
          
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              title="Collapse Sidebar"
              className="p-2 bg-[#F9F9FB] hover:bg-[#E5E5E7] text-[#71717A] hover:text-black border border-[#E5E5E7] rounded-lg cursor-pointer transition-all flex items-center justify-center"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Form Fields / Configuration Container */}
      <div id="sidebar-scroll-container" className="flex-1 overflow-y-auto p-6 space-y-6">
        {!hasKeysConfigured && (
          <div id="missing-keys-banner" className="mb-2 p-3.5 bg-[#FFFbeb] border border-[#Fde68a] rounded-xl flex items-start gap-2.5 text-[#92400e]">
            <AlertCircle className="w-5 h-5 text-[#d97706] shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-semibold text-[#78350f] mb-0.5 font-sans">Missing BYOK Key</p>
              <p className="text-[#92400e] leading-relaxed mb-1.5 font-sans">
                You haven't configured any API keys yet. Please provide your Google Gemini API Key (or other models) so your multi-agent swarm can decompose and run!
              </p>
              <button
                type="button"
                onClick={onOpenSettings}
                className="px-2.5 py-1 bg-[#d97706] hover:bg-[#b45309] text-white rounded-lg text-[10px] font-semibold tracking-wide transition-all uppercase cursor-pointer"
              >
                Configure Keys Now
              </button>
            </div>
          </div>
        )}

        {/* Core Objective Input */}
        <form onSubmit={handleSubmit} className="space-y-2.5" id="orchestrate-form">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-semibold tracking-[0.15em] text-[#A1A1A1] uppercase font-sans">
              Platform Objective
            </label>
            <button
              type="button"
              onClick={() => setShowPresetHelp(!showPresetHelp)}
              className="text-[10px] text-black font-medium hover:underline cursor-pointer flex items-center gap-1 font-sans"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Presets</span>
            </button>
          </div>

          {showPresetHelp && (
            <div className="bg-[#F9F9FB] border border-[#E5E5E7] rounded-xl p-3 space-y-2 text-xs">
              <span className="font-semibold text-black block">Workflow Presets:</span>
              <div className="space-y-1.5 max-h-[160px] overflow-y-auto font-sans">
                {PRESET_IDEAS.map((preset, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="w-full text-left p-2.5 bg-white hover:bg-[#F1F1F3] rounded-lg border border-[#E5E5E7] text-[11px] text-[#71717A] hover:text-black transition-colors"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="relative">
            <textarea
              id="objective-prompt-input"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., Draft an EV market research report and outline EU trends..."
              rows={4}
              className="w-full p-3.5 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#111111] focus:border-[#111111] text-xs text-[#111111] rounded-xl outline-none resize-none transition-colors pr-10 leading-relaxed font-sans"
            />
            {prompt.trim() && (
              <button
                type="submit"
                disabled={isOrchestrating}
                className="absolute bottom-3.5 right-3.5 p-2 bg-black hover:bg-[#222222] text-white disabled:bg-[#F1F1F3] disabled:text-[#A1A1A1] rounded-lg transition-all cursor-pointer flex items-center justify-center h-8 w-8 shadow-sm"
                title="Orchestrate Workforce"
              >
                <Sparkles className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isOrchestrating || !prompt.trim()}
            className="w-full py-2.5 bg-black hover:bg-[#222222] text-white disabled:bg-[#F1F1F3] disabled:text-[#A1A1A1] rounded-xl text-xs font-semibold shadow-sm transition-all duration-200 flex items-center justify-center gap-1.5 cursor-pointer h-10 mt-1"
          >
            {isOrchestrating ? (
              <>
                <span className="inline-block animate-spin rounded-full h-3.5 w-3.5 border border-white border-t-transparent mr-1" />
                <span>Decomposing session...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Decompose Goal & Start Session</span>
              </>
            )}
          </button>
        </form>

        {/* Execution Block status */}
        {hasWorkspace && (
          <div 
            id="execution-controls-block" 
            className={`space-y-3.5 rounded-xl p-4 transition-all duration-500 border ${
              executionStatus === "running"
                ? "bg-emerald-50/20 border-emerald-500/80 shadow-[0_0_15px_rgba(16,185,129,0.15)] ring-2 ring-emerald-500/10"
                : "bg-[#F9F9FB] border-[#E5E5E7]"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold tracking-wider text-[#71717A] flex items-center gap-1.5 font-sans">
                {executionStatus === "running" && (
                  <span className="relative flex h-1.5 w-1.5 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
                  </span>
                )}
                <span>EXECUTION LINE</span>
              </span>
              <span
                className={`text-[9px] font-mono px-2.5 py-0.5 rounded-full border uppercase tracking-wider font-bold transition-all duration-300 ${
                  executionStatus === "running"
                    ? "bg-emerald-500 text-white border-emerald-600 shadow-sm animate-pulse"
                    : executionStatus === "paused"
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : executionStatus === "completed"
                    ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                    : "text-[#71717A] bg-[#F1F1F3] border-[#E5E5E7]"
                }`}
              >
                ● {executionStatus}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                id="btn-run-all"
                onClick={onRunAll}
                disabled={executionStatus === "running" || isOrchestrating}
                className="py-2 bg-black hover:bg-neutral-800 disabled:bg-neutral-100 text-white disabled:text-neutral-400 rounded-lg font-sans text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer h-9"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Run</span>
              </button>

              <button
                id="btn-step"
                onClick={onStep}
                disabled={executionStatus === "running" || isOrchestrating}
                className="py-2 bg-white hover:bg-neutral-50 disabled:bg-neutral-100 text-black disabled:text-neutral-400 border border-neutral-200 rounded-lg font-sans text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer h-9"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                <span>Step</span>
              </button>

              <button
                id="btn-pause"
                onClick={onStop}
                disabled={executionStatus !== "running"}
                className="py-2 bg-white hover:bg-neutral-50 disabled:bg-neutral-100 text-black disabled:text-neutral-400 border border-neutral-200 rounded-lg font-sans text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer h-9"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>Pause</span>
              </button>

              <button
                id="btn-stop-reset"
                onClick={onReset}
                disabled={executionStatus === "idle" && !isOrchestrating}
                className="py-2 bg-red-50 hover:bg-red-100 disabled:bg-neutral-100 border border-red-200 disabled:border-transparent text-red-600 disabled:text-neutral-400 rounded-lg font-sans text-xs font-semibold transition-colors flex items-center justify-center gap-1 cursor-pointer h-9"
                title="Stop execution and reset agents to clean state"
              >
                <CircleStop className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            </div>

            <div className="border-t border-[#E5E5E7] pt-3 mt-1.5 grid grid-cols-2 gap-2">
              <button
                id="btn-export-workflow"
                onClick={handleExport}
                type="button"
                className="py-2 bg-white hover:bg-[#F1F1F3] border border-[#E5E5E7] text-[#111111] hover:text-black rounded-lg font-sans text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer h-9 shadow-sm"
                title="Export current agents, connections, and file states to a downloadable JSON file"
              >
                <Download className="w-3.5 h-3.5 text-[#71717A]" />
                <span>Export JSON</span>
              </button>
              <button
                id="btn-import-workflow-active"
                onClick={triggerFileInput}
                type="button"
                className="py-2 bg-white hover:bg-[#F1F1F3] border border-[#E5E5E7] text-[#111111] hover:text-black rounded-lg font-sans text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer h-9 shadow-sm"
                title="Import and reload agents, connections, and file states from a JSON file"
              >
                <Upload className="w-3.5 h-3.5 text-[#71717A]" />
                <span>Import JSON</span>
              </button>
            </div>
          </div>
        )}

        {/* Selected Topology Status */}
        {hasWorkspace && (
          <div id="topology-info-block" className="space-y-2 bg-white border border-[#E5E5E7] rounded-xl p-4">
            <div className="flex items-center space-x-2 text-black border-b border-[#F1F1F3] pb-2 mb-2">
              <Cpu className="w-3.5 h-3.5 text-black" />
              <span className="text-[10px] font-sans font-bold tracking-widest uppercase">Topology: {topology || "Custom"}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-[#71717A] font-sans">
              {workflowNotes || "Arrange agents in custom execution sequence configurations."}
            </p>
          </div>
        )}

        {/* Budget Management Options */}
        <div id="budget-settings-block" className="space-y-3.5">
          <div className="flex items-center space-x-2 text-[#71717A]">
            <Coins className="w-3.5 h-3.5 text-black" />
            <h3 className="text-[10px] font-bold tracking-[0.2em] text-[#A1A1A1] uppercase font-sans">FINANCIAL LIMITS</h3>
          </div>

          <div className="space-y-4 bg-[#F9F9FB] border border-[#E5E5E7] rounded-xl p-4">
            {/* Tokens Used Summary */}
            <div className="space-y-1.5 p-2.5 bg-white rounded-lg border border-[#E5E5E7] shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-[#71717A] flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  Tokens Used
                </span>
                <span className="text-black font-bold">{(budget.currentTokens || 0).toLocaleString()}</span>
              </div>
              <div className="w-full bg-[#E5E5E7] h-1.5 rounded-full overflow-hidden">
                <div 
                  className="bg-black h-full transition-all duration-300 rounded-full"
                  style={{ width: `${Math.min(100, ((budget.currentTokens || 0) / budget.maxTokens) * 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-[#71717A]">
                <span>Allocated: {((budget.maxTokens || 100000) / 1000).toFixed(0)}k</span>
                <span>{(((budget.currentTokens || 0) / budget.maxTokens) * 100).toFixed(1)}%</span>
              </div>
            </div>

            {/* Max Tokens limit */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-[#71717A]">Token Limit</span>
                <span className="text-black font-semibold">{(budget.maxTokens / 1000).toFixed(0)}k</span>
              </div>
              <input
                type="range"
                min={10000}
                max={500000}
                step={10000}
                value={budget.maxTokens}
                onChange={(e) => onChangeBudget({ maxTokens: parseInt(e.target.value) })}
                className="w-full accent-black bg-[#E5E5E7] h-1 rounded-lg appearance-none cursor-pointer"
              />
            </div>

            {/* Max Runtime limit */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-[#71717A]">Max Runtime</span>
                <span className="text-black font-semibold">{budget.maxRuntime}s</span>
              </div>
              <input
                type="range"
                min={30}
                max={600}
                step={30}
                value={budget.maxRuntime}
                onChange={(e) => onChangeBudget({ maxRuntime: parseInt(e.target.value) })}
                className="w-full accent-black bg-[#E5E5E7] h-1 rounded-lg appearance-none cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Explaining Multi Agent System */}
        {!hasWorkspace && (
          <div className="space-y-4">
            <div className="p-4 bg-white border border-[#E5E5E7] rounded-xl text-center space-y-2.5">
              <span className="text-[11px] font-bold text-black uppercase block tracking-wider">Load Saved Setup</span>
              <p className="text-[10px] text-[#71717A] leading-relaxed font-sans">
                Have a previously saved workflow configuration? Load your setup instantly.
              </p>
              <button
                type="button"
                onClick={triggerFileInput}
                className="w-full py-2 bg-neutral-900 hover:bg-black text-white rounded-lg font-sans text-xs font-semibold tracking-wide transition-all flex items-center justify-center gap-1.5 cursor-pointer h-9 shadow-sm"
                title="Upload and reload setup JSON"
              >
                <Upload className="w-3.5 h-3.5 text-white/90" />
                <span>Import Workflow JSON</span>
              </button>
            </div>

            <div className="p-4 bg-white border border-dashed border-[#E5E5E7] rounded-xl text-center space-y-2">
              <span className="text-[11px] font-bold text-black uppercase block tracking-wider">How to start</span>
              <p className="text-[11px] text-[#71717A] leading-relaxed font-sans">
                Enter or select an objective. The Chief Orchestrator AI will break it down into an specialized assembly of cooperative AI Workers, initial file skeletons, and strategic connections.
              </p>
              {(() => {
                const info = getModelProviderInfo(orchestrationModelName);
                return (
                  <div className="pt-1.5 border-t border-[#F1F1F3] mt-2 flex flex-col items-center gap-1">
                    <span className="text-[9px] font-semibold text-neutral-400 uppercase tracking-widest font-mono">Active Swarm Master</span>
                    <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[9px] font-sans font-bold uppercase tracking-wide rounded-full border ${info.badgeClass}`}>
                      <span>{info.icon}</span>
                      <span>{info.provider} ({orchestrationModelName})</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        )}
      </div>

      {/* Footer metadata details */}
      <div id="sidebar-footer" className="p-4 border-t border-[#E5E5E7] bg-[#F9F9FB] flex items-center justify-between text-[10px] text-[#A1A1A1] font-mono">
        <span>AI BEE HIVE v1.0.0</span>
        <span className="flex items-center gap-1 text-black font-semibold">
          <Zap className="w-3 h-3" />
          <span>Autonomous Sandbox</span>
        </span>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        style={{ display: "none" }}
        accept=".json"
      />
    </div>
  );
}
