import { useState, useEffect, useRef } from "react";
import { useStore } from "../store/useStore";
import { updateTaskInFirestore } from "../services/firestoreService";
import { FeatureIntroModal } from "../components/FeatureIntroModal";

const playDing = () => {
  try {
    const audioCtx = new (
      window.AudioContext || (window as any).webkitAudioContext
    )();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      400,
      audioCtx.currentTime + 1.5,
    );
    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.5, audioCtx.currentTime + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(
      0.001,
      audioCtx.currentTime + 1.5,
    );

    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 1.5);
  } catch (e) {
    console.error("Audio play failed", e);
  }
};

const playClick = () => {
  try {
    const audioCtx = new (
      window.AudioContext || (window as any).webkitAudioContext
    )();
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    // Very short percussive click sound
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(400, audioCtx.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(
      100,
      audioCtx.currentTime + 0.05,
    );

    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.2, audioCtx.currentTime + 0.01);
    gainNode.gain.exponentialRampToValueAtTime(
      0.001,
      audioCtx.currentTime + 0.05,
    );

    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 0.05);
  } catch (e) {
    console.error("Click audio failed", e);
  }
};

export function Focus({ onExit }: { onExit: () => void }) {
  const allTasks = useStore((state) => state.tasks);
  const firebaseUser = useStore((state) => state.firebaseUser);

  // Filter to only show tasks this user is responsible for
  const tasks = allTasks.filter((t) => {
    if (t.assignedTo) return Array.isArray(t.assignedTo) ? t.assignedTo.includes(firebaseUser?.uid as string) : t.assignedTo === firebaseUser?.uid;
    return t.ownerId === firebaseUser?.uid;
  });

  const language = useStore((state) => state.language);
  const isEs = language === "es";

  const pendingTasks = tasks.filter((t) => !t.completed);
  const [taskIndex, setTaskIndex] = useState(0);

  const activeTask = pendingTasks[taskIndex] || pendingTasks[0] || null;

  useEffect(() => {
    if (taskIndex >= pendingTasks.length && pendingTasks.length > 0) {
      setTaskIndex(0);
    }
  }, [pendingTasks.length, taskIndex]);

  const handleNextTask = () => {
    if (pendingTasks.length > 0) {
      setTaskIndex((prev) => (prev + 1) % pendingTasks.length);
    }
  };

  const handlePrevTask = () => {
    if (pendingTasks.length > 0) {
      setTaskIndex(
        (prev) => (prev - 1 + pendingTasks.length) % pendingTasks.length,
      );
    }
  };

  // Timer state
  const [totalSeconds, setTotalSeconds] = useState(25 * 60); // 25 min
  const [remaining, setRemaining] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Preset durations
  const presets = [
    { label: "15m", seconds: 15 * 60 },
    { label: "25m", seconds: 25 * 60 },
    { label: "45m", seconds: 45 * 60 },
    { label: "60m", seconds: 60 * 60 },
  ];

  useEffect(() => {
    if (isRunning && remaining > 0) {
      intervalRef.current = setInterval(() => {
        setRemaining((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current!);
            setIsRunning(false);
            playDing();
            // Auto-switch to break or back
            if (!isBreak) {
              setIsBreak(true);
              return 5 * 60; // 5 min break
            } else {
              setIsBreak(false);
              return totalSeconds;
            }
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning, remaining, isBreak, totalSeconds]);

  const toggleTimer = () => {
    playClick();
    setIsRunning(!isRunning);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setIsBreak(false);
    setRemaining(totalSeconds);
  };

  const completeTask = () => {
    if (activeTask) {
      updateTaskInFirestore(activeTask.id, {
        completed: true,
        completedInFocus: true,
      });

      // Brief visual celebration then reset for next task
      setIsRunning(false);
      setRemaining(totalSeconds);
      setIsBreak(true); // Automatically suggest a break after completion
    }
  };

  const selectPreset = (seconds: number) => {
    setIsRunning(false);
    setIsBreak(false);
    setTotalSeconds(seconds);
    setRemaining(seconds);
  };

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const progress = ((totalSeconds - remaining) / totalSeconds) * 289; // SVG circumference
  const progressPercent = Math.round(
    ((totalSeconds - remaining) / totalSeconds) * 100,
  );

  const quotes = isEs
    ? [
        '"La simplicidad es la máxima sofisticación."',
        '"Enfócate en lo que importa."',
        '"Un paso a la vez."',
      ]
    : [
        '"Simplicity is the ultimate sophistication."',
        '"Focus on what matters."',
        '"One step at a time."',
      ];

  return (
    <div className="fixed inset-0 z-[200] flex justify-center items-start md:items-center min-h-[100dvh] w-full bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-3xl fade-in-up overflow-y-auto">
      {/* Abstract Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none z-[-1]">
        <div className="absolute rounded-full filter blur-[80px] opacity-20 bg-primary w-[500px] h-[500px] top-[-100px] left-[-100px]"></div>
        <div className="absolute rounded-full filter blur-[80px] opacity-20 bg-violet-600 w-[600px] h-[600px] bottom-[-150px] right-[-100px]"></div>
        <div className="absolute inset-0 bg-background-light/80 dark:bg-background-dark/80 backdrop-blur-3xl z-10"></div>
      </div>

      <FeatureIntroModal
        featureId="focus"
        slides={[
          {
            icon: "self_improvement",
            title: isEs ? "El Poder del Enfoque" : "The Power of Focus",
            description: isEs
              ? "El modo Deep Work utiliza el método científico Pomodoro, aislando tu mente para máxima productividad."
              : "Deep Work mode uses the scientific Pomodoro method, isolating your mind for maximum productivity.",
            color: "from-purple-500 to-indigo-500",
          },
          {
            icon: "speed",
            title: isEs ? "Ritmo Ininterrumpido" : "Uninterrupted Rhythm",
            description: isEs
              ? "Sigue las sesiones de enfoque con descansos cortos. La disciplina es el secreto del éxito sostenido."
              : "Follow focus sessions with short breaks. Discipline is the secret to sustained success.",
            color: "from-blue-400 to-cyan-500",
          },
        ]}
      />

      <div className="relative w-full max-w-3xl min-h-[100dvh] md:max-h-[90vh] flex flex-col items-center justify-between py-6 px-4">
        {/* Header / Exit Button */}
        <div className="w-full flex justify-end z-50 shrink-0 mb-4 md:mb-0 h-12">
          <button
            onClick={onExit}
            className="glass-card rounded-full p-3 group hover:bg-slate-200 dark:bg-white/10 transition-colors border-slate-200 dark:border-white/5 shadow-sm"
            title={isEs ? "Salir del Modo Enfoque" : "Exit Focus Mode"}
          >
            <span className="material-symbols-outlined text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:text-white transition-colors">
              close
            </span>
          </button>
        </div>

        <div className="flex flex-col items-center justify-start flex-1 w-full min-h-0 pt-4 pb-8 md:justify-center">
          {/* Preset Duration Selector */}
          <div className="flex gap-2 mb-4 md:mb-8">
            {presets.map((p) => (
              <button
                key={p.label}
                onClick={() => selectPreset(p.seconds)}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${totalSeconds === p.seconds && !isBreak ? "bg-primary text-white shadow-lg shadow-primary/30" : "glass-card text-slate-400 hover:text-white hover:bg-white/10"}`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Timer Section */}
          <div className="relative flex items-center justify-center mb-6 md:mb-8 shrink-0">
            <div className="relative w-[240px] h-[240px] sm:w-[280px] sm:h-[280px] md:w-[350px] md:h-[350px] flex items-center justify-center">
              {/* Outer Glow Ring */}
              <div
                className={`absolute inset-0 rounded-full bg-gradient-to-tr ${isBreak ? "from-emerald-500 via-cyan-500 to-emerald-500" : "from-primary via-purple-500 to-primary"} opacity-20 blur-2xl transition-colors duration-500`}
              ></div>

              {/* SVG Circle Progress */}
              <svg
                className="w-full h-full -rotate-90 transform filter drop-shadow-[0_0_15px_rgba(19,91,236,0.4)]"
                viewBox="0 0 100 100"
              >
                <circle
                  className="opacity-30 stroke-slate-300 dark:stroke-slate-800"
                  cx="50"
                  cy="50"
                  fill="none"
                  r="46"
                  strokeWidth="1.5"
                ></circle>
                <circle
                  cx="50"
                  cy="50"
                  fill="none"
                  r="46"
                  stroke={isBreak ? "#10b981" : "url(#gradient)"}
                  strokeDasharray="289"
                  strokeDashoffset={289 - progress}
                  strokeLinecap="round"
                  strokeWidth="2"
                  className="transition-all duration-1000"
                ></circle>
                <defs>
                  <linearGradient
                    id="gradient"
                    x1="0%"
                    x2="100%"
                    y1="0%"
                    y2="0%"
                  >
                    <stop offset="0%" stopColor="#135bec"></stop>
                    <stop offset="100%" stopColor="#a855f7"></stop>
                  </linearGradient>
                </defs>
              </svg>

              {/* Timer Text */}
              <div className="absolute flex flex-col items-center justify-center text-center">
                <span className="text-6xl sm:text-7xl md:text-8xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-br from-slate-800 to-slate-500 dark:from-white dark:to-slate-400 drop-shadow-lg tabular-nums">
                  {String(minutes).padStart(2, "0")}:
                  {String(seconds).padStart(2, "0")}
                </span>
                <span
                  className={`uppercase tracking-[0.2em] text-xs font-semibold mt-2 ${isBreak ? "text-emerald-400/60" : "text-primary/60"}`}
                >
                  {isBreak
                    ? isEs
                      ? "Descanso"
                      : "Break"
                    : isEs
                      ? "Enfoque"
                      : "Focus"}
                </span>
                <span className="text-slate-500 text-[10px] mt-1">
                  {progressPercent}%
                </span>
              </div>
            </div>
          </div>

          {/* Active Task */}
          <div className="flex flex-col items-center justify-center gap-1 md:gap-2 mb-6 md:mb-10 text-center max-w-2xl px-6 w-full shrink-0">
            <div className="flex items-center gap-2 mb-2">
              <span
                className={`w-1.5 h-1.5 rounded-full ${isRunning && activeTask ? "bg-primary animate-pulse" : "bg-slate-500"}`}
              ></span>
              <span className="text-primary/70 text-xs font-medium tracking-wider uppercase">
                {isEs ? "Tarea Actual" : "Current Task"}{" "}
                {pendingTasks.length > 1 &&
                  `(${taskIndex + 1}/${pendingTasks.length})`}
              </span>
            </div>

            <div className="flex items-center w-full justify-between gap-4">
              <button
                onClick={handlePrevTask}
                disabled={pendingTasks.length <= 1}
                className="text-slate-400 hover:text-primary transition-colors disabled:opacity-0 disabled:pointer-events-none p-2 rounded-full hover:bg-white/5 flex items-center justify-center shrink-0"
              >
                <span className="material-symbols-outlined">chevron_left</span>
              </button>

              <div className="flex flex-col items-center justify-center flex-1 min-w-0">
                <h1 className="text-2xl md:text-3xl font-semibold text-slate-900 dark:text-white tracking-wide leading-tight mt-1 line-clamp-2 px-2">
                  {activeTask ? (
                    activeTask.title
                  ) : (
                    <span className="opacity-50 italic font-light">
                      {isEs
                        ? "Lista en blanco. Estás libre."
                        : "Clear board. You are free."}
                    </span>
                  )}
                </h1>
                {activeTask?.project ? (
                  <span className="text-xs text-slate-500 bg-white/5 px-3 py-1 rounded-full border border-white/10 mt-2 truncate max-w-[200px]">
                    {activeTask.project}
                  </span>
                ) : !activeTask ? (
                  <span className="text-xs text-slate-400 mt-2">
                    {isEs
                      ? 'Ve a "Bandeja" para añadir un reto.'
                      : 'Go to "Inbox" to add a challenge.'}
                  </span>
                ) : null}
              </div>

              <button
                onClick={handleNextTask}
                disabled={pendingTasks.length <= 1}
                className="text-slate-400 hover:text-primary transition-colors disabled:opacity-0 disabled:pointer-events-none p-2 rounded-full hover:bg-white/5 flex items-center justify-center shrink-0"
              >
                <span className="material-symbols-outlined">chevron_right</span>
              </button>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-6 md:gap-8 shrink-0 mb-4">
            {/* Stop/Reset Button */}
            <button
              onClick={resetTimer}
              disabled={!activeTask && !isBreak && !isRunning}
              className={`glass-card w-14 h-14 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white group border-slate-200 dark:border-white/5 hover:bg-slate-200 dark:hover:bg-white/10 transition-all ${!activeTask && !isBreak && !isRunning ? "opacity-30 cursor-not-allowed" : ""}`}
              title={isEs ? "Reiniciar" : "Reset"}
            >
              <span
                className="material-symbols-outlined text-2xl"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                stop
              </span>
            </button>
            {/* Play/Pause Main Button */}
            <button
              onClick={toggleTimer}
              disabled={!activeTask && !isBreak}
              className={`glass-card w-20 h-20 rounded-full flex items-center justify-center ${isBreak ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30 hover:shadow-[0_0_20px_rgba(16,185,129,0.3)]" : "text-primary dark:text-white bg-primary/10 border-primary/30 hover:shadow-[0_0_20px_rgba(19,91,236,0.3)]"} hover:bg-primary/20 hover:border-primary/50 transition-all hover:-translate-y-1 ${!activeTask && !isBreak ? "opacity-30 cursor-not-allowed filter grayscale cursor-not-allowed hover:-translate-y-0" : ""}`}
            >
              <span
                className="material-symbols-outlined text-4xl"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {isRunning ? "pause" : "play_arrow"}
              </span>
            </button>
            {/* Complete Button */}
            <button
              onClick={completeTask}
              disabled={!activeTask}
              className={`glass-card w-14 h-14 rounded-full flex items-center justify-center text-slate-500 dark:text-slate-300 hover:text-green-500 dark:hover:text-green-400 group border-slate-200 dark:border-white/5 hover:border-green-500/30 dark:hover:border-green-400/30 hover:bg-green-50 dark:hover:bg-white/5 transition-all ${!activeTask ? "opacity-30 cursor-not-allowed" : ""}`}
              title={isEs ? "Completar tarea" : "Complete task"}
            >
              <span className="material-symbols-outlined text-2xl">check</span>
            </button>
          </div>
        </div>

        {/* Quote / Footer */}
        <div className="w-full text-center shrink-0 h-10 flex items-center justify-center relative z-50">
          <p className="text-slate-500 text-sm font-light italic opacity-60 px-4">
            {quotes[Math.floor(Date.now() / 86400000) % quotes.length]}
          </p>
        </div>
      </div>
    </div>
  );
}
