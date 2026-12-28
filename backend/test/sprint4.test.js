import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { createUser } from '../src/services/authService.js';

const PASSWORD = 'test-password-123';
let server, base;

const clean = () => pool.query("DELETE FROM users WHERE username = 'test_sprint4'");

async function call(cookie, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()), cookie: res.headers.get('set-cookie')?.split(';')[0] };
}
const login = async (password = PASSWORD) =>
  call(null, 'POST', '/auth/login', { username: 'test_sprint4', password });

before(async () => {
  await clean();
  await createUser('test_sprint4', PASSWORD, 'Admin');
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  await clean();
  server.close();
  await pool.end();
});

test('reports need valid dates and return totals', async () => {
  const { cookie } = await login();
  const ok = await call(cookie, 'GET', '/reports?from=2026-01-01&to=2026-12-31');
  assert.equal(ok.status, 200);
  assert.equal(typeof ok.data.totals.delivered, 'number');
  assert.ok(Array.isArray(ok.data.riders));
  for (const q of ['from=2026-02-30&to=2026-03-01', 'from=2026-12-31&to=2026-01-01', 'from=x&to=y']) {
    assert.equal((await call(cookie, 'GET', `/reports?${q}`)).status, 400, q);
  }
  assert.equal((await call(null, 'GET', '/reports?from=2026-01-01&to=2026-12-31')).status, 401);
});

test('orders can be filtered by date, shop and Rider', async () => {
  const { cookie } = await login();
  const none = await call(cookie, 'GET', '/orders?from=2000-01-01&to=2000-01-02');
  assert.deepEqual(none.data, []);
  assert.equal((await call(cookie, 'GET', '/orders?shop_id=999999')).data.length, 0);
  assert.equal((await call(cookie, 'GET', '/orders?rider_id=999999')).data.length, 0);
  assert.equal((await call(cookie, 'GET', '/orders?from=bad')).status, 400);
});

test('changing a password needs the old one and signs out other devices', async () => {
  const phone = (await login()).cookie;
  const laptop = (await login()).cookie;
  const change = (body) => call(laptop, 'POST', '/auth/password', body);
  assert.equal((await change({ current_password: 'wrong-pass-1', new_password: 'brand-new-pass' })).status, 400);
  assert.equal((await change({ current_password: PASSWORD, new_password: 'short' })).status, 400);
  assert.equal((await change({ current_password: PASSWORD, new_password: 'brand-new-pass' })).status, 200);
  assert.equal((await call(phone, 'GET', '/auth/me')).status, 401);
  assert.equal((await call(laptop, 'GET', '/auth/me')).status, 200);
  assert.equal((await login()).status, 401);
  assert.equal((await login('brand-new-pass')).status, 200);
});
