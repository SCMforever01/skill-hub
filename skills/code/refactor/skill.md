---
name: code-refactor
version: 1.0.0
trigger: /refactor
description: 系统性代码重构，先分析后执行，确保行为不变
tags: [refactor, code-quality, workflow]
type: atomic
---

# Code Refactor Skill

## Overview

Guide a disciplined, safe refactoring process. Always analyze first, confirm with user, then refactor step by step. The golden rule: **behavior must not change**. Every refactoring step must be verifiable.

## Steps

### Step 1: Read the Target File

```bash
cat <filename>
wc -l <filename>
```

Read the complete file. If it's part of a larger system, also read:
- Files that import/use this module
- Test files for this module
- Interface definitions

### Step 2: Identify Issues (Smell Detection)

Systematically identify code smells:

**Structural Issues**
- [ ] Long methods (>20 lines): each method should do one thing
- [ ] Large class (>200 lines): may have multiple responsibilities
- [ ] Long parameter list (>4 params): suggests need for parameter object
- [ ] Deep nesting (>3 levels): logic is hard to follow
- [ ] Dead code: unreachable branches, unused variables/functions

**Duplication**
- [ ] Duplicated code blocks: should be extracted to shared function
- [ ] Similar conditionals: may benefit from polymorphism or strategy pattern
- [ ] Copy-paste logic with slight variations

**Naming**
- [ ] Unclear variable names (`x`, `temp`, `data`, `result`)
- [ ] Misleading names (function named `get_user` that also modifies user)
- [ ] Inconsistent naming conventions within the file

**Complexity**
- [ ] Complex boolean expressions that could be named
- [ ] Magic numbers/strings without named constants
- [ ] Overly clever code that sacrifices readability
- [ ] Unnecessary abstraction (over-engineering)

**Coupling**
- [ ] Functions that do I/O mixed with pure logic (hard to test)
- [ ] Direct dependencies on concrete implementations (should use interfaces)
- [ ] God objects that know too much about other objects

### Step 3: Propose Refactor Plan

For each identified issue, propose a specific refactoring technique:

| # | Issue | Location | Technique | Estimated Effort |
|---|-------|----------|-----------|-----------------|
| 1 | Method `process_data()` is 80 lines | line 45 | Extract Method | 30 min |
| 2 | Duplicated validation in 3 places | lines 23, 67, 102 | Extract Method | 20 min |
| 3 | Magic number `86400` | line 78 | Introduce Named Constant | 5 min |
| 4 | `temp` variable name unclear | line 34 | Rename Variable | 5 min |

**Refactoring Techniques Reference:**
- **Extract Method**: move code block into its own named function
- **Rename Variable/Method/Class**: improve clarity
- **Extract Variable**: name a complex expression
- **Introduce Named Constant**: replace magic number/string
- **Extract Class**: split large class into focused classes
- **Move Method**: method belongs in a different class
- **Replace Conditional with Polymorphism**: use inheritance/strategy instead of switch
- **Introduce Parameter Object**: group related parameters into a class
- **Remove Dead Code**: delete unused code
- **Inline Function**: remove unnecessary wrapper function
- **Decompose Conditional**: extract complex conditions into named predicates

### Step 4: Confirm with User

Present the refactor plan and ask:
1. "Do you want to proceed with all items, or select specific ones?"
2. "Are there any items you'd like to skip?"
3. "Do you have tests in place, or should I add tests first?"

**If no tests exist for the refactored code**, strongly recommend adding tests first:
> "Warning: No tests found for this module. Refactoring without tests risks introducing regressions. Would you like me to add tests first, or proceed with caution?"

Do not proceed without user acknowledgment.

### Step 5: Refactor Step by Step

Execute one refactoring at a time. After each step:

1. Show the before/after diff clearly:
   ```
   BEFORE:
   <original code>

   AFTER:
   <refactored code>
   ```

2. Explain what changed and why behavior is preserved
3. Ask user to run tests if available: `pytest tests/test_module.py` or equivalent
4. Only proceed to the next step after confirmation

**Order of operations:**
- Start with renames (lowest risk)
- Then extract constants (low risk)
- Then extract methods/variables (medium risk)
- Leave structural changes (extract class, move method) for last (highest risk)

### Step 6: Verify No Behavior Change

After all refactoring steps:

**Run tests:**
```bash
# Python
pytest <test_file> -v

# JavaScript
npm test

# Go
go test ./...

# Java
mvn test
```

**Manual verification checklist:**
- [ ] All existing tests pass
- [ ] Public API is identical (same function signatures, same return types)
- [ ] Error conditions still produce the same errors
- [ ] Edge cases (null input, empty list, zero values) behave identically
- [ ] Performance is not degraded (for performance-sensitive code)

**If tests fail:**
- Do not commit
- Identify which refactoring step broke the tests
- Revert that step and investigate
- Report to user with specific details

### Step 7: Final Review

Read the refactored file and confirm:
- The code is cleaner and more readable
- No new bugs were introduced
- Comments are updated to reflect changes
- The file is ready for commit

Output a summary:
```
Refactoring complete:
- X methods extracted
- X variables renamed
- X constants introduced
- X lines removed (dead code)
- Net change: -X lines / +X lines
- All tests pass: yes/no
```

## Constraints

- NEVER change behavior — only change structure
- ALWAYS confirm the plan with user before executing
- ALWAYS refactor one step at a time
- STOP if tests fail after any step
- STOP if user has no tests and does not acknowledge the risk
- Do not refactor and add features in the same step
- Keep each refactoring commit separate from feature commits

## Error Handling

| Situation | Action |
|-----------|--------|
| No tests exist | Warn user, require acknowledgment before proceeding |
| Tests fail after step | Revert that step, report to user |
| File too large to read | Read in sections, note which sections were analyzed |
| Unclear behavior intent | Ask user before refactoring ambiguous code |
| Circular dependencies introduced | Revert, redesign the extraction |
