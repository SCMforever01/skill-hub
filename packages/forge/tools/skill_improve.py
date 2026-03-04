from __future__ import annotations

import json
from pathlib import Path


def _load_skill_by_name(skill_name: str, registry_path: Path, repo_root: Path) -> tuple[str, str]:
    if not registry_path.exists():
        return "", ""
    registry = json.loads(registry_path.read_text(encoding="utf-8"))
    for skill in registry.get("skills", []):
        if skill.get("name") == skill_name:
            path = repo_root / str(skill.get("path", "")) / "skill.md"
            if path.exists():
                return str(path), path.read_text(encoding="utf-8")
    return "", ""


def improve_skill_with_feedback(skill_name: str, feedback_data: str, registry_path: str, repo_root: str) -> dict:
    feedback = feedback_data.lower()
    path, current_skill = _load_skill_by_name(skill_name, Path(registry_path), Path(repo_root))

    patterns = {
        "vague_steps": sum(1 for k in ["vague", "unclear", "not specific"] if k in feedback),
        "missing_constraints": sum(1 for k in ["constraint", "unsafe", "should never"] if k in feedback),
        "error_handling": sum(1 for k in ["error", "failure", "edge case"] if k in feedback),
        "dangerous_commands": sum(1 for k in ["dangerous", "rm -rf", "curl | sh", "force push"] if k in feedback),
    }

    suggestions = []
    if patterns["vague_steps"]:
        suggestions.append("Rewrite each step with concrete command examples and explicit completion criteria.")
    if patterns["missing_constraints"]:
        suggestions.append("Add at least three constraints using must/never language and stop conditions.")
    if patterns["error_handling"]:
        suggestions.append("Expand error handling table to cover user input, command failure, and verification mismatch.")
    if patterns["dangerous_commands"]:
        suggestions.append("Guard or remove dangerous commands, and require explicit user confirmation before risky actions.")
    if not suggestions:
        suggestions.append("No dominant pattern detected; run full review to target precise quality gaps.")

    proposed_patch = {
        "steps": "Add command blocks and expected outputs under each step.",
        "constraints": "Add explicit do-not-do list and scope boundaries.",
        "error_handling": "Use markdown table with concrete Error -> Action mappings.",
    }

    return {
        "ok": True,
        "skill_name": skill_name,
        "skill_path": path,
        "found_existing_skill": bool(current_skill),
        "feedback_patterns": patterns,
        "suggested_improvements": suggestions,
        "proposed_patch": proposed_patch,
    }


def register_skill_improve_tool(mcp, settings) -> None:
    @mcp.tool()
    def skill_improve(skill_name: str, feedback_data: str) -> dict:
        return improve_skill_with_feedback(
            skill_name=skill_name,
            feedback_data=feedback_data,
            registry_path=str(settings.registry_path),
            repo_root=str(settings.repo_root),
        )
