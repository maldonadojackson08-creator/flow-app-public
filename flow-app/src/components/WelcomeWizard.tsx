import { useState, useEffect } from "react";
import { useStore } from "../store/useStore";

export function WelcomeWizard() {
  const { language } = useStore();
  const isEs = language === "es";

  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    // Show only if not previously welcomed
    const welcomed = localStorage.getItem("flow_welcomed");
    if (welcomed !== "true") {
      setIsOpen(true);
    }
  }, []);

  const slideContent = [
    {
      icon: "waves",
      title: isEs ? "Bienvenido a FLOW" : "Welcome to FLOW",
      description: isEs
        ? "Tu asistente personal corporativo para llevar tu productividad al máximo nivel. Descubre cómo FLOW revolucionará tu manera de trabajar."
        : "Your corporate personal assistant designed to take your productivity to the next level. Discover how FLOW will revolutionize the way you work.",
      color: "from-blue-500 to-indigo-500",
    },
    {
      icon: "wb_sunny",
      title: isEs ? 'El Poder de "Mi Día"' : 'The Power of "My Day"',
      description: isEs
        ? "Cada 24 horas, Mi Día se reinicia a cero de forma inteligente. Tu objetivo es tener una pizarra limpia y enfocarte solo en lo que importa hoy. Lo no completado volverá a tus proyectos."
        : "Every 24 hours, My Day intelligently resets to zero. Your goal is to have a clean slate and focus only on what matters today. Incomplete tasks return to their projects.",
      color: "from-amber-400 to-orange-500",
    },
    {
      icon: "psychology",
      title: isEs
        ? "Modo de Concentración (Deep Work)"
        : "Focus Mode (Deep Work)",
      description: isEs
        ? 'Entra en "La Zona". Al iniciar una tarea, la interfaz elimina distracciones y usa la ciencia del método Pomodoro para forzar tu mente a enfocarse profundamente.'
        : 'Enter "The Zone". Starting a task strips away distractions and uses the science of Pomodoro to force your mind into deep, uninterrupted focus.',
      color: "from-purple-500 to-indigo-500",
    },
    {
      icon: "groups",
      title: isEs ? "Trabajo en Equipo (Teamwork)" : "Teamwork",
      description: isEs
        ? "El gran trabajo exige grandes equipos. Conéctate con colegas, comparte proyectos, delega tareas o mantén a todos en la misma sintonía sin esfuerzo."
        : "Great work requires great teams. Connect with your colleagues, share projects, delegate tasks, and keep everyone on the same page effortlessly.",
      color: "from-pink-500 to-rose-500",
    },
    {
      icon: "keyboard",
      title: isEs ? "Acelera con Atajos" : "Accelerate with Shortcuts",
      description: isEs
        ? "Para empezar a construir tareas más rápido, simplemente presiona la tecla (N) en cualquier momento o muévete ágilmente saltando entre tableros en un instante."
        : "Start building tasks faster: simply press the (N) key at any time, or navigate swiftly by hopping between boards in a snap.",
      color: "from-emerald-400 to-teal-500",
    },
  ];

  const handleNext = () => {
    if (step < slideContent.length - 1) {
      setStep(step + 1);
    } else {
      handleComplete();
    }
  };

  const handleComplete = () => {
    setIsOpen(false);
    localStorage.setItem("flow_welcomed", "true");
  };

  if (!isOpen) return null;

  const currentSlide = slideContent[step];

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-xl p-4 sm:p-6 fade-in-up">
      <div className="glass-card w-[95%] sm:w-full max-w-lg lg:max-w-xl max-h-[90vh] flex flex-col py-8 px-4 sm:px-8 rounded-3xl sm:rounded-[40px] border border-primary/20 shadow-[0_10px_60px_rgba(19,91,236,0.15)] relative overflow-hidden">
        {/* Visual Background Decoration */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-primary/10 to-purple-500/10 dark:from-primary/20 dark:to-purple-500/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

        {/* Header Indicator */}
        <div className="w-full flex items-center justify-center gap-2 mb-6 z-10 shrink-0">
          {slideContent.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all duration-500 ${step === i ? "w-8 bg-primary shadow-[0_0_10px_rgba(19,91,236,0.8)]" : "w-2 bg-slate-300 dark:bg-slate-700"}`}
            />
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto flex flex-col items-center justify-center text-center z-10 py-2 hide-scrollbar">
          <div
            key={step} // Triggers re-animation on step change
            className="fade-in-up flex flex-col items-center"
          >
            {/* Slide Icon container */}
            <div
              className={`bg-gradient-to-tr ${currentSlide.color} aspect-square rounded-[36px] size-28 flex items-center justify-center shadow-glow mb-8`}
            >
              <span className="material-symbols-outlined text-white text-[56px] drop-shadow-lg">
                {currentSlide.icon}
              </span>
            </div>

            <h2 className="text-3xl font-display font-bold tracking-tight text-slate-900 dark:text-white mb-4 leading-tight">
              {currentSlide.title}
            </h2>

            <p className="text-base text-slate-600 dark:text-slate-400 max-w-[90%] leading-relaxed font-medium">
              {currentSlide.description}
            </p>
          </div>
        </div>

        {/* Footer Controls */}
        <div className="w-full flex justify-between items-center z-10 pt-6 mt-auto border-t border-slate-200/50 dark:border-white/5 shrink-0">
          <button
            onClick={handleComplete}
            className="text-sm font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors py-2 px-3"
          >
            {isEs ? "Saltar Intro" : "Skip Intro"}
          </button>

          <button
            onClick={handleNext}
            className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-primary dark:hover:bg-primary dark:hover:text-white transition-all font-bold py-3 px-8 rounded-xl shadow-lg flex items-center gap-2 group hover:-translate-y-1"
          >
            {step === slideContent.length - 1
              ? isEs
                ? "Comenzar a Fluir"
                : "Enter Flow"
              : isEs
                ? "Siguiente"
                : "Next"}
            <span className="material-symbols-outlined text-[18px] group-hover:translate-x-1 transition-transform">
              {step === slideContent.length - 1
                ? "arrow_forward"
                : "chevron_right"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
