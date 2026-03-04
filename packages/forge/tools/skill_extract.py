from __future__ import annotations

import json
import re
from collections import Counter

from llm_client import LLMClient

from .skill_generate import generate_skill_markdown


def extract_skill_from_transcript(transcript: str, suggested_name: str = "") -> dict:
    lines = [line.strip() for line in transcript.splitlines() if line.strip()]
    tool_calls = []
    command_lines = []
    corrections = []

    tool_pattern = re.compile(r"\b([a-z_]+\.[a-z_]+|[a-z_]+\([^)]*\))\b", re.IGNORECASE)
    cmd_pattern = re.compile(r"^(\$\s*)?([a-zA-Z0-9_.-]+)(\s+.+)?$")

    for line in lines:
        lower = line.lower()
        if any(k in lower for k in ["should", "must", "instead", "don't", "do not", "never"]):
            corrections.append(line)

        for match in tool_pattern.findall(line):
            tool_calls.append(match)

        if cmd_pattern.match(line) and any(ch in line for ch in ["-", "/", "."]):
            command_lines.append(line)

    repeated_actions = [item for item, count in Counter(command_lines).items() if count > 1]
    top_tools = [item for item, _ in Counter(tool_calls).most_common(5)]

    extracted_description = "Extracted from transcript: repeatable workflow with observed tool usage and correction rules."
    if top_tools:
        extracted_description += f" Frequent tools/actions: {', '.join(top_tools)}."

    generated = generate_skill_markdown(
        description=extracted_description,
        name=suggested_name,
        constraints=[
            "Never skip validation steps observed in transcript corrections.",
            "Stop and ask for clarification when transcript patterns conflict.",
            "Only execute commands that appeared as approved workflow actions.",
        ],
        error_cases=["Pattern conflict in transcript", "Missing context for extracted step"],
    )

    extracted_steps = []
    if repeated_actions:
        extracted_steps.append("Repeated commands detected; convert to explicit stable step order.")
    if corrections:
        extracted_steps.append("Correction statements detected; encode as constraints and stop conditions.")
    if top_tools:
        extracted_steps.append("Frequent tool invocations detected; include in canonical execution path.")

    generated["patterns"] = {
        "top_tools": top_tools,
        "repeated_commands": repeated_actions,
        "corrections": corrections[:10],
    }
    generated["extracted_steps"] = extracted_steps
    return generated


def _parse_llm_json(text: str) -> dict | None:
    payload = text.strip()
    if payload.startswith("```") and payload.endswith("```"):
        lines = payload.splitlines()
        if len(lines) >= 3:
            payload = "\n".join(lines[1:-1]).strip()
    try:
        parsed = json.loads(payload)
    except Exception:
        return None
    return parsed if isinstance(parsed, dict) else None


def register_skill_extract_tool(mcp, settings) -> None:
    llm = LLMClient(
        provider=settings.llm_provider,
        model=settings.llm_model,
        api_key=settings.llm_api_key,
    )

    @mcp.tool()
    def skill_extract(transcript: str, skill_name: str = "") -> dict:
        if llm.available:
            system_prompt = """You extract reusable skill definitions from transcripts.
Return strict JSON only with keys:
- name: string
- description: string
- constraints: string[]
- error_cases: string[]
- extracted_steps: string[]
- patterns: {top_tools: string[], repeated_commands: string[], corrections: string[]}

Requirements:
- infer concrete and reusable workflow intent
- constraints must be strict and safety-focused
- include at least 3 extracted_steps
- keep corrections concise and actionable
"""
            user_prompt = "\n\n".join(
                [
                    f"Suggested name: {skill_name or 'auto'}",
                    "Transcript:",
                    transcript,
                ]
            )
            result = llm.complete(system_prompt, user_prompt)
            if result:
                parsed = _parse_llm_json(result)
                if parsed and isinstance(parsed.get("description"), str):
                    generated = generate_skill_markdown(
                        description=parsed["description"],
                        name=skill_name or str(parsed.get("name", "")),
                        constraints=[str(item) for item in parsed.get("constraints", []) if str(item).strip()],
                        error_cases=[str(item) for item in parsed.get("error_cases", []) if str(item).strip()],
                    )
                    generated["patterns"] = parsed.get("patterns", {})
                    generated["extracted_steps"] = [
                        str(item) for item in parsed.get("extracted_steps", []) if str(item).strip()
                    ]
                    generated["source"] = "llm"
                    return generated

        extracted = extract_skill_from_transcript(transcript, skill_name)
        extracted["source"] = "heuristic"
        return extracted
