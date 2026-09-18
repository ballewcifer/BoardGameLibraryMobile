# Apple App Store Listing — Board Game Library

## App Information (App Store Connect)

| Field | Value |
|---|---|
| App name | Board Game Library |
| Bundle ID | `com.ballewcifer.boardgamelibrary` |
| Primary category | Games → Board |
| Secondary category | Utilities *(optional)* |
| Price | **Paid — $3.99 USD**, matching Google Play (decided 2026-08-17). App Store Connect's Pricing and Availability section uses price *tiers* rather than an exact amount — pick the USD tier closest to $3.99; it auto-converts to other currencies/territories. |
| Support URL | https://github.com/ballewcifer/boardgamelibrary-privacy/issues |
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
Scan or sync your board game collection from BoardGameGeek, check games in and out to friends, and log plays. Fully offline and private.
```
(140 characters)

---

## Description (max 4000 characters)

```
Board Game Library turns your board game collection into a real lending library — track who has what, log
every play, and sync your catalog straight from BoardGameGeek.

UNLIKE A SIMPLE COLLECTION APP
Most board game apps just catalog what you own. Board Game Library is built for actually lending games out:
check games out to specific friends, see what's overdue, and check them back in — all from your phone.

KEY FEATURES

Three ways to add games
Sync your entire BoardGameGeek collection in one tap — including wishlist, for-trade, and preordered items,
not just what you own — scan a game box's barcode, or search and add games individually — whichever's fastest
for you.

Real check-out / check-in tracking
Add friends, check games out to them, set due dates, and see at a glance what's out, what's overdue, and
what's available.

Play logging
Log plays with the date, who played, and the winner — picked right from that game's player list. Track your
group's most-played games and top winners over time.

Favorites, tags, and filters
Mark favorites, tag games however you like, and filter your library by player count, play time, complexity,
best-at count, tags, cooperative vs. competitive, and more.

"Surprise Me" random picker
Can't decide what to play? Filter by player count, time, complexity, and cooperative vs. competitive, and let
the app pick for you.

Multiple collections
Track more than one person's collection separately, claim ownership, and compare what's shared, unique, or
different between libraries.

Private and offline
Your entire library lives on your device — no account required, no ads. Sync with BoardGameGeek and barcode
lookups are entirely optional and only talk to those services directly, never ours. Syncing is read-only —
Board Game Library never writes plays, ratings, or collection changes back to your BoardGameGeek account.

Backup & restore
Export your friends, play log, loan history, manually added games, and your favorites, tags, ratings, and
custom covers to a file anytime, and restore them on a new device. Your BoardGameGeek games come back with a
quick re-sync, then import your backup on top.

Board Game Library pairs with free desktop and self-hosted web apps for the same lending-library data — see
the project page for details.
```
(1,919 characters — well under the 4000 limit; room to expand later)

---

## Keywords (max 100 characters, comma-separated, no spaces after commas)

```
board game,boardgame,bgg,tabletop,library,collection,lending,checkout,tracker,barcode,cooperative
```
(97 characters — dropped "scanner" as redundant with "barcode" to make room)

---

## What's New (release notes) — template for this version

```
- Fixed the keyboard covering sheets on Android, including the friend picker when checking a game out or
  logging a play — every sheet now lifts above the keyboard and buttons respond on the first tap
- Backups now include games you added manually, and the Dashboard explains the restore steps: sync with
  BoardGameGeek first, then import your backup
- Friends can now be edited — tap a friend to change their name or add a BoardGameGeek username
- Checking a game out to someone new, or logging a play with a new player, now asks for first and last name
  the same way Add Friend does
- Claiming your collection when you sync no longer asks for your name — it's tied to your BGG username
- "Sync with BGG" now offers the same options everywhere you find it — including claiming a collection as
  your own from the Dashboard, not just from the Games tab
- The Games tab's collection filter is now multi-select and defaults to showing everything you've synced
  (owned, wishlist, for trade, etc.) instead of hiding non-owned games until you go looking for them
- Non-owned games (wishlist, for trade, ...) now show their real status with its own color, instead of being
  treated as available to check out
- Fixed a visible glitch when the on-screen keyboard closed on Android — modal content could briefly overlap
  before settling into place
- Accessibility improvements throughout — screen-reader labels on buttons and fields that were missing them,
  larger touch targets, and a consistent way to back out of any screen with the system back gesture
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

**Barcode scanning / Camera**: the app requests camera access only to decode a barcode live on-screen — no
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

The app also requests camera access for an optional barcode-scanning feature (+ button → Scan a barcode). This
is only used to decode a barcode live on-screen — no photo or video is captured or stored. If a barcode doesn't
resolve to a match, tap "Search Manually" to fall back to the same no-login search flow.
```

---

## Screenshot checklist (assets you'll need to produce — not something I can generate)

- [ ] 6.9" display (iPhone 16 Pro Max class): 1320×2868 or 2868×1320, min 3 screenshots
- [ ] 13" iPad Pro (if supporting tablet): 2064×2752 or 2752×2064
- [ ] App icon: 1024×1024 PNG, no transparency, no rounded corners (Apple applies the mask)
