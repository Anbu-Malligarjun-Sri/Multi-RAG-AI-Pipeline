/**
 * WebSocket streaming hook for real-time pipeline progress.
 *
 * Connects to the backend WebSocket at /ws/pipeline for live events,
 * with automatic REST fallback when WebSocket is unavailable.
 *
 * Returns a PipelineState object matching the nexus-ai UI design shape.
 */

"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type {
  MultiRAGRequest,
  MultiRAGResponse,
  PipelineEvent,
  PipelineState,
  PipelineStepState,
  ModelCardState,
  StepStatus,
} from "@/types/api";
import { AVAILABLE_MODELS, WS_URL } from "@/lib/constants";

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeInitialSteps(): PipelineStepState[] {
  return [
    { step: "retrieve", status: "pending" },
    { step: "query", status: "pending" },
    { step: "debate", status: "pending" },
    { step: "adjudicate", status: "pending" },
    { step: "done", status: "pending" },
  ];
}

function resolveModel(modelId: string) {
  const found = AVAILABLE_MODELS.find((m) => m.id === modelId);
  return {
    displayName: found?.displayName ?? modelId,
    provider: found?.provider ?? "unknown",
  };
}

function setStep(
  steps: PipelineStepState[],
  step: string,
  status: StepStatus,
  detail?: string,
): PipelineStepState[] {
  return steps.map((s) =>
    s.step === step
      ? { ...s, status, ...(detail !== undefined ? { detail } : {}) }
      : s,
  );
}

const INITIAL_STATE: PipelineState = {
  isRunning: false,
  steps: makeInitialSteps(),
  modelCards: [],
  elapsedMs: 0,
  totalCost: 0,
  response: null,
  error: null,
};

// ── Hook ────────────────────────────────────────────────────────────────────

