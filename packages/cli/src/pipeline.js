import fs from 'fs';
import path from 'path';
import chalk from 'chalk';
import {
  findSkill,
  getRegistryData,
  installSkillFromRegistry,
  loadLock,
  loadMetadataForInstalledSkill,
  resolveInstallDir,
  skillFileName
} from './commands/_helpers.js';
import { buildContext, substituteVariables } from './substitute.js';
import { checkSafetyPolicy, scanForDangerousCommands } from './safety.js';

const PIPELINE_SECTION_PATTERN = /^#{2,6}\s*(执行序列|Execution Sequence|Pipeline Steps)\s*$/i;
const HEADING_PATTERN = /^#{1,6}\s+/;
const NUMBERED_ITEM_PATTERN = /^\s*(\d+)\.\s+(.+)$/;

function normalizeFailureStrategy(raw = '') {
  const value = String(raw).trim().toLowerCase();

  if (!value) {
    return 'stop';
  }

  if (value.includes('rollback') || value.includes('回滚')) {
    return 'rollback';
  }

  if (value.includes('skip') || value.includes('跳过')) {
    return 'skip';
  }

  if (value.includes('ask') || value.includes('询问') || value.includes('继续')) {
    return 'ask';
  }

  if (value.includes('stop') || value.includes('立即停止') || value.includes('停止')) {
    return 'stop';
  }

  return 'stop';
}

function parseStepLine(line) {
  const match = line.match(NUMBERED_ITEM_PATTERN);
  if (!match) {
    return null;
  }

  const index = Number(match[1]);
  const body = match[2].trim();
  const nameMatch = body.match(/\*\*([^*]+)\*\*/);

  if (!nameMatch) {
    return null;
  }

  const skillName = nameMatch[1].trim();
  const remainder = body.slice(nameMatch.index + nameMatch[0].length).trim();

  let failureStrategy = 'stop';
  const onFailureMatch = remainder.match(/on_failure\s*:\s*([^)\s]+)/i);
  const cnFailureMatch = remainder.match(/失败策略\s*[：:]\s*([^，,；;。]+)/i);
  if (onFailureMatch) {
    failureStrategy = normalizeFailureStrategy(onFailureMatch[1]);
  } else if (cnFailureMatch) {
    failureStrategy = normalizeFailureStrategy(cnFailureMatch[1]);
  }

  const constraintMatch = remainder.match(/(?:约束|constraints?)\s*[：:]\s*(.+)$/i);
  const constraints = constraintMatch ? constraintMatch[1].trim() : null;

  return {
    index,
    skillName,
    failureStrategy,
    constraints
  };
}

export function parsePipelineSteps(skillContent) {
  const lines = String(skillContent || '').split(/\r?\n/);
  const sectionStart = lines.findIndex(line => PIPELINE_SECTION_PATTERN.test(line.trim()));

  if (sectionStart === -1) {
    return [];
  }

  const steps = [];
  for (let i = sectionStart + 1; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (HEADING_PATTERN.test(trimmed)) {
      break;
    }

    if (!trimmed) {
      continue;
    }

    const step = parseStepLine(trimmed);
    if (step) {
      steps.push(step);
    }
  }

  return steps;
}


function formatProgress(index, total, skillName) {
  const label = `[${index}/${total}] ${skillName}`;
  const dotCount = Math.max(2, 40 - label.length);
  return `${label} ${'.'.repeat(dotCount)} `;
}

function resolveFailureResult(strategy, step, reason, completedSteps, totalSteps) {
  if (strategy === 'ask') {
    console.log(chalk.yellow(`⚠ FAILED (${reason})`));
    console.log(chalk.yellow('  non-interactive mode: continue due to ask strategy'));
    return null;
  }

  if (strategy === 'skip') {
    console.log(chalk.yellow('⊘ SKIPPED'));
    console.log(chalk.yellow(`  reason: ${reason}`));
    return null;
  }

  if (strategy === 'rollback') {
    console.log(chalk.magenta('↩ ROLLBACK'));
    return {
      success: false,
      completedSteps,
      totalSteps,
      failedStep: step.index,
      reason,
      rollback: true
    };
  }

  console.log(chalk.red('✗ FAILED'));
  return {
    success: false,
    completedSteps,
    totalSteps,
    failedStep: step.index,
    reason
  };
}

export function executePipeline(steps, options = {}) {
  const totalSteps = Array.isArray(steps) ? steps.length : 0;
  const scope = options.scope || 'project';
  const dryRun = Boolean(options.dryRun);
  const params = options.params || {};
  const registryName = options.registryName || null;
  const context = buildContext({ params });
  let completedSteps = 0;

  for (let i = 0; i < totalSteps; i += 1) {
    const step = steps[i];
    process.stdout.write(formatProgress(i + 1, totalSteps, step.skillName));

    try {
      let lock = loadLock(scope);
      let lockEntry = lock.installed.find(item => item.name === step.skillName);

      if (!lockEntry) {
        const { registry, registryBase, data } = getRegistryData(registryName);
        const skill = findSkill(data.skills, step.skillName);
        if (!skill) {
          throw new Error(`Skill not found in registry: ${step.skillName}`);
        }

        installSkillFromRegistry(skill, registryBase, scope, registry.name);
        lock = loadLock(scope);
        lockEntry = lock.installed.find(item => item.name === step.skillName);
        if (!lockEntry) {
          throw new Error(`Failed to install pipeline step skill: ${step.skillName}`);
        }
      }

      const installDir = resolveInstallDir(scope);
      const skillPath = path.join(installDir, skillFileName(lockEntry.name));
      if (!fs.existsSync(skillPath)) {
        throw new Error(`Installed skill file missing: ${skillPath}`);
      }

      const content = fs.readFileSync(skillPath, 'utf8');
      const metadata = loadMetadataForInstalledSkill(lockEntry, lockEntry.name);
      const safetyPolicy = checkSafetyPolicy(metadata);
      const scanResult = scanForDangerousCommands(content, metadata);

      if (!safetyPolicy.allowed) {
        throw new Error(safetyPolicy.reason || 'Safety policy blocked execution');
      }

      if (!scanResult.safe) {
        const findings = (scanResult.findings || []).join(', ');
        throw new Error(`Dangerous commands detected: ${findings}`);
      }

      if (dryRun) {
        console.log(chalk.green('✓ (dry-run)'));
        completedSteps += 1;
        continue;
      }

      const substituted = substituteVariables(content, context);
      console.log();
      console.log(substituted);
      console.log(chalk.green('✓'));
      completedSteps += 1;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const failureResult = resolveFailureResult(step.failureStrategy, step, reason, completedSteps, totalSteps);
      if (failureResult) {
        return failureResult;
      }
    }
  }

  return {
    success: true,
    completedSteps,
    totalSteps
  };
}
