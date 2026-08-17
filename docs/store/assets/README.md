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
