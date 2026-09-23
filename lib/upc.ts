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

// Filler words safe to drop from a retailer title: articles/connectors that
// never carry the game's identity ("and", "for", "up", "to", "or" catch
// leftover fragments like "and up" once the phrase around them is stripped).
const NOISE = new Set([
  'game', 'games', 'board', 'card', 'edition', 'the', 'a', 'an', 'by',
  'strategy', 'family', 'and', 'for', 'up', 'to', 'or', 'with',
]);

// Marketing text that can appear anywhere in a retailer title, not just at
// the start or end — stripping by position (e.g. "drop the first word")
// guesses wrong whenever the game name itself leads the title, throwing away
// the one word that actually mattered ("Carcassonne Ages 7+ Asmodee" → drop
// "Carcassonne" → "Ages 7+ Asmodee", which BGG obviously can't match).
const NOISE_PATTERNS: RegExp[] = [
  // \b fails right after "+" (neither side is a word character), so these
  // use a negative lookahead instead of a trailing \b to avoid leaving a
  // stray "+" behind — "Ages 7+" must fully disappear, not become "+".
  // Covers "Ages 7+", "Age 8", "Ages 10 and up", "Ages 10 or older".
  /\bages?\s*\d+\s*(?:\+|and\s+up|and\s+older|or\s+up|or\s+older)?(?![a-z0-9])/gi,
  /\b\d+\+(?![a-z0-9])/gi,                   // stray "7+"
  /\b\d+\s*(?:-|–|to)\s*\d+\s*players?\b/gi, // "2-5 players", "3 to 4 players"
  /\bfor\s+\d+\+?\s*players?\b/gi,
  /\bboard\s*game\b/gi,
  /\bcard\s*game\b/gi,
  /\bbase\s*game\b/gi,
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Retailer titles read like "Stonemaier Games Finspan Game" or "Carcassonne
 * Ages 7+ Asmodee", which BGG's search matches poorly. Returns search
 * strings from most to least specific: the raw title, then with known
 * marketing text and the brand removed (wherever they appear), then that
 * result trimmed one word from each end as a last resort.
 */
export function queryVariants(title: string, brand?: string): string[] {
  const out: string[] = [];
  const add = (v: string) => { v = v.replace(/\s+/g, ' ').trim(); if (v && v.length > 1 && !out.includes(v)) out.push(v); };
  add(title);

  // Only a *spaced* dash/pipe/colon ("Catan - 5th Edition") reliably marks a
  // subtitle break. An unspaced colon ("Catan: 5th Edition") is common and
  // was left dangling as its own token ("Catan:") by the word split below —
  // stripped there instead, along with any other stray punctuation per word.
  let t = title.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').split(/\s[-–|]\s/)[0];
  for (const p of NOISE_PATTERNS) t = t.replace(p, ' ');
  if (brand?.trim()) t = t.replace(new RegExp(`\\b${escapeRegExp(brand.trim())}\\b`, 'gi'), ' ');

  const words = t.split(/\s+/)
    .map(w => w.replace(/^[^a-z0-9']+|[^a-z0-9']+$/gi, '')) // drop stray :,.;"' etc. at word edges
    .filter(w => w && !NOISE.has(w.toLowerCase()));
  add(words.join(' '));
  if (words.length > 2) {
    add(words.slice(1).join(' '));
    add(words.slice(0, -1).join(' '));
  }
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
