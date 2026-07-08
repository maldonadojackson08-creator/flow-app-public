import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import "./index.css";
import App from "./App.tsx";
import { initNative, isNative, parseDeepLink } from "./platform/native";

function handleDeepLink(url: string) {
  const link = parseDeepLink(url);
  if (!link) return;

  if (link.type === "alarm") {
    // Mirrors the web query-param deep-link: ?alarm=true&taskId=X
    const params = new URLSearchParams({
      alarm: "true",
      taskId: link.taskId,
      ...(link.title ? { title: link.title } : {}),
      ...(link.body ? { body: link.body } : {}),
    });
    window.dispatchEvent(
      new CustomEvent("flow:deeplink", { detail: Object.fromEntries(params) })
    );
  }
}

if (isNative) {
  initNative(handleDeepLink).catch(console.error);
} else {
  // PWA service worker — web only
  const updateSW = registerSW({
    onNeedRefresh() {
      updateSW(true);
    },
    onOfflineReady() {
      console.log("[PWA] App ready to work offline");
    },
    immediate: true,
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
