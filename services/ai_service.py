import asyncio
import json
import os
import random
import re
import time
from typing import Any, Optional

from google import genai
from google.genai import types
from pydantic import BaseModel

import database
from models.schemas import RefactorOutputSchema
from services.exceptions import (
    ConfigurationError,
    ServiceError,
    UpstreamBusyError,
    UpstreamServiceError,
    ValidationError,
)
from services.http_client import http_json_request

GEMINI_MODEL = "gemini-4-hydrogen"
GEMINI_FALLBACK_MODEL = os.getenv("GEMINI_FALLBACK_MODEL", "gemini-3.8-flash").strip()
NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1"
NVIDIA_FALLBACK_MODEL = "qwen/qwen2.5-coder-32b-instruct"
GEMINI_TIMEOUT_MS = 120_000
MAX_RETRIES_PER_MODEL = 2

CURATED_NVIDIA_MODELS: list[dict[str, str]] = [
    {"id": "deepseek-ai/deepseek-r1", "owned_by": "deepseek-ai", "tier": "Top Coding / Reasoning"},
    {"id": "qwen/qwen2.5-coder-32b-instruct", "owned_by": "qwen", "tier": "Code Specialist"},
    {"id": "meta/llama-3.3-70b-instruct", "owned_by": "meta", "tier": "General & Refactoring"},
    {"id": "nvidia/llama-3.1-nemotron-70b-instruct", "owned_by": "nvidia", "tier": "NVIDIA Flagship"},
    {"id": "mistralai/mistral-large-2-instruct", "owned_by": "mistralai", "tier": "Architecture Review"},
]

NON_CHAT_MODEL_KEYWORDS = (
    "embed", "rerank", "parse", "ocr", "guard", "safety", "shield", "clip",
    "whisper", "asr", "tts", "diffusion", "flux", "sdxl", "trellis", "cosmos",
    "corrdiff", "fourcastnet", "protein", "molmim", "bionemo", "vista", "vila",
    "paligemma", "kosmos", "deplot", "paddle", "grounding", "mask",
)


def _collect_gemini_keys() -> list[str]:
    raw_keys: list[str] = []
    primary = os.getenv("GEMINI_API_KEY", "").strip()
    if primary:
        raw_keys.append(primary)

    extra = os.getenv("GEMINI_API_KEYS", "").strip()
    if extra:
        for chunk in extra.split(","):
            cleaned = chunk.strip()
            if cleaned:
                raw_keys.append(cleaned)

    valid_keys: list[str] = []
    for key in raw_keys:
        if key != "your_gemini_api_key_here" and key not in valid_keys:
            valid_keys.append(key)
    return valid_keys


def get_gemini_api_keys() -> list[str]:
    valid_keys = _collect_gemini_keys()
    if not valid_keys:
        raise ConfigurationError(
            "GEMINI_API_KEY is missing or still set to the example placeholder in .env. "
            "Add your real Gemini API key to .env and restart the server."
        )
    return valid_keys


def resolve_nvidia_api_key(override_key: str = "") -> str:
    candidate = (override_key or "").strip()
    return candidate or os.getenv("NVIDIA_API_KEY", "").strip()


def get_health_config_summary() -> dict[str, Any]:
    keys_found = _collect_gemini_keys()
    return {
        "model": GEMINI_MODEL,
        "fallback_model": GEMINI_FALLBACK_MODEL,
        "api_key_configured": len(keys_found) > 0,
        "gemini_keys_count": len(keys_found),
        "nvidia_key_configured": bool(os.getenv("NVIDIA_API_KEY", "").strip()),
    }


def _strip_markdown_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    return cleaned


def _strip_think_blocks(raw_text: str) -> str:
    # Strip <think>...</think> reasoning traces so JSON extraction stays clean
    return re.sub(r"<think>.*?</think>", "", raw_text, flags=re.DOTALL).strip()


