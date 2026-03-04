---
name: release-pipeline
version: 1.0.0
trigger: /release
description: 自动化发布流程：测试、生成 changelog、提交、打 tag
tags: [release, pipeline, workflow]
type: pipeline
---

# Release Pipeline

## Overview

Automated release pipeline that runs tests, generates changelog, commits changes, and creates a git tag.

## Pipeline Steps

1. **code/review**       失败策略：询问用户是否继续
2. **docs/write-changelog** 失败策略：立即停止
3. **git/commit**         失败策略：立即停止

## Constraints

- If any step with "立即停止" strategy fails, the entire pipeline stops
- Each step outputs its result before the next step begins
- The pipeline reports final status with pass/fail for each step
