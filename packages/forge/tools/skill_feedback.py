"""Skill execution feedback collection and analysis tool."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from pathlib import Path

def _get_feedback_dir() -> Path:
    return Path(os.environ.get("SKILL_FEEDBACK_DIR", "/tmp/skill-forge-feedback"))


def _ensure_feedback_dir() -> Path:
    feedback_dir = _get_feedback_dir()
    feedback_dir.mkdir(parents=True, exist_ok=True)
    return feedback_dir


def _load_feedback_history(skill_name: str) -> list[dict]:
    feedback_file = _ensure_feedback_dir() / f"{skill_name.replace('/', '_')}.jsonl"
    if not feedback_file.exists():
        return []
    entries = []
    for line in feedback_file.read_text().splitlines():
        line = line.strip()
        if line:
            try:
                entries.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    return entries


def _append_feedback(skill_name: str, entry: dict) -> Path:
    feedback_file = _ensure_feedback_dir() / f"{skill_name.replace('/', '_')}.jsonl"
    with open(feedback_file, "a") as f:
        f.write(json.dumps(entry) + "\n")
    return feedback_file


def record_feedback(
    skill_name: str,
    success: bool,
    execution_time_ms: int | None = None,
    error_message: str | None = None,
    user_rating: int | None = None,
    notes: str | None = None,
) -> dict:
    """Record execution feedback for a skill."""
    if not skill_name or not skill_name.strip():
        return {"ok": False, "error": "skill_name is required"}

    if user_rating is not None and not (1 <= user_rating <= 5):
        return {"ok": False, "error": "user_rating must be between 1 and 5"}

    entry = {
        "skill_name": skill_name.strip(),
        "success": bool(success),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }

    if execution_time_ms is not None:
        entry["execution_time_ms"] = max(0, int(execution_time_ms))
    if error_message:
        entry["error_message"] = str(error_message).strip()
    if user_rating is not None:
        entry["user_rating"] = int(user_rating)
    if notes:
        entry["notes"] = str(notes).strip()

    filepath = _append_feedback(skill_name, entry)

    return {
        "ok": True,
        "message": f"Feedback recorded for {skill_name}",
        "filepath": str(filepath),
        "entry": entry,
    }


def get_feedback_summary(skill_name: str) -> dict:
    """Get aggregated feedback summary for a skill."""
    if not skill_name or not skill_name.strip():
        return {"ok": False, "error": "skill_name is required"}

    history = _load_feedback_history(skill_name.strip())
    if not history:
        return {
            "ok": True,
            "skill_name": skill_name,
            "total_executions": 0,
            "message": "No feedback recorded yet",
        }

    total = len(history)
    successes = sum(1 for e in history if e.get("success"))
    failures = total - successes
    success_rate = round(successes / total * 100, 1) if total > 0 else 0.0

    ratings = [e["user_rating"] for e in history if "user_rating" in e]
    avg_rating = round(sum(ratings) / len(ratings), 1) if ratings else None

    times = [e["execution_time_ms"] for e in history if "execution_time_ms" in e]
    avg_time = round(sum(times) / len(times)) if times else None

    recent_errors = [
        e.get("error_message", "unknown")
        for e in reversed(history)
        if not e.get("success") and e.get("error_message")
    ][:5]

    return {
        "ok": True,
        "skill_name": skill_name,
        "total_executions": total,
        "successes": successes,
        "failures": failures,
        "success_rate_percent": success_rate,
        "average_rating": avg_rating,
        "average_execution_time_ms": avg_time,
        "recent_errors": recent_errors,
    }


def register_skill_feedback_tool(mcp, _settings) -> None:
    @mcp.tool()
    def skill_feedback(
        skill_name: str,
        action: str = "record",
        success: bool = True,
        execution_time_ms: int | None = None,
        error_message: str | None = None,
        user_rating: int | None = None,
        notes: str | None = None,
    ) -> dict:
        """Record execution feedback or get feedback summary for a skill.

        Args:
            skill_name: Name of the skill (e.g. 'git/commit')
            action: 'record' to submit feedback, 'summary' to get aggregated stats
            success: Whether the execution succeeded (for record action)
            execution_time_ms: Execution time in milliseconds (optional)
            error_message: Error message if failed (optional)
            user_rating: Rating 1-5 (optional)
            notes: Free-form notes (optional)
        """
        if action == "summary":
            return get_feedback_summary(skill_name)

        return record_feedback(
            skill_name=skill_name,
            success=success,
            execution_time_ms=execution_time_ms,
            error_message=error_message,
            user_rating=user_rating,
            notes=notes,
        )
