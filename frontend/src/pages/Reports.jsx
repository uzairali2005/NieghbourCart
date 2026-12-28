import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Field from './Field.jsx';

// Today's date, or a few days back, as yyyy-mm-dd on this computer
const day = (back = 0) => new Date(Date.now() - back * 86400000).toLocaleDateString('en-CA');

export default function Reports() {
  const [from, setFrom] = useState(day(6));
  const [to, setTo] = useState(day());
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!from || !to) return;
    let current = true;
    api(`/reports?from=${from}&to=${to}`)
      .then((res) => { if (current) { setReport(res.data); setError(''); } })
      .catch((err) => { if (current) { setReport(null); setError(err.message); } });
    return () => { current = false; };
  }, [from, to]);

  const t = report?.totals;
  return (
    <>
      <div className="head">
        <h1>Reports</h1>
        <button onClick={() => window.print()}>Print or save as PDF</button>
      </div>
      <div className="card grid">
        <Field label="From" type="date" value={from} onChange={setFrom} />
        <Field label="To" type="date" value={to} onChange={setTo} />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {t && (
        <>
          <div className="table">
            <table>
              <tbody>
                <tr><th>Orders placed</th><td>{t.orders_placed}</td></tr>
                <tr><th>Delivered</th><td>{t.delivered}</td></tr>
                <tr><th>Failed delivery attempts</th><td>{t.failed}</td></tr>
                <tr><th>Cancelled</th><td>{t.cancelled}</td></tr>
                <tr><th>Cash collected (PKR)</th><td>{t.cash_collected}</td></tr>
                <tr><th>Cash verified (PKR)</th><td>{t.cash_verified}</td></tr>
              </tbody>
            </table>
          </div>
          <h2>By Rider</h2>
          {report.riders.length === 0 ? <p className="empty">No finished deliveries in these dates.</p> : (
            <div className="table">
              <table>
                <thead><tr><th>Rider</th><th>Delivered</th><th>Failed</th><th>Cash collected</th><th>Not yet verified</th></tr></thead>
                <tbody>
                  {report.riders.map((r) => (
                    <tr key={r.rider_id}>
                      <td>{r.name}</td><td>{r.delivered}</td><td>{r.failed}</td>
                      <td>{r.cash_collected}</td><td>{r.cash_unverified}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
