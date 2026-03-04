# Skill Hub 快速上手指南

本指南帮助你在 5 分钟内安装、使用和创建 AI Agent Skills。

## 前置要求

- Node.js >= 18
- npm >= 8
- Python >= 3.10（仅 Forge MCP Server 需要）

## 1. 安装 CLI

```bash
# 克隆仓库
git clone https://github.com/SCMforever01/skill-hub.git
cd skill-hub

# 安装依赖
npm install

# 全局链接 CLI（可选，方便直接使用 skill 命令）
npm link --workspace=packages/cli
```

安装完成后验证：

```bash
skill --help
```

如果没有全局链接，可以用以下方式运行：

```bash
node packages/cli/bin/skill.js --help
```

## 2. 搜索和安装 Skill

```bash
# 搜索包含 "git" 的 skill
skill search git

# 安装 git/commit skill（安装到当前项目）
skill install git/commit

# 安装到全局（所有项目可用）
skill install git/commit --global

# 查看已安装的 skill
skill list
```

## 3. 运行 Skill

```bash
# 预览模式（不执行，只展示替换变量后的内容）
skill run git/commit --dry-run

# 带参数运行
skill run git/commit --param scope=feat --param message="add auth"

# 查看运行时的安全限制和变量替换结果
skill run code/review --dry-run
```

### 变量替换

Skill 中的 `{{变量}}` 会被自动替换：

| 变量 | 说明 | 示例值 |
|------|------|--------|
| `{{project.name}}` | 项目名称（来自 package.json） | `skill-hub` |
| `{{project.type}}` | 项目类型（自动检测） | `node` / `python` / `go` |
| `{{project.git_branch}}` | 当前 Git 分支 | `main` |
| `{{project.package_manager}}` | 包管理器 | `npm` / `pnpm` / `yarn` |
| `{{params.xxx}}` | 用户传入的参数 | `--param xxx=value` |
| `{{env.USER}}` | 安全环境变量 | `your-username` |

## 4. 在 Claude Code 中使用

安装 skill 后，直接在 Claude Code 对话中使用触发命令：

```
/commit          # 规范化提交
/review src/     # 代码审查
/pr-review 123   # PR 审查
/refactor src/   # 安全重构
/changelog       # 生成 changelog
/release         # 自动化发布（pipeline）
```

## 5. 运行 Pipeline

Pipeline 是按顺序执行多个 skill 的编排：

```bash
# 安装 release pipeline
skill install release/pipeline

# 预览 pipeline 执行步骤
skill run release/pipeline --dry-run

# pipeline 会自动安装缺失的依赖 skill
```

Pipeline 支持失败策略：`stop`（停止）、`ask`（询问）、`skip`（跳过）、`rollback`（回滚）。

## 6. 创建自己的 Skill

```bash
# 从模板创建
skill new my-category/my-skill -d "这个 skill 做什么" -t "tag1,tag2"

# 会在 skills/my-category/my-skill/ 下生成：
#   skill.md          — Skill 定义（Markdown + YAML frontmatter）
#   metadata.json     — 元数据（风险等级、安全策略、执行限制）
#   README.md         — 说明文档
```

### Skill 质量检查

```bash
# 评分（0-10 分，≥ 7 分通过）
skill evaluate skills/my-category/my-skill

# 详细审查报告
skill review skills/my-category/my-skill
```

### 发布 Skill

```bash
# 验证格式
skill publish skills/my-category/my-skill

# 自动创建 GitHub PR
skill publish skills/my-category/my-skill --submit
```

## 7. 使用 Forge MCP Server（可选）

Forge 提供 AI 驱动的 skill 生成和分析工具：

```bash
# 安装 Python 依赖
cd packages/forge
pip install -r requirements.txt

# 启动服务
python server.py
# 服务运行在 http://localhost:8091
# MCP 端点：http://localhost:8091/mcp
# 健康检查：http://localhost:8091/health
```

### MCP 工具列表

| 工具 | 功能 |
|------|------|
| `skill_generate` | 根据描述生成完整的 skill |
| `skill_extract` | 从对话记录中提取 skill 定义 |
| `skill_review` | AI 驱动的质量审查 |
| `skill_search` | 搜索 skill 仓库 |
| `skill_improve` | 根据反馈建议改进方案 |
| `skill_feedback` | 记录和统计执行反馈 |

### 启用 LLM 增强

默认使用启发式规则生成，设置 API Key 可启用 LLM 增强：

```bash
# OpenAI
export OPENAI_API_KEY="sk-..."

# 或 Anthropic
export ANTHROPIC_API_KEY="sk-ant-..."
```

## 8. 安全模型

每个 skill 有风险等级控制：

| 等级 | 行为 |
|------|------|
| `low` | 直接执行 |
| `medium` | 根据 `require_approval` 决定是否需要确认 |
| `high` | 始终需要确认 |
| `critical` | 禁止执行 |

内置危险命令拦截（`rm -rf /`、`mkfs`、`curl|bash` 等），metadata 中配置的 `dangerous_commands` 会触发警告。

## 9. 命名空间与多仓库

```bash
# 指定命名空间安装
skill install git/commit --namespace team-private

# 管理 registry
skill registry list
skill registry add company-internal https://github.com/company/skills --priority 2

# 使用 profile 批量安装
skill profile apply profiles/default.json
```

冲突解决支持三种模式：策略优先、优先级排序、交互确认。在 `~/.skillrc` 中配置：

```json
{
  "namespace_conflict_policy": "auto",
  "namespace_precedence": ["official", "team", "personal"]
}
```

## 10. 运行测试

```bash
# CLI 冒烟测试（20 个测试）
npm test

# Forge 单元测试（11 个测试）
cd packages/forge && python -m pytest tests/ -v
```

## 常见问题

**Q: `skill` 命令找不到？**
A: 确保执行了 `npm link --workspace=packages/cli`，或使用 `node packages/cli/bin/skill.js` 直接运行。

**Q: 安装的 skill 存在哪里？**
A: 项目级安装在 `当前目录/.claude/skills/`，全局安装在 `~/.claude/skills/`。

**Q: Pipeline 中某一步失败了怎么办？**
A: 取决于该步骤的失败策略。`stop` 会终止，`skip` 会跳过继续，`ask` 在非交互模式下自动继续。

**Q: Forge 服务启动失败？**
A: 检查 `pip install -r requirements.txt` 是否成功，确保 `mcp` 包已安装。端口 8091 被占用时可修改 `config.py` 中的 `port`。
