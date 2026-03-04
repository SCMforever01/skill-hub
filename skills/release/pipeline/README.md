# release/pipeline

Automated release pipeline that orchestrates multiple skills in sequence.

## Usage

```bash
skill install release/pipeline
/release
```

## Pipeline Steps

1. **code/review** — Review code quality (ask to continue on failure)
2. **docs/write-changelog** — Generate CHANGELOG.md (stop on failure)
3. **git/commit** — Commit all changes (stop on failure)

## Install

```bash
skill install release/pipeline
```
