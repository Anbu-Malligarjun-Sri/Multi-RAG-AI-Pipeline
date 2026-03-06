"""
Prompt templates for per-LLM answer, rebuttal, and adjudication.

All templates produce structured JSON output from models.
"""

from __future__ import annotations

from app.models.schemas import TaskType


# ──────────────────────────────────────────────────────────────────────────────
# 1. Per-LLM Answer Prompt
# ──────────────────────────────────────────────────────────────────────────────

_SYSTEM_TEMPLATE = """You are an expert assistant specialized in {task_type}. \
Provide a concise answer, then a short rationale in 2-4 bullets, list the \
sources you used (from the provided context), and give a confidence score \
0.00-1.00. Use the context snippets below. If producing code, return only \
runnable code in a fenced block labeled "executable_code".

IMPORTANT: You MUST respond with valid JSON only. No extra text outside the JSON object.
If unsure about any part, say "I don't know" rather than fabricating information.{tone_instruction}"""

_USER_TEMPLATE = """CONTEXT:
{context}

USER: {user_prompt}

CONSTRAINTS: max tokens {max_tokens}. No fabrication. If unsure, say "I don't know".

RESPONSE FORMAT (strict JSON):
{{
  "answer": "Your detailed answer here",
  "rationale": ["Reason 1", "Reason 2"],
  "confidence": 0.82,
  "provenance": ["DOC_1", "DOC_2"],
  "executable_code": "optional runnable code"
}}"""


def build_answer_prompt(
    user_prompt: str,
    context_chunks: list[str],
    task_type: TaskType = TaskType.EXPLANATION,
    max_tokens: int = 1500,
    tone: str | None = None,
) -> tuple[str, str]:
    """
    Build (system_prompt, user_prompt) for the initial per-LLM query.

    Returns
    -------
    tuple[str, str]
        (system_prompt, formatted_user_prompt)
    """
    # Format context
    if context_chunks:
        context_str = "\n".join(
            f"  [{i}] {chunk}" for i, chunk in enumerate(context_chunks, 1)
        )
    else:
        context_str = "  (No external context provided. Use your training knowledge.)"

    # Tone instruction
    tone_instruction = f"\nTone: {tone}." if tone else ""

    # Task type label
    task_label = {
        TaskType.CODE: "code generation and software engineering",
        TaskType.IMAGE: "image generation and visual content",
        TaskType.EXPLANATION: "explanation and question answering",
        TaskType.SUMMARIZATION: "summarization and distillation",
        TaskType.MULTI: "multi-modal tasks including code, explanation, and analysis",
    }.get(task_type, "general tasks")

    system = _SYSTEM_TEMPLATE.format(
        task_type=task_label,
        tone_instruction=tone_instruction,
    )
    user = _USER_TEMPLATE.format(
        context=context_str,
        user_prompt=user_prompt,
        max_tokens=max_tokens,
    )
    return system, user


# ──────────────────────────────────────────────────────────────────────────────
# 2. Rebuttal / Debate Prompt
# ──────────────────────────────────────────────────────────────────────────────

_REBUTTAL_SYSTEM = """You are participating in a structured debate. \
Another AI model has provided an answer to the same question. \
Your job is to critically evaluate their answer, identify up to 3 points \
you disagree with, and give counter-evidence from the provided context.

Respond with valid JSON only."""

_REBUTTAL_USER = """ORIGINAL QUESTION: {user_prompt}

YOUR PREVIOUS ANSWER:
{own_answer}

OTHER MODEL'S ANSWER ({other_model}):
{other_answer}

OTHER MODEL'S RATIONALE:
{other_rationale}

CONTEXT (same as before):
{context}

INSTRUCTIONS:
1. Identify up to 3 specific points you disagree with in the other model's answer.
2. Provide counter-evidence or reasoning for each disagreement.
3. State whether this changes your final answer (yes/no).
4. If yes, provide your revised answer.

RESPONSE FORMAT (strict JSON):
{{
  "disagreements": [
    {{"point": "...", "counter_evidence": "..."}},
  ],
  "changes_answer": false,
  "revised_answer": "Only if changes_answer is true",
  "revised_confidence": 0.85
}}"""


