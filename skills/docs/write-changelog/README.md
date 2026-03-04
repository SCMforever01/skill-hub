# docs/write-changelog

Automatically generates a CHANGELOG.md entry from git commit history following [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) format.

## Usage

```
/changelog
/changelog --version 1.2.0
/changelog v1.1.0..v1.2.0
```

## What it does

1. Finds last release tag
2. Collects all commits since that tag
3. Categorizes: Added / Changed / Deprecated / Removed / Fixed / Security
4. Suggests appropriate semver bump (MAJOR/MINOR/PATCH)
5. Writes user-focused changelog entries
6. Appends to existing CHANGELOG.md or creates new one
7. Offers to commit and tag

## Output Format

Follows [Keep a Changelog](https://keepachangelog.com/en/1.0.0/) standard:
- `## [X.Y.Z] - YYYY-MM-DD`
- Sections: Added, Changed, Deprecated, Removed, Fixed, Security

## Install

```bash
skill install docs/write-changelog
```
