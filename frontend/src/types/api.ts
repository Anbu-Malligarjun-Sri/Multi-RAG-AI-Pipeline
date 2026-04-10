/**
 * TypeScript types matching the backend API schemas.
 */

// ── Enums ───────────────────────────────────────────────────────────────────

export type TaskType = "code" | "image" | "explanation" | "summarization" | "multi";

export type RequestStatus = "pending" | "processing" | "completed" | "failed" | "partial";

export type DebateStrategy =
  | "parallel_adjudicate"
  | "round_robin"
  | "pairwise_rebuttal"
  | "weighted_ensemble";

// ── Request types ───────────────────────────────────────────────────────────

export interface UserAPIKeys {
  openai?: string;
  gemini?: string;
  claude?: string;
}

export interface RequestOptions {
  models: string[];
  debate_rounds: number;
  debate_strategy: DebateStrategy;
  max_cost_usd: number;
  max_tokens: number;
  temperature: number;
  include_provenance: boolean;
  run_sandbox: boolean;
  fetch_code?: boolean;
}

export interface MultiRAGRequest {
  prompt: string;
  task_type: TaskType;
  context_docs?: string[];
  user_api_keys?: UserAPIKeys;
  options: RequestOptions;
  tone?: string;
}

// ── Response types ──────────────────────────────────────────────────────────

export interface ModelOutput {
  model: string;
  provider: string;
  answer: string;
  rationale: string[];
  confidence: number;
  provenance: string[];
  executable_code?: string;
  tokens_used: number;
  cost_usd: number;
  latency_ms: number;
}

export interface DebateEntry {
  round: number;
  model: string;
  rebuttal_points: string[];
  revised_answer?: string;
  changed_answer: boolean;
}

export interface ProvenanceItem {
  model: string;
  contribution: string;
}

export interface CostMetrics {
  total_tokens: number;
  prompt_tokens: number;
  completion_tokens: number;
  cost_usd: number;
  models_called: number;
  debate_rounds_executed: number;
  latency_total_ms: number;
}

export interface MultiRAGResponse {
  request_id: string;
  status: RequestStatus;
  final_answer: string;
  executable_code?: string;
  adjudicator_reasoning?: string;
  provenance: ProvenanceItem[];
  per_model: Record<string, ModelOutput>;
  debate_log: DebateEntry[];
  metrics: CostMetrics;
  created_at: string;
}

export interface ErrorResponse {
  request_id: string;
  status: string;
  error_code: string;
  message: string;
  details?: Record<string, unknown>;
}

// ── WebSocket Events ───────────────────────────────────────────────

export type PipelineEventType =
  | "pipeline_start"
  | "retrieval_start"
  | "retrieval_complete"
  | "model_start"
  | "model_complete"
  | "debate_round_start"
  | "debate_round_complete"
  | "adjudication_start"
  | "adjudication_complete"
  | "pipeline_complete"
  | "pipeline_error";

export type PipelineStep = "retrieve" | "query" | "debate" | "adjudicate" | "done";

export type StepStatus = "pending" | "active" | "complete" | "error";

export type ModelCardStatus = "pending" | "running" | "complete" | "error";

export interface PipelineEvent {
  event: PipelineEventType;
  request_id: string;
  timestamp: string;
  data: Record<string, any>;
}

// ── Dashboard Types ────────────────────────────────────────────────

export interface HistoryItem {
  id: string;
  prompt: string;
  task_type: string;
  models: string[];
  debate_rounds: number;
  debate_strategy: string;
  status: string;
  final_answer_preview: string;
  total_tokens: number;
  cost_usd: number;
  latency_ms: number;
  models_used: number;
  debate_rounds_executed: number;
  created_at: string;
}

export interface DashboardHistory {
  total: number;
  limit: number;
  offset: number;
  items: HistoryItem[];
}

export interface DashboardAnalytics {
  total_requests: number;
  total_cost_usd: number;
  total_tokens: number;
  avg_latency_ms: number;
  success_rate: number;
  model_distribution: Record<string, number>;
  task_type_distribution: Record<string, number>;
  cost_over_time: Array<{ timestamp: string; cost_usd: number; tokens: number }>;
  top_models_by_usage: Array<{ model: string; count: number }>;
}

export interface HealthResponse {
  status: string;
  version: string;
  environment: string;
}

export interface DocumentUploadResponse {
  document_id: string;
  filename: string;
  chunks_created: number;
  status: string;
}

// ── Pipeline UI State ──────────────────────────────────────────────

export interface PipelineStepState {
  step: PipelineStep;
  status: StepStatus;
  detail?: string;
}

export interface ModelCardState {
  model: string;
  provider: string;
  displayName: string;
  status: ModelCardStatus;
  answerPreview?: string;
  confidence?: number;
  tokens?: number;
  costUsd?: number;
  latencyMs?: number;
  error?: string;
}

export interface PipelineState {
  isRunning: boolean;
  steps: PipelineStepState[];
  modelCards: ModelCardState[];
  elapsedMs: number;
  totalCost: number;
  response: MultiRAGResponse | null;
  error: string | null;
}
