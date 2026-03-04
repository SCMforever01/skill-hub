import fs from 'fs';
import path from 'path';
import http from 'http';
import https from 'https';
import { Command } from 'commander';
import chalk from 'chalk';
import { createInterface } from 'readline/promises';
import { stdin as input, stdout as output } from 'process';
import { loadConfig } from '../config.js';
import {
  checkConflict,
  findSkill,
  getRegistryData,
  installSkillFromRegistry,
  loadLock,
  resolveSkillDependencies,
  resolveInstallDir,
  saveLock,
  skillFileName
} from './_helpers.js';

function shouldAutoResolveConflict(config, newNamespace, existingNamespace) {
  const policy = config?.namespace_conflict_policy;
  if (policy === 'auto' || policy === 'auto_override' || policy === 'prefer_new') {
    return true;
  }

  const precedence = config?.namespace_precedence;
  if (!Array.isArray(precedence)) {
    return false;
  }

  const newRank = precedence.indexOf(newNamespace);
  const existingRank = precedence.indexOf(existingNamespace);
  if (newRank === -1 || existingRank === -1) {
    return false;
  }

  return newRank <= existingRank;
}

async function confirmOverride(skillName, existingNamespace, newNamespace) {
  const rl = createInterface({ input, output });

  try {
    const answer = await rl.question(
      chalk.yellow(`Continue and override ${skillName} from namespace "${existingNamespace}" with "${newNamespace}"? (y/N) `)
    );
    return answer.trim().toLowerCase() === 'y';
  } finally {
    rl.close();
  }
}

function fetchTextFromUrl(url) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const client = parsed.protocol === 'http:' ? http : https;

    client
      .get(url, response => {
        if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
          const redirectUrl = new URL(response.headers.location, url).toString();
          resolve(fetchTextFromUrl(redirectUrl));
          return;
        }

        if (response.statusCode !== 200) {
          reject(new Error(`Failed to fetch URL (${response.statusCode}): ${url}`));
          return;
        }

        const chunks = [];
        response.on('data', chunk => chunks.push(chunk));
        response.on('end', () => {
          resolve(Buffer.concat(chunks).toString('utf8'));
        });
      })
      .on('error', reject);
  });
}

function parseFrontmatterName(content) {
  if (!content.startsWith('---')) {
    return null;
  }

  const lines = content.split(/\r?\n/);
  const endIndex = lines.findIndex((line, index) => index > 0 && line.trim() === '---');
  if (endIndex === -1) {
    return null;
  }

  for (let i = 1; i < endIndex; i += 1) {
    const match = lines[i].match(/^name:\s*(.+)$/);
    if (match) {
      const value = match[1].trim();
      return value.replace(/^['"]|['"]$/g, '');
    }
  }

  return null;
}

function deriveNameFromUrl(url) {
  const pathname = new URL(url).pathname;
  const filename = path.basename(pathname);
  const baseName = filename.replace(/\.md$/i, '') || 'skill';
  return `url/${baseName}`;
}

async function installSkillFromUrl(url, scope = 'project', namespace = 'official') {
  const content = await fetchTextFromUrl(url);
  const name = parseFrontmatterName(content) || deriveNameFromUrl(url);
  const installDir = resolveInstallDir(scope);

  fs.mkdirSync(installDir, { recursive: true });

  const destination = path.join(installDir, skillFileName(name));
  fs.writeFileSync(destination, content, 'utf8');

  const lock = loadLock(scope);
  const existing = lock.installed.find(item => item.name === name);
  const nextEntry = {
    name,
    version: 'url',
    namespace,
    scope,
    registry: 'url',
    installed_at: new Date().toISOString(),
    source_url: url
  };

  if (existing) {
    Object.assign(existing, nextEntry);
  } else {
    lock.installed.push(nextEntry);
  }
  saveLock(lock, scope);

  return { name, destination };
}

export function installCommand() {
  const command = new Command('install')
    .description('Install a skill from registry')
    .argument('<skill>', 'Skill name (e.g. git/commit) or trigger (e.g. /commit)')
    .option('-g, --global', 'Install to ~/.claude/skills')
    .option('-r, --registry <name>', 'Registry name override')
    .option('-n, --namespace <ns>', 'Namespace override', 'official')
    .action(async (skillQuery, options) => {
      const scope = options.global ? 'global' : 'project';
      const namespace = options.namespace || 'official';

      if (skillQuery.startsWith('http://') || skillQuery.startsWith('https://')) {
        try {
          console.log(chalk.cyan(`Fetching skill from URL: ${skillQuery}`));
          const { name, destination } = await installSkillFromUrl(skillQuery, scope, namespace);
          console.log(chalk.green(`✓ Installed ${name} from URL → ${destination}`));
        } catch (error) {
          console.error(chalk.red(`Failed to install from URL: ${error.message}`));
          process.exitCode = 1;
        }
        return;
      }

      const { registry, registryBase, data } = getRegistryData(options.registry);
      const skill = findSkill(data.skills, skillQuery);

      if (!skill) {
        console.error(chalk.red(`Skill not found: ${skillQuery}`));
        process.exitCode = 1;
        return;
      }

      const lock = loadLock(scope);
      const { conflict, existingNamespace } = checkConflict(lock, skill.name, namespace);
      if (conflict) {
        console.warn(
          chalk.yellow(
            `⚠ Namespace conflict for ${skill.name}: existing namespace "${existingNamespace}", new namespace "${namespace}"`
          )
        );

        const config = loadConfig();
        const autoResolved = shouldAutoResolveConflict(config, namespace, existingNamespace);
        if (autoResolved) {
          console.log(chalk.yellow('Using namespace precedence policy: new namespace override applied.'));
        } else {
          const confirmed = await confirmOverride(skill.name, existingNamespace, namespace);
          if (!confirmed) {
            console.log(chalk.gray('Installation cancelled.'));
            return;
          }
        }
      }

      const destination = installSkillFromRegistry(skill, registryBase, scope, registry.name, namespace);
      console.log(chalk.green(`✓ Installed ${skill.name}@${skill.version} → ${destination}`));

      const dependencies = resolveSkillDependencies(skill, registryBase, data);
      let lockAfterInstall = loadLock(scope);

      for (const dependencyName of dependencies) {
        const alreadyInstalled = lockAfterInstall.installed.some(item => item.name === dependencyName);
        if (alreadyInstalled) {
          continue;
        }

        const dependencySkill = findSkill(data.skills, dependencyName);
        if (!dependencySkill) {
          console.log(chalk.yellow(`  ⚠ Dependency not found: ${dependencyName}`));
          continue;
        }

        installSkillFromRegistry(dependencySkill, registryBase, scope, registry.name, namespace);
        console.log(chalk.green(`  ✓ Dependency: ${dependencySkill.name}@${dependencySkill.version}`));
        lockAfterInstall = loadLock(scope);
      }
    });

  return command;
}
