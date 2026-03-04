# Skill Forge MCP Server

AI 驱动的 Skill 生成、分析和质量评估服务，通过 MCP（Model Context Protocol）协议对外提供工具。

## 快速开始

```bash
cd packages/forge

# 安装依赖
pip install -r requirements.txt

# 启动服务
python server.py
```

服务默认运行在 `http://localhost:8091`：
- MCP 端点：`http://localhost:8091/mcp`（SSE 协议）
- 健康检查：`http://localhost:8091/health`

## MCP 工具

### skill_generate

根据自然语言描述生成完整的 skill 文件。

```
输入：description, name(可选), trigger(可选), tags(可选), constraints(可选), error_cases(可选)
输出：{ ok, name, trigger, tags, skill_md, source }
```

- 有 LLM API Key 时使用 LLM 生成
- 无 API Key 时使用启发式模板生成
- 生成的 skill 包含完整的 frontmatter、Steps、Constraints、Error Handling 和 Output Format

### skill_extract

从对话记录/操作日志中提取可复用的 skill 定义。

```
输入：transcript, skill_name(可选)
输出：{ ok, name, skill_md, patterns, extracted_steps, source }
```

自动识别：
- 重复的命令模式
- 工具调用频率
- 纠正性语句（constraints 候选）

### skill_review

对 skill 文件进行结构化质量审查。

```
输入：skill_path (skill.md 文件路径)
输出：{ ok, score, breakdown, risk_level, issues, suggestions }
```

评分维度（满分 10 分）：
- Frontmatter 完整性（2.5）
- Step 具体性（2.5）
- Constraints 质量（2.5）
- Error Handling 质量（2.5）
- 安全扣分

### skill_search

搜索 skill registry。

```
输入：query
输出：{ ok, query, count, results }
```

在 name、description、trigger、tags 中全文匹配。

### skill_improve

根据用户反馈分析 skill 改进方向。

```
输入：skill_name, feedback_data
输出：{ ok, skill_name, feedback_patterns, suggested_improvements, proposed_patch }
```

自动检测反馈模式：vague_steps、missing_constraints、error_handling、dangerous_commands。

### skill_feedback

记录和统计 skill 执行反馈。

```
# 记录反馈
输入：skill_name, action="record", success, execution_time_ms(可选), error_message(可选), user_rating(1-5, 可选), notes(可选)
输出：{ ok, message, filepath, entry }

# 查看统计
输入：skill_name, action="summary"
输出：{ ok, total_executions, successes, failures, success_rate_percent, average_rating, average_execution_time_ms, recent_errors }
```

反馈数据存储在 `/tmp/skill-forge-feedback/` 下的 JSONL 文件中（可通过 `SKILL_FEEDBACK_DIR` 环境变量自定义路径）。

## 在 Claude Code 中使用

项目根目录的 `.mcp.json` 已配置好 Forge 服务：

```json
{
  "mcpServers": {
    "skill-forge": {
      "type": "sse",
      "url": "http://localhost:8091/mcp"
    }
  }
}
```

启动 Forge 服务后，Claude Code 可以直接调用以上工具。

## 启用 LLM 增强

默认所有工具使用启发式规则，无需 API Key 即可工作。设置环境变量启用 LLM 增强：

```bash
# OpenAI（默认模型 gpt-4o-mini）
export OPENAI_API_KEY="sk-..."

# 或 Anthropic（默认模型 claude-sonnet-4-20250514）
export ANTHROPIC_API_KEY="sk-ant-..."
```

LLM 集成是可选的：调用失败时自动降级到启发式模式。

## 配置

`config.py` 中的 `Settings` 数据类控制服务配置：

| 字段 | 默认值 | 说明 |
|------|--------|------|
| `host` | `0.0.0.0` | 监听地址 |
| `port` | `8091` | 监听端口 |
| `mcp_mount_path` | `/mcp` | MCP SSE 端点路径 |
| `llm_provider` | `auto` | LLM 提供商（auto/openai/anthropic） |
| `llm_model` | `None` | 指定模型（默认自动选择） |
| `llm_api_key` | `None` | API Key（默认从环境变量读取） |

## 质量评估引擎

`evaluator/` 目录包含独立的质量评估模块：

- **quality_scorer.py** — 多维度评分（frontmatter、step 具体性、constraints、error handling）
- **safety_checker.py** — 危险命令模式检测（10 种模式，high/medium 分级）

可独立于 MCP Server 使用：

```python
from evaluator.quality_scorer import score_skill_quality
from evaluator.safety_checker import find_dangerous_patterns, assess_risk

report = score_skill_quality(skill_text)
print(f"Score: {report['score']}, Risk: {report['risk_level']}")
```

## 技术栈

- Python >= 3.10
- [FastAPI](https://fastapi.tiangolo.com/) — Web 框架
- [MCP SDK](https://github.com/modelcontextprotocol/python-sdk) — MCP 协议实现
- [Uvicorn](https://www.uvicorn.org/) — ASGI 服务器

## 测试

```bash
cd packages/forge
python -m pytest tests/ -v
```

11 个测试覆盖所有工具和评估器。

## Docker

```bash
cd packages/forge
docker build -t skill-forge .
docker run -p 8091:8091 skill-forge
```
