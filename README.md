# Anntel Android SMS Gateway

Private Android companion app for the Anntel Marketing dashboard.

## Current scope

- Expo SDK 58 / React Native 0.88 application.
- One-time device pairing and bearer token stored using Expo SecureStore / Android Keystore.
- Authenticated heartbeat every 30 seconds while the app is open.
- Android runtime `SEND_SMS` permission.
- Native Kotlin module submits individual and multipart SMS through the phone's default SIM.
- Polls the Marketing website queue every five seconds while the app is open.
- Reports whether Android accepted or rejected the native send request.

The website/backend integration is maintained in `yassinelmiri/marketing`, branch `chatgpt`.

## Configure and build

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_API_URL` to the deployed Marketing API origin (HTTPS), not a PostgreSQL address.
3. Run `npm install`.
4. Run `npx expo-doctor` and `npx tsc --noEmit`.
5. Run `npx expo prebuild --platform android`.
6. Build a private APK with the EAS preview profile or `npx expo run:android`.

## Operational notes

- Keep the app open while messages are being sent. Background queue processing is not implemented.
- The app uses the phone's default SMS SIM/subscription.
- Grant the Android SMS permission when prompted.
- The website database migration `20261206180000_restore_sms_queue.sql` must be applied before queue sending works.
- The backend must be deployed and the APK rebuilt/reinstalled after these branch changes.
- A backend `sent` status means the Android SMS service accepted the send request; it does not confirm recipient delivery.