def build_rebuttal_prompt(
    user_prompt: str,
    own_answer: str,
    other_model: str,
    other_answer: str,
    other_rationale: list[str],
    context_chunks: list[str],
) -> tuple[str, str]:
    """
    Build (system_prompt, user_prompt) for a rebuttal round.

    Returns
    -------
    tuple[str, str]
    """
    if context_chunks:
        context_str = "\n".join(
            f"  [{i}] {chunk}" for i, chunk in enumerate(context_chunks, 1)
        )
    else:
        context_str = "  (No external context)"

    rationale_str = "\n".join(f"  - {r}" for r in other_rationale) if other_rationale else "  (None provided)"

    user = _REBUTTAL_USER.format(
        user_prompt=user_prompt,
        own_answer=own_answer,
        other_model=other_model,
        other_answer=other_answer,
        other_rationale=rationale_str,
        context=context_str,
    )
    return _REBUTTAL_SYSTEM, user


# ──────────────────────────────────────────────────────────────────────────────
# 3. Adjudicator / Synthesis Prompt
# ──────────────────────────────────────────────────────────────────────────────

_ADJUDICATOR_SYSTEM = """You are a senior adjudicator reviewing answers from \
multiple AI models. Your task is to synthesize the best possible final answer \
by comparing all model outputs, weighing their rationales and confidence \
scores, and reconciling any disagreements.

For code tasks, produce final tested code and unit tests.
Always provide clear provenance — which model contributed which key insight.

Respond with valid JSON only."""

_ADJUDICATOR_USER = """ORIGINAL QUESTION: {user_prompt}
TASK TYPE: {task_type}

MODEL OUTPUTS:
{model_outputs}

{debate_summary}

INSTRUCTIONS:
1. Rank the model answers by quality and correctness.
2. Synthesize a single best final answer, drawing the best parts from each model.
3. If answers conflict, explain why you preferred certain arguments.
4. Provide clear provenance.
5. For code tasks, produce final tested code and unit tests.

RESPONSE FORMAT (strict JSON):
{{
  "final_answer": "The synthesized best answer",
  "reasoning": "Why this answer is best — what was taken from each model",
  "ranking": [
    {{"model": "...", "rank": 1, "reason": "..."}},
  ],
  "provenance": [
    {{"model": "...", "contribution": "..."}},
  ],
  "confidence": 0.92,
  "executable_code": "Optional final code for code tasks"
}}"""


def build_adjudicator_prompt(
    user_prompt: str,
    task_type: TaskType,
    model_outputs: dict[str, dict],
    debate_log: list[dict] | None = None,
) -> tuple[str, str]:
    """
    Build (system_prompt, user_prompt) for the adjudicator step.

    Parameters
    ----------
    model_outputs : dict[str, dict]
        Keyed by model name, each with answer, rationale, confidence, etc.
    debate_log : list[dict] | None
        Optional debate/rebuttal entries.

    Returns
    -------
    tuple[str, str]
    """
    # Format model outputs
    output_parts: list[str] = []
    for model_name, output in model_outputs.items():
        part = (
            f"--- {model_name} (confidence: {output.get('confidence', 'N/A')}) ---\n"
            f"Answer: {output.get('answer', 'N/A')}\n"
            f"Rationale: {', '.join(output.get('rationale', []))}\n"
            f"Provenance: {', '.join(output.get('provenance', []))}\n"
        )
        if output.get("executable_code"):
            part += f"Code:\n```\n{output['executable_code']}\n```\n"
        output_parts.append(part)

    outputs_str = "\n".join(output_parts)

    # Format debate summary
    debate_summary = ""
    if debate_log:
        debate_parts = ["DEBATE/REBUTTAL LOG:"]
        for entry in debate_log:
            debate_parts.append(
                f"  Round {entry.get('round', '?')} — {entry.get('model', '?')}:"
            )
            for point in entry.get("rebuttal_points", []):
                debate_parts.append(f"    - {point}")
            if entry.get("changed_answer"):
                debate_parts.append(f"    → Revised answer: {entry.get('revised_answer', 'N/A')}")
        debate_summary = "\n".join(debate_parts)

    user = _ADJUDICATOR_USER.format(
        user_prompt=user_prompt,
        task_type=task_type.value,
        model_outputs=outputs_str,
        debate_summary=debate_summary,
    )
    return _ADJUDICATOR_SYSTEM, user
