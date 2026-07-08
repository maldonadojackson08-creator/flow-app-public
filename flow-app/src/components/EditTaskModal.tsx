import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "../store/useStore";
import type { Task } from "../store/useStore";
import {
  updateTaskInFirestore,
  deleteTaskFromFirestore,
  createTaskAssignedNotification,
  addCommentToTask,
} from "../services/firestoreService";
import {
  getCalendarAccessToken,
} from "../services/googleCalendarService";
import { loginWithGoogle } from "../services/authService";
import {
  uploadTaskAttachment,
  uploadCommentAttachment,
  isImageType,
  formatFileSize,
  MAX_FILE_SIZE,
  ACCEPTED_FILE_TYPES,
  type Attachment,
} from "../services/storageService";
import { triggerNativeAlarm } from "../utils/alarm";

export function EditTaskModal({
  task,
  onClose,
}: {
  task: Task | null;
  onClose: () => void;
}) {
  const language = useStore((state) => state.language);
  const teams = useStore((state) => state.teams);
  const firebaseUser = useStore((state) => state.firebaseUser);
  const teamMembersCache = useStore((state) => state.teamMembersCache);
  const tasks = useStore((state) => state.tasks);

  const isEs = language === "es";

  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<"low" | "med" | "high">("low");
  const [project, setProject] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueDateIso, setDueDateIso] = useState("");
  const [estimatedTime, setEstimatedTime] = useState("");
  const [teamId, setTeamId] = useState("");
  const [assignedTo, setAssignedTo] = useState<string[]>([]);
  const [newComment, setNewComment] = useState("");
  const [energyLevel, setEnergyLevel] = useState<number>(1);
  const [subtasks, setSubtasks] = useState<
    { id: string; title: string; completed: boolean }[]
  >([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");
  const [dependencies, setDependencies] = useState<string[]>([]);

  const [, setForceRender] = useState(0);

  // States for Lázaro Collision Warning
  const [showCollisionWarning, setShowCollisionWarning] = useState(false);
  const [suggestedDate, setSuggestedDate] = useState<string | null>(null);

  // Native Alarm Required State
  const [needsNativeAlarm, setNeedsNativeAlarm] = useState(false);

  // Deletion logic
  const [isDeleting, setIsDeleting] = useState(false);

  // Series logic
  const [applyToSeries, setApplyToSeries] = useState(true);

  // Attachments state
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isUploadingTaskFile, setIsUploadingTaskFile] = useState(false);
  const [commentAttachment, setCommentAttachment] = useState<Attachment | null>(null);
  const [isUploadingCommentFile, setIsUploadingCommentFile] = useState(false);
  const taskFileInputRef = useRef<HTMLInputElement>(null);
  const taskCameraInputRef = useRef<HTMLInputElement>(null);
  const commentFileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (task) {
      setTitle(task.title);
      setPriority((task.priority as "low" | "med" | "high") || "low");
      setProject(task.project || "");
      setDueDate(task.dueDate || "");

      let iso = task.dueDateIso || "";
      // Fallback to parse old localized dates if ISO is missing
      if (
        !iso &&
        task.dueDate &&
        !task.dueDate.includes("T") &&
        task.dueDate !== "Today" &&
        task.dueDate !== "Tomorrow" &&
        task.dueDate !== "Next Week"
      ) {
        const months: Record<string, string> = {
          ene: "01",
          feb: "02",
          mar: "03",
          abr: "04",
          may: "05",
          jun: "06",
          jul: "07",
          ago: "08",
          sep: "09",
          oct: "10",
          nov: "11",
          dic: "12",
          jan: "01",
          apr: "04",
          aug: "08",
          dec: "12",
        };
        const match = task.dueDate.match(
          /(\d{1,2})\s*(?:de\s*)?([a-z]+)[^\d]*(\d{1,2}):(\d{2})\s*(a|p)/i,
        );
        if (match) {
          const dd = match[1].padStart(2, "0");
          const mKey = match[2].toLowerCase().substring(0, 3);
          const mm = months[mKey] || "01";
          let h = parseInt(match[3], 10);
          const min = match[4];
          const ampm = match[5].toLowerCase();
          if (ampm === "p" && h < 12) h += 12;
          if (ampm === "a" && h === 12) h = 0;
          const hh = String(h).padStart(2, "0");
          const year = new Date().getFullYear();
          const d = new Date(`${year}-${mm}-${dd}T${hh}:${min}`);
          if (!isNaN(d.getTime())) iso = d.toISOString();
        }
      }
      setDueDateIso(iso);
      setEstimatedTime(task.estimatedTime || "");
      setTeamId(task.teamId || "");
      // Simple mapping for assignee since tasks.assignedTo can be string or array for now
      // Simple mapping for assignee since tasks.assignedTo can be string or array for now
      setAssignedTo(
        Array.isArray(task.assignedTo)
          ? task.assignedTo
          : task.assignedTo
            ? [task.assignedTo]
            : [],
      );
      setEnergyLevel(task.energyLevel || 1);
      setSubtasks(task.subtasks || []);
      setDependencies(task.dependencies || []);
      setAttachments(task.attachments || []);

      // Check if it's an assigned task from someone else with a due date, and no alarm set yet locally
      const isAssignedToMe = Array.isArray(task.assignedTo) ? task.assignedTo.includes(firebaseUser?.uid || "") : task.assignedTo === firebaseUser?.uid;
      const isNotOwner = task.ownerId !== firebaseUser?.uid;
      const hasDueDate = !!iso || !!task.dueDate;
      const alarmAlreadySet = localStorage.getItem(`flow_alarm_set_${task.id}`) === "true";

      if (isAssignedToMe && isNotOwner && hasDueDate && !alarmAlreadySet && !task.completed) {
        setNeedsNativeAlarm(true);
      } else {
        setNeedsNativeAlarm(false);
      }
    }
  }, [task, firebaseUser]);

  if (!task) return null;

  const selectedTeam = teams.find((t) => t.id === teamId);
  const teamMembers = selectedTeam
    ? selectedTeam.members
      .map((uid) => ({ uid, profile: teamMembersCache[uid] }))
      .filter((m) => m.profile)
    : [];

  const handleConnectCalendar = async () => {
    try {
      // Redirects to Google — token handled on return by App.tsx
      await loginWithGoogle();
    } catch (e) {
      console.warn("Calendar sync exception:", e);
    }
  };

  const handleDismissCalendar = () => {
    localStorage.setItem("flow_gcal_dismissed", "true");
    setForceRender((f) => f + 1);
  };

  const handleSetNativeAlarm = () => {
    if (!dueDateIso && !dueDate) return;

    // Try to parse date
    if (!dueDateIso) return; // Fallback

    triggerNativeAlarm(task.id, title, dueDateIso, isEs);
    setNeedsNativeAlarm(false);
  };

  const executeSave = async () => {
    if (!title.trim()) return;

    const previousAssignee = task.assignedTo;
    const previousAssigneesArray = Array.isArray(previousAssignee) ? previousAssignee : (previousAssignee ? [previousAssignee] : []);

    await updateTaskInFirestore(task.id, {
      title: title.trim(),
      priority,
      project: project || undefined,
      dueDate: dueDate || undefined,
      dueDateIso: dueDateIso || undefined,
      estimatedTime: estimatedTime || undefined,
      teamId: teamId || undefined,
      assignedTo: assignedTo.length > 0 ? assignedTo : undefined,
      energyLevel,
      subtasks,
      dependencies,
      attachments,
    }, applyToSeries);

    // Send notification if assigning to someone new
    const newAssignees = assignedTo.filter(id => !previousAssigneesArray.includes(id) && id !== firebaseUser?.uid);

    if (
      newAssignees.length > 0 &&
      selectedTeam &&
      firebaseUser
    ) {
      createTaskAssignedNotification(
        newAssignees,
        title.trim(),
        selectedTeam.name,
        firebaseUser.displayName || firebaseUser.email || "Alguien",
      );
    }

    onClose();
  };

  const handleSave = async () => {
    if (!title.trim()) return;

    if (dueDate && dueDateIso && dueDateIso.includes("T") && !showCollisionWarning) {
      const state = useStore.getState();
      const currentIsoDateOnly = dueDateIso.split('T')[0];
      const pendingOnSelectedDate = state.tasks.filter(t => !t.completed && t.id !== task.id && t.dueDateIso && t.dueDateIso.split('T')[0] === currentIsoDateOnly);
      const projectedEnergy = pendingOnSelectedDate.reduce((sum, t) => sum + (t.energyLevel || 2), 0) + energyLevel;

      const SAFE_ENERGY_LIMIT = 12; // Around 3-4 tasks max per day

      if (projectedEnergy > SAFE_ENERGY_LIMIT) {
        // Find next optimal date
        let testDateStr = currentIsoDateOnly;
        let dateCursor = new Date(currentIsoDateOnly + 'T12:00:00Z');
        // If the task itself exceeds the daily limit, we just suggest tomorrow by default to avoid infinite loops,
        // or we just find the next day with 0 energy.
        let foundDate = false;

        if (energyLevel >= SAFE_ENERGY_LIMIT) {
          dateCursor.setDate(dateCursor.getDate() + 1);
          setSuggestedDate(dateCursor.toISOString().split('T')[0]);
        } else {
          while (!foundDate) {
            dateCursor.setDate(dateCursor.getDate() + 1);
            testDateStr = dateCursor.toISOString().split('T')[0];
            const checkTasks = state.tasks.filter(t => !t.completed && t.id !== task.id && t.dueDateIso && t.dueDateIso.split('T')[0] === testDateStr);
            const limitCheck = checkTasks.reduce((sum, t) => sum + (t.energyLevel || 2), 0);

            if (limitCheck + energyLevel <= SAFE_ENERGY_LIMIT) {
              foundDate = true;
              setSuggestedDate(testDateStr);
            }

            // Failsafe exit just in case
            if (dateCursor.getFullYear() > new Date().getFullYear() + 5) {
              foundDate = true;
              setSuggestedDate(testDateStr);
            }
          }
        }

        setShowCollisionWarning(true);
        return;
      }
    }

    await executeSave();
  };

  const handleDelete = async () => {
    if (!isDeleting) {
      setIsDeleting(true);
      setTimeout(() => setIsDeleting(false), 3500);
      return;
    }
    await deleteTaskFromFirestore(task.id, applyToSeries, task.seriesId);
    onClose();
  };

  const priorities: {
    value: "low" | "med" | "high";
    label: string;
    color: string;
  }[] = [
      {
        value: "low",
        label: isEs ? "Baja" : "Low",
        color: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
      },
      {
        value: "med",
        label: isEs ? "Media" : "Medium",
        color: "bg-amber-500/20 text-amber-400 border-amber-500/30",
      },
      {
        value: "high",
        label: isEs ? "Alta" : "High",
        color: "bg-red-500/20 text-red-400 border-red-500/30",
      },
    ];

  const projectOptions = [
    "",
    "Work",
    "Personal",
    ...(useStore.getState().customLists || []).map((l: any) =>
      typeof l === "string" ? l : l.name,
    ),
  ];

  const timeOptions = ["", "15m", "30m", "45m", "1h", "2h", "3h"];

  return (
    <AnimatePresence>
      <>
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/30 dark:bg-black/60 backdrop-blur-xl z-[100]"
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 20 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className="fixed inset-0 z-[101] flex items-center justify-center p-4 pointer-events-none"
        >
          <div className="glass-card p-6 rounded-3xl bg-white/95 dark:bg-surface-dark/80 shadow-2xl dark:shadow-[0_0_80px_rgba(19,91,236,0.15)] border border-slate-200 dark:border-white/10 w-full max-w-lg max-h-[85vh] overflow-y-auto pointer-events-auto relative [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-700/50 [&::-webkit-scrollbar-track]:bg-transparent">
            {/* Overlay of Native Alarm Requirement */}
            {needsNativeAlarm && (
              <div className="absolute inset-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-3xl p-8 flex flex-col items-center justify-center text-center">
                <div className="w-20 h-20 bg-red-100 dark:bg-red-500/20 rounded-full flex items-center justify-center mb-6 animate-pulse">
                  <span className="material-symbols-outlined text-[40px] text-red-500">
                    alarm
                  </span>
                </div>
                <h3 className="text-2xl font-bold mb-3 text-slate-800 dark:text-white">
                  {isEs ? "Acción Requerida" : "Action Required"}
                </h3>
                <p className="text-sm text-slate-500 mb-8 max-w-sm">
                  {isEs
                    ? "Esta tarea te fue asignada y tiene hora límite. Para asegurar que la cumplas, debes programar la alarma en tu dispositivo."
                    : "This task was assigned to you and has a due time. To ensure completion, you must set an alarm on your phone."}
                </p>
                <button
                  onClick={handleSetNativeAlarm}
                  className="bg-red-500 hover:bg-red-600 text-white font-bold py-4 px-6 rounded-xl w-full flex items-center justify-center gap-2 transition-transform active:scale-95"
                >
                  <span className="material-symbols-outlined text-xl">
                    system_update_alt
                  </span>
                  {isEs ? "Programar Alarma y Continuar" : "Set Alarm and Continue"}
                </button>
                <button
                  onClick={onClose}
                  className="mt-6 text-sm text-slate-400 hover:text-slate-600 transition-colors"
                >
                  {isEs ? "Cerrar por ahora" : "Close for now"}
                </button>
              </div>
            )}

            {/* Title */}
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                {isEs ? "Editar Tarea" : "Edit Task"}
              </h2>
              <button
                onClick={onClose}
                className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            {/* Task Title */}
            <div className="mb-5">
              <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-2 block">
                {isEs ? "Título" : "Title"}
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all"
              />
            </div>

            {/* Priority */}
            <div className="mb-5">
              <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-2 block">
                {isEs ? "Prioridad" : "Priority"}
              </label>
              <div className="flex gap-2">
                {priorities.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => setPriority(p.value)}
                    className={`px-4 py-2 rounded-full text-xs font-semibold border transition-all ${priority === p.value ? p.color : "bg-slate-100 dark:bg-white/5 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-white/10"}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Project */}
            <div className="mb-5">
              <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-2 block">
                {isEs ? "Proyecto / Lista" : "Project / List"}
              </label>
              <select
                value={project}
                onChange={(e) => setProject(e.target.value)}
                className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 transition-all appearance-none cursor-pointer"
              >
                <option value="" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                  {isEs ? "Sin proyecto" : "No project"}
                </option>
                {projectOptions.filter(Boolean).map((p) => (
                  <option key={p} value={p} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    {p}
                  </option>
                ))}
              </select>
            </div>

            {/* Team */}
            {teams.length > 0 && (
              <div className="mb-5">
                <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-2 block flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[14px] text-emerald-400">
                    group
                  </span>
                  {isEs ? "Equipo" : "Team"}
                </label>
                <select
                  value={teamId}
                  onChange={(e) => {
                    setTeamId(e.target.value);
                    setAssignedTo([]);
                  }}
                  className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm outline-none focus:bg-white dark:focus:bg-white/5 focus:border-emerald-500/50 transition-all appearance-none cursor-pointer"
                >
                  <option value="" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    {isEs ? "Sin equipo" : "No team"}
                  </option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Assignee (only when team is selected) */}
            {teamId && teamMembers.length > 0 && (
              <div className="mb-5">
                <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-2 block flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[14px] text-blue-400">
                    group
                  </span>
                  {isEs ? "Asignar a" : "Assign to"}
                </label>

                {/* Badges for selected assignees */}
                <div className="flex flex-wrap gap-2 mb-3">
                  {assignedTo.length > 0 && assignedTo.map((assigneeId) => {
                    const member = teamMembers.find(m => m.uid === assigneeId);
                    if (!member) return null;
                    const name = member.profile?.displayName || member.profile?.email || member.uid;
                    return (
                      <div
                        key={assigneeId}
                        className="flex items-center gap-2 bg-blue-500/10 border border-blue-500/20 text-blue-400 px-3 py-1.5 rounded-full text-xs font-semibold"
                      >
                        <span className="truncate max-w-[150px]">{name}{member.uid === firebaseUser?.uid ? (isEs ? " (Tú)" : " (You)") : ""}</span>
                        <button
                          onClick={() => setAssignedTo(assignedTo.filter((id) => id !== assigneeId))}
                          className="text-blue-400/70 hover:text-blue-400 transition-colors flex items-center shrink-0"
                        >
                          <span className="material-symbols-outlined text-[14px]">close</span>
                        </button>
                      </div>
                    );
                  })}
                  {assignedTo.length === 0 && (
                    <span className="text-xs text-slate-500 italic px-1 py-1.5">{isEs ? "Sin asignar" : "Unassigned"}</span>
                  )}
                </div>

                {/* Dropdown to add */}
                {teamMembers.filter(m => !assignedTo.includes(m.uid)).length > 0 && (
                  <select
                    onChange={(e) => {
                      if (e.target.value && !assignedTo.includes(e.target.value)) {
                        setAssignedTo([...assignedTo, e.target.value]);
                      }
                      e.target.value = "";
                    }}
                    className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm outline-none focus:bg-white dark:focus:bg-white/5 focus:border-blue-500/50 transition-all appearance-none cursor-pointer"
                    value=""
                  >
                    <option value="" disabled className="bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                      {isEs ? "Añadir asignado..." : "Add assignee..."}
                    </option>
                    {teamMembers
                      .filter(m => !assignedTo.includes(m.uid))
                      .map((m) => (
                        <option key={m.uid} value={m.uid} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                          {m.profile?.displayName || m.profile?.email || m.uid}
                          {m.uid === firebaseUser?.uid
                            ? ` (${isEs ? "Tú" : "You"})`
                            : ""}
                        </option>
                      ))}
                  </select>
                )}
              </div>
            )}

            {/* Due Date, Time & Energy */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              <div>
                <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-2 block">
                  {isEs ? "Fecha" : "Due Date"}
                </label>
                <input
                  type="datetime-local"
                  value={(() => {
                    if (dueDateIso) {
                      const d = new Date(dueDateIso);
                      if (!isNaN(d.getTime())) {
                        const YYYY = d.getFullYear();
                        const MM = String(d.getMonth() + 1).padStart(2, "0");
                        const DD = String(d.getDate()).padStart(2, "0");
                        const hh = String(d.getHours()).padStart(2, "0");
                        const mm = String(d.getMinutes()).padStart(2, "0");
                        return `${YYYY}-${MM}-${DD}T${hh}:${mm}`;
                      }
                    }
                    if (dueDate && dueDate.includes("T"))
                      return dueDate.substring(0, 16);
                    return "";
                  })()}
                  onChange={(e) => {
                    if (e.target.value) {
                      const d = new Date(e.target.value);
                      const formatted = d.toLocaleDateString(
                        isEs ? "es-MX" : "en-US",
                        {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        },
                      );
                      setDueDate(formatted);
                      setDueDateIso(d.toISOString());
                    } else {
                      setDueDate("");
                      setDueDateIso("");
                    }
                  }}
                  className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 transition-all"
                />
                {dueDate && !dueDateIso && !dueDate.includes("T") && (
                  <p className="text-xs text-cyan-400 mt-1 px-1">{dueDate}</p>
                )}
              </div>
              <div>
                <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-2 block">
                  {isEs ? "Tiempo Est." : "Est. Time"}
                </label>
                <select
                  value={estimatedTime}
                  onChange={(e) => setEstimatedTime(e.target.value)}
                  className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 transition-all appearance-none cursor-pointer"
                >
                  {timeOptions.map((t) => (
                    <option key={t} value={t} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                      {t || (isEs ? "Sin estimar" : "No estimate")}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-amber-400/80 font-semibold uppercase tracking-wider mb-2 block flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">bolt</span>
                  {isEs ? "Energía" : "Energy"}
                </label>
                <input
                  type="number"
                  min="1"
                  max="12"
                  value={energyLevel}
                  onChange={(e) => {
                    let val = parseInt(e.target.value) || 1;
                    if (val > 12) val = 12;
                    if (val < 1) val = 1;
                    setEnergyLevel(val);
                  }}
                  className="w-full bg-amber-500/5 border border-amber-500/20 text-amber-400 rounded-xl px-4 py-3 text-sm outline-none focus:border-amber-400/50 transition-all text-center font-bold"
                />
              </div>
            </div>

            {/* Google Calendar Sync Widget */}
            {(() => {
              const hasToken = !!getCalendarAccessToken();
              const wasConnected =
                localStorage.getItem("flow_gcal_connected") === "true";
              const shouldPrompt =
                dueDate &&
                !hasToken &&
                (wasConnected ||
                  localStorage.getItem("flow_gcal_dismissed") !== "true");

              if (!shouldPrompt) return null;

              return (
                <div className="mb-6 p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-indigo-400 mt-0.5 text-[20px]">
                      calendar_month
                    </span>
                    <div className="flex-1">
                      <h4 className="text-sm font-semibold text-indigo-400 mb-1">
                        {isEs
                          ? wasConnected
                            ? "Reconecta tu Calendar"
                            : "Sincronizar con Google Calendar"
                          : wasConnected
                            ? "Reconnect your Calendar"
                            : "Sync with Google Calendar"}
                      </h4>
                      <p className="text-[11px] text-slate-300 leading-relaxed uppercase tracking-wide">
                        {isEs
                          ? wasConnected
                            ? "Tu sesión expiró. Reconecta para sincronizar."
                            : "Conecta tu cuenta para enviar esta tarea a tu calendario."
                          : wasConnected
                            ? "Session expired. Reconnect to sync."
                            : "Connect your account to send this task to your calendar."}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 justify-end mt-1">
                    {!wasConnected && (
                      <button
                        type="button"
                        onClick={handleDismissCalendar}
                        className="text-[11px] font-bold text-slate-400 hover:text-white transition-colors px-3 py-1.5 rounded-lg hover:bg-white/5 uppercase tracking-wider"
                      >
                        {isEs ? "Ignorar" : "Dismiss"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleConnectCalendar}
                      className="text-[11px] font-bold text-white bg-indigo-500 hover:bg-indigo-600 transition-colors px-4 py-1.5 rounded-lg shadow-[0_0_15px_rgba(99,102,241,0.3)] uppercase tracking-wider flex items-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        sync
                      </span>
                      {isEs ? "Conectar" : "Connect"}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Dependencies Section */}
            {task.id && (
              <div className="mt-8 mb-6 pt-6 border-t border-slate-200 dark:border-white/5">
                <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-4 block flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[14px] text-blue-400">
                    link
                  </span>
                  {isEs
                    ? "Dependencias (Bloqueada por...)"
                    : "Dependencies (Blocked By...)"}
                </label>
                <div className="flex flex-col gap-2 mb-4">
                  {dependencies.length > 0 &&
                    dependencies.map((depId) => {
                      const depTask = tasks.find((t) => t.id === depId);
                      if (!depTask) return null;
                      return (
                        <div
                          key={depId}
                          className="flex flex-row items-center justify-between glass-panel p-2 rounded-xl"
                        >
                          <div className="flex items-center gap-3">
                            <span className="material-symbols-outlined text-sm text-slate-400">
                              link
                            </span>
                            <span
                              className={`text-sm ${depTask.completed ? "line-through text-slate-500" : "text-slate-700 dark:text-slate-200"}`}
                            >
                              {depTask.title}
                            </span>
                          </div>
                          <button
                            onClick={() =>
                              setDependencies(
                                dependencies.filter((id) => id !== depId),
                              )
                            }
                            className="text-slate-500 hover:text-red-400 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              close
                            </span>
                          </button>
                        </div>
                      );
                    })}
                  {dependencies.length === 0 && (
                    <p className="text-xs text-slate-500 italic py-1">
                      {isEs
                        ? "Ninguna dependencia añadida."
                        : "No dependencies added."}
                    </p>
                  )}
                </div>
                <select
                  onChange={(e) => {
                    if (
                      e.target.value &&
                      !dependencies.includes(e.target.value)
                    ) {
                      setDependencies([...dependencies, e.target.value]);
                    }
                    e.target.value = ""; // reset selection
                  }}
                  className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm outline-none focus:bg-white dark:focus:bg-white/5 focus:border-blue-500/50 transition-all appearance-none cursor-pointer"
                  value=""
                >
                  <option
                    value=""
                    disabled
                    className="bg-white dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                  >
                    {isEs ? "Añadir dependencia..." : "Add dependency..."}
                  </option>
                  {tasks
                    .filter(
                      (t) => t.id !== task.id && !dependencies.includes(t.id),
                    )
                    .map((t) => (
                      <option key={t.id} value={t.id} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                        {t.title}{" "}
                        {t.completed
                          ? `(${isEs ? "Completada" : "Completed"})`
                          : ""}
                      </option>
                    ))}
                </select>
              </div>
            )}

            {/* Subtasks Section */}
            {task.id && (
              <div className="mt-8 mb-6 pt-6 border-t border-slate-200 dark:border-white/5">
                <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-4 block flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[14px] text-emerald-400">
                    check_box
                  </span>
                  {isEs ? "Subtareas" : "Subtasks"}
                </label>
                <div className="flex flex-col gap-2 mb-4">
                  {subtasks.map((st) => (
                    <div
                      key={st.id}
                      className="flex flex-row items-center justify-between glass-panel p-2 rounded-xl"
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={st.completed}
                          onChange={() => {
                            const updated = subtasks.map((s) =>
                              s.id === st.id
                                ? { ...s, completed: !s.completed }
                                : s,
                            );
                            setSubtasks(updated);
                          }}
                          className="size-4 rounded border-slate-600 bg-transparent text-emerald-500 focus:ring-emerald-500/30 cursor-pointer"
                        />
                        <span
                          className={`text-sm ${st.completed ? "line-through text-slate-500" : "text-slate-700 dark:text-slate-200"}`}
                        >
                          {st.title}
                        </span>
                      </div>
                      <button
                        onClick={() =>
                          setSubtasks(subtasks.filter((s) => s.id !== st.id))
                        }
                        className="text-slate-500 hover:text-red-400 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          close
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2 items-center">
                  <input
                    value={newSubtaskTitle}
                    onChange={(e) => setNewSubtaskTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newSubtaskTitle.trim()) {
                        e.preventDefault();
                        setSubtasks([
                          ...subtasks,
                          {
                            id: crypto.randomUUID(),
                            title: newSubtaskTitle.trim(),
                            completed: false,
                          },
                        ]);
                        setNewSubtaskTitle("");
                      }
                    }}
                    placeholder={
                      isEs ? "Añadir nueva subtarea..." : "Add new subtask..."
                    }
                    className="flex-1 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white text-sm outline-none focus:bg-white dark:focus:bg-white/5 focus:border-emerald-500/50 transition-all"
                  />
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      if (newSubtaskTitle.trim()) {
                        setSubtasks([
                          ...subtasks,
                          {
                            id: crypto.randomUUID(),
                            title: newSubtaskTitle.trim(),
                            completed: false,
                          },
                        ]);
                        setNewSubtaskTitle("");
                      }
                    }}
                    disabled={!newSubtaskTitle.trim()}
                    className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center hover:bg-emerald-500/30 transition-colors disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      add
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Dependencies / Blockers Section */}
            <div className="mt-8 mb-6">
              <label className="text-xs text-rose-400 font-semibold uppercase tracking-wider mb-4 flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[14px]">
                  lock
                </span>
                {isEs ? "Dependencias (Bloqueada por)" : "Dependencies (Blocked by)"}
              </label>

              <div className="flex flex-col gap-2 mb-3">
                {dependencies.map((depId) => {
                  const depTask = tasks.find(t => t.id === depId);
                  if (!depTask) return null;
                  return (
                    <div key={depId} className="flex justify-between items-center bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
                      <span className={`text-sm ${depTask.completed ? "text-slate-500 line-through" : "text-rose-400 font-medium"} truncate flex-1`}>
                        <span className="material-symbols-outlined text-[14px] mr-2 align-text-bottom">
                          {depTask.completed ? "lock_open" : "lock"}
                        </span>
                        {depTask.title}
                      </span>
                      <button
                        onClick={(e) => {
                          e.preventDefault();
                          setDependencies(dependencies.filter(id => id !== depId));
                        }}
                        className="text-slate-500 hover:text-red-400 transition-colors ml-2"
                      >
                        <span className="material-symbols-outlined text-[16px]">close</span>
                      </button>
                    </div>
                  );
                })}
              </div>

              <select
                className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white text-sm outline-none focus:bg-white dark:focus:bg-white/5 focus:border-rose-400/50 transition-all appearance-none cursor-pointer"
                value=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && !dependencies.includes(val)) {
                    setDependencies([...dependencies, val]);
                  }
                }}
              >
                <option value="" disabled className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                  {isEs ? "+ Añadir una tarea bloqueante" : "+ Add a blocking task"}
                </option>
                {tasks
                  .filter(t => t.id !== task.id && !t.completed && !dependencies.includes(t.id))
                  .map(t => (
                    <option key={t.id} value={t.id} className="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-700 dark:text-slate-200">
                      {t.project ? `[${t.project}] ` : ''}{t.title}
                    </option>
                  ))}
              </select>
            </div>

            {/* File Attachments Section */}
            {task.id && (
              <div className="mt-8 mb-6 pt-6 border-t border-slate-200 dark:border-white/5">
                <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-4 block flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[14px] text-teal-400">
                    attach_file
                  </span>
                  {isEs ? "Archivos Adjuntos" : "Attachments"}
                </label>

                {/* Existing attachments */}
                {attachments.length > 0 && (
                  <div className="grid grid-cols-2 gap-2 mb-4">
                    {attachments.map((att) => (
                      <div key={att.id} className="relative group">
                        {isImageType(att.type) ? (
                          <a href={att.url} target="_blank" rel="noopener noreferrer" className="block">
                            <img
                              src={att.url}
                              alt={att.name}
                              className="w-full h-24 object-cover rounded-xl border border-slate-200 dark:border-white/10 hover:border-teal-400/50 transition-all"
                            />
                            <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[9px] px-1.5 py-0.5 rounded-md truncate max-w-[90%]">
                              {att.name}
                            </span>
                          </a>
                        ) : (
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-3 hover:border-teal-400/50 transition-all h-24"
                          >
                            <span className="material-symbols-outlined text-teal-400 text-[20px] shrink-0">description</span>
                            <div className="flex-1 min-w-0">
                              <p className="text-xs text-slate-700 dark:text-slate-200 font-medium truncate">{att.name}</p>
                              <p className="text-[10px] text-slate-500">{formatFileSize(att.size)}</p>
                            </div>
                          </a>
                        )}
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            setAttachments(attachments.filter((a) => a.id !== att.id));
                          }}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-red-500/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <span className="material-symbols-outlined text-[14px]">close</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Upload buttons */}
                <div className="flex gap-2">
                  <input
                    ref={taskFileInputRef}
                    type="file"
                    accept={ACCEPTED_FILE_TYPES}
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || !firebaseUser) return;
                      if (file.size > MAX_FILE_SIZE) {
                        alert(isEs ? `El archivo excede el límite de ${formatFileSize(MAX_FILE_SIZE)}` : `File exceeds ${formatFileSize(MAX_FILE_SIZE)} limit`);
                        return;
                      }
                      setIsUploadingTaskFile(true);
                      try {
                        const att = await uploadTaskAttachment(task.id, file, firebaseUser.uid);
                        setAttachments((prev) => [...prev, att]);
                      } catch (err) {
                        console.error("Upload failed:", err);
                        alert(isEs ? "Error al subir archivo" : "Upload failed");
                      } finally {
                        setIsUploadingTaskFile(false);
                        e.target.value = "";
                      }
                    }}
                  />
                  <input
                    ref={taskCameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || !firebaseUser) return;
                      if (file.size > MAX_FILE_SIZE) {
                        alert(isEs ? `El archivo excede el límite de ${formatFileSize(MAX_FILE_SIZE)}` : `File exceeds ${formatFileSize(MAX_FILE_SIZE)} limit`);
                        return;
                      }
                      setIsUploadingTaskFile(true);
                      try {
                        const att = await uploadTaskAttachment(task.id, file, firebaseUser.uid);
                        setAttachments((prev) => [...prev, att]);
                      } catch (err) {
                        console.error("Camera upload failed:", err);
                        alert(isEs ? "Error al subir foto" : "Camera upload failed");
                      } finally {
                        setIsUploadingTaskFile(false);
                        e.target.value = "";
                      }
                    }}
                  />
                  <button
                    onClick={() => taskFileInputRef.current?.click()}
                    disabled={isUploadingTaskFile}
                    className="flex-1 flex items-center justify-center gap-2 bg-teal-500/10 border border-teal-500/20 text-teal-400 rounded-xl px-4 py-2.5 text-xs font-semibold hover:bg-teal-500/20 transition-all disabled:opacity-50"
                  >
                    {isUploadingTaskFile ? (
                      <span className="material-symbols-outlined text-[16px] animate-spin">progress_activity</span>
                    ) : (
                      <span className="material-symbols-outlined text-[16px]">upload_file</span>
                    )}
                    {isEs ? "Subir archivo" : "Upload file"}
                  </button>
                  <button
                    onClick={() => taskCameraInputRef.current?.click()}
                    disabled={isUploadingTaskFile}
                    className="flex items-center justify-center gap-2 bg-teal-500/10 border border-teal-500/20 text-teal-400 rounded-xl px-4 py-2.5 text-xs font-semibold hover:bg-teal-500/20 transition-all disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[16px]">photo_camera</span>
                  </button>
                </div>
              </div>
            )}

            {/* Comments Section */}
            {task.id && (
              <div className="mt-8 mb-6 pt-6 border-t border-slate-200 dark:border-white/5">
                <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider mb-4 block flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[14px] text-purple-400">
                    forum
                  </span>
                  {isEs ? "Comentarios / Actividad" : "Comments / Activity"}
                </label>
                <div className="flex flex-col gap-3 mb-4 max-h-48 overflow-y-auto pr-2 custom-scrollbar">
                  {task.comments && task.comments.length > 0 ? (
                    task.comments.map((comment) => {
                      const isMe = comment.userId === firebaseUser?.uid;
                      const authorProfile = teamMembersCache[comment.userId];
                      const authorName = isMe
                        ? isEs
                          ? "Tú"
                          : "You"
                        : authorProfile?.displayName || "Alguien";
                      const date = new Date(
                        comment.timestamp,
                      ).toLocaleDateString(isEs ? "es-MX" : "en-US", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                      if (comment.isSystem) {
                        return (
                          <div key={comment.id} className="flex justify-center my-1 w-full">
                            <span className="text-[10px] text-slate-500 font-medium italic bg-white/5 py-1 px-3 rounded-full text-center">
                              <b className="text-slate-400 font-semibold">{authorName}</b> {comment.text} • {date}
                            </span>
                          </div>
                        );
                      }

                      const att = (comment as any).attachment;

                      return (
                        <div
                          key={comment.id}
                          className={`flex flex-col gap-1 ${isMe ? "items-end" : "items-start"}`}
                        >
                          <span className="text-[10px] text-slate-500 font-medium">
                            {authorName} • {date}
                          </span>
                          <div
                            className={`px-3 py-2 rounded-2xl text-sm max-w-[85%] ${isMe ? "bg-primary/20 text-white rounded-br-sm" : "glass-panel border border-white/5 text-slate-700 dark:text-slate-200 rounded-bl-sm"}`}
                          >
                            {/* Attachment in comment */}
                            {att && (
                              <div className="mb-1.5">
                                {isImageType(att.type) ? (
                                  <a href={att.url} target="_blank" rel="noopener noreferrer">
                                    <img src={att.url} alt={att.name} className="max-w-full max-h-40 rounded-lg border border-white/10" />
                                  </a>
                                ) : (
                                  <a
                                    href={att.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1.5 text-teal-400 hover:text-teal-300 transition-colors text-xs font-medium"
                                  >
                                    <span className="material-symbols-outlined text-[14px]">description</span>
                                    <span className="truncate max-w-[180px]">{att.name}</span>
                                    <span className="text-[10px] text-slate-500">({formatFileSize(att.size)})</span>
                                  </a>
                                )}
                              </div>
                            )}
                            {comment.text && comment.text.split(/(@\w+)/g).map((part: string, i: number) => {
                              if (part.startsWith('@')) {
                                return <span key={i} className="text-purple-300 font-semibold">{part}</span>;
                              }
                              return part;
                            })}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-slate-500 italic text-center py-2">
                      {isEs ? "No hay comentarios aún." : "No comments yet."}
                    </p>
                  )}
                </div>

                {/* Comment attachment preview */}
                {commentAttachment && (
                  <div className="mb-2 flex items-center gap-2 bg-purple-500/10 border border-purple-500/20 rounded-xl px-3 py-2">
                    {isImageType(commentAttachment.type) ? (
                      <img src={commentAttachment.url} alt={commentAttachment.name} className="w-10 h-10 object-cover rounded-lg" />
                    ) : (
                      <span className="material-symbols-outlined text-teal-400 text-[18px]">description</span>
                    )}
                    <span className="text-xs text-slate-700 dark:text-slate-200 truncate flex-1">{commentAttachment.name}</span>
                    <button
                      onClick={() => setCommentAttachment(null)}
                      className="text-slate-500 hover:text-red-400 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">close</span>
                    </button>
                  </div>
                )}

                <div className="flex gap-2 items-center">
                  <input
                    ref={commentFileInputRef}
                    type="file"
                    accept={ACCEPTED_FILE_TYPES}
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file || !firebaseUser) return;
                      if (file.size > MAX_FILE_SIZE) {
                        alert(isEs ? `El archivo excede el límite de ${formatFileSize(MAX_FILE_SIZE)}` : `File exceeds ${formatFileSize(MAX_FILE_SIZE)} limit`);
                        return;
                      }
                      setIsUploadingCommentFile(true);
                      try {
                        const att = await uploadCommentAttachment(task.id, file, firebaseUser.uid);
                        setCommentAttachment(att);
                      } catch (err) {
                        console.error("Comment attachment upload failed:", err);
                        alert(isEs ? "Error al adjuntar archivo" : "Attachment upload failed");
                      } finally {
                        setIsUploadingCommentFile(false);
                        e.target.value = "";
                      }
                    }}
                  />
                  <button
                    onClick={() => commentFileInputRef.current?.click()}
                    disabled={isUploadingCommentFile}
                    className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-400 flex items-center justify-center hover:bg-teal-500/10 hover:text-teal-400 hover:border-teal-500/20 transition-all disabled:opacity-50 shrink-0"
                    title={isEs ? "Adjuntar archivo" : "Attach file"}
                  >
                    {isUploadingCommentFile ? (
                      <span className="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>
                    ) : (
                      <span className="material-symbols-outlined text-[18px]">attach_file</span>
                    )}
                  </button>
                  <input
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (newComment.trim() || commentAttachment)) {
                        e.preventDefault();
                        const attData = commentAttachment ? { id: commentAttachment.id, name: commentAttachment.name, url: commentAttachment.url, type: commentAttachment.type, size: commentAttachment.size } : undefined;
                        addCommentToTask(task.id, newComment, attData);
                        setNewComment("");
                        setCommentAttachment(null);
                      }
                    }}
                    placeholder={
                      isEs ? "Escribe un comentario..." : "Write a comment..."
                    }
                    className="flex-1 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white text-sm outline-none focus:bg-white dark:focus:bg-white/5 focus:border-purple-500/50 transition-all"
                  />
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      if (newComment.trim() || commentAttachment) {
                        const attData = commentAttachment ? { id: commentAttachment.id, name: commentAttachment.name, url: commentAttachment.url, type: commentAttachment.type, size: commentAttachment.size } : undefined;
                        addCommentToTask(task.id, newComment, attData);
                        setNewComment("");
                        setCommentAttachment(null);
                      }
                    }}
                    disabled={!newComment.trim() && !commentAttachment}
                    className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center hover:bg-purple-500/30 transition-colors disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      send
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Lazaro Collision Warning */}
            <AnimatePresence>
              {showCollisionWarning && suggestedDate && (
                <motion.div
                  initial={{ opacity: 0, height: 0, scale: 0.95 }}
                  animate={{ opacity: 1, height: "auto", scale: 1 }}
                  exit={{ opacity: 0, height: 0, scale: 0.95 }}
                  className="glass-card bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 my-2 overflow-hidden"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]">psychiatry</span>
                    </div>
                    <div className="flex-1">
                      <h4 className="text-amber-400 font-bold mb-1">
                        {isEs ? "Edén Sugiere Reprogramar" : "Eden Suggests Rescheduling"}
                      </h4>
                      <p className="text-amber-400/80 text-sm mb-3">
                        {isEs
                          ? "Sobrecarga de energía detectada. Tienes muchas tareas para ese día. Basado en tu límite, podrías estar más enfocado moviendo esto al:"
                          : "Energy overload detected. You have a lot planned for that day. Based on your limits, you might be more focused by moving this to:"}
                        <strong className="ml-1 text-slate-900 dark:text-white">{new Date(suggestedDate + "T12:00:00Z").toLocaleDateString(isEs ? "es-MX" : "en-US", { weekday: 'long', month: 'short', day: 'numeric' })}</strong>
                      </p>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setDueDate(suggestedDate);
                            setShowCollisionWarning(false);
                          }}
                          className="bg-amber-500 hover:bg-amber-600 text-white shadow-lg text-xs font-bold px-4 py-2 rounded-xl transition-all"
                        >
                          {isEs ? "Aceptar Sugerencia" : "Accept Suggestion"}
                        </button>
                        <button
                          onClick={executeSave}
                          className="bg-white/5 hover:bg-white/10 text-white text-xs font-bold px-4 py-2 rounded-xl transition-all"
                        >
                          {isEs ? "Guardar de todos modos" : "Save anyway"}
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Actions */}
            {task.seriesId && (
              <div className="pt-4 border-t border-slate-200 dark:border-white/5 mt-4">
                <label className="flex items-center gap-3 cursor-pointer p-3 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 transition-colors">
                  <input
                    type="checkbox"
                    checked={applyToSeries}
                    onChange={(e) => setApplyToSeries(e.target.checked)}
                    className="w-5 h-5 rounded text-indigo-500 bg-white dark:bg-white/10 border-slate-200 dark:border-white/20 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                      {isEs ? "Aplicar cambios a la serie" : "Apply to entire series"}
                    </span>
                    <span className="text-xs text-indigo-500/70">
                      {isEs ? "Guardar o eliminar afectará a todas las repeticiones futuras" : "Saving or deleting will affect all future repetitions"}
                    </span>
                  </div>
                </label>
              </div>
            )}

            <div className={`flex justify-between items-center ${task.seriesId ? "pt-4" : "pt-4 border-t border-slate-200 dark:border-white/5 mt-4"}`}>
              {task.id && (
                <button
                  onClick={handleDelete}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold transition-all ${isDeleting ? "bg-red-600 text-white shadow-md" : "text-slate-400 hover:text-red-400 hover:bg-red-500/10"}`}
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {isDeleting ? "delete_forever" : "delete"}
                  </span>
                  {isDeleting ? (isEs ? "Confirmar" : "Confirm") : (isEs ? "Eliminar" : "Delete")}
                </button>
              )}
              <div className="flex gap-3">
                <button
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-all"
                >
                  {isEs ? "Cancelar" : "Cancel"}
                </button>
                <button
                  onClick={handleSave}
                  className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-primary to-blue-400 text-white text-sm font-semibold shadow-lg shadow-primary/30 hover:shadow-primary/50 transition-all hover:-translate-y-0.5"
                >
                  {isEs ? "Guardar" : "Save"}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </>
    </AnimatePresence >
  );
}
