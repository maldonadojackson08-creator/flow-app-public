import { useEffect, useState, useRef, useCallback } from "react";
import { listenForForegroundMessages } from "../services/messagingService";
import { doc, updateDoc, getDoc } from "firebase/firestore";
import { db } from "../firebase";
import { useStore } from "../store/useStore";

function playAlarmBeep(audioCtx: AudioContext): () => void {
    let stopped = false;
    const playBeepSequence = () => {
        if (stopped) return;


        // Create a beep pattern: beep-beep-beep, pause, repeat
        for (let i = 0; i < 3; i++) {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            osc.frequency.value = 880; // A5 note - alarm-like
            osc.type = "square";
            gain.gain.value = 0.3;
            const startTime = audioCtx.currentTime + i * 0.2;
            osc.start(startTime);
            osc.stop(startTime + 0.15);
        }
        // Repeat every 1.5 seconds
        setTimeout(playBeepSequence, 1500);
    };
    playBeepSequence();
    return () => {
        stopped = true;
    };
}

export function AlarmManager() {
    const [alarmActive, setAlarmActive] = useState(false);
    const [alarmData, setAlarmData] = useState<any>(null);
    const audioCtxRef = useRef<AudioContext | null>(null);
    const stopBeepRef = useRef<(() => void) | null>(null);
    const language = useStore((state) => state.language);
    const isEs = language === "es";

    const stopAlarm = useCallback(() => {
        setAlarmActive(false);
        if (stopBeepRef.current) {
            stopBeepRef.current();
            stopBeepRef.current = null;
        }
        if (audioCtxRef.current) {
            audioCtxRef.current.close().catch(() => { });
            audioCtxRef.current = null;
        }
    }, []);

    const acknowledgeAlarm = useCallback(async () => {
        // Mark the task as alarm acknowledged so the backend stops re-sending
        const taskId = alarmData?.data?.taskId;
        if (taskId) {
            try {
                await updateDoc(doc(db, "tasks", taskId), { alarmAcknowledged: true });
            } catch (e) {
                console.error("Error acknowledging alarm:", e);
            }
        }
        stopAlarm();
    }, [alarmData, stopAlarm]);

    useEffect(() => {
        // Detect if the app was opened by tapping a push notification
        const urlParams = new URLSearchParams(window.location.search);
        const isAlarmUrl = urlParams.get("alarm") === "true";
        const taskIdFromUrl = urlParams.get("taskId");

        if (isAlarmUrl && taskIdFromUrl) {
            // Extraer título y cuerpo de la URL (puestos por el SW)
            const titleFromUrl = urlParams.get("title") || "⏰ Alarma";
            const bodyFromUrl = urlParams.get("body") || "Tarea pendiente";

            // Clean the URL immediately so it doesn't linger
            const cleanUrl = window.location.pathname;
            window.history.replaceState({}, document.title, cleanUrl);

            // Construct synthetic payload to match FCM format WITHOUT async fetching
            // This prevents the browser from dropping the "user interaction" gesture
            // needed to play the AudioContext.
            const syntheticPayload = {
                data: {
                    isAlarm: "true",
                    taskId: taskIdFromUrl,
                    title: titleFromUrl,
                    body: bodyFromUrl
                },
                notification: {
                    title: titleFromUrl,
                    body: bodyFromUrl
                }
            };

            setAlarmData(syntheticPayload);
            setAlarmActive(true);

            try {
                // Must be triggered immediately in the synchronous UI execution to pass gesture detection
                const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
                audioCtxRef.current = ctx;
                stopBeepRef.current = playAlarmBeep(ctx);
            } catch (e) {
                console.error("Audio Context failed from URL trigger:", e);
            }

            // Async cleanup to stop server from re-sending if they close it fast, 
            // but we don't depend on it for showing the UI
            getDoc(doc(db, "tasks", taskIdFromUrl)).catch(() => { });
        } else if (taskIdFromUrl) {
            // Fallback for old URL format without alarm=true
            const cleanUrl = window.location.pathname;
            window.history.replaceState({}, document.title, cleanUrl);
            const fetchAndShowAlarm = async () => {
                try {
                    const taskSnap = await getDoc(doc(db, "tasks", taskIdFromUrl));
                    if (taskSnap.exists()) {
                        // .... it will be handled by regular UI, we don't need audio alarm here if it wasn't alarm=true
                    }
                } catch (e) { }
            };
            fetchAndShowAlarm();
        }
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        // Wake Lock
        let wakeLock: WakeLockSentinel | null = null;
        const requestWakeLock = async () => {
            try {
                if ('wakeLock' in navigator) {
                    wakeLock = await navigator.wakeLock.request('screen');
                }
            } catch (err: any) {
                console.warn(`${err.name}, ${err.message}`);
            }
        };

        const handleUserInteraction = () => {
            if (!wakeLock) requestWakeLock();
        };
        window.addEventListener("click", handleUserInteraction);

        // Listen for messages from the Service Worker (e.g. when app is opened via notification click)
        const handleServiceWorkerMessage = (event: MessageEvent) => {
            if (event.data && event.data.type === 'ALARM_TRIGGER') {
                console.log('Received ALARM_TRIGGER from Service Worker', event.data.payload);

                // Construct synthetic payload to match FCM format
                const syntheticPayload = {
                    data: event.data.payload,
                    notification: {
                        title: event.data.payload.title || "⏰ Alarma",
                        body: event.data.payload.body || "Tarea pendiente",
                    }
                };

                setAlarmData(syntheticPayload);
                setAlarmActive(true);

                try {
                    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
                    audioCtxRef.current = ctx;
                    stopBeepRef.current = playAlarmBeep(ctx);
                } catch (e) {
                    console.error("Error creating audio context from SW postMessage:", e);
                }
            }
        };

        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.addEventListener('message', handleServiceWorkerMessage);
        }

        // Listen for foreground push messages
        const unsubscribe = listenForForegroundMessages((payload) => {
            console.log('Foreground Push recibido: ', payload);
            if (payload.data?.isAlarm === "true") {
                setAlarmData(payload);
                setAlarmActive(true);

                // Show local system notification since FCM swallows foreground notifications
                if ("Notification" in window && Notification.permission === "granted") {
                    const title = payload.notification?.title || payload.data?.title || (isEs ? "¡Alarma de FLOW!" : "FLOW Alarm!");
                    const body = payload.notification?.body || payload.data?.body || (isEs ? "Tienes una tarea pendiente" : "You have a pending task");
                    navigator.serviceWorker.ready.then(registration => {
                        registration.showNotification(title, {
                            body: body,
                            icon: "/icon-192x192.png",
                            requireInteraction: true,
                            tag: `alarm-${payload.data?.taskId || "general"}-${Date.now()}`,
                            data: payload.data
                        } as any);
                    });
                }

                // Play alarm sound using Web Audio API
                try {
                    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
                    audioCtxRef.current = ctx;
                    stopBeepRef.current = playAlarmBeep(ctx);
                } catch (e) {
                    console.error("Error creating audio context:", e);
                }
            }
        });

        return () => {
            window.removeEventListener("click", handleUserInteraction);
            if ('serviceWorker' in navigator) {
                navigator.serviceWorker.removeEventListener('message', handleServiceWorkerMessage);
            }
            if (wakeLock !== null) {
                wakeLock.release();
            }
            unsubscribe();
        };
    }, []);

    if (!alarmActive) return null;

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-red-600/90 backdrop-blur-md animate-pulse">
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 max-w-sm w-[90%] shadow-2xl text-center flex flex-col items-center gap-6">
                <div className="w-20 h-20 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center animate-bounce">
                    <span className="material-symbols-outlined text-[48px] text-red-600 dark:text-red-400">
                        alarm
                    </span>
                </div>
                <h2 className="text-2xl font-bold uppercase text-slate-800 dark:text-white">
                    {isEs ? "¡Hora de tu Tarea!" : "Task Time!"}
                </h2>
                <p className="text-lg text-slate-600 dark:text-slate-300 font-medium">
                    {alarmData?.notification?.title || alarmData?.data?.title || (isEs ? "Tienes un evento pendiente" : "You have a pending event")}
                </p>
                <p className="text-sm text-slate-500">
                    {alarmData?.notification?.body || alarmData?.data?.body}
                </p>
                <button
                    onClick={acknowledgeAlarm}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-bold py-4 rounded-xl text-lg transition-transform active:scale-95 shadow-lg"
                >
                    {isEs ? "Confirmar y Apagar" : "Acknowledge & Dismiss"}
                </button>
            </div>
        </div>
    );
}
