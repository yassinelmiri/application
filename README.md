# Anntel Android Connection

Private Android companion app for the Anntel Marketing dashboard.

## Current scope: pairing and connection only

- Expo SDK 58 / React Native 0.88 application.
- One-time device pairing with a custom device name.
- Device bearer token stored using Expo SecureStore / Android Keystore.
- Saved credentials are restored on app launch; an expired or revoked session requires a new pairing code.
- Authenticated heartbeat on app launch and every 30 seconds while the app is open.
- Manual **Tester la connexion** action.
- No SMS permissions, no SMS sending implementation exposed to the app, no message queue polling, and no background queue worker.

The website/backend integration is documented in `docs/backend-integration.md` and maintained in `yassinelmiri/marketing`, branch `chatgpt`.

## Configure and build

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_API_URL` to the deployed Marketing API origin (HTTPS), not a PostgreSQL address.
3. Run `npm install`.
4. Run `npx expo-doctor` and `npx tsc --noEmit`.
5. Run `npx expo prebuild --platform android`.
6. Build a private APK with the EAS preview profile or `npx expo run:android`.

## Operational notes

- The phone sends a heartbeat while the app is open. Android may suspend network activity when the app is backgrounded or force-stopped; reopen the app to refresh its presence.
- The website considers the device online when the last heartbeat is less than two minutes old.
- Revoking a device on the website invalidates its bearer token.
- Pairing codes are single-use and expire after 10 minutes. Device tokens expire after 365 days.
- This release does not send SMS. The website's individual and list forms are preparation-only interfaces.
