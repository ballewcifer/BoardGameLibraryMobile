# Apple App Store Listing — Board Game Library

## App Information (App Store Connect)

| Field | Value |
|---|---|
| App name | Board Game Library |
| Bundle ID | `com.ballewcifer.boardgamelibrary` |
| Primary category | Games → Board |
| Secondary category | Utilities *(optional)* |
| Price | **Paid — $3.99 USD**, matching Google Play (decided 2026-08-17). App Store Connect's Pricing and Availability section uses price *tiers* rather than an exact amount — pick the USD tier closest to $3.99; it auto-converts to other currencies/territories. |
| Support URL | https://github.com/ballewcifer/BoardGameLibrary/issues |
| Marketing URL | *(optional — leave blank)* |
| Privacy Policy URL | https://ballewcifer.github.io/boardgamelibrary-privacy/ |
| Copyright | © 2026 ballewcifer |

---

## Subtitle (max 30 characters)

```
Lending library & play tracker
```
(30 characters)

---

## Promotional text (max 170 characters — editable without a new build)

```
Sync your BoardGameGeek collection, check games in and out to friends, and log plays. Barcode scan (beta). Fully offline and private.
```
(133 characters)

---

## Description (max 4000 characters)

```
Board Game Library turns your board game collection into a real lending library — track who has what, log every play, and sync your catalog straight from BoardGameGeek.

MORE THAN A COLLECTION APP
Board Game Library does it all: sync your whole collection from BoardGameGeek, log every play and see who's winning, lend games out to friends and track what's overdue, and filter your shelf by player count, time, or complexity — all from your phone.

KEY FEATURES

Build your library your way
Sync your entire BoardGameGeek collection in one tap — including wishlist, for-trade, and preordered items, not just what you own — search and add games individually, or add one by hand with every field editable. You can also try the barcode scanner (beta): point your camera at a game box and confirm the match. It works from a product database that doesn't recognize every game, so it's still being improved — search is always one tap away. Remove games one at a time or in bulk whenever your shelf changes.

Real check-out / check-in tracking
Add friends, check games out to them, set due dates, and see at a glance what's out, what's overdue, and what's available.

Play logging
Log plays with the date, who played, and the winner — picked right from that game's player list. Track your group's most-played games and top winners over time.

Favorites, tags, and filters
Switch between cards and a compact table, and pick the card size — larger covers on tablets. Mark favorites, tag games however you like, and filter your library by player count, play time, complexity, best-at count, tags, cooperative vs. competitive, and more. Mark the games you haven't played yet — they get a corner ribbon until you log a play.

"Surprise Me" random picker
Can't decide what to play? Filter by player count, time, complexity, cooperative vs. competitive, or only games you haven't played yet, and let the app pick for you.

Multiple collections
Track more than one person's collection separately, claim ownership, and compare what's shared, unique, or different between libraries.

Private and offline
Your entire library lives on your device — no account required, no ads. Sync with BoardGameGeek and barcode lookups are entirely optional and only talk to those services directly, never ours. Syncing is read-only — Board Game Library never writes plays, ratings, or collection changes back to your BoardGameGeek account.

Backup & restore
Export your friends, play log, loan history, manually added games, and your favorites, tags, ratings, and custom covers to a file anytime, and restore them on a new device. Your BoardGameGeek games come back with a quick re-sync, then import your backup on top.

Board Game Library pairs with free desktop and self-hosted web apps for the same lending-library data — see the project page for details.
```
(2,826 characters — well under the 4000 limit; room to expand later)

---

## Keywords (max 100 characters, comma-separated, no spaces after commas)

```
board game,boardgame,bgg,tabletop,library,collection,lending,checkout,tracker,barcode,cooperative
```
(97 characters — dropped "scanner" as redundant with "barcode" to make room)

---

## What's New (release notes) — for v2.8.3

Apple only accepts this field on an update, not on the very first version; if App Store Connect greys it out,
skip it (the description covers the same ground).

