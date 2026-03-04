from __future__ import annotations

from pathlib import Path

from evaluator import score_skill_quality


def review_skill_file(skill_path: str) -> dict:
    path = Path(skill_path).expanduser().resolve()
    if not path.exists() or not path.is_file():
        return {
            "ok": False,
            "skill_path": str(path),
            "error": "skill file not found",
        }

    content = path.read_text(encoding="utf-8")
    report = score_skill_quality(content)
    report.update(
        {
            "ok": True,
            "skill_path": str(path),
            "issue_count": len(report["issues"]),
            "suggestion_count": len(report["suggestions"]),
        }
    )
    return report


def register_skill_review_tool(mcp, _settings) -> None:
    @mcp.tool()
    def skill_review(skill_path: str) -> dict:
        return review_skill_file(skill_path)
