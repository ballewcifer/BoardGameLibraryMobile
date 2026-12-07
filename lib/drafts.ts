/** Half-filled forms that must survive their screen being rebuilt, as happens when a foldable
 * is folded or unfolded and the layout switches between one and two panes. Kept in memory
 * only: a draft is cleared when the form is saved or cancelled, and nothing here is written to
 * the database until the user saves. */
const store = new Map<string, unknown>();

export function getDraft<T>(key: string): T | undefined {
  return store.get(key) as T | undefined;
}

export function setDraft<T>(key: string, value: T): void {
  store.set(key, value);
}

export function clearDraft(key: string): void {
  store.delete(key);
}
