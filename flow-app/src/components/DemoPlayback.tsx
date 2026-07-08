import { useState, useEffect, useRef, useCallback } from "react";
import { useStore } from "../store/useStore";
import { logout } from "../services/authService";

interface Props {
  currentView: string;
  setCurrentView: (view: string) => void;
  onComplete: () => void;
}

type ZoneName = "none" | "sidebar" | "main" | "full-dark";

interface Step {
  duration: number;        // ms (0 = manual only)
  zone: ZoneName;
  emoji: string;
  tag: string;
  gradient: string;
  title: string;
  body: string;
  typewriter?: string;
  action?: string;
}

const STEPS: Step[] = [
  {
    duration: 4200,
    zone: "full-dark",
    emoji: "🎬",
    tag: "DEMO EN VIVO · 45 SEG",
    gradient: "from-primary to-purple-500",
    title: "Vamos a mostrarte Flow en acción",
    body: "En los próximos 45 segundos verás cómo Flow organiza tu día, gestiona proyectos y alinea a tu equipo — completamente solo.",
    action: "nav-today",
  },
  {
    duration: 4000,
    zone: "sidebar",
    emoji: "🗺️",
    tag: "NAVEGACIÓN INTELIGENTE",
    gradient: "from-slate-500 to-slate-600",
    title: "Tu centro de control personal",
    body: "Todo en un clic: Mi Día, Proyectos, Equipo, Calendario, Analytics y Modo Focus. Sin ventanas perdidas, sin cambiar de app.",
  },
  {
    duration: 4500,
    zone: "main",
    emoji: "☀️",
    tag: "MI DÍA",
    gradient: "from-primary to-blue-400",
    title: "Solo lo que importa hoy",
    body: "Flow filtra el ruido. Ves tus tareas de hoy ordenadas por prioridad y energía. Sin listas de 80 ítems, sin decisiones difíciles.",
  },
  {
    duration: 5500,
    zone: "main",
    emoji: "⚡",
    tag: "CAPTURA INTELIGENTE",
    gradient: "from-emerald-500 to-teal-500",
    title: "Agrega tareas con lenguaje natural",
    body: "Escribe exactamente como piensas. Flow detecta fechas, prioridades y proyectos automáticamente. Mira:",
    typewriter: "Reunión de cierre con cliente el viernes a las 4pm alta prioridad",
    action: "add-task",
  },
  {
    duration: 3200,
    zone: "main",
    emoji: "✅",
    tag: "TAREA CREADA",
    gradient: "from-emerald-500 to-green-400",
    title: "¡Lista! Sin formularios, sin fricción",
    body: "Flow procesó el texto, asignó prioridad alta y agendó para el viernes. Todo en menos de 3 segundos. Así cada vez.",
  },
  {
    duration: 5000,
    zone: "main",
    emoji: "🗂️",
    tag: "KANBAN VISUAL",
    gradient: "from-violet-500 to-purple-600",
    title: "Proyectos en Kanban drag & drop",
    body: "Arrastra tarjetas entre columnas para actualizar estados al instante. Tu equipo lo ve en tiempo real — sin reuniones de status.",
    action: "nav-projects",
  },
  {
    duration: 3500,
    zone: "main",
    emoji: "🚀",
    tag: "ESTADO ACTUALIZADO",
    gradient: "from-amber-500 to-orange-500",
    title: "\"Revisión de UI\" pasó a Completado",
    body: "Un movimiento y toda la visibilidad del equipo se actualiza. Transparencia total sin esfuerzo. Flow lo registra en el historial.",
    action: "move-task",
  },
  {
    duration: 4200,
    zone: "main",
    emoji: "👥",
    tag: "TRABAJO EN EQUIPO",
    gradient: "from-rose-500 to-pink-500",
    title: "Asigna y colabora sin emails",
    body: "Invita a tu equipo, asigna tareas con un clic y recibe notificaciones automáticas. Todos alineados — sin \"¿quién hace qué?\"",
    action: "nav-team",
  },
  {
    duration: 4500,
    zone: "main",
    emoji: "📊",
    tag: "ANALYTICS EN TIEMPO REAL",
    gradient: "from-amber-400 to-yellow-400",
    title: "Mide tu productividad real",
    body: "¿Cuándo rindes mejor? ¿Cuánto tarda cada proyecto? Datos reales, no sensaciones. Mejora semana a semana con evidencia.",
    action: "nav-analytics",
  },
  {
    duration: 0,
    zone: "full-dark",
    emoji: "🚀",
    tag: "TU TURNO",
    gradient: "from-primary to-purple-500",
    title: "¿Listo para tomar el control?",
    body: "Flow es gratis para empezar. Sin tarjeta de crédito. Sin límites el primer mes. 30 segundos para crear tu cuenta.",
  },
];

