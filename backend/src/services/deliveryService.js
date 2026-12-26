import { pool } from '../config/db.js';
import { transaction } from '../config/transaction.js';
import { fail, id, number, oneOf, text } from '../validators/index.js';
import { addHistory, lockOrder } from './orderService.js';

export const MAX_ACTIVE = 3;

export async function assignRider(orderId, riderId, adminId) {
  const rider = id(riderId, 'Rider');
  await transaction(async (db) => {
    const order = await lockOrder(db, orderId);
    if (!['Confirmed', 'Assigned', 'Failed Delivery'].includes(order.order_status)) {
      fail('A Rider cannot be assigned to this order now.', 409);
    }
    // Locking the Rider stops two assignments passing the limit together
    const { rows } = await db.query(
      `SELECT r.name, r.availability_status, u.account_status
       FROM riders r JOIN users u USING (user_id) WHERE r.rider_id = $1 FOR UPDATE OF r`, [rider]);
    if (!rows[0]) fail('Rider not found.', 404);
    if (rows[0].account_status !== 'Active' || rows[0].availability_status !== 'Available') {
      fail('This Rider is not available.', 409);
    }
    const active = await db.query(
      `SELECT count(*)::int AS total, count(*) FILTER (WHERE order_id = $2)::int AS same
       FROM deliveries WHERE rider_id = $1 AND outcome = 'In Progress'`, [rider, order.order_id]);
    if (active.rows[0].same) fail('This Rider already has this order.', 409);
    if (active.rows[0].total >= MAX_ACTIVE) {
      fail(`This Rider already has ${MAX_ACTIVE} active orders.`, 409);
    }
    await db.query(
      `UPDATE deliveries SET outcome = 'Reassigned', ended_at = now()
       WHERE order_id = $1 AND outcome = 'In Progress'`, [order.order_id]);
    await db.query('INSERT INTO deliveries (order_id, rider_id) VALUES ($1, $2)', [order.order_id, rider]);
    await db.query("UPDATE orders SET order_status = 'Assigned' WHERE order_id = $1", [order.order_id]);
    await addHistory(db, order.order_id, order.order_status, 'Assigned', adminId, `Rider: ${rows[0].name}`);
  });
}

// A Rider sees customer details only for their own active deliveries
export async function myDeliveries(userId) {
  const { rows } = await pool.query(
    `SELECT d.delivery_id, o.order_id, o.order_status, o.delivery_address, o.landmark,
            o.delivery_note, o.contact_phone, o.total_amount,
            c.name AS customer_name, s.shop_name, s.address AS shop_address,
            (SELECT json_agg(json_build_object('name', product_name, 'quantity', quantity,
                    'unit', unit, 'substitute', allow_substitute) ORDER BY order_item_id)
             FROM order_items i WHERE i.order_id = o.order_id) AS items
     FROM deliveries d
     JOIN riders r USING (rider_id)
     JOIN orders o USING (order_id)
     JOIN customers c USING (customer_id)
     JOIN shops s USING (shop_id)
     WHERE r.user_id = $1 AND d.outcome = 'In Progress'
     ORDER BY d.assigned_at`, [userId]);
  return rows;
}

// Finished deliveries. No customer details, because the delivery is no longer active.
export async function myHistory(userId) {
  const { rows } = await pool.query(
    `SELECT d.delivery_id, d.ended_at, o.order_id, z.zone_name,
            p.amount_collected, p.payment_status
     FROM deliveries d
     JOIN riders r USING (rider_id)
     JOIN orders o USING (order_id)
     JOIN zones z USING (zone_id)
     JOIN payments p USING (order_id)
     WHERE r.user_id = $1 AND d.outcome = 'Delivered'
     ORDER BY d.ended_at DESC LIMIT 50`, [userId]);
  return rows;
}

// Finds the Rider's own active attempt and locks its order
async function lockOwnDelivery(db, deliveryId, userId) {
  const query = `SELECT d.* FROM deliveries d JOIN riders r USING (rider_id)
                 WHERE d.delivery_id = $1 AND r.user_id = $2 AND d.outcome = 'In Progress'`;
  const params = [id(deliveryId), userId];
  const first = await db.query(query, params);
  if (!first.rows[0]) fail('Delivery not found.', 404);
  const order = await lockOrder(db, first.rows[0].order_id);
  // Check again: the Admin may have reassigned it while we waited
  const again = await db.query(query, params);
  if (!again.rows[0]) fail('Delivery not found.', 404);
  return order;
}

// Each status can only be reached from the one before it
const PREVIOUS = { 'Picked Up': 'Assigned', 'Out for Delivery': 'Picked Up', Delivered: 'Out for Delivery' };

export async function updateStatus(deliveryId, body, userId) {
  const status = oneOf(body.status, Object.keys(PREVIOUS), 'status');
  await transaction(async (db) => {
    const order = await lockOwnDelivery(db, deliveryId, userId);
    if (order.order_status !== PREVIOUS[status]) {
      fail(`The order must be "${PREVIOUS[status]}" first.`, 409);
    }
    let note = null;
    if (status === 'Delivered') {
      const amount = number(body.amount_collected, 'Cash collected');
      const different = amount !== Number(order.total_amount);
      const reason = text(body.difference_reason, 'Reason for the different amount',
        { required: different });
      await db.query(
        `UPDATE payments SET amount_collected = $1, difference_reason = $2,
           payment_status = 'Collected', collected_by = $3, collected_at = now()
         WHERE order_id = $4`, [amount, different ? reason : null, userId, order.order_id]);
      note = `Cash collected: PKR ${amount.toFixed(2)}`;
      await db.query(
        "UPDATE deliveries SET outcome = 'Delivered', ended_at = now() WHERE delivery_id = $1",
        [id(deliveryId)]);
    }
    if (status === 'Picked Up') {
      await db.query('UPDATE deliveries SET picked_up_at = now() WHERE delivery_id = $1', [id(deliveryId)]);
    }
    await db.query('UPDATE orders SET order_status = $1 WHERE order_id = $2', [status, order.order_id]);
    await addHistory(db, order.order_id, order.order_status, status, userId, note);
  });
}

export async function reportFailure(deliveryId, reasonText, userId) {
  const reason = text(reasonText, 'Reason');
  await transaction(async (db) => {
    const order = await lockOwnDelivery(db, deliveryId, userId);
    await db.query(
      `UPDATE deliveries SET outcome = 'Failed', failure_reason = $1, ended_at = now()
       WHERE delivery_id = $2`, [reason, id(deliveryId)]);
    await db.query("UPDATE orders SET order_status = 'Failed Delivery' WHERE order_id = $1", [order.order_id]);
    await addHistory(db, order.order_id, order.order_status, 'Failed Delivery', userId, reason);
  });
}
