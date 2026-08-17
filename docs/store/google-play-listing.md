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
| Support URL | https://github.com/ballewcifer/boardgamelibrary-privacy/issues |
| Privacy policy URL | https://ballewcifer.github.io/boardgamelibrary-privacy/ |
| Contact email | *(required by Play Console even with a support URL — provide one)* |

> **Privacy policy hosting**: since the mobile source repo is private (GitHub Pages for private repos needs a
> paid plan), the policy is hosted from a separate small public repo,
> [ballewcifer/boardgamelibrary-privacy](https://github.com/ballewcifer/boardgamelibrary-privacy), with Pages
> enabled. The canonical source is still `docs/privacy-policy.html` in *this* repo — if you edit the policy,
> copy the updated file to the `boardgamelibrary-privacy` repo's `index.html` and push, since the two aren't
> auto-synced.

---

## Short description (max 80 characters)

```
Your board game collection, lending library, and play tracker — offline.
```
(72 characters)

---

## Full description (max 4000 characters)

```
Board Game Library turns your board game collection into a real lending library — track who has what,
log every play, and sync your catalog straight from BoardGameGeek.

UNLIKE A SIMPLE COLLECTION APP
Most board game apps just catalog what you own. Board Game Library is built for actually lending games out:
check games out to specific people, see what's overdue, and check them back in — all from your phone.

KEY FEATURES

📚 Full library synced from BoardGameGeek
Import your entire BGG collection in one tap — names, images, player counts, playtime, complexity, and more.
Search and add individual games anytime.

🔄 Real check-out / check-in tracking
Add members, check games out to them, set due dates, and see at a glance what's out, what's overdue, and
what's available.

🎲 Play logging
Log plays with the date, who played, and the winner — picked right from that game's player list. Track your
group's most-played games and top winners over time.

⭐ Favorites, tags, and filters
Mark favorites, tag games however you like, and filter your library by player count, play time, complexity,
best-at count, tags, and more.

🎯 "Surprise Me" random picker
Can't decide what to play? Filter by player count, time, and complexity, and let the app pick for you.

📖 Multiple collections
Track more than one person's collection separately, claim ownership, and compare what's shared, unique, or
different between libraries.

🔒 Private and offline
Your entire library lives on your device — no account required, no ads, no analytics. Sync with BoardGameGeek
is entirely optional and only talks to BGG's own servers, never ours.

💾 Backup & restore
Export your full library, history, and play log to a file anytime, and restore it on a new device.

Board Game Library pairs with free desktop and self-hosted web apps for the same lending-library data — see
the project page for details.

Have feedback or found a bug? Open an issue on GitHub — link in the app's support page.
```

---

## Data Safety section (Play Console form)

Answer the Play Console "Data safety" questionnaire like this — it should match the privacy policy exactly:

**Does your app collect or share any of the required user data types?** → Yes (limited — see below)

| Data type | Collected? | Shared with third parties? | Purpose |
|---|---|---|---|
| Name (of members you add) | Yes | No | App functionality (checkout tracking) — stored locally only |
| User IDs / account credentials (BGG username/password, optional) | Yes | No¹ | App functionality (BGG sync) |
| Photos | Yes | No | App functionality (custom game cover images) — stored locally only |
| App activity / analytics | **No** | — | — |
| Location | **No** | — | — |
| Financial info | **No** | — | — |

¹ BGG credentials are sent directly from the user's device to BoardGameGeek.com when the user initiates a sync
— this is the user's own action against a third-party service they chose to use, not data sharing initiated by
this app's developer. Play's form has a note for exactly this case ("data is only transferred as part of a
user-initiated action to a service the user chose") — check that box if available for the BGG credential item.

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

## Store graphics checklist

- [x] App icon: 512×512 PNG, no alpha — `docs/store/assets/play-store-icon-512.png` (resized from `assets/icon.png`)
- [x] Feature graphic: 1024×500 PNG — `docs/store/assets/play-store-feature-graphic-1024x500.png`
- [ ] Phone screenshots: min 2, recommend 4–8, 16:9 or 9:16 aspect, min 320px, max 3840px, JPEG or 24-bit PNG
      (no alpha). **Needs a real device/emulator** — see `docs/store/assets/README.md` for how to capture these.
- [ ] (Optional) Tablet screenshots if `supportsTablet` is being marketed
