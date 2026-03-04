import fs from 'fs';
import path from 'path';
import { Command } from 'commander';
import chalk from 'chalk';
import {
  findSkill,
  getRegistryData,
  loadLock,
  loadMetadataForInstalledSkill,
  resolveInstallDir,
  skillFileName
} from './_helpers.js';
import { buildContext, substituteVariables } from '../substitute.js';
import { checkSafetyPolicy, scanForDangerousCommands } from '../safety.js';
import { executePipeline, parsePipelineSteps } from '../pipeline.js';

function parseParams(input = []) {
  const parsed = {};

  input.forEach(item => {
    const index = item.indexOf('=');
    if (index <= 0) {
      return;
    }

    const key = item.slice(0, index).trim();
    const value = item.slice(index + 1).trim();
    if (!key) {
      return;
    }

    parsed[key] = value;
  });

  return parsed;
}

function normalizeParamOption(optionValue) {
  if (!optionValue) {
    return [];
  }
  return Array.isArray(optionValue) ? optionValue : [optionValue];
}


export function runCommand() {
  const command = new Command('run')
    .description('Execute an installed skill with context substitution')
    .argument('<skill>', 'Installed skill name (e.g. git/commit)')
    .argument('[args...]', 'Extra positional args (reserved for future use)')
    .option('--dry-run', 'Show substituted content without executing')
    .option('--param <key=value...>', 'Template parameter override(s)')
    .option('-g, --global', 'Use globally installed skills')
    .action((skillName, _args, options) => {
      const scope = options.global ? 'global' : 'project';
      const lock = loadLock(scope);
      const lockEntry = lock.installed.find(item => item.name === skillName);

      if (!lockEntry) {
        console.error(chalk.red(`Skill not installed (${scope}): ${skillName}`));
        process.exitCode = 1;
        return;
      }

      const installDir = resolveInstallDir(scope);
      const skillPath = path.join(installDir, skillFileName(lockEntry.name));
      if (!fs.existsSync(skillPath)) {
        console.error(chalk.red(`Installed skill file missing: ${skillPath}`));
        process.exitCode = 1;
        return;
      }

      let metadata;
      try {
        metadata = loadMetadataForInstalledSkill(lockEntry, lockEntry.name);
      } catch (error) {
        console.error(chalk.red(`Failed to load metadata: ${error.message}`));
        process.exitCode = 1;
        return;
      }

      const content = fs.readFileSync(skillPath, 'utf8');
      const params = parseParams(normalizeParamOption(options.param));

      if (metadata.type === 'pipeline') {
        const steps = parsePipelineSteps(content);
        console.log(chalk.blue(`[Pipeline: ${lockEntry.name}] 共 ${steps.length} 步`));

        const result = executePipeline(steps, {
          scope,
          dryRun: options.dryRun,
          params,
          registryName: lockEntry.registry
        });

        if (result.success) {
          console.log(chalk.green(`✓ Pipeline completed (${result.completedSteps}/${result.totalSteps})`));
        } else {
          console.error(
            chalk.red(
              `✗ Pipeline failed at step ${result.failedStep} (${result.completedSteps}/${result.totalSteps}): ${result.reason}`
            )
          );
          process.exitCode = 1;
        }
        return;
      }

      const safetyPolicy = checkSafetyPolicy(metadata);
      const scanResult = scanForDangerousCommands(content, metadata);

      if (!scanResult.safe) {
        console.error(chalk.red('Safety scan failed. Dangerous commands detected:'));
        (scanResult.findings || []).forEach(item => {
          console.error(chalk.red(`  - ${item}`));
        });
        process.exitCode = 1;
        return;
      }

      if (scanResult.warnings && scanResult.warnings.length > 0) {
        console.warn(chalk.yellow('Note: skill uses commands flagged in safety_policy:'));
        scanResult.warnings.forEach(item => {
          console.warn(chalk.yellow(`  ⚠ ${item}`));
        });
      }

      if (safetyPolicy.requiresApproval) {
        console.warn(chalk.yellow(`Approval required for this skill (risk: ${metadata.risk_level || 'unknown'}).`));
        console.warn(chalk.yellow('Proceeding non-interactively and printing skill content for review:'));
        console.log(chalk.gray(content));
      }

      const context = buildContext({ params });
      const substituted = substituteVariables(content, context);

      const limits = metadata.execution_limits || {};
      console.log(
        chalk.blue(
          `Limits: max_steps=${limits.max_steps ?? 'unset'}, timeout=${limits.max_runtime_ms ?? 'unset'}ms, retries=${limits.max_retries ?? 'unset'}`
        )
      );

      if (options.dryRun) {
        console.log(chalk.cyan('=== Dry Run ==='));
        console.log(chalk.gray(substituted));
        return;
      }

      console.log(substituted);
      console.log(chalk.green('✓ Skill content prepared for execution.'));
    });

  return command;
}
