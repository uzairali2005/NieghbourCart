import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../services/api.js';
import Field from './Field.jsx';
import { daysAgo } from './Prices.jsx';

const same = (a, b) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

const newItem = () => ({
  rowKey: crypto.randomUUID?.() ?? String(Math.random()),
  product_name: '', quantity: '1', unit: '', unit_price: '', allow_substitute: false,
});

export default function OrderForm() {
  const { id } = useParams(); // present when editing
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const from = id ? null : params.get('from'); // present when repeating an old order
  const [lists, setLists] = useState(null);
  const [order, setOrder] = useState({
    customer_id: '', shop_id: '', zone_id: '', order_source: 'Message',
    delivery_address: '', contact_phone: '', landmark: '', delivery_note: '', delivery_fee: '',
  });
  const [items, setItems] = useState([newItem()]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [prices, setPrices] = useState([]); // the chosen shop's price list
  const sent = useRef(false); // blocks a second click before the button has redrawn
  const set = (field) => (value) => setOrder((o) => ({ ...o, [field]: value }));

  useEffect(() => {
    const source = id ?? from;
    Promise.all([api('/customers'), api('/shops'), api('/zones'), source ? api(`/orders/${source}`) : null])
      .then(([customers, shops, zones, existing]) => {
        setLists({
          customers: customers.data,
          shops: shops.data.filter((s) => s.status === 'Active'),
          zones: zones.data,
        });
        if (existing) {
          const data = existing.data;
          const copy = Object.fromEntries(Object.keys(order).map((k) => [k, data[k] ?? '']));
          if (from) {
            // A new order: today's zone fee, and no shop that has since been closed
            copy.delivery_fee = '';
            copy.order_source = 'Message';
            if (!shops.data.some((s) => s.shop_id === data.shop_id && s.status === 'Active')) copy.shop_id = '';
          }
          setOrder(copy);
          setItems(data.items.map((i) => ({
            ...newItem(), ...i, unit: i.unit ?? '',
          })));
        }
      })
      .catch((err) => setError(err.message));
  }, [id, from]);

  useEffect(() => {
    setPrices([]);
    if (!order.shop_id) return;
    let current = true;
    // Suggestions are a help only, so the order can still be typed if this fails
    api(`/prices?shop_id=${order.shop_id}`).then((res) => current && setPrices(res.data)).catch(() => {});
    return () => { current = false; };
  }, [order.shop_id]);

  const listed = (name, unit) => prices.find((p) => same(p.item_name, name) && same(p.unit, unit));

  // Typing or picking a listed item fills its unit and price. Both can still be changed.
  function changeProduct(rowKey, field, value) {
    setItems((rows) => rows.map((i) => {
      if (i.rowKey !== rowKey) return i;
      const next = { ...i, [field]: value };
      const match = field === 'unit'
        ? listed(next.product_name, value)
        : listed(value, i.unit) ?? prices.find((p) => same(p.item_name, value));
      if (match) return { ...next, unit: match.unit, unit_price: match.unit_price, filled: true };
      // Do not leave behind a price that was filled in for a different item
      return i.filled ? { ...next, unit_price: '', filled: false } : next;
    }));
  }

  // Choosing a customer fills in their usual address and phone
  function chooseCustomer(value) {
    const c = lists.customers.find((x) => String(x.customer_id) === value);
    setOrder((o) => ({
      ...o, customer_id: value,
      delivery_address: c?.default_address ?? '', contact_phone: c?.phone ?? '',
      landmark: c?.landmark ?? '',
    }));
  }

  const changeItem = (rowKey, field, value) =>
    setItems(items.map((i) => (i.rowKey === rowKey ? { ...i, [field]: value } : i)));

  async function save(event) {
    event.preventDefault();
    if (sent.current) return;
    sent.current = true;
    setSaving(true);
    setError('');
    try {
      const res = await api(id ? `/orders/${id}` : '/orders',
        { method: id ? 'PUT' : 'POST', body: { ...order, items } });
      navigate(`/admin/orders/${res.data.order_id}`);
    } catch (err) {
      setError(err.message);
      // Saving failed, so allow another try
      sent.current = false;
      setSaving(false);
    }
  }

  if (!lists) return <p>{error || 'Loading…'}</p>;

  // Only a preview. The backend calculates the real total.
  const subtotal = items.reduce((sum, i) => sum + (Number(i.quantity) * Number(i.unit_price) || 0), 0);
  const zone = lists.zones.find((z) => String(z.zone_id) === String(order.zone_id));
  const fee = Number(order.delivery_fee === '' ? zone?.delivery_fee ?? 0 : order.delivery_fee);
  const pick = (rows, key, label) => [['', 'Choose…'], ...rows.map((r) => [r[key], label(r)])];

  return (
    <form onSubmit={save}>
      <h1>{id ? `Edit order #${id}` : 'New order'}</h1>
      {from && <p className="muted">Copied from order #{from}. Check the prices with the shop before saving.</p>}
      <div className="card">
        <div className="grid">
          <Field label="Customer" value={order.customer_id} onChange={chooseCustomer} required
            choices={pick(lists.customers, 'customer_id', (c) => `${c.name} (${c.phone})`)} />
          <Field label="Shop" value={order.shop_id} onChange={set('shop_id')} required
            choices={pick(lists.shops, 'shop_id', (s) => s.shop_name)} />
          <Field label="Zone" value={order.zone_id} onChange={set('zone_id')} required
            choices={pick(lists.zones, 'zone_id', (z) => `${z.zone_name} (PKR ${z.delivery_fee})`)} />
          <Field label="Order came by" value={order.order_source} onChange={set('order_source')}
            choices={['Message', 'Voice note', 'Photo', 'Call']} />
          <Field label="Delivery address" value={order.delivery_address} onChange={set('delivery_address')} required />
          <Field label="Contact phone" value={order.contact_phone} onChange={set('contact_phone')} required />
          <Field label="Landmark" value={order.landmark} onChange={set('landmark')} />
          <Field label="Delivery note" value={order.delivery_note} onChange={set('delivery_note')} />
          <Field label="Delivery fee (empty = zone fee)" type="number" min="0" step="0.01"
            value={order.delivery_fee} onChange={set('delivery_fee')} />
        </div>
        <Link to="/admin/customers">Add a new customer</Link>
      </div>

      <h2>Items</h2>
      <datalist id="products">
        {prices.map((p) => (
          <option key={p.price_id} value={p.item_name}>{`PKR ${p.unit_price}${p.unit && ` per ${p.unit}`}`}</option>
        ))}
      </datalist>
      <datalist id="units">
        {['kg', 'g', 'litre', 'ml', 'dozen', 'pack', 'piece'].map((u) => <option key={u} value={u} />)}
      </datalist>
      {items.map((item) => (
        <div className="card" key={item.rowKey}>
          <div className="grid">
            <Field label="Product" value={item.product_name} required list="products" autoComplete="off"
              onChange={(v) => changeProduct(item.rowKey, 'product_name', v)} />
            <Field label="Quantity" type="number" min="0.01" step="0.01" value={item.quantity} required
              onChange={(v) => changeItem(item.rowKey, 'quantity', v)} />
            <Field label="Unit (kg, litre, pack)" list="units" value={item.unit}
              onChange={(v) => changeProduct(item.rowKey, 'unit', v)} />
            <Field label="Unit price (PKR)" type="number" min="0" step="0.01" value={item.unit_price} required
              onChange={(v) => setItems((rows) => rows.map((i) => (
                i.rowKey === item.rowKey ? { ...i, unit_price: v, filled: false } : i)))} />
          </div>
          {listed(item.product_name, item.unit) && (
            <p className="muted">
              Price list: PKR {listed(item.product_name, item.unit).unit_price}, updated{' '}
              {daysAgo(listed(item.product_name, item.unit).updated_at)}
            </p>
          )}
          <div className="actions">
            <label className="check">
              <input type="checkbox" checked={item.allow_substitute}
                onChange={(e) => changeItem(item.rowKey, 'allow_substitute', e.target.checked)} />
              Substitute allowed
            </label>
            {items.length > 1 && (
              <button type="button" onClick={() => setItems(items.filter((i) => i.rowKey !== item.rowKey))}>
                Remove
              </button>
            )}
          </div>
        </div>
      ))}
      <p><button type="button" onClick={() => setItems([...items, newItem()])}>Add item</button></p>

      <p>Items: PKR {subtotal.toFixed(2)} + delivery: PKR {fee.toFixed(2)} =
        <strong> PKR {(subtotal + fee).toFixed(2)}</strong></p>
      <p className="muted">If you change the shop, check the prices already entered.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary big" disabled={saving}>{saving ? 'Saving…' : 'Save order'}</button>
    </form>
  );
}
