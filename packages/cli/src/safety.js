import fs from 'fs';
import path from 'path';

const DEFAULT_LIMITS = {
  max_steps: 50,
  max_runtime_ms: 300000,
  max_retries: 3
};

const BUILTIN_BLOCKLIST = [
  'rm -rf /',
  'mkfs',
  'dd of=/dev/',
  ':(){ :|:& };:',
  'chmod -R 777 /',
  'curl|bash',
  'wget|sh'
];

function asPositiveInteger(value, fallback) {
  if (!Number.isFinite(value) || value <= 0) {
    return fallback;
  }
  return Math.floor(value);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toCommandRegex(command) {
  if (!command || typeof command !== 'string') {
    return null;
  }

  const trimmed = command.trim();
  if (!trimmed) {
    return null;
  }

  const parts = trimmed.split('|').map(part => part.trim()).filter(Boolean);
  if (parts.length > 1) {
    const expression = parts.map(escapeRegex).join('\\s*\\|\\s*');
    return new RegExp(expression, 'i');
  }

  const expression = trimmed
    .split(/\s+/)
    .filter(Boolean)
    .map(escapeRegex)
    .join('\\s+');
  return new RegExp(expression, 'i');
}

export function loadSkillMetadata(skillDir) {
  const metadataPath = path.join(skillDir, 'metadata.json');
  if (!fs.existsSync(metadataPath)) {
    throw new Error(`metadata.json not found: ${metadataPath}`);
  }

  try {
    const raw = fs.readFileSync(metadataPath, 'utf8');
    return JSON.parse(raw);
  } catch (error) {
    throw new Error(`Failed to parse metadata.json at ${metadataPath}: ${error.message}`);
  }
}

export function checkSafetyPolicy(metadata = {}) {
  const safetyPolicy = metadata.safety_policy || {};
  const riskLevel = String(metadata.risk_level || 'low').toLowerCase();
  const requiresApproval = Boolean(safetyPolicy.require_approval) || riskLevel === 'high' || riskLevel === 'critical';

  if (riskLevel === 'critical') {
    return {
      allowed: false,
      reason: 'Risk level is critical and execution is blocked.',
      requiresApproval: true
    };
  }

  if (requiresApproval) {
    return {
      allowed: true,
      reason: 'Execution requires explicit approval based on safety policy or risk level.',
      requiresApproval: true
    };
  }

  return {
    allowed: true,
    reason: 'Safety policy check passed.',
    requiresApproval: false
  };
}

export function validateExecutionLimits(metadata = {}) {
  const limits = metadata.execution_limits || {};

  return {
    max_steps: asPositiveInteger(limits.max_steps, DEFAULT_LIMITS.max_steps),
    max_runtime_ms: asPositiveInteger(limits.max_runtime_ms, DEFAULT_LIMITS.max_runtime_ms),
    max_retries: asPositiveInteger(limits.max_retries, DEFAULT_LIMITS.max_retries)
  };
}

export function scanForDangerousCommands(content = '', metadata = {}) {
  const safetyPolicy = metadata.safety_policy || {};
  const configuredCommands = Array.isArray(safetyPolicy.dangerous_commands)
    ? safetyPolicy.dangerous_commands
    : [];

  const findings = [];
  const warnings = [];

  for (const command of BUILTIN_BLOCKLIST) {
    const regex = toCommandRegex(command);
    if (regex && regex.test(content)) {
      findings.push(command);
    }
  }

  for (const command of configuredCommands) {
    const regex = toCommandRegex(command);
    if (regex && regex.test(content)) {
      warnings.push(command);
    }
  }

  return {
    safe: findings.length === 0,
    findings,
    warnings
  };
}
