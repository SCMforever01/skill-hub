from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from evaluator.quality_scorer import score_skill_quality
from evaluator.safety_checker import assess_risk, find_dangerous_patterns
from tools.skill_extract import extract_skill_from_transcript
from tools.skill_generate import generate_skill_markdown
from tools.skill_improve import improve_skill_with_feedback
from tools.skill_review import review_skill_file
from tools.skill_search import search_skills


def test_skill_generate_contains_required_sections() -> None:
    result = generate_skill_markdown("Generate changelog from git history", name="docs/write-changelog")
    assert result["ok"] is True
    text = result["skill_md"]
    assert "---" in text
    assert "## Steps" in text
    assert "## Constraints" in text
    assert "## Error Handling" in text


def test_skill_review_returns_structured_report(tmp_path: Path) -> None:
    content = "\n".join(
        [
            "---",
            "name: sample/skill",
            "version: 1.0.0",
            "trigger: /sample",
            "description: sample skill",
            "tags: [sample]",
            "type: atomic",
            "---",
            "",
            "## Steps",
            "### Step 1: Run",
            "```bash",
            "python -V",
            "```",
            "### Step 2: Verify",
            "```bash",
            "python -c \"print('ok')\"",
            "```",
            "### Step 3: Report",
            "```bash",
            "python -c \"print('done')\"",
            "```",
            "",
            "## Constraints",
            "- Never delete files.",
            "- Must validate inputs.",
            "- Stop on errors.",
            "",
            "## Error Handling",
            "| Error | Action |",
            "|-------|--------|",
            "| Missing input | Ask user and stop |",
            "| Command fail | Show logs and stop |",
        ]
    )
    file_path = tmp_path / "skill.md"
    file_path.write_text(content, encoding="utf-8")
    report = review_skill_file(str(file_path))
    assert report["ok"] is True
    assert "score" in report
    assert "breakdown" in report


def test_skill_search_matches_fields(tmp_path: Path) -> None:
    registry = {
        "skills": [
            {
                "name": "git/commit",
                "description": "commit workflow",
                "trigger": "/commit",
                "tags": ["git", "workflow"],
            }
        ]
    }
    registry_path = tmp_path / "registry.json"
    registry_path.write_text(json.dumps(registry), encoding="utf-8")

    result = search_skills("workflow", str(registry_path))
    assert result["ok"] is True
    assert result["count"] == 1


def test_skill_extract_returns_patterns() -> None:
    transcript = """
    run git status
    run git status
    do not skip verification
    tools.read()
    """
    result = extract_skill_from_transcript(transcript, "git/status-check")
    assert result["ok"] is True
    assert "patterns" in result


def test_skill_improve_feedback_patterns(tmp_path: Path) -> None:
    registry_path = tmp_path / "registry.json"
    registry_path.write_text('{"skills":[]}', encoding="utf-8")
    result = improve_skill_with_feedback(
        "unknown/skill",
        "steps are vague and error handling is weak",
        str(registry_path),
        str(tmp_path),
    )
    assert result["ok"] is True
    assert result["feedback_patterns"]["vague_steps"] >= 1


def test_evaluator_safety_and_score() -> None:
    text = "---\nname: x\nversion: 1\ntrigger: /x\ndescription: d\ntags: [x]\ntype: atomic\n---\n\n## Steps\n### Step 1: Danger\n```bash\nrm -rf /\n```\n\n## Constraints\n- Never run dangerous commands\n- Must confirm\n- Stop on risk\n\n## Error Handling\n| Error | Action |\n|-------|--------|\n| fail | stop |"
    findings = find_dangerous_patterns(text)
    assert assess_risk(findings) == "high"
    score = score_skill_quality(text)
    assert score["risk_level"] == "high"


def test_skill_feedback_record() -> None:
    from tools.skill_feedback import record_feedback

    result = record_feedback(
        skill_name="git/commit",
        success=True,
        execution_time_ms=1500,
        user_rating=4,
        notes="Worked well",
    )
    assert result["ok"] is True
    assert result["entry"]["skill_name"] == "git/commit"
    assert result["entry"]["success"] is True
    assert result["entry"]["user_rating"] == 4


def test_skill_feedback_record_failure() -> None:
    from tools.skill_feedback import record_feedback

    result = record_feedback(
        skill_name="code/review",
        success=False,
        error_message="Timeout after 300s",
    )
    assert result["ok"] is True
    assert result["entry"]["success"] is False
    assert result["entry"]["error_message"] == "Timeout after 300s"


def test_skill_feedback_summary(tmp_path: Path) -> None:
    import os
    from tools.skill_feedback import get_feedback_summary, record_feedback

    # Use isolated temp dir for feedback storage to avoid cross-test pollution
    os.environ["SKILL_FEEDBACK_DIR"] = str(tmp_path / "feedback")
    try:
        record_feedback(skill_name="test/summary-skill", success=True, execution_time_ms=100, user_rating=5)
        record_feedback(skill_name="test/summary-skill", success=True, execution_time_ms=200, user_rating=4)
        record_feedback(skill_name="test/summary-skill", success=False, error_message="Failed")

        summary = get_feedback_summary("test/summary-skill")
        assert summary["ok"] is True
        assert summary["total_executions"] == 3
        assert summary["successes"] == 2
        assert summary["failures"] == 1
        assert summary["average_rating"] == 4.5
    finally:
        os.environ.pop("SKILL_FEEDBACK_DIR", None)


def test_skill_feedback_invalid_rating() -> None:
    from tools.skill_feedback import record_feedback

    result = record_feedback(skill_name="git/commit", success=True, user_rating=10)
    assert result["ok"] is False
    assert "rating" in result["error"].lower()


def test_skill_feedback_empty_name() -> None:
    from tools.skill_feedback import record_feedback

    result = record_feedback(skill_name="", success=True)
    assert result["ok"] is False
