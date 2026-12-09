/**
 * BGG XML API v2 client — React Native compatible.
 * Uses fast-xml-parser instead of DOMParser (which doesn't exist in RN).
 */
import { XMLParser } from 'fast-xml-parser';

const BASE = 'https://boardgamegeek.com/xmlapi2';
const UA   = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36';
// The app's BGG token is embedded at build time and is always used when a caller doesn't
// pass one, so no screen can forget it and hit BGG's 401 (the barcode/Add-from-BGG screen once did).
const EMBEDDED_TOKEN = process.env.EXPO_PUBLIC_BGG_TOKEN ?? '';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '_',
  parseAttributeValue: true,
  parseTagValue: true,
  // Always treat these as arrays even if only one element
  isArray: (name) => ['item', 'link', 'name', 'rank'].includes(name),
});

// ── HTTP ──────────────────────────────────────────────────────────────────────

// withCookies must be true for collection requests (session cookies from loginBgg).
// Public endpoints (/search, /thing) must use 'omit' — stale cookies cause 401.
async function fetchXml(url: string, attempts = 10, token?: string, withCookies = false): Promise<any> {
  for (let i = 0; i < attempts; i++) {
    const headers: Record<string, string> = { 'User-Agent': UA };
    const bearer = token || EMBEDDED_TOKEN;
    if (bearer) headers['Authorization'] = `Bearer ${bearer}`;
    const res = await fetch(url, { headers, credentials: withCookies ? 'include' : 'omit' });
    if (res.status === 202) {
      // BGG is queuing the request — wait and retry
      await new Promise(r => setTimeout(r, 3000));
      continue;
    }
    if (res.status === 200) {
      const text = await res.text();
      const doc = parser.parse(text);
      // BGG sometimes returns 200 with a <message> element while still
      // processing the request (same as 202 semantically). Retry if so.
      if (doc?.message && !doc?.items && !doc?.item) {
        await new Promise(r => setTimeout(r, 3000));
        continue;
      }
      return doc;
    }
    const body = await res.text().catch(() => '');
    throw new Error(`BGG HTTP ${res.status}${body ? ' — ' + body.slice(0, 120) : ''}`);
  }
  throw new Error('BGG is still processing — wait a moment and try again.');
}

// ── BGG login ─────────────────────────────────────────────────────────────────

export async function loginBgg(username: string, password: string): Promise<void> {
  // BGG's login API expects JSON — form-urlencoded is rejected silently
  const res = await fetch('https://boardgamegeek.com/login/api/v1', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
    body: JSON.stringify({ credentials: { username, password } }),
    credentials: 'include',
  });
  if (!res.ok) {
    const msg = res.status === 400
      ? 'Wrong username or password.'
      : `BGG login failed (HTTP ${res.status}).`;
    throw new Error(msg);
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

// BGG double-encodes HTML entities in its XML (e.g. "Aeon&amp;#039;s End",
// "&amp;ldquo;…&amp;rdquo;"). The XML parser strips one layer, leaving raw
// entities like &#039; / &ldquo; / &mdash; in the text. Decode those here.
const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…',
  lsquo: '‘', rsquo: '’', sbquo: '‚',
  ldquo: '“', rdquo: '”', bdquo: '„',
  laquo: '«', raquo: '»', copy: '©', reg: '®',
  trade: '™', deg: '°', middot: '·', bull: '•',
  frac12: '½', frac14: '¼', frac34: '¾',
  aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó',
  uacute: 'ú', ntilde: 'ñ', uuml: 'ü', ouml: 'ö',
  auml: 'ä', agrave: 'à', egrave: 'è', acirc: 'â',
  ecirc: 'ê', ccedil: 'ç', szlig: 'ß', euml: 'ë',
};

