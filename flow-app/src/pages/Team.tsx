import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "../store/useStore";
import {
  createTeam,
  addMemberToTeam,
  removeMemberFromTeam,
  findUserByEmail,
  findAllUidsByEmail,
  renameTeam,
  deleteTeam,
  getUsersByUids,
  createTeamInviteNotifications,
} from "../services/firestoreService";
import type { UserProfile } from "../services/firestoreService";
import { FeatureIntroModal } from "../components/FeatureIntroModal";

export function TeamPage() {
  const firebaseUser = useStore((state) => state.firebaseUser);
  const tasks = useStore((state) => state.tasks);
  const teams = useStore((state) => state.teams);
  const teamMembersCache = useStore((state) => state.teamMembersCache);
  const language = useStore((state) => state.language);
  const isEs = language === "es";

  // Current Team State
  const [currentTeamIdx, setCurrentTeamIdx] = useState(0);
  const currentTeam = teams[currentTeamIdx] ?? null;
  const isOwner = currentTeam?.ownerId === firebaseUser?.uid;

  // Create team modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createName, setCreateName] = useState("");
  const [creatingTeam, setCreatingTeam] = useState(false);

  // Add member
  const [showAddMember, setShowAddMember] = useState(false);
  const [memberEmail, setMemberEmail] = useState("");
  const [addingMember, setAddingMember] = useState(false);
  const [addStatus, setAddStatus] = useState<string | null>(null);

  // Rename modal
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [renameName, setRenameName] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const [showRemoveMemberModal, setShowRemoveMemberModal] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<{
    uid: string;
    displayName: string;
    email: string;
  } | null>(null);
  const [removingMember, setRemovingMember] = useState(false);

  // Activity feed
  const [activityFilter, setActivityFilter] = useState<
    "all" | "tasks" | "members"
  >("all");

  // Click-based dropdowns (replacing unreliable hover)
  const [showTeamSwitcher, setShowTeamSwitcher] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showMembersMenu, setShowMembersMenu] = useState(false);
  const teamSwitcherRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const membersMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        teamSwitcherRef.current &&
        !teamSwitcherRef.current.contains(e.target as Node)
      ) {
        setShowTeamSwitcher(false);
      }
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setShowMoreMenu(false);
      }
      if (
        membersMenuRef.current &&
        !membersMenuRef.current.contains(e.target as Node)
      ) {
        setShowMembersMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Member profiles cache: uid -> UserProfile
  const [memberProfiles, setMemberProfiles] = useState<
    Record<string, UserProfile>
  >({});

  // Load profiles for all team members whenever the team or members list changes
  useEffect(() => {
    if (!currentTeam?.members?.length) return;
    getUsersByUids(currentTeam.members)
      .then((profiles) => {
        setMemberProfiles(profiles);
      })
      .catch(console.error);
  }, [currentTeam?.members?.join(",")]);

  // Reset index if teams list shrinks
  useEffect(() => {
    if (currentTeamIdx >= teams.length && teams.length > 0) {
      setCurrentTeamIdx(teams.length - 1);
    }
  }, [teams.length, currentTeamIdx]);

  // Derived: team tasks and stats
  const teamTasks = tasks.filter((t) => t.teamId === currentTeam?.id);
  const completedToday = teamTasks.filter((t) => t.completed).length;

  // Activity feed items
  type ActivityItem = {
    type: "member_join" | "task";
    text: string;
    time: string;
    icon: string;
    color: string;
  };
  const activityItems: ActivityItem[] = [
    ...(currentTeam?.members?.map((uid, i) => ({
      type: "member_join" as const,
      text: isEs
        ? `${memberProfiles[uid]?.displayName || currentTeam.memberEmails[i] || uid} se unió al equipo`
        : `${memberProfiles[uid]?.displayName || currentTeam.memberEmails[i] || uid} joined the team`,
      time: isEs ? "ahora" : "now",
      icon: "person_add",
      color: "text-emerald-400",
    })) ?? []),
    {
      type: "task" as const,
      text: isEs
        ? "Flow AI configuró el entorno para " + (currentTeam?.name ?? "")
        : "Flow AI configured the environment for " + (currentTeam?.name ?? ""),
      time: "5m",
      icon: "smart_toy",
      color: "text-primary",
    },
  ];

  const filteredActivity =
    activityFilter === "all"
      ? activityItems
      : activityItems.filter(
          (a) =>
            a.type === (activityFilter === "members" ? "member_join" : "task"),
        );

  // Create a new team
  const handleCreateNewTeam = async () => {
    if (!createName.trim() || !firebaseUser) return;
    setCreatingTeam(true);
    try {
      await createTeam({
        name: createName.trim(),
        ownerId: firebaseUser.uid,
        members: [firebaseUser.uid],
        memberEmails: [firebaseUser.email || ""],
      });
      setCreateName("");
      setShowCreateModal(false);
      setCurrentTeamIdx(teams.length); // will point to the new team once subscribed
    } catch (err) {
      console.error("Error creating team:", err);
    }
    setCreatingTeam(false);
  };

  // Rename team
  const handleRenameSubmit = async () => {
    if (!renameName.trim() || !currentTeam?.id) return;
    setRenaming(true);
    try {
      await renameTeam(currentTeam.id, renameName.trim());
      setShowRenameModal(false);
      setRenameName("");
    } catch (err) {
      console.error("Error renaming team:", err);
    }
    setRenaming(false);
  };

  // Leave or delete team
  const handleLeaveTeamSubmit = async () => {
    if (!currentTeam?.id || !firebaseUser) return;
    setLeaving(true);
    try {
      if (isOwner) {
        await deleteTeam(currentTeam.id);
      } else {
        await removeMemberFromTeam(
          currentTeam.id,
          firebaseUser.uid,
          firebaseUser.email || "",
        );
      }
      setShowLeaveModal(false);
      setCurrentTeamIdx(0);
    } catch (err) {
      console.error("Error leaving/deleting team:", err);
    }
    setLeaving(false);
  };

  // Add member by email
  const handleAddMember = async () => {
    if (!memberEmail.trim() || !currentTeam?.id || !firebaseUser) return;
    setAddingMember(true);
    setAddStatus(null);

    try {
      if (
        memberEmail.trim().toLowerCase() === firebaseUser.email?.toLowerCase()
      ) {
        setAddStatus(
          isEs
            ? "❌ No puedes agregarte a ti mismo"
            : "❌ You cannot add yourself",
        );
        setAddingMember(false);
        return;
      }
      if (currentTeam.memberEmails.includes(memberEmail.trim().toLowerCase())) {
        setAddStatus(
          isEs
            ? "❌ Este usuario ya es miembro"
            : "❌ This user is already a member",
        );
        setAddingMember(false);
        return;
      }
      const foundUser = await findUserByEmail(memberEmail.trim().toLowerCase());
      if (!foundUser) {
        setAddStatus(
          isEs
            ? "❌ No se encontró usuario. Debe estar registrado en FLOW."
            : "❌ No user found. They must be registered on FLOW.",
        );
        setAddingMember(false);
        return;
      }

      // Add to team (adds ALL UIDs for this email automatically)
      await addMemberToTeam(
        currentTeam.id,
        foundUser.uid,
        foundUser.email || memberEmail,
      );

      // Create inbox notifications for all UIDs of the new member
      const allUids = await findAllUidsByEmail(foundUser.email || memberEmail);
      const inviterName =
        firebaseUser.displayName || firebaseUser.email || "Someone";
      await createTeamInviteNotifications(
        allUids,
        currentTeam.id,
        currentTeam.name,
        inviterName,
      );

      setMemberEmail("");
      setShowAddMember(false);
      setAddStatus(isEs ? "✅ Miembro agregado" : "✅ Member added");
      setTimeout(() => setAddStatus(null), 3000);
    } catch (err) {
      setAddStatus(
        isEs ? "❌ Error al agregar miembro" : "❌ Error adding member",
      );
    }
    setAddingMember(false);
  };

  // Remove member — use UID directly (no email lookup needed)
  const handleRemoveMemberSubmit = async () => {
    if (!currentTeam?.id || !memberToRemove) return;
    setRemovingMember(true);
    try {
      // Remove all UIDs associated with this member's email (handles multi-account users)
      const allUids = await findAllUidsByEmail(memberToRemove.email).catch(
        () => [memberToRemove.uid],
      );
      const uidsToRemove = Array.from(
        new Set([memberToRemove.uid, ...allUids]),
      );
      for (const uid of uidsToRemove) {
        await removeMemberFromTeam(
          currentTeam.id,
          uid,
          memberToRemove.email,
        ).catch(() => {});
      }
      setShowRemoveMemberModal(false);
      setMemberToRemove(null);
    } catch (err) {
      console.error("Error removing member:", err);
    }
    setRemovingMember(false);
  };

  // Share link
  const handleShareLink = () => {
    const url = `${window.location.origin}/flow/join/${currentTeam?.id || ""}`;
    navigator.clipboard.writeText(url);
    setAddStatus(
      isEs
        ? "✅ Enlace copiado al portapapeles"
        : "✅ Link copied to clipboard",
    );
    setTimeout(() => setAddStatus(null), 3000);
  };

  // Derived states

  // ─── No Teams State ────────────────────────────────────────────────────────
  if (!teams.length) {
    return (
      <div className="fade-in-up flex flex-col items-center justify-center min-h-[70vh] gap-8 text-center px-4">
        <FeatureIntroModal
          featureId="team"
          slides={[
            {
              icon: "group",
              title: isEs ? "Equipo FLOW" : "FLOW Team",
              description: isEs
                ? "Colabora en tiempo real. Asigna tareas, ve el progreso y mantén a tu equipo sincronizado."
                : "Collaborate in real time. Assign tasks, track progress, and keep your team in sync.",
              color: "from-emerald-500 to-cyan-500",
            },
          ]}
        />
        <div className="relative">
          <div className="w-32 h-32 rounded-3xl bg-gradient-to-br from-primary/20 to-purple-500/20 border border-white/10 flex items-center justify-center mx-auto shadow-[0_0_80px_rgba(19,91,236,0.15)]">
            <span className="material-symbols-outlined text-6xl text-primary/60">
              group_add
            </span>
          </div>
          <div className="absolute -bottom-2 -right-2 w-10 h-10 bg-gradient-to-br from-primary to-purple-500 rounded-xl flex items-center justify-center shadow-lg animate-bounce">
            <span className="material-symbols-outlined text-white text-[20px]">
              add
            </span>
          </div>
        </div>
        <div>
          <h1 className="text-4xl font-bold text-slate-900 dark:text-white mb-3">
            {isEs ? "Crea tu equipo" : "Create your team"}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-lg max-w-sm mx-auto">
            {isEs
              ? "Invita a tu equipo, asigna tareas y colabora en tiempo real."
              : "Invite your team, assign tasks, and collaborate in real time."}
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="px-8 py-4 rounded-2xl bg-gradient-to-r from-primary to-purple-500 text-white font-bold text-lg hover:opacity-90 transition-all hover:-translate-y-0.5 shadow-lg shadow-primary/30 flex items-center gap-3"
        >
          <span className="material-symbols-outlined">add_circle</span>
          {isEs ? "Crear Equipo" : "Create Team"}
        </button>

        {/* Create Modal */}
        <AnimatePresence>
          {showCreateModal && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setShowCreateModal(false)}
                className="fixed inset-0 bg-black/60 backdrop-blur-xl z-[100]"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="fixed inset-0 flex items-center justify-center z-[101] p-4"
              >
                <div className="glass-card p-8 rounded-3xl bg-surface-dark/90 shadow-[0_0_80px_rgba(168,85,247,0.15)] border border-purple-500/20 w-full max-w-md">
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-bold text-white">
                      {isEs ? "Crear Equipo" : "Create Team"}
                    </h2>
                    <button
                      onClick={() => setShowCreateModal(false)}
                      className="text-slate-400 hover:text-white"
                    >
                      <span className="material-symbols-outlined">close</span>
                    </button>
                  </div>
                  <input
                    autoFocus
                    type="text"
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleCreateNewTeam();
                      if (e.key === "Escape") setShowCreateModal(false);
                    }}
                    className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 mb-6 focus:ring-1 focus:ring-primary/30"
                    placeholder={isEs ? "Nombre del equipo..." : "Team name..."}
                  />
                  <button
                    onClick={handleCreateNewTeam}
                    disabled={!createName.trim() || creatingTeam}
                    className="w-full py-3 bg-gradient-to-r from-primary to-purple-500 rounded-xl font-semibold text-white disabled:opacity-50 flex justify-center gap-2"
                  >
                    {creatingTeam ? (
                      <span className="material-symbols-outlined animate-spin">
                        progress_activity
                      </span>
                    ) : (
                      <span className="material-symbols-outlined">
                        add_circle
                      </span>
                    )}
                    {isEs ? "Crear" : "Create"}
                  </button>
                </div>
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // ─── Main Team View ────────────────────────────────────────────────────────
  return (
    <div className="fade-in-up flex flex-col lg:flex-row gap-6 min-h-[70vh]">
      {/* Left Column - Activity Feed */}
      <div className="flex-1 flex flex-col gap-6">
        {/* Team Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            {/* Team Switcher — click-based */}
            <div className="flex items-center gap-2">
              <div className="relative" ref={teamSwitcherRef}>
                <button
                  onClick={() => setShowTeamSwitcher((v) => !v)}
                  className="flex items-center gap-2 text-2xl md:text-3xl font-bold text-slate-900 dark:text-white hover:text-primary transition-colors"
                >
                  {currentTeam.name}
                  <span
                    className={`material-symbols-outlined transition-all text-[20px] ${showTeamSwitcher ? "text-primary rotate-180" : "text-slate-400"}`}
                  >
                    expand_more
                  </span>
                </button>
                {/* Team dropdown */}
                <AnimatePresence>
                  {showTeamSwitcher && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: -4 }}
                      transition={{ duration: 0.15 }}
                      className="absolute top-full left-0 mt-2 w-64 bg-white dark:bg-surface-dark border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl z-50 overflow-hidden origin-top-left"
                    >
                      <div className="p-2">
                        {teams.map((t, i) => (
                          <button
                            key={t.id}
                            onClick={() => {
                              setCurrentTeamIdx(i);
                              setShowTeamSwitcher(false);
                            }}
                            className={`w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center gap-3 ${i === currentTeamIdx ? "bg-primary/10 text-primary" : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5"}`}
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              group
                            </span>
                            <span className="flex-1 truncate">{t.name}</span>
                            {i === currentTeamIdx && (
                              <span className="material-symbols-outlined text-[14px]">
                                check
                              </span>
                            )}
                          </button>
                        ))}
                        <div className="h-px w-full bg-slate-200 dark:bg-white/10 my-1.5" />
                        <button
                          onClick={() => {
                            setShowCreateModal(true);
                            setShowTeamSwitcher(false);
                          }}
                          className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-slate-500 hover:text-primary hover:bg-slate-100 dark:hover:bg-white/5 transition-colors flex items-center gap-3"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            add
                          </span>
                          {isEs ? "Crear nuevo equipo" : "Create new team"}
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {isOwner && (
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20">
                {isEs ? "Admin" : "Owner"}
              </span>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            {/* Filter */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 rounded-xl p-1 border border-slate-200 dark:border-white/10">
              {(["all", "members", "tasks"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setActivityFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${activityFilter === f ? "bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-sm" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"}`}
                >
                  {f === "all"
                    ? isEs
                      ? "Todo"
                      : "All"
                    : f === "members"
                      ? isEs
                        ? "Miembros"
                        : "Members"
                      : isEs
                        ? "Tareas"
                        : "Tasks"}
                </button>
              ))}
            </div>

            {/* More options — click-based */}
            <div className="relative" ref={moreMenuRef}>
              <button
                onClick={() => setShowMoreMenu((v) => !v)}
                className={`p-2 rounded-xl transition-all ${showMoreMenu ? "text-primary bg-primary/10" : "text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"}`}
              >
                <span className="material-symbols-outlined text-[20px]">
                  more_horiz
                </span>
              </button>
              <AnimatePresence>
                {showMoreMenu && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: -4 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-surface-dark border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl z-50 overflow-hidden origin-top-right"
                  >
                    <div className="p-1.5 flex flex-col gap-0.5">
                      {isOwner && (
                        <button
                          onClick={() => {
                            setRenameName(currentTeam.name);
                            setShowRenameModal(true);
                            setShowMoreMenu(false);
                          }}
                          className="w-full text-left px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-primary rounded-xl flex items-center gap-2 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            edit
                          </span>
                          {isEs ? "Renombrar" : "Rename"}
                        </button>
                      )}
                      <button
                        onClick={() => {
                          handleShareLink();
                          setShowMoreMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-primary rounded-xl flex items-center gap-2 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          share
                        </span>
                        {isEs ? "Compartir enlace" : "Share link"}
                      </button>
                      <div className="h-px w-full bg-slate-200 dark:bg-white/10 my-1" />
                      <button
                        onClick={() => {
                          setShowLeaveModal(true);
                          setShowMoreMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl flex items-center gap-2 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {isOwner ? "delete" : "logout"}
                        </span>
                        {isOwner
                          ? isEs
                            ? "Eliminar equipo"
                            : "Delete team"
                          : isEs
                            ? "Salir del equipo"
                            : "Leave team"}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Activity Feed */}
        <div className="flex flex-col gap-4">
          <AnimatePresence mode="popLayout">
            {filteredActivity.map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: i * 0.05 }}
                className="glass-card bg-slate-100 dark:bg-surface-dark/40 rounded-3xl p-5 flex items-start gap-4 hover:bg-white dark:hover:bg-surface-dark/60 transition-all duration-300"
              >
                <div
                  className={`w-10 h-10 rounded-2xl bg-slate-200 dark:bg-white/5 flex items-center justify-center shrink-0`}
                >
                  {item.type === "member_join" ? (
                    <div className="w-8 h-8 rounded-full bg-primary/30 flex items-center justify-center">
                      <span className="material-symbols-outlined text-primary text-[16px]">
                        person
                      </span>
                    </div>
                  ) : (
                    <span
                      className={`material-symbols-outlined text-[20px] ${item.color}`}
                    >
                      {item.icon}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-slate-900 dark:text-white font-semibold text-sm">
                    {item.text}
                  </p>
                  {item.type === "task" && (
                    <div className="flex items-center gap-2 mt-2">
                      <span className="text-slate-400 dark:text-slate-500 text-xs flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[12px] text-emerald-400">
                          check_circle
                        </span>
                        {isEs
                          ? "El espacio colaborativo está listo."
                          : "Collaborative space is ready."}
                      </span>
                    </div>
                  )}
                </div>
                <span className="text-xs text-slate-400 dark:text-slate-600 shrink-0 pt-0.5">
                  {item.time}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>

          {filteredActivity.length === 0 && (
            <div className="text-center py-16 text-slate-400">
              <span className="material-symbols-outlined text-5xl mb-3 block text-slate-300 dark:text-slate-700">
                hourglass_empty
              </span>
              <p className="text-sm">
                {isEs ? "No hay actividad aún." : "No activity yet."}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Right Column - Members + Analytics */}
      <aside className="w-full lg:w-80 xl:w-96 flex flex-col gap-5 shrink-0">
        {/* Members Section */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isEs ? "Miembros" : "Members"}
            <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
              {currentTeam.members.length} {isEs ? "miembro(s)" : "member(s)"}
            </span>
          </h2>
          <div className="relative" ref={membersMenuRef}>
            <button
              onClick={() => setShowMembersMenu((v) => !v)}
              className={`p-1 rounded-lg transition-all ${showMembersMenu ? "text-primary bg-primary/10" : "text-slate-400 hover:text-primary"}`}
            >
              <span className="material-symbols-outlined text-[20px]">
                more_vert
              </span>
            </button>
            <AnimatePresence>
              {showMembersMenu && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 top-full mt-1 w-52 bg-white dark:bg-surface-dark border border-slate-200 dark:border-white/10 rounded-2xl shadow-xl z-50 overflow-hidden origin-top-right"
                >
                  <div className="p-1.5 flex flex-col gap-0.5">
                    <button
                      onClick={() => {
                        setShowAddMember(true);
                        setShowMembersMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-primary rounded-xl flex items-center gap-2 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        person_add
                      </span>
                      {isEs ? "Agregar miembro" : "Add member"}
                    </button>
                    <button
                      onClick={() => {
                        handleShareLink();
                        setShowMembersMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-primary rounded-xl flex items-center gap-2 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        link
                      </span>
                      {isEs
                        ? "Copiar enlace de invitación"
                        : "Copy invite link"}
                    </button>
                    <div className="h-px w-full bg-slate-200 dark:bg-white/10 my-1" />
                    <button
                      onClick={() => {
                        setShowLeaveModal(true);
                        setShowMembersMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 text-sm text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl flex items-center gap-2 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {isOwner ? "delete" : "logout"}
                      </span>
                      {isOwner
                        ? isEs
                          ? "Eliminar equipo"
                          : "Delete team"
                        : isEs
                          ? "Salir del equipo"
                          : "Leave team"}
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Member Cards */}
        {currentTeam.members.map((uid, idx) => {
          const isCurrentUser = uid === firebaseUser?.uid;
          const isOwnerItem = uid === currentTeam?.ownerId;
          const profile = isCurrentUser
            ? {
                uid,
                displayName: firebaseUser?.displayName,
                photoURL: firebaseUser?.photoURL,
                email: firebaseUser?.email,
              }
            : memberProfiles[uid];
          const displayName = profile?.displayName || profile?.email || uid;
          const photoURL = profile?.photoURL;
          const initial = (profile?.displayName ||
            profile?.email ||
            "?")[0].toUpperCase();
          const email = profile?.email || currentTeam.memberEmails[idx] || uid;
          return (
            <div
              key={uid}
              className="glass-card bg-slate-100 dark:bg-surface-dark/40 rounded-3xl p-5 relative overflow-hidden group hover:bg-white/5 transition-all duration-300"
            >
              {isCurrentUser && (
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-[40px] pointer-events-none"></div>
              )}
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className="relative shrink-0">
                    {photoURL ? (
                      <img
                        className="w-14 h-14 rounded-full object-cover border-2 border-slate-200 dark:border-white/5"
                        alt={displayName || ""}
                        src={photoURL}
                      />
                    ) : (
                      <div
                        className={`w-14 h-14 rounded-full ${isCurrentUser ? "bg-primary/20" : "bg-purple-500/20"} border-2 border-slate-200 dark:border-white/5 flex items-center justify-center`}
                      >
                        <span
                          className={`font-bold text-lg ${isCurrentUser ? "text-primary" : "text-purple-400"}`}
                        >
                          {initial}
                        </span>
                      </div>
                    )}
                    {isCurrentUser && (
                      <div className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-surface-dark rounded-full"></div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-slate-900 dark:text-white font-semibold text-lg truncate min-w-0">
                      {displayName}
                    </h3>
                    <p className="text-slate-500 dark:text-slate-400 text-xs font-medium uppercase tracking-wide truncate flex items-center gap-2">
                      {isOwnerItem
                        ? isEs
                          ? "Administrador"
                          : "Admin"
                        : isEs
                          ? "Miembro"
                          : "Member"}
                      {(() => {
                        const count = teamTasks.filter(
                          (t) => (Array.isArray(t.assignedTo) ? t.assignedTo.includes(uid) : t.assignedTo === uid) && !t.completed,
                        ).length;
                        return count > 0 ? (
                          <span className="normal-case tracking-normal text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                            {count} {isEs ? "tarea(s)" : "task(s)"}
                          </span>
                        ) : null;
                      })()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isCurrentUser && (
                    <div className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>
                      {isEs ? "En línea" : "Online"}
                    </div>
                  )}
                  {!isCurrentUser && isOwner && (
                    <button
                      onClick={() => {
                        setMemberToRemove({
                          uid,
                          displayName: displayName || email || uid,
                          email: email || uid,
                        });
                        setShowRemoveMemberModal(true);
                      }}
                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-400 transition-all p-1.5 rounded-lg hover:bg-red-500/10 shrink-0"
                      title={isEs ? "Remover" : "Remove"}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        person_remove
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        <button
          onClick={() => setShowAddMember(true)}
          className="w-full py-4 mt-2 rounded-3xl border border-dashed border-white/10 text-slate-500 hover:text-white hover:border-white/30 hover:bg-white/5 transition-all flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined">add</span>
          <span className="text-sm font-medium">
            {isEs ? "Agregar Miembro" : "Add Team Member"}
          </span>
        </button>

        <AnimatePresence>
          {addStatus && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="text-center text-sm font-medium py-2 text-emerald-400"
            >
              {addStatus}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="glass-card bg-slate-100 dark:bg-surface-dark/20 rounded-2xl p-4 mt-2">
          <div className="flex items-center gap-3 mb-3">
            <div className="bg-primary/20 p-2 rounded-lg text-primary">
              <span className="material-symbols-outlined text-[20px]">
                trending_up
              </span>
            </div>
            <div>
              <h4 className="text-slate-900 dark:text-white text-sm font-medium">
                {isEs ? "Velocidad del Equipo" : "Team Velocity"}
              </h4>
              <p className="text-slate-500 text-xs">
                {completedToday} {isEs ? "completadas" : "completed"} •{" "}
                {teamTasks.length} {isEs ? "pendientes" : "pending"}
              </p>
            </div>
          </div>
        </div>

        {/* Team Tasks */}
        {teamTasks.length > 0 && (
          <div className="glass-card bg-slate-100 dark:bg-surface-dark/20 rounded-2xl p-4 mt-2">
            <div className="flex items-center gap-3 mb-3">
              <div className="bg-emerald-500/20 p-2 rounded-lg text-emerald-400">
                <span className="material-symbols-outlined text-[20px]">
                  task_alt
                </span>
              </div>
              <div>
                <h4 className="text-slate-900 dark:text-white text-sm font-medium">
                  {isEs ? "Tareas del Equipo" : "Team Tasks"}
                </h4>
                <p className="text-slate-500 text-xs">
                  {teamTasks.filter((t) => !t.completed).length}{" "}
                  {isEs ? "pendientes" : "pending"}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 max-h-64 overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-700/50 [&::-webkit-scrollbar-track]:bg-transparent">
              {teamTasks
                .filter((t) => !t.completed)
                .slice(0, 10)
                .map((task) => {
                  // For backwards compatibility, it might be string or string[]
                  const firstAssigneeId = Array.isArray(task.assignedTo)
                    ? task.assignedTo[0]
                    : task.assignedTo;
                  const assignee = firstAssigneeId
                    ? teamMembersCache[firstAssigneeId] ||
                      memberProfiles[firstAssigneeId]
                    : null;
                  return (
                    <div
                      key={task.id}
                      className="flex items-center gap-3 px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors"
                    >
                      <div
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${task.priority === "high" ? "bg-red-400" : task.priority === "med" ? "bg-amber-400" : "bg-slate-400"}`}
                      />
                      <span className="text-sm text-slate-300 truncate flex-1">
                        {task.title}
                      </span>
                      {assignee && (
                        <span className="text-[10px] text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded border border-blue-500/20 shrink-0">
                          {assignee.displayName || assignee.email || "?"}
                        </span>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </aside>

      {/* Rename Modal */}
      <AnimatePresence>
        {showRenameModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowRenameModal(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xl z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 flex items-center justify-center z-[101] p-4"
            >
              <div className="glass-card p-8 rounded-3xl bg-surface-dark/90 shadow-[0_0_80px_rgba(19,91,236,0.15)] border border-white/10 w-full max-w-md">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-white">
                    {isEs ? "Renombrar Equipo" : "Rename Team"}
                  </h2>
                  <button
                    onClick={() => setShowRenameModal(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>
                <input
                  autoFocus
                  type="text"
                  value={renameName}
                  onChange={(e) => setRenameName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleRenameSubmit();
                    if (e.key === "Escape") setShowRenameModal(false);
                  }}
                  className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 mb-6 focus:ring-1 focus:ring-primary/30"
                  placeholder={isEs ? "Nuevo nombre..." : "New name..."}
                />
                <div className="flex gap-4">
                  <button
                    onClick={() => setShowRenameModal(false)}
                    className="flex-1 py-3 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl font-semibold text-slate-900 dark:text-white transition-colors"
                  >
                    {isEs ? "Cancelar" : "Cancel"}
                  </button>
                  <button
                    onClick={handleRenameSubmit}
                    disabled={!renameName.trim() || renaming}
                    className="flex-1 py-3 bg-primary hover:bg-primary/80 rounded-xl font-semibold text-white disabled:opacity-50 flex justify-center gap-2 transition-colors"
                  >
                    {renaming ? (
                      <span className="material-symbols-outlined animate-spin">
                        progress_activity
                      </span>
                    ) : null}
                    {isEs ? "Guardar" : "Save"}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Leave / Delete Modal */}
      <AnimatePresence>
        {showLeaveModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLeaveModal(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xl z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 flex items-center justify-center z-[101] p-4"
            >
              <div className="glass-card p-8 rounded-3xl bg-surface-dark/90 shadow-[0_0_80px_rgba(239,68,68,0.15)] border border-red-500/20 w-full max-w-md text-center">
                <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/20">
                  <span className="material-symbols-outlined text-red-500 text-3xl">
                    {isOwner ? "delete_forever" : "logout"}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white mb-2">
                  {isOwner
                    ? isEs
                      ? "Eliminar Equipo"
                      : "Delete Team"
                    : isEs
                      ? "Salir del Equipo"
                      : "Leave Team"}
                </h2>
                <p className="text-slate-400 text-sm mb-6">
                  {isOwner
                    ? isEs
                      ? `¿Estás seguro? Esto eliminará "${currentTeam.name}" permanentemente.`
                      : `Are you sure? This will permanently delete "${currentTeam.name}".`
                    : isEs
                      ? `¿Salir de "${currentTeam.name}"?`
                      : `Leave "${currentTeam.name}"?`}
                </p>
                <div className="flex gap-4">
                  <button
                    onClick={() => setShowLeaveModal(false)}
                    className="flex-1 py-3 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl font-semibold text-slate-900 dark:text-white transition-colors"
                  >
                    {isEs ? "Cancelar" : "Cancel"}
                  </button>
                  <button
                    onClick={handleLeaveTeamSubmit}
                    disabled={leaving}
                    className="flex-1 py-3 bg-red-500 hover:bg-red-600 rounded-xl font-semibold text-white disabled:opacity-50 flex justify-center gap-2 transition-colors"
                  >
                    {leaving ? (
                      <span className="material-symbols-outlined animate-spin">
                        progress_activity
                      </span>
                    ) : null}
                    {isEs ? "Confirmar" : "Confirm"}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Remove Member Modal */}
      <AnimatePresence>
        {showRemoveMemberModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowRemoveMemberModal(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xl z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 flex items-center justify-center z-[101] p-4"
            >
              <div className="glass-card p-8 rounded-3xl bg-surface-dark/90 shadow-[0_0_80px_rgba(239,68,68,0.15)] border border-red-500/20 w-full max-w-md text-center">
                <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/20">
                  <span className="material-symbols-outlined text-red-500 text-3xl">
                    person_remove
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white mb-2">
                  {isEs ? "Remover Miembro" : "Remove Member"}
                </h2>
                <p className="text-slate-400 text-sm mb-6">
                  {isEs
                    ? `¿Estás seguro de que deseas remover a ${memberToRemove?.displayName || memberToRemove?.email} del equipo?`
                    : `Are you sure you want to remove ${memberToRemove?.displayName || memberToRemove?.email} from the team?`}
                </p>
                <div className="flex gap-4">
                  <button
                    onClick={() => setShowRemoveMemberModal(false)}
                    className="flex-1 py-3 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 rounded-xl font-semibold text-slate-900 dark:text-white transition-colors"
                  >
                    {isEs ? "Cancelar" : "Cancel"}
                  </button>
                  <button
                    onClick={handleRemoveMemberSubmit}
                    disabled={removingMember}
                    className="flex-1 py-3 bg-red-500 hover:bg-red-600 rounded-xl font-semibold text-white disabled:opacity-50 flex justify-center gap-2 transition-colors"
                  >
                    {removingMember ? (
                      <span className="material-symbols-outlined animate-spin">
                        progress_activity
                      </span>
                    ) : null}
                    {isEs ? "Remover" : "Remove"}
                  </button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Create New Team Modal */}
      <AnimatePresence>
        {showCreateModal && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCreateModal(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xl z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 flex items-center justify-center z-[101] p-4"
            >
              <div className="glass-card p-8 rounded-3xl bg-surface-dark/90 shadow-[0_0_80px_rgba(168,85,247,0.15)] border border-purple-500/20 w-full max-w-md">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-white">
                    {isEs ? "Crear Nuevo Equipo" : "Create New Team"}
                  </h2>
                  <button
                    onClick={() => setShowCreateModal(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>
                <p className="text-slate-400 text-sm mb-6">
                  {isEs
                    ? "Crea un nuevo espacio colaborativo y cambia fácilmente entre tus equipos."
                    : "Create a new collaborative space and switch seamlessly between your teams."}
                </p>
                <input
                  autoFocus
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleCreateNewTeam();
                    if (e.key === "Escape") setShowCreateModal(false);
                  }}
                  className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-purple-500/50 mb-6 focus:ring-1 focus:ring-purple-500/30"
                  placeholder={
                    isEs ? "Nombre del nuevo equipo..." : "New team name..."
                  }
                />
                <button
                  onClick={handleCreateNewTeam}
                  disabled={!createName.trim() || creatingTeam}
                  className="w-full py-3 bg-gradient-to-r from-purple-500 to-primary rounded-xl font-semibold text-white disabled:opacity-50 flex justify-center gap-2"
                >
                  {creatingTeam ? (
                    <span className="material-symbols-outlined animate-spin">
                      progress_activity
                    </span>
                  ) : (
                    <span className="material-symbols-outlined">
                      add_circle
                    </span>
                  )}
                  {isEs ? "Crear Equipo" : "Create Team"}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Add Member Panel */}
      <AnimatePresence>
        {showAddMember && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddMember(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-xl z-[100]"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="fixed inset-0 flex items-center justify-center z-[101] p-4"
            >
              <div className="glass-card p-8 rounded-3xl bg-surface-dark/90 shadow-[0_0_80px_rgba(19,91,236,0.2)] border border-primary/20 w-full max-w-md">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-white">
                    {isEs ? "Agregar Miembro" : "Add Member"}
                  </h2>
                  <button
                    onClick={() => {
                      setShowAddMember(false);
                      setMemberEmail("");
                      setAddStatus(null);
                    }}
                    className="text-slate-400 hover:text-white"
                  >
                    <span className="material-symbols-outlined">close</span>
                  </button>
                </div>
                <p className="text-slate-400 text-sm mb-6">
                  {isEs
                    ? "El usuario debe estar registrado en FLOW para poder agregarlo."
                    : "The user must be registered on FLOW to be added."}
                </p>
                <input
                  autoFocus
                  type="email"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddMember();
                    if (e.key === "Escape") setShowAddMember(false);
                  }}
                  className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 mb-4 focus:ring-1 focus:ring-primary/30"
                  placeholder={
                    isEs ? "correo@ejemplo.com" : "email@example.com"
                  }
                />
                {addStatus && (
                  <p
                    className={`text-sm mb-4 font-medium ${addStatus.startsWith("✅") ? "text-emerald-400" : "text-red-400"}`}
                  >
                    {addStatus}
                  </p>
                )}
                <button
                  onClick={handleAddMember}
                  disabled={addingMember || !memberEmail.trim()}
                  className="w-full py-3 bg-primary hover:bg-primary/80 rounded-xl font-semibold text-white disabled:opacity-50 flex justify-center gap-2 transition-colors"
                >
                  {addingMember ? (
                    <span className="material-symbols-outlined animate-spin">
                      progress_activity
                    </span>
                  ) : (
                    <span className="material-symbols-outlined">
                      person_add
                    </span>
                  )}
                  {isEs ? "Agregar" : "Add"}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
