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

const NOISE = new Set(['game', 'games', 'board', 'card', 'edition', 'the', 'a', 'by', 'strategy', 'family']);

/**
 * Retailer titles read like "Stonemaier Games Finspan Game", which BGG's
 * search matches poorly. Returns search strings from most to least specific:
 * the raw title, then with the brand and filler words removed.
 */
export function queryVariants(title: string, brand?: string): string[] {
  const out: string[] = [];
  const add = (v: string) => { v = v.replace(/\s+/g, ' ').trim(); if (v && !out.includes(v)) out.push(v); };
  add(title);
  let t = title.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').split(/\s[-–|:]\s/)[0];
  if (brand && t.toLowerCase().startsWith(brand.toLowerCase())) t = t.slice(brand.length);
  const words = t.split(/\s+/).filter(w => w && !NOISE.has(w.toLowerCase()));
  add(words.join(' '));
  // Publisher names often lead the title even when the brand field is missing.
  if (words.length > 1) add(words.slice(1).join(' '));
  if (words.length > 2) add(words.slice(2).join(' '));
  return out;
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