export function decodeEntities(s?: string): string | undefined {
  if (s == null) return s;
  let out = String(s);
  // Two passes covers BGG's double-encoding; it's a no-op once clean.
  for (let pass = 0; pass < 2; pass++) {
    if (!out.includes('&')) break;
    out = out
      .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
      .replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (m, n) => NAMED_ENTITIES[n] ?? m);
  }
  return out;
}

function strVal(obj: any): string | undefined {
  if (obj == null) return undefined;
  if (typeof obj === 'string') return obj;
  if (typeof obj === 'number') return String(obj);
  return obj._value != null ? String(obj._value) : undefined;
}

function numVal(obj: any): number | undefined {
  if (obj == null) return undefined;
  const v = typeof obj === 'number' ? obj : obj._value;
  const n = parseFloat(String(v));
  return isNaN(n) ? undefined : n;
}

function linkValues(items: any[], type: string): string[] {
  return (items || [])
    .filter((l: any) => l._type === type)
    .map((l: any) => decodeEntities(String(l._value ?? '')) ?? '')
    .filter(Boolean);
}

/**
 * An expansion's own BGG page lists a "boardgameexpansion" link back to its
 * base game, marked `inbound="true"` (BGG's convention for "this link points
 * the other way" — i.e. the base game is the one that actually lists this
 * item as its expansion). If a game happens to have more than one, only the
 * first is used. Not verifiable against live BGG data from this environment
 * (network access to BGG is blocked here) — based on BGG's documented XML
 * API v2 behavior, so double-check against a real synced expansion.
 */
function baseGameLink(items: any[]): { id: number; name: string } | undefined {
  const l = (items || []).find((x: any) => x._type === 'boardgameexpansion' && x._inbound);
  if (!l || !l._id) return undefined;
  return { id: Number(l._id), name: decodeEntities(String(l._value ?? '')) ?? '' };
}

// BGG's collection status flags, in the order we resolve a single "primary"
// status when more than one is set at once (e.g. a game can be own=1 AND
// fortrade=1 simultaneously — "I own it but I'll trade it"). Owning it is
// always the most useful single label; after that we favor flags that
// represent active intent over passive history ("prevowned").
//
// 'incollection' is not a BGG flag: it marks a game BGG lists as "In
// Collection" with NO checkbox ticked (BGG keeps such rows for games you only
// rated, commented on or played). It is last so any real flag wins, and it is
// deliberately NOT owned — before this, a row with no flag was imported as
// Owned and could be checked out.
export const STATUS_FLAGS = ['own', 'fortrade', 'preordered', 'wanttobuy', 'wanttoplay', 'wishlist', 'prevowned', 'want', 'incollection'] as const;
export type BggStatus = typeof STATUS_FLAGS[number];

export const STATUS_LABELS: Record<BggStatus, string> = {
  own: 'Owned',
  fortrade: 'For Trade',
  preordered: 'Preordered',
  wanttobuy: 'Want to Buy',
  wanttoplay: 'Want to Play',
  wishlist: 'Wishlist',
  prevowned: 'Previously Owned',
  want: 'Want',
  incollection: 'In Collection',
};

// Badge colors for each non-"own" status, so they visually stand apart from
// each other and from the Available/Out/Overdue loan badge (green/amber/
// red) an owned game gets instead. Fixed across all UI color themes, same
// as the app's other status colors (see lib/theme.ts's NEUTRALS comment) —
// these aren't part of the swappable navy/blue brand palette.
// 'own' is included only for type completeness; it's never used for a badge
// (owned games use the loan-status badge system instead).
export const STATUS_COLORS: Record<BggStatus, { bg: string; text: string }> = {
  own:        { bg: '#E6F4EA', text: '#1E6E32' },
  wishlist:   { bg: '#F3E8FF', text: '#6D28D9' }, // purple
  fortrade:   { bg: '#CCFBF1', text: '#0F766E' }, // teal
  preordered: { bg: '#E0E7FF', text: '#4338CA' }, // indigo
  wanttobuy:  { bg: '#FCE7F3', text: '#BE185D' }, // pink
  wanttoplay: { bg: '#CFFAFE', text: '#0E7490' }, // cyan
  prevowned:  { bg: '#F1F5F9', text: '#475569' }, // slate
  want:       { bg: '#FFEDD5', text: '#C2410C' }, // orange
  incollection: { bg: '#E2E8F0', text: '#334155' }, // cool gray
};

