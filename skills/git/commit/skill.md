---
name: git-commit
version: 1.0.0
trigger: /commit
description: 规范化 git 提交流程，确保每次提交都有清晰、有意义的提交信息
tags: [git, workflow]
type: atomic
---

# Git Commit Skill

## Overview

This skill guides you through a disciplined git commit process. It ensures you review changes thoroughly before committing and produce high-quality commit messages following conventional commit standards.

## Steps

### Step 1: Check Working Tree Status

```bash
git status
```

- Review which files are staged, unstaged, or untracked
- If nothing is staged, STOP and inform user: "No staged changes found. Use `git add <files>` to stage changes first."
- **NEVER run `git add .`** — user must explicitly stage files

### Step 2: Review Staged Diff

```bash
git diff --staged
```

- Read every changed line carefully
- Identify: what changed, why it likely changed, potential side effects
- Note any sensitive data (credentials, tokens, keys) — if found, STOP and warn the user

### Step 3: Check Recent Commit History

```bash
git log --oneline -5
```

- Review the last 5 commits to understand the project's commit style
- Match the tone, tense, and format used by the project

### Step 4: Analyze Changes

Based on the diff, determine:
- **Type**: feat | fix | docs | style | refactor | test | chore | perf | ci | build
- **Scope**: which module/component is affected (optional)
- **Breaking change**: does this break any existing API or behavior?
- **Summary**: one-line description of what changed and why

### Step 5: Draft Commit Message

Follow Conventional Commits format:
```
<type>(<scope>): <subject>

[optional body]

[optional footer(s)]
```

Rules:
- Subject line MUST be ≤72 characters
- Subject line: imperative mood, no period at end, no capitalization after type
- Body: explain WHY, not what (the diff shows what)
- Footer: reference issues (`Closes #123`), breaking changes (`BREAKING CHANGE: ...`)

Example:
```
feat(auth): add JWT refresh token rotation

Prevents token reuse attacks by invalidating old refresh tokens
on each use. Tokens now expire after 7 days of inactivity.

Closes #456
```

### Step 6: Confirm with User

Present the drafted commit message and ask:
- "Does this commit message accurately describe the changes?"
- If user says no, ask what to change and revise

### Step 7: Execute Commit

```bash
git commit -m "$(cat <<'COMMITMSG'
<type>(<scope>): <subject>

<body if needed>

<footer if needed>
COMMITMSG
)"
```

Or for simple single-line commits:
```bash
git commit -m "<type>(<scope>): <subject>"
```

### Step 8: Verify

```bash
git log --oneline -1
```

Confirm the commit was created successfully.

## Constraints

- **NEVER** run `git add .` or `git add -A` — user must stage files explicitly
- Commit message subject line MUST be ≤72 characters
- STOP immediately if sensitive data (passwords, API keys, tokens) is found in diff
- STOP on any git command failure — do not attempt to recover silently
- Do not commit merge conflicts markers (`<<<`, `===`, `>>>`)
- Do not commit TODO/FIXME unless user confirms intentionally

## Error Handling

| Error | Action |
|-------|--------|
| `nothing to commit` | Inform user, stop |
| `not a git repository` | Inform user, stop |
| Merge conflict markers in diff | Warn user, stop |
| Sensitive data detected | Warn user strongly, stop |
| git commit fails | Show error, stop |

## Output Format

After successful commit, output:
```
Committed: <hash> <message>
Branch: <branch-name>
Files changed: <count>
```
