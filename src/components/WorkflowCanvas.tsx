import React, { useState, useRef, useEffect } from "react";
import { Agent, Connection, ExecutionLog } from "../types";
import { Plus, Trash2, Edit, Minimize2, Maximize2, Move, Award, Settings, Layers, Search, Sparkles, Flame, Info, Clock, Cpu, Coins, X, ChevronDown, ChevronUp, CheckCircle2, AlertCircle, PlayCircle, BarChart2, Activity, History } from "lucide-react";
import { loadSettings } from "../lib/keys";
import ModelPicker from "./ModelPicker";
import AgentDetailsModal from "./AgentDetailsModal";

interface WorkflowCanvasProps {
  agents: Agent[];
  connections: Connection[];
  activeAgentId?: string;
  onUpdateAgent: (agentId: string, updates: Partial<Agent>) => void;
  onAddAgent: () => void;
  onDeleteAgent: (agentId: string) => void;
  onConnectAgents: (sourceId: string, targetId: string) => void;
  onDeleteConnection: (connectionId: string) => void;
  logs?: ExecutionLog[];
  onRunAgentNode?: (agentId: string) => void;
}

interface AgentProgressBarProps {
  status: "idle" | "running" | "completed" | "paused" | "failed";
  model: string;
}

function AgentProgressBar({ status, model }: AgentProgressBarProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (status === "idle") {
      setProgress(0);
    } else if (status === "completed") {
      setProgress(100);
    } else if (status === "failed") {
      // Leave progress as is to show failure point, but clamp if somehow empty
      setProgress((prev) => (prev > 0 ? prev : 65));
    } else if (status === "running") {
      setProgress((prev) => (prev > 0 && prev < 95 ? prev : 10));

      const interval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 95) return prev;
          const diff = 95 - prev;
          const increment = Math.max(0.2, diff * 0.05 + Math.random() * 0.5);
          return Math.min(95, prev + increment);
        });
      }, 150);

      return () => clearInterval(interval);
    }
  }, [status]);

  if (status === "idle") {
    return (
      <div className="px-4 pb-3 pt-1" id="agent-progress-idle">
        <div className="w-full h-1 bg-[#F1F1F3] rounded-full overflow-hidden">
          <div className="h-full bg-neutral-200 w-0 transition-all duration-300" />
        </div>
        <div className="flex justify-between items-center mt-1 text-[8px] font-mono text-neutral-400">
          <span>Ready</span>
          <span>0%</span>
        </div>
      </div>
    );
  }

  let barColorClass = "bg-[#71717A]";
  let labelText = "Processing...";
  let statusColorClass = "text-[#71717A]";

  if (status === "running") {
    barColorClass = "bg-gradient-to-r from-emerald-500 to-teal-500 animate-pulse";
    labelText = "Thinking...";
    statusColorClass = "text-emerald-600 font-semibold animate-pulse";
  } else if (status === "completed") {
    barColorClass = "bg-emerald-500";
    labelText = "Completed";
    statusColorClass = "text-emerald-600 font-bold";
  } else if (status === "failed") {
    barColorClass = "bg-rose-500";
    labelText = "Failed";
    statusColorClass = "text-rose-600 font-bold";
  } else if (status === "paused") {
    barColorClass = "bg-amber-500";
    labelText = "Paused";
    statusColorClass = "text-amber-600 font-bold";
  }

  return (
    <div className="px-4 pb-3 pt-1.5 border-t border-[#F1F1F3]/60" id={`agent-progress-${status}`}>
      <div className="w-full h-1 bg-neutral-100 rounded-full overflow-hidden border border-neutral-200/50">
        <div
          className={`h-full ${barColorClass} transition-all duration-300 ease-out`}
          style={{ width: `${progress}%` }}
        />
      </div>
      <div className="flex justify-between items-center mt-1 text-[8px] font-mono">
        <span className={statusColorClass}>{labelText}</span>
        <span className="text-neutral-500 font-semibold">{Math.round(progress)}%</span>
      </div>
    </div>
  );
}

