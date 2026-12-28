// Phone notifications for Riders (Web Push). Switched off until the two VAPID keys are set.
import * as webpush from 'web-push';
import { pool } from '../config/db.js';
import { fail, text } from '../validators/index.js';

// The server sends requests to this address, so only real push services are accepted
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;

export const publicKey = () =>
  (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY ? process.env.VAPID_PUBLIC_KEY : null);

export async function subscribe(userId, body) {
  const endpoint = text(body.endpoint, 'Notification address');
  let url;
  try { url = new URL(endpoint); } catch { fail('Notification address is not valid.'); }
  if (url.protocol !== 'https:' || !PUSH_HOSTS.test(url.hostname)) fail('Notification address is not valid.');
  const p256dh = text(body.keys?.p256dh, 'Notification key');
  const auth = text(body.keys?.auth, 'Notification key');
  // One phone belongs to whoever logged in on it last
  await pool.query(
    `INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth) VALUES ($1, $2, $3, $4)
     ON CONFLICT (endpoint) DO UPDATE SET user_id = $2, p256dh = $3, auth = $4`,
    [endpoint, userId, p256dh, auth]);
}

export async function unsubscribe(userId, endpoint) {
  await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1 AND user_id = $2',
    [String(endpoint ?? ''), userId]);
}

// Tells the assigned Rider about a new order. No customer details leave the app.
export async function notifyRider(orderId, send = webpush.sendNotification) {
  if (!publicKey()) return;
  const { rows } = await pool.query(
    `SELECT s.endpoint, s.p256dh, s.auth, z.zone_name, sh.shop_name
     FROM deliveries d
     JOIN riders r USING (rider_id)
     JOIN users u ON u.user_id = r.user_id AND u.account_status = 'Active'
     JOIN push_subscriptions s ON s.user_id = u.user_id
     JOIN orders o ON o.order_id = d.order_id
     JOIN zones z USING (zone_id)
     JOIN shops sh USING (shop_id)
     WHERE d.order_id = $1 AND d.outcome = 'In Progress'`, [orderId]);

  const options = {
    TTL: 60 * 60, // give up after an hour if the phone stays offline
    urgency: 'high',
    vapidDetails: {
      subject: process.env.VAPID_SUBJECT || 'mailto:admin@neighbourcart.example',
      publicKey: process.env.VAPID_PUBLIC_KEY,
      privateKey: process.env.VAPID_PRIVATE_KEY,
    },
  };

  await Promise.all(rows.map(async (s) => {
    const message = JSON.stringify({
      title: `نیا آرڈر #${orderId}`,
      body: `علاقہ: ${s.zone_name} · دکان: ${s.shop_name}`,
      tag: `order-${orderId}`,
    });
    try {
      await send({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, options);
    } catch (err) {
      // 404 and 410 mean the phone no longer wants messages
      if ([404, 410].includes(err.statusCode)) {
        await pool.query('DELETE FROM push_subscriptions WHERE endpoint = $1', [s.endpoint]);
      } else {
        console.error('Notification failed:', err.statusCode ?? err.message);
      }
    }
  }));
}
