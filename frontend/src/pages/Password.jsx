import { useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../i18n.jsx';
import Field from './Field.jsx';

const EMPTY = { current_password: '', new_password: '', again: '' };

export default function Password() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  // Admin screens are English. Rider screens follow the chosen language.
  const word = (key, english) => (user.role === 'Admin' ? english : t(key));
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

  async function save(event) {
    event.preventDefault();
    if (form.new_password !== form.again) {
      setMessage({ error: word('mismatch', 'The two new passwords are different.') });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await api('/auth/password', { method: 'POST', body: form });
      setForm(EMPTY);
      setMessage({ ok: word('passwordDone', 'Password changed.') });
    } catch (err) {
      setMessage({ error: lang === 'ur' && user.role !== 'Admin' ? `${t('failed')} ${err.message}` : err.message });
    }
    setBusy(false);
  }

  const input = { type: 'password', required: true, dir: 'ltr' };
  return (
    <form className="card narrow" onSubmit={save}>
      <h1>{word('password', 'Change password')}</h1>
      <Field label={word('currentPassword', 'Current password')} autoComplete="current-password" {...input}
        value={form.current_password} onChange={set('current_password')} />
      <Field label={word('newPassword', 'New password (at least 8 characters)')} autoComplete="new-password"
        minLength={8} {...input} value={form.new_password} onChange={set('new_password')} />
      <Field label={word('againPassword', 'New password again')} autoComplete="new-password" {...input}
        value={form.again} onChange={set('again')} />
      {message?.error && <p className="error" role="alert">{message.error}</p>}
      {message?.ok && <p role="status">{message.ok}</p>}
      <button className="primary big" disabled={busy}>{word('password', 'Change password')}</button>
    </form>
  );
}
