// Usage: npm run reset-password -- <username> "new-password-of-12-or-more-characters"
// For a forgotten password. Run on the machine that holds the database.
import 'dotenv/config';
import { openAuthDB } from '../lib/auth-db.mjs';
import { hashPassword } from './password.mjs';

const [username, password] = process.argv.slice(2);
if (!username || !password || password.length < 12) {
  console.error('Usage: npm run reset-password -- <username> "a-password-of-at-least-12-characters"');
  process.exit(1);
}
const db = openAuthDB(process.env.DATABASE_PATH || './data/menu.sqlite');
const user = db.findByUsername(username);
if (!user) {
  console.error(`No account named "${username}".`);
  process.exit(1);
}
db.setHash(user.id, await hashPassword(password));
db.clearTotp(user.id); // also the way back in after losing the phone
db.endUserSessions(user.id);
console.log(`Password changed for "${username}". Sign in again.`);
