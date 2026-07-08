import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
  setDoc,
  getDoc,
  getDocs,
  arrayUnion,
  arrayRemove,
} from "firebase/firestore";
import { db } from "../firebase";
import { useStore, type Task } from "../store/useStore";

// ============================================
// TASKS
// ============================================

export interface FirestoreTask {
  id?: string;
  title: string;
  completed: boolean;
  status?: "todo" | "in_progress" | "review" | "done";
  priority: "low" | "med" | "high";
  energyLevel?: number;
  estimatedTime?: string;
  project?: string;
  dueDate?: string;
  dueDateIso?: string;
  ownerId: string;
  teamId?: string;
  assignedTo?: string | string[];
  assignees?: string[];
  dependencies?: string[];
  subtasks?: { id: string; title: string; completed: boolean }[];
  createdAt?: any;
  completedAt?: any;
  completedInFocus?: boolean;
  timeSpent?: number;
  isTracking?: boolean;
  trackingStartTime?: number;
  comments?: { id: string; userId: string; text: string; timestamp: number; isSystem?: boolean; attachment?: { id: string; name: string; url: string; type: string; size: number } }[];
  attachments?: { id: string; name: string; url: string; type: string; size: number; uploadedAt: number; uploadedBy: string }[];
  seriesId?: string;
  recurringInterval?: number;
  recurringUnit?: "minutes" | "hours";
  isLastInSeries?: boolean;
  googleEventId?: string;
}

// Helper: remove undefined values (Firestore rejects them)
function cleanData(obj: Record<string, any>): Record<string, any> {
  return Object.fromEntries(
    Object.entries(obj).filter(([_, v]) => v !== undefined),
  );
}

// Add a new task
export async function addTaskToFirestore(
  task: Omit<FirestoreTask, "id" | "createdAt">,
) {
  const docRef = await addDoc(collection(db, "tasks"), {
    ...cleanData(task as Record<string, any>),
    createdAt: serverTimestamp(),
  });

  // Automatically sync task with due date to Google Calendar if connected
  if (
    (task.dueDateIso || task.dueDate) &&
    localStorage.getItem("flow_gcal_connected") === "true"
  ) {
    const calDate = task.dueDateIso || task.dueDate;
    import("./googleCalendarService").then(async ({ addTaskToCalendar }) => {
      try {
        const eventId = await addTaskToCalendar({
          title: task.title,
          description: `Created via FLOW App. \n\nProject: ${task.project || "Inbox"}\nPriority: ${task.priority}`,
          dueDate: calDate,
        });
        if (eventId) {
          await updateDoc(doc(db, "tasks", docRef.id), { googleEventId: eventId });
        }
      } catch (err) {
        console.warn("Failed to sync to calendar:", err);
      }
    });
  }

  return docRef.id;
}

