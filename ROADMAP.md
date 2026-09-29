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
