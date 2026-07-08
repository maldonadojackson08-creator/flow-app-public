import { useState, useEffect } from "react";
import { toggleTaskTimer } from "../services/firestoreService";
import type { Task } from "../store/useStore";

export function TaskTimerBadge({ task }: { task: Task }) {
    const [elapsed, setElapsed] = useState(0);

    useEffect(() => {
        let interval: any = null;

        // Calculate total elapsed including historical time + ongoing
        const computeTotal = () => {
            let total = task.timeSpent || 0;
            if (task.isTracking && task.trackingStartTime) {
                total += Math.floor((Date.now() - task.trackingStartTime) / 1000);
            }
            return total;
        };

        setElapsed(computeTotal());

        if (task.isTracking && !task.completed) {
            interval = setInterval(() => {
                setElapsed(computeTotal());
            }, 1000);
        }

        return () => {
            if (interval) clearInterval(interval);
        };
    }, [task.isTracking, task.trackingStartTime, task.timeSpent, task.completed]);

    const handleToggle = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        toggleTaskTimer(task.id);
    };

    const formatTime = (seconds: number) => {
        if (seconds < 60) return `${seconds}s`;
        const m = Math.floor(seconds / 60);
        const h = Math.floor(m / 60);
        if (h > 0) return `${h}h ${m % 60}m`;
        return `${m}m`;
    };

    // Do not show anything if task is not tracking and has no time spent
    const isZero = elapsed === 0;

    return (
        <button
            onClick={handleToggle}
            disabled={task.completed}
            className={`text-[10px] flex items-center gap-1.5 px-2 py-0.5 rounded-md font-bold transition-all border shrink-0 ${task.isTracking
                    ? "bg-rose-500 text-white border-rose-600 shadow-[0_0_12px_rgba(244,63,94,0.4)] animate-pulse"
                    : isZero
                        ? "text-slate-400 bg-slate-100 dark:bg-white/5 border-slate-200 dark:border-white/10 hover:bg-emerald-500/20 hover:text-emerald-500 hover:border-emerald-500/30"
                        : "text-emerald-500 bg-emerald-500/10 border-emerald-500/20 hover:bg-emerald-500/20"
                } ${task.completed ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
            title={task.isTracking ? "Detener Timer" : "Iniciar Timer"}
        >
            <span className={`material-symbols-outlined text-[12px] ${task.isTracking ? "" : "pl-[1px]"}`}>
                {task.isTracking ? "stop" : "play_arrow"}
            </span>
            {isZero && !task.isTracking ? (
                <span>Timer</span>
            ) : (
                <span className="w-10 text-center tracking-wider">{formatTime(elapsed)}</span>
            )}
        </button>
    );
}
