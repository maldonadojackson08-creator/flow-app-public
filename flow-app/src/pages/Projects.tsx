import React from "react";
import { useStore } from "../store/useStore";
import { useTranslation } from "../useTranslation";
import { TaskList } from "../components/TaskList";
import {
  toggleTaskInFirestore,
  deleteTaskFromFirestore,
  updateTaskInFirestore,
} from "../services/firestoreService";
import { useState, useRef, useEffect, useCallback } from "react";
import { FeatureIntroModal } from "../components/FeatureIntroModal";
import { TaskTimerBadge } from "../components/TaskTimerBadge";
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  useDroppable,
  useDraggable,
  DragOverlay,
  TouchSensor,
  KeyboardSensor,
} from "@dnd-kit/core";
import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";

// Flujo de estados ordenado
const STATUS_FLOW = ["todo", "in_progress", "review", "done"] as const;
type StatusType = (typeof STATUS_FLOW)[number];

export function KanbanBoard({ projectFilter }: { projectFilter?: string }) {
  const allTasks = useStore((state) => state.tasks);
  const firebaseUser = useStore((state) => state.firebaseUser);
  const language = useStore((state) => state.language);

  const customLists = useStore((state) => state.customLists);

  // Filter to show tasks based on context
  const tasks = allTasks.filter((t) => {
    if (projectFilter) {
      return t.project === projectFilter;
    } else {
      if (t.assignedTo)
        return Array.isArray(t.assignedTo)
          ? t.assignedTo.includes(firebaseUser?.uid as string)
          : t.assignedTo === firebaseUser?.uid;
      return t.ownerId === firebaseUser?.uid;
    }
  });

  const listMeta = projectFilter
    ? customLists.find((l) => l.name === projectFilter)
    : null;

  const { t } = useTranslation();
  const isEs = language === "es";
  const [view, setView] = useState<"board" | "list">("board");
  const [activeId, setActiveId] = useState<string | null>(null);
  const isDragging = activeId !== null;
  const boardRef = useRef<HTMLDivElement>(null);

  // Detectar si estamos en móvil
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Tab activo para vista móvil
  const [mobileTab, setMobileTab] = useState<StatusType>("todo");

  // Bloquear TODOS los scrolls mientras se arrastra una tarea (clave para móvil)
  useEffect(() => {
    if (!isDragging) return;

    const preventScroll = (e: TouchEvent) => {
      e.preventDefault();
    };

    document.body.style.overflow = "hidden";
    document.addEventListener("touchmove", preventScroll, { passive: false });

    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("touchmove", preventScroll);
    };
  }, [isDragging]);

  const getTaskStatus = (t: (typeof tasks)[0]): StatusType => {
    if (t.completed) return "done";
    if (t.status) return t.status as StatusType;
    if (t.priority === "high") return "in_progress";
    return "todo";
  };

  // Group tasks by status
  const todo = tasks.filter((t) => getTaskStatus(t) === "todo");
  const inProgress = tasks.filter((t) => getTaskStatus(t) === "in_progress");
  const review = tasks.filter((t) => getTaskStatus(t) === "review");
  const done = tasks.filter((t) => getTaskStatus(t) === "done");

  const columnData: Record<
    StatusType,
    { title: string; items: typeof tasks; icon: string; color: string }
  > = {
    todo: {
      title: isEs ? "Por Hacer" : "To Do",
      items: todo,
      icon: "radio_button_unchecked",
      color: "text-slate-400",
    },
    in_progress: {
      title: isEs ? "En Progreso" : "In Progress",
      items: inProgress,
      icon: "pending",
      color: "text-blue-400",
    },
    review: {
      title: isEs ? "En Revisión" : "Review",
      items: review,
      icon: "visibility",
      color: "text-amber-400",
    },
    done: {
      title: isEs ? "Completado" : "Done",
      items: done,
      icon: "check_circle",
      color: "text-emerald-400",
    },
  };

  // Mover tarea a un nuevo estado
  const moveTask = useCallback(
    (taskId: string, newStatus: StatusType) => {
      const isCompleted = newStatus === "done";
      updateTaskInFirestore(taskId, {
        status: newStatus,
        completed: isCompleted,
      });
      if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
    },
    []
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: 250,
        tolerance: 10,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const handleDragStart = useCallback((event: DragStartEvent) => {
    setActiveId(event.active.id as string);
    if (navigator.vibrate) navigator.vibrate(50);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveId(null);
      const { active, over } = event;
      if (!over) return;

      const taskId = active.id as string;
      const newStatus = over.id as StatusType;

      const task = tasks.find((t) => t.id === taskId);
      if (task) {
        const currentStatus = getTaskStatus(task);
        if (currentStatus !== newStatus) {
          moveTask(taskId, newStatus);
        }
      }
    },
    [tasks]
  );

  const handleDragCancel = useCallback(() => {
    setActiveId(null);
  }, []);

  const activeTask = tasks.find((t) => t.id === activeId);

  return (
    <div className="flex flex-col h-full fade-in-up pb-20">
      {!projectFilter && (
        <FeatureIntroModal
          featureId="projects"
          slides={[
            {
              icon: "calendar_month",
              title: isEs ? "Tus Proyectos" : "Your Projects",
              description: isEs
                ? "Visualiza todo en un tablero Kanban. Agrupa tus tareas y muévelas por diferentes estados de progreso."
                : "Visualize everything on a Kanban board. Group your tasks and move them across different progress states.",
              color: "from-pink-500 to-rose-500",
            },
          ]}
        />
      )}
      <header className="flex justify-between items-center mb-6 w-full flex-wrap gap-4 pt-2">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-3">
            {projectFilter ? (
              <>
                <span
                  className={`h-3 w-3 rounded-full ${listMeta?.color || "bg-emerald-400"}`}
                ></span>
                {projectFilter}
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[36px] text-pink-500">
                  calendar_month
                </span>
                {t("projects")}
              </>
            )}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2 text-sm font-medium tracking-wide">
            {projectFilter
              ? isEs
                ? "Tareas del Proyecto"
                : "Project Tasks"
              : isEs
                ? "Tablero de Tareas"
                : "Task Board"}
          </p>
        </div>

        <div className="glass-panel flex p-1 rounded-lg gap-1">
          <button
            onClick={() => setView("board")}
            className={`p-2 rounded-md transition-colors ${view === "board" ? "bg-slate-200 dark:bg-white/10 text-slate-900 dark:text-white shadow-sm" : "text-slate-500 hover:text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-100 dark:bg-white/5"}`}
          >
            <span className="material-symbols-outlined text-[20px]">
              view_column
            </span>
          </button>
          <button
            onClick={() => setView("list")}
            className={`p-2 rounded-md transition-colors ${view === "list" ? "bg-slate-200 dark:bg-white/10 text-slate-900 dark:text-white shadow-sm" : "text-slate-500 hover:text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-slate-100 dark:bg-white/5"}`}
          >
            <span className="material-symbols-outlined text-[20px]">
              view_list
            </span>
          </button>
        </div>
      </header>

      {view === "board" ? (
        isMobile ? (
          /* ═══════ VISTA MÓVIL: Tabs + botones de mover ═══════ */
          <div className="flex flex-col flex-1">
            {/* Tab bar con los 4 estados */}
            <div className="flex bg-slate-100 dark:bg-white/5 rounded-xl p-1 mb-4 gap-1">
              {STATUS_FLOW.map((status) => {
                const col = columnData[status];
                const isActive = mobileTab === status;
                return (
                  <button
                    key={status}
                    onClick={() => setMobileTab(status)}
                    className={`flex-1 flex flex-col items-center gap-0.5 py-2.5 px-1 rounded-lg transition-all duration-200 ${isActive
                      ? "bg-white dark:bg-white/10 shadow-sm"
                      : "hover:bg-white/50 dark:hover:bg-white/5"
                      }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[18px] ${isActive ? col.color : "text-slate-400"}`}
                    >
                      {col.icon}
                    </span>
                    <span
                      className={`text-[10px] font-bold tracking-wide leading-tight text-center ${isActive
                        ? "text-slate-900 dark:text-white"
                        : "text-slate-400"
                        }`}
                    >
                      {col.title}
                    </span>
                    <span
                      className={`text-[10px] font-bold rounded-full min-w-[18px] text-center ${isActive
                        ? "text-primary"
                        : "text-slate-400"
                        }`}
                    >
                      {col.items.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Lista de tareas del tab activo */}
            <div className="flex-1 overflow-y-auto flex flex-col gap-3 pb-4">
              {columnData[mobileTab].items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 py-16">
                  <span className="material-symbols-outlined text-[48px] mb-3 opacity-40">
                    inbox
                  </span>
                  <p className="text-sm italic">
                    {isEs ? "Sin tareas" : "No tasks"}
                  </p>
                </div>
              ) : (
                columnData[mobileTab].items.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    currentStatus={mobileTab}
                    onMoveTask={moveTask}
                    getTaskStatus={getTaskStatus}
                  />
                ))
              )}
            </div>
          </div>
        ) : (
          /* ═══════ VISTA PC: Grid 4 columnas + drag & drop ═══════ */
          <DndContext
            sensors={sensors}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={handleDragCancel}
          >
            <div
              ref={boardRef}
              className={`grid grid-cols-4 gap-4 pb-6 flex-1 ${isDragging ? "overflow-hidden" : ""}`}
              style={isDragging ? { touchAction: "none" } : undefined}
            >
              {STATUS_FLOW.map((status) => {
                const col = columnData[status];
                return (
                  <Column
                    key={status}
                    id={status}
                    title={col.title}
                    icon={col.icon}
                    iconColor={col.color}
                    count={col.items.length}
                    items={col.items}
                    onMoveTask={moveTask}
                    getTaskStatus={getTaskStatus}
                  />
                );
              })}
            </div>
            <DragOverlay>
              {activeTask ? (
                <TaskCard
                  task={activeTask}
                  isOverlay
                  currentStatus={getTaskStatus(activeTask)}
                  onMoveTask={moveTask}
                  getTaskStatus={getTaskStatus}
                />
              ) : null}
            </DragOverlay>
          </DndContext>
        )
      ) : (
        <div className="opacity-90">
          <TaskList tasks={tasks} />
        </div>
      )}
    </div>
  );
}

function Column({
  id,
  title,
  icon,
  iconColor,
  count,
  items,
  onMoveTask,
  getTaskStatus,
}: {
  id: string;
  title: string;
  icon: string;
  iconColor: string;
  count: number;
  items: any[];
  onMoveTask: (taskId: string, newStatus: StatusType) => void;
  getTaskStatus: (task: any) => StatusType;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const language = useStore((state) => state.language);
  const isEs = language === "es";

  return (
    <div className="flex flex-col gap-3 min-w-0">
      <div className="flex justify-between items-center py-2.5 px-3 bg-slate-100 dark:bg-white/5 rounded-xl border border-slate-200 dark:border-white/5">
        <div className="flex items-center gap-2">
          <span
            className={`material-symbols-outlined text-[16px] ${iconColor}`}
          >
            {icon}
          </span>
          <h3 className="text-[13px] font-semibold text-slate-900 dark:text-white">
            {title}
          </h3>
        </div>
        <span className="bg-slate-200 dark:bg-white/10 px-2 py-0.5 rounded-full text-xs font-bold text-slate-900 dark:text-white">
          {count}
        </span>
      </div>

      <div
        ref={setNodeRef}
        className={`flex-1 bg-slate-100 dark:bg-surface-dark/40 rounded-2xl border ${isOver ? "border-primary bg-slate-200 dark:bg-white/10" : "border-slate-200 dark:border-white/5"} p-3 flex flex-col gap-2 min-h-[400px] transition-all duration-200`}
      >
        {items.map((task) => (
          <DraggableTask
            key={task.id}
            task={task}
            onMoveTask={onMoveTask}
            getTaskStatus={getTaskStatus}
          />
        ))}
        {items.length === 0 && (
          <div className="flex-1 flex items-center justify-center text-slate-500 text-sm italic">
            {isEs ? "Sin tareas" : "No tasks"}
          </div>
        )}
      </div>
    </div>
  );
}

function DraggableTask({
  task,
  onMoveTask,
  getTaskStatus,
}: {
  task: any;
  onMoveTask: (taskId: string, newStatus: StatusType) => void;
  getTaskStatus: (task: any) => StatusType;
}) {
  const { attributes, listeners, setNodeRef, isDragging, transform } =
    useDraggable({
      id: task.id,
      data: task,
    });

  const style: React.CSSProperties = {
    touchAction: "none",
    ...(transform
      ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        zIndex: 999,
      }
      : {}),
  };

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={style}
      className={isDragging ? "opacity-40 transition-opacity" : ""}
    >
      <TaskCard
        task={task}
        currentStatus={getTaskStatus(task)}
        onMoveTask={onMoveTask}
        getTaskStatus={getTaskStatus}
      />
    </div>
  );
}

