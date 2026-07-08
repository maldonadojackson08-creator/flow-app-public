import { useState } from "react";
import type { Task } from "../store/useStore";
import { useStore } from "../store/useStore";
import {
  toggleTaskInFirestore,
  deleteTaskFromFirestore,
} from "../services/firestoreService";
import { useTranslation } from "../useTranslation";
import { TaskTimerBadge } from "./TaskTimerBadge";

export function TaskList({
  tasks,
  onToggle,
}: {
  tasks: Task[];
  onToggle?: (id: string) => void;
}) {
  const { t } = useTranslation();
  const language = useStore((state) => state.language);
  const setEditingTask = useStore((state) => state.setEditingTask);
  const teams = useStore((state) => state.teams);
  const teamMembersCache = useStore((state) => state.teamMembersCache);
  const firebaseUser = useStore((state) => state.firebaseUser);
  const isEs = language === "es";
  const allTasks = useStore((state) => state.tasks);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Helpers function to identify blockers
  const checkIsBlocked = (task: any) => {
    if (!task.dependencies || task.dependencies.length === 0) return false;
    return task.dependencies.some((depId: string) => {
      const dep = allTasks.find((t) => t.id === depId);
      return dep && !dep.completed;
    });
  };

  if (tasks.length === 0) {
    return <p className="text-slate-500 italic p-4">{t("all_clear")}</p>;
  }

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (deletingId === id) {
      if (confirm(useStore.getState().language === "es" ? "¿Eliminar esta tarea?" : "Delete this task?")) {
        const task = tasks.find(t => t.id === id);
        if (task?.seriesId) {
          const deleteSeries = confirm(useStore.getState().language === "es" ? "¿Deseas eliminar también TODA la serie recurrente?" : "Do you want to delete the ENTIRE recurring series too?");
          deleteTaskFromFirestore(id, deleteSeries, task.seriesId);
        } else {
          deleteTaskFromFirestore(id);
        }
      }
      setDeletingId(null);
    } else {
      setDeletingId(id);
      setTimeout(() => setDeletingId(null), 3500);
    }
  };

  const getTeamName = (teamId?: string) => {
    if (!teamId) return null;
    return teams.find((t) => t.id === teamId)?.name || null;
  };

  const getAssigneeName = (uid?: string) => {
    if (!uid) return null;
    const profile = teamMembersCache[uid];
    if (!profile) return null;
    if (uid === firebaseUser?.uid) return isEs ? "Tú" : "You";
    return profile.displayName || profile.email || null;
  };

  return (
    <div className="flex flex-col gap-3">
      {tasks.map((task) => {
        const teamName = getTeamName(task.teamId);
        const assigneeName = getAssigneeName(
          Array.isArray(task.assignedTo) ? task.assignedTo[0] : task.assignedTo,
        );
        const isFromOtherUser =
          task.ownerId && task.ownerId !== firebaseUser?.uid;
        const isBlocked = checkIsBlocked(task);

        return (
          <div
            key={task.id}
            className={`glass-panel group flex items-center justify-between rounded-xl px-4 py-3 shadow-glass-sm transition-colors cursor-pointer touch-manipulation active:scale-[0.98] ${isBlocked && !task.completed ? "opacity-60 grayscale-[50%] hover:grayscale-0" : "hover:bg-white/80 dark:hover:bg-white/5"}`}
            onClick={() => setEditingTask(task)}
          >
            <div className="flex items-center gap-4 flex-1 min-w-0">
              <input
                type="checkbox"
                checked={task.completed}
                disabled={isBlocked && !task.completed}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) => {
                  e.stopPropagation();
                  toggleTaskInFirestore(task.id, !task.completed);
                  onToggle?.(task.id);
                }}
                className={`size-5 rounded-md border-2 bg-transparent transition-all cursor-pointer ${task.completed ? "border-primary text-primary focus:ring-primary/30" : "border-slate-300 dark:border-slate-600 focus:ring-slate-400/30"} ${isBlocked && !task.completed ? "cursor-not-allowed opacity-50" : ""}`}
              />
              <div className="flex flex-col min-w-0">
                <span
                  className={`text-sm font-medium truncate flex items-center gap-2 ${task.completed ? "text-slate-400 dark:text-slate-500 line-through" : "text-slate-800 dark:text-slate-200 group-hover:text-slate-900 dark:group-hover:text-white"}`}
                >
                  {isBlocked && !task.completed && (
                    <span
                      className="material-symbols-outlined text-[14px] text-red-500"
                      title={
                        isEs
                          ? "Bloqueada por dependencias"
                          : "Blocked by dependencies"
                      }
                    >
                      lock
                    </span>
                  )}
                  {task.title}
                </span>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  {!task.completed && !isBlocked && <TaskTimerBadge task={task} />}
                  {task.timeSpent && task.completed && (
                    <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded-md border border-slate-200 dark:border-white/5 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[10px]">timer</span>
                      {Math.floor(task.timeSpent / 60)}m
                    </span>
                  )}
                  {task.project && (
                    <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded-md border border-slate-200 dark:border-white/5">
                      {task.project}
                    </span>
                  )}
                  {task.dueDate && (
                    <span className="text-[10px] text-slate-500 flex items-center gap-1 bg-white/50 dark:bg-black/20 px-1.5 py-0.5 rounded-md">
                      <span className="material-symbols-outlined text-[10px]">
                        event
                      </span>
                      {task.dueDate === "Today"
                        ? t("today")
                        : task.dueDate === "Tomorrow"
                          ? t("tomorrow")
                          : task.dueDate}
                    </span>
                  )}
                  {task.estimatedTime && (
                    <span className="text-[10px] text-slate-500 flex items-center gap-1 bg-white/50 dark:bg-black/20 px-1.5 py-0.5 rounded-md">
                      <span className="material-symbols-outlined text-[10px]">
                        timer
                      </span>
                      {task.estimatedTime}
                    </span>
                  )}
                  {task.subtasks && task.subtasks.length > 0 && (
                    <span
                      className={`text-[10px] flex items-center gap-1 px-1.5 py-0.5 rounded-md font-medium ${task.subtasks.filter((s) => s.completed).length === task.subtasks.length ? "text-emerald-500 bg-emerald-500/10" : "text-blue-500 bg-blue-500/10"}`}
                    >
                      <span className="material-symbols-outlined text-[10px]">
                        account_tree
                      </span>
                      {task.subtasks.filter((s) => s.completed).length}/
                      {task.subtasks.length}
                    </span>
                  )}
                  {task.energyLevel && (
                    <span
                      className="text-[10px] text-amber-500 flex items-center gap-0.5 bg-amber-500/10 px-1.5 py-0.5 rounded-md border border-amber-500/20"
                      title={`Energy Level: ${task.energyLevel}`}
                    >
                      <span className="material-symbols-outlined text-[12px] pb-[1px]">
                        bolt
                      </span>
                      {task.energyLevel}
                    </span>
                  )}
                  {teamName && (
                    <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded flex items-center gap-1 border border-emerald-500/20">
                      <span className="material-symbols-outlined text-[10px]">
                        group
                      </span>
                      {teamName}
                    </span>
                  )}
                  {assigneeName && (
                    <span className="text-[10px] text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded flex items-center gap-1 border border-blue-500/20">
                      <span className="material-symbols-outlined text-[10px]">
                        person
                      </span>
                      {assigneeName}
                    </span>
                  )}
                  {isFromOtherUser && !assigneeName && (
                    <span className="text-[10px] text-orange-400 bg-orange-500/10 px-1.5 py-0.5 rounded flex items-center gap-1 border border-orange-500/20">
                      <span className="material-symbols-outlined text-[10px]">
                        swap_horiz
                      </span>
                      {isEs ? "Del equipo" : "Team task"}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {task.priority === "high" && (
                <span className="h-2 w-2 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.6)]"></span>
              )}
              {task.priority === "med" && (
                <span className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]"></span>
              )}
              <button
                onClick={(e) => handleDelete(e, task.id)}
                className={`transition-all px-2 py-1 rounded-md flex items-center ${deletingId === task.id ? "opacity-100 text-red-100 bg-red-600 shadow-md" : "opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 hover:bg-red-500/10"}`}
                title={isEs ? "Eliminar" : "Delete"}
              >
                <span className="material-symbols-outlined text-[16px]">
                  {deletingId === task.id ? "delete_forever" : "delete"}
                </span>
                {deletingId === task.id && (
                  <span className="text-[10px] ml-1 font-bold uppercase tracking-wider">{isEs ? "Confirmar" : "Confirm"}</span>
                )}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
