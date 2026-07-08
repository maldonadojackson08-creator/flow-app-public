# DOSIER: Aplicación FLOW (Estado Actual - Actualizado)

## 1. Enfoque del Producto (FLOW vs CRM)
**FLOW** es un gestor avanzado de tareas y productividad personal/colaborativa (Task Management & Productivity App). Su objetivo principal es la organización del tiempo, ejecución de acciones inmediatas ("Mi Día", "Modo Enfoque") y coordinación de proyectos en equipo. 
A diferencia de un **CRM** (Customer Relationship Management) cuyo fin es gestionar bases de datos de clientes, registrar interacciones (correos, llamadas) y mover "Deals/Ventas" a través de un embudo de ventas, FLOW se enfoca en el "hacer": completar pendientes, dividir tareas en subtareas, visualizar carga de trabajo semanal y colaborar internamente.

## 2. Arquitectura y Estado Global (`store/useStore.ts`)
La aplicación utiliza React con Zustand para la gestión del estado global y Firebase como backend en tiempo real.
- **Estado Global:** Autenticación (`isAuthenticated`, `user`), Tareas (`tasks`), Equipos (`teams`), Notificaciones (`notifications`), Eventos de Calendario (`calendarEvents`), Listas Personalizadas/Proyectos (`customLists`), Configuración de Usuario (`language`, `theme`, `settings`).
- **Servicios Principales:**
  - `authService.ts`: Gestión de inicio de sesión (Google, Email/Password), registro y cierre de sesión. Integración robusta en iOS y Android.
  - `firestoreService.ts`: Sincronización bidireccional en tiempo real de tareas, equipos, notificaciones y listas compartidas (`subscribeToTasks`, `subscribeToTeams`).
  - `googleCalendarService.ts`: Integración completa con la API de Google Calendario (OAuth), obtención y sincronización bidireccional (alertas) de eventos.

## 3. Experiencia de Navegación y Vistas Dinámicas (Sidebar)
- **Barra Lateral (Sidebar):**
  - Navegación mejorada e interactiva: `Mi Día`, `Bandeja de Entrada`, `Próximos 7 Días`, `Zonas de Trabajo` (Proyectos), `Equipos`, `Historial`, `Métricas`.
  - **Auto-generación de Listas Compartidas:** Los proyectos de equipo en los que el usuario es asignado aparecen automáticamente en la barra, identificados con un ícono de "grupo".
  - Comportamiento móvil optimizado: Cierre automático al cambiar de vista y gestos fluidos.
  - PWA (Progressive Web App): Soporte nativo y prompt de instalación en dispositivos móviles y de escritorio.
  - Selección de Preferencias y Perfil en la parte inferior, con soporte de Modo Claro/Oscuro perfeccionado en toda la interfaz.

## 4. Módulos y Funcionalidades Principales

### 4.1 Mi Día (`MyDay.tsx`)
Tablero principal para el enfoque de la jornada actual.
- **Saludo Dinámico:** Detecta la hora del día ("Buenos días", "Buenas tardes", "Buenas noches") acompañando a la fecha actual.
- **Adición Rápida:** Botón para añadir directamente tareas asignadas para el día de hoy mediante el `MagicModal`.
- **Listado y Ejecución:** Muestra las tareas para hoy. Permite marcarlas como completadas y ver el progreso.
- **Play (Modo Enfoque directo):** Botón que lanza automáticamente el temporizador Pomodoro para una tarea específica.

### 4.2 Bandeja de Entrada (`Inbox` en `App.tsx`)
Repositorio general para tareas no clasificadas y centro de notificaciones.
- **Métricas Visibles:** Resumen rápido de tareas totales y de "Alta Prioridad".
- **Gestión de Notificaciones En Tiempo Real:** Panel interactivo para visualizar invitaciones de equipo, menciones, actualizaciones de tareas delegadas y nuevos comentarios.

### 4.3 Zonas de Trabajo / Proyectos (`Projects.tsx`)
Vista Kanban (Tableros) para seguimiento visual de fases.
- **Drag and Drop Universal:** Funcionalidad de arrastrar y soltar tareas entre columnas (Pendiente, En Progreso, En Revisión, Completado), ahora **totalmente funcional tanto en Desktop como en pantallas Táctiles (Móviles)**.
- Creación rápida de listas personalizadas. Filtros dinámicos para ver un proyecto en específico o la vista general.

### 4.4 Calendario y Próximos (`Upcoming.tsx` y `CalendarView.tsx`)
Cronogramas visuales para planificación a corto y largo plazo.
- **Calendario Mensual Completo:** Vista interactiva global del mes, organizada por semanas, que permite visualizar la carga a largo plazo y arrastrar o soltar tareas directo en los días (`Drag and Drop`).
- **Vista 7 Días (Upcoming):** Enfoque inmediato de la semana laboral.
- **Eventos Combinados:** Las tareas programadas conviven cronológicamente con la **Integración de Google Calendar**. Retorna de manera conjunta la agenda de Microsoft o Google junto a los pendientes de FLOW.

### 4.5 Modo Enfoque y Time Tracking (`Focus.tsx`)
Módulo dedicado a la concentración profunda libre de distracciones.
- **Temporizador Pomodoro:** Cronómetro prominente con botones nativos de control (Play, Pause, Stop).
- **Seguimiento de Tiempo Excto (Time Tracking):** El sistema registra automáticamente los segundos/minutos exactos invertidos (`timeSpent`) sincronizándose directamente con la base de datos y la tarea específica en tiempo real.

### 4.6 Gestión de Equipos y Colaboración (`Team.tsx`)
Panel general de trabajo en conjunto.
- **Administración de Roles e Invitaciones:** Creación de equipos, envío de invitaciones automáticas (Notificaciones push e in-app).
- **Asignación Múltiple (Multiple Assignees):** A diferencia de modelos simples, FLOW soporta asignar una misma tarea de forma simultánea a múltiples colegas dentro de una zona de trabajo.

