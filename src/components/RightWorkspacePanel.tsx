import React, { useState, useMemo, useEffect } from "react";
import { WorkspaceFile, ExecutionLog, MemoryState, BudgetSettings, Agent } from "../types";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
} from "recharts";
import {
  FileText,
  Brain,
  Terminal,
  Save,
  Trash,
  Plus,
  Coins,
  Cpu,
  Clock,
  Database,
  History,
  CornerDownRight,
  X,
  AlertTriangle,
  Edit3,
  Eye,
  Activity,
} from "lucide-react";

function WorkerProgressRow({ agent }: { agent: Agent; key?: string }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (agent.status === "idle") {
      setProgress(0);
    } else if (agent.status === "completed") {
      setProgress(100);
    } else if (agent.status === "failed") {
      setProgress((prev) => (prev > 0 ? prev : 65));
    } else if (agent.status === "running") {
      setProgress((prev) => (prev > 0 && prev < 95 ? prev : 10));
      const interval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 95) return prev;
          const diff = 95 - prev;
          const increment = Math.max(0.4, diff * 0.05 + Math.random() * 0.4);
          return Math.min(95, prev + increment);
        });
      }, 150);
      return () => clearInterval(interval);
    }
  }, [agent.status]);

  let barColor = "bg-neutral-200";
  let textColor = "text-neutral-500";
  let glowStyle = "";

  if (agent.status === "running") {
    barColor = "bg-gradient-to-r from-emerald-500 to-teal-400 animate-pulse";
    textColor = "text-emerald-600 font-bold animate-pulse";
    glowStyle = "shadow-[0_0_12px_rgba(16,185,129,0.12)] ring-1 ring-emerald-500/20 bg-emerald-50/5";
  } else if (agent.status === "completed") {
    barColor = "bg-emerald-500";
    textColor = "text-emerald-600 font-bold";
  } else if (agent.status === "failed") {
    barColor = "bg-rose-500";
    textColor = "text-rose-600 font-bold";
  } else if (agent.status === "paused") {
    barColor = "bg-amber-500";
    textColor = "text-amber-600 font-bold";
  }

  return (
    <div className={`p-3 bg-white border border-[#E5E5E7] rounded-xl flex flex-col gap-2 transition-all duration-300 ${glowStyle}`}>
      <div className="flex items-center justify-between text-[11px] font-sans">
        <div className="flex items-center gap-1.5 truncate max-w-[70%]">
          <span className="relative flex h-2 w-2 shrink-0">
            {agent.status === "running" && (
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            )}
            <span className={`relative inline-flex rounded-full h-2 w-2 ${
              agent.status === "running" ? "bg-emerald-500" :
              agent.status === "completed" ? "bg-emerald-500" :
              agent.status === "failed" ? "bg-rose-500" :
              agent.status === "paused" ? "bg-amber-500" : "bg-neutral-300"
            }`} />
          </span>
          <span className="font-bold text-neutral-800 truncate" title={agent.name}>{agent.name}</span>
          <span className="text-[9px] text-[#71717A] bg-[#F1F1F3] px-1.5 py-0.5 rounded font-mono truncate max-w-[90px]" title={agent.model}>
            {agent.model.split("/").pop()}
          </span>
        </div>
        <span className={`text-[9.5px] uppercase font-mono tracking-wider font-bold ${textColor}`}>
          {agent.status === "running" ? "Active" : agent.status}
        </span>
      </div>

      <div className="flex flex-col gap-1">
        <div className="w-full bg-neutral-100 h-1.5 rounded-full overflow-hidden border border-neutral-200/40 relative">
          <div 
            className={`h-full ${barColor} rounded-full transition-all duration-300 ease-out`}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[9px] font-mono text-neutral-400">
          <span className="truncate max-w-[80%] italic">
            {agent.status === "running" ? "Synthesizing output logs..." : agent.status === "completed" ? "Context block compiled successfully" : "Awaiting scheduler sequence..."}
          </span>
          <span className="font-bold text-neutral-600">{Math.round(progress)}%</span>
        </div>
      </div>
    </div>
  );
}

interface RightWorkspacePanelProps {
  files: WorkspaceFile[];
  logs: ExecutionLog[];
  memory: MemoryState;
  budget: BudgetSettings;
  agents: Agent[];
  onUpdateFile: (fileName: string, content: string) => void;
  onAddFile: (fileName: string, content: string) => void;
  onDeleteFile: (fileName: string) => void;
  onClearLogs?: () => void;
}

type TabType = "workspace" | "memory" | "logs";

