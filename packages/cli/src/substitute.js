import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const SAFE_ENV_KEYS = ['USER', 'HOME', 'SHELL', 'LANG', 'NODE_ENV'];
const VARIABLE_PATTERN = /{{\s*([a-zA-Z_][\w]*(?:\.[a-zA-Z_][\w]*)+)\s*}}/g;
const ROOT_KEYS = new Set(['project', 'params', 'env']);

function getNestedValue(source, keyPath) {
  const segments = keyPath.split('.');
  let current = source;

  for (const segment of segments) {
    if (current == null || typeof current !== 'object' || !(segment in current)) {
      return undefined;
    }
    current = current[segment];
  }

  return current;
}

function loadPackageInfo(cwd) {
  const packageFile = path.join(cwd, 'package.json');
  const fallback = {
    name: path.basename(cwd),
    version: '0.0.0'
  };

  if (!fs.existsSync(packageFile)) {
    return fallback;
  }

  try {
    const data = JSON.parse(fs.readFileSync(packageFile, 'utf8'));
    return {
      name: data.name || fallback.name,
      version: data.version || fallback.version
    };
  } catch {
    return fallback;
  }
}

function detectGitBranch(cwd) {
  try {
    return execSync('git rev-parse --abbrev-ref HEAD', {
      cwd,
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8'
    }).trim();
  } catch {
    return 'unknown';
  }
}

export function detectProjectType(cwd) {
  const checks = [
    { file: 'package.json', type: 'node' },
    { file: 'requirements.txt', type: 'python' },
    { file: 'pyproject.toml', type: 'python' },
    { file: 'setup.py', type: 'python' },
    { file: 'go.mod', type: 'go' },
    { file: 'Cargo.toml', type: 'rust' },
    { file: 'pom.xml', type: 'java' },
    { file: 'build.gradle', type: 'java' },
    { file: 'Gemfile', type: 'ruby' },
    { file: 'composer.json', type: 'php' },
    { file: 'Package.swift', type: 'swift' },
    { file: '*.csproj', type: 'dotnet' }
  ];

  for (const { file, type } of checks) {
    if (file.includes('*')) {
      try {
        const files = fs.readdirSync(cwd);
        const ext = file.replace('*', '');
        if (files.some(f => f.endsWith(ext))) {
          return type;
        }
      } catch {
        continue;
      }
    } else if (fs.existsSync(path.join(cwd, file))) {
      return type;
    }
  }

  return 'unknown';
}

export function detectPackageManager(cwd) {
  if (fs.existsSync(path.join(cwd, 'pnpm-lock.yaml'))) return 'pnpm';
  if (fs.existsSync(path.join(cwd, 'yarn.lock'))) return 'yarn';
  if (fs.existsSync(path.join(cwd, 'bun.lockb'))) return 'bun';
  if (fs.existsSync(path.join(cwd, 'package-lock.json'))) return 'npm';
  if (fs.existsSync(path.join(cwd, 'Pipfile.lock'))) return 'pipenv';
  if (fs.existsSync(path.join(cwd, 'poetry.lock'))) return 'poetry';
  return 'unknown';
}

function pickSafeEnv(envSource) {
  const env = {};
  SAFE_ENV_KEYS.forEach(key => {
    if (typeof envSource[key] === 'string' && envSource[key].length > 0) {
      env[key] = envSource[key];
    }
  });
  return env;
}

export function buildContext(options = {}) {
  const cwd = process.cwd();
  const packageInfo = loadPackageInfo(cwd);

  return {
    project: {
      name: packageInfo.name,
      version: packageInfo.version,
      cwd,
      git_branch: detectGitBranch(cwd),
      type: detectProjectType(cwd),
      package_manager: detectPackageManager(cwd)
    },
    params: options.params || {},
    env: pickSafeEnv(process.env)
  };
}

export function substituteVariables(template, context = {}) {
  return String(template).replace(VARIABLE_PATTERN, (fullMatch, keyPath) => {
    const [rootKey] = keyPath.split('.');
    if (!ROOT_KEYS.has(rootKey)) {
      return fullMatch;
    }

    const value = getNestedValue(context, keyPath);
    if (value === undefined) {
      return fullMatch;
    }

    if (value === null) {
      return 'null';
    }

    return String(value);
  });
}

export function listVariables(template) {
  const results = [];
  const input = String(template);

  for (const match of input.matchAll(VARIABLE_PATTERN)) {
    results.push(`{{${match[1]}}}`);
  }

  return results;
}
