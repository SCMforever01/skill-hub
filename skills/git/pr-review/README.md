# git/pr-review

Performs a systematic, multi-dimensional PR review and outputs a structured report with Critical/Major/Minor severity levels.

## Usage

```
/pr-review <PR_NUMBER>
/pr-review --branch <branch-name>
```

## Review Dimensions

- **Logic Correctness**: edge cases, off-by-one errors, race conditions
- **Security**: SQL injection, XSS, auth checks, sensitive data exposure
- **Error Handling**: resource cleanup, error messages, retry logic
- **Code Quality**: naming, DRY violations, function length, dead code
- **Documentation**: API docs, complex logic comments, changelog

## Output Format

Structured report with:
- Summary assessment
- Critical Issues table (must fix)
- Major Issues table (should fix)
- Minor Issues table (nice to fix)
- Positive feedback
- Merge verdict

## Install

```bash
skill install git/pr-review
```
