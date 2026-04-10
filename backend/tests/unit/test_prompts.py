"""
Unit tests for prompt templates.
"""

import json
import pytest

from app.prompts.templates import (
    build_adjudicator_prompt,
    build_code_fallback_prompt,
    build_answer_prompt,
    build_rebuttal_prompt,
    infer_task_type,
)
from app.models.schemas import TaskType


class TestBuildAnswerPrompt:
    def test_basic_prompt(self):
        system, user = build_answer_prompt(
            user_prompt="What is Python?",
            context_chunks=["Python is a language."],
            task_type=TaskType.EXPLANATION,
        )
        assert "expert assistant" in system.lower()
        assert "explanation" in system.lower() or "question answering" in system.lower()
        assert "What is Python?" in user
        assert "[1]" in user
        assert "Python is a language." in user

    def test_code_task_type(self):
        system, user = build_answer_prompt(
            user_prompt="Write mergesort",
            context_chunks=[],
            task_type=TaskType.CODE,
        )
        assert "code" in system.lower()
        assert "executable_code" in system or "executable_code" in user

    def test_tone_included(self):
        system, user = build_answer_prompt(
            user_prompt="Test",
            context_chunks=[],
            task_type=TaskType.EXPLANATION,
            tone="formal and academic",
        )
        assert "formal and academic" in system

    def test_empty_context(self):
        system, user = build_answer_prompt(
            user_prompt="Test",
            context_chunks=[],
            task_type=TaskType.EXPLANATION,
        )
        assert "No external context" in user

    def test_infer_task_type_from_code_prompt(self):
        inferred = infer_task_type("Give me python code for bubble sort", TaskType.EXPLANATION)
        assert inferred == TaskType.CODE

    def test_infer_task_type_keeps_non_code_prompt(self):
        inferred = infer_task_type("Explain bubble sort", TaskType.EXPLANATION)
        assert inferred == TaskType.EXPLANATION


class TestBuildRebuttalPrompt:
    def test_rebuttal_structure(self):
        system, user = build_rebuttal_prompt(
            user_prompt="Is Python better than Java?",
            own_answer="Python is better for data science.",
            other_model="gemini-pro",
            other_answer="Java is better for enterprise.",
            other_rationale=["Type safety", "Performance"],
            context_chunks=["Some context"],
        )
        assert "debate" in system.lower()
        assert "gemini-pro" in user
        assert "Python is better for data science" in user
        assert "Java is better for enterprise" in user
        assert "disagreements" in user.lower()


class TestBuildAdjudicatorPrompt:
    def test_adjudicator_structure(self):
        model_outputs = {
            "openai:gpt-4o": {
                "answer": "Answer A",
                "rationale": ["reason 1"],
                "confidence": 0.9,
                "provenance": ["DOC_1"],
            },
            "claude-sonnet-4-20250514": {
                "answer": "Answer B",
                "rationale": ["reason 2"],
                "confidence": 0.85,
                "provenance": ["DOC_2"],
            },
        }
        system, user = build_adjudicator_prompt(
            user_prompt="Test question",
            task_type=TaskType.EXPLANATION,
            model_outputs=model_outputs,
        )
        assert "adjudicator" in system.lower()
        assert "Answer A" in user
        assert "Answer B" in user
        assert "0.9" in user
        assert "0.85" in user

    def test_with_debate_log(self):
        model_outputs = {
            "model-a": {"answer": "A", "rationale": [], "confidence": 0.8, "provenance": []},
        }
        debate_log = [
            {"round": 1, "model": "model-a", "rebuttal_points": ["point 1"], "changed_answer": False},
        ]
        system, user = build_adjudicator_prompt(
            user_prompt="Test",
            task_type=TaskType.CODE,
            model_outputs=model_outputs,
            debate_log=debate_log,
        )
        assert "DEBATE" in user
        assert "point 1" in user


class TestBuildCodeFallbackPrompt:
    def test_code_fallback_requires_code(self):
        system, user = build_code_fallback_prompt(
            user_prompt="Write bubble sort in Python",
            context_chunks=["Sorting context"],
            model_outputs={"model-a": {"answer": "prose only", "executable_code": None}},
        )
        assert "executable_code" in system
        assert "complete runnable code only" in user.lower()
