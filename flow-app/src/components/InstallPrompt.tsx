import { useState, useEffect } from "react";
import { useStore } from "../store/useStore";

export function InstallPrompt() {
  const { language } = useStore();
  const isEs = language === "es";

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      ("standalone" in navigator && (navigator as any).standalone);

    if (isStandalone || localStorage.getItem("pwa-install-dismissed")) {
      return;
    }

    const timer = setTimeout(() => {
      const ua = window.navigator.userAgent.toLowerCase();
      if (/iphone|ipad|ipod/.test(ua)) {
        setIsIos(true);
        setShowPrompt(true);
      }
    }, 3000);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setTimeout(() => setShowPrompt(true), 2000);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    localStorage.setItem("pwa-install-dismissed", "1");
    setShowPrompt(false);
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    localStorage.setItem("pwa-install-dismissed", "1");
    setShowPrompt(false);
  };

  if (!showPrompt) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 z-[9999] fade-in-up">
      <div className="shadow-2xl rounded-2xl p-4 border border-primary/20 bg-white dark:bg-[#0f1115] flex flex-col gap-3 relative">

        {/* Close button — SVG, no font dependency */}
        <button
          onClick={handleDismiss}
          aria-label="Cerrar"
          className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
          </svg>
        </button>

        <div className="flex items-center gap-3 pr-8">
          <div className="bg-gradient-to-tr from-primary to-purple-400 rounded-xl w-11 h-11 flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-white text-[24px]">waves</span>
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              {isEs ? "Instalar FLOW" : "Install FLOW"}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEs
                ? "Añade la app a tu pantalla de inicio."
                : "Add the app to your home screen."}
            </p>
          </div>
        </div>

        {isIos && !deferredPrompt ? (
          <div className="bg-slate-50 dark:bg-white/5 rounded-xl px-3 py-2 text-xs text-slate-600 dark:text-slate-300 flex flex-col gap-1.5">
            <p className="font-semibold">{isEs ? "En Safari:" : "In Safari:"}</p>
            <p>1. {isEs ? 'Toca el botón "Compartir" (⬆)' : 'Tap the Share button (⬆)'}</p>
            <p>2. {isEs ? 'Selecciona "Agregar a inicio"' : 'Select "Add to Home Screen"'}</p>
          </div>
        ) : (
          <button
            onClick={handleInstallClick}
            className="w-full bg-primary text-white font-bold py-2.5 rounded-xl text-sm"
          >
            {isEs ? "Instalar Ahora" : "Install Now"}
          </button>
        )}

        <button
          onClick={handleDismiss}
          className="text-xs text-slate-400 text-center py-1"
        >
          {isEs ? "Ahora no" : "Not now"}
        </button>
      </div>
    </div>
  );
}
