# skill-hub

> **中文文档**: [README.zh-CN.md](./README.zh-CN.md)

A monorepo for managing reusable AI agent skills. Skills are structured prompt workflows (Markdown + YAML frontmatter) that make Claude's behavior for common engineering tasks **consistent**, **safe**, and **predictable**.

## What is a Skill?

A skill is a Markdown file with YAML frontmatter that defines:

- A **trigger** command (e.g., `/commit`)
- Step-by-step instructions for Claude to follow
- Constraints (what Claude must never do)
- Error handling (what to do when things go wrong)
- Output format (what the user should see)

Skills come in two types:

| Type | Description | Example |
|------|-------------|---------|
| `atomic` | Single-purpose, self-contained skill | `git/commit`, `code/review` |
| `pipeline` | Orchestrates multiple skills in sequence | `release/pipeline` |

## Available Skills

| Skill | Trigger | Type | Risk | Description |
|-------|---------|------|------|-------------|
| `git/commit` | `/commit` | atomic | low | Disciplined git commit workflow with conventional commit messages |
| `git/pr-review` | `/pr-review` | atomic | low | Systematic PR review with Critical/Major/Minor severity levels |
| `code/review` | `/review` | atomic | low | Comprehensive code review with P1/P2/P3 issue prioritization |
| `code/refactor` | `/refactor` | atomic | medium | Safe refactoring: analyze → plan → confirm → execute |
| `docs/write-changelog` | `/changelog` | atomic | low | Auto-generate Keep a Changelog entries from git history |
| `release/pipeline` | `/release` | pipeline | medium | Automated release: review → changelog → commit |

## Quick Start

### Install the CLI

```bash
npm install -g @skill-hub/cli
```

### Install and use skills

```bash
# Install a skill from registry
skill install git/commit

# Install from URL
skill install https://raw.githubusercontent.com/.../skill.md

# Install a curated profile (multiple skills at once)
skill profile apply profiles/default.json

# Search for skills
skill search security

# Run a skill (dry-run mode)
skill run git/commit --dry-run

# Run a pipeline
skill run release/pipeline --dry-run
```

### Use in Claude Code

Once installed, use trigger commands in your Claude Code conversation:

```
/commit
/review src/auth/login.py
/pr-review 123
/refactor src/utils/helpers.py
/changelog
/release
```

## CLI Commands

| Command | Description |
|---------|-------------|
| `skill search <query>` | Search skills by name, tag, or description |
| `skill install <skill>` | Install a skill (supports names, triggers, and URLs) |
| `skill uninstall <skill>` | Remove an installed skill |
| `skill list` | List installed skills (`--global` / `--project`) |
| `skill info <skill>` | Show detailed skill metadata |
| `skill update <skill>` | Update to latest version |
| `skill run <skill>` | Execute a skill with context substitution (`--dry-run`, `--param key=value`) |
| `skill new <name>` | Create a new skill from template |
| `skill publish <dir>` | Validate and optionally submit a skill PR (`--submit`) |
| `skill review <dir>` | Run quality review with scoring |
| `skill evaluate <dir>` | Evaluate skill quality (score 0-10, pass/fail) |
| `skill profile apply <file>` | Install multiple skills from a profile |
| `skill registry list\|add\|remove` | Manage skill registries |

### Advanced Install Options

```bash
# Install with namespace override
skill install git/commit --namespace team-private

# Install globally (available in all projects)
skill install git/commit --global

# Install from a specific registry
skill install git/commit --registry company-internal

# Install from URL (GitHub raw, etc.)
skill install https://raw.githubusercontent.com/org/repo/main/skills/deploy/skill.md
```

### Running Skills

```bash
# Dry-run: shows substituted content without executing
skill run git/commit --dry-run

# With parameters
skill run git/commit --param scope=feat --param message="add auth"

# Run a pipeline (auto-installs dependencies)
skill run release/pipeline --dry-run
```

Variable substitution supports `{{project.name}}`, `{{project.type}}`, `{{params.xxx}}`, `{{env.USER}}`, etc.

## Architecture

