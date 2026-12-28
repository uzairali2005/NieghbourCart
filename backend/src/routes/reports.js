import { Router } from 'express';
import { pool } from '../config/db.js';
import { date, fail } from '../validators/index.js';

const router = Router();
// The day in Pakistan, whatever time zone the server uses
const inRange = (column) => `(${column} AT TIME ZONE 'Asia/Karachi')::date BETWEEN $1::date AND $2::date`;

router.get('/', async (req, res) => {
  const range = [date(req.query.from, 'From date'), date(req.query.to, 'To date')];
  if (range[0] > range[1]) fail('The From date must not be after the To date.');

  const totals = await pool.query(
    `SELECT
       (SELECT count(*) FROM orders WHERE ${inRange('created_at')})::int AS orders_placed,
       (SELECT count(*) FROM deliveries WHERE outcome = 'Delivered' AND ${inRange('ended_at')})::int AS delivered,
       (SELECT count(*) FROM deliveries WHERE outcome = 'Failed' AND ${inRange('ended_at')})::int AS failed,
       (SELECT count(DISTINCT order_id) FROM order_history
         WHERE new_status = 'Cancelled' AND ${inRange('changed_at')})::int AS cancelled,
       (SELECT COALESCE(sum(amount_collected), 0) FROM payments WHERE ${inRange('collected_at')}) AS cash_collected,
       (SELECT COALESCE(sum(amount_collected), 0) FROM payments WHERE ${inRange('verified_at')}) AS cash_verified`,
    range);
  const riders = await pool.query(
    `SELECT r.rider_id, r.name,
       count(*) FILTER (WHERE d.outcome = 'Delivered')::int AS delivered,
       count(*) FILTER (WHERE d.outcome = 'Failed')::int AS failed,
       COALESCE(sum(p.amount_collected) FILTER (WHERE d.outcome = 'Delivered'), 0) AS cash_collected,
       COALESCE(sum(p.amount_collected) FILTER (
         WHERE d.outcome = 'Delivered' AND p.payment_status <> 'Verified'), 0) AS cash_unverified
     FROM deliveries d
     JOIN riders r USING (rider_id)
     LEFT JOIN payments p ON p.order_id = d.order_id
     WHERE d.outcome IN ('Delivered', 'Failed') AND ${inRange('d.ended_at')}
     GROUP BY r.rider_id, r.name ORDER BY r.name`,
    range);
  res.json({ success: true, data: { totals: totals.rows[0], riders: riders.rows } });
});

export default router;
