import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "../store/useStore";

export function DailySummary() {
  const allTasks = useStore((state) => state.tasks);
  const firebaseUser = useStore((state) => state.firebaseUser);

  // Filter to only show tasks this user is responsible for
  const tasks = allTasks.filter((t) => {
    if (t.assignedTo) return Array.isArray(t.assignedTo) ? t.assignedTo.includes(firebaseUser?.uid as string) : t.assignedTo === firebaseUser?.uid;
    return t.ownerId === firebaseUser?.uid;
  });

  const language = useStore((state) => state.language);
  const isEs = language === "es";

  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Only show if digest is enabled and user is authenticated
    const digestEnabled = localStorage.getItem("flow_digest") === "true";
    if (!digestEnabled || !firebaseUser) return;

    // Only show once per day
    const today = new Date().toISOString().slice(0, 10);
    const lastShown = localStorage.getItem("flow_digest_last");
    if (lastShown === today) return;

    // Delay showing so data has time to load from Firestore
    const timer = setTimeout(() => {
      setVisible(true);
      localStorage.setItem("flow_digest_last", today);
    }, 1500);

    return () => clearTimeout(timer);
  }, [firebaseUser]);

  if (!visible) return null;

  // Stats
  const now = new Date();
  const hour = now.getHours();
  const todayStr = now.toISOString().slice(0, 10);

  const pendingTasks = tasks.filter((t) => !t.completed);
  const completedTasks = tasks.filter((t) => t.completed);
  const urgentTasks = pendingTasks.filter((t) => t.priority === "high");
  const todayTasks = pendingTasks.filter((t) => {
    if (!t.dueDate) return false;
    return (
      t.dueDate === "Today" ||
      t.dueDate === "Hoy" ||
      t.dueDate.includes(todayStr)
    );
  });

  const totalTasks = tasks.length;
  const completionRate =
    totalTasks > 0 ? Math.round((completedTasks.length / totalTasks) * 100) : 0;

  // Greeting based on time of day
  const getGreeting = () => {
    if (hour < 12) return isEs ? "Buenos días" : "Good morning";
    if (hour < 18) return isEs ? "Buenas tardes" : "Good afternoon";
    return isEs ? "Buenas noches" : "Good evening";
  };

  // Motivational message based on stats
  const getMotivation = () => {
    if (completionRate >= 80)
      return isEs
        ? "¡Excelente productividad! Sigue así 🔥"
        : "Excellent productivity! Keep it up 🔥";
    if (completionRate >= 50)
      return isEs
        ? "Buen progreso. ¡Tú puedes! 💪"
        : "Good progress. You got this! 💪";
    if (urgentTasks.length > 0)
      return isEs
        ? "Tienes tareas urgentes. ¡Enfócate! ⚡"
        : "You have urgent tasks. Stay focused! ⚡";
    if (pendingTasks.length === 0)
      return isEs
        ? "¡Todo limpio! Disfruta tu día 🎉"
        : "All clear! Enjoy your day 🎉";
    return isEs
      ? "Un nuevo día, nuevas oportunidades ✨"
      : "A new day, new opportunities ✨";
  };

  // Day name
  const dayName = now.toLocaleDateString(isEs ? "es-MX" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const firstName =
    firebaseUser?.displayName?.split(" ")[0] ||
    firebaseUser?.email?.split("@")[0] ||
    "User";

  // Get projects/lists with most pending tasks
  const projectCounts: Record<string, number> = {};
  pendingTasks.forEach((t) => {
    const proj = t.project || (isEs ? "General" : "General");
    projectCounts[proj] = (projectCounts[proj] || 0) + 1;
  });
  const topProjects = Object.entries(projectCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  return (
    <AnimatePresence>
      {visible && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setVisible(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-xl z-[200]"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 40 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 40 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="fixed inset-0 flex items-center justify-center z-[201] p-4 sm:p-6"
          >
            <div className="w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
              {/* Header with gradient */}
              <div className="relative shrink-0 bg-gradient-to-br from-primary via-blue-500 to-purple-600 p-8 pt-10 pb-10" style={{ paddingTop: 'max(2.5rem, env(safe-area-inset-top, 2.5rem))' }}>
                <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48Y2lyY2xlIGN4PSIxMDAiIGN5PSIxMDAiIHI9IjgwIiBmaWxsPSJub25lIiBzdHJva2U9InJnYmEoMjU1LDI1NSwyNTUsMC4wNSkiIHN0cm9rZS13aWR0aD0iMiIvPjxjaXJjbGUgY3g9IjEwMCIgY3k9IjEwMCIgcj0iNDAiIGZpbGw9Im5vbmUiIHN0cm9rZT0icmdiYSgyNTUsMjU1LDI1NSwwLjAzKSIgc3Ryb2tlLXdpZHRoPSIyIi8+PC9zdmc+')] opacity-30"></div>

                <button
                  onClick={() => setVisible(false)}
                  className="absolute top-4 right-4 text-white/60 hover:text-white transition-colors"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>

                <div className="relative z-10">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                  >
                    <p className="text-white/60 text-sm font-medium capitalize">
                      {dayName}
                    </p>
                    <h1 className="text-3xl font-bold text-white mt-1">
                      {getGreeting()}, {firstName}
                    </h1>
                    <p className="text-white/70 text-sm mt-2">
                      {getMotivation()}
                    </p>
                  </motion.div>
                </div>
              </div>

              {/* Stats body */}
              <div className="bg-white dark:bg-surface-dark p-6 -mt-6 rounded-t-3xl relative z-10 flex-1 overflow-y-auto">
                {/* Quick stats row */}
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="flex flex-col items-center p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5"
                  >
                    <span className="text-3xl font-bold text-slate-800 dark:text-white">
                      {pendingTasks.length}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider mt-1">
                      {isEs ? "Pendientes" : "Pending"}
                    </span>
                  </motion.div>
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.4 }}
                    className="flex flex-col items-center p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/10"
                  >
                    <span className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                      {completedTasks.length}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-emerald-500 tracking-wider mt-1">
                      {isEs ? "Completadas" : "Done"}
                    </span>
                  </motion.div>
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                    className="flex flex-col items-center p-4 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-100 dark:border-red-500/10"
                  >
                    <span className="text-3xl font-bold text-red-600 dark:text-red-400">
                      {urgentTasks.length}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-red-500 tracking-wider mt-1">
                      {isEs ? "Urgentes" : "Urgent"}
                    </span>
                  </motion.div>
                </div>

                {/* Completion bar */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 }}
                  className="mb-6"
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      {isEs ? "Progreso General" : "Overall Progress"}
                    </span>
                    <span className="text-sm font-bold text-primary">
                      {completionRate}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${completionRate}%` }}
                      transition={{ delay: 0.8, duration: 1, ease: "easeOut" }}
                      className="h-full bg-gradient-to-r from-primary to-purple-500 rounded-full"
                    />
                  </div>
                </motion.div>

                {/* Today's tasks */}
                {todayTasks.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.7 }}
                    className="mb-6"
                  >
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                      {isEs ? "Para Hoy" : "Due Today"}
                    </h3>
                    <div className="flex flex-col gap-2">
                      {todayTasks.slice(0, 3).map((task) => (
                        <div
                          key={task.id}
                          className="flex items-center gap-3 px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-500/5 border border-amber-100 dark:border-amber-500/10"
                        >
                          <span
                            className={`material-symbols-outlined text-[16px] ${task.priority === "high" ? "text-red-500" : "text-amber-500"}`}
                          >
                            {task.priority === "high"
                              ? "priority_high"
                              : "schedule"}
                          </span>
                          <span className="text-sm text-slate-700 dark:text-slate-300 truncate flex-1">
                            {task.title}
                          </span>
                          {task.project && (
                            <span className="text-[10px] font-semibold bg-white/50 dark:bg-white/5 text-slate-500 px-1.5 py-0.5 rounded">
                              {task.project}
                            </span>
                          )}
                        </div>
                      ))}
                      {todayTasks.length > 3 && (
                        <span className="text-xs text-slate-400 text-center">
                          +{todayTasks.length - 3} {isEs ? "más" : "more"}
                        </span>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* Urgent tasks preview */}
                {urgentTasks.length > 0 && todayTasks.length === 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.7 }}
                    className="mb-6"
                  >
                    <h3 className="text-xs font-bold text-red-500 uppercase tracking-wider mb-3">
                      {isEs ? "Tareas Urgentes" : "Urgent Tasks"}
                    </h3>
                    <div className="flex flex-col gap-2">
                      {urgentTasks.slice(0, 3).map((task) => (
                        <div
                          key={task.id}
                          className="flex items-center gap-3 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-500/5 border border-red-100 dark:border-red-500/10"
                        >
                          <span className="material-symbols-outlined text-[16px] text-red-500">
                            priority_high
                          </span>
                          <span className="text-sm text-slate-700 dark:text-slate-300 truncate flex-1">
                            {task.title}
                          </span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* Top projects */}
                {topProjects.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.8 }}
                    className="mb-6"
                  >
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                      {isEs ? "Distribución por Proyecto" : "By Project"}
                    </h3>
                    <div className="flex flex-col gap-2">
                      {topProjects.map(([name, count]) => (
                        <div key={name} className="flex items-center gap-3">
                          <span className="text-sm text-slate-600 dark:text-slate-400 flex-1 truncate">
                            {name}
                          </span>
                          <div className="flex-1 h-1.5 bg-slate-100 dark:bg-white/5 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary/60 rounded-full"
                              style={{
                                width: `${Math.round((count / pendingTasks.length) * 100)}%`,
                              }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-slate-500 w-6 text-right">
                            {count}
                          </span>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {/* CTA */}
                <div className="mt-2 pb-2">
                  <motion.button
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1 }}
                    onClick={() => setVisible(false)}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-primary to-purple-500 text-white font-semibold text-sm shadow-lg shadow-primary/30 hover:shadow-primary/50 transition-shadow flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      rocket_launch
                    </span>
                    {isEs ? "¡Empezar mi día!" : "Start my day!"}
                  </motion.button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
