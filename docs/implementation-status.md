# Implementation status

Last updated: 2026-12-03

## Repository findings
- The default branch main contains only README.md.
- The app branch contains the Expo Android starter and integration contract.
- No dashboard frontend, backend source, database schema, API deployment configuration, or environment secrets are present in this repository.

## Android starter
- [x] Expo React Native application shell
- [x] Android SEND_SMS permission declaration
- [x] Local Kotlin Expo module using Android SmsManager
- [x] Device pairing screen and typed API client
- [x] Queue claim and status-report client contract
- [x] API/OpenAPI integration documentation
- [x] Internal APK build profiles
- [x] GitHub Actions configuration validation workflow
- [ ] Validate dependency versions with a successful CI run
- [ ] Build and test on a physical Android phone with a real SIM
- [ ] Encrypted credential persistence and token revocation
- [ ] Background execution with Android WorkManager and appropriate foreground-service/user-visible behavior
- [ ] SMS sent/delivery result receivers and durable local outbox
- [ ] Dual-SIM selection and device compatibility testing

## Website/backend integration
- [ ] Identify the actual backend/API base URL
- [ ] Implement one-time pairing-code creation and redemption
- [ ] Implement authenticated device registration, heartbeat and revocation
- [ ] Implement atomic queue leasing with tenant isolation
- [ ] Enforce consent ledger, opt-out suppression, campaign schedules and rate limits server-side
- [ ] Implement idempotent status ingestion and dashboard live updates
- [ ] Add audit logs and operational monitoring

## Release gate
Do not use this starter for production campaigns until the backend controls above are implemented, the Android permission and SIM behavior are tested on the target devices, and recipient consent and unsubscribe handling are verified end-to-end.