function resolveStatus(flags: Partial<Record<BggStatus, boolean>>): BggStatus | undefined {
  return STATUS_FLAGS.find(f => flags[f]);
}

function primaryName(names: any[]): string {
  if (!names?.length) return '';
  const primary = names.find((n: any) => n._type === 'primary');
  const n = primary ?? names[0];
  return decodeEntities(String(n._value ?? n['#text'] ?? '')) ?? '';
}

function ensureHttps(url?: string): string | undefined {
  if (!url) return undefined;
  return url.startsWith('//') ? `https:${url}` : url;
}

// ── Search ────────────────────────────────────────────────────────────────────

export interface SearchResult {
  bgg_id: number;
  name: string;
  year?: number;
  is_expansion: boolean;
}

export async function searchGames(query: string, token?: string): Promise<SearchResult[]> {
  const params = new URLSearchParams({ query, type: 'boardgame,boardgameexpansion' });
  const doc = await fetchXml(`${BASE}/search?${params}`, 8, token);
  const items: any[] = doc?.items?.item ?? [];
  const results: SearchResult[] = items.map((item: any) => ({
    bgg_id: item._id,
    name:   primaryName(item.name),
    year:   numVal(item.yearpublished),
    is_expansion: item._type === 'boardgameexpansion',
  })).filter(r => r.bgg_id && r.name);

  // BGG's search API returns neither relevance nor popularity, so plain
  // newest-first buried base games under every expansion and reprint that
  // shared a word with the query — e.g. searching "Night Cage" left the
  // base game ranked below its own expansions and a promo. `is_expansion`
  // above (from the search result's bare "type" attribute) isn't reliable
  // enough on its own to fix that: BGG's real expansion status comes from a
  // link relationship (see fetchGameDetails below), and plenty of expansion
  // products are typed "boardgame" in search results anyway. So rank mainly
  // by name closeness instead, ignoring a leading article — "The Night
  // Cage" is an exact match for "night cage", while "The Night Cage:
  // Shrieking Hollow" is only a loose one — with is_expansion and year as
  // tiebreakers when names are equally close.
  const stripArticle = (s: string) => s.replace(/^(?:the|an?)\s+/i, '');
  const q = stripArticle(query.trim().toLowerCase());
  const relevance = (name: string) => {
    const n = stripArticle(name.toLowerCase());
    if (n === q) return 0;
    if (n.startsWith(q)) return 1;
    if (n.includes(q)) return 2;
    return 3;
  };
  return results.sort((a, b) =>
    relevance(a.name) - relevance(b.name) ||
    Number(a.is_expansion) - Number(b.is_expansion) ||
    (b.year ?? 0) - (a.year ?? 0)
  );
}

// ── Sectioning search results ─────────────────────────────────────────────────

export type ResultKind = 'game' | 'expansion' | 'promo';
export interface ResultSection { key: ResultKind; title: string; data: SearchResult[] }

/** BGG has no "promo" type, so promos are recognised by name. Its expansion type is unreliable
 * too (plenty of expansions come back typed as games), so a name that says "Expansion" counts. */
/** True for a library game that is an expansion or a promo (by BGG's flag or its name), so the
 * pickers can leave it out. */
export function isExpansionOrPromo(g: { name: string; is_expansion?: number | boolean | null }): boolean {
  return !!g.is_expansion || /\bpromos?\b|\bpromotional\b|\bexpansion\b/i.test(g.name);
}

