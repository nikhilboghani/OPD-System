# APK Release

## Before Building

Set the web API URL to a hosted backend that Android devices can reach.

```env
VITE_API_BASE_URL=https://your-api-domain.com/api/v1
```

Do not build a client APK with `localhost` unless the API also runs on the same Android device.

Set the API CORS origin list to include the deployed web app origin and the Capacitor Android origin.

```env
CORS_ORIGIN=https://your-web-domain.com,https://localhost
```

## Signing

Release APKs are signed from the ignored local files:

```text
apps/web/android/app/opd-release-key.jks
apps/web/android/keystore.properties
```

Keep the keystore and password safe. Android updates must be signed with the same keystore.

## Build

```powershell
npm run android:sync --workspace @proctology-opd/web
cd apps/web/android
.\gradlew.bat assembleRelease
```

The signed APK is generated at:

```text
apps/web/android/app/build/outputs/apk/release/app-release.apk
```

For handover, copy it to a clear filename such as:

```text
OPD-System-release.apk
```

## Verify

```powershell
apksigner verify --verbose OPD-System-release.apk
```

Expected result:

```text
Verified using v2 scheme: true
Number of signers: 1
```
