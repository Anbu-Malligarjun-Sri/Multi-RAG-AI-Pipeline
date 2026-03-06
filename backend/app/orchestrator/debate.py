"""
Advanced debate strategies for Multi-RAG pipeline.

Strategies:
  - parallel_adjudicate: All models answer, then adjudicator picks best
  - round_robin: Each model rebuts the next in sequence, cycling through
  - pairwise_rebuttal: Every pair of models rebuts each other (exhaustive)
  - tournament: Models face off in brackets; winners advance to final
  - weighted_ensemble: Weight answers by confidence, no explicit debate
"""

from __future__ import annotations

import asyncio
import json
from dataclasses import dataclass
from typing import Any

from app.adapters.base import LLMRequest, LLMResponse
from app.adapters.registry import get_adapter
from app.core.logging import get_logger
from app.middleware.metrics import DEBATE_ROUNDS
from app.models.schemas import (
    DebateEntry,
    DebateStrategy,
    MultiRAGRequest,
    ProvenanceItem,
    UserAPIKeys,
)
from app.prompts.templates import build_rebuttal_prompt

logger = get_logger(__name__)


@dataclass
class DebateResult:
    """Output from a debate strategy execution."""

    debate_log: list[DebateEntry]
    updated_outputs: dict[str, LLMResponse]
    strategy_used: str
    provenance_hints: list[ProvenanceItem]


