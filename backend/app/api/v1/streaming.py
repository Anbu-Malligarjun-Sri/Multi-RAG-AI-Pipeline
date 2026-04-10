"""
WebSocket streaming endpoint for real-time pipeline progress.

Streams JSON events as the pipeline executes:
  - pipeline_start
  - retrieval_complete
  - model_start / model_complete (per model)
  - debate_round_start / debate_round_complete
  - adjudication_start / adjudication_complete
  - pipeline_complete / pipeline_error
"""

from __future__ import annotations

import asyncio
import json
import traceback
import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.adapters.base import LLMResponse
from app.core.config import get_settings
from app.core.logging import get_logger
from app.models.schemas import DebateEntry, MultiRAGRequest, TaskType

logger = get_logger(__name__)
router = APIRouter(tags=["WebSocket Streaming"])


class StreamEvent:
    """Represents a typed pipeline event sent over WebSocket."""

    def __init__(
        self,
        event_type: str,
        data: dict[str, Any] | None = None,
        request_id: str = "",
    ):
        self.event_type = event_type
        self.data = data or {}
        self.request_id = request_id
        self.timestamp = datetime.utcnow().isoformat()

    def to_json(self) -> str:
        return json.dumps(
            {
                "event": self.event_type,
                "request_id": self.request_id,
                "timestamp": self.timestamp,
                "data": self.data,
            }
        )


