"""One small client for every model service.

Ollama, Gemini, Groq and Sarvam all accept the OpenAI chat format, so changing
who writes the packs is a setting and not a code change.
"""

from __future__ import annotations

import json
import logging
import re
import time
from typing import Any, TypeVar

import httpx
from pydantic import BaseModel, ValidationError

from .config import Service

log = logging.getLogger("bridge.model")
Reply = TypeVar("Reply", bound=BaseModel)
RETRY = {408, 409, 429, 500, 502, 503, 504}


class ModelError(Exception):
    """The model could not do the job. The message is safe to show to a teacher."""


class Model:
    def __init__(self, service: Service, transport: httpx.BaseTransport | None = None, wait: float = 2.0) -> None:
        headers = {"Authorization": f"Bearer {service.key}"} if service.key else {}
        # A laptop without a graphics card can take minutes for one paragraph.
        self._http = httpx.Client(base_url=service.url + "/", headers=headers, timeout=httpx.Timeout(420, connect=5), transport=transport)
        self._wait = wait
        self._strict = True
        self.service = service

    def ready(self) -> bool:
        """Is the service there, and does it have the model? Hosted services are checked on first use."""
        if self.service.name != "ollama":
            return True
        try:
            listed = self._http.get("models", timeout=1.5).json().get("data", [])
        except (httpx.HTTPError, ValueError, AttributeError):
            return False
        names = {str(entry.get("id", "")) for entry in listed}
        return self.service.model in names or f"{self.service.model}:latest" in names

    def ask(self, system: str, prompt: str, shape: type[Reply], image: str | None = None) -> Reply:
        content: Any = prompt
        if image:
            content = [{"type": "text", "text": prompt}, {"type": "image_url", "image_url": {"url": image}}]
        messages: list[dict[str, Any]] = [{"role": "system", "content": system}, {"role": "user", "content": content}]
        text = self._send(messages, shape)
        try:
            return shape.model_validate_json(_json_in(text))
        except (ValidationError, ValueError) as error:
            log.info("Reply did not fit %s, asking once more", shape.__name__)
            problem = _explain(error)
        messages += [
            {"role": "assistant", "content": text[:6000]},
            {"role": "user", "content": f"That reply cannot be used: {problem}\nSend the whole JSON again with this fixed. JSON only."},
        ]
        try:
            return shape.model_validate_json(_json_in(self._send(messages, shape)))
        except (ValidationError, ValueError) as error:
            raise ModelError("The model's reply did not fit twice in a row.") from error

    def _send(self, messages: list[dict[str, Any]], shape: type[BaseModel]) -> str:
        for attempt in range(4):
            body: dict[str, Any] = {"model": self.service.model, "messages": messages, "temperature": 0.2}
            if self._strict:
                body["response_format"] = {"type": "json_schema", "json_schema": {"name": shape.__name__, "schema": shape.model_json_schema()}}
            else:
                body["response_format"] = {"type": "json_object"}
            try:
                response = self._http.post("chat/completions", json=body)
            except httpx.ConnectError as error:
                raise ModelError(f"{self.service.name} is not running at {self.service.url}.") from error
            except httpx.HTTPError as error:
                if attempt == 3:
                    raise ModelError("The model stopped answering.") from error
                time.sleep(self._wait * 2**attempt)
                continue
            if response.status_code == 400 and self._strict:
                # Some services accept JSON mode but not a schema. The shape is checked here anyway.
                self._strict = False
                messages = [
                    {
                        **messages[0],
                        "content": f"{messages[0]['content']}\nReply with JSON that fits this schema:\n{json.dumps(shape.model_json_schema())}",
                    },
                    *messages[1:],
                ]
                continue
            if response.status_code in (401, 403):
                raise ModelError(f"{self.service.name} did not accept the key in the settings.")
            if response.status_code == 404:
                raise ModelError(f"{self.service.name} does not have a model called {self.service.model}.")
            if response.status_code in RETRY and attempt < 3:
                time.sleep(min(60.0, _retry_after(response) or self._wait * 2**attempt))
                continue
            if response.is_error:
                raise ModelError(f"{self.service.name} answered with error {response.status_code}.")
            try:
                return str(response.json()["choices"][0]["message"]["content"] or "")
            except (ValueError, KeyError, IndexError, TypeError) as error:
                raise ModelError(f"{self.service.name} sent a reply Bridge could not read.") from error
        raise ModelError("The model is too busy. Try again later.")


def _retry_after(response: httpx.Response) -> float:
    try:
        return float(response.headers.get("retry-after", 0))
    except ValueError:
        return 0.0


def _json_in(text: str) -> str:
    """Models sometimes wrap JSON in a code fence or put thoughts before it."""
    text = re.sub(r"<think>.*?</think>", "", text, flags=re.DOTALL)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < start:
        raise ValueError("no JSON found")
    return text[start : end + 1]


def _explain(error: Exception) -> str:
    if isinstance(error, ValidationError):
        return "; ".join(f"{'.'.join(map(str, e['loc']))}: {e['msg']}" for e in error.errors()[:5])
    return "it was not valid JSON"
