import { Command } from 'commander';
import chalk from 'chalk';
import {
  findSkill,
  getRegistryData,
  installSkillFromRegistry,
  loadLock
} from './_helpers.js';

function updateScope(scope, skillName = null, registryName = null) {
  const lock = loadLock(scope);
  const targets = skillName
    ? lock.installed.filter(item => item.name === skillName)
    : lock.installed;

  if (targets.length === 0) {
    console.log(chalk.yellow(`No ${scope} skills to update.`));
    return 0;
  }

  const { registry, registryBase, data } = getRegistryData(registryName);
  let updated = 0;

  targets.forEach(item => {
    const latest = findSkill(data.skills, item.name);
    if (!latest) {
      console.log(chalk.yellow(`Skipped ${item.name}: not found in registry.`));
      return;
    }

    installSkillFromRegistry(latest, registryBase, scope, registry.name);
    console.log(chalk.green(`✓ Updated ${item.name} -> ${latest.version} (${scope})`));
    updated += 1;
  });

  return updated;
}

export function updateCommand() {
  const command = new Command('update')
    .description('Update installed skills from registry')
    .argument('[skill]', 'Optional skill name to update')
    .option('-g, --global', 'Update global skills only')
    .option('-p, --project', 'Update project skills only')
    .option('-r, --registry <name>', 'Registry name override')
    .action((skill, options) => {
      if (options.global && options.project) {
        console.error(chalk.red('Use only one of --global or --project'));
        process.exitCode = 1;
        return;
      }

      let total = 0;
      if (options.global) {
        total += updateScope('global', skill, options.registry);
      } else if (options.project) {
        total += updateScope('project', skill, options.registry);
      } else {
        total += updateScope('project', skill, options.registry);
        total += updateScope('global', skill, options.registry);
      }

      console.log(chalk.gray(`Updated ${total} skill(s).`));
    });

  return command;
}
