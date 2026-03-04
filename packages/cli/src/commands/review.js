import fs from 'fs';
import path from 'path';
import { Command } from 'commander';
import chalk from 'chalk';

const REQUIRED_METADATA_FIELDS = ['name', 'version', 'trigger', 'description', 'tags', 'type'];
const DANGER_PATTERNS = [
  { name: 'rm -rf', regex: /rm\s+-rf\b/i },
  { name: 'curl|sh', regex: /curl[^\n|]*\|\s*(sh|bash)\b/i },
  { name: 'eval()', regex: /\beval\s*\(/i },
  { name: 'mkfs', regex: /\bmkfs(\.[\w-]+)?\b/i },
  { name: 'dd of=/dev/', regex: /\bdd\s+if=.*\sof=\/dev\//i },
  { name: 'chmod 777', regex: /\bchmod\s+777\b/i },
  { name: 'git push --force', regex: /\bgit\s+push\s+--force\b/i },
];
const VAGUE_PHRASES = [
  /\bdo it\b/i,
  /\bhandle it\b/i,
  /\bas needed\b/i,
  /\bif applicable\b/i,
  /\bsomehow\b/i,
  /\bappropriate\b/i,
];

function reviewSkillDir(skillDir) {
  const metadataPath = path.join(skillDir, 'metadata.json');
  const skillPath = path.join(skillDir, 'skill.md');
  const issues = [];
  const suggestions = [];
  let score = 10;

  // 1. Check files exist
  if (!fs.existsSync(metadataPath)) {
    issues.push({ severity: 'critical', message: 'Missing metadata.json' });
    score -= 3;
  }
  if (!fs.existsSync(skillPath)) {
    issues.push({ severity: 'critical', message: 'Missing skill.md' });
    score -= 3;
    return { score: Math.max(0, score), issues, suggestions, passed: false };
  }

  const content = fs.readFileSync(skillPath, 'utf8');

  // 2. Check frontmatter
  if (!content.startsWith('---')) {
    issues.push({ severity: 'critical', message: 'skill.md missing YAML frontmatter' });
    score -= 2;
  }

  // 3. Check metadata fields
  if (fs.existsSync(metadataPath)) {
    let metadata;
    try {
      metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    } catch {
      issues.push({ severity: 'critical', message: 'metadata.json is not valid JSON' });
      score -= 2;
      metadata = null;
    }

    if (metadata) {
      const missing = REQUIRED_METADATA_FIELDS.filter(f => !(f in metadata));
      if (missing.length > 0) {
        issues.push({ severity: 'major', message: `metadata.json missing fields: ${missing.join(', ')}` });
        score -= missing.length * 0.5;
      }

      if (!metadata.risk_level) {
        suggestions.push('Add risk_level field (low/medium/high) to metadata.json');
      }
      if (!metadata.safety_policy) {
        suggestions.push('Add safety_policy to metadata.json for runtime enforcement');
      }
      if (!metadata.execution_limits) {
        suggestions.push('Add execution_limits to metadata.json for loop protection');
      }
    }
  }

  // 4. Check step specificity
  const stepHeaders = content.match(/^###\s+Step\s+\d+:/gm) || [];
  if (stepHeaders.length < 3) {
    issues.push({ severity: 'major', message: `Only ${stepHeaders.length} steps found; recommend at least 3 explicit steps` });
    score -= 1;
  }

  const codeBlocks = content.match(/```(?:bash|sh|zsh)?\n[\s\S]*?```/g) || [];
  if (codeBlocks.length === 0) {
    issues.push({ severity: 'major', message: 'No command examples (```bash blocks) found in steps' });
    score -= 1;
  }

  // 5. Check constraints
  const constraintsMatch = content.match(/## Constraints\n([\s\S]*?)(?=\n## |\n---|\n$)/);
  if (!constraintsMatch) {
    issues.push({ severity: 'major', message: 'Missing "## Constraints" section' });
    score -= 1.5;
  } else {
    const bullets = constraintsMatch[1].split('\n').filter(l => l.trim().startsWith('-'));
    if (bullets.length < 3) {
      issues.push({ severity: 'minor', message: `Only ${bullets.length} constraints; recommend at least 3` });
      score -= 0.5;
    }
  }

  // 6. Check error handling
  const errorMatch = content.match(/## Error Handling\n([\s\S]*?)(?=\n## |\n---|\n$)/);
  if (!errorMatch) {
    issues.push({ severity: 'major', message: 'Missing "## Error Handling" section' });
    score -= 1.5;
  } else {
    const tableRows = errorMatch[1].split('\n').filter(l => l.trim().startsWith('|') && !l.includes('---'));
    if (tableRows.length < 3) {
      issues.push({ severity: 'minor', message: 'Error handling table should have header + at least 2 error rows' });
      score -= 0.5;
    }
  }

  // 7. Danger scan
  const dangerFindings = [];
  for (const pattern of DANGER_PATTERNS) {
    if (pattern.regex.test(content)) {
      dangerFindings.push(pattern.name);
    }
  }
  if (dangerFindings.length > 0) {
    issues.push({ severity: 'critical', message: `Dangerous command patterns detected: ${dangerFindings.join(', ')}` });
    score -= dangerFindings.length * 1.5;
  }

  // 8. Vague language check
  const vagueHits = VAGUE_PHRASES.filter(p => p.test(content));
  if (vagueHits.length > 0) {
    issues.push({ severity: 'minor', message: `Vague language detected (${vagueHits.length} patterns); replace with specific actions` });
    score -= vagueHits.length * 0.3;
  }

  score = Math.max(0, Math.min(10, Math.round(score * 10) / 10));
  const passed = score >= 7 && !issues.some(i => i.severity === 'critical');

  return { score, issues, suggestions, passed };
}

export function reviewCommand() {
  const command = new Command('review')
    .description('Review a skill for quality before publishing')
    .argument('<skillDir>', 'Path to skill directory (e.g. skills/git/commit)')
    .action(skillDir => {
      const resolved = path.isAbsolute(skillDir) ? skillDir : path.join(process.cwd(), skillDir);
      if (!fs.existsSync(resolved)) {
        console.error(chalk.red(`Skill directory not found: ${resolved}`));
        process.exitCode = 1;
        return;
      }

      const result = reviewSkillDir(resolved);

      // Print report
      const scoreColor = result.score >= 7 ? chalk.green : result.score >= 4 ? chalk.yellow : chalk.red;
      console.log(`\n${chalk.bold('Skill Review Report')}`);
      console.log(`Score: ${scoreColor(result.score + ' / 10')}  ${result.passed ? chalk.green('PASSED') : chalk.red('FAILED')}\n`);

      if (result.issues.length > 0) {
        console.log(chalk.bold('Issues:'));
        result.issues.forEach(i => {
          const icon = i.severity === 'critical' ? chalk.red('❌') : i.severity === 'major' ? chalk.yellow('⚠️') : chalk.gray('💡');
          console.log(`  ${icon} [${i.severity}] ${i.message}`);
        });
        console.log();
      }

      if (result.suggestions.length > 0) {
        console.log(chalk.bold('Suggestions:'));
        result.suggestions.forEach(s => {
          console.log(`  ${chalk.cyan('→')} ${s}`);
        });
        console.log();
      }

      if (!result.passed) {
        process.exitCode = 1;
      }
    });

  return command;
}
