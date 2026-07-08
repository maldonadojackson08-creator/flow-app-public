# Plan de Desarrollo e Implementación: FLOW App

Tras comparar el estado actual detallado de la aplicación ("Dosier_Actual_Flow_App.md") con la Visión a largo plazo de "Dossier App Perfecta Productividad.pdf", se ha identificado una brecha funcional significativa en automatización, vistas avanzadas e inteligencia artificial profunda.

A continuación, se detalla el plan estratégico para desarrollar e implementar las funciones faltantes, divididas por categorías lógicas.

---

## 1. Gestión Inteligente de Tareas (Nivel Avanzado)

### 1.1 Funcionalidades Faltantes
- **Subtareas anidadas ilimitadas:** Actualmente solo soportamos 1 nivel.
- **Dependencias entre tareas:** Bloquear una tarea hasta que se termine otra (Start-to-Finish).
- **Prioridad sugerida por IA:** Ir más allá del procesamiento de texto (NLP) hacia la recomendación contextual de prioridades según hábitos del usuario.
- **Estimación de tiempo y energía:** Asignar y trackear esfuerzo por tarea.
- **Plantillas inteligentes por proyecto:** Creación rápida de conjuntos de tareas pre-definidos.

### 1.2 Estructura de Desarrollo
1. Actualizar el esquema en Firestore (`Task` model) para incluir array de `dependencies` (referencias a IDs) y `energyLevel` (e.g. 1 a 5).
2. Crear recursividad en `EditTaskModal.tsx` para permitir que el array de subtareas admita hijos iterativos.
3. Modificar el listado principal para ocultar tareas cuyas dependencias no estén en estado "completado" e indicar visualmente el bloqueo (ícono de candado).
4. Integrar un endpoint de IA (Backend) para alimentar un "Puntaje de Urgencia Sugerido" basado en plazos, uso del proyecto y etiquetas.

## 2. Colaboración Real (Nivel Enterprise)

### 2.1 Funcionalidades Faltantes
- **Asignación múltiple por tarea:** Actualmente solo se asigna a 1 `assignedTo`.
- **Roles y permisos granulares:** Limitar qué pueden ver/editar ciertos usuarios.
- **Menciones (@):** Sistema de etiquetas en comentarios que dispare una push notification/email.
- **Historial completo de actividad:** Audit Log (quién movió, editó, re-priorizó y cuándo).

### 2.2 Estructura de Desarrollo
1. Cambiar el campo `assignedTo` (String local) por un Array de referencias a UID `assignees`.
2. Habilitar lógica de permisos a nivel de Firestore Rules ("solo Admin puede editar estados globales del proyecto").
3. Implementar un paquete detector de Menciones (`@usuario`) en la caja de comentarios de `EditTaskModal.tsx`, cruzando con la base de miembros de `team`.
4. Añadir una subcolección `/activity_log` a cada `Task` que escuche todos los `UPDATE` e inserte una línea auditable con el cambio.

## 3. Automatización Avanzada (Núcleo Predictivo)

### 3.1 Funcionalidades Faltantes
- **Reprogramación automática ante sobrecarga:** Sistema IA que mueva tareas no críticas si detecta saturación (ej. muchas estimaciones de alto esfuerzo).
- **Sugerencias basadas en calendario y correo:** Escuchar eventos vacíos (GCal) y sugerir trabajar en backlog. Integración con Email no desarrollada en absoluto.
- **Resúmenes semanales automáticos:** Falta un reporte tipo "Weekly Digest" por email/push.
- **Predicción de fechas realistas:** Algoritmo que mida la velocidad histórica de conclusión.

### 3.2 Estructura de Desarrollo
1. Integrar Google OAuth avanzado (Gmail API) para detectar y extraer tareas de correos priorizados.
2. Crear un CronJob (ej. Cloud Functions) que dispare un Newsletter cada domingo en la noche resumiendo estadísticas.
3. El módulo "Auto-Schedule" deberá mapear `calendarEvents` y cruzarlo con el `energyLevel`/duración de la tarea; calculando y moviendo los `dueDate` transparentemente si hay choque.

## 4. Vistas Multipropósito e Integraciones Externas

### 4.1 Funcionalidades Faltantes
- **Línea de tiempo (Gantt):** Vista de relaciones cronológicas.
- **Calendario Completo:** Vista tipo "Mes" (actualmente solo tenemos Próximos 7 días).
- **Integraciones:** Slack/Teams API, API Abierta Pública para desarrolladores de la comunidad.
- **Métricas:** Tiempo invertido preciso (Time Tracking por proyecto).

### 4.2 Estructura de Desarrollo
1. Implementar la librería `dhtmlx-gantt` o equivalente en un nuevo componente `TimelineView.tsx`, alimentándolo del estado central de zustand.
2. Añadir botón "Start Tracking" en Timer Pomodoro en `Focus.tsx` y enlazar eso a una suma total en la DB para las métricas de `Analytics`.
3. Crear plataforma de API key (para endpoints Firebase Auth custom) y Webhooks, preparando la app para uso B2B.

---
**Conclusión:**
La aplicación actual cumple perfectamente con la *Fase 1 y Fase 2 (MVP personal con IA básica y Colaboración emergente)* del Roadmap del PDF Original. Para convertir a "Flow" en "La App Definitiva" de Productividad, el foco inmediato deben ser el Módulo de Automatización Avanzada y la expansión del Motor Colaborativo (Fases 3 y 4).