export function resultKind(r: SearchResult): ResultKind {
  if (/\bpromos?\b|\bpromotional\b/i.test(r.name)) return 'promo';
  if (r.is_expansion || /\bexpansion\b/i.test(r.name)) return 'expansion';
  return 'game';
}

/** Search results split into Main games, Expansions and Promos, in that order (empty sections are
 * left out). Within each section the order is the search's own, most relevant first. */
export function groupSearchResults(results: SearchResult[]): ResultSection[] {
  const titles: Record<ResultKind, string> = { game: 'Main games', expansion: 'Expansions', promo: 'Promos' };
  return (['game', 'expansion', 'promo'] as ResultKind[])
    .map(key => ({ key, title: titles[key], data: results.filter(r => resultKind(r) === key) }))
    .filter(sec => sec.data.length > 0);
}

// ── Game details ──────────────────────────────────────────────────────────────

export interface GameDetails {
  bgg_id: number;
  name: string;
  year?: number;
  image_url?: string;
  thumbnail_url?: string;
  min_players?: number;
  max_players?: number;
  min_playtime?: number;
  max_playtime?: number;
  playing_time?: number;
  min_age?: number;
  weight?: number;
  avg_rating?: number;
  description?: string;
  categories: string[];
  mechanics: string[];
  designers: string[];
  publishers: string[];
  is_expansion: boolean;
  base_game_id?: number;
  base_game_name?: string;
  bgg_status?: BggStatus;
}

/**
 * BGG tags cooperative games as a mechanic ("Cooperative Game",
 * "Semi-Cooperative Game") rather than a separate field, so this is derived
 * from mechanics rather than needing its own lookup. Returns 1 (cooperative),
 * 0 (competitive), or null if mechanics data isn't available at all (e.g. a
 * manually-added game with no BGG match) — a caller should leave the game's
 * existing value alone in that case rather than treat it as "competitive".
 */
export function deriveCooperative(mechanics: string[] | undefined): 0 | 1 | null {
  if (!mechanics || !mechanics.length) return null;
  return mechanics.some(m => /cooperative/i.test(m)) ? 1 : 0;
}

export async function fetchGameDetails(bggId: number, token?: string): Promise<GameDetails | null> {
  const doc = await fetchXml(`${BASE}/thing?id=${bggId}&stats=1`, 10, token);
  const items: any[] = doc?.items?.item ?? [];
  const item = items[0];
  if (!item) return null;

  const links: any[] = item.link ?? [];
  const ratings = item.statistics?.ratings ?? item.stats?.rating ?? {};
  const base = baseGameLink(links);

  return {
    bgg_id:        item._id,
    name:          primaryName(item.name),
    year:          numVal(item.yearpublished),
    image_url:     ensureHttps(typeof item.image === 'string' ? item.image : item.image?.['#text']),
    thumbnail_url: ensureHttps(typeof item.thumbnail === 'string' ? item.thumbnail : item.thumbnail?.['#text']),
    min_players:   numVal(item.minplayers),
    max_players:   numVal(item.maxplayers),
    min_playtime:  numVal(item.minplaytime),
    max_playtime:  numVal(item.maxplaytime),
    playing_time:  numVal(item.playingtime),
    min_age:       numVal(item.minage),
    weight:        numVal(ratings.averageweight),
    avg_rating:    numVal(ratings.average),
    description:   typeof item.description === 'string' ? decodeEntities(item.description)!.slice(0, 2000) : undefined,
    categories:    linkValues(links, 'boardgamecategory'),
    mechanics:     linkValues(links, 'boardgamemechanic'),
    designers:     linkValues(links, 'boardgamedesigner'),
    publishers:    linkValues(links, 'boardgamepublisher'),
    is_expansion:  item._type === 'boardgameexpansion',
    base_game_id:   base?.id,
    base_game_name: base?.name,
  };
}

// ── Collection sync ───────────────────────────────────────────────────────────

