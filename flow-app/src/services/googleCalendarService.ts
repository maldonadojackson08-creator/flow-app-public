// Google Calendar API integration
// Token comes automatically from Firebase Google Sign-In (with calendar scope)

const CALENDAR_API = "https://www.googleapis.com/calendar/v3";

export interface CalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: string;
  end: string;
  allDay: boolean;
  calendarName?: string;
  color?: string;
  location?: string;
  htmlLink?: string;
}

// Store the access token in memory or retrieve it from cache
let accessToken: string | null = null;

function getCachedToken(): string | null {
  const cached = localStorage.getItem("flow_gcal_token");
  const expiry = localStorage.getItem("flow_gcal_expiry");
  if (cached && expiry && Date.now() < Number(expiry)) {
    return cached;
  }
  // Expired or not found
  if (cached) {
    localStorage.removeItem("flow_gcal_token");
    localStorage.removeItem("flow_gcal_expiry");
  }
  return null;
}

/**
 * Set the access token from Firebase Google Sign-In.
 * Called automatically after login.
 */
export function setCalendarAccessToken(token: string | null) {
  accessToken = token;
  if (token) {
    localStorage.setItem("flow_gcal_connected", "true");
    localStorage.setItem("flow_gcal_token", token);
    // Google tokens normally expire in ~1 hour (3600 seconds). We save it for 55 minutes.
    localStorage.setItem(
      "flow_gcal_expiry",
      (Date.now() + 55 * 60 * 1000).toString(),
    );
  } else {
    localStorage.removeItem("flow_gcal_connected");
    localStorage.removeItem("flow_gcal_token");
    localStorage.removeItem("flow_gcal_expiry");
  }
}

/**
 * Get current access token (checks memory first, then active cache).
 */
export function getCalendarAccessToken(): string | null {
  if (!accessToken) {
    accessToken = getCachedToken();
  }
  return accessToken;
}

/**
 * Checks if calendar is connected (has active token).
 */
export function isCalendarConnected(): boolean {
  return getCalendarAccessToken() !== null;
}

/**
 * Disconnect calendar — clears token.
 */
export function disconnectCalendar() {
  accessToken = null;
  localStorage.removeItem("flow_gcal_connected");
  localStorage.removeItem("flow_gcal_token");
  localStorage.removeItem("flow_gcal_expiry");
}

/**
 * Fetches upcoming events from Google Calendar API.
 * Returns events for the next N days.
 */
export async function fetchCalendarEvents(
  days: number = 14,
): Promise<CalendarEvent[]> {
  if (!accessToken) {
    // Attempt to fetch from cache first just in case
    const token = getCalendarAccessToken();
    if (!token) return [];
  }

  const now = new Date();
  const timeMin = now.toISOString();
  const futureDate = new Date(now);
  futureDate.setDate(futureDate.getDate() + days);
  const timeMax = futureDate.toISOString();

  const params = new URLSearchParams({
    timeMin,
    timeMax,
    maxResults: "50",
    singleEvents: "true",
    orderBy: "startTime",
  });

  try {
    const response = await fetch(
      `${CALENDAR_API}/calendars/primary/events?${params}`,
      {
        headers: {
          Authorization: `Bearer ${getCalendarAccessToken()}`,
        },
      },
    );

    if (!response.ok) {
      if (response.status === 401) {
        disconnectCalendar();
      }
      console.warn("Calendar API error:", response.status);
      return [];
    }

    const data = await response.json();

    const events: CalendarEvent[] = (data.items || []).map((item: any) => ({
      id: item.id,
      summary: item.summary || "(No title)",
      description: item.description || undefined,
      start: item.start?.dateTime || item.start?.date || "",
      end: item.end?.dateTime || item.end?.date || "",
      allDay: !item.start?.dateTime,
      location: item.location || undefined,
      htmlLink: item.htmlLink || undefined,
    }));

    return events;
  } catch (err) {
    console.warn("Calendar fetch error:", err);
    return [];
  }
}

const requestQueue: (() => Promise<void>)[] = [];
let isProcessingQueue = false;

function enqueueRequest<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    requestQueue.push(async () => {
      try {
        const res = await fn();
        resolve(res);
      } catch (e) {
        reject(e);
      }
    });
    if (!isProcessingQueue) {
      processQueue();
    }
  });
}

async function processQueue() {
  isProcessingQueue = true;
  while (requestQueue.length > 0) {
    const task = requestQueue.shift();
    if (task) {
      await task();
      // Sleep for 400ms between requests to respect Google Calendar rate limits
      await new Promise(r => setTimeout(r, 400));
    }
  }
  isProcessingQueue = false;
}

/**
 * Pushes a task to Google Calendar as an event.
 */
export async function addTaskToCalendar(task: {
  title: string;
  description?: string;
  dueDate?: string;
}): Promise<string | null> {
  return enqueueRequest(async () => {
    const token = getCalendarAccessToken();
    if (!token || !task.dueDate) {
      return null;
    }

    const startDate = new Date(task.dueDate);
    const hasTime = task.dueDate.includes("T");
    const endDate = new Date(startDate);

    if (hasTime) {
      endDate.setMinutes(endDate.getMinutes() + 30);
    } else {
      endDate.setDate(endDate.getDate() + 1);
    }

    const event: any = {
      summary: `FLOW: ${task.title}`,
      description: task.description || "Task from FLOW Application",
      reminders: {
        useDefault: false,
        overrides: [
          { method: "popup", minutes: 10 },
          { method: "popup", minutes: 0 },
        ],
      },
    };

    if (hasTime) {
      event.start = { dateTime: startDate.toISOString() };
      event.end = { dateTime: endDate.toISOString() };
    } else {
      event.start = { date: startDate.toISOString().split("T")[0] };
      event.end = { date: endDate.toISOString().split("T")[0] };
    }

    try {
      const response = await fetch(`${CALENDAR_API}/calendars/primary/events`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(event),
      });

      if (!response.ok) {
        console.warn("Calendar Add Event error:", response.status);
        return null;
      }

      const data = await response.json();
      return data.id;
    } catch (err) {
      console.warn("Calendar Add Event exception:", err);
      return null;
    }
  });
}

/**
 * Removes a task (event) from Google Calendar.
 */
export async function removeTaskFromCalendar(eventId: string): Promise<boolean> {
  return enqueueRequest(async () => {
    const token = getCalendarAccessToken();
    if (!token || !eventId) {
      return false;
    }

    try {
      const response = await fetch(`${CALENDAR_API}/calendars/primary/events/${eventId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        console.warn("Calendar Delete Event error:", response.status);
        return false;
      }

      return true;
    } catch (err) {
      console.warn("Calendar Delete Event exception:", err);
      return false;
    }
  });
}
