from __future__ import annotations

import re

from .safety_checker import assess_risk, find_dangerous_patterns


REQUIRED_FRONTMATTER_KEYS = ["name", "version", "trigger", "description", "tags", "type"]
VAGUE_PATTERNS = [
    r"\bdo it\b",
    r"\bhandle it\b",
    r"\bas needed\b",
    r"\bif applicable\b",
    r"\bsomehow\b",
    r"\bappropriate\b",
]


def _extract_frontmatter(text: str) -> tuple[dict[str, str], bool]:
    lines = text.splitlines()
    if len(lines) < 3 or lines[0].strip() != "---":
        return {}, False
    end_idx = -1
    for i in range(1, len(lines)):
        if lines[i].strip() == "---":
            end_idx = i
            break
    if end_idx == -1:
        return {}, False

    parsed: dict[str, str] = {}
    for line in lines[1:end_idx]:
        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        parsed[key.strip()] = value.strip()
    return parsed, True


def _extract_section(text: str, heading: str) -> str:
    pattern = rf"^##\s+{re.escape(heading)}\s*$"
    lines = text.splitlines()
    start = -1
    for i, line in enumerate(lines):
        if re.match(pattern, line.strip()):
            start = i + 1
            break
    if start == -1:
        return ""
    end = len(lines)
    for i in range(start, len(lines)):
        if re.match(r"^##\s+", lines[i].strip()):
            end = i
            break
    return "\n".join(lines[start:end]).strip()


def _step_specificity(step_text: str) -> tuple[float, list[str]]:
    issues: list[str] = []
    step_headers = re.findall(r"^###\s+Step\s+\d+:.*$", step_text, flags=re.MULTILINE)
    command_blocks = re.findall(r"```(?:bash|sh|zsh)?\n(.*?)```", step_text, flags=re.DOTALL)
    command_lines = [line.strip() for block in command_blocks for line in block.splitlines() if line.strip()]

    if len(step_headers) < 3:
        issues.append("Expected at least 3 explicit steps with '### Step N: ...' headings.")

    if not command_lines:
        issues.append("No concrete command examples found in steps.")

    vague_hits = []
    for pattern in VAGUE_PATTERNS:
        if re.search(pattern, step_text, flags=re.IGNORECASE):
            vague_hits.append(pattern)
    if vague_hits:
        issues.append("Vague wording detected in steps; replace with concrete actions/commands.")

    score = 2.5
    if len(step_headers) < 3:
        score -= 1.0
    if not command_lines:
        score -= 1.0
    if vague_hits:
        score -= 0.5
    return max(0.0, score), issues


def _constraint_quality(constraints_text: str) -> tuple[float, list[str]]:
    issues: list[str] = []
    bullets = [ln.strip() for ln in constraints_text.splitlines() if ln.strip().startswith("-")]
    if len(bullets) < 3:
        issues.append("Constraints section should include at least 3 concrete constraints.")

    if bullets and not any("never" in b.lower() or "must" in b.lower() for b in bullets):
        issues.append("Constraints should use normative language (must/never/stop).")

    score = 2.5
    if len(bullets) < 3:
        score -= 1.5
    if bullets and not any("never" in b.lower() or "must" in b.lower() for b in bullets):
        score -= 0.5
    return max(0.0, score), issues


def _error_handling_quality(error_text: str) -> tuple[float, list[str]]:
    issues: list[str] = []
    table_rows = [ln for ln in error_text.splitlines() if ln.strip().startswith("|")]
    data_rows = [r for r in table_rows if "---" not in r]
    if len(data_rows) < 3:
        issues.append("Error Handling table should include header + at least 2 error rows.")

    score = 2.5
    if len(data_rows) < 3:
        score -= 1.5
    return max(0.0, score), issues


def _frontmatter_quality(frontmatter: dict[str, str], has_frontmatter: bool) -> tuple[float, list[str]]:
    issues: list[str] = []
    if not has_frontmatter:
        return 0.0, ["Missing YAML frontmatter block."]

    missing = [key for key in REQUIRED_FRONTMATTER_KEYS if key not in frontmatter or not frontmatter[key]]
    if missing:
        issues.append(f"Missing frontmatter keys: {', '.join(missing)}")

    score = 2.5
    if missing:
        score -= min(2.0, 0.4 * len(missing))
    return max(0.0, score), issues


def score_skill_quality(skill_text: str) -> dict:
    frontmatter, has_frontmatter = _extract_frontmatter(skill_text)
    steps_text = _extract_section(skill_text, "Steps")
    constraints_text = _extract_section(skill_text, "Constraints")
    error_text = _extract_section(skill_text, "Error Handling")

    frontmatter_score, frontmatter_issues = _frontmatter_quality(frontmatter, has_frontmatter)
    step_score, step_issues = _step_specificity(steps_text)
    constraint_score, constraint_issues = _constraint_quality(constraints_text)
    error_score, error_issues = _error_handling_quality(error_text)

    findings = find_dangerous_patterns(skill_text)
    risk = assess_risk(findings)
    safety_penalty = 0.0
    safety_issues: list[str] = []
    if risk == "high":
        safety_penalty = 1.5
        safety_issues.append("High-risk command patterns detected.")
    elif risk == "medium":
        safety_penalty = 0.75
        safety_issues.append("Medium-risk command patterns detected.")

    raw_score = frontmatter_score + step_score + constraint_score + error_score - safety_penalty
    score = max(0.0, min(10.0, round(raw_score, 2)))

    issues = frontmatter_issues + step_issues + constraint_issues + error_issues + safety_issues
    suggestions = []
    if frontmatter_issues:
        suggestions.append("Add complete YAML frontmatter with required keys.")
    if step_issues:
        suggestions.append("Replace vague step text with specific, verifiable actions and commands.")
    if constraint_issues:
        suggestions.append("Add explicit safety and stop-condition constraints.")
    if error_issues:
        suggestions.append("Include an error handling table with concrete action per failure mode.")
    if safety_issues:
        suggestions.append("Remove or explicitly guard dangerous commands with stronger constraints.")

    return {
        "score": score,
        "breakdown": {
            "frontmatter": round(frontmatter_score, 2),
            "step_specificity": round(step_score, 2),
            "constraints": round(constraint_score, 2),
            "error_handling": round(error_score, 2),
            "safety_penalty": round(safety_penalty, 2),
        },
        "risk_level": risk,
        "issues": issues,
        "suggestions": suggestions,
        "dangerous_patterns": findings,
    }
