// Usage: npm run create-user -- Admin     (or Rider)
import { createInterface } from 'node:readline/promises';
import { pool } from '../src/config/db.js';
import { createUser } from '../src/services/authService.js';

const role = process.argv[2];
if (role !== 'Admin' && role !== 'Rider') {
  console.error('Say which role: npm run create-user -- Admin');
  process.exit(1);
}
const rl = createInterface({ input: process.stdin, output: process.stdout });
const username = await rl.question('Username: ');
const password = await rl.question('Password (8+ characters, it will be visible): ');
rl.close();

try {
  const user = await createUser(username, password, role);
  console.log(`Created ${user.role} "${user.username}".`);
} catch (err) {
  console.error(err.code === '23505' ? 'That username already exists.' : err.message);
  process.exitCode = 1;
}
await pool.end();
