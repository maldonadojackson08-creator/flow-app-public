import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "../store/useStore";
import {
  addTaskToFirestore,
  createTaskAssignedNotification,
} from "../services/firestoreService";
import { useTranslation } from "../useTranslation";
import { FeatureIntroModal } from "./FeatureIntroModal";
import {
  getCalendarAccessToken,
} from "../services/googleCalendarService";
import { loginWithGoogle } from "../services/authService";
import * as chrono from "chrono-node";

export function MagicModal() {
  const {
    isAddModalOpen,
    setAddModalOpen,
    firebaseUser,
    customLists,
    language,
    teams,
    teamMembersCache,
    addModalDateIso,
  } = useStore();
  const { t } = useTranslation();
  const isEs = language === "es";
  const [inputValue, setInputValue] = useState("");
  const dateInputRef = useRef<HTMLInputElement>(null);
  const [, setForceRender] = useState(0);

  // AI Parsing Simulation
  const [detectedDate, setDetectedDate] = useState<string | null>(null);
  const [detectedDateIso, setDetectedDateIso] = useState<string | null>(null);
  const [detectedProject, setDetectedProject] = useState<string | null>(null);
  const [detectedPriority, setDetectedPriority] = useState<
    "low" | "med" | "high"
  >("low");
  const [detectedEstimatedTime, setDetectedEstimatedTime] = useState<
    string | null
  >(null);
  const [detectedEnergy, setDetectedEnergy] = useState<number>(1);
  const [detectedIntervalHours, setDetectedIntervalHours] = useState<number | null>(null);
  const [detectedIntervalMinutes, setDetectedIntervalMinutes] = useState<number | null>(null);

  // Team & Assignee
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [selectedAssignee, setSelectedAssignee] = useState<string | null>(null);

  const selectedTeam = teams.find((t) => t.id === selectedTeamId);
  const teamMembers = selectedTeam
    ? selectedTeam.members
      .map((uid) => ({ uid, profile: teamMembersCache[uid] }))
      .filter((m) => m.profile)
    : [];

  // Build project options dynamically from custom lists
  const projectOptions: (string | null)[] = [
    null,
    ...customLists.map((l) => l.name),
    "Work",
    "Personal",
  ];

  // Sync incoming external date (from CalendarView)
  useEffect(() => {
    if (isAddModalOpen && addModalDateIso) {
      setDetectedDateIso(addModalDateIso);
      setDetectedDate("Selected"); // Magic parser tag
    } else if (!isAddModalOpen) {
      setDetectedDate(null);
      setDetectedDateIso(null);
    }
  }, [isAddModalOpen, addModalDateIso]);

  // Simple parser effect (Spanish + English)
  useEffect(() => {
    let text = inputValue.toLowerCase();

    // Date parser
    if (text.includes("mañana") || text.includes("tomorrow")) {
      setDetectedDate("Tomorrow");
      const d = new Date();
      d.setDate(d.getDate() + 1);
      setDetectedDateIso(d.toISOString());
    } else if (text.includes("hoy") || text.includes("today")) {
      setDetectedDate("Today");
      setDetectedDateIso(new Date().toISOString());
    } else if (!detectedDate?.includes("-") && !detectedDate?.includes("/")) {
      // Unset only if not a valid formatted picker date to avoid resetting it
      setDetectedDate(null);
      setDetectedDateIso(null);
    }

    // Project parser — detect #listname for custom lists
    let foundProject: string | null = null;
    for (const list of customLists) {
      if (text.includes("#" + list.name.toLowerCase())) {
        foundProject = list.name;
        break;
      }
    }
    if (!foundProject) {
      if (text.includes("#trabajo") || text.includes("#work"))
        foundProject = "Work";
      else if (text.includes("#personal")) foundProject = "Personal";
    }
    setDetectedProject(foundProject);

    // Priority parser
    if (
      text.includes("urgente") ||
      text.includes("urgent") ||
      text.includes("alta")
    )
      setDetectedPriority("high");
    else if (text.includes("importante") || text.includes("important"))
      setDetectedPriority("med");
    else setDetectedPriority("low");

    // General text assignment

    // Energy Parser — detect (energy: nr) or (energia: nr) or #energy nr
    const energyMatch = text.match(
      /(?:\(energ(?:y|ía)\s*:\s*|\#energ(?:y|ía)\s*)(\d+)/i,
    );
    if (energyMatch) {
      let energyValue = parseInt(energyMatch[1], 10);
      if (energyValue > 12) energyValue = 12; // Cap at daily limit
      setDetectedEnergy(energyValue);
      text = text
        .replace(energyMatch[0], "")
        .replace(/\(\s*\)/, "")
        .trim();
    } else {
      setDetectedEnergy(1);
    }

    // Interval Parser — detect "cada X horas" or "cada X minutos"
    const intervalHoursMatch = text.match(/cada\s+(\d+)\s+horas?/i) || text.match(/every\s+(\d+)\s+hours?/i);
    const intervalMinutesMatch = text.match(/cada\s+(\d+)\s+minutos?/i) || text.match(/every\s+(\d+)\s+minutes?/i);
    const dailyMatch = text.match(/todos los d[ií]as/i) || text.match(/cada d[ií]a/i) || text.match(/diario/i) || text.match(/diariamente/i) || text.match(/every day/i) || text.match(/daily/i);

    if (dailyMatch) {
      setDetectedIntervalHours(24);
      setDetectedIntervalMinutes(null);
    } else if (intervalHoursMatch) {
      const hours = parseInt(intervalHoursMatch[1], 10);
      if (hours > 0 && hours <= 24) {
        setDetectedIntervalHours(hours);
      } else {
        setDetectedIntervalHours(null);
      }
      setDetectedIntervalMinutes(null);
    } else if (intervalMinutesMatch) {
      const mins = parseInt(intervalMinutesMatch[1], 10);
      if (mins > 0 && mins <= 24 * 60) {
        setDetectedIntervalMinutes(mins);
      } else {
        setDetectedIntervalMinutes(null);
      }
      setDetectedIntervalHours(null);
    } else {
      setDetectedIntervalHours(null);
      setDetectedIntervalMinutes(null);
    }

    // Team/Assignee parser — detect @name
    if (selectedTeamId && teamMembers.length > 0) {
      const atMatch = text.match(/@(\S+)/);
      if (atMatch) {
        const name = atMatch[1];
        const found = teamMembers.find(
          (m) =>
            m.profile?.displayName?.toLowerCase().includes(name) ||
            m.profile?.email?.toLowerCase().includes(name),
        );
        if (found) setSelectedAssignee(found.uid);
      }
    }
  }, [inputValue]);

  const handleCreate = async () => {
    if (!inputValue.trim() || !firebaseUser) return;

    // Clean title: remove hashtags (including accented chars), date keywords, @mentions, and intervals
    const title =
      inputValue
        .replace(/#[\wáéíóúñü]+/gi, "")
        .replace(/@\S+/gi, "")
        .replace(
          /(mañana|tomorrow|hoy|today|urgente|urgent|importante|important|alta)/gi,
          "",
        )
        .replace(/cada\s+\d+\s+horas?/gi, "")
        .replace(/every\s+\d+\s+hours?/gi, "")
        .replace(/cada\s+\d+\s+minutos?/gi, "")
        .replace(/every\s+\d+\s+minutes?/gi, "")
        .replace(/todos los d[ií]as/gi, "")
        .replace(/cada d[ií]a/gi, "")
        .replace(/diario/gi, "")
        .replace(/diariamente/gi, "")
        .replace(/every day/gi, "")
        .replace(/daily/gi, "")
        .trim() || inputValue;

    // Calendar sync is now handled purely proactively via the inline UI widget
    // before they click Create, to avoid the browser blocking the async Popup.

    if (detectedIntervalHours || detectedIntervalMinutes) {
      const isMinutes = !!detectedIntervalMinutes;
      const intervalVal = isMinutes ? detectedIntervalMinutes! : detectedIntervalHours!;
      let reps = isMinutes ? Math.floor((24 * 60) / intervalVal) : Math.floor(24 / intervalVal);

      // If interval is 24 hours (daily), create 30 occurrences (a month ahead)
      if (!isMinutes && intervalVal >= 24) {
        reps = 30;
      }

      const maxReps = Math.min(reps, 50); // Cap at 50 to avoid creating thousands of tasks

      const baseMs = detectedDateIso ? new Date(detectedDateIso).getTime() : Date.now();
      const newSeriesId = crypto.randomUUID();

      const promises = [];
      for (let i = 0; i < maxReps; i++) {
        const addMs = isMinutes ? intervalVal * 60 * 1000 : intervalVal * 3600 * 1000;
        const d = new Date(baseMs + i * addMs);
        const formattedDate = d.toLocaleDateString(
          isEs ? "es-MX" : "en-US",
          { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }
        );
        promises.push(addTaskToFirestore({
          title,
          completed: false,
          priority: detectedPriority,
          project: detectedProject || undefined,
          dueDate: formattedDate,
          dueDateIso: d.toISOString(),
          estimatedTime: detectedEstimatedTime || undefined,
          ownerId: firebaseUser.uid,
          teamId: selectedTeamId || undefined,
          assignedTo: selectedAssignee ? [selectedAssignee] : undefined,
          energyLevel: detectedEnergy,
          seriesId: newSeriesId,
          recurringInterval: intervalVal,
          recurringUnit: isMinutes ? "minutes" : "hours",
          isLastInSeries: i === maxReps - 1
        }));
      }
      await Promise.all(promises);
    } else {
      // Free-form NLP parsing for multiple dates and sub-tasks
      const promises = [];
      const subTasksRaw = inputValue.split(/,?\s*tambi[eé]n\s+(?:que\s+)?|,?\s+adem[aá]s\s+(?:que\s+)?/i);

      for (const sub of subTasksRaw) {
        // En español, chrono puede dividir "lunes a las 10" y "de la mañana". Ayudamos cambiando un poco el texto
        const normalizedSub = sub
          .replace(/de la ma[ñn]ana/gi, "am")
          .replace(/de la tarde/gi, "pm")
          .replace(/de la noche/gi, "pm");

        let parsedResults = isEs ? chrono.es.parse(normalizedSub) : chrono.en.parse(normalizedSub);

        // Filter out stray "mañana", "tarde", "noche", "hoy" standalone results that chrono creates
        parsedResults = parsedResults.filter((r: any) => {
          const t = r.text.toLowerCase().trim();
          return t !== "mañana" && t !== "tarde" && t !== "noche" && t !== "hoy";
        });

        let cleanTitle = sub;

        if (parsedResults.length > 0) {
          const originalParsed = isEs ? chrono.es.parse(sub) : chrono.en.parse(sub);
          originalParsed.forEach((r: any) => {
            cleanTitle = cleanTitle.replace(r.text, "");
          });
        }

        cleanTitle = cleanTitle
          .replace(/recu[eé]rdame\s*(que)?\s*/gi, "")
          .replace(/tengo que\s*/gi, "")
          .replace(/el d[ií]a de\s*/gi, "")
          .replace(/el d[ií]a\s*/gi, "")
          .replace(/el pr[oó]ximo\s*/gi, "")
          .replace(/#[\wáéíóúñü]+/gi, "")
          .replace(/@\S+/gi, "")
          .replace(/(mañana|tomorrow|hoy|today|urgente|urgent|importante|important|alta)/gi, "");

        cleanTitle = cleanTitle
          .replace(/[,;:]/g, " ")
          .replace(/^(el|la|los|las|y|o|a las)\s+/ig, "")
          .replace(/\b(el|la|los|las|y|o|a|las|al|a la|de)\b/ig, "")
          .replace(/\s+/g, " ")
          .trim();

        if (!cleanTitle) cleanTitle = title;

        // Strip capitalizing start for nicer look
        if (cleanTitle) {
          cleanTitle = cleanTitle.charAt(0).toUpperCase() + cleanTitle.slice(1);
        }

        if (parsedResults.length > 0) {
          for (const r of parsedResults) {
            const parsedDate = r.start.date();
            promises.push(addTaskToFirestore({
              title: cleanTitle,
              completed: false,
              priority: detectedPriority,
              project: detectedProject || undefined,
              dueDate: parsedDate.toLocaleDateString(isEs ? "es-MX" : "en-US", {
                weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
              }),
              dueDateIso: parsedDate.toISOString(),
              estimatedTime: detectedEstimatedTime || undefined,
              ownerId: firebaseUser.uid,
              teamId: selectedTeamId || undefined,
              assignedTo: selectedAssignee ? [selectedAssignee] : undefined,
              energyLevel: detectedEnergy,
            }));
          }
        } else {
          // Fallback to static parser findings if no complex dates found
          promises.push(addTaskToFirestore({
            title: cleanTitle || title,
            completed: false,
            priority: detectedPriority,
            project: detectedProject || undefined,
            dueDate: detectedDate || undefined,
            dueDateIso: detectedDateIso || undefined,
            estimatedTime: detectedEstimatedTime || undefined,
            ownerId: firebaseUser.uid,
            teamId: selectedTeamId || undefined,
            assignedTo: selectedAssignee ? [selectedAssignee] : undefined,
            energyLevel: detectedEnergy,
          }));
        }
      }
      await Promise.all(promises);
    }


    // Send notification if assigning to someone else
    if (
      selectedAssignee &&
      selectedAssignee !== firebaseUser.uid &&
      selectedTeam
    ) {
      const notifTitle = (detectedIntervalHours || detectedIntervalMinutes)
        ? `${title} (x${Math.min(detectedIntervalHours ? Math.floor(24 / detectedIntervalHours) : Math.floor((24 * 60) / detectedIntervalMinutes!), 50)})`
        : title;

      createTaskAssignedNotification(
        selectedAssignee,
        notifTitle,
        selectedTeam.name,
        firebaseUser.displayName || firebaseUser.email || "Alguien",
      );
    }

    setInputValue("");
    setDetectedDate(null);
    setDetectedDateIso(null);
    setDetectedProject(null);
    setDetectedPriority("low");
    setDetectedEstimatedTime(null);
    setDetectedEnergy(1);
    setDetectedIntervalHours(null);
    setDetectedIntervalMinutes(null);
    setSelectedTeamId(null);
    setSelectedAssignee(null);
    setAddModalOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleCreate();
    if (e.key === "Escape") setAddModalOpen(false);
  };

  // Cycle through teams
  const cycleTeam = () => {
    if (teams.length === 0) return;
    const teamIds = [null, ...teams.map((t) => t.id!)] as (string | null)[];
    const currentIdx = teamIds.indexOf(selectedTeamId);
    const next = teamIds[(currentIdx + 1) % teamIds.length];
    setSelectedTeamId(next);
    setSelectedAssignee(null); // reset assignee when team changes
  };

  // Cycle through team members
  const cycleAssignee = () => {
    if (!selectedTeamId || teamMembers.length === 0) return;
    const uids = [null, ...teamMembers.map((m) => m.uid)] as (string | null)[];
    const currentIdx = uids.indexOf(selectedAssignee);
    setSelectedAssignee(uids[(currentIdx + 1) % uids.length]);
  };

  return (
    <AnimatePresence>
      {isAddModalOpen && (
        <>
          <FeatureIntroModal
            featureId="magic_plus"
            slides={[
              {
                icon: "auto_awesome",
                title: isEs ? "Magic Plus" : "Magic Plus",
                description: isEs
                  ? 'Agrega tareas a la velocidad del pensamiento. Escribe etiquetas como #trabajo o palabras como "mañana" y la IA lo organizará.'
                  : 'Add tasks at the speed of thought. Type tags like #work or words like "tomorrow" and AI will organize it.',
                color: "from-primary to-blue-500",
              },
            ]}
          />
          {/* Frosted Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setAddModalOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xl z-[100]"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20, x: "-50%" }}
            animate={{ opacity: 1, scale: 1, y: 0, x: "-50%" }}
            exit={{ opacity: 0, scale: 0.95, y: 20, x: "-50%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed top-20 lg:top-1/4 left-1/2 w-full max-w-2xl z-[101] max-h-[calc(100svh-6rem)] overflow-y-auto"
          >
            <div className="glass-card p-6 rounded-3xl bg-surface-dark/60 shadow-[0_0_80px_rgba(19,91,236,0.15)] border border-white/10 m-4 pb-[env(safe-area-inset-bottom,1.5rem)]">
              <h2 className="text-xl font-bold bg-gradient-to-r from-primary via-indigo-400 to-purple-500 bg-clip-text text-transparent">
                {isEs ? "Creación Mágica" : "Magic Create"}
              </h2>
              <p className="text-sm font-medium text-slate-500 max-w-sm mt-1">
                {isEs
                  ? 'Escribe naturalmente: "Tomar medicina #salud cada 8 horas ¡urgente!" y FLOW lo entenderá.'
                  : 'Type naturally: "Take meds #health every 8 hours urgent!" and FLOW will understand it.'}
              </p>

              <input
                autoFocus
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t("modal_placeholder")}
                className="w-full bg-transparent border-none outline-none text-slate-900 dark:text-white text-2xl font-medium p-4 tracking-tight placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:ring-0"
              />

              {/* Dynamic Action Chips */}
              <div className="flex gap-2 mt-4 px-4 min-h-[32px] flex-wrap">
                <AnimatePresence>
                  {detectedDate && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 border border-cyan-400/60 dark:border-cyan-500/40 font-semibold shadow-[0_0_12px_rgba(6,182,212,0.25)]"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        calendar_today
                      </span>{" "}
                      {detectedDate === "Today"
                        ? t("today")
                        : detectedDate === "Tomorrow"
                          ? t("tomorrow")
                          : detectedDate === "Next Week"
                            ? t("next_week")
                            : detectedDate}
                    </motion.div>
                  )}
                  {detectedIntervalHours && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-pink-100 dark:bg-pink-500/20 text-pink-700 dark:text-pink-300 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 border border-pink-400/60 dark:border-pink-500/40 font-semibold shadow-[0_0_12px_rgba(236,72,153,0.25)]"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        update
                      </span>{" "}
                      {isEs ? `Cada ${detectedIntervalHours}h` : `Every ${detectedIntervalHours}h`}
                    </motion.div>
                  )}
                  {detectedIntervalMinutes && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-pink-100 dark:bg-pink-500/20 text-pink-700 dark:text-pink-300 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 border border-pink-400/60 dark:border-pink-500/40 font-semibold shadow-[0_0_12px_rgba(236,72,153,0.25)]"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        update
                      </span>{" "}
                      {isEs ? `Cada ${detectedIntervalMinutes}m` : `Every ${detectedIntervalMinutes}m`}
                    </motion.div>
                  )}
                  {detectedProject && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-purple-100 dark:bg-purple-500/20 text-purple-700 dark:text-purple-300 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 border border-purple-400/60 dark:border-purple-500/40 font-semibold shadow-[0_0_12px_rgba(168,85,247,0.25)]"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        tag
                      </span>{" "}
                      {detectedProject}
                    </motion.div>
                  )}
                  {detectedPriority === "high" && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 border border-red-400/60 dark:border-red-500/40 font-semibold shadow-[0_0_12px_rgba(239,68,68,0.25)]"
                    >
                      <div className="size-1.5 rounded-full bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                      {t("modal_high_priority")}
                    </motion.div>
                  )}
                  {detectedPriority === "med" && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 border border-amber-400/60 dark:border-amber-500/40 font-semibold shadow-[0_0_12px_rgba(245,158,11,0.25)]"
                    >
                      <div className="size-1.5 rounded-full bg-amber-500 dark:bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.8)]" />
                      {t("modal_med_priority")}
                    </motion.div>
                  )}
                  {detectedPriority === "low" && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-slate-200 dark:bg-slate-500/20 text-slate-600 dark:text-slate-300 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 border border-slate-400/60 dark:border-slate-500/40 font-semibold shadow-[0_0_12px_rgba(100,116,139,0.2)]"
                    >
                      <div className="size-1.5 rounded-full bg-slate-500 dark:bg-slate-400 shadow-[0_0_8px_rgba(100,116,139,0.8)]" />
                      {t("modal_low_priority")}
                    </motion.div>
                  )}
                  {detectedEstimatedTime && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-300 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 border border-amber-400/60 dark:border-amber-500/40 font-semibold shadow-[0_0_12px_rgba(245,158,11,0.25)]"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        schedule
                      </span>{" "}
                      {detectedEstimatedTime}
                    </motion.div>
                  )}
                  {selectedTeam && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 border border-emerald-400/60 dark:border-emerald-500/40 font-semibold shadow-[0_0_12px_rgba(16,185,129,0.25)]"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        group
                      </span>{" "}
                      {selectedTeam.name}
                    </motion.div>
                  )}
                  {selectedAssignee && teamMembersCache[selectedAssignee] && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                      className="bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 px-3 py-1.5 rounded-full text-xs flex items-center gap-1.5 border border-blue-400/60 dark:border-blue-500/40 font-semibold shadow-[0_0_12px_rgba(59,130,246,0.25)]"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        person
                      </span>
                      {teamMembersCache[selectedAssignee].displayName ||
                        teamMembersCache[selectedAssignee].email ||
                        "Member"}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
              <div className="flex gap-2 mb-6 h-8">
              </div>
            </div>

            {/* Google Calendar Sync Widget */}
            {(() => {
              const hasToken = !!getCalendarAccessToken();
              const wasConnected =
                localStorage.getItem("flow_gcal_connected") === "true";
              const shouldPrompt =
                detectedDate &&
                !hasToken &&
                (wasConnected ||
                  localStorage.getItem("flow_gcal_dismissed") !== "true");

              if (!shouldPrompt) return null;

              return (
                <div className="mx-6 mb-4 p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex flex-col gap-3">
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
                            ? "Tu sesión expiró. Reconecta para sincronizar tareas automáticamente."
                            : "Conecta tu cuenta para enviar esta tarea a tu calendario."
                          : wasConnected
                            ? "Session expired. Reconnect to sync tasks automatically."
                            : "Connect your account to send this task to your calendar."}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2 justify-end mt-1">
                    {!wasConnected && (
                      <button
                        type="button"
                        onClick={() => {
                          localStorage.setItem("flow_gcal_dismissed", "true");
                          setForceRender((f) => f + 1);
                        }}
                        className="text-[11px] font-bold text-slate-400 hover:text-white transition-colors px-3 py-1.5 rounded-lg hover:bg-white/5 uppercase tracking-wider"
                      >
                        {isEs ? "Ignorar" : "Dismiss"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          // Redirects to Google — token handled on return by App.tsx
                          await loginWithGoogle();
                        } catch (e) {
                          console.warn("Calendar sync exception:", e);
                        }
                      }}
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

            {/* Bottom Actions Row */}
            <div className="flex justify-between items-center mt-8 px-4 bg-slate-100 dark:bg-white/5 py-3 mx-4 rounded-3xl mb-8 shadow-sm">
              <div className="flex flex-wrap gap-2 sm:gap-3 text-slate-500 dark:text-slate-400 items-center">
                <div
                  className={`relative overflow-hidden p-3 rounded-2xl flex items-center justify-center transition-colors cursor-pointer ${detectedDate
                    ? "text-cyan-600 dark:text-cyan-400 bg-cyan-500/20 hover:bg-cyan-500/30"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10"
                    }`}
                  title="Fecha"
                >
                  <span className="material-symbols-outlined text-2xl">
                    calendar_month
                  </span>
                  <input
                    ref={dateInputRef}
                    type="datetime-local"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    onChange={(e) => {
                      if (e.target.value) {
                        const d = new Date(e.target.value);
                        const formatted = d.toLocaleDateString(
                          useStore.getState().language === "es"
                            ? "es-MX"
                            : "en-US",
                          {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          },
                        );
                        setDetectedDate(formatted);
                        setDetectedDateIso(d.toISOString());
                      } else {
                        setDetectedDate(null);
                        setDetectedDateIso(null);
                      }
                    }}
                  />
                </div>
                <button
                  onClick={() => {
                    const current = projectOptions.indexOf(detectedProject);
                    setDetectedProject(
                      projectOptions[(current + 1) % projectOptions.length],
                    );
                  }}
                  className={`p-3 rounded-2xl flex items-center justify-center transition-colors ${detectedProject
                    ? "text-purple-600 dark:text-purple-400 bg-purple-500/20 hover:bg-purple-500/30"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10"
                    }`}
                  title="Lista / Proyecto"
                >
                  <span className="material-symbols-outlined text-2xl">sell</span>
                </button>
                <button
                  onClick={() => {
                    const times = [null, "15m", "30m", "45m", "1h", "2h"];
                    const currentIdx = times.indexOf(detectedEstimatedTime);
                    setDetectedEstimatedTime(
                      times[(currentIdx + 1) % times.length],
                    );
                  }}
                  className={`p-3 rounded-2xl flex items-center justify-center transition-colors ${detectedEstimatedTime
                    ? "text-amber-600 dark:text-amber-400 bg-amber-500/20 hover:bg-amber-500/30"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10"
                    }`}
                  title="Tiempo estimado"
                >
                  <span className="material-symbols-outlined text-2xl">schedule</span>
                </button>
                <button
                  onClick={() => {
                    const priorities: ("low" | "med" | "high")[] = [
                      "low",
                      "med",
                      "high",
                    ];
                    const current = priorities.indexOf(detectedPriority);
                    setDetectedPriority(
                      priorities[(current + 1) % priorities.length],
                    );
                  }}
                  className={`p-3 rounded-2xl flex items-center justify-center transition-colors ${detectedPriority === "high"
                    ? "text-red-600 dark:text-red-400 bg-red-500/20 hover:bg-red-500/30"
                    : detectedPriority === "med"
                      ? "text-amber-600 dark:text-amber-400 bg-amber-500/20 hover:bg-amber-500/30"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10"
                    }`}
                  title="Prioridad"
                >
                  <span className="material-symbols-outlined text-2xl">flag</span>
                </button>

                {/* Separator */}
                {teams.length > 0 && <div className="w-px h-6 bg-slate-300 dark:bg-white/10 mx-1 hidden sm:block" />}

                {/* Team picker */}
                {teams.length > 0 && (
                  <button
                    onClick={cycleTeam}
                    className={`p-3 rounded-2xl flex items-center justify-center transition-colors ${selectedTeamId
                      ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/20 hover:bg-emerald-500/30"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10"
                      }`}
                    title={isEs ? "Equipo" : "Team"}
                  >
                    <span className="material-symbols-outlined text-2xl">group</span>
                  </button>
                )}

                {/* Assignee picker (only visible when team selected) */}
                {selectedTeamId && teamMembers.length > 0 && (
                  <button
                    onClick={cycleAssignee}
                    className={`p-3 rounded-2xl flex items-center justify-center transition-colors ${selectedAssignee
                      ? "text-blue-600 dark:text-blue-400 bg-blue-500/20 hover:bg-blue-500/30"
                      : "text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-white/10"
                      }`}
                    title={isEs ? "Asignar a" : "Assign to"}
                  >
                    <span className="material-symbols-outlined text-2xl">
                      person_add
                    </span>
                  </button>
                )}
              </div>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleCreate}
                disabled={!inputValue.trim()}
                className={`flex items-center gap-2 px-6 py-3 rounded-full font-bold transition-all duration-300 ${inputValue.trim()
                  ? "bg-gradient-to-r from-primary to-blue-500 text-white shadow-[0_0_24px_rgba(19,91,236,0.4)] cursor-pointer"
                  : "bg-slate-200 dark:bg-white/5 text-slate-400 dark:text-slate-500 cursor-not-allowed"
                  }`}
              >
                <span className="material-symbols-outlined text-[20px]">
                  check
                </span>
                <span className="hidden sm:inline">{t("modal_create")}</span>
              </motion.button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
