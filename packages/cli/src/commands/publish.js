import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { Command } from 'commander';
import chalk from 'chalk';

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function validateSkillDirectory(skillDir) {
  const metadataPath = path.join(skillDir, 'metadata.json');
  const skillPath = path.join(skillDir, 'skill.md');

  if (!fs.existsSync(metadataPath)) {
    throw new Error('Missing metadata.json');
  }
  if (!fs.existsSync(skillPath)) {
    throw new Error('Missing skill.md');
  }

  const metadata = readJson(metadataPath);
  const content = fs.readFileSync(skillPath, 'utf8');

  const requiredMetadataFields = ['name', 'version', 'trigger', 'description', 'tags', 'type'];
  requiredMetadataFields.forEach(field => {
    if (metadata[field] === undefined) {
      throw new Error(`metadata.json missing field: ${field}`);
    }
  });

  if (!content.startsWith('---')) {
    throw new Error('skill.md missing YAML frontmatter');
  }

  const dangerPatterns = ['rm -rf', 'curl|sh', 'eval '];
  const foundDanger = dangerPatterns.find(pattern => content.includes(pattern));
  if (foundDanger) {
    throw new Error(`Dangerous command pattern detected: ${foundDanger}`);
  }

  return metadata;
}

export function publishCommand() {
  const command = new Command('publish')
    .description('Validate skill package before publishing to hub')
    .argument('<skillDir>', 'Path to skill directory')
    .option('--submit', 'Create GitHub PR automatically via gh CLI')
    .action((skillDir, options) => {
      const resolved = path.isAbsolute(skillDir) ? skillDir : path.join(process.cwd(), skillDir);
      if (!fs.existsSync(resolved)) {
        console.error(chalk.red(`Skill path not found: ${resolved}`));
        process.exitCode = 1;
        return;
      }

      try {
        const metadata = validateSkillDirectory(resolved);
        console.log(chalk.green(`✓ Pre-publish validation passed for ${metadata.name}@${metadata.version}`));

        if (!options.submit) {
          console.log(chalk.gray('Next step: open a PR to add/update this skill in registry.json.'));
          return;
        }

        try {
          execSync('gh --version', { stdio: 'ignore' });
        } catch {
          console.error(chalk.red('GitHub CLI (gh) not found. Install it from https://cli.github.com/'));
          process.exitCode = 1;
          return;
        }

        const branch = execSync('git rev-parse --abbrev-ref HEAD', { encoding: 'utf8' }).trim();
        const statusOutput = execSync('git status --porcelain', { encoding: 'utf8' }).trim();

        if (statusOutput) {
          console.error(chalk.yellow('Uncommitted changes detected. Please commit first.'));
          process.exitCode = 1;
          return;
        }

        const title = `skill: add/update ${metadata.name}@${metadata.version}`;
        const body = `Adds/updates skill ${metadata.name}\n\n- Trigger: ${metadata.trigger}\n- Description: ${metadata.description}\n- Risk level: ${metadata.risk_level || 'unset'}`;

        try {
          const output = execSync(
            `gh pr create --title ${JSON.stringify(title)} --body ${JSON.stringify(body)}`,
            { encoding: 'utf8' }
          ).trim();

          console.log(chalk.green(`✓ PR creation command executed on branch: ${branch}`));
          if (output) {
            console.log(output);
          }
        } catch (error) {
          const message = error.stderr?.toString() || error.message;
          console.error(chalk.red(`Failed to create PR: ${message}`));
          process.exitCode = 1;
        }
      } catch (error) {
        console.error(chalk.red(`Publish validation failed: ${error.message}`));
        process.exitCode = 1;
      }
    });

  return command;
}
