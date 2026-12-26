import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { createUser } from '../src/services/authService.js';

const PASSWORD = 'test-password-123';
const PHONE = '03990000009';
let server, base, cookie, adminId;

async function clean() {
  await pool.query('DELETE FROM orders WHERE contact_phone = $1', [PHONE]);
  await pool.query('DELETE FROM customers WHERE phone = $1', [PHONE]);
  await pool.query("DELETE FROM shops WHERE shop_name = 'Delete Shop'");
  await pool.query("DELETE FROM zones WHERE zone_name = 'Delete Zone'");
  await pool.query("DELETE FROM users WHERE username IN ('test_deladmin', 'test_delrider')");
}

async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()), setCookie: res.headers.get('set-cookie')?.split(';')[0] };
}

before(async () => {
  await clean();
  adminId = (await createUser('test_deladmin', PASSWORD, 'Admin')).user_id;
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
  cookie = (await call('POST', '/auth/login', { username: 'test_deladmin', password: PASSWORD })).setCookie;
});

after(async () => {
  await clean();
  server.close();
  await pool.end();
});

test('unused records can be deleted, used ones cannot', async () => {
  const customer = (await call('POST', '/customers', { name: 'Del', phone: PHONE, default_address: 'x' })).data;
  const shop = (await call('POST', '/shops', { shop_name: 'Delete Shop', address: 'x', contact_number: '02134567890' })).data;
  const zone = (await call('POST', '/zones', { zone_name: 'Delete Zone', delivery_fee: 50 })).data;
  await pool.query(
    `INSERT INTO orders (customer_id, shop_id, zone_id, created_by, order_source, delivery_address, contact_phone, delivery_fee)
     VALUES ($1, $2, $3, $4, 'Call', 'x', $5, 50)`,
    [customer.customer_id, shop.shop_id, zone.zone_id, adminId, PHONE]);

  const paths = [`/customers/${customer.customer_id}`, `/shops/${shop.shop_id}`, `/zones/${zone.zone_id}`];
  for (const path of paths) assert.equal((await call('DELETE', path)).status, 409, path);

  await pool.query('DELETE FROM orders WHERE contact_phone = $1', [PHONE]);
  for (const path of paths) assert.equal((await call('DELETE', path)).status, 200, path);
  assert.equal((await call('DELETE', paths[0])).status, 404);
});

test('a new rider can be deleted along with the login', async () => {
  const rider = (await call('POST', '/riders',
    { name: 'Del Rider', phone: PHONE, username: 'test_delrider', password: PASSWORD })).data;
  assert.equal((await call('DELETE', `/riders/${rider.rider_id}`)).status, 200);
  const { rowCount } = await pool.query("SELECT 1 FROM users WHERE username = 'test_delrider'");
  assert.equal(rowCount, 0);
});