def _build_system_instruction(mode: str) -> str:
    mode_directives = {
        "full_autonomous": (
            "Perform BOTH comprehensive code refactoring (clean architecture, type safety, error handling, "
            "security hardening, modern syntax) AND autonomous dependency/API migration (replacing deprecated "
            "libraries, outdated SDK calls, and legacy patterns with modern equivalents)."
        ),
        "refactor": (
            "Focus primarily on refactoring code structure, readability, modularity, error handling, type hints, "
            "and security without unnecessarily changing external dependencies unless critically broken or insecure."
        ),
        "migrate_dependencies": (
            "Focus primarily on upgrading and migrating outdated dependencies, package manifests (e.g., requirements.txt, "
            "package.json, pyproject.toml), and deprecated library/framework APIs to modern supported equivalents."
        ),
    }

    directive = mode_directives.get(mode, mode_directives["full_autonomous"])

    return (
        "You are an Autonomous Principal Software Architect and Dependency Migration Engine.\n"
        f"Primary Directive: {directive}\n\n"
        "Strict Output Rules:\n"
        "1. Always return the COMPLETE refactored code or updated dependency file in `refactored_code`.\n"
        "2. NEVER omit sections with placeholders like '# ... existing code', '// rest of file', or 'TODO'.\n"
        "3. Preserve original business logic and public behavior unless fixing a bug, security flaw, or migrating an API.\n"
        "4. If the input is a manifest file (requirements.txt, package.json, pyproject.toml, Dockerfile, etc.), "
        "modernize package versions/names and document every migration clearly.\n"
        "5. Provide an honest `confidence_score` from 1 to 100 and list any breaking changes or manual verification steps."
    )


def _call_gemini_sync(
    *,
    api_key: str,
    model_name: str,
    code: str,
    filename: str,
    mode: str,
    target_stack: str,
    custom_instructions: str,
) -> dict[str, Any]:
    client = genai.Client(
        api_key=api_key,
        http_options=types.HttpOptions(timeout=GEMINI_TIMEOUT_MS),
    )

    user_prompt = (
        f"Filename / Context: {filename}\n"
        f"Operation Mode: {mode}\n"
        f"Target Stack / Standards: {target_stack}\n"
        f"Custom Instructions: {custom_instructions.strip() or 'None provided'}\n\n"
        "Analyze and transform the following input:\n"
        "```\n"
        f"{code}\n"
        "```"
    )

    response = client.models.generate_content(
        model=model_name,
        contents=user_prompt,
        config=types.GenerateContentConfig(
            system_instruction=_build_system_instruction(mode),
            temperature=0.2,
            response_mime_type="application/json",
            response_schema=RefactorOutputSchema,
        ),
    )

    if getattr(response, "parsed", None) is not None:
        parsed_obj = response.parsed
        if isinstance(parsed_obj, BaseModel):
            data = parsed_obj.model_dump()
        elif isinstance(parsed_obj, dict):
            data = parsed_obj
        else:
            data = RefactorOutputSchema.model_validate(parsed_obj).model_dump()
    else:
        raw_text = _strip_markdown_fences(response.text or "")
        if not raw_text:
            raise UpstreamServiceError("Gemini returned an empty response.")
        data = RefactorOutputSchema.model_validate(json.loads(raw_text)).model_dump()

    score = int(data.get("confidence_score", 80))
    data["confidence_score"] = max(1, min(100, score))
    return data


