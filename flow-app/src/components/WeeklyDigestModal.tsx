import { useMemo } from "react";
import { useStore } from "../store/useStore";

export function WeeklyDigestModal({ onClose }: { onClose: () => void }) {
    const language = useStore((state) => state.language);
    const isEs = language === "es";

    const allTasks = useStore((state) => state.tasks);
    const firebaseUser = useStore((state) => state.firebaseUser);

    const baseTasks = allTasks.filter((t) => {
        if (t.assignedTo) return Array.isArray(t.assignedTo) ? t.assignedTo.includes(firebaseUser?.uid as string) : t.assignedTo === firebaseUser?.uid;
        return t.ownerId === firebaseUser?.uid;
    });

    const {
        totalMinutes,
        topProject,
        bestDayName,
        insights,
        score
    } = useMemo(() => {
        const today = new Date();
        const lastWeekStart = new Date(today);
        lastWeekStart.setDate(today.getDate() - 7);
        lastWeekStart.setHours(0, 0, 0, 0);

        const weekTasks = baseTasks.filter((t) => {
            if (!t.dueDateIso) return false;
            const tdate = new Date(t.dueDateIso);
            return tdate >= lastWeekStart && tdate <= today;
        });

        const completed = weekTasks.filter(t => t.completed);
        const cCount = completed.length;

        let mins = 0;
        completed.forEach(t => {
            let est = 25;
            if (t.estimatedTime) {
                let mH = t.estimatedTime.match(/(\d+)\s*h/i);
                let mM = t.estimatedTime.match(/(\d+)\s*m/i);
                if (mH) est = parseInt(mH[1]) * 60;
                else if (mM) est = parseInt(mM[1]);
                else est = parseInt(t.estimatedTime) || 25;
            }
            mins += est;
        });

        // Project of week
        const pCounts: Record<string, number> = {};
        completed.forEach(t => {
            const p = t.project || (isEs ? "Varios" : "Misc");
            pCounts[p] = (pCounts[p] || 0) + 1;
        });
        const topProj = Object.keys(pCounts).sort((a, b) => pCounts[b] - pCounts[a])[0] || (isEs ? "Ninguno" : "None");

        // Best day
        const dCounts: Record<number, number> = {};
        completed.forEach(t => {
            if (t.dueDateIso) {
                const day = new Date(t.dueDateIso).getDay();
                dCounts[day] = (dCounts[day] || 0) + 1;
            }
        });
        let maxD = 0; let bestD = -1;
        Object.entries(dCounts).forEach(([k, v]) => {
            if (v > maxD) { maxD = v; bestD = parseInt(k); }
        });

        const dayNamesEs = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
        const dayNamesEn = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        const bDayName = bestD !== -1 ? (isEs ? dayNamesEs[bestD] : dayNamesEn[bestD]) : (isEs ? "N/A" : "N/A");

        // Dynamic AI pseudo-insights
        const dynamicInsights = [];
        if (cCount === 0) {
            dynamicInsights.push(isEs ? "Tu semana estuvo inactiva. ¡Reagrupa tus energías y vamos con todo!" : "A slow week. Regroup, recharge, and let's go!");
        } else {
            dynamicInsights.push(isEs ? `Lograste cerrar ${cCount} objetivos con maestría.` : `You masterfully closed ${cCount} objectives.`);
            if (bestD !== -1 && maxD >= 3) {
                dynamicInsights.push(isEs ? `Tu pico de energía fue el ${bDayName}. Usa ese impulso para lo más difícil la próxima semana.` : `Your energy peaked on ${bDayName}. Schedule complex tasks for that day next week.`);
            } else {
                dynamicInsights.push(isEs ? "Mantuvo un flujo de trabajo constante y balanceado en la semana." : "Maintained a steady and balanced workflow across the week.");
            }
            if (topProj !== (isEs ? "Varios" : "Misc") && topProj !== "None" && topProj !== "Ninguno") {
                dynamicInsights.push(isEs ? `El proyecto estrella que dominó tu atención fue "${topProj}".` : `You poured incredible focus into the "${topProj}" project.`);
            }
        }

        const calcScore = weekTasks.length > 0 ? Math.round((cCount / weekTasks.length) * 100) : 0;

        return {
            completedCount: cCount,
            totalMinutes: mins,
            topProject: topProj,
            bestDayName: bDayName,
            insights: dynamicInsights,
            score: calcScore
        };
    }, [baseTasks, isEs]);

    const totalH = Math.floor(totalMinutes / 60);
    const totalM = totalMinutes % 60;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-slate-900/40 backdrop-blur-md transition-opacity"
                onClick={onClose}
            />

            {/* Modal Profile */}
            <div className="glass-panel relative w-full max-w-2xl bg-white/80 dark:bg-surface-dark/90 rounded-[2rem] shadow-2xl shadow-indigo-500/10 overflow-hidden flex flex-col fade-in-up border border-indigo-500/20">
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-primary via-purple-500 to-emerald-400"></div>

                {/* Dynamic Glow background */}
                <div className="absolute -top-32 -right-32 w-64 h-64 bg-primary/20 rounded-full blur-[80px] pointer-events-none"></div>
                <div className="absolute -bottom-32 -left-32 w-64 h-64 bg-purple-500/20 rounded-full blur-[80px] pointer-events-none"></div>

                <div className="p-8 flex flex-col gap-8 relative z-10 max-h-[90vh] overflow-y-auto">
                    {/* Header */}
                    <div className="flex justify-between items-start">
                        <div className="flex items-center gap-3">
                            <div className="bg-gradient-to-br from-primary to-purple-600 w-12 h-12 rounded-2xl flex items-center justify-center shadow-lg shadow-primary/30">
                                <span className="material-symbols-outlined text-white text-[24px]">
                                    auto_awesome
                                </span>
                            </div>
                            <div>
                                <h2 className="text-2xl font-black text-slate-800 dark:text-white">
                                    {isEs ? "Tu Resumen Semanal" : "Your Weekly Digest"}
                                </h2>
                                <p className="text-sm text-slate-500 font-medium">
                                    {isEs ? "Reporte Automatizado FLOW" : "FLOW Automated Report"}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={onClose}
                            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors w-8 h-8 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-white/10"
                        >
                            <span className="material-symbols-outlined">close</span>
                        </button>
                    </div>

                    {/* Cards Row */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-slate-50 dark:bg-black/20 p-5 rounded-2xl border border-slate-100 dark:border-white/5 flex flex-col gap-1 relative overflow-hidden group hover:border-emerald-500/30 transition-colors">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                                {isEs ? "Eficiencia" : "Efficiency"}
                            </span>
                            <div className="flex items-baseline gap-2">
                                <span className="text-4xl font-black text-slate-800 dark:text-white group-hover:text-emerald-500 transition-colors">
                                    {score}%
                                </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                                {isEs ? "Tareas Completadas vs Creadas" : "Completed vs Created Tasks"}
                            </p>
                            <span className="material-symbols-outlined absolute -right-2 -bottom-2 text-[60px] text-emerald-500/5 group-hover:text-emerald-500/10 transition-colors">
                                percent
                            </span>
                        </div>

                        <div className="bg-slate-50 dark:bg-black/20 p-5 rounded-2xl border border-slate-100 dark:border-white/5 flex flex-col gap-1 relative overflow-hidden group hover:border-primary/30 transition-colors">
                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                                {isEs ? "Tiempo de Enfoque" : "Focus Time"}
                            </span>
                            <div className="flex items-baseline gap-1">
                                <span className="text-4xl font-black text-slate-800 dark:text-white group-hover:text-primary transition-colors">
                                    {totalH}
                                </span>
                                <span className="text-lg font-bold text-slate-500">h</span>
                                {totalM > 0 && (
                                    <>
                                        <span className="text-4xl font-black text-slate-800 dark:text-white group-hover:text-primary transition-colors ml-1">
                                            {totalM}
                                        </span>
                                        <span className="text-lg font-bold text-slate-500">m</span>
                                    </>
                                )}
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-medium">
                                {isEs ? "Invertidas en tus objetivos" : "Invested in your goals"}
                            </p>
                            <span className="material-symbols-outlined absolute -right-2 -bottom-2 text-[60px] text-primary/5 group-hover:text-primary/10 transition-colors">
                                timer
                            </span>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl border border-amber-500/20 bg-amber-500/5 flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
                                <span className="material-symbols-outlined">folder_special</span>
                            </div>
                            <div className="flex flex-col truncate">
                                <span className="text-xs text-amber-500/80 font-bold uppercase tracking-wider">{isEs ? "Proyecto Top" : "Top Project"}</span>
                                <span className="text-sm font-bold text-slate-800 dark:text-white truncate">{topProject}</span>
                            </div>
                        </div>

                        <div className="p-4 rounded-xl border border-purple-500/20 bg-purple-500/5 flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-500 shrink-0">
                                <span className="material-symbols-outlined">event_available</span>
                            </div>
                            <div className="flex flex-col truncate">
                                <span className="text-xs text-purple-500/80 font-bold uppercase tracking-wider">{isEs ? "Día Pico" : "Peak Day"}</span>
                                <span className="text-sm font-bold text-slate-800 dark:text-white truncate">{bestDayName}</span>
                            </div>
                        </div>
                    </div>

                    {/* AI Insights Section */}
                    <div className="flex flex-col gap-3">
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                            {isEs ? "FLOW Insights" : "FLOW Insights"}
                        </span>
                        <ul className="flex flex-col gap-3">
                            {insights.map((insight, idx) => (
                                <li key={idx} className="flex gap-4 items-start bg-white/40 dark:bg-white/5 p-4 rounded-xl border border-white/50 dark:border-white/10">
                                    <span className="material-symbols-outlined text-primary text-[20px] shrink-0 mt-0.5">tips_and_updates</span>
                                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300 leading-snug">{insight}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Action Footer */}
                    <div className="pt-2 text-center">
                        <button
                            onClick={onClose}
                            className="bg-primary hover:bg-blue-600 text-white font-bold py-3 px-8 rounded-xl shadow-lg shadow-primary/30 transition-all hover:scale-105"
                        >
                            {isEs ? "Continuar con el Flow" : "Keep the Flow going"}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
