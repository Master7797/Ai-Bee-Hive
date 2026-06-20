export interface AgentHistoryEntry {
  timestamp: string;
  status: "idle" | "running" | "completed" | "paused" | "failed";
  outcome: string;
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  objective: string;
  model: string;
  systemInstruction: string;
  tools: string[];
  x: number;
  y: number;
  status: "idle" | "running" | "completed" | "paused" | "failed";
  history?: AgentHistoryEntry[];
  output?: string;
  error?: string;
}

export interface Connection {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface WorkspaceFile {
  name: string;
  content: string;
}

export interface ExecutionLog {
  id: string;
  timestamp: string;
  level: "info" | "success" | "warn" | "error";
  agentName?: string;
  message: string;
  costEstimated?: number;
  tokensEstimated?: number;
  errorDetails?: string;
  executionTimeMs?: number;
}

export interface BudgetSettings {
  maxCost: number;
  maxTokens: number;
  maxRuntime: number; // in seconds
  currentCost: number;
  currentTokens: number;
  currentRuntime: number;
}

export interface MemoryState {
  shortTerm: string[];
  longTerm: string[];
  sharedMemory: string;
}

export interface CustomLocalModel {
  id: string;
  name: string;
  endpoint: string;
  apiKey?: string;
}

export interface SettingsStore {
  geminiKey: string;
  openRouterKey: string;
  openaiKey: string;
  anthropicKey: string;
  groqKey: string;
  deepseekKey: string;
  ollamaKey: string;
  orchestratorModel?: string;
  customLocalModels?: CustomLocalModel[];
}
