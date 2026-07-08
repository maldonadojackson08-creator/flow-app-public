# Firebase Setup para Android — FLOW

## 1. Añadir app Android en Firebase Console

1. Ve a https://console.firebase.google.com → Proyecto `flow-app-6b5a0`
2. Project Settings (ícono ⚙️) → General → "Your apps"
3. Click en **"Add app"** → ícono Android
4. Rellena:
   - **Android package name:** `app.flowtask.mobile`
   - **App nickname:** FLOW Android
   - **Debug signing certificate SHA-1:** (obtener con `keytool -list -v -keystore ~/.android/debug.keystore -alias androiddebugkey -storepass android -keypass android | grep SHA1`)
5. Descargar `google-services.json`
6. Copiar a: `flow-app/android/app/google-services.json`

## 2. Añadir SHA-1 de release keystore (después de Fase 5)

Una vez generada la upload keystore:
1. Firebase Console → Project Settings → tu app Android
2. "Add fingerprint"
3. Pegar SHA-1 de release

## 3. Habilitar Google Sign-In en Firebase Auth

1. Firebase Console → Authentication → Sign-in method
2. Google → Enable → Guardar
3. El SHA-1 del paso anterior es el que habilita el flujo nativo

## 4. Habilitar Push Notifications (FCM)

FCM funciona automáticamente con Firebase — no se necesita configuración extra.
El `google-services.json` contiene el `sender_id` que Capacitor PushNotifications usa.

## 5. Verificar en el build

Cuando hagas `cap sync`, Capacitor detecta `google-services.json` automáticamente
y aplica el plugin `com.google.gms.google-services` en el build.

Si ves este log en `./gradlew assembleDebug`, todo está bien:
```
> Task :app:processDebugGoogleServices
```
