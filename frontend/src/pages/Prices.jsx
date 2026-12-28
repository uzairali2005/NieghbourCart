import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Field from './Field.jsx';

const EMPTY = { item_name: '', unit: '', unit_price: '' };
export const daysAgo = (date) => {
  const days = Math.floor((Date.now() - new Date(date)) / 86400000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
};

export default function Prices() {
  const [shops, setShops] = useState([]);
  const [shop, setShop] = useState('');
  const [prices, setPrices] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

  const load = (shopId) => (shopId
    ? api(`/prices?shop_id=${shopId}`).then((res) => setPrices(res.data)).catch((err) => setError(err.message))
    : Promise.resolve(setPrices([])));

  useEffect(() => { api('/shops').then((res) => setShops(res.data)).catch((err) => setError(err.message)); }, []);

  function choose(value) {
    setShop(value);
    setForm(EMPTY);
    setError('');
    setPrices([]);
    load(value);
  }

  async function send(path, method, body) {
    setError('');
    try {
      await api(path, { method, body });
      setForm(EMPTY);
      await load(shop);
    } catch (err) {
      setError(err.message);
    }
  }

  function save(event) {
    event.preventDefault();
    send(form.price_id ? `/prices/${form.price_id}` : '/prices', form.price_id ? 'PUT' : 'POST',
      { ...form, shop_id: shop });
  }

  return (
    <>
      <h1>Prices</h1>
      <div className="card">
        <Field label="Shop" value={shop} onChange={choose}
          choices={[['', 'Choose…'], ...shops.map((s) => [s.shop_id, s.shop_name])]} />
        <p className="muted">Prices are suggestions. Confirming an order updates them.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {shop && (
        <>
          <form className="card" onSubmit={save}>
            <div className="grid">
              <Field label="Item" value={form.item_name} onChange={set('item_name')} required />
              <Field label="Unit (kg, litre, pack)" value={form.unit} onChange={set('unit')} />
              <Field label="Unit price (PKR)" type="number" min="0" step="0.01" required
                value={form.unit_price} onChange={set('unit_price')} />
            </div>
            <div className="actions">
              <button className="primary">{form.price_id ? 'Save price' : 'Add price'}</button>
              {form.price_id && <button type="button" onClick={() => setForm(EMPTY)}>Go back</button>}
            </div>
          </form>
          {prices.length === 0 ? <p className="empty">No prices for this shop yet.</p> : (
            <div className="table">
              <table>
                <thead><tr><th>Item</th><th>Unit</th><th>Price (PKR)</th><th>Updated</th><th /></tr></thead>
                <tbody>
                  {prices.map((p) => (
                    <tr key={p.price_id}>
                      <td>{p.item_name}</td>
                      <td>{p.unit}</td>
                      <td>{p.unit_price}</td>
                      <td>{daysAgo(p.updated_at)}</td>
                      <td className="actions">
                        <button onClick={() => { setForm(p); window.scrollTo(0, 0); }}>Edit</button>
                        <button className="danger" onClick={() => window.confirm(`Delete the price of ${p.item_name}?`)
                          && send(`/prices/${p.price_id}`, 'DELETE')}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
