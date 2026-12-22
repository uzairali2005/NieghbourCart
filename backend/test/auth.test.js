import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { createUser } from '../src/services/authService.js';

const PASSWORD = 'test-password-123';
const names = ['test_admin', 'test_rider', 'test_locked'];
let server, base;

const clean = () => pool.query('DELETE FROM users WHERE username = ANY($1)', [names]);

before(async () => {
  await clean();
  await createUser('test_admin', PASSWORD, 'Admin');
  await createUser('test_rider', PASSWORD, 'Rider');
  await createUser('test_locked', PASSWORD, 'Rider');
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  await clean();
  server.close();
  await pool.end();
});

async function login(username, password = PASSWORD) {
  const res = await fetch(`${base}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  return { status: res.status, cookie: res.headers.get('set-cookie')?.split(';')[0] };
}
const get = (path, cookie) => fetch(base + path, { headers: cookie ? { cookie } : {} });

test('password is stored as a hash', async () => {
  const { rows } = await pool.query("SELECT password_hash FROM users WHERE username = 'test_admin'");
  assert.notEqual(rows[0].password_hash, PASSWORD);
});

test('Admin can log in and open the Admin area', async () => {
  const { status, cookie } = await login('test_admin');
  assert.equal(status, 200);
  assert.equal((await get('/admin/summary', cookie)).status, 200);
});

test('Rider is refused the Admin area', async () => {
  const { cookie } = await login('test_rider');
  assert.equal((await get('/rider/summary', cookie)).status, 200);
  assert.equal((await get('/admin/summary', cookie)).status, 403);
});

test('no login means no access', async () => {
  assert.equal((await get('/admin/summary')).status, 401);
});

test('wrong password is refused', async () => {
  assert.equal((await login('test_admin', 'wrong-password')).status, 401);
});

test('account locks after 5 wrong passwords', async () => {
  for (let i = 0; i < 5; i++) await login('test_locked', 'wrong-password');
  assert.equal((await login('test_locked')).status, 401);
});

test('logout ends the session', async () => {
  const { cookie } = await login('test_admin');
  await fetch(`${base}/auth/logout`, { method: 'POST', headers: { cookie } });
  assert.equal((await get('/auth/me', cookie)).status, 401);
});

test('a deactivated user loses access at once', async () => {
  const { cookie } = await login('test_rider');
  await pool.query("UPDATE users SET account_status = 'Inactive' WHERE username = 'test_rider'");
  assert.equal((await get('/rider/summary', cookie)).status, 401);
});
