import { Image as CachedImage } from 'expo-image';
import { useCallback, useState, memo, useEffect, useMemo, useRef, type ComponentRef } from 'react';
import {
  View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet,
  Image, RefreshControl, Pressable, Alert, ActivityIndicator, ScrollView,
  KeyboardAvoidingView, Platform, useWindowDimensions, SectionList,
} from 'react-native';
import AppModal, { SheetBody, SheetHandle } from '../../components/Sheet';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as db from '../../lib/db';
import * as bgg from '../../lib/bgg';
import { loadSettings, saveSettings } from '../../lib/settings';
import { exportBackup, importBackup, summarizeImport } from '../../lib/backup';
import type { Game, Loan } from '../../lib/types';
import { useTheme, type Palette } from '../../lib/theme';
import { registerBackHandler } from '../../lib/backStack';
import { useSplit, useFoldHandoff } from '../../lib/layout';
import { onQuickAction } from '../../lib/quickActions';
import GameDetailView from '../../components/GameDetailView';
import StatusPicker from '../../components/StatusPicker';
import SearchSectionHeader from '../../components/SearchSectionHeader';
import SyncWithBggModal from '../../components/SyncWithBggModal';

// Collection-status filter chip options: 'owned' and 'all' (default) are
// synthetic values understood by db.listGames(); the rest map 1:1 to
// bgg.STATUS_FLAGS via their label.
const COLLECTION_STATUS_OPTIONS: readonly (readonly [string, string])[] = [
  ['all', 'All'],
  ['owned', 'Owned'],
  ...bgg.STATUS_FLAGS.filter(f => f !== 'own').map(f => [f, bgg.STATUS_LABELS[f]] as const),
];

// Design tokens
const DS = {
  navy900: '#0E2A47',
  navy800: '#13395F',
  navy700: '#1B4B79',
  blue600: '#1366C9',
  blue700: '#0F52A3',
  blue800: '#0B3F80',
  blue050: '#E7F0FB',
  ink900:  '#16202B',
  ink600:  '#51606E',
  ink500:  '#5A6674',
  line200: '#D9E0E7',
  line100: '#EAEEF2',
  surface: '#FFFFFF',
  bg:      '#F4F6F8',
  okText:     '#1E6E32', okBg:    '#E6F4EA', okSolid:    '#2E7D32',
  warnText:   '#8A5300', warnBg:  '#FFF3E0', warnSolid:  '#B26A00',
  dangerText: '#B3261E', dangerBg:'#FCEBEA', dangerSolid:'#C62828',
  infoText:   '#0F52A3', infoBg:  '#E7F0FB',
  starText:   '#835D00', starFill:'#F2A900',
};

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

const FONT = {
  display:   { fontSize: 22, fontWeight: '700' as const },
  title:     { fontSize: 17, fontWeight: '700' as const },
  cardTitle: { fontSize: 15, fontWeight: '700' as const },
  body:      { fontSize: 14, fontWeight: '400' as const },
  bodyBold:  { fontSize: 14, fontWeight: '700' as const },
  label:     { fontSize: 11, fontWeight: '700' as const, textTransform: 'uppercase' as const, letterSpacing: 0.4 },
  caption:   { fontSize: 12, fontWeight: '400' as const },
};

/** Stable image component with error → placeholder fallback. expo-image keeps each cover on the
 * device after the first download, so scrolling back or reopening the app doesn't fetch it from BGG again. */
const GameThumb = memo(({ uri }: { uri: string }) => {
  const [err, setErr] = useState(false);
  if (err) return <Text style={{ fontSize: 36 }}>🎲</Text>;
  return <CachedImage source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="contain"
    cachePolicy="memory-disk" recyclingKey={uri} transition={120} onError={() => setErr(true)} accessible={false} />;
});

// Filter predicates — mirror app.pyw's _apply_filters bucket semantics exactly.
function matchesPlayers(g: Game, target: string, exact: boolean): boolean {
  if (target === 'Any') return true;
  const mn = g.min_players, mx = g.max_players;
  if (exact) {
    if (target === '8+') return !!(mn && mx && mn >= 8 && mn === mx);
    const n = parseInt(target, 10);
    return mn === n && mx === n;
  }
  if (target === '8+') return !!(mx && mx >= 8);
  const n = parseInt(target, 10);
  const lo = mn || 1;
  const hi = mx || mn;
  return !!hi && lo <= n && n <= hi;
}

function matchesBestAt(g: Game, target: string): boolean {
  if (target === 'Any') return true;
  const bp = g.best_players || '';
  if (!bp) return false;
  const targetN = target === '8+' ? 8 : parseInt(target, 10);
  for (const token of bp.split(/[,\s]+/).map(t => t.trim()).filter(Boolean)) {
    if (token.includes('-')) {
      const [loStr, hiStr] = token.split('-', 2);
      const lo = parseInt(loStr, 10), hi = parseInt(hiStr, 10);
      if (Number.isNaN(lo) || Number.isNaN(hi)) continue;
      if (target === '8+' ? hi >= 8 : lo <= targetN && targetN <= hi) return true;
    } else {
      const v = parseInt(token, 10);
      if (Number.isNaN(v)) continue;
      if (target === '8+' ? v >= 8 : v === targetN) return true;
    }
  }
  return false;
}

function matchesTime(g: Game, bucket: string): boolean {
  if (bucket === 'Any') return true;
  const pt = g.playing_time ?? g.max_playtime ?? g.min_playtime;
  if (pt == null) return false;
  if (bucket === '30')  return pt <= 30;
  if (bucket === '60')  return pt >= 31 && pt <= 60;
  if (bucket === '90')  return pt >= 61 && pt <= 90;
  if (bucket === '120') return pt >= 91 && pt <= 120;
  if (bucket === '121') return pt >= 121;
  return true;
}

function matchesComplexity(g: Game, level: string): boolean {
  if (level === 'Any') return true;
  const w = g.weight;
  if (w == null) return false;
  if (level === 'light')  return w >= 1 && w <= 2;
  if (level === 'medium') return w > 2 && w <= 3;
  if (level === 'heavy')  return w > 3;
  return true;
}

