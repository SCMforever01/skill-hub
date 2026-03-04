import { Command } from 'commander';
import { searchCommand } from './commands/search.js';
import { installCommand } from './commands/install.js';
import { uninstallCommand } from './commands/uninstall.js';
import { listCommand } from './commands/list.js';
import { updateCommand } from './commands/update.js';
import { newCommand } from './commands/new.js';
import { publishCommand } from './commands/publish.js';
import { runCommand } from './commands/run.js';
import { reviewCommand } from './commands/review.js';
import { evaluateCommand } from './commands/evaluate.js';
import { infoCommand } from './commands/info.js';
import { profileCommand } from './commands/profile.js';
import { registryCommand } from './commands/registry.js';

export const program = new Command();

program
  .name('skill')
  .description('Skill 管理工具 - 安装、搜索、发布 Agent Skills')
  .version('1.0.0');

program.addCommand(searchCommand());
program.addCommand(installCommand());
program.addCommand(uninstallCommand());
program.addCommand(listCommand());
program.addCommand(infoCommand());
program.addCommand(updateCommand());
program.addCommand(newCommand());
program.addCommand(publishCommand());
program.addCommand(runCommand());
program.addCommand(reviewCommand());
program.addCommand(evaluateCommand());
program.addCommand(profileCommand());
program.addCommand(registryCommand());
