import React, { useState } from "react";
import { Agent, ExecutionLog } from "../types";
import { 
  X, Cpu, Coins, Clock, CheckCircle2, AlertCircle, ChevronDown, ChevronUp, Info, Activity, PlayCircle
} from "lucide-react";

interface AgentDetailsModalProps {
  detailsAgent: Agent;
  onClose: () => void;
  logs: ExecutionLog[];
  onRunAgentNode?: (agentId: string) => void;
}

export default function AgentDetailsModal({ detailsAgent, onClose, logs, onRunAgentNode }: AgentDetailsModalProps) {
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>({});

  const toggleLogExp = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedLogIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Filter logs associated with this specific agent by name matching (case-insensitive)
  const agentLogs = React.useMemo(() => {
    return logs.filter(
      (log) => log.agentName?.trim().toLowerCase() === detailsAgent.name.trim().toLowerCase()
    );
  }, [detailsAgent.name, logs]);

  // Compute aggregated metrical benchmarks
  const stats = React.useMemo(() => {
    let totalTokens = 0;
    let totalCost = 0;
    let totalDurationMs = 0;
    let successCount = 0;
    let errorCount = 0;

    agentLogs.forEach((log) => {
      if (log.tokensEstimated) totalTokens += log.tokensEstimated;
      if (log.costEstimated) totalCost += log.costEstimated;
      if (log.executionTimeMs) totalDurationMs += log.executionTimeMs;
      if (log.level === "success") successCount++;
      if (log.level === "error") errorCount++;
    });

    const totalRuns = successCount + errorCount;
    const avgDurationS = totalRuns > 0 ? (totalDurationMs / totalRuns) / 1000 : 0;

    return {
      totalTokens,
      totalCost,
      totalDurationMs,
      successCount,
      errorCount,
      totalRuns: totalRuns || agentLogs.length,
      avgDurationS,
    };
  }, [agentLogs]);

  return (
    <div
      id="agent-performance-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        id="agent-performance-modal-card"
        className="w-full max-w-3xl bg-white border border-[#E5E5E7] rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh] text-[#111111]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div id="telemetry-header" className="bg-gradient-to-r from-neutral-950 to-neutral-800 text-white p-6 flex items-center justify-between font-sans">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-[#222222] rounded-xl text-blue-400 border border-neutral-800">
              <Activity className="w-5 h-5" id="telemetry-pulse-icon" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight">{detailsAgent.name}</h2>
                <span className="text-[9px] bg-blue-600 border border-blue-400/30 text-white font-sans font-bold uppercase tracking-wider px-2 py-0.5 rounded-full select-none">
                  Telemetry Core
                </span>
              </div>
              <p className="text-xs text-neutral-300 mt-0.5 font-sans leading-relaxed">
                Role Context: <strong className="text-white font-medium">{detailsAgent.role || "General Worker"}</strong>
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {onRunAgentNode && (
              <button
                onClick={() => {
                  onRunAgentNode(detailsAgent.id);
                  onClose();
                }}
                disabled={detailsAgent.status === "running"}
                className="px-4.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-neutral-800 text-white disabled:text-neutral-500 rounded-xl text-xs font-bold font-sans flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-all"
                title="Trigger a new execution cycle for this agent node live"
                id="telemetry-run-btn"
              >
                <PlayCircle className="w-4 h-4 animate-pulse-slow" />
                <span>Run Node</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="text-neutral-400 hover:text-white p-2 rounded-full cursor-pointer transition-colors"
              title="Close Telemetry Viewer"
              id="modal-close-btn"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div id="telemetry-content" className="p-6 overflow-y-auto space-y-6 text-sm flex-1">
          {/* 1. AGGREGATIONAL PERFORMANCE OVERVIEW STATS */}
          <div id="telemetry-stats-section">
            <h4 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest font-sans mb-3 select-none">
              Aggregated Production Metrical Benchmarks
            </h4>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Stat 1: Total Tokens */}
              <div className="p-4 bg-rose-50/50 border border-rose-100 rounded-2xl flex flex-col justify-between">
                <span className="text-[9px] font-bold text-rose-600 uppercase tracking-wider font-sans flex items-center gap-1.5 select-none">
                  <Cpu className="w-3.5 h-3.5 text-rose-500" /> Token Volume
                </span>
                <div className="mt-2">
                  <div className="text-xl font-extrabold text-neutral-950 font-sans">
                    {stats.totalTokens.toLocaleString()}
                  </div>
                  <span className="text-[10px] text-neutral-400 font-sans">Total processed tokens</span>
                </div>
              </div>

              {/* Stat 2: Total Cost */}
              <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-2xl flex flex-col justify-between">
                <span className="text-[9px] font-bold text-emerald-600 uppercase tracking-wider font-sans flex items-center gap-1.5 select-none">
                  <Coins className="w-3.5 h-3.5 text-emerald-500" /> Operational Budget
                </span>
                <div className="mt-2">
                  <div className="text-xl font-extrabold text-neutral-950 font-sans">
                    ${stats.totalCost.toFixed(5)}
                  </div>
                  <span className="text-[10px] text-neutral-400 font-sans">Estimated total cost</span>
                </div>
              </div>

              {/* Stat 3: Duration / Cycle Speed */}
              <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-2xl flex flex-col justify-between">
                <span className="text-[9px] font-bold text-amber-600 uppercase tracking-wider font-sans flex items-center gap-1.5 select-none">
                  <Clock className="w-3.5 h-3.5 text-amber-500" /> Runtime Performance
                </span>
                <div className="mt-2">
                  <div className="text-xl font-extrabold text-neutral-950 font-sans">
                    {(stats.totalDurationMs / 1000).toFixed(2)}s
                  </div>
                  <span className="text-[10px] text-neutral-400 font-sans">
                    {stats.avgDurationS > 0 ? `Avg: ${stats.avgDurationS.toFixed(2)}s per call` : "No cycles tracked"}
                  </span>
                </div>
              </div>

              {/* Stat 4: Success rate */}
              <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-2xl flex flex-col justify-between">
                <span className="text-[9px] font-bold text-blue-600 uppercase tracking-wider font-sans flex items-center gap-1.5 select-none">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" /> Cycle Checkpoints
                </span>
                <div className="mt-2">
                  <div className="text-xl font-extrabold text-neutral-950 font-sans">
                    {stats.successCount} <span className="text-xs text-neutral-400 font-normal">/ {stats.totalRuns} OK</span>
                  </div>
                  {stats.errorCount > 0 ? (
                    <span className="text-[10px] text-red-600 font-bold flex items-center gap-0.5 animate-pulse mt-0.5">
                      ⚠️ {stats.errorCount} errors experienced
                    </span>
                  ) : (
                    <span className="text-[10px] text-emerald-600 font-sans">100% stable execution</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 2. AGENT CONFIGURATION DETAILS */}
          <div id="telemetry-specs-grid" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Left block: Specifications */}
            <div className="bg-[#F9F9FB] border border-[#E5E5E7] p-4 rounded-2xl flex flex-col justify-between">
              <div>
                <h4 className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider font-sans mb-3 flex items-center gap-1 select-none">
                  <Info className="w-3.5 h-3.5" /> Engine Specifications
                </h4>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between border-b border-[#F1F1F3] pb-1.5">
                    <span className="text-[#71717A]">Active Language Model:</span>
                    <span className="font-mono font-bold text-black select-text">{detailsAgent.model}</span>
                  </div>
                  <div className="flex justify-between border-b border-[#F1F1F3] pb-1.5">
                    <span className="text-[#71717A]">Assigned Role Title:</span>
                    <span className="font-sans font-semibold text-black select-text">{detailsAgent.role || "General Worker"}</span>
                  </div>
                  <div className="flex justify-between border-b border-[#F1F1F3] pb-1.5">
                    <span className="text-[#71717A]">Target Node Objective:</span>
                    <span 
                      className="font-sans text-right font-medium text-black max-w-[200px] truncate select-text" 
                      title={detailsAgent.objective}
                    >
                      {detailsAgent.objective}
                    </span>
                  </div>
                  <div className="flex justify-between pt-0.5 pb-0.5">
                    <span className="text-[#71717A]">Equipped Toolkit:</span>
                    <span className="flex flex-wrap gap-1 justify-end max-w-[200px]">
                      {detailsAgent.tools.map((tool, index) => (
                        <span key={index} className="bg-white border border-[#E5E5E7] text-neutral-700 text-[8px] px-1.5 py-0.5 rounded uppercase font-mono tracking-wider select-none">
                          {tool}
                        </span>
                      ))}
                      {detailsAgent.tools.length === 0 && <span className="text-neutral-400 italic">No tools equipped</span>}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right block: System Instruction System instructions  */}
            <div className="bg-[#F9F9FB] border border-[#E5E5E7] p-4 rounded-2xl flex flex-col">
              <h4 className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider font-sans mb-2 select-none">
                System Instructions Prompt File
              </h4>
              <pre className="flex-1 text-[9.5px] font-mono leading-relaxed text-[#555555] bg-white border border-[#E5E5E7] p-3 rounded-xl overflow-y-auto max-h-[140px] whitespace-pre-wrap select-text">
                {detailsAgent.systemInstruction || "# No custom prompt instructions set on this agent node."}
              </pre>
            </div>
          </div>

          {/* 3. MINI TIMELINE LOGS LIST */}
          <div id="telemetry-timeline-section">
            <div className="flex items-center justify-between mb-3 border-b border-[#F1F1F3] pb-1.5">
              <h4 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest font-sans select-none">
                Historical Operations & Event Log Timeline
              </h4>
              <span className="text-[9.5px] font-mono text-neutral-400 select-none">
                Total runs traced: {agentLogs.length}
              </span>
            </div>

            {agentLogs.length === 0 ? (
              <div className="text-center py-10 p-4 bg-[#F9F9FB] border border-[#E5E5E7] border-dashed rounded-2xl select-none">
                <Clock className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
                <span className="text-xs font-semibold text-[#71717A] font-sans block">
                  No telemetry records processed yet
                </span>
                <p className="text-[10.5px] text-[#A1A1A1] font-sans mt-0.5 max-w-sm mx-auto leading-normal">
                  This worker node is idle. Trigger a swarm generation run to capture the underlying model input/output metrics.
                </p>
              </div>
            ) : (
              <div 
                className="space-y-4 relative pl-4 border-l border-neutral-200 mt-2 max-h-[280px] overflow-y-auto pr-1" 
                id="agent-logs-timeline-container"
              >
                {agentLogs.map((log) => {
                  const isExpanded = !!expandedLogIds[log.id];
                  let levelBg = "bg-blue-100/80 border-blue-200 text-blue-800";
                  let levelDot = "bg-blue-600";
                  let IconComponent = Info;

                  if (log.level === "success") {
                    levelBg = "bg-emerald-50 border-emerald-100 text-emerald-800";
                    levelDot = "bg-emerald-500";
                    IconComponent = CheckCircle2;
                  } else if (log.level === "error") {
                    levelBg = "bg-rose-50 border-rose-100 text-rose-800";
                    levelDot = "bg-rose-500 animate-pulse";
                    IconComponent = AlertCircle;
                  } else if (log.level === "warn") {
                    levelBg = "bg-amber-50 border-amber-100 text-amber-800";
                    levelDot = "bg-amber-500";
                    IconComponent = AlertCircle;
                  }

                  return (
                    <div key={log.id} className="relative group" id={`timeline-entry-${log.id}`}>
                      {/* Bullet Dot */}
                      <span className="absolute -left-[21px] top-1.5 flex h-2.5 w-2.5 shrink-0 z-10 select-none">
                        <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${levelDot}`} />
                      </span>

                      {/* Card Entry */}
                      <div className="bg-white border border-[#E5E5E7] hover:border-[#A1A1A1] rounded-2xl p-3.5 transition-all shadow-xs duration-200">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 select-none">
                          <span className={`inline-flex items-center gap-1 text-[8.5px] font-sans font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border max-w-max ${levelBg}`}>
                            <IconComponent className="w-2.5 h-2.5 shrink-0" />
                            <span>{log.level}</span>
                          </span>
                          <div className="flex items-center gap-2 text-[10px] text-[#A1A1A1] font-mono">
                            <span>{log.timestamp}</span>
                            {log.executionTimeMs && (
                              <span className="bg-neutral-100 text-neutral-600 px-1.5 py-0.5 rounded font-bold">
                                {(log.executionTimeMs / 1000).toFixed(2)}s runtime
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-[11.5px] font-sans text-neutral-800 font-medium leading-relaxed mt-2 select-text">
                          {log.message}
                        </p>

                        {/* Performance Info Subline */}
                        {(log.tokensEstimated || log.costEstimated) && (
                          <div className="mt-2.5 flex items-center gap-3 border-t border-[#F1F1F3] pt-2 font-mono text-[9px] text-[#71717A] select-none">
                            {log.tokensEstimated && (
                              <span className="flex items-center gap-1">
                                <Cpu className="w-3 h-3 text-rose-400" />
                                <span>Token consumption: <strong>{log.tokensEstimated.toLocaleString()} t</strong></span>
                              </span>
                            )}
                            {log.costEstimated && (
                              <span className="flex items-center gap-1">
                                <Coins className="w-3 h-3 text-emerald-400" />
                                <span>Estimated Cost: <strong>${log.costEstimated.toFixed(5)}</strong></span>
                              </span>
                            )}
                          </div>
                        )}

                        {/* Error details collapse section */}
                        {log.errorDetails && (
                          <div className="mt-2 text-xs">
                            <button
                              type="button"
                              onClick={(e) => toggleLogExp(log.id, e)}
                              className="text-[9.5px] font-semibold font-sans text-rose-600 hover:text-rose-700 underline flex items-center gap-0.5 cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                              <span>{isExpanded ? "Hide Debug Crash Stack" : "Expand Debug Crash Stack"}</span>
                            </button>
                            {isExpanded && (
                              <pre className="mt-2 p-3 bg-red-50 text-red-700/90 font-mono text-[9px] leading-relaxed rounded-xl overflow-x-auto max-h-[140px] whitespace-pre-wrap select-text border border-red-100">
                                {log.errorDetails}
                              </pre>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#F9F9FB] border-t border-[#E5E5E7] flex items-center justify-end select-none">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-black hover:bg-neutral-800 text-white font-bold text-xs rounded-xl cursor-pointer shadow-sm transition-colors text-center"
            id="dismiss-telemetry-btn"
          >
            Dismiss Telemetry Viewer
          </button>
        </div>
      </div>
    </div>
  );
}
