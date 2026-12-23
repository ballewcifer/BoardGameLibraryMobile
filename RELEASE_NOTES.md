# Release Notes

Covers Desktop/Web **v6.9.6 → v6.10.3** and Mobile **v2.6.2 → v2.7.0** (2026-09-09 to 2026-09-18).

This file is duplicated in the companion [BoardGameLibrary](https://github.com/ballewcifer/BoardGameLibrary) repo (Desktop/Web) since most of this window's work spanned all three platforms.

---

## Friend groups (Mobile v3.2.0, Desktop v8.0.0)

- **Group the friends you play with.** Name a group like "Tuesday crew" and add everyone in it to a play in one tap. Create and edit groups from the Friends tab.
- Removing a group never removes the friends in it. Groups are kept in backups, and your existing library is unchanged.
- **Phones:** the star and trash buttons on each friend are further apart.
- **Desktop:** the recap window is always wide enough for its buttons.

---

## Favorite friends (Mobile v3.1.2, Desktop v7.9.0)

- **Star the friends you play with most.** They are listed in a Favorites section at the top of the Friends list, and come first when you pick players or choose who to lend a game to.
- Favorites are kept in backups. Your existing library is unchanged.
- **Leaderboard:** co-op "All" wins are no longer ranked as if "All" were a player; they are totalled separately.
- **Desktop tables:** Leaderboard and Stats now have column headings and more detail (plays, win %, last win, time played, top winner). Friends shows plays and last played, Lending shows days out, and the Play log gives players and scores more room.

---

## New App Store screenshots (iOS v3.1.1)

No app changes. The app is the same as 3.1.0; this version exists so the App Store screenshots can be updated, which Apple only allows with a new version.

---

## Lending, and one set of Plays filters (Mobile v3.1.0, Desktop v7.8.0)

**History is now Lending.** The last tab shows checkouts only: who has what, what's overdue, and what came back. Its separate Plays list is gone, because the Plays tab already shows every play and can edit them.

**One Lending quick action.** On the Dashboard, Check out and Check in are now one **Lending** button. It asks which you want, or goes straight to Check out when nothing is lent out.

**The Play Log has the Stats filters.** Search, game, friend and time period (all time, this year, last 30 days) now filter the Play Log as well as Stats, and stay set when you switch between them.

---

## iPhone Duo fixes and more (Mobile v3.0.3 and v3.0.4)

**iPhone Duo: pop-ups clear of the battery panel (3.0.4).** Sheets, menus and other pop-ups now keep clear of the Duo's floating clock and battery panel, like the main screens already did. Every pop-up opens through one shared component (`components/Sheet.tsx`).

**Closing things (3.0.4).** Drag a sheet's grab bar down to close it (a short drag springs back). Sheets that had no way out but tapping outside them, such as Add Friend, the pickers, Sync with BGG, Edit Checkout and Log a Play, now have an X. In the two-pane layout, the game and friend panels have an X too, and so do the Check Out, Log Play and Edit forms that open beside a game.

**Smaller changes (3.0.3).**
- iPads split into two panes only in landscape; upright they keep one column.
- After a BoardGameGeek sync, the app offers to remove games that are no longer in your BGG collection.
- Game covers are cached on the device, so they load faster and still show without a connection once seen.

---

## Foldables, Game Picker and more (Mobile v3.0.0 to v3.0.2)

**Two panes on tablets and foldables.** On screens 600 pt and wider (iPad, a foldable's inner screen, the iPhone Duo unfolded), Games, Play Log and Friends show the list on the left and the picked game or friend on the right. Fold or unfold and you stay where you were: an open Log Play or Check Out form is kept, and a game open in a pane moves to its own page and back. Forms (Check Out, Log Play, Edit) open beside the game instead of over it. The Dashboard spreads into two columns (three on very wide screens), and recap explanations show beside the card.

**iPhone Duo.** The Duo draws a floating clock and battery panel over the app. The app now keeps a strip clear on the right of the Duo's screens, so nothing sits under it. Needs iOS builds made on the Xcode 27.1 image so the app fills both screens.

**Game Picker.** From the Dashboard or the Games menu (formerly "Pick a Random Game"): choose players, time, complexity, cooperative or competitive, only games on the shelf, and only games you haven't played, then tap **Pick**. **Pick again** gives another. Expansions and promos are never picked.

**Dashboard quick actions.** Log a play, Game picker, Check out, Check in (when something is out), Add a game, Recap (when you have plays) and Add a friend. "Scan a box" and "Do I own it?" were removed.

**More collection tools.** A **Shelf** view (covers only) next to Cards and Table. **Compare side by side** shows what is only in one collection, in both, and only in the other. **Owned by** now appears on game cards and the game page when you have two or more collections: the claimed owner's first name, else the collection's name.

**Smaller changes.**
- **Duplicate a play** from the Play Log, for a rematch (copy is dated today).
- **No winner:** the winner picker starts with nothing selected and has a "None / no winner" choice at the bottom.
- **Status is optional** when you add a game. Tap a status again to clear it.
- **BGG search results are grouped** into Main games, Expansions and Promos (Add a game, the Games quick add, and the Play Log's game picker).
- **Clearer colors.** Text and buttons now pass the 4.5:1 contrast standard in every theme, including the red one, and back arrows are easier to see.
- Built on Expo SDK 58 (React Native 0.88).

**Your data is safe across updates.** Nothing in 3.0.x drops or rewrites stored data; the only database change is additive. `npm run test:migration` passes.

---

## Fixes (Mobile v2.9.2)

- Logging a play from a game's page now updates the page right away, so the "Not played yet" banner goes away.
- In **Share a recap**, the **Share** and **Done** buttons no longer sit under the Android navigation bar.

---

## Share a recap card (Mobile v2.9.0 and v2.9.1)

**Tap a number to see what it means (v2.9.1).** In the recap preview, tap any number tile for a plain-English definition, and for the lists behind it: **Players** shows each person with their play count, **Games** lists every game played, **New** lists the games first played that period, and **H-index** explains the measure (the most games you played at least that many times each) and shows the games that make up yours. This is in the preview only; the shared picture stays clean.

On the Plays tab, **Stats** now has a **Share a recap card** button. Pick a month or a year and it draws a picture of your plays: totals (plays, games, players, new games, H-index, and hours), your most played games as cover art with a play count on each, plays per day or per month, and your top categories. Share it from the phone's share sheet. The cover art is shown whole, the card follows your color theme, and it carries the "Powered by BGG" logo and a credit to BoardGameGeek, which BGG's terms require on anything shared publicly.

Tiles with no data are left out instead of shown empty. In particular, **Hours** only appears when at least half of that month's plays have a duration, because a total from a few logged plays would badly undercount.

**Your data is safe across updates.** Nothing in this version changes how plays, loans, friends or collections are stored. An automated test (`npm run test:migration`) loads a library laid out the way an older version left it, fills it with plays, loans, friends and collections, runs the app's upgrade code twice, and confirms every value is unchanged.

Also: the "Clear collections" warning now says what actually happens (games with logged plays stay, so play history is kept).

## Play stats, medals and Back button (Mobile v2.8.4 and v2.8.5)

v2.8.4 was built but never uploaded to the stores, so v2.8.5 is the first release with everything below.

**Android Back button.** Back used to exit the app from any tab. It now retraces your steps: Leaderboard and Stats go back to the Play Log, a multi-selection on Games is cancelled, and a tab goes back to the tab you came from. On the first tab with nothing left to go back to, it still leaves the app. The Play Log / Leaderboard / Stats buttons also no longer wrap onto two lines.

**Search and filters on Stats.** A search box (game, player or winner), the All time / This year / Last 30 days chips, and Game and Friend pickers narrow all three sections at once, with a "N of M plays match" count and a Clear button. With filters on, win rate shows every player with a counted play instead of requiring 3.

The Plays tab has a new **Stats** view next to Play Log and Leaderboard. **Most played games** ranks every game you've logged, with All time, This year and Last 30 days; tap a game to see its plays. **Win rate** shows each player's wins out of the plays that had a recorded winner (co-op "All" results are left out, and a player needs at least 3 such plays to be ranked, so one lucky game can't top the list). **Plays by month** shows the last 12 months. First, second and third place now get gold, silver and bronze medals instead of the old rosette, on the Leaderboard, the Dashboard and the new Stats lists.

Also fixed: syncing a BoardGameGeek username with different capitalization ("ballewcifer" vs "Ballewcifer") no longer creates a second copy of the same collection. Collections that were already duplicated stay as they are until you clear one.

## Cards or table, and card size (Mobile v2.8.3)

The Games screen picked its layout from your screen width and gave you no way to change it. There's now a **View** button (grid icon, top right): switch between **Cards** and a compact **Table**, and pick **Small**, **Medium** or **Large** cards. Large cards are bigger and use the full-size cover art, so they stay sharp on a tablet; Small fits more on screen. On wide screens the table adds Rating and Plays columns. Your choice is remembered, and it works the same on Android and iOS.

## Play history for a game (Mobile v2.8.2, Desktop and Web v7.1.2)

Look up any game and see how many times you've played it and when. On mobile, the Plays tab has a **Look up a game** field: pick a game (even one you've never played) to see "Played 6 times", the last and first play dates, and just that game's plays. A game's own page now has a **Plays** card with the count, last-played date, and recent play dates with the winner. Desktop and web get the same summary line and Plays section.

## Barcode scanning is labeled beta (Mobile v2.8.1)

The Scan Barcode screen now shows a BETA badge and a note that it can't recognize every game, and the entry points say "(beta)". Search by name is always one tap away.

## "In Collection" games no longer import as Owned (Mobile v2.8.1, Desktop and Web v7.1.1)

BoardGameGeek keeps a game in your collection, with no checkbox ticked, when you only rated, commented on, or played it. Sync used to read "no status" as **Owned**, so those games showed up as Available and could be checked out. They now import as **In Collection**, which is not owned, and you can set any status you like from the game's Edit screen. If BGG lists the same game in more than one collection row, the statuses are now combined (Owned still wins) instead of the last row deciding. Sync again to correct games that were already imported this way.

## Games you haven't played yet (Mobile v2.8.0, Desktop and Web v7.1.0)

Mark the owned games you haven't played yet, so they're easy to find and get to the table.
- **You choose which games.** Nothing is marked automatically, because a game with no logged plays may have been played before you started using the app. Mark one game from its Edit screen ("Not played yet"), or select several and use **Unplayed** (mobile), the right-click menu (desktop), or the bulk bar (web). Selecting only marked games flips the same button to **Played**, which clears the mark.
- **It shows.** Marked games get a corner ribbon reading UNPLAYED on the Games screen (mobile and web; a marker column on desktop), colored from your theme, and a "Not played yet" banner on the game's page.
- **It clears itself.** Logging a play for a marked game removes the mark. A game that already has a logged play, or one you don't own, can't be marked.
- **Filters.** A "Not played yet" filter on the Games screen, and an "Only games I haven't played" option in the Random game picker.
- **Backups** include the mark; restoring one never marks a game that has plays.

## Bulk remove (Mobile v2.7.8)

Select mode on the Games tab (long-press a game) now removes games instead of marking 3D inserts. Select any number of games, tap **Remove from Library**, and confirm; the warning matches the single-game remove (check-out history and play logs for those games are deleted, BGG is untouched, and synced games return on the next sync). The 3D-insert flag is still editable per game under Edit.

## Remove a game from the library (Mobile v2.7.7)

There was no way to delete a game from the library on mobile — the database function existed but nothing in the app called it. **Edit** on a game's detail screen now has a **Remove from Library** option, with the same warning desktop uses: it deletes that game's check-out history and play logs from the app, but doesn't touch BGG — a synced game reappears on the next sync if it's still in your BGG collection.

## Barcode search still unreliable (Mobile v2.7.7)

Three more fixes based on real tester feedback:
- **"Catan : 5th for and up"** — an unspaced colon ("Catan: 5th Edition") wasn't recognized as a subtitle break, and "Ages 10 and up" wasn't recognized as filler, so both survived into the search box as junk. Both are now stripped, along with other stray punctuation.
- **Editing the box after a failed scan match and re-searching still failed, but starting fresh always worked** — a real race condition: the slow barcode-triggered search (which retries for several seconds when BGG is busy) could finish *after* a newer manual search and overwrite its correct results with its own stale, empty ones. Only the most recently started search can now update the screen.
- **"The Night Cage" ranked below its own expansions** — the base-game-vs-expansion signal from BGG's search results turned out to be unreliable, so ranking now treats a name match with a leading "The" ignored as exact, which reliably favors the base game without depending on that signal.

## Barcode scan → add game (Mobile v2.7.5, fixed further in v2.7.6)

Scanning a barcode now finds the game reliably. Retailer titles like "Stonemaier Games Finspan Game" matched nothing on BoardGameGeek, and the screen gave no hint why, so Search looked broken. The search now retries with the brand and filler words stripped, jumps straight to the confirm step on a single match, shows an **Add** button on every result, and says so when nothing matched.

v2.7.5's word-stripping assumed junk words (brand, age rating) led the title; when the game name led instead ("Carcassonne Ages 7+ Asmodee"), it dropped the game name and kept the junk. v2.7.6 strips age ratings, player counts, and the brand name wherever they appear instead of guessing by position.

## Search relevance (Mobile v2.7.6)

BGG search results were sorted newest-first with no other ranking, so a popular base game could be buried below every expansion and reprint that matched the same word. Results now rank by how closely the name matches your search, then favor base games over expansions, with newest-first only as a final tiebreaker.

## Log Play game picker (Mobile v2.7.6)

The "Select Game" step of Log a Play could fail to open — two separate modal screens could end up visible at once, which iOS doesn't handle reliably. The picker is now part of the same modal as the rest of the form instead of a second one stacked on top.

---

## BGG collection status (Owned / Wishlist / For Trade / etc.)

- Sync now imports your BoardGameGeek collection's real status per game, not just what you own — reviewable and overridable on every platform's Add/Edit Game screen, and shown on the detail view when it isn't the default "Owned." A manual override is protected from being silently overwritten by the next sync. (Mobile v2.6.2, Desktop v6.10.2, Web v6.10.2)
- **Mobile**: the Games tab's collection-status filter is now multi-select — tap any combination of Owned/Wishlist/For Trade/etc. on or off, instead of picking one at a time. It also now **defaults to "All"** instead of "Owned," so newly-synced wishlist/for-trade items aren't hidden until you go looking for them; the "All" chip is listed first. (v2.6.6, v2.6.7)
- **Mobile**: only owned games are ever loanable — the "Available" badge, the Available filter, "only available" in the random picker, and Check Out no longer apply to non-owned games. Non-owned games show their real status instead (Wishlist, For Trade, …), each with its own color, applied consistently everywhere a status appears. (v2.6.5)
- **Mobile**: "Clear Collections" now removes all synced games regardless of status, not just owned ones. (v2.6.3)

## Sync with BGG — now consistent everywhere (Mobile)

The Dashboard's "Sync with BGG" used to be a stripped-down, username-only shortcut with no password field and no way to claim a collection — different from the full version on the Games tab. Both entry points now share one component and offer the exact same fields and behavior, including the optional "claim this collection as my own" step. (v2.6.7)

## Friends (Mobile)

- **One sheet for adding a friend everywhere.** Adding a friend, checking a game out to someone new, and logging a play with a new player now all ask for first and last name the same way — previously Check Out and Log Play took one typed string and guessed where to split it. (v2.6.9)
- **Edit friends**: tap a friend on the Friends tab to change their name or add a BoardGameGeek username later. The Add Friend sheet on that tab also has an optional BGG username (reference only — no collection import yet). (v2.6.9)
- **Claiming your collection when you sync no longer asks for your name** and no longer creates a friend as a side effect — it's tied to the BGG username you're syncing with. Friends are only created from Add Friend, Check Out, or Log Play. (v2.6.8)

## Backup & restore (Mobile)

- Backups now include **manually added games**, which have no BoardGameGeek record to re-sync from and were previously lost on a reinstall. Older backup files still import; they just don't contain manual games. (v2.6.10)
- The Dashboard now explains the restore order: export a backup and save it off the phone before reinstalling; after reinstalling, **sync with BoardGameGeek first, then import** — plays, loans, and per-game details only attach to games already in your library. (v2.6.10)
- Friends' BGG usernames are included in backups. (v2.6.9)

## Adding games

- **Mobile**: a genuine manual-entry flow ("Add Manually") where every field is editable by hand, not just whatever BGG provides — separate from "Add from BGG" search. Both flows, plus BGG sync, let you set the collection status up front. (v2.6.3)
- Fixed a bug where BGG search could fail with an authentication error after certain updates — an embedded app token now always takes priority over a stale one from an older build. (Mobile v2.6.3)

## Cooperative / Competitive game type

Desktop and Web now match the mobile app: auto-detected from BoardGameGeek's mechanics data on every sync or add, editable per game, usable as a filter and in the random-game picker, and protected from being overwritten by a future sync once manually set. (Desktop/Web v6.10.0)

## Expansions link to their base game

Desktop and Web now match the mobile app: an expansion's page shows "Expansion for X," and the base game's page shows "Expansions You Own." (Desktop/Web v6.10.1)

## Complete backups

Backup & restore now includes custom cover photos, best-player counts, and Cooperative/Competitive settings — previously left out of exported backups. (Mobile — already covered; Desktop/Web v6.10.1)

## Checkout friend picker

Desktop and Web's Check Out screen now use the same type-or-pick autocomplete friend picker that Log Play already used, instead of a plain dropdown — a new name auto-creates the friend at checkout time. Also fixed both platforms hiding Check Out entirely when zero friends existed yet. (Desktop/Web v6.9.6)

## Bug fixes

- Clearing a collection that was synced from a BGG username now also forgets that username, so a later manual sync can't silently recreate the collection you just cleared. (Desktop/Web v6.9.7 — matches an earlier mobile fix)
- **Mobile**: fixed a launch crash on iOS caused by a couple of native modules being built against mismatched versions of a shared library; also fixed "Set Image" silently missing a required permission description that would have crashed it on iOS regardless. (v2.6.2)
- **Mobile**: fixed a FlatList layout bug where a single search/filter result stretched to fill the whole row instead of sizing to one column. (v2.6.5)
- Fixed `upsertGame` occasionally being able to silently wipe an existing game's real BGG status back to unset. (Mobile v2.6.3/v2.6.5, matching fix applied on Desktop/Web)
- **Mobile**: fixed the on-screen keyboard covering sheets on Android. The Friend picker in Check Out and Log Play was the worst case: its "add a new friend" field sat at the very bottom of a short sheet, so opening the keyboard hid the whole sheet. Every sheet and form with a text field now lifts above the keyboard, the picker's add field moved to the top, and the shared sheets leave room for the phone's navigation bar. Also, tapping a button, list row, or game card while the keyboard was open only closed the keyboard first and needed a second tap; that now works on the first tap everywhere, and the Check Out and Edit Checkout sheets scroll instead of cutting fields off. (v2.7.0)
- Fixed the Android keyboard-close animation causing modal sheet content to visibly compress and overlap for a frame before snapping into place — was most visible in the Sync with BGG sheet, then found and fixed across every remaining modal that had it. (Mobile, mid-window)

## Accessibility

A pass across every platform:

- **Mobile**: added missing screen-reader labels/roles to icon-only buttons, search fields, and save/cancel buttons; fixed a checkbox/switch role mismatch; enlarged an under-sized touch target; announced the disabled state on "saving…" buttons; gave the iOS date-picker sheet the same Escape/back-close behavior every other modal already had. (v2.6.7)
- **Desktop**: every dialog now closes on Escape (previously only one did); enlarged a too-small touch target on the filter-chip dismiss button. (v6.10.3)
- **Web**: modal dialogs now trap Tab focus instead of letting it escape into the page behind them; fixed a multi-select checkbox that was invalid HTML (nested inside a link, confusing keyboard/screen-reader focus order); fixed a toggle button's screen-reader label going stale when its visible text changed; added missing screen-reader text to a favorite-star badge; added a visible "Overdue" tag next to the Dashboard's overdue rows, which previously relied on red text color alone; fixed the win-leaderboard's medal icons replacing the numeric rank instead of decorating it, and made the leaderboard toggle announce its expanded/collapsed state. (v6.10.3)

## Store distribution (Mobile)

**Correction from the previous notes**: store submission is **not** fully automated. CI (triggered by a `store-v*` tag) builds and signs the Android App Bundle and iOS build and attaches them to a GitHub Release — it does not upload them to Google Play or App Store Connect. That upload step is still a manual `eas submit` run per platform, using credentials stored in EAS (or a local key file as a fallback). Apple's actual "Submit for Review" click, to publish a version live, is a separate manual step in App Store Connect that nothing in this pipeline performs.
