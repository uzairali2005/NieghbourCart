import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Steps from '../components/Steps.jsx';
import { REASONS, useLanguage } from '../i18n.jsx';
import Quantity from '../components/Quantity.jsx';
import NotifyButton from '../components/NotifyButton.jsx';

const NEXT = {
  Assigned: ['Picked Up', 'pickedUp'],
  'Picked Up': ['Out for Delivery', 'going'],
  'Out for Delivery': ['Delivered', 'delivered'],
};

// Ready-made reasons, so a Rider does not have to type English
function Reason({ kind, label, value, onChange }) {
  const { lang, t } = useLanguage();
  const [other, setOther] = useState(false);
  return (
    <>
      <label>{label}
        <select required value={other ? 'other' : value}
          onChange={(e) => {
            setOther(e.target.value === 'other');
            onChange(e.target.value === 'other' ? '' : e.target.value);
          }}>
          <option value="">{t('choose')}</option>
          {REASONS[kind].map(([en, ur]) => <option key={en} value={en}>{lang === 'ur' ? ur : en}</option>)}
          <option value="other">{t('other')}</option>
        </select>
      </label>
      {other && (
        <label>{t('write')}
          <input dir="auto" value={value} required onChange={(e) => onChange(e.target.value)} />
        </label>
      )}
    </>
  );
}

// One delivery. "panel" opens a small form for cash or for a problem.
function DeliveryCard({ d, send }) {
  const { lang, t, status: statusName } = useLanguage();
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
      <Steps status={d.order_status} from="Assigned" label={statusName} />
      <div className="slip">
        <h3><bdi>{d.customer_name}</bdi></h3>
        <div><bdi>{d.delivery_address}</bdi>{d.landmark && <> ({t('near')} <bdi>{d.landmark}</bdi>)</>}</div>
        {d.delivery_note && <div>{t('note')}: <bdi>{d.delivery_note}</bdi></div>}
        <p className="muted">
          {t('order')} <bdi dir="ltr">#{d.order_id}</bdi><br />
          {t('buyFrom')} <bdi>{d.shop_name}, {d.shop_address}</bdi>
        </p>
        <ul className="lines">
          {d.items.map((i, n) => (
            <li key={n}>
              <span><bdi>{i.name}</bdi>{i.substitute && <small className="muted"> ({t('substitute')})</small>}</span>
              <Quantity quantity={i.quantity} unit={i.unit} urdu={lang === 'ur'} />
            </li>
          ))}
        </ul>
        <div className="total"><span>{t('takeCash')}</span><span className="money" dir="ltr">PKR {d.total_amount}</span></div>
      </div>

      {panel ? (
        <form className="card" onSubmit={submit}>
          {panel === 'cash' && (
            <label>{t('cashTaken')}
              <input dir="ltr" type="number" inputMode="decimal" min="0" step="0.01" required
                value={amount} onChange={(e) => setAmount(e.target.value)} />
            </label>
          )}
          {(panel === 'problem' || different) && (
            <Reason key={panel} kind={panel === 'problem' ? 'problem' : 'amount'}
              label={t(panel === 'problem' ? 'whatProblem' : 'whyDifferent')}
              value={reason} onChange={setReason} />
          )}
          <button className="primary big">{t(panel === 'cash' ? 'save' : 'send')}</button>
          <button type="button" onClick={() => open('')}>{t('back')}</button>
        </form>
      ) : (
        <div className="card">
          <button className="primary big" onClick={() => (status === 'Delivered'
            ? open('cash') : send(`${base}/status`, 'PATCH', { status }))}>
            {t(label)}
          </button>
          <a className="button big" href={`tel:${d.contact_phone}`}>{t('call')} <bdi dir="ltr">{d.contact_phone}</bdi></a>
          <button className="danger" onClick={() => open('problem')}>{t('problem')}</button>
        </div>
      )}
    </article>
  );
}

export default function RiderHome() {
  const { lang, t, status: statusName } = useLanguage();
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
    // Also reload when the Rider comes back, for example by tapping a notification
    const onReturn = () => { if (!document.hidden) load(); };
    document.addEventListener('visibilitychange', onReturn);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onReturn);
    };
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

  // Server messages are in English, so Urdu shows a simple message with it
  const problemText = error && (lang === 'ur' ? <>{t('failed')} <bdi className="muted">{error}</bdi></> : error);
  if (!deliveries) return <p>{problemText || t('loading')}</p>;

  return (
    <>
      <h1>{t('title')}</h1>
      <NotifyButton />
      {error && <p className="error" role="alert">{problemText}</p>}
      {deliveries.length === 0 && (
        <p className="empty">{t('none')}</p>
      )}
      {deliveries.map((d) => <DeliveryCard key={d.delivery_id} d={d} send={send} />)}

      {cash.length > 0 && (
        <>
          <h2>{t('handover')}</h2>
          {cash.map((p) => (
            <div className="card" key={p.payment_id}>
              <div>{t('order')} <bdi dir="ltr">#{p.order_id}</bdi>: <strong dir="ltr">PKR {p.amount_collected}</strong></div>
              <button className="primary" onClick={() => send(`/payments/${p.payment_id}/handover`, 'PATCH')}>
                {t('gave')}
              </button>
            </div>
          ))}
        </>
      )}

      {history.length > 0 && (
        <>
          <h2>{t('done')}</h2>
          <ul className="history">
            {history.map((h) => (
              <li key={h.delivery_id}>
                <div>
                  <div><bdi dir="ltr">#{h.order_id}</bdi> <bdi>{h.zone_name}</bdi></div>
                  <small className="muted">
                    {new Date(h.ended_at).toLocaleString(lang === 'ur' ? 'ur-PK' : 'en-PK',
                      { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                  </small>
                </div>
                <div className="end">
                  <strong dir="ltr">PKR {h.amount_collected}</strong>
                  <span className={`status s-${h.payment_status.toLowerCase().replaceAll(' ', '-')}`}>
                    {statusName(h.payment_status)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
