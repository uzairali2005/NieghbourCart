import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { messageFor, whatsappNumber } from '../src/services/whatsappService.js';
import { pool } from '../src/config/db.js';

after(() => pool.end());

const order = { order_id: 7, order_status: 'Out for Delivery', language: 'English', customer_name: 'Sana',
  total_amount: '900.00', rider_name: 'Bilal', rider_phone: '03110000001' };
const items = [{ product_name: 'Doodh', quantity: '1', unit: '1kg' }];

test('phone numbers get the Pakistan country code', () => {
  assert.equal(whatsappNumber('0300 123-4567'), '923001234567');
  assert.equal(whatsappNumber('+923001234567'), '923001234567');
  assert.equal(whatsappNumber('00923001234567'), '923001234567');
});

test('the message follows the saved language and gives the rider number on the way', () => {
  const english = messageFor(order, items);
  assert.match(english, /^Assalam o alaikum Sana,/);
  assert.match(english, /Rider: Bilal\nPhone: 03110000001/);
  const urdu = messageFor({ ...order, language: 'Urdu' }, items);
  assert.match(urdu, /السلام علیکم Sana،/);
  assert.match(urdu, /03110000001/);
});

test('every order status has a message, and pack sizes stay readable', () => {
  for (const order_status of ['Pending', 'Confirmed', 'Assigned', 'Picked Up', 'Out for Delivery',
    'Delivered', 'Failed Delivery', 'Cancelled']) {
    assert.ok(messageFor({ ...order, order_status }, items).length > 20, order_status);
  }
  assert.match(messageFor({ ...order, order_status: 'Pending' }, items), /Doodh: 1 × 1kg/);
});