export async function fetchCollection(
  username: string,
  token?: string,
  onProgress?: (done: number, total: number) => void,
): Promise<GameDetails[]> {
  const doc = await fetchXml(
    // No &own=1 — fetch every collection status (owned, wishlist, for trade,
    // etc; see STATUS_FLAGS), not just owned games.
    `${BASE}/collection?username=${encodeURIComponent(username)}&stats=1`,
    14,
    token,
    true,  // send session cookies from loginBgg
  );

  const items: any[] = doc?.items?.item ?? [];
  if (!items.length) return [];

  // /thing (fetched below) has no personal collection status, so capture it
  // here from /collection's <status> element while we still have it.
  // BGG can list one game in several collection rows (different copies or
  // versions), so OR the flags together before resolving — otherwise whichever
  // row came last silently decided the status. A game with no flag ticked in
  // any row still resolves to 'incollection' (not owned), never to undefined.
  const flagsById = new Map<number, Record<BggStatus, boolean>>();
  for (const item of items) {
    const id = Number(item._objectid);
    if (!id) continue;
    const status = item.status ?? {};
    const merged = flagsById.get(id) ?? ({} as Record<BggStatus, boolean>);
    for (const f of STATUS_FLAGS) {
      merged[f] = merged[f] || Number(status[`_${f}`]) === 1;
    }
    flagsById.set(id, merged);
  }
  const statusById = new Map<number, BggStatus | undefined>();
  flagsById.forEach((flags, id) => statusById.set(id, resolveStatus(flags) ?? 'incollection'));

  // Fetch full details in batches of 20. BGG collections can list the same
  // objectid more than once (e.g. two of a user's collection rows get merged
  // into the same game by BGG staff) — dedupe so a repeated id landing in two
  // different batches doesn't get pushed into `results` twice, which would
  // inflate the reported "Synced N games" count above the actual row count
  // after upsertGame's ON CONFLICT collapses the duplicate.
  const ids: number[] = Array.from(new Set(
    items.map((item: any) => Number(item._objectid)).filter(Boolean)
  ));

  const results: GameDetails[] = [];
  for (let i = 0; i < ids.length; i += 20) {
    const batch = ids.slice(i, i + 20).join(',');
    const batchDoc = await fetchXml(`${BASE}/thing?id=${batch}&stats=1`, 10, token, true);
    const batchItems: any[] = batchDoc?.items?.item ?? [];
    for (const item of batchItems) {
      const links: any[] = item.link ?? [];
      const ratings = item.statistics?.ratings ?? item.stats?.rating ?? {};
      const base = baseGameLink(links);
      results.push({
        bgg_id:        item._id,
        name:          primaryName(item.name),
        year:          numVal(item.yearpublished),
        image_url:     ensureHttps(typeof item.image === 'string' ? item.image : item.image?.['#text']),
        thumbnail_url: ensureHttps(typeof item.thumbnail === 'string' ? item.thumbnail : item.thumbnail?.['#text']),
        min_players:   numVal(item.minplayers),
        max_players:   numVal(item.maxplayers),
        min_playtime:  numVal(item.minplaytime),
        max_playtime:  numVal(item.maxplaytime),
        playing_time:  numVal(item.playingtime),
        min_age:       numVal(item.minage),
        weight:        numVal(ratings.averageweight),
        avg_rating:    numVal(ratings.average),
        description:   typeof item.description === 'string' ? decodeEntities(item.description)!.slice(0, 2000) : undefined,
        categories:    linkValues(links, 'boardgamecategory'),
        mechanics:     linkValues(links, 'boardgamemechanic'),
        designers:     linkValues(links, 'boardgamedesigner'),
        publishers:    linkValues(links, 'boardgamepublisher'),
        is_expansion:  item._type === 'boardgameexpansion',
        base_game_id:   base?.id,
        base_game_name: base?.name,
        bgg_status:    statusById.get(Number(item._id)),
      });
    }
    onProgress?.(Math.min(i + 20, ids.length), ids.length);
  }
  return results;
}
