import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

const NEXT = {
  Assigned: ['Picked Up', 'I picked up the items'],
  'Picked Up': ['Out for Delivery', 'I am going to the customer'],
  'Out for Delivery': ['Delivered', 'Delivered and cash taken'],
};

export default function RiderHome() {
  const [deliveries, setDeliveries] = useState(null);
  const [cash, setCash] = useState([]);
  const [error, setError] = useState('');

  const load = () => Promise.all([api('/deliveries/my'), api('/payments/my')])
    .then(([d, p]) => { setDeliveries(d.data); setCash(p.data); })
    .catch((err) => setError(err.message));

  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  async function send(path, method, body) {
    setError('');
    try {
      await api(path, { method, body });
    } catch (err) {
      setError(err.message);
    }
    await load();
  }

  function next(d) {
    const [status] = NEXT[d.order_status];
    const body = { status };
    if (status === 'Delivered') {
      const amount = window.prompt(`Cash taken (PKR). Amount due: ${d.total_amount}`, d.total_amount);
      if (amount === null) return;
      body.amount_collected = amount;
      if (Number(amount) !== Number(d.total_amount)) {
        body.difference_reason = window.prompt('Why is the amount different?');
        if (!body.difference_reason) return;
      }
    }
    send(`/deliveries/${d.delivery_id}/status`, 'PATCH', body);
  }

  function problem(d) {
    const reason = window.prompt('What is the problem?');
    if (reason) send(`/deliveries/${d.delivery_id}/failure`, 'POST', { reason });
  }

  if (!deliveries) return <p>{error || 'Loading…'}</p>;

  return (
    <>
      <h1>My Deliveries</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {deliveries.length === 0 && <p>No deliveries now.</p>}
      {deliveries.map((d) => (
        <div className="card" key={d.delivery_id}>
          <strong>Order #{d.order_id} – {d.order_status}</strong>
          <div>Shop: {d.shop_name}, {d.shop_address}</div>
          <div>To: {d.customer_name}, {d.delivery_address}{d.landmark && ` (near ${d.landmark})`}</div>
          {d.delivery_note && <div>Note: {d.delivery_note}</div>}
          <ul>
            {d.items.map((i, n) => (
              <li key={n}>{i.quantity} {i.unit} {i.name}{i.substitute && ' (substitute OK)'}</li>
            ))}
          </ul>
          <div>Take <strong>PKR {d.total_amount}</strong></div>
          <a className="button" href={`tel:${d.contact_phone}`}>Call {d.contact_phone}</a>
          <button className="big" onClick={() => next(d)}>{NEXT[d.order_status][1]}</button>
          <button onClick={() => problem(d)}>Report a problem</button>
        </div>
      ))}

      {cash.length > 0 && (
        <>
          <h2>Cash to hand over</h2>
          {cash.map((p) => (
            <div className="card" key={p.payment_id}>
              <div>Order #{p.order_id}: <strong>PKR {p.amount_collected}</strong></div>
              <button onClick={() => send(`/payments/${p.payment_id}/handover`, 'PATCH')}>
                I gave this to the Admin
              </button>
            </div>
          ))}
        </>
      )}
    </>
  );
}