export default function Games({ isActive = true }: { isActive?: boolean }) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  // BGG's thumbnail images are low-resolution — on a wide screen (tablet,
  // large phone), a fixed 2-column grid stretches each card wide enough that
  // the thumbnail visibly upscales and looks blocky. Add columns as the
  // screen widens instead, keeping each card close to its natural size.
  const { height: winHeight } = useWindowDimensions();
  // On a wide screen the list takes the left side and the open game the right; the grid
  // sizes itself to the list's width, not the whole window.
  const { split, listWidth: winWidth, paneWidth } = useSplit();
  const [openId, setOpenId] = useState<number | null>(null);
  const openGame = (id: number) => (split ? setOpenId(id) : router.push(`/game/${id}`));
  useFoldHandoff(split, openId, isActive);
  const searchRef = useRef<ComponentRef<typeof TextInput>>(null);
  // Layout the user picked (View button in the header), remembered across launches.
  const [viewMode, setViewMode] = useState<'cards' | 'shelf' | 'table'>('cards');
  const [cardSize, setCardSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [viewOpen, setViewOpen] = useState(false);
  useEffect(() => {
    loadSettings().then(st => { setViewMode(st.games_view ?? 'cards'); setCardSize(st.card_size ?? 'medium'); });
  }, []);
  const saveView = async (patch: { games_view?: 'cards' | 'shelf' | 'table'; card_size?: 'small' | 'medium' | 'large' }) => {
    if (patch.games_view) setViewMode(patch.games_view);
    if (patch.card_size) setCardSize(patch.card_size);
    try { const cur = await loadSettings(); await saveSettings({ ...cur, ...patch }); } catch { /* the layout still applies this session */ }
  };
  // Card size = how wide each card aims to be: smaller cards fit more columns,
  // larger cards fewer (1 on a phone, ~3 on a tablet) with a bigger picture.
  const CARD_TARGET = { small: 130, medium: 170, large: 260 } as const;
  // Shelf view: covers only, packed closer, for flipping through the boxes.
  const SHELF_TARGET = { small: 80, medium: 110, large: 160 } as const;
  const numColumns = useMemo(() => {
    if (viewMode === 'table') return 1;
    if (viewMode === 'shelf') return Math.max(2, Math.min(10, Math.round(winWidth / SHELF_TARGET[cardSize])));
    const n = Math.round(winWidth / CARD_TARGET[cardSize]);
    return cardSize === 'medium' ? Math.max(2, Math.min(6, n)) : Math.max(1, Math.min(8, n));
  }, [winWidth, viewMode, cardSize]);
  const wideTable = winWidth >= 700;
  // Exact pixel width per card — NOT a percentage, and NOT flex:1 on the card
  // itself. A percentage (or flex:1 on a partially-filled row) doesn't
  // subtract the gap the same way a full row does, so it either overflows a
  // full row or, with flex:1, stretches a lone item to fill the whole row.
  // This stays constant per column regardless of how many items are actually
  // in a given row. Matches the grid's own horizontal padding (SP.sm on each
  // side) and columnWrapperStyle gap (SP.sm between columns).
  const cardWidth = useMemo(() => (winWidth - SP.sm * (numColumns + 1)) / numColumns, [winWidth, numColumns]);
  const [games, setGames]           = useState<Game[]>([]);
  const [totalGames, setTotalGames] = useState(0);
  const [openLoans, setOpenLoans]   = useState<Record<number, Loan>>({});
  const [playCounts, setPlayCounts] = useState<Record<number, number>>({});
  const [search, setSearch]         = useState('');
  const [filter, setFilter]         = useState<'all' | 'available' | 'out' | 'favs'>('all');
  const [refreshing, setRefreshing] = useState(false);

  // Advanced filters (bottom sheet) — mirror Desktop's filter bar
  const [filtersOpen, setFiltersOpen]         = useState(false);
  const [fPlayers, setFPlayers]               = useState('Any');   // 'Any'|'1'..'7'|'8+'
  const [fExactPlayers, setFExactPlayers]     = useState(false);
  const [fBestAt, setFBestAt]                 = useState('Any');   // 'Any'|'1'..'7'|'8+'
  const [fTime, setFTime]                     = useState('Any');   // 'Any'|'30'|'60'|'90'|'120'|'121'
  const [fComplexity, setFComplexity]         = useState('Any');   // 'Any'|'light'|'medium'|'heavy'
  const [fTag, setFTag]                       = useState('Any');
  const [fShowExpansions, setFShowExpansions] = useState(true);
  const [fHasInsert, setFHasInsert]           = useState(false);
  const [fUnplayed, setFUnplayed]             = useState(false);
  const [fCoop, setFCoop]                     = useState<'Any' | 'coop' | 'competitive'>('Any');
  // BGG collection status — drives the DB query itself (non-owned games
  // aren't loaded at all otherwise), unlike the other filters above which
  // filter the already-loaded `games` array client-side.
  // Multi-select: any combination of 'owned' + the real BGG statuses, or
  // just ['all']. Empty is never a valid state — toggling off the last
  // selection falls back to the default ['all'].
  const [fCollectionStatus, setFCollectionStatus] = useState<string[]>(['all']);

  // Multi-collection
  const [collections, setCollections]           = useState<db.Collection[]>([]);
  const [gcMap, setGcMap]                         = useState<Record<number, number[]>>({});
  const [activeCollection, setActiveCollection]   = useState<number | null>(null);
  const [compareMode, setCompareMode]             = useState<'off' | 'shared' | 'only' | 'diff'>('off');
  const [compareOther, setCompareOther]           = useState<number | null>(null);

  // Add game
  const [addOpen, setAddOpen]           = useState(false);
  const [addQuery, setAddQuery]         = useState('');
  const [addSearching, setAddSearching] = useState(false);
  const [addResults, setAddResults]     = useState<bgg.SearchResult[]>([]);
  const [addSelected, setAddSelected]   = useState<bgg.SearchResult | null>(null);
  const [addDetails, setAddDetails]     = useState<bgg.GameDetails | null>(null);
  const [addStatus, setAddStatus]       = useState<bgg.BggStatus | null>(null);
  const [addSaving, setAddSaving]       = useState(false);

  // Settings (behind ⋯)
  const [menuOpen, setMenuOpen]         = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bggToken, setBggToken]         = useState('');  // used for Add Game search/details below

  // Random game picker
  const [randomOpen, setRandomOpen]         = useState(false);
  const [rndPlayers, setRndPlayers]         = useState('Any');   // 'Any'|'1'..'7'|'8+'
  const [rndTime, setRndTime]               = useState('Any');   // 'Any'|'30'|'60'|'90'|'120'
  const [rndComplexity, setRndComplexity]   = useState('Any');   // 'Any'|'light'|'medium'|'heavy'
  const [rndCoop, setRndCoop]               = useState<'Any' | 'coop' | 'competitive'>('Any');
  const [rndAvailable, setRndAvailable]     = useState(true);
  const [rndUnplayed, setRndUnplayed]       = useState(false);
  const [rndResult, setRndResult]           = useState<Game | 'none' | null>(null);

  // Clear collections
  const [clearOpen, setClearOpen]           = useState(false);
  const [clearSel, setClearSel]             = useState<Record<number, boolean>>({});
  // Claim a collection for a member
  const [claimOpen, setClaimOpen]           = useState(false);
  const [claimColId, setClaimColId]         = useState<number | null>(null);

  // Multi-select bulk edit (long-press a card to enter)
  const [selectMode, setSelectMode]         = useState(false);
  const [selectedIds, setSelectedIds]       = useState<Record<number, boolean>>({});

  // Separate loans/counts from games so loan changes never re-mount image components
  const loadGames = useCallback((q = search) => {
    // Decode HTML entities left by older imports (e.g. Aeon&#039;s End)
    setGames(db.listGames(q, true, fCollectionStatus).map(g => ({ ...g, name: bgg.decodeEntities(g.name) ?? g.name })));
  }, [search, fCollectionStatus]);

  const loadLoans = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    const loans: Record<number, Loan> = {};
    db.currentlyCheckedOut().forEach(l => {
      if (l.bgg_id) loans[l.bgg_id] = { ...l, overdue: !!(l.due_date && l.due_date < today) };
    });
    setOpenLoans(loans);
    setPlayCounts(db.playCounts());
  }, []);

  const loadCollections = useCallback(() => {
    const cols = db.listCollections().filter(c => c.game_count > 0);
    setCollections(cols);
    setGcMap(db.gameCollectionMap());
    setActiveCollection(prev => (prev != null && !cols.some(c => c.id === prev) ? null : prev));
    setCompareOther(prev => (prev != null && !cols.some(c => c.id === prev) ? null : prev));
  }, []);

  const load = useCallback((q = search) => {
    loadGames(q);
    loadLoans();
    loadCollections();
    setTotalGames(db.gameCount());
  }, [loadGames, loadLoans, loadCollections, search]);

  // Reload whenever this tab is active AND the screen (re)gains focus — e.g.
  // returning from the game detail after a favorite or check-out change, or
  // switching back to this tab. The memoised GameThumb (keyed on uri) keeps
  // images from re-mounting on reload, so there's no flicker.
  useFocusEffect(
    useCallback(() => {
      if (isActive) load();
    }, [isActive, load])
  );

  // One-time: load saved BGG token for Add Game search/details calls
  useEffect(() => {
    loadSettings().then(s => setBggToken(s.bgg_token));
  }, []);

  // Closing the "⋯" menu Modal and opening another Modal in the same tick
  // stacks two native modal windows on Android before the first one finishes
  // its dismiss animation, causing a visible flicker between them. Deferring
  // the next modal's open to the next tick lets Android tear the first one
  // down cleanly first.
  const closeMenuThen = (openFn: () => void) => {
    setMenuOpen(false);
    if (Platform.OS === 'android') setTimeout(openFn, 300);
    else openFn();
  };

  // ── Add individual game ───────────────────────────────────────────────────

  const openAdd = () => {
    setAddQuery(''); setAddResults([]); setAddSelected(null); setAddDetails(null);
    setAddStatus(null);
    setAddOpen(true);
  };

  const doSearch = async () => {
    if (!addQuery.trim()) return;
    setAddSearching(true);
    setAddResults([]);
    setAddSelected(null);
    setAddDetails(null);
    try {
      const results = await bgg.searchGames(addQuery.trim(), bggToken || undefined);
      setAddResults(results.slice(0, 30));
    } catch (e: any) {
      Alert.alert('Search failed', e.message ?? String(e));
    } finally {
      setAddSearching(false);
    }
  };

  const selectResult = async (result: bgg.SearchResult) => {
    setAddSelected(result);
    setAddDetails(null);
    setAddSaving(false);
    try {
      const details = await bgg.fetchGameDetails(result.bgg_id, bggToken || undefined);
      setAddDetails(details);
    } catch (e: any) {
      Alert.alert('Error loading details', e.message ?? String(e));
    }
  };

  const confirmAdd = () => {
    if (!addDetails) return;
    setAddSaving(true);
    try {
      db.upsertGame({
        bgg_id: addDetails.bgg_id, name: addDetails.name, year: addDetails.year,
        image_url: addDetails.image_url, thumbnail_url: addDetails.thumbnail_url,
        min_players: addDetails.min_players, max_players: addDetails.max_players,
        min_playtime: addDetails.min_playtime, max_playtime: addDetails.max_playtime,
        playing_time: addDetails.playing_time, weight: addDetails.weight,
        avg_rating: addDetails.avg_rating, description: addDetails.description,
        categories: addDetails.categories?.join(', '), mechanics: addDetails.mechanics?.join(', '),
        designers: addDetails.designers?.join(', '), publishers: addDetails.publishers?.join(', '),
        is_cooperative: bgg.deriveCooperative(addDetails.mechanics),
        base_game_id: addDetails.base_game_id, base_game_name: addDetails.base_game_name,
        own: db.ownFlagFor(addDetails.bgg_id, addStatus), bgg_status: addStatus,
        is_expansion: addDetails.is_expansion ? 1 : 0,
      });
      load();
      setAddOpen(false);
      Alert.alert('Added!', `"${addDetails.name}" has been added to your library.`);
    } catch (e: any) {
      Alert.alert('Error', e.message ?? String(e));
    } finally {
      setAddSaving(false);
    }
  };

  // ── Settings ──────────────────────────────────────────────────────────────

  const onExport = async () => {
    setMenuOpen(false);
    try {
      await exportBackup();
    } catch (e: any) {
      Alert.alert('Export failed', e.message ?? String(e));
    }
  };

  const onImport = async () => {
    setMenuOpen(false);
    try {
      const counts = await importBackup();
      load();
      Alert.alert('Import complete', summarizeImport(counts));
    } catch (e: any) {
      if (e.message !== 'Cancelled') Alert.alert('Import failed', e.message ?? String(e));
    }
  };

  const collectionPass = (g: Game): boolean => {
    if (collections.length < 2) return true;
    const member = gcMap[g.bgg_id] || [];
    if (compareMode === 'shared') return collections.every(c => member.includes(c.id));
    if (compareMode === 'only')
      return activeCollection != null && member.length === 1 && member[0] === activeCollection;
    if (compareMode === 'diff') {
      if (activeCollection == null || compareOther == null) return true;
      return member.includes(activeCollection) && !member.includes(compareOther);
    }
    // 'off' — show the active collection (or everything on "All")
    if (activeCollection == null) return true;
    return member.includes(activeCollection);
  };

  const openRandom = () => {
    setRndResult(null);
    setRandomOpen(true);
  };

  const pickRandom = () => {
    const lim = rndTime === 'Any' ? null : parseInt(rndTime, 10);
    const pool = db.listGames('').filter(g => {
      if (bgg.isExpansionOrPromo(g)) return false;
      if (rndAvailable && (g.own !== 1 || openLoans[g.bgg_id])) return false;
      if (rndUnplayed && !(g.own === 1 && g.is_unplayed)) return false;
      if (!collectionPass(g)) return false;
      if (rndPlayers !== 'Any') {
        const mn = g.min_players, mx = g.max_players;
        if (rndPlayers === '8+') {
          if (!mx || mx < 8) return false;
        } else {
          const n = parseInt(rndPlayers, 10);
          const lo = mn || 1;
          const hi = mx || mn;
          if (!hi || !(lo <= n && n <= hi)) return false;
        }
      }
      if (lim != null) {
        const pt = g.playing_time;
        if (pt == null || pt > lim) return false;
      }
      if (rndComplexity !== 'Any') {
        const w = g.weight;
        if (w == null) return false;
        if (rndComplexity === 'light'  && !(w >= 1 && w <= 2)) return false;
        if (rndComplexity === 'medium' && !(w > 2 && w <= 3)) return false;
        if (rndComplexity === 'heavy'  && !(w > 3)) return false;
      }
      if (rndCoop === 'coop' && g.is_cooperative !== 1) return false;
      if (rndCoop === 'competitive' && g.is_cooperative !== 0) return false;
      return true;
    });
    if (!pool.length) { setRndResult('none'); return; }
    const g = pool[Math.floor(Math.random() * pool.length)];
    setRndResult({ ...g, name: bgg.decodeEntities(g.name) ?? g.name });
  };

  const openClear = () => {
    setClearSel({});
    setClearOpen(true);
  };

  const doClearCollections = () => {
    const ids = Object.entries(clearSel).filter(([, v]) => v).map(([k]) => parseInt(k, 10));
    if (!ids.length) return;
    const names = collections.filter(c => ids.includes(c.id)).map(c => c.name).join(', ');
    Alert.alert(
      'Clear collections',
      `Clear ${ids.length} collection${ids.length !== 1 ? 's' : ''}?\n\n${names}\n\n`
      + 'Games that are only in these collections will be deleted, along with their loan history. '
      + 'Any game with logged plays stays, so your play history is kept. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear', style: 'destructive', onPress: async () => {
            // Collections synced from BGG are looked up (and recreated if
            // missing) by username — clearing one without also forgetting its
            // username would just have the next sync, including the
            // automatic daily one, silently bring it right back.
            const clearedUsernames = collections
              .filter(c => ids.includes(c.id) && c.bgg_username)
              .map(c => (c.bgg_username as string).toLowerCase());
            const deleted = db.clearCollections(ids);
            const s = await loadSettings();
            const next = { ...s };
            let changed = false;
            // If the device's claimed collection was just cleared, drop the
            // claim so a new collection can be claimed.
            if (s.claimed_bgg_username && clearedUsernames.includes(s.claimed_bgg_username.toLowerCase())) {
              next.claimed_bgg_username = null;
              changed = true;
            }
            if (s.bgg_username && clearedUsernames.includes(s.bgg_username.toLowerCase())) {
              next.bgg_username = '';
              next.last_bgg_sync = null;
              changed = true;
            }
            if (changed) await saveSettings(next);
            setClearOpen(false);
            setClearSel({});
            setActiveCollection(null);
            load();
            Alert.alert('Done',
              `Cleared ${ids.length} collection${ids.length !== 1 ? 's' : ''}; `
              + `deleted ${deleted.length} game${deleted.length !== 1 ? 's' : ''}.`);
          },
        },
      ]
    );
  };

  const openClaim = () => {
    setClaimColId(collections[0]?.id ?? null);
    setClaimOpen(true);
  };

  // ── Multi-select bulk edit ───────────────────────────────────────────────

  const enterSelectMode = (firstId: number) => {
    setSelectMode(true);
    setSelectedIds({ [firstId]: true });
  };

  const toggleSelected = (id: number) => {
    setSelectedIds(prev => {
      const next = { ...prev, [id]: !prev[id] };
      if (!next[id]) delete next[id];
      return next;
    });
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds({});
  };

  // Android Back cancels a multi-selection instead of leaving the screen.
  useEffect(() => {
    if (!isActive || !selectMode) return;
    return registerBackHandler(() => { exitSelectMode(); return true; });
  }, [isActive, selectMode]);

  // Two-pane view: Android Back closes the open game before leaving the tab.
  useEffect(() => {
    if (!isActive || !split || openId == null) return;
    return registerBackHandler(() => { setOpenId(null); return true; });
  }, [isActive, split, openId]);

  // Dashboard quick actions that land here.
  useEffect(() => onQuickAction(a => {
    if (a !== 'checkOut' && a !== 'checkIn') return false;
    exitSelectMode();
    setFilter(a === 'checkOut' ? 'available' : 'out');
    return true;
  }), [load]);   // eslint-disable-line react-hooks/exhaustive-deps

  const selectedCount = Object.keys(selectedIds).length;

  // "Unplayed" is opt-in: the user picks which owned games they haven't played.
  // If every selected game is already marked, the same button clears the mark.
  const selectedGames = games.filter(g => selectedIds[g.bgg_id]);
  const allMarkedUnplayed = selectedGames.length > 0 && selectedGames.every(g => g.is_unplayed);

  const bulkToggleUnplayed = () => {
    if (!selectedGames.length) return;
    if (allMarkedUnplayed) {
      db.setUnplayed(selectedGames.map(g => g.bgg_id), false);
    } else {
      // Only owned games with no logged plays can be "unplayed".
      const eligible = selectedGames.filter(g => g.own === 1 && !(playCounts[g.bgg_id] > 0));
      const skipped = selectedGames.length - eligible.length;
      if (!eligible.length) {
        Alert.alert('Already played', 'Games with a logged play, and games you don\'t own, can\'t be marked unplayed.');
        return;
      }
      db.setUnplayed(eligible.map(g => g.bgg_id), true);
      if (skipped > 0) {
        Alert.alert('Marked unplayed', `${eligible.length} marked. ${skipped} skipped: they already have a logged play or aren't owned.`);
      }
    }
    exitSelectMode();
    load();
  };

  const bulkRemove = () => {
    const ids = Object.keys(selectedIds).map(Number);
    if (!ids.length) return;
    const n = ids.length;
    Alert.alert(
      'Remove from Library?',
      `Remove ${n} game${n !== 1 ? 's' : ''} from Board Game Library?\n\n` +
      'This will delete their check-out history and play logs from this app only.\n\n' +
      'This does NOT delete them from BGG. Any that are still in your BGG collection will be added back the next time you sync.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: `Remove ${n}`, style: 'destructive', onPress: () => {
          db.bulkDeleteGames(ids);
          exitSelectMode();
          load();
        } },
      ],
    );
  };

  const members = db.listUsers();
  const ownerLabels = db.gameOwnerLabels(collections, members, gcMap);
  const ownerName = (col: db.Collection) =>
    col.owner_user_id ? (members.find(m => m.id === col.owner_user_id)?.first_name ?? null) : null;

  const doClaim = (userId: number | null) => {
    if (claimColId == null) return;
    db.claimCollection(claimColId, userId);
    setClaimOpen(false);
    loadCollections();
    const col = collections.find(c => c.id === claimColId);
    const who = userId == null ? 'released'
      : (() => { const u = members.find(m => m.id === userId); return u ? `${u.first_name} ${u.last_name}` : 'updated'; })();
    Alert.alert('Done', userId == null ? `Released claim on ${col?.name ?? 'collection'}.`
                                        : `${col?.name ?? 'Collection'} claimed by ${who}.`);
  };

  const allTags = useMemo(() => {
    const set = new Set<string>();
    games.forEach(g => (g.tags || '').split(',').forEach(t => { const v = t.trim(); if (v) set.add(v); }));
    return Array.from(set).sort();
  }, [games]);

  const activeFilterCount = [
    fPlayers !== 'Any', fBestAt !== 'Any', fTime !== 'Any', fComplexity !== 'Any',
    fTag !== 'Any', !fShowExpansions, fHasInsert, fUnplayed, fCoop !== 'Any',
    !(fCollectionStatus.length === 1 && fCollectionStatus[0] === 'all'),
  ].filter(Boolean).length;

  const resetFilters = () => {
    setFPlayers('Any'); setFExactPlayers(false); setFBestAt('Any');
    setFTime('Any'); setFComplexity('Any'); setFTag('Any');
    setFShowExpansions(true); setFHasInsert(false); setFUnplayed(false); setFCoop('Any');
    setFCollectionStatus(['all']);
  };

  const matchesCoop = (g: Game, mode: 'Any' | 'coop' | 'competitive'): boolean => {
    if (mode === 'Any') return true;
    if (mode === 'coop') return g.is_cooperative === 1;
    return g.is_cooperative === 0;
  };

  const filtered = games.filter(g => {
    if (filter === 'favs' && !g.is_favorite) return false;
    // Only owned games are ever loanable, so only they can be "Available".
    if (filter === 'available' && (g.own !== 1 || openLoans[g.bgg_id])) return false;
    if (filter === 'out' && !openLoans[g.bgg_id]) return false;
    if (!fShowExpansions && g.is_expansion) return false;
    if (fHasInsert && !g.has_insert) return false;
    if (fUnplayed && !(g.own === 1 && g.is_unplayed)) return false;
    if (fTag !== 'Any') {
      const tags = (g.tags || '').split(',').map(t => t.trim()).filter(Boolean);
      if (!tags.includes(fTag)) return false;
    }
    if (!matchesPlayers(g, fPlayers, fExactPlayers)) return false;
    if (!matchesBestAt(g, fBestAt)) return false;
    if (!matchesTime(g, fTime)) return false;
    if (!matchesComplexity(g, fComplexity)) return false;
    if (!matchesCoop(g, fCoop)) return false;
    return collectionPass(g);
  });

  // Normalise protocol-relative URLs stored before the https fix
  const thumbUri = (url?: string | null) => {
    if (!url) return null;
    return url.startsWith('//') ? `https:${url}` : url;
  };

  return (
    <View style={[s.container, s.splitRow]}>
      {/* Left: the list. This column stays in the same place whether or not the right pane is
          shown, so unfolding or folding the phone never resets search, filters or scrolling. */}
      <View style={[s.listCol, split && { width: winWidth, flex: 0 }]}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.headerTitle}>Games</Text>
        <View style={s.headerBtns}>
          <TouchableOpacity onPress={() => setViewOpen(true)} style={s.headerBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel={`View options. Currently ${viewMode === 'table' ? 'table' : `${viewMode}, ${cardSize} size`}`}>
            <Ionicons name={viewMode === 'table' ? 'list-outline' : viewMode === 'shelf' ? 'apps-outline' : 'grid-outline'} size={24} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={openAdd} style={s.headerBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Add from BGG">
            <Ionicons name="add-circle-outline" size={26} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setMenuOpen(true)} style={s.headerBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="More options">
            <Ionicons name="ellipsis-vertical" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Search bar */}
      <View style={s.searchBar}>
        <Ionicons name="search" size={16} color={DS.ink500} style={{ marginRight: SP.sm - 2 }} />
        <TextInput
          ref={searchRef}
          style={[s.searchInput, totalGames === 0 && s.searchInputDisabled]}
          placeholder={totalGames === 0 ? 'Add a game to search' : 'Search games…'}
          placeholderTextColor={DS.ink500}
          value={search}
          onChangeText={q => { setSearch(q); load(q); }}
          editable={totalGames > 0}
          returnKeyType="search"
          accessibilityLabel="Search games"
          accessibilityHint="Type to filter the game list"
        />
        {search ? (
          <TouchableOpacity onPress={() => { setSearch(''); load(''); }} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={16} color={DS.ink500} />
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity
          onPress={() => setFiltersOpen(true)}
          style={s.filtersIconBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={activeFilterCount > 0 ? `Filters, ${activeFilterCount} active` : 'Filters'}
        >
          <Ionicons name="options-outline" size={18} color={activeFilterCount > 0 ? DS.blue600 : DS.ink500} />
          {activeFilterCount > 0 ? (
            <View style={s.filtersBadge}>
              <Text style={s.filtersBadgeTxt}>{activeFilterCount}</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      </View>

      {/* Quick filters — single mutually-exclusive group */}
      <View style={s.filterRow}>
        {(['all', 'available', 'out'] as const).map(f => (
          <TouchableOpacity key={f} style={[s.filterChip, filter === f && s.filterChipActive]} onPress={() => setFilter(f)} accessibilityRole="button" accessibilityLabel={f === 'all' ? 'Show all games' : f === 'available' ? 'Show available games only' : 'Show checked out games only'} accessibilityState={{ selected: filter === f }}>
            <Text style={[s.filterChipTxt, filter === f && s.filterChipTxtActive]}>
              {f === 'all' ? 'All' : f === 'available' ? 'Available' : 'Out'}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity style={[s.filterChip, filter === 'favs' && s.filterChipFav]} onPress={() => setFilter('favs')} accessibilityRole="button" accessibilityLabel="Show favorites only" accessibilityState={{ selected: filter === 'favs' }}>
          <Text style={[s.filterChipTxt, filter === 'favs' && s.filterChipFavTxt]}>★ Favs</Text>
        </TouchableOpacity>
      </View>

      {/* Library tabs + comparison — only when ≥2 collections exist */}
      {collections.length >= 2 && (
        <View style={s.collBar}>
          <Text style={s.compareHint}>Compare collections to see which games are shared, or unique to one.</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.collScroll}>
            <TouchableOpacity
              style={[s.collChip, activeCollection === null && s.collChipActive]}
              onPress={() => { setActiveCollection(null); if (compareMode === 'only' || compareMode === 'diff') setCompareMode('off'); }}
              accessibilityRole="button"
              accessibilityLabel="All collections"
              accessibilityState={{ selected: activeCollection === null }}>
              <Text style={[s.collChipTxt, activeCollection === null && s.collChipTxtActive]}>All</Text>
            </TouchableOpacity>
            {collections.map(col => (
              <TouchableOpacity key={col.id}
                style={[s.collChip, activeCollection === col.id && s.collChipActive]}
                onPress={() => setActiveCollection(col.id)}
                accessibilityRole="button"
                accessibilityLabel={`${col.name}, ${col.game_count} games${ownerName(col) ? `, owned by ${ownerName(col)}` : ''}`}
                accessibilityState={{ selected: activeCollection === col.id }}>
                <Text style={[s.collChipTxt, activeCollection === col.id && s.collChipTxtActive]}>{col.name} ({col.game_count}){ownerName(col) ? ` 👤 ${ownerName(col)}` : ''}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cmpScroll}>
            {(([['off', 'Compare: Off'], ['shared', 'Shared by all'], ['only', 'Only in this'], ['diff', 'In this, not in…']]) as [typeof compareMode, string][]).map(([m, label]) => (
              <TouchableOpacity key={m}
                style={[s.cmpChip, compareMode === m && s.cmpChipActive]}
                onPress={() => {
                  setCompareMode(m);
                  if ((m === 'only' || m === 'diff') && activeCollection === null && collections.length) setActiveCollection(collections[0].id);
                }}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: compareMode === m }}>
                <Text style={[s.cmpChipTxt, compareMode === m && s.cmpChipTxtActive]}>{label}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={[s.cmpChip, { flexDirection: 'row', alignItems: 'center', gap: 4 }]}
              onPress={() => router.push({ pathname: '/compare', params: activeCollection != null ? { a: String(activeCollection) } : {} })}
              accessibilityRole="button"
              accessibilityLabel="Compare two collections side by side">
              <Ionicons name="git-compare-outline" size={14} color={DS.blue600} />
              <Text style={s.cmpChipTxt}>Side by side</Text>
            </TouchableOpacity>
          </ScrollView>
          {compareMode === 'diff' && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.cmpScroll}>
              <Text style={s.vsLabel}>not in:</Text>
              {collections.filter(c => c.id !== activeCollection).map(col => (
                <TouchableOpacity key={col.id}
                  style={[s.cmpChip, compareOther === col.id && s.cmpChipActive]}
                  onPress={() => setCompareOther(col.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Not in ${col.name}`}
                  accessibilityState={{ selected: compareOther === col.id }}>
                  <Text style={[s.cmpChipTxt, compareOther === col.id && s.cmpChipTxtActive]}>{col.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      )}

      <Text style={s.count}>{filtered.length} game{filtered.length !== 1 ? 's' : ''}</Text>

      <FlatList
        key={`${viewMode}-${numColumns}`}
        keyboardShouldPersistTaps="handled"
        data={filtered}
        numColumns={numColumns}
        ListHeaderComponent={viewMode === 'table' && wideTable ? (
          <View style={s.tHeader} accessible={false} importantForAccessibility="no-hide-descendants">
            <Text style={[s.tHeadTxt, { flex: 1 }]}>Game</Text>
            <Text style={[s.tHeadTxt, s.tColNum]}>Rating</Text>
            <Text style={[s.tHeadTxt, s.tColNum]}>Plays</Text>
            <Text style={[s.tHeadTxt, s.tColStatus]}>Status</Text>
          </View>
        ) : undefined}
        keyExtractor={g => String(g.bgg_id)}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        updateCellsBatchingPeriod={50}
        windowSize={7}
        removeClippedSubviews={false}
        renderItem={({ item: g }) => {
          const loan = openLoans[g.bgg_id];
          const plays = playCounts[g.bgg_id] ?? 0;
          // Large cards use BGG's full-size cover: the thumbnail is small and looks blocky stretched.
          const uri = thumbUri(cardSize === 'large' && g.image_url ? g.image_url : g.thumbnail_url);
          // Determine status badge style
          const isOverdue = loan && loan.overdue;
          const badgeContainerStyle = isOverdue ? s.badgeOverdue : loan ? s.badgeOut : s.badgeIn;
          const badgeDotStyle       = isOverdue ? s.badgeDotOverdue : loan ? s.badgeDotOut : s.badgeDotIn;
          const badgeTextStyle      = isOverdue ? s.badgeTxtOverdue : loan ? s.badgeTxtOut : s.badgeTxtIn;
          const badgeLabel          = isOverdue
            ? `Overdue · ${loan.first_name}`
            : loan
            ? `Out · ${loan.first_name}`
            : 'Available';
          const isSelected = !!selectedIds[g.bgg_id];
          const notPlayedYet = g.own === 1 && !!g.is_unplayed;
          const a11yLabel = selectMode
            ? `${g.name}, ${isSelected ? 'selected' : 'not selected'}`
            : `${g.name}, ${loan ? 'checked out' : 'available'}${notPlayedYet ? ', not played yet' : ''}`;

          // Table layout: one compact row per game — the same info and the
          // same tap / long-press / select behaviour as a card.
          // Shelf layout: just the box art, with a coloured strip for checked out / overdue.
          if (viewMode === 'shelf') {
            const coverUri = thumbUri(g.image_url || g.thumbnail_url);
            const isOpen = split && !selectMode && openId === g.bgg_id;
            return (
              <TouchableOpacity
                style={[s.shelfTile, { width: cardWidth }, (isSelected || isOpen) && s.cardSelected]}
                onPress={() => selectMode ? toggleSelected(g.bgg_id) : openGame(g.bgg_id)}
                onLongPress={() => selectMode ? toggleSelected(g.bgg_id) : enterSelectMode(g.bgg_id)}
                accessibilityRole="button"
                accessibilityLabel={a11yLabel}
              >
                <View style={s.shelfImg}>
                  {coverUri ? <GameThumb uri={coverUri} /> : <Text style={s.imgPlaceholder}>🎲</Text>}
                </View>
                {selectMode ? (
                  <View style={s.selectCheck} accessible={false}>
                    <Ionicons name={isSelected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={isSelected ? DS.blue600 : '#fff'} />
                  </View>
                ) : null}
                {g.is_favorite ? (
                  <View style={s.favBadge} accessible={false}><Text style={s.favBadgeTxt}>★</Text></View>
                ) : null}
                {loan ? <View style={[s.shelfStrip, { backgroundColor: isOverdue ? DS.dangerSolid : DS.warnSolid }]} accessible={false} /> : null}
              </TouchableOpacity>
            );
          }
          if (viewMode === 'table') {
            const rowUri = thumbUri(g.thumbnail_url);
            const meta = [g.year, g.min_players && g.max_players ? `${g.min_players}–${g.max_players}p` : null, g.playing_time ? `${g.playing_time}m` : null].filter(Boolean).join(' · ');
            const st = g.own === 1
              ? { bg: isOverdue ? DS.dangerBg : loan ? DS.warnBg : DS.okBg, fg: isOverdue ? DS.dangerText : loan ? DS.warnText : DS.okText, label: badgeLabel }
              : g.bgg_status
              ? { bg: bgg.STATUS_COLORS[g.bgg_status as bgg.BggStatus].bg, fg: bgg.STATUS_COLORS[g.bgg_status as bgg.BggStatus].text, label: bgg.STATUS_LABELS[g.bgg_status as bgg.BggStatus] ?? g.bgg_status }
              : null;
            return (
              <TouchableOpacity
                style={[s.tRow, (isSelected || (split && !selectMode && openId === g.bgg_id)) && s.cardSelected]}
                onPress={() => selectMode ? toggleSelected(g.bgg_id) : openGame(g.bgg_id)}
                onLongPress={() => selectMode ? toggleSelected(g.bgg_id) : enterSelectMode(g.bgg_id)}
                accessibilityRole="button"
                accessibilityLabel={a11yLabel}
              >
                {selectMode ? (
                  <Ionicons name={isSelected ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={isSelected ? DS.blue600 : DS.ink500} accessible={false} />
                ) : null}
                <View style={s.tThumb}>
                  {rowUri ? <GameThumb uri={rowUri} /> : <Text style={s.imgPlaceholder}>🎲</Text>}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.tName} numberOfLines={1}>{g.is_favorite ? '★ ' : ''}{g.name}</Text>
                  <Text style={s.tMeta} numberOfLines={1}>{meta}</Text>
                  {notPlayedYet ? (
                    <View style={s.tUnplayed} accessible={false}><Text style={s.tUnplayedTxt} allowFontScaling={false}>UNPLAYED</Text></View>
                  ) : null}
                </View>
                {wideTable ? <Text style={[s.tMeta, s.tColNum]}>{g.avg_rating ? g.avg_rating.toFixed(1) : '—'}</Text> : null}
                {wideTable ? <Text style={[s.tMeta, s.tColNum]}>{plays}</Text> : null}
                {st ? (
                  <View style={[s.tStatus, { backgroundColor: st.bg }, wideTable && s.tColStatus]}>
                    <Text style={[s.badgeTxt, { color: st.fg }]} numberOfLines={1}>{st.label}</Text>
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          }
          return (
            <TouchableOpacity
              style={[s.card, { width: cardWidth }, (isSelected || (split && !selectMode && openId === g.bgg_id)) && s.cardSelected]}
              onPress={() => selectMode ? toggleSelected(g.bgg_id) : openGame(g.bgg_id)}
              onLongPress={() => selectMode ? toggleSelected(g.bgg_id) : enterSelectMode(g.bgg_id)}
              accessibilityRole="button"
              accessibilityLabel={selectMode
                ? `${g.name}, ${isSelected ? 'selected' : 'not selected'}`
                : `${g.name}, ${loan ? 'checked out' : 'available'}${g.own === 1 && g.is_unplayed ? ', not played yet' : ''}`}
            >
              {selectMode ? (
                <View style={s.selectCheck} accessible={false}>
                  <Ionicons name={isSelected ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={isSelected ? DS.blue600 : '#fff'} />
                </View>
              ) : null}
              {g.is_favorite ? (
                <View style={s.favBadge} accessible={true} accessibilityLabel="Favorite">
                  <Text style={s.favBadgeTxt}>★</Text>
                </View>
              ) : null}
              <View style={s.imgBox}>
                {uri ? <GameThumb uri={uri} /> : <Text style={s.imgPlaceholder}>🎲</Text>}
                {g.own === 1 && g.is_unplayed ? (
                  <View style={s.ribbonWrap} pointerEvents="none" accessible={false}>
                    {/* Decorative — the card's accessibility label already says "not played
                        yet" — so it must not grow with the system font size and spill out of the band. */}
                    <View style={s.ribbon}><Text style={s.ribbonTxt} allowFontScaling={false}>UNPLAYED</Text></View>
                  </View>
                ) : null}
              </View>
              <View style={s.cardBody}>
                {/* Status badge above title — only owned games are loanable,
                    so only they get an Available/Out/Overdue tag; every other
                    BGG status (Wishlist, For Trade, ...) gets its own colored
                    tag instead, so the different statuses stand apart. */}
                {g.own === 1 ? (
                  <View style={[s.badge, badgeContainerStyle]}>
                    <View style={[s.badgeDot, badgeDotStyle]} />
                    <Text style={[s.badgeTxt, badgeTextStyle]}>{badgeLabel}</Text>
                  </View>
                ) : g.bgg_status ? (
                  <View style={[s.badge, { backgroundColor: bgg.STATUS_COLORS[g.bgg_status as bgg.BggStatus].bg }]}>
                    <Text style={[s.badgeTxt, { color: bgg.STATUS_COLORS[g.bgg_status as bgg.BggStatus].text }]}>
                      {bgg.STATUS_LABELS[g.bgg_status as bgg.BggStatus] ?? g.bgg_status}
                    </Text>
                  </View>
                ) : null}
                <Text style={s.cardName} numberOfLines={2}>{g.name}</Text>
                <Text style={s.cardMeta}>
                  {[g.year, g.min_players && g.max_players ? `${g.min_players}–${g.max_players}p` : null, g.playing_time ? `${g.playing_time}m` : null].filter(Boolean).join(' · ')}
                </Text>
                {g.best_players ? <Text style={s.cardBestAt}>Best: {g.best_players}p</Text> : null}
                {ownerLabels[g.bgg_id] ? <Text style={s.cardOwners} numberOfLines={2}>Owned by {ownerLabels[g.bgg_id].join(', ')}</Text> : null}
                {plays > 0 && <Text style={s.cardPlays}>{plays} play{plays !== 1 ? 's' : ''}</Text>}
              </View>
            </TouchableOpacity>
          );
        }}
        extraData={{ openLoans, playCounts, selectMode, selectedIds, viewMode, cardSize }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); setRefreshing(false); }} />}
        contentContainerStyle={{ padding: SP.sm }}
        {...(numColumns > 1 ? { columnWrapperStyle: { gap: SP.sm } } : {})}
        ItemSeparatorComponent={() => <View style={{ height: SP.sm }} />}
      />

      {/* Bulk-edit action bar (select mode) */}
      {selectMode ? (
        <View style={s.bulkBar}>
          <Text style={s.bulkBarCount}>{selectedCount} selected</Text>
          <View style={{ flexDirection: 'row', gap: SP.sm }}>
            <TouchableOpacity
              style={[s.bulkBarBtn, selectedCount === 0 && { opacity: 0.5 }]}
              onPress={bulkToggleUnplayed}
              disabled={selectedCount === 0}
              accessibilityRole="button"
              accessibilityLabel={allMarkedUnplayed ? 'Clear the unplayed mark on selected games' : 'Mark selected games as not played yet'}
              accessibilityState={{ disabled: selectedCount === 0 }}>
              <Text style={s.bulkBarBtnTxt}>{allMarkedUnplayed ? 'Played' : 'Unplayed'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[s.bulkBarBtn, s.bulkBarBtnDanger, selectedCount === 0 && { opacity: 0.5 }]}
              onPress={bulkRemove}
              disabled={selectedCount === 0}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${selectedCount} selected game${selectedCount !== 1 ? 's' : ''} from library`}
              accessibilityState={{ disabled: selectedCount === 0 }}>
              <Text style={s.bulkBarBtnTxt}>Remove</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.bulkBarCancel} onPress={exitSelectMode} accessibilityRole="button" accessibilityLabel="Cancel selection">
              <Text style={s.bulkBarCancelTxt}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
      </View>

      {/* Right: the open game, on wide screens only */}
      {split ? (
        <View style={[s.pane, { width: paneWidth }]}>
          {openId != null ? (
            <GameDetailView key={openId} bggId={openId} embedded onOpenGame={setOpenId} onClose={() => setOpenId(null)}
              onChanged={() => load()} onRemoved={() => { setOpenId(null); load(); }} />
          ) : (
            <View style={s.paneEmpty}>
              <Ionicons name="dice-outline" size={40} color={DS.ink500} />
              <Text style={s.paneEmptyTxt}>Pick a game to see its details here.</Text>
            </View>
          )}
        </View>
      ) : null}

      {/* View options: cards or table, and card size */}
      <AppModal visible={viewOpen} transparent animationType="fade" onRequestClose={() => setViewOpen(false)} accessibilityViewIsModal={true}>
        <Pressable style={s.overlay} onPress={() => setViewOpen(false)} />
        <View style={s.viewWrap} pointerEvents="box-none">
        <View style={s.viewSheet}>
          <Text style={s.viewTitle}>View</Text>
          <View style={s.viewRow}>
            {([['cards', 'Cards', 'grid-outline'], ['shelf', 'Shelf', 'apps-outline'], ['table', 'Table', 'list-outline']] as const).map(([val, lab, icon]) => (
              <TouchableOpacity key={val} style={[s.viewOpt, viewMode === val && s.viewOptActive]} onPress={() => saveView({ games_view: val })} accessibilityRole="button" accessibilityLabel={`${lab} view`} accessibilityState={{ selected: viewMode === val }}>
                <Ionicons name={icon} size={20} color={viewMode === val ? DS.blue700 : DS.ink600} />
                <Text style={[s.viewOptTxt, viewMode === val && s.viewOptTxtActive]}>{lab}</Text>
              </TouchableOpacity>
            ))}
          </View>
          {viewMode !== 'table' ? (
            <>
              <Text style={s.viewTitle}>{viewMode === 'shelf' ? 'Cover size' : 'Card size'}</Text>
              <View style={s.viewRow}>
                {([['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']] as const).map(([val, lab]) => (
                  <TouchableOpacity key={val} style={[s.viewOpt, cardSize === val && s.viewOptActive]} onPress={() => saveView({ card_size: val })} accessibilityRole="button" accessibilityLabel={`${lab} cards`} accessibilityState={{ selected: cardSize === val }}>
                    <Text style={[s.viewOptTxt, cardSize === val && s.viewOptTxtActive]}>{lab}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}
          <TouchableOpacity style={s.viewDone} onPress={() => setViewOpen(false)} accessibilityRole="button" accessibilityLabel="Done">
            <Text style={s.viewDoneTxt}>Done</Text>
          </TouchableOpacity>
        </View>
        </View>
      </AppModal>

      {/* ⋯ menu */}
      <AppModal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)} accessibilityViewIsModal={true}>
        <Pressable style={s.overlay} onPress={() => setMenuOpen(false)} />
        <View style={[s.menu, { maxHeight: winHeight - 140 }]}>
          <ScrollView bounces={false}>
            <TouchableOpacity style={s.menuItem} onPress={() => closeMenuThen(() => setSettingsOpen(true))} accessibilityRole="button" accessibilityLabel="Sync collection from BGG">
              <Ionicons name="sync-outline" size={20} color={DS.blue600} />
              <Text style={s.menuTxt}>Sync with BGG</Text>
            </TouchableOpacity>
            <View style={s.menuDivider} />
            <TouchableOpacity style={s.menuItem} onPress={() => closeMenuThen(openAdd)} accessibilityRole="button" accessibilityLabel="Add individual game from BGG">
              <Ionicons name="add-circle-outline" size={20} color={DS.blue600} />
              <Text style={s.menuTxt}>Add from BGG</Text>
            </TouchableOpacity>
            <View style={s.menuDivider} />
            <TouchableOpacity style={s.menuItem} onPress={() => closeMenuThen(() => router.push('/add-game-manual'))} accessibilityRole="button" accessibilityLabel="Add a game manually">
              <Ionicons name="create-outline" size={20} color={DS.blue600} />
              <Text style={s.menuTxt}>Add Manually</Text>
            </TouchableOpacity>
            <View style={s.menuDivider} />
            <TouchableOpacity style={s.menuItem} onPress={() => closeMenuThen(openRandom)} accessibilityRole="button" accessibilityLabel="Game picker">
              <Ionicons name="dice-outline" size={20} color={DS.blue600} />
              <Text style={s.menuTxt}>Game Picker</Text>
            </TouchableOpacity>
            {collections.length >= 1 && (
              <>
                <View style={s.menuDivider} />
                <TouchableOpacity style={s.menuItem} onPress={() => closeMenuThen(openClaim)} accessibilityRole="button" accessibilityLabel="Claim a collection">
                  <Ionicons name="person-outline" size={20} color={DS.blue600} />
                  <Text style={s.menuTxt}>Claim Collection…</Text>
                </TouchableOpacity>
              </>
            )}
            {collections.length >= 1 && (
              <>
                <View style={s.menuDivider} />
                <TouchableOpacity style={s.menuItem} onPress={() => closeMenuThen(openClear)} accessibilityRole="button" accessibilityLabel="Clear collections">
                  <Ionicons name="trash-outline" size={20} color={DS.dangerSolid} />
                  <Text style={[s.menuTxt, { color: DS.dangerText }]}>Clear Collections…</Text>
                </TouchableOpacity>
              </>
            )}
          </ScrollView>
        </View>
      </AppModal>

      {/* ── Add Game modal ─────────────────────────────────────────────────── */}
      <AppModal visible={addOpen} transparent animationType="slide" onRequestClose={() => setAddOpen(false)} accessibilityViewIsModal={true}>
        <KeyboardAvoidingView style={s.modalRoot} behavior="padding">
        <Pressable style={s.overlay} onPress={() => setAddOpen(false)} />
        <SheetBody style={s.sheet}>
          <SheetHandle showClose={false}>
            <View style={s.sheetHeaderRow}>
              <Text style={s.sheetTitle}>Add Game</Text>
              <TouchableOpacity onPress={() => setAddOpen(false)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={22} color={DS.ink500} />
              </TouchableOpacity>
            </View>
          </SheetHandle>

          {/* Search step */}
          {!addSelected ? (
            <>
              <View style={s.addSearchRow}>
                <TextInput
                  style={[s.input, { flex: 1, marginBottom: 0 }]}
                  value={addQuery}
                  onChangeText={setAddQuery}
                  placeholder="Search BoardGameGeek…"
                  placeholderTextColor={DS.ink500}
                  returnKeyType="search"
                  onSubmitEditing={doSearch}
                  autoFocus
                />
                <TouchableOpacity style={s.searchBtn} onPress={doSearch} accessibilityRole="button" accessibilityLabel="Search">
                  {addSearching
                    ? <ActivityIndicator color="#fff" size="small" />
                    : <Ionicons name="search" size={18} color="#fff" />}
                </TouchableOpacity>
                <TouchableOpacity style={s.searchBtn} onPress={() => { setAddOpen(false); router.push('/scan-barcode'); }} accessibilityRole="button" accessibilityLabel="Scan a barcode (beta)">
                  <Ionicons name="barcode-outline" size={18} color="#fff" />
                </TouchableOpacity>
              </View>
              <Text style={s.settingsHint}>Search BoardGameGeek to add a game with its full details filled in automatically.</Text>
              <SectionList
                sections={bgg.groupSearchResults(addResults)}
                stickySectionHeadersEnabled={false}
                renderSectionHeader={({ section }) => <SearchSectionHeader title={section.title} count={section.data.length} />}
                keyExtractor={r => String(r.bgg_id)}
                keyboardShouldPersistTaps="handled"
                style={{ marginTop: SP.sm, maxHeight: 360, flexShrink: 1 }}
                ListEmptyComponent={
                  !addSearching && addQuery.length > 0
                    ? <Text style={s.emptyTxt}>No results — try a different title.</Text>
                    : undefined
                }
                renderItem={({ item: r }) => (
                  <TouchableOpacity style={s.resultRow} onPress={() => selectResult(r)} accessibilityRole="button" accessibilityLabel={r.year ? `${r.name}, ${r.year}` : r.name}>
                    <View style={{ flex: 1 }}>
                      <Text style={s.resultName}>{r.name}</Text>
                      {r.year ? <Text style={s.resultYear}>{r.year}</Text> : null}
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={DS.line200} />
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: DS.line100 }} />}
              />
            </>
          ) : (
            /* Confirm step */
            <ScrollView>
              <TouchableOpacity style={s.backRow} onPress={() => { setAddSelected(null); setAddDetails(null); }} accessibilityRole="button" accessibilityLabel="Back to results">
                <Ionicons name="arrow-back" size={16} color={DS.blue600} />
                <Text style={s.backTxt}>Back to results</Text>
              </TouchableOpacity>
              {!addDetails
                ? <ActivityIndicator style={{ marginTop: SP.xxl }} color={DS.blue600} />
                : (
                  <View>
                    <Text style={s.confirmName}>{addDetails.name}</Text>
                    <Text style={s.confirmMeta}>
                      {[addDetails.year,
                        addDetails.min_players && addDetails.max_players ? `${addDetails.min_players}–${addDetails.max_players} players` : null,
                        addDetails.playing_time ? `${addDetails.playing_time} min` : null,
                        addDetails.weight ? `Complexity ${addDetails.weight.toFixed(1)}/5` : null,
                      ].filter(Boolean).join(' · ')}
                    </Text>
                    {addDetails.designers?.length ? <Text style={s.confirmMeta}>By {addDetails.designers.join(', ')}</Text> : null}
                    {addDetails.description
                      ? <Text style={s.confirmDesc} numberOfLines={4}>{addDetails.description}</Text>
                      : null}
                    <Text style={[s.label, { marginTop: SP.md }]}>Status (optional)</Text>
                    <StatusPicker value={addStatus} onChange={setAddStatus} />
                    <TouchableOpacity style={[s.sheetBtn, { marginTop: SP.lg }]} onPress={confirmAdd} disabled={addSaving} accessibilityRole="button" accessibilityLabel="Add to Library" accessibilityState={{ disabled: addSaving }}>
                      {addSaving
                        ? <ActivityIndicator color="#fff" />
                        : <Text style={s.sheetBtnTxt}>Add to Library</Text>}
                    </TouchableOpacity>
                  </View>
                )}
            </ScrollView>
          )}
        </SheetBody>
        </KeyboardAvoidingView>
      </AppModal>

      {/* ── Random game modal ──────────────────────────────────────────────── */}
      <AppModal visible={randomOpen} transparent animationType="slide" onRequestClose={() => setRandomOpen(false)} accessibilityViewIsModal={true}>
        <Pressable style={s.overlay} onPress={() => setRandomOpen(false)} />
        <SheetBody style={s.sheet}>
          <SheetHandle showClose={false}>
            <View style={s.sheetHeaderRow}>
              <Text style={s.sheetTitle}>🎲 Game Picker</Text>
              <TouchableOpacity onPress={() => setRandomOpen(false)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={22} color={DS.ink500} />
              </TouchableOpacity>
            </View>
          </SheetHandle>
          <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
            <Text style={s.rndLabel}>Players</Text>
            <View style={s.rndChipRow}>
              {['Any', '1', '2', '3', '4', '5', '6', '7', '8+'].map(v => (
                <TouchableOpacity key={v} style={[s.filterChip, rndPlayers === v && s.filterChipActive]} onPress={() => setRndPlayers(v)} accessibilityRole="button" accessibilityLabel={`Players: ${v}`} accessibilityState={{ selected: rndPlayers === v }}>
                  <Text style={[s.filterChipTxt, rndPlayers === v && s.filterChipTxtActive]}>{v}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={s.rndLabel}>Max play time</Text>
            <View style={s.rndChipRow}>
              {([['Any', 'Any'], ['30', '≤30m'], ['60', '≤60m'], ['90', '≤90m'], ['120', '≤120m']] as const).map(([val, lab]) => (
                <TouchableOpacity key={val} style={[s.filterChip, rndTime === val && s.filterChipActive]} onPress={() => setRndTime(val)} accessibilityRole="button" accessibilityLabel={`Max play time: ${lab}`} accessibilityState={{ selected: rndTime === val }}>
                  <Text style={[s.filterChipTxt, rndTime === val && s.filterChipTxtActive]}>{lab}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={s.rndLabel}>Complexity</Text>
            <View style={s.rndChipRow}>
              {([['Any', 'Any'], ['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']] as const).map(([val, lab]) => (
                <TouchableOpacity key={val} style={[s.filterChip, rndComplexity === val && s.filterChipActive]} onPress={() => setRndComplexity(val)} accessibilityRole="button" accessibilityLabel={`Complexity: ${lab}`} accessibilityState={{ selected: rndComplexity === val }}>
                  <Text style={[s.filterChipTxt, rndComplexity === val && s.filterChipTxtActive]}>{lab}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={s.rndLabel}>Cooperative / Competitive</Text>
            <View style={s.rndChipRow}>
              {([['Any', 'Any'], ['coop', '🤝 Cooperative'], ['competitive', '⚔️ Competitive']] as const).map(([val, lab]) => (
                <TouchableOpacity key={val} style={[s.filterChip, rndCoop === val && s.filterChipActive]} onPress={() => setRndCoop(val)} accessibilityRole="button" accessibilityLabel={`Type: ${lab}`} accessibilityState={{ selected: rndCoop === val }}>
                  <Text style={[s.filterChipTxt, rndCoop === val && s.filterChipTxtActive]}>{lab}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={s.rndCheckRow} onPress={() => setRndAvailable(v => !v)} accessibilityRole="checkbox" accessibilityLabel="Only available (not checked out)" accessibilityState={{ checked: rndAvailable }}>
              <Ionicons name={rndAvailable ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
              <Text style={s.rndCheckTxt}>Only available (not checked out)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.rndCheckRow} onPress={() => setRndUnplayed(v => !v)} accessibilityRole="checkbox" accessibilityLabel="Only games marked unplayed" accessibilityState={{ checked: rndUnplayed }}>
              <Ionicons name={rndUnplayed ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
              <Text style={s.rndCheckTxt}>Only games I haven't played</Text>
            </TouchableOpacity>

            {rndResult === 'none' ? (
              <View style={s.rndResultBox}>
                <Text style={s.rndResultName}>No games match.</Text>
                <Text style={s.rndResultMeta}>Try loosening the criteria.</Text>
              </View>
            ) : rndResult ? (
              <View style={s.rndResultBox}>
                <Text style={s.rndResultName}>{rndResult.name}</Text>
                <Text style={s.rndResultMeta}>
                  {[
                    rndResult.year,
                    (rndResult.min_players && rndResult.max_players) ? `${rndResult.min_players}–${rndResult.max_players}p` : null,
                    rndResult.playing_time ? `${rndResult.playing_time}m` : null,
                    rndResult.weight ? `Complexity ${rndResult.weight.toFixed(1)}/5` : null,
                    openLoans[rndResult.bgg_id] ? 'checked out' : null,
                  ].filter(Boolean).join(' · ')}
                </Text>
                <TouchableOpacity style={s.rndOpenBtn} onPress={() => { const id = (rndResult as Game).bgg_id; setRandomOpen(false); openGame(id); }}>
                  <Text style={s.rndOpenBtnTxt}>Open</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <TouchableOpacity style={s.rndPickBtn} onPress={pickRandom}>
              <Text style={s.rndPickBtnTxt}>{rndResult && rndResult !== 'none' ? '🎲  Pick again' : '🎲  Pick'}</Text>
            </TouchableOpacity>
          </ScrollView>
        </SheetBody>
      </AppModal>

      {/* ── Filters modal ─────────────────────────────────────────────────── */}
      <AppModal visible={filtersOpen} transparent animationType="slide" onRequestClose={() => setFiltersOpen(false)} accessibilityViewIsModal={true}>
        <Pressable style={s.overlay} onPress={() => setFiltersOpen(false)} />
        <SheetBody style={s.sheet}>
          <SheetHandle showClose={false}>
            <View style={s.sheetHeaderRow}>
              <Text style={s.sheetTitle}>Filters</Text>
              <TouchableOpacity onPress={() => setFiltersOpen(false)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={22} color={DS.ink500} />
              </TouchableOpacity>
            </View>
          </SheetHandle>
          <ScrollView>
            <Text style={s.rndLabel}>Players</Text>
            <View style={s.rndChipRow}>
              {['Any', '1', '2', '3', '4', '5', '6', '7', '8+'].map(v => (
                <TouchableOpacity key={v} style={[s.filterChip, fPlayers === v && s.filterChipActive]} onPress={() => setFPlayers(v)} accessibilityRole="button" accessibilityLabel={`Players: ${v}`} accessibilityState={{ selected: fPlayers === v }}>
                  <Text style={[s.filterChipTxt, fPlayers === v && s.filterChipTxtActive]}>{v}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={s.rndCheckRow} onPress={() => setFExactPlayers(v => !v)} accessibilityRole="checkbox" accessibilityLabel={'Exact count (not just "supports")'} accessibilityState={{ checked: fExactPlayers }}>
              <Ionicons name={fExactPlayers ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
              <Text style={s.rndCheckTxt}>Exact count (not just "supports")</Text>
            </TouchableOpacity>

            <Text style={s.rndLabel}>Best At</Text>
            <View style={s.rndChipRow}>
              {['Any', '1', '2', '3', '4', '5', '6', '7', '8+'].map(v => (
                <TouchableOpacity key={v} style={[s.filterChip, fBestAt === v && s.filterChipActive]} onPress={() => setFBestAt(v)} accessibilityRole="button" accessibilityLabel={`Best at: ${v}`} accessibilityState={{ selected: fBestAt === v }}>
                  <Text style={[s.filterChipTxt, fBestAt === v && s.filterChipTxtActive]}>{v}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.rndLabel}>Play Time</Text>
            <View style={s.rndChipRow}>
              {([['Any', 'Any'], ['30', '≤30m'], ['60', '31–60m'], ['90', '61–90m'], ['120', '91–120m'], ['121', '121m+']] as const).map(([val, lab]) => (
                <TouchableOpacity key={val} style={[s.filterChip, fTime === val && s.filterChipActive]} onPress={() => setFTime(val)} accessibilityRole="button" accessibilityLabel={`Play time: ${lab}`} accessibilityState={{ selected: fTime === val }}>
                  <Text style={[s.filterChipTxt, fTime === val && s.filterChipTxtActive]}>{lab}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.rndLabel}>Complexity</Text>
            <View style={s.rndChipRow}>
              {([['Any', 'Any'], ['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']] as const).map(([val, lab]) => (
                <TouchableOpacity key={val} style={[s.filterChip, fComplexity === val && s.filterChipActive]} onPress={() => setFComplexity(val)} accessibilityRole="button" accessibilityLabel={`Complexity: ${lab}`} accessibilityState={{ selected: fComplexity === val }}>
                  <Text style={[s.filterChipTxt, fComplexity === val && s.filterChipTxtActive]}>{lab}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.rndLabel}>Cooperative / Competitive</Text>
            <View style={s.rndChipRow}>
              {([['Any', 'Any'], ['coop', '🤝 Cooperative'], ['competitive', '⚔️ Competitive']] as const).map(([val, lab]) => (
                <TouchableOpacity key={val} style={[s.filterChip, fCoop === val && s.filterChipActive]} onPress={() => setFCoop(val)} accessibilityRole="button" accessibilityLabel={`Type: ${lab}`} accessibilityState={{ selected: fCoop === val }}>
                  <Text style={[s.filterChipTxt, fCoop === val && s.filterChipTxtActive]}>{lab}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.rndLabel}>Collection (tap to select any combination)</Text>
            <View style={s.rndChipRow}>
              {/* Multi-select: tapping toggles a status in/out. 'All' is
                  exclusive with everything else (picking it clears the rest;
                  picking anything else while 'All' is active clears 'All').
                  'owned'/'all' are synthetic filter values (not real BGG
                  statuses) and keep the generic chip look; every real status
                  gets its own color here too, matching the badges and the
                  add/edit StatusPicker. */}
              {COLLECTION_STATUS_OPTIONS.map(([val, lab]) => {
                const c = (bgg.STATUS_COLORS as Partial<Record<string, { bg: string; text: string }>>)[val];
                const active = fCollectionStatus.includes(val);
                const toggle = () => setFCollectionStatus(prev => {
                  if (val === 'all') return ['all'];
                  const withoutAll = prev.filter(v => v !== 'all');
                  if (withoutAll.includes(val)) {
                    const next = withoutAll.filter(v => v !== val);
                    return next.length ? next : ['all'];
                  }
                  return [...withoutAll, val];
                });
                return (
                  <TouchableOpacity
                    key={val}
                    style={c
                      ? [s.filterChip, { backgroundColor: c.bg, borderColor: active ? c.text : c.bg }]
                      : [s.filterChip, active && s.filterChipActive]}
                    onPress={toggle}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`Collection: ${lab}`}
                    accessibilityState={{ checked: active }}
                  >
                    <Text style={c ? [s.filterChipTxt, { color: c.text }] : [s.filterChipTxt, active && s.filterChipTxtActive]}>{active ? '✓ ' : ''}{lab}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {allTags.length ? (
              <>
                <Text style={s.rndLabel}>Tag</Text>
                <View style={s.rndChipRow}>
                  <TouchableOpacity style={[s.filterChip, fTag === 'Any' && s.filterChipActive]} onPress={() => setFTag('Any')} accessibilityRole="button" accessibilityLabel="Tag: Any" accessibilityState={{ selected: fTag === 'Any' }}>
                    <Text style={[s.filterChipTxt, fTag === 'Any' && s.filterChipTxtActive]}>Any</Text>
                  </TouchableOpacity>
                  {allTags.map(t => (
                    <TouchableOpacity key={t} style={[s.filterChip, fTag === t && s.filterChipActive]} onPress={() => setFTag(t)} accessibilityRole="button" accessibilityLabel={`Tag: ${t}`} accessibilityState={{ selected: fTag === t }}>
                      <Text style={[s.filterChipTxt, fTag === t && s.filterChipTxtActive]}>{t}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            ) : null}

            <TouchableOpacity style={s.rndCheckRow} onPress={() => setFShowExpansions(v => !v)} accessibilityRole="checkbox" accessibilityLabel="Show expansions" accessibilityState={{ checked: fShowExpansions }}>
              <Ionicons name={fShowExpansions ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
              <Text style={s.rndCheckTxt}>Show expansions</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.rndCheckRow} onPress={() => setFHasInsert(v => !v)} accessibilityRole="checkbox" accessibilityLabel="Has 3D printed insert" accessibilityState={{ checked: fHasInsert }}>
              <Ionicons name={fHasInsert ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
              <Text style={s.rndCheckTxt}>Has 3D printed insert</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.rndCheckRow} onPress={() => setFUnplayed(v => !v)} accessibilityRole="checkbox" accessibilityLabel="Not played yet" accessibilityState={{ checked: fUnplayed }}>
              <Ionicons name={fUnplayed ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
              <Text style={s.rndCheckTxt}>Not played yet (marked unplayed)</Text>
            </TouchableOpacity>

            <View style={{ flexDirection: 'row', gap: SP.md, marginTop: SP.lg }}>
              <TouchableOpacity style={s.cancelBtn} onPress={resetFilters}>
                <Text style={s.cancelBtnTxt}>Reset</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.rndPickBtn, { flex: 1, marginTop: 0 }]} onPress={() => setFiltersOpen(false)}>
                <Text style={s.rndPickBtnTxt}>Done</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </SheetBody>
      </AppModal>

      {/* ── Clear collections modal ────────────────────────────────────────── */}
      <AppModal visible={clearOpen} transparent animationType="slide" onRequestClose={() => setClearOpen(false)} accessibilityViewIsModal={true}>
        <Pressable style={s.overlay} onPress={() => setClearOpen(false)} />
        <SheetBody style={s.sheet}>
          <SheetHandle showClose={false}>
            <View style={s.sheetHeaderRow}>
              <Text style={s.sheetTitle}>Clear Collections</Text>
              <TouchableOpacity onPress={() => setClearOpen(false)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={22} color={DS.ink500} />
              </TouchableOpacity>
            </View>
          </SheetHandle>
          <Text style={s.rndResultMeta}>A game is deleted only if no kept collection still has it. Friends are kept.</Text>
          <ScrollView style={{ maxHeight: 320, marginTop: SP.sm }}>
            {collections.map(col => {
              const on = !!clearSel[col.id];
              return (
                <TouchableOpacity key={col.id} style={s.rndCheckRow} onPress={() => setClearSel(p => ({ ...p, [col.id]: !p[col.id] }))} accessibilityRole="checkbox" accessibilityLabel={`${col.name}, ${col.game_count} games`} accessibilityState={{ checked: on }}>
                  <Ionicons name={on ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
                  <Text style={s.rndCheckTxt}>{col.name} · {col.game_count} game{col.game_count !== 1 ? 's' : ''}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <TouchableOpacity style={[s.rndPickBtn, { backgroundColor: DS.dangerSolid }]} onPress={doClearCollections}>
            <Text style={s.rndPickBtnTxt}>Clear Selected</Text>
          </TouchableOpacity>
        </SheetBody>
      </AppModal>

      {/* ── Claim collection modal ─────────────────────────────────────────── */}
      <AppModal visible={claimOpen} transparent animationType="slide" onRequestClose={() => setClaimOpen(false)} accessibilityViewIsModal={true}>
        <Pressable style={s.overlay} onPress={() => setClaimOpen(false)} />
        <SheetBody style={s.sheet}>
          <SheetHandle showClose={false}>
            <View style={s.sheetHeaderRow}>
              <Text style={s.sheetTitle}>Claim Collection</Text>
              <TouchableOpacity onPress={() => setClaimOpen(false)} accessibilityRole="button" accessibilityLabel="Close" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={22} color={DS.ink500} />
              </TouchableOpacity>
            </View>
          </SheetHandle>
          <Text style={s.rndResultMeta}>The owner can check out only games from their collection. Pick the collection, then who owns it.</Text>
          <Text style={[s.rndLabel, { marginTop: SP.md }]}>Collection</Text>
          <View style={s.rndChipRow}>
            {collections.map(col => (
              <TouchableOpacity key={col.id} style={[s.filterChip, claimColId === col.id && s.filterChipActive]} onPress={() => setClaimColId(col.id)} accessibilityRole="button" accessibilityLabel={col.name} accessibilityState={{ selected: claimColId === col.id }}>
                <Text style={[s.filterChipTxt, claimColId === col.id && s.filterChipTxtActive]}>{col.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={[s.rndLabel, { marginTop: SP.md }]}>Owner</Text>
          <ScrollView style={{ maxHeight: 240 }}>
            <TouchableOpacity style={s.rndCheckRow} onPress={() => doClaim(null)} accessibilityRole="button" accessibilityLabel="No owner, release claim">
              <Ionicons name="close-circle-outline" size={20} color={DS.ink500} />
              <Text style={s.rndCheckTxt}>No owner (release claim)</Text>
            </TouchableOpacity>
            {members.map(u => (
              <TouchableOpacity key={u.id} style={s.rndCheckRow} onPress={() => doClaim(u.id)} accessibilityRole="button" accessibilityLabel={`${u.first_name} ${u.last_name}`}>
                <Ionicons name="person-outline" size={20} color={DS.blue600} />
                <Text style={s.rndCheckTxt}>{u.first_name} {u.last_name}</Text>
              </TouchableOpacity>
            ))}
            {members.length === 0 && (
              <Text style={s.emptyTxt}>No friends yet — add one on the Friends tab first.</Text>
            )}
          </ScrollView>
        </SheetBody>
      </AppModal>

      {/* Sync with BGG modal */}
      <SyncWithBggModal visible={settingsOpen} onClose={() => setSettingsOpen(false)} onSynced={() => load()} />

    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  container:  { flex: 1, backgroundColor: DS.bg },
  splitRow:   { flexDirection: 'row' },
  listCol:    { flex: 1 },
  pane:       { borderLeftWidth: 1, borderLeftColor: DS.line200, backgroundColor: DS.bg },
  paneEmpty:  { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SP.md, padding: SP.xxl },
  paneEmptyTxt: { fontSize: 15, color: DS.ink500, textAlign: 'center' },

  // Header
  header:      { backgroundColor: DS.hdr, borderBottomWidth: 4, borderBottomColor: DS.stripe, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SP.lg, paddingVertical: SP.md },
  headerTitle: { color: '#fff', fontSize: 19, fontWeight: '700' },
  headerBtns:  { flexDirection: 'row', alignItems: 'center', gap: SP.sm },
  headerBtn:   { padding: 7 },

  // Search bar
  searchBar:   { flexDirection: 'row', alignItems: 'center', backgroundColor: DS.surface, marginHorizontal: SP.lg, marginVertical: SP.sm, borderRadius: R.md, paddingHorizontal: SP.md, paddingVertical: SP.sm + 2, borderWidth: 1, borderColor: DS.line200, shadowColor: 'rgba(16,32,47,0.08)', shadowOpacity: 1, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3, elevation: 2 },
  searchInput:         { flex: 1, fontSize: 15, color: DS.ink900 },
  searchInputDisabled: { opacity: 0.5 },
  filtersIconBtn:  { marginLeft: SP.sm, position: 'relative' },
  filtersBadge:    { position: 'absolute', top: -5, right: -7, minWidth: 15, height: 15, borderRadius: 8, backgroundColor: DS.blue600, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  filtersBadgeTxt: { color: '#fff', fontSize: 10, fontWeight: '700' },

  // Filter chips
  filterRow:           { flexDirection: 'row', paddingHorizontal: SP.lg, paddingVertical: SP.xs, gap: SP.sm },
  filterChip:          { paddingHorizontal: SP.md, paddingVertical: SP.xs + 2, borderRadius: R.pill, backgroundColor: DS.surface, borderWidth: 1, borderColor: DS.line200 },
  filterChipActive:    { backgroundColor: DS.blue050, borderColor: '#B9D3F2' },
  filterChipFav:       { backgroundColor: DS.blue050, borderColor: '#B9D3F2' },
  filterChipTxt:       { fontSize: 13, fontWeight: '600', color: DS.ink600 },
  filterChipTxtActive: { color: DS.blue700 },
  filterChipFavTxt:    { color: DS.blue700 },

  // Random-game / clear-collections modals
  rndLabel:      { fontSize: 11, fontWeight: '700', color: DS.ink600, textTransform: 'uppercase', letterSpacing: 0.4, marginTop: SP.md, marginBottom: SP.xs },
  rndChipRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: SP.xs },
  rndCheckRow:   { flexDirection: 'row', alignItems: 'center', gap: SP.sm, paddingVertical: SP.sm },
  rndCheckTxt:   { fontSize: 14, color: DS.ink900 },
  rndResultBox:  { marginTop: SP.md, padding: SP.md, borderRadius: R.md, backgroundColor: DS.blue050, borderWidth: 1, borderColor: '#B9D3F2' },
  rndResultName: { fontSize: 16, fontWeight: '700', color: DS.ink900 },
  rndResultMeta: { fontSize: 13, color: DS.ink600, marginTop: 2 },
  rndOpenBtn:    { alignSelf: 'flex-start', marginTop: SP.sm, backgroundColor: DS.blue600, paddingHorizontal: SP.md, paddingVertical: SP.xs + 2, borderRadius: R.sm },
  rndOpenBtnTxt: { color: '#fff', fontWeight: '700', fontSize: 14 },
  rndPickBtn:    { marginTop: SP.lg, backgroundColor: DS.blue600, paddingVertical: SP.md, borderRadius: R.md, alignItems: 'center' },
  rndPickBtnTxt: { color: '#fff', fontWeight: '700', fontSize: 15 },
  cancelBtn:     { flex: 1, backgroundColor: DS.bg, borderRadius: R.md, borderWidth: 1, borderColor: DS.line200, paddingVertical: SP.md, alignItems: 'center' },
  cancelBtnTxt:  { color: DS.ink600, fontWeight: '600', fontSize: 14 },

  // Count label
  count: { paddingHorizontal: SP.lg, paddingBottom: SP.xs, color: DS.ink500, fontSize: 12 },

  // Collection (library) bar + comparison
  collBar:        { paddingTop: SP.xs },
  compareHint:    { fontSize: 12, color: DS.ink500, marginBottom: SP.xs, fontStyle: 'italic', paddingHorizontal: SP.lg },
  collScroll:     { paddingHorizontal: SP.lg, gap: SP.xs, alignItems: 'center' },
  collChip:       { paddingHorizontal: SP.md, paddingVertical: SP.xs + 1, borderRadius: R.pill, backgroundColor: DS.surface, borderWidth: 1, borderColor: DS.line200 },
  collChipActive: { backgroundColor: DS.blue600, borderColor: DS.blue600 },
  collChipTxt:    { fontSize: 13, fontWeight: '700', color: DS.ink600 },
  collChipTxtActive: { color: '#fff' },
  cmpScroll:      { paddingHorizontal: SP.lg, gap: SP.xs, alignItems: 'center', paddingTop: SP.xs },
  cmpChip:        { paddingHorizontal: SP.sm + 2, paddingVertical: SP.xs, borderRadius: R.pill, backgroundColor: DS.line100 },
  cmpChipActive:  { backgroundColor: DS.blue050, borderWidth: 1, borderColor: '#B9D3F2' },
  cmpChipTxt:     { fontSize: 12, fontWeight: '600', color: DS.ink600 },
  cmpChipTxtActive: { color: DS.blue700 },
  vsLabel:        { fontSize: 12, color: DS.ink500, alignSelf: 'center', marginRight: SP.xs },

  // Game card
  // No flex:1 here on purpose — with FlatList's numColumns, a flex:1 item
  // stretches to fill its whole row, which is only right when every row is
  // fully populated. A partially-filled row (most visibly a single result)
  // would then render full-width instead of one column wide. Width is set
  // explicitly per-card instead, from numColumns, in renderItem below.
  card:    { backgroundColor: DS.surface, borderRadius: R.lg, borderWidth: 1, borderColor: DS.line200, overflow: 'hidden', shadowColor: 'rgba(16,32,47,0.08)', shadowOpacity: 1, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3, elevation: 2 },
  cardSelected: { borderColor: DS.blue600, borderWidth: 2 },
  selectCheck: { position: 'absolute', top: SP.xs, left: SP.xs, zIndex: 2, backgroundColor: 'rgba(11,26,42,0.35)', borderRadius: R.pill },
  shelfTile:   { borderRadius: R.md, overflow: 'hidden', backgroundColor: DS.line100, borderWidth: 1, borderColor: DS.line200 },
  shelfImg:    { aspectRatio: 0.8, justifyContent: 'center', alignItems: 'center' },
  shelfStrip:  { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5 },
  imgBox:  { aspectRatio: 1, backgroundColor: DS.line100, justifyContent: 'center', alignItems: 'center' },
  imgPlaceholder: { fontSize: 36 },
  cardBody: { padding: SP.sm },

  // Status badge (dot + word + bg)
  badge:          { flexDirection: 'row', alignItems: 'center', gap: SP.xs, alignSelf: 'flex-start', borderRadius: R.pill, paddingHorizontal: SP.sm + 1, paddingVertical: 3, marginBottom: SP.xs },
  badgeDot:       { width: 6, height: 6, borderRadius: 3 },
  badgeIn:        { backgroundColor: DS.okBg },
  badgeOut:       { backgroundColor: DS.warnBg },
  badgeOverdue:   { backgroundColor: DS.dangerBg },
  badgeDotIn:     { backgroundColor: DS.okSolid },
  badgeDotOut:    { backgroundColor: DS.warnSolid },
  badgeDotOverdue:{ backgroundColor: DS.dangerSolid },
  badgeTxt:       { fontSize: 11, fontWeight: '700' },
  badgeTxtIn:     { color: DS.okText },
  badgeTxtOut:    { color: DS.warnText },
  badgeTxtOverdue:{ color: DS.dangerText },

  cardName:  { fontSize: 15, fontWeight: '700', color: DS.ink900, lineHeight: 20, marginTop: 2 },
  cardMeta:  { fontSize: 12, color: DS.ink600, marginTop: 2 },
  cardOwners:{ fontSize: 12, fontWeight: '600', color: DS.blue700, marginTop: 2 },
  cardBestAt: { fontSize: 11, color: DS.blue700, fontWeight: '600', marginTop: 2 },
  cardPlays: { fontSize: 12, color: DS.ink500, marginTop: 2 },

  // Favorite badge
  favBadge:    { position: 'absolute', top: SP.xs, right: SP.xs, backgroundColor: DS.starFill, borderRadius: R.sm, paddingHorizontal: SP.xs, paddingVertical: 2, zIndex: 1 },
  favBadgeTxt: { fontSize: 12, color: DS.navy900 },
  // Diagonal corner ribbon (bottom-left of the cover). The wrapper clips the
  // rotated band to a square so it reads as a folded corner. Coloured from the
  // active theme's card2 (the same fill the dashboard cards put white text on,
  // 4.68:1 or better in every theme) so it follows the theme instead of
  // being one fixed amber.
  ribbonWrap: { position: 'absolute', left: 0, bottom: 0, width: 72, height: 72, overflow: 'hidden', zIndex: 1 },
  ribbon:     { position: 'absolute', left: -30, top: 39, width: 108, height: 18, backgroundColor: DS.card2, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '45deg' }] },
  // View sheet
  viewWrap:   { position: 'absolute', top: 96, left: 0, right: 0, alignItems: 'center' },
  viewSheet:  { width: '92%', maxWidth: 420, backgroundColor: DS.surface, borderRadius: R.lg, padding: SP.lg, gap: SP.sm },
  viewTitle:  { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase', color: DS.ink600 },
  viewRow:    { flexDirection: 'row', gap: SP.sm, marginBottom: SP.sm },
  viewOpt:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SP.xs, minHeight: 44, borderRadius: R.md, borderWidth: 1, borderColor: DS.line200, backgroundColor: DS.surface },
  viewOptActive: { backgroundColor: DS.blue050, borderColor: '#B9D3F2' },
  viewOptTxt: { fontSize: 14, fontWeight: '600', color: DS.ink600 },
  viewOptTxtActive: { color: DS.blue700 },
  viewDone:   { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: R.md, backgroundColor: DS.blue600, marginTop: SP.xs },
  viewDoneTxt:{ color: '#fff', fontWeight: '700', fontSize: 15 },
  // Table layout
  tRow:       { flexDirection: 'row', alignItems: 'center', gap: SP.md, backgroundColor: DS.surface, borderRadius: R.md, borderWidth: 1, borderColor: DS.line200, paddingHorizontal: SP.md, paddingVertical: SP.sm, minHeight: 60 },
  tThumb:     { width: 44, height: 44, borderRadius: R.sm, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: DS.line100 },
  tName:      { fontSize: 15, fontWeight: '700', color: DS.ink900 },
  tMeta:      { fontSize: 13, color: DS.ink600 },
  tColNum:    { width: 56, textAlign: 'center' },
  tColStatus: { width: 130 },
  tStatus:    { borderRadius: R.pill, paddingHorizontal: SP.sm + 1, paddingVertical: 3, alignItems: 'center', maxWidth: 130 },
  tUnplayed:  { alignSelf: 'flex-start', backgroundColor: DS.card2, borderRadius: R.sm, paddingHorizontal: SP.xs + 2, paddingVertical: 1, marginTop: 2 },
  tUnplayedTxt: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  tHeader:    { flexDirection: 'row', alignItems: 'center', gap: SP.md, paddingHorizontal: SP.md + 1, paddingBottom: SP.xs },
  tHeadTxt:   { fontSize: 12, fontWeight: '700', color: DS.ink600, textTransform: 'uppercase', letterSpacing: 0.4 },
  ribbonTxt:  { color: '#fff', fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },

  // Bulk-edit action bar
  bulkBar:          { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: DS.surface, borderTopWidth: 1, borderTopColor: DS.line200, paddingHorizontal: SP.lg, paddingVertical: SP.sm + 2 },
  bulkBarCount:     { fontSize: 13, fontWeight: '700', color: DS.ink600 },
  // minHeight 44 = the platform minimum touch target (was ~30 tall).
  bulkBarBtn:       { backgroundColor: DS.blue600, paddingHorizontal: SP.md, paddingVertical: SP.xs + 2, borderRadius: R.sm, minHeight: 44, justifyContent: 'center' },
  bulkBarBtnDanger: { backgroundColor: DS.dangerSolid },
  bulkBarBtnTxt:    { color: '#fff', fontWeight: '700', fontSize: 13 },
  bulkBarCancel:    { paddingHorizontal: SP.sm, paddingVertical: SP.xs + 2, minHeight: 44, justifyContent: 'center' },
  bulkBarCancelTxt: { color: DS.ink600, fontWeight: '600', fontSize: 13 },

  // Modal overlay
  modalRoot: { flex: 1 },
  overlay: { flex: 1, backgroundColor: 'rgba(11,26,42,0.35)' },

  // ⋯ dropdown menu
  menu:        { position: 'absolute', top: 100, right: SP.md, backgroundColor: DS.surface, borderRadius: R.md, borderWidth: 1, borderColor: DS.line200, shadowColor: 'rgba(16,32,47,0.10)', shadowOpacity: 1, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12, elevation: 6, minWidth: 190 },
  menuItem:    { flexDirection: 'row', alignItems: 'center', gap: SP.sm + 2, padding: SP.md + 2 },
  menuDivider: { height: 1, backgroundColor: DS.line100, marginHorizontal: SP.md },
  menuTxt:     { fontSize: 15, color: DS.ink900, fontWeight: '600' },
  themeRow:    { flexDirection: 'row', alignItems: 'center', gap: SP.md, paddingVertical: SP.sm + 2 },
  themeDot:    { width: 20, height: 20, borderRadius: 10 },
  themeName:   { flex: 1, fontSize: 15, color: DS.ink900, fontWeight: '600' },

  // Bottom sheets
  sheet:          { backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: SP.xxl, paddingBottom: 44, maxHeight: '85%' },
  grabHandle:     { width: 40, height: 5, backgroundColor: DS.line200, borderRadius: R.pill, alignSelf: 'center', marginBottom: SP.md },
  sheetHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SP.lg },
  sheetTitle:     { fontSize: 17, fontWeight: '700', color: DS.ink900, marginBottom: SP.lg },

  // Form elements
  label: { ...FONT.label, color: DS.ink600, marginBottom: SP.xs },
  settingsHint: { fontSize: 12, color: DS.ink500, marginBottom: SP.xs, fontStyle: 'italic' },
  input: { borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, padding: SP.sm + 2, fontSize: 15, color: DS.ink900, marginBottom: SP.md, backgroundColor: DS.surface },

  // Primary action button
  sheetBtn:    { backgroundColor: DS.blue600, borderRadius: R.md, padding: SP.md + 2, alignItems: 'center' },
  sheetBtnTxt: { color: '#fff', fontWeight: '700', fontSize: 15 },

  // Add game search
  addSearchRow: { flexDirection: 'row', gap: SP.sm, marginBottom: SP.xs },
  searchBtn:    { backgroundColor: DS.blue600, borderRadius: R.md, paddingHorizontal: SP.md, justifyContent: 'center', alignItems: 'center' },
  resultRow:    { flexDirection: 'row', alignItems: 'center', paddingVertical: SP.md - 2 },
  resultName:   { fontSize: 15, fontWeight: '500', color: DS.ink900 },
  resultYear:   { fontSize: 12, color: DS.ink500, marginTop: 1 },
  emptyTxt:     { textAlign: 'center', color: DS.ink500, marginTop: SP.xl, fontStyle: 'italic' },
  backRow:      { flexDirection: 'row', alignItems: 'center', gap: SP.xs, marginBottom: SP.md },
  backTxt:      { color: DS.blue600, fontSize: 14, fontWeight: '600' },
  confirmName:  { fontSize: 18, fontWeight: '700', color: DS.ink900, marginBottom: SP.sm - 2 },
  confirmMeta:  { fontSize: 13, color: DS.ink600, marginBottom: 3 },
  confirmDesc:  { fontSize: 13, color: DS.ink600, marginTop: SP.sm + 2, lineHeight: 19 },
});
