import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { enablePush, isPushOn, pushSupported } from '../services/push.js';
import { useLanguage } from '../i18n.jsx';

export default function NotifyButton() {
  const { t } = useLanguage();
  const [key, setKey] = useState(null);
  const [state, setState] = useState('off'); // off, busy, on, blocked, failed

  useEffect(() => {
    if (!pushSupported()) return;
    api('/notifications/key').then(async (res) => {
      setKey(res.data);
      if (!res.data) return;
      // Already allowed earlier: tell the server again which Rider is on this phone
      if (await isPushOn()) setState(await enablePush(res.data) ? 'on' : 'off');
      else if (Notification.permission === 'denied') setState('blocked');
    }).catch(() => {});
  }, []);

  async function turnOn() {
    setState('busy');
    try {
      const ok = await enablePush(key);
      setState(ok ? 'on' : Notification.permission === 'denied' ? 'blocked' : 'off');
    } catch {
      setState('failed');
    }
  }

  if (!key) return null; // not supported here, or not set up on the server
  if (state === 'on') return <p className="muted">{t('notifyOn')}</p>;
  if (state === 'blocked') return <p className="error">{t('notifyBlocked')}</p>;
  return (
    <>
      <button className="primary big notify" disabled={state === 'busy'} onClick={turnOn}>{t('notify')}</button>
      {state === 'failed' && <p className="error" role="alert">{t('failed')}</p>}
    </>
  );
}