class StreamingPipelineOrchestrator:
    """
    Pipeline orchestrator variant that emits progress events
    over a WebSocket instead of returning a single response.
    """

    def __init__(self, ws: WebSocket, request_id: str):
        self._ws = ws
        self._request_id = request_id
        self._settings = get_settings()

    async def emit(self, event_type: str, data: dict[str, Any] | None = None):
        """Send a typed event to the connected client."""
        event = StreamEvent(event_type, data, self._request_id)
        try:
            await self._ws.send_text(event.to_json())
        except Exception:
            pass  # Client may have disconnected

    async def run(self, request: MultiRAGRequest):
        """Execute the full pipeline with streaming progress events."""
        import time
        from app.adapters.base import LLMRequest, LLMResponse
        from app.adapters.registry import get_adapter
        from app.prompts.templates import (
            build_adjudicator_prompt,
            build_answer_prompt,
            build_code_fallback_prompt,
            build_rebuttal_prompt,
            infer_task_type,
        )
        from app.adapters.base import extract_code_block
        from app.retrieval.retriever import retrieve_context

        start = time.perf_counter()
        effective_task_type = infer_task_type(request.prompt, request.task_type)

        await self.emit("pipeline_start", {
            "models": request.options.models,
            "debate_rounds": request.options.debate_rounds,
            "task_type": request.task_type.value
            if hasattr(request.task_type, "value")
            else request.task_type,
        })

        # ── Step 1: Retrieval ────────────────────────────────────────
        await self.emit("retrieval_start")
        try:
            api_key = None
            if request.user_api_keys:
                api_key = request.user_api_keys.openai
            context_chunks = await retrieve_context(
                query=request.prompt,
                doc_ids=request.context_docs,
                api_key=api_key,
            )
            await self.emit("retrieval_complete", {
                "chunks_found": len(context_chunks),
            })
        except Exception as exc:
            context_chunks = []
            await self.emit("retrieval_complete", {
                "chunks_found": 0,
                "warning": str(exc),
            })

        # ── Step 2: Parallel LLM calls ──────────────────────────────
        system_prompt, user_prompt = build_answer_prompt(
            user_prompt=request.prompt,
            context_chunks=context_chunks,
                task_type=effective_task_type,
            max_tokens=request.options.max_tokens,
            tone=request.tone,
        )

        model_outputs: dict[str, LLMResponse] = {}

        async def call_model(model_spec: str) -> tuple[str, LLMResponse]:
            await self.emit("model_start", {"model": model_spec})
            adapter, model_id = get_adapter(model_spec, request.user_api_keys)
            llm_req = LLMRequest(
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                context_chunks=context_chunks,
                max_tokens=request.options.max_tokens,
                temperature=request.options.temperature,
                model=model_id,
            )
            resp = await adapter.send_prompt(llm_req)
            await self.emit("model_complete", {
                "model": model_spec,
                "answer_preview": (resp.answer or "")[:200],
                "confidence": resp.confidence,
                "tokens": resp.total_tokens,
                "cost_usd": round(resp.cost_usd, 4),
                "latency_ms": resp.latency_ms,
                "error": resp.error,
            })
            return model_spec, resp

        tasks = [call_model(spec) for spec in request.options.models]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        for result in results:
            if isinstance(result, Exception):
                logger.error("model_call_exception", error=str(result))
                continue
            name, resp = result
            model_outputs[name] = resp

        # ── Step 3: Debate rounds ───────────────────────────────────
        from app.models.schemas import DebateEntry

        debate_log: list[DebateEntry] = []
        model_names = list(model_outputs.keys())

        if request.options.debate_rounds > 0 and len(model_names) >= 2:
            for round_num in range(1, request.options.debate_rounds + 1):
                await self.emit("debate_round_start", {"round": round_num})

                round_entries: list[DebateEntry] = []

                for i, model_name in enumerate(model_names):
                    other_idx = (i + 1) % len(model_names)
                    other_name = model_names[other_idx]
                    own_output = model_outputs[model_name]
                    other_output = model_outputs[other_name]

                    sys_p, usr_p = build_rebuttal_prompt(
                        user_prompt=request.prompt,
                        own_answer=own_output.answer,
                        other_model=other_name,
                        other_answer=other_output.answer,
                        other_rationale=other_output.rationale,
                        context_chunks=context_chunks,
                    )

                    adapter, model_id = get_adapter(
                        model_name, request.user_api_keys
                    )
                    llm_req = LLMRequest(
                        system_prompt=sys_p,
                        user_prompt=usr_p,
                        max_tokens=800,
                        temperature=0.5,
                        model=model_id,
                    )
                    resp = await adapter.send_prompt(llm_req)
                    entry = self._parse_rebuttal(resp, model_name, round_num)
                    round_entries.append(entry)

                    # Apply revision if model changed its answer
                    if entry.changed_answer and entry.revised_answer and model_name in model_outputs:
                        model_outputs[model_name].answer = entry.revised_answer

                debate_log.extend(round_entries)
                await self.emit("debate_round_complete", {
                    "round": round_num,
                    "entries": [e.model_dump() for e in round_entries],
                })

        # ── Step 4: Adjudication ────────────────────────────────────
        await self.emit("adjudication_start")

        from app.models.schemas import ProvenanceItem

        if len(model_outputs) == 0:
            final_answer = "No model outputs available."
            provenance_items: list[ProvenanceItem] = []
            adj_reasoning = None
        elif len(model_outputs) == 1:
            only = next(iter(model_outputs.values()))
            final_answer = only.answer
            provenance_items = [
                ProvenanceItem(model=only.model, contribution="sole answer")
            ]
            adj_reasoning = None
        else:
            model_output_dicts = {
                name: {
                    "answer": out.answer,
                    "rationale": out.rationale,
                    "confidence": out.confidence,
                    "provenance": out.provenance,
                    "executable_code": out.executable_code,
                }
                for name, out in model_outputs.items()
            }
            debate_dicts = (
                [e.model_dump() for e in debate_log] if debate_log else None
            )

            sys_p, usr_p = build_adjudicator_prompt(
                user_prompt=request.prompt,
                task_type=effective_task_type,
                model_outputs=model_output_dicts,
                debate_log=debate_dicts,
            )

            adj_spec = self._settings.ADJUDICATOR_MODEL
            adapter, model_id = get_adapter(adj_spec, request.user_api_keys)
            llm_req = LLMRequest(
                system_prompt=sys_p,
                user_prompt=usr_p,
                max_tokens=request.options.max_tokens,
                temperature=0.3,
                model=model_id,
            )
            resp = await adapter.send_prompt(llm_req)

            try:
                data = json.loads(resp.answer)
                final_answer = data.get("final_answer", resp.answer)
                adj_reasoning = data.get("reasoning", "")
                prov_raw = data.get("provenance", [])
                provenance_items = [
                    ProvenanceItem(
                        model=p.get("model", "unknown"),
                        contribution=p.get("contribution", ""),
                    )
                    for p in prov_raw
                ]
            except (json.JSONDecodeError, AttributeError):
                best = max(model_outputs.values(), key=lambda o: o.confidence)
                final_answer = best.answer
                provenance_items = [
                    ProvenanceItem(
                        model=best.model, contribution="highest confidence"
                    )
                ]
                adj_reasoning = f"Adjudicator parse failed; fell back to {best.model}."

        if effective_task_type == TaskType.CODE or request.options.fetch_code:
            existing_code = None
            for out in model_outputs.values():
                if out.executable_code and out.executable_code.strip():
                    existing_code = out.executable_code.strip()
                    break
            if not existing_code:
                existing_code = extract_code_block(final_answer)

            if not existing_code:
                model_output_dicts = {
                    name: {
                        "answer": out.answer,
                        "rationale": out.rationale,
                        "confidence": out.confidence,
                        "provenance": out.provenance,
                        "executable_code": out.executable_code,
                    }
                    for name, out in model_outputs.items()
                }
                sys_p, usr_p = build_code_fallback_prompt(
                    user_prompt=request.prompt,
                    context_chunks=context_chunks,
                    model_outputs=model_output_dicts,
                    tone=request.tone,
                )
                adj_spec = self._settings.ADJUDICATOR_MODEL
                adapter, model_id = get_adapter(adj_spec, request.user_api_keys)
                llm_req = LLMRequest(
                    system_prompt=sys_p,
                    user_prompt=usr_p,
                    max_tokens=max(request.options.max_tokens, 1200),
                    temperature=0.0,
                    model=model_id,
                )
                resp = await adapter.send_prompt(llm_req)
                existing_code = resp.executable_code or extract_code_block(resp.answer)

            if existing_code:
                final_answer = existing_code

        executable_code = None
        for out in model_outputs.values():
            if out.executable_code and out.executable_code.strip():
                executable_code = out.executable_code.strip()
                break
        if not executable_code:
            executable_code = extract_code_block(final_answer)

        await self.emit("adjudication_complete", {
            "final_answer_preview": final_answer[:300],
        })

        # ── Step 5: Build final response ────────────────────────────
        elapsed_ms = int((time.perf_counter() - start) * 1000)
        total_prompt = sum(o.prompt_tokens for o in model_outputs.values())
        total_completion = sum(
            o.completion_tokens for o in model_outputs.values()
        )
        total_cost = sum(o.cost_usd for o in model_outputs.values())

        from app.models.schemas import (
            CostMetrics,
            ModelOutput,
            MultiRAGResponse,
            RequestStatus,
        )

        response = MultiRAGResponse(
            request_id=self._request_id,
            status=RequestStatus.COMPLETED,
            final_answer=final_answer,
            executable_code=executable_code,
            adjudicator_reasoning=adj_reasoning,
            provenance=provenance_items,
            per_model={
                name: ModelOutput(
                    model=out.model,
                    provider=out.provider,
                    answer=out.answer,
                    rationale=out.rationale,
                    confidence=out.confidence,
                    provenance=out.provenance,
                    executable_code=out.executable_code,
                    tokens_used=out.total_tokens,
                    cost_usd=out.cost_usd,
                    latency_ms=out.latency_ms,
                )
                for name, out in model_outputs.items()
            },
            debate_log=debate_log,
            metrics=CostMetrics(
                total_tokens=total_prompt + total_completion,
                prompt_tokens=total_prompt,
                completion_tokens=total_completion,
                cost_usd=round(total_cost, 4),
                models_called=len(model_outputs),
                debate_rounds_executed=max(
                    (e.round for e in debate_log), default=0
                ),
                latency_total_ms=elapsed_ms,
            ),
        )

        await self.emit("pipeline_complete", {
            "response": response.model_dump(mode="json"),
        })

    @staticmethod
    def _parse_rebuttal(
        response: LLMResponse, model_name: str, round_num: int
    ) -> DebateEntry:
        from app.models.schemas import DebateEntry

        try:
            data = json.loads(response.answer)
            disagreements = data.get("disagreements", [])
            points = [
                d.get("point", "") for d in disagreements if d.get("point")
            ]
            return DebateEntry(
                round=round_num,
                model=model_name,
                rebuttal_points=points,
                revised_answer=data.get("revised_answer"),
                changed_answer=data.get("changes_answer", False),
            )
        except (json.JSONDecodeError, AttributeError):
            return DebateEntry(
                round=round_num,
                model=model_name,
                rebuttal_points=[
                    response.answer[:500] if response.answer else "Parse error"
                ],
            )


