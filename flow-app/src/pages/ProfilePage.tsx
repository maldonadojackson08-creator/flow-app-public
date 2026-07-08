import { useState, useRef, useCallback } from "react";
import { useStore } from "../store/useStore";
import { updateUserProfile, deleteAccount, reauthWithGoogle } from "../services/authService";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage, auth } from "../firebase";
import {
  reauthenticateWithCredential,
  EmailAuthProvider,
} from "firebase/auth";

export function ProfilePage() {
  const { firebaseUser, setFirebaseUser, language, setCurrentSettingsPage } =
    useStore();
  const isEs = language === "es";

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(firebaseUser?.displayName || "");
  const [editPhotoURL, setEditPhotoURL] = useState(
    firebaseUser?.photoURL || "",
  );
  const [loading, setLoading] = useState(false);
  const [_error, setError] = useState("");

  // Delete account flow state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [needsReauth, setNeedsReauth] = useState(false);
  const [reauthPassword, setReauthPassword] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Photo crop editor state
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [cropPosition, setCropPosition] = useState({ x: 0, y: 0 });
  const [cropZoom, setCropZoom] = useState(1);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const cropImgRef = useRef<HTMLImageElement>(null);

  // Helper: compute the img element's box position/size for the crop preview
  // The img uses object-fit: cover internally, so we only need box coords
  const getCropBox = (zoom: number, pos: { x: number; y: number }) => {
    const PREVIEW = 280;
    const size = PREVIEW * zoom;
    const left = (PREVIEW - size) / 2 + pos.x;
    const top = (PREVIEW - size) / 2 + pos.y;
    return { size, left, top };
  };


  // Customizer state
  const [isCustomizing, setIsCustomizing] = useState(false);

  // DiceBear Adventurer Options
  const [avatarSeed, setAvatarSeed] = useState(
    firebaseUser?.displayName || "Avatar",
  );
  const [avatarSkinTone, setAvatarSkinTone] = useState<
    "edb98a" | "d08b5b" | "ae5d29" | "614335" | "f8d25c"
  >("edb98a");
  const [avatarHair, setAvatarHair] = useState<
    | "shortFlat"
    | "shortRound"
    | "shortWaved"
    | "bob"
    | "bun"
    | "dreads"
    | "straight01"
    | "miaWallace"
  >("shortFlat");
  const [avatarHairColor, setAvatarHairColor] = useState<
    "2c1b18" | "a55728" | "b58143" | "d6b370" | "e8e1e1"
  >("2c1b18");
  const [avatarBackgroundColor, setAvatarBackgroundColor] = useState<
    "b6e3f4" | "c0aede" | "d1d4f9" | "ffd5dc" | "ffdfbf" | "transparent"
  >("b6e3f4");
  const [avatarClothing, setAvatarClothing] = useState<
    | "blazerAndShirt"
    | "blazerAndSweater"
    | "collarAndSweater"
    | "shirtCrewNeck"
    | "shirtVNeck"
    | "hoodie"
    | "overall"
  >("blazerAndShirt");
  const [avatarAccessories, setAvatarAccessories] = useState<
    | "none"
    | "kurt"
    | "prescription01"
    | "prescription02"
    | "round"
    | "sunglasses"
  >("none");
  const [avatarGender, setAvatarGender] = useState<"masculine" | "feminine">(
    "masculine",
  );
  const [avatarFacialHair, setAvatarFacialHair] = useState<
    | "none"
    | "beardLight"
    | "beardMedium"
    | "beardMajestic"
    | "moustacheFancy"
    | "moustacheMagnum"
  >("none");

  const generateCustomAvatarUrl = () => {
    const seedStr = encodeURIComponent(avatarSeed);
    return `https://api.dicebear.com/9.x/avataaars/svg?seed=${seedStr}&skinColor=${avatarSkinTone}&top=${avatarHair}&hairColor=${avatarHairColor}&clothing=${avatarClothing}${avatarAccessories !== "none" ? `&accessoriesProbability=100&accessories=${avatarAccessories}` : ""}${avatarFacialHair !== "none" ? `&facialHairProbability=100&facialHair=${avatarFacialHair}` : ""}&backgroundColor=${avatarBackgroundColor === "transparent" ? "transparent" : avatarBackgroundColor}`;
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCropImageSrc(reader.result as string);
      setCropPosition({ x: 0, y: 0 });
      setCropZoom(1);
      setShowCropModal(true);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleCropConfirm = useCallback(async () => {
    if (!cropImageSrc || !firebaseUser) return;
    setLoading(true);
    setError("");
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.crossOrigin = "anonymous";
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = cropImageSrc;
      });

      const PREVIEW = 280;
      const outSize = 400;
      const { size, left, top } = getCropBox(cropZoom, cropPosition);

      // --- Step 1: Draw at preview resolution (280x280) ---
      // This mirrors EXACTLY what the CSS preview shows:
      // An img element of size×size at (left, top) with object-fit: cover
      const imgW = img.naturalWidth;
      const imgH = img.naturalHeight;

      // Compute object-fit: cover manually for the canvas
      const coverScale = Math.max(size / imgW, size / imgH);
      const renderedW = imgW * coverScale;
      const renderedH = imgH * coverScale;
      // object-fit: cover centers content inside the box
      const contentX = left + (size - renderedW) / 2;
      const contentY = top + (size - renderedH) / 2;

      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = PREVIEW;
      tempCanvas.height = PREVIEW;
      const tc = tempCanvas.getContext("2d")!;
      // Draw full image at the calculated CSS position
      // Canvas naturally clips to 280x280, just like CSS overflow:hidden
      tc.drawImage(img, contentX, contentY, renderedW, renderedH);

      // --- Step 2: Scale to 400x400 with circular clip ---
      const canvas = document.createElement("canvas");
      canvas.width = outSize;
      canvas.height = outSize;
      const ctx = canvas.getContext("2d")!;
      ctx.beginPath();
      ctx.arc(outSize / 2, outSize / 2, outSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(tempCanvas, 0, 0, PREVIEW, PREVIEW, 0, 0, outSize, outSize);

      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((b) => b ? resolve(b) : reject(new Error("Canvas toBlob failed")), "image/jpeg", 0.85)
      );

      const fileRef = ref(storage, `users/${firebaseUser.uid}/avatar_${Date.now()}.jpg`);
      await uploadBytes(fileRef, blob);
      const url = await getDownloadURL(fileRef);
      setEditPhotoURL(url);
      setShowCropModal(false);
      setCropImageSrc(null);
    } catch (err: any) {
      console.error("Crop upload error:", err);
      setError(isEs ? "Error al subir la imagen" : "Error uploading image");
    } finally {
      setLoading(false);
    }
  }, [cropImageSrc, cropZoom, cropPosition, firebaseUser, isEs]);

  const handleCropPointerDown = (e: React.PointerEvent) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - cropPosition.x, y: e.clientY - cropPosition.y });
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleCropPointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    const maxOffset = 140 * (cropZoom - 1) + 60;
    const nx = Math.max(-maxOffset, Math.min(maxOffset, e.clientX - dragStart.x));
    const ny = Math.max(-maxOffset, Math.min(maxOffset, e.clientY - dragStart.y));
    setCropPosition({ x: nx, y: ny });
  };

  const handleCropPointerUp = () => {
    setIsDragging(false);
  };

  const handleSaveProfile = async () => {
    setLoading(true);
    setError("");
    try {
      await updateUserProfile(editName, editPhotoURL);
      if (firebaseUser) {
        setFirebaseUser({
          ...firebaseUser,
          displayName: editName,
          photoURL: editPhotoURL,
        });
      }
      setIsEditing(false);
    } catch (err: any) {
      setError(
        isEs ? "Error al actualizar el perfil" : "Error updating profile",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteLoading(true);
    setDeleteError("");
    try {
      await deleteAccount();
      // User will be automatically signed out and observer handles redirection
    } catch (err: any) {
      if (err?.code === "auth/requires-recent-login") {
        setNeedsReauth(true);
        setDeleteError(
          isEs
            ? "Por seguridad, necesitas re-autenticarte antes de eliminar tu cuenta."
            : "For security, you need to re-authenticate before deleting your account.",
        );
      } else {
        setDeleteError(
          isEs ? "Error al eliminar la cuenta" : "Error deleting account",
        );
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleReauthAndDelete = async () => {
    if (!auth.currentUser) return;
    setDeleteLoading(true);
    setDeleteError("");
    try {
      // Try email/password reauth first
      const providers = auth.currentUser.providerData.map((p) => p.providerId);
      if (providers.includes("password") && reauthPassword) {
        const credential = EmailAuthProvider.credential(
          auth.currentUser.email || "",
          reauthPassword,
        );
        await reauthenticateWithCredential(auth.currentUser, credential);
      } else {
        // Google reauth — uses popup (desktop) or redirect (mobile/PWA) automatically
        await reauthWithGoogle();
      }
      // Now retry delete — auth is fresh (for email/password flow)
      await deleteAccount();
    } catch (err: any) {
      if (err?.code === "auth/wrong-password" || err?.code === "auth/invalid-credential") {
        setDeleteError(
          isEs ? "Contraseña incorrecta." : "Incorrect password.",
        );
      } else if (err?.code === "auth/popup-closed-by-user") {
        setDeleteError(
          isEs ? "Autenticación cancelada." : "Authentication cancelled.",
        );
      } else {
        setDeleteError(
          isEs ? "Error al eliminar la cuenta." : "Error deleting account.",
        );
      }
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8 fade-in-up max-w-2xl mx-auto w-full">
      <header className="flex items-center gap-4">
        <button
          onClick={() => setCurrentSettingsPage(null)}
          className="text-slate-400 hover:text-white transition-colors p-2 rounded-full hover:bg-white/10"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
          {isEs ? "Perfil" : "Profile"}
        </h1>
      </header>

      {/* Avatar + Name */}
      <div className="glass-card rounded-3xl p-8 flex flex-col items-center gap-6 relative">
        {isEditing ? (
          editPhotoURL ? (
            <img
              src={editPhotoURL}
              alt="Profile"
              className="w-28 h-28 rounded-full object-cover border-4 border-primary/30 shadow-lg shadow-primary/20"
            />
          ) : (
            <div className="w-28 h-28 rounded-full bg-primary/20 border-4 border-primary/30 flex items-center justify-center shadow-lg shadow-primary/20">
              <span className="text-primary font-bold text-4xl">
                {(editName || firebaseUser?.email || "U")[0].toUpperCase()}
              </span>
            </div>
          )
        ) : firebaseUser?.photoURL ? (
          <img
            src={firebaseUser.photoURL}
            alt="Profile"
            className="w-28 h-28 rounded-full object-cover border-4 border-primary/30 shadow-lg shadow-primary/20"
          />
        ) : (
          <div className="w-28 h-28 rounded-full bg-primary/20 border-4 border-primary/30 flex items-center justify-center shadow-lg shadow-primary/20">
            <span className="text-primary font-bold text-4xl">
              {(firebaseUser?.displayName ||
                firebaseUser?.email ||
                "U")[0].toUpperCase()}
            </span>
          </div>
        )}

        <div className="text-center w-full max-w-sm">
          {isEditing ? (
            <div className="flex flex-col items-center gap-3">
              <div className="w-full flex flex-col gap-1 text-left">
                <label className="text-xs text-slate-400 ml-1">
                  {isEs ? "Nombre de cuenta" : "Account name"}
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder={isEs ? "Tu nombre..." : "Your name..."}
                  className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2 text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 w-full"
                />
              </div>
              <div className="w-full flex flex-col gap-1 text-left">
                <label className="text-xs text-slate-400 ml-1">
                  {isEs ? "URL de la foto de perfil" : "Profile photo URL"}
                </label>
                <input
                  type="text"
                  value={editPhotoURL}
                  onChange={(e) => setEditPhotoURL(e.target.value)}
                  placeholder="https://..."
                  className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2 text-sm text-slate-300 outline-none focus:border-primary/50 w-full"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2 mt-2 w-full justify-center">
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
                  className="bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 transition-colors px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 flex-1 justify-center whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    upload_file
                  </span>
                  {isEs ? "Subir Foto" : "Upload Photo"}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const randomSeed = Math.random().toString(36).substring(7);
                    setEditPhotoURL(
                      `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent((editName || "User") + randomSeed)}&clothing=blazerAndShirt,blazerAndSweater`,
                    );
                  }}
                  className="bg-primary/10 text-primary hover:bg-primary/20 transition-colors px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 flex-1 justify-center whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    smart_toy
                  </span>
                  {isEs ? "Auto-generar avatar" : "Auto-generate avatar"}
                </button>
              </div>

              <div className="flex items-center gap-3 mt-3 w-full justify-center">
                <button
                  onClick={() => {
                    setIsEditing(false);
                    setEditName(firebaseUser?.displayName || "");
                    setEditPhotoURL(firebaseUser?.photoURL || "");
                    setError("");
                  }}
                  className="bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 px-5 py-2 rounded-xl text-sm font-semibold transition-colors flex-1"
                >
                  {isEs ? "Cancelar" : "Cancel"}
                </button>
                <button
                  onClick={handleSaveProfile}
                  disabled={loading}
                  className="bg-primary hover:bg-primary/90 text-white px-5 py-2 rounded-xl text-sm font-bold transition-colors disabled:opacity-50 flex-1 shadow-lg shadow-primary/20"
                >
                  {isEs ? "Guardar" : "Save"}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-2 justify-center group">
                <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                  {firebaseUser?.displayName ||
                    (isEs ? "Sin nombre" : "No name")}
                </h2>
                <button
                  onClick={() => {
                    setIsEditing(true);
                    setEditName(firebaseUser?.displayName || "");
                    setEditPhotoURL(firebaseUser?.photoURL || "");
                  }}
                  className="text-slate-500 hover:text-primary transition-colors mt-1 p-1"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    edit
                  </span>
                </button>
              </div>
              <p className="text-slate-400 text-sm mt-1">
                {firebaseUser?.email}
              </p>

              <button
                type="button"
                onClick={() => setIsCustomizing(true)}
                className="bg-primary/5 text-primary hover:bg-primary/10 transition-colors px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 mt-4 border border-primary/10"
              >
                <span className="material-symbols-outlined text-[14px]">
                  palette
                </span>
                {isEs
                  ? "Estudio de Avatar Personalizado"
                  : "Custom Avatar Studio"}
              </button>
            </div>
          )}
        </div>
        {!isCustomizing && (
          <span className="bg-primary/10 text-primary px-4 py-1.5 rounded-full text-xs font-bold border border-primary/20">
            PREMIUM
          </span>
        )}
      </div>

      {/* Avatar Customizer Modal/Section */}
      {isCustomizing && (
        <div className="glass-card rounded-3xl p-6 lg:p-8 flex flex-col gap-6 fade-in-up border-primary/20 shadow-[0_4px_30px_rgba(19,91,236,0.1)]">
          <div className="flex items-center justify-between pb-4 border-b border-white/5">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">
                smart_toy
              </span>
              {isEs ? "Estudio de Creación" : "Creation Studio"}
            </h3>
            <button
              onClick={() => setIsCustomizing(false)}
              className="text-slate-400 hover:text-white transition-colors p-1 rounded-full"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row gap-8">
            {/* Preview */}
            <div className="flex flex-col items-center gap-4 lg:w-1/3">
              <div className="relative group">
                <img
                  src={`https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(avatarSeed)}&skinColor=${avatarSkinTone}&top=${avatarHair}&hairColor=${avatarHairColor}&clothing=${avatarClothing}${avatarAccessories !== "none" ? `&accessoriesProbability=100&accessories=${avatarAccessories}` : ""}${avatarFacialHair !== "none" ? `&facialHairProbability=100&facialHair=${avatarFacialHair}` : ""}&backgroundColor=${avatarBackgroundColor === "transparent" ? "transparent" : avatarBackgroundColor}`}
                  alt="Avatar Preview"
                  className="w-40 h-40 rounded-3xl border-4 border-primary/30 shadow-xl shadow-primary/20 object-cover bg-slate-800"
                />
              </div>
              <button
                onClick={async () => {
                  setLoading(true);
                  try {
                    const url = generateCustomAvatarUrl();
                    await updateUserProfile(
                      firebaseUser?.displayName || "User",
                      url,
                    );
                    if (firebaseUser)
                      setFirebaseUser({ ...firebaseUser, photoURL: url });
                    setIsCustomizing(false);
                  } catch (e) {
                    setError(
                      isEs ? "Error guardando avatar" : "Error saving avatar",
                    );
                  } finally {
                    setLoading(false);
                  }
                }}
                disabled={loading}
                className="w-full bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-xl font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-primary/30"
              >
                <span className="material-symbols-outlined text-[18px]">
                  cloud_upload
                </span>
                {isEs ? "Guardar Cambios" : "Save Changes"}
              </button>
            </div>

            {/* Controls */}
            <div className="flex-1 flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-slate-400">
                  {isEs ? "Aspecto (Semilla)" : "Appearance (Seed)"}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={avatarSeed}
                    onChange={(e) => setAvatarSeed(e.target.value)}
                    className="flex-1 bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-4 py-2 text-sm text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50"
                  />
                  <button
                    onClick={() =>
                      setAvatarSeed(Math.random().toString(36).substring(7))
                    }
                    className="bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-600 dark:text-slate-300 px-3 rounded-xl transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      casino
                    </span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">
                    {isEs ? "Género" : "Gender"}
                  </label>
                  <select
                    value={avatarGender}
                    onChange={(e) => {
                      const newGender = e.target.value as any;
                      setAvatarGender(newGender);
                      setAvatarHair(
                        newGender === "masculine" ? "shortFlat" : "straight01",
                      );
                      if (newGender === "feminine") setAvatarFacialHair("none");
                    }}
                    className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 appearance-none"
                  >
                    <option
                      value="masculine"
                      className="text-slate-900 border-none"
                    >
                      {isEs ? "Masculino" : "Masculine"}
                    </option>
                    <option
                      value="feminine"
                      className="text-slate-900 border-none"
                    >
                      {isEs ? "Femenino" : "Feminine"}
                    </option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">
                    {isEs ? "Tono de Piel" : "Skin Tone"}
                  </label>
                  <select
                    value={avatarSkinTone}
                    onChange={(e) => setAvatarSkinTone(e.target.value as any)}
                    className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 appearance-none"
                  >
                    <option
                      value="f8d25c"
                      className="text-slate-900 border-none"
                    >
                      Muy Claro
                    </option>
                    <option
                      value="edb98a"
                      className="text-slate-900 border-none"
                    >
                      Claro
                    </option>
                    <option
                      value="d08b5b"
                      className="text-slate-900 border-none"
                    >
                      Medio
                    </option>
                    <option
                      value="ae5d29"
                      className="text-slate-900 border-none"
                    >
                      Oscuro 1
                    </option>
                    <option
                      value="614335"
                      className="text-slate-900 border-none"
                    >
                      Oscuro 2
                    </option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">
                    {isEs ? "Fondo" : "Background"}
                  </label>
                  <select
                    value={avatarBackgroundColor}
                    onChange={(e) =>
                      setAvatarBackgroundColor(e.target.value as any)
                    }
                    className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 appearance-none"
                  >
                    <option value="transparent" className="text-slate-900">
                      Transparente
                    </option>
                    <option value="b6e3f4" className="text-slate-900">
                      Azul
                    </option>
                    <option value="c0aede" className="text-slate-900">
                      Morado
                    </option>
                    <option value="d1d4f9" className="text-slate-900">
                      Lavanda
                    </option>
                    <option value="ffd5dc" className="text-slate-900">
                      Rosado
                    </option>
                    <option value="ffdfbf" className="text-slate-900">
                      Naranja
                    </option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">
                    {isEs ? "Ropa" : "Clothing"}
                  </label>
                  <select
                    value={avatarClothing}
                    onChange={(e) => setAvatarClothing(e.target.value as any)}
                    className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 appearance-none"
                  >
                    <option
                      value="blazerAndShirt"
                      className="text-slate-900 border-none"
                    >
                      Traje y Camisa
                    </option>
                    <option
                      value="blazerAndSweater"
                      className="text-slate-900 border-none"
                    >
                      Traje y Suéter
                    </option>
                    <option
                      value="collarAndSweater"
                      className="text-slate-900 border-none"
                    >
                      Suéter con Cuello
                    </option>
                    <option
                      value="shirtCrewNeck"
                      className="text-slate-900 border-none"
                    >
                      Camiseta Cuello Redondo
                    </option>
                    <option
                      value="shirtVNeck"
                      className="text-slate-900 border-none"
                    >
                      Camiseta Cuello V
                    </option>
                    <option
                      value="hoodie"
                      className="text-slate-900 border-none"
                    >
                      Sudadera
                    </option>
                    <option
                      value="overall"
                      className="text-slate-900 border-none"
                    >
                      Overol
                    </option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">
                    {isEs ? "Accesorios" : "Accessories"}
                  </label>
                  <select
                    value={avatarAccessories}
                    onChange={(e) =>
                      setAvatarAccessories(e.target.value as any)
                    }
                    className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 appearance-none"
                  >
                    <option value="none" className="text-slate-900 border-none">
                      Ninguno
                    </option>
                    <option
                      value="prescription01"
                      className="text-slate-900 border-none"
                    >
                      Gafas Cuadradas
                    </option>
                    <option
                      value="prescription02"
                      className="text-slate-900 border-none"
                    >
                      Gafas Redondas
                    </option>
                    <option
                      value="round"
                      className="text-slate-900 border-none"
                    >
                      Gafas Grandes
                    </option>
                    <option
                      value="sunglasses"
                      className="text-slate-900 border-none"
                    >
                      Gafas de Sol 1
                    </option>
                    <option value="kurt" className="text-slate-900 border-none">
                      Gafas de Sol 2
                    </option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">
                    {isEs ? "Peinado" : "Hair Style"}
                  </label>
                  <select
                    value={avatarHair}
                    onChange={(e) => setAvatarHair(e.target.value as any)}
                    className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 appearance-none"
                  >
                    {avatarGender === "masculine" ? (
                      <>
                        <option value="shortFlat" className="text-slate-900">
                          Corto Plano
                        </option>
                        <option value="shortRound" className="text-slate-900">
                          Corto Redondo
                        </option>
                        <option value="shortWaved" className="text-slate-900">
                          Corto Ondulado
                        </option>
                        <option value="dreads" className="text-slate-900">
                          Rastas
                        </option>
                        <option value="frizzle" className="text-slate-900">
                          Corto Rizado
                        </option>
                        <option value="theCaesar" className="text-slate-900">
                          Clásico Peinado
                        </option>
                      </>
                    ) : (
                      <>
                        <option value="straight01" className="text-slate-900">
                          Largo Lacio 1
                        </option>
                        <option value="miaWallace" className="text-slate-900">
                          Largo Lacio 2
                        </option>
                        <option value="bob" className="text-slate-900">
                          Estilo Bob
                        </option>
                        <option value="bun" className="text-slate-900">
                          Moño
                        </option>
                        <option value="curly" className="text-slate-900">
                          Rizado Largo
                        </option>
                        <option value="curvy" className="text-slate-900">
                          Ondulado Largo
                        </option>
                        <option value="frida" className="text-slate-900">
                          Flores
                        </option>
                      </>
                    )}
                  </select>
                </div>

                {avatarGender === "masculine" && (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-semibold text-slate-400">
                      {isEs ? "Vello Facial" : "Facial Hair"}
                    </label>
                    <select
                      value={avatarFacialHair}
                      onChange={(e) =>
                        setAvatarFacialHair(e.target.value as any)
                      }
                      className="bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:bg-white dark:focus:bg-white/5 focus:border-primary/50 appearance-none"
                    >
                      <option
                        value="none"
                        className="text-slate-900 border-none"
                      >
                        Ninguno
                      </option>
                      <option
                        value="beardLight"
                        className="text-slate-900 border-none"
                      >
                        Barba Ligera
                      </option>
                      <option
                        value="beardMedium"
                        className="text-slate-900 border-none"
                      >
                        Barba Media
                      </option>
                      <option
                        value="beardMajestic"
                        className="text-slate-900 border-none"
                      >
                        Barba Crecida
                      </option>
                      <option
                        value="moustacheFancy"
                        className="text-slate-900 border-none"
                      >
                        Bigote Fino
                      </option>
                      <option
                        value="moustacheMagnum"
                        className="text-slate-900 border-none"
                      >
                        Bigote Grueso
                      </option>
                    </select>
                  </div>
                )}

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-slate-400">
                    {isEs ? "Color de Cabello" : "Hair Color"}
                  </label>
                  <div className="flex gap-2 items-center h-[38px]">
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
                        className={`w-6 h-6 rounded-full ${c.bg} transition-transform ${avatarHairColor === c.h ? "ring-2 ring-primary ring-offset-2 ring-offset-[#0f1115] scale-110" : "opacity-80 hover:opacity-100 hover:scale-110"}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Account Info */}
      <div className="glass-card rounded-3xl p-6 flex flex-col gap-4">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          {isEs ? "Información de la Cuenta" : "Account Information"}
        </h3>

        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-400 text-[20px]">
              mail
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-300">
              {isEs ? "Correo" : "Email"}
            </span>
          </div>
          <span className="text-sm text-slate-900 dark:text-white font-medium">
            {firebaseUser?.email}
          </span>
        </div>

        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-400 text-[20px]">
              badge
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-300">
              {isEs ? "Nombre" : "Name"}
            </span>
          </div>
          <span className="text-sm text-slate-900 dark:text-white font-medium">
            {firebaseUser?.displayName || "—"}
          </span>
        </div>

        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-400 text-[20px]">
              fingerprint
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-300">UID</span>
          </div>
          <span className="text-xs text-slate-500 font-mono max-w-[200px] truncate">
            {firebaseUser?.uid}
          </span>
        </div>

        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-400 text-[20px]">
              login
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-300">
              {isEs ? "Proveedor" : "Provider"}
            </span>
          </div>
          <span className="text-sm text-slate-900 dark:text-white font-medium">
            {auth.currentUser?.providerData.map(p => p.providerId === "google.com" ? "Google" : p.providerId === "password" ? "Email" : p.providerId).join(", ") || "Firebase"}
          </span>
        </div>

        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-400 text-[20px]">
              calendar_today
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-300">
              {isEs ? "Miembro desde" : "Member since"}
            </span>
          </div>
          <span className="text-sm text-slate-900 dark:text-white font-medium">
            {auth.currentUser?.metadata.creationTime
              ? new Date(auth.currentUser.metadata.creationTime).toLocaleDateString(
                isEs ? "es-MX" : "en-US",
                { year: "numeric", month: "long", day: "numeric" }
              )
              : "—"}
          </span>
        </div>

        <div className="flex items-center justify-between py-3 border-b border-slate-200 dark:border-white/5">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-400 text-[20px]">
              schedule
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-300">
              {isEs ? "Último acceso" : "Last sign-in"}
            </span>
          </div>
          <span className="text-sm text-slate-900 dark:text-white font-medium">
            {auth.currentUser?.metadata.lastSignInTime
              ? new Date(auth.currentUser.metadata.lastSignInTime).toLocaleDateString(
                isEs ? "es-MX" : "en-US",
                { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }
              )
              : "—"}
          </span>
        </div>

        <div className="flex items-center justify-between py-3">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-slate-400 text-[20px]">
              verified
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-300">
              {isEs ? "Email verificado" : "Email verified"}
            </span>
          </div>
          <span className={`text-sm font-medium flex items-center gap-1.5 ${auth.currentUser?.emailVerified ? "text-emerald-500" : "text-amber-500"}`}>
            <span className={`w-2 h-2 rounded-full ${auth.currentUser?.emailVerified ? "bg-emerald-500" : "bg-amber-500"}`}></span>
            {auth.currentUser?.emailVerified
              ? (isEs ? "Verificado" : "Verified")
              : (isEs ? "No verificado" : "Not verified")}
          </span>
        </div>
      </div>

      {/* Usage Stats */}
      <div className="glass-card rounded-3xl p-6 flex flex-col gap-4">
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
          {isEs ? "Estadísticas de Uso" : "Usage Stats"}
        </h3>

        {(() => {
          const allTasks = useStore.getState().tasks;
          const myTasks = allTasks.filter(t => t.ownerId === firebaseUser?.uid);
          const completedTasks = myTasks.filter(t => t.completed);
          const myTeams = useStore.getState().teams;
          const completionRate = myTasks.length > 0
            ? Math.round((completedTasks.length / myTasks.length) * 100)
            : 0;

          return (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-primary/5 dark:bg-primary/10 rounded-2xl p-4 flex flex-col items-center gap-1 border border-primary/10 dark:border-primary/20">
                <span className="text-2xl font-bold text-primary">{myTasks.length}</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wider">
                  {isEs ? "Tareas" : "Tasks"}
                </span>
              </div>
              <div className="bg-emerald-500/5 dark:bg-emerald-500/10 rounded-2xl p-4 flex flex-col items-center gap-1 border border-emerald-500/10 dark:border-emerald-500/20">
                <span className="text-2xl font-bold text-emerald-500">{completedTasks.length}</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wider">
                  {isEs ? "Completadas" : "Completed"}
                </span>
              </div>
              <div className="bg-cyan-500/5 dark:bg-cyan-500/10 rounded-2xl p-4 flex flex-col items-center gap-1 border border-cyan-500/10 dark:border-cyan-500/20">
                <span className="text-2xl font-bold text-cyan-500">{myTeams.length}</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wider">
                  {isEs ? "Equipos" : "Teams"}
                </span>
              </div>
              <div className="bg-amber-500/5 dark:bg-amber-500/10 rounded-2xl p-4 flex flex-col items-center gap-1 border border-amber-500/10 dark:border-amber-500/20">
                <span className="text-2xl font-bold text-amber-500">{completionRate}%</span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-semibold tracking-wider">
                  {isEs ? "Tasa" : "Rate"}
                </span>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Photo Crop Modal */}
      {showCropModal && cropImageSrc && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 fade-in-up">
          <div className="glass-card w-full max-w-sm p-5 rounded-3xl flex flex-col items-center gap-4">
            <div className="flex items-center justify-between w-full">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">crop</span>
                {isEs ? "Ajustar Foto" : "Adjust Photo"}
              </h3>
              <button
                onClick={() => { setShowCropModal(false); setCropImageSrc(null); }}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors p-1 rounded-full"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 text-center -mt-2">
              {isEs ? "Arrastra para mover y usa el slider para acercar" : "Drag to move and use the slider to zoom"}
            </p>

            {/* Crop area */}
            <div
              className="relative w-[280px] h-[280px] rounded-full overflow-hidden bg-slate-900 border-4 border-primary/30 shadow-xl shadow-primary/20 cursor-grab active:cursor-grabbing touch-none select-none"
              onPointerDown={handleCropPointerDown}
              onPointerMove={handleCropPointerMove}
              onPointerUp={handleCropPointerUp}
              onPointerCancel={handleCropPointerUp}
            >
              {(() => {
                const { size, left, top } = getCropBox(cropZoom, cropPosition);
                return (
                  <img
                    ref={cropImgRef}
                    src={cropImageSrc}
                    alt="Crop preview"
                    draggable={false}
                    className="absolute select-none pointer-events-none"
                    style={{
                      width: `${size}px`,
                      height: `${size}px`,
                      maxWidth: 'none',
                      objectFit: 'cover' as const,
                      left: `${left}px`,
                      top: `${top}px`,
                    }}
                  />
                );
              })()}
              {/* Grid overlay */}
              <div className="absolute inset-0 pointer-events-none" style={{ background: 'linear-gradient(rgba(255,255,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.05) 1px, transparent 1px)', backgroundSize: '33.33% 33.33%' }} />
            </div>

            {/* Zoom slider */}
            <div className="w-full flex items-center gap-3 px-2">
              <span className="material-symbols-outlined text-slate-400 text-[18px]">photo_size_select_small</span>
              <input
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={cropZoom}
                onChange={(e) => setCropZoom(parseFloat(e.target.value))}
                className="flex-1 accent-primary h-1.5"
              />
              <span className="material-symbols-outlined text-slate-400 text-[18px]">photo_size_select_large</span>
            </div>

            <div className="flex items-center gap-3 w-full">
              <button
                onClick={() => { setShowCropModal(false); setCropImageSrc(null); }}
                className="flex-1 bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 px-4 py-3 rounded-xl text-sm font-semibold transition-colors"
              >
                {isEs ? "Cancelar" : "Cancel"}
              </button>
              <button
                onClick={handleCropConfirm}
                disabled={loading}
                className="flex-1 bg-primary hover:bg-primary/90 text-white px-4 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
              >
                {loading ? (
                  <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[16px]">check</span>
                    {isEs ? "Confirmar" : "Confirm"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Privacy and Data */}
      <div className="glass-card rounded-3xl p-6 flex flex-col gap-4 border-emerald-500/10 shadow-[0_4px_30px_rgba(16,185,129,0.05)]">
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-emerald-500/10 w-10 h-10 rounded-xl flex items-center justify-center">
            <span className="material-symbols-outlined text-emerald-500 text-[22px]">policy</span>
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {isEs ? "Privacidad y Datos (GDPR)" : "Privacy and Data (GDPR)"}
          </h3>
        </div>

        <div className="flex items-center justify-between py-3 border-t border-slate-200 dark:border-white/5">
          <div className="flex flex-col max-w-[70%]">
            <span className="text-sm text-slate-900 dark:text-white font-medium">
              {isEs ? "Exportar mis datos" : "Export my data"}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isEs
                ? "Descarga una copia completa de toda tu información (tareas, equipos, perfil) en formato JSON, para llevarla a otro servicio o consultarla."
                : "Download a full copy of all your info (tasks, teams, profile) in JSON format, to take it to another service or review it."}
            </span>
          </div>
          <button
            onClick={() => {
              const state = useStore.getState();
              const exportData = {
                profile: state.firebaseUser,
                tasks: state.tasks,
                teams: state.teams,
                exportDate: new Date().toISOString()
              };
              const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData, null, 2));
              const downloadAnchorNode = document.createElement('a');
              downloadAnchorNode.setAttribute("href", dataStr);
              downloadAnchorNode.setAttribute("download", `flow_data_export_${new Date().toISOString().split('T')[0]}.json`);
              document.body.appendChild(downloadAnchorNode);
              downloadAnchorNode.click();
              downloadAnchorNode.remove();
            }}
            className="text-xs text-primary bg-primary/10 px-4 py-2 flex-shrink-0 rounded-full border border-primary/20 hover:bg-primary/20 transition-colors font-semibold flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[14px]">download</span>
            {isEs ? "Descargar" : "Download"}
          </button>
        </div>
      </div>

      {/* Delete Account */}
      <div className="glass-card rounded-3xl p-6 flex flex-col items-center gap-4 border-rose-500/20 shadow-[0_4px_30px_rgba(225,29,72,0.05)] text-center pb-8">
        <span className="material-symbols-outlined text-rose-500 text-[32px] mb-[-8px]">
          warning
        </span>
        <h3 className="text-rose-500 font-bold text-lg">
          {isEs ? "Zona de Peligro" : "Danger Zone"}
        </h3>
        <p className="text-slate-400 text-sm text-center max-w-md">
          {isEs
            ? "Esta acción eliminará de forma permanente tu cuenta, tareas, equipos, notificaciones y todos tus datos asociados. No se puede deshacer."
            : "This will permanently delete your account, tasks, teams, notifications, and all associated data. It cannot be undone."}
        </p>
        <button
          onClick={() => {
            setShowDeleteModal(true);
            setDeleteConfirmText("");
            setDeleteError("");
            setNeedsReauth(false);
            setReauthPassword("");
          }}
          disabled={loading || isEditing}
          className="mt-3 bg-rose-500/10 hover:bg-rose-500 text-rose-500 hover:text-white px-6 py-3 rounded-xl font-bold transition-all disabled:opacity-50 flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-[18px]">
            delete_forever
          </span>
          {isEs
            ? "Eliminar cuenta definitivamente"
            : "Permanently delete account"}
        </button>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 fade-in-up">
          <div className="glass-card w-full max-w-md p-6 rounded-3xl border-rose-500/30 shadow-[0_10px_40px_rgba(225,29,72,0.2)] flex flex-col items-center gap-4">
            <div className="bg-rose-500/10 w-14 h-14 rounded-2xl flex items-center justify-center">
              <span className="material-symbols-outlined text-rose-500 text-[32px]">
                skull
              </span>
            </div>

            <h3 className="text-xl font-bold text-slate-900 dark:text-white text-center">
              {isEs ? "¿Eliminar cuenta permanentemente?" : "Permanently delete account?"}
            </h3>

            <div className="text-sm text-slate-600 dark:text-slate-400 text-center space-y-2">
              <p>
                {isEs
                  ? "Se eliminarán permanentemente:"
                  : "The following will be permanently deleted:"}
              </p>
              <div className="flex flex-wrap gap-2 justify-center text-xs">
                {[
                  { icon: "task_alt", label: isEs ? "Tareas" : "Tasks" },
                  { icon: "groups", label: isEs ? "Equipos" : "Teams" },
                  { icon: "notifications", label: isEs ? "Notificaciones" : "Notifications" },
                  { icon: "person", label: isEs ? "Perfil" : "Profile" },
                ].map((item) => (
                  <span
                    key={item.icon}
                    className="bg-rose-500/15 text-rose-600 dark:text-rose-400 px-2.5 py-1 rounded-lg flex items-center gap-1 font-medium border border-rose-500/20"
                  >
                    <span className="material-symbols-outlined text-[12px]">{item.icon}</span>
                    {item.label}
                  </span>
                ))}
              </div>
            </div>

            {deleteError && (
              <p className="text-rose-600 dark:text-rose-400 text-sm text-center bg-rose-500/10 p-3 rounded-xl w-full">
                {deleteError}
              </p>
            )}

            {!needsReauth ? (
              /* Step 1: Type confirmation word */
              <>
                <div className="w-full flex flex-col gap-1">
                  <label className="text-xs text-slate-600 dark:text-slate-400 ml-1 font-semibold">
                    {isEs
                      ? 'Escribe "ELIMINAR" para confirmar'
                      : 'Type "DELETE" to confirm'}
                  </label>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder={isEs ? "ELIMINAR" : "DELETE"}
                    className="w-full bg-slate-100 dark:bg-white/5 border border-rose-500/30 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-500/50 text-center font-mono font-bold tracking-widest text-lg"
                    autoFocus
                  />
                </div>

                <div className="flex items-center gap-3 w-full">
                  <button
                    onClick={() => setShowDeleteModal(false)}
                    className="flex-1 bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 px-4 py-3 rounded-xl text-sm font-semibold transition-colors"
                  >
                    {isEs ? "Cancelar" : "Cancel"}
                  </button>
                  <button
                    onClick={handleDeleteAccount}
                    disabled={
                      deleteLoading ||
                      (isEs
                        ? deleteConfirmText.trim().toUpperCase() !== "ELIMINAR"
                        : deleteConfirmText.trim().toUpperCase() !== "DELETE")
                    }
                    className="flex-1 bg-rose-500 hover:bg-rose-600 text-white px-4 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {deleteLoading ? (
                      <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[16px]">delete_forever</span>
                        {isEs ? "Eliminar" : "Delete"}
                      </>
                    )}
                  </button>
                </div>
              </>
            ) : (
              /* Step 2: Re-authentication required */
              <>
                <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-500/10 p-3 rounded-xl w-full text-center font-medium">
                  {isEs
                    ? "🔒 Firebase requiere que confirmes tu identidad antes de esta operación."
                    : "🔒 Firebase requires you to confirm your identity before this operation."}
                </p>

                {auth.currentUser?.providerData.some((p) => p.providerId === "password") ? (
                  <div className="w-full flex flex-col gap-1">
                    <label className="text-xs text-slate-600 dark:text-slate-400 ml-1 font-semibold">
                      {isEs ? "Contraseña actual" : "Current password"}
                    </label>
                    <input
                      type="password"
                      value={reauthPassword}
                      onChange={(e) => setReauthPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-100 dark:bg-white/5 border border-amber-500/30 rounded-xl px-4 py-2.5 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-500/50"
                      autoFocus
                    />
                  </div>
                ) : (
                  <p className="text-xs text-slate-600 dark:text-slate-400 text-center">
                    {isEs
                      ? "Se abrirá Google para verificar tu identidad."
                      : "Google will open to verify your identity."}
                  </p>
                )}

                <div className="flex items-center gap-3 w-full">
                  <button
                    onClick={() => setShowDeleteModal(false)}
                    className="flex-1 bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10 px-4 py-3 rounded-xl text-sm font-semibold transition-colors"
                  >
                    {isEs ? "Cancelar" : "Cancel"}
                  </button>
                  <button
                    onClick={handleReauthAndDelete}
                    disabled={
                      deleteLoading ||
                      (auth.currentUser?.providerData.some((p) => p.providerId === "password") && !reauthPassword)
                    }
                    className="flex-1 bg-rose-500 hover:bg-rose-600 text-white px-4 py-3 rounded-xl text-sm font-bold transition-all disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  >
                    {deleteLoading ? (
                      <span className="material-symbols-outlined animate-spin text-[18px]">progress_activity</span>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-[16px]">lock_open</span>
                        {isEs ? "Confirmar y Eliminar" : "Confirm & Delete"}
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
