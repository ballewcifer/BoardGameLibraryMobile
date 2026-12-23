export interface Game {
  bgg_id: number;
  name: string;
  year?: number;
  image_url?: string;
  thumbnail_url?: string;
  image_path?: string;
  min_players?: number;
  max_players?: number;
  min_playtime?: number;
  max_playtime?: number;
  playing_time?: number;
  min_age?: number;
  weight?: number;
  avg_rating?: number;
  my_rating?: number;
  description?: string;
  categories?: string;
  mechanics?: string;
  designers?: string;
  publishers?: string;
  best_players?: string;
  my_comment?: string;
  own: number;
  last_synced?: string;
  is_favorite: number;
  has_insert: number;
  /** 1 = user marked "not played yet"; auto-cleared when a play is logged. */
  is_unplayed?: number;
  is_expansion: number;
  tags?: string;
  /** 1 = cooperative, 0 = competitive, null/undefined = unset. Auto-derived
   * from BGG mechanics on first sync/add, then sticky — never overwritten by
   * a later sync, so a manual edit (or the auto-derived guess) always sticks. */
  is_cooperative?: number | null;
  /** BGG id/name of this game's base game, if it's an expansion. Not manually
   * editable — always refreshed from BGG on sync/add. */
  base_game_id?: number | null;
  base_game_name?: string | null;
  /** BGG's collection status (own, wishlist, fortrade, etc — see
   * bgg.STATUS_FLAGS). null for games with no BGG collection data (e.g.
   * manually added and never synced). The `own` field above stays the
   * authoritative "is this really in my library" bit; this is a richer,
   * informational label alongside it. */
  bgg_status?: string | null;
}

/** A named set of friends ("Game night crew") that can be added to a play in one tap. */
export interface FriendGroup {
  id: number;
  name: string;
  created_at: string;
  /** The friends in the group, as user ids. */
  user_ids: number[];
}

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  bgg_username?: string | null;
  /** 1 = listed first, in a Favorites section. */
  is_favorite?: number | null;
  created_at: string;
}

export interface Loan {
  id: number;
  game_id: number;
  user_id: number;
  checked_out_at: string;
  returned_at?: string;
  due_date?: string;
  notes?: string;
  game_name?: string;
  bgg_id?: number;
  first_name?: string;
  last_name?: string;
  overdue?: boolean;
}

export interface Play {
  id: number;
  game_id: number;
  played_at: string;
  player_names?: string;
  winner?: string;
  notes?: string;
  duration_minutes?: number;
  scores?: string;
  game_name?: string;
}

export interface Stats {
  total_games: number;
  total_plays: number;
  total_members: number;
  checked_out: number;
}
