import { useState, useMemo, useRef, useEffect } from "react";
import { useStore } from "../store/useStore";
import { useTranslation } from "../useTranslation";
import { FeatureIntroModal } from "../components/FeatureIntroModal";
import { WeeklyDigestModal } from "../components/WeeklyDigestModal";
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis } from "recharts";

function parseMinutes(estimatedTime?: string): number {
  if (!estimatedTime) return 25;
  let total = 0;
  const hours = estimatedTime.match(/(\d+)\s*h/i);
  const mins = estimatedTime.match(/(\d+)\s*m/i);
  if (hours) total += parseInt(hours[1]) * 60;
  if (mins) total += parseInt(mins[1]);
  return total || 25;
}

export function Analytics() {
  const language = useStore((state) => state.language);
  const { t } = useTranslation();
  const isEs = language === "es";

  const allTasks = useStore((state) => state.tasks);
  const firebaseUser = useStore((state) => state.firebaseUser);

  const baseTasks = allTasks.filter((t) => {
    if (t.assignedTo) return Array.isArray(t.assignedTo) ? t.assignedTo.includes(firebaseUser?.uid as string) : t.assignedTo === firebaseUser?.uid;
    return t.ownerId === firebaseUser?.uid;
  });

  // Time Filter State
  type TimeFilter = "7d" | "30d" | "1y" | "all";
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("30d");
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        filterMenuRef.current &&
        !filterMenuRef.current.contains(event.target as Node)
      ) {
        setIsFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Weekly Digest Modal
  const [showWeeklyDigest, setShowWeeklyDigest] = useState(false);

  useEffect(() => {
    const checkWeeklyDigest = () => {
      const today = new Date();
      // On Monday (1) or Sunday (0) show the digest for the prior week
      if (today.getDay() === 1 || today.getDay() === 0) {
        const weekStr = `${today.getFullYear()}-W${Math.ceil((today.getDate() + 6 - today.getDay()) / 7)}`;
        const lastSeen = localStorage.getItem("flow_weekly_last_seen");
        if (lastSeen !== weekStr) {
          setShowWeeklyDigest(true);
          localStorage.setItem("flow_weekly_last_seen", weekStr);
        }
      }
    };
    checkWeeklyDigest();
  }, []);

  // Filter tasks based on selected timeframe
  const tasks = useMemo(() => {
    let cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);

    if (timeFilter === "7d") cutoff.setDate(cutoff.getDate() - 7);
    else if (timeFilter === "30d") cutoff.setDate(cutoff.getDate() - 30);
    else if (timeFilter === "1y") cutoff.setDate(cutoff.getDate() - 365);
    else cutoff.setFullYear(2000);

    return baseTasks.filter((t) => {
      if (timeFilter === "all") return true;
      if (!t.dueDateIso) return true; // Include non-dated tasks to prevent them from disappearing
      const tDate = new Date(t.dueDateIso);
      return tDate >= cutoff;
    });
  }, [baseTasks, timeFilter]);

  const completedTasks = tasks.filter((t) => t.completed);
  const totalMinutes = completedTasks.reduce(
    (acc, t) => acc + parseMinutes(t.estimatedTime),
    0,
  );
  const totalHours = Math.floor(totalMinutes / 60);
  const remMins = totalMinutes % 60;
  const completedCount = completedTasks.length;

  // Priorities
  const highCount = completedTasks.filter((t) => t.priority === "high").length;
  const medCount = completedTasks.filter((t) => t.priority === "med").length;
  const lowCount = completedTasks.filter((t) => t.priority === "low").length;
  const totalPriorities = highCount + medCount + lowCount || 1; // avoid / 0

  // Score based on tasks completed + high priority weighting
  const highPriorityCompleted = highCount;
  const maxScore =
    tasks.length + tasks.filter((t) => t.priority === "high").length;
  const currentScore = completedCount + highPriorityCompleted;
  const rawScore =
    maxScore > 0 ? Math.round((currentScore / maxScore) * 100) : 0;
  const score = Math.min(100, Math.max(0, rawScore));

  // Consistency score (using baseTasks for all-time view on Heatmap)
  const tasksWithDueDate = baseTasks.filter((t) => t.dueDateIso).length;
  const consistencyScore =
    baseTasks.length > 0
      ? Math.round((tasksWithDueDate / baseTasks.length) * 100)
      : 0;

  // Completion Rate
  const totalCreatedInPeriod = tasks.length;
  const completionRate =
    totalCreatedInPeriod > 0
      ? Math.round((completedCount / totalCreatedInPeriod) * 100)
      : 0;

  // Project Focus
  const projectStats = tasks.reduce(
    (acc, task) => {
      const proj = task.project || (isEs ? "Sin Proyecto" : "No Project");
      acc[proj] = (acc[proj] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const topProjects = Object.entries(projectStats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  const topProjectsTotal = topProjects.reduce((acc, p) => acc + p[1], 0) || 1;
  const colors = [
    { hex: "#135bec", bg: "bg-primary" },
    { hex: "#a855f7", bg: "bg-purple-500" },
    { hex: "#f59e0b", bg: "bg-amber-500" },
  ];

  // Heat map generator (All-time to avoid recalculating the 1y grid purely by filter)
  const activityMap: Record<string, number> = {};
  baseTasks.forEach((t) => {
    if (t.dueDateIso) {
      const dateStr = t.dueDateIso.split("T")[0];
      activityMap[dateStr] = (activityMap[dateStr] || 0) + 1;
    }
  });

  const maxActivity = Math.max(1, ...Object.values(activityMap));

  // Generate dates for the last 371 days (53 weeks * 7)
  const heatmapCells = Array.from({ length: 53 * 7 }).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (53 * 7 - 1 - i));
    const dateStr = d.toISOString().split("T")[0];
    const count = activityMap[dateStr] || 0;
    const normalized = count / maxActivity;

    let colorClass = "bg-slate-100 dark:bg-white/5";
    if (normalized > 0.8)
      colorClass = "bg-primary shadow-[0_0_8px_rgba(19,91,236,0.6)]";
    else if (normalized > 0.5) colorClass = "bg-primary/70";
    else if (normalized > 0.2) colorClass = "bg-primary/40";
    else if (count > 0) colorClass = "bg-primary/20";

    return {
      colorClass,
      date: dateStr,
      count,
    };
  });

  // Trend Data Chart
  const trendData = useMemo(() => {
    const dataMap: Record<
      string,
      { dateStr: string; completed: number; added: number }
    > = {};
    const actualDays = timeFilter === "7d" ? 7 : 30; // Max 30 points to look clean

    for (let i = actualDays - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      dataMap[dateStr] = { dateStr, completed: 0, added: 0 };
    }

    tasks.forEach((t) => {
      if (t.dueDateIso) {
        const dateStr = t.dueDateIso.split("T")[0];
        if (dataMap[dateStr]) {
          dataMap[dateStr].added += 1;
          if (t.completed) {
            dataMap[dateStr].completed += 1;
          }
        }
      }
    });

    return Object.values(dataMap).map((d) => {
      const dateObj = new Date(d.dateStr + "T12:00:00");
      const label = isEs
        ? `${dateObj.getDate()} ${["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"][dateObj.getMonth()]}`
        : `${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][dateObj.getMonth()]} ${dateObj.getDate()}`;
      return { ...d, label };
    });
  }, [tasks, timeFilter, isEs]);

  const getFilterLabel = () => {
    switch (timeFilter) {
      case "7d":
        return isEs ? "Últimos 7 Días" : "Last 7 Days";
      case "30d":
        return isEs ? "Últimos 30 Días" : "Last 30 Days";
      case "1y":
        return isEs ? "Último Año" : "Last Year";
      case "all":
        return isEs ? "Todo el tiempo" : "All Time";
    }
  };

  return (
    <div className="flex-1 w-full max-w-6xl mx-auto flex flex-col gap-8 fade-in-up pb-10">
      <FeatureIntroModal
        featureId="analytics"
        slides={[
          {
            icon: "monitoring",
            title: isEs ? "Bienvenido a Analytics" : "Welcome to Analytics",
            description: isEs
              ? "El centro de mando de tu productividad. Evalúa tus patrones, picos de eficiencia y carga de trabajo."
              : "The command center for your productivity. Evaluate your patterns, efficiency peaks, and workload.",
            color: "from-indigo-500 to-blue-500",
          },
          {
            icon: "auto_graph",
            title: isEs ? "Toma el Control" : "Take Control",
            description: isEs
              ? "Utiliza estas métricas semanales para identificar en qué momentos la carga te abruma y redistribuye inteligentemente."
              : "Use these weekly metrics to identify when the load overwhelms you and redistribute intelligently.",
            color: "from-emerald-400 to-teal-500",
          },
        ]}
      />
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-br from-white to-slate-400 tracking-tight">
            {t("analytics")}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-base font-normal">
            {isEs
              ? "Análisis profundo de tu productividad"
              : "Deep dive into your productivity metrics"}
          </p>
        </div>
        <div className="relative group" ref={filterMenuRef}>
          <button
            onClick={() => setIsFilterOpen(!isFilterOpen)}
            className="flex items-center gap-3 px-5 py-2.5 rounded-full glass-panel text-sm font-medium text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-100 dark:bg-white/5 transition-colors border border-white/10"
          >
            <span className="material-symbols-outlined text-[18px] text-slate-500 dark:text-slate-400">
              calendar_today
            </span>
            {getFilterLabel()}
            <span
              className="material-symbols-outlined text-[18px] text-slate-500 dark:text-slate-400 transition-transform"
              style={{
                transform: isFilterOpen ? "rotate(180deg)" : "rotate(0)",
              }}
            >
              expand_more
            </span>
          </button>
          <button
            onClick={() => setShowWeeklyDigest(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary/10 hover:bg-primary/20 text-primary text-sm font-bold transition-all border border-primary/20"
          >
            <span className="material-symbols-outlined text-[18px]">auto_awesome</span>
            {isEs ? "Resumen Semanal" : "Weekly Digest"}
          </button>

          {isFilterOpen && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-white dark:bg-surface-dark border border-slate-200 dark:border-white/10 rounded-xl shadow-xl z-50 overflow-hidden fade-in-up origin-top-right">
              <ul className="flex flex-col p-1">
                {(["7d", "30d", "1y", "all"] as TimeFilter[]).map((val) => (
                  <li key={val}>
                    <button
                      onClick={() => {
                        setTimeFilter(val);
                        setIsFilterOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors rounded-lg flex items-center justify-between ${timeFilter === val ? "text-primary bg-primary/10 font-bold" : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"}`}
                    >
                      {val === "7d"
                        ? isEs
                          ? "Últimos 7 Días"
                          : "Last 7 Days"
                        : val === "30d"
                          ? isEs
                            ? "Últimos 30 Días"
                            : "Last 30 Days"
                          : val === "1y"
                            ? isEs
                              ? "Último Año"
                              : "Last Year"
                            : isEs
                              ? "Todo el Tiempo"
                              : "All Time"}
                      {timeFilter === val && (
                        <span className="material-symbols-outlined text-[16px]">
                          check
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </header>

      {/* Top Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1 */}
        <div className="glass-card rounded-3xl p-6 relative overflow-hidden group hover:border-primary/30 transition-colors">
          <div className="absolute -right-6 -top-6 w-24 h-24 bg-primary/10 rounded-full blur-xl group-hover:bg-primary/20 transition-all"></div>
          <div className="flex flex-col gap-4 relative z-10">
            <div className="flex justify-between items-start">
              <div className="p-3 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/5 text-primary">
                <span className="material-symbols-outlined text-[28px]">
                  timer
                </span>
              </div>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mb-1">
                {isEs ? "Tiempo Total de Enfoque" : "Total Focus Time"}
              </p>
              <h3 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                {totalHours}h {remMins > 0 && `${remMins}m`}
              </h3>
            </div>
          </div>
        </div>

        {/* Card 2 */}
        <div className="glass-card rounded-3xl p-6 relative overflow-hidden group hover:border-purple-500/30 transition-colors">
          <div className="absolute -right-6 -top-6 w-24 h-24 bg-purple-500/10 rounded-full blur-xl group-hover:bg-purple-500/20 transition-all"></div>
          <div className="flex flex-col gap-4 relative z-10">
            <div className="flex justify-between items-start">
              <div className="p-3 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/5 text-purple-400">
                <span className="material-symbols-outlined text-[28px]">
                  check_circle
                </span>
              </div>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mb-1">
                {isEs ? "Tareas Completadas" : "Tasks Completed"}
              </p>
              <h3 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                {completedCount}
              </h3>
            </div>
          </div>
        </div>

        {/* Card 3 */}
        <div className="glass-card rounded-3xl p-6 relative overflow-hidden group hover:border-yellow-500/30 transition-colors">
          <div className="absolute -right-6 -top-6 w-24 h-24 bg-yellow-500/10 rounded-full blur-xl group-hover:bg-yellow-500/20 transition-all"></div>
          <div className="flex flex-col gap-4 relative z-10">
            <div className="flex justify-between items-start">
              <div className="p-3 rounded-2xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/5 text-yellow-400">
                <span className="material-symbols-outlined text-[28px] fill-1">
                  bolt
                </span>
              </div>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400 text-sm font-medium mb-1">
                {isEs ? "Puntuación" : "Score"}
              </p>
              <div className="flex items-center gap-3">
                <h3 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                  {score}
                  <span className="text-slate-500 text-lg font-normal">
                    /100
                  </span>
                </h3>
                {score > 80 && (
                  <span className="flex items-center gap-1 text-slate-500 dark:text-slate-400 text-xs font-medium bg-slate-100 dark:bg-white/5 px-2.5 py-1 rounded-full border border-white/10">
                    Top
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trends and Priorities Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trend Chart */}
        <div className="lg:col-span-2 glass-panel rounded-[2rem] p-8 border border-slate-200 dark:border-white/5 flex flex-col gap-4 overflow-hidden h-80">
          <div className="flex justify-between items-center mb-2">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              {isEs ? "Tendencia de Actividad" : "Activity Trend"}
            </h3>
            <div className="flex gap-3 text-xs font-semibold">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-primary shadow-[0_0_8px_rgba(19,91,236,0.6)]"></div>
                <span className="text-slate-500 dark:text-slate-400">
                  {isEs ? "Completadas" : "Completed"}
                </span>
              </div>
            </div>
          </div>
          <div className="flex-1 w-full min-h-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trendData}
                margin={{ top: 5, right: 5, bottom: 5, left: 5 }}
              >
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid rgba(255,255,255,0.1)",
                    background: "rgba(15, 23, 42, 0.8)",
                    color: "#fff",
                    backdropFilter: "blur(10px)",
                  }}
                  itemStyle={{ fontSize: "13px", fontWeight: "bold" }}
                  labelStyle={{
                    fontSize: "11px",
                    color: "#94a3b8",
                    marginBottom: "4px",
                  }}
                  cursor={{ stroke: "rgba(255,255,255,0.1)", strokeWidth: 2 }}
                />
                <XAxis dataKey="label" hide />
                <Line
                  type="monotone"
                  dataKey="completed"
                  name={isEs ? "Completadas" : "Completed"}
                  stroke="#135bec"
                  strokeWidth={4}
                  dot={false}
                  activeDot={{
                    r: 6,
                    fill: "#135bec",
                    stroke: "#fff",
                    strokeWidth: 2,
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Priority Distribution & Completion Rate */}
        <div className="glass-panel flex flex-col justify-between rounded-[2rem] p-6 lg:p-8 border border-slate-200 dark:border-white/5 min-h-[320px] h-auto">
          <div className="w-full flex flex-col gap-4">
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              {isEs ? "Balance y Prioridad" : "Balance & Priority"}
            </h3>

            <div className="w-full glass-card p-4 rounded-2xl bg-white/5 border border-white/5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                  {isEs ? "Tasa de Completitud" : "Completion Rate"}
                </span>
              </div>
              <div className="flex flex-col 2xl:flex-row xl:items-center 2xl:justify-between gap-3">
                <span className="text-4xl font-black text-slate-900 dark:text-white leading-none">
                  {completionRate}%
                </span>
                <div className="flex flex-col gap-1.5 w-full">
                  <span className="text-[10px] text-slate-500 bg-slate-100 dark:bg-white/5 px-2 py-1.5 rounded-md whitespace-nowrap flex justify-between items-center gap-2">
                    <span>{isEs ? "En Periodo" : "In Period"}:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-300">
                      {totalCreatedInPeriod}
                    </span>
                  </span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2 py-1.5 rounded-md whitespace-nowrap flex justify-between items-center gap-2">
                    <span>{isEs ? "Realizadas" : "Done"}:</span>
                    <span className="font-bold">{completedCount}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-2 w-full">
              <div className="flex justify-between text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-2">
                <span>{isEs ? "Distribución" : "Distribution"}</span>
              </div>
              <div className="h-6 w-full rounded-full overflow-hidden flex bg-slate-100 dark:bg-white/5">
                {completedCount === 0 ? (
                  <div
                    className="h-full w-full bg-slate-200 dark:bg-slate-700/50"
                    title={isEs ? "Sin datos" : "No data"}
                  ></div>
                ) : (
                  <>
                    <div
                      style={{
                        width: `${(highCount / totalPriorities) * 100}%`,
                      }}
                      className="h-full bg-amber-500 transition-all hover:bg-amber-400 hover:brightness-110"
                      title="Alta/High"
                    ></div>
                    <div
                      style={{
                        width: `${(medCount / totalPriorities) * 100}%`,
                      }}
                      className="h-full bg-primary transition-all hover:bg-blue-400 hover:brightness-110"
                      title="Media/Med"
                    ></div>
                    <div
                      style={{
                        width: `${(lowCount / totalPriorities) * 100}%`,
                      }}
                      className="h-full bg-emerald-500 transition-all hover:bg-emerald-400 hover:brightness-110"
                      title="Baja/Low"
                    ></div>
                  </>
                )}
              </div>
              <div className="flex flex-col gap-2 mt-4 text-[11px] font-semibold w-full">
                <div className="flex justify-between items-center w-full">
                  <div className="flex gap-1.5 items-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-[0_0_5px_#f59e0b]"></div>
                    <span className="text-slate-600 dark:text-slate-400">
                      {isEs ? "Alta" : "High"}
                    </span>
                  </div>
                  <span className="text-slate-600 dark:text-slate-400">
                    {completedCount === 0
                      ? 0
                      : Math.round((highCount / totalPriorities) * 100)}
                    %
                  </span>
                </div>
                <div className="flex justify-between items-center w-full">
                  <div className="flex gap-1.5 items-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-primary shadow-[0_0_5px_#135bec]"></div>
                    <span className="text-slate-600 dark:text-slate-400">
                      {isEs ? "Media" : "Med"}
                    </span>
                  </div>
                  <span className="text-slate-600 dark:text-slate-400">
                    {completedCount === 0
                      ? 0
                      : Math.round((medCount / totalPriorities) * 100)}
                    %
                  </span>
                </div>
                <div className="flex justify-between items-center w-full">
                  <div className="flex gap-1.5 items-center">
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_5px_#10b981]"></div>
                    <span className="text-slate-600 dark:text-slate-400">
                      {isEs ? "Baja" : "Low"}
                    </span>
                  </div>
                  <span className="text-slate-600 dark:text-slate-400">
                    {completedCount === 0
                      ? 0
                      : Math.round((lowCount / totalPriorities) * 100)}
                    %
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Charts Grid (Heatmap & Circular) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Heatmap */}
        <div className="lg:col-span-2 glass-panel rounded-[2rem] p-8 border border-slate-200 dark:border-white/5 flex flex-col gap-6 overflow-hidden">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-1">
                {isEs
                  ? "Mapa de Actividad (Todo el tiempo)"
                  : "Activity Heatmap (All time)"}
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-500 dark:text-slate-400">
                  {isEs ? "Consistencia Total:" : "Total Consistency Score:"}
                </span>
                <span className="text-sm font-bold text-primary">
                  {consistencyScore}%
                </span>
              </div>
            </div>
            <div className="flex gap-2 text-xs font-medium text-slate-500">
              <span className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full bg-slate-100 dark:bg-white/5"></div>{" "}
                {isEs ? "Menos" : "Less"}
              </span>
              <span className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full bg-primary shadow-[0_0_5px_#135bec]"></div>{" "}
                {isEs ? "Más" : "More"}
              </span>
            </div>
          </div>

          <div className="w-full overflow-x-auto pb-2 overflow-y-hidden">
            <div className="min-w-[700px] flex flex-col gap-3">
              <div className="flex justify-between text-[10px] text-slate-500 px-1 font-bold uppercase tracking-wider">
                {(isEs
                  ? [
                    "Ene",
                    "Feb",
                    "Mar",
                    "Abr",
                    "May",
                    "Jun",
                    "Jul",
                    "Ago",
                    "Sep",
                    "Oct",
                    "Nov",
                    "Dic",
                  ]
                  : [
                    "Jan",
                    "Feb",
                    "Mar",
                    "Apr",
                    "May",
                    "Jun",
                    "Jul",
                    "Aug",
                    "Sep",
                    "Oct",
                    "Nov",
                    "Dec",
                  ]
                ).map((m, i) => (
                  <span key={i} className="flex-1 text-center">
                    {m}
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <div className="flex flex-col justify-between text-[10px] text-slate-500 font-bold uppercase tracking-wider py-1 shrink-0 h-[100px]">
                  {(isEs
                    ? ["Lun", "Mié", "Vie", "Dom"]
                    : ["Mon", "Wed", "Fri", "Sun"]
                  ).map((d, i) => (
                    <span key={i}>{d}</span>
                  ))}
                </div>
                <div className="grid grid-rows-7 grid-flow-col gap-1 flex-1 h-[100px]">
                  {heatmapCells.map((cell, i) => (
                    <div
                      key={i}
                      className={`w-3 h-3 rounded-sm ${cell.colorClass} hover:scale-125 hover:border hover:border-white transition-all duration-200 cursor-pointer`}
                      title={`${cell.date}: ${cell.count} ${isEs ? "tareas" : "tasks"}`}
                    ></div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Radial Charts */}
        <div className="glass-panel rounded-[2rem] p-8 border border-slate-200 dark:border-white/5 flex flex-col gap-6 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 blur-[50px] pointer-events-none"></div>
          <h3 className="text-xl font-bold text-slate-900 dark:text-white">
            {isEs ? "Top Proyectos" : "Top Projects"}
          </h3>

          {topProjects.length > 0 ? (
            <div className="flex flex-col items-center justify-center flex-1 gap-6">
              <div className="relative w-48 h-48 flex items-center justify-center">
                <svg
                  className="w-full h-full transform -rotate-90"
                  viewBox="0 0 100 100"
                >
                  {topProjects.map((p, i) => {
                    const radius = 40 - i * 12;
                    const circ = 2 * Math.PI * radius;
                    const pct = p[1] / topProjectsTotal;
                    const dasharray = circ;
                    const dashoffset = circ - pct * circ;
                    return (
                      <g key={i}>
                        <circle
                          cx="50"
                          cy="50"
                          fill="none"
                          r={radius}
                          stroke="rgba(255,255,255,0.05)"
                          strokeWidth="8"
                        ></circle>
                        <circle
                          cx="50"
                          cy="50"
                          fill="none"
                          r={radius}
                          stroke={colors[i].hex}
                          strokeDasharray={dasharray}
                          strokeDashoffset={dashoffset}
                          strokeLinecap="round"
                          strokeWidth="8"
                          style={{
                            transition: "stroke-dashoffset 1s ease-in-out",
                            filter: `drop-shadow(0 0 4px ${colors[i].hex}80)`,
                          }}
                        ></circle>
                      </g>
                    );
                  })}
                </svg>
                {topProjects[0] && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-black text-slate-900 dark:text-white">
                      {Math.round((topProjects[0][1] / tasks.length) * 100)}%
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-bold">
                      Top
                    </span>
                  </div>
                )}
              </div>

              <div className="w-full flex flex-col gap-3">
                {topProjects.map((p, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-sm group cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-100 dark:bg-white/5 p-2 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-3 truncate">
                      <div
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${colors[i].bg}`}
                        style={{ boxShadow: `0 0 5px ${colors[i].hex}` }}
                      ></div>
                      <span
                        className="text-slate-600 dark:text-slate-300 font-medium truncate"
                        title={p[0]}
                      >
                        {p[0]}
                      </span>
                    </div>
                    <span className="text-slate-900 dark:text-white font-bold ml-2">
                      {p[1]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
              {isEs ? "No hay suficientes datos" : "Not enough data"}
            </div>
          )}
        </div>
      </div>

      {showWeeklyDigest && (
        <WeeklyDigestModal onClose={() => setShowWeeklyDigest(false)} />
      )}
    </div>
  );
}
