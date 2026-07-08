export function triggerNativeAlarm(taskId: string, title: string, dueDateIso: string, isEs: boolean) {
    if (!dueDateIso) return;

    const d = new Date(dueDateIso);
    const isAndroid = /android/i.test(navigator.userAgent || "");

    if (isAndroid) {
        // En PWA de Android, intent:// está bloqueado.
        // Usamos un enlace web de Google Calendar con alarma como fallback confiable.
        const h = d.getHours();
        const m = d.getMinutes();
        const pad = (n: number) => n.toString().padStart(2, '0');

        // Formatear para Google Calendar URL  
        const year = d.getFullYear();
        const month = pad(d.getMonth() + 1);
        const day = pad(d.getDate());
        const dateStr = `${year}${month}${day}T${pad(h)}${pad(m)}00`;

        // Calcular fin (1 hora después)
        const endD = new Date(d.getTime() + 60 * 60 * 1000);
        const endStr = `${endD.getFullYear()}${pad(endD.getMonth() + 1)}${pad(endD.getDate())}T${pad(endD.getHours())}${pad(endD.getMinutes())}00`;

        const calUrl = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(`⏰ ${title}`)}&dates=${dateStr}/${endStr}&details=${encodeURIComponent(isEs ? 'Alarma creada por FLOW App' : 'Alarm created by FLOW App')}&sf=true&output=xml`;

        window.location.href = calUrl;
    } else {
        // iOS / Desktop: descargar archivo .ics con VALARM
        const formatDate = (date: Date) => date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
        const start = formatDate(d);
        const endD = new Date(d.getTime() + 60 * 60 * 1000);
        const end = formatDate(endD);

        const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//FLOW App//ES
BEGIN:VEVENT
UID:${taskId}-${Date.now()}@flow.app
DTSTAMP:${formatDate(new Date())}
DTSTART:${start}
DTEND:${end}
SUMMARY:${title}
DESCRIPTION:Alarma para tarea FLOW
BEGIN:VALARM
TRIGGER:-PT0M
ACTION:AUDIO
END:VALARM
BEGIN:VALARM
TRIGGER:-PT5M
ACTION:DISPLAY
DESCRIPTION:${isEs ? 'Tu tarea está por vencer' : 'Your task is about to be due'}
END:VALARM
END:VEVENT
END:VCALENDAR`;

        const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
        const link = document.createElement('a');
        link.href = window.URL.createObjectURL(blob);
        link.setAttribute('download', `alarma_${taskId}.ics`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    localStorage.setItem(`flow_alarm_set_${taskId}`, "true");
}
