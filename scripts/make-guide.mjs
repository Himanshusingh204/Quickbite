import fs from 'node:fs';
import { GUIDE } from '../src/admin/guide.js';

const text = GUIDE.map(([title, rows]) => `## ${title}\n\n${rows.map(([name, path, does, expect]) =>
  `### ${name}${path ? ` (\`${path}\`)` : ''}\n${does}${expect ? `\n\n*What to expect:* ${expect}` : ''}`).join('\n\n')}`).join('\n\n');
fs.writeFileSync('docs/USER_GUIDE.md', `# User guide\n\n${text}\n`);
