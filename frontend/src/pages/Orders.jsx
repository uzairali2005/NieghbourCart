import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import Field from './Field.jsx';
import Status from '../components/Status.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';

// One plain sentence about where an order got to, or why it stopped
function whatHappened(o) {
  const rider = o.rider_name ?? 'the Rider';
  switch (o.order_status) {
    case 'Pending': return 'Waiting to be confirmed';
    case 'Confirmed': return 'Waiting for a Rider';
    case 'Assigned': return `Given to ${rider}`;
    case 'Picked Up': return `${rider} has the items`;
    case 'Out for Delivery': return `${rider} is on the way`;
    case 'Delivered':
      return `${rider} delivered, took PKR ${o.amount_collected}`
        + (o.difference_reason ? ` (${o.difference_reason})` : '');
    case 'Failed Delivery': return `${rider} could not deliver: ${o.failure_reason}`;
    case 'Cancelled':
      return `Cancelled: ${o.cancel_reason}` + (o.return_note ? `. Items: ${o.return_note}` : '');
    default: return '';
  }
}

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/orders?${new URLSearchParams({ search, status })}`)
      .then((res) => setOrders(res.data))
      .catch((err) => setError(err.message));
  }, [search, status]);

  return (
    <>
      <div className="head">
        <h1>Orders</h1>
        <Link className="button primary" to="/admin/orders/new">New order</Link>
      </div>
      <div className="card grid">
        <Field label="Search (name, phone or order number)" value={search} onChange={setSearch} />
        <Field label="Status" value={status} onChange={setStatus}
          choices={[['', 'All'], 'Pending', 'Confirmed', 'Assigned', 'Picked Up',
            'Out for Delivery', 'Delivered', 'Failed Delivery', 'Cancelled']} />
      </div>
      {error && <p className="error">{error}</p>}
      {orders.length === 0 && <p className="empty">No orders match. Change the search, or add a new order.</p>}
      <div className="table" hidden={orders.length === 0}>
        <table>
          <thead><tr><th>No.</th><th>Customer</th><th>Shop</th><th>Total (PKR)</th><th>Status</th><th>What happened</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.order_id}>
                <td><Link to={`/admin/orders/${o.order_id}`}>#{o.order_id}</Link></td>
                <td><div>{o.customer_name}</div><WhatsAppButton order={o} small /></td>
                <td>{o.shop_name}</td>
                <td>{o.total_amount}</td>
                <td><Status value={o.order_status} /></td>
                <td className="story">
                  {whatHappened(o)}
                  {o.last_change && (
                    <small className="muted">
                      {new Date(o.last_change).toLocaleString('en-PK',
                        { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                    </small>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
