# Anntel SMS Android

Private Android SIM gateway for the Anntel Marketing dashboard.

## Implemented
- Expo SDK 58 / React Native 0.88 application.
- Native Android SMS module using `SmsManager` and the device's default SIM.
- Runtime `SEND_SMS` permission.
- One-time pairing with the website (10-minute code).
- 90-day device bearer token stored with Expo SecureStore / Android Keystore.
- Polling queue client, server-side consent validation, and status reporting.
- Dashboard endpoints for devices, campaigns, contact consent and STOP suppression are implemented in `yassinelmiri/marketing`, branch `chatgpt`.

## Configure and build
1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_API_URL` to the deployed Marketing API origin (HTTPS), not a PostgreSQL address.
3. Run `npm install`.
4. Run `npx expo-doctor`.
5. Run `npx expo prebuild --platform android`.
6. Build a private APK with the configured EAS preview profile or `npx expo run:android`.

The pairing token is never a database credential. PostgreSQL credentials remain exclusively on the website server.

## Operational limits before production
- Queue polling currently runs while the app process is active; WorkManager/foreground-service operation and battery-optimization testing remain to be implemented.
- `submitted` means Android accepted the SMS request. Carrier delivery receipts and recipient delivery confirmation are not implemented.
- Dual-SIM selection is not implemented; Android's default SMS SIM is used.
- If a phone loses connectivity after Android accepts an SMS but before it reports the result, the server marks the expired lease as uncertain/failed rather than automatically resending and risking a duplicate.
- STOP can be recorded from the dashboard consent panel. Automatic inbound STOP detection requires a separately designed inbound-SMS permission/receiver flow.
- Test on a physical Android phone with a real SIM and explicit opt-in test numbers before sending any live campaign. Follow destination-country telecom, privacy and marketing rules.