function getSpotlight(zone: ZoneName) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isDesktop = vw >= 1024;
  const sidebarW = isDesktop ? 260 : 0;
  const analyticsW = isDesktop ? 0 : 0; // analytics panel not counted in spotlight
  const pad = 10;

  if (zone === "sidebar") {
    return { x: pad, y: pad, w: sidebarW - pad * 2, h: vh - pad * 2 };
  }
  if (zone === "main") {
    const left = sidebarW + pad;
    return { x: left, y: pad, w: vw - left - analyticsW - pad, h: vh - pad * 2 };
  }
  return null;
}

function getTooltipStyle(zone: ZoneName): React.CSSProperties {
  const vw = window.innerWidth;
  const isDesktop = vw >= 1024;
  const sidebarW = isDesktop ? 260 : 0;

  if (zone === "sidebar") {
    return { position: "fixed", top: "50%", left: `${sidebarW + 24}px`, transform: "translateY(-50%)", width: "360px" };
  }
  if (zone === "main") {
    return { position: "fixed", bottom: "36px", left: `${sidebarW + 24}px`, width: `min(420px, calc(100vw - ${sidebarW + 48}px))` };
  }
  // full-dark / none → center
  return { position: "fixed", top: "50%", left: "50%", transform: "translate(-50%, -50%)", width: "min(440px, calc(100vw - 32px))" };
}

