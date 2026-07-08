import { useStore } from "../store/useStore";
import { useTranslation } from "../useTranslation";
import {
  toggleTaskInFirestore,
  deleteTaskFromFirestore,
} from "../services/firestoreService";
import { FeatureIntroModal } from "../components/FeatureIntroModal";

export function MyDay() {
  const allTasks = useStore((state) => state.tasks);
  const firebaseUser = useStore((state) => state.firebaseUser);

  // Filter to only show tasks this user is responsible for
  const tasks = allTasks.filter((t) => {
    if (t.assignedTo) return Array.isArray(t.assignedTo) ? t.assignedTo.includes(firebaseUser?.uid as string) : t.assignedTo === firebaseUser?.uid;
    return t.ownerId === firebaseUser?.uid;
  });

  const language = useStore((state) => state.language);
  const setEditingTask = useStore((state) => state.setEditingTask);
  const setAddModalOpen = useStore((state) => state.setAddModalOpen);
  const { t } = useTranslation();

  const toggleTask = (id: string) => {
    const task = tasks.find((t) => t.id === id);
    if (task) toggleTaskInFirestore(id, !task.completed);
  };

  const activeTasks = tasks.filter((t) => !t.completed);

  const priorityWeight = { high: 3, med: 2, low: 1 };
  const sortedActive = [...activeTasks].sort((a, b) => {
    const wA =
      priorityWeight[(a.priority || "low") as keyof typeof priorityWeight] || 1;
    const wB =
      priorityWeight[(b.priority || "low") as keyof typeof priorityWeight] || 1;
    return wB - wA;
  });

  const heroTask = sortedActive.length > 0 ? sortedActive[0] : null;

  const remainingTasks = activeTasks.filter((t) => t.id !== heroTask?.id);
  const completedTasks = tasks.filter((t) => t.completed);

  const formatTime = (date?: string) =>
    date ? date.split(",")[1]?.trim() || date : "";

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return language === "es" ? "Buenos Días" : "Good Morning";
    if (hour < 19)
      return language === "es" ? "Buenas Tardes" : "Good Afternoon";
    return language === "es" ? "Buenas Noches" : "Good Evening";
  };

  return (
    <div className="flex flex-col gap-8 fade-in-up pb-20">
      <FeatureIntroModal
        featureId="myday"
        slides={[
          {
            icon: "sunny",
            title: language === "es" ? "Mi Día" : "My Day",
            description:
              language === "es"
                ? "El núcleo de FLOW. Todo lo que planeas hacer hoy vive aquí. Si no lo completas, regresará a su proyecto al final del día."
                : "The heart of FLOW. Everything you plan to do today lives here. Uncompleted tasks return to their projects at midnight.",
            color: "from-amber-400 to-orange-500",
          },
          {
            icon: "star",
            title:
              language === "es"
                ? "Prioriza lo Importante"
                : "Prioritize What Matters",
            description:
              language === "es"
                ? "Marca tareas como Alta Prioridad para que destaquen e ignora el ruido hasta que las termines."
                : "Mark tasks as High Priority to highlight them and ignore the noise until they are done.",
            color: "from-blue-500 to-primary",
          },
        ]}
      />
      {/* Header */}
      <header className="flex flex-col gap-1 pt-4">
        <h1 className="font-display text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
          {getGreeting()},{" "}
          {firebaseUser?.displayName?.split(" ")[0] ||
            firebaseUser?.email?.split("@")[0] ||
            "User"}
        </h1>
        <p className="text-lg text-slate-500 font-medium">
          {new Date().toLocaleDateString(
            language === "es" ? "es-MX" : "en-US",
            { weekday: "long", month: "long", day: "numeric" },
          )}{" "}
          •{" "}
          <span className="text-primary">
            {tasks.filter((t) => !t.completed).length} {t("tasks_remaining")}
          </span>
        </p>
      </header>

      {/* Hero: High Priority Focus */}
      {heroTask && (
        <section className="glass-panel group relative overflow-hidden rounded-3xl p-6 shadow-glass transition-all hover:shadow-lg dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.37)]">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gradient-to-br from-primary/10 to-purple-200/20 dark:from-primary/20 dark:to-purple-500/10 blur-2xl"></div>
          <div className="flex flex-col md:flex-row gap-6 items-start md:items-center justify-between relative z-10">
            <div className="flex flex-col gap-3 flex-1">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${heroTask.priority === "high"
                    ? "bg-rose-100 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400"
                    : heroTask.priority === "med"
                      ? "bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400"
                      : "bg-cyan-100 dark:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400"
                    }`}
                >
                  {heroTask.priority === "high"
                    ? t("high_priority")
                    : heroTask.priority === "med"
                      ? t("modal_med_priority")
                      : t("modal_low_priority")}
                </span>
                {heroTask.dueDate && (
                  <span className="text-xs text-slate-400 font-medium">
                    {t("due")}{" "}
                    {heroTask.dueDate === "Today"
                      ? t("today")
                      : heroTask.dueDate === "Tomorrow"
                        ? t("tomorrow")
                        : heroTask.dueDate === "Next Week"
                          ? t("next_week")
                          : heroTask.dueDate}
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-bold text-slate-800 dark:text-white">
                {heroTask.title}
              </h2>
              <p className="text-sm text-slate-500 leading-relaxed max-w-lg">
                {t("finalize_details")}
              </p>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs font-bold bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400 px-2 py-1 rounded-md">
                  {heroTask.project || t("general")}
                </span>
                {heroTask.estimatedTime && (
                  <span className="text-xs text-slate-400 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">
                      timer
                    </span>{" "}
                    {heroTask.estimatedTime}
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-col gap-3 items-end">
              <div className="h-24 w-32 rounded-xl bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 flex items-center justify-center border border-indigo-100/50 dark:border-white/5">
                <span className="material-symbols-outlined text-indigo-300 dark:text-indigo-500/50 text-4xl">
                  pie_chart
                </span>
              </div>
              <button
                onClick={() => toggleTask(heroTask.id)}
                className="flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-primary px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-slate-300/50 dark:shadow-primary/30 transition-all hover:-translate-y-0.5"
              >
                <span className="material-symbols-outlined text-[18px]">
                  check
                </span>
                {t("complete")}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Task Sections */}
      <div className="flex flex-col gap-6 w-full">
        {/* Active Tasks */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              {t("active_flow")}
            </h3>
          </div>

          {remainingTasks.map((task) => (
            <div
              key={task.id}
              className="glass-panel group flex items-center justify-between rounded-xl px-4 py-3 shadow-glass-sm transition-all hover:bg-white/80 dark:hover:bg-white/5 cursor-pointer"
            >
              <div
                className="flex items-center gap-4"
                onClick={() => setEditingTask(task)}
              >
                <input
                  type="checkbox"
                  checked={task.completed}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => {
                    e.stopPropagation();
                    toggleTask(task.id);
                  }}
                  className="size-5 rounded-md border-2 bg-transparent transition-all cursor-pointer border-slate-300 dark:border-slate-600 focus:ring-slate-400/30"
                />
                <div className="flex flex-col">
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                    {task.title}
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {task.project || t("general")}{" "}
                    {task.dueDate && `• ${formatTime(task.dueDate)}`}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100">
                {task.priority === "high" && (
                  <span className="h-2 w-2 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.6)]"></span>
                )}
                {task.priority === "med" && (
                  <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]"></span>
                )}
                {task.priority === "low" && (
                  <span className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.6)]"></span>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(language === "es" ? "¿Eliminar esta tarea?" : "Delete this task?")) {
                      if (task.seriesId) {
                        const deleteSeries = confirm(language === "es" ? "¿Deseas eliminar también TODA la serie recurrente?" : "Do you want to delete the ENTIRE recurring series too?");
                        deleteTaskFromFirestore(task.id, deleteSeries, task.seriesId);
                      } else {
                        deleteTaskFromFirestore(task.id);
                      }
                    }
                  }}
                  className="text-slate-400 hover:text-red-500 transition-colors p-1 rounded hover:bg-red-500/10"
                >
                  <span className="material-symbols-outlined text-[16px]">
                    delete
                  </span>
                </button>
              </div>
            </div>
          ))}
          {remainingTasks.length === 0 && (
            <div className="flex flex-col items-center justify-center p-12 mt-4 glass-panel rounded-3xl border border-primary/20 dark:border-primary/10 shadow-[0_10px_40px_rgba(19,91,236,0.05)] text-center relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-b from-primary/10 dark:from-primary/5 to-transparent opacity-50 pointer-events-none"></div>

              <div className="bg-gradient-to-tr from-primary to-purple-400 aspect-square rounded-full size-20 flex items-center justify-center shadow-glow mb-6 relative z-10 group-hover:scale-110 transition-transform duration-500">
                <span className="material-symbols-outlined text-white text-[36px]">
                  task_alt
                </span>
              </div>

              <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-2 relative z-10">
                {language === "es"
                  ? "¡Tu día está despejado!"
                  : "Your day is clear!"}
              </h3>

              <p className="text-sm text-slate-600 dark:text-slate-400 max-w-sm mb-8 relative z-10 leading-relaxed">
                {language === "es"
                  ? "No tienes tareas activas en este momento. Es un buen momento para añadir nuevos objetivos o tomarte un merecido descanso."
                  : "You have no active tasks currently. It is a great time to plan what is next or take a well-deserved break."}
              </p>

              <button
                onClick={() => setAddModalOpen(true)}
                className="relative z-10 bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:bg-primary dark:hover:bg-primary dark:hover:text-white hover:-translate-y-1 font-bold py-3 px-6 rounded-xl shadow-lg transition-all flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[20px]">
                  add_circle
                </span>
                {language === "es" ? "Comenzar un Flujo" : "Start a Flow"}
              </button>
            </div>
          )}
        </div>

        {/* Completed Tasks */}
        {completedTasks.length > 0 && (
          <div className="flex flex-col gap-3 mt-4">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                {t("completed_tasks")}
              </h3>
            </div>
            {completedTasks.map((task) => (
              <div
                key={task.id}
                onClick={() => toggleTask(task.id)}
                className="glass-panel flex items-center justify-between rounded-xl px-4 py-3 bg-slate-50/50 dark:bg-white/5 opacity-60 transition-all cursor-pointer hover:opacity-100"
              >
                <div className="flex items-center gap-4">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => {
                      e.stopPropagation();
                      toggleTask(task.id);
                    }}
                    className="size-5 rounded-md border-2 bg-transparent transition-all cursor-pointer border-primary text-primary focus:ring-primary/30"
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-slate-500 dark:text-slate-400 line-through">
                      {task.title}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {task.project || t("general")}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.4)]"></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
