import { useState } from "react";
import { useTranslation } from "../useTranslation";
import { useStore } from "../store/useStore";
import {
  loginWithEmail,
  registerWithEmail,
  loginWithGoogle,
  loginAsDemo,
} from "../services/authService";
import { PrivacyPolicy, TermsOfService } from "../components/LegalPages";

export function AuthPage() {
  const { t } = useTranslation();
  const [isLogin, setIsLogin] = useState(true);
  const { language, setLanguage } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (isLogin) {
        await loginWithEmail(email, password);
      } else {
        await registerWithEmail(email, password, name);
      }
      // Auth state observer in App.tsx will handle the redirect
    } catch (err: any) {
      const code = err?.code || "";
      if (
        code === "auth/user-not-found" ||
        code === "auth/wrong-password" ||
        code === "auth/invalid-credential"
      ) {
        setError(
          language === "es"
            ? "Correo o contraseña incorrectos."
            : "Invalid email or password.",
        );
      } else if (code === "auth/email-already-in-use") {
        setError(
          language === "es"
            ? "Este correo ya está registrado."
            : "This email is already registered.",
        );
      } else if (code === "auth/weak-password") {
        setError(
          language === "es"
            ? "La contraseña debe tener al menos 6 caracteres."
            : "Password must be at least 6 characters.",
        );
      } else if (code === "auth/invalid-email") {
        setError(
          language === "es"
            ? "Correo electrónico inválido."
            : "Invalid email address.",
        );
      } else {
        setError(
          language === "es"
            ? "Ocurrió un error. Intenta de nuevo."
            : "An error occurred. Please try again.",
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError("");
    setLoading(true);
    try {
      await loginAsDemo();
    } catch {
      setError(
        language === "es"
          ? "Error al entrar al modo demo. Intenta de nuevo."
          : "Failed to enter demo mode. Please try again.",
      );
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setError("");
    setLoading(true);
    const result = await loginWithGoogle();
    if (!result.user) {
      setError(
        language === "es"
          ? "Error al iniciar sesión con Google o proceso cancelado."
          : "Google sign-in failed or was cancelled.",
      );
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center bg-background-light dark:bg-background-dark text-slate-900 dark:text-white px-4 py-10 relative overflow-x-hidden overflow-y-auto">
      {/* Background elements */}
      <div className="absolute top-[-10%] right-[-5%] w-[40%] h-[40%] bg-primary/20 rounded-full blur-[120px] animate-pulse"></div>
      <div className="absolute bottom-[-10%] left-[-10%] w-[50%] h-[50%] bg-purple-500/10 rounded-full blur-[100px]"></div>
      <div className="absolute top-[50%] left-[50%] w-[20%] h-[20%] bg-cyan-500/10 rounded-full blur-[80px]"></div>

      {/* Language toggle in corner */}
      <button
        onClick={() => setLanguage(language === "es" ? "en" : "es")}
        className="absolute top-6 right-6 text-slate-400 hover:text-primary transition-colors text-sm font-bold bg-white/10 dark:bg-white/5 backdrop-blur-sm px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 z-20"
      >
        {language === "es" ? "🇪🇸 ES" : "🇺🇸 EN"}
      </button>

      <div className="w-full max-w-md glass-card rounded-3xl p-8 md:p-10 relative z-10 fade-in-up">
        {/* Logo & Header */}
        <div className="flex flex-col items-center mb-8">
          <div className="bg-gradient-to-tr from-primary to-purple-400 aspect-square rounded-2xl size-16 flex items-center justify-center shadow-glow mb-6 hover:scale-105 transition-transform">
            <span className="material-symbols-outlined text-white text-[36px]">
              waves
            </span>
          </div>
          <h1 className="text-3xl font-display font-bold tracking-tight text-center">
            {t("auth_welcome")}
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2 text-center text-sm">
            {t("auth_subtitle")}
          </p>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-6 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-sm font-medium flex items-center gap-2 fade-in-up">
            <span className="material-symbols-outlined text-[18px]">error</span>
            {error}
          </div>
        )}

        <form className="flex flex-col gap-5" onSubmit={handleAuth}>
          {!isLogin && (
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 ml-1">
                {language === "es" ? "Nombre completo" : "Full name"}
              </label>
              <input
                type="text"
                required={!isLogin}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Maldonado"
                className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all placeholder:text-slate-400"
              />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 ml-1">
              {t("auth_email")}
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="alex@example.com"
              className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all placeholder:text-slate-400"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-semibold text-slate-700 dark:text-slate-300 ml-1">
              {t("auth_password")}
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              minLength={6}
              className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all placeholder:text-slate-400"
            />
          </div>

          {!isLogin && (
            <div className="flex items-start gap-3 mt-1">
              <input
                type="checkbox"
                id="terms"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-1 w-4 h-4 rounded border-slate-300 dark:border-white/20 text-primary focus:ring-primary/50 bg-slate-100 dark:bg-white/5"
              />
              <label htmlFor="terms" className="text-xs text-slate-500 dark:text-slate-400">
                {language === "es" ? (
                  <>
                    Acepto los <button type="button" onClick={() => setShowTerms(true)} className="text-primary hover:underline">Términos de Servicio</button> y la <button type="button" onClick={() => setShowPrivacy(true)} className="text-primary hover:underline">Política de Privacidad</button>.
                  </>
                ) : (
                  <>
                    I agree to the <button type="button" onClick={() => setShowTerms(true)} className="text-primary hover:underline">Terms of Service</button> and <button type="button" onClick={() => setShowPrivacy(true)} className="text-primary hover:underline">Privacy Policy</button>.
                  </>
                )}
              </label>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || (!isLogin && !termsAccepted)}
            className="w-full mt-2 bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-3.5 px-4 rounded-xl shadow-lg shadow-primary/30 transition-all hover:-translate-y-0.5 relative overflow-hidden group"
          >
            <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
            <span className="relative z-10 flex items-center justify-center gap-2">
              {loading && (
                <span className="material-symbols-outlined text-[18px] animate-spin">
                  progress_activity
                </span>
              )}
              {isLogin ? t("auth_login_btn") : t("auth_signup_btn")}
            </span>
          </button>

          {/* Divider */}
          <div className="relative flex items-center justify-center py-2">
            <div className="w-full border-t border-slate-200 dark:border-white/10"></div>
            <span className="absolute bg-white dark:bg-[#0f1115] px-4 text-xs font-semibold text-slate-400 uppercase tracking-widest">
              O
            </span>
          </div>

          {/* Google Sign In */}
          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={loading}
            className="w-full bg-white dark:bg-white/5 hover:bg-slate-50 dark:hover:bg-white/10 disabled:opacity-50 text-slate-700 dark:text-slate-200 font-semibold py-3 px-4 rounded-xl border border-slate-200 dark:border-white/10 shadow-sm transition-all flex items-center justify-center gap-3 hover:-translate-y-0.5"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            {t("auth_google")}
          </button>
        </form>

        {/* Demo access */}
        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={loading}
          className="w-full mt-3 bg-transparent hover:bg-slate-100 dark:hover:bg-white/5 disabled:opacity-50 text-slate-500 dark:text-slate-400 text-sm font-medium py-2.5 px-4 rounded-xl border border-dashed border-slate-200 dark:border-white/10 transition-all flex items-center justify-center gap-2"
        >
          <span className="material-symbols-outlined text-[16px]">play_circle</span>
          {language === "es" ? "Explorar sin cuenta →" : "Explore without account →"}
        </button>

        {/* Toggle Login/Register */}
        <div className="mt-8 text-center text-sm">
          <span className="text-slate-500">
            {isLogin ? t("auth_no_account") : t("auth_has_account")}
          </span>{" "}
          <button
            onClick={() => {
              setIsLogin(!isLogin);
              setError("");
            }}
            className="text-primary hover:text-primary/80 font-bold transition-colors"
          >
            {isLogin ? t("auth_signup_link") : t("auth_login_link")}
          </button>
        </div>

        {/* Legal Disclaimer */}
        <div className="mt-8 pt-6 border-t border-slate-200 dark:border-white/10 text-center text-xs text-slate-500 dark:text-slate-400 max-w-[90%] mx-auto">
          {language === "es" ? (
            <p>
              Al continuar, confirmas que has leído y aceptas nuestros{" "}
              <button onClick={() => setShowTerms(true)} className="text-primary hover:underline font-semibold">Términos de Servicio</button>
              {" "}y{" "}
              <button onClick={() => setShowPrivacy(true)} className="text-primary hover:underline font-semibold">Política de Privacidad</button>.
            </p>
          ) : (
            <p>
              By continuing, you confirm that you have read and agree to our{" "}
              <button onClick={() => setShowTerms(true)} className="text-primary hover:underline font-semibold">Terms of Service</button>
              {" "}and{" "}
              <button onClick={() => setShowPrivacy(true)} className="text-primary hover:underline font-semibold">Privacy Policy</button>.
            </p>
          )}
        </div>
      </div>

      {showPrivacy && <PrivacyPolicy onClose={() => setShowPrivacy(false)} />}
      {showTerms && <TermsOfService onClose={() => setShowTerms(false)} />}
    </div>
  );
}
