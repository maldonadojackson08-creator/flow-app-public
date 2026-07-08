import { useState, useEffect } from "react";
import { useStore } from "../store/useStore";

export function CookieToast() {
    const [show, setShow] = useState(false);
    const { language } = useStore();
    const isEs = language === "es";

    useEffect(() => {
        const hasSeen = localStorage.getItem("flow_cookie_notice");
        if (!hasSeen) {
            const timer = setTimeout(() => setShow(true), 2000);
            return () => clearTimeout(timer);
        }
    }, []);

    const handleDismiss = () => {
        setShow(false);
        localStorage.setItem("flow_cookie_notice", "true");
    };

    if (!show) return null;

    return (
        <div className="fixed bottom-6 inset-x-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-[90%] sm:max-w-[500px] z-[350] glass-card border border-slate-200 dark:border-white/10 p-4 sm:p-5 rounded-3xl shadow-2xl flex flex-col sm:flex-row items-start sm:items-center gap-4 fade-in-up">
            <div className="bg-primary/10 w-10 h-10 rounded-xl flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-primary text-[22px]">cookie</span>
            </div>
            <div className="flex-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                <strong className="text-slate-900 dark:text-white block mb-1">
                    {isEs ? "Aviso de Privacidad y Cookies" : "Privacy & Cookie Notice"}
                </strong>
                {isEs
                    ? "Usamos almacenamiento local estrictamente funcional para recordar tus preferencias de la app. Cero rastreadores, cero anuncios."
                    : "We use strictly functional local storage to remember your app preferences. Zero trackers, zero ads."}
            </div>
            <button
                onClick={handleDismiss}
                className="shrink-0 bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 px-5 py-2.5 rounded-xl text-sm font-bold transition-colors w-full sm:w-auto"
            >
                {isEs ? "Entendido" : "Got it!"}
            </button>
        </div>
    );
}
