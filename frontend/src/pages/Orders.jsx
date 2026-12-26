import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import Field from './Field.jsx';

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
      <h1>Orders</h1>
      <p><Link className="button" to="/admin/orders/new">New order</Link></p>
      <div className="card grid">
        <Field label="Search (name, phone or order number)" value={search} onChange={setSearch} />
        <Field label="Status" value={status} onChange={setStatus}
          choices={[['', 'All'], 'Pending', 'Confirmed', 'Assigned', 'Picked Up',
            'Out for Delivery', 'Delivered', 'Failed Delivery', 'Cancelled']} />
      </div>
      {error && <p className="error">{error}</p>}
      <div className="table">
        <table>
          <thead><tr><th>No.</th><th>Customer</th><th>Shop</th><th>Total (PKR)</th><th>Status</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.order_id}>
                <td><Link to={`/admin/orders/${o.order_id}`}>#{o.order_id}</Link></td>
                <td>{o.customer_name}</td>
                <td>{o.shop_name}</td>
                <td>{o.total_amount}</td>
                <td>{o.order_status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