// Toggle task completion
export async function toggleTaskInFirestore(
  taskId: string,
  completed: boolean,
) {
  const updateData: any = { completed };
  if (completed) {
    updateData.completedAt = serverTimestamp();

    // Let's also mark all subtasks as completed if main task is completed
    const state = useStore.getState();
    const task = state.tasks.find((t) => t.id === taskId);
    if (task && task.subtasks && task.subtasks.length > 0) {
      updateData.subtasks = task.subtasks.map((st) => ({
        ...st,
        completed: true,
      }));
    }
  } else {
    updateData.completedAt = null;
  }
  await updateDoc(doc(db, "tasks", taskId), updateData);

  // Notify owner if a collaborator completed the task
  if (completed) {
    const state = useStore.getState();
    const task = state.tasks.find((t) => t.id === taskId);
    const firebaseUser = state.firebaseUser;

    if (
      task &&
      firebaseUser &&
      task.ownerId &&
      task.ownerId !== firebaseUser.uid &&
      (Array.isArray(task.assignedTo)
        ? task.assignedTo.includes(firebaseUser.uid)
        : task.assignedTo === firebaseUser.uid)
    ) {
      createTaskProgressNotification(
        task.ownerId,
        task.title,
        firebaseUser.displayName?.split(" ")[0] ||
        firebaseUser.email?.split("@")[0] ||
        "Un colaborador",
        "completed",
        task.project,
      );
    }
  }
  // Auto-extend recurring series if this is the last one
  if (completed) {
    const state = useStore.getState();
    const task = state.tasks.find((t) => t.id === taskId);
    if (task?.seriesId && task.isLastInSeries && task.recurringInterval && task.recurringUnit && task.dueDateIso) {
      const isMinutes = task.recurringUnit === "minutes";
      const intervalVal = task.recurringInterval;
      // calculate next reps
      let reps = isMinutes ? Math.floor((24 * 60) / intervalVal) : Math.floor(24 / intervalVal);
      if (!isMinutes && intervalVal >= 24) {
        reps = 30;
      }
      const maxReps = Math.min(reps, 50);

      const baseMs = new Date(task.dueDateIso).getTime() + (isMinutes ? intervalVal * 60 * 1000 : intervalVal * 3600 * 1000);
      const newSeriesId = crypto.randomUUID();

      const promises = [];
      for (let i = 0; i < maxReps; i++) {
        const addMs = isMinutes ? i * intervalVal * 60 * 1000 : i * intervalVal * 3600 * 1000;
        const d = new Date(baseMs + addMs);
        const formattedDate = d.toLocaleDateString(
          state.language === "es" ? "es-MX" : "en-US",
          { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }
        );

        promises.push(addTaskToFirestore({
          title: task.title,
          completed: false,
          priority: task.priority,
          project: task.project,
          dueDate: formattedDate,
          dueDateIso: d.toISOString(),
          estimatedTime: task.estimatedTime,
          ownerId: task.ownerId || state.firebaseUser?.uid || "unknown",
          teamId: task.teamId,
          assignedTo: task.assignedTo,
          energyLevel: task.energyLevel,
          seriesId: newSeriesId,
          recurringInterval: intervalVal,
          recurringUnit: task.recurringUnit,
          isLastInSeries: i === maxReps - 1
        }));
      }
      Promise.all(promises).catch(console.error);
    }
  }
}

// Toggle Task Timer (Time Tracking)
export async function toggleTaskTimer(taskId: string) {
  const state = useStore.getState();
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task || task.completed) return;

  const now = Date.now();
  if (task.isTracking) {
    // Stop tracking: calculate difference and add to timeSpent
    const start = task.trackingStartTime || now;
    const elapsedSeconds = Math.floor((now - start) / 1000);
    const updatedTimeSpent = (task.timeSpent || 0) + elapsedSeconds;

    await updateDoc(doc(db, "tasks", taskId), {
      isTracking: false,
      trackingStartTime: null,
      timeSpent: updatedTimeSpent
    });
  } else {
    // Start tracking
    await updateDoc(doc(db, "tasks", taskId), {
      isTracking: true,
      trackingStartTime: now
    });
  }
}

