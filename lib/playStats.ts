import type { Play } from './types';

export type Period = 'all' | 'year' | '30d';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const playDay = (p: Play) => (p.played_at ?? '').slice(0, 10);

/** First day (YYYY-MM-DD, local time) included in a period, or null for all time. */
export function periodStart(period: Period, today = new Date()): string | null {
  if (period === 'year') return `${today.getFullYear()}-01-01`;
  if (period === '30d') return ymd(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 29));
  return null;
}

export function playsInPeriod(plays: Play[], period: Period, today = new Date()): Play[] {
  const since = periodStart(period, today);
  return since ? plays.filter(p => playDay(p) >= since) : plays;
}

const splitNames = (s?: string) => (s ?? '').split(',').map(n => n.trim()).filter(Boolean);

export interface PlayFilters {
  period: Period;
  gameId: number | null;
  friend: string | null;
  query: string;
}

export const NO_PLAY_FILTERS: PlayFilters = { period: 'all', gameId: null, friend: null, query: '' };

export function hasPlayFilters(f: PlayFilters): boolean {
  return f.period !== 'all' || f.gameId != null || !!f.friend || !!f.query.trim();
}

/** Plays inside the period that also match the picked game and friend (who must be a listed
 * player) and the search text (matched against game name, players and winner). */
export function filterPlays(plays: Play[], f: PlayFilters, today = new Date()): Play[] {
  const q = f.query.trim().toLowerCase();
  const friend = f.friend?.trim().toLowerCase() || null;
  return playsInPeriod(plays, f.period, today).filter(p => {
    if (f.gameId != null && p.game_id !== f.gameId) return false;
    if (friend && !splitNames(p.player_names).some(n => n.toLowerCase() === friend)) return false;
    if (q && !`${p.game_name ?? ''} ${p.player_names ?? ''} ${p.winner ?? ''}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

/** Distinct player names across the plays (first-seen capitalization), A-Z. */
export function playerNamesIn(plays: Play[]): string[] {
  const seen = new Map<string, string>();
  for (const p of plays) {
    for (const n of splitNames(p.player_names)) {
      if (!seen.has(n.toLowerCase())) seen.set(n.toLowerCase(), n);
    }
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

export interface GamePlayCount { game_id: number; name: string; count: number; lastPlayed: string; }

/** Every game with at least one play, most played first (ties: most recent, then name). */
export function mostPlayedGames(plays: Play[]): GamePlayCount[] {
  const m = new Map<number, GamePlayCount>();
  for (const p of plays) {
    const day = playDay(p);
    const cur = m.get(p.game_id);
    if (cur) {
      cur.count++;
      if (day > cur.lastPlayed) cur.lastPlayed = day;
    } else {
      m.set(p.game_id, { game_id: p.game_id, name: p.game_name ?? 'Unknown game', count: 1, lastPlayed: day });
    }
  }
  return [...m.values()].sort((a, b) =>
    b.count - a.count || b.lastPlayed.localeCompare(a.lastPlayed) || a.name.localeCompare(b.name));
}

export interface PlayerRecord { name: string; plays: number; wins: number; rate: number; }

/**
 * Win rate per player. Only plays with a recorded winner other than "All" count,
 * since "All" is a co-op result and a blank winner means nothing was recorded.
 * Names are matched case-insensitively.
 */
export function playerRecords(plays: Play[]): PlayerRecord[] {
  const m = new Map<string, PlayerRecord>();
  for (const p of plays) {
    const winner = (p.winner ?? '').trim().toLowerCase();
    if (!winner || winner === 'all') continue;
    const seen = new Set<string>();
    for (const raw of (p.player_names ?? '').split(',')) {
      const name = raw.trim();
      const key = name.toLowerCase();
      if (!name || seen.has(key)) continue;
      seen.add(key);
      const rec = m.get(key) ?? { name, plays: 0, wins: 0, rate: 0 };
      rec.plays++;
      if (key === winner) rec.wins++;
      m.set(key, rec);
    }
  }
  const out = [...m.values()];
  for (const r of out) r.rate = r.wins / r.plays;
  return out.sort((a, b) => b.rate - a.rate || b.wins - a.wins || b.plays - a.plays || a.name.localeCompare(b.name));
}

export interface MonthCount { key: string; label: string; count: number; }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Plays per calendar month for the last `months` months, newest first (empty months included). */
export function playsByMonth(plays: Play[], months = 12, today = new Date()): MonthCount[] {
  const counts = new Map<string, number>();
  for (const p of plays) {
    const key = playDay(p).slice(0, 7);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const out: MonthCount[] = [];
  for (let i = 0; i < months; i++) {
    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    out.push({ key, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`, count: counts.get(key) ?? 0 });
  }
  return out;
}

export function playsThisYear(plays: Play[], today = new Date()): number {
  return playsInPeriod(plays, 'year', today).length;
}
