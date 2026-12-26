import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import Field from './Field.jsx';

const newItem = () => ({
  rowKey: crypto.randomUUID?.() ?? String(Math.random()),
  product_name: '', quantity: '1', unit: '', unit_price: '', allow_substitute: false,
});

export default function OrderForm() {
  const { id } = useParams(); // present when editing
  const navigate = useNavigate();
  const [lists, setLists] = useState(null);
  const [order, setOrder] = useState({
    customer_id: '', shop_id: '', zone_id: '', order_source: 'Message',
    delivery_address: '', contact_phone: '', landmark: '', delivery_note: '', delivery_fee: '',
  });
  const [items, setItems] = useState([newItem()]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const sent = useRef(false); // blocks a second click before the button has redrawn
  const set = (field) => (value) => setOrder((o) => ({ ...o, [field]: value }));

  useEffect(() => {
    Promise.all([api('/customers'), api('/shops'), api('/zones'), id ? api(`/orders/${id}`) : null])
      .then(([customers, shops, zones, existing]) => {
        setLists({
          customers: customers.data,
          shops: shops.data.filter((s) => s.status === 'Active'),
          zones: zones.data,
        });
        if (existing) {
          const data = existing.data;
          setOrder(Object.fromEntries(Object.keys(order).map((k) => [k, data[k] ?? ''])));
          setItems(data.items.map((i) => ({
            ...newItem(), ...i, unit: i.unit ?? '',
          })));
        }
      })
      .catch((err) => setError(err.message));
  }, [id]);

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
      <datalist id="units">
        {['kg', 'g', 'litre', 'ml', 'dozen', 'pack', 'piece'].map((u) => <option key={u} value={u} />)}
      </datalist>
      {items.map((item) => (
        <div className="card" key={item.rowKey}>
          <div className="grid">
            <Field label="Product" value={item.product_name} required
              onChange={(v) => changeItem(item.rowKey, 'product_name', v)} />
            <Field label="Quantity" type="number" min="0.01" step="0.01" value={item.quantity} required
              onChange={(v) => changeItem(item.rowKey, 'quantity', v)} />
            <Field label="Unit (kg, litre, pack)" list="units" value={item.unit}
              onChange={(v) => changeItem(item.rowKey, 'unit', v)} />
            <Field label="Unit price (PKR)" type="number" min="0" step="0.01" value={item.unit_price} required
              onChange={(v) => changeItem(item.rowKey, 'unit_price', v)} />
          </div>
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
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary big" disabled={saving}>{saving ? 'Saving…' : 'Save order'}</button>
    </form>
  );
}
