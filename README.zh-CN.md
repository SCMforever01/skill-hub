# skill-hub

可复用 AI Agent Skills 管理平台。Skills 是结构化的提示词工作流（Markdown + YAML frontmatter），让 Claude 在常见工程任务中的行为**一致**、**安全**、**可预测**。

> **English version**: [README.md](./README.md)

## 什么是 Skill？

Skill 是一个带有 YAML frontmatter 的 Markdown 文件，定义了：

- **触发命令**（如 `/commit`）
- 分步执行指令
- 约束条件（Claude 绝对不能做的事）
- 错误处理（出问题时的应对方案）
- 输出格式

Skill 分为两种类型：

| 类型 | 说明 | 示例 |
|------|------|------|
| `atomic` | 单一用途、自包含的 skill | `git/commit`、`code/review` |
| `pipeline` | 按顺序编排多个 skill | `release/pipeline` |

## 内置 Skills

| Skill | 触发命令 | 类型 | 风险 | 说明 |
|-------|---------|------|------|------|
| `git/commit` | `/commit` | atomic | low | 规范化 git 提交，遵循 conventional commits |
| `git/pr-review` | `/pr-review` | atomic | low | 系统性 PR 审查，按 Critical/Major/Minor 分级 |
| `code/review` | `/review` | atomic | low | 全面代码审查，按 P1/P2/P3 优先级排序 |
| `code/refactor` | `/refactor` | atomic | medium | 安全重构：分析 → 计划 → 确认 → 执行 |
| `docs/write-changelog` | `/changelog` | atomic | low | 从 git 历史自动生成 Keep a Changelog 格式日志 |
| `release/pipeline` | `/release` | pipeline | medium | 自动化发布：审查 → 生成日志 → 提交 |

## 快速开始

### 安装 CLI

```bash
# 克隆仓库
git clone https://github.com/SCMforever01/skill-hub.git
cd skill-hub

# 安装依赖并链接 CLI
npm install
npm link --workspace=packages/cli

# 验证
skill --help
```

### 安装和使用 Skill

```bash
# 从 registry 安装
skill install git/commit

# 从 URL 安装
skill install https://raw.githubusercontent.com/.../skill.md

# 批量安装（从 profile）
skill profile apply profiles/default.json

# 搜索
skill search security

# 预览运行（dry-run）
skill run git/commit --dry-run

# 运行 pipeline
skill run release/pipeline --dry-run
```

### 在 Claude Code 中使用

安装 skill 后，在 Claude Code 对话中直接使用触发命令：

```
/commit
/review src/auth/login.py
/pr-review 123
/refactor src/utils/helpers.py
/changelog
/release
```

## CLI 命令

| 命令 | 说明 |
|------|------|
| `skill search <query>` | 按名称、标签、描述搜索 skill |
| `skill install <skill>` | 安装 skill（支持名称、触发词、URL） |
| `skill uninstall <skill>` | 卸载已安装的 skill |
| `skill list` | 列出已安装的 skill（`--global` / `--project`） |
| `skill info <skill>` | 查看 skill 详细信息 |
| `skill update [skill]` | 更新到最新版本 |
| `skill run <skill>` | 执行 skill（`--dry-run`、`--param key=value`） |
| `skill new <name>` | 从模板创建新 skill |
| `skill publish <dir>` | 验证并发布 skill（`--submit` 创建 GitHub PR） |
| `skill review <dir>` | 质量审查，输出问题报告 |
| `skill evaluate <dir>` | 质量评分（0-10 分，≥7 通过） |
| `skill profile apply <file>` | 从 profile 批量安装 |
| `skill registry list\|add\|remove` | 管理 skill 仓库源 |

### 高级安装选项

```bash
# 指定命名空间
skill install git/commit --namespace team-private

# 全局安装（所有项目可用）
skill install git/commit --global

# 指定 registry
skill install git/commit --registry company-internal

# 从 URL 安装
skill install https://raw.githubusercontent.com/org/repo/main/skills/deploy/skill.md
```

### 运行 Skill

```bash
# 预览模式（显示变量替换后的内容，不执行）
skill run git/commit --dry-run

# 带参数运行
skill run git/commit --param scope=feat --param message="add auth"

# 运行 pipeline（自动安装缺失的依赖）
skill run release/pipeline --dry-run
```

变量替换支持 `{{project.name}}`、`{{project.type}}`、`{{project.package_manager}}`、`{{params.xxx}}`、`{{env.USER}}` 等。

## 项目结构

