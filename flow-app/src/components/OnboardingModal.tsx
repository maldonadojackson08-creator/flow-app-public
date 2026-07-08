import { useState, useEffect, useRef } from "react";
import { useStore } from "../store/useStore";
import { updateUserProfile } from "../services/authService";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "../firebase";

export function OnboardingModal({ onComplete }: { onComplete: () => void }) {
  const { firebaseUser, setFirebaseUser, language } = useStore();
  const isEs = language === "es";

  // Step management: 0 = name, 1 = avatar studio
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Avatar customizer state (same as ProfilePage)
  const [avatarSeed, setAvatarSeed] = useState("Avatar");
  const [avatarSkinTone, setAvatarSkinTone] = useState<
    "edb98a" | "d08b5b" | "ae5d29" | "614335" | "f8d25c"
  >("edb98a");
  const [avatarHair, setAvatarHair] = useState<string>("shortFlat");
  const [avatarHairColor, setAvatarHairColor] = useState<
    "2c1b18" | "a55728" | "b58143" | "d6b370" | "e8e1e1"
  >("2c1b18");
  const [avatarBackgroundColor, setAvatarBackgroundColor] = useState<
    "b6e3f4" | "c0aede" | "d1d4f9" | "ffd5dc" | "ffdfbf" | "transparent"
  >("b6e3f4");
  const [avatarClothing, setAvatarClothing] = useState<string>("blazerAndShirt");
  const [avatarAccessories, setAvatarAccessories] = useState<string>("none");
  const [avatarGender, setAvatarGender] = useState<"masculine" | "feminine">(
    "masculine",
  );
  const [avatarFacialHair, setAvatarFacialHair] = useState<string>("none");

  // For photo upload as alternative
  const [uploadedPhotoURL, setUploadedPhotoURL] = useState<string | null>(null);
  const [avatarMode, setAvatarMode] = useState<"studio" | "photo">("studio");

  // Sync if firebaseUser loads late
  useEffect(() => {
    if (firebaseUser?.displayName && !name) {
      setName(firebaseUser.displayName);
    }
  }, [firebaseUser]);

  const generateCustomAvatarUrl = () => {
    const seedStr = encodeURIComponent(avatarSeed);
    return `https://api.dicebear.com/9.x/avataaars/svg?seed=${seedStr}&skinColor=${avatarSkinTone}&top=${avatarHair}&hairColor=${avatarHairColor}&clothing=${avatarClothing}${avatarAccessories !== "none" ? `&accessoriesProbability=100&accessories=${avatarAccessories}` : ""}${avatarFacialHair !== "none" ? `&facialHairProbability=100&facialHair=${avatarFacialHair}` : ""}&backgroundColor=${avatarBackgroundColor === "transparent" ? "transparent" : avatarBackgroundColor}`;
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !firebaseUser) return;
    setLoading(true);
    try {
      const fileRef = ref(storage, `avatars/${firebaseUser.uid}_${Date.now()}`);
      await uploadBytes(fileRef, file);
      const url = await getDownloadURL(fileRef);
      setUploadedPhotoURL(url);
      setAvatarMode("photo");
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleNameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalName = name.trim() || "Usuario";
    setAvatarSeed(finalName);
    setStep(1);
  };

  const handleFinish = async () => {
    setLoading(true);
    try {
      const finalName = name.trim() || "Usuario";
      let photoURL: string;

      if (avatarMode === "photo" && uploadedPhotoURL) {
        photoURL = uploadedPhotoURL;
      } else {
        photoURL = generateCustomAvatarUrl();
      }

      await updateUserProfile(finalName, photoURL);

      if (firebaseUser) {
        setFirebaseUser({ ...firebaseUser, displayName: finalName, photoURL });
      }
      onComplete();
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };



  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background-light/90 dark:bg-background-dark/90 backdrop-blur-md p-4 overflow-y-auto">
      <div className="glass-card w-full max-w-lg p-6 sm:p-8 rounded-3xl fade-in-up border-primary/20 shadow-[0_10px_40px_rgba(19,91,236,0.15)] flex flex-col items-center my-auto max-h-[95vh] overflow-y-auto hide-scrollbar">
        {/* Progress Dots */}
        <div className="flex items-center gap-2 mb-6">
          {[0, 1].map((i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all duration-500 ${step === i ? "w-8 bg-primary shadow-[0_0_10px_rgba(19,91,236,0.8)]" : "w-2 bg-slate-300 dark:bg-slate-700"}`}
            />
          ))}
        </div>

        {/* Header Icon */}
        <div className="bg-gradient-to-tr from-primary to-purple-400 aspect-square rounded-2xl size-14 flex items-center justify-center shadow-glow mb-5">
          <span className="material-symbols-outlined text-white text-[32px]">
            {step === 0 ? "waving_hand" : "palette"}
          </span>
        </div>

        {step === 0 ? (
          /* ========== STEP 1: NAME ========== */
          <>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white mb-2 text-center">
              {isEs ? "¡Bienvenido a FLOW!" : "Welcome to FLOW!"}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm text-center mb-6">
              {isEs
                ? "Construyamos tu perfil corporativo. ¿Cómo te gustaría que te llamemos?"
                : "Let's build your corporate profile. What should we call you?"}
            </p>

            <form
              onSubmit={handleNameSubmit}
              className="w-full flex flex-col gap-5"
            >
              <div className="flex flex-col gap-2">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider ml-1">
                  {isEs ? "Nombre para Mostrar" : "Display Name"}
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder={
                    isEs ? "P. ej., Alex Maldonado" : "e.g., Alex Maldonado"
                  }
                  className="w-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-3 text-slate-900 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/50 transition-all font-medium"
                />
              </div>

              <button
                type="submit"
                disabled={!name.trim()}
                className="w-full bg-primary hover:bg-primary/90 text-white font-bold py-3.5 px-4 rounded-xl shadow-lg shadow-primary/30 transition-all disabled:opacity-50 flex items-center justify-center gap-2 group"
              >
                {isEs ? "Siguiente: Crear Avatar" : "Next: Create Avatar"}
                <span className="material-symbols-outlined text-[20px] group-hover:translate-x-1 transition-transform">
                  arrow_forward
                </span>
              </button>
            </form>
          </>
        ) : (
          /* ========== STEP 2: AVATAR STUDIO ========== */
          <>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white mb-1 text-center">
              {isEs ? "Crea tu Identidad Visual" : "Create Your Visual Identity"}
            </h2>
            <p className="text-slate-500 dark:text-slate-400 text-xs text-center mb-5">
              {isEs
                ? "Personaliza tu avatar o sube una foto. Siempre podrás cambiarlo después."
                : "Customize your avatar or upload a photo. You can always change it later."}
            </p>

            {/* Mode Tabs */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-white/5 p-1 rounded-xl mb-5 w-full max-w-xs">
              <button
                onClick={() => setAvatarMode("studio")}
                className={`flex-1 text-xs font-bold py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${avatarMode === "studio" ? "bg-primary text-white shadow-md" : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"}`}
              >
                <span className="material-symbols-outlined text-[14px]">
                  smart_toy
                </span>
                {isEs ? "Avatar Studio" : "Avatar Studio"}
              </button>
              <button
                onClick={() => setAvatarMode("photo")}
                className={`flex-1 text-xs font-bold py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${avatarMode === "photo" ? "bg-primary text-white shadow-md" : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"}`}
              >
                <span className="material-symbols-outlined text-[14px]">
                  photo_camera
                </span>
                {isEs ? "Subir Foto" : "Upload Photo"}
              </button>
            </div>

            {avatarMode === "studio" ? (
              /* ---- STUDIO MODE ---- */
              <div className="w-full flex flex-col items-center gap-5">
                {/* Preview */}
                <div className="relative group">
                  <img
                    src={generateCustomAvatarUrl()}
                    alt="Avatar Preview"
                    className="w-32 h-32 rounded-3xl border-4 border-primary/30 shadow-xl shadow-primary/20 object-cover bg-slate-100 dark:bg-slate-800"
                  />
                  <button
                    onClick={() =>
                      setAvatarSeed(Math.random().toString(36).substring(7))
                    }
                    className="absolute -bottom-2 -right-2 bg-primary text-white w-8 h-8 rounded-full flex items-center justify-center shadow-lg hover:scale-110 transition-transform"
                    title={isEs ? "Aleatorizar" : "Randomize"}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      casino
                    </span>
                  </button>
                </div>

                {/* Controls Grid */}
                <div className="w-full grid grid-cols-2 gap-3">
                  {/* Gender */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      {isEs ? "Género" : "Gender"}
                    </label>
                    <select
                      value={avatarGender}
                      onChange={(e) => {
                        const g = e.target.value as any;
                        setAvatarGender(g);
                        setAvatarHair(
                          g === "masculine" ? "shortFlat" : "straight01",
                        );
                        if (g === "feminine") setAvatarFacialHair("none");
                      }}
                      className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-primary/50 appearance-none"
                    >
                      <option value="masculine" className="text-slate-900">
                        {isEs ? "Masculino" : "Masculine"}
                      </option>
                      <option value="feminine" className="text-slate-900">
                        {isEs ? "Femenino" : "Feminine"}
                      </option>
                    </select>
                  </div>

                  {/* Skin Tone */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      {isEs ? "Tono de Piel" : "Skin Tone"}
                    </label>
                    <select
                      value={avatarSkinTone}
                      onChange={(e) =>
                        setAvatarSkinTone(e.target.value as any)
                      }
                      className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-primary/50 appearance-none"
                    >
                      <option value="f8d25c" className="text-slate-900">
                        {isEs ? "Muy Claro" : "Very Light"}
                      </option>
                      <option value="edb98a" className="text-slate-900">
                        {isEs ? "Claro" : "Light"}
                      </option>
                      <option value="d08b5b" className="text-slate-900">
                        {isEs ? "Medio" : "Medium"}
                      </option>
                      <option value="ae5d29" className="text-slate-900">
                        {isEs ? "Oscuro" : "Dark"}
                      </option>
                      <option value="614335" className="text-slate-900">
                        {isEs ? "Muy Oscuro" : "Very Dark"}
                      </option>
                    </select>
                  </div>

                  {/* Hair Style */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      {isEs ? "Peinado" : "Hair Style"}
                    </label>
                    <select
                      value={avatarHair}
                      onChange={(e) => setAvatarHair(e.target.value)}
                      className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-primary/50 appearance-none"
                    >
                      {avatarGender === "masculine" ? (
                        <>
                          <option value="shortFlat" className="text-slate-900">
                            {isEs ? "Corto Plano" : "Short Flat"}
                          </option>
                          <option value="shortRound" className="text-slate-900">
                            {isEs ? "Corto Redondo" : "Short Round"}
                          </option>
                          <option value="shortWaved" className="text-slate-900">
                            {isEs ? "Corto Ondulado" : "Short Waved"}
                          </option>
                          <option value="dreads" className="text-slate-900">
                            {isEs ? "Rastas" : "Dreads"}
                          </option>
                          <option value="frizzle" className="text-slate-900">
                            {isEs ? "Corto Rizado" : "Short Curly"}
                          </option>
                          <option value="theCaesar" className="text-slate-900">
                            {isEs ? "Clásico" : "Classic"}
                          </option>
                        </>
                      ) : (
                        <>
                          <option value="straight01" className="text-slate-900">
                            {isEs ? "Largo Lacio" : "Long Straight"}
                          </option>
                          <option value="miaWallace" className="text-slate-900">
                            {isEs ? "Largo Lacio 2" : "Long Straight 2"}
                          </option>
                          <option value="bob" className="text-slate-900">
                            Bob
                          </option>
                          <option value="bun" className="text-slate-900">
                            {isEs ? "Moño" : "Bun"}
                          </option>
                          <option value="curly" className="text-slate-900">
                            {isEs ? "Rizado Largo" : "Long Curly"}
                          </option>
                          <option value="curvy" className="text-slate-900">
                            {isEs ? "Ondulado Largo" : "Long Wavy"}
                          </option>
                          <option value="frida" className="text-slate-900">
                            {isEs ? "Flores" : "Flowers"}
                          </option>
                        </>
                      )}
                    </select>
                  </div>

                  {/* Clothing */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      {isEs ? "Ropa" : "Clothing"}
                    </label>
                    <select
                      value={avatarClothing}
                      onChange={(e) => setAvatarClothing(e.target.value)}
                      className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-primary/50 appearance-none"
                    >
                      <option value="blazerAndShirt" className="text-slate-900">
                        {isEs ? "Traje y Camisa" : "Blazer & Shirt"}
                      </option>
                      <option value="blazerAndSweater" className="text-slate-900">
                        {isEs ? "Traje y Suéter" : "Blazer & Sweater"}
                      </option>
                      <option value="collarAndSweater" className="text-slate-900">
                        {isEs ? "Suéter c/ Cuello" : "Collar Sweater"}
                      </option>
                      <option value="shirtCrewNeck" className="text-slate-900">
                        {isEs ? "Cuello Redondo" : "Crew Neck"}
                      </option>
                      <option value="shirtVNeck" className="text-slate-900">
                        {isEs ? "Cuello V" : "V-Neck"}
                      </option>
                      <option value="hoodie" className="text-slate-900">
                        {isEs ? "Sudadera" : "Hoodie"}
                      </option>
                      <option value="overall" className="text-slate-900">
                        Overol
                      </option>
                    </select>
                  </div>

                  {/* Accessories */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      {isEs ? "Accesorios" : "Accessories"}
                    </label>
                    <select
                      value={avatarAccessories}
                      onChange={(e) => setAvatarAccessories(e.target.value)}
                      className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-primary/50 appearance-none"
                    >
                      <option value="none" className="text-slate-900">
                        {isEs ? "Ninguno" : "None"}
                      </option>
                      <option value="prescription01" className="text-slate-900">
                        {isEs ? "Gafas Cuadradas" : "Square Glasses"}
                      </option>
                      <option value="prescription02" className="text-slate-900">
                        {isEs ? "Gafas Redondas" : "Round Glasses"}
                      </option>
                      <option value="round" className="text-slate-900">
                        {isEs ? "Gafas Grandes" : "Big Glasses"}
                      </option>
                      <option value="sunglasses" className="text-slate-900">
                        {isEs ? "De Sol" : "Sunglasses"}
                      </option>
                      <option value="kurt" className="text-slate-900">
                        {isEs ? "De Sol 2" : "Sunglasses 2"}
                      </option>
                    </select>
                  </div>

                  {/* Background */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      {isEs ? "Fondo" : "Background"}
                    </label>
                    <select
                      value={avatarBackgroundColor}
                      onChange={(e) =>
                        setAvatarBackgroundColor(e.target.value as any)
                      }
                      className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-primary/50 appearance-none"
                    >
                      <option value="transparent" className="text-slate-900">
                        {isEs ? "Transparente" : "Transparent"}
                      </option>
                      <option value="b6e3f4" className="text-slate-900">
                        {isEs ? "Azul" : "Blue"}
                      </option>
                      <option value="c0aede" className="text-slate-900">
                        {isEs ? "Morado" : "Purple"}
                      </option>
                      <option value="d1d4f9" className="text-slate-900">
                        Lavanda
                      </option>
                      <option value="ffd5dc" className="text-slate-900">
                        {isEs ? "Rosado" : "Pink"}
                      </option>
                      <option value="ffdfbf" className="text-slate-900">
                        {isEs ? "Naranja" : "Orange"}
                      </option>
                    </select>
                  </div>

                  {/* Facial Hair (masculine only) */}
                  {avatarGender === "masculine" && (
                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                        {isEs ? "Vello Facial" : "Facial Hair"}
                      </label>
                      <select
                        value={avatarFacialHair}
                        onChange={(e) => setAvatarFacialHair(e.target.value)}
                        className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-primary/50 appearance-none"
                      >
                        <option value="none" className="text-slate-900">
                          {isEs ? "Ninguno" : "None"}
                        </option>
                        <option value="beardLight" className="text-slate-900">
                          {isEs ? "Barba Ligera" : "Light Beard"}
                        </option>
                        <option value="beardMedium" className="text-slate-900">
                          {isEs ? "Barba Media" : "Medium Beard"}
                        </option>
                        <option value="beardMajestic" className="text-slate-900">
                          {isEs ? "Barba Crecida" : "Full Beard"}
                        </option>
                        <option value="moustacheFancy" className="text-slate-900">
                          {isEs ? "Bigote Fino" : "Fancy Moustache"}
                        </option>
                        <option value="moustacheMagnum" className="text-slate-900">
                          {isEs ? "Bigote Grueso" : "Thick Moustache"}
                        </option>
                      </select>
                    </div>
                  )}

                  {/* Hair Color */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      {isEs ? "Color de Cabello" : "Hair Color"}
                    </label>
                    <div className="flex gap-2 items-center h-[34px]">
                      {[
                        { h: "2c1b18", bg: "bg-[#2c1b18]" },
                        { h: "a55728", bg: "bg-[#a55728]" },
                        { h: "b58143", bg: "bg-[#b58143]" },
                        { h: "d6b370", bg: "bg-[#d6b370]" },
                        { h: "e8e1e1", bg: "bg-[#e8e1e1]" },
                      ].map((c) => (
                        <button
                          key={c.h}
                          onClick={() => setAvatarHairColor(c.h as any)}
                          className={`w-5 h-5 rounded-full ${c.bg} transition-transform ${avatarHairColor === c.h ? "ring-2 ring-primary ring-offset-1 ring-offset-[#0f1115] scale-110" : "opacity-80 hover:opacity-100 hover:scale-110"}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* ---- PHOTO UPLOAD MODE ---- */
              <div className="w-full flex flex-col items-center gap-5">
                {/* Photo Preview */}
                <div className="relative">
                  {uploadedPhotoURL ? (
                    <img
                      src={uploadedPhotoURL}
                      alt="Your photo"
                      className="w-32 h-32 rounded-3xl border-4 border-primary/30 shadow-xl shadow-primary/20 object-cover"
                    />
                  ) : (
                    <div className="w-32 h-32 rounded-3xl border-4 border-dashed border-slate-300 dark:border-white/20 flex flex-col items-center justify-center bg-slate-50 dark:bg-white/5 gap-2">
                      <span className="material-symbols-outlined text-slate-300 dark:text-slate-600 text-[40px]">
                        add_a_photo
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {isEs ? "Sin foto" : "No photo"}
                      </span>
                    </div>
                  )}
                </div>

                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  ref={fileInputRef}
                  onChange={handlePhotoUpload}
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                  className="w-full max-w-xs bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200 transition-colors px-5 py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50 border border-slate-200 dark:border-white/10"
                >
                  {loading ? (
                    <span className="material-symbols-outlined animate-spin text-[18px]">
                      progress_activity
                    </span>
                  ) : (
                    <span className="material-symbols-outlined text-[18px]">
                      upload_file
                    </span>
                  )}
                  {uploadedPhotoURL
                    ? isEs
                      ? "Cambiar Foto"
                      : "Change Photo"
                    : isEs
                      ? "Seleccionar Foto"
                      : "Select Photo"}
                </button>

                <p className="text-[10px] text-slate-500 text-center">
                  {isEs
                    ? "Formatos admitidos: JPG, PNG, WebP. Tamaño máximo: 5 MB."
                    : "Supported formats: JPG, PNG, WebP. Max size: 5 MB."}
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-3 mt-5 w-full">
              <button
                onClick={() => setStep(0)}
                className="flex-1 bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 px-4 py-3 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">
                  arrow_back
                </span>
                {isEs ? "Atrás" : "Back"}
              </button>
              <button
                onClick={handleFinish}
                disabled={loading}
                className="flex-[2] bg-primary hover:bg-primary/90 text-white font-bold py-3 px-4 rounded-xl shadow-lg shadow-primary/30 transition-all disabled:opacity-50 flex items-center justify-center gap-2 group"
              >
                {loading ? (
                  <span className="material-symbols-outlined animate-spin text-[18px]">
                    progress_activity
                  </span>
                ) : (
                  <>
                    {isEs ? "Finalizar y Entrar" : "Finish & Enter"}
                    <span className="material-symbols-outlined text-[18px] group-hover:translate-x-1 transition-transform">
                      login
                    </span>
                  </>
                )}
              </button>
            </div>

            <p className="text-[10px] text-center text-slate-500 mt-2">
              {isEs
                ? "Podrás modificar todo desde tu Perfil después."
                : "You can change everything from your Profile later."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
