# Board Game Library — Mobile

The Android/iOS app for **Board Game Library**, built with [Expo](https://expo.dev) / React Native.

> The desktop and web apps live in a separate repo: **[BoardGameLibrary](https://github.com/ballewcifer/BoardGameLibrary)**.

## Features
- Full game library synced from BoardGameGeek
- Check-in / check-out member tracking
- Play log with date, players, and a winner picked from the listed players
- Favorites and complexity filters
- Offline — all data stored locally on the device

## How it compares
Unlike play-trackers (BG Stats) or catalogers (BG Catalog), Board Game Library is a true **lending library** you self-host. The mobile app adds BGG sync, **check-out/in to members**, and play logging — sharing data with the desktop and self-hosted web apps. Full comparison + roadmap in the [main repo](https://github.com/ballewcifer/BoardGameLibrary#how-it-compares).

## Development
```bash
npm install
npx expo start        # then press 'a' for Android, 'i' for iOS, or scan the QR
```

Read the exact versioned Expo docs before changing code: https://docs.expo.dev/versions/v56.0.0/

## Releases
Push a version tag to build the APK on EAS and publish a GitHub Release:
```bash
# bump the version in app.json, commit, then:
git tag -a v1.19.9 -m "v1.19.9: ..."
git push origin v1.19.9
```
The [Build APK workflow](.github/workflows/build.yml) builds the Android APK via EAS Build and attaches it to a release.

### Required GitHub Secrets
| Secret | Purpose |
|--------|---------|
| `EXPO_TOKEN` | Expo access token for EAS Build authentication |
| `BGG_APP_TOKEN` | BGG application token (injected as `EXPO_PUBLIC_BGG_TOKEN`) |
