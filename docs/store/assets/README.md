# Google Play Store assets

| File | Purpose | Status |
|---|---|---|
| `play-store-icon-512.png` | App icon, 512×512, no alpha | Ready to upload |
| `play-store-feature-graphic-1024x500.png` | Feature graphic (the banner shown at the top of the Play Store listing) | Ready to upload |
| Phone screenshots | Min 2, recommended 4–8 | **Not included — needs a real device/emulator** |

## Phone screenshots

These have to come from the actual running app — a generated mockup wouldn't reflect real behavior and risks
looking wrong or getting flagged in review. Fastest way to get them:

1. Install **Expo Go** on an Android phone (Play Store).
2. From the project root:
   ```powershell
   npx expo start
   ```
3. Scan the QR code with Expo Go to open the app.
4. Navigate to the screens you want to show off — good picks: Games list (with a few games showing), Game
   Detail, Checkout History, Play Log/Leaderboard.
5. Take a screenshot on the phone (Power + Volume Down on most Android phones) for each screen.
6. Requirements when uploading: JPEG or 24-bit PNG (no alpha channel), 16:9 to 9:16 aspect ratio, each side
   between 320px and 3840px. A stock Android phone's native screenshot resolution will already satisfy this.

If you'd rather use an Android Studio emulator instead of a physical phone, `npx expo start` and press `a` to
launch it there — same screenshot shortcut works inside the emulator window (or use the emulator's camera-icon
screenshot button in its side toolbar).

## Shot list (capture these, in this order)

Populate the app with a realistic library first (sync a BGG collection or add ~15–20 games, add
2–3 friends, check one game out, and log a couple of plays) so the screens don't look empty.

1. **Games grid** — a full screen of cover art; this is the hero shot.
2. **Game detail** — a well-known game with cover, players/time/complexity, and the Check Out button.
3. **Checked-out / overdue view** — the dashboard or games filtered to "out", showing the lending feature.
4. **Play log / leaderboard** — Plays tab with a few logged plays and Top Winners.
5. **Add-game options** — the sheet offering Sync BGG / Scan barcode / Search (shows the 3 ways to add).
6. *(optional)* **"Surprise Me" random picker** with its filters.

Aim for 4–6 shots. Same set works for both stores; just export at each store's required size.

## Required sizes / format

| Store | Device class | Pixel size | Notes |
|---|---|---|---|
| Google Play | Phone | native phone resolution (320–3840 px/side, 16:9–9:16) | JPEG or 24-bit PNG, **no alpha**; min 2 |
| App Store | 6.9" iPhone (16 Pro Max class) | 1320×2868 (portrait) | min 3; **required** |
| App Store | 13" iPad Pro *(only if marketing tablet)* | 2064×2752 (portrait) | required only if `supportsTablet` is promoted |

A stock phone/emulator screenshot already meets Play's spec. For the App Store, capture on a
6.9" device/simulator (or scale to 1320×2868).

## Turning raw captures into polished store screenshots (optional)

Plain device captures are fine to upload. If you want framed screenshots with a device bezel and
a one-line caption per image (the style most store listings use), **send me your raw captures**
and I'll lay them out as a print-ready image set — both stores accept designed screenshots as
long as they show the real app, which is why they have to start from your actual captures.
