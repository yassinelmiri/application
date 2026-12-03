# Anntel SMS Android

Private Android SMS gateway foundation for Anntel Marketing.

## Included
- Expo React Native application shell and internal APK profiles.
- Local Android Expo module that submits SMS through Android's SmsManager and the phone's active/default SMS subscription.
- Runtime SEND_SMS permission check before each send.
- One-time device pairing UI and typed API client.
- Foreground queue polling and status reporting.
- Client-side validation as a secondary guard; server-side consent enforcement remains mandatory.

## Backend API contract still required
The dashboard/backend must implement:
1. POST /api/mobile/pair with { pairingCode }; return { deviceId, accessToken }. Pairing codes must be one-time, short-lived and rate-limited.
2. POST /api/mobile/queue/claim with { deviceId }; return one job { id, phoneE164, body, optIn: true } or HTTP 204 when empty.
3. POST /api/mobile/messages/:id/status with { deviceId, status, detail }.

The server must authenticate the device, bind it to its tenant, atomically lease queue jobs, enforce current recorded consent, STOP/unsubscribe suppression, campaign/device/recipient rate limits and idempotency. Never rely on a client opt-in flag as the only consent check.

## Configure and build
1. Copy .env.example to .env and set EXPO_PUBLIC_API_URL to the actual HTTPS API origin. The dashboard URL is not necessarily the API endpoint.
2. Run npm install.
3. Run npx expo install --fix and npx expo-doctor to align dependencies with the installed Expo SDK.
4. Run npx expo prebuild --platform android.
5. Build with npx expo run:android or configure EAS and run eas build --platform android --profile preview.

## Known limitations — not production ready
- Device credentials are currently held in memory; encrypted persistence and server-side token revocation are still required.
- Disconnecting the screen does not revoke the server-side device token.
- Polling runs only while the app is open; WorkManager/foreground-service behavior is not implemented.
- The app uses the Android default SMS subscription; dual-SIM selection is not implemented.
- No sent/delivery broadcast receivers, durable outbox or safe retry strategy yet.
- Native send success means Android accepted the request, not that the carrier delivered the SMS.
- No real backend endpoints are implemented in this repository. Do not send campaigns until the website integration and physical-device tests are complete.
