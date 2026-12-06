# Website ↔ Android SMS gateway contract

The Android application pairs one phone with a Marketing dashboard account. While the app is open and SMS permission is granted, it polls the website queue and submits queued messages through the phone's default SIM.

## Pairing

1. An authenticated administrator opens **SMS → Appareils SMS** and creates a pairing code.
2. The code is random, single-use and expires after 10 minutes.
3. The app exchanges it at `POST /api/mobile/pair`.
4. The backend atomically consumes the code, creates a pending device and stores only a hash of its bearer token.
5. The raw token and device ID are returned once and saved using Expo SecureStore. The token expires after 365 days; revoking the device invalidates it.

## Queue and sending

### Website enqueue

The existing authenticated `POST /api/sms/send` route adds an individual message to `sms_messages`, or creates a campaign in `sms_campaigns` and adds each contact's message to the queue.

### Android queue claim

`POST /api/mobile/queue/claim`

Authorization: `Bearer <device-token>`

Returns one message for the paired user's account, or `{ "message": null }` when the queue is empty. The app checks every five seconds while open.

### Android SIM send

The app requests Android's `SEND_SMS` runtime permission. After permission is granted, the native `AnntelSms` module submits each message using Android `SmsManager`, including multipart messages.

### Status

`POST /api/mobile/messages/{id}/status`

Authorization: `Bearer <device-token>`

The app reports `sent` after the Android SMS service accepts the send request, or `failed` if the native call throws. **The `sent` state is not a delivery receipt and does not prove that the recipient received the SMS.**

## Heartbeat and connection test

`POST /api/mobile/heartbeat` validates the token and refreshes `sms_devices.last_seen_at`. The app sends a heartbeat on launch and every 30 seconds while open. The dashboard connection test considers a device online when its last heartbeat is less than two minutes old.

## Dashboard APIs

- `GET /api/sms/devices`: list paired devices and online state.
- `POST /api/sms/devices`: create a one-time pairing code.
- `PATCH /api/sms/devices`: revoke a device.
- `GET /api/sms/connection-test`: test server reachability and the most recent device heartbeat.
- `GET /api/sms/stats`: queue totals for sent, pending and failed messages.

## Operational limits

- The app must remain open for queue polling. Background sending is not implemented.
- The app uses the phone's default SMS SIM/subscription.
- Android permission denial prevents sending.
- A native send request accepted by Android is counted as `sent`; carrier delivery is not confirmed.
- The SMS queue migration must be applied to the Marketing database before deploying the backend.
- The Android APK must be rebuilt and reinstalled to include the native SMS module and permission.
