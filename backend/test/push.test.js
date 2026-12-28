import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/config/db.js';
import { createUser } from '../src/services/authService.js';
import { subscribe, notifyRider } from '../src/services/pushService.js';

const PHONE = '03990000077';
const ENDPOINT = 'https://fcm.googleapis.com/fcm/send/test-phone';
let userId, orderId;

async function clean() {
  await pool.query('DELETE FROM deliveries WHERE order_id IN (SELECT order_id FROM orders WHERE contact_phone = $1)', [PHONE]);
  await pool.query('DELETE FROM orders WHERE contact_phone = $1', [PHONE]);
  await pool.query('DELETE FROM customers WHERE phone = $1', [PHONE]);
  await pool.query("DELETE FROM shops WHERE shop_name = 'Push Shop'");
  await pool.query("DELETE FROM zones WHERE zone_name = 'Push Zone'");
  await pool.query("DELETE FROM users WHERE username = 'test_pushrider'");
}
const one = async (sql, values) => (await pool.query(sql, values)).rows[0];

before(async () => {
  process.env.VAPID_PUBLIC_KEY = 'test-public';
  process.env.VAPID_PRIVATE_KEY = 'test-private';
  await clean();
  userId = (await createUser('test_pushrider', 'test-password-123', 'Rider')).user_id;
  const rider = await one("INSERT INTO riders (user_id, name, phone) VALUES ($1, 'Push', $2) RETURNING rider_id", [userId, PHONE]);
  const c = await one("INSERT INTO customers (name, phone, default_address) VALUES ('Secret Name', $1, 'Secret Street') RETURNING customer_id", [PHONE]);
  const s = await one("INSERT INTO shops (shop_name, address, contact_number) VALUES ('Push Shop', 'x', '02134567890') RETURNING shop_id");
  const z = await one("INSERT INTO zones (zone_name, delivery_fee) VALUES ('Push Zone', 50) RETURNING zone_id");
  orderId = (await one(
    `INSERT INTO orders (customer_id, shop_id, zone_id, created_by, order_source, delivery_address, contact_phone, delivery_fee)
     VALUES ($1, $2, $3, $4, 'Call', 'Secret Street', $5, 50) RETURNING order_id`,
    [c.customer_id, s.shop_id, z.zone_id, userId, PHONE])).order_id;
  await pool.query('INSERT INTO deliveries (order_id, rider_id) VALUES ($1, $2)', [orderId, rider.rider_id]);
});

after(async () => {
  await clean();
  await pool.end();
});

test('only real push services are accepted', async () => {
  await assert.rejects(subscribe(userId, { endpoint: 'https://example.com/x', keys: { p256dh: 'a', auth: 'b' } }));
  await assert.rejects(subscribe(userId, { endpoint: 'http://fcm.googleapis.com/x', keys: { p256dh: 'a', auth: 'b' } }));
});

test('the assigned Rider is notified without customer details, and dead phones are forgotten', async () => {
  await subscribe(userId, { endpoint: ENDPOINT, keys: { p256dh: 'a', auth: 'b' } });
  const sent = [];
  await notifyRider(orderId, async (to, message) => sent.push({ to, message }));
  assert.equal(sent.length, 1);
  assert.match(sent[0].message, /Push Zone/);
  assert.doesNotMatch(sent[0].message, /Secret|0399/);

  await notifyRider(orderId, async () => { throw Object.assign(new Error('gone'), { statusCode: 410 }); });
  const { rowCount } = await pool.query('SELECT 1 FROM push_subscriptions WHERE endpoint = $1', [ENDPOINT]);
  assert.equal(rowCount, 0);
});
