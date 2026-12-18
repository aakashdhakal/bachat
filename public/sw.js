// Bachat Web Push Service Worker

self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', function (event) {
  if (!event.data) return;

  try {
    const data = event.data.json();
    const title = data.title || 'Bachat Notification';
    const isRecurring = data.actionType === 'confirm_recurring';

    const actions = [];
    if (isRecurring) {
      actions.push(
        { action: 'confirm', title: 'Confirm (Paid)' },
        { action: 'decline', title: 'Decline (Skip)' }
      );
    } else {
      actions.push({ action: 'view', title: 'View Details' });
    }

    const options = {
      body: data.body || data.message || 'You have an update in Bachat.',
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      vibrate: [100, 50, 100],
      data: {
        url: data.url || (data.data && data.data.actionUrl) || '/',
        notificationId: data.data?.notificationId,
        transactionId: data.data?.transactionId,
        billId: data.data?.billId,
        ...data,
      },
      tag: data.tag || `bachat-notif-${Date.now()}`,
      renotify: true,
      actions: actions,
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch (err) {
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification('Bachat', {
        body: text,
        icon: '/favicon.ico',
      })
    );
  }
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();

  const data = event.notification.data || {};
  const urlToOpen = data.url || '/';

  // Handle Quick Actions
  if (event.action === 'confirm' && data.transactionId) {
    event.waitUntil(
      fetch('/api/v1/notifications/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'confirm',
          transactionId: data.transactionId,
          notificationId: data.notificationId,
        }),
      }).then(() => {
        return openOrFocusWindow('/transactions');
      })
    );
    return;
  }

  if (event.action === 'decline' && data.transactionId) {
    event.waitUntil(
      fetch('/api/v1/notifications/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'decline',
          transactionId: data.transactionId,
          notificationId: data.notificationId,
        }),
      }).then(() => {
        return openOrFocusWindow('/transactions');
      })
    );
    return;
  }

  // Regular click or "view" action
  event.waitUntil(openOrFocusWindow(urlToOpen));
});

function openOrFocusWindow(url) {
  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
    for (let i = 0; i < clientList.length; i++) {
      const client = clientList[i];
      if (client.url && 'focus' in client) {
        if ('navigate' in client) {
          client.navigate(url);
        }
        return client.focus();
      }
    }
    if (self.clients.openWindow) {
      return self.clients.openWindow(url);
    }
  });
}