// Update task fields
export async function updateTaskInFirestore(
  taskId: string,
  data: Partial<Omit<FirestoreTask, "id" | "createdAt">>,
  updateSeries: boolean = false
) {
  const updateData = cleanData(data as Record<string, any>);
  const state = useStore.getState();
  const task = state.tasks.find((t) => t.id === taskId);

  if (data.completed === true) {
    updateData.completedAt = serverTimestamp();
    // System log
    if (task && !task.completed) {
      addSystemLogToTask(taskId, state.language === "es" ? "completó la tarea." : "completed the task.");
    }
  } else if (data.completed === false) {
    updateData.completedAt = null;
    if (task && task.completed) {
      addSystemLogToTask(taskId, state.language === "es" ? "reabrió la tarea." : "reopened the task.");
    }
  }

  if (task && data.status && data.status !== task.status) {
    const statuses: any = {
      "todo": state.language === "es" ? "Por hacer" : "To Do",
      "in_progress": state.language === "es" ? "En curso" : "In Progress",
      "review": state.language === "es" ? "En revisión" : "Review",
      "done": state.language === "es" ? "Hecho" : "Done"
    };
    addSystemLogToTask(taskId, state.language === "es"
      ? `movió la tarea a ${statuses[data.status] || data.status}`
      : `moved the task to ${statuses[data.status] || data.status}`);
  }

  if (updateSeries && task && task.seriesId && !data.completed && data.completed !== false) {
    const q = query(collection(db, "tasks"), where("seriesId", "==", task.seriesId), where("completed", "==", false));
    const snap = await getDocs(q);
    const promises = snap.docs.map(d => updateDoc(d.ref, updateData));
    await Promise.all(promises);
  } else {
    await updateDoc(doc(db, "tasks", taskId), updateData);
  }

  // Notify owner if a collaborator advanced the task
  if (data.status || data.completed !== undefined) {
    const state = useStore.getState();
    const task = state.tasks.find((t) => t.id === taskId);
    const firebaseUser = state.firebaseUser;

    if (
      task &&
      firebaseUser &&
      task.ownerId &&
      task.ownerId !== firebaseUser.uid &&
      (Array.isArray(task.assignedTo)
        ? task.assignedTo.includes(firebaseUser.uid)
        : task.assignedTo === firebaseUser.uid)
    ) {
      // Check if status changed positively (moved forward) or just changed
      // Also notify if it's completed from here (Kanban)
      if (
        data.completed ||
        (data.status && data.status !== "todo" && data.status !== task.status)
      ) {
        createTaskProgressNotification(
          task.ownerId,
          task.title,
          firebaseUser.displayName?.split(" ")[0] ||
          firebaseUser.email?.split("@")[0] ||
          "Un colaborador",
          data.completed ? "completed" : "advanced",
          task.project,
        );
      }
    }
  }

  // Automatically sync updated task with due date to Google Calendar if connected
  if (
    (data.dueDateIso || data.dueDate) &&
    localStorage.getItem("flow_gcal_connected") === "true"
  ) {
    const state = useStore.getState();
    const task = state.tasks.find((t) => t.id === taskId);
    const finalTitle = data.title || task?.title || "Updated Task";
    const finalProject = data.project || task?.project || "Inbox";
    const finalPriority = data.priority || task?.priority || "low";
    const calDate = data.dueDateIso || data.dueDate;

    import("./googleCalendarService").then(({ addTaskToCalendar }) => {
      addTaskToCalendar({
        title: finalTitle,
        description: `Created/Updated via FLOW App. \n\nProject: ${finalProject}\nPriority: ${finalPriority}`,
        dueDate: calDate,
      });
    });
  }
}

// Add comment to a task
export async function addCommentToTask(taskId: string, text: string, attachment?: { id: string; name: string; url: string; type: string; size: number }) {
  const state = useStore.getState();
  const task = state.tasks.find((t) => t.id === taskId);
  const firebaseUser = state.firebaseUser;

  if (!task || !firebaseUser || (!text.trim() && !attachment)) return;

  const newComment: any = {
    id: crypto.randomUUID(),
    userId: firebaseUser.uid,
    text: text.trim(),
    timestamp: Date.now(),
  };
  if (attachment) {
    newComment.attachment = attachment;
  }

  await updateDoc(doc(db, "tasks", taskId), {
    comments: arrayUnion(newComment),
  });

  const commenterName =
    firebaseUser.displayName?.split(" ")[0] ||
    firebaseUser.email?.split("@")[0] ||
    "Alguien";

  // Notify the other party (owner or assignee) and any mentioned users
  const notifyUids = new Set<string>();

  if (task.ownerId && task.ownerId !== firebaseUser.uid) notifyUids.add(task.ownerId);

  const assignees = Array.isArray(task.assignedTo) ? task.assignedTo : (task.assignedTo ? [task.assignedTo] : []);
  assignees.forEach(uid => {
    if (uid !== firebaseUser.uid) notifyUids.add(uid);
  });

  // Check for @mentions in the comment text using the teams cache
  const mentionMatches = text.match(/@(\w+)/g);
  if (mentionMatches && state.teamMembersCache) {
    const cacheEntries = Object.entries(state.teamMembersCache);
    mentionMatches.forEach(mention => {
      const searchHandle = mention.substring(1).toLowerCase();
      // Find member by matching part of displayName or email
      const found = cacheEntries.find(([, profile]) => {
        if (profile.displayName && profile.displayName.toLowerCase().includes(searchHandle)) return true;
        if (profile.email && profile.email.toLowerCase().includes(searchHandle)) return true;
        return false;
      });
      if (found && found[0] !== firebaseUser.uid) {
        notifyUids.add(found[0]);
      }
    });
  }

  // Dispatch all notifications
  Array.from(notifyUids).forEach(notifyUid => {
    createTaskCommentNotification(
      notifyUid,
      task.title,
      commenterName,
      text.trim(),
    );
  });
}

