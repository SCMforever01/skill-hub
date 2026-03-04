import fs from 'fs';
import path from 'path';
import os from 'os';
import http from 'http';
import https from 'https';
import { fileURLToPath } from 'url';
import { getRegistry } from '../config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../../../../');

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

export function getRegistryData(registryName = null) {
  const registry = getRegistry(registryName);
  if (!registry) {
    throw new Error('No registry configured. Check ~/.skillrc');
  }

  const registryBase = registry.localPath || repoRoot;
  const registryFile = path.join(registryBase, 'registry.json');
  if (!fs.existsSync(registryFile)) {
    throw new Error(`Registry file not found: ${registryFile}`);
  }

  const data = JSON.parse(fs.readFileSync(registryFile, 'utf8'));
  return { registry, registryBase, data };
}

export function resolveInstallDir(scope = 'project') {
  if (scope === 'global') {
    return path.join(os.homedir(), '.claude', 'skills');
  }
  return path.join(process.cwd(), '.claude', 'skills');
}

export function resolveLockPath(scope = 'project') {
  if (scope === 'global') {
    return path.join(os.homedir(), '.claude', 'skill.lock');
  }
  return path.join(process.cwd(), '.claude', 'skill.lock');
}

export function loadLock(scope = 'project') {
  const lockPath = resolveLockPath(scope);
  if (!fs.existsSync(lockPath)) {
    return { version: 1, installed: [] };
  }
  return JSON.parse(fs.readFileSync(lockPath, 'utf8'));
}

export function saveLock(lockData, scope = 'project') {
  const lockPath = resolveLockPath(scope);
  ensureDir(path.dirname(lockPath));
  fs.writeFileSync(lockPath, JSON.stringify(lockData, null, 2));
}

export function checkConflict(lock, skillName, namespace = 'official') {
  const existing = lock.installed.find(item => item.name === skillName);
  if (!existing) {
    return { conflict: false, existingNamespace: null };
  }

  const existingNamespace = existing.namespace || 'official';
  return {
    conflict: existingNamespace !== namespace,
    existingNamespace
  };
}

export function skillFileName(skillName) {
  return `${skillName.replace('/', '-')}.md`;
}

export function installSkillFromRegistry(
  skill,
  registryBase,
  scope = 'project',
  registryName = 'official',
  namespace = 'official'
) {
  const sourceFile = path.join(registryBase, skill.path, 'skill.md');
  if (!fs.existsSync(sourceFile)) {
    throw new Error(`Skill source file missing: ${sourceFile}`);
  }

  const installDir = resolveInstallDir(scope);
  ensureDir(installDir);
  const destination = path.join(installDir, skillFileName(skill.name));
  fs.copyFileSync(sourceFile, destination);

  const lock = loadLock(scope);
  const existing = lock.installed.find(item => item.name === skill.name);
  const nextEntry = {
    name: skill.name,
    version: skill.version,
    namespace,
    scope,
    registry: registryName,
    installed_at: new Date().toISOString()
  };

  if (existing) {
    Object.assign(existing, nextEntry);
  } else {
    lock.installed.push(nextEntry);
  }
  saveLock(lock, scope);

  return destination;
}

export function resolveSkillDependencies(skill, registryBase, data) {
  if (!skill || !registryBase || !data) {
    return [];
  }

  const metadataPath = path.join(registryBase, skill.path, 'metadata.json');
  if (!fs.existsSync(metadataPath)) {
    return [];
  }

  const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
  return Array.isArray(metadata.dependencies) ? metadata.dependencies : [];
}

export function findSkill(skills, query) {
  return skills.find(skill => skill.name === query || skill.trigger === query);
}

export function fetchJson(input) {
  if (input.startsWith('http://') || input.startsWith('https://')) {
    return new Promise((resolve, reject) => {
      const client = input.startsWith('http://') ? http : https;
      client
        .get(input, response => {
          if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
            const redirectUrl = new URL(response.headers.location, input).toString();
            resolve(fetchJson(redirectUrl));
            return;
          }

          if (response.statusCode !== 200) {
            reject(new Error(`Failed to fetch URL (${response.statusCode}): ${input}`));
            return;
          }

          const chunks = [];
          response.on('data', chunk => chunks.push(chunk));
          response.on('end', () => {
            try {
              const raw = Buffer.concat(chunks).toString('utf8');
              resolve(JSON.parse(raw));
            } catch (error) {
              reject(new Error(`Invalid JSON from URL: ${input}`));
            }
          });
        })
        .on('error', reject);
    });
  }

  const resolvedPath = path.isAbsolute(input) ? input : path.join(process.cwd(), input);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Profile file not found: ${resolvedPath}`);
  }
  return JSON.parse(fs.readFileSync(resolvedPath, 'utf8'));
}

export function readTemplate(relativeTemplatePath) {
  const absolutePath = path.join(repoRoot, relativeTemplatePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Template not found: ${absolutePath}`);
  }
  return fs.readFileSync(absolutePath, 'utf8');
}

export function loadMetadataForInstalledSkill(lockEntry, skillName) {
  const registryName = lockEntry.registry || null;
  const { registryBase, data } = getRegistryData(registryName);
  const skill = findSkill(data.skills, skillName);

  if (!skill) {
    throw new Error(`Skill not found in registry metadata: ${skillName}`);
  }

  const metadataPath = path.join(registryBase, skill.path, 'metadata.json');
  if (!fs.existsSync(metadataPath)) {
    throw new Error(`metadata.json not found: ${metadataPath}`);
  }

  return JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
}
