import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import Status from '../components/Status.jsx';

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [error, setError] = useState('');

  const load = () => api('/payments').then((res) => setPayments(res.data))
    .catch((err) => setError(err.message));
  useEffect(() => { load(); }, []);

  async function verify(payment) {
    setError('');
    try {
      await api(`/payments/${payment.payment_id}/verify`, { method: 'PATCH' });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>Cash</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {payments.length === 0 && <p className="empty">No cash yet. It appears here after a rider delivers an order.</p>}
      <div className="table" hidden={payments.length === 0}>
        <table>
          <thead>
            <tr><th>Order</th><th>Rider</th><th>Due</th><th>Collected</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.payment_id}>
                <td><Link to={`/admin/orders/${p.order_id}`}>#{p.order_id}</Link></td>
                <td>{p.rider_name}</td>
                <td>{p.amount_due}</td>
                <td>{p.amount_collected}{p.difference_reason && ` (${p.difference_reason})`}</td>
                <td><Status value={p.payment_status} /></td>
                <td>{p.payment_status === 'Handed Over' && (
                  <button className="primary" onClick={() => verify(p)}>I received it</button>
                )}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
