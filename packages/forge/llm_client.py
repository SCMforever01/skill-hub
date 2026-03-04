from __future__ import annotations

import logging
import os
from importlib import import_module
from typing import Any, Optional

logger = logging.getLogger(__name__)


class LLMClient:
    def __init__(self, provider: str = "auto", model: Optional[str] = None, api_key: Optional[str] = None):
        self.provider = provider
        self.model = model
        self.api_key = api_key
        self._client: Any = None
        self._available = False
        self._init_client()

    def _init_client(self):
        if self.provider in ("auto", "openai"):
            key = self.api_key or os.environ.get("OPENAI_API_KEY")
            if key:
                try:
                    openai = import_module("openai")
                    self._client = openai.OpenAI(api_key=key)
                    self.model = self.model or "gpt-4o-mini"
                    self.provider = "openai"
                    self._available = True
                    logger.info("LLM client initialized: OpenAI (%s)", self.model)
                    return
                except ImportError:
                    logger.debug("openai package not installed")

        if self.provider in ("auto", "anthropic"):
            key = self.api_key or os.environ.get("ANTHROPIC_API_KEY")
            if key:
                try:
                    anthropic = import_module("anthropic")
                    self._client = anthropic.Anthropic(api_key=key)
                    self.model = self.model or "claude-sonnet-4-20250514"
                    self.provider = "anthropic"
                    self._available = True
                    logger.info("LLM client initialized: Anthropic (%s)", self.model)
                    return
                except ImportError:
                    logger.debug("anthropic package not installed")

        logger.info("No LLM API key or SDK found — using heuristic fallback")
        self._available = False

    @property
    def available(self) -> bool:
        return self._available

    def complete(self, system_prompt: str, user_prompt: str, max_tokens: int = 4096) -> Optional[str]:
        if not self._available or not self._client:
            return None

        try:
            if self.provider == "openai":
                model = self.model or "gpt-4o-mini"
                response = self._client.chat.completions.create(
                    model=model,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                    max_tokens=max_tokens,
                    temperature=0.3,
                )
                return response.choices[0].message.content
            if self.provider == "anthropic":
                model = self.model or "claude-sonnet-4-20250514"
                response = self._client.messages.create(
                    model=model,
                    system=system_prompt,
                    messages=[{"role": "user", "content": user_prompt}],
                    max_tokens=max_tokens,
                    temperature=0.3,
                )
                return response.content[0].text
        except Exception as exc:
            logger.warning("LLM call failed: %s", exc)
            return None

        return None