// Delete task
export async function deleteTaskFromFirestore(taskId: string, deleteSeries: boolean = false, seriesId?: string) {
  try {
    if (deleteSeries && seriesId) {
      const q = query(collection(db, "tasks"), where("seriesId", "==", seriesId));
      const snapshot = await getDocs(q);

      const promises = snapshot.docs.map(async (docSnap) => {
        const taskData = docSnap.data();
        if (taskData.googleEventId) {
          try {
            const { removeTaskFromCalendar } = await import("./googleCalendarService");
            await removeTaskFromCalendar(taskData.googleEventId);
          } catch (err) {
            console.warn("Failed to delete event from calendar service", err);
          }
        }
        await deleteDoc(doc(db, "tasks", docSnap.id));
      });
      await Promise.all(promises);
    } else {
      // Delete single task, fetch from DB to ensure we get the googleEventId reliably
      const docRef = doc(db, "tasks", taskId);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const taskData = snap.data();
        if (taskData.googleEventId) {
          try {
            const { removeTaskFromCalendar } = await import("./googleCalendarService");
            await removeTaskFromCalendar(taskData.googleEventId);
          } catch (err) {
            console.warn("Failed to delete event from calendar service", err);
          }
        }
      }

      await deleteDoc(docRef);
    }
  } catch (error) {
    console.error("Error deleting task/series:", error);
  }
}

// Add system log comment
export async function addSystemLogToTask(taskId: string, text: string) {
  const state = useStore.getState();
  const firebaseUser = state.firebaseUser;

  if (!firebaseUser) return;

  const newLog = {
    id: crypto.randomUUID(),
    userId: firebaseUser.uid,
    text: text.trim(),
    timestamp: Date.now(),
    isSystem: true,
  };

  await updateDoc(doc(db, "tasks", taskId), {
    comments: arrayUnion(newLog),
  });
}

// Listen to user's tasks (own + assigned + team) in real-time
export function subscribeToTasks(
  userId: string,
  teamIds: string[],
  callback: (tasks: Task[]) => void,
) {
  let ownTasks: Task[] = [];
  let assignedTasks: Task[] = [];
  let teamTasks: Task[] = [];
  let unsubTeam: (() => void) | null = null;

  const mergeAndCallback = () => {
    // Deduplicate by task ID (a task could match multiple queries)
    const seen = new Set<string>();
    const all: Task[] = [];
    for (const task of [...ownTasks, ...assignedTasks, ...teamTasks]) {
      if (!seen.has(task.id)) {
        seen.add(task.id);
        all.push(task);
      }
    }
    // Sort client-side: newest first (avoids composite index requirement)
    all.sort((a, b) => {
      const aTime = (a as any).createdAt?.seconds || 0;
      const bTime = (b as any).createdAt?.seconds || 0;
      return bTime - aTime;
    });
    callback(all);
  };

  // 1. Listen to tasks the user OWNS
  const ownTasksQuery = query(
    collection(db, "tasks"),
    where("ownerId", "==", userId),
  );
  const unsubOwn = onSnapshot(ownTasksQuery, (snapshot) => {
    ownTasks = snapshot.docs.map(
      (doc) =>
        ({
          id: doc.id,
          ...doc.data(),
        }) as Task,
    );
    mergeAndCallback();
  });

  // 2. Listen to tasks ASSIGNED TO the user (created by someone else)
  // using assignedTo string for backward compatibility.
  // In the future this should also query 'assignees' array-contains.
  const assignedTasksQuery = query(
    collection(db, "tasks"),
    where("assignedTo", "==", userId),
  );
  const unsubAssigned = onSnapshot(assignedTasksQuery, (snapshot) => {
    assignedTasks = snapshot.docs.map(
      (doc) =>
        ({
          id: doc.id,
          ...doc.data(),
        }) as Task,
    );
    mergeAndCallback();
  });

  // 3. Listen to team tasks (if any)
  if (teamIds.length > 0) {
    const teamTasksQuery = query(
      collection(db, "tasks"),
      where("teamId", "in", teamIds.slice(0, 10)), // Firestore 'in' limit is 10
    );
    unsubTeam = onSnapshot(teamTasksQuery, (teamSnapshot) => {
      teamTasks = teamSnapshot.docs.map(
        (doc) =>
          ({
            id: doc.id,
            ...doc.data(),
          }) as Task,
      );
      mergeAndCallback();
    });
  }

  return () => {
    unsubOwn();
    unsubAssigned();
    if (unsubTeam) unsubTeam();
  };
}