@router.websocket("/ws/pipeline")
async def websocket_pipeline(ws: WebSocket):
    """
    WebSocket endpoint for streaming pipeline execution.

    Client sends a JSON message with the same shape as POST /api/v1/multi-rag,
    then receives a stream of typed events as the pipeline progresses.

    Connection protocol:
      1. Client connects to ws://host/api/v1/ws/pipeline
      2. Client sends JSON: { "prompt": "...", "task_type": "...", "options": {...} }
      3. Server streams events: { "event": "...", "data": {...} }
      4. Final event is "pipeline_complete" with full response
      5. Connection closes
    """
    await ws.accept()
    request_id = str(uuid.uuid4())
    logger.info("ws_connected", request_id=request_id)

    try:
        # Receive the pipeline request
        raw = await ws.receive_text()
        request_data = json.loads(raw)
        request = MultiRAGRequest(**request_data)

        # Preflight checks
        settings = get_settings()
        estimated_calls = len(request.options.models) * (
            1 + request.options.debate_rounds
        )
        if estimated_calls > 15:
            await ws.send_text(
                StreamEvent(
                    "pipeline_error",
                    {"message": "Too many model calls. Reduce models or debate rounds."},
                    request_id,
                ).to_json()
            )
            await ws.close()
            return

        # Run the streaming pipeline
        orchestrator = StreamingPipelineOrchestrator(ws, request_id)
        await orchestrator.run(request)

    except WebSocketDisconnect:
        logger.info("ws_disconnected", request_id=request_id)
    except json.JSONDecodeError as exc:
        try:
            await ws.send_text(
                StreamEvent(
                    "pipeline_error",
                    {"message": f"Invalid JSON: {exc}"},
                    request_id,
                ).to_json()
            )
        except Exception:
            pass
    except Exception as exc:
        logger.error(
            "ws_pipeline_error",
            request_id=request_id,
            error=str(exc),
            traceback=traceback.format_exc(),
        )
        try:
            await ws.send_text(
                StreamEvent(
                    "pipeline_error",
                    {"message": str(exc)},
                    request_id,
                ).to_json()
            )
        except Exception:
            pass
    finally:
        try:
            await ws.close()
        except Exception:
            pass
