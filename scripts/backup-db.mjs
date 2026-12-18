// Usage: node scripts/backup-db.mjs [target-file]
// Writes a consistent copy of the menu database (safe while the server runs).
import { DatabaseSync } from 'node:sqlite';
import path from 'path';

const source = process.env.DATABASE_PATH || './data/menu.sqlite';
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const target = process.argv[2] || path.join(path.dirname(source), `menu-backup-${stamp}.sqlite`);

const db = new DatabaseSync(source, { readOnly: true });
db.exec(`VACUUM INTO '${target.replace(/'/g, "''")}'`);
db.close();
console.log('Backup written to', target);
