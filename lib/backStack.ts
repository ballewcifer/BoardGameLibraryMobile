/** Lets a tab screen handle the Android Back button for its own sub-views (e.g. Plays > Stats
 * back to the Play Log). The tab layout calls runBackHandlers() first and only falls back to
 * tab history / exiting the app when nothing here claims the press. */
type Handler = () => boolean;

const handlers: Handler[] = [];

export function registerBackHandler(h: Handler): () => void {
  handlers.push(h);
  return () => {
    const i = handlers.indexOf(h);
    if (i >= 0) handlers.splice(i, 1);
  };
}

export function runBackHandlers(): boolean {
  for (let i = handlers.length - 1; i >= 0; i--) {
    if (handlers[i]()) return true;
  }
  return false;
}
