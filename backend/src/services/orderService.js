import { pool } from '../config/db.js';
import { transaction } from '../config/transaction.js';
import { date, fail, id, number, oneOf, phone, text } from '../validators/index.js';

export const SOURCES = ['Message', 'Voice note', 'Photo', 'Call'];

function cleanOrder(b) {
  if (!Array.isArray(b.items) || b.items.length === 0 || b.items.length > 100) {
    fail('Add between 1 and 100 items.');
  }
  return {
    customer_id: id(b.customer_id, 'Customer'),
    shop_id: id(b.shop_id, 'Shop'),
    zone_id: id(b.zone_id, 'Zone'),
    order_source: oneOf(b.order_source, SOURCES, 'order source'),
    delivery_address: text(b.delivery_address, 'Delivery address'),
    contact_phone: phone(b.contact_phone, 'Contact phone'),
    landmark: text(b.landmark, 'Landmark', { required: false, max: 200 }),
    delivery_note: text(b.delivery_note, 'Delivery note', { required: false }),
    // Empty means "use the zone fee"
    delivery_fee: b.delivery_fee === '' || b.delivery_fee == null
      ? null : number(b.delivery_fee, 'Delivery fee'),
    items: b.items.map((item) => ({
      product_name: text(item?.product_name, 'Product name', { max: 100 }),
      quantity: number(item?.quantity, 'Quantity', { above: 0, max: 10000 }),
      unit: text(item?.unit, 'Unit', { required: false, max: 20 }),
      unit_price: number(item?.unit_price, 'Unit price', { max: 1000000 }),
      allow_substitute: item?.allow_substitute === true,
    })),
  };
}

async function checkLinks(db, order) {
  const { rows } = await db.query(
    `SELECT EXISTS (SELECT 1 FROM customers WHERE customer_id = $1) AS customer,
            EXISTS (SELECT 1 FROM shops WHERE shop_id = $2 AND status = 'Active') AS shop,
            (SELECT delivery_fee FROM zones WHERE zone_id = $3) AS zone_fee`,
    [order.customer_id, order.shop_id, order.zone_id]);
  if (!rows[0].customer) fail('Customer not found.');
  if (!rows[0].shop) fail('Choose an active shop.');
  if (rows[0].zone_fee === null) fail('Zone not found.');
  return rows[0].zone_fee;
}

// The database does the money maths, so there are no rounding mistakes
async function saveItems(db, orderId, items) {
  await db.query('DELETE FROM order_items WHERE order_id = $1', [orderId]);
  for (const i of items) {
    await db.query(
      `INSERT INTO order_items
         (order_id, product_name, quantity, unit, unit_price, line_total, allow_substitute)
       VALUES ($1, $2, $3::numeric, $4, $5::numeric, round($3::numeric * $5::numeric, 2), $6)`,
      [orderId, i.product_name, i.quantity, i.unit, i.unit_price, i.allow_substitute]);
  }
  await db.query(
    `UPDATE orders SET items_subtotal = s.sum, total_amount = s.sum + delivery_fee
     FROM (SELECT sum(line_total) AS sum FROM order_items WHERE order_id = $1) s
     WHERE order_id = $1`,
    [orderId]);
  // Every order has one payment row that follows its total
  await db.query(
    `INSERT INTO payments (order_id, amount_due)
     SELECT order_id, total_amount FROM orders WHERE order_id = $1
     ON CONFLICT (order_id) DO UPDATE SET amount_due = EXCLUDED.amount_due`,
    [orderId]);
}

export function addHistory(db, orderId, oldStatus, newStatus, userId, note = null) {
  return db.query(
    `INSERT INTO order_history (order_id, old_status, new_status, changed_by, note)
     VALUES ($1, $2, $3, $4, $5)`,
    [orderId, oldStatus, newStatus, userId, note]);
}

// Locks the order row so two changes cannot happen at the same moment
export async function lockOrder(db, orderId) {
  const { rows } = await db.query('SELECT * FROM orders WHERE order_id = $1 FOR UPDATE', [id(orderId)]);
  if (!rows[0]) fail('Order not found.', 404);
  return rows[0];
}

export async function listOrders({ search = '', status = '', from = '', to = '', shop_id = '', rider_id = '' }) {
  const day = (value) => (value ? date(value) : null);
  const { rows } = await pool.query(
    `SELECT o.order_id, o.order_status, o.total_amount, o.created_at,
            c.name AS customer_name, o.contact_phone, s.shop_name,
            o.cancel_reason, o.return_note,
            d.rider_name, d.failure_reason, p.amount_collected, p.difference_reason,
            (SELECT max(changed_at) FROM order_history h WHERE h.order_id = o.order_id) AS last_change
     FROM orders o JOIN customers c USING (customer_id) JOIN shops s USING (shop_id)
     LEFT JOIN payments p ON p.order_id = o.order_id
     LEFT JOIN LATERAL (
       SELECT r.name AS rider_name, dl.failure_reason
       FROM deliveries dl JOIN riders r USING (rider_id)
       WHERE dl.order_id = o.order_id ORDER BY dl.delivery_id DESC LIMIT 1
     ) d ON true
     WHERE ($1 = '' OR o.order_status = $1)
       AND (c.name ILIKE $2 OR o.contact_phone ILIKE $2 OR o.order_id::text = $3)
       AND ($4::date IS NULL OR (o.created_at AT TIME ZONE 'Asia/Karachi')::date >= $4::date)
       AND ($5::date IS NULL OR (o.created_at AT TIME ZONE 'Asia/Karachi')::date <= $5::date)
       AND ($6::int IS NULL OR o.shop_id = $6::int)
       AND ($7::int IS NULL OR EXISTS (
             SELECT 1 FROM deliveries x WHERE x.order_id = o.order_id AND x.rider_id = $7::int))
     ORDER BY o.order_id DESC LIMIT 200`,
    [String(status), `%${search}%`, String(search), day(from), day(to),
      shop_id ? id(shop_id, 'Shop') : null, rider_id ? id(rider_id, 'Rider') : null]);
  return rows;
}

