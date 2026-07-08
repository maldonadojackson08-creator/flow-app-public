import { useState } from "react";
import { TaskList } from "../components/TaskList";
import { useStore } from "../store/useStore";
import { useTranslation } from "../useTranslation";
import {
  fetchCalendarEvents,
  isCalendarConnected,
} from "../services/googleCalendarService";
import { FeatureIntroModal } from "../components/FeatureIntroModal";

export function Upcoming() {
  const { t } = useTranslation();
  const allTasks = useStore((state) => state.tasks);
  const firebaseUser = useStore((state) => state.firebaseUser);

  // Filter to only show tasks this user is responsible for
  const tasks = allTasks.filter((t) => {
    if (t.assignedTo) return Array.isArray(t.assignedTo) ? t.assignedTo.includes(firebaseUser?.uid as string) : t.assignedTo === firebaseUser?.uid;
    return t.ownerId === firebaseUser?.uid;
  });

  const language = useStore((state) => state.language);
  const calendarEvents = useStore((state) => state.calendarEvents);
  const setCalendarEvents = useStore((state) => state.setCalendarEvents);
  const isEs = language === "es";
  const dayLabels = isEs
    ? ["D", "L", "M", "M", "J", "V", "S"]
    : ["S", "M", "T", "W", "T", "F", "S"];

  const [calLoading, setCalLoading] = useState(false);
  const [calError, setCalError] = useState<string | null>(null);
  const [calConnected, setCalConnected] = useState(isCalendarConnected());

  const now = new Date();
  const monthName = now.toLocaleDateString(isEs ? "es-MX" : "en-US", {
    month: "long",
    year: "numeric",
  });
  const todayStr = now.toLocaleDateString(isEs ? "es-MX" : "en-US", {
    month: "short",
    day: "numeric",
  });
  const tomorrowDate = new Date(now);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowStr = tomorrowDate.toLocaleDateString(
    isEs ? "es-MX" : "en-US",
    { month: "short", day: "numeric" },
  );

  const activeTasks = tasks.filter((t) => !t.completed);

  // Calendar sync
  const handleRefreshEvents = async () => {
    setCalLoading(true);
    setCalError(null);
    try {
      const events = await fetchCalendarEvents(14);
      setCalendarEvents(events);
      setCalConnected(true);
    } catch (err: any) {
      setCalError(err.message || "Error");
    } finally {
      setCalLoading(false);
    }
  };

  const handleConnectCalendar = async () => {
    setCalLoading(true);
    setCalError(null);
    try {
      const { loginWithGoogle } = await import("../services/authService");
      // This redirects to Google — calendar token handled on return by App.tsx
      await loginWithGoogle();
    } catch (err: any) {
      setCalError(err.message || "Error connecting.");
      setCalLoading(false);
    }
  };

  // Separate events into today, tomorrow, later
  const isToday = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toDateString() === now.toDateString();
  };
  const isTomorrow = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toDateString() === tomorrowDate.toDateString();
  };

  const todayEvents = calendarEvents.filter((e) => isToday(e.start));
  const tomorrowEvents = calendarEvents.filter((e) => isTomorrow(e.start));
  const laterEvents = calendarEvents.filter(
    (e) => !isToday(e.start) && !isTomorrow(e.start),
  );

  const formatEventTime = (dateStr: string, allDay: boolean) => {
    if (allDay) return isEs ? "Todo el día" : "All day";
    const d = new Date(dateStr);
    return d.toLocaleTimeString(isEs ? "es-MX" : "en-US", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatEventDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString(isEs ? "es-MX" : "en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  };

  const EventCard = ({ event }: { event: (typeof calendarEvents)[0] }) => (
    <a
      href={event.htmlLink || "#"}
      target="_blank"
      rel="noopener noreferrer"
      className="glass-panel flex items-center gap-4 rounded-xl px-4 py-3 hover:bg-white/80 dark:hover:bg-white/5 transition-all group cursor-pointer"
    >
      <div className="w-1 h-8 rounded-full bg-gradient-to-b from-cyan-400 to-blue-500 shrink-0"></div>
      <div className="flex flex-col flex-1 min-w-0">
        <span className="text-sm font-medium text-slate-800 dark:text-white truncate group-hover:text-primary transition-colors">
          {event.summary}
        </span>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[10px] text-cyan-400 font-medium">
            {formatEventTime(event.start, event.allDay)}
          </span>
          {event.location && (
            <span className="text-[10px] text-slate-500 truncate">
              📍 {event.location}
            </span>
          )}
        </div>
      </div>
      <span className="material-symbols-outlined text-[16px] text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
        open_in_new
      </span>
    </a>
  );

  return (
    <div className="flex h-full w-full fade-in-up -mx-8 lg:-mx-12 px-8 lg:px-12 gap-8 pb-20 relative">
      <FeatureIntroModal
        featureId="upcoming"
        slides={[
          {
            icon: "calendar_today",
            title: isEs ? "El Futuro es Tuyo" : "The Future is Yours",
            description: isEs
              ? "Revisa lo que viene. Conecta Google Calendar para ver tus eventos y tareas del ecosistema FLOW en un solo lugar."
              : "See what’s coming. Connect Google Calendar to view your events and FLOW tasks in one place.",
            color: "from-cyan-400 to-blue-500",
          },
        ]}
      />
      {/* Calendar Sidebar */}
      <aside className="w-[320px] hidden xl:flex flex-col gap-8 shrink-0 relative z-20">
        <div className="glass-panel p-6 rounded-3xl flex flex-col gap-4">
          <div className="flex items-center justify-between mb-2">
            <button className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors p-1 rounded-full hover:bg-slate-200 dark:hover:bg-white/10">
              <span className="material-symbols-outlined text-[20px]">
                chevron_left
              </span>
            </button>
            <span className="text-slate-900 dark:text-white text-base font-bold capitalize">
              {monthName}
            </span>
            <button className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors p-1 rounded-full hover:bg-slate-200 dark:hover:bg-white/10">
              <span className="material-symbols-outlined text-[20px]">
                chevron_right
              </span>
            </button>
          </div>
          <div className="grid grid-cols-7 gap-y-4 text-center">
            {dayLabels.map((d, i) => (
              <span key={i} className="text-slate-500 text-xs font-bold">
                {d}
              </span>
            ))}
            {Array.from({ length: 28 }, (_, i) => {
              const day = i + 1;
              const isCurrentDay = day === now.getDate();
              const hasEvent = calendarEvents.some((e) => {
                const ed = new Date(e.start);
                return ed.getDate() === day && ed.getMonth() === now.getMonth();
              });
              if (isCurrentDay) {
                return (
                  <button
                    key={i}
                    className="relative w-8 h-8 mx-auto flex items-center justify-center text-white text-sm bg-primary rounded-full shadow-lg shadow-primary/30"
                  >
                    {day}
                  </button>
                );
              }
              return (
                <button
                  key={i}
                  className="text-slate-500 dark:text-slate-400 text-sm hover:bg-slate-200 dark:hover:bg-white/5 rounded-full w-8 h-8 mx-auto flex items-center justify-center flex-col gap-0.5 relative group"
                >
                  <span className="group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                    {day}
                  </span>
                  {hasEvent && (
                    <span className="absolute bottom-1 w-1 h-1 rounded-full bg-cyan-400 shadow-[0_0_4px_#22d3ee]"></span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Google Calendar Connect */}
        <div className="flex flex-col gap-3">
          <h3 className="text-slate-500 text-xs font-bold tracking-wider uppercase mb-1">
            {t("synced_calendars")}
          </h3>

          {calConnected ? (
            <div className="glass-panel p-4 rounded-2xl flex items-center justify-between group">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center">
                  <img
                    alt="Google Calendar"
                    className="w-6 h-6"
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuC-_Fj-wX5CfUm3W4RzVECkTvEUrNhNYN6S9njvu89Dk2HlZxvzOzpdXvJ_NdbpqHu8bQvm7bUK4TC6Y-VpnSVNCQ3k63scYnluHz18tYsU8-JwKrnsxmtqfNollqyP_1PW4F06MZ3FXWEKWBk9rZi0NPx4aMNyd0bOKyYgwRY2ih8uQzm-KQ3WtT5IbaWyp3pFQoOojv9ntwQ6CrkcklZzl4BzPdRFoi2EFVM6ucC-cmWAc-JK34jG270D-d9BQ4j4zIgojjxZ4iw"
                  />
                </div>
                <div className="flex flex-col">
                  <span className="text-slate-900 dark:text-white text-sm font-medium">
                    Google Calendar
                  </span>
                  <span className="text-emerald-400 text-xs flex items-center gap-1.5 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_4px_#34d399]"></span>
                    {t("synced")}
                  </span>
                </div>
              </div>
              <button
                onClick={handleRefreshEvents}
                disabled={calLoading}
                className="text-slate-400 hover:text-primary transition-colors p-1.5 rounded-lg hover:bg-white/10"
                title={isEs ? "Actualizar" : "Refresh"}
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${calLoading ? "animate-spin" : ""}`}
                >
                  refresh
                </span>
              </button>
            </div>
          ) : (
            <button
              onClick={handleConnectCalendar}
              disabled={calLoading}
              className="glass-panel p-4 rounded-2xl flex items-center gap-3 w-full text-left hover:bg-white/10 transition-colors group"
            >
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shrink-0">
                <img
                  alt="Google Calendar"
                  className="w-6 h-6"
                  src="https://lh3.googleusercontent.com/aida-public/AB6AXuC-_Fj-wX5CfUm3W4RzVECkTvEUrNhNYN6S9njvu89Dk2HlZxvzOzpdXvJ_NdbpqHu8bQvm7bUK4TC6Y-VpnSVNCQ3k63scYnluHz18tYsU8-JwKrnsxmtqfNollqyP_1PW4F06MZ3FXWEKWBk9rZi0NPx4aMNyd0bOKyYgwRY2ih8uQzm-KQ3WtT5IbaWyp3pFQoOojv9ntwQ6CrkcklZzl4BzPdRFoi2EFVM6ucC-cmWAc-JK34jG270D-d9BQ4j4zIgojjxZ4iw"
                />
              </div>
              <div className="flex flex-col flex-1">
                <span className="text-slate-900 dark:text-white text-sm font-medium">
                  Google Calendar
                </span>
                <span className="text-slate-500 text-xs font-medium group-hover:text-primary transition-colors">
                  {localStorage.getItem("flow_gcal_connected") === "true"
                    ? isEs
                      ? "Haz clic para reconectar el calendario"
                      : "Click to reconnect calendar"
                    : isEs
                      ? "Inicia sesión con Google para sincronizar"
                      : "Sign in with Google to sync"}
                </span>
              </div>
            </button>
          )}

          {calError && <p className="text-xs text-red-400 px-2">{calError}</p>}
        </div>
      </aside>

      {/* Main Timeline */}
      <main className="flex-1 flex flex-col gap-12 pb-32 w-full">
        {/* Today */}
        <section className="flex flex-col gap-6">
          <header className="flex items-baseline justify-between sticky top-0 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-xl z-20 py-4 border-b border-slate-200 dark:border-white/5">
            <div className="flex items-baseline gap-3">
              <h2 className="text-slate-900 dark:text-white text-3xl font-bold tracking-tight">
                {t("today")}
              </h2>
              <span className="text-slate-500 text-lg font-medium">
                {todayStr}
              </span>
            </div>
            <div className="text-sm font-medium text-primary">
              {activeTasks.length} {t("tasks_left")}
            </div>
          </header>

          {/* Today's Calendar Events */}
          {todayEvents.length > 0 && (
            <div className="flex flex-col gap-2 mt-4">
              <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                <span className="material-symbols-outlined text-[14px]">
                  event
                </span>
                {isEs ? "Eventos del Calendario" : "Calendar Events"}
              </h3>
              {todayEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          )}

          <div className="flex flex-col gap-4 pt-2">
            <TaskList tasks={activeTasks} />
          </div>
        </section>

        {/* Tomorrow */}
        <section className="flex flex-col gap-6 opacity-90">
          <header className="flex items-baseline justify-between sticky top-0 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-xl z-20 py-4 border-b border-slate-200 dark:border-white/5">
            <div className="flex items-baseline gap-3">
              <h2 className="text-slate-700 dark:text-slate-200 text-2xl font-bold tracking-tight">
                {t("tomorrow")}
              </h2>
              <span className="text-slate-500 text-lg font-medium">
                {tomorrowStr}
              </span>
            </div>
          </header>

          {tomorrowEvents.length > 0 ? (
            <div className="flex flex-col gap-2 pt-2">
              {tomorrowEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-4 pt-4 text-sm text-slate-500 italic px-2">
              {isEs ? "Sin eventos para mañana." : "No events for tomorrow."}
            </div>
          )}
        </section>

        {/* Later this week / Next week */}
        {laterEvents.length > 0 && (
          <section className="flex flex-col gap-6 opacity-80 hover:opacity-100 transition-opacity duration-500">
            <header className="flex items-baseline justify-between sticky top-0 bg-background-light/95 dark:bg-background-dark/95 backdrop-blur-xl z-20 py-4 border-b border-slate-200 dark:border-white/5">
              <div className="flex items-baseline gap-3">
                <h2 className="text-slate-500 dark:text-slate-400 text-xl font-bold tracking-tight">
                  {t("next_week")}
                </h2>
              </div>
            </header>
            <div className="flex flex-col gap-2 pt-2">
              {laterEvents.map((event) => (
                <div key={event.id} className="flex items-center gap-3">
                  <span className="text-[10px] text-slate-500 font-mono w-20 shrink-0">
                    {formatEventDate(event.start)}
                  </span>
                  <EventCard event={event} />
                </div>
              ))}
            </div>
          </section>
        )}

        {calendarEvents.length === 0 && activeTasks.length === 0 && (
          <div className="h-32 flex items-center justify-center text-slate-600 text-sm font-medium">
            {t("all_caught_up")}
          </div>
        )}
      </main>
    </div>
  );
}
