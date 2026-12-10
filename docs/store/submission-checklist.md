# Store submission checklist

One place to track what's ready and what still needs a human (your accounts / your device).
Details for each item live in the sibling docs linked below.

Legend: `[x]` done in-repo · `[ ]` needs you · 🔑 needs a secret/account · 📱 needs a device

## Release 3.0.4: store update (2026-12-10, replaces the unreleased 3.0.2 and 3.0.3)

3.0.4 carries everything from 3.0.0 to 3.0.3 plus the Duo pop-up fixes (sheets clear of the battery
panel, swipe down to close, an X on every sheet and side panel). The Apple hold is lifted: Tim took
the Duo screenshots on a real iPhone Duo and said "do it".
- [x] Listing text, What's New (Apple) and update notes (Play) for 3.0.4; Apple review notes say the app is
      optimized for iPhone Duo and ask to be considered for the Duo collection
- [x] Duo screenshots, last names redacted: 10 in App Store Connect's single `APP_IPHONE_DUO` slot (6 inner
      2853×2007 first, then 4 outer 1398×2034); the same 10 on the website (theme zip rebuilt). Shots of sheets
      and the recap were left out: taken on 3.0.3, they show the panel overlap that 3.0.4 fixes. Retake those on 3.0.4.
- [x] Tag `store-v3.0.4` → CI builds the .aab and .ipa; `eas submit` both (Android to the `alpha` track)
- [x] Apple: `asc_push.py` (text + review notes) and `asc_screenshots.py` (Duo screenshots)
- [ ] 📱 Play phone screenshots and iPhone 6.9" / iPad screenshots retaken on 3.0.4 (the store still shows older ones)

## Release 3.0.2: store update (superseded by 3.0.4) (prepared 2026-12-09, nothing pushed yet)

