# Implementation status

Last updated: 2026-12-03

## Repository scope
- Development is on `application` branch `app`; the default `main` branch is intentionally untouched.
- Website/backend integration is maintained separately in `marketing` branch `chatgpt`.
- The APK never receives database credentials and sends through the Android SIM.

## Android application
- [x] Expo React Native application shell and private APK profiles
- [x] Android `SEND_SMS` permission declaration and runtime permission gate
- [x] Local Kotlin Expo module using Android `SmsManager`
- [x] One-time device pairing client and custom device name
- [x] Device bearer token stored using Expo SecureStore / Android Keystore
- [x] Expiry validation and secure local credential deletion on disconnect
- [x] HTTPS-only pairing endpoint validation (localhost allowed for development)
- [x] Queue validation for E.164 number, explicit opt-in and unexpired lease
- [x] HTTP 204 handling for an empty queue
- [x] Android per-part SMS sent-result callbacks before reporting submission
- [x] Status reporting for submitted, failed and rejected jobs
- [x] Expo Doctor and TypeScript CI checks
- [x] CI generates the native Android project, compiles a debug APK and uploads it as a short-lived artifact
- [ ] Confirm the native Android compile CI run passes with the SMS callback module
- [ ] Physical-device testing with a real SIM and carrier
- [x] Android foreground keep-alive service, persistent notification, partial wake lock, start/stop lifecycle
- [ ] Validate JavaScript queue polling in background on physical devices and across vendor battery policies
- [ ] Carrier delivery receipts and durable local outbox
- [ ] Dual-SIM selection and compatibility testing

## Website/backend integration
- [ ] Configure the production HTTPS API origin in the private build environment
- [ ] Verify pairing, queue leasing, status reporting and device revocation end-to-end against the deployed website
- [ ] Verify server-side consent ledger, STOP suppression, tenant isolation and campaign rate limits with test data
- [ ] Verify dashboard counters and audit events after a real-device test

## Release gate
The app is not production-ready until native CI succeeds, backend integration is verified end-to-end, and physical-device SIM tests pass. Android's sent callback is not a carrier delivery receipt. Do not run live campaigns until recipient consent and STOP suppression are verified.
