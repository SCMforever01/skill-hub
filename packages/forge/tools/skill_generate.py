from __future__ import annotations

import json
import re

from llm_client import LLMClient


def _slugify(text: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9\s/-]", "", text).strip().lower()
    cleaned = re.sub(r"\s+", "-", cleaned)
    return cleaned.strip("-/") or "new-skill"


def _infer_tags(text: str) -> list[str]:
    keywords = {
        "git": "git",
        "commit": "workflow",
        "review": "code-review",
        "refactor": "refactor",
        "test": "testing",
        "doc": "docs",
        "release": "release",
        "security": "security",
    }
    detected = [tag for key, tag in keywords.items() if key in text.lower()]
    base = ["automation", "skill-forge"]
    return sorted(set(base + detected))


def _default_steps(description: str) -> list[dict[str, str]]:
    desc = description.strip() or "requested workflow"
    return [
        {
            "title": "Collect Inputs and Context",
            "body": f"Gather all required user inputs and files needed for {desc}. Validate required fields before execution.",
            "command": "python -c \"print('validate inputs')\"",
        },
        {
            "title": "Execute Core Workflow",
            "body": "Run the core actions in deterministic order. Record outputs of each action for traceability.",
            "command": "python -c \"print('run workflow')\"",
        },
        {
            "title": "Verify and Report",
            "body": "Verify expected outcomes against acceptance checks, then return a concise structured summary.",
            "command": "python -c \"print('verify outputs')\"",
        },
    ]


def generate_skill_markdown(
    description: str,
    name: str = "",
    trigger: str = "",
    tags: list[str] | None = None,
    constraints: list[str] | None = None,
    error_cases: list[str] | None = None,
) -> dict:
    final_name = name.strip() or _slugify(description)
    final_trigger = trigger.strip() or f"/{final_name.split('/')[-1]}"
    final_tags = tags if tags else _infer_tags(description)
    step_defs = _default_steps(description)

    final_constraints = constraints if constraints else [
        "Never execute destructive commands without explicit user confirmation.",
        "Stop immediately if required inputs are missing or ambiguous.",
        "Do not modify files outside the explicitly requested scope.",
    ]
    final_errors = error_cases if error_cases else [
        "Missing required input",
        "Execution command fails",
    ]

    title = final_name.replace("-", " ").replace("/", " / ").title()
    tag_block = ", ".join(final_tags)

    steps_rendered = []
    for idx, step in enumerate(step_defs, start=1):
        steps_rendered.append(
            "\n".join(
                [
                    f"### Step {idx}: {step['title']}",
                    "",
                    step["body"],
                    "",
                    "```bash",
                    step["command"],
                    "```",
                ]
            )
        )

    errors_table = "\n".join(
        [
            "| Error | Action |",
            "|-------|--------|",
            f"| {final_errors[0]} | Ask for missing details and stop. |",
            f"| {final_errors[1] if len(final_errors) > 1 else 'Unexpected failure'} | Surface error details and provide next safe action. |",
        ]
    )

    skill_md = "\n".join(
        [
            "---",
            f"name: {final_name}",
            "version: 1.0.0",
            f"trigger: {final_trigger}",
            f"description: {description.strip() or 'Generated skill'}",
            f"tags: [{tag_block}]",
            "type: atomic",
            "---",
            "",
            f"# {title} Skill",
            "",
            "## Overview",
            "",
            description.strip() or "Generated skill for repeatable execution.",
            "",
            "## Steps",
            "",
            *steps_rendered,
            "",
            "## Constraints",
            "",
            *[f"- {item}" for item in final_constraints],
            "",
            "## Error Handling",
            "",
            errors_table,
            "",
            "## Output Format",
            "",
            "Return a structured summary with status, actions taken, and verification result.",
            "",
            "```json",
            '{"status":"success","actions":[],"verification":"passed"}',
            "```",
        ]
    )

    return {
        "ok": True,
        "name": final_name,
        "trigger": final_trigger,
        "tags": final_tags,
        "skill_md": skill_md,
    }


def _strip_markdown_fence(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```") and cleaned.endswith("```"):
        lines = cleaned.splitlines()
        if len(lines) >= 3:
            return "\n".join(lines[1:-1]).strip()
    return cleaned


def _parse_frontmatter(skill_md: str) -> dict[str, str]:
    match = re.match(r"^---\s*\n(.*?)\n---\s*\n?", skill_md, re.DOTALL)
    if not match:
        return {}

    metadata: dict[str, str] = {}
    for raw_line in match.group(1).splitlines():
        line = raw_line.strip()
        if not line or ":" not in line:
            continue
        key, value = line.split(":", 1)
        metadata[key.strip()] = value.strip()
    return metadata


def _parse_tag_list(raw_tags: str) -> list[str]:
    text = raw_tags.strip()
    if not text:
        return []

    try:
        if text.startswith("[") and text.endswith("]"):
            parsed = json.loads(text.replace("'", '"'))
            if isinstance(parsed, list):
                return [str(item).strip() for item in parsed if str(item).strip()]
    except Exception:
        pass

    split_tags = [part.strip().strip("\"'") for part in text.strip("[]").split(",")]
    return [tag for tag in split_tags if tag]


def register_skill_generate_tool(mcp, settings) -> None:
    llm = LLMClient(
        provider=settings.llm_provider,
        model=settings.llm_model,
        api_key=settings.llm_api_key,
    )

    @mcp.tool()
    def skill_generate(
        description: str,
        name: str = "",
        trigger: str = "",
        tags: list[str] | None = None,
        constraints: list[str] | None = None,
        error_cases: list[str] | None = None,
    ) -> dict:
        if llm.available:
            system_prompt = """You are a skill template generator for AI agents.
Return only a valid Markdown skill document.

Requirements:
- Include YAML frontmatter with keys: name, version, trigger, description, tags, type
- Include sections: ## Overview, ## Steps, ## Constraints, ## Error Handling, ## Output Format
- Steps section must contain at least 3 steps using exact format: ### Step N: <title>
- Instructions must be specific, operational, and actionable
- Constraints must be strict safety rules
- Error handling must provide concrete error-to-action mappings
- Output must be plain markdown only, no surrounding code fences
"""
            user_prompt = "\n".join(
                [
                    f"Generate a skill for: {description}",
                    f"Name: {name or 'auto'}",
                    f"Trigger: {trigger or 'auto'}",
                    f"Tags: {', '.join(tags) if tags else 'auto'}",
                    f"Constraints hints: {'; '.join(constraints) if constraints else 'auto'}",
                    f"Error cases hints: {'; '.join(error_cases) if error_cases else 'auto'}",
                ]
            )
            result = llm.complete(system_prompt, user_prompt)
            if result:
                skill_md = _strip_markdown_fence(result)
                metadata = _parse_frontmatter(skill_md)
                final_name = name.strip() or metadata.get("name", "").strip() or _slugify(description)
                final_trigger = trigger.strip() or metadata.get("trigger", "").strip() or f"/{final_name.split('/')[-1]}"
                final_tags = tags if tags else _parse_tag_list(metadata.get("tags", "")) or _infer_tags(description)
                return {
                    "ok": True,
                    "name": final_name,
                    "trigger": final_trigger,
                    "tags": final_tags,
                    "skill_md": skill_md,
                    "source": "llm",
                }

        generated = generate_skill_markdown(
            description=description,
            name=name,
            trigger=trigger,
            tags=tags,
            constraints=constraints,
            error_cases=error_cases,
        )
        generated["source"] = "heuristic"
        return generated
