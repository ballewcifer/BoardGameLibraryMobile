import { useCallback, useState, useEffect, useMemo, useRef } from 'react';
import { useTheme, type Palette } from '../../lib/theme';
import { View, Text, FlatList, SectionList, TouchableOpacity, StyleSheet, Alert, TextInput, Pressable, RefreshControl, ScrollView, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import AppModal, { SheetBody, SheetHandle } from '../../components/Sheet';
import { Ionicons } from '@expo/vector-icons';
import * as db from '../../lib/db';
import * as bgg from '../../lib/bgg';
import { loadSettings } from '../../lib/settings';
import { useFocusEffect } from 'expo-router';
import type { Play, Game, User } from '../../lib/types';
import PlayerPicker from '../../components/PlayerPicker';
import WinnerPicker from '../../components/WinnerPicker';
import ScreenHeader from '../../components/ScreenHeader';
import { formatDateUS } from '../../lib/format';
import DateInput from '../../components/DateInput';
import RibbonBadge from '../../components/RibbonBadge';
import {
  mostPlayedGames, playerRecords, playsByMonth, playsThisYear, filterPlays, playerNamesIn, hasPlayFilters,
  type Period, type PlayFilters,
} from '../../lib/playStats';
import { registerBackHandler } from '../../lib/backStack';
import RecapModal from '../../components/RecapModal';
import SearchSectionHeader from '../../components/SearchSectionHeader';
import GameDetailView from '../../components/GameDetailView';
import { useSplit, useFoldHandoff } from '../../lib/layout';
import { onQuickAction } from '../../lib/quickActions';

const PERIODS: { key: Period; label: string }[] = [
  { key: 'all',  label: 'All time' },
  { key: 'year', label: 'This year' },
  { key: '30d',  label: 'Last 30 days' },
];
const MIN_RANKED_PLAYS = 3;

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
  okText:     '#1E6E32', okBg:   '#E6F4EA', okSolid:   '#2E7D32',
  warnText:   '#8A5300', warnBg: '#FFF3E0', warnSolid: '#B26A00',
  dangerText: '#B3261E', dangerBg:'#FCEBEA',dangerSolid:'#C62828',
  infoText:   '#0F52A3', infoBg: '#E7F0FB',
  starText:   '#835D00', starFill:'#F2A900',
};

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

