import fs from 'fs';
import path from 'path';
import { Command } from 'commander';
import chalk from 'chalk';
import { scanForDangerousCommands } from '../safety.js';

const REQUIRED_METADATA_FIELDS = ['name', 'version', 'trigger', 'description', 'tags', 'type'];
const VAGUE_PATTERNS = [
  /\bdo it\b/gi,
  /\bhandle it\b/gi,
  /\bas needed\b/gi,
  /\bif applicable\b/gi,
  /\bsomehow\b/gi
];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function sectionContent(content, sectionTitle) {
  const escaped = sectionTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`## ${escaped}\\n([\\s\\S]*?)(?=\\n## |\\n---|\\n$)`);
  const match = content.match(regex);
  return match ? match[1] : null;
}

function countVagueLanguage(content) {
  return VAGUE_PATTERNS.reduce((sum, regex) => {
    const matches = content.match(regex);
    return sum + (matches ? matches.length : 0);
  }, 0);
}

function evaluateSkill(skillDir) {
  const metadataPath = path.join(skillDir, 'metadata.json');
  const skillPath = path.join(skillDir, 'skill.md');
  const testScenariosPath = path.join(skillDir, 'test-scenarios.yml');
  const readmePath = path.join(skillDir, 'README.md');

  if (!fs.existsSync(metadataPath)) {
    throw new Error('Missing metadata.json');
  }
  if (!fs.existsSync(skillPath)) {
    throw new Error('Missing skill.md');
  }

  const metadata = readJson(metadataPath);
  const content = fs.readFileSync(skillPath, 'utf8');

  let score = 10;
  const suggestions = [];

  const missingMetadata = REQUIRED_METADATA_FIELDS.filter(field => metadata[field] === undefined);
  score -= missingMetadata.length * 0.5;

  if (!metadata.risk_level) {
    score -= 0.5;
    suggestions.push('Set metadata.risk_level to low, medium, or high.');
  }
  if (!metadata.safety_policy) {
    score -= 0.5;
    suggestions.push('Add metadata.safety_policy for runtime guardrails.');
  }
  if (!metadata.execution_limits) {
    score -= 0.5;
    suggestions.push('Add metadata.execution_limits to constrain runtime behavior.');
  }

  const hasFrontmatter = content.startsWith('---') && content.split(/\r?\n/).slice(1).includes('---');
  if (!hasFrontmatter) {
    score -= 2;
    suggestions.push('Add YAML frontmatter at the top of skill.md.');
  }

  const stepHeaders = content.match(/^###\s+Step\s+\d+[:\s]/gm) || [];
  if (stepHeaders.length < 3) {
    score -= 1;
    suggestions.push('Add at least 3 explicit "### Step N:" sections.');
  }

  const codeBlocks = content.match(/```[\s\S]*?```/g) || [];
  if (codeBlocks.length === 0) {
    score -= 1;
    suggestions.push('Add at least one code block with concrete command examples.');
  }

  const constraintsSection = sectionContent(content, 'Constraints');
  if (!constraintsSection) {
    score -= 1.5;
    suggestions.push('Add a "## Constraints" section with explicit rules.');
  }

  const errorHandlingSection = sectionContent(content, 'Error Handling');
  if (!errorHandlingSection) {
    score -= 1.5;
    suggestions.push('Add a "## Error Handling" section with expected failures and responses.');
  }

  const vagueCount = countVagueLanguage(content);
  if (vagueCount > 0) {
    score -= vagueCount * 0.3;
    suggestions.push('Replace vague phrases with concrete, testable instructions.');
  }

  const safety = scanForDangerousCommands(content, metadata);
  if (safety.findings.length > 0) {
    score -= safety.findings.length * 1.5;
    suggestions.push('Remove dangerous command patterns blocked by safety policy.');
  }

  if (fs.existsSync(testScenariosPath)) {
    score += 0.5;
  } else {
    suggestions.push('Add test-scenarios.yml for automated testing.');
  }

  if (fs.existsSync(readmePath)) {
    score += 0.3;
  }

  if (metadata.risk_level) {
    score += 0.2;
  }

  const riskLevel = String(metadata.risk_level || '').toLowerCase();
  if ((riskLevel === 'medium' || riskLevel === 'high') && metadata.safety_policy?.require_approval !== undefined) {
    score += 0.3;
  }

  score = Math.max(0, Math.min(10, Math.round(score * 10) / 10));

  return {
    metadata,
    score,
    passed: score >= 7,
    missingMetadata,
    hasFrontmatter,
    steps: stepHeaders.length,
    codeBlocks: codeBlocks.length,
    constraintsCount: constraintsSection
      ? constraintsSection.split('\n').filter(line => line.trim().startsWith('-')).length
      : 0,
    hasConstraints: Boolean(constraintsSection),
    hasErrorHandling: Boolean(errorHandlingSection),
    vagueCount,
    safety,
    hasTestScenarios: fs.existsSync(testScenariosPath),
    suggestions: [...new Set(suggestions)]
  };
}

export function evaluateCommand() {
  const command = new Command('evaluate')
    .description('Evaluate skill quality and safety score')
    .argument('<skillDir>', 'Path to skill directory (e.g. skills/git/commit)')
    .action(skillDir => {
      const resolved = path.isAbsolute(skillDir) ? skillDir : path.join(process.cwd(), skillDir);
      if (!fs.existsSync(resolved)) {
        console.error(chalk.red(`Skill directory not found: ${resolved}`));
        process.exitCode = 1;
        return;
      }

      try {
        const result = evaluateSkill(resolved);
        const metadata = result.metadata;
        const scoreColor = result.passed ? chalk.green : chalk.red;

        console.log(chalk.bold('Skill Evaluation Report'));
        console.log(chalk.gray('══════════════════════'));
        console.log(`Skill:    ${metadata.name || 'unknown'}`);
        console.log(`Version:  ${metadata.version || 'unknown'}`);
        console.log(`Risk:     ${metadata.risk_level || 'unset'}`);
        console.log('');
        console.log(`Quality Score: ${scoreColor(`${result.score} / 10`)}  ${result.passed ? chalk.green('PASSED') : chalk.red('FAILED')}`);
        console.log('');

        if (result.missingMetadata.length === 0) {
          console.log(chalk.green('✅ Metadata complete'));
        } else {
          console.log(chalk.yellow(`⚠️  Metadata missing: ${result.missingMetadata.join(', ')}`));
        }

        if (result.hasFrontmatter) {
          console.log(chalk.green('✅ Frontmatter present'));
        } else {
          console.log(chalk.yellow('⚠️  Frontmatter missing'));
        }

        console.log(chalk.green(`✅ ${result.steps} execution steps`));

        if (result.vagueCount > 0) {
          console.log(chalk.yellow(`⚠️  Vague language: ${result.vagueCount} pattern(s)`));
        } else {
          console.log(chalk.green('✅ Vague language: none detected'));
        }

        if (result.hasConstraints) {
          console.log(chalk.green(`✅ Constraints section present (${result.constraintsCount} rules)`));
        } else {
          console.log(chalk.yellow('⚠️  Constraints section missing'));
        }

        if (result.hasErrorHandling) {
          console.log(chalk.green('✅ Error handling section present'));
        } else {
          console.log(chalk.yellow('⚠️  Error handling section missing'));
        }

        if (result.safety.findings.length === 0) {
          console.log(chalk.green('✅ Safety scan passed'));
        } else {
          console.log(chalk.red(`❌ Safety scan found dangerous commands: ${result.safety.findings.join(', ')}`));
        }

        if (result.suggestions.length > 0) {
          console.log('');
          console.log(chalk.bold('Suggestions:'));
          result.suggestions.forEach(suggestion => {
            console.log(`  ${chalk.cyan('→')} ${suggestion}`);
          });
        }

        if (!result.passed) {
          process.exitCode = 1;
        }
      } catch (error) {
        console.error(chalk.red(`Evaluation failed: ${error.message}`));
        process.exitCode = 1;
      }
    });

  return command;
}
