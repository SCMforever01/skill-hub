import fs from 'fs';
import path from 'path';
import { Command } from 'commander';
import chalk from 'chalk';
import { resolveInstallDir, resolveLockPath, loadLock, saveLock, skillFileName } from './_helpers.js';

export function uninstallCommand() {
  const command = new Command('uninstall')
    .description('Uninstall a skill')
    .argument('<skill>', 'Skill name (e.g. git/commit)')
    .option('-g, --global', 'Uninstall from ~/.claude/skills')
    .action((skillName, options) => {
      const scope = options.global ? 'global' : 'project';
      const lock = loadLock(scope);
      const entry = lock.installed.find(item => item.name === skillName);

      if (!entry) {
        console.error(chalk.red(`Skill not installed (${scope}): ${skillName}`));
        process.exitCode = 1;
        return;
      }

      // Remove the .md file
      const installDir = resolveInstallDir(scope);
      const filePath = path.join(installDir, skillFileName(skillName));
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }

      // Remove from lock
      lock.installed = lock.installed.filter(item => item.name !== skillName);
      saveLock(lock, scope);

      console.log(chalk.green(`✓ Uninstalled ${skillName} (${scope})`));
    });

  return command;
}
