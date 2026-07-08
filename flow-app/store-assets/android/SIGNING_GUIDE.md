# Android Signing Guide — FLOW

## Paso 1: Generar upload keystore

Ejecuta esto una sola vez. Guarda el archivo `.jks` y las contraseñas en un lugar seguro (1Password, Bitwarden, etc.).
Si pierdes la keystore, NO podrás subir actualizaciones a la misma app en Play Store.

```bash
keytool -genkey -v \
  -keystore flow-upload-key.jks \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -alias flow
```

Cuando te pida datos, rellena:
- First and last name: Tu nombre
- Organizational unit: FLOW
- Organization: Tu empresa o nombre
- City: Tu ciudad
- State: Tu estado/provincia
- Country code: MX / ES / AR (el tuyo)

## Paso 2: Guardar credenciales en gradle.properties

**NO subas este archivo a git.** Está en `.gitignore` por defecto.

Edita `android/gradle.properties` y añade al final:

```properties
FLOW_KEYSTORE_PATH=/ruta/absoluta/a/flow-upload-key.jks
FLOW_KEYSTORE_PASSWORD=tu_contraseña_keystore
FLOW_KEY_ALIAS=flow
FLOW_KEY_PASSWORD=tu_contraseña_key
```

En Windows la ruta sería algo como:
```
FLOW_KEYSTORE_PATH=C:/Users/cloud/flow-upload-key.jks
```

## Paso 3: Obtener SHA-1 para Firebase

Este SHA-1 se necesita en Firebase Console para habilitar Google Sign-In en Android.

```bash
keytool -list -v -keystore flow-upload-key.jks -alias flow
```

Copia el **SHA-1** de la salida. Luego:
1. Firebase Console → Project Settings → tu proyecto
2. Añadir app Android con package `app.flowtask.mobile`
3. Pegar SHA-1
4. Descargar `google-services.json`
5. Colocarlo en `android/app/google-services.json`

## Paso 4: Build AAB release

```bash
# Desde la raíz del proyecto:
npm run build:mobile

# Desde android/:
cd android
./gradlew bundleRelease
```

Output: `android/app/build/outputs/bundle/release/app-release.aab`

## Paso 5: Subir a Play Console

1. Play Console → Create app → Internal testing → Create new release
2. Subir el `.aab`
3. Play App Signing: Google gestiona la keystore final (recomendado). Acepta al crear la primera release.
4. Invitar 20 testers por email
5. Esperar 14 días → promover a Production