export function useStreamingPipeline() {
  const [state, setState] = useState<PipelineState>(INITIAL_STATE);
  const wsRef = useRef<WebSocket | null>(null);
  const startRef = useRef<number | null>(null);
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Elapsed-time ticker — runs while pipeline is active
  useEffect(() => {
    if (state.isRunning) {
      if (!startRef.current) startRef.current = Date.now();
      tickRef.current = setInterval(() => {
        setState((p) => ({
          ...p,
          elapsedMs: Date.now() - (startRef.current ?? Date.now()),
        }));
      }, 100);
    } else {
      if (tickRef.current) clearInterval(tickRef.current);
    }
    return () => {
      if (tickRef.current) clearInterval(tickRef.current);
    };
  }, [state.isRunning]);

  // ── REST fallback ───────────────────────────────────────────────────────

  const fallbackToREST = useCallback(async (request: MultiRAGRequest) => {
    setState((prev) => ({
      ...prev,
      steps: setStep(
        setStep(prev.steps, "retrieve", "complete"),
        "query",
        "active",
      ),
    }));

    try {
      const res = await fetch("/api/v1/multi-rag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(
          body.detail || body.message || `Request failed: ${res.status}`,
        );
      }

      const data: MultiRAGResponse = await res.json();

      // Build model cards from the completed response
      const modelCards: ModelCardState[] = [];
      let totalCost = 0;
      if (data.per_model) {
        for (const [key, output] of Object.entries(data.per_model)) {
          const { displayName, provider } = resolveModel(key);
          const card: ModelCardState = {
            model: key,
            provider,
            displayName,
            status: "complete",
            answerPreview: output.answer?.substring(0, 200),
            confidence: output.confidence,
            tokens: output.tokens_used,
            costUsd: output.cost_usd,
            latencyMs: output.latency_ms,
          };
          modelCards.push(card);
          if (output.cost_usd) totalCost += output.cost_usd;
        }
      }

      // Mark all steps as complete
      let steps = makeInitialSteps();
      steps = steps.map((s) => ({ ...s, status: "complete" as StepStatus }));

      setState({
        isRunning: false,
        steps,
        modelCards,
        elapsedMs: Date.now() - (startRef.current ?? Date.now()),
        totalCost,
        response: data,
        error: null,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Pipeline request failed";
      setState((prev) => ({
        ...prev,
        isRunning: false,
        error: message,
        steps: prev.steps.map((s) =>
          s.status === "active" ? { ...s, status: "error" as StepStatus } : s,
        ),
      }));
    }
  }, []);

  // ── Primary run (WebSocket) ─────────────────────────────────────────────

  const run = useCallback(
    (request: MultiRAGRequest) => {
      // Build initial model cards
      const modelCards: ModelCardState[] = request.options.models.map((id) => {
        const { displayName, provider } = resolveModel(id);
        return { model: id, provider, displayName, status: "pending" };
      });

      startRef.current = Date.now();
      setState({
        isRunning: true,
        steps: makeInitialSteps(),
        modelCards,
        elapsedMs: 0,
        totalCost: 0,
        response: null,
        error: null,
      });

      // Close any previous socket
      if (wsRef.current) wsRef.current.close();

      const ws = new WebSocket(`${WS_URL}/ws/pipeline`);
      wsRef.current = ws;

      ws.onopen = () => ws.send(JSON.stringify(request));

      ws.onmessage = (msg) => {
        try {
          const event: PipelineEvent = JSON.parse(msg.data);

          setState((prev) => {
            let steps = prev.steps.map((s) => ({ ...s }));
            let cards = prev.modelCards.map((c) => ({ ...c }));
            let totalCost = prev.totalCost;
            let response = prev.response;
            let error = prev.error;
            let isRunning = prev.isRunning;

            switch (event.event) {
              case "pipeline_start":
                steps = setStep(steps, "retrieve", "active");
                break;

              case "retrieval_start":
                steps = setStep(steps, "retrieve", "active");
                break;

              case "retrieval_complete":
                steps = setStep(
                  steps,
                  "retrieve",
                  "complete",
                  `${event.data.chunks_found ?? 0} chunks`,
                );
                steps = setStep(steps, "query", "active");
                break;

              case "model_start":
                cards = cards.map((c) =>
                  c.model === event.data.model
                    ? { ...c, status: "running" as const }
                    : c,
                );
                break;

              case "model_complete": {
                cards = cards.map((c) =>
                  c.model === event.data.model
                    ? {
                        ...c,
                        status: (event.data.error ? "error" : "complete") as ModelCardState["status"],
                        answerPreview: event.data.answer_preview,
                        confidence: event.data.confidence,
                        tokens: event.data.tokens,
                        costUsd: event.data.cost_usd,
                        latencyMs: event.data.latency_ms,
                        error: event.data.error,
                      }
                    : c,
                );
                if (event.data.cost_usd) totalCost += event.data.cost_usd;
                // When all models finish, advance to debate
                if (cards.every((c) => c.status === "complete" || c.status === "error")) {
                  steps = setStep(steps, "query", "complete");
                }
                break;
              }

              case "debate_round_start":
                steps = setStep(steps, "debate", "active", `Round ${event.data.round ?? 1}`);
                break;

              case "debate_round_complete":
                steps = setStep(steps, "debate", "active", `Round ${event.data.round ?? 1} done`);
                break;

              case "adjudication_start":
                steps = setStep(steps, "debate", "complete");
                steps = setStep(steps, "adjudicate", "active");
                break;

              case "adjudication_complete":
                steps = setStep(steps, "adjudicate", "complete");
                break;

              case "pipeline_complete":
                steps = setStep(steps, "done", "complete");
                isRunning = false;
                response = event.data.response as MultiRAGResponse;
                break;

              case "pipeline_error":
                isRunning = false;
                error = event.data.message ?? "Pipeline error";
                steps = steps.map((s) =>
                  s.status === "active" ? { ...s, status: "error" as StepStatus } : s,
                );
                break;
            }

            return { ...prev, steps, modelCards: cards, totalCost, response, error, isRunning };
          });
        } catch {
          // Ignore malformed messages
        }
      };

      ws.onerror = () => {
        wsRef.current = null;
        fallbackToREST(request);
      };

      ws.onclose = () => {
        wsRef.current = null;
        setState((prev) => {
          // If still running with no result, fall back to REST
          if (prev.isRunning && !prev.response && !prev.error) {
            fallbackToREST(request);
          }
          return prev;
        });
      };
    },
    [fallbackToREST],
  );

  // ── Cancel & reset ──────────────────────────────────────────────────────

  const cancel = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    startRef.current = null;
    setState((prev) => ({
      ...prev,
      isRunning: false,
      error: prev.response ? null : "Cancelled by user",
    }));
  }, []);

  const reset = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    startRef.current = null;
    setState(INITIAL_STATE);
  }, []);

  return { state, run, cancel, reset };
}
