# Website ↔ Android integration

This document defines the contract between the Anntel Marketing website and the private Android SMS gateway. The website is the control plane; the Android phone is an execution device that submits SMS through its SIM.

## Request flow
1. An authenticated dashboard user creates a device pairing session.
2. The website displays a short-lived, single-use pairing code or QR code.
3. The Android app exchanges the code for a device ID and rotatable device credentials.
4. The phone claims a leased queue job. The backend decides whether consent is valid and the recipient is not suppressed.
5. The phone submits the SMS to Android and reports the result.
6. The dashboard receives server-side updates through WebSocket/SSE/realtime or refreshes status.

## API contract

The API base URL must be the backend API origin, not necessarily https://marketing.anntel.fr (that URL identifies the dashboard workspace).

### POST /api/mobile/pair
Request: { "pairingCode": "single-use-code" }
Response: { "deviceId": "device_123", "accessToken": "opaque-device-token", "expiresAt": "ISO-8601" }

Pairing codes must expire quickly, be single-use, rate-limited and tenant-bound. Never place a permanent API key in the APK.

### POST /api/mobile/queue/claim
Authorization: Bearer device access token.
Request: { "deviceId": "device_123" }
Response when work exists:
{ "id": "message_123", "phoneE164": "+212600000000", "body": "Message text", "optIn": true, "leaseExpiresAt": "ISO-8601" }
Response when empty: HTTP 204.

The server must atomically lease a job to one device, check tenant ownership, campaign state, recipient consent, STOP/unsubscribe suppression, schedule windows, and per-campaign/device/recipient rate limits. The optIn field is informational only; server enforcement is authoritative.

### POST /api/mobile/messages/{id}/status
Authorization: Bearer device access token.
Request: { "deviceId": "device_123", "status": "submitted|failed|rejected", "detail": "optional diagnostic" }
The server records an immutable event and updates campaign counters. submitted means Android accepted the request, not carrier delivery.

## Website changes
- Devices page: create pairing code, display QR, last-seen, connection state, app version, revoke device.
- Campaign page: choose sender device and show queued/submitted/failed/delivered counters.
- Contact consent ledger: source, timestamp, wording/version, proof and revocation timestamp.
- Suppression list: process STOP and unsubscribe requests before queue claim.
- Audit log: campaign actions, device claims and status changes.

## Reliability and security
- TLS only. Store hashed pairing codes and rotate/revoke device tokens.
- Never trust phone-provided consent or tenant IDs.
- Use atomic queue leases and an idempotency key per campaign-recipient message.
- Do not blindly retry an uncertain SMS submission; exactly-once SMS cannot be guaranteed by this API.
- Apply consent, sender identification, quiet hours and throughput rules for each destination country.
- Add encrypted token storage, WorkManager background work, retry/backoff and Android send/delivery callbacks before production.
- Protect against replay, brute force, unauthorized devices and cross-tenant access.

## Current implementation boundary
The Android branch contains a UI scaffold, a TypeScript API client and a basic native SMS module. This contract is not yet implemented by the website/backend. Inspect the real dashboard framework and database schema before adding server routes or migrations.
