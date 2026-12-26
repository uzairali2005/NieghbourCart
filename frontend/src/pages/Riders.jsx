import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Field from './Field.jsx';

const EMPTY = { name: '', phone: '', username: '', password: '' };

export default function Riders() {
  const [riders, setRiders] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [edit, setEdit] = useState(null);
  const [message, setMessage] = useState('');
  const set = (field) => (value) => setForm({ ...form, [field]: value });

  const load = () => api('/riders').then((res) => setRiders(res.data))
    .catch((err) => setMessage(err.message));
  useEffect(() => { load(); }, []);

  async function send(path, method, body, done) {
    setMessage('');
    try {
      await api(path, { method, body });
      done?.();
      load();
    } catch (err) {
      setMessage(err.message);
    }
  }

  function resetPassword(rider) {
    const password = window.prompt(`New temporary password for ${rider.name} (8+ characters)`);
    if (password) {
      send(`/riders/${rider.rider_id}/reset-password`, 'POST', { password },
        () => setMessage('Password changed.'));
    }
  }

  function remove(rider) {
    if (window.confirm(`Delete ${rider.name}? This cannot be undone.`)) {
      send(`/riders/${rider.rider_id}`, 'DELETE', undefined, () => setEdit(null));
    }
  }

  return (
    <>
      <h1>Riders</h1>
      {message && <p className="error" role="alert">{message}</p>}
      {edit ? (
        <form className="card" onSubmit={(e) => {
          e.preventDefault();
          send(`/riders/${edit.rider_id}`, 'PUT', edit, () => setEdit(null));
        }}>
          <strong>Edit Rider</strong>
          <div className="grid">
            <Field label="Name" value={edit.name} onChange={(v) => setEdit({ ...edit, name: v })} required />
            <Field label="Phone" value={edit.phone} onChange={(v) => setEdit({ ...edit, phone: v })} required />
            <Field label="Account" choices={['Active', 'Inactive']} value={edit.account_status}
              onChange={(v) => setEdit({ ...edit, account_status: v })} />
          </div>
          <div className="actions">
            <button className="primary">Save</button>
            <button type="button" onClick={() => setEdit(null)}>Cancel</button>
          </div>
        </form>
      ) : (
        <form className="card" onSubmit={(e) => {
          e.preventDefault();
          send('/riders', 'POST', form, () => setForm(EMPTY));
        }}>
          <strong>Register a Rider</strong>
          <div className="grid">
            <Field label="Name" value={form.name} onChange={set('name')} required />
            <Field label="Phone" value={form.phone} onChange={set('phone')} required />
            <Field label="Username" value={form.username} onChange={set('username')} autoComplete="off" required />
            <Field label="Temporary password" type="password" value={form.password}
              onChange={set('password')} autoComplete="new-password" minLength={8} required />
          </div>
          <div className="actions"><button className="primary">Register</button></div>
        </form>
      )}
      <div className="table">
        <table>
          <thead><tr><th>Name</th><th>Phone</th><th>Account</th><th>Availability</th><th>Active orders</th><th /></tr></thead>
          <tbody>
            {riders.map((r) => (
              <tr key={r.rider_id}>
                <td>{r.name}</td>
                <td>{r.phone}</td>
                <td>{r.account_status}</td>
                <td>
                  <select aria-label={`Availability of ${r.name}`} value={r.availability_status}
                    onChange={(e) => send(`/riders/${r.rider_id}/availability`, 'PATCH',
                      { availability_status: e.target.value })}>
                    <option>Available</option>
                    <option>Unavailable</option>
                  </select>
                </td>
                <td>{r.active_orders}</td>
                <td className="actions">
                  <button onClick={() => setEdit(r)}>Edit</button>
                  <button onClick={() => resetPassword(r)}>Reset password</button>
                  <button className="danger" onClick={() => remove(r)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
