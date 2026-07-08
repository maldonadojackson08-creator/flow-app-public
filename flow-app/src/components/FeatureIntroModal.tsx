import { useState, useEffect } from "react";
import { useStore } from "../store/useStore";

export interface SlideContent {
  icon: string;
  title: string;
  description: string;
  color: string;
}

interface FeatureIntroModalProps {
  featureId: string;
  slides: SlideContent[];
}

export function FeatureIntroModal({
  featureId,
  slides,
}: FeatureIntroModalProps) {
  const { language } = useStore();
  const isEs = language === "es";

  const [isOpen, setIsOpen] = useState(false);
  const [step, setStep] = useState(0);

  const storageKey = `flow_feature_intro_${featureId}`;

  useEffect(() => {
    // Show only if not previously viewed
    const viewed = localStorage.getItem(storageKey);
    if (viewed !== "true") {
      setIsOpen(true);
    }
  }, [storageKey]);

  const handleNext = () => {
    if (step < slides.length - 1) {
      setStep(step + 1);
    } else {
      handleComplete();
    }
  };

  const handleComplete = () => {
    setIsOpen(false);
    localStorage.setItem(storageKey, "true");
  };

  if (!isOpen) return null;

  const currentSlide = slides[step];

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-xl p-4 sm:p-6 fade-in-up">
      <div className="glass-card w-[95%] sm:w-full max-w-lg lg:max-w-xl max-h-[90vh] flex flex-col py-8 px-4 sm:px-8 rounded-3xl sm:rounded-[40px] border border-primary/20 shadow-[0_10px_60px_rgba(19,91,236,0.15)] relative overflow-hidden">
        {/* Visual Background Decoration */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-br from-primary/10 to-purple-500/10 dark:from-primary/20 dark:to-purple-500/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>

        {/* Header Indicator */}
        <div className="w-full flex items-center justify-center gap-2 mb-8 z-10 shrink-0">
          {slides.map((_, i) => (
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
        <div className="w-full flex justify-between items-center z-10 pt-6 shrink-0 mt-auto border-t border-slate-200/50 dark:border-white/5">
          <button
            onClick={handleComplete}
            className="text-sm font-semibold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors py-2 px-3"
          >
            {isEs ? "Saltar" : "Skip"}
          </button>

          <button
            onClick={handleNext}
            className="bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-primary dark:hover:bg-primary dark:hover:text-white transition-all font-bold py-3 px-8 rounded-xl shadow-lg flex items-center gap-2 group hover:-translate-y-1"
          >
            {step === slides.length - 1
              ? isEs
                ? "Comenzar"
                : "Start"
              : isEs
                ? "Siguiente"
                : "Next"}
            <span className="material-symbols-outlined text-[18px] group-hover:translate-x-1 transition-transform">
              {step === slides.length - 1 ? "arrow_forward" : "chevron_right"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
