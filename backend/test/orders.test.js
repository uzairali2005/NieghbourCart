import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { createUser } from '../src/services/authService.js';

const PASSWORD = 'test-password-123';
const PHONE = '03990000001';
let server, base, cookie, customer, shop, zone, orderId;

async function clean() {
  await pool.query('DELETE FROM orders WHERE customer_id IN (SELECT customer_id FROM customers WHERE phone = $1)', [PHONE]);
  await pool.query('DELETE FROM customers WHERE phone = $1', [PHONE]);
  await pool.query("DELETE FROM shops WHERE shop_name = 'Test Shop'");
  await pool.query("DELETE FROM zones WHERE zone_name = 'Test Zone'");
  await pool.query("DELETE FROM users WHERE username IN ('test_orderadmin', 'test_newrider')");
}

async function call(method, path, body, useCookie = cookie) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(useCookie && { cookie: useCookie }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()), setCookie: res.headers.get('set-cookie')?.split(';')[0] };
}

const orderBody = () => ({
  customer_id: customer.customer_id, shop_id: shop.shop_id, zone_id: zone.zone_id,
  order_source: 'Call', delivery_address: 'Flat 2', contact_phone: PHONE,
  items: [
    { product_name: 'Sugar', quantity: 1.5, unit: 'kg', unit_price: 150 },
    { product_name: 'Milk', quantity: 2, unit_price: 0.1 },
  ],
});

before(async () => {
  await clean();
  await createUser('test_orderadmin', PASSWORD, 'Admin');
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
  cookie = (await call('POST', '/auth/login', { username: 'test_orderadmin', password: PASSWORD }, null)).setCookie;
  customer = (await call('POST', '/customers', { name: 'Test', phone: '+92 399 0000001', default_address: 'Flat 2' })).data;
  shop = (await call('POST', '/shops', { shop_name: 'Test Shop', address: 'Street 1', contact_number: '02134567890' })).data;
  zone = (await call('POST', '/zones', { zone_name: 'Test Zone', delivery_fee: 100 })).data;
});

after(async () => {
  await clean();
  server.close();
  await pool.end();
});

test('duplicate phone number is refused', async () => {
  const res = await call('POST', '/customers', { name: 'Again', phone: PHONE, default_address: 'x' });
  assert.equal(res.status, 409);
});

test('totals are items plus zone fee', async () => {
  const res = await call('POST', '/orders', orderBody());
  assert.equal(res.status, 201);
  orderId = res.data.order_id;
  assert.equal(res.data.items_subtotal, '225.20');
  assert.equal(res.data.total_amount, '325.20');
});

test('an order without items is refused', async () => {
  assert.equal((await call('POST', '/orders', { ...orderBody(), items: [] })).status, 400);
});

test('cannot confirm without the customer agreeing', async () => {
  assert.equal((await call('POST', `/orders/${orderId}/confirm`, {})).status, 400);
  const res = await call('POST', `/orders/${orderId}/confirm`, { customer_agreed: true });
  assert.equal(res.data.order_status, 'Confirmed');
});

test('a Confirmed order cannot be edited', async () => {
  assert.equal((await call('PUT', `/orders/${orderId}`, orderBody())).status, 409);
});

test('cancel needs a reason and is recorded in history', async () => {
  assert.equal((await call('POST', `/orders/${orderId}/cancel`, {})).status, 400);
  const res = await call('POST', `/orders/${orderId}/cancel`, { reason: 'Customer changed mind' });
  assert.deepEqual(res.data.history.map((h) => h.new_status), ['Pending', 'Confirmed', 'Cancelled']);
});

test('Admin registers a Rider, who cannot see orders', async () => {
  const made = await call('POST', '/riders',
    { name: 'R', phone: '03990000002', username: 'test_newrider', password: PASSWORD });
  assert.equal(made.status, 201);
  const login = await call('POST', '/auth/login', { username: 'test_newrider', password: PASSWORD }, null);
  assert.equal((await call('GET', '/orders', null, login.setCookie)).status, 403);
});

test('a cancelled order shows its reason in the list and on the dashboard', async () => {
  const { data } = await call('POST', '/orders', orderBody());
  await call('POST', `/orders/${data.order_id}/cancel`, { reason: 'Changed mind' });
  const listed = (await call('GET', `/orders?search=${data.order_id}`)).data.find((o) => o.order_id === data.order_id);
  assert.equal(listed.cancel_reason, 'Changed mind');
  assert.ok(listed.last_change);
  const dashboard = (await call('GET', '/dashboard')).data;
  assert.ok(dashboard.cancelled.some((o) => o.order_id === data.order_id && o.cancel_reason === 'Changed mind'));
});
