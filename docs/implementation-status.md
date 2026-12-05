# Implementation status

Last updated: 2026-12-05

## Repository scope
- Development is on `application` branch `app`; the default `main` branch is intentionally untouched.
- Website/backend integration is maintained separately in `marketing` branch `chatgpt`.
- This release is a connection-only Android companion. It does not send SMS.

## Android application
- [x] Expo React Native application shell and private APK profile
- [x] One-time pairing code exchange
- [x] Device bearer token stored using Expo SecureStore / Android Keystore
- [x] Restore saved device credentials on app launch
- [x] Expiry handling and local credential clearing on disconnect
- [x] HTTPS-only API URL validation (localhost allowed for development)
- [x] Authenticated heartbeat on launch and every 30 seconds while app is open
- [x] Manual connection test
- [x] Remove Android SMS permission declarations and native SMS sending method
- [x] Remove queue polling and foreground queue service
- [x] TypeScript, Expo Doctor and native Android build checks configured in CI
- [ ] Confirm the latest Android CI run succeeds
- [ ] Install the new APK and test pairing/heartbeat on a physical Android phone

## Website/backend integration
- [x] Pairing code is consumed atomically and cannot be reused
- [x] Newly paired device stays pending until its first valid heartbeat activates it
- [x] Device token is stored as a hash and can be revoked
- [x] Authenticated heartbeat endpoint updates device presence
- [x] Dashboard connection test uses last heartbeat and a two-minute online window
- [x] Legacy SMS send, queue and message-status endpoints disabled (HTTP 410)
- [x] Individual and list SMS forms retained as display-only interfaces
- [ ] Deploy backend branch `chatgpt` to the server
- [ ] Verify pairing and heartbeat against the deployed backend

## Release gate
The updated app must be built and installed separately from the backend deployment. Verify the website shows the device as connected after the app sends a heartbeat. No SMS send test is part of this release.
