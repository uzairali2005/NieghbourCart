// A plain link, so the browser does not block the new tab. The server writes the message.
export default function WhatsAppButton({ order, small = false }) {
  const label = `Send WhatsApp message to ${order.customer_name} about order ${order.order_id}`;
  return (
    <a className={small ? 'button whatsapp small' : 'button whatsapp'} aria-label={label} title={label}
      href={`/api/orders/${order.order_id}/whatsapp`} target="_blank" rel="noreferrer">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path fill="currentColor" d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      </svg>
      {small ? 'WhatsApp' : 'Message on WhatsApp'}
    </a>
  );
}
