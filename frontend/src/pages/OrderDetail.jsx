import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import AssignRider from './AssignRider.jsx';
import Status from '../components/Status.jsx';
import Steps from '../components/Steps.jsx';
import Quantity from '../components/Quantity.jsx';
import WhatsAppButton from '../components/WhatsAppButton.jsx';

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
      <div className="head">
        <h1>Order #{order.order_id}</h1>
        <Status value={order.order_status} />
        <Link className="button" to={`/admin/orders/new?from=${order.order_id}`}>Repeat order</Link>
      </div>
      <Steps status={order.order_status} />
      {order.order_status === 'Cancelled' && (
        <div className="error">
          <strong>Cancelled:</strong> {order.cancel_reason}
          {order.return_note && <div>Items: {order.return_note}</div>}
        </div>
      )}
      <div className="grid">
        <div className="slip">
          <h3>{order.shop_name}</h3>
          <ul className="lines">
            {order.items.map((i) => (
              <li key={i.order_item_id}>
                <span>{i.product_name}{' '}
                  <Quantity quantity={i.quantity} unit={i.unit} />
                  {i.allow_substitute && <small className="muted"> (substitute OK)</small>}</span>
                <span>{i.line_total}</span>
              </li>
            ))}
            <li><span>Delivery, {order.zone_name}</span><span>{order.delivery_fee}</span></li>
          </ul>
          <div className="total"><span>Total</span><span className="money">PKR {order.total_amount}</span></div>
        </div>
        <div className="card">
          <h3>{order.customer_name}</h3>
          <div className="contact">
            <span>{order.contact_phone}</span>
            <WhatsAppButton order={order} />
          </div>
          <div>{order.delivery_address}{order.landmark && ` (near ${order.landmark})`}</div>
          {order.delivery_note && <div>Note: {order.delivery_note}</div>}
          <div className="muted">Order came by {order.order_source.toLowerCase()}</div>
        </div>
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {order.order_status === 'Pending' && (
        <div className="card">
          <label className="check">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
            I checked the shop, and the customer agreed to PKR {order.total_amount}
          </label>
          <div className="actions">
            <button className="primary" disabled={!agreed} onClick={() => act('confirm', { customer_agreed: true })}>Confirm order</button>
            <Link className="button" to={`/admin/orders/${id}/edit`}>Edit</Link>
          </div>
        </div>
      )}
      {['Confirmed', 'Assigned', 'Failed Delivery'].includes(order.order_status) && (
        <AssignRider key={order.order_status} onAssign={(rider_id) => act('assign', { rider_id })} />
      )}
      {['Pending', 'Confirmed', 'Assigned', 'Failed Delivery'].includes(order.order_status) && (
        <button className="danger" onClick={cancel}>Cancel order</button>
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
