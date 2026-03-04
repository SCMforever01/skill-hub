# @skill-hub/cli

Skill 管理命令行工具 — 安装、搜索、运行、发布 AI Agent Skills。

## 安装

```bash
# 在 skill-hub 仓库根目录
npm install
npm link --workspace=packages/cli

# 验证
skill --help
```

## 命令一览

| 命令 | 说明 |
|------|------|
| `skill search <query>` | 按名称、触发词、标签搜索 skill |
| `skill install <skill>` | 安装 skill（支持名称、URL） |
| `skill uninstall <skill>` | 卸载已安装的 skill |
| `skill list` | 列出已安装的 skill |
| `skill info <skill>` | 查看 skill 详细信息 |
| `skill update [skill]` | 更新已安装的 skill |
| `skill run <skill>` | 执行 skill（支持 `--dry-run`） |
| `skill new <name>` | 从模板创建新 skill |
| `skill publish <dir>` | 验证并发布 skill（`--submit` 创建 PR） |
| `skill review <dir>` | 质量审查，输出问题报告 |
| `skill evaluate <dir>` | 质量评分（0-10 分，≥7 通过） |
| `skill profile apply <file>` | 从 profile 批量安装 |
| `skill registry list\|add\|remove` | 管理 skill 仓库源 |

## 核心功能

### 安装

```bash
# 从 registry 安装
skill install git/commit

# 从 URL 安装
skill install https://raw.githubusercontent.com/.../skill.md

# 全局安装
skill install git/commit --global

# 指定命名空间
skill install git/commit --namespace team-private

# 指定 registry
skill install git/commit --registry company-internal
```

安装时会自动解析依赖（`metadata.json` 中的 `dependencies` 字段），缺失的依赖会一并安装。

### 运行

```bash
# 预览模式
skill run git/commit --dry-run

# 带参数
skill run git/commit --param scope=feat --param message="add auth"

# 运行 pipeline
skill run release/pipeline --dry-run
```

变量替换引擎支持：
- `{{project.name}}` / `{{project.type}}` / `{{project.git_branch}}` — 项目上下文
- `{{project.package_manager}}` — 自动检测的包管理器
- `{{params.xxx}}` — 用户传入的参数
- `{{env.USER}}` / `{{env.HOME}}` 等 — 安全的环境变量白名单

### 安全扫描

运行 skill 前会自动执行两层安全检查：

1. **内置黑名单**：`rm -rf /`、`mkfs`、`curl|bash`、fork bomb 等 → **阻止执行**
2. **metadata 配置的命令**：`dangerous_commands` 字段 → **警告但允许**

风险等级控制：
- `low` — 直接执行
- `medium` — 根据 `require_approval` 判断
- `high` — 必须确认
- `critical` — 禁止执行

### Pipeline 执行

Pipeline skill 编排多个 atomic skill 按顺序执行：

```markdown
## Pipeline Steps

1. **code/review**           失败策略：询问用户是否继续
2. **docs/write-changelog**  失败策略：立即停止
3. **git/commit**            失败策略：立即停止
```

失败策略：`stop`、`ask`、`skip`、`rollback`

Pipeline 执行时自动安装缺失的步骤 skill。

### 命名空间冲突解决

当不同 registry 的 skill 同名时，三种解决方式：

1. **策略**：`~/.skillrc` → `namespace_conflict_policy: auto`
2. **优先级**：`namespace_precedence: ["official", "team", "personal"]`
3. **交互**：提示用户确认覆盖

### 创建和发布

```bash
# 创建
skill new my-category/my-skill -d "描述" -t "tag1,tag2"

# 质量检查
skill evaluate skills/my-category/my-skill
skill review skills/my-category/my-skill

# 发布
skill publish skills/my-category/my-skill --submit
```

## 存储位置

| 范围 | 路径 |
|------|------|
| 项目级 | `<项目根目录>/.claude/skills/` |
| 全局 | `~/.claude/skills/` |
| Lock 文件 | 同目录下的 `skill.lock` |
| 配置 | `~/.skillrc` |

## 技术栈

- Node.js ESM (>= 18)
- [Commander.js](https://github.com/tj/commander.js) — CLI 框架
- [Chalk](https://github.com/chalk/chalk) — 终端颜色
- [Ora](https://github.com/sindresorhus/ora) — 加载动画

## 测试

```bash
# 在仓库根目录运行冒烟测试（20 个测试）
npm test
```
