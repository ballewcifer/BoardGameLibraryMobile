import type { Game, Play } from './types';

export type RecapPeriod =
  | { kind: 'month'; year: number; month: number }   // month is 1-12
  | { kind: 'year'; year: number };

export interface RecapGame { game_id: number; name: string; count: number; image_url?: string }
export interface RecapBar { label: string; count: number }
export interface RecapCategory { name: string; games: number; pct: number }

export interface Recap {
  title: string;                 // "Oct 2026" or "2026"
  plays: number;
  games: number;                 // distinct games played
  players: number;               // distinct names listed on those plays
  newGames: number;              // games whose first-ever play falls in this period
  hIndex: number;                // N games played at least N times
  hours: number | null;          // null unless at least half the plays have a duration (else it undercounts)
  allGames: RecapGame[];         // every game played in the period, most played first
  playerList: { name: string; plays: number }[];   // each person, most plays first
  newGameList: RecapGame[];      // the "new" games, most played first
  topGames: RecapGame[];         // up to `topN`, most played first
  bars: RecapBar[];              // plays per day (month) or per month (year)
  barsTitle: string;
  categories: RecapCategory[];   // top 5 by number of games
  categoryCount: number;         // distinct categories seen
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');
const day = (p: Play) => (p.played_at ?? '').slice(0, 10);

export function periodTitle(p: RecapPeriod): string {
  return p.kind === 'year' ? String(p.year) : `${MONTHS[p.month - 1]} ${p.year}`;
}

/** Inclusive start and exclusive end (YYYY-MM-DD) of a period. */
export function periodRange(p: RecapPeriod): { from: string; to: string } {
  if (p.kind === 'year') return { from: `${p.year}-01-01`, to: `${p.year + 1}-01-01` };
  const ny = p.month === 12 ? p.year + 1 : p.year;
  const nm = p.month === 12 ? 1 : p.month + 1;
  return { from: `${p.year}-${pad(p.month)}-01`, to: `${ny}-${pad(nm)}-01` };
}

export function shiftPeriod(p: RecapPeriod, delta: number): RecapPeriod {
  if (p.kind === 'year') return { kind: 'year', year: p.year + delta };
  const idx = p.year * 12 + (p.month - 1) + delta;
  return { kind: 'month', year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

export function playsInRecapPeriod(plays: Play[], p: RecapPeriod): Play[] {
  const { from, to } = periodRange(p);
  return plays.filter(x => day(x) >= from && day(x) < to);
}

/** This month if it has plays, else the most recent month that does, else this month. */
export function defaultRecapPeriod(plays: Play[], today = new Date()): RecapPeriod {
  const cur: RecapPeriod = { kind: 'month', year: today.getFullYear(), month: today.getMonth() + 1 };
  if (playsInRecapPeriod(plays, cur).length) return cur;
  const latest = plays.map(day).filter(Boolean).sort().pop();
  if (!latest) return cur;
  return { kind: 'month', year: Number(latest.slice(0, 4)), month: Number(latest.slice(5, 7)) };
}

export interface TileRow { name: string; note: string }
const playsNote = (n: number) => `${n} play${n !== 1 ? 's' : ''}`;
const gameRows = (gs: RecapGame[]): TileRow[] => gs.map(g => ({ name: g.name, note: playsNote(g.count) }));

/** What each number tile means, plus the items behind it where there are some (who the players are,
 * which games, which are new). Shown when a tile is tapped in the recap preview. */
export function tileHelp(label: string, r: Recap): { title: string; message: string; rows?: TileRow[] } {
  const when = r.title;
  switch (label) {
    case 'PLAYS':
      return { title: 'Plays', message: `Every play you logged in ${when}.` };
    case 'GAMES':
      return { title: 'Games', message: `Different games you played at least once in ${when}. A game played five times counts once.`, rows: gameRows(r.allGames) };
    case 'PLAYERS':
      return { title: 'Players', message: `Different people listed on those plays, counted once each however often they played.`,
        rows: r.playerList.map(p => ({ name: p.name, note: playsNote(p.plays) })) };
    case 'NEW':
      return { title: 'New', message: `Games whose very first logged play happened in ${when}.`, rows: gameRows(r.newGameList) };
    case 'HOURS':
      return { title: 'Hours', message: `The total of the durations you entered. It only appears when at least half of the plays in ${when} have a duration, because a few logged times would badly undercount.` };
    case 'H-INDEX': {
      const h = r.hIndex;
      const yours = h > 1
        ? `\n\nIn ${when}, your ${h} most played games were each played ${h} or more times.`
        : h === 1
          ? `\n\nIn ${when}, at least one game was played once or more, but there were not two games played twice or more.`
          : `\n\nIt is 0 until a game has been played at least once.`;
      return {
        title: 'H-index',
        message: `The most games you played at least that many times each. An H-index of 5 means you have 5 games with 5 or more plays each.\n\nIt rewards variety: one game played 100 times gives 1, while ten games played 10 times each gives 10. It is counted only within ${when}.${yours}`,
        rows: gameRows(r.allGames.slice(0, h)),
      };
    }
    default:
      return { title: label, message: '' };
  }
}

const splitList = (s?: string | null) => (s ?? '').split(',').map(x => x.trim()).filter(Boolean);

export function hIndex(counts: number[]): number {
  const sorted = [...counts].sort((a, b) => b - a);
  let h = 0;
  for (let i = 0; i < sorted.length; i++) if (sorted[i] >= i + 1) h = i + 1;
  return h;
}

export function buildRecap(allPlays: Play[], games: Game[], period: RecapPeriod, topN = 10): Recap {
  const { from, to } = periodRange(period);
  const plays = playsInRecapPeriod(allPlays, period);
  const byId = new Map(games.map(g => [g.bgg_id, g]));

  const perGame = new Map<number, { count: number; name: string; last: string }>();
  const players = new Map<string, { name: string; plays: number }>();
  let minutes = 0;
  let withDuration = 0;
  for (const p of plays) {
    const cur = perGame.get(p.game_id);
    const d = day(p);
    if (cur) { cur.count++; if (d > cur.last) cur.last = d; }
    else perGame.set(p.game_id, { count: 1, name: byId.get(p.game_id)?.name ?? p.game_name ?? 'Unknown game', last: d });
    for (const n of new Set(splitList(p.player_names).map(x => x.toLowerCase()))) {
      const cur = players.get(n);
      if (cur) cur.plays++;
      else players.set(n, { name: splitList(p.player_names).find(x => x.toLowerCase() === n) ?? n, plays: 1 });
    }
    if (p.duration_minutes) { minutes += p.duration_minutes; withDuration++; }
  }

  const firstEver = new Map<number, string>();
  for (const p of allPlays) {
    const d = day(p);
    const cur = firstEver.get(p.game_id);
    if (!cur || d < cur) firstEver.set(p.game_id, d);
  }
  const isNew = (id: number) => { const f = firstEver.get(id) ?? ''; return f >= from && f < to; };

  const ranked = [...perGame.entries()]
    .map(([game_id, v]) => ({ game_id, ...v }))
    .sort((a, b) => b.count - a.count || b.last.localeCompare(a.last) || a.name.localeCompare(b.name));
  const allGames: RecapGame[] = ranked.map(r => ({
    game_id: r.game_id, name: r.name, count: r.count, image_url: byId.get(r.game_id)?.image_url ?? byId.get(r.game_id)?.thumbnail_url,
  }));
  const topGames = allGames.slice(0, topN);
  const newGameList = allGames.filter(g => isNew(g.game_id));
  const newGames = newGameList.length;
  const playerList = [...players.values()].sort((a, b) => b.plays - a.plays || a.name.localeCompare(b.name));

  let bars: RecapBar[];
  let barsTitle: string;
  if (period.kind === 'month') {
    const n = new Date(period.year, period.month, 0).getDate();
    const c = new Array(n).fill(0);
    for (const p of plays) c[Number(day(p).slice(8, 10)) - 1]++;
    bars = c.map((count, i) => ({ label: String(i + 1), count }));
    barsTitle = 'Plays per day';
  } else {
    const c = new Array(12).fill(0);
    for (const p of plays) c[Number(day(p).slice(5, 7)) - 1]++;
    bars = c.map((count, i) => ({ label: MONTHS[i], count }));
    barsTitle = 'Plays per month';
  }

  const catGames = new Map<string, number>();
  for (const id of perGame.keys()) {
    for (const c of new Set(splitList(byId.get(id)?.categories))) catGames.set(c, (catGames.get(c) ?? 0) + 1);
  }
  const categories: RecapCategory[] = [...catGames.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([name, n]) => ({ name, games: n, pct: Math.round((n / perGame.size) * 100) }));

  return {
    title: periodTitle(period),
    plays: plays.length,
    games: perGame.size,
    players: players.size,
    newGames,
    hIndex: hIndex(ranked.map(r => r.count)),
    allGames,
    playerList,
    newGameList,
    hours: withDuration > 0 && withDuration * 2 >= plays.length ? Math.round(minutes / 6) / 10 : null,
    topGames,
    bars,
    barsTitle,
    categories,
    categoryCount: catGames.size,
  };
}