// Simple subscription to own tasks only (no team)
export function subscribeToOwnTasks(
  userId: string,
  callback: (tasks: Task[]) => void,
) {
  const q = query(collection(db, "tasks"), where("ownerId", "==", userId));

  return onSnapshot(q, (snapshot) => {
    const tasks: Task[] = snapshot.docs.map(
      (d) =>
        ({
          id: d.id,
          ...d.data(),
        }) as Task,
    );
    // Sort client-side to avoid composite index requirement
    tasks.sort((a, b) => {
      const aTime = (a as any).createdAt?.seconds || 0;
      const bTime = (b as any).createdAt?.seconds || 0;
      return bTime - aTime;
    });
    callback(tasks);
  });
}

// ============================================
// TEAMS
// ============================================

export interface Team {
  id?: string;
  name: string;
  ownerId: string;
  members: string[]; // array of user UIDs
  memberEmails: string[]; // for display
  createdAt?: any;
}

// Create a new team
export async function createTeam(team: Omit<Team, "id" | "createdAt">) {
  const docRef = await addDoc(collection(db, "teams"), {
    ...team,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
}

// Add member to team by email — adds ALL UIDs associated with that email
export async function addMemberToTeam(
  teamId: string,
  memberUid: string,
  memberEmail: string,
) {
  // Find ALL accounts with this email (user may have Google + Email/Password accounts)
  const allUids = await findAllUidsByEmail(memberEmail);
  // Always include the originally found UID
  const uidsToAdd = Array.from(new Set([memberUid, ...allUids]));

  await updateDoc(doc(db, "teams", teamId), {
    members: arrayUnion(...uidsToAdd),
    memberEmails: arrayUnion(memberEmail),
  });
}

// Remove member from team
export async function removeMemberFromTeam(
  teamId: string,
  memberUid: string,
  memberEmail: string,
) {
  await updateDoc(doc(db, "teams", teamId), {
    members: arrayRemove(memberUid),
    memberEmails: arrayRemove(memberEmail),
  });
}

// Rename team
export async function renameTeam(teamId: string, newName: string) {
  await updateDoc(doc(db, "teams", teamId), { name: newName });
}

// Delete team
export async function deleteTeam(teamId: string) {
  await deleteDoc(doc(db, "teams", teamId));
}

// Listen to teams the user belongs to
export function subscribeToTeams(
  userId: string,
  callback: (teams: Team[]) => void,
) {
  const q = query(
    collection(db, "teams"),
    where("members", "array-contains", userId),
  );

  return onSnapshot(q, (snapshot) => {
    const teams: Team[] = snapshot.docs.map(
      (d) =>
        ({
          id: d.id,
          ...d.data(),
        }) as Team,
    );
    callback(teams);
  });
}

// ============================================
// USER PROFILE
// ============================================

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  fcmToken?: string | null;
  createdAt?: any;
}

// Save/update user profile on login
export async function saveUserProfile(user: UserProfile): Promise<boolean> {
  const userRef = doc(db, "users", user.uid);
  const existing = await getDoc(userRef);

  if (!existing.exists()) {
    // First login ever — create the full profile with Google/Auth data
    await setDoc(userRef, {
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoURL: user.photoURL,
      createdAt: serverTimestamp(),
    });
    return true; // Is a new user
  } else {
    // Subsequent logins — only update email (in case it changed)
    // Do NOT overwrite displayName or photoURL — those are managed by the user in FLOW
    await updateDoc(userRef, {
      email: user.email,
      uid: user.uid,
    });
    return false; // Not a new user
  }
}

// Update FCM token
export async function updateUserFcmToken(uid: string, token: string) {
  try {
    await updateDoc(doc(db, "users", uid), { fcmToken: token });
  } catch (e) {
    console.error("Failed to update FCM token", e);
  }
}

// Find user by email (for adding to teams) — returns the most recently created account
export async function findUserByEmail(
  email: string,
): Promise<UserProfile | null> {
  const q = query(collection(db, "users"), where("email", "==", email));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;
  // Prefer more recently created accounts (likely the FLOW-specific one)
  const sorted = snapshot.docs.sort((a, b) => {
    const at = a.data().createdAt?.seconds || 0;
    const bt = b.data().createdAt?.seconds || 0;
    return bt - at; // newest first
  });
  return { ...sorted[0].data(), uid: sorted[0].id } as UserProfile;
}

// Find ALL UIDs associated with an email (user may have multiple Firebase accounts)
export async function findAllUidsByEmail(email: string): Promise<string[]> {
  const q = query(collection(db, "users"), where("email", "==", email));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => d.id);
}