```
- New View button on the Games screen: switch between cards and a compact table, and choose small, medium
  or large cards (large uses the full-size cover art, so it stays sharp on iPad)
- Look up any game on the Plays tab to see how many times you've played it and when; each game's page has a Plays card too
- Mark the owned games you haven't played yet: they get a corner ribbon in your theme's colors, you can filter
  to them, and the Random game picker can choose only from them. Logging a play clears the mark
- Remove games from your library one at a time (Edit → Remove from Library) or in bulk (long-press a game to
  select several)
- Barcode scanning is now labeled beta and matches more games: it cleans up retail product names before
  searching, and BGG search results put the base game ahead of its expansions
- Fixed Log a Play so the Select Game list always opens
- Fixed editing the search box after a barcode scan sometimes showing stale or empty results
- Backups include games you added manually, and the Dashboard explains the restore steps: sync with
  BoardGameGeek first, then import your backup
- Friends can be edited — tap a friend to change their name or add a BoardGameGeek username
- "Sync with BGG" offers the same options everywhere, and the collection filter is multi-select and defaults
  to everything you've synced
- Keyboard and accessibility improvements throughout
```

---

## App Privacy (Nutrition Label) — App Store Connect "App Privacy" section

Answer per data type as follows — this must match the privacy policy:

| Data category | Collected | Linked to user | Used for tracking |
|---|---|---|---|
| Contact Info → Name (friends you add) | Yes | No¹ | No |
| Identifiers → User ID / credentials (optional BGG login) | Yes | No¹ | No |
| User Content → Photos | Yes | No¹ | No |
| Diagnostics → Crash Data (via Sentry) | Yes | No² | No |
| Usage Data | No | — | — |
| Location | No | — | — |
| Contacts | No | — | — |

¹ "Linked to user" in Apple's model means linked to an *identity Apple/you can tie to a person across
services* — since there's no account system and everything stays local to the device, answer **No** for
"linked to identity." All of this data stays on-device; select **"Data Not Linked to You"** as the top-level
answer, and for the "used for tracking" question, answer **No** across the board (no cross-app/cross-site
tracking, no ad networks, no SDKs that track).

² Crash reports (via Sentry) include a stack trace and device/OS/app-version info, but no account or personal
identity — answer **"Data Not Linked to You"** for this item too, and **No** for tracking (Sentry is used
purely for bug diagnosis, not advertising or cross-app tracking).

**Barcode scanning (beta feature) / Camera**: the app requests camera access only to decode a barcode live on-screen — no
photo or video is captured, saved, or transmitted. The decoded barcode number is sent to UPCitemdb.com (a
product lookup service) to guess a product name; this isn't personal data and doesn't need its own App Privacy
row, but you can note it under "Other Data" if Apple's questionnaire prompts for it.

**Third-party SDKs to note if Apple's automated scan flags them**: `fast-xml-parser` is a pure XML parsing
library with no network/tracking behavior — if it's flagged, it's a false positive from the scanner picking up
the package name, not an actual data-collection SDK.

---

## Age rating questionnaire

Same reasoning as the Play content rating: no objectionable content, no user-generated public content, no
gambling, no unrestricted web access. Expect **4+**.

---

## App Review notes (App Store Connect → "App Review Information" → Notes)

Useful to include since the BGG sync feature requires optional credentials and the reviewer won't have a BGG
account:

```
Board Game Library works fully offline without any login. The "Sync with BGG" feature (reachable from the
Dashboard's "Add Games" prompt, or the Games tab → ⋯ menu → Sync with BGG — both open the same screen) is
optional, read-only, and requires a free BoardGameGeek.com account (https://boardgamegeek.com/register) to
test against a real collection — reviewers can skip this and use the "+" button instead to add individual
games by searching BGG's public API, which requires no login. The app never writes back to a BoardGameGeek
account (no plays, ratings, or collection changes are posted to BGG). The same screen also offers an optional
"claim this collection as my own" step, which just adds a named friend and marks them as this device's owner —
no account or credentials of any kind involved.

The app also requests camera access for an optional barcode-scanning feature, which is labeled beta in the app and in our store listing (Games tab → + → Scan a barcode). It is only used to decode a barcode live on-screen — no
photo or video is captured or stored. The decoded number is sent to UPCitemdb.com to guess a product name,
which then pre-fills the BoardGameGeek search. Because product databases don't cover every game, a scan may not
match; tap "Search Manually" to fall back to the same no-login search flow. Everything else in the app works
without granting camera access.
```

---

## Screenshot checklist (assets you'll need to produce — not something I can generate)

- [ ] 6.9" display (iPhone 16 Pro Max class): 1320×2868 or 2868×1320, min 3 screenshots
- [ ] 13" iPad Pro (if supporting tablet): 2064×2752 or 2752×2064
- [ ] App icon: 1024×1024 PNG, no transparency, no rounded corners (Apple applies the mask)