```
skill-hub/
├── skills/                    # Skill definitions
│   ├── git/commit/            #   skill.md + metadata.json + test-scenarios.yml
│   ├── git/pr-review/
│   ├── code/review/
│   ├── code/refactor/
│   ├── docs/write-changelog/
│   └── release/pipeline/      #   Pipeline skill (orchestrates other skills)
├── packages/
│   ├── cli/                   # @skill-hub/cli — Node.js ESM
│   │   ├── bin/skill.js       #   CLI entry point
│   │   └── src/
│   │       ├── index.js       #   Command registration (14 commands)
│   │       ├── config.js      #   Registry config, ~/.skillrc
│   │       ├── safety.js      #   Runtime safety enforcement
│   │       ├── substitute.js  #   Variable substitution + project detection
│   │       ├── pipeline.js    #   Pipeline parser and executor
│   │       └── commands/      #   Individual command implementations
│   └── forge/                 # skill-forge MCP Server — Python FastAPI
│       ├── server.py          #   FastAPI + MCP entry (port 8091)
│       ├── llm_client.py      #   LLM integration (OpenAI/Anthropic)
│       ├── tools/             #   MCP tools
│       │   ├── skill_generate.py    # Generate skill from description
│       │   ├── skill_extract.py     # Extract skill from conversation
│       │   ├── skill_review.py      # AI-powered skill review
│       │   ├── skill_search.py      # Search skills by criteria
│       │   ├── skill_improve.py     # Suggest skill improvements
│       │   └── skill_feedback.py    # Collect execution feedback
│       └── evaluator/         #   Quality scoring and safety checking
├── templates/                 # Templates for `skill new`
├── profiles/                  # Curated skill profiles
├── registry.json              # Skill registry index (schema v2)
├── .mcp.json                  # MCP server config for Claude Code
└── test/                      # Smoke tests (20 tests)
```

## Safety Model

Every skill has a `metadata.json` with safety controls:

```json
{
  "risk_level": "low | medium | high | critical",
  "safety_policy": {
    "require_approval": false,
    "dangerous_commands": ["git push --force"],
    "required_verifications": ["tests_pass"]
  },
  "execution_limits": {
    "max_steps": 20,
    "max_runtime_ms": 120000,
    "max_retries": 1
  }
}
```

**Two-tier safety scanning:**
- **Built-in blocklist** (rm -rf /, mkfs, fork bombs, etc.) → **blocks execution**
- **Metadata-configured commands** → **warns but allows**

**Risk levels:**
- `low` — No approval needed
- `medium` — Approval if `require_approval` is set
- `high` — Always requires approval
- `critical` — Execution blocked entirely

## Pipeline Skills

Pipeline skills orchestrate multiple atomic skills in sequence:

```markdown
---
name: release-pipeline
type: pipeline
trigger: /release
---

## Pipeline Steps

1. **code/review**           失败策略：询问用户是否继续
2. **docs/write-changelog**  失败策略：立即停止
3. **git/commit**            失败策略：立即停止
```

**Failure strategies:** `stop` (halt pipeline), `ask` (continue in non-interactive), `skip`, `rollback`

Dependencies are auto-installed when running a pipeline.

## Namespace Conflict Resolution

When installing skills from multiple registries, namespace conflicts are resolved by:

1. **Policy-based** (`~/.skillrc` → `namespace_conflict_policy: auto`)
2. **Precedence-based** (`namespace_precedence: ["official", "team", "personal"]`)
3. **Interactive** (prompt user when no policy matches)

## Forge MCP Server

The skill-forge server provides AI-powered tools via MCP:

| Tool | Description |
|------|-------------|
| `skill_generate` | Generate a complete skill from a description |
| `skill_extract` | Extract a skill definition from a conversation |
| `skill_review` | AI-powered quality review |
| `skill_search` | Search skills by criteria |
| `skill_improve` | Suggest improvements for an existing skill |
| `skill_feedback` | Record execution feedback and view stats |

```bash
# Start the forge server
cd packages/forge && python server.py
# Available at http://localhost:8091/mcp
```

LLM integration is optional — tools work with heuristic fallback when no API key is configured. Set `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` for enhanced generation.

## Creating a New Skill

```bash
skill new my-category/my-skill
```

This creates a skill directory with `skill.md`, `metadata.json`, and `README.md` from templates.

### Quality Checklist

- [ ] Trigger command is unique and memorable
- [ ] Steps are specific and actionable (no vague language)
- [ ] Constraints section defines what the skill must NEVER do
- [ ] Error handling covers all failure modes
- [ ] Output format is defined
- [ ] `metadata.json` has `risk_level` and `safety_policy`
- [ ] `test-scenarios.yml` exists with at least 3 scenarios
- [ ] `skill evaluate` score is >= 7.0

```bash
# Run quality evaluation
skill evaluate skills/my-category/my-skill

# Run quality review
skill review skills/my-category/my-skill
```

## Contributing

1. Fork the repository
2. Create your skill: `skill new category/name`
3. Test it in Claude Code
4. Run quality checks: `skill evaluate` and `skill review`
5. Submit a PR: `skill publish skills/category/name --submit`

## Testing

```bash
# Run CLI smoke tests (20 tests)
npm test

# Run forge unit tests
cd packages/forge && pytest tests/
```

## Design Hardening Notes

For detailed analysis of skill usage scenarios, conflict-resolution policy improvements, and runtime safety hardening recommendations, see:

- `docs/skill-design-hardening.md`
- Feishu design doc sections 八 (Design Issues) and 九 (Action Plan)

## License

MIT
