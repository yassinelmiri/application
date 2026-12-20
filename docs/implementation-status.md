# Implementation status

Last updated: 2026-12-20

- [x] Secure one-time device pairing and credential storage
- [x] Native SMS submission and multipart support
- [x] Foreground service for background queue polling and SMS sending
- [x] Persistent foreground notification and audible SMS activity notifications
- [x] Android SMS, notification and foreground-service permissions
- [x] Editable API origin stored securely on device
- [ ] Build and install APK on a physical Android phone
- [ ] Verify background behavior, sound and battery restrictions on target devices

The existing backend mobile pairing, heartbeat, queue-claim and status endpoints are reused. A sent status means Android accepted the request, not that the carrier delivered the message.
