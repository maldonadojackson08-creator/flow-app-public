importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

// Configuración de Firebase - Debe coincidir coincidir con src/firebase.ts
const firebaseConfig = {
    apiKey: "AIzaSyCYRq1ytFx71kZb3IR_ljRHiLk6QCdsSuA",
    authDomain: "flow-app-6b5a0.web.app",
    projectId: "flow-app-6b5a0",
    storageBucket: "flow-app-6b5a0.firebasestorage.app",
    messagingSenderId: "184223354579",
    appId: "1:184223354579:web:27aa5ff15f785853b64e26",
    measurementId: "G-2BS85WD97X",
};

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
    console.log('[firebase-messaging-sw.js] Received background message ', payload);

    const notificationTitle = payload.notification.title || "Recordatorio de FLOW";
    // Use unique tag per notification so each push is treated as a NEW alert by the OS
    const uniqueTag = 'flow-alarm-' + Date.now();
    const notificationOptions = {
        body: payload.notification.body || "Tienes una tarea venciendo o nueva.",
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        requireInteraction: true, // Se queda en pantalla hasta que se descarte
        tag: uniqueTag, // Unique per send = OS treats as new notification with sound
        data: payload.data
    };

    self.registration.showNotification(notificationTitle, notificationOptions);
});

self.addEventListener('notificationclick', function (event) {
    console.log('[firebase-messaging-sw.js] Notification click Received.', event);
    event.notification.close();

    // Abre la aplicación o la enfoca si ya está abierta
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            let urlToOpen = '/'; // Por defecto, ir a la raíz

            if (event.notification.data && event.notification.data.isAlarm === "true") {
                const query = [];
                query.push('alarm=true');
                if (event.notification.data.taskId) query.push('taskId=' + encodeURIComponent(event.notification.data.taskId));
                if (event.notification.title) query.push('title=' + encodeURIComponent(event.notification.title));
                if (event.notification.body) query.push('body=' + encodeURIComponent(event.notification.body));
                urlToOpen = '/?' + query.join('&');
            }

            let pwaClient = null;

            for (let i = 0; i < windowClients.length; i++) {
                let client = windowClients[i];
                // Si ya está abierta, enfocamos
                if (client.url.includes(self.location.origin) && 'focus' in client) {
                    pwaClient = client;
                    break;
                }
            }

            if (pwaClient) {
                pwaClient.focus();
                // Send explicit message to trigger alarm
                if (event.notification.data && event.notification.data.isAlarm === "true") {
                    setTimeout(() => {
                        const payload = Object.assign({}, event.notification.data, {
                            title: event.notification.title || "⏰ Alarma",
                            body: event.notification.body || "Tienes una tarea pendiente"
                        });
                        pwaClient.postMessage({
                            type: 'ALARM_TRIGGER',
                            payload: payload
                        });
                    }, 500); // Pequeño delay para asegurar que el componente esté listo
                }
            } else if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});
