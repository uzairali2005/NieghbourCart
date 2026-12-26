import { Router } from 'express';
import { pool } from '../config/db.js';

const router = Router();

router.get('/', async (req, res) => {
  const today = await pool.query(
    `SELECT order_status, count(*)::int AS total FROM orders
     WHERE (created_at AT TIME ZONE 'Asia/Karachi')::date = (now() AT TIME ZONE 'Asia/Karachi')::date
     GROUP BY order_status`);
  // Active = not finished yet, whatever day it was made
  const active = await pool.query(
    `SELECT o.order_id, o.order_status, o.total_amount, c.name AS customer_name, r.name AS rider_name
     FROM orders o
     JOIN customers c USING (customer_id)
     LEFT JOIN deliveries d ON d.order_id = o.order_id AND d.outcome = 'In Progress'
     LEFT JOIN riders r ON r.rider_id = d.rider_id
     WHERE o.order_status NOT IN ('Delivered', 'Cancelled')
     ORDER BY o.order_id`);
  const cash = await pool.query(
    `SELECT count(*)::int AS total, COALESCE(sum(amount_collected), 0) AS amount
     FROM payments WHERE payment_status IN ('Collected', 'Handed Over')`);
  res.json({ success: true, data: { today: today.rows, active: active.rows, cash: cash.rows[0] } });
});

export default router;
