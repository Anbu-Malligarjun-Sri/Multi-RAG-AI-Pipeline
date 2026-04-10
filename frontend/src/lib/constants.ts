import type { DebateStrategy, TaskType } from "@/types/api";

// ── Provider Colors (HSL for use with design tokens) ──────────────

export const PROVIDER_COLORS = {
  openai:  { hsl: "160 83% 35%", hex: "#10A37F", label: "OpenAI" },
  gemini:  { hsl: "217 71% 53%", hex: "#4285F4", label: "Google" },
  claude:  { hsl: "20 60% 60%",  hex: "#D97757", label: "Anthropic" },
  groq:    { hsl: "262 80% 58%", hex: "#7C3AED", label: "Groq (Free)" },
} as const;

export type Provider = keyof typeof PROVIDER_COLORS;

// ── Available Models ───────────────────────────────────────────────

export interface ModelInfo {
  id: string;
  provider: Provider;
  displayName: string;
  cost: 1 | 2 | 3 | 4;
  free?: boolean;
}

export const AVAILABLE_MODELS: ModelInfo[] = [
  // ── Groq — FREE open-source models (recommended) ─────────────────
  { id: "groq:llama-3.3-70b-versatile", provider: "groq", displayName: "Llama 3.3 70B",      cost: 1, free: true },
  { id: "groq:llama-3.1-8b-instant",    provider: "groq", displayName: "Llama 3.1 8B Instant", cost: 1, free: true },
  { id: "groq:mixtral-8x7b-32768",      provider: "groq", displayName: "Mixtral 8x7B",        cost: 1, free: true },
  { id: "groq:gemma2-9b-it",            provider: "groq", displayName: "Gemma 2 9B",           cost: 1, free: true },
  { id: "groq:llama3-70b-8192",         provider: "groq", displayName: "Llama 3 70B",          cost: 1, free: true },

  // ── OpenAI (paid) ─────────────────────────────────────────────────
  { id: "openai:gpt-4o",      provider: "openai", displayName: "GPT-4o",       cost: 2 },
  { id: "openai:gpt-4o-mini", provider: "openai", displayName: "GPT-4o Mini",  cost: 1 },
  { id: "openai:gpt-4-turbo", provider: "openai", displayName: "GPT-4 Turbo",  cost: 3 },

  // ── Google Gemini (paid) ──────────────────────────────────────────
  { id: "gemini:gemini-2.5-pro",   provider: "gemini", displayName: "Gemini 2.5 Pro",   cost: 3 },
  { id: "gemini:gemini-2.5-flash", provider: "gemini", displayName: "Gemini 2.5 Flash", cost: 1 },
  { id: "gemini:gemini-2.0-flash", provider: "gemini", displayName: "Gemini 2.0 Flash", cost: 1 },

  // ── Anthropic Claude (paid) ───────────────────────────────────────
  { id: "claude:claude-3-5-sonnet-20241022", provider: "claude", displayName: "Claude 3.5 Sonnet", cost: 2 },
  { id: "claude:claude-3-haiku-20240307",    provider: "claude", displayName: "Claude 3 Haiku",    cost: 1 },
  { id: "claude:claude-3-opus-20240229",     provider: "claude", displayName: "Claude 3 Opus",     cost: 4 },
];

export const MODELS_BY_PROVIDER = {
  groq:   AVAILABLE_MODELS.filter((m) => m.provider === "groq"),
  openai: AVAILABLE_MODELS.filter((m) => m.provider === "openai"),
  gemini: AVAILABLE_MODELS.filter((m) => m.provider === "gemini"),
  claude: AVAILABLE_MODELS.filter((m) => m.provider === "claude"),
};

// ── Task Types ─────────────────────────────────────────────────────

export const TASK_TYPE_CONFIG: Record<TaskType, { label: string; icon: string }> = {
  explanation:   { label: "Explanation",  icon: "MessageSquare" },
  code:          { label: "Code",         icon: "Code2" },
  summarization: { label: "Summary",      icon: "FileText" },
  image:         { label: "Image",        icon: "Image" },
  multi:         { label: "Multi-Modal",  icon: "Layers" },
};

// ── Debate Strategies ──────────────────────────────────────────────

export const DEBATE_STRATEGIES: { value: DebateStrategy; label: string; description: string }[] = [
  { value: "parallel_adjudicate", label: "Parallel Adjudicate", description: "Models answer independently, adjudicator synthesizes" },
  { value: "round_robin",         label: "Round Robin",         description: "Sequential rebuttals, each reacting to the previous" },
  { value: "pairwise_rebuttal",   label: "Pairwise",            description: "Every model debates every other model (exhaustive)" },
  { value: "weighted_ensemble",   label: "Weighted Ensemble",   description: "No debate, confidence-weighted synthesis" },
];

// ── Tone Options ───────────────────────────────────────────────────

export const TONE_OPTIONS = ["Auto", "Formal", "Casual", "Technical", "Creative", "Academic"] as const;

// ── Default Settings (single fast free model for quick testing) ────────

export const DEFAULT_SETTINGS = {
  models: [
    "groq:llama-3.1-8b-instant",
  ],
  debate_rounds: 0,
  debate_strategy: "parallel_adjudicate" as DebateStrategy,
  max_cost_usd: 5.0,
  max_tokens: 4096,
  temperature: 0.7,
  include_provenance: true,
  run_sandbox: false,
  tone: "Auto",
  task_type: "explanation" as TaskType,
};

// ── API Config ─────────────────────────────────────────────────────

export const API_BASE_URL = "/api/v1";
export const WS_URL =
  typeof window !== "undefined"
    ? `${window.location.protocol === "https:" ? "wss:" : "ws:"}//localhost:8000/api/v1`
    : "ws://localhost:8000/api/v1";
export const HEALTH_POLL_INTERVAL = 30_000;