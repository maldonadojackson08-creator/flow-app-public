import { create } from "zustand";
import type { CalendarEvent } from "../services/googleCalendarService";
import type { Notification, UserProfile } from "../services/firestoreService";

export interface Task {
  id: string;
  title: string;
  completed: boolean;
  status?: "todo" | "in_progress" | "review" | "done";
  priority: "low" | "med" | "high";
  energyLevel?: number; // Representa el consumo o "coste en puntos de batería" para el día
  estimatedTime?: string;
  project?: string;
  dueDate?: string;
  dueDateIso?: string;
  ownerId?: string;
  teamId?: string;
  assignedTo?: string | string[]; // Backwards compatibility or future multiple assignment
  assignees?: string[]; // New multiple assignment property
  dependencies?: string[]; // Array of Task IDs this task depends on
  subtasks?: { id: string; title: string; completed: boolean }[];
  createdAt?: any;
  completedAt?: any;
  completedInFocus?: boolean;
  timeSpent?: number; // Total accumulated time in seconds
  isTracking?: boolean; // True if the timer is currently running
  trackingStartTime?: number; // Timestamp when tracking started
  comments?: { id: string; userId: string; text: string; timestamp: number; isSystem?: boolean; attachment?: { id: string; name: string; url: string; type: string; size: number } }[];
  attachments?: { id: string; name: string; url: string; type: string; size: number; uploadedAt: number; uploadedBy: string }[];
  seriesId?: string;
  recurringInterval?: number;
  recurringUnit?: "minutes" | "hours";
  isLastInSeries?: boolean;
  googleEventId?: string;
}

export interface FirebaseUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export interface Team {
  id?: string;
  name: string;
  ownerId: string;
  members: string[];
  memberEmails: string[];
}

export interface CustomList {
  id: string;
  name: string;
  color: string;
  icon: string;
  isShared?: boolean;
}

interface AppState {
  isDemoMode: boolean;
  setIsDemoMode: (value: boolean) => void;
  tasks: Task[];
  setTasks: (tasks: Task[]) => void;
  isAddModalOpen: boolean;
  addModalDateIso?: string | null;
  addTask: (task: Omit<Task, "id" | "completed">) => void;
  toggleTask: (id: string) => void;
  setAddModalOpen: (isOpen: boolean, dateIso?: string | null) => void;
  editingTask: Task | null;
  setEditingTask: (task: Task | null) => void;
  customLists: CustomList[];
  addCustomList: (list: CustomList) => void;
  updateCustomList: (id: string, updates: Partial<CustomList>) => void;
  removeCustomList: (id: string) => void;
  currentSettingsPage: string | null;
  setCurrentSettingsPage: (page: string | null) => void;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
  language: "es" | "en";
  setLanguage: (lang: "es" | "en") => void;
  isAuthenticated: boolean;
  setIsAuthenticated: (auth: boolean) => void;
  firebaseUser: FirebaseUser | null;
  setFirebaseUser: (user: FirebaseUser | null) => void;
  teams: Team[];
  setTeams: (teams: Team[]) => void;
  notifications: Notification[];
  setNotifications: (notifs: Notification[]) => void;
  calendarEvents: CalendarEvent[];
  setCalendarEvents: (events: CalendarEvent[]) => void;
  teamMembersCache: Record<string, UserProfile>;
  setTeamMembersCache: (cache: Record<string, UserProfile>) => void;
  mergeTeamMembersCache: (profiles: Record<string, UserProfile>) => void;
}

export const useStore = create<AppState>((set) => ({
  isDemoMode: false,
  setIsDemoMode: (value) => set({ isDemoMode: value }),
  tasks: [],
  setTasks: (tasks) => set({ tasks }),
  isAddModalOpen: false,
  addTask: (taskObj) =>
    set((state) => ({
      tasks: [
        {
          ...taskObj,
          id: Math.random().toString(36).substring(2, 9),
          completed: false,
        },
        ...state.tasks,
      ],
    })),
  toggleTask: (id) =>
    set((state) => ({
      tasks: state.tasks.map((task) =>
        task.id === id ? { ...task, completed: !task.completed } : task,
      ),
    })),
  setAddModalOpen: (isOpen, dateIso = null) => set({ isAddModalOpen: isOpen, addModalDateIso: dateIso }),
  editingTask: null,
  setEditingTask: (task) => set({ editingTask: task }),
  customLists: (() => {
    try {
      const raw = JSON.parse(localStorage.getItem("flow_custom_lists") || "[]");
      // Migrate old string[] format
      if (raw.length > 0 && typeof raw[0] === "string") {
        const migrated = raw.map((name: string, i: number) => ({
          id: crypto.randomUUID(),
          name,
          color: [
            "bg-purple-400",
            "bg-emerald-400",
            "bg-amber-400",
            "bg-pink-400",
            "bg-blue-400",
          ][i % 5],
          icon: "list",
        }));
        localStorage.setItem("flow_custom_lists", JSON.stringify(migrated));
        return migrated;
      }
      return raw;
    } catch {
      return [];
    }
  })(),
  addCustomList: (list) =>
    set((state) => {
      const updated = [...state.customLists, list];
      localStorage.setItem("flow_custom_lists", JSON.stringify(updated));
      return { customLists: updated };
    }),
  updateCustomList: (id, updates) =>
    set((state) => {
      const updated = state.customLists.map((l) =>
        l.id === id ? { ...l, ...updates } : l,
      );
      localStorage.setItem("flow_custom_lists", JSON.stringify(updated));
      return { customLists: updated };
    }),
  removeCustomList: (id) =>
    set((state) => {
      const updated = state.customLists.filter((l) => l.id !== id);
      localStorage.setItem("flow_custom_lists", JSON.stringify(updated));
      return { customLists: updated };
    }),
  currentSettingsPage: null,
  setCurrentSettingsPage: (page) => set({ currentSettingsPage: page }),

  theme: "light",
  setTheme: (theme) => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    set({ theme });
  },
  language: "es",
  setLanguage: (lang) => set({ language: lang }),
  isAuthenticated: false,
  setIsAuthenticated: (auth) => set({ isAuthenticated: auth }),
  firebaseUser: null,
  setFirebaseUser: (user) => set({ firebaseUser: user }),
  teams: [],
  setTeams: (teams) => set({ teams }),
  notifications: [],
  setNotifications: (notifications) => set({ notifications }),
  calendarEvents: [],
  setCalendarEvents: (events) => set({ calendarEvents: events }),
  teamMembersCache: {},
  setTeamMembersCache: (cache) => set({ teamMembersCache: cache }),
  mergeTeamMembersCache: (profiles) =>
    set((state) => ({
      teamMembersCache: { ...state.teamMembersCache, ...profiles },
    })),
}));
