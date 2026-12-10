# Roadmap — notes for future releases

Not scheduled to a specific version yet. Each item below is written from Tim's own
description of the desired behavior.

## Games tab

- **"3D Insert" as a long-press bulk option.** The Games tab already supports long-pressing a
  game to select several and apply a bulk action (currently "Mark Unplayed" and "Remove"). Add
  "3D Insert" (toggling `has_insert`) as a third bulk option there, alongside those two.

## Friends

- **Nickname-only friends.** Currently adding a friend requires a first and last name. Support
  adding someone with just a nickname/single name — no last name required.
- **Tap a friend to see what's checked out to them, and check back in from there.** Tapping a
  friend (Friends tab) should show the games currently checked out to that person, with a way
  to check each one back in directly from that screen — instead of having to find the game
  itself to check it in.

## Checkouts

- **Tap a checked-out game to check it back in.** From wherever checked-out games are listed
  (e.g. Dashboard's "Currently Checked Out", or the friend detail screen above), tapping the
  game itself should check it back in, rather than requiring a separate menu/button per row.
- **Label overdue items as "Overdue" in text, not just color.** Overdue is currently conveyed by
  a color/tint alone. Add the word "Overdue" as a visible label too, so it doesn't rely on the
  color scheme alone to communicate status (also an accessibility win — color-only signaling is
  a real barrier for colorblind users).
- **Check out/in a game's expansions alongside it, via checkboxes.** Shipped on desktop
  (v7.1.6): checking out a game that has owned, available expansions shows an "Also check out"
  checklist (unchecked by default — opt in) so they can be checked out together, to the same
  person, with the same due date. Checking a game back in shows an "Also check in" checklist of
  its expansions that are checked out to that *same borrower* (checked by default, since
  returning them together is the common case) — an expansion out to someone else isn't offered.
  Port the same behavior here.

## Bug — confirmed, carried over from a desktop fix

- **Expansions can attach to the wrong base game (e.g. an expansion for "Sail" was linking to
  "Sail Legacy" instead).** Found and fixed on desktop: BGG can cross-link an expansion's page
  to more than one base game (a game and its Legacy edition, for instance), and the parser was
  only ever keeping the *first* one it found in BGG's XML — not necessarily the right one.
  `lib/bgg.ts:135-139` (`baseGameLink()`) has the identical bug — it already even flags this
  exact risk in its own comment ("If a game happens to have more than one, only the first is
  used... double-check against a real synced expansion"). The desktop fix (in `bgg.py` /
  `app.pyw`'s `_save_games_to_db`) collects every candidate BGG returns, then at save time
  prefers whichever one is actually already in the user's library over just "whichever came
  first" — the same approach should port over here.

## Fixed in the repo, not yet shipped to the stores

- **Collections could be added twice when the BGG username differed only by capitalization**
  (e.g. "ballewcifer" and "Ballewcifer"). BGG usernames are case-insensitive but the
  `collections.bgg_username` UNIQUE index isn't, so each spelling got its own collection. Lookups
  in `lib/db.ts` and `lib/backupCore.ts` now match case-insensitively, and the clear-collections
  username comparisons in `app/(tabs)/games.tsx` do too. No merge migration was added, so a
  device that already has both spellings keeps both until one is cleared by hand.
- **New "Stats" view on the Plays tab** (alongside Play Log and Leaderboard): the full most-played
  games list with All time / This year / Last 30 days (tap a game to see its plays), win rate per
  player (plays with a recorded winner, co-op "All" excluded, 3+ plays to be ranked), and plays
  per month for the last 12 months. The logic is in `lib/playStats.ts`.
- **New gold / silver / bronze medal icon** for 1st-3rd place (`components/RibbonBadge.tsx`),
  replacing the navy/red/green rosette on the Leaderboard, Dashboard, and Stats.

### Built, not released yet (foldables and wide screens)

- **Two panes on wide screens** (600 pt and wider: iPad, a foldable's inner screen): Games,
  Play Log and Friends show the list on the left and the picked game or friend on the right.
  `lib/layout.ts` (`useSplit`), `components/GameDetailView.tsx` (the game page, also used by
  `app/game/[id].tsx`), `components/FriendDetailView.tsx`.
- **Quick actions on the Dashboard:** Log a play, Game picker, Check out, Check in (when something is
  out), Add a game, Recap (when plays exist), Add a friend (`app/(tabs)/index.tsx`; `lib/quickActions.ts`
  keeps only the home-screen shortcuts).
- **Game Picker** (`components/FindGameModal.tsx`, and the Games menu's "Game Picker"): criteria then
  Pick / Pick again; skips expansions and promos (`isExpansionOrPromo` in `lib/bgg.ts`).
- **Owned by** on game cards and the game page (`gameOwnerLabels` in `lib/db.ts`), when 2+ collections.
- **Duplicate a play**, **no-winner choice**, **optional status when adding**, **BGG search results
  grouped** into Main games / Expansions / Promos, and **contrast fixes** for every theme.
- **iPhone Duo keep-out strip** on the right (`DUO_KEEP_OUT` in `lib/layout.ts`).
- **Fold and unfold without losing your place:** the list column never remounts, an open Log Play
  or Check Out form is kept in `lib/drafts.ts`, and folding with a game open moves it to its own
  page (and back on unfolding).
- **Game-night Dashboard on wide screens:** stats in one row, cards in two columns (three at
  900 pt and wider).
- **Recap explanations beside the card** on wide screens instead of a sheet over it.
- **Shelf view** in Games (covers only, size adjustable) and **Compare collections side by side**
  (`app/compare.tsx`: only in A / in both / only in B, three columns when wide, tabs on a phone).
- **Forms beside the game:** in the two-pane view, Check Out, Log Play and Edit open over the list
  on the left so the game stays visible on the right.
- Expo SDK 58 (React Native 0.88); iOS builds on the `sdk-58` image (Xcode 27.1, needed to fill
  the iPhone Duo screens).
- 3.0.0 was checked on an Android phone and an iPhone Duo. The Duo store screenshots were retaken
  on 2026-12-10; 3.0.4 still needs a pass on a Duo.
- **3.0.4:** every pop-up keeps clear of the Duo's clock and battery panel (`components/Sheet.tsx`),
  sheets close with a swipe down, and every sheet and two-pane side panel has an X.

### Shipped in v2.8.5 / v2.9.x

- **Fixes (v2.9.2):** the game page reloads after logging a play; the recap screen's buttons clear the
  system bars (safe-area insets in `components/RecapModal.tsx`).
- **Tap a recap number for its definition and list (v2.9.1):** Players, Games, New and H-index show
  what is counted; `tileHelp()` in `lib/recapStats.ts`, sheet in `components/RecapModal.tsx`.
- **Share a recap card (v2.9.0):** Plays > Stats > "Share a recap card". Month or year; tiles, top
  games as covers, plays per day/month, top categories; "Powered by BGG" logo and credit on the image.
  Logic in `lib/recapStats.ts`, drawing in `components/RecapCard.tsx`, picker and sharing in
  `components/RecapModal.tsx`. Not built yet: a **Locations** tile (plays have no location field).
- **Upgrade-safety test:** `npm run test:migration` proves `initDb()` keeps every existing row.

### v2.8.5 details

- **Plays tab buttons no longer wrap.** "Leaderboard" broke onto two lines next to its emoji; the
  Play Log / Leaderboard / Stats buttons now use icons with one-line labels.
- **Android Back no longer exits the app from a tab.** It retraces tabs (Plays back to the tab you
  came from), and a screen can claim it first: Leaderboard/Stats go back to the Play Log and a
  multi-selection on Games is cancelled. On the first tab with nothing to retrace it still leaves
  the app. The registry is `lib/backStack.ts`; the tab history is in `app/(tabs)/_layout.tsx`.
- **Search and filters on Stats:** a search box (game, player, or winner) plus All time / This year /
  Last 30 days, a Game picker and a Friend picker. They apply to all three sections (most played,
  win rate, plays by month), show "N of M plays match", and have a Clear button. With filters on,
  win rate shows every player with a counted play instead of requiring 3.
