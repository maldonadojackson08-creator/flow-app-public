import { useState, useMemo } from "react";
import {
    format,
    startOfMonth,
    endOfMonth,
    startOfWeek,
    endOfWeek,
    eachDayOfInterval,
    isSameMonth,
    isToday,
    addMonths,
} from "date-fns";
import { es } from "date-fns/locale";
import { useStore } from "../store/useStore";
import { updateTaskInFirestore } from "../services/firestoreService";

export function CalendarView() {
    const language = useStore((s) => s.language);
    const setEditingTask = useStore((s) => s.setEditingTask);
    const setAddModalOpen = useStore((s) => s.setAddModalOpen);
    const teamMembersCache = useStore((s) => s.teamMembersCache);
    const firebaseUser = useStore((s) => s.firebaseUser);
    const tasks = useStore((s) => s.tasks);
    const isEs = language === "es";
    const locale = isEs ? es : undefined;

    const [currentMonth, setCurrentMonth] = useState(new Date());
    const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

    const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
    const prevMonth = () => setCurrentMonth(addMonths(currentMonth, -1));
    const goToday = () => setCurrentMonth(new Date());

    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(currentMonth);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const days = useMemo(
        () => eachDayOfInterval({ start: calStart, end: calEnd }),
        [currentMonth],
    );

    const handleDrop = async (e: React.DragEvent, day: Date) => {
        e.preventDefault();
        if (!draggedTaskId) return;
        const dateStr = format(day, "yyyy-MM-dd");
        await updateTaskInFirestore(draggedTaskId, {
            dueDateIso: dateStr,
            dueDate: "Selected",
        });
        setDraggedTaskId(null);
    };

    // Normalize tasks that have dueDate but no dueDateIso
    const normalizedTasks = useMemo(
        () =>
            tasks
                .map((t) => {
                    if (!t.dueDateIso && !t.completed) {
                        if (t.dueDate === "Today" || t.dueDate === "Hoy") {
                            return { ...t, dueDateIso: format(new Date(), "yyyy-MM-dd") };
                        } else if (t.dueDate === "Tomorrow" || t.dueDate === "Mañana") {
                            const d = new Date();
                            d.setDate(d.getDate() + 1);
                            return { ...t, dueDateIso: format(d, "yyyy-MM-dd") };
                        } else if (t.createdAt) {
                            try {
                                let d = new Date();
                                if (typeof t.createdAt === "number") {
                                    d = new Date(t.createdAt);
                                } else if ((t.createdAt as any).seconds) {
                                    d = new Date((t.createdAt as any).seconds * 1000);
                                } else {
                                    d = new Date(t.createdAt as any);
                                }
                                if (!isNaN(d.getTime())) {
                                    return { ...t, dueDateIso: format(d, "yyyy-MM-dd") };
                                }
                            } catch {
                                /* ignore */
                            }
                        }
                    }
                    return t;
                })
                .filter((t) => !t.completed && t.dueDateIso),
        [tasks],
    );

    const getAssigneeName = (assignedTo: any) => {
        if (!assignedTo) return null;
        const uid = Array.isArray(assignedTo) ? assignedTo[0] : assignedTo;
        const member = teamMembersCache[uid];
        if (!member) return null;
        if (uid === firebaseUser?.uid) return isEs ? "Tú" : "You";
        return (member.displayName || member.email || "User").split(" ")[0];
    };

    return (
        <div className="flex flex-col h-full bg-slate-50/50 dark:bg-transparent fade-in">
            {/* Header */}
            <header className="pt-safe px-6 pb-4 pt-6 shrink-0 z-20 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between border-b border-slate-200 dark:border-white/5 bg-white/50 dark:bg-transparent backdrop-blur-md">
                <div>
                    <h1 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-3">
                        <div className="bg-indigo-500/20 p-2 rounded-xl text-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
                            <span className="material-symbols-outlined block text-[24px]">
                                calendar_month
                            </span>
                        </div>
                        {format(currentMonth, "MMMM yyyy", { locale }).replace(
                            /^\w/,
                            (c) => c.toUpperCase(),
                        )}
                    </h1>
                    <p className="text-sm text-slate-500 font-medium ml-[52px]">
                        {isEs ? "Planifica tu tiempo" : "Plan your time"}
                    </p>
                </div>
                <div className="flex items-center gap-2 bg-slate-100 dark:bg-white/5 p-1 rounded-xl shrink-0">
                    <button
                        onClick={prevMonth}
                        className="p-2 hover:bg-white dark:hover:bg-white/10 rounded-lg text-slate-500 transition-all font-bold shadow-sm"
                    >
                        <span className="material-symbols-outlined text-[20px] block">
                            chevron_left
                        </span>
                    </button>
                    <button
                        onClick={goToday}
                        className="px-4 py-1.5 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 rounded-lg transition-all"
                    >
                        {isEs ? "Hoy" : "Today"}
                    </button>
                    <button
                        onClick={nextMonth}
                        className="p-2 hover:bg-white dark:hover:bg-white/10 rounded-lg text-slate-500 transition-all font-bold shadow-sm"
                    >
                        <span className="material-symbols-outlined text-[20px] block">
                            chevron_right
                        </span>
                    </button>
                </div>
            </header>

            {/* Calendar Grid */}
            <div className="flex-1 overflow-auto p-4 md:p-6 lg:p-8 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-200 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700/50">
                <div className="min-w-[800px] h-full flex flex-col glass-card border border-white/40 dark:border-white/5 rounded-3xl overflow-hidden shadow-2xl">
                    {/* Day headers */}
                    <div className="grid grid-cols-7 border-b border-slate-200 dark:border-white/5 bg-slate-100/50 dark:bg-white/5">
                        {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map(
                            (d, i) => (
                                <div
                                    key={d}
                                    className="py-3 text-center text-xs font-bold text-slate-500 tracking-wider uppercase"
                                >
                                    {isEs
                                        ? d
                                        : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}
                                </div>
                            ),
                        )}
                    </div>

                    {/* Days grid */}
                    <div className="flex-1 grid grid-cols-7 grid-rows-5 auto-rows-fr">
                        {days.map((day, idx) => {
                            const dateStr = format(day, "yyyy-MM-dd");
                            const sameMonth = isSameMonth(day, currentMonth);
                            const today = isToday(day);
                            const dayTasks = normalizedTasks.filter(
                                (t) => {
                                    if (!t.dueDateIso) return false;
                                    try {
                                        const d = new Date(t.dueDateIso);
                                        if (isNaN(d.getTime())) return t.dueDateIso.startsWith(dateStr);
                                        return format(d, "yyyy-MM-dd") === dateStr;
                                    } catch {
                                        return t.dueDateIso.startsWith(dateStr);
                                    }
                                }
                            );

                            return (
                                <div
                                    key={day.toString()}
                                    className={`min-h-[120px] p-2 flex flex-col border-r border-b border-slate-200 dark:border-white/5 transition-colors cursor-pointer ${sameMonth
                                        ? "hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                                        : "bg-slate-50/50 dark:bg-black/20 opacity-60"
                                        } ${idx % 7 === 6 ? "border-r-0" : ""}`}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={(e) => handleDrop(e, day)}
                                    onClick={(e) => {
                                        if (
                                            !(e.target as HTMLElement).closest(".task-pill")
                                        ) {
                                            setAddModalOpen(true, dateStr);
                                        }
                                    }}
                                >
                                    <div className="flex justify-between items-start mb-2">
                                        <span
                                            className={`text-sm font-bold flex items-center justify-center w-7 h-7 rounded-full ${today
                                                ? "bg-indigo-500 text-white shadow-[0_0_15px_rgba(99,102,241,0.5)]"
                                                : "text-slate-600 dark:text-slate-400"
                                                }`}
                                        >
                                            {format(day, "d")}
                                        </span>
                                        {dayTasks.length > 0 && (
                                            <span className="text-[10px] font-bold text-slate-400 bg-slate-100 dark:bg-white/5 px-1.5 rounded-md">
                                                {dayTasks.length} {isEs ? "tareas" : "tasks"}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-thumb]:bg-slate-300 dark:[&::-webkit-scrollbar-thumb]:bg-slate-600">
                                        {dayTasks.map((task) => {
                                            const assignee = getAssigneeName(task.assignedTo);
                                            return (
                                                <div
                                                    key={task.id}
                                                    draggable
                                                    onDragStart={() => setDraggedTaskId(task.id)}
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setEditingTask(task);
                                                    }}
                                                    className={`task-pill text-xs px-2 py-1.5 rounded-lg border cursor-grab active:cursor-grabbing hover:scale-[1.02] transform transition-transform ${task.priority === "high"
                                                        ? "bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400"
                                                        : task.priority === "med"
                                                            ? "bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400"
                                                            : "bg-indigo-500/10 border-indigo-500/20 text-indigo-600 dark:text-indigo-400"
                                                        }`}
                                                    title={task.title}
                                                >
                                                    <div className="truncate font-semibold">
                                                        {task.title}
                                                    </div>
                                                    {task.project && (
                                                        <div className="text-[9px] uppercase tracking-wider opacity-70 mt-0.5 truncate flex items-center gap-0.5">
                                                            <span className="material-symbols-outlined text-[10px]">
                                                                folder
                                                            </span>
                                                            {task.project}
                                                        </div>
                                                    )}
                                                    {assignee && (
                                                        <div className="text-[9px] mt-1 pt-1 opacity-80 uppercase tracking-wider border-t border-black/5 dark:border-white/5 truncate flex items-center gap-0.5 font-bold">
                                                            <span className="material-symbols-outlined text-[10px]">
                                                                person
                                                            </span>
                                                            {assignee}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </div>
    );
}
