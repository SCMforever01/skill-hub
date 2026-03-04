import { Command } from 'commander';
import chalk from 'chalk';
import { loadLock } from './_helpers.js';

function printLock(lockData, title) {
  console.log(chalk.cyan(title));
  if (lockData.installed.length === 0) {
    console.log(chalk.gray('  (none)'));
    return;
  }

  lockData.installed
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .forEach(skill => {
      console.log(`  - ${skill.name}@${skill.version} [${skill.scope}] (${skill.registry})`);
    });
}

export function listCommand() {
  const command = new Command('list')
    .description('List installed skills')
    .option('-g, --global', 'List global skills only')
    .option('-p, --project', 'List project skills only')
    .action(options => {
      if (options.global && options.project) {
        console.error(chalk.red('Use only one of --global or --project'));
        process.exitCode = 1;
        return;
      }

      if (options.global) {
        printLock(loadLock('global'), 'Global skills');
        return;
      }

      if (options.project) {
        printLock(loadLock('project'), 'Project skills');
        return;
      }

      printLock(loadLock('project'), 'Project skills');
      printLock(loadLock('global'), 'Global skills');
    });

  return command;
}
