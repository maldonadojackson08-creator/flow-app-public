import { useState, useRef } from "react";
import { useStore } from "../store/useStore";
import {
  disconnectCalendar,
  isCalendarConnected,
} from "../services/googleCalendarService";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { ref, uploadString, getDownloadURL } from "firebase/storage";
import { db, storage } from "../firebase";
import { requestNotificationPermission } from "../services/messagingService";

export function PreferencesPage() {
  const {
    language,
    setLanguage,
    theme,
    setTheme,
    setCurrentSettingsPage,
    setCalendarEvents,
  } = useStore();
  const isEs = language === "es";

  const [calConnected, setCalConnected] = useState(isCalendarConnected());
  const [calStatus, setCalStatus] = useState<string | null>(null);

  // Local toggle state (persisted in localStorage)
  const [pushEnabled, setPushEnabled] = useState(
    () => localStorage.getItem("flow_push") === "true",
  );
  const [digestEnabled, setDigestEnabled] = useState(
    () => localStorage.getItem("flow_digest") === "true",
  );
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  // Report bug state
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportDescription, setReportDescription] = useState("");
  const [reportScreenshot, setReportScreenshot] = useState<string | null>(null);
  const [reportSending, setReportSending] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reportFileRef = useRef<HTMLInputElement>(null);

  const handlePushToggle = async () => {
    if (!pushEnabled) {
      // Request actual browser notification permission
      if ("Notification" in window) {
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
          setPushEnabled(true);
          localStorage.setItem("flow_push", "true");
          setPushStatus(
            isEs ? "✅ Notificaciones activadas" : "✅ Notifications enabled",
          );

          // Request FCM token and save it to Firebase User Profile
          const firebaseUser = useStore.getState().firebaseUser;
          if (firebaseUser) {
            requestNotificationPermission(firebaseUser.uid);
          }

          // Show a test notification
          new Notification("FLOW", {
            body: isEs
              ? "¡Notificaciones activadas! Recibirás alertas de tus tareas."
              : "Notifications enabled! You'll receive task alerts.",
            icon: "/pwa-192x192.png",
          });
        } else {
          setPushStatus(
            isEs
              ? "❌ Permiso denegado por el navegador"
              : "❌ Permission denied by browser",
          );
        }
      } else {
        setPushStatus(
          isEs
            ? "❌ Tu navegador no soporta notificaciones"
            : "❌ Your browser doesn't support notifications",
        );
      }
    } else {
      setPushEnabled(false);
      localStorage.setItem("flow_push", "false");
      setPushStatus(null);
    }
  };

  const handleDigestToggle = () => {
    const next = !digestEnabled;
    setDigestEnabled(next);
    localStorage.setItem("flow_digest", next ? "true" : "false");
  };

  const handleReportScreenshot = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setReportScreenshot(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSendReport = async () => {
    if (!reportDescription.trim()) return;
    setReportSending(true);
    try {
      const firebaseUser = useStore.getState().firebaseUser;
      const userAgent = navigator.userAgent;
      const platform = /iPhone|iPad|iPod/.test(userAgent) ? "iOS" :
        /Android/.test(userAgent) ? "Android" : "Desktop";

      let screenshotUrl = null;
      if (reportScreenshot) {
        try {
          const fileRef = ref(storage, `reports/${firebaseUser?.uid || "anonymous"}/report_${Date.now()}.png`);
          await uploadString(fileRef, reportScreenshot, 'data_url');
          screenshotUrl = await getDownloadURL(fileRef);
        } catch (e) {
          console.error("Failed to upload screenshot", e);
        }
      }

      // 1. Guardamos silenciosamente en la base de datos (por seguridad y control)
      const docRef = await addDoc(collection(db, "reports"), {
        description: reportDescription,
        screenshotUrl: screenshotUrl || null,
        user: {
          uid: firebaseUser?.uid || "unknown",
          name: firebaseUser?.displayName || "Sin nombre",
          email: firebaseUser?.email || "No disponible",
        },
        system: {
          platform,
          userAgent,
          screen: `${window.innerWidth}x${window.innerHeight} (${window.devicePixelRatio}x)`,
          language: language === "es" ? "Español" : "English",
          theme: theme === "dark" ? "Oscuro" : "Claro",
          url: window.location.href,
        },
        status: "new",
        createdAt: serverTimestamp(),
      });

      // 2. Envío silencioso del correo vía FormSubmit (sin molestar al cliente)
      // La primera vez que se envíe, te llegará un correo de confirmación de FormSubmit.co
      let bodyText = `Hola equipo de FLOW,\n\nTengo el siguiente reporte o problema:\n\n${reportDescription}\n\n`;
      bodyText += `---- Información Técnica (No borrar) ----\n`;
      bodyText += `- ID de Reporte: ${docRef.id}\n`;
      bodyText += `- Usuario: ${firebaseUser?.displayName} (${firebaseUser?.email})\n`;
      bodyText += `- Plataforma: ${platform}\n`;
      bodyText += `- Modo: ${theme === "dark" ? "Oscuro" : "Claro"}\n`;
      if (screenshotUrl) {
        bodyText += `- Captura: ${screenshotUrl}\n`;
      } else if (reportScreenshot) {
        bodyText += `- Captura: Hubo un error subiendo la imagen, no está disponible en este correo.\n`;
      }

      await fetch("https://formsubmit.co/ajax/maldonadojackson08@gmail.com", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          _subject: `Nuevo Reporte de FLOW App - ID: ${docRef.id}`,
          _replyto: firebaseUser?.email || "sin-correo@flowapp.com",
          Nombre: firebaseUser?.displayName || "Usuario Anónimo",
          Mensaje: bodyText
        })
      });

      // 3. UI de éxito
      setReportSent(true);
      setTimeout(() => {
        setShowReportModal(false);
        setReportSent(false);
        setReportDescription("");
        setReportScreenshot(null);
      }, 3000);
    } catch (err: any) {
      console.error("Report error:", err);
      setError(isEs ? "Error al enviar el reporte" : "Error sending report");
    } finally {
      setReportSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 fade-in-up max-w-2xl mx-auto w-full">
      <header className="flex items-center gap-4">
        <button
          onClick={() => setCurrentSettingsPage(null)}
          className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors p-2 rounded-full hover:bg-slate-200 dark:hover:bg-white/10"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {isEs ? "Preferencias" : "Preferences"}
        </h1>
      </header>

      {/* Appearance */}
      <div className="glass-card rounded-3xl p-6 flex flex-col gap-5">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          {isEs ? "Apariencia" : "Appearance"}
        </h3>

        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-500 dark:text-slate-400 text-[20px]">
              {theme === "dark" ? "dark_mode" : "light_mode"}
            </span>
            <div className="flex flex-col">
              <span className="text-sm text-slate-900 dark:text-white font-medium">
                {isEs ? "Tema" : "Theme"}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isEs
                  ? "Cambia entre claro y oscuro"
                  : "Switch between light and dark"}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setTheme("light")}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${theme === "light" ? "bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30" : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10"}`}
            >
              <span className="material-symbols-outlined text-[16px] mr-1">
                light_mode
              </span>
              {isEs ? "Claro" : "Light"}
            </button>
            <button
              onClick={() => setTheme("dark")}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${theme === "dark" ? "bg-blue-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30" : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10"}`}
            >
              <span className="material-symbols-outlined text-[16px] mr-1">
                dark_mode
              </span>
              {isEs ? "Oscuro" : "Dark"}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between py-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-500 dark:text-slate-400 text-[20px]">
              translate
            </span>
            <div className="flex flex-col">
              <span className="text-sm text-slate-900 dark:text-white font-medium">
                {isEs ? "Idioma" : "Language"}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isEs ? "Selecciona tu idioma" : "Select your language"}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setLanguage("es")}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${language === "es" ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30" : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10"}`}
            >
              🇲🇽 Español
            </button>
            <button
              onClick={() => setLanguage("en")}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-all ${language === "en" ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30" : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10"}`}
            >
              🇺🇸 English
            </button>
          </div>
        </div>
      </div>

      {/* Notifications */}
      <div className="glass-card rounded-3xl p-6 flex flex-col gap-5">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          {isEs ? "Notificaciones" : "Notifications"}
        </h3>

        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-500 dark:text-slate-400 text-[20px]">
              notifications
            </span>
            <div className="flex flex-col">
              <span className="text-sm text-slate-900 dark:text-white font-medium">
                {isEs
                  ? "Notificaciones del Navegador"
                  : "Browser Notifications"}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isEs
                  ? "Recibe alertas de tareas en tu navegador"
                  : "Receive task alerts in your browser"}
              </span>
              {pushStatus && (
                <span className="text-xs text-primary mt-1">{pushStatus}</span>
              )}
            </div>
          </div>
          <button
            onClick={handlePushToggle}
            className={`w-12 h-7 rounded-full relative transition-colors ${pushEnabled ? "bg-primary/30 border border-primary/40" : "bg-slate-200 dark:bg-white/10 border border-slate-300 dark:border-white/10"}`}
          >
            <div
              className={`absolute top-0.5 w-5 h-5 rounded-full shadow-lg transition-all ${pushEnabled ? "right-0.5 bg-primary" : "left-0.5 bg-slate-400"}`}
            ></div>
          </button>
        </div>

        <div className="flex items-center justify-between py-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-500 dark:text-slate-400 text-[20px]">
              summarize
            </span>
            <div className="flex flex-col">
              <span className="text-sm text-slate-900 dark:text-white font-medium">
                {isEs ? "Resumen Diario" : "Daily Digest"}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isEs
                  ? "Muestra un resumen al abrir la app cada día"
                  : "Shows a summary when opening the app each day"}
              </span>
              {digestEnabled && (
                <span className="text-[10px] text-emerald-500 dark:text-emerald-400 mt-0.5">
                  {isEs
                    ? "✅ Se mostrará al inicio de cada día"
                    : "✅ Will show at the start of each day"}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={handleDigestToggle}
            className={`w-12 h-7 rounded-full relative transition-colors ${digestEnabled ? "bg-primary/30 border border-primary/40" : "bg-slate-200 dark:bg-white/10 border border-slate-300 dark:border-white/10"}`}
          >
            <div
              className={`absolute top-0.5 w-5 h-5 rounded-full shadow-lg transition-all ${digestEnabled ? "right-0.5 bg-primary" : "left-0.5 bg-slate-400"}`}
            ></div>
          </button>
        </div>
      </div>

      {/* Focus Timer Settings */}
      <div className="glass-card rounded-3xl p-6 flex flex-col gap-5">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          {isEs ? "Temporizador de Enfoque" : "Focus Timer"}
        </h3>

        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-500 dark:text-slate-400 text-[20px]">
              timer
            </span>
            <div className="flex flex-col">
              <span className="text-sm text-slate-900 dark:text-white font-medium">
                {isEs ? "Duración de enfoque" : "Focus duration"}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isEs
                  ? "Configurable en la pantalla de Enfoque"
                  : "Configurable in the Focus screen"}
              </span>
            </div>
          </div>
          <span className="text-primary font-bold text-sm">
            15 / 25 / 45 / 60 min
          </span>
        </div>

        <div className="flex items-center justify-between py-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-500 dark:text-slate-400 text-[20px]">
              coffee
            </span>
            <div className="flex flex-col">
              <span className="text-sm text-slate-900 dark:text-white font-medium">
                {isEs ? "Duración de descanso" : "Break duration"}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isEs
                  ? "Automático al final de cada sesión"
                  : "Automatic at the end of each session"}
              </span>
            </div>
          </div>
          <span className="text-primary font-bold text-sm">5 min</span>
        </div>
      </div>

      {/* Integrations */}
      <div className="glass-card rounded-3xl p-6 flex flex-col gap-5">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          {isEs ? "Integraciones" : "Integrations"}
        </h3>

        <div className="flex items-center justify-between py-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center shadow-sm">
              <img
                alt="Google Calendar"
                className="w-5 h-5"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuC-_Fj-wX5CfUm3W4RzVECkTvEUrNhNYN6S9njvu89Dk2HlZxvzOzpdXvJ_NdbpqHu8bQvm7bUK4TC6Y-VpnSVNCQ3k63scYnluHz18tYsU8-JwKrnsxmtqfNollqyP_1PW4F06MZ3FXWEKWBk9rZi0NPx4aMNyd0bOKyYgwRY2ih8uQzm-KQ3WtT5IbaWyp3pFQoOojv9ntwQ6CrkcklZzl4BzPdRFoi2EFVM6ucC-cmWAc-JK34jG270D-d9BQ4j4zIgojjxZ4iw"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-sm text-slate-900 dark:text-white font-medium">
                Google Calendar
              </span>
              {calConnected ? (
                <span className="text-emerald-500 dark:text-emerald-400 text-xs flex items-center gap-1.5 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400"></span>
                  {isEs ? "Conectado" : "Connected"}
                </span>
              ) : (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {localStorage.getItem("flow_gcal_connected") === "true"
                    ? isEs
                      ? "Requiere reconexión"
                      : "Requires reconnection"
                    : isEs
                      ? "Sincroniza tus eventos"
                      : "Sync your events"}
                </span>
              )}
              {calStatus && (
                <span className="text-xs text-primary mt-0.5">{calStatus}</span>
              )}
            </div>
          </div>
          {calConnected ? (
            <button
              onClick={() => {
                disconnectCalendar();
                setCalConnected(false);
                setCalendarEvents([]);
                setCalStatus(isEs ? "Desconectado" : "Disconnected");
              }}
              className="text-xs text-red-500 dark:text-red-400 bg-red-500/10 px-3 py-1.5 rounded-full border border-red-500/20 hover:bg-red-500/20 transition-colors font-medium"
            >
              {isEs ? "Desconectar" : "Disconnect"}
            </button>
          ) : (
            <button
              onClick={async () => {
                setCalStatus(isEs ? "Conectando..." : "Connecting...");
                try {
                  const { loginWithGoogle } =
                    await import("../services/authService");
                  // Redirects to Google — token handled on return by App.tsx
                  await loginWithGoogle();
                } catch (err: any) {
                  setCalStatus(err.message || "Error");
                }
              }}
              className="text-xs text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 px-3 py-1.5 rounded-full border border-cyan-500/20 hover:bg-cyan-500/20 transition-colors font-medium"
            >
              {isEs ? "Conectar" : "Connect"}
            </button>
          )}
        </div>
      </div>

      {/* Report to Developer */}
      <div className="glass-card rounded-3xl p-6 flex flex-col gap-4">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          {isEs ? "Soporte" : "Support"}
        </h3>

        <div className="flex items-center justify-between py-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-500 dark:text-slate-400 text-[20px]">
              bug_report
            </span>
            <div className="flex flex-col">
              <span className="text-sm text-slate-900 dark:text-white font-medium">
                {isEs ? "Reportar un problema" : "Report an issue"}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {isEs
                  ? "Envía un reporte con captura de pantalla"
                  : "Send a report with screenshot"}
              </span>
            </div>
          </div>
          <button
            onClick={() => {
              setShowReportModal(true);
              setReportSent(false);
              setReportDescription("");
              setReportScreenshot(null);
            }}
            className="text-xs text-amber-600 dark:text-amber-400 bg-amber-500/10 px-4 py-2 rounded-full border border-amber-500/20 hover:bg-amber-500/20 transition-colors font-semibold flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[14px]">
              flag
            </span>
            {isEs ? "Reportar" : "Report"}
          </button>
        </div>
      </div>

      {/* About */}
      <div className="glass-card rounded-3xl p-6 flex flex-col gap-3">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          {isEs ? "Acerca de" : "About"}
        </h3>
        <p className="text-sm text-slate-500 dark:text-slate-400">FLOW — Premium Task Manager</p>
        <p className="text-xs text-slate-400 dark:text-slate-500">
          {isEs ? "Versión" : "Version"} 1.0.0
        </p>
      </div>

      {/* Report Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 fade-in-up">
          <div className="glass-card w-full max-w-md p-6 rounded-3xl border-amber-500/30 shadow-[0_10px_40px_rgba(245,158,11,0.15)] flex flex-col items-center gap-5">
            {reportSent ? (
              <div className="flex flex-col items-center gap-4 py-6">
                <div className="bg-emerald-500/10 w-16 h-16 rounded-2xl flex items-center justify-center">
                  <span className="material-symbols-outlined text-emerald-500 text-[36px]">
                    check_circle
                  </span>
                </div>
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  {isEs ? "¡Reporte enviado!" : "Report sent!"}
                </h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 text-center">
                  {isEs
                    ? "Gracias por tu reporte. Revisaremos el problema lo antes posible."
                    : "Thanks for your report. We'll review the issue as soon as possible."}
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-3">
                    <div className="bg-amber-500/10 w-10 h-10 rounded-xl flex items-center justify-center">
                      <span className="material-symbols-outlined text-amber-500 text-[22px]">
                        bug_report
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                      {isEs ? "Reportar Problema" : "Report Issue"}
                    </h3>
                  </div>
                  <button
                    onClick={() => setShowReportModal(false)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors p-1 rounded-full"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>

                <div className="w-full flex flex-col gap-1.5">
                  <label className="text-xs text-slate-500 dark:text-slate-400 ml-1 font-semibold">
                    {isEs ? "Describe el problema" : "Describe the issue"}
                  </label>
                  <textarea
                    value={reportDescription}
                    onChange={(e) => setReportDescription(e.target.value)}
                    placeholder={
                      isEs
                        ? "Cuéntanos qué pasó, qué esperabas que sucediera y en qué pantalla..."
                        : "Tell us what happened, what you expected, and on which screen..."
                    }
                    rows={4}
                    className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-primary/50 resize-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                  />
                </div>

                <div className="w-full flex flex-col gap-1.5">
                  <label className="text-xs text-slate-500 dark:text-slate-400 ml-1 font-semibold">
                    {isEs ? "Captura de pantalla (opcional)" : "Screenshot (optional)"}
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp,.jpg,.jpeg,.png,.gif,.webp"
                    className="hidden"
                    ref={reportFileRef}
                    onChange={handleReportScreenshot}
                  />

                  {reportScreenshot ? (
                    <div className="relative w-full">
                      <img
                        src={reportScreenshot}
                        alt="Screenshot"
                        className="w-full h-40 object-cover rounded-xl border border-slate-200 dark:border-white/10"
                      />
                      <button
                        onClick={() => setReportScreenshot(null)}
                        className="absolute top-2 right-2 bg-black/60 text-white p-1 rounded-full hover:bg-black/80 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px]">close</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => reportFileRef.current?.click()}
                      className="w-full bg-slate-100 dark:bg-white/5 border-2 border-dashed border-slate-300 dark:border-white/10 rounded-xl px-4 py-6 text-sm text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors flex flex-col items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-[28px] text-slate-400 dark:text-slate-500">
                        add_photo_alternate
                      </span>
                      <span className="text-xs font-medium">
                        {isEs ? "Toca para agregar captura" : "Tap to add screenshot"}
                      </span>
                    </button>
                  )}
                </div>

                {error && (
                  <div className="w-full bg-rose-500/10 border border-rose-500/20 rounded-xl p-3">
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 text-center leading-relaxed font-medium">
                      {error}
                    </p>
                  </div>
                )}

                <div className="w-full bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/15 dark:border-emerald-500/20 rounded-xl p-3">
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 text-center leading-relaxed">
                    {isEs
                      ? "🔒 Tu reporte se envía directamente al equipo de desarrollo de forma segura."
                      : "🔒 Your report is sent directly to the development team securely."}
                  </p>
                </div>

                <div className="flex items-center gap-3 w-full">
                  <button
                    onClick={() => setShowReportModal(false)}
                    className="flex-1 bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 px-4 py-3 rounded-xl text-sm font-semibold transition-colors"
                  >
                    {isEs ? "Cancelar" : "Cancel"}
                  </button>
                  <button
                    onClick={handleSendReport}
                    disabled={reportSending || !reportDescription.trim()}
                    className="flex-1 bg-amber-500 hover:bg-amber-600 text-white px-4 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20"
                  >
                    {reportSending ? (
                      <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[16px]">send</span>
                        {isEs ? "Enviar Reporte" : "Send Report"}
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
