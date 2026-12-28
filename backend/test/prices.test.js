import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { createUser } from '../src/services/authService.js';

const PASSWORD = 'test-password-123';
const PHONE = '03990000055';
let server, base, cookie, customer, shop, zone;

async function clean() {
  await pool.query('DELETE FROM orders WHERE contact_phone = $1', [PHONE]);
  await pool.query('DELETE FROM customers WHERE phone = $1', [PHONE]);
  await pool.query("DELETE FROM shops WHERE shop_name = 'Price Shop'");
  await pool.query("DELETE FROM zones WHERE zone_name = 'Price Zone'");
  await pool.query("DELETE FROM users WHERE username = 'test_priceadmin'");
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
  await createUser('test_priceadmin', PASSWORD, 'Admin');
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
  cookie = (await call('POST', '/auth/login', { username: 'test_priceadmin', password: PASSWORD })).setCookie;
  customer = (await call('POST', '/customers', { name: 'Price', phone: PHONE, default_address: 'x' })).data;
  shop = (await call('POST', '/shops', { shop_name: 'Price Shop', address: 'x', contact_number: '02134567890' })).data;
  zone = (await call('POST', '/zones', { zone_name: 'Price Zone', delivery_fee: 50 })).data;
});

after(async () => {
  await clean();
  server.close();
  await pool.end();
});

test('prices are saved when an order is confirmed, without duplicates', async () => {
  const order = async (name, price) => (await call('POST', '/orders', {
    customer_id: customer.customer_id, shop_id: shop.shop_id, zone_id: zone.zone_id, order_source: 'Call',
    delivery_address: 'x', contact_phone: PHONE,
    items: [{ product_name: name, quantity: 1, unit: 'kg', unit_price: price },
      { product_name: name, quantity: 2, unit: 'kg', unit_price: price }],
  })).data.order_id;
  const list = async () => (await call('GET', `/prices?shop_id=${shop.shop_id}`)).data;

  const first = await order('Atta', 140);
  assert.equal((await list()).length, 0); // not until the customer agrees
  assert.equal((await call('POST', `/orders/${first}/confirm`, { customer_agreed: true })).status, 200);
  const second = await order('atta', 150);
  assert.equal((await call('POST', `/orders/${second}/confirm`, { customer_agreed: true })).status, 200);

  const prices = await list();
  assert.equal(prices.length, 1);
  assert.equal(Number(prices[0].unit_price), 150);
});

test('the Admin can manage prices, and others cannot read them', async () => {
  const entry = { shop_id: shop.shop_id, item_name: 'Doodh', unit: 'litre', unit_price: 220 };
  const added = await call('POST', '/prices', entry);
  assert.equal(added.status, 201);
  assert.equal((await call('POST', '/prices', entry)).status, 409);
  assert.equal((await call('PUT', `/prices/${added.data.price_id}`, { ...entry, unit_price: 230 })).data.unit_price, '230.00');
  assert.equal((await call('DELETE', `/prices/${added.data.price_id}`)).status, 200);
  const saved = cookie;
  cookie = undefined;
  assert.equal((await call('GET', `/prices?shop_id=${shop.shop_id}`)).status, 401);
  cookie = saved;
});
