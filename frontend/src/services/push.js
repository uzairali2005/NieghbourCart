import { api } from './api.js';

export const pushSupported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const toBytes = (base64) => Uint8Array.from(
  atob(base64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration('/');
  return registration?.pushManager.getSubscription();
}

// Returns true if this phone is now registered for the logged-in Rider
export async function enablePush(key) {
  if (await Notification.requestPermission() !== 'granted') return false;
  await navigator.serviceWorker.register('/sw.js');
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription()
    ?? await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
  await api('/notifications/subscribe', { method: 'POST', body: subscription.toJSON() });
  return true;
}

export const isPushOn = async () =>
  Notification.permission === 'granted' && Boolean(await currentSubscription());

// Used at log out, so the next person on this phone does not get this Rider's orders
export async function disablePush() {
  if (!pushSupported()) return;
  const subscription = await currentSubscription();
  if (!subscription) return;
  await api('/notifications/unsubscribe', { method: 'POST', body: { endpoint: subscription.endpoint } })
    .catch(() => {});
  await subscription.unsubscribe();
}
