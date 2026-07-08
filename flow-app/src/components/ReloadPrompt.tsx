import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "../store/useStore";

export function ReloadPrompt() {
  const [show, setShow] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r) {
      // Check for updates every 60 seconds
      if (r) {
        setInterval(() => {
          r.update();
        }, 60 * 1000);
      }
    },
    onNeedRefresh() {
      setShow(true);
    },
    onRegisterError(error) {
      console.error("SW registration error", error);
    },
  });

  // Also react to needRefresh state changing
  useEffect(() => {
    if (needRefresh) setShow(true);
  }, [needRefresh]);

  const language = useStore((state) => state.language);
  const isEs = language === "es";

  const handleUpdate = () => {
    setShow(false);
    setNeedRefresh(false);
    updateServiceWorker(true);
  };

  const handleDismiss = () => {
    setShow(false);
    setNeedRefresh(false);
  };

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 60, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 60, scale: 0.92 }}
          transition={{ type: "spring", damping: 20, stiffness: 300 }}
          className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-4 p-5 rounded-2xl glass-card border border-primary/30 shadow-[0_10px_40px_rgba(19,91,236,0.35)] min-w-[320px]"
        >
          <div className="flex items-center gap-4">
            <div className="bg-primary/20 p-3 rounded-full text-primary shadow-[0_0_15px_rgba(19,91,236,0.4)] shrink-0">
              <span
                className="material-symbols-outlined text-2xl"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                system_update
              </span>
            </div>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-white">
                {isEs ? "¡Nueva versión disponible!" : "New version available!"}
              </span>
              <span className="text-xs text-slate-400 mt-0.5">
                {isEs
                  ? "FLOW ha sido actualizado. Recarga para aplicar los cambios."
                  : "FLOW has been updated. Reload to apply changes."}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 mt-1">
            <button
              onClick={handleDismiss}
              className="px-4 py-2 text-slate-400 font-semibold hover:text-white hover:bg-white/5 rounded-xl transition-all text-sm"
            >
              {isEs ? "Después" : "Later"}
            </button>
            <button
              onClick={handleUpdate}
              className="px-6 py-2 bg-gradient-to-r from-primary to-blue-500 text-white text-sm font-bold rounded-xl shadow-[0_4px_16px_rgba(19,91,236,0.4)] hover:shadow-[0_8px_24px_rgba(19,91,236,0.6)] hover:-translate-y-0.5 transition-all active:scale-95 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px]">
                refresh
              </span>
              {isEs ? "Actualizar ahora" : "Update now"}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
