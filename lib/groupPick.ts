/** The rule for tapping a friend group's chip in the player picker, kept free of React so it can be tested. */

export interface PickGroup { id: number; names: string[] }

/**
 * Tapping a group that isn't fully chosen adds all of its friends.
 * Tapping one that is fully chosen takes it off: its friends are removed, except anyone who is also in
 * another group that is still fully chosen (groups can overlap).
 * Returns the new set of chosen names; the input is not changed.
 */
export function toggleGroupNames(selected: ReadonlySet<string>, groups: PickGroup[], group: PickGroup): Set<string> {
  const next = new Set(selected);
  if (!group.names.every(n => next.has(n))) {
    for (const n of group.names) next.add(n);
    return next;
  }
  const stillNeeded = new Set(
    groups.filter(g => g.id !== group.id && g.names.every(n => next.has(n))).flatMap(g => g.names));
  for (const n of group.names) if (!stillNeeded.has(n)) next.delete(n);
  return next;
}
