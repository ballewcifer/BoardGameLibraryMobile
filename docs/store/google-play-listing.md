# Google Play Store Listing — Board Game Library

## App details

| Field | Value |
|---|---|
| App name | Board Game Library |
| Package name | `com.ballewcifer.boardgamelibrary` |
| Category | Games → Board |
| Tags | board games, tabletop, library, collection tracker |
| Developer name | ballewcifer |
| Pricing | **Paid — $3.99 USD** base price, applied to all countries via Play Console's bulk-apply (decided 2026-08-17; note Google does not allow switching a published paid app to free later) |
| Support URL | https://github.com/ballewcifer/BoardGameLibrary/issues |
| Privacy policy URL | https://ballewcifer.github.io/boardgamelibrary-privacy/ |
| Contact email | ballewcifer@gmail.com |

> **Privacy policy hosting**: since the mobile source repo is private (GitHub Pages for private repos needs a
> paid plan), the policy is hosted from a separate small public repo,
> [ballewcifer/boardgamelibrary-privacy](https://github.com/ballewcifer/boardgamelibrary-privacy), with Pages
> enabled. The canonical source is still `docs/privacy-policy.html` in *this* repo — if you edit the policy,
> copy the updated file to the `boardgamelibrary-privacy` repo's `index.html` and push, since the two aren't
> auto-synced.

---

## Short description (max 80 characters)

```
Sync, search or scan to build your board game lending library and log plays.
```
(76 characters)

---

## Full description (max 4000 characters)

```
Board Game Library turns your board game collection into a real lending library: track who has what, log every play, and sync your catalog straight from BoardGameGeek. On phones, tablets and foldables.

MORE THAN A COLLECTION APP
Sync your whole collection from BoardGameGeek, log every play and see who's winning, lend games out to friends and track what's overdue, and let the Game Picker choose what to play, all from your phone.

KEY FEATURES

📚 Build your library your way
Sync your entire BoardGameGeek collection in one tap, including wishlist, for-trade, and preordered items, not just what you own. Search BGG and add games individually, with results sorted into main games, expansions and promos, or add one by hand with every field editable. Choosing a status is optional. You can also try the barcode scanner (beta): point your camera at a game box and confirm the match. It works from a product database that doesn't recognize every game, so search is always one tap away. Remove games one at a time or in bulk.

⚡ Quick actions on the Dashboard
Log a play, open the Game Picker, check a game out or in, add a game, add a friend, or share your monthly recap, each one tap from the home screen.

🎯 Game Picker
Can't decide what to play? Choose how many players, how much time, how complex, cooperative or competitive, and whether it's a game you haven't played yet. Tap Pick for a suggestion, and Pick again for another. Expansions and promos are left out.

🔄 Real check-out / check-in tracking
Add friends, check games out to them, set due dates, and see at a glance what's out, what's overdue, and what's available.

🎲 Play logging
Log plays with the date, who played, and the winner (or no winner), picked right from that game's player list. Duplicate a play for a rematch. See your group's most-played games, win rates and top winners, and share a recap card of your month or year.

⭐ Favorites, tags, and filters
Switch between cards, a covers-only shelf, and a compact table, and pick the card size. Mark favorites, tag games however you like, and filter your library by player count, play time, complexity, best-at count, tags, cooperative vs. competitive, and more. Mark the games you haven't played yet; they get a corner ribbon until you log a play.

📖 Multiple collections
Track more than one person's collection separately, claim ownership, see who owns each game, and compare two collections side by side: what's shared, what's only in one, and what's only in the other.

📱 Made for big screens and foldables
On a tablet or a foldable's inner screen, Games, Play Log and Friends show the list on one side and the details on the other. Fold or unfold your phone and you stay where you were, even in the middle of logging a play. Forms open beside the game, the Dashboard spreads into columns, and the app keeps clear of the system clock and battery panel.

🔒 Private and offline
Your entire library lives on your device. No account required, no ads. Sync with BoardGameGeek and barcode lookups are entirely optional and only talk to those services directly, never ours. Syncing is read-only: Board Game Library never writes plays, ratings, or collection changes back to your BoardGameGeek account.

💾 Backup & restore
Export your friends, play log, loan history, manually added games, and your favorites, tags, ratings, and custom covers to a file anytime, and restore them on a new device. Your BoardGameGeek games come back with a quick re-sync, then import your backup on top.

Board Game Library pairs with free desktop and self-hosted web apps for the same lending-library data. See the project page for details.

Have feedback or found a bug? Open an issue on GitHub — link in the app's support page.
```

---

## Data Safety section (Play Console form)

Answer the Play Console "Data safety" questionnaire like this — it should match the privacy policy exactly:

**Does your app collect or share any of the required user data types?** → Yes (limited — see below)

| Data type | Collected? | Shared with third parties? | Purpose |
|---|---|---|---|
| Name (of friends you add) | Yes | No | App functionality (checkout tracking) — stored locally only |
| User IDs / account credentials (BGG username/password, optional) | Yes | No¹ | App functionality (read-only BGG sync, including the automatic daily sync — the app never writes back to the BGG account) |
| Photos | Yes | No | App functionality (custom game cover images) — stored locally only |
| Crash logs / diagnostics | Yes | Yes (Sentry) | Analytics (bug diagnosis only — no advertising/marketing use) |
| App activity / analytics | **No** | — | — |
| Location | **No** | — | — |
| Financial info | **No** | — | — |

¹ BGG credentials are sent directly from the user's device to BoardGameGeek.com when the user initiates a sync
(or when the app's daily auto-sync runs, which only happens if the user already configured a BGG username) —
this is the user's own action against a third-party service they chose to use, not data sharing initiated by
this app's developer. Play's form has a note for exactly this case ("data is only transferred as part of a
user-initiated action to a service the user chose") — check that box if available for the BGG credential item.

**Barcode scanning (beta feature)**: the app requests Camera permission only to decode a barcode live on-screen — no photo or
video is captured, saved, or transmitted. The decoded barcode number (not personal data) is sent to
UPCitemdb.com to guess a product name; this generally doesn't need its own Data Safety row, but note it under
"App activity" if Play's questionnaire prompts for outbound network requests.

**Is all of the collected data encrypted in transit?** → Yes (all data stored locally; BGG requests use HTTPS)

**Can users request that data be deleted?** → Yes — in-app "Clear All Data", or simply uninstall the app.

**Data collection is optional?** → Yes — BGG sync and photo selection are both optional features; the app is
fully usable without either.

---

## Content rating questionnaire

This is a utility/board-game-tracking app with no user-generated public content, no violence, no gambling
simulation, and no in-app purchases. Expect an "Everyone" / "PEGI 3" rating from IARC's standard questionnaire
— answer "No" to violence, sexual content, profanity, controlled substances, and gambling; "No" to user-to-user
communication (there's no chat/social feature); "No" to sharing location.

---

## Release notes — "What's new" for a first release (Play limit: 500 characters per language)

```
First release highlights:
• Sync your BoardGameGeek collection or search and add games
• Barcode scanning (beta), still being improved
• Check games out to friends, track what's overdue, log plays and winners
• Cards or table view, with adjustable card size
• Look up any game to see how often and when you've played it
• Mark games you haven't played yet; filter or pick from them
• Remove games one at a time or in bulk
• Backup and restore
• Works offline, no account, no ads
```

### Update notes for v3.0.4 (use on an update; Play limit 500 characters)

```
What's new in 3.0:
• Two-pane layouts for tablets and foldables; fold or unfold without losing your place
• Game Picker: choose players, time, complexity and type, then tap Pick
• Dashboard quick actions, a covers-only Shelf view, and side-by-side collection compare
• See who owns each game; duplicate a play; pick no winner
• Swipe a sheet down to close it; every sheet has an X
• After a BGG sync, remove games no longer in your collection
• Clearer colors and contrast
```

---

## Store graphics checklist

- [x] App icon: 512×512 PNG, no alpha — `docs/store/assets/play-store-icon-512.png` (resized from `assets/icon.png`)
- [x] Feature graphic: 1024×500 PNG — `docs/store/assets/play-store-feature-graphic-1024x500.png`
- [ ] Phone screenshots (retake on 3.0.4): min 2, recommend 4–8, 16:9 or 9:16 aspect, min 320px, max 3840px, JPEG or 24-bit PNG
      (no alpha). **Needs a real device/emulator** — see `docs/store/assets/README.md` for how to capture these.
- [ ] (Optional) Tablet screenshots if `supportsTablet` is being marketed