def _call_nvidia_primary_fallback_sync(
    *,
    nvidia_api_key: str,
    nvidia_model: str,
    code: str,
    filename: str,
    mode: str,
    target_stack: str,
    custom_instructions: str,
) -> dict[str, Any]:
    schema_hint = (
        '{"detected_language": "string", "detected_framework": "string", '
        '"refactored_code": "string", "summary": "string", '
        '"changes_made": ["string"], "dependency_migrations": ["string"], '
        '"breaking_changes_and_risks": ["string"], "verification_steps": ["string"], '
        '"confidence_score": 85}'
    )
    user_prompt = (
        f"Filename / Context: {filename}\n"
        f"Operation Mode: {mode}\n"
        f"Target Stack / Standards: {target_stack}\n"
        f"Custom Instructions: {custom_instructions.strip() or 'None provided'}\n\n"
        f"Return ONLY valid JSON matching this schema:\n{schema_hint}\n\n"
        "Analyze and transform the following input:\n"
        "```\n"
        f"{code}\n"
        "```"
    )

    payload = {
        "model": nvidia_model,
        "messages": [
            {"role": "system", "content": _build_system_instruction(mode)},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.2,
        "max_tokens": 3500,
        "stream": False,
    }

    resp = http_json_request(
        f"{NVIDIA_BASE_URL}/chat/completions",
        method="POST",
        headers={"Authorization": f"Bearer {nvidia_api_key}"},
        payload=payload,
        timeout=60,
    )

    choices = resp.get("choices") or []
    if not choices:
        raise UpstreamServiceError("NVIDIA fallback returned no choices.")

    message = choices[0].get("message") or {}
    content = message.get("content") or message.get("reasoning_content") or ""
    cleaned = _strip_markdown_fences(_strip_think_blocks(str(content)))
    json_match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
    parsed_json = json.loads(json_match.group(0) if json_match else cleaned)
    validated = RefactorOutputSchema.model_validate(parsed_json).model_dump()
    validated["confidence_score"] = max(1, min(100, int(validated.get("confidence_score", 80))))
    return validated


def _is_transient_gemini_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    transient_signals = (
        "503", "unavailable", "overloaded", "high demand",
        "429", "quota", "rate limit", "resource_exhausted", "resource exhausted",
        "ssl", "eof", "timed out", "timeout", "connection reset",
        "temporarily unavailable", "502", "504",
    )
    return any(sig in msg for sig in transient_signals)


def _is_location_restricted_error(exc: Exception) -> bool:
    msg = str(exc).lower()
    return "user location is not supported" in msg or "failed_precondition" in msg


def _try_nvidia_fallback(
    *,
    nvidia_api_key: str,
    nvidia_model: str,
    code: str,
    filename: str,
    mode: str,
    target_stack: str,
    custom_instructions: str,
) -> Optional[tuple[dict[str, Any], str]]:
    resolved_nv_key = resolve_nvidia_api_key(nvidia_api_key)
    if not resolved_nv_key:
        return None
    fallback_nv_model = (nvidia_model or "").strip() or NVIDIA_FALLBACK_MODEL
    try:
        nv_result = _call_nvidia_primary_fallback_sync(
            nvidia_api_key=resolved_nv_key,
            nvidia_model=fallback_nv_model,
            code=code,
            filename=filename,
            mode=mode,
            target_stack=target_stack,
            custom_instructions=custom_instructions,
        )
        return nv_result, f"nvidia:{fallback_nv_model}"
    except Exception:
        return None


def _run_primary_agent_with_resilience(
    *,
    code: str,
    filename: str,
    mode: str,
    target_stack: str,
    custom_instructions: str,
    nvidia_model: str = "",
    nvidia_api_key: str = "",
) -> tuple[dict[str, Any], str]:
    keys = get_gemini_api_keys()
    models_to_try = [GEMINI_MODEL]
    if GEMINI_FALLBACK_MODEL and GEMINI_FALLBACK_MODEL not in models_to_try:
        models_to_try.append(GEMINI_FALLBACK_MODEL)

    last_error: Optional[Exception] = None

    for model_name in models_to_try:
        for attempt in range(MAX_RETRIES_PER_MODEL):
            for key_idx, api_key in enumerate(keys):
                try:
                    result = _call_gemini_sync(
                        api_key=api_key,
                        model_name=model_name,
                        code=code,
                        filename=filename,
                        mode=mode,
                        target_stack=target_stack,
                        custom_instructions=custom_instructions,
                    )
                    return result, model_name
                except Exception as exc:
                    last_error = exc
                    if _is_location_restricted_error(exc):
                        # Region blocks apply to all Gemini models from this server IP; jump straight to NVIDIA fallback
                        nv_fallback = _try_nvidia_fallback(
                            nvidia_api_key=nvidia_api_key,
                            nvidia_model=nvidia_model,
                            code=code,
                            filename=filename,
                            mode=mode,
                            target_stack=target_stack,
                            custom_instructions=custom_instructions,
                        )
                        if nv_fallback is not None:
                            return nv_fallback
                        raise UpstreamServiceError(
                            "Google Gemini does not support this server's hosting region yet. "
                            "Redeploy on Render in Oregon (US West), or add a free NVIDIA_API_KEY in Environment Variables for automatic fallback."
                        ) from exc

                    if not _is_transient_gemini_error(exc):
                        if key_idx < len(keys) - 1:
                            continue
                        raise UpstreamServiceError(f"AI refactoring could not complete: {str(exc)}") from exc

                    if key_idx < len(keys) - 1:
                        continue

            if attempt < MAX_RETRIES_PER_MODEL - 1:
                delay = (1.2 * (2 ** attempt)) + random.uniform(0.1, 0.5)
                time.sleep(delay)

    if last_error is not None and _is_transient_gemini_error(last_error):
        nv_fallback = _try_nvidia_fallback(
            nvidia_api_key=nvidia_api_key,
            nvidia_model=nvidia_model,
            code=code,
            filename=filename,
            mode=mode,
            target_stack=target_stack,
            custom_instructions=custom_instructions,
        )
        if nv_fallback is not None:
            return nv_fallback
        raise UpstreamBusyError(
            "Google Gemini is temporarily busy due to high traffic, even after automatic retries. "
            "Please wait 15–30 seconds and click Patch Legacy Now again (or turn on Dual-Agent Audit with a free NVIDIA key)."
        ) from last_error

    raise UpstreamServiceError(f"AI refactoring could not complete: {str(last_error)}")


def _call_nvidia_second_agent_sync(
    *,
    nvidia_api_key: str,
    nvidia_model: str,
    filename: str,
    target_stack: str,
    original_code: str,
    refactored_code: str,
) -> dict[str, Any]:
    prompt = (
        f"You are Agent 2 (Independent Senior Security & Migration Auditor).\n"
        f"File: {filename} | Target Stack: {target_stack}\n\n"
        "Compare the ORIGINAL code and the REFACTORED code below.\n"
        "Return ONLY valid JSON with these exact keys:\n"
        '{"verdict": "Approved" or "Approved with Notes" or "Needs Review", '
        '"audit_score": integer 1-100, '
        '"audit_notes": ["3 to 5 concise findings about security, logic safety, edge cases, or extra polish"]}\n\n'
        f"ORIGINAL:\n```\n{original_code[:6000]}\n```\n\n"
        f"REFACTORED:\n```\n{refactored_code[:6000]}\n```"
    )

    payload = {
        "model": nvidia_model,
        "messages": [
            {
                "role": "system",
                "content": "You are a strict principal code auditor. Respond with concise valid JSON.",
            },
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.2,
        "max_tokens": 900,
        "stream": False,
    }

    resp = http_json_request(
        f"{NVIDIA_BASE_URL}/chat/completions",
        method="POST",
        headers={"Authorization": f"Bearer {nvidia_api_key}"},
        payload=payload,
        timeout=45,
    )

    choices = resp.get("choices") or []
    if not choices:
        raise UpstreamServiceError("NVIDIA model returned no choices.")

    message = choices[0].get("message") or {}
    content = message.get("content") or message.get("reasoning_content") or ""
    cleaned = _strip_markdown_fences(_strip_think_blocks(str(content)))

    try:
        json_match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        parsed = json.loads(json_match.group(0) if json_match else cleaned)
        verdict = str(parsed.get("verdict", "Approved with Notes"))
        score = max(1, min(100, int(parsed.get("audit_score", 85))))
        raw_notes = parsed.get("audit_notes") or []
        notes = [str(n) for n in raw_notes][:6]
        if not notes:
            notes = ["Second-agent review completed with no additional warnings."]
        return {
            "second_agent_model": nvidia_model,
            "second_agent_verdict": verdict,
            "second_agent_score": score,
            "second_agent_notes": notes,
        }
    except Exception:
        lines = [line.strip("-*• ").strip() for line in cleaned.splitlines() if line.strip()]
        return {
            "second_agent_model": nvidia_model,
            "second_agent_verdict": "Approved with Notes",
            "second_agent_score": 82,
            "second_agent_notes": lines[:5] if lines else ["Review completed."],
        }


async def run_autonomous_refactoring(
    *,
    code: str,
    filename: str,
    mode: str,
    target_stack: str,
    custom_instructions: str,
    nvidia_model: str = "",
    nvidia_api_key: str = "",
) -> dict[str, Any]:
    cleaned_code = code.strip("\ufeff")
    if not cleaned_code.strip():
        raise ValidationError(
            "Input code cannot be empty. Paste some code, upload a file, or fetch one from GitHub first."
        )

    safe_filename = (filename or "snippet.txt").strip()
    safe_target_stack = (target_stack or "Latest stable LTS & modern best practices").strip()
    safe_instructions = (custom_instructions or "").strip()

    ai_result, actual_model_used = await asyncio.to_thread(
        _run_primary_agent_with_resilience,
        code=cleaned_code,
        filename=safe_filename,
        mode=mode,
        target_stack=safe_target_stack,
        custom_instructions=safe_instructions,
        nvidia_model=nvidia_model,
        nvidia_api_key=nvidia_api_key,
    )

    second_model = (nvidia_model or "").strip()
    second_verdict = ""
    second_notes: list[str] = []
    second_score = 0

    if second_model and actual_model_used == f"nvidia:{second_model}":
        second_verdict = "Primary Fallback Used"
        second_notes = [
            f"Google Gemini was unavailable or region-restricted on this host, so {second_model} generated this refactor directly."
        ]
        second_score = ai_result["confidence_score"]
    elif second_model:
        resolved_nv_key = resolve_nvidia_api_key(nvidia_api_key)
        if not resolved_nv_key:
            second_verdict = "Agent 2 Skipped"
            second_notes = [
                "No NVIDIA_API_KEY was provided in .env or in the optional key box. "
                "Add a free key from build.nvidia.com to enable Second-Agent auditing."
            ]
        else:
            try:
                audit_res = await asyncio.to_thread(
                    _call_nvidia_second_agent_sync,
                    nvidia_api_key=resolved_nv_key,
                    nvidia_model=second_model,
                    filename=safe_filename,
                    target_stack=safe_target_stack,
                    original_code=cleaned_code,
                    refactored_code=ai_result["refactored_code"],
                )
                second_verdict = audit_res["second_agent_verdict"]
                second_notes = audit_res["second_agent_notes"]
                second_score = audit_res["second_agent_score"]
            except ServiceError as nv_exc:
                second_verdict = "Agent 2 Unavailable"
                second_notes = [f"NVIDIA NIM ({second_model}) could not complete review: {str(nv_exc)}"]
            except Exception as nv_exc:
                second_verdict = "Agent 2 Unavailable"
                second_notes = [f"NVIDIA NIM ({second_model}) could not complete review: {str(nv_exc)}"]

    return database.save_refactoring_record(
        filename=safe_filename,
        mode=mode,
        target_stack=safe_target_stack,
        custom_instructions=safe_instructions,
        detected_language=ai_result["detected_language"],
        detected_framework=ai_result["detected_framework"],
        original_code=cleaned_code,
        refactored_code=ai_result["refactored_code"],
        summary=ai_result["summary"],
        changes_made=ai_result["changes_made"],
        dependency_migrations=ai_result["dependency_migrations"],
        breaking_changes_and_risks=ai_result["breaking_changes_and_risks"],
        verification_steps=ai_result["verification_steps"],
        confidence_score=ai_result["confidence_score"],
        model_used=actual_model_used,
        second_agent_model=second_model,
        second_agent_verdict=second_verdict,
        second_agent_notes=second_notes,
        second_agent_score=second_score,
    )


def _score_nvidia_model_priority(model_id: str) -> tuple[int, str]:
    lower = model_id.lower()
    priority_prefixes = (
        "deepseek", "qwen", "nvidia/nemotron", "nvidia/llama",
        "mistralai", "moonshotai", "meta/llama-3.3", "meta/llama",
        "zai", "glm", "google/gemma",
    )
    for idx, prefix in enumerate(priority_prefixes):
        if prefix in lower:
            return (idx, lower)
    return (99, lower)


def fetch_nvidia_models(nvidia_api_key: str = "") -> dict[str, Any]:
    if not nvidia_api_key:
        return {
            "source": "curated_preview",
            "key_configured": False,
            "count": len(CURATED_NVIDIA_MODELS),
            "models": CURATED_NVIDIA_MODELS,
            "message": "Add NVIDIA_API_KEY in .env (or paste your free nvapi- key) to load all 80+ live models.",
        }

    try:
        data = http_json_request(
            f"{NVIDIA_BASE_URL}/models",
            method="GET",
            headers={"Authorization": f"Bearer {nvidia_api_key}"},
            timeout=12,
        )
        raw_models = data.get("data") or []
        filtered: list[dict[str, str]] = []
        for item in raw_models:
            model_id = str(item.get("id") or "").strip()
            if not model_id:
                continue
            lower_id = model_id.lower()
            if any(bad in lower_id for bad in NON_CHAT_MODEL_KEYWORDS):
                continue
            filtered.append(
                {
                    "id": model_id,
                    "owned_by": str(item.get("owned_by") or model_id.split("/")[0]),
                    "tier": "Free NIM Endpoint",
                }
            )

        filtered.sort(key=lambda m: _score_nvidia_model_priority(m["id"]))
        return {
            "source": "live_nvidia_api",
            "key_configured": True,
            "count": len(filtered),
            "models": filtered,
            "message": f"Loaded {len(filtered)} live chat/coding models from NVIDIA NIM.",
        }
    except Exception as exc:
        return {
            "source": "curated_fallback",
            "key_configured": True,
            "count": len(CURATED_NVIDIA_MODELS),
            "models": CURATED_NVIDIA_MODELS,
            "message": f"Using curated list (live NVIDIA catalog check returned: {str(exc)})",
        }