// Fetch multiple user profiles by their UIDs (direct doc ID lookup — fast and reliable)
export async function getUsersByUids(
  uids: string[],
): Promise<Record<string, UserProfile>> {
  if (!uids.length) return {};
  const profiles: Record<string, UserProfile> = {};
  // users/{uid} — UID is the document ID, so getDoc is fastest and most reliable
  await Promise.all(
    uids.map(async (uid) => {
      try {
        const docSnap = await getDoc(doc(db, "users", uid));
        if (docSnap.exists()) {
          profiles[uid] = { uid, ...docSnap.data() } as UserProfile;
        }
      } catch {
        // ignore permission errors for individual docs
      }
    }),
  );
  return profiles;
}

// Delete all user data upon account deletion
export async function deleteUserData(uid: string) {
  try {
    // 1. Delete user's own tasks
    const tasksQuery = query(
      collection(db, "tasks"),
      where("ownerId", "==", uid),
    );
    const tasksSnap = await getDocs(tasksQuery).catch(() => ({ docs: [] }));
    const deleteTasksPromises = tasksSnap.docs.map((d) => deleteDoc(d.ref));
    await Promise.all(deleteTasksPromises).catch(() => { });

    // 2. Unassign user from tasks assigned to them (owned by others)
    try {
      const assignedQuery = query(
        collection(db, "tasks"),
        where("assignedTo", "==", uid),
      );
      const assignedSnap = await getDocs(assignedQuery).catch(() => ({ docs: [] }));
      const unassignPromises = assignedSnap.docs.map((d) =>
        updateDoc(d.ref, { assignedTo: null, assignees: arrayRemove(uid) }).catch(() => { }),
      );
      await Promise.all(unassignPromises);
    } catch { /* best-effort */ }

    // 3. Handle teams: delete owned teams, remove self from others
    const teamsQuery = query(
      collection(db, "teams"),
      where("members", "array-contains", uid),
    );
    const teamsSnap = await getDocs(teamsQuery).catch(() => ({ docs: [] }));

    const teamPromises = teamsSnap.docs.map((d) => {
      const data = d.data();
      if (data.ownerId === uid) {
        // Delete teams the user owns
        return deleteDoc(d.ref).catch(() => { });
      } else {
        // Remove self from teams owned by others
        return updateDoc(d.ref, {
          members: arrayRemove(uid),
        }).catch(() => { });
      }
    });
    await Promise.all(teamPromises).catch(() => { });

    // 4. Delete all user's notifications
    try {
      const notifsQuery = query(
        collection(db, "notifications"),
        where("uid", "==", uid),
      );
      const notifsSnap = await getDocs(notifsQuery).catch(() => ({ docs: [] }));
      const deleteNotifsPromises = notifsSnap.docs.map((d) => deleteDoc(d.ref).catch(() => { }));
      await Promise.all(deleteNotifsPromises);
    } catch { /* best-effort */ }

    // 5. Delete user document
    await deleteDoc(doc(db, "users", uid)).catch(() => { });

    // 6. Clean up all localStorage keys for this app
    cleanupLocalStorage();
  } catch (e) {
    console.error("Failed to cleanly delete user data from firestore", e);
  }
}

// Clean all FLOW-related localStorage keys (used on account deletion and logout cleanup)
export function cleanupLocalStorage() {
  const keysToRemove = [
    "flow_custom_lists",
    "flow_needs_onboarding",
    "flow_welcomed",
    "flow_gcal_connected",
    "flow_gcal_token",
    "flow_gcal_expiry",
    "flow_gcal_dismissed",
    "flow_push",
    "flow_digest",
    "flow_digest_last",
    "flow_weekly_last_seen",
    "flow_widgets",
  ];
  // Also remove any feature intro keys (pattern: flow_feature_intro_*)
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key && key.startsWith("flow_feature_intro_")) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach((key) => {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  });
}

// ============================================
// NOTIFICATIONS
// ============================================

