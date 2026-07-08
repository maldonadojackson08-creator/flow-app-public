import type { Task, Team } from "../store/useStore";
import type { Notification } from "../services/firestoreService";
import type { UserProfile } from "../services/firestoreService";

const fakeTimestamp = (date: Date) => ({
  toDate: () => date,
  seconds: Math.floor(date.getTime() / 1000),
  nanoseconds: 0,
});

export function createDemoTasks(uid: string): Task[] {
  const yesterday = new Date("2026-04-19");

  return [
    // ── Hoy ──────────────────────────────────────────────────────────────────
    {
      id: "demo-1",
      title: "Revisar propuesta de diseño",
      completed: false,
      status: "in_progress",
      priority: "high",
      dueDate: "Hoy",
      ownerId: uid,
      estimatedTime: "2 horas",
      energyLevel: 3,
      subtasks: [
        { id: "demo-1-s1", title: "Revisar paleta de colores", completed: true },
        { id: "demo-1-s2", title: "Validar tipografías", completed: false },
        { id: "demo-1-s3", title: "Aprobar layout principal", completed: false },
      ],
    },
    {
      id: "demo-2",
      title: "Llamada con cliente",
      completed: false,
      status: "todo",
      priority: "med",
      dueDate: "Hoy",
      ownerId: uid,
      estimatedTime: "30 min",
    },
    {
      id: "demo-3",
      title: "Actualizar documentación API",
      completed: false,
      status: "todo",
      priority: "low",
      dueDate: "Hoy",
      ownerId: uid,
    },
    {
      id: "demo-4",
      title: "Hacer seguimiento de leads",
      completed: false,
      status: "todo",
      priority: "med",
      dueDate: "Hoy",
      ownerId: uid,
    },
    // ── Próximos días ─────────────────────────────────────────────────────────
    {
      id: "demo-5",
      title: "Preparar presentación Q2",
      completed: false,
      status: "todo",
      priority: "high",
      dueDate: "Jue, 23 Abr",
      dueDateIso: "2026-04-23T10:00:00Z",
      ownerId: uid,
      estimatedTime: "3 horas",
    },
    {
      id: "demo-6",
      title: "Enviar informe semanal",
      completed: false,
      status: "todo",
      priority: "med",
      dueDate: "Mar, 21 Abr",
      dueDateIso: "2026-04-21T09:00:00Z",
      ownerId: uid,
    },
    {
      id: "demo-7",
      title: "Reunión de planificación del sprint",
      completed: false,
      status: "todo",
      priority: "med",
      dueDate: "Sáb, 25 Abr",
      dueDateIso: "2026-04-25T11:00:00Z",
      ownerId: uid,
    },
    {
      id: "demo-8",
      title: "Revisión de código",
      completed: false,
      status: "todo",
      priority: "low",
      dueDate: "Mié, 22 Abr",
      dueDateIso: "2026-04-22T15:00:00Z",
      ownerId: uid,
    },
    // ── Proyecto: Diseño Web ──────────────────────────────────────────────────
    {
      id: "demo-9",
      title: "Crear wireframes",
      completed: false,
      status: "done",
      priority: "high",
      project: "Diseño Web",
      ownerId: uid,
    },
    {
      id: "demo-10",
      title: "Revisión de UI",
      completed: false,
      status: "in_progress",
      priority: "med",
      project: "Diseño Web",
      ownerId: uid,
      estimatedTime: "4 horas",
    },
    {
      id: "demo-11",
      title: "Exportar assets",
      completed: false,
      status: "todo",
      priority: "low",
      project: "Diseño Web",
      ownerId: uid,
    },
    // ── Proyecto: Marketing ───────────────────────────────────────────────────
    {
      id: "demo-12",
      title: "Redactar copy para landing",
      completed: false,
      status: "in_progress",
      priority: "high",
      project: "Marketing",
      ownerId: uid,
    },
    {
      id: "demo-13",
      title: "Programar posts en redes",
      completed: false,
      status: "todo",
      priority: "med",
      project: "Marketing",
      ownerId: uid,
    },
    // ── Logbook (completadas ayer) ────────────────────────────────────────────
    {
      id: "demo-14",
      title: "Configurar entorno de desarrollo",
      completed: true,
      priority: "high",
      ownerId: uid,
      completedAt: fakeTimestamp(yesterday) as any,
    },
    {
      id: "demo-15",
      title: "Revisar pull requests del equipo",
      completed: true,
      priority: "med",
      ownerId: uid,
      completedAt: fakeTimestamp(yesterday) as any,
    },
  ];
}

export function createDemoTeams(uid: string): Team[] {
  return [
    {
      id: "demo-team-1",
      name: "Equipo Flow",
      ownerId: "demo-member-1",
      members: [uid, "demo-member-1", "demo-member-2"],
      memberEmails: ["demo@flowapp.com", "sofia@empresa.com", "carlos@empresa.com"],
    },
  ];
}

export const DEMO_NOTIFICATIONS: Notification[] = [
  {
    id: "demo-notif-1",
    uid: "demo-placeholder",
    type: "task_assigned",
    title: "Nueva tarea asignada",
    body: "Carlos te asignó: Revisar propuesta de diseño",
    read: false,
  },
];

export const DEMO_TEAM_MEMBERS_CACHE: Record<string, UserProfile> = {
  "demo-member-1": {
    uid: "demo-member-1",
    email: "sofia@empresa.com",
    displayName: "Sofía García",
    photoURL: null,
  },
  "demo-member-2": {
    uid: "demo-member-2",
    email: "carlos@empresa.com",
    displayName: "Carlos Ruiz",
    photoURL: null,
  },
};
