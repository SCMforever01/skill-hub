---
name: code-review
version: 1.0.0
trigger: /review
description: 对目标文件进行全面代码审查，输出优先级排序的问题清单
tags: [code-review, quality, security]
type: atomic
---

# Code Review Skill

## Overview

Perform a comprehensive code review of specified files or directories. This skill systematically checks logic correctness, security vulnerabilities, error handling, performance, and maintainability. Output is a prioritized issue list that developers can act on immediately.

## Steps

### Step 1: Identify Review Targets

If the user provides files:
```
/review src/auth/login.py src/auth/middleware.py
```

If the user provides a directory:
```
/review src/auth/
```

If no target given, ask: "Which files or directory should I review?"

### Step 2: Read Target Files

Read each file completely:
```bash
cat <filename>
```

For large files (>500 lines), also check:
```bash
wc -l <filename>
```

Read related files for context:
- Import/require dependencies
- Test files for the module
- Interface/type definitions

### Step 3: Check Logic Correctness

Evaluate:
- **Control flow**: conditions, branches, loop termination
- **Data flow**: variable initialization before use, correct mutation
- **Edge cases**: null/undefined, empty collections, boundary values, negative numbers
- **Concurrency**: shared mutable state, lock ordering, async/await correctness
- **Type correctness**: implicit conversions, type mismatches
- **Algorithm correctness**: sorting, searching, aggregation logic

Common patterns to check:
```python
# Off-by-one in ranges
for i in range(len(arr)):  # Is arr[i] used? or arr[i+1]?

# Mutable default arguments (Python)
def func(items=[]):  # Bug: shared across calls

# Comparison vs assignment
if x = 5:  # Assignment in condition

# Integer overflow
total = count * price  # What if count is very large?
```

### Step 4: Check Security

Scan systematically for:

**Injection Attacks**
- SQL: string concatenation in queries → must use parameterized queries
- NoSQL: user input in MongoDB `$where` or similar
- Command injection: `os.system()`, `subprocess` with user input
- Template injection: user input rendered in template strings
- LDAP injection: user input in LDAP filters

**Cross-Site Scripting (XSS)**
- Unescaped user input in HTML output
- `innerHTML` assignments with user data
- Missing Content-Security-Policy headers

**Authentication & Authorization**
- Missing authentication checks on protected routes
- Broken object-level authorization (can user A access user B's data?)
- JWT verification: algorithm confusion, missing expiry check
- Session fixation vulnerabilities
- Insecure "remember me" implementations

**Sensitive Data**
- Hardcoded credentials, API keys, tokens in source code
- Sensitive data in log statements
- PII in error responses
- Unencrypted storage of sensitive data

**Cryptography**
- Weak algorithms: MD5, SHA1, DES, RC4 for security purposes
- Hardcoded encryption keys or IVs
- Using `random` instead of `secrets` for security tokens (Python)
- Missing salt in password hashing

**Other**
- SSRF: server making requests to user-controlled URLs
- Path traversal: `open(user_input)` without validation
- Insecure deserialization: `pickle.loads(user_data)`
- XXE: XML parsing with external entities enabled
- Open redirect: redirecting to user-supplied URLs

### Step 5: Check Error Handling

- Are exceptions caught at the right level?
- Are all error paths tested?
- Do error messages reveal internal implementation details?
- Are resources (files, DB connections, locks, threads) properly released in all paths?
  - Python: use `with` statements or `try/finally`
  - JavaScript: use `try/catch/finally` or `.finally()`
- Are errors logged with enough context for debugging?
- Are retries implemented for transient failures (network, DB)?

### Step 6: Check Performance

- N+1 query problems (database queries inside loops)
- Missing database indexes for frequently queried fields
- Inefficient algorithms (O(n²) where O(n log n) possible)
- Memory leaks (event listeners not removed, large objects retained)
- Blocking I/O in async contexts
- Missing caching for expensive repeated computations

### Step 7: Check Maintainability

- Functions doing too many things (>20 lines is a hint, >50 lines is a problem)
- Duplicated logic that should be extracted
- Magic numbers/strings without named constants
- Overly clever code that's hard to understand
- Missing or outdated comments on complex logic
- Poor variable/function naming
- Deep nesting (>3 levels suggests refactoring needed)

### Step 8: Output Issue List

Format the output as a prioritized list:

---

## Code Review: `<filename(s)>`

**Reviewed**: <date>  
**Lines reviewed**: <count>  
**Issues found**: <P1_count> critical, <P2_count> major, <P3_count> minor

---

### P1 - Critical (Fix Immediately)

These issues can cause security vulnerabilities, data loss, or production crashes.

**[P1-1] SQL Injection in `login()` function**
- **File**: `auth/login.py:42`
- **Issue**: User input concatenated directly into SQL query
- **Code**:
  ```python
  # Vulnerable
  query = f"SELECT * FROM users WHERE email='{email}'"
  ```
- **Fix**:
  ```python
  # Safe
  query = "SELECT * FROM users WHERE email=%s"
  cursor.execute(query, (email,))
  ```

---

### P2 - Major (Fix Before Release)

These issues affect correctness, reliability, or introduce significant technical debt.

**[P2-1] Missing null check causes NullPointerException**
- **File**: `utils/parser.py:87`
- **Issue**: `result.data` accessed without checking if `result` is None
- **Fix**: Add `if result is None: return []` before accessing `.data`

---

### P3 - Minor (Fix When Convenient)

Style, naming, or minor improvements.

**[P3-1] Magic number without explanation**
- **File**: `config/limits.py:12`
- **Issue**: `timeout = 300` — what is this 300? Seconds? Milliseconds?
- **Fix**: `REQUEST_TIMEOUT_SECONDS = 300  # 5 minute max for batch jobs`

---

### Summary

| Priority | Count | Categories |
|----------|-------|-----------|
| P1 Critical | X | security, data-integrity |
| P2 Major | X | error-handling, logic |
| P3 Minor | X | style, naming |

**Overall assessment**: <brief verdict>

---

## Constraints

- Read the complete file, not just excerpts
- Check imports and dependencies for context
- Every issue must include file path and line number
- Every P1 issue must include a concrete fix
- Do not report style issues as P1 or P2
- Security issues are always P1 or P2

## Error Handling

| Situation | Action |
|-----------|--------|
| File not found | Report and skip, continue with other files |
| File too large | Review in sections, note any skipped sections |
| Binary file | Skip and note |
| No issues found | Output positive confirmation with brief quality assessment |
