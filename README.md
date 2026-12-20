# Anntel Android SMS Gateway

Private Android companion app for the Anntel Marketing dashboard.

- Expo SDK 58 / React Native 0.88 Android application.
- Secure device pairing and Android Keystore credential storage.
- Android foreground service polls the SMS queue and sends SMS while the app is minimized or the screen is off.
- Persistent service notification and audible activity notification after each SMS submission.
- Editable API origin in app settings; default: `https://app.g-marketing.fr`.
- Native Kotlin `SmsManager` supports multipart SMS.

## Build

1. Set `EXPO_PUBLIC_API_URL` in `.env` if needed.
2. Run `npm install`, `npx expo-doctor`, and `npx tsc --noEmit`.
3. Run `npx expo prebuild --platform android --clean`.
4. Build and install a private APK with EAS or Gradle.

Android may stop foreground services under battery restrictions or after a force-stop. Exclude G-Marketing from battery optimization for more reliable operation. A `sent` status means Android accepted the request, not that the carrier delivered the SMS.