export interface Notification {
  id?: string;
  uid: string; // recipient UID
  type: "team_invite" | "task_assigned" | "general";
  title: string;
  body: string;
  teamId?: string;
  teamName?: string;
  fromName?: string;
  read: boolean;
  createdAt?: any;
}

// Create a notification for all UIDs of a newly added team member
export async function createTeamInviteNotifications(
  memberUids: string[],
  teamId: string,
  teamName: string,
  inviterName: string,
) {
  const batch = memberUids.map((uid) =>
    addDoc(collection(db, "notifications"), {
      uid,
      type: "team_invite",
      title: `Te uniste a ${teamName}`,
      body: `${inviterName} te agregó al equipo "${teamName}". ¡Bienvenido!`,
      teamId,
      teamName,
      fromName: inviterName,
      read: false,
      createdAt: serverTimestamp(),
    }).catch(() => { }),
  );
  await Promise.all(batch);
}

// Create a notification when a task is assigned to a team member
export async function createTaskAssignedNotification(
  assigneeUids: string | string[],
  taskTitle: string,
  teamName: string,
  assignerName: string,
) {
  const uids = Array.isArray(assigneeUids) ? assigneeUids : [assigneeUids];
  const batch = uids.map(uid => addDoc(collection(db, "notifications"), {
    uid,
    type: "task_assigned",
    title: `Nueva tarea asignada`,
    body: `${assignerName} te asignó "${taskTitle}" en el equipo "${teamName}".`,
    teamName,
    fromName: assignerName,
    read: false,
    createdAt: serverTimestamp(),
  }).catch(() => { }));
  await Promise.all(batch);
}

// Subscribe to notifications for a user in real-time
export function subscribeToNotifications(
  uid: string,
  callback: (notifications: Notification[]) => void,
) {
  const q = query(collection(db, "notifications"), where("uid", "==", uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const notifs: Notification[] = snapshot.docs.map(
        (d) =>
          ({
            id: d.id,
            ...d.data(),
          }) as Notification,
      );
      // Sort client-side: newest first
      notifs.sort((a, b) => {
        const ta = a.createdAt?.seconds || 0;
        const tb = b.createdAt?.seconds || 0;
        return tb - ta;
      });
      callback(notifs);
    },
    (err) => {
      console.error("[FLOW] Notification subscription error:", err);
      callback([]);
    },
  );
}

// Mark a notification as read
export async function markNotificationRead(notifId: string) {
  await updateDoc(doc(db, "notifications", notifId), { read: true }).catch(
    () => { },
  );
}

// Mark all notifications as read for a user
export async function markAllNotificationsRead(uid: string) {
  const q = query(
    collection(db, "notifications"),
    where("uid", "==", uid),
    where("read", "==", false),
  );
  const snap = await getDocs(q).catch(() => ({ docs: [] }));
  await Promise.all(
    snap.docs.map((d) => updateDoc(d.ref, { read: true }).catch(() => { })),
  );
}

// Create a notification when a task is updated or completed by a collaborator
export async function createTaskProgressNotification(
  ownerUid: string,
  taskTitle: string,
  collaboratorName: string,
  action: "completed" | "advanced",
  teamName?: string,
) {
  await addDoc(collection(db, "notifications"), {
    uid: ownerUid,
    type: "task_progress",
    title: action === "completed" ? `Tarea completada` : `Avance en tarea`,
    body:
      action === "completed"
        ? `${collaboratorName} ha completado tu tarea "${taskTitle}".`
        : `${collaboratorName} avanzó el progreso de la tarea "${taskTitle}".`,
    teamName,
    fromName: collaboratorName,
    read: false,
    createdAt: serverTimestamp(),
  }).catch(() => { });
}

// Create a notification when someone comments on a task
export async function createTaskCommentNotification(
  recipientUid: string,
  taskTitle: string,
  commenterName: string,
  commentText: string,
) {
  await addDoc(collection(db, "notifications"), {
    uid: recipientUid,
    type: "task_comment",
    title: `Nuevo comentario en tarea`,
    body: `${commenterName} comentó en "${taskTitle}": "${commentText.substring(0, 30)}${commentText.length > 30 ? "..." : ""}"`,
    fromName: commenterName,
    read: false,
    createdAt: serverTimestamp(),
  }).catch(() => { });
}
