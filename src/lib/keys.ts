import { SettingsStore } from "../types";

const KEYS_STORAGE_KEY = "ai_bee_hive_keys";

export function loadSettings(): SettingsStore {
  try {
    const saved = localStorage.getItem(KEYS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        geminiKey: parsed.geminiKey || "",
        openRouterKey: parsed.openRouterKey || "",
        openaiKey: parsed.openaiKey || "",
        anthropicKey: parsed.anthropicKey || "",
        groqKey: parsed.groqKey || "",
        deepseekKey: parsed.deepseekKey || "",
        ollamaKey: parsed.ollamaKey || "",
        orchestratorModel: parsed.orchestratorModel || "gemini-3.5-flash",
        customLocalModels: parsed.customLocalModels || [],
      };
    }
  } catch (e) {
    console.error("Failed to load settings from localStorage:", e);
  }
  return {
    geminiKey: "",
    openRouterKey: "",
    openaiKey: "",
    anthropicKey: "",
    groqKey: "",
    deepseekKey: "",
    ollamaKey: "",
    orchestratorModel: "gemini-3.5-flash",
    customLocalModels: [],
  };
}

export function saveSettings(settings: SettingsStore): void {
  try {
    localStorage.setItem(KEYS_STORAGE_KEY, JSON.stringify(settings));
  } catch (e) {
    console.error("Failed to save settings to localStorage:", e);
  }
}
