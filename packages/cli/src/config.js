import fs from 'fs';
import path from 'path';
import os from 'os';
import { fileURLToPath } from 'url';

const SKILLRC_PATH = path.join(os.homedir(), '.skillrc');
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SKILL_HUB_LOCAL = path.resolve(__dirname, '../../..');

export function loadConfig() {
  if (fs.existsSync(SKILLRC_PATH)) {
    return JSON.parse(fs.readFileSync(SKILLRC_PATH, 'utf8'));
  }
  // default config
  return {
    registries: [
      {
        name: 'official',
        url: 'https://github.com/SCMforever01/skill-hub',
        localPath: SKILL_HUB_LOCAL,
        priority: 1
      }
    ],
    default_scope: 'project'
  };
}

export function saveConfig(config) {
  fs.writeFileSync(SKILLRC_PATH, JSON.stringify(config, null, 2));
}

export function getRegistry(name = null) {
  const config = loadConfig();
  const sorted = [...config.registries].sort((a, b) => a.priority - b.priority);
  if (name) return sorted.find(r => r.name === name);
  return sorted[0]; // highest priority
}
