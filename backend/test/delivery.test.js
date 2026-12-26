import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { createUser } from '../src/services/authService.js';

const PASSWORD = 'test-password-123';
const PHONE = '03990000101';
let server, base, admin, rider, other, riderId, otherId, orderBody;

async function clean() {
  await pool.query('DELETE FROM orders WHERE customer_id IN (SELECT customer_id FROM customers WHERE phone = $1)', [PHONE]);
  await pool.query('DELETE FROM customers WHERE phone = $1', [PHONE]);
  await pool.query("DELETE FROM shops WHERE shop_name = 'Delivery Test Shop'");
  await pool.query("DELETE FROM zones WHERE zone_name = 'Delivery Test Zone'");
  await pool.query("DELETE FROM users WHERE username IN ('test_dadmin', 'test_drider', 'test_dother')");
}

async function call(cookie, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()), setCookie: res.headers.get('set-cookie')?.split(';')[0] };
}
const login = async (username) =>
  (await call(null, 'POST', '/auth/login', { username, password: PASSWORD })).setCookie;

async function makeRider(username, phone) {
  const { data } = await call(admin, 'POST', '/riders', { name: username, phone, username, password: PASSWORD });
  await call(admin, 'PATCH', `/riders/${data.rider_id}/availability`, { availability_status: 'Available' });
  return data.rider_id;
}

async function confirmedOrder() {
  const { data } = await call(admin, 'POST', '/orders', orderBody);
  await call(admin, 'POST', `/orders/${data.order_id}/confirm`, { customer_agreed: true });
  return data.order_id;
}
const assign = (orderId, to = riderId) => call(admin, 'POST', `/orders/${orderId}/assign`, { rider_id: to });
const getOrder = async (orderId) => (await call(admin, 'GET', `/orders/${orderId}`)).data;
const mine = async (orderId, cookie = rider) =>
  (await call(cookie, 'GET', '/deliveries/my')).data.find((d) => d.order_id === orderId);
const move = (deliveryId, body, cookie = rider) =>
  call(cookie, 'PATCH', `/deliveries/${deliveryId}/status`, body);

before(async () => {
  await clean();
  await createUser('test_dadmin', PASSWORD, 'Admin');
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
  admin = await login('test_dadmin');
  const customer = (await call(admin, 'POST', '/customers', { name: 'D', phone: PHONE, default_address: 'x' })).data;
  const shop = (await call(admin, 'POST', '/shops', { shop_name: 'Delivery Test Shop', address: 'y', contact_number: '02134567890' })).data;
  const zone = (await call(admin, 'POST', '/zones', { zone_name: 'Delivery Test Zone', delivery_fee: 50 })).data;
  orderBody = {
    customer_id: customer.customer_id, shop_id: shop.shop_id, zone_id: zone.zone_id,
    order_source: 'Call', delivery_address: 'x', contact_phone: PHONE,
    items: [{ product_name: 'Rice', quantity: 1, unit_price: 200 }],
  };
  riderId = await makeRider('test_drider', '03990000102');
  otherId = await makeRider('test_dother', '03990000103');
  rider = await login('test_drider');
  other = await login('test_dother');
});

after(async () => {
  await clean();
  server.close();
  await pool.end();
});

test('full flow: assign, deliver, hand over, verify', async () => {
  const orderId = await confirmedOrder();
  assert.equal((await assign(orderId)).data.order_status, 'Assigned');
  const { delivery_id } = await mine(orderId);

  assert.equal((await move(delivery_id, { status: 'Delivered', amount_collected: 250 })).status, 409);
  assert.equal((await move(delivery_id, { status: 'Picked Up' }, other)).status, 404);
  assert.equal((await move(delivery_id, { status: 'Picked Up' })).status, 200);
  assert.equal((await call(admin, 'POST', `/orders/${orderId}/cancel`, { reason: 'x' })).status, 409);
  assert.equal((await move(delivery_id, { status: 'Out for Delivery' })).status, 200);
  assert.equal((await move(delivery_id, { status: 'Delivered', amount_collected: 200 })).status, 400);
  assert.equal((await move(delivery_id, { status: 'Delivered', amount_collected: 250 })).status, 200);
  assert.equal(await mine(orderId), undefined);

  const { payment } = await getOrder(orderId);
  const verify = () => call(admin, 'PATCH', `/payments/${payment.payment_id}/verify`);
  assert.equal((await verify()).status, 409);
  assert.equal((await call(other, 'PATCH', `/payments/${payment.payment_id}/handover`)).status, 409);
  assert.equal((await call(rider, 'PATCH', `/payments/${payment.payment_id}/handover`)).status, 200);
  assert.equal((await verify()).status, 200);
  assert.equal((await getOrder(orderId)).payment.payment_status, 'Verified');

  const history = async (cookie) => (await call(cookie, 'GET', '/deliveries/history')).data;
  const done = (await history(rider)).find((h) => h.order_id === orderId);
  assert.equal(done.payment_status, 'Verified');
  assert.equal(done.contact_phone, undefined);
  assert.equal((await history(other)).some((h) => h.order_id === orderId), false);
});

test('failed delivery needs a reason, and can be tried again', async () => {
  const orderId = await confirmedOrder();
  await assign(orderId);
  const { delivery_id } = await mine(orderId);
  assert.equal((await call(rider, 'POST', `/deliveries/${delivery_id}/failure`, {})).status, 400);
  assert.equal((await call(rider, 'POST', `/deliveries/${delivery_id}/failure`, { reason: 'No one home' })).status, 200);
  const again = await assign(orderId, otherId);
  assert.deepEqual(again.data.attempts.map((a) => a.outcome), ['Failed', 'In Progress']);
  await call(admin, 'POST', `/orders/${orderId}/cancel`, { reason: 'Stop' });
});

test('a Rider cannot have more than 3 active orders', async () => {
  const ids = [];
  for (let i = 0; i < 4; i++) ids.push(await confirmedOrder());
  const results = await Promise.all(ids.map((orderId) => assign(orderId)));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 200, 200, 409]);
  assert.equal((await call(admin, 'GET', '/dashboard')).status, 200);
  assert.equal((await call(rider, 'GET', '/dashboard')).status, 403);
});
