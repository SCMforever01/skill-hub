import { Command } from 'commander';
import chalk from 'chalk';
import {
  findSkill,
  fetchJson,
  getRegistryData,
  installSkillFromRegistry
} from './_helpers.js';

export function profileCommand() {
  const command = new Command('profile').description('Manage team skill profiles');

  command
    .command('apply')
    .description('Apply profile from local path or URL')
    .argument('<source>', 'Profile JSON source (path or URL)')
    .option('-r, --registry <name>', 'Registry name override')
    .action(async (source, options) => {
      try {
        const profile = await fetchJson(source);
        if (!Array.isArray(profile.skills)) {
          throw new Error('Profile must include skills[]');
        }

        const { registry, registryBase, data } = getRegistryData(options.registry);
        let installedCount = 0;

        for (const item of profile.skills) {
          const matched = findSkill(data.skills, item.name);
          if (!matched) {
            console.log(chalk.yellow(`Skipped ${item.name}: not found in registry.`));
            continue;
          }

          const scope = item.scope === 'global' ? 'global' : 'project';
          installSkillFromRegistry(matched, registryBase, scope, registry.name);
          console.log(chalk.green(`✓ ${matched.name}@${matched.version} (${scope})`));
          installedCount += 1;
        }

        console.log(chalk.gray(`Applied profile ${profile.profile || 'unknown'}: installed ${installedCount} skill(s).`));
      } catch (error) {
        console.error(chalk.red(`Failed to apply profile: ${error.message}`));
        process.exitCode = 1;
      }
    });

  return command;
}
