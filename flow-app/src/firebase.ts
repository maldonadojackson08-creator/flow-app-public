import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getMessaging } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyCYRq1ytFx71kZb3IR_ljRHiLk6QCdsSuA",
  authDomain: "flow-app-6b5a0.web.app",
  projectId: "flow-app-6b5a0",
  storageBucket: "flow-app-6b5a0.firebasestorage.app",
  messagingSenderId: "184223354579",
  appId: "1:184223354579:web:27aa5ff15f785853b64e26",
  measurementId: "G-2BS85WD97X",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Auth
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope("https://www.googleapis.com/auth/calendar.events");
googleProvider.setCustomParameters({
  prompt: "select_account",
});

// Firestore
export const db = getFirestore(app);

// Storage
export const storage = getStorage(app);

// Messaging — only init when browser fully supports FCM (Service Worker + Notification API)
const isMessagingSupported =
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'Notification' in window &&
  'PushManager' in window;
export const messaging = isMessagingSupported ? getMessaging(app) : null;

export default app;