export default function RightWorkspacePanel({
  files,
  logs,
  memory,
  budget,
  agents,
  onUpdateFile,
  onAddFile,
  onDeleteFile,
  onClearLogs,
}: RightWorkspacePanelProps) {
  const [activeTab, setActiveTab] = useState<TabType>("workspace");
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [fileEditBuffer, setFileEditBuffer] = useState("");

  const [newFileName, setNewFileName] = useState("");
  const [showAddFileForm, setShowAddFileForm] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<"edit" | "preview">("edit");
  const [errorDetailsLog, setErrorDetailsLog] = useState<ExecutionLog | null>(null);

  // Retrieve selected file
  const activeFile = files.find((f) => f.name === selectedFileName);

  // Accumulate token usage data per agent node from logs
  const tokenUsageData = useMemo(() => {
    const dataMap: Record<string, number> = {};

    // First, populate all present agents in swarm so key is available with zero
    if (agents && agents.length > 0) {
      agents.forEach((a) => {
        dataMap[a.name] = 0;
      });
    }

    // Now scan actual logs to accumulate genuine usage metrics
    logs.forEach((log) => {
      if (log.agentName && log.tokensEstimated) {
        dataMap[log.agentName] = (dataMap[log.agentName] || 0) + log.tokensEstimated;
      }
    });

    return Object.entries(dataMap).map(([name, tokens]) => ({
      name,
      tokens,
    }));
  }, [agents, logs]);

  // Accumulate token consumption over time dynamically based on log progression and construct moving average trendline
  const tokenConsumptionData = useMemo(() => {
    // We reverse the logs to reconstruct the timeline chronological order
    const chronologicalLogs = [...logs].reverse();
    const data: Array<{ step: string; tokens: number; agent?: string; trendline?: number }> = [];

    // T0: Starting state
    let accumulated = 1000;
    data.push({
      step: "Start",
      tokens: accumulated,
      agent: "System Init",
    });

    let stepIndex = 1;
    chronologicalLogs.forEach((log) => {
      if (log.tokensEstimated && log.tokensEstimated > 0) {
        accumulated += log.tokensEstimated;
        data.push({
          step: log.timestamp || `Step ${stepIndex}`,
          tokens: accumulated,
          agent: log.agentName || "System",
        });
        stepIndex++;
      }
    });

    // If accumulated does not match budget.currentTokens, make sure we add the current state at the end
    if (budget.currentTokens > accumulated) {
      data.push({
        step: "Current",
        tokens: budget.currentTokens,
        agent: "Running State",
      });
    }

    // 3-point moving average to represent consumption trend/velocity smoothly
    const windowSize = 3;
    const computedData = data.map((item, idx) => {
      const startIdx = Math.max(0, idx - windowSize + 1);
      const slice = data.slice(startIdx, idx + 1);
      const sum = slice.reduce((acc, curr) => acc + curr.tokens, 0);
      const avg = Math.round(sum / slice.length);
      return {
        ...item,
        trendline: avg,
      };
    });

    return computedData;
  }, [logs, budget.currentTokens]);

  const handleSelectFile = (name: string) => {
    setSelectedFileName(name);
    const file = files.find((f) => f.name === name);
    if (file) {
      setFileEditBuffer(file.content);
    }
  };

  const handleSaveFile = () => {
    if (selectedFileName) {
      onUpdateFile(selectedFileName, fileEditBuffer);
    }
  };

  const handleCreateFileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    const formattedName = newFileName.startsWith("workspace/") ? newFileName.trim() : `workspace/${newFileName.trim()}`;
    onAddFile(formattedName, "");
    setNewFileName("");
    setShowAddFileForm(false);
    setSelectedFileName(formattedName);
    setFileEditBuffer("");
  };

  const renderSimpleMarkdown = (text: string) => {
    if (!text || !text.trim()) {
      return (
        <div className="text-center py-6 text-neutral-400 italic font-sans text-xs">
          This file is empty. Use Sandbox Editor to add content or run a swarm generation task.
        </div>
      );
    }

    const lines = text.split("\n");
    let insideCodeBlock = false;
    let codeBlockLines: string[] = [];
    let codeLang = "";
    const elements: React.ReactNode[] = [];

    lines.forEach((line, idx) => {
      const trimmedLine = line.trim();

      // Code Block Detection
      if (line.startsWith("```")) {
        if (insideCodeBlock) {
          insideCodeBlock = false;
          const codeText = codeBlockLines.join("\n");
          const currentLang = codeLang;
          elements.push(
            <div key={`code-${idx}`} className="bg-neutral-900 border border-neutral-800 rounded-xl p-3.5 my-2.5 overflow-x-auto select-text font-mono text-[10px] text-zinc-300">
              <div className="flex justify-between items-center text-[8px] uppercase tracking-wider text-neutral-500 font-bold border-b border-neutral-800 pb-1.5 mb-2 font-sans select-none overflow-hidden">
                <span>{currentLang || "code"}</span>
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(codeText)}
                  className="hover:underline hover:text-white cursor-pointer"
                >
                  Copy
                </button>
              </div>
              <pre className="whitespace-pre overflow-x-auto font-mono">{codeText}</pre>
            </div>
          );
          codeBlockLines = [];
        } else {
          insideCodeBlock = true;
          codeLang = line.replace("```", "").trim();
        }
        return;
      }

      if (insideCodeBlock) {
        codeBlockLines.push(line);
        return;
      }

      // Headings
      if (trimmedLine.startsWith("# ")) {
        elements.push(
          <h1 key={`h1-${idx}`} className="text-sm font-extrabold text-neutral-950 pt-3 border-b border-[#F1F1F3] pb-1 font-sans">
            {trimmedLine.substring(2)}
          </h1>
        );
        return;
      }
      if (trimmedLine.startsWith("## ")) {
        elements.push(
          <h2 key={`h2-${idx}`} className="text-xs font-bold text-neutral-900 pt-2 border-b border-[#F1F1F3]/50 pb-0.5 font-sans">
            {trimmedLine.substring(3)}
          </h2>
        );
        return;
      }
      if (trimmedLine.startsWith("### ")) {
        elements.push(
          <h3 key={`h3-${idx}`} className="text-[11px] font-bold text-neutral-800 pt-1 font-sans">
            {trimmedLine.substring(4)}
          </h3>
        );
        return;
      }

      // Separators
      if (trimmedLine === "---" || trimmedLine === "***") {
        elements.push(<hr key={`hr-${idx}`} className="border-t border-[#E5E5E7] my-3.5" />);
        return;
      }

      // Bullet Lists
      if (trimmedLine.startsWith("- ") || trimmedLine.startsWith("* ")) {
        elements.push(
          <div key={`li-${idx}`} className="flex gap-2 pl-2">
            <span className="text-neutral-400 select-none">•</span>
            <span className="font-sans text-neutral-800 text-xs leading-relaxed select-text">
              {trimmedLine.substring(2)}
            </span>
          </div>
        );
        return;
      }

      // Ordered Lists
      if (/^\d+\.\s/.test(trimmedLine)) {
        const indexStr = trimmedLine.match(/^\d+/)![0];
        const content = trimmedLine.replace(/^\d+\.\s/, "");
        elements.push(
          <div key={`ol-${idx}`} className="flex gap-2 pl-2">
            <span className="text-neutral-500 font-semibold font-mono text-[10px] select-none">{indexStr}.</span>
            <span className="font-sans text-neutral-800 text-xs leading-relaxed select-text">
              {content}
            </span>
          </div>
        );
        return;
      }

      // Blockquotes
      if (trimmedLine.startsWith("> ")) {
        elements.push(
          <blockquote key={`quote-${idx}`} className="border-l-4 border-neutral-300 bg-neutral-50/50 pl-3 py-1.5 pr-2.5 rounded-r-lg italic text-[#555555] font-sans my-2.5">
            {trimmedLine.substring(2)}
          </blockquote>
        );
        return;
      }

      // Empty lines
      if (trimmedLine === "") {
        elements.push(<div key={`gap-${idx}`} className="h-1.5" />);
        return;
      }

      // Normal paragraph text
      elements.push(
        <p key={`p-${idx}`} className="font-sans text-xs text-neutral-800 leading-relaxed select-text">
          {line}
        </p>
      );
    });

    return <div className="space-y-2 select-text font-sans">{elements}</div>;
  };

  return (
    <div
      id="right-workspace-panel"
      className="w-[340px] border-l border-[#E5E5E7] bg-white flex flex-col h-full overflow-hidden shrink-0 select-none text-[#111111]"
    >
      {/* Visual Workspace Tab header */}
      <div id="workspace-tabs-header" className="grid grid-cols-3 bg-[#F9F9FB] border-b border-[#E5E5E7] text-xs font-sans font-medium">
        <button
          onClick={() => setActiveTab("workspace")}
          className={`py-3.5 flex flex-col items-center justify-center gap-1.5 transition-colors border-b-2 cursor-pointer ${
            activeTab === "workspace"
              ? "text-black border-black bg-white font-bold"
              : "text-[#71717A] border-transparent hover:text-black hover:bg-white/40"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Workspace</span>
        </button>

        <button
          onClick={() => setActiveTab("memory")}
          className={`py-3.5 flex flex-col items-center justify-center gap-1.5 transition-colors border-b-2 cursor-pointer ${
            activeTab === "memory"
              ? "text-black border-black bg-white font-bold"
              : "text-[#71717A] border-transparent hover:text-black hover:bg-white/40"
          }`}
        >
          <Brain className="w-4 h-4" />
          <span>Swarm Memory</span>
        </button>

        <button
          onClick={() => setActiveTab("logs")}
          className={`py-3.5 flex flex-col items-center justify-center gap-1.5 transition-colors border-b-2 cursor-pointer ${
            activeTab === "logs"
              ? "text-black border-black bg-white font-bold"
              : "text-[#71717A] border-transparent hover:text-black hover:bg-white/40"
          }`}
        >
          <Terminal className="w-4 h-4" />
          <span>Live Logs</span>
        </button>
      </div>

      {/* Main tab content viewport */}
      <div id="workspace-tab-viewport" className="flex-1 overflow-hidden flex flex-col">
        {/* TAB 1: COLLABORATIVE PLAYGROUND WORKSPACE */}
        {activeTab === "workspace" && (
          <div className="flex-1 flex flex-col overflow-hidden p-6 space-y-4">
            {/* Dynamic Segmented Toggle Bar */}
            <div className="flex bg-neutral-100 p-1 rounded-xl shrink-0 border border-neutral-200/40" id="workspace-view-mode-toggle">
              <button
                type="button"
                onClick={() => setWorkspaceMode("edit")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-semibold rounded-lg transition-all cursor-pointer ${
                  workspaceMode === "edit"
                    ? "bg-white text-black shadow-xs font-bold border border-black/5"
                    : "text-[#71717A] hover:text-black hover:bg-white/40"
                }`}
                id="workspace-view-mode-btn-edit"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Sandbox Editor</span>
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode("preview")}
                className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 text-[11px] font-semibold rounded-lg transition-all cursor-pointer ${
                  workspaceMode === "preview"
                    ? "bg-white text-black shadow-xs font-bold border border-black/5"
                    : "text-[#71717A] hover:text-black hover:bg-white/40"
                }`}
                id="workspace-view-mode-btn-preview"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Formatted Preview</span>
              </button>
            </div>

            {/* Conditional modes */}
            {workspaceMode === "edit" ? (
              <div className="flex-1 flex flex-col overflow-hidden space-y-4">
                <div className="flex items-center justify-between shrink-0">
                  <span className="text-[10px] uppercase font-bold tracking-[0.15em] text-[#A1A1A1] font-sans">Project Files</span>
                  <button
                    onClick={() => setShowAddFileForm(!showAddFileForm)}
                    className="text-[11px] font-sans font-semibold text-black hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New File</span>
                  </button>
                </div>

                {/* Create inline Form */}
                {showAddFileForm && (
                  <form onSubmit={handleCreateFileSubmit} className="bg-[#F9F9FB] border border-[#E5E5E7] rounded-xl p-3.5 space-y-2.5 shrink-0">
                    <input
                      type="text"
                      placeholder="e.g. workspace/report.md"
                      value={newFileName}
                      onChange={(e) => setNewFileName(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-[#E5E5E7] text-xs text-black placeholder-[#A1A1A1] rounded-lg outline-none focus:border-black font-sans"
                    />
                    <div className="flex justify-end space-x-2">
                      <button
                        type="button"
                        onClick={() => setShowAddFileForm(false)}
                        className="text-xs text-[#71717A] hover:text-black px-2 py-1 rounded"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="text-xs text-black font-semibold hover:underline px-2 py-1"
                      >
                        Create
                      </button>
                    </div>
                  </form>
                )}

                {/* List of files */}
                <div className="grid grid-cols-1 gap-1.5 max-h-[140px] overflow-y-auto pr-1 shrink-0">
                  {files.length === 0 ? (
                    <div className="text-center py-8 text-[#71717A] text-xs border border-dashed border-[#E5E5E7] rounded-xl font-sans">
                      No files initialized inside sandbox.
                    </div>
                  ) : (
                    files.map((file) => (
                      <div
                        key={file.name}
                        onClick={() => handleSelectFile(file.name)}
                        className={`flex items-center justify-between px-3.5 py-2.5 border rounded-xl cursor-pointer transition-colors ${
                          selectedFileName === file.name
                            ? "bg-[#F9F9FB] border-black text-black font-semibold"
                            : "bg-white border-[#E5E5E7] text-[#71717A] hover:border-black hover:text-black"
                        }`}
                      >
                        <div className="flex items-center space-x-2 truncate">
                          <FileText className="w-3.5 h-3.5 shrink-0 text-black/70" />
                          <span className="text-xs font-mono truncate">{file.name}</span>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (selectedFileName === file.name) setSelectedFileName(null);
                            onDeleteFile(file.name);
                          }}
                          className="text-[#A1A1A1] hover:text-red-600 p-1 rounded-lg hover:bg-[#F9F9FB] transition-colors cursor-pointer"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {/* Content Sandbox Editor area */}
                {activeFile ? (
                  <div className="flex-1 flex flex-col border border-[#E5E5E7] rounded-2xl overflow-hidden bg-[#F9F9FB]">
                    <div className="bg-white px-3.5 py-2.5 border-b border-[#E5E5E7] flex items-center justify-between shrink-0">
                      <span className="text-[10px] font-mono font-semibold text-black truncate">
                        Editing: {activeFile.name}
                      </span>
                      <button
                        onClick={handleSaveFile}
                        className="text-[10px] bg-black hover:bg-[#222222] text-white font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1 cursor-pointer transition-transform"
                      >
                        <Save className="w-3 h-3" />
                        <span>Save</span>
                      </button>
                    </div>
                    <textarea
                      value={fileEditBuffer}
                      onChange={(e) => setFileEditBuffer(e.target.value)}
                      className="w-full flex-1 p-4 bg-[#F9F9FB] text-[#111111] text-xs font-mono resize-none outline-none leading-relaxed"
                      placeholder="Workspace data file context..."
                    />
                  </div>
                ) : (
                  <div className="flex-1 border border-dashed border-[#E5E5E7] rounded-2xl flex flex-col items-center justify-center p-6 text-center text-[#71717A]">
                    <FileText className="w-8 h-8 text-[#A1A1A1] mb-2" />
                    <span className="text-xs font-semibold text-black">No active file selected</span>
                    <p className="text-[10px] text-[#71717A] mt-1.5 max-w-[200px] leading-relaxed font-sans">
                      Click a workspace file card above to inspect or edit the shared sandbox.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              /* Preview Mode */
              <div className="flex-1 flex flex-col overflow-hidden space-y-3">
                {activeFile ? (
                  <div className="flex-1 flex flex-col border border-[#E5E5E7] rounded-2xl overflow-hidden bg-white">
                    <div className="bg-neutral-50 px-3.5 py-2.5 border-b border-[#E5E5E7] flex items-center justify-between shrink-0 select-none">
                      <div className="flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-black" />
                        <span className="text-[10px] font-mono font-bold text-black truncate">
                          {activeFile.name}
                        </span>
                      </div>
                      <div className="text-[9px] text-[#71717A] bg-[#F1F1F3] px-2 py-0.5 rounded font-medium">
                        {activeFile.content.split(/\s+/).filter(Boolean).length} words
                      </div>
                    </div>
                    
                    {/* Rendered Viewport */}
                    <div className="flex-1 overflow-y-auto p-4 bg-white/70">
                      {renderSimpleMarkdown(fileEditBuffer)}
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 border border-[#E5E5E7] rounded-2xl flex flex-col items-center justify-center p-6 text-center text-[#71717A] bg-[#F9F9FB]">
                    <Eye className="w-8 h-8 text-[#A1A1A1] mb-2 animate-pulse" />
                    <span className="text-xs font-semibold text-black">No file selected for preview</span>
                    <p className="text-[10px] text-[#71717A] mt-1.5 max-w-[200px] leading-relaxed font-sans">
                      Select or open an existing file in the Sandbox Editor, then switch here to view its fully formatted rendering.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: AGENT CENTRALIZED MEMORIES */}
        {activeTab === "memory" && (
          <div className="flex-1 p-6 overflow-y-auto space-y-5">
            <h3 className="text-[10px] font-sans font-bold tracking-[0.15em] text-[#A1A1A1] uppercase flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-black" />
              <span>Hive Swarm Memory Layers</span>
            </h3>

            {/* Layer 1: Short-term memory */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-sans font-bold text-black block border-l-2 border-black pl-2 uppercase tracking-wider">
                Short-Term Context Registers
              </span>
              <div className="bg-[#F9F9FB] border border-[#E5E5E7] rounded-xl p-3.5 space-y-2 text-xs font-mono max-h-[120px] overflow-y-auto">
                {memory.shortTerm.length === 0 ? (
                  <span className="text-[#A1A1A1] block text-center py-2">No active short-term states.</span>
                ) : (
                  memory.shortTerm.map((m, idx) => (
                    <div key={idx} className="flex gap-2 text-[10px] leading-relaxed text-[#71717A]">
                      <CornerDownRight className="w-3.5 h-3.5 shrink-0 text-black" />
                      <span>{m}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Layer 2: Long-Term Memory */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-sans font-bold text-black block border-l-2 border-[#71717A] pl-2 uppercase tracking-wider">
                Long-Term Swarm Knowledge
              </span>
              <div className="bg-[#F9F9FB] border border-[#E5E5E7] rounded-xl p-3.5 space-y-2 text-xs font-mono max-h-[120px] overflow-y-auto">
                {memory.longTerm.length === 0 ? (
                  <span className="text-[#A1A1A1] block text-center py-2">No learned guidelines compiled yet.</span>
                ) : (
                  memory.longTerm.map((m, idx) => (
                    <div key={idx} className="flex gap-2 text-[10px] leading-relaxed text-[#71717A]">
                      <History className="w-3.5 h-3.5 shrink-0 text-[#71717A]" />
                      <span>{m}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Layer 3: Shared Swarm Memory */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-sans font-bold text-black block border-l-2 border-[#E5E5E7] pl-2 uppercase tracking-wider">
                Shared Database Vector
              </span>
              <div className="bg-[#F9F9FB] border border-[#E5E5E7] rounded-xl p-3.5 text-xs leading-relaxed max-h-[140px] overflow-y-auto">
                <p className="text-[10px] font-mono text-[#71717A] leading-relaxed">
                  {memory.sharedMemory || "Zero vectors aligned so far. Running nodes stores workspace digests inside the shared memory block."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: RUNTIME LOG MONITOR */}
        {activeTab === "logs" && (
          <div className="flex-1 overflow-hidden flex flex-col">
            {/* Visual metrics display */}
            <div className="p-6 border-b border-[#E5E5E7] grid grid-cols-3 gap-3 bg-[#F9F9FB] text-center font-sans select-none">
              <div className="bg-white border border-[#E5E5E7] p-3 rounded-xl shadow-sm">
                <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-[#71717A] uppercase">
                  <Coins className="w-3 h-3 text-black" />
                  <span>Cost</span>
                </div>
                <div className="text-xs font-bold text-black mt-1.5">${budget.currentCost.toFixed(5)}</div>
              </div>

              <div className="bg-white border border-[#E5E5E7] p-3 rounded-xl shadow-sm">
                <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-[#71717A] uppercase">
                  <Cpu className="w-3 h-3 text-black" />
                  <span>Tokens</span>
                </div>
                <div className="text-xs font-bold text-black mt-1.5">
                  {(budget.currentTokens / 1000).toFixed(1)}k
                </div>
              </div>

              <div className="bg-white border border-[#E5E5E7] p-3 rounded-xl shadow-sm">
                <div className="flex items-center justify-center gap-1 text-[9px] font-bold text-[#71717A] uppercase">
                  <Clock className="w-3 h-3 text-black" />
                  <span>Runtime</span>
                </div>
                <div className="text-xs font-bold text-black mt-1.5">{budget.currentRuntime}s</div>
              </div>
            </div>

            {/* Token Allocation Chart Section */}
            <div className="px-6 py-4.5 border-b border-[#E5E5E7] bg-white font-sans">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] uppercase font-bold tracking-[0.12em] text-[#71717A] block">
                  Token Allocation Per Node
                </span>
                <span className="text-[9px] bg-[#F1F1F3] text-black font-semibold px-2 py-0.5 rounded-full font-sans uppercase">
                  Resource load
                </span>
              </div>

              {tokenUsageData.length === 0 ? (
                <div className="text-[10px] text-center text-[#A1A1A1] border border-dashed border-[#E5E5E7] py-6 px-3 rounded-xl">
                  No agents active inside current pipeline.
                </div>
              ) : (
                <div className="h-[120px] w-full font-sans text-[9px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={tokenUsageData}
                      margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                    >
                      <XAxis
                        dataKey="name"
                        stroke="#71717A"
                        fontSize={8}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(value) =>
                          value.length > 8 ? `${value.substring(0, 7)}…` : value
                        }
                      />
                      <YAxis
                        stroke="#71717A"
                        fontSize={8}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(value) =>
                          value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value
                        }
                      />
                      <Tooltip
                        contentStyle={{
                          background: "#111111",
                          border: "none",
                          borderRadius: "10px",
                          fontSize: "10px",
                          color: "#ffffff",
                          fontFamily: "Inter, sans-serif",
                        }}
                        labelStyle={{ fontWeight: "bold" }}
                        itemStyle={{ color: "#ffffff" }}
                        cursor={{ fill: "rgba(0,0,0,0.03)" }}
                        formatter={(value: any) => [`${value} tokens`, "Usage"]}
                      />
                      <Bar dataKey="tokens" radius={[4, 4, 0, 0]}>
                        {tokenUsageData.map((entry, index) => {
                          const colors = ["#111111", "#4A4A4A", "#71717A", "#A1A1A1"];
                          const barColor = colors[index % colors.length];
                          return <Cell key={`cell-${index}`} fill={barColor} />;
                        })}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Token Consumption path over time */}
            <div className="px-6 py-4.5 border-b border-[#E5E5E7] bg-white font-sans">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] uppercase font-bold tracking-[0.12em] text-[#71717A] block">
                  Token Consumption Path
                </span>
                <div className="flex space-x-2 items-center">
                  <span className="inline-flex items-center text-[8px] text-[#A1A1A1] font-sans">
                    <span className="w-2 h-0.5 bg-[#111111] mr-1 inline-block"></span>
                    Actual
                  </span>
                  <span className="inline-flex items-center text-[8px] text-[#71717A] font-sans">
                    <span className="w-2 h-0.5 border-t border-dashed border-[#EC4899] mr-1 inline-block"></span>
                    Trend (MA)
                  </span>
                </div>
              </div>

              {tokenConsumptionData.length <= 1 ? (
                <div className="text-[10px] text-center text-[#A1A1A1] border border-dashed border-[#E5E5E7] py-6 px-3 rounded-xl">
                  Waiting for agent execution metrics to map line graph...
                </div>
              ) : (
                <div className="h-[120px] w-full font-sans text-[9px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={tokenConsumptionData}
                      margin={{ top: 5, right: 10, left: -20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#F1F1F3" vertical={false} />
                      <XAxis
                        dataKey="step"
                        stroke="#71717A"
                        fontSize={8}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(value) =>
                          value.length > 8 ? `${value.substring(0, 7)}…` : value
                        }
                      />
                      <YAxis
                        stroke="#71717A"
                        fontSize={8}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(value) =>
                          value >= 1000 ? `${(value / 1000).toFixed(1)}k` : value
                        }
                      />
                      <Tooltip
                        contentStyle={{
                          background: "#111111",
                          border: "none",
                          borderRadius: "10px",
                          fontSize: "10px",
                          color: "#ffffff",
                          fontFamily: "Inter, sans-serif",
                        }}
                        labelStyle={{ fontWeight: "bold" }}
                        itemStyle={{ color: "#ffffff" }}
                        formatter={(value: any, name: any, props: any) => {
                          const agentName = props?.payload?.agent || "System";
                          const formattedName = name === "trendline" ? "Trendline (MA)" : `Cumulative (${agentName})`;
                          return [`${value.toLocaleString()} tokens`, formattedName];
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="tokens"
                        name="tokens"
                        stroke="#111111"
                        strokeWidth={2}
                        dot={{ r: 3, stroke: "#111111", strokeWidth: 1, fill: "#ffffff" }}
                        activeDot={{ r: 5 }}
                        isAnimationActive={true}
                      />
                      <Line
                        type="monotone"
                        dataKey="trendline"
                        name="trendline"
                        stroke="#EC4899"
                        strokeDasharray="4 4"
                        strokeWidth={1.5}
                        dot={false}
                        activeDot={{ r: 4 }}
                        isAnimationActive={true}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Real-time Worker Thread Pool section */}
            {agents.length > 0 && (
              <div className="px-6 py-4 border-b border-[#E5E5E7] bg-[#F9F9FB]/50 space-y-3 shrink-0">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold tracking-[0.12em] text-[#71717A] flex items-center gap-1.5 font-sans">
                    <Activity className="w-3.5 h-3.5 text-black" />
                    <span>Worker Threads Progress</span>
                  </span>
                  <span className="text-[9px] bg-[#F1F1F3] text-black font-semibold px-2 py-0.5 rounded-full font-mono uppercase">
                    {agents.filter(a => a.status === 'running').length} Active
                  </span>
                </div>
                <div className="max-h-[160px] overflow-y-auto space-y-2 pr-1" id="logs-worker-pool-container">
                  {agents.map((agent) => (
                    <WorkerProgressRow key={agent.id} agent={agent} />
                  ))}
                </div>
              </div>
            )}

            {/* Scrolling log stack */}
            <div className="flex-1 overflow-y-auto p-6 space-y-3.5 font-mono text-[10px] bg-white pr-2 flex flex-col">
              {logs.length > 0 && onClearLogs && (
                <div className="flex justify-end pb-2 mb-2 border-b border-[#F1F1F3] shrink-0 font-sans">
                  <button
                    onClick={onClearLogs}
                    className="text-[10px] text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100/70 border border-red-100 px-3 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors font-medium"
                    title="Clear live execution logs console history"
                  >
                    <Trash className="w-3 h-3 text-red-500" />
                    <span>Clear Trace Logs</span>
                  </button>
                </div>
              )}
              {logs.length === 0 ? (
                <div className="text-center py-16 text-[#A1A1A1] font-sans text-xs flex flex-col items-center justify-center">
                  <span>Waiting for execution logs...</span>
                </div>
              ) : (
                logs.map((log) => {
                  let logColor = "text-[#71717A]";
                  if (log.level === "success") logColor = "text-green-700 font-semibold";
                  if (log.level === "warn") logColor = "text-amber-700 font-semibold";
                  if (log.level === "error") logColor = "text-red-700 font-semibold";

                  return (
                    <div key={log.id} className="border-b border-[#F1F1F3] pb-2 last:border-0 leading-relaxed font-mono">
                      <div className="flex items-center justify-between text-[8px] text-[#A1A1A1] mb-1">
                        <span>{log.timestamp}</span>
                        {log.agentName && <span className="bg-[#F1F1F3] text-black px-1.5 py-0.5 rounded font-sans font-medium uppercase text-[8px] tracking-wider truncate max-w-[120px]">{log.agentName}</span>}
                      </div>
                      <p className={`${logColor} tracking-tight`}>{log.message}</p>
                      {log.level === "error" && (
                        <div className="mt-1">
                          <button
                            type="button"
                            onClick={() => setErrorDetailsLog(log)}
                            className="text-[9px] text-[#DC2626] hover:text-[#991B1B] font-semibold underline cursor-pointer select-none py-0.5 tracking-wide"
                          >
                            View Error Details
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Error Details Modal */}
      {errorDetailsLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs font-sans" id="error-details-modal">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden border border-[#E5E5E7] flex flex-col max-h-[85vh]">
            {/* Modal Header */}
            <div className="p-4 bg-rose-50 border-b border-rose-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-rose-800">
                <AlertTriangle className="w-5 h-5 text-[#E11D48] shrink-0" />
                <div>
                  <h3 className="text-xs font-bold font-sans uppercase tracking-wider text-rose-950">Execution Failure Details</h3>
                  <p className="text-[10px] text-rose-700 font-sans mt-0.5">
                    Agent Node: <span className="font-semibold bg-rose-100 text-rose-800 px-1 py-0.5 rounded text-[8px] ml-1 uppercase">{errorDetailsLog.agentName || "Orchestrator"}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setErrorDetailsLog(null)}
                className="p-1 hover:bg-rose-100 rounded-lg text-rose-600 transition-colors cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              <div>
                <span className="text-[10px] font-semibold text-[#8E8E93] uppercase tracking-wider block mb-1 font-sans">Summary Error Message</span>
                <p className="text-xs text-[#DC2626] font-mono bg-rose-50/30 p-3 rounded-xl border border-rose-100/50 leading-relaxed font-semibold">
                  {errorDetailsLog.message}
                </p>
              </div>

              <div>
                <span className="text-[10px] font-semibold text-[#8E8E93] uppercase tracking-wider block mb-1.5 font-sans">Trace & Troubleshooting Context</span>
                {errorDetailsLog.errorDetails ? (
                  <div className="relative">
                    <pre className="text-[9px] text-[#F4F4F5] bg-slate-900 leading-normal p-4 rounded-xl overflow-x-auto max-h-[35vh] select-text font-mono whitespace-pre-wrap break-all shadow-inner border border-slate-800">
                      {errorDetailsLog.errorDetails}
                    </pre>
                    <button
                      type="button"
                      onClick={() => {
                        if (errorDetailsLog.errorDetails) {
                          navigator.clipboard.writeText(errorDetailsLog.errorDetails);
                        }
                      }}
                      className="absolute top-2.5 right-2.5 px-2 py-1 bg-white/10 hover:bg-white/20 active:bg-white/30 text-[9px] text-white font-semibold rounded transition-all cursor-pointer font-sans select-none"
                    >
                      Copy Trace
                    </button>
                  </div>
                ) : (
                  <div className="p-4 bg-[#F9F9FB] rounded-xl border border-[#E5E5E7] text-center text-[11px] text-[#71717A] italic font-sans">
                    No detailed program trace is available for this log message.
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-[#F9F9FB] border-t border-[#E5E5E7] flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setErrorDetailsLog(null)}
                className="px-4 py-2 bg-[#111111] hover:bg-[#222222] text-white text-xs font-semibold rounded-xl transition-all cursor-pointer shadow-xs"
              >
                Dismiss Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
