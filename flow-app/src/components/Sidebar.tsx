import { useState, useRef, useEffect } from "react";
import { useStore } from "../store/useStore";
import { useTranslation } from "../useTranslation";
import { logout } from "../services/authService";
import { FeatureIntroModal } from "./FeatureIntroModal";

interface SidebarProps {
  currentView: string;
  setCurrentView: (view: string) => void;
  isMobileOpen: boolean;
  setIsMobileOpen: (isOpen: boolean) => void;
}

export function Sidebar({
  currentView,
  setCurrentView,
  isMobileOpen,
  setIsMobileOpen,
}: SidebarProps) {
  const {
    setAddModalOpen,
    tasks,
    theme,
    setTheme,
    language,
    setLanguage,
    firebaseUser,
    customLists,
    addCustomList,
    updateCustomList,
    removeCustomList,
    setCurrentSettingsPage,
    notifications,
  } = useStore();
  const { t } = useTranslation();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAddingList, setIsAddingList] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [newListColor, setNewListColor] = useState("bg-purple-400");
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [editListName, setEditListName] = useState("");
  const [contextMenuId, setContextMenuId] = useState<string | null>(null);
  const settingsRef = useRef<HTMLDivElement>(null);
  const listInputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  const colorOptions = [
    "bg-rose-400",
    "bg-pink-400",
    "bg-purple-400",
    "bg-blue-400",
    "bg-cyan-400",
    "bg-emerald-400",
    "bg-amber-400",
    "bg-orange-400",
    "bg-red-400",
    "bg-indigo-400",
  ];

  const isEs = language === "es";

  const handleAddList = () => {
    if (newListName.trim()) {
      addCustomList({
        id: crypto.randomUUID(),
        name: newListName.trim(),
        color: newListColor,
        icon: "list",
      });
      setNewListName("");
      setNewListColor("bg-purple-400");
      setIsAddingList(false);
    }
  };

  const handleRename = (id: string) => {
    if (editListName.trim()) {
      updateCustomList(id, { name: editListName.trim() });
      setEditingListId(null);
      setEditListName("");
    }
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        settingsRef.current &&
        !settingsRef.current.contains(event.target as Node)
      ) {
        setIsSettingsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <>
      {/* Mobile Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-[4px] z-30 lg:hidden fade-in cursor-pointer"
          onClick={() => setIsMobileOpen(false)}
        ></div>
      )}

      <aside
        className={`fixed lg:relative w-72 h-[100dvh] z-40 shrink-0 transition-transform duration-300 lg:translate-x-0 ${isMobileOpen ? "translate-x-0 shadow-[0_0_40px_rgba(0,0,0,0.3)]" : "-translate-x-full"}`}
      >
        {/* Isolated glass layer to avoid WebKit transform overwrite bug */}
        <div className="absolute inset-0 glass-panel border-r border-white/20 dark:border-white/5 pointer-events-none"></div>

        <div className="relative w-full h-full flex flex-col justify-between pb-safe pt-6 px-6 lg:pb-6 z-10">
          {/* Mobile Close Button */}
          <button
            className="lg:hidden absolute top-4 right-4 text-slate-500 hover:text-slate-800 dark:hover:text-white"
            onClick={() => setIsMobileOpen(false)}
          >
            <span className="material-symbols-outlined">close</span>
          </button>
          {/* Scrollable Middle Section */}
          <div
            className="flex flex-col gap-8 flex-1 overflow-y-auto min-h-0 pr-2 pb-4 
            [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-200 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700/50 [&::-webkit-scrollbar-track]:bg-transparent"
          >
            {/* Logo & User */}
            <div
              className="flex items-center gap-3 px-2 cursor-pointer"
              onClick={() => {
                setCurrentView("today");
                setIsMobileOpen(false);
              }}
            >
              <div className="bg-gradient-to-tr from-primary to-purple-400 dark:from-primary dark:to-blue-400 aspect-square rounded-xl size-10 flex items-center justify-center">
                <span className="material-symbols-outlined text-white text-[24px]">
                  waves
                </span>
              </div>
              <div>
                <h1 className="text-slate-900 dark:text-white text-xl font-bold tracking-tight">
                  FLOW
                </h1>
                <p className="text-slate-500 text-xs font-medium tracking-wide">
                  PREMIUM
                </p>
              </div>
            </div>

            {/* Navigation */}
            <nav className="flex flex-col gap-2">
              <button
                onClick={() => {
                  setCurrentView("inbox");
                  setIsMobileOpen(false);
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${currentView === "inbox" ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_15px_rgba(19,91,236,0.15)] relative overflow-hidden" : "text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5"}`}
              >
                {currentView === "inbox" && (
                  <div className="absolute inset-0 bg-primary/5 group-hover:bg-primary/10 transition-colors"></div>
                )}
                <span
                  className={`material-symbols-outlined text-[22px] transition-colors ${currentView === "inbox" ? "font-variation-settings-'FILL'1" : "group-hover:text-primary"}`}
                >
                  inbox
                </span>
                <span
                  className={`text-sm ${currentView === "inbox" ? "font-semibold relative z-10" : "font-medium"}`}
                >
                  {t("inbox")}
                </span>
                {(() => {
                  const unreadNotifs = notifications.filter(
                    (n) => !n.read,
                  ).length;
                  const pendingTasks = tasks.filter((t) => !t.completed).length;
                  const total = pendingTasks + unreadNotifs;
                  return (
                    <span
                      className={`ml-auto text-xs font-semibold px-2 py-0.5 rounded-md transition-colors ${unreadNotifs > 0 ? "bg-primary text-white shadow-[0_0_8px_rgba(19,91,236,0.5)]" : "bg-white/50 dark:bg-white/5 text-slate-500 dark:text-slate-400 group-hover:bg-primary/20 group-hover:text-primary"}`}
                    >
                      {total}
                    </span>
                  );
                })()}
              </button>

              <button
                onClick={() => {
                  setCurrentView("today");
                  setIsMobileOpen(false);
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${currentView === "today" ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_15px_rgba(19,91,236,0.15)] relative overflow-hidden" : "text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5"}`}
              >
                {currentView === "today" && (
                  <div className="absolute inset-0 bg-primary/5 group-hover:bg-primary/10 transition-colors"></div>
                )}
                <span
                  className={`material-symbols-outlined text-[22px] transition-colors ${currentView === "today" ? "font-variation-settings-'FILL'1" : "group-hover:text-amber-400"}`}
                >
                  wb_sunny
                </span>
                <span
                  className={`text-sm ${currentView === "today" ? "font-semibold relative z-10" : "font-medium"}`}
                >
                  {t("my_day")}
                </span>
              </button>

              <button
                onClick={() => {
                  setCurrentView("projects");
                  setIsMobileOpen(false);
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${currentView === "projects" ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_15px_rgba(19,91,236,0.15)] relative overflow-hidden" : "text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5"}`}
              >
                {currentView === "projects" && (
                  <div className="absolute inset-0 bg-primary/5 group-hover:bg-primary/10 transition-colors"></div>
                )}
                <span
                  className={`material-symbols-outlined text-[22px] transition-colors ${currentView === "projects" ? "font-variation-settings-'FILL'1" : "group-hover:text-pink-500"}`}
                >
                  folder_open
                </span>
                <span
                  className={`text-sm ${currentView === "projects" ? "font-semibold relative z-10" : "font-medium"}`}
                >
                  {t("projects")}
                </span>
              </button>

              <button
                onClick={() => {
                  setCurrentView("upcoming");
                  setIsMobileOpen(false);
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${currentView === "upcoming" ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_15px_rgba(19,91,236,0.15)] relative overflow-hidden" : "text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5"}`}
              >
                {currentView === "upcoming" && (
                  <div className="absolute inset-0 bg-primary/5 group-hover:bg-primary/10 transition-colors"></div>
                )}
                <span
                  className={`material-symbols-outlined text-[22px] transition-colors ${currentView === "upcoming" ? "font-variation-settings-'FILL'1" : "group-hover:text-cyan-400"}`}
                >
                  calendar_month
                </span>
                <span
                  className={`text-sm ${currentView === "upcoming" ? "font-semibold relative z-10" : "font-medium"}`}
                >
                  {t("upcoming")}
                </span>
              </button>

              <button
                onClick={() => {
                  setCurrentView("calendar");
                  setIsMobileOpen(false);
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${currentView === "calendar" ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_15px_rgba(19,91,236,0.15)] relative overflow-hidden" : "text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5"}`}
              >
                {currentView === "calendar" && (
                  <div className="absolute inset-0 bg-primary/5 group-hover:bg-primary/10 transition-colors"></div>
                )}
                <span
                  className={`material-symbols-outlined text-[22px] transition-colors ${currentView === "calendar" ? "font-variation-settings-'FILL'1" : "group-hover:text-indigo-400"}`}
                >
                  calendar_view_month
                </span>
                <span
                  className={`text-sm ${currentView === "calendar" ? "font-semibold relative z-10" : "font-medium"}`}
                >
                  {isEs ? "Calendario" : "Calendar"}
                </span>
              </button>

              <button
                onClick={() => {
                  setCurrentView("team");
                  setIsMobileOpen(false);
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${currentView === "team" ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_15px_rgba(19,91,236,0.15)] relative overflow-hidden" : "text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5"}`}
              >
                {currentView === "team" && (
                  <div className="absolute inset-0 bg-primary/5 group-hover:bg-primary/10 transition-colors"></div>
                )}
                <span
                  className={`material-symbols-outlined text-[22px] transition-colors ${currentView === "team" ? "font-variation-settings-'FILL'1" : "group-hover:text-emerald-400"}`}
                >
                  group
                </span>
                <span
                  className={`text-sm ${currentView === "team" ? "font-semibold relative z-10" : "font-medium"}`}
                >
                  {t("team")}
                </span>
              </button>

              <button
                onClick={() => {
                  setCurrentView("analytics");
                  setIsMobileOpen(false);
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${currentView === "analytics" ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_15px_rgba(19,91,236,0.15)] relative overflow-hidden" : "text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5"}`}
              >
                {currentView === "analytics" && (
                  <div className="absolute inset-0 bg-primary/5 group-hover:bg-primary/10 transition-colors"></div>
                )}
                <span
                  className={`material-symbols-outlined text-[22px] transition-colors ${currentView === "analytics" ? "font-variation-settings-'FILL'1" : "group-hover:text-blue-400"}`}
                >
                  analytics
                </span>
                <span
                  className={`text-sm ${currentView === "analytics" ? "font-semibold relative z-10" : "font-medium"}`}
                >
                  {t("analytics")}
                </span>
              </button>

              <button
                onClick={() => {
                  setCurrentView("logbook");
                  setIsMobileOpen(false);
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${currentView === "logbook" ? "bg-primary/10 text-primary border border-primary/20 shadow-[0_0_15px_rgba(19,91,236,0.15)] relative overflow-hidden" : "text-slate-500 dark:text-slate-400 hover:text-primary dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5"}`}
              >
                {currentView === "logbook" && (
                  <div className="absolute inset-0 bg-primary/5 group-hover:bg-primary/10 transition-colors"></div>
                )}
                <span
                  className={`material-symbols-outlined text-[22px] transition-colors ${currentView === "logbook" ? "font-variation-settings-'FILL'1" : "group-hover:text-purple-400"}`}
                >
                  inventory_2
                </span>
                <span
                  className={`text-sm ${currentView === "logbook" ? "font-semibold relative z-10" : "font-medium"}`}
                >
                  {t("logbook")}
                </span>
              </button>

              <button
                onClick={() => {
                  setCurrentView("focus");
                  setIsMobileOpen(false);
                }}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${currentView === "focus" ? "bg-amber-500/10 text-amber-500 border border-amber-500/20 shadow-[0_0_15px_rgba(245,158,11,0.15)] relative overflow-hidden" : "text-slate-500 dark:text-slate-400 hover:text-amber-500 hover:bg-amber-500/10"}`}
              >
                <span
                  className={`material-symbols-outlined text-[22px] transition-colors ${currentView === "focus" ? "font-variation-settings-'FILL'1 text-amber-500" : "group-hover:text-amber-500"}`}
                >
                  center_focus_strong
                </span>
                <span
                  className={`text-sm ${currentView === "focus" ? "font-semibold relative z-10" : "font-medium"}`}
                >
                  {t("focus")}
                </span>
              </button>

              <div className="pt-4 pb-2 flex items-center justify-between px-4">
                <p className="text-xs font-bold text-slate-400 dark:text-slate-600 uppercase tracking-widest">
                  {t("your_lists")}
                </p>
                <button
                  onClick={() => {
                    setIsAddingList(true);
                    setTimeout(() => listInputRef.current?.focus(), 50);
                  }}
                  className="text-slate-500 hover:text-primary transition-colors p-0.5 rounded hover:bg-slate-200 dark:hover:bg-white/10"
                  title={isEs ? "Agregar lista" : "Add list"}
                >
                  <span className="material-symbols-outlined text-[16px]">
                    add
                  </span>
                </button>
              </div>

              {/* Inline add list */}
              {isAddingList && (
                <div className="px-4 pb-3 flex flex-col gap-2">
                  <FeatureIntroModal
                    featureId="add_list"
                    slides={[
                      {
                        icon: "playlist_add",
                        title: isEs ? "Listas Personalizadas" : "Custom Lists",
                        description: isEs
                          ? "Agrupa tareas por cliente, área o tema. Dale color a tu organización."
                          : "Group tasks by client, area, or topic. Add color to your organization.",
                        color: "from-purple-500 to-indigo-500",
                      },
                    ]}
                  />
                  <div className="flex items-center gap-2 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-1.5 focus-within:ring-2 focus-within:ring-primary/50 transition-all">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${newListColor}`}
                    ></span>
                    <input
                      ref={listInputRef}
                      type="text"
                      value={newListName}
                      onChange={(e) => setNewListName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleAddList();
                        if (e.key === "Escape") {
                          setNewListName("");
                          setIsAddingList(false);
                        }
                      }}
                      placeholder={
                        isEs ? "Nombre de la lista..." : "List name..."
                      }
                      className="bg-transparent text-sm text-slate-800 dark:text-white placeholder:text-slate-400 outline-none flex-1 py-0.5"
                      maxLength={30}
                    />
                    <button
                      onClick={handleAddList}
                      className="text-primary hover:text-white transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        check
                      </span>
                    </button>
                    <button
                      onClick={() => {
                        setNewListName("");
                        setIsAddingList(false);
                      }}
                      className="text-slate-400 hover:text-red-400 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[14px]">
                        close
                      </span>
                    </button>
                  </div>
                  {/* Color picker */}
                  <div className="flex gap-1.5 px-1">
                    {colorOptions.map((c) => (
                      <button
                        key={c}
                        onClick={() => setNewListColor(c)}
                        className={`h-4 w-4 rounded-full ${c} transition-all ${newListColor === c ? "ring-2 ring-white ring-offset-1 ring-offset-slate-900 scale-125" : "opacity-60 hover:opacity-100"}`}
                      />
                    ))}
                  </div>
                </div>
              )}

              <ul className="flex flex-col gap-0.5">
                {customLists.length === 0 && !isAddingList && (
                  <li className="px-4 py-3 text-xs text-slate-500 italic">
                    {isEs
                      ? "Haz click en + para crear una lista"
                      : "Click + to create a list"}
                  </li>
                )}
                {customLists.map((list) => (
                  <li key={list.id} className="relative group">
                    {editingListId === list.id ? (
                      <div className="flex items-center gap-2 px-4 py-1.5">
                        <span
                          className={`h-2 w-2 rounded-full ${list.color} shrink-0`}
                        ></span>
                        <input
                          ref={editInputRef}
                          type="text"
                          value={editListName}
                          onChange={(e) => setEditListName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleRename(list.id);
                            if (e.key === "Escape") {
                              setEditingListId(null);
                              setEditListName("");
                            }
                          }}
                          autoFocus
                          className="bg-slate-100 dark:bg-white/5 border border-primary/30 rounded px-2 py-1 text-sm text-slate-800 dark:text-white outline-none flex-1"
                          maxLength={30}
                        />
                        <button
                          onClick={() => handleRename(list.id)}
                          className="text-primary"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            check
                          </span>
                        </button>
                        <button
                          onClick={() => {
                            setEditingListId(null);
                            setEditListName("");
                          }}
                          className="text-slate-400"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            close
                          </span>
                        </button>
                      </div>
                    ) : (
                      <div
                        onClick={() => {
                          setCurrentView("list_" + list.name);
                          setIsMobileOpen(false);
                          setContextMenuId(null);
                        }}
                        className={`flex cursor-pointer items-center gap-3 px-4 py-2 text-sm font-medium transition-colors ${currentView === "list_" + list.name ? "text-primary bg-primary/10 rounded-xl" : "text-slate-600 dark:text-slate-400 hover:text-primary dark:hover:text-white"}`}
                      >
                        {list.isShared ? (
                          <span className="material-symbols-outlined text-[14px] text-cyan-400 shrink-0">
                            group
                          </span>
                        ) : (
                          <span
                            className={`h-2 w-2 rounded-full ${list.color} shrink-0`}
                          ></span>
                        )}
                        <span className="flex-1 truncate">{list.name}</span>
                        {(() => {
                          const count = tasks.filter(
                            (t) => !t.completed && t.project === list.name,
                          ).length;
                          return count > 0 ? (
                            <span className="text-[10px] font-semibold bg-white/5 text-slate-500 px-1.5 py-0.5 rounded-md shrink-0">
                              {count}
                            </span>
                          ) : null;
                        })()}

                        {/* Hover actions */}
                        <div className="flex gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingListId(list.id);
                              setEditListName(list.name);
                            }}
                            className="text-slate-400 hover:text-primary transition-colors p-0.5"
                            title={isEs ? "Renombrar" : "Rename"}
                          >
                            <span className="material-symbols-outlined text-[13px]">
                              edit
                            </span>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setContextMenuId(
                                contextMenuId === list.id ? null : list.id,
                              );
                            }}
                            className="text-slate-400 hover:text-primary transition-colors p-0.5"
                            title={isEs ? "Color" : "Color"}
                          >
                            <span className="material-symbols-outlined text-[13px]">
                              palette
                            </span>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              if (
                                confirm(
                                  isEs
                                    ? `¿Eliminar "${list.name}"?`
                                    : `Delete "${list.name}"?`,
                                )
                              ) {
                                removeCustomList(list.id);
                              }
                            }}
                            className="text-slate-400 hover:text-red-400 transition-colors p-0.5"
                            title={isEs ? "Eliminar" : "Delete"}
                          >
                            <span className="material-symbols-outlined text-[13px]">
                              delete
                            </span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Color picker dropdown */}
                    {contextMenuId === list.id && (
                      <div className="absolute left-8 top-full mt-1 z-50 bg-white dark:bg-surface-dark border border-slate-200 dark:border-white/10 rounded-xl shadow-xl p-2.5 flex gap-1.5 fade-in-up">
                        {colorOptions.map((c) => (
                          <button
                            key={c}
                            onClick={(e) => {
                              e.stopPropagation();
                              updateCustomList(list.id, { color: c });
                              setContextMenuId(null);
                            }}
                            className={`h-5 w-5 rounded-full ${c} transition-all ${list.color === c ? "ring-2 ring-primary scale-125" : "opacity-60 hover:opacity-100 hover:scale-110"}`}
                          />
                        ))}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          {/* User Profile & Actions */}
          <div className="flex flex-col gap-4 mt-auto pt-4 relative z-10">
            <button
              onClick={() => setAddModalOpen(true)}
              className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-primary to-purple-500 p-[1px] shadow-lg shadow-primary/20 transition-all hover:shadow-primary/40 hover:-translate-y-0.5"
            >
              <div className="relative flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white/10 dark:bg-background-dark/80 backdrop-blur-sm transition-all group-hover:bg-transparent dark:group-hover:bg-transparent">
                <span className="material-symbols-outlined text-white text-[20px] dark:text-primary group-hover:text-white transition-colors">
                  auto_awesome
                </span>
                <span className="text-sm font-bold text-white dark:text-primary group-hover:text-white transition-colors">
                  {t("magic_plus")}
                </span>
              </div>
            </button>

            <div
              className="flex items-center gap-2 px-2 pt-4 border-t border-slate-200 dark:border-white/5 cursor-pointer"
              onClick={(e) => {
                // Si el clic viene directamente de este contenedor o del área de información del usuario
                // cerramos el sidebar y abrimos el perfil
                const target = e.target as HTMLElement;
                if (!target.closest('button')) {
                  e.stopPropagation();
                  setIsMobileOpen(false);
                  setCurrentSettingsPage("profile");
                }
              }}
            >
              {firebaseUser?.photoURL ? (
                <div
                  className="h-10 w-10 rounded-full bg-cover bg-center border border-white/10 shrink-0"
                  style={{ backgroundImage: `url('${firebaseUser.photoURL}')` }}
                ></div>
              ) : (
                <div className="h-10 w-10 rounded-full bg-primary/20 border border-primary/30 shrink-0 flex items-center justify-center">
                  <span className="text-primary font-bold text-sm">
                    {(firebaseUser?.displayName ||
                      firebaseUser?.email ||
                      "U")[0].toUpperCase()}
                  </span>
                </div>
              )}
              <div className="flex flex-col truncate flex-1 min-w-0">
                <span className="text-sm font-medium text-slate-800 dark:text-white truncate">
                  {firebaseUser?.displayName || firebaseUser?.email || "User"}
                </span>
                <span className="text-[10px] text-slate-500 truncate">
                  {t("pro_member")}
                </span>
              </div>
              <div
                className="flex gap-1 shrink-0 ml-auto items-center relative"
                ref={settingsRef}
              >
                <button
                  onClick={() => setIsSettingsOpen(!isSettingsOpen)}
                  className={`text-slate-400 hover:text-primary dark:hover:text-white transition-colors p-1 rounded-md ${isSettingsOpen ? "bg-slate-200 dark:bg-white/10 text-primary dark:text-white" : ""}`}
                  title="Settings"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    settings
                  </span>
                </button>

                {isSettingsOpen && (
                  <div className="absolute right-0 bottom-full mb-2 w-48 bg-white dark:bg-surface-dark border border-slate-200 dark:border-white/10 rounded-xl shadow-xl z-50 overflow-hidden fade-in-up origin-bottom-right">
                    <ul className="flex flex-col p-1">
                      <li>
                        <button
                          className="w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-primary dark:hover:text-white transition-colors rounded-lg flex items-center gap-2"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsSettingsOpen(false);
                            setIsMobileOpen(false);
                            setCurrentSettingsPage("profile");
                          }}
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            person
                          </span>
                          {t("profile")}
                        </button>
                      </li>
                      <li>
                        <button
                          className="w-full text-left px-4 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-primary dark:hover:text-white transition-colors rounded-lg flex items-center gap-2"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsSettingsOpen(false);
                            setIsMobileOpen(false);
                            setCurrentSettingsPage("preferences");
                          }}
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            tune
                          </span>
                          {t("preferences")}
                        </button>
                      </li>
                      <div className="h-px w-full bg-slate-200 dark:bg-white/10 my-1"></div>
                      <li>
                        <button
                          className="w-full text-left px-4 py-2 text-sm text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors rounded-lg flex items-center gap-2"
                          onClick={() => {
                            setIsSettingsOpen(false);
                            logout();
                          }}
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            logout
                          </span>
                          {t("logout")}
                        </button>
                      </li>
                    </ul>
                  </div>
                )}
                <button
                  onClick={() => setLanguage(language === "es" ? "en" : "es")}
                  title="Toggle Language"
                  className="text-slate-400 hover:text-primary dark:hover:text-white transition-colors p-1 rounded-md hover:bg-slate-200 dark:hover:bg-white/10 text-xs font-bold w-[26px]"
                >
                  {language === "es" ? "ES" : "EN"}
                </button>
                <button
                  onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                  title="Toggle Light/Dark Theme"
                  className="text-slate-400 hover:text-primary dark:hover:text-white transition-colors p-1 rounded-md hover:bg-slate-200 dark:hover:bg-white/10"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    {theme === "dark" ? "light_mode" : "dark_mode"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
