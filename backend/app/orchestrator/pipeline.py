"""
Main orchestrator — coordinates the full Multi-RAG pipeline:

  1. Retrieve context
  2. Parallel per-LLM RAG runs
  3. Optional debate / rebuttal rounds
  4. Adjudication / synthesis
  5. Post-processing
"""

from __future__ import annotations

import asyncio
import json
import time
import uuid
from datetime import datetime

from app.adapters.base import LLMRequest, LLMResponse
from app.adapters.registry import get_adapter, parse_model_spec
from app.core.config import get_settings
from app.core.logging import get_logger
from app.middleware.metrics import (
    MODEL_CALL_DURATION,
    MODEL_CALLS,
    MODEL_COST,
    MODEL_TOKENS,
    PIPELINE_DURATION,
    PIPELINE_RUNS,
    RETRIEVAL_CHUNKS,
    RETRIEVAL_DURATION,
    DEBATE_ROUNDS,
)
from app.models.schemas import (
    CostMetrics,
    DebateEntry,
    DebateStrategy,
    ModelOutput,
    MultiRAGRequest,
    MultiRAGResponse,
    ProvenanceItem,
    RequestStatus,
    TaskType,
)
from app.orchestrator.debate import DebateStrategyRunner
from app.prompts.templates import (
    build_adjudicator_prompt,
    build_answer_prompt,
    build_code_fallback_prompt,
    build_rebuttal_prompt,
    infer_task_type,
)
from app.adapters.base import extract_code_block
from app.retrieval.retriever import retrieve_context

logger = get_logger(__name__)


