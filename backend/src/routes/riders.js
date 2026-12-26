import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { transaction } from '../config/transaction.js';
import { checkNewPassword, createUser } from '../services/authService.js';
import { fail, id, oneOf, phone, text } from '../validators/index.js';

const router = Router();
const AVAILABILITY = ['Available', 'Unavailable'];
const SELECT = `SELECT r.*, u.username, u.account_status,
                  (SELECT count(*)::int FROM deliveries d
                   WHERE d.rider_id = r.rider_id AND d.outcome = 'In Progress') AS active_orders
                FROM riders r JOIN users u USING (user_id)`;

async function findRider(riderId, db = pool) {
  const { rows } = await db.query(`${SELECT} WHERE r.rider_id = $1`, [id(riderId)]);
  if (!rows[0]) fail('Rider not found.', 404);
  return rows[0];
}

router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `${SELECT} WHERE r.name ILIKE $1 OR r.phone ILIKE $1 ORDER BY r.name`,
    [`%${String(req.query.search ?? '')}%`]);
  res.json({ success: true, data: rows });
});

// Creates the login account and the rider profile together
router.post('/', async (req, res) => {
  const b = req.body ?? {};
  const name = text(b.name, 'Name', { max: 100 });
  const number = phone(b.phone);
  const riderId = await transaction(async (db) => {
    const user = await createUser(b.username, b.password, 'Rider', db);
    const { rows } = await db.query(
      'INSERT INTO riders (user_id, name, phone) VALUES ($1, $2, $3) RETURNING rider_id',
      [user.user_id, name, number]);
    return rows[0].rider_id;
  });
  res.status(201).json({ success: true, data: await findRider(riderId) });
});

router.put('/:id', async (req, res) => {
  const rider = await findRider(req.params.id);
  const b = req.body ?? {};
  const name = text(b.name, 'Name', { max: 100 });
  const number = phone(b.phone);
  const status = oneOf(b.account_status, ['Active', 'Inactive'], 'account status');
  if (status === 'Inactive' && rider.active_orders > 0) {
    fail('Reassign this Rider’s active orders before deactivating.', 409);
  }
  await transaction(async (db) => {
    await db.query(
      `UPDATE riders SET name = $1, phone = $2,
         availability_status = CASE WHEN $3 = 'Inactive' THEN 'Unavailable' ELSE availability_status END
       WHERE rider_id = $4`,
      [name, number, status, rider.rider_id]);
    await db.query('UPDATE users SET account_status = $1 WHERE user_id = $2', [status, rider.user_id]);
  });
  res.json({ success: true, data: await findRider(rider.rider_id) });
});

router.patch('/:id/availability', async (req, res) => {
  const rider = await findRider(req.params.id);
  const availability = oneOf(req.body?.availability_status, AVAILABILITY, 'availability');
  if (rider.account_status !== 'Active' && availability === 'Available') {
    fail('A deactivated Rider cannot be set to Available.');
  }
  await pool.query('UPDATE riders SET availability_status = $1 WHERE rider_id = $2',
    [availability, rider.rider_id]);
  res.json({ success: true, data: await findRider(rider.rider_id) });
});

router.post('/:id/reset-password', async (req, res) => {
  const rider = await findRider(req.params.id);
  const password = req.body?.password;
  checkNewPassword(rider.username, password);
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    'UPDATE users SET password_hash = $1, failed_attempts = 0, locked_until = NULL WHERE user_id = $2',
    [hash, rider.user_id]);
  // Log the Rider out everywhere
  await pool.query("DELETE FROM session WHERE sess->>'userId' = $1", [String(rider.user_id)]);
  res.json({ success: true, message: 'Password changed.' });
});

// Only for a Rider added by mistake. One with delivery history must be deactivated instead.
router.delete('/:id', async (req, res) => {
  const rider = await findRider(req.params.id);
  // Deleting the login also deletes the Rider profile
  await pool.query('DELETE FROM users WHERE user_id = $1', [rider.user_id]);
  await pool.query("DELETE FROM session WHERE sess->>'userId' = $1", [String(rider.user_id)]);
  res.json({ success: true, message: 'Rider deleted.' });
});

export default router;
