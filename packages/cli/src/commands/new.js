import fs from 'fs';
import path from 'path';
import { Command } from 'commander';
import chalk from 'chalk';
import { readTemplate } from './_helpers.js';

function fillSkillTemplate(template, values) {
  return template
    .replaceAll('{{skill-name}}', values.skillName)
    .replaceAll('{{trigger}}', values.trigger)
    .replaceAll('{{description}}', values.description)
    .replaceAll('{{tags}}', values.tags.join(', '))
    .replaceAll('{{Title}}', values.title);
}

function fillMetadataTemplate(template, values) {
  return template
    .replaceAll('{{category}}', values.category)
    .replaceAll('{{skill-name}}', values.skillName)
    .replaceAll('{{trigger}}', values.trigger)
    .replaceAll('{{description}}', values.description)
    .replaceAll('{{tag1}}', values.tags[0] || 'general')
    .replaceAll('{{tag2}}', values.tags[1] || 'workflow')
    .replaceAll('{{author}}', values.author)
    .replaceAll('{{date}}', values.date);
}

export function newCommand() {
  const command = new Command('new')
    .description('Create a new skill from templates')
    .argument('<name>', 'Skill path: category/skill-name')
    .option('-d, --description <description>', 'Skill description', 'Describe the skill behavior')
    .option('-t, --tags <tags>', 'Comma separated tags', 'general,workflow')
    .option('-a, --author <author>', 'Author name', 'skill-hub')
    .action((name, options) => {
      if (!name.includes('/')) {
        console.error(chalk.red('Name must be category/skill-name'));
        process.exitCode = 1;
        return;
      }

      const [category, skillName] = name.split('/');
      const title = skillName
        .split('-')
        .map(part => part[0].toUpperCase() + part.slice(1))
        .join(' ');

      const values = {
        category,
        skillName,
        trigger: '/' + skillName,
        description: options.description,
        tags: options.tags.split(',').map(item => item.trim()).filter(Boolean),
        author: options.author,
        date: new Date().toISOString().slice(0, 10),
        title
      };

      const baseDir = path.join(process.cwd(), 'skills', category, skillName);
      if (fs.existsSync(baseDir)) {
        console.error(chalk.red(`Skill already exists: ${baseDir}`));
        process.exitCode = 1;
        return;
      }

      fs.mkdirSync(baseDir, { recursive: true });
      const skillTemplate = readTemplate('templates/skill-template.md');
      const metadataTemplate = readTemplate('templates/metadata-template.json');

      fs.writeFileSync(path.join(baseDir, 'skill.md'), fillSkillTemplate(skillTemplate, values));
      fs.writeFileSync(path.join(baseDir, 'metadata.json'), fillMetadataTemplate(metadataTemplate, values));
      fs.writeFileSync(
        path.join(baseDir, 'README.md'),
        `# ${category}/${skillName}\n\n${options.description}\n\n## Install\n\n\`\`\`bash\nskill install ${category}/${skillName}\n\`\`\`\n`
      );

      console.log(chalk.green(`✓ Created new skill at ${baseDir}`));
    });

  return command;
}
