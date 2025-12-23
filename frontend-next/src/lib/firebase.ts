import { initializeApp, getApps } from 'firebase/app';
import { getMessaging, getToken, onMessage, Messaging } from 'firebase/messaging';
import { api } from './api';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let messaging: Messaging | null = null;

export async function initializeFCM(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (!firebaseConfig.apiKey) {
    console.log('Firebase not configured');
    return null;
  }

  try {
    const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    messaging = getMessaging(app);

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.log('Notification permission denied');
      return null;
    }

    const token = await getToken(messaging, {
      vapidKey: process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY,
    });

    if (token) {
      await api.registerPushToken(token, 'web');
      console.log('FCM token registered');

      onMessage(messaging, (payload) => {
        console.log('FCM message:', payload);
        if (payload.notification) {
          new Notification(payload.notification.title || 'Thông báo', {
            body: payload.notification.body,
            icon: '/icon.png',
          });
        }
      });

      return token;
    }

    return null;
  } catch (error) {
    console.error('FCM error:', error);
    return null;
  }
}
