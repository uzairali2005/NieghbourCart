import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { fail, id } from '../validators/index.js';

const router = Router();

// Rider: cash that is still with me (no customer details)
router.get('/my', requireRole('Rider'), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT payment_id, order_id, amount_collected, payment_status FROM payments
     WHERE collected_by = $1 AND payment_status = 'Collected' ORDER BY collected_at`,
    [req.user.user_id]);
  res.json({ success: true, data: rows });
});

router.patch('/:id/handover', requireRole('Rider'), async (req, res) => {
  const { rowCount } = await pool.query(
    `UPDATE payments SET payment_status = 'Handed Over', handed_over_at = now()
     WHERE payment_id = $1 AND collected_by = $2 AND payment_status = 'Collected'`,
    [id(req.params.id), req.user.user_id]);
  if (!rowCount) fail('There is no cash to hand over for this payment.', 409);
  res.json({ success: true, message: 'Marked as handed over.' });
});

router.get('/', requireRole('Admin'), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT p.*, r.name AS rider_name FROM payments p
     LEFT JOIN riders r ON r.user_id = p.collected_by
     WHERE p.payment_status IN ('Collected', 'Handed Over', 'Verified')
     ORDER BY p.payment_status = 'Verified', p.collected_at DESC LIMIT 200`);
  res.json({ success: true, data: rows });
});

router.patch('/:id/verify', requireRole('Admin'), async (req, res) => {
  const { rowCount } = await pool.query(
    `UPDATE payments SET payment_status = 'Verified', verified_by = $2, verified_at = now()
     WHERE payment_id = $1 AND payment_status = 'Handed Over'`,
    [id(req.params.id), req.user.user_id]);
  if (!rowCount) fail('Only handed over cash can be verified.', 409);
  res.json({ success: true, message: 'Verified.' });
});

export default router;
