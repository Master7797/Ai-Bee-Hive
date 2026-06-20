import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json({ limit: "15mb" }));
app.use((req, res, next) => {
  console.log(`[ROUTE LOG] ${req.method} ${req.url} - content-type: ${req.headers["content-type"]}`);
  next();
});

const PORT = 3000;

// Initialize GoogleGenAI SDK safely
const getGeminiClient = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("GEMINI_API_KEY environment variable is not defined; server-side Gemini calls may fail.");
  }
  return new GoogleGenAI({
    apiKey: apiKey || "",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

function normalizeModelName(modelName: string): string {
  const normalized = (modelName || "").trim().toLowerCase();
  if (!normalized) return "gemini-3.5-flash";

  // Map prohibited/deprecated Gemini models to modern Gemini models.
  if (
    normalized.includes("1.5-pro") ||
    normalized.includes("2.5-pro") ||
    normalized.includes("2.0-pro") ||
    normalized.includes("3-pro") ||
    normalized === "gemini-pro"
  ) {
    return "gemini-3.1-pro-preview"; // Modern reasoning model
  }
  if (
    normalized.includes("1.5-flash") ||
    normalized.includes("2.0-flash") ||
    normalized.includes("flash")
  ) {
    return "gemini-3.5-flash"; // Modern standard model
  }
  return modelName;
}

async function generateContentWithFallback(
  ai: any,
  targetModel: string,
  params: { contents: any; config: any }
) {
  const activeModel = normalizeModelName(targetModel);
  const fallbackList: string[] = [];
  const modelLower = activeModel.toLowerCase();
  if (modelLower.includes("gemini")) {
    if (modelLower.includes("3.1-pro")) {
      fallbackList.push("gemini-3.5-flash");
    } else {
      fallbackList.push("gemini-3.1-pro-preview");
    }
  }

  try {
    return await ai.models.generateContent({
      model: activeModel,
      ...params,
    });
  } catch (err: any) {
    const errMsg = ((err.message || "") + " " + JSON.stringify(err)).toLowerCase();
    const isTransient =
      err.status === 503 ||
      err.status === 429 ||
      err.code === 503 ||
      err.code === 429 ||
      errMsg.includes("503") ||
      errMsg.includes("429") ||
      errMsg.includes("unavailable") ||
      errMsg.includes("resourceexhausted") ||
      errMsg.includes("high demand") ||
      errMsg.includes("spike");

    if (isTransient && fallbackList.length > 0) {
      console.warn(`Primary model ${targetModel} failed with transient error: ${err.message}. Trying fallbacks: ${fallbackList.join(", ")}`);
      for (const fallbackModel of fallbackList) {
        if (fallbackModel === targetModel) continue;
        try {
          console.log(`Fallback: Attempting to call ${fallbackModel}...`);
          const response = await ai.models.generateContent({
            model: fallbackModel,
            ...params,
          });
          console.log(`Fallback SUCCESS using model ${fallbackModel}.`);
          return response;
        } catch (fallbackErr: any) {
          console.warn(`Fallback to ${fallbackModel} failed: ${fallbackErr.message || fallbackErr}`);
        }
      }
    }
    throw err;
  }
}

function cleanAndParseJSON(str: string): any {
  let cleaned = (str || "").trim();

  // 1. Try raw parsing first
  try {
    return JSON.parse(cleaned);
  } catch (err) {}

  // 2. Clear out any codeblock formatting anywhere in the string
  if (cleaned.includes("```")) {
    cleaned = cleaned.replace(/```json/gi, "");
    cleaned = cleaned.replace(/```/g, "");
    cleaned = cleaned.trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch (err) {}

  // 3. Match the largest bounding bracket block { ... }
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    const candidate = jsonMatch[0].trim();
    try {
      return JSON.parse(candidate);
    } catch (_) {
      // 4. If direct parse fails, try to repair raw unescaped control characters (like raw newlines/tabs inside string values)
      try {
        // Replace raw unescaped newlines within key-value strings with \n
        // A simple regex to replace actual newlines that are not preceded by a backslash inside open-quotes is hard,
        // but we can do a robust find & replace for common unescaped newlines.
        let repaired = candidate
          .replace(/\n/g, "\\n")
          // Re-correct some unintended escapes that we broke
          .replace(/\\n\\n/g, "\\n")
          .replace(/\{\\n/g, "{")
          .replace(/\\n\}/g, "}")
          .replace(/\\n\s*:/g, ":")
          .replace(/:\s*\\n/g, ":")
          .replace(/,\\n/g, ",")
          .replace(/\\n,/g, ",");
        
        return JSON.parse(repaired);
      } catch (repairErr) {
        // If it still fails, find structural components or attempt to build a fallback JSON structure
        console.warn("Failed repairing JSON candidate. Building fallback recovery block from raw text.");
      }
    }
  }

  // 5. Fallback object so we never crash
  return {
    agentOutput: str,
    fileUpdates: [],
    tokenEstimates: { inputTokens: 500, outputTokens: 1000 }
  };
}

// 1. Orchestrate Phase - Breaks down user queries into detailed agent systems
app.all("/api/orchestrate", async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: `Method ${req.method} not allowed on /api/orchestrate. Please use POST.` });
  }
  try {
    const { prompt, budgetSettings, orchestratorModel, customApiKey } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required for orchestration." });
    }

    const activeApiKey = customApiKey || process.env.GEMINI_API_KEY;
    if (!activeApiKey) {
      return res.status(400).json({
        error: "Missing Google Gemini API Key. Please click the Settings gear icon (the Settings button in the sidebar) and input your Google Gemini API Key in the BYOK Credentials section."
      });
    }

    const ai = new GoogleGenAI({
      apiKey: activeApiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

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

Ensure coordinates (x, y) are spaced beautifully to form a visually striking graph layout on an 800x500 visual canvas.`;

    const orchestrateSchema = {
      type: Type.OBJECT,
      properties: {
        topology: {
          type: Type.STRING,
          description: "One of: Linear, Hierarchical, Loop, Convergent, Conditional",
        },
        workflowNotes: {
          type: Type.STRING,
          description: "Explanation of why this topology was chosen and the execution plan.",
        },
        agents: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: "Unique slug identifier (e.g. product-manager)" },
              name: { type: Type.STRING, description: "Display name of the agent role (e.g. Product Manager)" },
              role: { type: Type.STRING, description: "Narrow title definition of the role" },
              objective: { type: Type.STRING, description: "The agent's specific target outcome" },
              model: { type: Type.STRING, description: "Suggested model (e.g. gemini-3.5-flash, claude-3.5-sonnet, gpt-4o)" },
              systemInstruction: { type: Type.STRING, description: "Optimized instructions detailing how they write outputs to the workspace file of their responsibility." },
              tools: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "List of tools requested: Web Search, Code Execution, File Writer, Synthesis Engine",
              },
              x: { type: Type.NUMBER, description: "X coordinate (50 - 750) for the node canvas" },
              y: { type: Type.NUMBER, description: "Y coordinate (50 - 450) for the node canvas" },
            },
            required: ["id", "name", "role", "objective", "model", "systemInstruction", "tools", "x", "y"],
          },
        },
        connections: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: "Unique connection ID (e.g., c1)" },
              source: { type: Type.STRING, description: "Source agent ID" },
              target: { type: Type.STRING, description: "Target agent ID" },
              label: { type: Type.STRING, description: "Label for the edge showing what is passed (e.g., Specs, Code, Feedback)" },
            },
            required: ["id", "source", "target"],
          },
        },
        workspaceFiles: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING, description: "Relative file path and extension (e.g. workspace/specs.md)" },
              content: { type: Type.STRING, description: "Initial file layout or empty template code" },
            },
            required: ["name", "content"],
          },
        },
      },
      required: ["topology", "workflowNotes", "agents", "connections", "workspaceFiles"],
    };

    const targetModel = orchestratorModel || "gemini-3.5-flash";
    const response = await generateContentWithFallback(ai, targetModel, {
      contents: `Design a multi-agent team and workflow for this task: "${prompt}"
      Budget constraint: Max cost $${budgetSettings?.maxCost || 5.0}.`,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: orchestrateSchema,
      },
    });

    const parsedData = cleanAndParseJSON(response.text || "{}");
    res.json(parsedData);
  } catch (err: any) {
    console.error("Orchestration error:", err);
    res.status(500).json({ error: err.message || "An error occurred during agent orchestration." });
  }
});

// 2. Execute Node Phase - Runs an individual agent's logic on top of their workspace
app.all("/api/execute-node", async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: `Method ${req.method} not allowed on /api/execute-node. Please use POST.` });
  }
  try {
    const {
      agent,
      precedingInputs,
      workspaceFiles,
      userComments,
      customApiKey, // If user brings their own key for Gemini on the frontend
    } = req.body;

    if (!agent) {
      return res.status(400).json({ error: "Agent configuration is required for execution." });
    }

    // Determine API Key source (BYOK or system standard)
    const activeApiKey = customApiKey || process.env.GEMINI_API_KEY;
    if (!activeApiKey) {
      return res.status(400).json({
        error: "Missing Google Gemini API Key. Please click the Settings gear icon (the Settings button in the sidebar) and input your Google Gemini API Key in the BYOK Credentials section."
      });
    }

    const ai = new GoogleGenAI({
      apiKey: activeApiKey,
      httpOptions: {
        headers: { "User-Agent": "aistudio-build" },
      },
    });

    // Provide context of files and other agents
    const filesContext = workspaceFiles && workspaceFiles.length > 0
      ? workspaceFiles.map((f: any) => `### FILE: ${f.name}\n${f.content || "(empty)"}`).join("\n\n")
      : "No files present in workspace yet.";

    const inputContext = precedingInputs && precedingInputs.length > 0
      ? precedingInputs.map((pi: any) => `- From Agent [${pi.fromAgentName}]: "${pi.output}"`).join("\n")
      : "No preceding inputs. You are at the starting block of the execution.";

    const systemInstruction = `${agent.systemInstruction}

You are working in a COLLABORATIVE WORKSPACE. You MUST write or propose updates directly to the relevant workspace files or provide a comprehensive text outcome in your final output.
You must return a raw JSON object containing three fields:
1. "agentOutput": A conversational summary or final message of what you did.
2. "fileUpdates": An array of objects: { name: string, content: string, changeType: "create" | "update" | "delete" }, describing files you modified or created. Keep the file paths exact!
3. "tokenEstimates": { inputTokens: number, outputTokens: number }, representing roughly your input/output sizes.`;

    const targetModel = agent.model || "gemini-3.5-flash";
    const response = await generateContentWithFallback(ai, targetModel, {
      contents: `Execute your agent task.
Current Workspace files:
${filesContext}

Preceding inputs passed down to you:
${inputContext}

User instructions/feedback (if any):
${userComments || "None"}

Please perform your task to complete your objective: "${agent.objective}". Make sure to modify appropriate files in the workspace (and create new ones if helpful) to deliver real progress.
Return a valid JSON output matching:
{
  "agentOutput": "Detailed text status of work completed...",
  "fileUpdates": [
     { "name": "workspace/specs.md", "content": "Updated content...", "changeType": "update" }
  ],
  "tokenEstimates": { "inputTokens": 1024, "outputTokens": 800 }
}`,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    const parsedData = cleanAndParseJSON(response.text || "{}");
    res.json(parsedData);
  } catch (err: any) {
    console.error("Agent node execution error:", err);
    res.status(500).json({ error: err.message || "An error occurred during agent node execution." });
  }
});

// 3. BYOK Proxy endpoint - Resolves CORS blockages when making requests to other LLM providers (Groq, DeepSeek, OpenAI, Anthropic)
app.all("/api/proxy", async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: `Method ${req.method} not allowed on /api/proxy. Please use POST.` });
  }
  try {
    const { url, headers, method, body } = req.body;
    if (!url) {
      return res.status(400).json({ error: "Target URL is required for proxying." });
    }

    console.log(`BYOK Proxy routing to: ${url}`);

    const response = await fetch(url, {
      method: method || "POST",
      headers: headers || { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });

    const contentType = response.headers.get("content-type") || "";
    let data;

    if (contentType.includes("application/json")) {
      data = await response.json();
    } else {
      data = await response.text();
    }

    res.status(response.status).json({
      status: response.status,
      headers: Object.fromEntries(response.headers.entries()),
      data,
    });
  } catch (err: any) {
    const isConnRefused = err?.message?.includes("fetch failed") || err?.code === "ECONNREFUSED" || err?.code === "ENOTFOUND";
    if (isConnRefused) {
      // Offline or unreachable endpoints are normal (e.g. local Ollama sandbox not started). Handle silently.
      res.status(503).json({ error: "Target host is offline or unreachable." });
    } else {
      res.status(500).json({ error: err.message || "An error occurred in client API proxying." });
    }
  }
});

// Initialize Vite server for HMR or Fallback to Static dist serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[AI Bee Hive] Server successfully booting at http://0.0.0.0:${PORT}`);
  });
}

startServer();
