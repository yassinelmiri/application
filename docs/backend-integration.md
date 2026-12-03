# Website ↔ Android SMS gateway contract

The website is the control plane and PostgreSQL source of truth. The Android app is an execution device that submits approved SMS through its SIM. No SMS provider or PostgreSQL connection is used by the APK.

## Pairing and device credentials

1. An authenticated dashboard user opens **SMS → Appareils SMS** and creates a pairing code.
2. The code is random, single-use and expires after 10 minutes.
3. The app exchanges it at `POST /api/mobile/pair`.
4. The server stores only a SHA-256 hash of the device bearer token. The raw token is returned once and saved in Android Keystore through Expo SecureStore.
5. Device tokens expire after 90 days. Revoking the device immediately invalidates the token.

Pair request: `{ "pairingCode": "...", "deviceName": "Anntel Android", "appVersion": "1.0.0" }`

Pair response: `{ "deviceId": "uuid", "accessToken": "opaque-secret", "expiresAt": "ISO-8601" }`

## Device API

### POST /api/mobile/queue/claim
Authorization: `Bearer <device-token>`

The backend updates device activity and atomically leases one eligible message. It checks:
- the device is active and belongs to the campaign owner;
- the campaign is in progress and assigned to this device;
- contact consent is currently granted and has a timestamp;
- the recipient is not on the STOP/suppression list;
- the device's configured per-minute throughput has not been reached.

Response: `{ "id": "recipient-id", "phoneE164": "+212...", "body": "...", "optIn": true, "leaseExpiresAt": "ISO-8601" }`. Empty queue returns HTTP 204.

A lease lasts two minutes. An expired lease is marked uncertain/failed and is not blindly retried, because the phone may have submitted the SMS just before losing connectivity. This avoids automatic duplicate messages; operators should review uncertain sends.

### POST /api/mobile/messages/{id}/status
Authorization: `Bearer <device-token>`

Request: `{ "status": "submitted|failed|rejected", "detail": "optional diagnostic" }`

The server checks that the recipient is leased by this device, records an event and refreshes campaign counters. `submitted` means Android accepted the request; it does not mean the carrier delivered the SMS.

## Dashboard API (session authenticated)

- `GET /api/sms/devices`: list authorized devices and last activity.
- `POST /api/sms/devices`: create a pairing code (action: `pairing-code`).
- `PATCH /api/sms/devices`: revoke a device.
- `GET /api/sms/consent?listId=...`: list contacts and their consent state.
- `POST /api/sms/consent`: grant, revoke or record STOP with source and proof.
- `GET /api/sms/campaigns`: list campaigns and counters.
- `POST /api/sms/campaigns`: create a campaign from a list and an owned Android device. Only contacts with active consent and no suppression are inserted.
- `PATCH /api/sms/campaigns`: start, pause, resume or stop a campaign.

All dashboard mutations use the existing session authentication, SMS permission and same-origin checks. Mobile routes use device bearer authentication. PostgreSQL connection details are never returned to the app.

## Current release boundary

- Foreground polling works while the Android app is open.
- WorkManager/foreground-service background execution, Android sent/delivery broadcast receivers, dual-SIM selection and automatic inbound STOP detection still need implementation and physical-device testing.
- Use HTTPS only. Test with a real SIM and explicitly opted-in test contacts before live campaigns.
