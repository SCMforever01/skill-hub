---
name: docs-write-changelog
version: 1.0.0
trigger: /changelog
description: 根据 git log 自动生成符合 Keep a Changelog 规范的 CHANGELOG.md
tags: [docs, changelog, git, release]
type: atomic
---

# Write Changelog Skill

## Overview

Automatically generate a well-formatted CHANGELOG.md entry from git commit history. Follows the [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) format and [Semantic Versioning](https://semver.org/). Groups commits by category and writes clean, user-focused change descriptions.

## Steps

### Step 1: Find the Last Release Tag

```bash
# List recent tags
git tag --sort=-version:refname | head -10

# Find the latest tag
git describe --tags --abbrev=0
```

If no tags exist, use the first commit:
```bash
git rev-list --max-parents=0 HEAD
```

Record `LAST_TAG` for use in subsequent steps.

### Step 2: Get Commits Since Last Tag

```bash
# All commits since last tag, with hash, author, and message
git log ${LAST_TAG}..HEAD --oneline --no-merges

# For more detail on each commit:
git log ${LAST_TAG}..HEAD --pretty=format:"%H %s" --no-merges
```

If the user specified a range:
```bash
git log v1.2.0..v1.3.0 --oneline --no-merges
```

### Step 3: Get Changed Files for Context

```bash
git diff ${LAST_TAG}..HEAD --stat
```

This helps understand the scope and impact of changes.

### Step 4: Categorize Commits

Map each commit to a Keep a Changelog category:

| Category | When to use | Conventional Commits types |
|----------|-------------|---------------------------|
| **Added** | New features | `feat:` |
| **Changed** | Changes to existing functionality | `refactor:`, `perf:`, `style:` |
| **Deprecated** | Features that will be removed | `feat:` with deprecation note |
| **Removed** | Removed features | `feat:` with removal, `chore:` |
| **Fixed** | Bug fixes | `fix:` |
| **Security** | Security improvements/patches | `fix:` with security context, `feat:` with security |

For commits that don't follow conventional commits format, use context clues:
- "add X" → Added
- "fix X", "resolve X" → Fixed
- "update X", "improve X", "optimize X" → Changed
- "remove X", "delete X", "drop X" → Removed
- "security", "CVE", "vulnerability", "injection", "XSS" → Security

### Step 5: Filter and Deduplicate

Remove from changelog:
- Merge commits (`Merge branch ...`, `Merge pull request ...`)
- CI/CD-only changes (`ci:`, `build:` unless user-visible)
- Version bump commits
- Dependency updates (unless security-related or major version)
- Test-only changes (unless they add missing test coverage for a fixed bug)

Combine related commits:
- Multiple commits fixing the same bug → one entry
- Multiple commits implementing the same feature → one entry

### Step 6: Determine Version Number

If user specifies version: use that.

If not, suggest based on changes found:
- Has **breaking changes** (commits with `BREAKING CHANGE:` or `!` suffix)? → **MAJOR** bump
- Has new **features** (Added section is non-empty)? → **MINOR** bump
- Has only **fixes** and **patches**? → **PATCH** bump

Present recommendation: "Based on these changes, I recommend version X.Y.Z (MINOR bump due to new features). Is this correct?"

### Step 7: Write CHANGELOG.md

**Format:**

```markdown
# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [X.Y.Z] - YYYY-MM-DD

### Added
- New feature description that users care about (#PR or commit hash)
- Another new capability

### Changed
- Existing behavior that changed and how

### Fixed
- Bug that was fixed and what it affected (#issue)

### Security
- Security vulnerability patched (CVE-XXXX-XXXX if applicable)

## [Previous versions...]
```

**Writing style guidelines:**
- Write for users, not developers: "Users can now export reports as PDF" not "Add PDF export endpoint"
- Use present tense: "Add", "Fix", "Remove" (not "Added", "Fixed", "Removed" in the line)
- Be specific: "Fix crash when uploading files larger than 100MB" not "Fix upload bug"
- Include issue/PR references where relevant: `(#123)`
- Group related items when they form a coherent feature

**If CHANGELOG.md already exists:**
- Read the existing file
- Prepend the new version section after the `## [Unreleased]` section
- Preserve all existing content exactly

**If CHANGELOG.md does not exist:**
- Create it from scratch with the standard header
- Add the new version section

### Step 8: Preview and Confirm

Show the new changelog section to the user:
"Here's the changelog entry I'll write. Does this look correct?"

After confirmation, write to CHANGELOG.md.

### Step 9: Offer to Create Git Tag

```
Changelog written to CHANGELOG.md.

Would you like me to:
1. Stage and commit the changelog: git add CHANGELOG.md && git commit -m "docs: update CHANGELOG for v<version>"
2. Create a version tag: git tag -a v<version> -m "Release v<version>"
3. Both
4. Skip (I'll handle this manually)
```

## Constraints

- NEVER invent features — only document what's in the git log
- ALWAYS confirm version number with user before writing
- ALWAYS preserve existing CHANGELOG.md content
- Keep entries user-focused, not developer-focused
- Do not include internal/tooling changes unless they affect users

## Error Handling

| Situation | Action |
|-----------|--------|
| No commits since last tag | Inform user "No changes since v<tag>" |
| No tags exist | Use all commits from beginning, suggest starting with v0.1.0 |
| Malformed commit messages | Categorize by best guess, note uncertainty |
| CHANGELOG.md has non-standard format | Ask user whether to overwrite or append |
