/**
 * UPCitemdb lookup — turns a scanned barcode into a guessed product name,
 * which is then fed into the existing BGG search (see app/add-game.tsx).
 * There is no barcode database for BGG itself, so this is inherently a
 * best-effort guess, not an exact match — the user always confirms the
 * actual game from BGG search results afterward.
 *
 * Free "trial" tier: 100 requests/day, no signup or API key required.
 * https://devs.upcitemdb.com/
 */
const ENDPOINT = 'https://api.upcitemdb.com/prod/trial/lookup';

export interface UpcLookupResult {
  title: string;
  brand?: string;
}

export async function lookupUpc(code: string): Promise<UpcLookupResult | null> {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ upc: code }),
  });
  if (!res.ok) {
    throw new Error(`UPC lookup failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  if (data.code !== 'OK' || !Array.isArray(data.items) || !data.items.length) {
    return null;
  }
  const item = data.items[0];
  const title = typeof item.title === 'string' ? item.title.trim() : '';
  if (!title) return null;
  return { title, brand: typeof item.brand === 'string' ? item.brand.trim() : undefined };
}
