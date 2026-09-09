import * as db from './db';
import * as bgg from './bgg';
import { loadSettings, saveSettings } from './settings';

export interface SyncOwner {
  firstName: string;
  lastName: string;
}

export interface SyncResult {
  gameCount: number;
  claimedId?: number;
}

/**
 * Fetch the configured BGG username's collection and save it. Shared between
 * the Games tab's Sync sheet and the Dashboard's empty-state "get started"
 * flow so both stay in sync (pun intended) rather than drifting apart.
 *
 * Pass `owner` only when the caller wants to claim the synced collection for
 * a member (adds them as a friend if needed, claims the collection, and
 * marks them as this device's owner) — omit it for a plain sync.
 */
export async function runBggSync(opts: {
  onStatus?: (msg: string) => void;
  owner?: SyncOwner;
} = {}): Promise<SyncResult> {
  const { onStatus, owner } = opts;
  const settings = await loadSettings();
  if (!settings.bgg_username) {
    throw new Error('Enter your BoardGameGeek username to sync.');
  }
  onStatus?.('Connecting to BGG…');
  // Login with password only when no app token is available. If a token is
  // present it covers private collections, so we skip loginBgg — its session
  // cookies linger in the native cookie jar and cause 401s on subsequent
  // public /search and /thing requests.
  if (settings.bgg_password && !settings.bgg_token) {
    onStatus?.('Logging in to BGG…');
    await bgg.loginBgg(settings.bgg_username, settings.bgg_password);
  }
  onStatus?.('Fetching collection…');
  const collection = await bgg.fetchCollection(
    settings.bgg_username,
    settings.bgg_token || undefined,
    (done, total) => onStatus?.(`Fetching details ${done} of ${total}…`),
  );
  let saved = 0;
  const total = collection.length;
  for (const g of collection) {
    saved++;
    if (saved === 1 || saved % 10 === 0 || saved === total) {
      onStatus?.(`Saving ${saved} of ${total} games…`);
    }
    db.upsertGame({
      bgg_id: g.bgg_id, name: g.name, year: g.year,
      image_url: g.image_url, thumbnail_url: g.thumbnail_url,
      min_players: g.min_players, max_players: g.max_players,
      min_playtime: g.min_playtime, max_playtime: g.max_playtime,
      playing_time: g.playing_time, weight: g.weight, avg_rating: g.avg_rating,
      description: g.description,
      categories: g.categories?.join(', '), mechanics: g.mechanics?.join(', '),
      designers: g.designers?.join(', '), publishers: g.publishers?.join(', '),
      is_cooperative: bgg.deriveCooperative(g.mechanics),
      base_game_id: g.base_game_id, base_game_name: g.base_game_name,
      // BGG collection status, when known, determines real ownership;
      // unknown status defaults to owned (matches prior behavior).
      own: (g.bgg_status == null || g.bgg_status === 'own') ? 1 : 0,
      bgg_status: g.bgg_status,
      is_expansion: g.is_expansion ? 1 : 0,
    });
  }
  // Link the synced games to this username's collection. Membership is only
  // the games actually owned — wishlist/for-trade/etc. are saved above so
  // they're browsable, but don't count toward collection comparisons.
  const cid = db.getOrCreateCollection(settings.bgg_username, settings.bgg_username);
  const ownedIds = collection.filter(g => g.bgg_status == null || g.bgg_status === 'own').map(g => g.bgg_id);
  db.replaceCollectionGames(cid, ownedIds);

  const updatedSettings = { ...settings, last_bgg_sync: new Date().toISOString() };
  let claimedId: number | undefined;
  const of = owner?.firstName.trim() ?? '';
  const ol = owner?.lastName.trim() ?? '';
  if (of || ol) {
    const existing = db.listUsers().find(
      u => u.first_name.trim().toLowerCase() === of.toLowerCase()
        && u.last_name.trim().toLowerCase() === ol.toLowerCase());
    const uid = existing ? existing.id : db.addUser(of, ol);
    db.claimCollection(cid, uid);
    updatedSettings.claimed_member_id = uid;
    claimedId = uid;
  }
  await saveSettings(updatedSettings);

  return { gameCount: collection.length, claimedId };
}
