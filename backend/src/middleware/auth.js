import { pool } from '../config/db.js';

// Is the person logged in, and is the account still active?
export async function requireLogin(req, res, next) {
  const userId = req.session.userId;
  if (!userId) {
    return res.status(401).json({ success: false, message: 'Please log in.' });
  }
  const { rows } = await pool.query(
    `SELECT user_id, username, role FROM users
     WHERE user_id = $1 AND account_status = 'Active'`,
    [userId]
  );
  if (!rows[0]) {
    return res.status(401).json({ success: false, message: 'Please log in.' });
  }
  req.user = rows[0];
  next();
}

// Is the person allowed to do this? Use after requireLogin.
export function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return res.status(403).json({ success: false, message: 'You are not allowed to do this.' });
    }
    next();
  };
}
