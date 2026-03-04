import { Command } from 'commander';
import chalk from 'chalk';
import { getRegistryData } from './_helpers.js';

export function searchCommand() {
  const command = new Command('search')
    .description('Search skills from registry')
    .argument('[query]', 'Skill name, trigger, or tag keyword')
    .option('-r, --registry <name>', 'Registry name override')
    .action((query, options) => {
      const { data } = getRegistryData(options.registry);
      const keyword = (query || '').toLowerCase();

      const skills = data.skills.filter(skill => {
        if (!keyword) return true;
        const name = (skill.name || '').toLowerCase();
        const trigger = (skill.trigger || '').toLowerCase();
        const description = (skill.description || '').toLowerCase();
        const tags = Array.isArray(skill.tags) ? skill.tags : [];
        return (
          name.includes(keyword) ||
          trigger.includes(keyword) ||
          description.includes(keyword) ||
          tags.some(tag => String(tag).toLowerCase().includes(keyword))
        );
      });

      if (skills.length === 0) {
        console.log(chalk.yellow('No skills matched your query.'));
        return;
      }

      skills.forEach(skill => {
        console.log(`${chalk.green(skill.name)}  ${skill.version}  ${skill.trigger}  ${skill.description}`);
      });
      console.log(chalk.gray(`Found ${skills.length} skill(s).`));
    });

  return command;
}