export function DemoPlayback({ setCurrentView, onComplete }: Props) {
  const addTask = useStore((s) => s.addTask);
  const setTasks = useStore((s) => s.setTasks);
  const tasks = useStore((s) => s.tasks);
  const firebaseUser = useStore((s) => s.firebaseUser);
  const language = useStore((s) => s.language);
  const isEs = language === "es";

  const [stepIndex, setStepIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [typeText, setTypeText] = useState("");
  const [spotlight, setSpotlight] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [tooltipStyle, setTooltipStyle] = useState<React.CSSProperties>({});
  const [key, setKey] = useState(0); // forces fade-in-up re-animation

  const stepTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const twInterval = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const taskAddedRef = useRef(false);

  const step = STEPS[stepIndex];
  const isLast = stepIndex === STEPS.length - 1;
  const progress = Math.round((stepIndex / (STEPS.length - 1)) * 100);

  // Recalculate layout on step change or resize
  const updateLayout = useCallback(() => {
    setSpotlight(getSpotlight(step.zone));
    setTooltipStyle(getTooltipStyle(step.zone));
  }, [step.zone]);

  useEffect(() => {
    updateLayout();
    window.addEventListener("resize", updateLayout);
    return () => window.removeEventListener("resize", updateLayout);
  }, [updateLayout]);

  // Execute actions on step entry
  useEffect(() => {
    taskAddedRef.current = false;
    setKey((k) => k + 1);

    if (!step.action) return;

    switch (step.action) {
      case "nav-today":    setCurrentView("today");     break;
      case "nav-projects": setCurrentView("projects");  break;
      case "nav-team":     setCurrentView("team");      break;
      case "nav-analytics":setCurrentView("analytics"); break;
      case "move-task": {
        const updated = tasks.map((t) =>
          t.id === "demo-10" ? { ...t, status: "done" as const } : t
        );
        setTasks(updated);
        break;
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex]);

  // Typewriter effect
  useEffect(() => {
    clearInterval(twInterval.current);
    setTypeText("");
    if (!step.typewriter) return;

    let i = 0;
    const text = step.typewriter;
    twInterval.current = setInterval(() => {
      i++;
      setTypeText(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(twInterval.current);
        // Add the task after typewriter finishes, once
        if (!taskAddedRef.current) {
          taskAddedRef.current = true;
          setTimeout(() => {
            const uid = firebaseUser?.uid ?? "demo-user";
            addTask({
              title: "Reunión de cierre con cliente",
              priority: "high",
              status: "todo",
              dueDate: "Vie, 24 Abr",
              dueDateIso: "2026-04-24T16:00:00Z",
              estimatedTime: "1 hora",
              ownerId: uid,
            });
          }, 600);
        }
      }
    }, 52);

    return () => clearInterval(twInterval.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepIndex]);

  // Auto-advance timer
  useEffect(() => {
    clearTimeout(stepTimer.current);
    if (paused || step.duration === 0) return;

    stepTimer.current = setTimeout(() => {
      setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
    }, step.duration);

    return () => clearTimeout(stepTimer.current);
  }, [stepIndex, paused, step.duration]);

  const goNext = () => {
    clearTimeout(stepTimer.current);
    setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  };
  const goPrev = () => {
    clearTimeout(stepTimer.current);
    setStepIndex((i) => Math.max(i - 1, 0));
  };

  return (
    <>
      {/* ── Overlay ─────────────────────────────────────────── */}
      <div className="fixed inset-0 z-40 pointer-events-none">
        {spotlight ? (
          <svg className="absolute inset-0 w-full h-full">
            <defs>
              <mask id="demo-pb-mask">
                <rect width="100%" height="100%" fill="white" />
                <rect
                  x={spotlight.x} y={spotlight.y}
                  width={spotlight.w} height={spotlight.h}
                  rx="14" fill="black"
                />
              </mask>
            </defs>
            <rect width="100%" height="100%" fill="rgba(0,0,0,0.68)" mask="url(#demo-pb-mask)" />
            <rect
              x={spotlight.x} y={spotlight.y}
              width={spotlight.w} height={spotlight.h}
              rx="14" fill="none"
              stroke="rgba(255,255,255,0.2)" strokeWidth="2"
            />
          </svg>
        ) : (
          step.zone !== "none" && (
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" />
          )
        )}
        {step.zone === "full-dark" && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-md" />
        )}
      </div>

      {/* ── Top progress bar ────────────────────────────────── */}
      {!isLast && (
        <div className="fixed top-0 left-0 right-0 h-0.5 z-50 bg-white/10">
          <div
            className={`h-full bg-gradient-to-r ${step.gradient} transition-all duration-700`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* ── Tooltip card ────────────────────────────────────── */}
      <div key={key} className="z-50 fade-in-up" style={tooltipStyle as React.CSSProperties}>
        <div
          className="rounded-2xl overflow-hidden shadow-2xl border border-white/10"
          style={{ background: "rgba(13,15,20,0.97)", backdropFilter: "blur(20px)" }}
        >
          {/* gradient stripe */}
          <div className={`h-1 bg-gradient-to-r ${step.gradient}`} />

          <div className="p-5 pb-4">
            {/* tag */}
            <span
              className={`inline-block bg-gradient-to-r ${step.gradient} text-white text-[9px] font-black tracking-[0.15em] uppercase px-2.5 py-0.5 rounded-full mb-3`}
            >
              {step.tag}
            </span>

            <div className="flex gap-3 items-start">
              <span className="text-4xl leading-none shrink-0 select-none">{step.emoji}</span>
              <div>
                <h3 className="text-white font-bold text-[15px] leading-snug mb-1">
                  {step.title}
                </h3>
                <p className="text-slate-400 text-[13px] leading-relaxed">{step.body}</p>
              </div>
            </div>

            {/* Typewriter box */}
            {step.typewriter && (
              <div className="mt-3 bg-emerald-950/60 border border-emerald-500/25 rounded-xl px-4 py-3 font-mono text-[13px] text-emerald-300 min-h-[2.8rem] leading-snug">
                {typeText}
                <span className="animate-pulse opacity-70">|</span>
              </div>
            )}

            {/* Final CTA buttons */}
            {isLast && (
              <div className="flex gap-2 mt-4">
                <button
                  onClick={() => logout()}
                  className={`flex-1 bg-gradient-to-r ${step.gradient} text-white font-bold px-4 py-2.5 rounded-xl text-sm shadow-lg hover:opacity-90 transition-all hover:-translate-y-0.5`}
                >
                  {isEs ? "Crear cuenta gratis →" : "Create free account →"}
                </button>
                <button
                  onClick={onComplete}
                  className="text-sm text-slate-400 hover:text-white border border-white/15 hover:border-white/30 transition-all px-4 py-2.5 rounded-xl"
                >
                  {isEs ? "Explorar" : "Explore"}
                </button>
              </div>
            )}
          </div>

          {/* Controls */}
          {!isLast && (
            <div className="px-5 pb-4 flex items-center justify-between border-t border-white/5 pt-3">
              {/* progress dots */}
              <div className="flex items-center gap-1.5">
                {STEPS.slice(0, -1).map((_, i) => (
                  <div
                    key={i}
                    className={`rounded-full transition-all duration-300 ${
                      i === stepIndex
                        ? `h-1.5 w-6 bg-gradient-to-r ${step.gradient}`
                        : "h-1 w-1 bg-white/25"
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                {stepIndex > 0 && (
                  <button
                    onClick={goPrev}
                    className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/10 transition-all"
                    title="Anterior"
                  >
                    <span className="material-symbols-outlined text-[16px]">arrow_back</span>
                  </button>
                )}
                <button
                  onClick={() => setPaused((p) => !p)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-white hover:bg-white/10 transition-all"
                  title={paused ? "Reanudar" : "Pausar"}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    {paused ? "play_arrow" : "pause"}
                  </span>
                </button>
                <button
                  onClick={goNext}
                  className={`bg-gradient-to-r ${step.gradient} text-white font-bold px-4 py-1.5 rounded-lg text-xs hover:opacity-90 transition-all`}
                >
                  {isEs ? "Siguiente →" : "Next →"}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Skip button below card */}
        {!isLast && (
          <button
            onClick={() => setStepIndex(STEPS.length - 1)}
            className="w-full text-center mt-2 text-xs text-white/25 hover:text-white/50 transition-colors py-1"
          >
            {isEs ? "Saltar demo →" : "Skip demo →"}
          </button>
        )}
      </div>
    </>
  );
}
