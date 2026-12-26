import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import AssignRider from './AssignRider.jsx';

export default function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/orders/${id}`).then((res) => setOrder(res.data)).catch((err) => setError(err.message));
  }, [id]);

  async function act(action, body) {
    setError('');
    try {
      const res = await api(`/orders/${id}/${action}`, { method: 'POST', body });
      setOrder(res.data);
    } catch (err) {
      setError(err.message);
    }
  }

  function cancel() {
    const reason = window.prompt('Why is this order being cancelled?');
    if (!reason) return;
    let return_note;
    if (order.order_status === 'Failed Delivery') {
      return_note = window.prompt('What happened to the items? (for example: returned to shop)');
      if (!return_note) return;
    }
    act('cancel', { reason, return_note });
  }

  if (!order) return <p>{error || 'Loading…'}</p>;

  return (
    <>
      <h1>Order #{order.order_id} – {order.order_status}</h1>
      <div className="card">
        <div><strong>{order.customer_name}</strong>, {order.contact_phone}</div>
        <div>{order.delivery_address}{order.landmark && ` (near ${order.landmark})`}</div>
        {order.delivery_note && <div>Note: {order.delivery_note}</div>}
        <div>Shop: {order.shop_name} · Zone: {order.zone_name} · Came by: {order.order_source}</div>
      </div>
      <div className="table">
        <table>
          <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th><th>Substitute</th></tr></thead>
          <tbody>
            {order.items.map((i) => (
              <tr key={i.order_item_id}>
                <td>{i.product_name}</td>
                <td>{i.quantity} {i.unit}</td>
                <td>{i.unit_price}</td>
                <td>{i.line_total}</td>
                <td>{i.allow_substitute ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Items: PKR {order.items_subtotal} + delivery: PKR {order.delivery_fee} =
        <strong> PKR {order.total_amount}</strong></p>

      {error && <p className="error" role="alert">{error}</p>}
      {order.order_status === 'Pending' && (
        <div className="card">
          <label className="check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            I checked the shop, and the customer agreed to PKR {order.total_amount}
          </label>
          <div className="actions">
            <button disabled={!agreed} onClick={() => act('confirm', { customer_agreed: true })}>Confirm order</button>
            <Link className="button" to={`/admin/orders/${id}/edit`}>Edit</Link>
          </div>
        </div>
      )}
      {['Confirmed', 'Assigned', 'Failed Delivery'].includes(order.order_status) && (
        <AssignRider key={order.order_status} onAssign={(rider_id) => act('assign', { rider_id })} />
      )}
      {['Pending', 'Confirmed', 'Assigned', 'Failed Delivery'].includes(order.order_status) && (
        <button onClick={cancel}>Cancel order</button>
      )}

      {order.attempts.length > 0 && (
        <>
          <h2>Delivery attempts</h2>
          <ul>
            {order.attempts.map((a) => (
              <li key={a.delivery_id}>
                {a.rider_name}: {a.outcome}{a.failure_reason && ` (${a.failure_reason})`}
              </li>
            ))}
          </ul>
        </>
      )}
      {order.payment?.amount_collected != null && (
        <p>
          Cash: PKR {order.payment.amount_collected} – {order.payment.payment_status}
          {order.payment.difference_reason && ` (difference: ${order.payment.difference_reason})`}
        </p>
      )}

      <h2>History</h2>
      <ul>
        {order.history.map((h) => (
          <li key={h.history_id}>
            {new Date(h.changed_at).toLocaleString()} – {h.new_status} by {h.username}
            {h.note && `: ${h.note}`}
          </li>
        ))}
      </ul>
    </>
  );
}
