# Website ↔ Android connection contract

The Android application is a connection-only companion for the Marketing website. It pairs one phone with a dashboard account and sends an authenticated heartbeat so the website can show whether the phone is online.

**SMS sending is disabled.** The APK does not request SMS permissions, read a message queue, or send SMS. The website's individual and list forms are display/preparation interfaces only.

## Pairing

1. An authenticated administrator opens **SMS → Appareils SMS** and creates a pairing code.
2. The code is random, single-use and expires after 10 minutes.
3. The app exchanges it at `POST /api/mobile/pair`.
4. The backend atomically consumes the code, creates a pending device and stores only a SHA-256 hash of its bearer token.
5. The raw token and device ID are returned once and saved in Android Keystore through Expo SecureStore. The token expires after 365 days; revoking the device invalidates it immediately.

Request:
```json
{ "pairingCode": "one-time-code", "deviceName": "Anntel Android", "appVersion": "1.0.0" }
```

Response:
```json
{ "deviceId": "uuid", "accessToken": "opaque-secret", "expiresAt": "ISO-8601" }
```

A consumed pairing code cannot be reused. If the saved token expires or is revoked, generate a new code from the website.

## Heartbeat and connection test

### POST /api/mobile/heartbeat
Authorization: `Bearer <device-token>`

Request:
```json
{ "deviceId": "uuid", "appVersion": "1.0.0" }
```

The backend validates the device token, activates a pending device on its first valid heartbeat, and refreshes `sms_devices.last_seen_at`. The app sends this heartbeat on launch and every 30 seconds while open.

Response:
```json
{ "connected": true, "lastSeenAt": "ISO-8601" }
```

The website's **Test connexion** reads `GET /api/sms/connection-test`. A device is considered online when its status is active, its token is valid, and its last heartbeat is less than two minutes old. The devices list refreshes automatically.

## Dashboard APIs

- `GET /api/sms/devices`: list paired devices and online state.
- `POST /api/sms/devices`: create a one-time pairing code.
- `PATCH /api/sms/devices`: revoke a device.
- `GET /api/sms/connection-test`: test server reachability and most recent device heartbeat.

Legacy SMS send, queue-claim and message-status endpoints return HTTP 410 and do not access removed SMS tables.

## Security and release notes

- HTTPS is required outside local development.
- Database credentials are never included in the APK.
- Device tokens are stored in SecureStore / Android Keystore.
- Only `sms_devices` and `sms_pairing_codes` are retained for this connection feature.
- The app must be rebuilt and reinstalled on the phone to receive these changes; a backend deployment alone does not update an installed APK.
