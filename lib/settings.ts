import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

const KEY = 'bgl_settings';
const PWD_KEY = 'bgl_bgg_password';

export interface Settings {
  bgg_username: string;
  bgg_token: string;
  bgg_password: string; // runtime only — stored in SecureStore, not AsyncStorage
  claimed_bgg_username: string | null; // BGG username of the collection this device claimed as "mine" (restricts Check Out to that collection)
  onboarding_seen: boolean;   // first-launch splash shown
  seen_hints: string[];       // ids of one-time section explainer hints already shown
  last_bgg_sync: string | null; // ISO timestamp of last successful sync (for daily auto-sync)
  games_view: 'cards' | 'shelf' | 'table';           // Games screen layout
  card_size: 'small' | 'medium' | 'large'; // Games screen card size (columns / image size)
  kept_unsynced_ids: number[]; // games the user chose to keep after they left every synced BGG collection (not asked again)
}

const DEFAULTS: Settings = {
  bgg_username: '',
  // Token injected from .env at build time — not stored in source
  bgg_token: process.env.EXPO_PUBLIC_BGG_TOKEN ?? '',
  bgg_password: '',
  claimed_bgg_username: null,
  onboarding_seen: false,
  seen_hints: [],
  last_bgg_sync: null,
  games_view: 'cards',
  card_size: 'medium',
  kept_unsynced_ids: [],
};

export async function loadSettings(): Promise<Settings> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const base = raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
    // The BGG API token is not user-configurable — it's embedded at build time
    // and must ALWAYS be the one that's used. A token persisted by an older
    // build (e.g. an empty or placeholder value) must never shadow the current
    // embedded token, so overwrite whatever was stored with the build's value.
    base.bgg_token = DEFAULTS.bgg_token;
    // Load password from secure storage
    const pwd = await SecureStore.getItemAsync(PWD_KEY);
    return { ...base, bgg_password: pwd ?? '' };
  } catch {
    return { ...DEFAULTS };
  }
}

export async function saveSettings(s: Settings): Promise<void> {
  const { bgg_password, ...rest } = s;
  await AsyncStorage.setItem(KEY, JSON.stringify(rest));
  // Store password separately in secure storage
  if (bgg_password) {
    await SecureStore.setItemAsync(PWD_KEY, bgg_password);
  } else {
    await SecureStore.deleteItemAsync(PWD_KEY).catch(() => {});
  }
}

export async function clearAllSettings(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
  await SecureStore.deleteItemAsync(PWD_KEY).catch(() => {});
}
