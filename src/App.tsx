import React, { useState, useEffect, useCallback, useRef } from "react";
import { Agent, Connection, WorkspaceFile, ExecutionLog, BudgetSettings, MemoryState } from "./types";
import { loadSettings } from "./lib/keys";
import SidebarMain from "./components/SidebarMain";
import WorkflowCanvas from "./components/WorkflowCanvas";
import RightWorkspacePanel from "./components/RightWorkspacePanel";
import SettingsModal from "./components/SettingsModal";
import HumanInTheLoopModal from "./components/HumanInTheLoopModal";
import Dashboard from "./components/Dashboard";
import { Play, Sparkles, Cpu, Menu, PanelLeftOpen, Activity, Database, Zap } from "lucide-react";

function cleanAndParseJSON(str: string): any {
  let cleaned = str.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(json)?\n?/i, "");
    cleaned = cleaned.replace(/```$/, "");
  }
  return JSON.parse(cleaned.trim());
}

export function getModelProviderInfo(modelName: string) {
  const modelLower = (modelName || "").toLowerCase();
  
  if (modelLower.includes("claude") || modelLower.includes("haiku") || modelLower.includes("opus") || modelLower.includes("anthropic")) {
    return {
      provider: "Anthropic",
      badgeClass: "bg-[#FBF0EA] text-[#D97706] border-[#F5D0C0]/60",
      barClass: "bg-amber-500",
      icon: "🟠",
    };
  }
  if (modelLower.startsWith("gpt-") || modelLower.startsWith("o1-") || modelLower === "o1" || modelLower.startsWith("o3-")) {
    return {
      provider: "OpenAI",
      badgeClass: "bg-[#E6F4EA] text-[#137333] border-[#CEEAD6]/60",
      barClass: "bg-emerald-500",
      icon: "🟢",
    };
  }
  if (modelLower.includes("deepseek")) {
    return {
      provider: "DeepSeek",
      badgeClass: "bg-[#E8F0FE] text-[#1A73E8] border-[#D2E3FC]/60",
      barClass: "bg-blue-600",
      icon: "🔵",
    };
  }
  if (modelLower.includes("groq") || modelLower.includes("mixtral") || modelLower.includes("gemma2") || modelLower.includes("llama-3.3")) {
    return {
      provider: "Groq Cloud",
      badgeClass: "bg-[#F3E8FF] text-[#7C3AED] border-[#E9D5FF]/60",
      barClass: "bg-purple-600",
      icon: "⚡",
    };
  }
  if (modelLower.includes("/") || modelLower.includes("meta-") || modelLower.includes("cohere") || modelLower.includes("mistralai/")) {
    return {
      provider: "OpenRouter",
      badgeClass: "bg-[#FFF4E5] text-[#E65100] border-[#FFE0B2]/60",
      barClass: "bg-orange-500",
      icon: "🌌",
    };
  }
  if (modelLower.includes("llama") || modelLower.includes("ollama") || modelLower.includes("mistral") || modelLower.includes("gemma") || modelLower.includes("phi") || modelLower.includes("local")) {
    const keys = loadSettings();
    const isCloud = !!keys.ollamaKey;
    return {
      provider: isCloud ? "Ollama Cloud" : "Local Sandbox",
      badgeClass: isCloud
        ? "bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]/70"
        : "bg-zinc-100 text-zinc-800 border-zinc-200/60",
      barClass: isCloud ? "bg-blue-600" : "bg-zinc-600",
      icon: isCloud ? "☁️" : "💻",
    };
  }
  // Default to Google Gemini
  return {
    provider: "Google Gemini",
    badgeClass: "bg-[#E8F4FD] text-[#0B57D0] border-[#D3E3FD]/60",
    barClass: "bg-[#1A73E8]",
    icon: "✨",
  };
}

export function getModelEstimatedDuration(modelName: string): number {
  const modelLower = (modelName || "").toLowerCase();
  
  if (modelLower.includes("deepseek-reasoner") || modelLower.includes("r1")) {
    return 14.0;
  }
  if (modelLower.includes("deepseek")) {
    return 12.0;
  }
  if (modelLower.includes("claude-3-5-sonnet") || modelLower.includes("claude")) {
    return 9.5;
  }
  if (modelLower.includes("gpt-4o") || modelLower.includes("gpt-")) {
    return 8.0;
  }
  if (modelLower.includes("gemini-1.5-pro") || modelLower.includes("gemini-2.5-pro")) {
    return 7.0;
  }
  if (modelLower.includes("gemini-3.5-flash") || modelLower.includes("flash")) {
    return 3.5;
  }
  return 6.0; // default fallback
}

export default function App() {
  // Swarm State Store
  const [agents, setAgents] = useState<Agent[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [logs, setLogs] = useState<ExecutionLog[]>([]);
  const [memory, setMemory] = useState<MemoryState>({
    shortTerm: [],
    longTerm: [],
    sharedMemory: "",
  });

  const [budget, setBudget] = useState<BudgetSettings>({
    maxCost: 5.0,
    maxTokens: 100000,
    maxRuntime: 120,
    currentCost: 0.0,
    currentTokens: 1000,
    currentRuntime: 0,
  });

  // UI Control states
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [topology, setTopology] = useState("");
  const [workflowNotes, setWorkflowNotes] = useState("");
  const [activeAgentId, setActiveAgentId] = useState<string | undefined>(undefined);
  const [isOrchestrating, setIsOrchestrating] = useState(false);
  const [orchestrationModelName, setOrchestrationModelName] = useState("gemini-3.5-flash");
  const [orchestrationElapsed, setOrchestrationElapsed] = useState(0);
  const [executionStatus, setExecutionStatus] = useState<"idle" | "running" | "paused" | "completed" | "failed">("idle");

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [hasKeysConfigured, setHasKeysConfigured] = useState(false);

  // Human-in-the-loop triggers
  const [isHumanModalOpen, setIsHumanModalOpen] = useState(false);
  const [humanPendingAgent, setHumanPendingAgent] = useState<Agent | null>(null);
  const [humanPendingPreceding, setHumanPendingPreceding] = useState<any[]>([]);
  const [humanPendingFiles, setHumanPendingFiles] = useState<WorkspaceFile[]>([]);

  // Timer Ref for tracking Runtime Metrics
  const runTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Load custom credentials status
  useEffect(() => {
    const creds = loadSettings();
    setHasKeysConfigured(
      !!creds.geminiKey ||
      !!creds.openRouterKey ||
      !!creds.openaiKey ||
      !!creds.anthropicKey ||
      !!creds.groqKey ||
      !!creds.deepseekKey ||
      !!creds.ollamaKey
    );
    setOrchestrationModelName(creds.orchestratorModel || "gemini-3.5-flash");
  }, [isSettingsOpen]);

  // Handle runtime counter increment automatically when running
  useEffect(() => {
    if (executionStatus === "running") {
      runTimerRef.current = setInterval(() => {
        setBudget((prev) => {
          if (prev.currentRuntime >= prev.maxRuntime) {
            handleTimeoutHalt();
            return prev;
          }
          return { ...prev, currentRuntime: prev.currentRuntime + 1 };
        });
      }, 1000);
    } else {
      if (runTimerRef.current) {
        clearInterval(runTimerRef.current);
        runTimerRef.current = null;
      }
    }
    return () => {
      if (runTimerRef.current) clearInterval(runTimerRef.current);
    };
  }, [executionStatus]);

  // Handle orchestration latency estimation progress
  useEffect(() => {
    let intervalId: NodeJS.Timeout | null = null;
    if (isOrchestrating) {
      setOrchestrationElapsed(0);
      intervalId = setInterval(() => {
        setOrchestrationElapsed((prev) => prev + 0.1);
      }, 100);
    } else {
      setOrchestrationElapsed(0);
    }
    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [isOrchestrating]);

  const handleTimeoutHalt = () => {
    setExecutionStatus("failed");
    addLog("error", undefined, "Halted! Workflow execution budget reached limit threshold.");
  };

  // Logging centralized auxiliary helper
  const addLog = (
    level: "info" | "success" | "warn" | "error",
    agentName: string | undefined,
    message: string,
    cost?: number,
    tokens?: number,
    errorDetails?: string,
    executionTimeMs?: number
  ) => {
    const timeStr = new Date().toLocaleTimeString();
    const newLog: ExecutionLog = {
      id: Math.random().toString(36).substring(3),
      timestamp: timeStr,
      level,
      agentName,
      message,
      costEstimated: cost,
      tokensEstimated: tokens,
      errorDetails,
      executionTimeMs,
    };
    setLogs((prev) => [newLog, ...prev]);
  };

  // Helper calculation function for API operational costs (gemini-3.5-flash input $0.075/1M, output $0.3/1M)
  const calculateCostAndTokens = (input: number, output: number) => {
    const baseCost = (input / 1000000) * 0.075 + (output / 1000000) * 0.3;
    setBudget((prev) => ({
      ...prev,
      currentCost: prev.currentCost + baseCost,
      currentTokens: prev.currentTokens + input + output,
    }));
    return baseCost;
  };

  // 1. Core Automatic Orchestrator trigger
  const handleOrchestrate = async (promptInput: string) => {
    setIsOrchestrating(true);
    setExecutionStatus("idle");
    setAgents([]);
    setConnections([]);
    setFiles([]);
    setMemory({ shortTerm: [], longTerm: [], sharedMemory: "" });
    setBudget((prev) => ({ ...prev, currentCost: 0, currentTokens: 1000, currentRuntime: 0 }));
    setLogs([]);

    const localKeys = loadSettings();
    const activeOrchestratorModel = localKeys.orchestratorModel || "gemini-3.5-flash";
    setOrchestrationModelName(activeOrchestratorModel);

    addLog("info", "Orchestrator", `Starting Decomposing Objective Swarm phase using model: [${activeOrchestratorModel}]`);
    addLog("info", "Orchestrator", `Analyzing target workflow requirements for: "${promptInput}"`);

    try {
      let rawData;
      const modelLower = activeOrchestratorModel.toLowerCase();

      // Determine what provider to route to
      let provider = "gemini";

      // Is it a registered custom local model?
      const customLocalModel = localKeys.customLocalModels?.find(
        (m) => m.name.toLowerCase() === modelLower
      );

      if (customLocalModel) {
        provider = "local";
      } else if (modelLower.includes("claude") || modelLower.includes("haiku") || modelLower.includes("opus") || modelLower.includes("anthropic")) {
        provider = "anthropic";
      } else if (modelLower.startsWith("gpt-") || modelLower.startsWith("o1-") || modelLower === "o1" || modelLower.startsWith("o3-")) {
        provider = "openai";
      } else if (modelLower.includes("deepseek")) {
        provider = "deepseek";
      } else if (modelLower.includes("groq") || modelLower.includes("mixtral") || modelLower.includes("gemma2") || modelLower.includes("llama-3.3")) {
        provider = "groq";
      } else if (modelLower.includes("/") || modelLower.includes("meta-") || modelLower.includes("cohere") || modelLower.includes("mistralai/")) {
        provider = "openrouter";
      } else if (modelLower.includes("llama") || modelLower.includes("ollama") || modelLower.includes("mistral") || modelLower.includes("gemma") || modelLower.includes("phi")) {
        provider = "ollama";
      }

      const systemPrompt = `You are the Chief AI Orchestrator of AI Bee Hive.
Your job is to decompose the user's high-level goal into a highly optimized, lean team of specialized collaborative AI agents.
Arrange these agents into a strategic, cohesive workflow topology. 
Supported topologies include:
- Linear Assembly (A -> B -> C -> D)
- Hierarchical Tree (Manager divides work to sub-agents who report back)
- Loops / Iterative Refinement (Coder code -> Tester tests -> loops back on bug)
- Convergent / The Funnel (Multiple researchers gather data -> Synthesizer merges)
- Conditional Routing (Decider router reads data -> forwards to right expert)

To maximize performance and minimize generation latency:
1. Create ONLY a lean, highly-focused team of 2 to 4 specialized agents (never exceed 4 unless strictly necessary).
2. For workspaceFiles, ONLY generate very lightweight skeletal structures/outlines (less than 10 lines of text per file). DO NOT write large code boilerplates or extensive markdown text. The individual agents will write and populate these files during their execution phase later.
3. Keep descriptions, instructions, and objectives clear, concise, and direct.

Ensure coordinates (x, y) are spaced beautifully to form a visually striking graph layout on an 800x500 visual canvas.

You MUST return a raw JSON object matching this schema EXACTLY:
{
  "topology": "One of: Linear, Hierarchical, Loop, Convergent, Conditional",
  "workflowNotes": "Explanation of why this topology was chosen and the execution plan.",
  "agents": [
    {
      "id": "Unique slug identifier (e.g. product-manager)",
      "name": "Display name of the agent role (e.g. Product Manager)",
      "role": "Narrow title definition of the role",
      "objective": "The agent's specific target outcome",
      "model": "Suggested LLM model identifier (e.g. gemini-3.5-flash, claude-3-5-sonnet, gpt-4o, etc.)",
      "systemInstruction": "Optimized instructions detailing how they write outputs to the workspace file of their responsibility.",
      "tools": ["Web Search", "Code Execution", "File Writer", "Synthesis Engine"],
      "x": 100,
      "y": 150
    }
  ],
  "connections": [
    {
      "id": "Unique connection ID (e.g., c1)",
      "source": "Source agent ID (e.g., product-manager)",
      "target": "Target agent ID (e.g., software-engineer)",
      "label": "Label for the edge showing what is passed (e.g., Specs, Code, Feedback)"
    }
  ],
  "workspaceFiles": [
    {
      "name": "Relative file path and extension (e.g. workspace/specs.md)",
      "content": "Initial file layout or empty template code"
    }
  ]
}
Return only JSON. No markdown code blocks, outline text, or prefix backticks.`;

      const userContent = `Decompose this task: "${promptInput}"
Budget constraint: Max cost $${budget.maxCost || 5.0}.`;

      const makeProxyRequest = async (url: string, headers: Record<string, string>, body: any) => {
        const proxyResp = await fetch(`/api/proxy?t=${Date.now()}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            url,
            headers,
            method: "POST",
            body,
          }),
        });

        if (!proxyResp.ok) {
          throw new Error(`Cloud connection failed via proxy: ${proxyResp.statusText}`);
        }

        const contentType = proxyResp.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error("CORS Proxy response format is invalid. Please refresh the page and retry.");
        }

        const proxyData = await proxyResp.json();
        if (proxyData.error) {
          throw new Error(proxyData.error);
        }
        return proxyData.data;
      };

      let responseText = "";

      if (provider === "gemini") {
        const response = await fetch("/api/orchestrate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: promptInput,
            budgetSettings: { maxCost: budget.maxCost },
            orchestratorModel: activeOrchestratorModel,
            customApiKey: localKeys.geminiKey,
          }),
        });

        if (!response.ok) {
          let errorMsg = "Backend failed orchestration breakdown.";
          try {
            const errData = await response.json();
            if (errData && errData.error) {
              errorMsg = `Orchestrator Error: ${errData.error}`;
            }
          } catch (_) {}
          throw new Error(errorMsg);
        }

        rawData = await response.json();
      } else if (provider === "local" && customLocalModel) {
        addLog("info", "Orchestrator", `Detected custom local model [${customLocalModel.name}]. Connecting...`);
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (customLocalModel.apiKey) {
          headers["Authorization"] = `Bearer ${customLocalModel.apiKey}`;
        }
        const endpoint = customLocalModel.endpoint.endsWith("/") 
          ? customLocalModel.endpoint.slice(0, -1) 
          : customLocalModel.endpoint;
        
        const isOllamaNative = endpoint.includes(":11434");
        const targetUrl = isOllamaNative 
          ? `${endpoint}/api/chat` 
          : endpoint.includes("/v1") 
            ? `${endpoint}/chat/completions` 
            : `${endpoint}/v1/chat/completions`;

        const proxyPayload = isOllamaNative ? {
          model: customLocalModel.name,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent }
          ],
          stream: false,
        } : {
          model: customLocalModel.name,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent }
          ],
        };

        const data = await makeProxyRequest(targetUrl, headers, proxyPayload);
        if (isOllamaNative) {
          responseText = data.message?.content || "";
        } else {
          responseText = data.choices?.[0]?.message?.content || "";
        }
      } else if (provider === "anthropic") {
        if (!localKeys.anthropicKey) {
          throw new Error("Missing Anthropic Key. Click Settings to add your key.");
        }
        addLog("info", "Orchestrator", `Sending instructions to Anthropic Claude via proxy...`);
        const payload = {
          model: activeOrchestratorModel,
          system: systemPrompt,
          messages: [{ role: "user", content: userContent }],
          max_tokens: 4000,
        };
        const headers = {
          "Content-Type": "application/json",
          "x-api-key": localKeys.anthropicKey,
          "anthropic-version": "2023-06-01",
        };
        const data = await makeProxyRequest("https://api.anthropic.com/v1/messages", headers, payload);
        responseText = data.content?.[0]?.text || "";
      } else if (provider === "openai") {
        if (!localKeys.openaiKey) {
          throw new Error("Missing OpenAI Key. Click Settings to add your key.");
        }
        addLog("info", "Orchestrator", `Sending instructions to OpenAI [${activeOrchestratorModel}] via proxy...`);
        const isO1 = activeOrchestratorModel.toLowerCase().startsWith("o1");
        const payload: any = {
          model: activeOrchestratorModel,
          messages: isO1
            ? [{ role: "user", content: `${systemPrompt}\n\nTask:\n${userContent}` }]
            : [
                { role: "system", content: systemPrompt },
                { role: "user", content: userContent },
              ],
        };
        if (!isO1) {
          payload.response_format = { type: "json_object" };
        }
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localKeys.openaiKey}`,
        };
        const data = await makeProxyRequest("https://api.openai.com/v1/chat/completions", headers, payload);
        responseText = data.choices?.[0]?.message?.content || "";
      } else if (provider === "deepseek") {
        if (!localKeys.deepseekKey) {
          throw new Error("Missing DeepSeek Key. Click Settings to add your key.");
        }
        addLog("info", "Orchestrator", `Sending instructions to DeepSeek [${activeOrchestratorModel}] via proxy...`);
        const payload = {
          model: activeOrchestratorModel,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent },
          ],
        };
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localKeys.deepseekKey}`,
        };
        const data = await makeProxyRequest("https://api.deepseek.com/v1/chat/completions", headers, payload);
        responseText = data.choices?.[0]?.message?.content || "";
      } else if (provider === "groq") {
        if (!localKeys.groqKey) {
          throw new Error("Missing Groq Key. Click Settings to add your key.");
        }
        addLog("info", "Orchestrator", `Sending instructions to Groq [${activeOrchestratorModel}] via proxy...`);
        const payload = {
          model: activeOrchestratorModel,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent },
          ],
        };
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localKeys.groqKey}`,
        };
        const data = await makeProxyRequest("https://api.groq.com/openai/v1/chat/completions", headers, payload);
        responseText = data.choices?.[0]?.message?.content || "";
      } else if (provider === "openrouter") {
        if (!localKeys.openRouterKey) {
          throw new Error("Missing OpenRouter Key. Click Settings to add your key.");
        }
        addLog("info", "Orchestrator", `Sending instructions to OpenRouter [${activeOrchestratorModel}] via proxy...`);
        const payload = {
          model: activeOrchestratorModel,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent },
          ],
        };
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localKeys.openRouterKey}`,
        };
        const data = await makeProxyRequest("https://openrouter.ai/api/v1/chat/completions", headers, payload);
        responseText = data.choices?.[0]?.message?.content || "";
      } else if (provider === "ollama") {
        const isCloudStr = localKeys.ollamaKey ? "cloud container API" : "local sandbox";
        addLog("info", "Orchestrator", `Connecting to Ollama (${isCloudStr}) for model [${activeOrchestratorModel}]...`);
        const targetUrl = "http://localhost:11434/api/chat";
        const payload = {
          model: activeOrchestratorModel,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userContent }
          ],
          stream: false,
        };
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (localKeys.ollamaKey) {
          headers["Authorization"] = `Bearer ${localKeys.ollamaKey}`;
        }
        const data = await makeProxyRequest(targetUrl, headers, payload);
        responseText = data.message?.content || "";
      }

      if (responseText) {
        rawData = cleanAndParseJSON(responseText);
      }

      if (!rawData || !rawData.agents) {
        throw new Error("Target model failed of generating valid structured layout JSON.");
      }

      // Setup visual Agents structures
      const formattedAgents: Agent[] = (rawData.agents || []).map((agent: any) => ({
        ...agent,
        status: "idle",
      }));

      // Setup files sandbox and initial contents
      const formattedFiles: WorkspaceFile[] = (rawData.workspaceFiles || []).map((wf: any) => ({
        name: wf.name,
        content: wf.content,
      }));

      // Set state variables
      setAgents(formattedAgents);
      setConnections(rawData.connections || []);
      setFiles(formattedFiles);
      setTopology(rawData.topology || "Linear");
      setWorkflowNotes(rawData.workflowNotes || "Executing specialized multi-agent pipeline.");

      // Setup short term state goals
      const firstShortTermTasks = formattedAgents.map((a) => `Coordinate [${a.name}] to complete: ${a.objective}`);
      setMemory((prev) => ({
        ...prev,
        shortTerm: firstShortTermTasks,
        longTerm: ["Always validate files in collaborative sandbox before continuing", "Optimize token output windows"],
        sharedMemory: `Hive operational workspace initialized for task: ${promptInput}`,
      }));

      addLog(
        "success",
        "Orchestrator",
        `Workforce breakdown generated! Created ${formattedAgents.length} specialised agent nodes aligned inside a [${rawData.topology}] assembly line.`
      );
    } catch (err: any) {
      let errDetailsStack = "";
      if (err instanceof Error) {
        errDetailsStack += `Error Type: ${err.constructor.name}\n`;
        errDetailsStack += `Message: ${err.message}\n`;
        if (err.stack) {
          errDetailsStack += `\nStack Trace:\n${err.stack}\n`;
        }
      } else {
        errDetailsStack += `Error Value: ${typeof err === "object" ? JSON.stringify(err, null, 2) : String(err)}\n`;
      }
      if (err && typeof err === "object" && "rawResponse" in err) {
        errDetailsStack += `\nRaw API Response:\n${JSON.stringify((err as any).rawResponse, null, 2)}\n`;
      }
      addLog("error", "Orchestrator", `Failed Breakdown: ${err.message || "Endpoint error"}`, undefined, undefined, errDetailsStack);
    } finally {
      setIsOrchestrating(false);
    }
  };

  // Execute single Node agent with detailed logging
  const executeAgentNode = async (agent: Agent, precedingInputsList: any[], latestFiles: WorkspaceFile[], operatorComment?: string) => {
    const startTimeStamp = Date.now();
    // Check budget thresholds before performing run
    if (budget.currentCost >= budget.maxCost) {
      addLog("error", agent.name, "Key Limit Reached: Max monetary budget exceeded! Halting execution queue.");
      setExecutionStatus("failed");
      return;
    }

    // Set Node status to active
    setAgents((prev) => prev.map((a) => {
      if (a.id === agent.id) {
        const entry = {
          timestamp: new Date().toLocaleTimeString(),
          status: "running" as const,
          outcome: `Processing started using model: ${a.model}`
        };
        const currentHistory = a.history || [];
        return {
          ...a,
          status: "running",
          history: [...currentHistory, entry]
        };
      }
      return a;
    }));
    setActiveAgentId(agent.id);
    addLog("info", agent.name, `Initializing node processing context. Running model [${agent.model}]...`);

    // Verify BYOK key or fallback
    const localKeys = loadSettings();
    const tokenKeyInput = localKeys.geminiKey || undefined;

    try {
      let result;
      const modelLower = agent.model.toLowerCase();

      // Determine what provider to route to
      let provider = "gemini";

      // Is it a registered custom local model?
      const customLocalModel = localKeys.customLocalModels?.find(
        (m) => m.name.toLowerCase() === modelLower
      );

      if (customLocalModel) {
        provider = "local";
      } else if (modelLower.includes("claude") || modelLower.includes("haiku") || modelLower.includes("opus") || modelLower.includes("anthropic")) {
        provider = "anthropic";
      } else if (modelLower.startsWith("gpt-") || modelLower.startsWith("o1-") || modelLower === "o1" || modelLower.startsWith("o3-")) {
        provider = "openai";
      } else if (modelLower.includes("deepseek")) {
        provider = "deepseek";
      } else if (modelLower.includes("groq") || modelLower.includes("mixtral") || modelLower.includes("gemma2") || modelLower.includes("llama-3.3")) {
        provider = "groq";
      } else if (modelLower.includes("/") || modelLower.includes("meta-") || modelLower.includes("cohere") || modelLower.includes("mistralai/")) {
        provider = "openrouter";
      } else if (modelLower.includes("llama") || modelLower.includes("ollama") || modelLower.includes("mistral") || modelLower.includes("gemma") || modelLower.includes("phi")) {
        provider = "ollama";
      }

      // Context construction
      const filesContext = latestFiles && latestFiles.length > 0
        ? latestFiles.map((f: any) => `### FILE: ${f.name}\n${f.content || "(empty)"}`).join("\n\n")
        : "No files present in workspace yet.";

      const inputContext = precedingInputsList && precedingInputsList.length > 0
        ? precedingInputsList.map((pi: any) => `- From Agent [${pi.fromAgentName}]: "${pi.output}"`).join("\n")
        : "No preceding inputs. You are at the starting block of the execution.";

      const systemInstruction = `${agent.systemInstruction}

You are working in a COLLABORATIVE WORKSPACE. You MUST write or propose updates directly to the relevant workspace files or provide a conversational summary of your action in 'agentOutput'.
You must return a raw JSON object containing three fields:
1. "agentOutput": A conversational summary or final message of what you did.
2. "fileUpdates": An array of objects: { name: string, content: string, changeType: "create" | "update" | "delete" }, describing files you modified or created. Keep the file paths exact!
3. "tokenEstimates": { "inputTokens": number, "outputTokens": number }, representing roughly your input/output size.`;

      const userContent = `Execute your agent task.
Current Workspace files:
${filesContext}

Preceding inputs passed down to you:
${inputContext}

User instructions/feedback (if any):
${operatorComment || "None"}

Please perform your task to complete your objective: "${agent.objective}". Make sure to modify appropriate files in the workspace (and create new ones if helpful) to deliver real progress.
Return a valid JSON output matching:
{
  "agentOutput": "Detailed text status of work completed...",
  "fileUpdates": [
     { "name": "workspace/specs.md", "content": "Updated content...", "changeType": "update" }
  ],
  "tokenEstimates": { "inputTokens": 1024, "outputTokens": 800 }
}`;

      const makeProxyRequest = async (url: string, headers: Record<string, string>, body: any) => {
        const proxyResp = await fetch(`/api/proxy?t=${Date.now()}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            url,
            headers,
            method: "POST",
            body,
          }),
        });

        if (!proxyResp.ok) {
          throw new Error(`Cloud connection failed via proxy: ${proxyResp.statusText}`);
        }

        const contentType = proxyResp.headers.get("content-type") || "";
        if (!contentType.includes("application/json")) {
          throw new Error("CORS Proxy response format is invalid. Please refresh the page and retry.");
        }

        const proxyData = await proxyResp.json();
        if (proxyData.error) {
          throw new Error(proxyData.error);
        }
        return proxyData.data;
      };

      let responseText = "";

      if (provider === "local" && customLocalModel) {
        addLog("info", agent.name, `Detected custom local model [${customLocalModel.name}]. Connecting to local model gateway...`);
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (customLocalModel.apiKey) {
          headers["Authorization"] = `Bearer ${customLocalModel.apiKey}`;
        }

        let endpoint = customLocalModel.endpoint.trim();
        if (!/^https?:\/\//i.test(endpoint)) {
          endpoint = `http://${endpoint}`;
        }

        const isOllamaNative = endpoint.includes("11434") && !endpoint.includes("/v1");
        const targetUrl = isOllamaNative 
          ? `${endpoint}/api/chat`
          : endpoint.includes("/v1") 
            ? `${endpoint}/chat/completions` 
            : `${endpoint}/v1/chat/completions`;

        try {
          const payload = isOllamaNative ? {
            model: customLocalModel.name,
            messages: [
              { role: "system", content: systemInstruction },
              { role: "user", content: userContent }
            ],
            stream: false,
          } : {
            model: customLocalModel.name,
            messages: [
              { role: "system", content: systemInstruction },
              { role: "user", content: userContent }
            ],
          };

          const localFetchResp = await fetch(targetUrl, {
            method: "POST",
            headers,
            body: JSON.stringify(payload),
          });

          if (!localFetchResp.ok) {
            throw new Error(`HTTP error ${localFetchResp.status}: ${localFetchResp.statusText}`);
          }

          const localRawData = await localFetchResp.json();
          if (isOllamaNative) {
            responseText = localRawData.message?.content || "";
          } else {
            responseText = localRawData.choices?.[0]?.message?.content || "";
          }
        } catch (localErr: any) {
          addLog("warn", agent.name, `Direct CORS local connection failed: ${localErr.message}. Retrying via proxy gateway to bypass issues...`);
          
          const proxyPayload = isOllamaNative ? {
            model: customLocalModel.name,
            messages: [
              { role: "system", content: systemInstruction },
              { role: "user", content: userContent }
            ],
            stream: false,
          } : {
            model: customLocalModel.name,
            messages: [
              { role: "system", content: systemInstruction },
              { role: "user", content: userContent }
            ],
          };

          const proxyData = await makeProxyRequest(targetUrl, headers, proxyPayload);
          if (isOllamaNative) {
            responseText = proxyData.message?.content || "";
          } else {
            responseText = proxyData.choices?.[0]?.message?.content || "";
          }
        }
      } else if (provider === "anthropic") {
        if (!localKeys.anthropicKey) {
          throw new Error("Missing Anthropic Key. Click Settings at the top to add your key.");
        }
        addLog("info", agent.name, `Routing context to Anthropic Claude via proxy...`);
        const payload = {
          model: agent.model,
          system: systemInstruction,
          messages: [{ role: "user", content: userContent }],
          max_tokens: 4000,
        };
        const headers = {
          "Content-Type": "application/json",
          "x-api-key": localKeys.anthropicKey,
          "anthropic-version": "2023-06-01",
        };
        const data = await makeProxyRequest("https://api.anthropic.com/v1/messages", headers, payload);
        responseText = data.content?.[0]?.text || "";
      } else if (provider === "openai") {
        if (!localKeys.openaiKey) {
          throw new Error("Missing OpenAI Key. Click Settings at the top to add your key.");
        }
        addLog("info", agent.name, `Routing context to OpenAI model [${agent.model}] via proxy...`);
        const isO1 = agent.model.toLowerCase().startsWith("o1");
        const payload: any = {
          model: agent.model,
          messages: isO1
            ? [{ role: "user", content: `${systemInstruction}\n\nTask:\n${userContent}` }]
            : [
                { role: "system", content: systemInstruction },
                { role: "user", content: userContent },
              ],
        };
        if (!isO1) {
          payload.response_format = { type: "json_object" };
        }
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localKeys.openaiKey}`,
        };
        const data = await makeProxyRequest("https://api.openai.com/v1/chat/completions", headers, payload);
        responseText = data.choices?.[0]?.message?.content || "";
      } else if (provider === "deepseek") {
        if (!localKeys.deepseekKey) {
          throw new Error("Missing DeepSeek Key. Click Settings at the top to add your key.");
        }
        addLog("info", agent.name, `Routing context to DeepSeek model [${agent.model}] via proxy...`);
        const payload = {
          model: agent.model,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: userContent },
          ],
        };
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localKeys.deepseekKey}`,
        };
        const data = await makeProxyRequest("https://api.deepseek.com/v1/chat/completions", headers, payload);
        responseText = data.choices?.[0]?.message?.content || "";
      } else if (provider === "groq") {
        if (!localKeys.groqKey) {
          throw new Error("Missing Groq Key. Click Settings at the top to add your key.");
        }
        addLog("info", agent.name, `Routing context to Groq model [${agent.model}] via proxy...`);
        const payload = {
          model: agent.model,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: userContent },
          ],
        };
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localKeys.groqKey}`,
        };
        const data = await makeProxyRequest("https://api.groq.com/openai/v1/chat/completions", headers, payload);
        responseText = data.choices?.[0]?.message?.content || "";
      } else if (provider === "openrouter") {
        if (!localKeys.openRouterKey) {
          throw new Error("Missing OpenRouter Key. Click Settings at the top to add your key.");
        }
        addLog("info", agent.name, `Routing context to OpenRouter model [${agent.model}] via proxy...`);
        const payload = {
          model: agent.model,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: userContent },
          ],
        };
        const headers = {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localKeys.openRouterKey}`,
        };
        const data = await makeProxyRequest("https://openrouter.ai/api/v1/chat/completions", headers, payload);
        responseText = data.choices?.[0]?.message?.content || "";
      } else if (provider === "ollama") {
        const isCloudStr = localKeys.ollamaKey ? "cloud container API" : "local sandbox";
        addLog("info", agent.name, `Connecting to Ollama (${isCloudStr}) for model [${agent.model}]...`);
        const targetUrl = "http://localhost:11434/api/chat";
        const payload = {
          model: agent.model,
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: userContent }
          ],
          stream: false,
        };
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (localKeys.ollamaKey) {
          headers["Authorization"] = `Bearer ${localKeys.ollamaKey}`;
        }
        const data = await makeProxyRequest(targetUrl, headers, payload);
        responseText = data.message?.content || "";
      } else {
        // Default Google Gemini Route (passes through the server api endpoint)
        addLog("info", agent.name, `Routing context to Google Gemini [${agent.model}] via Server Gateway...`);
        const response = await fetch("/api/execute-node", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            agent,
            precedingInputs: precedingInputsList,
            workspaceFiles: latestFiles,
            userComments: operatorComment,
            customApiKey: tokenKeyInput,
          }),
        });

        if (!response.ok) {
          let errorMsg = `Execution call error: ${response.statusText}`;
          let rawRes: any = null;
          try {
            const errData = await response.json();
            if (errData && errData.error) {
              errorMsg = `Execution Error: ${errData.error}`;
              rawRes = errData;
            }
          } catch (_) {}
          const errorWithResponse = new Error(errorMsg) as any;
          if (rawRes) {
            errorWithResponse.rawResponse = rawRes;
          }
          throw errorWithResponse;
        }

        result = await response.json();
      }

      // If we made a client-facing API proxy call (where responseText is loaded), parse the outcome
      if (responseText) {
        // Clean and parse JSON
        try {
          result = cleanAndParseJSON(responseText);
        } catch (parseSecErr) {
          const jsonMatch = responseText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            try {
              result = cleanAndParseJSON(jsonMatch[0]);
            } catch (e) {
              result = {
                agentOutput: responseText,
                fileUpdates: [],
                tokenEstimates: { inputTokens: 400, outputTokens: 600 },
              };
            }
          } else {
            result = {
              agentOutput: responseText,
              fileUpdates: [],
              tokenEstimates: { inputTokens: 400, outputTokens: 600 },
            };
          }
        }
      }

      // Retrieve outputs
      const agentOutputText = result.agentOutput || "";
      const fileUpdates = result.fileUpdates || [];
      const tokensData = result.tokenEstimates || { inputTokens: 500, outputTokens: 800 };

      // Record computed budget metrics
      const computedCost = calculateCostAndTokens(tokensData.inputTokens, tokensData.outputTokens);

      setLogs((prev) => {
        const timestamp = new Date().toLocaleTimeString();
        const duration = Date.now() - startTimeStamp;
        return [
          {
            id: Math.random().toString(),
            timestamp,
            level: "success",
            agentName: agent.name,
            message: `Completed processing in ${(duration / 1000).toFixed(2)}s! Passed files updates. Output: "${agentOutputText.substring(0, 100)}..."`,
            costEstimated: computedCost,
            tokensEstimated: tokensData.inputTokens + tokensData.outputTokens,
            executionTimeMs: duration,
          },
          ...prev,
        ];
      });

      // Update workspace sandbox files
      setFiles((prevFiles) => {
        let updated = [...prevFiles];
        fileUpdates.forEach((up: any) => {
          const index = updated.findIndex((f) => f.name === up.name);
          if (index !== -1) {
            updated[index] = { ...updated[index], content: up.content };
          } else {
            updated.push({ name: up.name, content: up.content });
          }
        });
        return updated;
      });

      // Update Short-term memories and set the agent's output state
      setAgents((prevAgents) =>
        prevAgents.map((a) => {
          if (a.id === agent.id) {
            const entry = {
              timestamp: new Date().toLocaleTimeString(),
              status: "completed" as const,
              outcome: `Completed successfully. Updates: ${fileUpdates.length} files. Output size: ${agentOutputText.length} chars.`
            };
            const currentHistory = a.history || [];
            return {
              ...a,
              status: "completed",
              output: agentOutputText,
              history: [...currentHistory, entry]
            };
          }
          return a;
        })
      );

      // Append results to shared memory
      setMemory((prev) => ({
        ...prev,
        sharedMemory: `${prev.sharedMemory}\n\n[${agent.name} Output]: ${agentOutputText}`,
        shortTerm: prev.shortTerm.filter((t) => !t.includes(agent.name)),
      }));

      return { success: true, agentOutputText, updatedFiles: fileUpdates };
    } catch (err: any) {
      setAgents((prev) => prev.map((a) => {
        if (a.id === agent.id) {
          const entry = {
            timestamp: new Date().toLocaleTimeString(),
            status: "failed" as const,
            outcome: `Failed: ${err.message || "Unknown error occurred"}`
          };
          const currentHistory = a.history || [];
          return {
            ...a,
            status: "failed",
            history: [...currentHistory, entry]
          };
        }
        return a;
      }));
      
      let errDetailsStack = "";
      if (err instanceof Error) {
        errDetailsStack += `Error Type: ${err.constructor.name}\n`;
        errDetailsStack += `Message: ${err.message}\n`;
        if (err.stack) {
          errDetailsStack += `\nStack Trace:\n${err.stack}\n`;
        }
      } else {
        errDetailsStack += `Error Value: ${typeof err === "object" ? JSON.stringify(err, null, 2) : String(err)}\n`;
      }
      if (err && typeof err === "object" && "rawResponse" in err) {
        errDetailsStack += `\nRaw API Response:\n${JSON.stringify((err as any).rawResponse, null, 2)}\n`;
      }

      const durationMs = Date.now() - startTimeStamp;
      addLog("error", agent.name, `Engine Error: ${err.message || "Node execution failure."}`, undefined, undefined, errDetailsStack, durationMs);
      return { success: false, error: err.message };
    }
  };

  // 2. Continuous Run Assembly-Line Executer
  const runNextEligibleNode = useCallback(async () => {
    // 1. Scan for eligible agents
    // An agent is eligible if status === 'idle' AND all its upstream prerequisite input nodes have completed successfully!
    const idleAgents = agents.filter((a) => a.status === "idle");
    if (idleAgents.length === 0) {
      // Check if all are completed or failed
      const runningAgents = agents.filter((a) => a.status === "running");
      if (runningAgents.length === 0) {
        setExecutionStatus("completed");
        addLog("success", "Hive OS", "Assembly finished! All active workflows terminated successfully.");
        setMemory((prev) => ({
          ...prev,
          longTerm: [...prev.longTerm, `Successfully processed workflow task using topology [${topology}]`],
        }));
      }
      return;
    }

    // Find the first idle agent that has all upstream dependency requirements satisfied
    let targetNode: Agent | null = null;
    let inputsToPass: any[] = [];

    for (const agent of idleAgents) {
      const incomingEdges = connections.filter((c) => c.target === agent.id);
      const isSatisfied = incomingEdges.every((edge) => {
        const sourceNode = agents.find((a) => a.id === edge.source);
        return sourceNode && sourceNode.status === "completed";
      });

      if (isSatisfied) {
        targetNode = agent;
        // Accumulate prior outputs
        inputsToPass = incomingEdges.map((edge) => {
          const sourceNode = agents.find((a) => a.id === edge.source);
          return {
            fromAgentId: edge.source,
            fromAgentName: sourceNode?.name || edge.source,
            output: sourceNode?.output || "",
          };
        });
        break;
      }
    }

    if (!targetNode) {
      // Closed loop detection or deadlock or independent start blocks
      // Run first idle agent that doesn't have satisfied inputs as fallback to break deadlock
      targetNode = idleAgents[0];
    }

    // Check if the node is flagged for "Human-in-the-loop" approval checkpoint
    // If we have "QA", "Approval", "Tester", "Checkpoint", "Synthesis Engine" or manual checkpoints
    const isCheckpointNode =
      targetNode.tools.includes("Synthesis Engine") ||
      targetNode.tools.includes("Operator Approval") ||
      targetNode.name.toLowerCase().includes("qa") ||
      targetNode.name.toLowerCase().includes("tester") ||
      targetNode.name.toLowerCase().includes("editor");

    if (isCheckpointNode) {
      // Pause runner execution and pop up window
      setExecutionStatus("paused");
      setHumanPendingAgent(targetNode);
      setHumanPendingPreceding(inputsToPass);
      setHumanPendingFiles(files);
      setIsHumanModalOpen(true);
      addLog("warn", "Hive OS", `Intercept checkpoint triggered on [${targetNode.name}]. Halting queue for operational approval.`);
      return;
    }

    // Otherwise, execute node directly
    const result = await executeAgentNode(targetNode, inputsToPass, files);
    if (result && !result.success) {
      setExecutionStatus("failed");
    }
  }, [agents, connections, files, topology, budget]);

  // Keep trigger looping until paused or completed
  useEffect(() => {
    if (executionStatus === "running") {
      const timer = setTimeout(() => {
        runNextEligibleNode();
      }, 1500); // 1.5s delay to make animations visually stunning for tracking
      return () => clearTimeout(timer);
    }
  }, [executionStatus, runNextEligibleNode]);

  // Handle Play trigger button
  const handleRunAll = () => {
    setExecutionStatus("running");
    addLog("info", "Hive OS", "Execution sequence resumed.");
  };

  // Step execute index node directly
  const handleStepExecute = async () => {
    const idleAgents = agents.filter((a) => a.status === "idle");
    if (idleAgents.length === 0) {
      addLog("info", "Hive OS", "Zero eligible idle nodes remaining to step.");
      return;
    }

    // Find first satisfied
    let targetNode = idleAgents[0];
    let inputsToPass: any[] = [];

    for (const agent of idleAgents) {
      const incoming = connections.filter((c) => c.target === agent.id);
      const isSatisfied = incoming.every((edge) => {
        const source = agents.find((a) => a.id === edge.source);
        return source && source.status === "completed";
      });
      if (isSatisfied) {
        targetNode = agent;
        inputsToPass = incoming.map((edge) => {
          const source = agents.find((a) => a.id === edge.source);
          return {
            fromAgentId: edge.source,
            fromAgentName: source?.name || edge.source,
            output: source?.output || "",
          };
        });
        break;
      }
    }

    await executeAgentNode(targetNode, inputsToPass, files);
  };

  const handleStopExecution = () => {
    setExecutionStatus("paused");
    addLog("warn", "Hive OS", "Execution queue manually paused by operator.");
  };

  const handleFullReset = () => {
    setExecutionStatus("idle");
    setAgents((prev) => prev.map((a) => ({ ...a, status: "idle", output: undefined, error: undefined })));
    setBudget((prev) => ({ ...prev, currentCost: 0, currentTokens: 1000, currentRuntime: 0 }));
    addLog("info", "Hive OS", "Execution sequence fully stopped and reset to clean state.");
  };

  const handleRunAgentNode = async (agentId: string) => {
    const targetAgent = agents.find(a => a.id === agentId);
    if (!targetAgent) return;

    addLog("info", targetAgent.name, `Triggering out-of-order execution cycle for [${targetAgent.name}] independently...`);
    
    // Find upstream dependencies of this agent
    const incomingEdges = connections.filter((c) => c.target === targetAgent.id);
    const inputsToPass = incomingEdges.map((edge) => {
      const sourceNode = agents.find((a) => a.id === edge.source);
      return {
        fromAgentId: edge.source,
        fromAgentName: sourceNode?.name || edge.source,
        output: sourceNode?.output || "",
      };
    });

    // Execute the agent node directly
    await executeAgentNode(targetAgent, inputsToPass, files);
  };

  const handleClearLogs = () => {
    setLogs([]);
    const clearedTimestamp = new Date().toLocaleTimeString();
    setLogs([
      {
        id: `clear-${Date.now()}`,
        timestamp: clearedTimestamp,
        level: "success",
        message: "Live logs trace console cleared by operator.",
      },
    ]);
  };

  // 3. Human Intercept Modal callbacks
  const handleHumanCheckpointAction = async (
    action: "approve" | "reject" | "edit",
    operatorFeedbackComment?: string,
    editObjectiveText?: string,
    overrideTargetNextId?: string
  ) => {
    if (!humanPendingAgent) return;

    setIsHumanModalOpen(false);

    if (action === "reject") {
      addLog("error", humanPendingAgent.name, `Operator REJECTED node deliverable. Reason: "${operatorFeedbackComment || "Unspecified"}"`);
      setAgents((prev) => prev.map((a) => {
        if (a.id === humanPendingAgent.id) {
          const entry = {
            timestamp: new Date().toLocaleTimeString(),
            status: "failed" as const,
            outcome: `Operator Rejected: ${operatorFeedbackComment || "Unspecified reason"}`
          };
          const currentHistory = a.history || [];
          return { ...a, status: "failed", history: [...currentHistory, entry] };
        }
        return a;
      }));
      setExecutionStatus("failed");
      setHumanPendingAgent(null);
      return;
    }

    let nextObjective = editObjectiveText || humanPendingAgent.objective;
    let updatedPrecedings = [...humanPendingPreceding];

    if (operatorFeedbackComment) {
      // Inject operator feedback directive as preceding node inputs
      updatedPrecedings.push({
        fromAgentId: "operator",
        fromAgentName: "Human Operator Feedback",
        output: operatorFeedbackComment,
      });
    }

    // Direct modifications
    if (action === "edit" || editObjectiveText) {
      onUpdateAgent(humanPendingAgent.id, { objective: nextObjective });
      addLog("info", humanPendingAgent.name, `Operator updated agent objective: "${nextObjective}"`);
    }

    // If specific target redirection is established
    if (overrideTargetNextId) {
      // Re-route connection on the fly!
      setConnections((prev) => {
        const temp = prev.filter((c) => c.source !== humanPendingAgent.id);
        temp.push({
          id: `manual-override-${Date.now()}`,
          source: humanPendingAgent.id,
          target: overrideTargetNextId,
          label: "Operator Redirect Link",
        });
        return temp;
      });
      addLog("warn", "Hive OS", `Visual pipeline redirected from node [${humanPendingAgent.name}] straight to node [${overrideTargetNextId}]`);
    }

    // Execute node now with updated parameters
    const activeAgentConfig = { ...humanPendingAgent, objective: nextObjective };
    setHumanPendingAgent(null);

    // Run active execution endpoint
    setExecutionStatus("running");
    const result = await executeAgentNode(activeAgentConfig, updatedPrecedings, files, operatorFeedbackComment);
    if (result && !result.success) {
      setExecutionStatus("failed");
    }
  };

  // Draggable Node Update Actions
  const onUpdateAgent = (agentId: string, updates: Partial<Agent>) => {
    setAgents((prev) => prev.map((a) => (a.id === agentId ? { ...a, ...updates } : a)));
  };

  const handleAddAgent = () => {
    const nextIndex = agents.length + 1;
    const newAgentId = `custom-worker-${nextIndex}`;
    const newAgent: Agent = {
      id: newAgentId,
      name: `Custom Worker #${nextIndex}`,
      role: "Specialized Editor",
      objective: "Compile data deliverables as requested",
      model: "gemini-3.5-flash",
      systemInstruction: "You are a coordinate specialized editor helper. Take and merge output contents.",
      tools: ["Web Search"],
      x: 100 + Math.random() * 300,
      y: 100 + Math.random() * 200,
      status: "idle",
    };
    setAgents((prev) => [...prev, newAgent]);
    addLog("info", "Hive OS", `Created custom visual node: "${newAgent.name}"`);
  };

  const handleDeleteAgent = (agentId: string) => {
    setAgents((prev) => prev.filter((a) => a.id !== agentId));
    setConnections((prev) => prev.filter((c) => c.source !== agentId && c.target !== agentId));
    addLog("warn", "Hive OS", `Terminated node: [${agentId}] and cleaned matching wires.`);
  };

  const handleConnectAgents = (sourceId: string, targetId: string) => {
    // Avoid circular node connecting if identical
    if (sourceId === targetId) return;
    const exists = connections.some((c) => c.source === sourceId && c.target === targetId);
    if (exists) return;

    const newConnection: Connection = {
      id: `c-${sourceId}-${targetId}`,
      source: sourceId,
      target: targetId,
      label: "Workflow stream",
    };
    setConnections((prev) => [...prev, newConnection]);
    addLog("info", "Hive OS", `Wired workflow stream between worker [${sourceId}] and worker [${targetId}].`);
  };

  const handleDeleteConnection = (connectionId: string) => {
    setConnections((prev) => prev.filter((c) => c.id !== connectionId));
    addLog("warn", "Hive OS", `Removed visual streaming connection wire [${connectionId}].`);
  };

  // Sandbox Files handlers
  const handleUpdateFile = (fileName: string, newContent: string) => {
    setFiles((prev) => prev.map((f) => (f.name === fileName ? { ...f, content: newContent } : f)));
    addLog("info", "Workspace Handler", `Direct manual modifications saved on file: "${fileName}"`);
  };

  const handleAddFile = (fileName: string, initialContent: string) => {
    const exists = files.some((f) => f.name === fileName);
    if (exists) return;
    setFiles((prev) => [...prev, { name: fileName, content: initialContent }]);
    addLog("success", "Workspace Handler", `Blank workspace sandbox file established: "${fileName}"`);
  };

  const handleDeleteFile = (fileName: string) => {
    setFiles((prev) => prev.filter((f) => f.name !== fileName));
    addLog("warn", "Workspace Handler", `Deleted sandbox file context: "${fileName}"`);
  };

  const handleImportWorkflow = (importedData: any): boolean => {
    try {
      if (!importedData || typeof importedData !== "object") {
        addLog("error", "Hive OS", "Failed to import workflow config: Input data is not a valid JSON object.");
        return false;
      }
      if (!Array.isArray(importedData.agents)) {
        addLog("error", "Hive OS", "Failed to import workflow config: Target JSON is missing the required 'agents' array.");
        return false;
      }

      // Restore states
      setExecutionStatus("idle");
      setAgents(importedData.agents);
      setConnections(importedData.connections || []);
      
      if (Array.isArray(importedData.files)) {
        setFiles(importedData.files);
      }
      
      if (importedData.memory) {
        setMemory(importedData.memory);
      } else {
        setMemory({ shortTerm: [], longTerm: [], sharedMemory: "" });
      }

      if (importedData.budget) {
        setBudget((prev) => ({
          ...prev,
          maxCost: typeof importedData.budget.maxCost === "number" ? importedData.budget.maxCost : prev.maxCost,
          maxTokens: typeof importedData.budget.maxTokens === "number" ? importedData.budget.maxTokens : prev.maxTokens,
          maxRuntime: typeof importedData.budget.maxRuntime === "number" ? importedData.budget.maxRuntime : prev.maxRuntime,
          currentCost: 0,
          currentTokens: 0,
          currentRuntime: 0,
        }));
      }

      if (importedData.topology) {
        setTopology(importedData.topology);
      } else {
        setTopology("Custom");
      }

      if (importedData.workflowNotes) {
        setWorkflowNotes(importedData.workflowNotes);
      } else {
        setWorkflowNotes("Arrange agents in custom execution sequence configurations.");
      }

      if (Array.isArray(importedData.logs)) {
        setLogs(importedData.logs);
      }

      addLog("success", "Hive OS", `Successfully imported swarm layout setup [${importedData.agents.length} nodes, ${importedData.connections?.length || 0} connections].`);
      return true;
    } catch (err: any) {
      console.error(err);
      addLog("error", "Hive OS", `Import error: ${err.message || "Invalid setup formatting. Check JSON structures."}`);
      return false;
    }
  };

  return (
    <div id="app-root-container" className="h-screen w-screen bg-[#F9F9FB] flex flex-col overflow-hidden font-sans relative select-none">
      {/* PERSISTENT SYSTEM STATUS HEADER BAR */}
      <div 
        id="global-system-header" 
        className="h-11 bg-white border-b border-[#E5E5E7] px-4.5 flex items-center justify-between shrink-0 select-none z-30 font-sans shadow-xs"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-6.5 w-6.5 items-center justify-center rounded-lg bg-black text-white text-[12px] font-bold leading-none animate-pulse">
            🐝
          </div>
          <div className="flex flex-col text-left leading-none">
            <span className="text-[10px] font-extrabold text-black uppercase tracking-wider font-sans">AI Bee Hive OS</span>
            <span className="text-[8px] text-[#A1A1A1] font-mono mt-0.5 font-bold">SWARM SYSTEM</span>
          </div>
          <div className="h-4 w-px bg-neutral-200 mx-2" />
          <div className="inline-flex items-center gap-1.5 bg-neutral-50 border border-neutral-200/50 px-2.5 py-0.5 rounded-full text-[9px] font-sans text-neutral-600 font-bold uppercase transition-all">
            <Cpu className="w-3 h-3 text-neutral-500 animate-spin-slow" />
            <span>Master Engine: {orchestrationModelName}</span>
          </div>
        </div>

        {/* Real-time execution health parameters */}
        <div className="hidden sm:flex items-center gap-3.5">
          <div className="flex items-center gap-1.5 text-[10px]">
            <span className="text-[#71717A] font-bold uppercase tracking-wider text-[9px]">Execution:</span>
            {executionStatus === "running" ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500 text-white font-extrabold uppercase text-[8.5px] border border-emerald-600 shadow-[0_0_10px_rgba(16,185,129,0.3)] animate-pulse">
                <span className="h-1.5 w-1.5 bg-white rounded-full animate-ping"></span>
                <span>running</span>
              </span>
            ) : executionStatus === "paused" ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500 text-white font-extrabold uppercase text-[8.5px] border border-amber-600 shadow-[0_0_10px_rgba(245,158,11,0.3)]">
                <span>paused</span>
              </span>
            ) : executionStatus === "completed" ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-extrabold uppercase text-[8.5px] border border-emerald-200">
                <span>completed</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F1F1F3] text-[#71717A] font-bold uppercase text-[8.5px] border border-[#E5E5E7]">
                <span>idle state</span>
              </span>
            )}
          </div>

          <div className="h-4 w-px bg-neutral-200" />

          {/* Dynamic swarm node status grid counters */}
          <div className="flex items-center gap-2 text-[10px]">
            <span className="text-[#71717A] font-bold uppercase tracking-wider text-[9px]">Cluster State:</span>
            <div className="flex items-center gap-1 font-mono text-[9px]">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-neutral-100 border border-neutral-200/50 text-neutral-600 font-bold" title="Idle State Agents">
                <span className="h-1 w-1 bg-neutral-400 rounded-full"></span>
                <span>{agents.filter(a => a.status === 'idle').length} Idle</span>
              </span>
              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-bold transition-all ${
                agents.some(a => a.status === 'running')
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 animate-pulse'
                  : 'bg-neutral-50/50 border-neutral-200/20 text-neutral-400'
              }`} title="Active Processing Agents">
                <span className={`h-1 w-1 rounded-full ${agents.some(a => a.status === 'running') ? 'bg-emerald-500 animate-ping' : 'bg-neutral-300'}`}></span>
                <span>{agents.filter(a => a.status === 'running').length} Active</span>
              </span>
              <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-bold transition-all ${
                agents.some(a => a.status === 'completed')
                  ? 'bg-blue-500/10 border-blue-500/30 text-blue-600'
                  : 'bg-neutral-50/50 border-neutral-200/20 text-neutral-400'
              }`} title="Completed Agents">
                <span className={`h-1 w-1 rounded-full ${agents.some(a => a.status === 'completed') ? 'bg-blue-500' : 'bg-neutral-300'}`}></span>
                <span>{agents.filter(a => a.status === 'completed').length} Done</span>
              </span>
              {agents.some(a => a.status === 'failed') && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 text-rose-600 font-bold animate-bounce" title="Failed Agents">
                  <span className="h-1.5 w-1.5 bg-rose-500 rounded-full"></span>
                  <span>{agents.filter(a => a.status === 'failed').length} Fail</span>
                </span>
              )}
              {agents.some(a => a.status === 'paused') && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-600 font-bold" title="Paused Agents">
                  <span className="h-1.5 w-1.5 bg-amber-500 rounded-full"></span>
                  <span>{agents.filter(a => a.status === 'paused').length} Paused</span>
                </span>
              )}
            </div>
          </div>

          <div className="h-4 w-px bg-neutral-200" />

          {/* Token usage safety indicator */}
          <div className="flex items-center gap-1.5 text-[10px]">
            <span className="text-[#71717A] font-bold uppercase tracking-wider text-[9px]">Budget Health:</span>
            <span className={`font-mono font-extrabold text-[9.5px] ${((budget.currentTokens || 0) / budget.maxTokens) > 0.85 ? "text-rose-600 animate-pulse" : "text-emerald-600"}`}>
              {(((budget.currentTokens || 0) / budget.maxTokens) * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        {/* Action status details */}
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 bg-neutral-50 px-2.5 py-1 rounded-xl border border-neutral-200/50">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${executionStatus === "running" ? "bg-emerald-400" : "bg-[#A1A1A1]"}`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${executionStatus === "running" ? "bg-emerald-500 animate-pulse" : "bg-[#71717A]"}`}></span>
            </span>
            <span className="text-[9.5px] font-mono text-[#71717A] font-bold uppercase leading-none">
              {executionStatus === "running" ? "Hive Active" : "STANDBY"}
            </span>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
        {/* 1. Left controls panel */}
      {isSidebarOpen ? (
        <SidebarMain
          onOrchestrate={handleOrchestrate}
          isOrchestrating={isOrchestrating}
          onRunAll={handleRunAll}
          onStep={handleStepExecute}
          onStop={handleStopExecution}
          onReset={handleFullReset}
          executionStatus={executionStatus}
          budget={budget}
          onChangeBudget={(updates) => setBudget((prev) => ({ ...prev, ...updates }))}
          onOpenSettings={() => setIsSettingsOpen(true)}
          topology={topology}
          workflowNotes={workflowNotes}
          hasKeysConfigured={hasKeysConfigured}
          hasWorkspace={agents.length > 0}
          orchestrationModelName={orchestrationModelName}
          agents={agents}
          connections={connections}
          files={files}
          logs={logs}
          onToggleSidebar={() => setIsSidebarOpen(false)}
          onImportWorkflow={handleImportWorkflow}
        />
      ) : (
        <button
          id="btn-sidebar-expand-floating"
          onClick={() => setIsSidebarOpen(true)}
          className="absolute top-4 left-4 z-40 p-2.5 bg-white hover:bg-[#F1F1F3] border border-[#E5E5E7] hover:border-[#A1A1A1] text-black rounded-xl shadow-md hover:shadow-lg transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 font-sans h-10 w-10"
          title="Expand Control Panel"
        >
          <PanelLeftOpen className="w-5 h-5 text-neutral-800" />
        </button>
      )}

      {/* 2. Visual Canvas Core */}
      {agents.length > 0 ? (
        <WorkflowCanvas
          agents={agents}
          connections={connections}
          activeAgentId={activeAgentId}
          onUpdateAgent={onUpdateAgent}
          onAddAgent={handleAddAgent}
          onDeleteAgent={handleDeleteAgent}
          onConnectAgents={handleConnectAgents}
          onDeleteConnection={handleDeleteConnection}
          logs={logs}
          onRunAgentNode={handleRunAgentNode}
        />
      ) : isOrchestrating ? (
        <div id="placeholder-empty-stage" className="flex-1 flex flex-col items-center justify-center p-8 bg-[#F9F9FB] border-r border-[#E5E5E7] text-center text-[#71717A] font-sans select-none">
          <div className="space-y-4 max-w-md" id="loader-orchestrating">
            <div className="relative mx-auto w-16 h-16 flex items-center justify-center">
              <div className="absolute inset-0 border-4 border-black/10 border-t-black rounded-full animate-spin" />
              <Sparkles className="w-6 h-6 text-black animate-pulse" />
            </div>
            <div>
              <h4 className="text-sm font-semibold text-black flex items-center justify-center gap-1.5 font-sans uppercase tracking-wide">
                <span>Decomposing Objective Swarm</span>
              </h4>
              {(() => {
                const info = getModelProviderInfo(orchestrationModelName);
                const estimatedDuration = getModelEstimatedDuration(orchestrationModelName);
                
                let progressPercentage = 0;
                if (orchestrationElapsed < estimatedDuration) {
                  progressPercentage = (orchestrationElapsed / estimatedDuration) * 90;
                } else {
                  const extraTime = orchestrationElapsed - estimatedDuration;
                  progressPercentage = 90 + (8 * (1 - Math.exp(-extraTime / 5)));
                }
                
                const remainingSeconds = Math.max(0.5, estimatedDuration - orchestrationElapsed);
                const remainingText = orchestrationElapsed < estimatedDuration 
                  ? `Est. remaining: ~${remainingSeconds.toFixed(1)}s` 
                  : "Finalizing workforce assembly...";

                return (
                  <>
                    <div className="mt-3 flex flex-col sm:flex-row items-center justify-center gap-2">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-black text-white rounded-full font-mono text-[10px] uppercase font-bold tracking-wider shadow-sm border border-neutral-800">
                        <Cpu className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>Engine: {orchestrationModelName}</span>
                      </div>
                      <div className={`inline-flex items-center gap-1.5 px-3 py-1 text-[10px] font-sans font-bold uppercase tracking-wide rounded-full border shadow-sm ${info.badgeClass}`}>
                        <span className="text-xs shrink-0">{info.icon}</span>
                        <span>{info.provider}</span>
                      </div>
                    </div>

                    {/* Estimated Latency Progress Bar */}
                    <div className="mt-5 max-w-xs mx-auto space-y-1.5 bg-neutral-50 p-2.5 rounded-xl border border-neutral-200/50">
                      <div className="w-full h-2 bg-neutral-200 rounded-full border border-neutral-300/40 overflow-hidden relative shadow-inner">
                        <div 
                          className={`h-full ${info.barClass} transition-all duration-100 ease-out rounded-full shadow-sm`}
                          style={{ width: `${progressPercentage}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-neutral-500 px-0.5">
                        <span>{progressPercentage.toFixed(0)}% complete</span>
                        <span className="animate-pulse text-amber-600 font-semibold">{remainingText}</span>
                      </div>
                    </div>
                  </>
                );
              })()}
              <p className="text-xs text-[#71717A] mt-3.5 leading-relaxed font-sans max-w-sm mx-auto">
                Connecting to Chief Orchestrator model to devise specialize worker paths layout, initial code structures & topology...
              </p>
            </div>
          </div>
        </div>
      ) : (
        <Dashboard
          agentsCount={agents.length}
          connectionsCount={connections.length}
          filesCount={files.length}
          orchestratorModel={orchestrationModelName}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onApplyPreset={handleOrchestrate}
        />
      )}


      {/* 3. Right drawer monitor */}
      <RightWorkspacePanel
        files={files}
        logs={logs}
        memory={memory}
        budget={budget}
        agents={agents}
        onUpdateFile={handleUpdateFile}
        onAddFile={handleAddFile}
        onDeleteFile={handleDeleteFile}
        onClearLogs={handleClearLogs}
      />

      {/* 4. Credentials Setup (BYOK) */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSaved={() => addLog("success", "Hive OS", "Private custom provider credentials saved locally.")}
      />

      {/* 5. Intercept Checkpoint Gateway (Human-In-The-Loop) */}
      {humanPendingAgent && (
        <HumanInTheLoopModal
          isOpen={isHumanModalOpen}
          agentName={humanPendingAgent.name}
          agentId={humanPendingAgent.id}
          currentObjective={humanPendingAgent.objective}
          currentOutput={humanPendingAgent.output || ""}
          availableAgents={agents}
          onAction={handleHumanCheckpointAction}
          onClose={() => setIsHumanModalOpen(false)}
        />
      )}
      </div>
    </div>
  );
}
