import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import Status from '../components/Status.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  // Loads now, then refreshes every 30 seconds
  useEffect(() => {
    const load = () => api('/dashboard')
      .then((res) => { setData(res.data); setError(''); })
      .catch((err) => setError(err.message));
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, []);

  if (!data) return <p>{error || 'Loading…'}</p>;
  const failed = data.active.filter((o) => o.order_status === 'Failed Delivery').length;

  return (
    <>
      <div className="head">
        <h1>Today</h1>
        <Link className="button primary" to="/admin/orders/new">New order</Link>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="summary">
        <div><span className="money">{data.active.length}</span>active orders</div>
        <div className={failed ? 'alert' : ''}><span className="money">{failed}</span>failed deliveries</div>
        <div><span className="money">PKR {data.cash.amount}</span>
          <Link to="/admin/payments">cash not yet checked</Link></div>
      </div>

      <h2>New today</h2>
      {data.today.length ? (
        <div className="actions">
          {data.today.map((t) => (
            <span key={t.order_status}><Status value={t.order_status} /> {t.total}</span>
          ))}
        </div>
      ) : <p className="muted">No new orders yet today.</p>}

      <h2>Active orders</h2>
      {data.active.length === 0 ? (
        <p className="empty">Nothing is waiting. When a customer calls or messages, add a new order.</p>
      ) : (
        <div className="table">
          <table>
            <thead><tr><th>No.</th><th>Customer</th><th>Status</th><th>Rider</th><th>Total (PKR)</th></tr></thead>
            <tbody>
              {data.active.map((o) => (
                <tr key={o.order_id}>
                  <td><Link to={`/admin/orders/${o.order_id}`}>#{o.order_id}</Link></td>
                  <td><div>{o.customer_name}</div><WhatsAppButton order={o} small /></td>
                  <td><Status value={o.order_status} /></td>
                  <td>{o.rider_name ?? 'Not assigned'}</td>
                  <td>{o.total_amount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data.cancelled?.length > 0 && (
        <>
          <h2>Cancelled today</h2>
          <div className="table">
            <table>
              <thead><tr><th>No.</th><th>Customer</th><th>Reason</th></tr></thead>
              <tbody>
                {data.cancelled.map((o) => (
                  <tr key={o.order_id}>
                    <td><Link to={`/admin/orders/${o.order_id}`}>#{o.order_id}</Link></td>
                    <td><div>{o.customer_name}</div><WhatsAppButton order={o} small /></td>
                    <td>{o.cancel_reason}</td>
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
