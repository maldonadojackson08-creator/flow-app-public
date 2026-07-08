import * as functions from "firebase-functions";
import * as admin from "firebase-admin";

admin.initializeApp();
const db = admin.firestore();

// 1. Enviar push notification inicial al crearse una notificación de "tarea asignada"
export const onNotificationCreated = functions.firestore
    .document("notifications/{docId}")
    .onCreate(async (snap: functions.firestore.QueryDocumentSnapshot, context: functions.EventContext) => {
        const notif = snap.data();
        if (notif.type === "task_assigned" || notif.type === "team_invite") {
            await sendPushToUser(notif.uid, notif.title, notif.body, { isAlarm: "false" });
        }
    });

// 2. Loop de Insistencia y Alarma "Hora Cero" - Ejecución cada 1 minuto
export const alarmScheduler = functions.pubsub
    .schedule("every 1 minutes")
    .onRun(async (context: functions.EventContext) => {
        const now = new Date();

        // --- PARTE A: Loop de Insistencia (Notificaciones no leídas) ---
        const unreadNotifsSnap = await db.collection("notifications")
            .where("read", "==", false)
            .where("type", "==", "task_assigned")
            .get();

        const pushPromises: Promise<any>[] = [];

        unreadNotifsSnap.forEach((doc: admin.firestore.QueryDocumentSnapshot) => {
            const notif = doc.data();
            const createdAt = notif.createdAt?.toDate() || new Date();
            const diffMinutes = Math.floor((now.getTime() - createdAt.getTime()) / 60000);

            // Reenviar cada 15 minutos si no lo lee
            if (diffMinutes > 0 && diffMinutes % 15 === 0) {
                pushPromises.push(
                    sendPushToUser(notif.uid, `URGENTE: ${notif.title}`, `Aún no has confirmado: ${notif.body}`, { isAlarm: "false" })
                );
            }
        });

        // --- PARTE B: Alarma "Hora Cero" - EXACTA al minuto ---
        const startOfMinute = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes()).toISOString();
        const endOfMinute = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes() + 1).toISOString();

        console.log(`[PARTE B] Buscando tareas con dueDateIso entre ${startOfMinute} y ${endOfMinute}`);

        const tasksSnap = await db.collection("tasks")
            .where("completed", "==", false)
            .where("dueDateIso", ">=", startOfMinute)
            .where("dueDateIso", "<", endOfMinute)
            .get();

        console.log(`[PARTE B] Encontradas ${tasksSnap.size} tareas en hora cero`);

        tasksSnap.forEach((docSnap: admin.firestore.QueryDocumentSnapshot) => {
            const task = docSnap.data();
            const uidsToNotify = getUidsToNotify(task);
            console.log(`[PARTE B] Tarea ${docSnap.id}: "${task.title}", uids: ${[...uidsToNotify].join(",")}`);

            uidsToNotify.forEach((uid) => {
                pushPromises.push(
                    sendPushToUser(uid, `¡Es la hora! ${task.title}`, `Tu tarea "${task.title}" ha llegado a su fecha límite.`, { isAlarm: "true", taskId: docSnap.id })
                );
            });
            // Mark lastAlarmSent so PARTE C knows when the first alarm was sent
            pushPromises.push(
                docSnap.ref.update({ lastAlarmSent: admin.firestore.FieldValue.serverTimestamp() })
            );
        });

        // --- PARTE C: Alarma INSISTENTE cada 3 min para tareas vencidas no reconocidas ---
        // Busca tareas cuya hora ya pasó (hasta 60 min atrás), no completadas, no reconocidas
        const sixtyMinAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();

        console.log(`[PARTE C] Buscando tareas vencidas: dueDateIso >= ${sixtyMinAgo} AND < ${startOfMinute}`);

        const overdueSnap = await db.collection("tasks")
            .where("completed", "==", false)
            .where("dueDateIso", ">=", sixtyMinAgo)
            .where("dueDateIso", "<", startOfMinute) // Already past, not in current minute
            .get();

        console.log(`[PARTE C] Encontradas ${overdueSnap.size} tareas vencidas no completadas`);

        overdueSnap.forEach((docSnap: admin.firestore.QueryDocumentSnapshot) => {
            const task = docSnap.data();

            console.log(`[PARTE C] Evaluando tarea ${docSnap.id}: "${task.title}", dueDateIso=${task.dueDateIso}, alarmAcknowledged=${task.alarmAcknowledged}, lastAlarmSent=${task.lastAlarmSent?.toDate?.()?.toISOString() || "null"}`);

            // Skip if already acknowledged
            if (task.alarmAcknowledged === true) {
                console.log(`[PARTE C] Tarea ${docSnap.id}: SALTADA - ya fue reconocida (alarmAcknowledged=true)`);
                return;
            }

            // Check if enough time has passed since last alarm was sent
            const lastSent = task.lastAlarmSent?.toDate?.() || null;
            const minutesSinceLastSent = lastSent
                ? Math.floor((now.getTime() - lastSent.getTime()) / 60000)
                : 999; // If never sent, always send

            console.log(`[PARTE C] Tarea ${docSnap.id}: minutesSinceLastSent=${minutesSinceLastSent} (umbral=3)`);

            // Re-send every 3 minutes (based on last sent time, not due time modulo)
            if (minutesSinceLastSent >= 3) {
                const dueTime = new Date(task.dueDateIso).getTime();
                const minutesSinceDue = Math.floor((now.getTime() - dueTime) / 60000);
                const uidsToNotify = getUidsToNotify(task);
                console.log(`[PARTE C] ENVIANDO re-alarma para tarea ${docSnap.id}: "${task.title}", venció hace ${minutesSinceDue} min, uids: ${[...uidsToNotify].join(",")}`);
                uidsToNotify.forEach((uid) => {
                    pushPromises.push(
                        sendPushToUser(
                            uid,
                            `⏰ RECORDATORIO: ${task.title}`,
                            `Tu tarea "${task.title}" venció hace ${minutesSinceDue} min. Ábrela para confirmar.`,
                            { isAlarm: "true", taskId: docSnap.id }
                        )
                    );
                });
                // Update lastAlarmSent timestamp
                pushPromises.push(
                    docSnap.ref.update({ lastAlarmSent: admin.firestore.FieldValue.serverTimestamp() })
                );
            } else {
                console.log(`[PARTE C] Tarea ${docSnap.id}: NO reenviar aún, solo ${minutesSinceLastSent} min desde último envío`);
            }
        });

        await Promise.all(pushPromises);
        return null;
    });

