# code/refactor

Guides a disciplined, safe code refactoring process. Analyzes code smells, proposes a refactor plan, confirms with user, then executes step by step with behavior verification.

## Usage

```
/refactor <file>
/refactor src/auth/login.py
```

## Refactoring Techniques

- Extract Method / Extract Class
- Rename Variable / Method / Class
- Introduce Named Constant
- Remove Dead Code
- Decompose Conditional
- Replace Conditional with Polymorphism
- Introduce Parameter Object

## Safety

- Always confirms plan with user before executing
- Refactors one step at a time
- Warns if no tests exist
- Stops if tests fail after any step
- Never changes behavior, only structure

## Install

```bash
skill install code/refactor
```
