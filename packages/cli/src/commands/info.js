import fs from 'fs';
import path from 'path';
import { Command } from 'commander';
import chalk from 'chalk';
import { getRegistryData, findSkill } from './_helpers.js';

export function infoCommand() {
  const command = new Command('info')
    .description('Show detailed information about a skill')
    .argument('<skill>', 'Skill name (e.g. git/commit)')
    .option('-r, --registry <name>', 'Registry name override')
    .action((skillQuery, options) => {
      const { registryBase, data } = getRegistryData(options.registry);
      const skill = findSkill(data.skills, skillQuery);

      if (!skill) {
        console.error(chalk.red(`Skill not found: ${skillQuery}`));
        process.exitCode = 1;
        return;
      }

      // Load full metadata
      const metadataPath = path.join(registryBase, skill.path, 'metadata.json');
      let metadata = skill;
      if (fs.existsSync(metadataPath)) {
        try {
          metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
        } catch (error) { console.warn(`Warning: could not parse metadata.json: ${error.message}`); }
      }

      // Print info
      console.log(`\n${chalk.bold.green(metadata.name)} ${chalk.gray('v' + metadata.version)}`);
      console.log(`${metadata.description}\n`);
      console.log(`${chalk.bold('Trigger:')}    ${metadata.trigger}`);
      console.log(`${chalk.bold('Type:')}       ${metadata.type || 'atomic'}`);
      console.log(`${chalk.bold('Tags:')}       ${(metadata.tags || []).join(', ')}`);
      console.log(`${chalk.bold('Author:')}     ${metadata.author || 'unknown'}`);
      console.log(`${chalk.bold('Risk:')}       ${metadata.risk_level || 'unset'}`);

      if (metadata.examples && metadata.examples.length > 0) {
        console.log(`${chalk.bold('Examples:')}`);
        metadata.examples.forEach(ex => console.log(`  ${chalk.cyan(ex)}`));
      }

      if (metadata.safety_policy) {
        const sp = metadata.safety_policy;
        console.log(`${chalk.bold('Approval:')}   ${sp.require_approval ? chalk.yellow('required') : 'not required'}`);
        if (sp.dangerous_commands && sp.dangerous_commands.length > 0) {
          console.log(`${chalk.bold('Blocked:')}    ${sp.dangerous_commands.join(', ')}`);
        }
      }

      if (metadata.execution_limits) {
        const el = metadata.execution_limits;
        console.log(`${chalk.bold('Limits:')}     max_steps=${el.max_steps}, timeout=${el.max_runtime_ms}ms, retries=${el.max_retries}`);
      }

      // Show README if available
      const readmePath = path.join(registryBase, skill.path, 'README.md');
      if (fs.existsSync(readmePath)) {
        const readme = fs.readFileSync(readmePath, 'utf8');
        console.log(`\n${chalk.gray('─'.repeat(60))}`);
        console.log(readme);
      }

      console.log();
    });

  return command;
}
