# Entorno Android — Pasos para el Usuario (Windows 11)

Tu máquina actualmente tiene **Java 8** y **sin Android Studio**.
Capacitor/Gradle necesita **JDK 17** y **Android Studio** para compilar.

---

## Paso 1: Instalar JDK 17 (Temurin)

1. Ve a: https://adoptium.net/temurin/releases/?version=17
2. Selecciona: **Windows** | **x64** | **JDK** | **.msi**
3. Descarga e instala. Durante el instalador:
   - ✅ "Set JAVA_HOME Variable"
   - ✅ "Add to PATH"
4. Reinicia la terminal y verifica:
   ```
   java -version
   ```
   Debe decir: `openjdk 17.x.x`

---

## Paso 2: Instalar Android Studio

1. Ve a: https://developer.android.com/studio
2. Descarga e instala la versión más reciente (Hedgehog 2023.1.1+)
3. Durante el setup wizard, instala:
   - ✅ Android SDK (API 34 y 35)
   - ✅ Android SDK Build-Tools 34
   - ✅ Android Emulator
   - ✅ Android SDK Platform-Tools
   - ✅ Google Play Services (para emulador)

---

## Paso 3: Variables de entorno

Después de instalar Android Studio, agrega esto a tus variables de entorno del sistema:

```
ANDROID_HOME = C:\Users\cloud\AppData\Local\Android\Sdk
```

Y al PATH:
```
%ANDROID_HOME%\platform-tools
%ANDROID_HOME%\emulator
```

Para verificar, abre una terminal nueva:
```
adb version
```
Debe mostrar algo como: `Android Debug Bridge version 1.0.41`

---

## Paso 4: Crear AVD (emulador Android)

1. En Android Studio → Device Manager (ícono de teléfono en la barra lateral)
2. "Create virtual device"
3. Seleccionar: **Pixel 7** → Next
4. Seleccionar: **API 34 (Android 14)** con **Google Play** → Next → Finish
5. Iniciar el emulador con el botón ▶

---

## Paso 5: Correr FLOW en el emulador

Con el emulador corriendo:

```bash
cd "C:/Users/cloud/OneDrive/Escritorio/PROJ/P - FLOW/flow-app"
npm run build:mobile
npx cap run android
```

O abre Android Studio directamente:
```bash
npx cap open android
```
Luego presiona el botón ▶ Run en Android Studio.

---

## Paso 6: Verificar que todo funciona

- [ ] App se abre en el emulador
- [ ] Login con Email funciona
- [ ] Login con Google funciona (requiere `google-services.json` — ver FIREBASE_SETUP_ANDROID.md)
- [ ] Crear una tarea
- [ ] Abrir cámara desde tarea (adjuntar foto)
- [ ] Recibir notificación push (enviar desde Firebase Console)

---

## Notas

- El proyecto Android está en: `flow-app/android/`
- El `.aab` de release se genera en: `android/app/build/outputs/bundle/release/`
- Para el signing de release, seguir `SIGNING_GUIDE.md`
