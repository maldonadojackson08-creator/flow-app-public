import { useState, useRef, useEffect } from "react";
import { useStore } from "../store/useStore";
import { useTranslation } from "../useTranslation";

export function AnalyticsPanel() {
  const { t } = useTranslation();
  const allTasks = useStore((state) => state.tasks);
  const firebaseUser = useStore((state) => state.firebaseUser);

  // Filter to only show tasks this user is responsible for
  const tasks = allTasks.filter((t) => {
    if (t.assignedTo) return Array.isArray(t.assignedTo) ? t.assignedTo.includes(firebaseUser?.uid as string) : t.assignedTo === firebaseUser?.uid;
    return t.ownerId === firebaseUser?.uid;
  });

  const language = useStore((state) => state.language);
  const isEs = language === "es";
  const completedTasks = tasks.filter((t) => t.completed).length;
  const totalTasks = tasks.length;
  const pendingTasks = totalTasks - completedTasks;
  const highPriority = tasks.filter(
    (t) => t.priority === "high" && !t.completed,
  ).length;
  const focusPercent =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showWidgetConfig, setShowWidgetConfig] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Widget visibility (persisted in localStorage)
  const [visibleWidgets, setVisibleWidgets] = useState<Record<string, boolean>>(
    () => {
      try {
        return JSON.parse(localStorage.getItem("flow_widgets") || "{}");
      } catch {
        return {};
      }
    },
  );
  const isWidgetVisible = (key: string) => visibleWidgets[key] !== false;
  const toggleWidget = (key: string) => {
    const updated = { ...visibleWidgets, [key]: !isWidgetVisible(key) };
    setVisibleWidgets(updated);
    localStorage.setItem("flow_widgets", JSON.stringify(updated));
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Export tasks to CSV
  const exportCSV = async () => {
    const headers = [
      "Title",
      "Completed",
      "Priority",
      "Project",
      "Due Date",
      "Estimated Time",
    ];
    const rows = tasks.map((t) => [
      `"${t.title.replace(/"/g, '""')}"`,
      t.completed ? "Yes" : "No",
      t.priority || "",
      t.project || "",
      t.dueDate || "",
      t.estimatedTime || "",
    ]);
    const csv =
      "\uFEFF" +
      [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const fileName = `flow_tasks_${new Date().toISOString().slice(0, 10)}.csv`;

    // Modern: File System Access API (guaranteed correct filename)
    if ("showSaveFilePicker" in window) {
      try {
        const handle = await (window as any).showSaveFilePicker({
          suggestedName: fileName,
          types: [
            { description: "CSV File", accept: { "text/csv": [".csv"] } },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(csv);
        await writable.close();
        setIsMenuOpen(false);
        return;
      } catch {
        /* user cancelled */
      }
    }

    // Fallback: blob download
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 5000);
    setIsMenuOpen(false);
  };

  // Refresh data (force Firestore re-sync by triggering a state update)
  const refreshData = () => {
    setRefreshing(true);
    setIsMenuOpen(false);
    // The data is already real-time from Firestore, just show feedback
    setTimeout(() => setRefreshing(false), 1500);
  };

  const widgetOptions = [
    { key: "focus", label: isEs ? "Enfoque Diario" : "Daily Focus" },
    { key: "productivity", label: isEs ? "Productividad" : "Productivity" },
    { key: "stats", label: isEs ? "Estadísticas" : "Stats" },
  ];

  return (
    <aside className="w-80 h-[100dvh] p-6 hidden xl:flex flex-col gap-6 relative z-20 shrink-0 glass-panel border-l-0 border-l-white/5 dark:border-white/5 overflow-y-auto transition-colors duration-300">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-slate-800 dark:text-white">
            {t("analytics")}
          </h2>
          {refreshing && (
            <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          )}
        </div>
        <div className="relative" ref={menuRef}>
          <button
            className={`text-slate-500 hover:text-primary dark:hover:text-white transition-colors p-1 rounded-md ${isMenuOpen ? "bg-slate-200 dark:bg-white/10 text-primary dark:text-white" : ""}`}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            <span className="material-symbols-outlined">more_vert</span>
          </button>
          {isMenuOpen && (
            <div className="absolute right-0 top-full mt-2 w-52 bg-white dark:bg-surface-dark border border-slate-200 dark:border-white/10 rounded-xl shadow-xl z-50 overflow-hidden fade-in-up origin-top-right">
              <ul className="flex flex-col p-1">
                <li>
                  <button
                    className="w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-primary dark:hover:text-white transition-colors rounded-lg flex items-center gap-2"
                    onClick={refreshData}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      refresh
                    </span>
                    {t("refresh_data")}
                  </button>
                </li>
                <li>
                  <button
                    className="w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-primary dark:hover:text-white transition-colors rounded-lg flex items-center gap-2"
                    onClick={() => {
                      setIsMenuOpen(false);
                      setShowWidgetConfig(!showWidgetConfig);
                    }}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      tune
                    </span>
                    {t("customize_widgets")}
                  </button>
                </li>
                <div className="h-px w-full bg-slate-200 dark:bg-white/10 my-1"></div>
                <li>
                  <button
                    className="w-full text-left px-4 py-2 text-sm text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors rounded-lg flex items-center gap-2"
                    onClick={exportCSV}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      download
                    </span>
                    {t("export_report")}
                  </button>
                </li>
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Widget Config Panel */}
      {showWidgetConfig && (
        <div className="glass-card rounded-2xl p-4 flex flex-col gap-3 border border-primary/20">
          <div className="flex justify-between items-center">
            <h3 className="text-sm font-bold text-white">
              {isEs ? "Configurar Widgets" : "Configure Widgets"}
            </h3>
            <button
              onClick={() => setShowWidgetConfig(false)}
              className="text-slate-400 hover:text-white transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">
                close
              </span>
            </button>
          </div>
          {widgetOptions.map((w) => (
            <label
              key={w.key}
              className="flex items-center justify-between py-1 cursor-pointer group"
            >
              <span className="text-sm text-slate-300 group-hover:text-white transition-colors">
                {w.label}
              </span>
              <div
                onClick={() => toggleWidget(w.key)}
                className={`w-10 h-6 rounded-full relative transition-colors ${isWidgetVisible(w.key) ? "bg-primary/30 border border-primary/40" : "bg-white/10 border border-white/10"}`}
              >
                <div
                  className={`absolute top-0.5 w-5 h-5 rounded-full shadow transition-all ${isWidgetVisible(w.key) ? "right-0.5 bg-primary" : "left-0.5 bg-slate-400"}`}
                ></div>
              </div>
            </label>
          ))}
        </div>
      )}

      {/* Daily Focus Widget */}
      {isWidgetVisible("focus") && (
        <div className="glass-card rounded-3xl p-6 relative flex flex-col items-center shrink-0">
          <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-4 self-start w-full flex justify-between">
            {t("daily_focus")}
            <span className="text-slate-800 dark:text-white font-bold">
              {focusPercent}%
            </span>
          </h3>
          <div className="relative size-40">
            <svg className="size-full rotate-[-90deg]" viewBox="0 0 36 36">
              <path
                className="text-slate-200 dark:text-slate-800 transition-colors"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeWidth="3"
              ></path>
              <path
                className="text-primary"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="currentColor"
                strokeDasharray={`${focusPercent}, 100`}
                strokeLinecap="round"
                strokeWidth="3"
              ></path>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-slate-800 dark:text-white tracking-tighter">
                {completedTasks}/{totalTasks}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                {t("completed")}
              </span>
            </div>
          </div>
          <p className="mt-4 text-xs text-center text-slate-500 leading-relaxed">
            {pendingTasks === 0
              ? isEs
                ? "¡Todo completado! 🎉"
                : "All done! 🎉"
              : highPriority > 0
                ? isEs
                  ? `${highPriority} tarea(s) urgente(s) pendiente(s)`
                  : `${highPriority} urgent task(s) pending`
                : isEs
                  ? `${pendingTasks} tarea(s) pendiente(s)`
                  : `${pendingTasks} task(s) pending`}
          </p>
        </div>
      )}

      {/* Weekly Productivity Widget */}
      {isWidgetVisible("productivity") &&
        (() => {
          const days = isEs
            ? ["D", "L", "M", "M", "J", "V", "S"]
            : ["S", "M", "T", "W", "T", "F", "S"];

          const last7Days = Array.from({ length: 7 }).map((_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - (6 - i));
            return {
              dateStr: d.toISOString().split("T")[0],
              label: days[d.getDay()],
            };
          });

          const weeklyStats = last7Days.map((day) => {
            return tasks.filter(
              (t) =>
                t.completed &&
                t.dueDateIso &&
                t.dueDateIso.startsWith(day.dateStr),
            ).length;
          });

          const maxWeekly = Math.max(5, ...weeklyStats);
          const weeklyHeights = weeklyStats.map((c) =>
            Math.round((c / maxWeekly) * 100),
          );

          return (
            <div className="glass-card rounded-3xl p-6">
              <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400 mb-4">
                {t("productivity")}
              </h3>
              <div className="flex items-end justify-between gap-2 h-24">
                {weeklyHeights.map((h, i) => {
                  const active = i === 6; // last day is always today
                  return (
                    <div
                      key={i}
                      className="flex flex-col items-center gap-2 group w-full h-full"
                    >
                      <div className="w-full bg-slate-200 dark:bg-slate-800/50 rounded-t-md h-full relative overflow-hidden dark:border dark:border-white/5 dark:border-b-0 transition-colors">
                        <div
                          className={`absolute bottom-0 w-full rounded-t-md transition-all duration-300 ${active ? "bg-primary dark:shadow-[0_0_15px_rgba(19,91,236,0.5)]" : "bg-slate-300 dark:bg-slate-600 group-hover:bg-primary/50 dark:group-hover:bg-primary/80"}`}
                          style={{ height: `${h}%` }}
                        ></div>
                      </div>
                      <span
                        className={`text-[10px] ${active ? "text-primary dark:text-white font-bold" : "text-slate-400 dark:text-slate-500 font-medium"}`}
                      >
                        {last7Days[i].label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}

      {/* Small Stats Row */}
      {isWidgetVisible("stats") && (
        <div className="grid grid-cols-2 gap-4">
          <div className="glass-card rounded-3xl p-4 flex flex-col justify-between h-32 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors cursor-pointer group">
            <div className="bg-emerald-500/10 w-8 h-8 rounded-full flex items-center justify-center">
              <span className="material-symbols-outlined text-emerald-500 text-[18px]">
                check_circle
              </span>
            </div>
            <div>
              <span className="text-2xl font-bold text-slate-800 dark:text-white block">
                {completedTasks}
              </span>
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                {t("completed")}
              </span>
            </div>
          </div>
          <div className="glass-card rounded-3xl p-4 flex flex-col justify-between h-32 hover:bg-slate-50 dark:hover:bg-white/5 transition-colors cursor-pointer group">
            <div className="bg-purple-500/10 w-8 h-8 rounded-full flex items-center justify-center">
              <span className="material-symbols-outlined text-purple-500 text-[18px]">
                add_circle
              </span>
            </div>
            <div>
              <span className="text-2xl font-bold text-slate-800 dark:text-white block">
                {totalTasks}
              </span>
              <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                {t("total")}
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="mt-auto pt-6 text-center">
        <p className="text-xs text-slate-600 italic">
          {isEs
            ? '"La simplicidad es la máxima sofisticación."'
            : '"Simplicity is the ultimate sophistication."'}
        </p>
      </div>
    </aside>
  );
}