class PipelineOrchestrator:
    """
    Central coordinator for the Multi-RAG pipeline.

    Usage
    -----
    >>> orchestrator = PipelineOrchestrator()
    >>> response = await orchestrator.run(request)
    """

    def __init__(self) -> None:
        self._settings = get_settings()
        self._debate_runner = DebateStrategyRunner()

    # ── Public entry point ───────────────────────────────────────────────

    async def run(self, request: MultiRAGRequest) -> MultiRAGResponse:
        """Execute the full pipeline and return the aggregated response."""
        request_id = str(uuid.uuid4())
        start = time.perf_counter()
        effective_task_type = infer_task_type(request.prompt, request.task_type)

        logger.info(
            "pipeline_start",
            request_id=request_id,
            task_type=effective_task_type,
            models=request.options.models,
            debate_rounds=request.options.debate_rounds,
        )

        try:
            # Step 1 — Retrieve context
            context_chunks = await self._retrieve(request)

            # Step 2 — Parallel per-LLM RAG runs
            model_outputs = await self._parallel_llm_calls(
                request,
                context_chunks,
                effective_task_type,
            )

            # Step 3 — Debate rounds (if enabled)
            debate_log: list[DebateEntry] = []
            extra_provenance: list[ProvenanceItem] = []
            if request.options.debate_rounds > 0:
                debate_result = await self._debate_runner.execute(
                    strategy=request.options.debate_strategy,
                    request=request,
                    outputs=model_outputs,
                    context_chunks=context_chunks,
                )
                debate_log = debate_result.debate_log
                model_outputs = debate_result.updated_outputs
                extra_provenance = debate_result.provenance_hints
                logger.info(
                    "debate_complete",
                    strategy=debate_result.strategy_used,
                    entries=len(debate_log),
                )

            # Step 4 — Adjudication / Synthesis
            final_answer, provenance_items, adjudicator_reasoning = (
                await self._adjudicate(request, model_outputs, debate_log)
            )
            provenance_items = provenance_items + extra_provenance

            if effective_task_type == TaskType.CODE or request.options.fetch_code:
                final_answer = await self._ensure_code_answer(
                    request=request,
                    context_chunks=context_chunks,
                    outputs=model_outputs,
                    final_answer=final_answer,
                    adjudicator_reasoning=adjudicator_reasoning,
                )

            executable_code = self._select_code_answer(model_outputs, final_answer)

            # Step 5 — Build metrics
            metrics = self._compute_metrics(model_outputs, debate_log, start)

            # Step 6 — Cost guard check
            if metrics.cost_usd > request.options.max_cost_usd:
                logger.warning(
                    "cost_limit_exceeded",
                    request_id=request_id,
                    cost=metrics.cost_usd,
                    limit=request.options.max_cost_usd,
                )

            response = MultiRAGResponse(
                request_id=request_id,
                status=RequestStatus.COMPLETED,
                final_answer=final_answer,
                executable_code=executable_code,
                adjudicator_reasoning=adjudicator_reasoning,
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
                metrics=metrics,
            )

            logger.info(
                "pipeline_complete",
                request_id=request_id,
                latency_ms=metrics.latency_total_ms,
                cost_usd=metrics.cost_usd,
            )

            # Prometheus
            elapsed = time.perf_counter() - start
            PIPELINE_RUNS.labels(task_type=request.task_type, status="completed").inc()
            PIPELINE_DURATION.labels(task_type=effective_task_type).observe(elapsed)

            return response

        except Exception as exc:
            logger.error("pipeline_error", request_id=request_id, error=str(exc))
            PIPELINE_RUNS.labels(task_type=effective_task_type, status="failed").inc()
            return MultiRAGResponse(
                request_id=request_id,
                status=RequestStatus.FAILED,
                final_answer=f"Pipeline error: {exc}",
            )

    # ── Step 1: Retrieval ────────────────────────────────────────────────

    async def _retrieve(self, request: MultiRAGRequest) -> list[str]:
        """Retrieve relevant context chunks for the query."""
        api_key = None
        if request.user_api_keys:
            api_key = request.user_api_keys.openai  # embeddings default to OpenAI

        ret_start = time.perf_counter()
        try:
            chunks = await retrieve_context(
                query=request.prompt,
                doc_ids=request.context_docs,
                api_key=api_key,
            )
        except Exception as exc:
            logger.warning("retrieval_failed", error=str(exc))
            chunks = []
        RETRIEVAL_DURATION.observe(time.perf_counter() - ret_start)
        RETRIEVAL_CHUNKS.observe(len(chunks))
        return chunks

    # ── Step 2: Parallel LLM calls ──────────────────────────────────────

    async def _parallel_llm_calls(
        self,
        request: MultiRAGRequest,
        context_chunks: list[str],
        task_type: TaskType,
    ) -> dict[str, LLMResponse]:
        """Call each model in parallel and collect normalised responses."""
        system_prompt, user_prompt = build_answer_prompt(
            user_prompt=request.prompt,
            context_chunks=context_chunks,
            task_type=task_type,
            max_tokens=request.options.max_tokens,
            tone=request.tone,
        )

        async def _call_model(model_spec: str) -> tuple[str, LLMResponse]:
            adapter, model_id = get_adapter(model_spec, request.user_api_keys)
            provider = model_spec.split(":")[0] if ":" in model_spec else "unknown"
            llm_request = LLMRequest(
                system_prompt=system_prompt,
                user_prompt=user_prompt,
                context_chunks=context_chunks,
                max_tokens=request.options.max_tokens,
                temperature=request.options.temperature,
                model=model_id,
            )
            call_start = time.perf_counter()
            try:
                response = await adapter.send_prompt(llm_request)
                MODEL_CALLS.labels(provider=provider, model=model_id, status="success").inc()
            except Exception:
                MODEL_CALLS.labels(provider=provider, model=model_id, status="error").inc()
                raise
            MODEL_CALL_DURATION.labels(provider=provider, model=model_id).observe(
                time.perf_counter() - call_start
            )
            MODEL_TOKENS.labels(provider=provider, model=model_id, direction="prompt").inc(
                response.prompt_tokens
            )
            MODEL_TOKENS.labels(provider=provider, model=model_id, direction="completion").inc(
                response.completion_tokens
            )
            MODEL_COST.labels(provider=provider, model=model_id).inc(response.cost_usd)
            return model_spec, response

        tasks = [_call_model(spec) for spec in request.options.models]
        results = await asyncio.gather(*tasks, return_exceptions=True)

        outputs: dict[str, LLMResponse] = {}
        for result in results:
            if isinstance(result, Exception):
                logger.error("model_call_exception", error=str(result))
                continue
            name, resp = result
            outputs[name] = resp

        return outputs

    # ── Step 3: Debate rounds ────────────────────────────────────────────

    async def _run_debate(
        self,
        request: MultiRAGRequest,
        outputs: dict[str, LLMResponse],
        context_chunks: list[str],
    ) -> list[DebateEntry]:
        """Run pairwise rebuttal rounds between models."""
        debate_log: list[DebateEntry] = []
        model_names = list(outputs.keys())

        for round_num in range(1, request.options.debate_rounds + 1):
            round_tasks = []

            for i, model_name in enumerate(model_names):
                # Each model critiques the next model's answer (circular)
                other_idx = (i + 1) % len(model_names)
                other_name = model_names[other_idx]

                own_output = outputs[model_name]
                other_output = outputs[other_name]

                system_prompt, user_prompt = build_rebuttal_prompt(
                    user_prompt=request.prompt,
                    own_answer=own_output.answer,
                    other_model=other_name,
                    other_answer=other_output.answer,
                    other_rationale=other_output.rationale,
                    context_chunks=context_chunks,
                )

                async def _rebuttal(
                    spec: str, sys: str, usr: str, rnd: int
                ) -> DebateEntry:
                    adapter, model_id = get_adapter(spec, request.user_api_keys)
                    llm_req = LLMRequest(
                        system_prompt=sys,
                        user_prompt=usr,
                        max_tokens=800,
                        temperature=0.5,
                        model=model_id,
                    )
                    resp = await adapter.send_prompt(llm_req)
                    return self._parse_rebuttal(resp, spec, rnd)

                round_tasks.append(
                    _rebuttal(model_name, system_prompt, user_prompt, round_num)
                )

            round_results = await asyncio.gather(*round_tasks, return_exceptions=True)
            for res in round_results:
                if isinstance(res, DebateEntry):
                    debate_log.append(res)

        return debate_log

    @staticmethod
    def _parse_rebuttal(
        response: LLMResponse, model_name: str, round_num: int
    ) -> DebateEntry:
        """Parse a rebuttal response into a DebateEntry."""
        try:
            data = json.loads(response.answer)
            disagreements = data.get("disagreements", [])
            points = [d.get("point", "") for d in disagreements if d.get("point")]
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
                rebuttal_points=[response.answer[:500] if response.answer else "Parse error"],
            )

    @staticmethod
    def _apply_debate_revisions(
        outputs: dict[str, LLMResponse],
        debate_log: list[DebateEntry],
    ) -> dict[str, LLMResponse]:
        """If a model revised its answer during debate, update its output."""
        for entry in debate_log:
            if entry.changed_answer and entry.revised_answer and entry.model in outputs:
                outputs[entry.model].answer = entry.revised_answer
        return outputs

    # ── Step 4: Adjudication ─────────────────────────────────────────────

    async def _adjudicate(
        self,
        request: MultiRAGRequest,
        outputs: dict[str, LLMResponse],
        debate_log: list[DebateEntry],
    ) -> tuple[str, list[ProvenanceItem], str | None]:
        """Use an adjudicator LLM to synthesize the final answer."""
        if len(outputs) == 0:
            return "No model outputs available.", [], None

        if len(outputs) == 1:
            # Single model — no adjudication needed
            only = next(iter(outputs.values()))
            return (
                only.answer,
                [ProvenanceItem(model=only.model, contribution="sole answer")],
                None,
            )

        # Build adjudicator inputs
        model_output_dicts = {
            name: {
                "answer": out.answer,
                "rationale": out.rationale,
                "confidence": out.confidence,
                "provenance": out.provenance,
                "executable_code": out.executable_code,
            }
            for name, out in outputs.items()
        }
        debate_dicts = [e.model_dump() for e in debate_log] if debate_log else None

        system_prompt, user_prompt = build_adjudicator_prompt(
            user_prompt=request.prompt,
            task_type=infer_task_type(request.prompt, request.task_type),
            model_outputs=model_output_dicts,
            debate_log=debate_dicts,
        )

        # Call adjudicator
        adj_spec = self._settings.ADJUDICATOR_MODEL
        adapter, model_id = get_adapter(adj_spec, request.user_api_keys)
        llm_req = LLMRequest(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=request.options.max_tokens,
            temperature=0.3,
            model=model_id,
        )
        resp = await adapter.send_prompt(llm_req)

        # Parse adjudicator response
        try:
            data = json.loads(resp.answer)
            final_answer = data.get("final_answer", resp.answer)
            reasoning = data.get("reasoning", "")
            provenance_raw = data.get("provenance", [])
            provenance = [
                ProvenanceItem(
                    model=p.get("model", "unknown"),
                    contribution=p.get("contribution", ""),
                )
                for p in provenance_raw
            ]
            return final_answer, provenance, reasoning
        except (json.JSONDecodeError, AttributeError):
            # Fallback: pick highest confidence
            best = max(outputs.values(), key=lambda o: o.confidence)
            return (
                best.answer,
                [ProvenanceItem(model=best.model, contribution="highest confidence")],
                f"Adjudicator parse failed; fell back to highest confidence model ({best.model}).",
            )

    # ── Metrics ──────────────────────────────────────────────────────────

    @staticmethod
    def _compute_metrics(
        outputs: dict[str, LLMResponse],
        debate_log: list[DebateEntry],
        pipeline_start: float,
    ) -> CostMetrics:
        total_prompt = sum(o.prompt_tokens for o in outputs.values())
        total_completion = sum(o.completion_tokens for o in outputs.values())
        total_cost = sum(o.cost_usd for o in outputs.values())

        return CostMetrics(
            total_tokens=total_prompt + total_completion,
            prompt_tokens=total_prompt,
            completion_tokens=total_completion,
            cost_usd=round(total_cost, 4),
            models_called=len(outputs),
            debate_rounds_executed=max((e.round for e in debate_log), default=0),
            latency_total_ms=int((time.perf_counter() - pipeline_start) * 1000),
        )

    @staticmethod
    def _select_code_answer(outputs: dict[str, LLMResponse], final_answer: str) -> str | None:
        for out in outputs.values():
            if out.executable_code and out.executable_code.strip():
                return out.executable_code.strip()

        extracted = extract_code_block(final_answer)
        if extracted:
            return extracted

        return None

    async def _ensure_code_answer(
        self,
        request: MultiRAGRequest,
        context_chunks: list[str],
        outputs: dict[str, LLMResponse],
        final_answer: str,
        adjudicator_reasoning: str | None,
    ) -> str:
        """Return a code answer for code tasks, falling back to a code-only synthesis pass."""
        existing_code = self._select_code_answer(outputs, final_answer)
        if existing_code:
            return existing_code

        model_output_dicts = {
            name: {
                "answer": out.answer,
                "rationale": out.rationale,
                "confidence": out.confidence,
                "provenance": out.provenance,
                "executable_code": out.executable_code,
            }
            for name, out in outputs.items()
        }

        system_prompt, user_prompt = build_code_fallback_prompt(
            user_prompt=request.prompt,
            context_chunks=context_chunks,
            model_outputs=model_output_dicts,
            tone=request.tone,
        )

        adj_spec = self._settings.ADJUDICATOR_MODEL
        adapter, model_id = get_adapter(adj_spec, request.user_api_keys)
        llm_req = LLMRequest(
            system_prompt=system_prompt,
            user_prompt=user_prompt,
            max_tokens=max(request.options.max_tokens, 1200),
            temperature=0.0,
            model=model_id,
        )
        resp = await adapter.send_prompt(llm_req)

        code = resp.executable_code or extract_code_block(resp.answer)
        if code:
            return code

        return final_answer
