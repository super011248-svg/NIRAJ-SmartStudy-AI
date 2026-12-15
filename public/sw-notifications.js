// Custom Service Worker Notification Click Handler for NIRAJ SmartStudy AI
// Imported by the VitePWA Workbox Service Worker so tapping ANY phone notification bar alert
// (Admin Payment/Verification/Expiry alert OR App Broadcast Notification with optional link)
// opens the right page or external link immediately.

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var targetUrl =
    (event.notification && event.notification.data && event.notification.data.url) ||
    '/';

  var isExternal = /^https?:\/\//i.test(targetUrl) && !targetUrl.startsWith(self.location.origin);

  event.waitUntil(
    (function () {
      if (isExternal && self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }

      return self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then(function (clientList) {
          for (var i = 0; i < clientList.length; i++) {
            var client = clientList[i];
            if (client && 'focus' in client) {
              try {
                if ('navigate' in client) {
                  client.navigate(targetUrl);
                }
              } catch (_err) {
                // ignore navigation error
              }
              return client.focus();
            }
          }
          if (self.clients.openWindow) {
            return self.clients.openWindow(targetUrl);
          }
        });
    })()
  );
});
