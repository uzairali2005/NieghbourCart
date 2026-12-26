// Customers, shops and zones work the same way, so one function builds all three.
import { Router } from 'express';
import { pool } from '../config/db.js';
import { fail, id, number, oneOf, phone, text } from '../validators/index.js';

function recordRouter({ table, key, searchColumns, orderBy, clean }) {
  const router = Router();

  router.get('/', async (req, res) => {
    const search = `%${String(req.query.search ?? '')}%`;
    const where = searchColumns.map((c) => `${c} ILIKE $1`).join(' OR ');
    const { rows } = await pool.query(
      `SELECT * FROM ${table} WHERE ${where} ORDER BY ${orderBy}`, [search]);
    res.json({ success: true, data: rows });
  });

  router.get('/:id', async (req, res) => {
    const { rows } = await pool.query(`SELECT * FROM ${table} WHERE ${key} = $1`, [id(req.params.id)]);
    if (!rows[0]) fail('Record not found.', 404);
    res.json({ success: true, data: rows[0] });
  });

  // Column names come from clean() below, never from the user
  router.post('/', async (req, res) => {
    const data = clean(req.body ?? {});
    const columns = Object.keys(data);
    const { rows } = await pool.query(
      `INSERT INTO ${table} (${columns.join(', ')})
       VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING *`,
      Object.values(data));
    res.status(201).json({ success: true, data: rows[0] });
  });

  router.put('/:id', async (req, res) => {
    const data = clean(req.body ?? {});
    const columns = Object.keys(data);
    const { rows } = await pool.query(
      `UPDATE ${table} SET ${columns.map((c, i) => `${c} = $${i + 1}`).join(', ')}
       WHERE ${key} = $${columns.length + 1} RETURNING *`,
      [...Object.values(data), id(req.params.id)]);
    if (!rows[0]) fail('Record not found.', 404);
    res.json({ success: true, data: rows[0] });
  });

  // A record used in any order cannot be deleted (the database refuses, see app.js)
  router.delete('/:id', async (req, res) => {
    const { rowCount } = await pool.query(`DELETE FROM ${table} WHERE ${key} = $1`, [id(req.params.id)]);
    if (!rowCount) fail('Record not found.', 404);
    res.json({ success: true, message: 'Deleted.' });
  });

  return router;
}

export default {
  customers: recordRouter({
    table: 'customers', key: 'customer_id', searchColumns: ['name', 'phone'], orderBy: 'name',
    clean: (b) => ({
      name: text(b.name, 'Name', { max: 100 }),
      phone: phone(b.phone),
      default_address: text(b.default_address, 'Address'),
      landmark: text(b.landmark, 'Landmark', { required: false, max: 200 }),
      language: oneOf(b.language || 'Urdu', ['Urdu', 'English'], 'language'),
      notes: text(b.notes, 'Notes', { required: false }),
    }),
  }),
  shops: recordRouter({
    table: 'shops', key: 'shop_id', searchColumns: ['shop_name', 'address'], orderBy: 'shop_name',
    clean: (b) => ({
      shop_name: text(b.shop_name, 'Shop name', { max: 100 }),
      address: text(b.address, 'Address'),
      contact_number: phone(b.contact_number, 'Contact number'),
      payment_terms: text(b.payment_terms, 'Payment terms', { required: false }),
      status: oneOf(b.status || 'Active', ['Active', 'Inactive'], 'status'),
    }),
  }),
  zones: recordRouter({
    table: 'zones', key: 'zone_id', searchColumns: ['zone_name'], orderBy: 'zone_name',
    clean: (b) => ({
      zone_name: text(b.zone_name, 'Zone name', { max: 100 }),
      delivery_fee: number(b.delivery_fee, 'Delivery fee'),
    }),
  }),
};