class DebateStrategyRunner:
    """
    Dispatcher for debate strategies.

    Usage:
        runner = DebateStrategyRunner()
        result = await runner.execute(strategy, request, outputs, context)
    """

    async def execute(
        self,
        strategy: DebateStrategy,
        request: MultiRAGRequest,
        outputs: dict[str, LLMResponse],
        context_chunks: list[str],
    ) -> DebateResult:
        """Run the specified debate strategy."""
        strategy_map = {
            DebateStrategy.PARALLEL_ADJUDICATE: self._parallel_adjudicate,
            DebateStrategy.ROUND_ROBIN: self._round_robin,
            DebateStrategy.PAIRWISE_REBUTTAL: self._pairwise_rebuttal,
            DebateStrategy.WEIGHTED_ENSEMBLE: self._weighted_ensemble,
        }

        handler = strategy_map.get(strategy, self._parallel_adjudicate)
        result = await handler(request, outputs, context_chunks)

        # Prometheus — count rounds executed
        rounds_done = max((e.round for e in result.debate_log), default=0)
        if rounds_done > 0:
            DEBATE_ROUNDS.labels(strategy=result.strategy_used).inc(rounds_done)

        return result

    # ── Strategy: Parallel Adjudicate ────────────────────────────────────
    async def _parallel_adjudicate(
        self,
        request: MultiRAGRequest,
        outputs: dict[str, LLMResponse],
        context_chunks: list[str],
    ) -> DebateResult:
        """
        Default strategy: circular rebuttals in parallel, then adjudicator.
        Each model critiques the next model's answer.
        """
        debate_log: list[DebateEntry] = []
        model_names = list(outputs.keys())

        if len(model_names) < 2:
            return DebateResult(
                debate_log=[],
                updated_outputs=outputs,
                strategy_used="parallel_adjudicate",
                provenance_hints=[],
            )

        for round_num in range(1, request.options.debate_rounds + 1):
            tasks = []
            for i, model_name in enumerate(model_names):
                other_idx = (i + 1) % len(model_names)
                other_name = model_names[other_idx]
                tasks.append(
                    self._single_rebuttal(
                        spec=model_name,
                        own_answer=outputs[model_name].answer,
                        other_name=other_name,
                        other_output=outputs[other_name],
                        user_prompt=request.prompt,
                        context_chunks=context_chunks,
                        user_keys=request.user_api_keys,
                        round_num=round_num,
                    )
                )

            results = await asyncio.gather(*tasks, return_exceptions=True)
            for res in results:
                if isinstance(res, DebateEntry):
                    debate_log.append(res)
                    if res.changed_answer and res.revised_answer and res.model in outputs:
                        outputs[res.model].answer = res.revised_answer

        return DebateResult(
            debate_log=debate_log,
            updated_outputs=outputs,
            strategy_used="parallel_adjudicate",
            provenance_hints=[],
        )

    # ── Strategy: Round Robin ────────────────────────────────────────────
    async def _round_robin(
        self,
        request: MultiRAGRequest,
        outputs: dict[str, LLMResponse],
        context_chunks: list[str],
    ) -> DebateResult:
        """
        Sequential round-robin: each model responds to the previous model's
        critique before passing to the next. Order is sequential, not parallel.
        This allows later models to react to earlier debates.
        """
        debate_log: list[DebateEntry] = []
        model_names = list(outputs.keys())

        if len(model_names) < 2:
            return DebateResult(
                debate_log=[],
                updated_outputs=outputs,
                strategy_used="round_robin",
                provenance_hints=[],
            )

        for round_num in range(1, request.options.debate_rounds + 1):
            for i, model_name in enumerate(model_names):
                # Each model critiques the previous model's current answer
                other_idx = (i - 1) % len(model_names)
                other_name = model_names[other_idx]

                entry = await self._single_rebuttal(
                    spec=model_name,
                    own_answer=outputs[model_name].answer,
                    other_name=other_name,
                    other_output=outputs[other_name],
                    user_prompt=request.prompt,
                    context_chunks=context_chunks,
                    user_keys=request.user_api_keys,
                    round_num=round_num,
                )
                debate_log.append(entry)

                # Apply revision immediately so next model sees updated answer
                if entry.changed_answer and entry.revised_answer and model_name in outputs:
                    outputs[model_name].answer = entry.revised_answer

        return DebateResult(
            debate_log=debate_log,
            updated_outputs=outputs,
            strategy_used="round_robin",
            provenance_hints=[],
        )

    # ── Strategy: Pairwise Rebuttal ──────────────────────────────────────
    async def _pairwise_rebuttal(
        self,
        request: MultiRAGRequest,
        outputs: dict[str, LLMResponse],
        context_chunks: list[str],
    ) -> DebateResult:
        """
        Exhaustive pairwise: every model critiques every other model.
        For N models, this generates N*(N-1) rebuttals per round.
        """
        debate_log: list[DebateEntry] = []
        model_names = list(outputs.keys())

        if len(model_names) < 2:
            return DebateResult(
                debate_log=[],
                updated_outputs=outputs,
                strategy_used="pairwise_rebuttal",
                provenance_hints=[],
            )

        for round_num in range(1, request.options.debate_rounds + 1):
            tasks = []
            for model_a in model_names:
                for model_b in model_names:
                    if model_a == model_b:
                        continue
                    tasks.append(
                        self._single_rebuttal(
                            spec=model_a,
                            own_answer=outputs[model_a].answer,
                            other_name=model_b,
                            other_output=outputs[model_b],
                            user_prompt=request.prompt,
                            context_chunks=context_chunks,
                            user_keys=request.user_api_keys,
                            round_num=round_num,
                        )
                    )

            results = await asyncio.gather(*tasks, return_exceptions=True)
            for res in results:
                if isinstance(res, DebateEntry):
                    debate_log.append(res)
                    if res.changed_answer and res.revised_answer and res.model in outputs:
                        outputs[res.model].answer = res.revised_answer

        return DebateResult(
            debate_log=debate_log,
            updated_outputs=outputs,
            strategy_used="pairwise_rebuttal",
            provenance_hints=[],
        )

    # ── Strategy: Weighted Ensemble ──────────────────────────────────────
    async def _weighted_ensemble(
        self,
        request: MultiRAGRequest,
        outputs: dict[str, LLMResponse],
        context_chunks: list[str],
    ) -> DebateResult:
        """
        No explicit debate — instead, weight each model's answer
        by its self-reported confidence and generate provenance hints.
        The adjudicator receives these weights to inform synthesis.
        """
        # Sort by confidence descending
        ranked = sorted(
            outputs.items(),
            key=lambda kv: kv[1].confidence,
            reverse=True,
        )

        total_conf = sum(o.confidence for _, o in ranked) or 1.0
        provenance_hints = [
            ProvenanceItem(
                model=name,
                contribution=f"weight={out.confidence / total_conf:.2f} (confidence={out.confidence:.2f})",
            )
            for name, out in ranked
        ]

        # No debate log — this is an ensemble-only strategy
        return DebateResult(
            debate_log=[],
            updated_outputs=outputs,
            strategy_used="weighted_ensemble",
            provenance_hints=provenance_hints,
        )

    # ── Shared rebuttal helper ───────────────────────────────────────────
    async def _single_rebuttal(
        self,
        spec: str,
        own_answer: str,
        other_name: str,
        other_output: LLMResponse,
        user_prompt: str,
        context_chunks: list[str],
        user_keys: UserAPIKeys | None,
        round_num: int,
    ) -> DebateEntry:
        """Execute a single rebuttal call and parse the result."""
        try:
            sys_p, usr_p = build_rebuttal_prompt(
                user_prompt=user_prompt,
                own_answer=own_answer,
                other_model=other_name,
                other_answer=other_output.answer,
                other_rationale=other_output.rationale,
                context_chunks=context_chunks,
            )

            adapter, model_id = get_adapter(spec, user_keys)
            llm_req = LLMRequest(
                system_prompt=sys_p,
                user_prompt=usr_p,
                max_tokens=800,
                temperature=0.5,
                model=model_id,
            )
            resp = await adapter.send_prompt(llm_req)

            return self._parse_rebuttal(resp, spec, round_num)
        except Exception as exc:
            logger.error(
                "rebuttal_failed",
                model=spec,
                round=round_num,
                error=str(exc),
            )
            return DebateEntry(
                round=round_num,
                model=spec,
                rebuttal_points=[f"Rebuttal failed: {exc}"],
            )

    @staticmethod
    def _parse_rebuttal(
        response: LLMResponse, model_name: str, round_num: int
    ) -> DebateEntry:
        """Parse a rebuttal response into a DebateEntry."""
        try:
            data = json.loads(response.answer)
            disagreements = data.get("disagreements", [])
            points = [
                d.get("point", "") for d in disagreements if d.get("point")
            ]
            return DebateEntry(
                round=round_num,
                model=model_name,
                rebuttal_points=points or ["No specific disagreements"],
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
