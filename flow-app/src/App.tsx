import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useStore } from "./store/useStore";
import { Sidebar } from "./components/Sidebar";
import { TaskList } from "./components/TaskList";
import { AnalyticsPanel } from "./components/AnalyticsPanel";
import { MagicModal } from "./components/MagicModal";
import { EditTaskModal } from "./components/EditTaskModal";
import { useEffect } from "react";
import { useTranslation } from "./useTranslation";
import { onAuthChange, loginAsDemo, logout } from "./services/authService";
import {
  createDemoTasks,
  createDemoTeams,
  DEMO_NOTIFICATIONS,
  DEMO_TEAM_MEMBERS_CACHE,
} from "./data/demoData";
import {
  subscribeToTasks,
  saveUserProfile,
  subscribeToTeams,
  subscribeToNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  getUsersByUids,
} from "./services/firestoreService";

// Pages
import { Logbook } from "./pages/Logbook";
import { KanbanBoard } from "./pages/Projects";
import { TeamPage } from "./pages/Team";
import { Analytics } from "./pages/Analytics";
import { CalendarView } from "./pages/CalendarView";
import { Upcoming } from "./pages/Upcoming";
import { Focus } from "./pages/Focus";
import { MyDay } from "./pages/MyDay";
import { AuthPage } from "./pages/AuthPage";
import { ProfilePage } from "./pages/ProfilePage";
import { PreferencesPage } from "./pages/PreferencesPage";
import { DailySummary } from "./components/DailySummary";
import { OnboardingModal } from "./components/OnboardingModal";
import { InstallPrompt } from "./components/InstallPrompt";
import { WelcomeWizard } from "./components/WelcomeWizard";
import { FeatureIntroModal } from "./components/FeatureIntroModal";
import { ReloadPrompt } from "./components/ReloadPrompt";
import { CookieToast } from "./components/CookieToast";
import { PrivacyPolicy, TermsOfService } from "./components/LegalPages";
import { AlarmManager } from "./components/AlarmManager";
import { DemoTour } from "./components/DemoTour";
import { DemoPlayback } from "./components/DemoPlayback";
import { requestNotificationPermission } from "./services/messagingService";

