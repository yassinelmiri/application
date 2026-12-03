# Anntel SMS Android

Private Android SMS gateway foundation for Anntel Marketing.

## Included
- Expo SDK 58 / React Native 0.88 app scaffold.
- Android local Expo native module using SmsManager.
- Runtime SEND_SMS permission request.
- Device pairing screen and queue polling client.
- Basic opt-in field validation before sending.

## Backend API contract still required
The dashboard/backend must implement:
1. POST /api/mobile/pair with { pairingCode }; return { deviceId, accessToken }. Pairing codes must be one-time, short-lived and rate-limited.
2. POST /api/mobile/queue/claim with { deviceId }; return one job { id, phoneE164, body, optIn: true } or null.
3. POST /api/mobile/messages/:id/status with { deviceId, status, detail }.

The server must authenticate the device, bind it to its tenant, atomically lease queue jobs, enforce current recorded consent, STOP/unsubscribe suppression, campaign/device/recipient rate limits and idempotency. Never rely on a client opt-in flag as the only consent check.

## Configure and build
1. Copy .env.example to .env and set EXPO_PUBLIC_API_URL to the actual API origin. The dashboard URL is not necessarily an API endpoint.
2. Run npm install.
3. Run npx expo install --fix and npx expo-doctor to align SDK package versions.
4. Run npx expo prebuild --platform android.
5. Build with npx expo run:android or configure EAS and run eas build --platform android --profile preview.

## Not production complete yet
- Pairing token is held in memory only; encrypted persistence and token rotation are still required.
- Background WorkManager polling, SIM selection, delivery receipts, retries, audit logs and server endpoints are not implemented.
- Native send result means Android accepted the request, not that the carrier delivered the SMS.
- Android/carrier/SIM policies can affect SMS sending. Follow applicable privacy and telecom rules.
