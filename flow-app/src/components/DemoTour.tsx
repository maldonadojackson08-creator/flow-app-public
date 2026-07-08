import { useState, useEffect, useRef } from "react";

interface Props {
  currentView: string;
}

// Per-view hint cards — shown after DemoPlayback completes
const VIEW_HINTS: Record<string, { emoji: string; title: string; body: string; gradient: string }> = {
  today: {
    emoji: "☀️",
    title: "Tu día perfecto empieza aquí",
    body: "Flow filtra el ruido. Solo ves tus tareas de hoy, ordenadas por urgencia y energía disponible. Sin overwhelm.",
    gradient: "from-primary to-blue-400",
  },
  inbox: {
    emoji: "🧠",
    title: "Captura sin pensar — organiza después",
    body: "Vuelca aquí todo lo que no puedes olvidar. Flow te ayuda a darle lugar. Tú solo enfócate en capturar.",
    gradient: "from-purple-500 to-indigo-500",
  },
  upcoming: {
    emoji: "📅",
    title: "Tu semana sin sorpresas",
    body: "Vista de 7 días para detectar sobrecargas antes de que ocurran. Redistribuye con tiempo, no en el último momento.",
    gradient: "from-cyan-500 to-teal-500",
  },
  projects: {
    emoji: "🗂️",
    title: "Kanban visual — arrastra y listo",
    body: "Mueve tareas entre columnas con drag & drop. Tu equipo ve el progreso en tiempo real. Sin hojas de Excel, sin herramientas extra.",
    gradient: "from-violet-500 to-purple-600",
  },
  analytics: {
    emoji: "📈",
    title: "¿Cuándo rindes mejor? Ya lo sabes",
    body: "Tiempo por proyecto, racha de completadas, energía invertida. Datos reales para que mejores semana a semana.",
    gradient: "from-amber-500 to-yellow-400",
  },
  focus: {
    emoji: "🎧",
    title: "Entra en estado de Flow puro",
    body: "Pomodoro integrado + cero distracciones + una sola tarea visible. El modo que separa a los que producen del resto.",
    gradient: "from-violet-500 to-purple-600",
  },
  team: {
    emoji: "👥",
    title: "Un equipo, una sola verdad",
    body: "Asigna, comenta y notifica desde aquí. No más \"yo creía que tú lo hacías\". Todos alineados, siempre.",
    gradient: "from-rose-500 to-pink-500",
  },
  calendar: {
    emoji: "🗓️",
    title: "Planifica de forma realista",
    body: "Sincroniza con Google Calendar. Ve tareas y eventos juntos. Planifica lo que realmente cabe en tu día.",
    gradient: "from-sky-500 to-blue-500",
  },
  logbook: {
    emoji: "🏆",
    title: "La evidencia de tu productividad",
    body: "Historial de todo lo que completaste. Perfecto para reportes y autoevaluaciones. La prueba tangible de tu esfuerzo.",
    gradient: "from-orange-500 to-amber-400",
  },
};

export function DemoTour({ currentView }: Props) {
  const [hintVisible, setHintVisible] = useState(false);
  const [activeHintKey, setActiveHintKey] = useState("");
  const shownViewsRef = useRef<Set<string>>(new Set());
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (shownViewsRef.current.has(currentView)) return;
    const hint = VIEW_HINTS[currentView];
    if (!hint) return;

    shownViewsRef.current.add(currentView);
    clearTimeout(timerRef.current);

    const showDelay = setTimeout(() => {
      setActiveHintKey(currentView);
      setHintVisible(true);
      timerRef.current = setTimeout(() => setHintVisible(false), 8000);
    }, 600);

    return () => clearTimeout(showDelay);
  }, [currentView]);

  const hint = VIEW_HINTS[activeHintKey];
  if (!hint) return null;

  return (
    <div
      className="fixed bottom-6 left-1/2 z-40 w-80"
      style={{
        transform: hintVisible ? "translate(-50%, 0)" : "translate(-50%, 16px)",
        opacity: hintVisible ? 1 : 0,
        transition: "opacity 0.4s ease, transform 0.4s ease",
        pointerEvents: hintVisible ? "auto" : "none",
      }}
    >
      <div className="rounded-2xl overflow-hidden shadow-2xl border border-white/15 bg-white/95 dark:bg-slate-800/98 backdrop-blur-xl">
        <div className={`h-1 bg-gradient-to-r ${hint.gradient}`} />
        <div className="p-4 pr-10">
          <div className="flex gap-3 items-start">
            <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${hint.gradient} flex items-center justify-center text-lg shrink-0`}>
              {hint.emoji}
            </div>
            <div>
              <p className="font-bold text-sm text-slate-800 dark:text-white mb-1 leading-tight">{hint.title}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{hint.body}</p>
            </div>
          </div>
        </div>
        <button
          onClick={() => setHintVisible(false)}
          className="absolute top-3 right-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]">close</span>
        </button>
        <div className="mx-4 mb-3 h-0.5 rounded-full overflow-hidden bg-slate-100 dark:bg-white/10">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${hint.gradient}`}
            style={{ animation: "demo-shrink 8s linear forwards" }}
          />
        </div>
      </div>
    </div>
  );
}
