import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Steps from '../components/Steps.jsx';
import Status from '../components/Status.jsx';

const NEXT = {
  Assigned: ['Picked Up', 'I picked up the items'],
  'Picked Up': ['Out for Delivery', 'I am going to the customer'],
  'Out for Delivery': ['Delivered', 'Delivered and cash taken'],
};

// One delivery. "panel" opens a small form for cash or for a problem.
function DeliveryCard({ d, send }) {
  const [panel, setPanel] = useState('');
  const [amount, setAmount] = useState(d.total_amount);
  const [reason, setReason] = useState('');
  const [status, label] = NEXT[d.order_status];
  const different = Number(amount) !== Number(d.total_amount);
  const base = `/deliveries/${d.delivery_id}`;

  function open(name) {
    setPanel(name);
    setReason('');
  }

  function submit(event) {
    event.preventDefault();
    if (panel === 'problem') send(`${base}/failure`, 'POST', { reason });
    else {
      send(`${base}/status`, 'PATCH',
        { status: 'Delivered', amount_collected: amount, difference_reason: reason });
    }
  }

  return (
    <article>
      <Steps status={d.order_status} from="Assigned" />
      <div className="slip">
        <h3>{d.customer_name}</h3>
        <div>{d.delivery_address}{d.landmark && ` (near ${d.landmark})`}</div>
        {d.delivery_note && <div>Note: {d.delivery_note}</div>}
        <p className="muted">Order #{d.order_id}. Buy from {d.shop_name}, {d.shop_address}</p>
        <ul className="lines">
          {d.items.map((i, n) => (
            <li key={n}>
              <span>{i.name}{i.substitute && <small className="muted"> (substitute OK)</small>}</span>
              <span>{Number(i.quantity)} {i.unit}</span>
            </li>
          ))}
        </ul>
        <div className="total"><span>Take cash</span><span className="money">PKR {d.total_amount}</span></div>
      </div>

      {panel ? (
        <form className="card" onSubmit={submit}>
          {panel === 'cash' && (
            <label>Cash you took (PKR)
              <input type="number" inputMode="decimal" min="0" step="0.01" required
                value={amount} onChange={(e) => setAmount(e.target.value)} />
            </label>
          )}
          {(panel === 'problem' || different) && (
            <label>{panel === 'problem' ? 'What is the problem?' : 'Why is the amount different?'}
              <input value={reason} required onChange={(e) => setReason(e.target.value)} />
            </label>
          )}
          <button className="primary big">{panel === 'cash' ? 'Save delivery' : 'Send problem'}</button>
          <button type="button" onClick={() => open('')}>Go back</button>
        </form>
      ) : (
        <div className="card">
          <button className="primary big" onClick={() => (status === 'Delivered'
            ? open('cash') : send(`${base}/status`, 'PATCH', { status }))}>
            {label}
          </button>
          <a className="button big" href={`tel:${d.contact_phone}`}>Call {d.contact_phone}</a>
          <button className="danger" onClick={() => open('problem')}>Report a problem</button>
        </div>
      )}
    </article>
  );
}

export default function RiderHome() {
  const [deliveries, setDeliveries] = useState(null);
  const [cash, setCash] = useState([]);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');

  const load = () => Promise.all([api('/deliveries/my'), api('/payments/my'), api('/deliveries/history')])
    .then(([d, p, h]) => { setDeliveries(d.data); setCash(p.data); setHistory(h.data); })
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

  if (!deliveries) return <p>{error || 'Loading…'}</p>;

  return (
    <>
      <h1>My Deliveries</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {deliveries.length === 0 && (
        <p className="empty">No deliveries right now. New ones appear here by themselves.</p>
      )}
      {deliveries.map((d) => <DeliveryCard key={d.delivery_id} d={d} send={send} />)}

      {cash.length > 0 && (
        <>
          <h2>Cash to hand over</h2>
          {cash.map((p) => (
            <div className="card" key={p.payment_id}>
              <div>Order #{p.order_id}: <strong>PKR {p.amount_collected}</strong></div>
              <button className="primary" onClick={() => send(`/payments/${p.payment_id}/handover`, 'PATCH')}>
                I gave this to the Admin
              </button>
            </div>
          ))}
        </>
      )}

      {history.length > 0 && (
        <>
          <h2>Delivered</h2>
          <div className="table">
            <table>
              <thead><tr><th>Order</th><th>Area</th><th>Cash (PKR)</th></tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.delivery_id}>
                    <td>#{h.order_id}<br /><small className="muted">
                      {new Date(h.ended_at).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })}
                    </small></td>
                    <td>{h.zone_name}</td>
                    <td>{h.amount_collected}<br /><Status value={h.payment_status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
