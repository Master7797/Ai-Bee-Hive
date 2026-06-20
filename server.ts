import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(express.json({ limit: "15mb" }));
app.use((req, res, next) => {
  console.log(`[ROUTE LOG] ${req.method} ${req.url} - content-type: ${req.headers["content-type"]}`);
  next();
});

const PORT = 3000;

// Initialize Ollama Cloud API client
const getOllamaClient = () => {
  const apiKey = process.env.OLLAMA_API_KEY;
  const baseUrl = process.env.OLLAMA_BASE_URL || "https://api.ollama.cloud/v1";
  if (!apiKey) {
    console.warn("OLLAMA_API_KEY environment variable is not defined; server-side Ollama calls may fail.");
  }
  return { apiKey: apiKey || "", baseUrl };
};

function normalizeModelName(modelName: string): string {
  const normalized = (modelName || "").trim().toLowerCase();
  if (!normalized) return process.env.OLLAMA_MODEL || "gpt-oss:20b-cloud";
  return modelName;
}

async function generateContentWithFallback(
  client: any,
  targetModel: string,
  params: { contents: any; config: any }
) {
  const activeModel = normalizeModelName(targetModel);

  try {
    const response = await fetch(`${client.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${client.apiKey}`,
        "Content-Type": "application/json",
        "User-Agent": "aistudio-build",
      },
      body: JSON.stringify({
        model: activeModel,
        messages: [
          {
            role: "system",
            content: params.config.systemInstruction || "",
          },
          {
            role: "user",
            content: params.contents,
          },
        ],
        temperature: 0.7,
        max_tokens: 4096,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Ollama API error: ${response.status} - ${JSON.stringify(errorData)}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";
    return { text: content };
  } catch (err: any) {
    console.error(`Error calling Ollama Cloud model ${targetModel}:`, err.message);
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

    const activeApiKey = customApiKey || process.env.OLLAMA_API_KEY;
    const baseUrl = process.env.OLLAMA_BASE_URL || "https://api.ollama.cloud/v1";
    if (!activeApiKey) {
      return res.status(400).json({
        error: "Missing Ollama Cloud API Key. Please click the Settings gear icon (the Settings button in the sidebar) and input your Ollama Cloud API Key in the BYOK Credentials section."
      });
    }

    const client = { apiKey: activeApiKey, baseUrl };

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

Return a valid JSON object with the following structure:
{
  "topology": "Linear|Hierarchical|Loop|Convergent|Conditional",
  "workflowNotes": "Explanation of topology choice",
  "agents": [
    {
      "id": "unique-slug",
      "name": "Display Name",
      "role": "Narrow role definition",
      "objective": "Specific target outcome",
      "model": "gpt-oss:20b-cloud",
      "systemInstruction": "How to write outputs",
      "tools": ["Web Search", "Code Execution"],
      "x": 200,
      "y": 250
    }
  ],
  "connections": [
    {
      "id": "c1",
      "source": "agent-id-1",
      "target": "agent-id-2",
      "label": "What is passed"
    }
  ],
  "workspaceFiles": [
    {
      "name": "workspace/specs.md",
      "content": "Initial content"
    }
  ]
}`;

    const targetModel = orchestratorModel || process.env.OLLAMA_MODEL || "gpt-oss:20b-cloud";
    const response = await generateContentWithFallback(client, targetModel, {
      contents: `Design a multi-agent team and workflow for this task: "${prompt}"
      Budget constraint: Max cost $${budgetSettings?.maxCost || 5.0}.
      
      Return ONLY a valid JSON object, no markdown formatting.`,
      config: {
        systemInstruction: systemPrompt,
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
      customApiKey,
    } = req.body;

    if (!agent) {
      return res.status(400).json({ error: "Agent configuration is required for execution." });
    }

    const activeApiKey = customApiKey || process.env.OLLAMA_API_KEY;
    const baseUrl = process.env.OLLAMA_BASE_URL || "https://api.ollama.cloud/v1";
    if (!activeApiKey) {
      return res.status(400).json({
        error: "Missing Ollama Cloud API Key. Please click the Settings gear icon (the Settings button in the sidebar) and input your Ollama Cloud API Key in the BYOK Credentials section."
      });
    }

    const client = { apiKey: activeApiKey, baseUrl };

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

    const targetModel = agent.model || process.env.OLLAMA_MODEL || "gpt-oss:20b-cloud";
    const response = await generateContentWithFallback(client, targetModel, {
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