// Extraer UIDs a notificar de una tarea
function getUidsToNotify(task: admin.firestore.DocumentData): Set<string> {
    const uids = new Set<string>();
    if (task.ownerId) uids.add(task.ownerId);
    if (Array.isArray(task.assignees)) {
        task.assignees.forEach((u: string) => uids.add(u));
    } else if (task.assignedTo) {
        if (Array.isArray(task.assignedTo)) {
            task.assignedTo.forEach((u: string) => uids.add(u));
        } else {
            uids.add(task.assignedTo);
        }
    }
    return uids;
}

// Función de utilidad para enviar push
async function sendPushToUser(uid: string, title: string, body: string, data: Record<string, string> = {}) {
    try {
        const userSnap = await db.collection("users").doc(uid).get();
        if (!userSnap.exists) return;
        const userData = userSnap.data();
        const token = userData?.fcmToken;

        if (!token) {
            console.log(`Usuario ${uid} no tiene FCM token.`);
            return;
        }

        // Use a unique tag per send so each notification is treated as NEW by the OS
        // This ensures each re-send actually alerts the user with sound/banner
        const uniqueTag = `alarm-${data.taskId || "general"}-${Date.now()}`;

        const payload = {
            token: token,
            notification: {
                title,
                body
            },
            data: data,
            android: {
                priority: "high" as const,
                notification: {
                    channelId: "alarm_channel",
                    priority: "max" as const,
                    sound: "default",
                }
            },
            webpush: {
                headers: {
                    Urgency: "high"
                },
                notification: {
                    requireInteraction: true,
                    tag: uniqueTag,
                }
            }
        };

        await admin.messaging().send(payload);
        console.log(`Push enviado exitosamente a ${uid}`);
    } catch (error) {
        console.error(`Error enviando push a ${uid}:`, error);
    }
}