export default function Plays({ isActive = true }: { isActive?: boolean }) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const [plays, setPlays]           = useState<Play[]>([]);
  const [games, setGames]           = useState<Game[]>([]);
  const [users, setUsers]           = useState<User[]>([]);
  const [winners, setWinners]       = useState<{ winner: string; win_count: number }[]>([]);
  const [view, setView]             = useState<'log' | 'leaderboard' | 'stats'>('log');
  const [period, setPeriod]         = useState<Period>('all');
  const [statQuery, setStatQuery]   = useState('');
  const [statGameId, setStatGameId] = useState<number | null>(null);
  const [statFriend, setStatFriend] = useState<string | null>(null);
  const [statPicker, setStatPicker] = useState<'game' | 'friend' | null>(null);
  const [statPickerSearch, setStatPickerSearch] = useState('');
  const [recapOpen, setRecapOpen]   = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [modalOpen, setModalOpen]   = useState(false);
  const [editingPlay, setEditingPlay] = useState<Play | null>(null);
  const [duplicating, setDuplicating] = useState(false);

  const [selGame, setSelGame]   = useState<Game | null>(null);
  const [date, setDate]         = useState('');
  const [players, setPlayers]   = useState('');
  const [winner, setWinner]     = useState('');
  const [duration, setDuration] = useState('');
  const [scores, setScores]     = useState('');
  const [notes, setNotes]       = useState('');
  const [pickingGame, setPickingGame]       = useState(false);
  const [gameSearch, setGameSearch]         = useState('');
  const [bggResults, setBggResults]         = useState<bgg.SearchResult[]>([]);
  const [bggSearching, setBggSearching]     = useState(false);

  // "How often have I played this?" — pick a game to see its play count and dates.
  const [filterGameId, setFilterGameId]     = useState<number | null>(null);
  const [filterOpen, setFilterOpen]         = useState(false);
  const [filterSearch, setFilterSearch]     = useState('');

  const load = useCallback(() => {
    setPlays(db.listPlays());
    setGames(db.listGames('', false));
    setUsers(db.listUsers());
    setWinners(db.topWinners(0));
  }, []);
  useFocusEffect(useCallback(() => { if (isActive) load(); }, [isActive, load]));

  // Wide screens: tap a play to open its game on the right.
  const { split, listWidth, paneWidth } = useSplit();
  const [openId, setOpenId] = useState<number | null>(null);
  useFoldHandoff(split, openId, isActive);
  useEffect(() => {
    if (!isActive || !split || openId == null) return;
    return registerBackHandler(() => { setOpenId(null); return true; });
  }, [isActive, split, openId]);

  // openLog(play) edits that play; openLog(play, true) starts a new play pre-filled from it
  // (same game, players, winner, length, scores and notes, dated today), for a rematch or a
  // game played again with the same group.
  const openLog = (p?: Play, duplicate = false) => {
    if (p) {
      setEditingPlay(duplicate ? null : p);
      setDuplicating(duplicate);
      const g = games.find(g => g.bgg_id === p.game_id) ?? null;
      setSelGame(g);
      setDate(duplicate ? new Date().toISOString().slice(0, 10) : p.played_at?.slice(0, 10) ?? new Date().toISOString().slice(0, 10));
      setPlayers(p.player_names ?? '');
      setWinner(p.winner ?? '');
      setDuration(p.duration_minutes ? String(p.duration_minutes) : '');
      setScores(p.scores ?? '');
      setNotes(p.notes ?? '');
    } else {
      setEditingPlay(null);
      setDuplicating(false);
      setSelGame(null);
      setDate(new Date().toISOString().slice(0, 10));
      setPlayers(''); setWinner(''); setDuration(''); setScores(''); setNotes('');
    }
    setModalOpen(true);
  };

  // Dashboard quick action "Log a play".
  const openLogRef = useRef(openLog);
  openLogRef.current = openLog;
  useEffect(() => onQuickAction(a => {
    if (a !== 'logPlay') return false;
    setView('log');
    setTimeout(() => openLogRef.current(), 300);   // after the page has slid into view
    return true;
  }), []);

  const savePlay = () => {
    if (!selGame) { Alert.alert('Select a game'); return; }
    if (!date)    { Alert.alert('Date required'); return; }
    const dur = duration ? parseInt(duration, 10) : undefined;
    const sc  = scores.trim() || undefined;
    if (editingPlay) {
      db.updatePlay(editingPlay.id, selGame.bgg_id, date, players, winner, notes, dur, sc);
    } else {
      db.logPlay(selGame.bgg_id, date, players, winner, notes, dur, sc);
    }
    setModalOpen(false);
    load();
  };

  const deletePlay = (p: Play) => {
    Alert.alert('Delete play?', `Delete this play of ${p.game_name}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { db.deletePlay(p.id); load(); } },
    ]);
  };

  const filteredGames = games.filter(g =>
    g.name.toLowerCase().includes(gameSearch.toLowerCase())
  );

  const searchBGG = async () => {
    if (!gameSearch.trim()) return;
    setBggSearching(true);
    setBggResults([]);
    try {
      const settings = await loadSettings();
      const results = await bgg.searchGames(gameSearch.trim(), settings.bgg_token || undefined);
      setBggResults(results.slice(0, 40));
    } catch (e: any) {
      Alert.alert('BGG search failed', e.message ?? String(e));
    } finally {
      setBggSearching(false);
    }
  };

  // Per-game play counts, and the filtered log for the picked game.
  const countsByGame = useMemo(() => {
    const m: Record<number, number> = {};
    plays.forEach(p => { m[p.game_id] = (m[p.game_id] ?? 0) + 1; });
    return m;
  }, [plays]);
  const filterGame = filterGameId != null ? games.find(g => g.bgg_id === filterGameId) ?? null : null;
  const shownPlays = filterGameId != null ? plays.filter(p => p.game_id === filterGameId) : plays;
  const playDates = shownPlays.map(p => (p.played_at ?? '').slice(0, 10)).filter(Boolean).sort();
  const firstPlayed = playDates[0];
  const lastPlayed  = playDates[playDates.length - 1];
  const pickerGames = useMemo(() => {
    const q = filterSearch.trim().toLowerCase();
    return games
      .filter(g => !q || g.name.toLowerCase().includes(q))
      .sort((a, b) => (countsByGame[b.bgg_id] ?? 0) - (countsByGame[a.bgg_id] ?? 0) || a.name.localeCompare(b.name));
  }, [games, filterSearch, countsByGame]);
  const closeFilter = () => { setFilterOpen(false); setFilterSearch(''); };

  // Android Back from Leaderboard or Stats returns to the Play Log.
  useEffect(() => {
    if (!isActive || view === 'log') return;
    return registerBackHandler(() => { setView('log'); return true; });
  }, [isActive, view]);

  const statFilters = useMemo<PlayFilters>(
    () => ({ period, gameId: statGameId, friend: statFriend, query: statQuery }),
    [period, statGameId, statFriend, statQuery]);
  const filtersOn   = hasPlayFilters(statFilters);
  const statPlays   = useMemo(() => filterPlays(plays, statFilters), [plays, statFilters]);
  const topGames    = useMemo(() => mostPlayedGames(statPlays), [statPlays]);
  const records     = useMemo(() => playerRecords(statPlays), [statPlays]);
  // With filters on, the sample is small by design, so show every player with a counted play.
  const minRanked   = filtersOn ? 1 : MIN_RANKED_PLAYS;
  const ranked      = useMemo(() => records.filter(r => r.plays >= minRanked), [records, minRanked]);
  const monthRows   = useMemo(() => playsByMonth(statPlays), [statPlays]);
  const yearPlays   = useMemo(() => playsThisYear(plays), [plays]);
  const statGameName = statGameId != null ? (games.find(g => g.bgg_id === statGameId)?.name ?? 'Game') : null;
  const clearStatFilters = () => { setPeriod('all'); setStatGameId(null); setStatFriend(null); setStatQuery(''); };
  const closeStatPicker  = () => { setStatPicker(null); setStatPickerSearch(''); };
  const statPickerItems  = useMemo(() => {
    if (!statPicker) return [] as { key: string; label: string; note: string; value: number | string }[];
    const q = statPickerSearch.trim().toLowerCase();
    if (statPicker === 'game') {
      return mostPlayedGames(plays)
        .filter(g => !q || g.name.toLowerCase().includes(q))
        .map(g => ({ key: String(g.game_id), label: g.name, note: `${g.count} play${g.count !== 1 ? 's' : ''}`, value: g.game_id }));
    }
    return playerNamesIn(plays)
      .filter(n => !q || n.toLowerCase().includes(q))
      .map(n => ({ key: n, label: n, note: '', value: n }));
  }, [statPicker, statPickerSearch, plays]);
  const medalColor = (i: number) => (i === 0 ? DS.starFill : i === 1 ? '#AAB8C2' : i === 2 ? '#CD7F32' : DS.blue600);
  const rankMark   = (i: number) => (
    <View style={s.statRank}>
      {i < 3
        ? <RibbonBadge rank={(i + 1) as 1 | 2 | 3} size={0.55} />
        : <Text style={s.statRankNum} accessible={true} accessibilityLabel={`Rank ${i + 1}`}>{i + 1}</Text>}
    </View>
  );

  const closePicker = () => { setPickingGame(false); setBggResults([]); setGameSearch(''); };

  const addFromBGG = async (result: bgg.SearchResult) => {
    try {
      const settings = await loadSettings();
      const details = await bgg.fetchGameDetails(result.bgg_id, settings.bgg_token || undefined);
      if (!details) { Alert.alert('Game not found'); return; }
      db.upsertGame({
        bgg_id: details.bgg_id, name: details.name, year: details.year,
        image_url: details.image_url, thumbnail_url: details.thumbnail_url,
        min_players: details.min_players, max_players: details.max_players,
        min_playtime: details.min_playtime, max_playtime: details.max_playtime,
        playing_time: details.playing_time, weight: details.weight,
        avg_rating: details.avg_rating, description: details.description,
        categories: details.categories?.join(', '), mechanics: details.mechanics?.join(', '),
        designers: details.designers?.join(', '), publishers: details.publishers?.join(', '),
        is_cooperative: bgg.deriveCooperative(details.mechanics),
        base_game_id: details.base_game_id, base_game_name: details.base_game_name,
        own: 0,
        is_expansion: details.is_expansion ? 1 : 0,
      });
      const newGame = db.getGame(details.bgg_id);
      if (newGame) setSelGame(newGame);
      load();
      setPickingGame(false);
      setGameSearch('');
      setBggResults([]);
    } catch (e: any) {
      Alert.alert('Error', e.message ?? String(e));
    }
  };

  return (
    <View style={[s.container, s.splitRow]}>
      {/* The list column stays put whether or not the right pane shows (see games.tsx). */}
      <View style={[s.listCol, split && { width: listWidth, flex: 0 }]}>
      <ScreenHeader
        title="Play Log"
        right={
          <TouchableOpacity onPress={() => openLog()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Log a new play">
            <Ionicons name="add-circle-outline" size={26} color="#fff" />
          </TouchableOpacity>
        }
      />

      {/* View toggle */}
      <View style={s.toggle}>
        {([
          { key: 'log',         label: 'Play Log',    icon: 'list-outline' },
          { key: 'leaderboard', label: 'Leaderboard', icon: 'trophy-outline' },
          { key: 'stats',       label: 'Stats',       icon: 'stats-chart-outline' },
        ] as const).map(t => {
          const on = view === t.key;
          return (
            <TouchableOpacity key={t.key} style={[s.toggleBtn, on && s.toggleActive]} onPress={() => setView(t.key)}
              accessibilityRole="button" accessibilityLabel={t.label} accessibilityState={{ selected: on }}>
              <Ionicons name={t.icon} size={16} color={on ? DS.blue600 : DS.ink500} />
              <Text style={[s.toggleTxt, on && s.toggleTxtActive]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{t.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {view === 'stats' ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); setRefreshing(false); }} />}
          contentContainerStyle={{ padding: SP.lg, paddingBottom: 40 }}>
          <TouchableOpacity style={s.recapBtn} onPress={() => setRecapOpen(true)} accessibilityRole="button"
            accessibilityLabel="Share a recap card of your plays for a month or year">
            <Ionicons name="share-outline" size={20} color="#fff" />
            <Text style={s.recapBtnTxt}>Share a recap card</Text>
          </TouchableOpacity>
          <View style={s.statSearch}>
            <Ionicons name="search" size={18} color={DS.ink500} />
            <TextInput style={s.statSearchInput} value={statQuery} onChangeText={setStatQuery}
              placeholder="Search games or players…" placeholderTextColor={DS.ink500}
              autoCorrect={false} returnKeyType="search" accessibilityLabel="Search stats by game or player" />
            {statQuery ? (
              <TouchableOpacity onPress={() => setStatQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={20} color={DS.ink500} />
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={s.chipRow}>
            {PERIODS.map(p => (
              <TouchableOpacity key={p.key} style={[s.chip, period === p.key && s.chipActive]} onPress={() => setPeriod(p.key)}
                accessibilityRole="button" accessibilityLabel={p.label} accessibilityState={{ selected: period === p.key }}>
                <Text style={[s.chipTxt, period === p.key && s.chipTxtActive]}>{p.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={s.chipRow}>
            <TouchableOpacity style={[s.chip, s.chipWithIcon, statGameId != null && s.chipActive]} onPress={() => setStatPicker('game')}
              accessibilityRole="button" accessibilityLabel={statGameName ? `Game filter: ${statGameName}. Change` : 'Filter by game'}>
              <Text style={[s.chipTxt, statGameId != null && s.chipTxtActive]} numberOfLines={1}>{statGameName ?? 'Any game'}</Text>
              <Ionicons name="chevron-down" size={14} color={statGameId != null ? '#fff' : DS.ink500} />
            </TouchableOpacity>
            <TouchableOpacity style={[s.chip, s.chipWithIcon, statFriend ? s.chipActive : null]} onPress={() => setStatPicker('friend')}
              accessibilityRole="button" accessibilityLabel={statFriend ? `Friend filter: ${statFriend}. Change` : 'Filter by friend'}>
              <Text style={[s.chipTxt, statFriend ? s.chipTxtActive : null]} numberOfLines={1}>{statFriend ?? 'Any friend'}</Text>
              <Ionicons name="chevron-down" size={14} color={statFriend ? '#fff' : DS.ink500} />
            </TouchableOpacity>
            {filtersOn ? (
              <TouchableOpacity style={s.chip} onPress={clearStatFilters} accessibilityRole="button" accessibilityLabel="Clear all filters">
                <Text style={s.chipTxt}>Clear</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <Text style={s.lbHeader}>
            {filtersOn
              ? `${statPlays.length} of ${plays.length} play${plays.length !== 1 ? 's' : ''} match`
              : `${yearPlays} play${yearPlays !== 1 ? 's' : ''} this year · ${plays.length} total`}
          </Text>

          <Text style={s.statTitle}>Most played games</Text>
          {topGames.length === 0 ? (
            <Text style={s.statEmpty}>{filtersOn ? 'No plays match these filters.' : 'No plays logged yet.'}</Text>
          ) : topGames.map((g, i) => (
            <TouchableOpacity key={g.game_id} style={s.statRow}
              onPress={() => { setFilterGameId(g.game_id); setView('log'); }}
              accessibilityRole="button"
              accessibilityLabel={`${g.name}, ${g.count} play${g.count !== 1 ? 's' : ''}, rank ${i + 1}. Show these plays`}>
              {rankMark(i)}
              <View style={s.lbInfo}>
                <View style={s.lbNameRow}>
                  <Text style={[s.lbName, i < 3 && s.lbNameBold]} numberOfLines={1}>{g.name}</Text>
                  <Text style={s.lbWins}>{g.count} play{g.count !== 1 ? 's' : ''}</Text>
                </View>
                <View style={s.lbBarBg}>
                  <View style={[s.lbBarFill, { width: `${Math.round((g.count / topGames[0].count) * 100)}%` as any, backgroundColor: medalColor(i) }]} />
                </View>
                <Text style={s.statSub}>Last played {formatDateUS(g.lastPlayed)}</Text>
              </View>
            </TouchableOpacity>
          ))}

          <Text style={s.statTitle}>Win rate</Text>
          {ranked.length === 0 ? (
            <Text style={s.statEmpty}>{filtersOn ? 'No plays with a recorded winner match these filters.' : 'Log a few plays with players and a winner to see win rates.'}</Text>
          ) : ranked.map((r, i) => (
            <View key={r.name.toLowerCase()} style={s.statRow} accessible={true}
              accessibilityLabel={`${r.name}, ${Math.round(r.rate * 100)} percent win rate, ${r.wins} wins in ${r.plays} plays, rank ${i + 1}`}>
              {rankMark(i)}
              <View style={s.lbInfo}>
                <View style={s.lbNameRow}>
                  <Text style={[s.lbName, i < 3 && s.lbNameBold]} numberOfLines={1}>{r.name}</Text>
                  <Text style={s.lbWins}>{Math.round(r.rate * 100)}%  ·  {r.wins} of {r.plays}</Text>
                </View>
                <View style={s.lbBarBg}>
                  <View style={[s.lbBarFill, { width: `${Math.round(r.rate * 100)}%` as any, backgroundColor: medalColor(i) }]} />
                </View>
              </View>
            </View>
          ))}
          <Text style={s.statNote}>
            Counts plays with a recorded winner; co-op "All" results are left out.{' '}
            {filtersOn
              ? 'Filters are on, so every player with a counted play is shown.'
              : `A player needs at least ${MIN_RANKED_PLAYS} such plays to be ranked${records.length > ranked.length ? ` (${records.length - ranked.length} not yet).` : '.'}`}
          </Text>

          <Text style={s.statTitle}>Plays by month</Text>
          {monthRows.map(m => {
            const max = Math.max(...monthRows.map(x => x.count), 1);
            return (
              <View key={m.key} style={s.monthRow} accessible={true} accessibilityLabel={`${m.label}: ${m.count} play${m.count !== 1 ? 's' : ''}`}>
                <Text style={s.monthLabel}>{m.label}</Text>
                <View style={[s.lbBarBg, { flex: 1 }]}>
                  <View style={[s.lbBarFill, { width: `${Math.round((m.count / max) * 100)}%` as any, backgroundColor: DS.blue600 }]} />
                </View>
                <Text style={s.monthCount}>{m.count}</Text>
              </View>
            );
          })}
        </ScrollView>
      ) : view === 'leaderboard' ? (
        <FlatList
          data={winners}
          keyExtractor={w => w.winner}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); setRefreshing(false); }} />}
          contentContainerStyle={{ padding: SP.lg, backgroundColor: DS.bg }}
          ListEmptyComponent={<Text style={s.empty}>No wins recorded yet. Log some plays!</Text>}
          ListHeaderComponent={
            <Text style={s.lbHeader}>
              {winners.length} player{winners.length !== 1 ? 's' : ''} · {plays.length} play{plays.length !== 1 ? 's' : ''} total
            </Text>
          }
          renderItem={({ item: w, index }) => {
            const topThree = index < 3;
            const maxWins = winners[0]?.win_count ?? 1;
            const pct = Math.round((w.win_count / maxWins) * 100);
            return (
              <View style={[s.lbRow, topThree && s.lbRowTop]}>
                {topThree ? (
                  <RibbonBadge rank={(index + 1) as 1 | 2 | 3} />
                ) : (
                  <Text style={s.lbRank} accessible={true} accessibilityLabel={`Rank ${index + 1}`}>{index + 1}</Text>
                )}
                <View style={s.lbInfo}>
                  <View style={s.lbNameRow}>
                    <Text style={[s.lbName, topThree && s.lbNameBold]}>{w.winner}</Text>
                    <Text style={s.lbWins}>{w.win_count} win{w.win_count !== 1 ? 's' : ''}</Text>
                  </View>
                  <View style={s.lbBarBg}>
                    <View style={[s.lbBarFill, { width: `${pct}%` as any,
                      backgroundColor: index === 0 ? DS.starFill : index === 1 ? '#AAB8C2' : index === 2 ? '#CD7F32' : DS.blue600 }]} />
                  </View>
                </View>
              </View>
            );
          }}
        />
      ) : (
        <>
          <View style={s.filterRow}>
            <TouchableOpacity
              style={s.filterBtn}
              onPress={() => setFilterOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={filterGame ? `Showing plays of ${filterGame.name}. Change game` : 'Filter plays by game'}>
              <Ionicons name="search" size={16} color={DS.ink500} />
              <Text style={filterGame ? s.filterBtnTxt : s.filterBtnPlaceholder} numberOfLines={1}>
                {filterGame ? filterGame.name : 'Look up a game…'}
              </Text>
            </TouchableOpacity>
            {filterGame ? (
              <TouchableOpacity style={s.filterClear} onPress={() => setFilterGameId(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Show plays of all games">
                <Ionicons name="close-circle" size={22} color={DS.ink500} />
              </TouchableOpacity>
            ) : null}
          </View>

          {filterGame ? (
            <View style={s.summary} accessible={true}
              accessibilityLabel={shownPlays.length === 0
                ? `${filterGame.name}: not played yet`
                : `${filterGame.name}: played ${shownPlays.length} time${shownPlays.length !== 1 ? 's' : ''}, last on ${formatDateUS(lastPlayed)}`}>
              <Text style={s.summaryCount}>
                {shownPlays.length === 0 ? 'Not played yet' : `Played ${shownPlays.length} time${shownPlays.length !== 1 ? 's' : ''}`}
              </Text>
              {shownPlays.length > 0 ? (
                <Text style={s.summaryDates}>
                  Last played {formatDateUS(lastPlayed)}{firstPlayed !== lastPlayed ? `  ·  First played ${formatDateUS(firstPlayed)}` : ''}
                </Text>
              ) : (
                <Text style={s.summaryDates}>Tap + to log the first play.</Text>
              )}
            </View>
          ) : (
            <Text style={s.count}>{plays.length} play{plays.length !== 1 ? 's' : ''}</Text>
          )}
          <FlatList
            data={shownPlays}
            keyExtractor={p => String(p.id)}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); setRefreshing(false); }} />}
            contentContainerStyle={{ padding: SP.md, backgroundColor: DS.bg }}
            ItemSeparatorComponent={() => <View style={{ height: SP.sm }} />}
            ListEmptyComponent={<Text style={s.empty}>{filterGame ? 'No plays of this game yet.' : 'No plays logged yet.'}</Text>}
            renderItem={({ item: p }) => {
              // On a wide screen the whole card opens the game on the right.
              const Wrap: any = split ? TouchableOpacity : View;
              const wrapProps = split ? {
                onPress: () => setOpenId(p.game_id), accessibilityRole: 'button',
                accessibilityLabel: `${p.game_name}, ${formatDateUS(p.played_at)}. Show the game`,
              } : {};
              return (
              <Wrap style={[s.card, split && openId === p.game_id && s.cardOpen]} {...wrapProps}>
                <View style={s.cardTop}>
                  <Text style={s.gameName} numberOfLines={1}>{p.game_name}</Text>
                  <View style={s.cardActions}>
                    <TouchableOpacity onPress={() => openLog(p)} style={s.iconBtn} accessibilityRole="button" accessibilityLabel={`Edit play of ${p.game_name}`} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Ionicons name="pencil-outline" size={17} color={DS.blue600} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => openLog(p, true)} style={s.iconBtn} accessibilityRole="button" accessibilityLabel={`Duplicate play of ${p.game_name}`} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Ionicons name="copy-outline" size={17} color={DS.blue600} />
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => deletePlay(p)} style={s.iconBtn} accessibilityRole="button" accessibilityLabel={`Delete play of ${p.game_name}`} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Ionicons name="trash-outline" size={17} color={DS.dangerSolid} />
                    </TouchableOpacity>
                  </View>
                </View>
                <Text style={s.date}>{formatDateUS(p.played_at)}</Text>
                {p.player_names     ? <Text style={s.detail}>👥 {p.player_names}</Text>         : null}
                {p.winner           ? <Text style={s.detail}>🏆 {p.winner}</Text>               : null}
                {p.duration_minutes ? <Text style={s.detail}>⏱ {p.duration_minutes} min</Text>  : null}
                {p.scores           ? <Text style={s.detail}>📊 {p.scores}</Text>               : null}
                {p.notes            ? <Text style={s.detail}>📝 {p.notes}</Text>                : null}
              </Wrap>
              );
            }}
          />
        </>
      )}
      </View>

      {split ? (
        <View style={[s.pane, { width: paneWidth }]}>
          {openId != null ? (
            <GameDetailView key={openId} bggId={openId} embedded onOpenGame={setOpenId} onClose={() => setOpenId(null)}
              onChanged={load} onRemoved={() => { setOpenId(null); load(); }} />
          ) : (
            <View style={s.paneEmpty}>
              <Ionicons name="trophy-outline" size={40} color={DS.ink500} />
              <Text style={s.paneEmptyTxt}>Tap a play to see its game here.</Text>
            </View>
          )}
        </View>
      ) : null}

      {/* ── Look-up-a-game sheet ─────────────────────────────────────────── */}
      <AppModal visible={filterOpen} transparent animationType="slide" onRequestClose={closeFilter} accessibilityViewIsModal={true}>
        <KeyboardAvoidingView style={s.modalRoot} behavior="padding">
        <Pressable style={s.overlay} onPress={closeFilter} />
        <SheetBody style={[s.sheet, { maxHeight: '85%' }]}>
          <SheetHandle />
          <Text style={s.sheetTitle}>Look up a game</Text>
          <TextInput style={s.input} value={filterSearch} onChangeText={setFilterSearch} placeholder="Type a game name…" placeholderTextColor={DS.ink500} autoFocus accessibilityLabel="Search your games" />
          <FlatList
            data={pickerGames}
            keyExtractor={g => String(g.bgg_id)}
            keyboardShouldPersistTaps="handled"
            style={{ flexShrink: 1 }}
            ListEmptyComponent={<Text style={s.pickerHint}>No games match.</Text>}
            renderItem={({ item: g }) => {
              const n = countsByGame[g.bgg_id] ?? 0;
              return (
                <TouchableOpacity style={s.gameItem} onPress={() => { setFilterGameId(g.bgg_id); closeFilter(); }} accessibilityRole="button" accessibilityLabel={`${g.name}, ${n === 0 ? 'not played' : `${n} play${n !== 1 ? 's' : ''}`}`}>
                  <Text style={s.gameItemTxt}>{g.name}</Text>
                  <Text style={s.gameItemYear}>{n === 0 ? 'not played' : `${n} play${n !== 1 ? 's' : ''}`}</Text>
                </TouchableOpacity>
              );
            }}
            ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: DS.line100 }} />}
          />
        </SheetBody>
        </KeyboardAvoidingView>
      </AppModal>

      <RecapModal visible={recapOpen} onClose={() => setRecapOpen(false)} plays={plays} games={games} />

      {/* ── Stats filter picker (game or friend) ─────────────────────────── */}
      <AppModal visible={statPicker !== null} transparent animationType="slide" onRequestClose={closeStatPicker} accessibilityViewIsModal={true}>
        <KeyboardAvoidingView style={s.modalRoot} behavior="padding">
        <Pressable style={s.overlay} onPress={closeStatPicker} />
        <SheetBody style={[s.sheet, { maxHeight: '85%' }]}>
          <SheetHandle />
          <Text style={s.sheetTitle}>{statPicker === 'game' ? 'Filter by game' : 'Filter by friend'}</Text>
          <TextInput style={s.input} value={statPickerSearch} onChangeText={setStatPickerSearch}
            placeholder={statPicker === 'game' ? 'Type a game name…' : 'Type a name…'} placeholderTextColor={DS.ink500}
            autoFocus accessibilityLabel={statPicker === 'game' ? 'Search games that have plays' : 'Search players'} />
          <FlatList
            data={statPickerItems}
            keyExtractor={i => i.key}
            keyboardShouldPersistTaps="handled"
            style={{ flexShrink: 1 }}
            ListHeaderComponent={
              <TouchableOpacity style={s.gameItem}
                onPress={() => { if (statPicker === 'game') setStatGameId(null); else setStatFriend(null); closeStatPicker(); }}
                accessibilityRole="button" accessibilityLabel={statPicker === 'game' ? 'Any game' : 'Any friend'}>
                <Text style={[s.gameItemTxt, { fontWeight: '700' }]}>{statPicker === 'game' ? 'Any game' : 'Any friend'}</Text>
              </TouchableOpacity>
            }
            ListEmptyComponent={<Text style={s.pickerHint}>{statPicker === 'game' ? 'No played games match.' : 'No players match.'}</Text>}
            renderItem={({ item }) => (
              <TouchableOpacity style={s.gameItem}
                onPress={() => { if (statPicker === 'game') setStatGameId(item.value as number); else setStatFriend(item.value as string); closeStatPicker(); }}
                accessibilityRole="button" accessibilityLabel={item.note ? `${item.label}, ${item.note}` : item.label}>
                <Text style={s.gameItemTxt}>{item.label}</Text>
                {item.note ? <Text style={s.gameItemYear}>{item.note}</Text> : null}
              </TouchableOpacity>
            )}
            ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: DS.line100 }} />}
          />
        </SheetBody>
        </KeyboardAvoidingView>
      </AppModal>

      {/* ── Log / Edit Play modal ────────────────────────────────────────── */}
      {/* The game picker is a second "page" inside this same Modal, not a
          separate nested Modal — two RN Modals visible at once is flaky on
          iOS (the second one can fail to appear, or appear un-interactive). */}
      <AppModal
        visible={modalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => (pickingGame ? closePicker() : setModalOpen(false))}
        accessibilityViewIsModal={true}
      >
        <KeyboardAvoidingView style={s.modalRoot} behavior="padding">
        <Pressable style={s.overlay} onPress={() => (pickingGame ? closePicker() : setModalOpen(false))} />
        {pickingGame ? (
          <SheetBody style={[s.sheet, { maxHeight: '85%' }]}>
            <SheetHandle />
            <View style={s.pickerHeader}>
              <TouchableOpacity onPress={closePicker} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Back">
                <Ionicons name="arrow-back" size={20} color={DS.ink900} />
              </TouchableOpacity>
              <Text style={[s.sheetTitle, { marginBottom: 0 }]}>Select Game</Text>
            </View>
            <View style={s.pickerSearchRow}>
              <TextInput style={[s.input, { flex: 1, marginBottom: 0 }]} value={gameSearch} onChangeText={v => { setGameSearch(v); setBggResults([]); }} placeholder="Search your library…" placeholderTextColor={DS.ink500} autoFocus accessibilityLabel="Search your library" />
              <TouchableOpacity style={s.bggBtn} onPress={searchBGG} accessibilityRole="button" accessibilityLabel="Search BGG for this game">
                {bggSearching ? <ActivityIndicator color="#fff" size="small" /> : <Text style={s.bggBtnTxt}>BGG</Text>}
              </TouchableOpacity>
            </View>

            {/* Local results */}
            {bggResults.length === 0 && (
              <FlatList
                data={filteredGames}
                keyExtractor={g => String(g.bgg_id)}
                keyboardShouldPersistTaps="handled"
                style={{ maxHeight: 240, flexShrink: 1 }}
                ListEmptyComponent={gameSearch ? <Text style={s.pickerHint}>Not in library — tap BGG to search</Text> : undefined}
                renderItem={({ item: g }) => (
                  <TouchableOpacity style={s.gameItem} onPress={() => { setSelGame(g); setPickingGame(false); setGameSearch(''); }} accessibilityRole="button" accessibilityLabel={g.year ? `${g.name}, ${g.year}` : g.name}>
                    <Text style={s.gameItemTxt}>{g.name}</Text>
                    {g.year ? <Text style={s.gameItemYear}>{g.year}</Text> : null}
                  </TouchableOpacity>
                )}
                ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: DS.line100 }} />}
              />
            )}

            {/* BGG results */}
            {bggResults.length > 0 && (
              <>
                <Text style={s.pickerHint}>BGG results — tap to add & select</Text>
                <SectionList
                  sections={bgg.groupSearchResults(bggResults)}
                  stickySectionHeadersEnabled={false}
                  renderSectionHeader={({ section }) => <SearchSectionHeader title={section.title} count={section.data.length} />}
                  keyExtractor={r => String(r.bgg_id)}
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: 300, flexShrink: 1 }}
                  renderItem={({ item: r }) => (
                    <TouchableOpacity style={s.gameItem} onPress={() => addFromBGG(r)} accessibilityRole="button" accessibilityLabel={`${r.name}${r.year ? `, ${r.year}` : ''}, add to library`}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.gameItemTxt}>{r.name}</Text>
                        {r.year ? <Text style={s.gameItemYear}>{r.year}</Text> : null}
                      </View>
                      <Ionicons name="add-circle-outline" size={20} color={DS.blue600} />
                    </TouchableOpacity>
                  )}
                  ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: DS.line100 }} />}
                />
              </>
            )}
          </SheetBody>
        ) : (
          <SheetBody style={s.sheet}>
            <SheetHandle />
            <Text style={s.sheetTitle}>{editingPlay ? 'Edit Play' : duplicating ? 'Log a Play (copy)' : 'Log a Play'}</Text>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={s.label}>Game *</Text>
              <TouchableOpacity style={s.gamePicker} onPress={() => setPickingGame(true)} accessibilityRole="button" accessibilityLabel={selGame ? `Game: ${selGame.name}` : 'Select game'}>
                <Text style={selGame ? s.gamePickerTxt : s.gamePickerPlaceholder}>
                  {selGame ? selGame.name : '— select game —'}
                </Text>
                <Ionicons name="chevron-down" size={16} color={DS.ink500} />
              </TouchableOpacity>

              <Text style={s.label}>Date *</Text>
              <DateInput value={date} onChange={setDate} />

              <Text style={s.label}>Players</Text>
              <PlayerPicker users={users} value={players} onChange={setPlayers} onFriendAdded={() => setUsers(db.listUsers())} />

              <Text style={s.label}>Winner</Text>
              <WinnerPicker players={players} value={winner} onChange={setWinner} />

              <Text style={s.label}>Duration (minutes)</Text>
              <TextInput style={s.input} value={duration} onChangeText={setDuration} keyboardType="number-pad" placeholder="90" placeholderTextColor={DS.ink500} />

              <Text style={s.label}>Scores</Text>
              <TextInput style={s.input} value={scores} onChangeText={setScores} placeholder='e.g. "Alice: 45, Bob: 37"' placeholderTextColor={DS.ink500} />

              <Text style={s.label}>Notes</Text>
              <TextInput style={s.input} value={notes} onChangeText={setNotes} placeholderTextColor={DS.ink500} />

              <TouchableOpacity style={s.sheetBtn} onPress={savePlay} accessibilityRole="button" accessibilityLabel={editingPlay ? 'Save Changes' : 'Log Play'}>
                <Text style={s.sheetBtnTxt}>{editingPlay ? 'Save Changes' : 'Log Play'}</Text>
              </TouchableOpacity>
            </ScrollView>
          </SheetBody>
        )}
        </KeyboardAvoidingView>
      </AppModal>
    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: DS.bg },
  splitRow:     { flexDirection: 'row' },
  listCol:      { flex: 1 },
  pane:         { borderLeftWidth: 1, borderLeftColor: DS.line200, backgroundColor: DS.bg },
  paneEmpty:    { flex: 1, alignItems: 'center', justifyContent: 'center', gap: SP.md, padding: SP.xxl },
  paneEmptyTxt: { fontSize: 15, color: DS.ink500, textAlign: 'center' },
  cardOpen:     { borderColor: DS.blue600, borderWidth: 2 },
  count:        { paddingHorizontal: SP.lg, paddingVertical: SP.sm, color: DS.ink500, fontSize: 12 },
  card:         { backgroundColor: DS.surface, borderRadius: R.lg, borderWidth: 1, borderColor: DS.line200, padding: SP.lg, shadowColor: 'rgba(16,32,47,0.08)', shadowOpacity: 1, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3, elevation: 2 },
  cardTop:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SP.xs },
  gameName:     { fontSize: 15, fontWeight: '700', color: DS.ink900, flex: 1, marginRight: SP.sm },
  cardActions:  { flexDirection: 'row', gap: SP.xs },
  iconBtn:      { padding: SP.xs },
  date:         { fontSize: 12, color: DS.ink500, marginBottom: SP.xs },
  detail:       { fontSize: 13, color: DS.ink600, marginTop: SP.xs },
  empty:        { textAlign: 'center', color: DS.ink500, marginTop: 40, fontStyle: 'italic' },
  // Toggle
  toggle:       { flexDirection: 'row', backgroundColor: DS.surface, borderBottomWidth: 1, borderBottomColor: DS.line200 },
  toggleBtn:    { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingVertical: 11, paddingHorizontal: SP.xs },
  toggleActive: { borderBottomWidth: 3, borderBottomColor: DS.blue600 },
  toggleTxt:    { fontSize: 14, color: DS.ink500, fontWeight: '600' },
  toggleTxtActive: { color: DS.blue600 },
  // Leaderboard
  lbHeader:     { fontSize: 12, color: DS.ink500, marginBottom: SP.md },
  lbRow:        { backgroundColor: DS.surface, borderRadius: R.lg, borderWidth: 1, borderColor: DS.line200, padding: SP.lg, marginBottom: SP.sm, flexDirection: 'row', alignItems: 'center', shadowColor: 'rgba(16,32,47,0.08)', shadowOpacity: 1, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3, elevation: 1 },
  lbRowTop:     { shadowColor: 'rgba(16,32,47,0.10)', shadowOffset: { width: 0, height: 4 }, shadowRadius: 12, elevation: 3 },
  lbRank:       { fontSize: 16, width: 64, textAlign: 'center', color: DS.ink500, fontWeight: '600' },
  lbInfo:       { flex: 1, marginLeft: SP.sm },
  lbNameRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SP.sm },
  lbName:       { fontSize: 15, color: DS.ink900, flex: 1 },
  lbNameBold:   { fontWeight: '700', fontSize: 16, color: DS.ink900 },
  lbWins:       { fontSize: 13, color: DS.ink600, fontWeight: '600' },
  lbBarBg:      { height: 6, backgroundColor: DS.line200, borderRadius: R.pill, overflow: 'hidden' },
  lbBarFill:    { height: 6, borderRadius: R.pill },
  // Stats
  statTitle:    { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase', color: DS.ink600, marginTop: SP.lg, marginBottom: SP.sm },
  statRow:      { backgroundColor: DS.surface, borderRadius: R.lg, borderWidth: 1, borderColor: DS.line200, paddingVertical: SP.md, paddingHorizontal: SP.md, marginBottom: SP.sm, flexDirection: 'row', alignItems: 'center' },
  statRank:     { width: 44, alignItems: 'center', justifyContent: 'center' },
  statRankNum:  { fontSize: 16, textAlign: 'center', color: DS.ink500, fontWeight: '600' },
  statSub:      { fontSize: 12, color: DS.ink500, marginTop: SP.xs },
  statEmpty:    { color: DS.ink500, fontStyle: 'italic', marginVertical: SP.md },
  statNote:     { fontSize: 12, color: DS.ink500, marginTop: SP.xs, lineHeight: 17 },
  chipRow:      { flexDirection: 'row', gap: SP.sm, marginBottom: SP.md, flexWrap: 'wrap' },
  chip:         { minHeight: 36, paddingHorizontal: SP.md, justifyContent: 'center', borderRadius: R.pill, borderWidth: 1, borderColor: DS.line200, backgroundColor: DS.surface },
  chipWithIcon: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: 190 },
  recapBtn:        { minHeight: 46, borderRadius: R.md, backgroundColor: DS.blue600, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SP.sm, marginBottom: SP.md },
  recapBtnTxt:     { color: '#fff', fontSize: 15, fontWeight: '700' },
  statSearch:      { flexDirection: 'row', alignItems: 'center', gap: SP.sm, backgroundColor: DS.surface, borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, paddingHorizontal: SP.md, minHeight: 44, marginBottom: SP.md },
  statSearchInput: { flex: 1, fontSize: 15, color: DS.ink900, paddingVertical: SP.sm },
  chipActive:   { backgroundColor: DS.blue600, borderColor: DS.blue600 },
  chipTxt:      { fontSize: 13, color: DS.ink600, fontWeight: '600' },
  chipTxtActive:{ color: '#fff' },
  monthRow:     { flexDirection: 'row', alignItems: 'center', gap: SP.md, paddingVertical: SP.xs },
  monthLabel:   { width: 78, fontSize: 13, color: DS.ink600 },
  monthCount:   { width: 28, textAlign: 'right', fontSize: 13, color: DS.ink900, fontWeight: '600' },
  // Modal/sheet
  modalRoot:    { flex: 1 },
  overlay:      { flex: 1, backgroundColor: 'rgba(11,26,42,0.35)' },
  sheet:        { backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: SP.xxl, paddingBottom: 44, maxHeight: '90%' },
  sheetTitle:   { fontSize: 17, fontWeight: '700', color: DS.ink900, marginBottom: SP.lg },
  label:        { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase', marginBottom: SP.xs, color: DS.ink600 },
  input:        { borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, padding: SP.md, fontSize: 15, marginBottom: SP.md, color: DS.ink900, backgroundColor: DS.surface },
  gamePicker:   { borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, padding: SP.md, marginBottom: SP.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: DS.surface },
  gamePickerTxt: { fontSize: 15, color: DS.ink900 },
  gamePickerPlaceholder: { fontSize: 15, color: DS.ink500 },
  sheetBtn:     { backgroundColor: DS.blue600, borderRadius: R.md, padding: SP.lg, alignItems: 'center', marginTop: SP.xs, marginBottom: SP.sm },
  sheetBtnTxt:  { color: '#fff', fontWeight: '700', fontSize: 15 },
  gameItem:       { paddingVertical: SP.md, paddingHorizontal: SP.xs, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  gameItemTxt:    { fontSize: 15, flex: 1, color: DS.ink900 },
  gameItemYear:   { fontSize: 13, color: DS.ink500 },
  filterRow:      { flexDirection: 'row', alignItems: 'center', gap: SP.sm, paddingHorizontal: SP.lg, paddingTop: SP.md },
  filterBtn:      { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SP.sm, backgroundColor: DS.surface, borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, paddingHorizontal: SP.md, minHeight: 44 },
  filterBtnTxt:   { flex: 1, fontSize: 15, color: DS.ink900, fontWeight: '600' },
  filterBtnPlaceholder: { flex: 1, fontSize: 15, color: DS.ink500 },
  filterClear:    { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  summary:        { marginHorizontal: SP.lg, marginTop: SP.md, backgroundColor: DS.surface, borderWidth: 1, borderColor: DS.line200, borderRadius: R.lg, padding: SP.lg },
  summaryCount:   { fontSize: 22, fontWeight: '700', color: DS.ink900 },
  summaryDates:   { fontSize: 13, color: DS.ink600, marginTop: SP.xs },
  pickerHeader:   { flexDirection: 'row', alignItems: 'center', gap: SP.sm, marginBottom: SP.lg },
  pickerSearchRow:{ flexDirection: 'row', gap: SP.sm, marginBottom: SP.md, alignItems: 'center' },
  bggBtn:         { backgroundColor: DS.blue600, borderRadius: R.md, paddingHorizontal: SP.lg, paddingVertical: SP.md, justifyContent: 'center', minWidth: 52, alignItems: 'center' },
  bggBtnTxt:      { color: '#fff', fontWeight: '700', fontSize: 13 },
  pickerHint:     { fontSize: 12, color: DS.ink500, fontStyle: 'italic', paddingVertical: SP.sm, textAlign: 'center' },
});
