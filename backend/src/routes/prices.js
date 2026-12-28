import { Router } from 'express';
import { pool } from '../config/db.js';
import { fail, id, number, text } from '../validators/index.js';

const router = Router();

const clean = (b) => [
  text(b.item_name, 'Item name', { max: 100 }),
  text(b.unit, 'Unit', { required: false, max: 20 }) ?? '',
  number(b.unit_price, 'Unit price', { max: 1000000 }),
];

router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT * FROM shop_prices WHERE shop_id = $1 ORDER BY lower(item_name), lower(unit)',
    [id(req.query.shop_id, 'Shop')]);
  res.json({ success: true, data: rows });
});

router.post('/', async (req, res) => {
  const b = req.body ?? {};
  const shop = id(b.shop_id, 'Shop');
  const { rows } = await pool.query(
    `INSERT INTO shop_prices (shop_id, item_name, unit, unit_price)
     SELECT shop_id, $2, $3, $4 FROM shops WHERE shop_id = $1 RETURNING *`,
    [shop, ...clean(b)]);
  if (!rows[0]) fail('Shop not found.', 404);
  res.status(201).json({ success: true, data: rows[0] });
});

router.put('/:id', async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE shop_prices SET item_name = $2, unit = $3, unit_price = $4, updated_at = now()
     WHERE price_id = $1 RETURNING *`,
    [id(req.params.id), ...clean(req.body ?? {})]);
  if (!rows[0]) fail('Price not found.', 404);
  res.json({ success: true, data: rows[0] });
});

router.delete('/:id', async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM shop_prices WHERE price_id = $1', [id(req.params.id)]);
  if (!rowCount) fail('Price not found.', 404);
  res.json({ success: true });
});

export default router;
