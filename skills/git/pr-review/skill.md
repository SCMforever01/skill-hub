---
name: git-pr-review
version: 1.0.0
trigger: /pr-review
description: 对 PR 进行系统性代码审查，输出结构化评审报告
tags: [git, code-review, pr, workflow]
type: atomic
---

# PR Review Skill

## Overview

Perform a thorough, structured pull request review. This skill systematically examines changed files for logic correctness, security issues, style consistency, and documentation quality. Output is a prioritized review report with Critical/Major/Minor severity levels.

## Prerequisites

- Must be run in a git repository
- PR branch should be checked out or diff accessible

## Steps

### Step 1: Gather PR Context

```bash
# If reviewing a GitHub PR, first get the PR description and metadata
gh pr view <PR_NUMBER>

# Get list of changed files
gh pr diff <PR_NUMBER> --name-only
# OR for local branch comparison:
git diff main...HEAD --name-only
```

Record:
- PR title and description
- Author and reviewers
- Target branch
- Number of files changed, lines added/removed

### Step 2: Read Changed Files

For each changed file:
```bash
git diff main...HEAD -- <filename>
# OR
gh pr diff <PR_NUMBER> -- <filename>
```

Also read the full file context for changed sections:
```bash
cat <filename>
```

Understanding context is critical — a change that looks fine in isolation may break surrounding code.

### Step 3: Check Logic Correctness

For each changed file, evaluate:
- Does the logic match the PR description's intent?
- Are there off-by-one errors, wrong operator precedence, or incorrect conditionals?
- Are edge cases handled (null/empty/zero/negative inputs)?
- Are loops correct (termination, index bounds)?
- Is concurrency handled correctly (race conditions, deadlocks)?
- Are state mutations correct and predictable?

### Step 4: Check Security

Scan for:
- **Injection**: SQL injection, NoSQL injection, command injection, LDAP injection
- **XSS**: Unescaped user input rendered in HTML
- **Authentication/Authorization**: Missing auth checks, privilege escalation paths
- **Sensitive data exposure**: Credentials, tokens, PII in logs or responses
- **Insecure deserialization**: Deserializing untrusted data
- **SSRF**: User-controlled URLs used in server-side requests
- **Path traversal**: User-controlled file paths
- **Cryptography**: Weak algorithms, hardcoded keys, predictable randomness
- **Dependency vulnerabilities**: New dependencies with known CVEs

### Step 5: Check Error Handling

- Are errors caught and handled appropriately?
- Are error messages informative but not leaking implementation details?
- Are resources (files, connections, locks) released in error paths?
- Are retries implemented where appropriate?
- Is there proper logging for debugging?

### Step 6: Check Code Style and Quality

- Consistency with existing codebase conventions
- Function/variable naming clarity
- Function length and single responsibility
- DRY violations (duplicated logic)
- Dead code or unused imports
- Missing or incorrect type annotations
- Test coverage for new functionality

### Step 7: Check Documentation

- Public APIs documented?
- Complex logic has explanatory comments?
- README or changelog updated if needed?
- Breaking changes documented?

### Step 8: Compile Review Report

Output a structured review report:

---

## PR Review Report

**PR**: #<number> - <title>  
**Author**: <author>  
**Reviewed**: <date>  
**Files changed**: <count> | **Lines**: +<added> -<removed>

### Summary

<2-3 sentence overall assessment>

### Critical Issues (must fix before merge)

> Issues that could cause security vulnerabilities, data loss, or production outages.

| # | File | Line | Issue | Suggestion |
|---|------|------|-------|------------|
| C1 | `auth/login.py` | 42 | SQL query built with string concatenation (SQL injection risk) | Use parameterized queries |

### Major Issues (should fix before merge)

> Logic errors, missing error handling, or significant quality problems.

| # | File | Line | Issue | Suggestion |
|---|------|------|-------|------------|
| M1 | `api/users.py` | 87 | No authentication check on admin endpoint | Add `@require_admin` decorator |

### Minor Issues (nice to fix)

> Style, naming, documentation, or minor improvements.

| # | File | Line | Issue | Suggestion |
|---|------|------|-------|------------|
| m1 | `utils/helpers.py` | 12 | Function name `do_stuff` is not descriptive | Rename to `normalize_phone_number` |

### Positive Feedback

- <what was done well>

### Verdict

- [ ] Approve
- [ ] Approve with minor suggestions
- [x] Request changes (Critical or Major issues found)
- [ ] Need more context

---

## Constraints

- Always read full file context, not just the diff
- Check both the changed code AND its callers/consumers
- Do not approve if any Critical issues are found
- Security issues are always at least Major severity
- Missing tests for new features are always at least Major severity
- Be specific: include file name and line number for every issue

## Error Handling

| Situation | Action |
|-----------|--------|
| Cannot access PR | Ask user for diff or file list |
| File too large to read fully | Read changed sections + surrounding context |
| Unclear intent | Note in report as "needs clarification" |