export async function getOrder(orderId) {
  const key = [id(orderId)];
  const { rows } = await pool.query(
    `SELECT o.*, c.name AS customer_name, s.shop_name, z.zone_name
     FROM orders o JOIN customers c USING (customer_id)
          JOIN shops s USING (shop_id) JOIN zones z USING (zone_id)
     WHERE o.order_id = $1`, key);
  if (!rows[0]) fail('Order not found.', 404);
  const items = await pool.query(
    'SELECT * FROM order_items WHERE order_id = $1 ORDER BY order_item_id', key);
  const history = await pool.query(
    `SELECT h.*, u.username FROM order_history h JOIN users u ON u.user_id = h.changed_by
     WHERE order_id = $1 ORDER BY history_id`, key);
  const attempts = await pool.query(
    `SELECT d.*, r.name AS rider_name FROM deliveries d JOIN riders r USING (rider_id)
     WHERE order_id = $1 ORDER BY delivery_id`, key);
  const payment = await pool.query('SELECT * FROM payments WHERE order_id = $1', key);
  return {
    ...rows[0], items: items.rows, history: history.rows,
    attempts: attempts.rows, payment: payment.rows[0],
  };
}

export async function createOrder(body, userId) {
  const order = cleanOrder(body);
  return transaction(async (db) => {
    const zoneFee = await checkLinks(db, order);
    const { rows } = await db.query(
      `INSERT INTO orders (customer_id, shop_id, zone_id, created_by, order_source,
         delivery_address, contact_phone, landmark, delivery_note, delivery_fee)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING order_id`,
      [order.customer_id, order.shop_id, order.zone_id, userId, order.order_source,
        order.delivery_address, order.contact_phone, order.landmark, order.delivery_note,
        order.delivery_fee ?? zoneFee]);
    const orderId = rows[0].order_id;
    await saveItems(db, orderId, order.items);
    await addHistory(db, orderId, null, 'Pending', userId, 'Order created');
    return orderId;
  });
}

export async function updateOrder(orderId, body, userId) {
  const order = cleanOrder(body);
  await transaction(async (db) => {
    const current = await lockOrder(db, orderId);
    if (current.order_status !== 'Pending') fail('Only Pending orders can be edited.', 409);
    const zoneFee = await checkLinks(db, order);
    await db.query(
      `UPDATE orders SET customer_id=$1, shop_id=$2, zone_id=$3, order_source=$4,
         delivery_address=$5, contact_phone=$6, landmark=$7, delivery_note=$8, delivery_fee=$9
       WHERE order_id=$10`,
      [order.customer_id, order.shop_id, order.zone_id, order.order_source, order.delivery_address,
        order.contact_phone, order.landmark, order.delivery_note, order.delivery_fee ?? zoneFee,
        current.order_id]);
    await saveItems(db, current.order_id, order.items);
    await addHistory(db, current.order_id, 'Pending', 'Pending', userId, 'Order edited');
  });
}

export async function confirmOrder(orderId, customerAgreed, userId) {
  if (customerAgreed !== true) fail('Confirm only after the customer agrees to the total.');
  await transaction(async (db) => {
    const order = await lockOrder(db, orderId);
    if (order.order_status !== 'Pending') fail('Only Pending orders can be confirmed.', 409);
    await db.query(
      `UPDATE orders SET order_status = 'Confirmed', customer_agreed_at = now()
       WHERE order_id = $1`, [order.order_id]);
    await addHistory(db, order.order_id, 'Pending', 'Confirmed', userId, 'Customer agreed');
    // Agreed prices become the suggestions for this shop's next order
    await db.query(
      `INSERT INTO shop_prices (shop_id, item_name, unit, unit_price)
       SELECT DISTINCT ON (lower(product_name), lower(COALESCE(unit, '')))
              $2::int, product_name, COALESCE(unit, ''), unit_price
       FROM order_items WHERE order_id = $1
       ORDER BY lower(product_name), lower(COALESCE(unit, '')), order_item_id DESC
       ON CONFLICT (shop_id, lower(item_name), lower(unit))
       DO UPDATE SET unit_price = EXCLUDED.unit_price, updated_at = now()`,
      [order.order_id, order.shop_id]);
  });
}

export async function cancelOrder(orderId, body, userId) {
  const reason = text(body.reason, 'Cancel reason');
  await transaction(async (db) => {
    const order = await lockOrder(db, orderId);
    const from = order.order_status;
    if (!['Pending', 'Confirmed', 'Assigned', 'Failed Delivery'].includes(from)) {
      fail('This order cannot be cancelled. A picked up order must be delivered or failed.', 409);
    }
    // After a failed delivery, say what happened to the goods
    const returnNote = text(body.return_note, 'Note about the items',
      { required: from === 'Failed Delivery' });
    await db.query(
      `UPDATE orders SET order_status = 'Cancelled', cancel_reason = $1, return_note = $2
       WHERE order_id = $3`, [reason, returnNote, order.order_id]);
    await db.query(
      `UPDATE deliveries SET outcome = 'Cancelled', ended_at = now()
       WHERE order_id = $1 AND outcome = 'In Progress'`, [order.order_id]);
    await db.query(
      "UPDATE payments SET payment_status = 'Not Required' WHERE order_id = $1", [order.order_id]);
    await addHistory(db, order.order_id, from, 'Cancelled', userId, reason);
  });
}