function TaskCard({
  task,
  isOverlay = false,
  currentStatus,
  onMoveTask,
}: {
  task: any;
  isOverlay?: boolean;
  currentStatus: StatusType;
  onMoveTask: (taskId: string, newStatus: StatusType) => void;
  getTaskStatus?: (task: any) => StatusType;
}) {
  const language = useStore((state) => state.language);
  const setEditingTask = useStore((state) => state.setEditingTask);
  const teamMembersCache = useStore((state) => state.teamMembersCache);
  const firebaseUser = useStore((state) => state.firebaseUser);
  const isEs = language === "es";
  const { t } = useTranslation();
  const allTasks = useStore((state) => state.tasks);

  const assignee = task.assignedTo ? teamMembersCache[task.assignedTo] : null;

  const isBlocked = !!(
    task.dependencies &&
    task.dependencies.length > 0 &&
    task.dependencies.some((depId: string) => {
      const dep = allTasks.find((t) => t.id === depId);
      return dep && !dep.completed;
    })
  );

  // Calcular estados anterior y siguiente
  const currentIdx = STATUS_FLOW.indexOf(currentStatus);
  const prevStatus = currentIdx > 0 ? STATUS_FLOW[currentIdx - 1] : null;
  const nextStatus =
    currentIdx < STATUS_FLOW.length - 1 ? STATUS_FLOW[currentIdx + 1] : null;

  const statusLabels: Record<StatusType, string> = {
    todo: isEs ? "Por Hacer" : "To Do",
    in_progress: isEs ? "En Progreso" : "In Progress",
    review: isEs ? "Revisión" : "Review",
    done: isEs ? "Hecho" : "Done",
  };

  const statusColors: Record<StatusType, string> = {
    todo: "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300",
    in_progress: "bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-300",
    review: "bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300",
    done: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-300",
  };

  return (
    <div
      onClick={() => !isOverlay && setEditingTask(task)}
      className={`glass-card p-3.5 rounded-xl cursor-grab flex flex-col gap-2.5 transition-colors group border-l-4 border-l-transparent ${isOverlay ? "shadow-2xl bg-slate-200 dark:bg-slate-800 scale-105 border-l-primary z-50" : "hover:bg-slate-200 dark:hover:bg-slate-100 dark:bg-white/5 hover:border-l-primary"} ${isBlocked && !task.completed ? "opacity-60 grayscale-[50%]" : ""}`}
    >
      {/* Title & action buttons */}
      <div className="flex justify-between items-start gap-2">
        <p
          className={`text-sm font-medium flex-1 ${task.completed ? "text-slate-400 dark:text-slate-500 line-through" : "text-slate-900 dark:text-white group-hover:text-primary transition-colors"}`}
        >
          {isBlocked && !task.completed && (
            <span
              className="material-symbols-outlined text-[14px] text-rose-400 mr-1.5 align-text-bottom"
              title={
                isEs ? "Bloqueada por otra tarea" : "Blocked by another task"
              }
            >
              lock
            </span>
          )}
          {task.title}
        </p>
        <div
          className={`flex gap-1 ${isOverlay ? "opacity-100" : "opacity-0 group-hover:opacity-100"} transition-opacity`}
        >
          <button
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              toggleTaskInFirestore(task.id, !task.completed);
            }}
            className="text-slate-400 hover:text-primary p-1 rounded transition-colors"
            title={
              task.completed
                ? isEs
                  ? "Reabrir"
                  : "Reopen"
                : isEs
                  ? "Completar"
                  : "Complete"
            }
          >
            <span className="material-symbols-outlined text-[16px]">
              {task.completed ? "undo" : "check"}
            </span>
          </button>
          <button
            onPointerDown={(e) => e.stopPropagation()}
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
            className="text-slate-400 hover:text-red-500 p-1 rounded transition-colors"
            title={isEs ? "Eliminar" : "Delete"}
          >
            <span className="material-symbols-outlined text-[16px]">
              delete
            </span>
          </button>
        </div>
      </div>

      {/* Info badges */}
      <div className="flex justify-between items-center flex-wrap gap-2">
        <div className="flex items-center gap-2">
          {!task.completed && !isBlocked && <TaskTimerBadge task={task} />}
          {task.timeSpent && task.completed && (
            <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 bg-slate-100 dark:bg-white/5 px-2 py-0.5 rounded-md border border-slate-200 dark:border-white/5 flex items-center gap-1">
              <span className="material-symbols-outlined text-[10px]">
                timer
              </span>
              {Math.floor(task.timeSpent / 60)}m
            </span>
          )}
          {task.project && (
            <span className="bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 text-[10px] uppercase font-bold tracking-wider px-2 py-1 rounded-md">
              {task.project}
            </span>
          )}
        </div>
        {task.dueDate && (
          <span className="text-[10px] text-slate-400">{task.dueDate}</span>
        )}
        {task.priority === "high" && !task.completed && (
          <div
            className="size-2 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.6)]"
            title={t("high_priority")}
          />
        )}
        {task.priority === "med" && !task.completed && (
          <div className="size-2 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
        )}
      </div>

      {/* ═══ QUICK MOVE BUTTONS ═══ */}
      {!isOverlay && (
        <div className="flex items-center gap-2 mt-0.5">
          {prevStatus && (
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onMoveTask(task.id, prevStatus);
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all duration-200 ${statusColors[prevStatus]} hover:scale-105 active:scale-95`}
              title={`${isEs ? "Mover a" : "Move to"} ${statusLabels[prevStatus]}`}
            >
              <span className="material-symbols-outlined text-[14px]">
                arrow_back
              </span>
              <span className="hidden sm:inline">{statusLabels[prevStatus]}</span>
            </button>
          )}
          <div className="flex-1" />
          {nextStatus && (
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onMoveTask(task.id, nextStatus);
              }}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all duration-200 ${statusColors[nextStatus]} hover:scale-105 active:scale-95`}
              title={`${isEs ? "Mover a" : "Move to"} ${statusLabels[nextStatus]}`}
            >
              <span className="hidden sm:inline">{statusLabels[nextStatus]}</span>
              <span className="material-symbols-outlined text-[14px]">
                arrow_forward
              </span>
            </button>
          )}
        </div>
      )}

      {/* Context / Assigned User details */}
      {(assignee || task.comments?.length > 0) && (
        <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-2">
            {assignee && (
              <div
                className="flex items-center gap-1.5 bg-blue-500/10 text-blue-500 dark:text-blue-400 px-2 py-0.5 rounded-md"
                title={`Assignee: ${assignee.displayName || assignee.email}`}
              >
                <span className="material-symbols-outlined text-[12px]">
                  person
                </span>
                <span className="text-[10px] font-semibold truncate max-w-[80px]">
                  {assignee.uid === firebaseUser?.uid
                    ? isEs
                      ? "Tú"
                      : "You"
                    : assignee.displayName?.split(" ")[0] ||
                    assignee.email?.split("@")[0]}
                </span>
              </div>
            )}
            {!assignee && task.teamId && (
              <div
                className="flex items-center gap-1.5 bg-slate-500/10 text-slate-500 px-2 py-0.5 rounded-md"
                title={isEs ? "Sin asignar" : "Unassigned"}
              >
                <span className="material-symbols-outlined text-[12px]">
                  group
                </span>
                <span className="text-[10px] font-semibold">
                  {isEs ? "Equipo" : "Team"}
                </span>
              </div>
            )}
          </div>
          {task.comments?.length > 0 && (
            <div className="flex items-center gap-1 text-slate-400">
              <span className="material-symbols-outlined text-[12px]">
                chat_bubble
              </span>
              <span className="text-[10px] font-bold">
                {task.comments.length}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
