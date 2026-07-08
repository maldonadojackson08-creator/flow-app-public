import { useStore } from "../store/useStore";

interface Props {
    onClose: () => void;
}

export function PrivacyPolicy({ onClose }: Props) {
    const { language } = useStore();
    const isEs = language === "es";

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-[#1a1c23] w-full max-w-3xl max-h-[90vh] rounded-3xl overflow-hidden shadow-2xl flex flex-col relative border border-slate-200 dark:border-white/10">
                <div className="p-6 border-b border-slate-200 dark:border-white/5 flex items-center justify-between bg-primary/5">
                    <h2 className="text-2xl font-bold font-display text-slate-800 dark:text-white">
                        {isEs ? "Política de Privacidad" : "Privacy Policy"}
                    </h2>
                    <button
                        onClick={onClose}
                        className="w-10 h-10 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/20 transition-colors"
                    >
                        <span className="material-symbols-outlined text-slate-500 dark:text-slate-300">
                            close
                        </span>
                    </button>
                </div>

                <div className="p-6 md:p-8 overflow-y-auto custom-scrollbar flex-1 text-slate-600 dark:text-slate-300 space-y-6 text-sm md:text-base">
                    {isEs ? (
                        <>
                            <p>Última actualización: {new Date().toLocaleDateString('es-MX')}</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">1. Introducción</h3>
                            <p>Bienvenido a FLOW. Nos tomamos muy en serio tu privacidad. Esta política explica cómo recopilamos, usamos y protegemos tu información personal cuando utilizas nuestra aplicación de gestión de tareas y calendario.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">2. Información que recopilamos</h3>
                            <p><strong>Información de la cuenta:</strong> Cuando te registras, recopilamos tu dirección de correo electrónico, nombre y foto de perfil básica proveídos por Google o mediante registro manual para poder identificar tu cuenta.</p>
                            <p><strong>Datos de usuario:</strong> Recopilamos las tareas, proyectos, comentarios y los archivos adjuntos que subes de manera explícita para brindarte el servicio esencial de la plataforma.</p>
                            <p><strong>Información de Soporte y Reportes de Bugs:</strong> Si decides enviar un reporte de error desde la aplicación, para ayudarte a diagnosticar el problema de manera efectiva (interés legítimo), recopilamos información no identificable sobre tu dispositivo, como tu sistema operativo, resolución de pantalla y navegador.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">3. Uso de Almacenamiento Local (Cookies Funcionales)</h3>
                            <p>FLOW utiliza el almacenamiento local de tu navegador (localStorage) de manera estrictamente funcional (Cookies Técnicas). Esto es indispensable para agilizar tu experiencia y recordar tus preferencias personales, tales como el idioma seleccionado o la apariencia de la aplicación (Modo Claro/Oscuro). No utilizamos cookies ni rastreadores con fines analíticos o publicitarios.</p>

                            <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-5 my-6">
                                <h3 className="text-lg font-bold text-blue-600 dark:text-blue-400 mb-2">4. Uso de Google Calendar y Datos de Google</h3>
                                <p>FLOW integra funcionalidades de Google Calendar para centralizar tu productividad.</p>
                                <ul className="list-disc pl-5 mt-2 space-y-2">
                                    <li>FLOW solicita acceso al alcance (scope) <code>https://www.googleapis.com/auth/calendar.events</code>.</li>
                                    <li><strong>¿Para qué lo usamos?</strong> Exclusivamente para sincronizar bidireccionalmente tus tareas con fechas límite como eventos temporales en tu calendario, y para leer tus eventos programados del día y mostrarlos visualmente dentro de la sección "Mi Día" de FLOW.</li>
                                    <li><strong>Límites estrictos:</strong> Tus datos de Google Calendar NO se venden, NO se comparten con terceros, y NO se utilizan para publicar anuncios. El uso de la información recibida desde los APIs de Google cumple con la <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer" className="text-primary hover:underline">Política de Datos de Usuario de los Servicios de API de Google</a>, incluidos los requisitos de Uso Limitado.</li>
                                </ul>
                            </div>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">5. Dónde se almacena tu información</h3>
                            <p>Utilizamos Firebase (Google Cloud Platform) para alojar nuestra infraestructura, cumplir con estándares de seguridad de clase mundial y asegurar que tu información permanezca privada y solo accesible por tu cuenta autenticada y por los miembros de los equipos a los que decides invitar.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">6. Tus Derechos</h3>
                            <p>Puedes eliminar tu cuenta y solicitar la exportación de tus datos en cualquier momento desde tu Perfil. Esto borrará permanentemente todo registro de tus tareas y de tu conexión a servicios de terceros desde nuestras bases de datos.</p>
                        </>
                    ) : (
                        <>
                            <p>Last updated: {new Date().toLocaleDateString('en-US')}</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">1. Introduction</h3>
                            <p>Welcome to FLOW. We take your privacy seriously. This policy explains how we collect, use, and protect your personal information when you use our task management and calendar application.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">2. Information We Collect</h3>
                            <p><strong>Account Information:</strong> When you register, we collect your email address, name, and basic profile photo provided by Google or manual registration to identify your account.</p>
                            <p><strong>User Data:</strong> We store the tasks, projects, comments, and file attachments you explicitly upload to provide you with the core services of the platform.</p>
                            <p><strong>Support and Bug Reports:</strong> If you choose to send an error report from the application, to help you diagnose the problem effectively (legitimate interest), we automatically collect non-identifiable information about your device, such as your operating system, screen resolution, and browser.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">3. Use of Local Storage (Functional Cookies)</h3>
                            <p>FLOW uses your browser's local storage (localStorage) in a strictly functional manner (Technical Cookies). This is essential to streamline your experience and remember your personal preferences, such as the selected language or the appearance of the application (Light/Dark Mode). We do not use cookies or trackers for analytical or advertising purposes.</p>

                            <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-5 my-6">
                                <h3 className="text-lg font-bold text-blue-600 dark:text-blue-400 mb-2">4. Google Calendar and Google Data Usage</h3>
                                <p>FLOW integrates Google Calendar features to centralize your productivity.</p>
                                <ul className="list-disc pl-5 mt-2 space-y-2">
                                    <li>FLOW requests access to the <code>https://www.googleapis.com/auth/calendar.events</code> scope.</li>
                                    <li><strong>How do we use it?</strong> Exclusively to bidirectionally sync your deadline tasks as temporary events on your calendar, and to read your scheduled events for the day to display them visually within the "My Day" section in FLOW.</li>
                                    <li><strong>Strict Limits:</strong> Your Google Calendar data is NOT sold, NOT shared with third parties, and NOT used to serve ads. FLOW's use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer" className="text-primary hover:underline">Google API Services User Data Policy</a>, including the Limited Use requirements.</li>
                                </ul>
                            </div>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">5. Where Your Information is Stored</h3>
                            <p>We use Firebase (Google Cloud Platform) to host our infrastructure, ensuring world-class security standards and keeping your information private, accessible only by your authenticated account and the team members you explicitly invite.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">6. Your Rights</h3>
                            <p>You can delete your account and request data export at any time from your Profile, which will permanently erase all records of your tasks and connection to third-party services from our databases.</p>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

export function TermsOfService({ onClose }: Props) {
    const { language } = useStore();
    const isEs = language === "es";

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-[#1a1c23] w-full max-w-3xl max-h-[90vh] rounded-3xl overflow-hidden shadow-2xl flex flex-col relative border border-slate-200 dark:border-white/10">
                <div className="p-6 border-b border-slate-200 dark:border-white/5 flex items-center justify-between bg-purple-500/5">
                    <h2 className="text-2xl font-bold font-display text-slate-800 dark:text-white">
                        {isEs ? "Términos de Servicio" : "Terms of Service"}
                    </h2>
                    <button
                        onClick={onClose}
                        className="w-10 h-10 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/20 transition-colors"
                    >
                        <span className="material-symbols-outlined text-slate-500 dark:text-slate-300">
                            close
                        </span>
                    </button>
                </div>

                <div className="p-6 md:p-8 overflow-y-auto custom-scrollbar flex-1 text-slate-600 dark:text-slate-300 space-y-6 text-sm md:text-base">
                    {isEs ? (
                        <>
                            <p>Última actualización: {new Date().toLocaleDateString('es-MX')}</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">1. Aceptación de los Términos</h3>
                            <p>Al acceder y utilizar FLOW, aceptas regirte por estos Términos de Servicio. Si no estás de acuerdo con alguna parte, se te prohíbe el acceso al servicio.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">2. Descripción del Servicio</h3>
                            <p>FLOW es una plataforma de productividad personal y de equipos, provista "tal cual" (as is). Nos reservamos el derecho de modificar o discontinuar el servicio (o cualquier parte de él) con o sin notificación previa en cualquier momento.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">3. Obligaciones de la Cuenta</h3>
                            <p>Eres responsable de mantener la confidencialidad de tu cuenta y de todas las actividades que ocurran bajo la misma. No debes usar FLOW para ningún fin ilegal o no autorizado.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">4. Contenido de Usuario</h3>
                            <p>Tú conservas todos los derechos sobre el contenido (tareas, archivos adjuntos) que crees en FLOW. No reclamamos la propiedad sobre él. Sin embargo, al subir contenido o conectar APIs externas (como Google Calendar), nos otorgas licencia exclusivamente técnica para hospedar, mostrar o interactuar con esos datos para brindarte las funciones operativas de la aplicación.</p>

                        </>
                    ) : (
                        <>
                            <p>Last updated: {new Date().toLocaleDateString('en-US')}</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">1. Acceptance of Terms</h3>
                            <p>By accessing and using FLOW, you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">2. Description of Service</h3>
                            <p>FLOW is a personal and team productivity platform, provided strictly on an "as is" and "as available" basis. We reserve the right to modify or discontinue the service with or without notice at any time.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">3. Account Obligations</h3>
                            <p>You are responsible for maintaining the confidentiality of your account and for all activities that occur under your account. You must not use FLOW for any illegal or unauthorized purpose.</p>

                            <h3 className="text-xl font-bold text-slate-800 dark:text-white mt-4">4. User Content</h3>
                            <p>You retain all rights and ownership of your content (tasks, file attachments) created inside FLOW. We claim no intellectual property rights over the material you provide. However, by uploading content or connecting third-party APIs (like Google Calendar), you grant us a technical license strictly to host, display, or interact with that data to provide the app features to you.</p>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
