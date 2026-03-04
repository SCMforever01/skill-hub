import { Command } from 'commander';
import chalk from 'chalk';
import { loadConfig, saveConfig } from '../config.js';

function normalizeRegistries(config) {
  return [...config.registries].sort((a, b) => a.priority - b.priority);
}

export function registryCommand() {
  const command = new Command('registry').description('Manage skill registries');

  command
    .command('list')
    .description('List configured registries')
    .action(() => {
      const config = loadConfig();
      const registries = normalizeRegistries(config);

      registries.forEach(item => {
        console.log(`${item.priority}. ${chalk.green(item.name)} -> ${item.url}`);
      });
    });

  command
    .command('add')
    .description('Add a new registry')
    .argument('<name>', 'Registry name')
    .argument('<url>', 'Registry URL')
    .option('--priority <number>', 'Priority (lower is higher priority)', value => Number(value), 10)
    .option('--local-path <path>', 'Optional local checkout path')
    .action((name, url, options) => {
      const config = loadConfig();
      const exists = config.registries.some(item => item.name === name);
      if (exists) {
        console.error(chalk.red(`Registry already exists: ${name}`));
        process.exitCode = 1;
        return;
      }

      config.registries.push({
        name,
        url,
        priority: options.priority,
        ...(options.localPath ? { localPath: options.localPath } : {})
      });
      saveConfig(config);
      console.log(chalk.green(`✓ Added registry ${name}`));
    });

  command
    .command('remove')
    .description('Remove a registry by name')
    .argument('<name>', 'Registry name')
    .action(name => {
      const config = loadConfig();
      const next = config.registries.filter(item => item.name !== name);
      if (next.length === config.registries.length) {
        console.error(chalk.red(`Registry not found: ${name}`));
        process.exitCode = 1;
        return;
      }

      config.registries = next;
      saveConfig(config);
      console.log(chalk.green(`✓ Removed registry ${name}`));
    });

  return command;
}
