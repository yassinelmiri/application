# Implementation status

Last updated: 2026-12-06

## Repository scope
- Development is on `application` branch `app`; the default `main` branch is intentionally untouched.
- Website/backend integration is maintained separately in `marketing` branch `chatgpt`.

## Android application
- [x] Expo React Native application shell and private APK profile
- [x] One-time pairing code exchange
- [x] Device bearer token stored using Expo SecureStore / Android Keystore
- [x] Restore saved device credentials on app launch
- [x] Authenticated heartbeat on launch and every 30 seconds while app is open
- [x] Android SEND_SMS permission declaration and runtime permission request
- [x] Native Kotlin SMS submission through Android SmsManager
- [x] Multipart SMS support
- [x] Poll the website queue every five seconds while the app is open
- [x] Report native send success/failure to the backend
- [ ] Confirm Android CI, TypeScript and native build succeed
- [ ] Install the rebuilt APK and test on a physical dual-SIM/SIM Android phone

## Website/backend integration
- [x] Pairing code is consumed atomically and cannot be reused
- [x] Device token is stored as a hash and can be revoked
- [x] Authenticated heartbeat endpoint updates device presence
- [x] Restore SMS campaign and message queue tables through a new migration
- [x] Android queue-claim endpoint
- [x] Android message status endpoint
- [x] Individual and list SMS forms enqueue messages
- [x] SMS dashboard totals refresh automatically
- [ ] Apply the new SMS queue migration to the target database
- [ ] Deploy backend branch `chatgpt` and test the live queue

## Important status meaning
The backend `sent` state means Android's SMS service accepted the send request. It is not a carrier delivery receipt and does not prove that the recipient received the message.

## Release gate
Apply the database migration and deploy the backend before testing the rebuilt APK. Keep the app open during the test; background queue processing is not implemented.
