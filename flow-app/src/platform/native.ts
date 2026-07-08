import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { StatusBar, Style } from "@capacitor/status-bar";
import { SplashScreen } from "@capacitor/splash-screen";
import { PushNotifications } from "@capacitor/push-notifications";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { Share } from "@capacitor/share";

export const isNative = Capacitor.isNativePlatform();
export const isAndroid = Capacitor.getPlatform() === "android";
export const isIOS = Capacitor.getPlatform() === "ios";

// ─── Startup ─────────────────────────────────────────────────────────────────

export async function initNative(onDeepLink: (url: string) => void) {
  if (!isNative) return;

  await StatusBar.setStyle({ style: Style.Dark });
  await StatusBar.setBackgroundColor({ color: "#0f1115" });

  App.addListener("appUrlOpen", (event) => {
    onDeepLink(event.url);
  });

  await SplashScreen.hide();
}

// ─── Push Notifications ──────────────────────────────────────────────────────

export type PushTokenHandler = (token: string) => void;
export type PushMessageHandler = (payload: {
  title?: string;
  body?: string;
  data?: Record<string, unknown>;
}) => void;

export async function registerNativePush(
  onToken: PushTokenHandler,
  onMessage: PushMessageHandler
): Promise<void> {
  if (!isNative) return;

  const permission = await PushNotifications.requestPermissions();
  if (permission.receive !== "granted") return;

  await PushNotifications.register();

  PushNotifications.addListener("registration", (token) => {
    onToken(token.value);
  });

  PushNotifications.addListener("pushNotificationReceived", (notification) => {
    onMessage({
      title: notification.title,
      body: notification.body,
      data: notification.data as Record<string, unknown>,
    });
  });

  PushNotifications.addListener(
    "pushNotificationActionPerformed",
    (action) => {
      const data = action.notification.data as Record<string, unknown>;
      onMessage({ data });
    }
  );
}

// ─── Haptics ─────────────────────────────────────────────────────────────────

export async function hapticImpact(style: "light" | "medium" | "heavy" = "light") {
  if (!isNative) return;
  const map = {
    light: ImpactStyle.Light,
    medium: ImpactStyle.Medium,
    heavy: ImpactStyle.Heavy,
  };
  await Haptics.impact({ style: map[style] });
}

export async function hapticSuccess() {
  if (!isNative) return;
  await Haptics.notification({ type: "SUCCESS" as any });
}

// ─── Share ───────────────────────────────────────────────────────────────────

export async function nativeShare(title: string, text: string, url?: string) {
  if (!isNative) {
    if (navigator.share) {
      await navigator.share({ title, text, url });
    }
    return;
  }
  await Share.share({ title, text, url, dialogTitle: title });
}

// ─── Deep Link Parser ────────────────────────────────────────────────────────

// Parses flow://alarm?taskId=X&title=Y&body=Z
// Returns null if not a recognized deep link
export function parseDeepLink(url: string): {
  type: "alarm";
  taskId: string;
  title?: string;
  body?: string;
} | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "alarm") {
      const taskId = parsed.searchParams.get("taskId");
      if (!taskId) return null;
      return {
        type: "alarm",
        taskId,
        title: parsed.searchParams.get("title") ?? undefined,
        body: parsed.searchParams.get("body") ?? undefined,
      };
    }
  } catch {
    // not a valid URL
  }
  return null;
}