function App() {
  const [currentView, setCurrentView] = useState("today");
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [demoPlaybackDone, setDemoPlaybackDone] = useState(false);
  const { t } = useTranslation();

  // Zustand State
  const isAuthenticated = useStore((state) => state.isAuthenticated);
  const setIsAuthenticated = useStore((state) => state.setIsAuthenticated);
  const isDemoMode = useStore((state) => state.isDemoMode);
  const setIsDemoMode = useStore((state) => state.setIsDemoMode);
  const setFirebaseUser = useStore((state) => state.setFirebaseUser);
  const setTasks = useStore((state) => state.setTasks);
  const setTeams = useStore((state) => state.setTeams);
  const setNotifications = useStore((state) => state.setNotifications);
  const notifications = useStore((state) => state.notifications);
  const firebaseUser = useStore((state) => state.firebaseUser);
  const tasks = useStore((state) => state.tasks);

  // Filter tasks to only show those the user is responsible for in their personal views
  const myTasks = tasks.filter((t) => {
    if (t.assignedTo) return Array.isArray(t.assignedTo) ? t.assignedTo.includes(firebaseUser?.uid as string) : t.assignedTo === firebaseUser?.uid;
    return t.ownerId === firebaseUser?.uid;
  });

  const toggleTask = useStore((state) => state.toggleTask);
  const setAddModalOpen = useStore((state) => state.setAddModalOpen);
  const editingTask = useStore((state) => state.editingTask);
  const setEditingTask = useStore((state) => state.setEditingTask);
  const currentSettingsPage = useStore((state) => state.currentSettingsPage);
  const customLists = useStore((state) => state.customLists);
  const addCustomList = useStore((state) => state.addCustomList);
  const language = useStore((state) => state.language);
  const mergeTeamMembersCache = useStore(
    (state) => state.mergeTeamMembersCache,
  );
  const isEs = language === "es";

  // Determine whether to show the right-side Analytics Panel to keep heavy views clean
  const showAnalyticsPanel = ["today", "inbox", "upcoming"].includes(currentView);

  // Auto-create shared project lists when projects arrive
  useEffect(() => {
    if (!firebaseUser || tasks.length === 0) return;

    // Map projects to whether they are shared or not
    const projectMap = new Map<string, boolean>();
    for (const task of tasks) {
      if (task.project && !task.completed) {
        const isShared = task.ownerId !== firebaseUser.uid || !!task.teamId;
        if (projectMap.has(task.project)) {
          if (isShared) projectMap.set(task.project, true);
        } else {
          projectMap.set(task.project, isShared);
        }
      }
    }

    if (projectMap.size === 0) return;

    // Check which projects don't exist in customLists yet
    const existingNames = new Set(customLists.map((l) => l.name.toLowerCase()));
    const sharedColors = [
      "bg-cyan-400",
      "bg-teal-400",
      "bg-indigo-400",
      "bg-violet-400",
      "bg-sky-400",
    ];
    let colorIdx = customLists.filter((l) => l.isShared).length;

    for (const [projectName, isShared] of projectMap.entries()) {
      if (!existingNames.has(projectName.toLowerCase())) {
        addCustomList({
          id: crypto.randomUUID(),
          name: projectName,
          color: isShared
            ? sharedColors[colorIdx % sharedColors.length]
            : "bg-emerald-400",
          icon: isShared ? "group" : "data_check",
          isShared,
        });
        if (isShared) colorIdx++;
      }
    }
  }, [tasks, firebaseUser, customLists, addCustomList]);



  // Auto-enter demo mode if URL param is present
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") === "true") {
      window.history.replaceState({}, "", window.location.pathname);
      loginAsDemo().catch(console.error);
    }
  }, []);

  // Firebase Auth Observer + Firestore Sync
  useEffect(() => {
    let unsubTasks: (() => void) | null = null;
    let unsubTeams: (() => void) | null = null;
    let unsubNotifs: (() => void) | null = null;

    const unsubAuth = onAuthChange((user) => {
      if (user) {
        // Demo mode: anonymous user — load mock data, skip Firestore
        if (user.isAnonymous) {
          setIsDemoMode(true);
          setIsAuthenticated(true);
          setFirebaseUser({
            uid: user.uid,
            email: "demo@flowapp.com",
            displayName: "Usuario Demo",
            photoURL: null,
          });
          setTasks(createDemoTasks(user.uid));
          setTeams(createDemoTeams(user.uid));
          setNotifications(DEMO_NOTIFICATIONS);
          mergeTeamMembersCache(DEMO_TEAM_MEMBERS_CACHE);
          setAuthLoading(false);
          return;
        }

        setIsAuthenticated(true);
        setFirebaseUser({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        });

        // Save user profile to Firestore
        saveUserProfile({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
        }).then((isNewUser) => {
          if (isNewUser) {
            localStorage.setItem("flow_needs_onboarding", "true");
            setNeedsOnboarding(true);
          }
          // Solicitar permiso para Notificaciones Push (Alarmas)
          requestNotificationPermission(user.uid);
        });

        // Subscribe to teams globally — always active so user sees new team invites in real-time
        unsubTeams = subscribeToTeams(user.uid, (fetchedTeams) => {
          setTeams(fetchedTeams);

          // Subscribe to real-time task updates — own tasks + team tasks
          const teamIds = fetchedTeams
            .map((t) => t.id)
            .filter(Boolean) as string[];
          if (unsubTasks) unsubTasks();
          unsubTasks = subscribeToTasks(user.uid, teamIds, (firestoreTasks) => {
            setTasks(firestoreTasks);
          });

          // Pre-load team member profiles into cache
          const allMemberUids = new Set<string>();
          fetchedTeams.forEach((t) =>
            t.members.forEach((m) => allMemberUids.add(m)),
          );
          if (allMemberUids.size > 0) {
            getUsersByUids(Array.from(allMemberUids)).then((profiles) => {
              mergeTeamMembersCache(profiles);
            });
          }
        });

        // Subscribe to notifications — powers the Bandeja badge and inbox notifications
        unsubNotifs = subscribeToNotifications(user.uid, (notifs) => {
          setNotifications(notifs);
        });

        // Auto-fetch calendar if previously connected
        if (localStorage.getItem("flow_gcal_connected") === "true") {
          import("./services/googleCalendarService").then(
            ({ getCalendarAccessToken, fetchCalendarEvents }) => {
              if (getCalendarAccessToken()) {
                fetchCalendarEvents(14)
                  .then((events) => {
                    if (events && events.length > 0) {
                      useStore.getState().setCalendarEvents(events);
                    }
                  })
                  .catch(() => { });
              }
            },
          );
        }
      } else {
        setIsAuthenticated(false);
        setIsDemoMode(false);
        setFirebaseUser(null);
        setTasks([]);
        setTeams([]);
        setNotifications([]);
        useStore.getState().setCalendarEvents([]);
        if (unsubTasks) {
          unsubTasks();
          unsubTasks = null;
        }
        if (unsubTeams) {
          unsubTeams();
          unsubTeams = null;
        }
        if (unsubNotifs) {
          unsubNotifs();
          unsubNotifs = null;
        }
      }
      setAuthLoading(false);
    });

    return () => {
      unsubAuth();
      if (unsubTasks) unsubTasks();
      if (unsubTeams) unsubTeams();
      if (unsubNotifs) unsubNotifs();
    };
  }, [
    setIsAuthenticated,
    setIsDemoMode,
    setFirebaseUser,
    setTasks,
    setTeams,
    setNotifications,
    mergeTeamMembersCache,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key &&
        e.key.toLowerCase() === "n" &&
        (e.target as HTMLElement).tagName !== "INPUT" &&
        (e.target as HTMLElement).tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        setAddModalOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setAddModalOpen]);

  useEffect(() => {
    const checkOnboarding = () => {
      if (
        isAuthenticated &&
        localStorage.getItem("flow_needs_onboarding") === "true"
      ) {
        setNeedsOnboarding(true);
      }
    };

    checkOnboarding();
    window.addEventListener("flow_needs_onboarding", checkOnboarding);

    return () => {
      window.removeEventListener("flow_needs_onboarding", checkOnboarding);
    };
  }, [isAuthenticated, authLoading]);

  // Legal pages — public routes, no auth required (needed for Google Play & OAuth review)
  if (window.location.pathname.endsWith("/privacy")) {
    return <PrivacyPolicy onClose={() => { window.location.href = "/flow/"; }} />;
  }
  if (window.location.pathname.endsWith("/terms")) {
    return <TermsOfService onClose={() => { window.location.href = "/flow/"; }} />;
  }

  // Loading splash
  if (authLoading) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="flex flex-col items-center gap-4 fade-in-up">
          <div className="bg-gradient-to-tr from-primary to-purple-400 aspect-square rounded-2xl size-16 flex items-center justify-center shadow-glow animate-pulse">
            <span className="material-symbols-outlined text-white text-[36px]">
              waves
            </span>
          </div>
          <span className="text-slate-500 text-sm font-medium">FLOW</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <AuthPage />
        <InstallPrompt />
        <ReloadPrompt />
      </>
    );
  }

  return (
    <div className="mesh-gradient-light dark:bg-none dark:bg-background-dark text-slate-900 dark:text-slate-100 font-display min-h-[100dvh] overflow-hidden flex selection:bg-primary selection:text-white relative bg-cover bg-center transition-colors duration-500">
      {/* Background Elements for liquid feel */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none z-0 overflow-hidden mix-blend-screen dark:mix-blend-normal opacity-70 dark:opacity-100">
        <div className="absolute top-[10%] left-[-10%] w-[50%] h-[50%] bg-primary/20 dark:bg-primary/20 rounded-full blur-[120px] dark:opacity-40"></div>
        <div className="absolute bottom-[-10%] right-[10%] w-[40%] h-[40%] bg-purple-600/20 dark:bg-purple-600/20 rounded-full blur-[100px] dark:opacity-30"></div>
        <div className="absolute top-[40%] left-[40%] w-[30%] h-[30%] bg-cyan-500/10 dark:bg-cyan-500/10 rounded-full blur-[100px] dark:opacity-20"></div>
      </div>

      {needsOnboarding && (
        <OnboardingModal
          onComplete={() => {
            localStorage.removeItem("flow_needs_onboarding");
            setNeedsOnboarding(false);
          }}
        />
      )}

      <MagicModal />
      <EditTaskModal task={editingTask} onClose={() => setEditingTask(null)} />
      <DailySummary />
      <InstallPrompt />
      <ReloadPrompt />
      <WelcomeWizard />
      <CookieToast />
      <AlarmManager />

      {currentView === "focus" && (
        <Focus onExit={() => setCurrentView("today")} />
      )}

      {/* Mobile Top Bar */}
      <div className="lg:hidden fixed top-0 left-0 w-full h-16 glass-card z-30 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="bg-gradient-to-tr from-primary to-purple-400 dark:from-primary dark:to-blue-400 aspect-square rounded-xl size-8 flex items-center justify-center">
            <span className="material-symbols-outlined text-white text-[18px]">
              waves
            </span>
          </div>
          <span className="font-bold text-lg">FLOW</span>
        </div>
        <button
          onClick={() => setIsMobileOpen(true)}
          className="text-slate-600 dark:text-slate-200"
        >
          <span className="material-symbols-outlined text-[28px]">menu</span>
        </button>
      </div>

      <Sidebar
        currentView={currentView}
        setCurrentView={(view) => {
          // Primero limpie cualquier página de configuración activa
          useStore.getState().setCurrentSettingsPage(null);
          // Luego actualice la vista local
          setCurrentView(view);
        }}
        isMobileOpen={isMobileOpen}
        setIsMobileOpen={setIsMobileOpen}
      />

      <main className="flex-1 h-[100dvh] overflow-y-auto relative z-10 px-6 pt-24 pb-10 lg:px-12 lg:pt-10">
        {isDemoMode && (
          <div className="sticky top-0 z-20 -mx-6 lg:-mx-12 mb-6 px-6 lg:px-12 py-3 bg-amber-400/95 dark:bg-amber-500/90 backdrop-blur-sm flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-amber-900">
              <span className="material-symbols-outlined text-[18px]">visibility</span>
              <span className="text-sm font-semibold">
                {isEs ? "Modo Demo — Los cambios no se guardan" : "Demo Mode — Changes are not saved"}
              </span>
            </div>
            <button
              onClick={() => logout()}
              className="text-xs font-bold bg-amber-900 text-amber-50 px-3 py-1.5 rounded-lg hover:bg-amber-800 transition-colors shrink-0"
            >
              {isEs ? "Crear cuenta gratis →" : "Create free account →"}
            </button>
          </div>
        )}
        <div className="max-w-6xl mx-auto mb-10 w-full">
          {currentSettingsPage === "profile" ? (
            <ProfilePage />
          ) : currentSettingsPage === "preferences" ? (
            <PreferencesPage />
          ) : currentView === "today" ? (
            <MyDay />
          ) : currentView === "inbox" ? (
            <>
              <FeatureIntroModal
                featureId="inbox"
                slides={[
                  {
                    icon: "all_inbox",
                    title: isEs ? "Bandeja de Entrada" : "Inbox",
                    description: isEs
                      ? "Tu bandeja para liberar la mente. Aquí llega todo lo que no tiene proyecto, listo para organizarse."
                      : "Your brain dump. Everything without a project lands here, ready to be organized.",
                    color: "from-blue-500 to-indigo-500",
                  },
                ]}
              />
              <div className="flex flex-col gap-1 mb-8 fade-in-up">
                <h1 className="text-3xl md:text-4xl font-bold tracking-tight mb-2">
                  {t("inbox")}
                </h1>
                <div className="flex flex-wrap items-baseline gap-3">
                  <span className="text-2xl font-bold text-primary">
                    {myTasks.filter((t) => !t.completed).length}
                  </span>
                  <span className="text-sm font-medium text-slate-500">
                    {t("tasks_remaining")}
                  </span>
                  <div className="mx-2 h-1 w-1 bg-slate-300 rounded-full hidden sm:block"></div>
                  <span className="text-sm font-medium text-amber-500 flex items-center gap-1.5 bg-amber-500/10 px-2 py-0.5 rounded-md">
                    <span className="material-symbols-outlined text-[14px] font-variation-settings-'FILL'1">
                      error
                    </span>{" "}
                    {
                      myTasks.filter(
                        (t) => t.priority === "high" && !t.completed,
                      ).length
                    }{" "}
                    {t("high_priority")}
                  </span>
                </div>
              </div>

              {/* Team Notifications */}
              {notifications.length > 0 && (
                <div className="mb-8 fade-in-up">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                      <span className="material-symbols-outlined text-[14px] text-primary">
                        notifications
                      </span>
                      {isEs ? "Notificaciones" : "Notifications"}
                      {notifications.filter((n) => !n.read).length > 0 && (
                        <span className="bg-primary text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                          {notifications.filter((n) => !n.read).length}
                        </span>
                      )}
                    </h2>
                    {notifications.filter((n) => !n.read).length > 0 &&
                      firebaseUser && (
                        <button
                          onClick={() =>
                            markAllNotificationsRead(firebaseUser.uid)
                          }
                          className="text-xs text-primary hover:text-primary/70 transition-colors"
                        >
                          {isEs ? "Marcar todo como leído" : "Mark all as read"}
                        </button>
                      )}
                  </div>
                  <div className="flex flex-col gap-2">
                    {notifications.map((notif) => (
                      <div
                        key={notif.id}
                        onClick={() =>
                          notif.id && markNotificationRead(notif.id)
                        }
                        className={`glass-card rounded-2xl p-4 flex items-start gap-4 cursor-pointer transition-all duration-200 hover:scale-[1.01] ${!notif.read ? "border border-primary/30 bg-primary/5 shadow-[0_0_15px_rgba(19,91,236,0.1)]" : "opacity-60"}`}
                      >
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${notif.type === "team_invite" ? "bg-emerald-500/20" : "bg-primary/20"}`}
                        >
                          <span
                            className={`material-symbols-outlined text-[20px] font-variation-settings-'FILL'1 ${notif.type === "team_invite" ? "text-emerald-400" : "text-primary"}`}
                          >
                            {notif.type === "team_invite"
                              ? "group_add"
                              : "notifications"}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p
                            className={`text-sm font-semibold ${!notif.read ? "text-slate-800 dark:text-white" : "text-slate-500"}`}
                          >
                            {notif.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {notif.body}
                          </p>
                        </div>
                        {!notif.read && (
                          <div className="w-2 h-2 bg-primary rounded-full shrink-0 mt-1 shadow-[0_0_6px_rgba(19,91,236,0.8)]"></div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <TaskList
                tasks={myTasks.filter((t) => !t.completed)}
                onToggle={toggleTask}
              />
            </>
          ) : currentView.startsWith("list_") ? (
            <KanbanBoard projectFilter={currentView.split("list_")[1]} />
          ) : currentView === "logbook" ? (
            <Logbook />
          ) : currentView === "calendar" ? (
            <CalendarView />
          ) : currentView === "projects" ? (
            <KanbanBoard />
          ) : currentView === "team" ? (
            <TeamPage />
          ) : currentView === "analytics" ? (
            <Analytics />
          ) : currentView === "upcoming" ? (
            <Upcoming />
          ) : currentView === "focus" ? (
            <div /> // Handled as overlay mode
          ) : (
            <div className="text-center mt-20 text-slate-500">
              <h2 className="text-xl">
                {isEs ? "Vista próximamente..." : "View coming soon..."}
              </h2>
            </div>
          )}
        </div>
      </main>

      {/* Mobile FAB - Agregar tarea rápida */}
      <AnimatePresence>
        {currentView !== "focus" && !currentSettingsPage && (
          <motion.button
            key="mobile-fab"
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: "spring", damping: 20, stiffness: 300 }}
            onClick={() => setAddModalOpen(true)}
            className="lg:hidden fixed bottom-6 right-6 z-40 size-14 rounded-full bg-gradient-to-br from-primary to-purple-500 shadow-lg shadow-primary/30 flex items-center justify-center active:scale-95 transition-transform"
          >
            <span className="material-symbols-outlined text-white text-[28px]">
              add
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {showAnalyticsPanel && <AnalyticsPanel />}
      {isDemoMode && !demoPlaybackDone && (
        <DemoPlayback
          currentView={currentView}
          setCurrentView={setCurrentView}
          onComplete={() => setDemoPlaybackDone(true)}
        />
      )}
      {isDemoMode && demoPlaybackDone && <DemoTour currentView={currentView} />}
    </div>
  );
}

export default App;