Listing text is already updated in this folder; nothing has been sent to either store.
- [x] Google Play listing text (short/full description, 3.0.2 update notes) → [google-play-listing.md](google-play-listing.md)
- [x] Apple listing text (promo, description, keywords, What's New) → [apple-app-store-listing.md](apple-app-store-listing.md)
- [x] RELEASE_NOTES.md, ROADMAP.md, Features PDF, flyers and business-card check
- [ ] 📱 New screenshots on the 3.0.2 build, every platform (last names redacted): Android phone (+ tablet),
      iPhone 6.9", iPad 11"/13", **iPhone Duo outer (1398×2034) and inner (2007×2853 or 2853×2007)**, Windows
- [ ] ⏸ **Apple is ON HOLD** until the Duo build is verified and the Duo screenshots exist, because the listing
      says "optimized for iPhone Duo". Google Play has no such hold.
- When Tim says "do it": `python scripts/store-listing/play_push.py` (Play text), upload the Play
  screenshots in Play Console, then the same for Apple with `asc_push.py` once the hold is lifted.
  Tag `v3.0.2` / `store-v3.0.2` to build the store binaries, submit, and add the iOS build to Beta Review.

## App metadata (written — just paste into the consoles)
- [x] Apple listing copy, keywords, subtitle, promo text, review notes → [apple-app-store-listing.md](apple-app-store-listing.md)
- [x] Google Play listing copy, short/full description → [google-play-listing.md](google-play-listing.md)
- [x] Pricing decided: **$3.99 USD** both stores (Play can't switch to free later)
- [x] Contact email: **ballewcifer@gmail.com**
- [x] Bundle/package id: `com.ballewcifer.boardgamelibrary` · Apple app id `6802402057`

## Privacy policy
- [x] Policy written → `docs/privacy-policy.html` (canonical source)
- [ ] Confirm it's live at https://ballewcifer.github.io/boardgamelibrary-privacy/ and that the
      hosted copy matches the current `docs/privacy-policy.html` (the two repos are **not**
      auto-synced — copy to the `boardgamelibrary-privacy` repo's `index.html` and push if edited)

## Graphics
- [x] Play app icon 512×512 → `assets/play-store-icon-512.png`
- [x] Play feature graphic 1024×500 → `assets/play-store-feature-graphic-1024x500.png`
- [ ] 📱 Phone screenshots (4–6) — capture per the shot list in [assets/README.md](assets/README.md),
      then send me the raw captures to frame/caption
- [ ] 📱 App Store 6.9" iPhone screenshots (min 3, 1320×2868)
- [ ] 📱 (optional) 13" iPad screenshots — only if marketing tablet support
- [x] App icon 1024×1024 for App Store (Apple masks it) → derived from `assets/icon.png`

## Credentials (secret files — see [credentials-setup.md](credentials-setup.md))
- [x] `credentials/` folder scaffolded locally (gitignored)
- [x] 🔑 iOS App Store Connect API key → `credentials/AuthKey_QZCD3CG6NH.p8` — done and stored in EAS
      (re-stored 2026-09-17 after the previous EAS-side copy went stale)
- [x] 🔑 Google Play service account JSON → `credentials/google-play-service-account.json` — done and
      stored in EAS
- [x] 🔑 iOS one-time signing credentials generated (Distribution Certificate + Provisioning Profile
      exist in EAS, valid through 03 Aug 2027)
- [ ] 🔑 GitHub Actions secret `SENTRY_DSN` present (in addition to `EXPO_TOKEN`, `BGG_APP_TOKEN`)
      for the `store-v*` build workflows

## Console setup (one-time, per store)
### Apple — App Store Connect
- [ ] App record created (Games → Board), ITSAppUsesNonExemptEncryption already set false in app.json
- [ ] App Privacy "nutrition label" answers entered → table in [apple-app-store-listing.md](apple-app-store-listing.md)
- [ ] Age rating questionnaire (expect 4+)
- [ ] Pricing tier closest to $3.99
### Google — Play Console
- [ ] App created, Data safety form → table in [google-play-listing.md](google-play-listing.md)
- [ ] Content rating questionnaire (expect Everyone / PEGI 3)
- [ ] Pricing $3.99 bulk-applied to all countries

## Before ANY release: user data must survive the update
- [ ] `npm run test:migration` passes (upgrades an older-layout library and checks every row is unchanged)
- [ ] Nothing in the diff drops, renames or rewrites existing tables or columns; schema changes are
      additive only (`CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN`)
- [ ] Any new delete path is user-initiated and confirmed, and says plainly what it removes

## Build & submit
This flow has been run successfully through v2.6.7 (2026-09-17) — Android submitted to the `alpha` track,
iOS build uploaded to App Store Connect. Repeat per release:
- [ ] Push a `store-v<version>` tag → CI builds signed `.aab` + `.ipa`, publishes each as a
      prerelease GitHub Release (no `eas submit` in CI — submit is manual below)
- [ ] `npx eas submit --platform android --profile production` (uploads to Play **alpha** track)
- [ ] `npx eas submit --platform ios --profile production` (uploads to TestFlight/App Store Connect)
      — or use `--path <file>` with a `.aab`/`.ipa` downloaded from the CI Release
- [ ] Attach screenshots + metadata in each console
- [ ] **Apple only**: uploading is not the same as publishing. Once Apple finishes processing the
      build (~5–10 min, email notification), go into App Store Connect, attach the build to an app
      version, fill in release notes/compliance, and click **Submit for Review** — nothing in this
      pipeline does that step automatically

## Review-day runbook (mobile v2.8.3)
Barcode scanning is presented as a **beta** feature in every store document (descriptions, promo text,
release notes, review notes, feature PDF). The app labels it beta too as of v2.8.3 (BETA badge on the Scan screen, "(beta)" on the entry points).

Files to paste from, all in this folder unless noted:
| What | Where |
|---|---|
| Apple name, subtitle, promo text, description, keywords, What's New, review notes | [apple-app-store-listing.md](apple-app-store-listing.md) |
| Apple App Privacy answers + age rating | same file, bottom sections |
| Play short/full description, release notes (466/500 chars), Data safety, content rating | [google-play-listing.md](google-play-listing.md) |
| Play icon 512 + feature graphic 1024×500 | [assets/](assets/) |
| Privacy policy URL (hosted copy verified identical to `docs/privacy-policy.html`) | https://ballewcifer.github.io/boardgamelibrary-privacy/ |
| Feature list PDF (updated for v2.8.3) | `docs/Board-Game-Library-Features.pdf` |

Apple, in order:
1. Confirm the v2.8.3 build shows **Valid** in TestFlight (processing takes ~10 min after upload).
2. In the App Store version page, set the version string to **2.8.3** (the draft still says 2.2.8), attach the build.
3. Paste description / promo / keywords / What's New, upload 6.9" screenshots, fill App Privacy + age rating.
4. Review notes: paste the block from the listing doc. Tick "Sign-in not required".
5. **Submit for Review.**

Google, in order:
1. Confirm the v2.8.3 AAB is on the `alpha` track (Play Console → Testing → Closed testing).
2. Store listing: short/full description, graphics, screenshots. Data safety, content rating, pricing.
3. Release notes from the listing doc, then send for review / promote to production.

## After approval
- [ ] Move Android from `alpha` → `production` track when ready (edit `eas.json` or promote in console)
- [ ] Tag matching desktop/web release notes; keep `RELEASE_NOTES.md` current
