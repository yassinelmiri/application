# Anntel SMS Android

Private Android SIM gateway for the Anntel Marketing dashboard.

## Implemented
- Expo SDK 58 / React Native 0.88 application.
- Native Android SMS module using `SmsManager` and the device's default SMS SIM.
- Runtime `SEND_SMS` and Android notification permission requests.
- Android foreground service with persistent notification and partial wake lock, started on pairing and stopped on disconnect; it is a best-effort keep-alive for the JS queue worker, not a guarantee against force-stop or vendor battery restrictions.
- One-time device pairing with a custom device name.
- 90-day device bearer token stored with Expo SecureStore / Android Keystore.
- Foreground queue polling, E.164 / lease / explicit-opt-in checks and status reporting.
- Native send-result callback: the app waits for Android's per-part SMS sent result before reporting `submitted`. This is not a delivery receipt.
- Website/backend endpoints are documented in `docs/backend-integration.md` and maintained in `yassinelmiri/marketing`, branch `chatgpt`.

## Configure and build
1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_API_URL` to the deployed Marketing API origin (HTTPS), not a PostgreSQL address.
3. Run `npm install`.
4. Run `npx expo-doctor` and `npx tsc --noEmit`.
5. Run `npx expo prebuild --platform android`.
6. Build a private APK with the EAS preview profile or `npx expo run:android`.

The pairing token is not a database credential. PostgreSQL credentials remain exclusively on the website server.

## Operational limits before production
- Background queue polling is best-effort: the foreground service keeps the app process important and the CPU awake, but JS timers and network polling must be validated on the target phone. Force Stop and some vendor battery policies stop it.
- Android send-result callbacks report whether the SMS parts were accepted by the telephony stack/network. Carrier delivery receipts are not implemented.
- Dual-SIM selection is not implemented; Android's default SMS SIM is used.
- If the phone loses connectivity after Android sends an SMS but before it reports the result, the server marks the expired lease uncertain rather than automatically resending and risking duplicates.
- STOP can be recorded from the dashboard consent panel. Automatic inbound STOP detection requires a separately designed inbound-SMS receiver flow.
- Test on a physical Android phone with a real SIM and explicitly opted-in test numbers before any live campaign. Follow destination-country telecom, privacy and marketing rules.
