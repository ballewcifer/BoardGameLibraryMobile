# Board Game Library — Mobile

The Android/iOS app for **Board Game Library**, built with [Expo](https://expo.dev) / React Native.

> The desktop and web apps live in a separate repo: **[BoardGameLibrary](https://github.com/ballewcifer/BoardGameLibrary)**.

## Features
- Full game library synced from BoardGameGeek — including wishlist, for-trade, preordered and other
  collection statuses, not just what you own — or add games by manual search, by hand, or with the
  barcode scanner (beta)
- Mark owned games you haven't played yet: they get a themed corner ribbon, can be filtered on, and
  can be the only games the random picker chooses from. The mark clears itself when you log a play
- Remove games from the library one at a time or in bulk
- Cards or table view, with small, medium and large cards — bigger covers on a tablet
- Cooperative / Competitive game type, auto-detected from BGG mechanics and editable per game
- Expansions automatically link to their base game
- Multi-collection — sync several BGG users and compare libraries: shared by all, unique to one, or
  in A but not B
- Check-in / check-out friend tracking
- Play log with date, players, duration, scores, and a winner picked from the listed players; look up
  any game to see how many times and when you've played it
- Favorites, tags, custom cover photos, and filters (players, best-at, time, complexity, type,
  BGG collection status)
- Backup & restore — export your friends, play log, loan history, manually added games, and game
  customizations (favorites, tags, ratings, cover photos, …) to a file and restore them on a new device.
  Synced BGG games aren't in the file — sync with BoardGameGeek first, then import
- Offline — all data stored locally on the device

## How it compares
Unlike play-trackers (BG Stats) or catalogers (BG Catalog), Board Game Library is a true **lending library** you self-host. The mobile app adds BGG sync, **check-out/in to friends**, and play logging — sharing data with the desktop and self-hosted web apps. Full comparison + roadmap in the [main repo](https://github.com/ballewcifer/BoardGameLibrary#how-it-compares).

## Development
```bash
npm install
npx expo start        # then press 'a' for Android, 'i' for iOS, or scan the QR
```

Read the exact versioned Expo docs before changing code: https://docs.expo.dev/versions/v56.0.0/

## Releases
Two separate release tracks, both driven by tags:

**Free/sideload APK** — push a `v*` tag:
```bash
# bump the version in app.json, commit, then:
git tag -a v1.19.9 -m "v1.19.9: ..."
git push origin v1.19.9
```
The [Build APK workflow](.github/workflows/build.yml) builds a debug-signed Android APK via EAS Build and attaches it to a GitHub Release. Anyone can sideload this — no store account needed.

**Store submissions (Google Play + Apple App Store)** — push a `store-v*` tag once you're ready to
publish a version to the stores:
```bash
git tag -a store-v1.19.9 -m "store-v1.19.9: ..."
git push origin store-v1.19.9
```
This triggers both the [Build AAB workflow](.github/workflows/build-aab.yml) (signed Android App Bundle for
Google Play) and the [Build IPA workflow](.github/workflows/build-ipa.yml) (signed iOS build for the App
Store), each attaching its signed artifact to its own GitHub prerelease. Upload the `.aab` to Play Console and
the `.ipa` to App Store Connect (via Transporter or `eas submit`) manually — these workflows build and sign
only, they don't auto-submit.

**Going forward, every mobile release that's meant to ship to users should get a `store-v*` tag** (in addition
to, or instead of, a plain `v*` tag) so a Play/App Store-ready build always exists for that version — not just
the sideload APK.

Store listing content (descriptions, keywords, privacy policy, Data Safety / App Privacy answers) lives in
[`docs/store/`](docs/store/).

### One-time iOS credentials setup
The IPA build needs EAS-managed iOS distribution credentials, generated once by running locally (with the
Apple Developer account signed in):
```bash
npx eas build --platform ios --profile production
```
Follow the prompts to let EAS generate/store the Distribution Certificate + Provisioning Profile on Expo's
servers — after that, CI builds reuse them automatically with no extra secrets needed.

### Required GitHub Secrets
| Secret | Purpose |
|--------|---------|
| `EXPO_TOKEN` | Expo access token for EAS Build authentication |
| `BGG_APP_TOKEN` | BGG application token (injected as `EXPO_PUBLIC_BGG_TOKEN`) |
| `SENTRY_DSN` | Sentry DSN for crash/error reporting (injected as `EXPO_PUBLIC_SENTRY_DSN`) |
