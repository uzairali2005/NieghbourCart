// Builds a ready-written WhatsApp message about an order, in the customer's saved language.
// The Admin reads it in WhatsApp and presses send, so no paid API is needed.
import { pool } from '../config/db.js';
import { id, fail } from '../validators/index.js';

// Riders pick these from a list, so they can be translated
const REASONS_UR = {
  'Nobody at home': 'گھر پر کوئی نہیں تھا',
  'Address not found': 'پتہ نہیں ملا',
  'Customer did not answer the phone': 'فون نہیں اٹھایا گیا',
  'Customer refused the order': 'سامان لینے سے انکار کیا گیا',
  'Items not available at the shop': 'دکان پر سامان موجود نہیں تھا',
};
const UNITS_UR = { kg: 'کلو', g: 'گرام', litre: 'لیٹر', liter: 'لیٹر', ml: 'ملی لیٹر', dozen: 'درجن', pack: 'پیکٹ', packet: 'پیکٹ', piece: 'عدد' };

// WhatsApp needs the country code: 0300 1234567 becomes 923001234567
export function whatsappNumber(phone) {
  const digits = String(phone).replace(/\D/g, '').replace(/^00/, '');
  return digits.startsWith('0') ? `92${digits.slice(1)}` : digits;
}

function itemLine(item, urdu) {
  const unit = (item.unit ?? '').trim();
  const count = Number(item.quantity);
  const word = urdu ? UNITS_UR[unit.toLowerCase()] ?? unit : unit;
  // A pack size such as "1kg" is kept apart from the count
  const amount = /^\d/.test(unit) ? `${count} × ${unit}` : `${count} ${word}`.trim();
  return `• ${item.product_name}: ${amount}`;
}

export function messageFor(o, items) {
  const urdu = o.language === 'Urdu';
  const say = (ur, en) => (urdu ? ur : en);
  const hello = say(`السلام علیکم ${o.customer_name}`, `Assalam o alaikum ${o.customer_name}`);
  const order = say(`آپ کا نیبر کارٹ آرڈر #${o.order_id}`, `your NeighbourCart order #${o.order_id}`);
  const total = say(`ڈیلیوری سمیت کل رقم: ${o.total_amount} روپے`, `Total with delivery: PKR ${o.total_amount}`);
  const list = items.map((i) => itemLine(i, urdu)).join('\n');

  const body = {
    Pending: () => `${order}:\n${list}\n${total}\n${say('تصدیق کے لیے "ہاں" لکھ کر بھیجیں۔', 'Please reply YES to confirm.')}`,
    Confirmed: () => say(`${order} کنفرم ہو گیا ہے۔`, `${order} is confirmed.`) + `\n${list}\n${total}`,
    Assigned: () => say(`${order} کنفرم ہو گیا ہے۔`, `${order} is confirmed.`) + `\n${list}\n${total}`,
    'Picked Up': () => say(`${order}: سامان دکان سے لے لیا گیا ہے۔`, `${order}: your items have been picked up.`) + `\n${total}`,
    'Out for Delivery': () => say(
      `${order} راستے میں ہے۔\nرائیڈر: ${o.rider_name}\nفون: ${o.rider_phone}\nبراہ کرم ${o.total_amount} روپے نقد تیار رکھیں۔`,
      `${order} is on the way.\nRider: ${o.rider_name}\nPhone: ${o.rider_phone}\nPlease keep PKR ${o.total_amount} cash ready.`),
    Delivered: () => say(
      `${order} پہنچا دیا گیا ہے۔ وصول شدہ رقم: ${o.amount_collected} روپے۔ شکریہ!`,
      `${order} has been delivered. Amount received: PKR ${o.amount_collected}. Thank you!`),
    'Failed Delivery': () => say(
      `${order} پہنچایا نہیں جا سکا۔\nوجہ: ${REASONS_UR[o.failure_reason] ?? o.failure_reason}\nدوبارہ بھیجنے کے لیے ہمیں جواب دیں۔`,
      `${order} could not be delivered.\nReason: ${o.failure_reason}\nPlease reply so we can arrange it again.`),
    Cancelled: () => say(
      `${order} منسوخ کر دیا گیا ہے۔\nوجہ: ${o.cancel_reason}`,
      `${order} has been cancelled.\nReason: ${o.cancel_reason}`),
  }[o.order_status]();

  return `${hello}${say('،', ',')}\n${body}`;
}

export async function whatsappLink(orderId) {
  const key = [id(orderId)];
  const { rows } = await pool.query(
    `SELECT o.order_id, o.order_status, o.total_amount, o.contact_phone, o.cancel_reason,
            c.name AS customer_name, c.language, p.amount_collected,
            d.rider_name, d.rider_phone, d.failure_reason
     FROM orders o JOIN customers c USING (customer_id)
     LEFT JOIN payments p ON p.order_id = o.order_id
     LEFT JOIN LATERAL (
       SELECT r.name AS rider_name, r.phone AS rider_phone, dl.failure_reason
       FROM deliveries dl JOIN riders r USING (rider_id)
       WHERE dl.order_id = o.order_id ORDER BY dl.delivery_id DESC LIMIT 1
     ) d ON true
     WHERE o.order_id = $1`, key);
  if (!rows[0]) fail('Order not found.', 404);
  const items = await pool.query(
    'SELECT product_name, quantity, unit FROM order_items WHERE order_id = $1 ORDER BY order_item_id', key);
  const text = messageFor(rows[0], items.rows);
  return `https://wa.me/${whatsappNumber(rows[0].contact_phone)}?text=${encodeURIComponent(text)}`;
}
