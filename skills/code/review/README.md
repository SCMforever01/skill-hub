# code/review

Performs comprehensive code review with security, logic, error handling, and performance checks. Outputs a prioritized P1/P2/P3 issue list.

## Usage

```
/review <file-or-directory>
/review src/auth/login.py
/review src/api/
```

## Review Coverage

- **Logic**: control flow, edge cases, concurrency, type correctness
- **Security**: injection (SQL/XSS/command), auth/authz, crypto, SSRF, path traversal
- **Error Handling**: exception handling, resource cleanup, error messages
- **Performance**: N+1 queries, missing indexes, memory leaks, blocking I/O
- **Maintainability**: naming, DRY, function length, magic numbers

## Output

Prioritized issue list:
- **P1 Critical**: security vulnerabilities, data loss risks, crashes
- **P2 Major**: logic errors, missing error handling, reliability issues
- **P3 Minor**: style, naming, minor improvements

Each issue includes file path, line number, vulnerable code, and a concrete fix.

## Install

```bash
skill install code/review
```
