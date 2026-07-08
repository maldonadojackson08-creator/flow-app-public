import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  signInWithPopup,
  signInWithCredential,
  signInAnonymously,
  GoogleAuthProvider,
  OAuthProvider,
  updateProfile,
  deleteUser,
  getAdditionalUserInfo,
  type User,
} from "firebase/auth";
import { auth, googleProvider } from "../firebase";
import { deleteUserData } from "./firestoreService";
import { isNative } from "../platform/native";

// ─── Email Auth ───────────────────────────────────────────────────────────────

export async function loginWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function registerWithEmail(
  email: string,
  password: string,
  name: string,
) {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  if (userCredential.user && name) {
    await updateProfile(userCredential.user, { displayName: name });
  }
  localStorage.setItem("flow_needs_onboarding", "true");
  window.dispatchEvent(new Event("flow_needs_onboarding"));
  return userCredential;
}

export async function updateUserProfile(displayName: string, photoURL: string) {
  if (auth.currentUser) {
    await updateProfile(auth.currentUser, { displayName, photoURL });
    const { saveUserProfile } = await import("./firestoreService");
    await saveUserProfile({
      uid: auth.currentUser.uid,
      email: auth.currentUser.email,
      displayName,
      photoURL,
    });
    return { displayName, photoURL };
  }
  throw new Error("No user logged in");
}

export async function deleteAccount() {
  if (auth.currentUser) {
    const uid = auth.currentUser.uid;
    await deleteUserData(uid);
    await deleteUser(auth.currentUser);
  } else {
    throw new Error("No user logged in");
  }
}

// ─── Google Sign-In ───────────────────────────────────────────────────────────

export async function loginWithGoogle(): Promise<{
  user: User | null;
  accessToken: string | null;
}> {
  if (isNative) {
    return loginWithGoogleNative();
  }
  return loginWithGoogleWeb();
}

async function loginWithGoogleWeb(): Promise<{
  user: User | null;
  accessToken: string | null;
}> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken || null;

    const additionalInfo = getAdditionalUserInfo(result);
    if (additionalInfo?.isNewUser) {
      localStorage.setItem("flow_needs_onboarding", "true");
      window.dispatchEvent(new Event("flow_needs_onboarding"));
    }

    syncGoogleCalendar(accessToken);
    return { user: result.user, accessToken };
  } catch (t: any) {
    if (t?.code === "auth/popup-blocked") {
      console.warn("Popup blocked. Allow popups for this site.");
    } else {
      console.error("Google sign-in error:", t);
    }
    return { user: null, accessToken: null };
  }
}

async function loginWithGoogleNative(): Promise<{
  user: User | null;
  accessToken: string | null;
}> {
  const { FirebaseAuthentication } = await import(
    "@capacitor-firebase/authentication"
  );

  const result = await FirebaseAuthentication.signInWithGoogle({
    scopes: ["https://www.googleapis.com/auth/calendar.events"],
  });

  const idToken = result.credential?.idToken;
  const accessToken = result.credential?.accessToken ?? null;

  if (!idToken) throw new Error("Google native sign-in: no idToken received");

  const credential = GoogleAuthProvider.credential(idToken, accessToken ?? undefined);
  const userCredential = await signInWithCredential(auth, credential);

  const additionalInfo = getAdditionalUserInfo(userCredential);
  if (additionalInfo?.isNewUser) {
    localStorage.setItem("flow_needs_onboarding", "true");
    window.dispatchEvent(new Event("flow_needs_onboarding"));
  }

  syncGoogleCalendar(accessToken);
  return { user: userCredential.user, accessToken };
}

function syncGoogleCalendar(accessToken: string | null) {
  if (!accessToken) return;
  import("./googleCalendarService").then(
    ({ setCalendarAccessToken, fetchCalendarEvents }) => {
      setCalendarAccessToken(accessToken);
      fetchCalendarEvents(14)
        .then((events) => {
          if (events?.length > 0) {
            import("../store/useStore").then(({ useStore }) => {
              useStore.getState().setCalendarEvents(events);
            });
          }
        })
        .catch(() => {});
    },
  );
}

// ─── Sign in with Apple (iOS — activar en Fase 7) ────────────────────────────

export async function loginWithApple(): Promise<{ user: User | null }> {
  if (!isNative) throw new Error("Apple Sign-In only available on native");

  const { FirebaseAuthentication } = await import(
    "@capacitor-firebase/authentication"
  );

  const result = await FirebaseAuthentication.signInWithApple();
  const idToken = result.credential?.idToken;
  const rawNonce = result.credential?.nonce;

  if (!idToken) throw new Error("Apple native sign-in: no idToken received");

  const provider = new OAuthProvider("apple.com");
  const credential = provider.credential({ idToken, rawNonce });
  const userCredential = await signInWithCredential(auth, credential);

  const additionalInfo = getAdditionalUserInfo(userCredential);
  if (additionalInfo?.isNewUser) {
    localStorage.setItem("flow_needs_onboarding", "true");
    window.dispatchEvent(new Event("flow_needs_onboarding"));
  }

  return { user: userCredential.user };
}

// ─── Re-auth (for destructive actions) ───────────────────────────────────────

export async function reauthWithGoogle(): Promise<void> {
  if (!auth.currentUser) throw new Error("No user logged in");

  if (isNative) {
    const { FirebaseAuthentication } = await import(
      "@capacitor-firebase/authentication"
    );
    const result = await FirebaseAuthentication.signInWithGoogle();
    const idToken = result.credential?.idToken;
    if (!idToken) throw new Error("Re-auth failed: no idToken");
    const { reauthenticateWithCredential } = await import("firebase/auth");
    const credential = GoogleAuthProvider.credential(idToken);
    await reauthenticateWithCredential(auth.currentUser, credential);
    return;
  }

  const { reauthenticateWithPopup } = await import("firebase/auth");
  await reauthenticateWithPopup(auth.currentUser, new GoogleAuthProvider());
}

// ─── Demo Mode ───────────────────────────────────────────────────────────────

export async function loginAsDemo() {
  return signInAnonymously(auth);
}

// ─── Sign Out & Auth Observer ────────────────────────────────────────────────

export async function logout() {
  return signOut(auth);
}

export function onAuthChange(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export type { User };
