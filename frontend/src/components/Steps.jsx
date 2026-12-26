const FLOW = ['Pending', 'Confirmed', 'Assigned', 'Picked Up', 'Out for Delivery', 'Delivered'];

// Shows how far an order has got. Failed and Cancelled orders only show their badge.
export default function Steps({ status, from = 'Pending', label = (s) => s }) {
  const steps = FLOW.slice(FLOW.indexOf(from));
  const at = steps.indexOf(status);
  if (at < 0) return null;
  return (
    <ol className="steps">
      {steps.map((step, i) => {
        const done = i < at || status === 'Delivered';
        return (
          <li key={step} className={done ? 'done' : i === at ? 'now' : ''}
            aria-current={i === at ? 'step' : undefined}>
            {label(step)}
          </li>
        );
      })}
    </ol>
  );
}
