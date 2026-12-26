import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';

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
      <h1>Dashboard</h1>
      {error && <p className="error">{error}</p>}
      <div className="grid">
        <div className="card"><span>Active orders</span><strong>{data.active.length}</strong></div>
        <div className="card"><span>Failed deliveries</span><strong>{failed}</strong></div>
        <div className="card">
          <span><Link to="/admin/payments">Cash not yet checked</Link></span>
          <strong>PKR {data.cash.amount} ({data.cash.total})</strong>
        </div>
      </div>

      <h2>Today’s new orders</h2>
      <p>{data.today.length
        ? data.today.map((t) => `${t.order_status}: ${t.total}`).join(' · ')
        : 'No orders yet today.'}</p>

      <h2>Active orders</h2>
      <div className="table">
        <table>
          <thead><tr><th>No.</th><th>Customer</th><th>Status</th><th>Rider</th><th>Total (PKR)</th></tr></thead>
          <tbody>
            {data.active.map((o) => (
              <tr key={o.order_id}>
                <td><Link to={`/admin/orders/${o.order_id}`}>#{o.order_id}</Link></td>
                <td>{o.customer_name}</td>
                <td>{o.order_status}</td>
                <td>{o.rider_name ?? '–'}</td>
                <td>{o.total_amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
