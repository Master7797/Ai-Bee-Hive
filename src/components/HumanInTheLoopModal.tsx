import React, { useState } from "react";
import { Play, RotateCcw, Edit3, MessageSquare, CornerUpLeft, ArrowRight, ShieldAlert } from "lucide-react";

interface HumanInTheLoopModalProps {
  isOpen: boolean;
  agentName: string;
  agentId: string;
  currentObjective: string;
  currentOutput: string;
  availableAgents: { id: string; name: string }[];
  onAction: (
    action: "approve" | "reject" | "edit",
    comment?: string,
    editObjective?: string,
    overrideNextAgentId?: string
  ) => void;
  onClose: () => void;
}

export default function HumanInTheLoopModal({
  isOpen,
  agentName,
  agentId,
  currentObjective,
  currentOutput,
  availableAgents,
  onAction,
  onClose,
}: HumanInTheLoopModalProps) {
  const [comment, setComment] = useState("");
  const [editObjective, setEditObjective] = useState(currentObjective);
  const [isEditingObjective, setIsEditingObjective] = useState(false);
  const [overrideNextAgentId, setOverrideNextAgentId] = useState("");

  if (!isOpen) return null;

  return (
    <div id="human-modal-overlay" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
      <div
        id="human-modal-card"
        className="w-full max-w-2xl bg-white border border-[#E5E5E7] rounded-3xl overflow-hidden shadow-xl flex flex-col max-h-[85vh] text-[#111111]"
      >
        {/* Urgent Header */}
        <div id="human-modal-header" className="px-6 py-5 bg-black text-white flex items-center justify-between font-sans">
          <div className="flex items-center space-x-2.5">
            <ShieldAlert className="w-5 h-5 text-white" id="shield-alert-icon" />
            <span className="font-bold tracking-wider uppercase text-xs">Human Checkpoint Intercept</span>
          </div>
          <div className="text-[10px] font-sans font-bold tracking-wider uppercase bg-[#333333] text-[#A1A1A1] px-2.5 py-1 rounded-full border border-[#444444]">
            Awaiting Operator Approval
          </div>
        </div>

        {/* Info */}
        <div id="human-modal-body" className="p-6 overflow-y-auto space-y-5 text-sm">
          <div className="bg-[#F9F9FB] p-5 border border-[#E5E5E7] rounded-2xl space-y-1">
            <div className="flex justify-between text-[10px] text-black font-sans font-bold tracking-wider">
              <span>ACTIVE AGENT</span>
              <span>NODE ID: {agentId}</span>
            </div>
            <h3 className="text-lg font-bold text-black">{agentName}</h3>
            <p className="text-xs text-[#71717A] mt-1.5 font-sans leading-relaxed">Objective: {currentObjective}</p>
          </div>

          {/* Current Deliverable Output */}
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase font-bold tracking-[0.12em] text-[#A1A1A1] font-sans block">Proposed Swarm Deliverable</label>
            <div className="bg-[#F9F9FB] border border-[#E5E5E7] p-5 rounded-2xl font-mono text-xs max-h-[160px] overflow-y-auto whitespace-pre-wrap text-[#111111] leading-relaxed">
              {currentOutput || "(No intermediate text output generated. Review file updates in the workspace sidebar.)"}
            </div>
          </div>

          {/* Controls to Customize / Direct */}
          <div className="space-y-4 pt-1">
            <h4 className="text-[10px] uppercase font-bold tracking-[0.12em] text-[#A1A1A1] font-sans border-b border-[#E5E5E7] pb-2">Checkpoint Configuration</h4>

            {/* Comment/Feedback Option */}
            <div className="space-y-1.5">
              <label className="text-xs text-black font-semibold flex items-center gap-1.5 font-sans">
                <MessageSquare className="w-3.5 h-3.5 text-[#71717A]" />
                <span>Operator Feedback & Directives</span>
              </label>
              <textarea
                value={comment}
                placeholder="Write logs, warnings, instructions, or critique. The agents will ingest this direct feedback..."
                onChange={(e) => setComment(e.target.value)}
                rows={2}
                className="w-full px-3.5 py-2.5 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs font-sans text-black rounded-xl outline-none resize-none transition-colors"
              />
            </div>

            {/* Edit Agent Objective option */}
            <div className="bg-[#F9F9FB] border border-[#E5E5E7] p-4 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-black font-semibold flex items-center gap-1.5 font-sans">
                  <Edit3 className="w-3.5 h-3.5 text-[#71717A]" />
                  <span>Modify Current Objective</span>
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingObjective(!isEditingObjective)}
                  className="text-[11px] font-sans font-semibold text-black hover:underline cursor-pointer"
                >
                  {isEditingObjective ? "Collapse" : "Edit Objective"}
                </button>
              </div>
              {isEditingObjective && (
                <input
                  type="text"
                  value={editObjective}
                  onChange={(e) => setEditObjective(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#E5E5E7] focus:border-black text-xs text-black rounded-lg outline-none font-sans transition-colors"
                />
              )}
            </div>

            {/* Conditional Routing Overrides */}
            <div className="flex flex-col space-y-1 bg-[#F9F9FB] border border-[#E5E5E7] p-4 rounded-xl">
              <label className="text-xs text-black font-semibold flex items-center gap-1.5 font-sans">
                <ArrowRight className="w-3.5 h-3.5 text-[#71717A]" />
                <span>Redirect Workflow Vector</span>
              </label>
              <p className="text-[10.5px] text-[#71717A] mb-2 leading-relaxed">Override topology routing and target a custom next agent manually:</p>
              <select
                value={overrideNextAgentId}
                onChange={(e) => setOverrideNextAgentId(e.target.value)}
                className="px-3 py-2 bg-white border border-[#E5E5E7] hover:border-[#A1A1A1] focus:border-black text-xs text-black rounded-lg outline-none transition-colors cursor-pointer"
              >
                <option value="">-- Use Default Topology Path --</option>
                {availableAgents
                  .filter((a) => a.id !== agentId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.id})
                    </option>
                  ))}
              </select>
            </div>
          </div>
        </div>

        {/* Primary Action Row */}
        <div id="human-modal-footer" className="p-4 bg-[#F9F9FB] border-t border-[#E5E5E7] flex flex-col sm:flex-row space-y-2 sm:space-y-0 items-center justify-between">
          <button
            onClick={() => onAction("reject", comment, editObjective)}
            className="w-full sm:w-auto px-4 py-2.5 bg-white border border-red-200 hover:bg-red-50 text-red-600 hover:text-red-700 rounded-xl text-xs sm:text-[11px] font-sans font-semibold cursor-pointer transition-colors flex items-center justify-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reject & Rollback Node</span>
          </button>

          <div className="w-full sm:w-auto flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3">
            <button
              onClick={() => onAction("edit", comment, editObjective, overrideNextAgentId || undefined)}
              className="w-full sm:w-auto px-4 py-2.5 bg-white border border-[#E5E5E7] hover:bg-[#F9F9FB] text-[#71717A] hover:text-black rounded-xl text-xs sm:text-[11px] font-sans font-semibold cursor-pointer transition-colors flex items-center justify-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Modify Objective</span>
            </button>

            <button
              onClick={() => onAction("approve", comment, editObjective, overrideNextAgentId || undefined)}
              className="w-full sm:w-auto px-5 py-2.5 bg-black hover:bg-[#222222] text-white font-bold rounded-xl text-xs sm:text-[11px] cursor-pointer transition-colors flex items-center justify-center gap-1.5 shadow-sm"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Approve & Continue</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
