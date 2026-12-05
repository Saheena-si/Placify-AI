import json
import re
from typing import Any

from google import genai
from google.genai import types

from app.core.config import Settings
from app.schemas.ai import (
    GeneratedRoadmapSpec,
    StructuredEvaluationPayload,
    StructuredLessonPayload,
)


class AIConfigurationError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing or unconfigured."""


class AIUpstreamError(RuntimeError):
    """Raised when Google Gemini API fails, times out, or hits quota limits."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.status_code = status_code


def is_gemini_configured(settings: Settings) -> bool:
    """Return True only when a non-placeholder GEMINI_API_KEY is present."""
    key = (settings.gemini_api_key or "").strip()
    return bool(key) and "your-gemini-api-key" not in key.lower()


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    cleaned = raw_text.strip()
    fenced = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, flags=re.DOTALL)
    if fenced:
        cleaned = fenced.group(1)
    else:
        brace_start = cleaned.find("{")
        brace_end = cleaned.rfind("}")
        if brace_start != -1 and brace_end != -1 and brace_end > brace_start:
            cleaned = cleaned[brace_start : brace_end + 1]
    return json.loads(cleaned)


class GeminiAIService:
    """Server-side wrapper around the Google Gemini SDK."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.model = settings.gemini_model or "gemini-2.5-flash"

    def _get_client(self) -> genai.Client:
        if not is_gemini_configured(self.settings):
            raise AIConfigurationError(
                "Gemini API key is not configured on the backend. Add GEMINI_API_KEY to "
                "backend/.env (obtain a key from Google AI Studio) and restart FastAPI."
            )
        return genai.Client(api_key=self.settings.gemini_api_key.strip())

    def _generate_text(self, system_instruction: str, contents: str, json_mode: bool = False) -> str:
        client = self._get_client()
        config_kwargs: dict[str, Any] = {
            "system_instruction": system_instruction,
            "temperature": 0.4,
        }
        if json_mode:
            config_kwargs["response_mime_type"] = "application/json"

        try:
            response = client.models.generate_content(
                model=self.model,
                contents=contents,
                config=types.GenerateContentConfig(**config_kwargs),
            )
        except Exception as exc:  # noqa: BLE001
            err_msg = str(exc)
            lowered = err_msg.lower()
            if "429" in lowered or "quota" in lowered or "resource_exhausted" in lowered:
                raise AIUpstreamError(
                    "Gemini API quota limit reached. Please wait a moment and try again.",
                    status_code=429,
                ) from exc
            if "api_key" in lowered or "401" in lowered or "403" in lowered:
                raise AIUpstreamError(
                    "Gemini API authentication failed. Verify GEMINI_API_KEY in backend/.env.",
                    status_code=502,
                ) from exc
            raise AIUpstreamError(
                f"Gemini AI request failed: {err_msg}",
                status_code=502,
            ) from exc

        text = getattr(response, "text", None)
        if not text:
            raise AIUpstreamError("Gemini returned an empty response.", status_code=502)
        return str(text).strip()

    def generate_tutor_reply(
        self,
        student_name: str,
        history: list[dict[str, str]],
        user_message: str,
        verified_context: dict[str, Any],
    ) -> str:
        """Generate an interactive, adaptive tutoring reply grounded in DB records."""
        system_instruction = (
            "You are Placify AI, a patient, structured technical tutor for college students.\n"
            "Rules:\n"
            "1. Teach interactively: collect missing context conversationally (goal, current level, "
            "preferred language, weekly study time) without forcing a long questionnaire.\n"
            "2. Teach ONE concept at a time with a clear explanation, short example, and end with a "
            "focused question or next-step prompt.\n"
            "3. Only reference completed topics, weak areas, or active roadmaps that appear in the "
            "Verified Student Context JSON below. Never fabricate memory of past work.\n"
            "4. Never execute or claim to have executed student code."
        )

        transcript_lines = [
            f"{item['role'].upper()}: {item['content']}" for item in history[-12:]
        ]
        prompt = (
            f"Student Name: {student_name}\n"
            f"Verified Student Context (from database): {json.dumps(verified_context)}\n\n"
            f"Recent Conversation:\n" + "\n".join(transcript_lines) + f"\n\nUSER: {user_message}"
        )
        return self._generate_text(system_instruction=system_instruction, contents=prompt)

    def generate_roadmap(
        self,
        learning_goal: str,
        knowledge_level: str,
        preferred_language: str,
        weekly_hours: str,
        additional_notes: str | None = None,
    ) -> GeneratedRoadmapSpec:
        """Generate a structured multi-module roadmap validated with Pydantic."""
        system_instruction = (
            "You are a senior software engineering curriculum architect. Return ONLY valid JSON "
            "matching this schema:\n"
            "{\n"
            '  "title": string,\n'
            '  "learning_goal": string,\n'
            '  "description": string,\n'
            '  "difficulty": "beginner" | "intermediate" | "advanced",\n'
            '  "estimated_duration": string,\n'
            '  "required_skills": [string],\n'
            '  "prerequisites": [string],\n'
            '  "modules": [\n'
            "    {\n"
            '      "title": string,\n'
            '      "description": string,\n'
            '      "estimated_duration": string,\n'
            '      "topics": [string],\n'
            '      "resources": [string],\n'
            '      "lessons": [{"title": string, "topic": string, "estimated_duration": string}]\n'
            "    }\n"
            "  ]\n"
            "}\n"
            "Provide 4 to 6 modules, each with 2 to 4 concrete lessons."
        )
        prompt = (
            f"Goal: {learning_goal}\n"
            f"Current Knowledge Level: {knowledge_level}\n"
            f"Preferred Programming Language: {preferred_language}\n"
            f"Available Study Time: {weekly_hours}\n"
            f"Additional Notes: {additional_notes or 'None'}"
        )
        raw = self._generate_text(
            system_instruction=system_instruction, contents=prompt, json_mode=True
        )
        try:
            parsed = _extract_json_object(raw)
            return GeneratedRoadmapSpec.model_validate(parsed)
        except Exception as exc:  # noqa: BLE001
            raise AIUpstreamError(
                f"Gemini returned an invalid roadmap structure: {exc}",
                status_code=502,
            ) from exc

    def generate_lesson(
        self,
        topic: str,
        learning_level: str,
        preferred_language: str,
        weak_topics: list[str],
        completed_topics: list[str],
    ) -> StructuredLessonPayload:
        """Generate an interactive lesson in the 11-step teaching format."""
        system_instruction = (
            "You are Placify AI's interactive technical tutor. Return ONLY valid JSON matching:\n"
            "{\n"
            '  "topic_introduction": string,\n'
            '  "simple_explanation": string,\n'
            '  "real_world_example": string,\n'
            '  "code_example": string,\n'
            '  "line_by_line_explanation": [string],\n'
            '  "dry_run": string,\n'
            '  "practice_question": string,\n'
            '  "next_lesson_recommendation": string\n'
            "}\n"
            "Keep explanations concise, interactive, and calibrated to the student's level."
        )
        prompt = (
            f"Topic: {topic}\n"
            f"Learning Level: {learning_level}\n"
            f"Preferred Language: {preferred_language}\n"
            f"Verified Completed Topics: {json.dumps(completed_topics)}\n"
            f"Verified Weak Topics Needing Revision: {json.dumps(weak_topics)}"
        )
        raw = self._generate_text(
            system_instruction=system_instruction, contents=prompt, json_mode=True
        )
        try:
            parsed = _extract_json_object(raw)
            return StructuredLessonPayload.model_validate(parsed)
        except Exception as exc:  # noqa: BLE001
            raise AIUpstreamError(
                f"Gemini returned an invalid lesson structure: {exc}",
                status_code=502,
            ) from exc

    def evaluate_answer(
        self,
        topic: str,
        question: str,
        student_answer: str,
        preferred_language: str,
    ) -> StructuredEvaluationPayload:
        """Evaluate a student's conceptual, explanation, or code answer without executing code."""
        system_instruction = (
            "You are a strict, constructive technical tutor evaluating a student's answer.\n"
            "Return ONLY valid JSON matching:\n"
            "{\n"
            '  "score": integer (0-100),\n'
            '  "passed": boolean (true only if score >= 70 and core concept is correct),\n'
            '  "correctness_summary": string,\n'
            '  "explanation_quality": string,\n'
            '  "understanding_level": string,\n'
            '  "missing_concepts": [string],\n'
            '  "weak_areas": [string],\n'
            '  "constructive_feedback": string,\n'
            '  "suggested_improvement": string,\n'
            '  "revision_recommendation": string\n'
            "}\n"
            "Evaluate conceptually; never claim to have executed code."
        )
        prompt = (
            f"Topic: {topic}\n"
            f"Preferred Language: {preferred_language}\n"
            f"Question: {question}\n"
            f"Student Answer:\n{student_answer}"
        )
        raw = self._generate_text(
            system_instruction=system_instruction, contents=prompt, json_mode=True
        )
        try:
            parsed = _extract_json_object(raw)
            return StructuredEvaluationPayload.model_validate(parsed)
        except Exception as exc:  # noqa: BLE001
            raise AIUpstreamError(
                f"Gemini returned an invalid evaluation structure: {exc}",
                status_code=502,
            ) from exc