export default function WorkflowCanvas({
  agents,
  connections,
  activeAgentId,
  onUpdateAgent,
  onAddAgent,
  onDeleteAgent,
  onConnectAgents,
  onDeleteConnection,
  logs = [],
  onRunAgentNode,
}: WorkflowCanvasProps) {
  const settings = loadSettings();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [draggedAgentId, setDraggedAgentId] = useState<string | null>(null);
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  
  // Heatmap Overlay state
  const [heatmapMode, setHeatmapMode] = useState<'none' | 'tokens' | 'duration'>('none');

  // Magnetic grid snapping active guidelines state
  const [activeGuidelines, setActiveGuidelines] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });

  // Agent Performance Details dashboard modal states
  const [detailsAgent, setDetailsAgent] = useState<Agent | null>(null);
  const [expandedLogIds, setExpandedLogIds] = useState<Record<string, boolean>>({});

  // Compute aggregated execution metrics for each agent node from run logs
  const agentMetrics = React.useMemo(() => {
    const metrics: Record<string, { totalTokens: number; totalDurationMs: number; count: number }> = {};
    
    // Initialize
    agents.forEach(agent => {
      metrics[agent.id] = { totalTokens: 0, totalDurationMs: 0, count: 0 };
    });

    // Populate from execution logs
    logs.forEach(log => {
      if (!log.agentName) return;
      const agent = agents.find(a => a.name.trim().toLowerCase() === log.agentName?.trim().toLowerCase());
      if (agent) {
        if (log.tokensEstimated) {
          metrics[agent.id].totalTokens += log.tokensEstimated;
        }
        if (log.executionTimeMs) {
          metrics[agent.id].totalDurationMs += log.executionTimeMs;
        }
        if (log.level === 'success' || log.level === 'error') {
          metrics[agent.id].count += 1;
        }
      }
    });

    return metrics;
  }, [agents, logs]);

  const maxMetrics = React.useMemo(() => {
    let maxTokens = 0;
    let maxDurationMs = 0;

    Object.values(agentMetrics).forEach((m: any) => {
      if (m.totalTokens > maxTokens) maxTokens = m.totalTokens;
      if (m.totalDurationMs > maxDurationMs) maxDurationMs = m.totalDurationMs;
    });

    return { maxTokens, maxDurationMs };
  }, [agentMetrics]);
  
  // Link state
  const [linkingSourceId, setLinkingSourceId] = useState<string | null>(null);
  const [isModelPickerOpen, setIsModelPickerOpen] = useState(false);
  const [syncedModels, setSyncedModels] = useState<any[]>([]);

  useEffect(() => {
    try {
      const cached = localStorage.getItem("swarm_fetched_models");
      if (cached) {
        setSyncedModels(JSON.parse(cached));
      }
    } catch (e) {
      console.warn("Could not load cached synced models in select dropdown:", e);
    }
  }, [isModelPickerOpen]);

  const dragStartPos = useRef({ x: 0, y: 0 });
  const panStartPos = useRef({ x: 0, y: 0 });
  const canvasRef = useRef<HTMLDivElement>(null);

  const selectedAgent = agents.find((a) => a.id === selectedAgentId);

  const handleZoomToFit = () => {
    if (agents.length === 0) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    // Calculate bounding box of all agents
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    agents.forEach((agent) => {
      const ax = agent.x ?? 0;
      const ay = agent.y ?? 0;
      if (ax < minX) minX = ax;
      if (ax > maxX) maxX = ax;
      if (ay < minY) minY = ay;
      if (ay > maxY) maxY = ay;
    });

    // Node size is roughly 240px wide and 160px high. Add padding
    const padding = 50;
    minX -= padding;
    minY -= padding;
    maxX += 240 + padding;
    maxY += 160 + padding;

    const width = maxX - minX;
    const height = maxY - minY;

    if (canvasRef.current) {
      const containerWidth = canvasRef.current.clientWidth || 900;
      const containerHeight = canvasRef.current.clientHeight || 500;

      // Desired zoom level to fit bounds
      const nextZoomX = containerWidth / width;
      const nextZoomY = containerHeight / height;
      let nextZoom = Math.min(nextZoomX, nextZoomY);

      // Clamp zoom bounds
      nextZoom = Math.max(0.25, Math.min(1.5, nextZoom));

      // Calculate translation to center the bounding box
      const centerX = minX + width / 2;
      const centerY = minY + height / 2;

      const nextPanX = containerWidth / 2 - centerX * nextZoom;
      const nextPanY = containerHeight / 2 - centerY * nextZoom;

      setZoom(Number(nextZoom.toFixed(2)));
      setPan({ x: Math.round(nextPanX), y: Math.round(nextPanY) });
    }
  };

  // Wheel Zoom supporting smooth mouse wheel coordinate scaling
  useEffect(() => {
    const canvasElement = canvasRef.current;
    if (!canvasElement) return;

    const handleWheelEvent = (e: WheelEvent) => {
      e.preventDefault();
      const zoomFactor = 0.05;
      const delta = e.deltaY < 0 ? 1 : -1;
      
      setZoom((prevZoom) => {
        const nextZoom = Math.max(0.25, Math.min(2.5, prevZoom + delta * zoomFactor));
        return Math.round(nextZoom * 100) / 100;
      });
    };

    canvasElement.addEventListener("wheel", handleWheelEvent, { passive: false });

    return () => {
      canvasElement.removeEventListener("wheel", handleWheelEvent);
    };
  }, []);

  // Keyboard zoom events
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (activeEl && (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.isContentEditable)) {
        return;
      }

      if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        setZoom((prev) => Math.min(2.5, Math.round((prev + 0.1) * 10) / 10));
      } else if (e.key === "-") {
        e.preventDefault();
        setZoom((prev) => Math.max(0.25, Math.round((prev - 0.1) * 10) / 10));
      } else if (e.key === "0") {
        e.preventDefault();
        setZoom(1);
        setPan({ x: 0, y: 0 });
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        handleZoomToFit();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [agents]);

  // Mouse pan handlers for the canvas stage background
  const handleStageMouseDown = (e: React.MouseEvent) => {
    // If clicking on some interactive button or node, skip pan
    if ((e.target as HTMLElement).closest(".canvas-node") || (e.target as HTMLElement).closest(".interactive")) {
      return;
    }
    setIsPanning(true);
    panStartPos.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handleStageMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      setPan({
        x: e.clientX - panStartPos.current.x,
        y: e.clientY - panStartPos.current.y,
      });
    } else if (draggedAgentId) {
      const parentRect = canvasRef.current?.getBoundingClientRect();
      if (parentRect) {
        // Compute coordinates scaled by zoom
        const mouseX = (e.clientX - parentRect.left - pan.x) / zoom;
        const mouseY = (e.clientY - parentRect.top - pan.y) / zoom;

        const rawX = mouseX - dragStartPos.current.x;
        const rawY = mouseY - dragStartPos.current.y;

        let snapX = rawX;
        let snapY = rawY;
        let alignmentX: number | null = null;
        let alignmentY: number | null = null;

        // 1. High-priority: magnetic snapping to alignment matching with other nodes (threshold ~12px)
        for (const other of agents) {
          if (other.id === draggedAgentId) continue;
          if (Math.abs(rawX - other.x) < 12) {
            snapX = other.x;
            alignmentX = other.x;
            break;
          }
        }

        for (const other of agents) {
          if (other.id === draggedAgentId) continue;
          if (Math.abs(rawY - other.y) < 12) {
            snapY = other.y;
            alignmentY = other.y;
            break;
          }
        }

        // 2. Secondary-priority: snap to 24px backdrop grid points if not aligned with other nodes
        if (alignmentX === null) {
          const nearestGridX = Math.round(rawX / 24) * 24;
          if (Math.abs(rawX - nearestGridX) < 10) {
            snapX = nearestGridX;
          }
        }

        if (alignmentY === null) {
          const nearestGridY = Math.round(rawY / 24) * 24;
          if (Math.abs(rawY - nearestGridY) < 10) {
            snapY = nearestGridY;
          }
        }

        const newX = Math.max(25, Math.min(850, Math.round(snapX)));
        const newY = Math.max(25, Math.min(500, Math.round(snapY)));

        onUpdateAgent(draggedAgentId, { x: newX, y: newY });
        setActiveGuidelines({ x: alignmentX, y: alignmentY });
      }
    }
  };

  const handleStageMouseUp = () => {
    setIsPanning(false);
    setDraggedAgentId(null);
    setActiveGuidelines({ x: null, y: null });
  };

  const handleNodeDragStart = (e: React.MouseEvent, agentId: string) => {
    e.stopPropagation();
    setSelectedAgentId(agentId);
    setDraggedAgentId(agentId);

    const agent = agents.find((a) => a.id === agentId);
    if (agent && canvasRef.current) {
      const parentRect = canvasRef.current.getBoundingClientRect();
      // Mouse location inside the node
      const currentMouseXOnCanvas = (e.clientX - parentRect.left - pan.x) / zoom;
      const currentMouseYOnCanvas = (e.clientY - parentRect.top - pan.y) / zoom;
      dragStartPos.current = {
        x: currentMouseXOnCanvas - agent.x,
        y: currentMouseYOnCanvas - agent.y,
      };
    }
  };

  // Node connection linker line creation
  const handleNodeConnectorClick = (e: React.MouseEvent, agentId: string) => {
    e.stopPropagation();
    if (!linkingSourceId) {
      setLinkingSourceId(agentId);
    } else {
      if (linkingSourceId !== agentId) {
        onConnectAgents(linkingSourceId, agentId);
      }
      setLinkingSourceId(null);
    }
  };

  const runAutoLayout = () => {
    if (agents.length === 0) return;

    const simulatedAgents = agents.map((a) => ({
      id: a.id,
      x: a.x,
      y: a.y,
    }));

    const nodeCount = simulatedAgents.length;
    if (nodeCount === 1) {
      onUpdateAgent(simulatedAgents[0].id, { x: 450, y: 250 });
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }

    const velocities: Record<string, { x: number; y: number }> = {};
    simulatedAgents.forEach((a) => {
      velocities[a.id] = { x: 0, y: 0 };
    });

    const k = 220; // Ideal distance between agents
    const gravity = 0.02; // Gravity strength to keep nodes centered
    const damping = 0.82; // Damping to stabilize simulation and prevent oscillation
    const centerX = 450;
    const centerY = 250;

    // Run 160 cooled iteration steps for the Fruchterman-Reingold graph layout
    for (let step = 0; step < 160; step++) {
      const displacements: Record<string, { x: number; y: number }> = {};
      simulatedAgents.forEach((a) => {
        displacements[a.id] = { x: 0, y: 0 };
      });

      // 1. Calculate repulsion forces between all agent nodes
      for (let i = 0; i < nodeCount; i++) {
        for (let j = i + 1; j < nodeCount; j++) {
          const u = simulatedAgents[i];
          const v = simulatedAgents[j];

          let dx = u.x - v.x;
          let dy = u.y - v.y;

          if (dx === 0 && dy === 0) {
            dx = Math.random() * 2 - 1;
            dy = Math.random() * 2 - 1;
          }

          let dist = Math.sqrt(dx * dx + dy * dy);
          dist = Math.max(dist, 10);

          // Fruchterman-Reingold repulsion: k^2 / dist
          const fRepStrength = (k * k) / dist;
          const fRepX = (dx / dist) * fRepStrength;
          const fRepY = (dy / dist) * fRepStrength;

          displacements[u.id].x += fRepX;
          displacements[u.id].y += fRepY;
          displacements[v.id].x -= fRepX;
          displacements[v.id].y -= fRepY;
        }
      }

      // 2. Calculate spring attraction forces along connecting agent relationships
      connections.forEach((conn) => {
        const uIdx = simulatedAgents.findIndex((a) => a.id === conn.source);
        const vIdx = simulatedAgents.findIndex((a) => a.id === conn.target);

        if (uIdx !== -1 && vIdx !== -1) {
          const u = simulatedAgents[uIdx];
          const v = simulatedAgents[vIdx];

          let dx = v.x - u.x;
          let dy = v.y - u.y;

          if (dx === 0 && dy === 0) {
            dx = Math.random() * 2 - 1;
            dy = Math.random() * 2 - 1;
          }

          let dist = Math.sqrt(dx * dx + dy * dy);
          dist = Math.max(dist, 10);

          // Fruchterman-Reingold attraction: dist^2 / k
          const fAttrStrength = (dist * dist) / k;
          const fAttrX = (dx / dist) * fAttrStrength;
          const fAttrY = (dy / dist) * fAttrStrength;

          displacements[u.id].x += fAttrX;
          displacements[u.id].y += fAttrY;
          displacements[v.id].x -= fAttrX;
          displacements[v.id].y -= fAttrY;
        }
      });

      // 3. Move simulated nodes within optimal speed / temperature limits & constrain bounds
      simulatedAgents.forEach((u) => {
        // Apply centering gravity
        displacements[u.id].x += (centerX - u.x) * gravity;
        displacements[u.id].y += (centerY - u.y) * gravity;

        // Apply velocities with damping
        const vel = velocities[u.id];
        vel.x = (vel.x + displacements[u.id].x) * damping;
        vel.y = (vel.y + displacements[u.id].y) * damping;

        // Limit displacement per iteration using a cooling schedule
        const dispDist = Math.sqrt(vel.x * vel.x + vel.y * vel.y);
        if (dispDist > 0) {
          // Temperature decays as simulation settles
          const temp = Math.max(0.1, 1.0 - step / 160) * 16.0;
          const actualDisp = Math.min(dispDist, temp);
          u.x += (vel.x / dispDist) * actualDisp;
          u.y += (vel.y / dispDist) * actualDisp;
        }

        // Clip coords safely inside visual assembly viewport grids
        u.x = Math.max(40, Math.min(800, Math.round(u.x)));
        u.y = Math.max(40, Math.min(460, Math.round(u.y)));
      });
    }

    // Write final stabilized node coordinates back to parent state
    simulatedAgents.forEach((sa) => {
      onUpdateAgent(sa.id, { x: sa.x, y: sa.y });
    });

    // Recenter layout stage viewport to pristine focal zoom
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const cancelLinking = () => {
    setLinkingSourceId(null);
  };

  const isSwarmActive = agents.some((a) => a.status === "running");

  return (
    <div
      id="workflow-canvas-container"
      className="flex-1 bg-[#F9F9FB] overflow-hidden relative flex flex-col h-full border-r border-[#E5E5E7]"
    >
      {/* Floating live execution overlay */}
      {isSwarmActive && (
        <div 
          id="swarm-live-banner" 
          className="absolute top-[80px] left-1/2 -translate-x-1/2 z-30 pointer-events-auto bg-emerald-50 border border-emerald-200/90 ring-4 ring-emerald-500/5 px-4.5 py-3 rounded-2xl flex items-center gap-3.5 shadow-[0_12px_32px_rgba(16,185,129,0.16)] max-w-sm sm:max-w-md w-[85%] sm:w-auto animate-bounce-subtle"
        >
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>
          <div className="flex flex-col text-left">
            <div className="text-[10px] font-sans font-extrabold uppercase tracking-widest text-[#064E3B] flex items-center gap-2 leading-none">
              <span>Swarm Session Active</span>
              <span className="text-[8px] bg-emerald-200/50 text-emerald-900 border border-emerald-300 px-1.5 py-0.5 rounded font-mono font-bold font-sans shrink-0">
                {agents.filter(a => a.status === 'running').length} active
              </span>
            </div>
            <div className="text-[9px] font-mono text-emerald-700/80 mt-1 leading-normal">
              AI Workers processing requirements...
            </div>
          </div>
          <div className="h-6 w-px bg-emerald-200" />
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold text-emerald-800 bg-white/90 border border-emerald-200/60 px-2.5 py-1.5 rounded-xl shrink-0">
            <Cpu className="w-3.5 h-3.5 text-emerald-600 animate-spin-slow" />
            <span>SWARM LIVE</span>
          </div>
        </div>
      )}

      {/* Top action bar of the stage */}
      <div id="canvas-header" className="absolute top-6 left-6 right-6 z-10 flex items-center justify-between pointer-events-none">
        <div className="flex space-x-2 pointer-events-auto bg-white px-3.5 py-2 border border-[#E5E5E7] rounded-full text-xs items-center gap-1.5 shadow-sm">
          <Layers className="w-3.5 h-3.5 text-black" />
          <span className="text-black font-semibold uppercase tracking-wider font-sans text-[10px]">Assembly Canvas</span>
          {linkingSourceId && (
            <span className="text-[#71717A] font-mono text-[10px] animate-pulse">
              [Click targeting agent to link / link flow]
            </span>
          )}
        </div>

        {/* Floating Tool Controls */}
        <div id="canvas-toolbar" className="flex items-center space-x-2 pointer-events-auto">
          <button
            onClick={runAutoLayout}
            id="toolbar-auto-layout"
            className="flex items-center space-x-1.5 px-4 py-2 bg-white border border-[#E5E5E7] hover:border-black text-black font-semibold font-sans rounded-full text-xs shadow-sm cursor-pointer transition-all duration-200"
            title="Auto-arrange and space out agent nodes on canvas using graph layout physics"
          >
            <Sparkles className="w-3.5 h-3.5 text-black" />
            <span>Auto-Layout</span>
          </button>

          {/* Heatmap Overlay Switcher */}
          <div className="flex bg-white border border-[#E5E5E7] p-1 rounded-full shadow-sm items-center gap-1" id="heatmap-toggle-container">
            <button
              onClick={() => setHeatmapMode('none')}
              className={`px-3 py-1.5 rounded-full text-[9px] font-sans font-bold uppercase tracking-wider transition-all duration-150 cursor-pointer ${
                heatmapMode === 'none'
                  ? 'bg-[#F1F1F3] text-black'
                  : 'text-[#71717A] hover:text-black'
              }`}
            >
              Default
            </button>
            <button
              onClick={() => setHeatmapMode('tokens')}
              className={`px-3 py-1.5 rounded-full text-[9px] font-sans font-bold uppercase tracking-wider transition-all duration-150 cursor-pointer flex items-center gap-1 ${
                heatmapMode === 'tokens'
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'text-[#71717A] hover:text-rose-600'
              }`}
              title="Visualize total token usage heatmap"
            >
              <Flame className="w-3 h-3" />
              <span>Tokens</span>
            </button>
            <button
              onClick={() => setHeatmapMode('duration')}
              className={`px-3 py-1.5 rounded-full text-[9px] font-sans font-bold uppercase tracking-wider transition-all duration-150 cursor-pointer flex items-center gap-1 ${
                heatmapMode === 'duration'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-[#71717A] hover:text-amber-600'
              }`}
              title="Visualize total operational duration bottleneck"
            >
              <Flame className="w-3 h-3" />
              <span>Runtime</span>
            </button>
          </div>

          <button
            onClick={onAddAgent}
            id="toolbar-add-agent"
            className="flex items-center space-x-1 px-4 py-2 bg-black hover:bg-[#222222] text-white font-semibold font-sans rounded-full text-xs shadow-sm cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add worker</span>
          </button>

          <div className="flex bg-white border border-[#E5E5E7] rounded-full overflow-hidden divide-x divide-[#E5E5E7] shadow-sm">
            <button
              onClick={() => setZoom((prev) => Math.max(0.25, Math.round((prev - 0.1) * 10) / 10))}
              className="px-3.5 py-2 text-[#71717A] hover:text-black cursor-pointer"
              title="Zoom Out (Shortcut: -)"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            <span className="px-3 py-2 text-black text-xs font-mono select-none min-w-[50px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoom((prev) => Math.min(2.5, Math.round((prev + 0.1) * 10) / 10))}
              className="px-3.5 py-2 text-[#71717A] hover:text-black cursor-pointer"
              title="Zoom In (Shortcut: +)"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleZoomToFit}
              className="px-3 py-2 text-[10px] text-[#71717A] hover:text-black cursor-pointer font-sans font-semibold"
              title="Zoom to Fit Workflow (Shortcut: F)"
            >
              Fit
            </button>
            <button
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="px-3 py-2 text-[10px] text-[#A1A1A1] hover:text-black cursor-pointer font-sans font-semibold"
              title="Recenter Stage (Shortcut: 0)"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Main Graph Canvas stage backdrop */}
      <div
        id="graph-canvas-stage"
        ref={canvasRef}
        onMouseDown={handleStageMouseDown}
        onMouseMove={handleStageMouseMove}
        onMouseUp={handleStageMouseUp}
        onMouseLeave={handleStageMouseUp}
        className="flex-1 w-full h-full cursor-grab active:cursor-grabbing relative overflow-hidden flex items-center justify-center"
        style={{
          backgroundImage: "radial-gradient(#E5E5E7 1.2px, transparent 1.2px)",
          backgroundSize: "24px 24px",
          backgroundPosition: `${pan.x}px ${pan.y}px`,
        }}
      >
        {/* Scaled/panned layer */}
        <div
          id="zoomable-canvas-stage"
          className="absolute inset-0 origin-center select-none"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          }}
        >
          {/* SVG Connector Lines Container */}
          <svg className="absolute inset-0 w-[2000px] h-[2000px] pointer-events-none overflow-visible">
            <defs>
              <marker
                id="arrow"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#A1A1A1" opacity="0.6" />
              </marker>
              <marker
                id="arrow-active"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#000000" />
              </marker>
            </defs>

            {/* Magnetic Snapping Grid Alignment Guidelines */}
            {draggedAgentId && activeGuidelines.x !== null && (
              <g id="alignment-guide-v">
                <line
                  x1={activeGuidelines.x + 90}
                  y1={0}
                  x2={activeGuidelines.x + 90}
                  y2={2000}
                  stroke="#3B82F6"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                  className="opacity-70"
                />
                <circle
                  cx={activeGuidelines.x + 90}
                  cy={(agents.find(a => a.id === draggedAgentId)?.y ?? 0) + 38}
                  r="3.5"
                  fill="#2563EB"
                  className="animate-ping"
                />
                <circle
                  cx={activeGuidelines.x + 90}
                  cy={(agents.find(a => a.id === draggedAgentId)?.y ?? 0) + 38}
                  r="2.5"
                  fill="#2563EB"
                />
              </g>
            )}
            {draggedAgentId && activeGuidelines.y !== null && (
              <g id="alignment-guide-h">
                <line
                  x1={0}
                  y1={activeGuidelines.y + 38}
                  x2={2000}
                  y2={activeGuidelines.y + 38}
                  stroke="#3B82F6"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                  className="opacity-70"
                />
                <circle
                  cx={(agents.find(a => a.id === draggedAgentId)?.x ?? 0) + 90}
                  cy={activeGuidelines.y + 38}
                  r="3.5"
                  fill="#2563EB"
                  className="animate-ping"
                />
                <circle
                  cx={(agents.find(a => a.id === draggedAgentId)?.x ?? 0) + 90}
                  cy={activeGuidelines.y + 38}
                  r="2.5"
                  fill="#2563EB"
                />
              </g>
            )}

            {/* Render Links / Wires */}
            {connections.map((conn) => {
              const sourceAgent = agents.find((a) => a.id === conn.source);
              const targetAgent = agents.find((a) => a.id === conn.target);

              if (!sourceAgent || !targetAgent) return null;

              // Compute starting / ending positions (using center or left/right anchors)
              // Node width is roughly ~180px, height ~76px
              const startX = sourceAgent.x + 180;
              const startY = sourceAgent.y + 38;
              const endX = targetAgent.x;
              const endY = targetAgent.y + 38;

              // Curved bezier path anchors
              const dx = Math.abs(endX - startX) * 0.5;
              const pathData = `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;

              const isLinkActive =
                activeAgentId === conn.source || sourceAgent.status === "running" || targetAgent.status === "running";

              return (
                <g key={conn.id} className="group pointer-events-auto">
                  {/* Invisible thicker interaction wire */}
                  <path
                    d={pathData}
                    fill="none"
                    stroke="transparent"
                    strokeWidth="10"
                    className="cursor-pointer"
                    onClick={() => onDeleteConnection(conn.id)}
                    title="Click to Delete Connection"
                  />
                  {/* Visible rendered connection path */}
                  <path
                    d={pathData}
                    fill="none"
                    stroke={isLinkActive ? "#000000" : "#D1D1D6"}
                    strokeWidth={isLinkActive ? "2" : "1"}
                    markerEnd={isLinkActive ? "url(#arrow-active)" : "url(#arrow)"}
                    className="transition-all duration-300"
                  />
                  {/* Glowing execution stream particles */}
                  {isLinkActive && (
                    <path
                      d={pathData}
                      fill="none"
                      stroke="#8E8E93"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeDasharray="6 30"
                      className="animate-[dash_1.8s_linear_infinite]"
                      style={{
                        animation: "dash 1.5s linear infinite",
                      }}
                    />
                  )}
                  {/* Edge label */}
                  {conn.label && (
                    <foreignObject
                      x={(startX + endX) / 2 - 50}
                      y={(startY + endY) / 2 - 10}
                      width="100"
                      height="20"
                      className="overflow-visible pointer-events-none"
                    >
                      <div className="bg-white border border-[#E5E5E7] text-[9px] font-sans font-medium text-[#71717A] px-1.5 py-0.5 rounded shadow-sm text-center truncate">
                        {conn.label}
                      </div>
                    </foreignObject>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Render draggable Agent Nodes */}
          {agents.map((agent) => {
            const isAgentRunning = agent.status === "running";
            const isAgentActive = activeAgentId === agent.id || agent.id === selectedAgentId;

            // Calculate active heatmap ratios to identify bottleneck nodes
            const metrics = agentMetrics[agent.id];
            const tokensRatio = maxMetrics.maxTokens > 0 ? (metrics?.totalTokens ?? 0) / maxMetrics.maxTokens : 0;
            const durationRatio = maxMetrics.maxDurationMs > 0 ? (metrics?.totalDurationMs ?? 0) / maxMetrics.maxDurationMs : 0;

            let heatmapBorderClass = "";
            let heatmapShadowClass = "";
            let heatmapBgStyle: React.CSSProperties = {};

            if (heatmapMode === "tokens" && metrics && metrics.totalTokens > 0) {
              if (tokensRatio === 1) {
                heatmapBorderClass = "border-rose-500 ring-2 ring-rose-500/30";
                heatmapShadowClass = "shadow-[0_0_20px_rgba(244,63,94,0.35)] scale-[1.03]";
              } else {
                heatmapBorderClass = "border-rose-300/80";
              }
              heatmapBgStyle = { backgroundColor: `rgba(254, 242, 242, ${0.15 + tokensRatio * 0.85})` };
            } else if (heatmapMode === "duration" && metrics && metrics.totalDurationMs > 0) {
              if (durationRatio === 1) {
                heatmapBorderClass = "border-amber-500 ring-2 ring-amber-500/30";
                heatmapShadowClass = "shadow-[0_0_20px_rgba(245,158,11,0.35)] scale-[1.03]";
              } else {
                heatmapBorderClass = "border-amber-300/80";
              }
              heatmapBgStyle = { backgroundColor: `rgba(254, 243, 199, ${0.15 + durationRatio * 0.85})` };
            }

            return (
              <div
                key={agent.id}
                id={`node-${agent.id}`}
                className={`canvas-node group absolute w-[180px] bg-white border rounded-2xl shadow-sm transition-all duration-200 ${
                  isAgentRunning
                    ? "border-black ring-2 ring-black/10 shadow-md scale-[1.02]"
                    : isAgentActive
                    ? "border-black shadow-md scale-[1.02]"
                    : heatmapBorderClass
                    ? `${heatmapBorderClass} ${heatmapShadowClass}`
                    : "border-[#E5E5E7] hover:border-[#A1A1A1] hover:shadow-md"
                }`}
                style={{
                  left: agent.x,
                  top: agent.y,
                  cursor: draggedAgentId ? "grabbing" : "grab",
                  ...heatmapBgStyle,
                }}
                onMouseDown={(e) => handleNodeDragStart(e, agent.id)}
              >
                {/* Hover History Popover */}
                <div 
                  id={`history-popover-${agent.id}`}
                  className="absolute left-1/2 -translate-x-1/2 bottom-[104%] mb-2.5 opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all duration-300 transform scale-95 origin-bottom group-hover:scale-100 z-50 w-[230px] bg-neutral-900 border border-neutral-800 text-white rounded-xl shadow-[0_12px_36px_rgba(0,0,0,0.3)] p-3 flex flex-col gap-2 font-sans"
                >
                  <div className="flex items-center justify-between border-b border-neutral-800 pb-2 mb-1 text-[9px] uppercase tracking-wider text-neutral-400 font-extrabold">
                    <span className="flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-emerald-400 animate-spin-slow" />
                      <span>Execution Outcomes</span>
                    </span>
                    <span className="font-mono text-[8px] bg-neutral-800/80 text-emerald-300 border border-emerald-900/30 px-1.5 py-0.5 rounded">
                      {agent.history && agent.history.length ? `${agent.history.length} runs` : "no runs"}
                    </span>
                  </div>

                  <div className="max-h-[150px] overflow-y-auto space-y-2 pr-0.5 scrollbar-thin scrollbar-thumb-neutral-800" id={`history-popover-list-${agent.id}`}>
                    {!agent.history || agent.history.length === 0 ? (
                      <div className="text-[10px] text-neutral-500 italic py-3 text-center leading-normal">
                        No previous runs logged.<br />Start pipeline swarm execution to build outcomes.
                      </div>
                    ) : (
                      [...agent.history].slice(-4).reverse().map((h, i) => (
                        <div key={i} className="flex flex-col gap-0.5 border-b border-neutral-800/40 pb-2 last:border-0 last:pb-0 text-left">
                          <div className="flex items-center justify-between text-[8px]">
                            <span className="font-mono text-neutral-500 font-bold">{h.timestamp}</span>
                            <span className={`px-1.5 py-0.5 rounded text-[7px] font-extrabold uppercase tracking-wider ${
                              h.status === "completed" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/15" :
                              h.status === "failed" ? "bg-rose-500/10 text-rose-400 border border-rose-500/15" :
                              h.status === "running" ? "bg-amber-500/10 text-amber-400 border border-amber-500/15" : "bg-neutral-800 text-neutral-400"
                            }`}>
                              {h.status}
                            </span>
                          </div>
                          <div className="text-[9.5px] text-neutral-300 font-mono leading-relaxed truncate" title={h.outcome}>
                            {h.outcome}
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {agent.history && agent.history.length > 4 && (
                    <div className="text-[7.5px] text-neutral-500 text-center font-bold uppercase tracking-widest pt-1.5 border-t border-neutral-800/60 leading-none">
                      + {agent.history.length - 4} more results in Details
                    </div>
                  )}
                  {/* Popover Arrow */}
                  <div className="absolute top-full left-1/2 -translate-x-1/2 w-2 h-2 bg-neutral-900 rotate-45 border-r border-b border-neutral-800 -mt-1" />
                </div>
                {/* Heatmap absolute bottleneck badges */}
                {heatmapMode === 'tokens' && tokensRatio === 1 && metrics && metrics.totalTokens > 0 && (
                  <span className="absolute -top-2.5 right-4 bg-rose-600 border border-rose-400 text-white text-[8px] font-sans font-extrabold uppercase px-2 py-0.5 rounded-full shadow-md z-25 flex items-center gap-0.5 animate-pulse">
                    <Flame className="w-2.5 h-2.5 fill-white" />
                    <span>Token Peak</span>
                  </span>
                )}
                {heatmapMode === 'duration' && durationRatio === 1 && metrics && metrics.totalDurationMs > 0 && (
                  <span className="absolute -top-2.5 right-4 bg-amber-600 border border-amber-400 text-white text-[8px] font-sans font-extrabold uppercase px-2 py-0.5 rounded-full shadow-md z-25 flex items-center gap-0.5 animate-pulse">
                    <Flame className="w-2.5 h-2.5 fill-white" />
                    <span>Speed Peak</span>
                  </span>
                )}

                {/* Connector Nodes (Anchors/terminals) */}
                {/* Input port */}
                <div
                  className="interactive absolute -left-1.5 top-11 w-3.5 h-3.5 rounded-full bg-white border border-[#E5E5E7] hover:border-black hover:bg-[#F1F1F3] cursor-pointer flex items-center justify-center shadow-sm z-10 transition-colors"
                  onClick={(e) => handleNodeConnectorClick(e, agent.id)}
                  title="Direct entry point port"
                >
                  <div className="w-1.5 h-1.5 bg-[#A1A1A1] rounded-full" />
                </div>

                {/* Output port */}
                <div
                  className={`interactive absolute -right-1.5 top-11 w-3.5 h-3.5 rounded-full border cursor-pointer flex items-center justify-center shadow-sm z-10 transition-colors ${
                    linkingSourceId === agent.id
                      ? "bg-black border-black scale-110"
                      : "bg-white border-[#E5E5E7] hover:border-black hover:bg-[#F1F1F3]"
                  }`}
                  onClick={(e) => handleNodeConnectorClick(e, agent.id)}
                  title="Forward result edge port"
                >
                  <div className={`w-1.5 h-1.5 rounded-full ${linkingSourceId === agent.id ? "bg-white" : "bg-[#A1A1A1]"}`} />
                </div>

                {/* Node Main Info */}
                <div className="p-4 select-none">
                  {/* Header info */}
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`inline-flex items-center gap-1 text-[8px] font-sans font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                        agent.status === "running"
                          ? "bg-green-50 text-green-700 border-green-200"
                          : agent.status === "completed"
                          ? "bg-blue-50 text-blue-700 border-blue-200/65"
                          : agent.status === "failed"
                          ? "bg-red-50 text-red-700 border-red-200"
                          : "bg-[#F1F1F3] text-[#71717A] border-[#E5E5E7]"
                      }`}
                    >
                      {(agent.status === "running" || agent.status === "completed" || agent.status === "failed") && (
                        <span className="relative flex h-1.5 w-1.5 shrink-0">
                          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                            agent.status === "running"
                              ? "bg-green-400"
                              : agent.status === "completed"
                              ? "bg-blue-400"
                              : "bg-red-400"
                          }`}></span>
                          <span className={`relative inline-flex rounded-full h-1.5 w-1.5 ${
                            agent.status === "running"
                              ? "bg-green-500"
                              : agent.status === "completed"
                              ? "bg-blue-500"
                              : "bg-red-500"
                          }`}></span>
                        </span>
                      )}
                      <span>{agent.status}</span>
                    </span>
                    <span className="text-[9px] font-mono text-[#A1A1A1] truncate max-w-[80px]">
                      {agent.model.replace("-latest", "").replace("-preview", "")}
                    </span>
                  </div>

                  {/* Role and Title */}
                  <div className="font-sans text-xs font-bold text-black truncate pr-4">
                    {agent.name}
                  </div>
                  <div className="text-[10px] text-[#71717A] truncate pr-4 mt-0.5">
                    {agent.role}
                  </div>

                  {/* Heatmap Metrics Overlay Pill */}
                  {heatmapMode === 'tokens' && (
                    <div className="mt-2.5 text-[9px] bg-rose-50/85 border border-rose-200 text-rose-700 px-2 py-1 rounded-lg font-sans font-semibold flex items-center justify-between shadow-xs z-10 animate-fade-in">
                      <span className="flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-rose-500 fill-rose-200/50" />
                        <span>{(metrics?.totalTokens ?? 0).toLocaleString()} tokens</span>
                      </span>
                      {maxMetrics.maxTokens > 0 && (
                        <span className="text-[7.5px] opacity-75">
                          {Math.round(tokensRatio * 100)}%
                        </span>
                      )}
                    </div>
                  )}

                  {heatmapMode === 'duration' && (
                    <div className="mt-2.5 text-[9px] bg-amber-50/85 border border-amber-200 text-amber-700 px-2 py-1 rounded-lg font-sans font-semibold flex items-center justify-between shadow-xs z-10 animate-fade-in">
                      <span className="flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-200/50" />
                        <span>{(((metrics?.totalDurationMs ?? 0) / 1000)).toFixed(1)}s runtime</span>
                      </span>
                      {maxMetrics.maxDurationMs > 0 && (
                        <span className="text-[7.5px] opacity-75">
                          {Math.round(durationRatio * 100)}%
                        </span>
                      )}
                    </div>
                  )}

                  {/* Objective brief overview */}
                  <div className="text-[9px] text-[#71717A] leading-relaxed mt-2.5 border-t border-[#F1F1F3] pt-2.5 font-sans line-clamp-2">
                    {agent.objective}
                  </div>
                </div>

                {/* Footer buttons row */}
                <div className="px-4 pb-3 flex items-center justify-between border-t border-[#F1F1F3] pt-2.5 text-[10px] text-[#71717A]">
                  <div className="flex items-center gap-1.5">
                    {agent.tools.slice(0, 1).map((t, idx) => (
                      <span
                        key={idx}
                        className="bg-[#F9F9FB] border border-[#E5E5E7] text-[#71717A] font-sans text-[8px] px-1.5 py-0.5 rounded truncate max-w-[70px]"
                      >
                        {t}
                      </span>
                    ))}
                    {agent.tools.length > 1 && (
                      <span className="text-[8px] text-[#A1A1A1] font-sans">+{agent.tools.length - 1}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onRunAgentNode && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onRunAgentNode(agent.id);
                        }}
                        disabled={agent.status === "running"}
                        className="interactive text-emerald-600 hover:text-emerald-700 disabled:text-neutral-400 bg-emerald-50/50 hover:bg-emerald-50 disabled:bg-neutral-50 border border-emerald-100/30 px-1.5 py-0.5 rounded text-[8px] font-sans font-bold transition-all flex items-center gap-0.5 cursor-pointer disabled:cursor-not-allowed"
                        title="Execute this specific agent node independently"
                        id={`run-node-btn-${agent.id}`}
                      >
                        <PlayCircle className="w-2.5 h-2.5" />
                        <span>Run</span>
                      </button>
                    )}

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDetailsAgent(agent);
                      }}
                      className="interactive text-blue-600 hover:text-blue-700 bg-blue-50/50 hover:bg-blue-50 border border-blue-100/30 px-1.5 py-0.5 rounded text-[8px] font-sans font-bold transition-all flex items-center gap-0.5 cursor-pointer"
                      title="View model telemetry metrics and historical execution trace logs"
                      id={`details-btn-${agent.id}`}
                    >
                      <Activity className="w-2.5 h-2.5" />
                      <span>Details</span>
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteAgent(agent.id);
                      }}
                      className="interactive text-[#A1A1A1] hover:text-red-700 p-0.5 hover:bg-[#F9F9FB] rounded cursor-pointer transition-colors"
                      title="Terminate agent node"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {/* Visual dynamic progress bar */}
                <AgentProgressBar status={agent.status} model={agent.model} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Grid Canvas Overlay - User Node Inspector Details Panel (Right vertical side-drawer) */}
      {selectedAgent && (
        <div
          id="canvas-inspector-drawer"
          className="bg-white border-l border-[#E5E5E7] p-6 absolute top-0 right-0 bottom-0 w-[380px] max-w-full z-20 flex flex-col shadow-[rgba(0,0,0,0.12)_0px_8px_32px] h-full transition-all duration-300 transform translate-x-0"
        >
          {/* Header Section */}
          <div className="flex flex-col space-y-3 pb-4 border-b border-[#F1F1F3]">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="text-[9px] bg-black text-white px-2 py-0.5 rounded font-sans font-bold uppercase tracking-wider">
                  Node Inspector
                </span>
                <span className="text-xs text-[#71717A] font-mono">#{selectedAgent.id.substring(0, 8)}</span>
              </div>
              <button
                onClick={() => setSelectedAgentId(null)}
                className="h-7 w-7 flex items-center justify-center rounded-full hover:bg-[#F1F1F3] text-[#71717A] hover:text-black hover:rotate-90 transition-all duration-200 cursor-pointer text-lg font-bold"
                title="Close Inspector"
              >
                &times;
              </button>
            </div>
            
            <div>
              <h3 className="text-sm font-bold text-black truncate">{selectedAgent.name || "Unnamed Agent"}</h3>
              <p className="text-[10px] text-[#71717A] mt-0.5 font-sans leading-relaxed">Customize role titles, orchestrator models, targets, and system directions live.</p>
            </div>
          </div>

          {/* Form scroll area */}
          <div className="flex-1 overflow-y-auto py-5 space-y-5 pr-1">
            {/* Field 1: edit Title */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-[#71717A] uppercase tracking-wider font-sans block font-semibold">Agent Role Title</label>
              <input
                type="text"
                value={selectedAgent.name}
                onChange={(e) => onUpdateAgent(selectedAgent.id, { name: e.target.value })}
                className="w-full px-3 py-2 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] text-xs text-black rounded-lg focus:border-black focus:bg-white outline-none transition-all duration-200 font-sans"
              />
            </div>

            {/* Field 2: edit Model */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[10px] text-[#71717A] uppercase tracking-wider font-sans block font-semibold">Model Engine</label>
                <span className="text-[9px] text-[#A1A1A1] font-sans lowercase">api live sync</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={selectedAgent.model}
                  onChange={(e) => onUpdateAgent(selectedAgent.id, { model: e.target.value })}
                  className="flex-1 px-3 py-2 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] text-xs text-black rounded-lg focus:border-black focus:bg-white outline-none transition-all duration-200 cursor-pointer font-sans"
                >
                  {syncedModels.length > 0 && (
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
                  )}
                  <optgroup label="Core Cloud Intelligence">
                    <option value="gemini-3.5-flash">Google Gemini 3.5 Flash</option>
                    <option value="claude-3-5-sonnet">Anthropic Claude 3.5 Sonnet</option>
                    <option value="gpt-4o">OpenAI GPT-4o Enterprise</option>
                    <option value="deepseek-reasoner">DeepSeek R1 (C-Reasoner)</option>
                  </optgroup>
                  {settings.customLocalModels && settings.customLocalModels!.length > 0 && (
                    <optgroup label="Your Custom Local Models">
                      {settings.customLocalModels!.map((m) => (
                        <option key={m.id} value={m.name}>
                          {m.name} (Local: {m.endpoint.substring(0, 20)}...)
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label="Default Local Sandbox">
                    <option value="llama3-70b">Ollama Llama3 70B (Local Fallback)</option>
                  </optgroup>
                  {!["gemini-3.5-flash", "claude-3-5-sonnet", "gpt-4o", "deepseek-reasoner", "llama3-70b"].includes(selectedAgent.model) && 
                   !settings.customLocalModels?.some(m => m.name === selectedAgent.model) && 
                   !syncedModels.some(m => m.id === selectedAgent.model) && (
                    <optgroup label="Selected Engine">
                      <option value={selectedAgent.model}>{selectedAgent.model}</option>
                    </optgroup>
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => setIsModelPickerOpen(true)}
                  className="p-2.5 bg-black hover:bg-[#222222] text-white rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer shadow-sm"
                  title="Search & Refresh Models Live"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Recommended agent engines show dynamically aligned on configured API keys */}
              <div className="mt-2.5 p-2 bg-[#F9F9FB] rounded-xl border border-[#E5E5E7] space-y-2">
                <span className="text-[9px] font-bold text-[#71717A] uppercase tracking-wider block">Recommended Agent Engines</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: "gemini-3.5-flash", name: "Gemini 3.5 Flash", provider: "Gemini", hasKey: !!settings.geminiKey },
                    { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro", provider: "Gemini", hasKey: !!settings.geminiKey },
                    { id: "gpt-4o-mini", name: "GPT-4o Mini", provider: "OpenAI", hasKey: !!settings.openaiKey },
                    { id: "gpt-4o", name: "GPT-4o", provider: "OpenAI", hasKey: !!settings.openaiKey },
                    { id: "claude-3-5-sonnet", name: "Claude 3.5 Sonnet", provider: "Anthropic", hasKey: !!settings.anthropicKey },
                    { id: "deepseek-reasoner", name: "DeepSeek R1", provider: "DeepSeek", hasKey: !!settings.deepseekKey },
                    { id: "deepseek-chat", name: "DeepSeek Chat", provider: "DeepSeek", hasKey: !!settings.deepseekKey },
                  ].map((model) => {
                    const isSelected = selectedAgent.model === model.id;
                    const isKeyConfigured = model.provider === "Gemini" || model.hasKey;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => onUpdateAgent(selectedAgent.id, { model: model.id })}
                        className={`text-[9.5px] px-2 py-1 rounded-lg border font-sans cursor-pointer flex items-center gap-1.5 transition-all ${
                          isSelected
                            ? "bg-black text-white border-black font-semibold"
                            : "bg-white hover:bg-[#F1F1F3] text-neutral-800 border-[#E5E5E7]"
                        }`}
                        title={isKeyConfigured ? `${model.name} (API Key Configured)` : `${model.name} (Requires Provider API key setup)`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${isKeyConfigured ? "bg-emerald-500 animate-pulse" : "bg-neutral-300"}`} />
                        {model.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Field 3: edit Objective */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-[#71717A] uppercase tracking-wider font-sans block font-semibold">Objective Target</label>
              <input
                type="text"
                value={selectedAgent.objective}
                onChange={(e) => onUpdateAgent(selectedAgent.id, { objective: e.target.value })}
                className="w-full px-3 py-2 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] text-xs text-black rounded-lg focus:border-black focus:bg-white outline-none transition-all duration-200 font-sans"
              />
            </div>

            {/* Prompt Editor */}
            <div className="space-y-1.5 flex flex-col">
              <label className="text-[10px] text-[#71717A] uppercase tracking-wider font-sans block font-semibold">System Prompt / Instructions</label>
              <textarea
                value={selectedAgent.systemInstruction}
                onChange={(e) => onUpdateAgent(selectedAgent.id, { systemInstruction: e.target.value })}
                rows={8}
                className="w-full p-3 bg-[#F9F9FB] border border-[#E5E5E7] hover:border-[#A1A1A1] text-xs text-black rounded-lg focus:border-black focus:bg-white outline-none resize-none leading-relaxed font-mono min-h-[140px]"
                placeholder="Declare active instructions, roles, parameters, and constraints for this node..."
              />
            </div>
          </div>

          {/* Actions Footer */}
          <div className="pt-4 border-t border-[#F1F1F3] flex flex-col space-y-2 shrink-0">
            {onRunAgentNode && (
              <button
                onClick={() => onRunAgentNode(selectedAgent.id)}
                disabled={selectedAgent.status === "running"}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-neutral-100 text-white disabled:text-neutral-400 font-bold rounded-lg text-xs transition-all cursor-pointer text-center flex items-center justify-center gap-1.5 shadow-sm disabled:cursor-not-allowed"
                id="sidebar-run-btn"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span>Execute Node Independently</span>
              </button>
            )}
            <button
              onClick={() => setDetailsAgent(selectedAgent)}
              className="w-full py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 hover:text-blue-800 border border-blue-200/60 font-bold rounded-lg text-xs transition-colors cursor-pointer text-center flex items-center justify-center gap-1.5 shadow-xs"
              id="sidebar-details-btn"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Analyze Performance & Logs</span>
            </button>
            <button
              onClick={cancelLinking}
              className="w-full py-2 bg-[#F9F9FB] hover:bg-[#F1F1F3] text-[#71717A] hover:text-black border border-[#E5E5E7] font-semibold rounded-lg text-xs transition-colors cursor-pointer text-center"
            >
              Cancel Port Linking
            </button>
            <button
              onClick={() => setSelectedAgentId(null)}
              className="w-full py-2.5 bg-black hover:bg-[#222222] text-white font-bold rounded-lg text-xs transition-colors cursor-pointer text-center"
            >
              Save & Apply Settings
            </button>
          </div>
        </div>
      )}
      {selectedAgent && (
        <ModelPicker
          isOpen={isModelPickerOpen}
          onClose={() => setIsModelPickerOpen(false)}
          onSelectModel={(modelId) => onUpdateAgent(selectedAgent.id, { model: modelId })}
          selectedModel={selectedAgent.model}
        />
      )}
      {detailsAgent && (
        <AgentDetailsModal
          detailsAgent={detailsAgent}
          onClose={() => setDetailsAgent(null)}
          logs={logs}
          onRunAgentNode={onRunAgentNode}
        />
      )}
    </div>
  );
}
