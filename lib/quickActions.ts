/** Dashboard quick actions that land on another tab and start something there (open the Log
 * Play form, show only games that can be checked out, ...). The Dashboard switches tabs and
 * sends the request; the tab that handles it listens with onQuickAction. A request sent before
 * its listener exists is kept until one appears. */
export type QuickAction = 'logPlay' | 'checkOut' | 'checkIn' | 'findGame';

type Listener = (a: QuickAction) => boolean;
const listeners: Listener[] = [];
let pending: QuickAction | null = null;

export function requestQuickAction(a: QuickAction): void {
  for (const l of listeners) if (l(a)) { pending = null; return; }
  pending = a;
}

/** Returns an unsubscribe function. The listener returns true when it handled the action. */
export function onQuickAction(l: Listener): () => void {
  listeners.push(l);
  if (pending && l(pending)) pending = null;
  return () => {
    const i = listeners.indexOf(l);
    if (i >= 0) listeners.splice(i, 1);
  };
}
