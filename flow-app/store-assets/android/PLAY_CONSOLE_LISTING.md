# Google Play Console — Store Listing — FLOW

> Copy-paste listo para Play Console. Todos los textos respetan los límites de caracteres.

---

## App title (≤30 chars)
```
FLOW – Task Manager
```
(19 chars)

---

## Short description (≤80 chars)
```
Smart tasks, focus mode & team projects. Powered by AI, built for deep work.
```
(77 chars)

---

## Full description (≤4000 chars)

```
FLOW is the all-in-one productivity app designed for people who want to get things done — not just organize them.

✦ MY DAY
Start every morning with a curated list of what matters most. FLOW intelligently surfaces the tasks you set for today alongside your Google Calendar events, so you never lose focus.

✦ FOCUS MODE (POMODORO)
Block out distractions and enter deep work. FLOW's built-in Pomodoro timer tracks your exact time spent on every task — automatically, in real time.

✦ SMART TASK CAPTURE
Just type naturally: "Submit report Friday at 5pm high priority" and FLOW fills in the date, time, and priority for you. Powered by NLP, built for speed.

✦ KANBAN PROJECTS
Visualize your work as a board. Drag tasks between Pending, In Progress, In Review, and Done — with full touch support on mobile.

✦ TEAM COLLABORATION
Create teams, invite colleagues, and assign tasks to multiple people simultaneously. Get real-time push notifications when tasks are updated, commented on, or assigned to you.

✦ GOOGLE CALENDAR SYNC
Connect your Google Calendar and see your meetings and tasks in one unified view. FLOW syncs your deadline tasks as calendar events automatically.

✦ ANALYTICS DASHBOARD
Track your productivity with trend charts, priority breakdowns, and completion stats across today, this week, this month, or all time.

✦ LOGBOOK
Never lose track of what you've accomplished. The Logbook is an immutable record of every completed task with exact finish times.

✦ TASK DETAILS
Each task supports subtasks, checklists, file attachments (photos, PDFs, documents), inline comments, @mentions, dependencies, recurring schedules, and time tracking.

✦ DARK MODE
Beautiful dark-first design with smooth animations. Light mode also available.

✦ WORKS OFFLINE
FLOW keeps working without internet. Your tasks sync automatically when you reconnect.

---

FLOW is free to use. Create your account with email or Google and start getting more done today.

Privacy Policy: https://flow-app-6b5a0.web.app/privacy
Terms of Service: https://flow-app-6b5a0.web.app/terms
```

**Character count:** ~1,900 chars — well under the 4,000 limit. Add screenshots descriptions or feature highlights to pad if desired.

---

## Category
**Productivity**

## Tags / Keywords (Play Console allows up to 5)
```
task manager, productivity, to-do list, pomodoro, team collaboration
```

## Content Rating
Run the IARC questionnaire — select:
- **No violence, no sexual content, no profanity, no gambling**
- Age rating expected: **Everyone (E)** / PEGI 3

## Target Audience
- Primary: 18–34 professionals
- Minimum age: 13

## Data Safety Form answers

| Data type | Collected? | Shared with 3rd parties? | Purpose |
|---|---|---|---|
| Email address | Yes | No | Account management |
| Name | Yes | No | Account display |
| Photos / Videos | Yes (user-uploaded attachments) | No | App functionality |
| Device identifiers (FCM token) | Yes | No | Push notifications |
| App activity (task data) | Yes | No | App functionality |

**Encryption in transit:** Yes (TLS via Firebase)
**Encryption at rest:** Yes (Firebase encryption)
**User can request data deletion:** Yes (Settings → Profile → Delete Account)

---

## Privacy Policy URL
```
https://flow-app-6b5a0.web.app/privacy
```

## Terms of Service URL
```
https://flow-app-6b5a0.web.app/terms
```

---

## App Icon
- Source: `public/pwa-512x512.png` → generate 512×512 PNG
- Run: `npx @capacitor/assets generate` (after placing icon at `resources/icon.png`)

## Feature Graphic (1024×500 px)
- Create with Figma/Canva
- Style: dark background `#0f1115`, FLOW logo, tagline "Deep work. Done right."
- See brand guide in `flow_marketing_brief.md`

## Screenshots required (minimum 2, recommended 6-8)
Capture from AVD Pixel 7 (1080×2400):
1. Mi Día (today view with tasks)
2. Modo Enfoque (focus/pomodoro timer)
3. Kanban projects board
4. Edit task modal (subtasks + attachments)
5. Calendar view
6. Analytics dashboard
7. Team collaboration view
8. Dark mode login screen
