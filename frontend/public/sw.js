// Runs in the background on the Rider's phone and shows new-order notifications
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(self.registration.showNotification(data.title ?? 'NeighbourCart', {
    body: data.body,
    tag: data.tag,
    renotify: Boolean(data.tag),
    lang: 'ur',
    dir: 'rtl',
    icon: '/icon-192.png',
    vibrate: [300, 150, 300],
  }));
});

// Tapping the notification opens the app, or brings it forward if already open
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then((open) => (open.length ? open[0].focus() : clients.openWindow('/'))));
});
