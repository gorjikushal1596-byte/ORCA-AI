import json
from typing import TypeVar
import httpx
from pydantic import BaseModel

from app.core.config import get_settings

T = TypeVar("T", bound=BaseModel)


def call_structured_llm(
    system_prompt: str,
    user_prompt: str,
    schema: type[T],
    retries: int = 1,
) -> T | None:
    """Stateless structured JSON call via OpenRouter or Gemini with Pydantic validation."""
    settings = get_settings()
    if not settings.openrouter_api_key and not settings.gemini_api_key:
        return None

    schema_hint = json.dumps(schema.model_json_schema())
    messages = [
        {
            "role": "system",
            "content": f"{system_prompt}\nRespond ONLY with valid JSON matching schema: {schema_hint}",
        },
        {"role": "user", "content": user_prompt},
    ]

    for _ in range(retries + 1):
        try:
            raw_text = _dispatch_completion(messages, settings)
            if not raw_text:
                continue
            cleaned = raw_text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
            return schema.model_validate_json(cleaned)
        except Exception:
            continue
    return None


def _dispatch_completion(messages: list[dict[str, str]], settings) -> str | None:
    if settings.openrouter_api_key:
        with httpx.Client(timeout=12.0) as client:
            resp = client.post(
                "https://openrouter.ai/api/v1/chat/completions",
                headers={"Authorization": f"Bearer {settings.openrouter_api_key}"},
                json={
                    "model": settings.openrouter_model,
                    "messages": messages,
                    "temperature": 0.1,
                },
            )
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"]

    if settings.gemini_api_key:
        prompt_text = "\n\n".join(m["content"] for m in messages)
        with httpx.Client(timeout=12.0) as client:
            resp = client.post(
                f"https://generativelanguage.googleapis.com/v1beta/models/{settings.gemini_model}:generateContent?key={settings.gemini_api_key}",
                json={"contents": [{"parts": [{"text": prompt_text}]}]},
            )
            resp.raise_for_status()
            return resp.json()["candidates"][0]["content"]["parts"][0]["text"]

    return None