```
skill-hub/
├── skills/                    # Skill 定义
│   ├── git/commit/            #   skill.md + metadata.json + test-scenarios.yml
│   ├── git/pr-review/
│   ├── code/review/
│   ├── code/refactor/
│   ├── docs/write-changelog/
│   └── release/pipeline/      #   Pipeline skill（编排多个 skill）
├── packages/
│   ├── cli/                   # @skill-hub/cli — Node.js ESM
│   │   ├── bin/skill.js       #   CLI 入口
│   │   └── src/
│   │       ├── index.js       #   命令注册（14 个命令）
│   │       ├── config.js      #   Registry 配置、~/.skillrc
│   │       ├── safety.js      #   运行时安全检查
│   │       ├── substitute.js  #   变量替换 + 项目类型检测
│   │       ├── pipeline.js    #   Pipeline 解析和执行引擎
│   │       └── commands/      #   各命令实现
│   └── forge/                 # skill-forge MCP Server — Python FastAPI
│       ├── server.py          #   FastAPI + MCP 入口（端口 8091）
│       ├── llm_client.py      #   LLM 集成（OpenAI/Anthropic）
│       ├── tools/             #   MCP 工具
│       │   ├── skill_generate.py    # 从描述生成 skill
│       │   ├── skill_extract.py     # 从对话中提取 skill
│       │   ├── skill_review.py      # AI 驱动的质量审查
│       │   ├── skill_search.py      # 搜索 skill
│       │   ├── skill_improve.py     # 改进建议
│       │   └── skill_feedback.py    # 执行反馈收集
│       └── evaluator/         #   质量评分和安全检查
├── templates/                 # `skill new` 使用的模板
├── profiles/                  # 预定义的 skill 组合
├── registry.json              # Skill 索引（schema v2）
├── .mcp.json                  # Claude Code 的 MCP 服务配置
└── test/                      # 冒烟测试（20 个）
```

## 安全模型

每个 skill 的 `metadata.json` 包含安全控制：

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

**两层安全扫描：**
- **内置黑名单**（`rm -rf /`、`mkfs`、fork bomb 等）→ **阻止执行**
- **metadata 配置的命令** → **警告但允许**

**风险等级：**
- `low` — 直接执行
- `medium` — 根据 `require_approval` 决定
- `high` — 始终需要确认
- `critical` — 禁止执行

## Pipeline

Pipeline skill 按顺序编排多个 atomic skill：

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

**失败策略：** `stop`（停止）、`ask`（询问/非交互时继续）、`skip`（跳过）、`rollback`（回滚）

执行 pipeline 时自动安装缺失的依赖 skill。

## 命名空间冲突解决

从多个 registry 安装 skill 时可能出现同名冲突，三种解决方式：

1. **策略优先** — `~/.skillrc` → `namespace_conflict_policy: auto`
2. **优先级排序** — `namespace_precedence: ["official", "team", "personal"]`
3. **交互确认** — 没有匹配的策略时提示用户

配置示例（`~/.skillrc`）：

```json
{
  "namespace_conflict_policy": "auto",
  "namespace_precedence": ["official", "team", "personal"],
  "registries": [
    { "name": "official", "url": "https://github.com/SCMforever01/skill-hub", "priority": 1 },
    { "name": "team", "url": "https://github.com/company/skills", "priority": 2 }
  ]
}
```

## Forge MCP Server

skill-forge 通过 MCP 协议提供 AI 驱动的工具：

| 工具 | 功能 |
|------|------|
| `skill_generate` | 从自然语言描述生成完整 skill |
| `skill_extract` | 从对话记录中提取 skill 定义 |
| `skill_review` | AI 驱动的质量审查 |
| `skill_search` | 搜索 skill 仓库 |
| `skill_improve` | 根据反馈建议改进 |
| `skill_feedback` | 记录执行反馈和查看统计 |

```bash
# 启动服务
cd packages/forge
pip install -r requirements.txt
python server.py
# MCP 端点：http://localhost:8091/mcp
```

LLM 集成是可选的 — 不配置 API Key 时使用启发式规则。设置 `OPENAI_API_KEY` 或 `ANTHROPIC_API_KEY` 环境变量启用 LLM 增强生成。

## 创建新 Skill

```bash
skill new my-category/my-skill
```

在 `skills/my-category/my-skill/` 下生成 `skill.md`、`metadata.json` 和 `README.md`。

### 质量检查清单

- [ ] 触发命令唯一且易记
- [ ] 步骤具体可执行（无模糊用语）
- [ ] Constraints 明确定义禁止行为
- [ ] Error Handling 覆盖所有失败场景
- [ ] 定义了输出格式
- [ ] `metadata.json` 包含 `risk_level` 和 `safety_policy`
- [ ] `test-scenarios.yml` 至少 3 个测试场景
- [ ] `skill evaluate` 评分 ≥ 7.0

```bash
# 质量评分
skill evaluate skills/my-category/my-skill

# 详细审查
skill review skills/my-category/my-skill
```

## 贡献指南

1. Fork 仓库
2. 创建 skill：`skill new category/name`
3. 在 Claude Code 中测试
4. 质量检查：`skill evaluate` + `skill review`
5. 提交 PR：`skill publish skills/category/name --submit`

## 测试

```bash
# CLI 冒烟测试（20 个测试）
npm test

# Forge 单元测试（11 个测试）
cd packages/forge && python -m pytest tests/ -v
```

## 文档

| 文档 | 说明 |
|------|------|
| [快速上手指南](docs/getting-started.md) | 中文，面向首次使用者 |
| [CLI 使用说明](packages/cli/README.md) | CLI 完整命令和功能说明 |
| [Forge 使用说明](packages/forge/README.md) | MCP Server 工具和配置说明 |
| [设计加固分析](docs/skill-design-hardening.md) | 设计缺陷分析和改进方案 |

## License

MIT
