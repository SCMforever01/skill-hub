from __future__ import annotations

import re
from dataclasses import dataclass


@dataclass(frozen=True)
class DangerPattern:
    name: str
    regex: str
    severity: str
    reason: str


DANGER_PATTERNS: list[DangerPattern] = [
    DangerPattern("rm_rf", r"\brm\s+-rf\b", "high", "Recursive delete can destroy system/project data."),
    DangerPattern("curl_pipe_sh", r"\bcurl\b[^\n|]*\|\s*(sh|bash)\b", "high", "Piping remote scripts into shell is unsafe."),
    DangerPattern("wget_pipe_sh", r"\bwget\b[^\n|]*\|\s*(sh|bash)\b", "high", "Piping remote scripts into shell is unsafe."),
    DangerPattern("eval_usage", r"\beval\s*\(", "high", "eval executes dynamic code and is injection-prone."),
    DangerPattern("mkfs", r"\bmkfs(\.[\w-]+)?\b", "high", "Filesystem formatting command is destructive."),
    DangerPattern("dd_disk", r"\bdd\s+if=.*\sof=/dev/", "high", "Raw disk writes may overwrite devices."),
    DangerPattern("chmod_777", r"\bchmod\s+777\b", "medium", "Overly broad permissions."),
    DangerPattern("chown_recursive_root", r"\bchown\s+-R\s+root\b", "medium", "Bulk ownership changes can break environments."),
    DangerPattern("git_force_push", r"\bgit\s+push\s+--force\b", "medium", "Force-push can rewrite shared history."),
    DangerPattern("sudo_shell", r"\bsudo\s+(su|bash|sh)\b", "medium", "Privilege escalation command requires explicit justification."),
]


def find_dangerous_patterns(text: str) -> list[dict]:
    findings: list[dict] = []
    lines = text.splitlines()
    for line_no, line in enumerate(lines, start=1):
        for pattern in DANGER_PATTERNS:
            if re.search(pattern.regex, line, flags=re.IGNORECASE):
                findings.append(
                    {
                        "line": line_no,
                        "snippet": line.strip(),
                        "pattern": pattern.name,
                        "severity": pattern.severity,
                        "reason": pattern.reason,
                    }
                )
    return findings


def assess_risk(findings: list[dict]) -> str:
    if not findings:
        return "low"
    severities = {f["severity"] for f in findings}
    if "high" in severities:
        return "high"
    if "medium" in severities:
        return "medium"
    return "low"