### 4.7 Métricas y Analíticas (`Analytics.tsx` / `AnalyticsPanel.tsx`)
Reporte detallado de la productividad individual (Dashboard de rendimiento).
- **Filtros Temporales Funcionales:** Selector para Hoy, Últimos 7 días, Últimos 30 días o Todo el tiempo.
- **Gráfico de Tendencia (Trend Chart):** Histograma interactivo de tareas completadas en el tiempo.
- **Desglose de Prioridad:** Gráfica visual y porcentaje del tipo de tareas que el usuario atiende (Altas, Medias, Bajas).

### 4.8 Historial (`Logbook.tsx`)
Registro inmutable (audit-trail) de todo lo completado, con fechas de término precisas y la opción temporal de reactivar (deshacer) una tarea.

## 5. Captura y Edición de Tareas

### 5.1 Adición Mágica: `MagicModal.tsx`
- **Natural Language Processing (NLP):** Analizador incorporado que entiende frases estructuradas. Ej. "Presentar reporte el viernes prioridad alta a las 5pm", autocompletando elementos.

### 5.2 Modal Profundo de Tarea: `EditTaskModal.tsx`
- **Dependencias entre tareas:** Sistema arquitectónico para atar la resolución de una labor a los identificadores (ID) de tareas previas requeridas.
- **Menciones Funcionales (@)**: El chat de comentarios incluye análisis detectando la arroba `@` para disparar notificaciones específicas a los miembros mencionados en la discusión.
- **Subtareas y Checklists:** Creación de micro-pasos de ejecución asociados al ticket que deben resolverse para la finalización principal.
- **Archivos Adjuntos (Attachments):** Sección dedicada para subir fotos, documentos (PDF, Word, Excel, etc.) o tomar fotografías directamente desde la cámara del dispositivo móvil. Los archivos se almacenan en Firebase Storage con previsualización de imágenes en cuadrícula y chips de documento con tamaño de archivo. Límite máximo: 10 MB por archivo.
- **Comentarios y Feedbacks:** Hilo de chat integrado por tarea (`Comments`) que almacena la discusión del equipo al respecto. Ahora los comentarios también permiten adjuntar un archivo (foto o documento) inline, visible directamente en el hilo de la conversación con previsualización.

## 6. Onboarding, Retención y Perfil (User Experience)
- Flujo inicial `WelcomeWizard.tsx` totalmente rediseñado.
- **`FeatureIntroModal.tsx` escalado:** Cajas de diálogo interactivas de una sola vez ("One-time Onboarding") para cada sección de la aplicación (Mi Día, Proyectos, Inbox, Próximos 7 Días, Análisis, Logbook), educando activamente al usuario sin saturarlo.
- Sistema de temas (Oscuro/Claro) pulido profundamente asegurando legibilidad en todos los entornos, solucionando inconsistencias previas de contraste.
- **Perfil de Usuario Robusto:** Avatar Studio (DiceBear), opción centralizada para subir y recortar fotos, métricas de retención en perfil.
- **Reporte de Errores con Evidencia:** Módulo en Preferencias para recolectar capturas de pantalla, subirlas a Storage de forma segura, y ensamblar automáticamente un reporte a la aplicación de correo nativa del usuario minimizando recolección intrusiva de telemetría.

## 7. Seguridad y Privacidad (Compliance GDPR & Enterprise Security)
- **Privacidad desde el Diseño (Privacy by Design):** 
  - **Consentimiento Explícito (Opt-In):** Checkbox obligatorio para Términos de Servicio y Políticas de Privacidad durante el proceso de registro (`AuthPage.tsx`).
  - **Derecho al Olvido (Right to Erasure):** El borrado de cuenta en el Perfil actúa como un "hard delete", eliminando en cascada tareas previas, membresías a equipos, notificaciones, perfil completo y limpiando estrictamente toda la caché y localStorage de las sesiones de manera local y en la nube.
  - **Portabilidad de Datos:** Botón "Exportar Datos" en las preferencias de privacidad que recopila las tareas, la información del perfil y los equipos en un archivo `JSON` único descargable para el usuario (GDPR Art. 20).
  - **Cookies y Almacenamiento Local:** Renderizado de un `CookieToast.tsx` no intrusivo la primera ocasión que ingresan explicando que el almacenamiento local se destina puramente a funcionalidad (Cero Rastreadores).
- **Protección contra Amenazas (Threat Mitigation):**
  - **Reglas de Base de Datos y Almacenamiento:** Controles estrictos implementados en `firestore.rules` y `storage.rules`. Valida que sólo el `ownerId`, `assignees` o los miembros registrados de un equipo (Team) puedan acceder o modificar la data. Escuda exitosamente ante el robo directo de referencias a objetos (IDOR).
  - **Cabeceras de Red Embebidas (Security Headers):** Desplegado configurando `firebase.json` para inyectar directivas HSTS, Prevención MIME Sniffing (`X-Content-Type-Options: nosniff`), Bloqueador de Clickjacking (`X-Frame-Options: DENY`) y el Escudo XSS.
- **Auditoría Continua (DevSecOps):** 
  - CI/CD en GitHub integrando flujos automáticos de **SAST (Static Application Security Testing)** usando Semgrep.
  - Escaneo automático semanal de dependencias vulnerables mediante `dependabot`.

---
*Este documento centraliza las capacidades del producto a su versión más actualizada, reflejando su evolución completa como un Ecosistema de Productividad Ágil, independiente, en la nube, seguro ante auditorías internacionales y verdaderamente multiplataforma.*
