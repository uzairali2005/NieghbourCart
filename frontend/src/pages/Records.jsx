import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Field from './Field.jsx';

// One screen used for customers, shops and zones
export default function Records({ name, type }) {
  const empty = Object.fromEntries(type.fields.map(([f, , o]) => [f, o?.choices?.[0] ?? '']));
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');

  const load = () => api(`/${name}?search=${encodeURIComponent(search)}`)
    .then((res) => setRows(res.data))
    .catch((err) => setError(err.message));
  useEffect(() => { load(); }, [search]);

  function reset() {
    setForm(empty);
    setEditId(null);
    setError('');
  }

  async function save(event) {
    event.preventDefault();
    try {
      await api(editId ? `/${name}/${editId}` : `/${name}`,
        { method: editId ? 'PUT' : 'POST', body: form });
      reset();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function edit(row) {
    setForm(Object.fromEntries(type.fields.map(([f]) => [f, row[f] ?? ''])));
    setEditId(row[type.key]);
    setError('');
    window.scrollTo(0, 0);
  }

  async function remove(row) {
    const label = row[type.columns[0]];
    if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;
    try {
      await api(`/${name}/${row[type.key]}`, { method: 'DELETE' });
      reset();
      load();
    } catch (err) {
      setError(err.message);
      window.scrollTo(0, 0);
    }
  }

  const labelOf = (column) => type.fields.find(([f]) => f === column)[1];

  return (
    <>
      <h1>{type.title}</h1>
      <form className="card" onSubmit={save}>
        <strong>{editId ? 'Edit' : 'Add new'}</strong>
        <div className="grid">
          {type.fields.map(([field, label, options]) => (
            <Field key={field} label={label} {...options} value={form[field]}
              onChange={(v) => setForm({ ...form, [field]: v })} />
          ))}
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          <button className="primary">Save</button>
          {editId && <button type="button" onClick={reset}>Cancel</button>}
        </div>
      </form>
      <Field label="Search" value={search} onChange={setSearch} />
      <div className="table">
        <table>
          <thead><tr>{type.columns.map((c) => <th key={c}>{labelOf(c)}</th>)}<th /></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row[type.key]}>
                {type.columns.map((c) => <td key={c}>{row[c]}</td>)}
                <td className="actions">
                  <button onClick={() => edit(row)}>Edit</button>
                  <button className="danger" onClick={() => remove(row)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
