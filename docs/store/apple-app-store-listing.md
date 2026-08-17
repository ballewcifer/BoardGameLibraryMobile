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
Track your board game collection, check games in and out to friends, log plays, and sync straight from BoardGameGeek. Fully offline and private.
```
(144 characters)

---

## Description (max 4000 characters)

```
Board Game Library turns your board game collection into a real lending library — track who has what, log
every play, and sync your catalog straight from BoardGameGeek.

UNLIKE A SIMPLE COLLECTION APP
Most board game apps just catalog what you own. Board Game Library is built for actually lending games out:
check games out to specific people, see what's overdue, and check them back in — all from your phone.

KEY FEATURES

Full library synced from BoardGameGeek
Import your entire BGG collection in one tap — names, images, player counts, playtime, complexity, and more.
Search and add individual games anytime.

Real check-out / check-in tracking
Add members, check games out to them, set due dates, and see at a glance what's out, what's overdue, and
what's available.

Play logging
Log plays with the date, who played, and the winner — picked right from that game's player list. Track your
group's most-played games and top winners over time.

Favorites, tags, and filters
Mark favorites, tag games however you like, and filter your library by player count, play time, complexity,
best-at count, tags, and more.

"Surprise Me" random picker
Can't decide what to play? Filter by player count, time, and complexity, and let the app pick for you.

Multiple collections
Track more than one person's collection separately, claim ownership, and compare what's shared, unique, or
different between libraries.

Private and offline
Your entire library lives on your device — no account required, no ads, no analytics. Sync with BoardGameGeek
is entirely optional and only talks to BGG's own servers, never ours.

Backup & restore
Export your full library, history, and play log to a file anytime, and restore it on a new device.

Board Game Library pairs with free desktop and self-hosted web apps for the same lending-library data — see
the project page for details.
```
(1,864 characters — well under the 4000 limit; room to expand later)

---

## Keywords (max 100 characters, comma-separated, no spaces after commas)

```
board game,boardgame,bgg,tabletop,library,collection,lending,checkout,tracker,geeklist
```
(86 characters)

---

## What's New (release notes) — template for this version

```
- Added a full filter set to the Games list: players, best-at, play time, complexity, tags, expansions, and
  3D-insert filtering
- Fixed a bug where syncing with BoardGameGeek could silently clear your personal rating, comments, and
  best-at-count notes on a game
- Fixed checkout history editing to let you set an exact return time, not just a date
- Added double-tap-to-edit on checkout history entries
```

---

## App Privacy (Nutrition Label) — App Store Connect "App Privacy" section

Answer per data type as follows — this must match the privacy policy:

| Data category | Collected | Linked to user | Used for tracking |
|---|---|---|---|
| Contact Info → Name (members you add) | Yes | No¹ | No |
| Identifiers → User ID / credentials (optional BGG login) | Yes | No¹ | No |
| User Content → Photos | Yes | No¹ | No |
| Usage Data | No | — | — |
| Diagnostics | No | — | — |
| Location | No | — | — |
| Contacts | No | — | — |

¹ "Linked to user" in Apple's model means linked to an *identity Apple/you can tie to a person across
services* — since there's no account system and everything stays local to the device, answer **No** for
"linked to identity." All of this data stays on-device; select **"Data Not Linked to You"** as the top-level
answer, and for the "used for tracking" question, answer **No** across the board (no cross-app/cross-site
tracking, no ad networks, no SDKs that track).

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
Board Game Library works fully offline without any login. The "Sync with BGG" feature (Games tab → ⋯ menu →
Sync with BGG) is optional and requires a free BoardGameGeek.com account (https://boardgamegeek.com/register)
to test against a real collection — reviewers can skip this and use "+ Add Game" instead to add individual
games by searching BGG's public API, which requires no login.
```

---

## Screenshot checklist (assets you'll need to produce — not something I can generate)

- [ ] 6.9" display (iPhone 16 Pro Max class): 1320×2868 or 2868×1320, min 3 screenshots
- [ ] 13" iPad Pro (if supporting tablet): 2064×2752 or 2752×2064
- [ ] App icon: 1024×1024 PNG, no transparency, no rounded corners (Apple applies the mask)
