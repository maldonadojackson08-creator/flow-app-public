import { useState, useMemo } from "react";
import { useStore } from "../store/useStore";
import { useTranslation } from "../useTranslation";
import {
  toggleTaskInFirestore,
  deleteTaskFromFirestore,
} from "../services/firestoreService";
import { FeatureIntroModal } from "../components/FeatureIntroModal";

// Local interface to structure log data extracted from Tasks
interface LogEvent {
  id: string;
  type: "creation" | "system" | "comment" | "completion";
  taskId: string;
  taskTitle: string;
  userId: string;
  timestamp: number;
  text: string;
  project?: string;
  taskCompleted: boolean;
}

export function Logbook() {
  const allTasks = useStore((state) => state.tasks);
  const firebaseUser = useStore((state) => state.firebaseUser);
  const teamMembersCache = useStore((state) => state.teamMembersCache);

  // Filter to only show tasks this user is responsible for or has access to
  const tasks = allTasks.filter((t) => {
    if (t.assignedTo) return Array.isArray(t.assignedTo) ? t.assignedTo.includes(firebaseUser?.uid as string) : t.assignedTo === firebaseUser?.uid;
    return t.ownerId === firebaseUser?.uid;
  });

  const language = useStore((state) => state.language);
  const { t } = useTranslation();
  const isEs = language === "es";
  const [limit, setLimit] = useState(30);
  const [activeTab, setActiveTab] = useState<"completed" | "activity">("completed");

  const completedTasks = tasks
    .filter((t) => t.completed)
    .sort((a, b) => {
      const timeA = a.completedAt?.seconds || a.createdAt?.seconds || 0;
      const timeB = b.completedAt?.seconds || b.createdAt?.seconds || 0;
      return timeB - timeA;
    });
  const activeTasks = tasks.filter((t) => !t.completed);

  // Most productive day calculation
  const dayNames = isEs
    ? ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"]
    : [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];

  // Group completed tasks by day of week based on createdAt
  const dayCounts = new Array(7).fill(0);
  completedTasks.forEach((t) => {
    if (t.createdAt?.seconds) {
      const date = new Date(t.createdAt.seconds * 1000);
      dayCounts[date.getDay()]++;
    }
  });

  let bestDayIndex = -1;
  let maxCompleted = 0;
  dayCounts.forEach((count, index) => {
    if (count > maxCompleted) {
      maxCompleted = count;
      bestDayIndex = index;
    }
  });

  const todayDayName =
    bestDayIndex >= 0 ? dayNames[bestDayIndex] : isEs ? "Sin datos" : "No data";

  // Build Chronological global activity stream
  const allEvents: LogEvent[] = useMemo(() => {
    const evts: LogEvent[] = [];
    tasks.forEach((task) => {
      // 1. Task Creation Event
      if (task.createdAt) {
        let ts = task.createdAt.seconds
          ? task.createdAt.seconds * 1000
          : typeof task.createdAt === "number"
            ? task.createdAt
            : Date.now();

        evts.push({
          id: `${task.id}-creation`,
          type: "creation",
          taskId: task.id,
          taskTitle: task.title,
          userId: task.ownerId || "Unknown",
          timestamp: ts,
          text: isEs ? "creó la tarea." : "created the task.",
          project: task.project,
          taskCompleted: task.completed
        });
      }

      // 2. Extracted Comments / System Logs
      if (task.comments && Array.isArray(task.comments)) {
        task.comments.forEach((c) => {
          evts.push({
            id: c.id,
            type: c.isSystem ? "system" : "comment",
            taskId: task.id,
            taskTitle: task.title,
            userId: c.userId || task.ownerId || "Unknown",
            timestamp: c.timestamp,
            text: c.text,
            project: task.project,
            taskCompleted: task.completed
          });
        });
      }
    });

    return evts.sort((a, b) => b.timestamp - a.timestamp);
  }, [tasks, isEs]);

  // Group events similarly to tasks
  const visibleEvents = allEvents.slice(0, limit);
  const groupedEvents = visibleEvents.reduce(
    (groups, event) => {
      let dateKey = isEs ? "Registro Antiguo" : "Older Records";
      if (event.timestamp > 0) {
        const dateObj = new Date(event.timestamp);
        const today = new Date();
        const startOfToday = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
        ).getTime();
        const startOfYesterday = startOfToday - 86400000;

        if (event.timestamp >= startOfToday) {
          dateKey = isEs ? "Hoy" : "Today";
        } else if (event.timestamp >= startOfYesterday && event.timestamp < startOfToday) {
          dateKey = isEs ? "Ayer" : "Yesterday";
        } else {
          dateKey = dateObj.toLocaleDateString(isEs ? "es-MX" : "en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
          });
        }
      }
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(event);
      return groups;
    },
    {} as Record<string, typeof visibleEvents>,
  );

  const visibleTasks = completedTasks.slice(0, limit);
  const groupedTasks = visibleTasks.reduce(
    (groups, task) => {
      const ts = task.completedAt?.seconds || task.createdAt?.seconds || 0;
      let dateKey = isEs ? "Registro Antiguo" : "Older Records";
      if (ts > 0) {
        const dateObj = new Date(ts * 1000);
        const today = new Date();
        const startOfToday = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate(),
        ).getTime();
        const startOfYesterday = startOfToday - 86400000;
        const taskTime = dateObj.getTime();

        if (taskTime >= startOfToday) {
          dateKey = isEs ? "Hoy" : "Today";
        } else if (taskTime >= startOfYesterday && taskTime < startOfToday) {
          dateKey = isEs ? "Ayer" : "Yesterday";
        } else {
          dateKey = dateObj.toLocaleDateString(isEs ? "es-MX" : "en-US", {
            weekday: "long",
            day: "numeric",
            month: "long",
          });
        }
      }
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(task);
      return groups;
    },
    {} as Record<string, typeof completedTasks>,
  );

  const handleUncomplete = (id: string) => {
    toggleTaskInFirestore(id, false);
  };

  const getUserName = (uid: string) => {
    if (uid === firebaseUser?.uid) return isEs ? "Tú" : "You";
    const profile = teamMembersCache[uid];
    if (profile) return profile.displayName?.split(" ")[0] || profile.email?.split("@")[0] || "User";
    return isEs ? "Alguien" : "Someone";
  };

  return (
    <div className="flex flex-col gap-1 fade-in-up pb-20 relative">
      <FeatureIntroModal
        featureId="logbook"
        slides={[
          {
            icon: "inventory_2",
            title: isEs ? "Tu Bitácora de Éxito" : "Your Success Logbook",
            description: isEs
              ? "Todo tu progreso se archiva aquí para la posteridad. Un vistazo a tus logros diarios."
              : "All your progress is archived here for posterity. A glance at your daily achievements.",
            color: "from-emerald-400 to-teal-500",
          },
        ]}
      />
      <header className="flex items-center gap-4 mb-10 w-full flex-wrap pt-2">
        <h1 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">
          {t("logbook")}
        </h1>
        <div className="flex items-center gap-2 bg-cyan-500/10 text-cyan-400 px-4 py-1.5 rounded-full border border-cyan-500/20 font-semibold shadow-[0_0_24px_rgba(6,182,212,0.15)] text-sm">
          <span className="material-symbols-outlined text-[18px]">
            inventory_2
          </span>
          {completedTasks.length} {t("completed")}
        </div>
      </header>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="glass-card p-5 rounded-2xl flex items-center gap-4 cursor-default">
          <div className="bg-primary/10 p-3 rounded-xl text-primary">
            <span className="material-symbols-outlined text-[24px]">
              trending_up
            </span>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider mb-0.5">
              {isEs ? "Día Más Productivo" : "Most Productive Day"}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white">
              {todayDayName}
            </p>
          </div>
        </div>
        <div className="glass-card p-5 rounded-2xl flex items-center gap-4 cursor-default">
          <div className="bg-emerald-500/10 p-3 rounded-xl text-emerald-400">
            <span className="material-symbols-outlined text-[24px]">
              check_circle
            </span>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider mb-0.5">
              {t("completed")}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white">
              {completedTasks.length}
            </p>
          </div>
        </div>
        <div className="glass-card p-5 rounded-2xl flex items-center gap-4 cursor-default">
          <div className="bg-amber-500/10 p-3 rounded-xl text-amber-400">
            <span className="material-symbols-outlined text-[24px]">
              pending_actions
            </span>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wider mb-0.5">
              {isEs ? "Pendientes" : "Pending"}
            </p>
            <p className="text-lg font-bold text-slate-900 dark:text-white">
              {activeTasks.length}
            </p>
          </div>
        </div>
      </div>

      <div className="flex bg-slate-200 dark:bg-black/20 p-1 rounded-xl mb-10 w-full sm:w-auto self-start">
        <button
          onClick={() => setActiveTab("completed")}
          className={`flex-1 sm:flex-none px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === "completed" ? "bg-white dark:bg-slate-800 text-primary shadow-sm" : "text-slate-500 hover:text-slate-800 dark:hover:text-white"}`}
        >
          {isEs ? "Tareas Completadas" : "Completed Tasks"}
        </button>
        <button
          onClick={() => setActiveTab("activity")}
          className={`flex-1 sm:flex-none px-6 py-2.5 rounded-lg text-sm font-semibold transition-all ${activeTab === "activity" ? "bg-white dark:bg-slate-800 text-emerald-500 shadow-sm" : "text-slate-500 hover:text-slate-800 dark:hover:text-white"}`}
        >
          {isEs ? "Registro de Actividad" : "Activity Log"}
        </button>
      </div>

      {activeTab === "completed" && (
        <div className="flex flex-col gap-8">
          {Object.keys(groupedTasks).map((dateKey) => (
            <section key={dateKey}>
              <div className="flex items-center gap-4 mb-6 opacity-60">
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400 capitalize">
                  {dateKey}
                </span>
                <div className="h-px bg-slate-700/50 flex-1"></div>
              </div>

              <div className="flex flex-col gap-3">
                {groupedTasks[dateKey].map((task) => (
                  <div
                    key={task.id}
                    className="glass-panel flex items-center justify-between rounded-xl px-4 py-3 bg-slate-50/50 dark:bg-white/5 opacity-70 hover:opacity-100 transition-all group"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <button
                        onClick={() => handleUncomplete(task.id)}
                        className="flex h-5 w-5 items-center justify-center rounded-sm border-2 border-primary bg-primary text-white hover:bg-primary/80 transition-colors shrink-0"
                        title={isEs ? "Desmarcar" : "Uncomplete"}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          check
                        </span>
                      </button>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm font-medium text-slate-500 dark:text-slate-400 line-through truncate block">
                          {task.title}
                        </span>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-slate-400 bg-white/5 px-2 py-0.5 rounded-md border border-white/5 truncate max-w-[120px]">
                            {task.project || t("general")}
                          </span>
                          {task.completedInFocus && (
                            <span className="text-[10px] text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded-md border border-amber-500/20 flex items-center gap-1 shrink-0">
                              <span className="material-symbols-outlined text-[10px]">
                                center_focus_strong
                              </span>
                              {isEs ? "Enfoque" : "Focus"}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (confirm(isEs ? "¿Eliminar esta tarea?" : "Delete this task?")) {
                          if (task.seriesId) {
                            const deleteSeries = confirm(isEs ? "¿Deseas eliminar también TODA la serie recurrente?" : "Do you want to delete the ENTIRE recurring series too?");
                            deleteTaskFromFirestore(task.id, deleteSeries, task.seriesId);
                          } else {
                            deleteTaskFromFirestore(task.id);
                          }
                        }
                      }}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition-all p-1.5 rounded-md hover:bg-red-500/10 shrink-0"
                      title={isEs ? "Eliminar" : "Delete"}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        delete
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {completedTasks.length === 0 && (
            <div className="text-center py-10 glass-card rounded-2xl border-dashed border-white/10">
              <span className="material-symbols-outlined text-4xl text-slate-600 mb-2">
                inbox
              </span>
              <p className="text-slate-500 italic">
                {isEs
                  ? "Aún no hay tareas completadas."
                  : "No tasks completed yet."}
              </p>
            </div>
          )}

          {completedTasks.length > limit && (
            <button
              onClick={() => setLimit((l) => l + 30)}
              className="mx-auto mt-2 px-6 py-2 glass-card rounded-full text-sm font-semibold text-primary hover:bg-primary/10 transition-colors border-primary/20"
            >
              {isEs ? "Cargar más" : "Load more"}
            </button>
          )}
        </div>
      )}

      {/* Audit Trail Context Tab */}
      {activeTab === "activity" && (
        <div className="flex flex-col gap-8 fade-in">
          {Object.keys(groupedEvents).map((dateKey) => (
            <section key={dateKey}>
              <div className="flex items-center gap-4 mb-6 opacity-60">
                <span className="text-sm font-semibold text-slate-500 dark:text-slate-400 capitalize">
                  {dateKey}
                </span>
                <div className="h-px bg-slate-700/50 flex-1"></div>
              </div>

              <div className="flex flex-col gap-4 relative">
                {/* Vertical Timeline Guide */}
                <div className="absolute top-4 bottom-4 left-6 w-px bg-slate-200 dark:bg-white/10 hidden sm:block"></div>

                {groupedEvents[dateKey].map((evt) => (
                  <div key={evt.id} className="flex items-start gap-4 z-10">
                    {/* Timestamp for desktop */}
                    <div className="hidden sm:block w-16 text-[11px] font-bold text-slate-400 text-right shrink-0 mt-3 pt-0.5">
                      {new Date(evt.timestamp).toLocaleTimeString(isEs ? "es-MX" : "en-US", { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    {/* Event Node */}
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 mt-1 shadow-md bg-white dark:bg-slate-900 ${evt.type === 'creation' ? "border-primary text-primary" :
                      evt.type === 'comment' ? "border-blue-400 text-blue-400" :
                        "border-emerald-400 text-emerald-400"
                      }`}>
                      <span className="material-symbols-outlined text-[16px]">
                        {evt.type === 'creation' ? "add" : evt.type === 'comment' ? "chat_bubble" : "auto_fix_high"}
                      </span>
                    </div>

                    {/* Content Card */}
                    <div className="glass-panel flex-1 rounded-2xl p-4 shadow-sm relative hover:bg-white/80 dark:hover:bg-white/5 transition-colors">
                      <div className="flex justify-between items-start gap-2 mb-1">
                        <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-snug">
                          <span className="font-bold text-slate-800 dark:text-white mr-1.5">
                            {getUserName(evt.userId)}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {evt.text}
                          </span>
                        </p>
                        {/* Mobile Time */}
                        <span className="sm:hidden text-[10px] font-bold text-slate-400 shrink-0">
                          {new Date(evt.timestamp).toLocaleTimeString(isEs ? "es-MX" : "en-US", { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      {/* Context Block (Task Card inside Event) */}
                      <div className={`mt-3 pl-3 py-1 border-l-2 ${evt.taskCompleted ? "border-slate-300 dark:border-slate-600" : "border-primary/50"} flex items-center gap-2`}>
                        <div className="flex-1 truncate">
                          <p className={`text-sm font-semibold truncate ${evt.taskCompleted ? "text-slate-400 line-through" : "text-slate-700 dark:text-slate-200"}`}>
                            {evt.taskTitle}
                          </p>
                          {evt.project && (
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                              {evt.project}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}

          {allEvents.length === 0 && (
            <div className="text-center py-10 glass-card rounded-2xl border-dashed border-white/10">
              <span className="material-symbols-outlined text-4xl text-slate-600 mb-2">
                history
              </span>
              <p className="text-slate-500 italic">
                {isEs
                  ? "Aún no hay actividad registrada."
                  : "No activity recorded yet."}
              </p>
            </div>
          )}

          {allEvents.length > limit && (
            <button
              onClick={() => setLimit((l) => l + 30)}
              className="mx-auto mt-2 px-6 py-2 glass-card rounded-full text-sm font-semibold text-primary hover:bg-primary/10 transition-colors border-primary/20"
            >
              {isEs ? "Cargar más antigua" : "Load older"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
