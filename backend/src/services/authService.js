import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
// Used when the username does not exist, so both cases take a similar time
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

export function checkNewPassword(username, password) {
  if (typeof username !== 'string' || !username.trim() || username.trim().length > 50
      || typeof password !== 'string' || password.length < 8 || password.length > 72) {
    throw Object.assign(new Error('Username is required and the password must be 8 to 72 characters.'),
      { status: 400, expose: true });
  }
}

export async function createUser(username, password, role, db = pool) {
  checkNewPassword(username, password);
  const hash = await bcrypt.hash(password, 12);
  const { rows } = await db.query(
    `INSERT INTO users (username, password_hash, role) VALUES ($1, $2, $3)
     RETURNING user_id, username, role`,
    [username.trim().toLowerCase(), hash, role]
  );
  return rows[0];
}

// Returns the user if the login is correct, otherwise null
export async function checkLogin(username, password) {
  const { rows } = await pool.query(
    'SELECT *, locked_until > now() AS is_locked FROM users WHERE username = $1',
    [username.trim().toLowerCase()]
  );
  const user = rows[0];
  const matches = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);

  if (!user || user.account_status !== 'Active' || user.is_locked) return null;

  if (!matches) {
    await pool.query(
      `UPDATE users SET
         locked_until = CASE WHEN failed_attempts + 1 >= $2
                             THEN now() + make_interval(mins => $3) ELSE NULL END,
         failed_attempts = CASE WHEN failed_attempts + 1 >= $2
                                THEN 0 ELSE failed_attempts + 1 END
       WHERE user_id = $1`,
      [user.user_id, MAX_ATTEMPTS, LOCK_MINUTES]
    );
    return null;
  }

  await pool.query(
    'UPDATE users SET failed_attempts = 0, locked_until = NULL WHERE user_id = $1',
    [user.user_id]
  );
  return { user_id: user.user_id, username: user.username, role: user.role };
}

// Changing a password needs the current one, and signs out this user's other devices
export async function changePassword(user, current, next, keepSession) {
  checkNewPassword(user.username, next);
  if (typeof current !== 'string' || !(await checkLogin(user.username, current))) {
    throw Object.assign(new Error('The current password is not correct.'), { status: 400, expose: true });
  }
  await pool.query('UPDATE users SET password_hash = $1 WHERE user_id = $2',
    [await bcrypt.hash(next, 12), user.user_id]);
  await pool.query("DELETE FROM session WHERE sess->>'userId' = $1 AND sid <> $2",
    [String(user.user_id), keepSession]);
}
