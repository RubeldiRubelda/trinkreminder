// Service Worker – Trinkreminder
// Empfängt Nachrichten vom Tab und plant Notifications via self.registration.showNotification()

const CACHE = 'trinkreminder-v1';

self.addEventListener('install', e => {
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(self.clients.claim());
});

// Aktiver Alarm-Timer
let alarmTimeout = null;

// Nachricht vom Tab empfangen
self.addEventListener('message', e => {
  const { type, payload } = e.data || {};

  if (type === 'SCHEDULE') {
    // Neuen Alarm planen
    if (alarmTimeout) clearTimeout(alarmTimeout);
    const delay = Math.max(1000, payload.delayMs);
    alarmTimeout = setTimeout(() => fireAlarm(payload), delay);
  }

  if (type === 'CANCEL') {
    if (alarmTimeout) clearTimeout(alarmTimeout);
    alarmTimeout = null;
  }

  if (type === 'TEST') {
    // Sofort-Test-Notification
    sendNotification(payload.body, payload.nextMsg);
  }
});

function fireAlarm(payload) {
  sendNotification(payload.body, payload.nextMsg);
  // Nächste Runde planen – Tab wird per notificationclick informiert
  // Tab plant selbst weiter nachdem er die Notification gesehen hat
}

function sendNotification(body, nextMsg) {
  self.registration.showNotification('💧 Trinkreminder', {
    body,
    icon: '/trinkreminder/icon.png',
    badge: '/trinkreminder/icon.png',
    tag: 'trinkreminder',          // ersetzt vorherige, kein Stapel
    renotify: true,
    requireInteraction: false,
    actions: [
      { action: 'done', title: '✅ Getrunken' },
      { action: 'snooze', title: '⏰ +10 Min' }
    ],
    data: { nextMsg }
  });
}

// Klick auf Notification
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { action } = e;
  const { nextMsg } = e.notification.data || {};

  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      // Tab benachrichtigen
      const msg = action === 'snooze'
        ? { type: 'SNOOZED', snoozeMs: 10 * 60 * 1000 }
        : { type: 'DONE' };

      clients.forEach(c => c.postMessage(msg));

      // Tab fokussieren oder öffnen
      const focused = clients.find(c => c.focused);
      if (focused) return focused.focus();
      const any = clients[0];
      if (any) return any.focus();
      return self.clients.openWindow('/trinkreminder/');
    })
  );
});
