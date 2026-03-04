# Skill Platform Design Hardening (Supplement)

This supplement is based on the Feishu design "Skill 管理平台设计方案" and focuses on practical gaps found during implementation.

## Additional High-Value Skill Scenarios

1. **Incident response skill**
   - Trigger: `/incident-triage`
   - Value: standardize log collection, blast-radius assessment, rollback checklist.

2. **Migration safety skill**
   - Trigger: `/db-migration-check`
   - Value: enforce backup/rollback/data-validation before schema change.

3. **Security hotfix skill**
   - Trigger: `/security-hotfix`
   - Value: high-risk approval gating + mandatory verification path.

4. **Multi-repo release coordinator**
   - Trigger: `/release-multi-repo`
   - Value: sequence service releases with shared version/tag policy.

5. **Postmortem drafting skill**
   - Trigger: `/postmortem`
   - Value: consistent timeline, root-cause, and action-item format.

## Design Issues Identified and Improvements

### 1) Skill conflict resolution is under-specified
- **Issue**: user-installed vs built-in skill collisions are not deterministic.
- **Improvement**:
  - namespaced identity (`builtin.git.commit`, `user.git.commit`)
  - explicit precedence policy in config (team private > official > builtin)
  - runtime filtering to expose only the allowed set per execution.

### 2) Safety policy should be enforceable at runtime
- **Issue**: many constraints live only in text instructions.
- **Improvement**:
  - add risk tiers (`low`, `medium`, `high`)
  - require approval for high-risk skills (e.g., deploy, destructive git, production ops)
  - block execution when required verification steps are absent.

### 3) Autonomous loops need hard stop limits
- **Issue**: no system-level turn/time/token stop defaults.
- **Improvement**:
  - global defaults: max_steps, max_runtime_ms, max_retries
  - per-skill override with strict upper bounds.

### 4) Verification loop needs explicit evaluator role
- **Issue**: generation and validation may be mixed.
- **Improvement**:
  - split execution and evaluation paths
  - evaluator rules: required checks + pass/fail gate + remediation output.

### 5) Release quality gate needs objective metrics
- **Issue**: quality score is mentioned but acceptance criteria are not operationalized.
- **Improvement**:
  - maintain scenario datasets for each skill category
  - require threshold pass rate before publishing or promoting versions.

## Changes Implemented in This Repository

- Added missing CLI command modules so `skill` command routing is executable:
  - `search`, `install`, `list`, `update`, `new`, `publish`, `profile`, `registry`
- Added reusable command helpers for:
  - registry loading and resolution
  - lockfile update
  - profile ingestion
  - template loading.
- Added smoke test entrypoint script to validate core CLI behavior.
