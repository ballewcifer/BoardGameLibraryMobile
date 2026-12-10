# Apple App Store Listing — Board Game Library

> **Hold lifted 2026-12-10.** The listing says the app is **optimized for iPhone Duo**; Tim took the Duo screenshots on a
> real iPhone Duo and said "do it", so this document is pushed with 3.0.4.
> `scripts/store-listing/asc_push.py` pushes the text and the review notes; `asc_screenshots.py` uploads the Duo screenshots.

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
Now with two-pane layouts for tablets and foldables, a Game Picker and Dashboard quick actions. Sync BoardGameGeek, lend games, log plays. Offline and private.
```
(159 characters)

---

## Description (max 4000 characters)

```
Board Game Library turns your board game collection into a real lending library: track who has what, log every play, and sync your catalog straight from BoardGameGeek. On phones, tablets and foldables.

MORE THAN A COLLECTION APP
Sync your whole collection from BoardGameGeek, log every play and see who's winning, lend games out to friends and track what's overdue, and let the Game Picker choose what to play, all from your phone.

KEY FEATURES

Build your library your way
Sync your entire BoardGameGeek collection in one tap, including wishlist, for-trade, and preordered items, not just what you own. Search BGG and add games individually, with results sorted into main games, expansions and promos, or add one by hand with every field editable. Choosing a status is optional. You can also try the barcode scanner (beta): point your camera at a game box and confirm the match. It works from a product database that doesn't recognize every game, so search is always one tap away. Remove games one at a time or in bulk.

Quick actions on the Dashboard
Log a play, open the Game Picker, check a game out or in, add a game, add a friend, or share your monthly recap, each one tap from the home screen.

Game Picker
Can't decide what to play? Choose how many players, how much time, how complex, cooperative or competitive, and whether it's a game you haven't played yet. Tap Pick for a suggestion, and Pick again for another. Expansions and promos are left out.

Real check-out / check-in tracking
Add friends, check games out to them, set due dates, and see at a glance what's out, what's overdue, and what's available.

Play logging
Log plays with the date, who played, and the winner (or no winner), picked right from that game's player list. Duplicate a play for a rematch. See your group's most-played games, win rates and top winners, and share a recap card of your month or year.

Favorites, tags, and filters
Switch between cards, a covers-only shelf, and a compact table, and pick the card size. Mark favorites, tag games however you like, and filter your library by player count, play time, complexity, best-at count, tags, cooperative vs. competitive, and more. Mark the games you haven't played yet; they get a corner ribbon until you log a play.

Multiple collections
Track more than one person's collection separately, claim ownership, see who owns each game, and compare two collections side by side: what's shared, what's only in one, and what's only in the other.

Made for big screens and foldables
Optimized for iPhone Duo and iPad. On a tablet or a foldable's inner screen, Games, Play Log and Friends show the list on one side and the details on the other. Fold or unfold your phone and you stay where you were, even in the middle of logging a play. Forms open beside the game, the Dashboard spreads into columns, and the app keeps clear of the system clock and battery panel.

Private and offline
Your entire library lives on your device. No account required, no ads. Sync with BoardGameGeek and barcode lookups are entirely optional and only talk to those services directly, never ours. Syncing is read-only: Board Game Library never writes plays, ratings, or collection changes back to your BoardGameGeek account.

Backup & restore
Export your friends, play log, loan history, manually added games, and your favorites, tags, ratings, and custom covers to a file anytime, and restore them on a new device. Your BoardGameGeek games come back with a quick re-sync, then import your backup on top.

Board Game Library pairs with free desktop and self-hosted web apps for the same lending-library data. See the project page for details.
```
(3,656 characters, limit 4000)

---

## Keywords (max 100 characters, comma-separated, no spaces after commas)

```
board game,boardgame,bgg,tabletop,library,collection,lending,checkout,tracker,foldable,picker
```
(93 characters; swapped barcode/cooperative for foldable/picker)

---

## What's New (release notes) — for v3.0.4

Apple only accepts this field on an update, not on the very first version; if App Store Connect greys it out,
skip it (the description covers the same ground).

```
- Optimized for iPhone Duo: pop-ups and menus stay clear of the clock and battery panel, swipe a sheet down to close it, and every sheet and side panel has an X
- Made for iPhone Duo and iPad: two panes with the list on one side and the details on the other, and you keep your place when you fold or unfold
- New Game Picker: choose players, time, complexity and type, then tap Pick
- New Dashboard quick actions: Log a play, Game picker, Check out, Check in, Add a game, Recap and Add a friend
- New Shelf view (covers only) and side-by-side collection compare
- See who owns each game when you have more than one collection
- Duplicate a play for a rematch; a play can have no winner
- BGG search results are grouped into games, expansions and promos
- Status is now optional when you add a game
- Clearer colors and contrast in every theme
- iPads show two panes in landscape and one column upright
- After a BoardGameGeek sync, remove games that are no longer in your collection
- Covers load faster and still show when you are offline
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

This version is optimized for iPhone Duo. On the inner screen, Games, Play Log and Friends show the list
and the details side by side, and the app keeps clear of the Duo's floating clock and battery panel on
both screens. Folding or unfolding keeps your place, even in the middle of logging a play. We've added
iPhone Duo screenshots for both screens, and we'd be glad for the app to be considered for the App
Store's iPhone Duo collection.
```

---

## Screenshot checklist (3.0.4; redact last names)

- [ ] iPhone 6.9" (1320×2868)
- [ ] iPad 13" (2064×2752) and 11"
- [x] **iPhone Duo outer screen** (1398×2034), up to 10; this is the shot set that must come first
- [x] **iPhone Duo inner screen** (2007×2853 portrait, or 2853×2007 landscape), up to 10, ideally the two-pane Games, Play Log and Friends screens, the wide Dashboard and Compare

Original checklist:

- [ ] 6.9" display (iPhone 16 Pro Max class): 1320×2868 or 2868×1320, min 3 screenshots
- [ ] 13" iPad Pro (if supporting tablet): 2064×2752 or 2752×2064
- [ ] App icon: 1024×1024 PNG, no transparency, no rounded corners (Apple applies the mask)
