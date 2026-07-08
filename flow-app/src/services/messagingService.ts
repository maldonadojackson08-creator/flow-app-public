import { getToken, onMessage } from "firebase/messaging";
import { messaging } from "../firebase";
import { updateUserFcmToken } from "./firestoreService";
import { isNative, registerNativePush } from "../platform/native";

const VAPID_KEY =
  "BLTSznC0XC8tejQuBbvW_rkmAQJxkuYNgtJRxhy7oa6LuUeXF87tzHv-bsx8iJwUEYGBZVE1ovxuMsNY5vxrZpE";

export async function requestNotificationPermission(uid: string) {
  if (isNative) {
    await registerNativePush(
      async (token) => {
        await updateUserFcmToken(uid, token);
      },
      (_payload) => {
        // Foreground messages on native are shown as system notifications by the OS.
        // Deep-link navigation is handled in main.tsx via App.addListener('appUrlOpen').
      }
    );
    return;
  }

  // Web path — existing FCM web logic unchanged
  if (!messaging) {
    console.warn("Messaging not supported in this browser.");
    return;
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission === "granted") {
      const currentToken = await getToken(messaging, { vapidKey: VAPID_KEY });
      if (currentToken) {
        await updateUserFcmToken(uid, currentToken);
      }
    }
  } catch (err) {
    console.error("Error getting notification token:", err);
  }
}

export function listenForForegroundMessages(callback: (payload: any) => void) {
  // Native: foreground messages arrive as system notifications — no listener needed.
  if (isNative || !messaging) return () => {};

  return onMessage(messaging, (payload) => {
    callback(payload);
  });
}
