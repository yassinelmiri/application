# Implementation status

Last updated: 2026-12-03

## Repository findings
- The default branch main is intentionally untouched; development is on branch app.
- The app branch contains the Expo Android starter and integration contract.
- The website/backend is maintained separately in yassinelmiri/marketing, branch chatgpt.

## Android starter
- [x] Expo React Native application shell
- [x] Android SEND_SMS permission declaration
- [x] Local Kotlin Expo module using Android SmsManager
- [x] Device pairing screen and typed API client
- [x] Queue claim and status-report client contract
- [x] HTTP 204 handling for an empty queue
- [x] Runtime permission result checked before attempting to send
- [x] Internal APK build profiles
- [x] GitHub Actions configuration validation workflow
- [ ] Confirm dependency compatibility with a successful CI run
- [ ] Build and test on a physical Android phone with a real SIM
- [ ] Encrypted credential persistence and server-side token revocation
- [ ] Background execution with Android WorkManager and appropriate foreground-service/user-visible behavior
- [ ] SMS sent/delivery result receivers and durable local outbox
- [ ] Dual-SIM selection and device compatibility testing

## Website/backend integration
- [ ] Identify and configure the real HTTPS API base URL
- [ ] Implement one-time pairing-code creation and redemption
- [ ] Implement authenticated device registration, heartbeat and revocation
- [ ] Implement atomic queue leasing with tenant isolation
- [ ] Enforce consent ledger, opt-out suppression, campaign schedules and rate limits server-side
- [ ] Implement idempotent status ingestion and dashboard live updates
- [ ] Add audit logs and operational monitoring

## Release gate
This starter is not production-ready. Do not use it for campaigns until the backend controls above are implemented, the Android permission and SIM behavior are tested on target devices, and consent/unsubscribe handling is verified end-to-end.
