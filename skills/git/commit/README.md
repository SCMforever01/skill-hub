# git/commit

Provides a disciplined, step-by-step git commit workflow with automatic message drafting.

## Usage

Type `/commit` in Claude Code to start the commit workflow.

## What it does

1. Checks git status for staged files
2. Reviews the staged diff thoroughly
3. Checks recent commit history for style consistency
4. Analyzes changes to determine type and scope
5. Drafts a Conventional Commits-compliant message (≤72 chars)
6. Confirms with user before committing
7. Executes the commit and verifies

## Safety

- Never runs `git add .` — you must stage files explicitly
- Stops if sensitive data is detected in the diff
- Stops if merge conflict markers are found
- Stops on any git error

## Install

```bash
skill install git/commit
```

## Example output

```
Committed: a1b2c3d feat(auth): add JWT refresh token rotation
Branch: feature/jwt-refresh
Files changed: 3
```
