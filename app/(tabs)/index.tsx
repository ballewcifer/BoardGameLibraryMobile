import { useCallback, useState, useMemo } from 'react';
import { useTheme, useThemeControls, THEME_NAMES, paletteFor, type Palette } from '../../lib/theme';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl, Alert, Pressable } from 'react-native';
import AppModal, { SheetBody, SheetHandle } from '../../components/Sheet';
import { router, useFocusEffect } from 'expo-router';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import * as db from '../../lib/db';
import { exportBackup, importBackup, summarizeImport } from '../../lib/backup';
import { clearAllSettings } from '../../lib/settings';
import type { Stats, Loan, Play } from '../../lib/types';
import { formatDateUS } from '../../lib/format';
import ScreenHeader from '../../components/ScreenHeader';
import RibbonBadge from '../../components/RibbonBadge';
import SyncWithBggModal from '../../components/SyncWithBggModal';
import { requestQuickAction, type QuickAction } from '../../lib/quickActions';
import { useSplit } from '../../lib/layout';
import FindGameModal from '../../components/FindGameModal';
import FriendFormModal from '../../components/FriendFormModal';
import RecapModal from '../../components/RecapModal';
import type { Game } from '../../lib/types';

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
  dangerText: '#B3261E', dangerBg:'#FCEBEA', dangerSolid:'#C62828',
  infoText:   '#0F52A3', infoBg: '#E7F0FB',
  starText:   '#835D00', starFill:'#F2A900',
};

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

export default function Dashboard({ isActive = true, navigate }: { isActive?: boolean; navigate?: (i: number) => void }) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const { width, split } = useSplit();
  const threeCol = width >= 900;
  const { name: themeName, setTheme } = useThemeControls();
  const [stats, setStats]           = useState<Stats>({ total_games: 0, total_plays: 0, total_members: 0, checked_out: 0 });
  const [checkedOut, setCheckedOut] = useState<Loan[]>([]);
  const [recent, setRecent]         = useState<Play[]>([]);
  const [topGames, setTopGames]     = useState<any[]>([]);
  const [topWins, setTopWins]       = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [themePickerOpen, setThemePickerOpen] = useState(false);

  // Empty-state "get started" flow
  const [getStartedOpen, setGetStartedOpen] = useState(false);
  const [syncSheetOpen, setSyncSheetOpen]   = useState(false);
  const [findOpen, setFindOpen]             = useState(false);
  const [friendOpen, setFriendOpen]         = useState(false);
  const [recapData, setRecapData]           = useState<{ plays: Play[]; games: Game[] } | null>(null);

  const load = useCallback(() => {
    setStats(db.statsSummary());
    setCheckedOut(db.currentlyCheckedOut());
    setRecent(db.recentPlays(8));
    setTopGames(db.topGamesByPlays(5));
    setTopWins(db.topWinners(5));
  }, []);

  useFocusEffect(useCallback(() => { if (isActive) load(); }, [isActive, load]));

  const today = new Date().toISOString().slice(0, 10);

  const onExport = async () => {
    try { await exportBackup(); }
    catch (e: any) { Alert.alert('Export failed', e.message ?? String(e)); }
  };

  const onImport = async () => {
    try {
      const counts = await importBackup();
      load();
      Alert.alert('Import complete', summarizeImport(counts));
    } catch (e: any) {
      if (e.message !== 'Cancelled') Alert.alert('Import failed', e.message ?? String(e));
    }
  };

  const onClearAll = () => {
    Alert.alert(
      'Clear All Data',
      'This will permanently delete all games, members, plays, loan history, and BGG credentials from this device. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All Data',
          style: 'destructive',
          onPress: () =>
            Alert.alert(
              'Are you sure?',
              'All data will be erased. Export a backup first if you want to keep anything.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Yes, delete everything',
                  style: 'destructive',
                  onPress: async () => {
                    db.clearAllData();
                    await clearAllSettings();
                    load();
                  },
                },
              ]
            ),
        },
      ]
    );
  };

  const openSyncSheet = () => {
    setGetStartedOpen(false);
    setSyncSheetOpen(true);
  };

  const addFromBgg = () => {
    setGetStartedOpen(false);
    router.push('/add-game');
  };

  const addManually = () => {
    setGetStartedOpen(false);
    router.push('/add-game-manual');
  };

  const scanBarcode = () => {
    setGetStartedOpen(false);
    router.push('/scan-barcode');
  };

  // Each card is built once, then laid out as one column on a phone or as columns side by side
  // on a wide screen (a foldable's inner screen or a tablet: a game-night board at a glance).
  const statsCard = (
      <>
        {/* Stat cards */}
        <View style={s.statGrid}>
          <TouchableOpacity style={[s.statCard, split && s.statCardWide, { backgroundColor: DS.card1 }]} onPress={() => navigate?.(1)} accessibilityRole="button" accessibilityLabel={`Games: ${stats.total_games}, navigate to games list`}>
            <Text style={s.statNum}>{stats.total_games}</Text>
            <Text style={s.statLbl}>Games</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.statCard, split && s.statCardWide, { backgroundColor: DS.card2 }]} onPress={() => navigate?.(3)} accessibilityRole="button" accessibilityLabel={`Total Plays: ${stats.total_plays}, navigate to plays`}>
            <Text style={s.statNum}>{stats.total_plays}</Text>
            <Text style={s.statLbl}>Total Plays</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.statCard, split && s.statCardWide, { backgroundColor: DS.card3 }]} onPress={() => navigate?.(2)} accessibilityRole="button" accessibilityLabel={`Friends: ${stats.total_members}, navigate to friends`}>
            <Text style={s.statNum}>{stats.total_members}</Text>
            <Text style={s.statLbl}>Friends</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[s.statCard, split && s.statCardWide, { backgroundColor: DS.card4 }]} onPress={() => navigate?.(4)} accessibilityRole="button" accessibilityLabel={`Checked Out: ${stats.checked_out}, navigate to history`}>
            <Text style={s.statNum}>{stats.checked_out}</Text>
            <Text style={s.statLbl}>Checked Out</Text>
          </TouchableOpacity>
        </View>
      </>
    );
  const quickCard = (
      <>
        {/* Quick actions: the everyday jobs, one tap each and reachable with one hand (made for
            small screens such as a foldable's outer display, handy on any phone). */}
        {stats.total_games > 0 && (
          <View style={s.card}>
            <Text style={s.sectionTitle}>Quick actions</Text>
            <View style={s.quickGrid}>
              {([
                // Most-used first: game night (find, then log), lending, then occasional jobs.
                ['logPlay',  'Log a play',    'trophy-outline'],
                ['findGame', 'Game picker',   'dice-outline'],
                ['lending',  'Lending',       'swap-horizontal-outline'],
                ['addGame',  'Add a game',    'add-circle-outline'],
                ...(stats.total_plays > 0 ? [['recap', 'Recap', 'calendar-outline']] : []),
                ['addFriend','Add a friend',  'person-add-outline'],
              ] as [string, string, any][]).map(([key, label, icon]) => (
                <TouchableOpacity key={key} style={s.quickBtn}
                  onPress={() => {
                    if (key === 'addGame')   { setGetStartedOpen(true); return; }
                    if (key === 'findGame')  { setFindOpen(true); return; }
                    if (key === 'addFriend') { setFriendOpen(true); return; }
                    if (key === 'recap')     { setRecapData({ plays: db.listPlays(), games: db.listGames('', false) }); return; }
                    const go = (a: QuickAction) => { navigate?.(a === 'logPlay' ? 3 : 1); requestQuickAction(a); };
                    if (key === 'lending') {
                      // One button for both directions; skip the question when only one makes sense.
                      if (stats.checked_out === 0) { go('checkOut'); return; }
                      Alert.alert('Lending', `${stats.checked_out} game${stats.checked_out !== 1 ? 's' : ''} checked out.`, [
                        { text: 'Check out a game', onPress: () => go('checkOut') },
                        { text: 'Check in a game',  onPress: () => go('checkIn') },
                        { text: 'Cancel', style: 'cancel' },
                      ]);
                      return;
                    }
                    go(key as QuickAction);
                  }}
                  accessibilityRole="button" accessibilityLabel={label}>
                  <Ionicons name={icon} size={22} color={DS.blue600} />
                  <Text style={s.quickTxt} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </>
    );
  const getStartedCard = (
      <>
        {stats.total_games === 0 && (
          <View style={[s.card, s.getStartedCard]}>
            <Text style={s.getStartedTitle}>Let's build your library</Text>
            <Text style={s.getStartedBody}>Sync your BoardGameGeek collection, or add games one at a time.</Text>
            <TouchableOpacity style={s.getStartedBtn} onPress={() => setGetStartedOpen(true)} accessibilityRole="button" accessibilityLabel="Add games">
              <Ionicons name="add-circle-outline" size={20} color="#fff" />
              <Text style={s.getStartedBtnTxt}>Add Games</Text>
            </TouchableOpacity>
          </View>
        )}
      </>
    );
  const checkedOutCard = (
      <>
        {checkedOut.length > 0 && (
          <View style={s.card}>
            <Text style={s.sectionTitle}>Currently Checked Out</Text>
            {checkedOut.map(loan => {
              const overdue = !!(loan.due_date && loan.due_date < today);
              return (
                <View key={loan.id} style={[s.row, overdue ? s.overdueRow : s.loanRow]}>
                  <Text style={[s.rowTitle, overdue ? s.overdueText : s.loanText]}>{loan.game_name}</Text>
                  <Text style={[s.rowSub, overdue ? s.overdueText : s.loanSubText]}>{loan.first_name} {loan.last_name} · {formatDateUS(loan.checked_out_at)}</Text>
                  {loan.due_date && <Text style={[s.rowSub, overdue ? s.overdueText : s.loanSubText]}>Due: {formatDateUS(loan.due_date)}</Text>}
                </View>
              );
            })}
          </View>
        )}
      </>
    );
  const recentCard = (
      <>
          <View style={s.card}>
            <Text style={s.sectionTitle}>Recent Plays</Text>
            {recent.length === 0
              ? <Text style={s.empty}>No plays yet.</Text>
              : recent.map((p, i) => (
                <View key={i} style={[s.recentRow, i === recent.length - 1 && { borderBottomWidth: 0 }]}>
                  <Text style={s.recentName} numberOfLines={1}>{p.game_name}</Text>
                  <Text style={s.recentMeta} numberOfLines={1}>
                    {formatDateUS(p.played_at)}{p.winner ? `  ·  🏆 ${p.winner}` : ''}
                  </Text>
                </View>
              ))}
          </View>
      </>
    );
  const mostPlayedCard = (
      <>
            <View style={s.card}>
              <Text style={s.sectionTitle}>Most Played</Text>
              {topGames.length === 0
                ? <Text style={s.empty}>No plays yet.</Text>
                : topGames.map((g, i) => (
                  <View key={i} style={s.winnerRow}>
                    <Text style={s.winnerNum}>{i + 1}</Text>
                    <Text style={s.winnerName} numberOfLines={1}>{g.name}</Text>
                    <Text style={s.winnerCount}>{g.play_count} play{g.play_count !== 1 ? 's' : ''}</Text>
                  </View>
                ))}
            </View>
      </>
    );
  const topWinnersCard = (
      <>
            <View style={s.card}>
              <Text style={s.sectionTitle}>Top Winners</Text>
              {topWins.length === 0
                ? <Text style={s.empty}>No winners yet.</Text>
                : topWins.map((w, i) => (
                  <View key={i} style={s.winnerRow}>
                    {i < 3
                      ? <RibbonBadge rank={(i + 1) as 1|2|3} size={0.55} />
                      : <Text style={s.winnerNum}>{i + 1}</Text>}
                    <Text style={s.winnerName} numberOfLines={1}>{w.winner}</Text>
                    <Text style={s.winnerCount}>{w.win_count} win{w.win_count !== 1 ? 's' : ''}</Text>
                  </View>
                ))}
            </View>
      </>
    );
  const backupCard = (
      <>
        {/* Backup */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Backup & Restore</Text>
          <View style={s.backupRow}>
            <TouchableOpacity style={s.backupBtn} onPress={onExport} accessibilityRole="button" accessibilityLabel="Export backup">
              <Ionicons name="download-outline" size={20} color={DS.surface} />
              <Text style={s.backupBtnTxt}>Export Backup</Text>
              <Text style={s.backupBtnSub}>Save to Drive, email, etc.</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.backupBtn} onPress={onImport} accessibilityRole="button" accessibilityLabel="Import backup from a JSON file">
              <Ionicons name="cloud-upload-outline" size={20} color={DS.surface} />
              <Text style={s.backupBtnTxt}>Import Backup</Text>
              <Text style={s.backupBtnSub}>Restore from a .json file</Text>
            </TouchableOpacity>
          </View>
          <Text style={s.backupHint}>
            Moving to a new device or reinstalling? Export a backup first and save it off this phone. The backup includes your whole game library, friends, plays and loans, so after reinstalling you can just import it — no BoardGameGeek sync needed first.
          </Text>
          <TouchableOpacity style={s.clearBtn} onPress={onClearAll} accessibilityRole="button" accessibilityLabel="Clear all data from this device">
            <Ionicons name="trash-outline" size={16} color={DS.dangerText} />
            <Text style={s.clearBtnTxt}>Clear All Data</Text>
          </TouchableOpacity>
          <Text style={s.privacyNote}>
            All data is stored locally on this device. No analytics or tracking. BGG username is sent to BoardGameGeek only when you sync.
          </Text>
        </View>
      </>
    );
  const themeCard = (
      <>
        {/* Colour theme */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Colour Theme</Text>
          <TouchableOpacity style={s.themeDropdown} onPress={() => setThemePickerOpen(true)}
            accessibilityRole="button" accessibilityLabel={`Colour theme, currently ${themeName}`}>
            <View style={[s.themeDot, { backgroundColor: paletteFor(themeName).blue600 }]} />
            <Text style={s.themeDropdownTxt}>{themeName}</Text>
            <Ionicons name="chevron-down" size={18} color={DS.ink500} />
          </TouchableOpacity>
        </View>
      </>
    );

  return (
    <View style={{ flex: 1, backgroundColor: DS.bg }}>
      <ScreenHeader
        title="🎲 Board Game Library"
        right={<Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 12 }}>v{Constants.expoConfig?.version}</Text>}
      />

      <ScrollView
        style={s.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); setRefreshing(false); }} />}
      >
        {statsCard}
        {!split ? (
          <>
            {quickCard}
            {getStartedCard}
            {checkedOutCard}
            {recentCard}
            {mostPlayedCard}
            {topWinnersCard}
            {backupCard}
            {themeCard}
          </>
        ) : threeCol ? (
          <>
            <View style={s.cols}>
              <View style={s.col}>{quickCard}{getStartedCard}{checkedOutCard}</View>
              <View style={s.col}>{recentCard}</View>
              <View style={s.col}>{topWinnersCard}{mostPlayedCard}</View>
            </View>
            <View style={s.cols}>
              <View style={s.col}>{backupCard}</View>
              <View style={s.col}>{themeCard}</View>
            </View>
          </>
        ) : (
          <>
            <View style={s.cols}>
              <View style={s.col}>{quickCard}{getStartedCard}{checkedOutCard}{recentCard}</View>
              <View style={s.col}>{topWinnersCard}{mostPlayedCard}{themeCard}</View>
            </View>
            {backupCard}
          </>
        )}
      </ScrollView>

      <AppModal visible={themePickerOpen} transparent animationType="slide" onRequestClose={() => setThemePickerOpen(false)} accessibilityViewIsModal={true}>
        <Pressable style={s.overlay} onPress={() => setThemePickerOpen(false)} />
        <SheetBody style={s.sheet}>
          <SheetHandle />
          <Text style={s.sheetTitle}>Colour Theme</Text>
          <ScrollView style={{ maxHeight: 400 }}>
            {THEME_NAMES.map(name => {
              const active = name === themeName;
              return (
                <TouchableOpacity key={name} style={s.themeRow} onPress={() => { setTheme(name); setThemePickerOpen(false); }}
                  accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={`${name} theme`}>
                  <View style={[s.themeRowDot, { backgroundColor: paletteFor(name).blue600 }]} />
                  <Text style={s.themeRowTxt}>{name}</Text>
                  {active && <Ionicons name="checkmark" size={18} color={DS.blue600} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </SheetBody>
      </AppModal>

      {/* Get-started choice sheet */}
      <AppModal visible={getStartedOpen} transparent animationType="slide" onRequestClose={() => setGetStartedOpen(false)} accessibilityViewIsModal={true}>
        <Pressable style={s.overlay} onPress={() => setGetStartedOpen(false)} />
        <SheetBody style={s.sheet}>
          <SheetHandle />
          <Text style={s.sheetTitle}>Add Games</Text>
          <TouchableOpacity style={s.choiceRow} onPress={openSyncSheet} accessibilityRole="button" accessibilityLabel="Sync with BoardGameGeek">
            <Ionicons name="sync-outline" size={22} color={DS.blue600} />
            <View style={{ flex: 1 }}>
              <Text style={s.choiceTitle}>Sync with BoardGameGeek</Text>
              <Text style={s.choiceBody}>Import your whole collection at once</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={s.choiceRow} onPress={scanBarcode} accessibilityRole="button" accessibilityLabel="Scan a barcode (beta)">
            <Ionicons name="barcode-outline" size={22} color={DS.blue600} />
            <View style={{ flex: 1 }}>
              <Text style={s.choiceTitle}>Scan a barcode (beta)</Text>
              <Text style={s.choiceBody}>Scan the box, then confirm the match</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={s.choiceRow} onPress={addFromBgg} accessibilityRole="button" accessibilityLabel="Add from BGG">
            <Ionicons name="add-circle-outline" size={22} color={DS.blue600} />
            <View style={{ flex: 1 }}>
              <Text style={s.choiceTitle}>Add from BGG</Text>
              <Text style={s.choiceBody}>Search BoardGameGeek to add a game</Text>
            </View>
          </TouchableOpacity>
          <TouchableOpacity style={s.choiceRow} onPress={addManually} accessibilityRole="button" accessibilityLabel="Add manually">
            <Ionicons name="create-outline" size={22} color={DS.blue600} />
            <View style={{ flex: 1 }}>
              <Text style={s.choiceTitle}>Add manually</Text>
              <Text style={s.choiceBody}>Enter a game's details yourself</Text>
            </View>
          </TouchableOpacity>
        </SheetBody>
      </AppModal>

      <FindGameModal visible={findOpen} onClose={() => setFindOpen(false)} />
      <FriendFormModal visible={friendOpen} onClose={() => setFriendOpen(false)} onSaved={() => load()} showBggUsername />
      {recapData ? <RecapModal visible onClose={() => setRecapData(null)} plays={recapData.plays} games={recapData.games} /> : null}
      <SyncWithBggModal visible={syncSheetOpen} onClose={() => setSyncSheetOpen(false)} onSynced={() => load()} />
    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  scroll:       { flex: 1, backgroundColor: DS.bg },
  statGrid:     { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm, padding: SP.lg },
  statCard:     { flex: 1, minWidth: '45%', borderRadius: R.md, padding: SP.lg, alignItems: 'center' },
  statCardWide: { minWidth: '22%' },
  statNum:      { color: DS.surface, fontSize: 28, fontWeight: '700' },
  statLbl:      { color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: SP.xs },
  card:         { backgroundColor: DS.surface, borderRadius: R.lg, padding: SP.lg, margin: SP.sm, marginTop: 0, borderWidth: 1, borderColor: DS.line200, shadowColor: 'rgba(16,32,47,0.08)', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 1, shadowRadius: 3, elevation: 2 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: DS.navy900, marginBottom: SP.sm },
  quickGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm },
  quickBtn:     { flexGrow: 1, flexBasis: '30%', minHeight: 64, borderRadius: R.md, borderWidth: 1, borderColor: DS.line200, backgroundColor: DS.blue050, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: SP.xs },
  quickTxt:     { fontSize: 13, fontWeight: '600', color: DS.ink900 },
  cols:         { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: SP.xs },
  col:          { flex: 1, minWidth: 0 },
  row:          { paddingVertical: SP.sm, borderBottomWidth: 1, borderBottomColor: DS.line100, borderRadius: R.sm, paddingHorizontal: SP.sm, marginBottom: SP.xs },
  rowTitle:     { fontSize: 14, fontWeight: '600', color: DS.ink900 },
  rowSub:       { fontSize: 12, color: DS.ink600, marginTop: 2 },
  loanRow:      { backgroundColor: DS.warnBg },
  loanText:     { color: DS.warnText },
  loanSubText:  { color: DS.warnText },
  overdueRow:   { backgroundColor: DS.dangerBg },
  overdueText:  { color: DS.dangerText },
  empty:        { fontSize: 13, color: DS.ink500, fontStyle: 'italic' },
  recentRow:    { paddingVertical: SP.xs + 1, borderBottomWidth: 1, borderBottomColor: DS.line100 },
  recentName:   { fontSize: 13, fontWeight: '600', color: DS.ink900 },
  recentMeta:   { fontSize: 11, color: DS.ink500, marginTop: 2 },
  winnerRow:    { flexDirection: 'row', alignItems: 'center', paddingVertical: SP.xs, gap: SP.sm },
  winnerNum:    { width: 36, textAlign: 'center', fontSize: 13, color: DS.ink500, fontWeight: '600' },
  winnerName:   { flex: 1, fontSize: 13, color: DS.ink900 },
  winnerCount:  { fontSize: 12, color: DS.ink500 },
  backupRow:    { flexDirection: 'row', gap: SP.sm },
  backupBtn:    { flex: 1, backgroundColor: DS.blue600, borderRadius: R.md, padding: SP.md, alignItems: 'center', gap: SP.xs },
  backupBtnTxt: { fontSize: 13, fontWeight: '600', color: DS.surface, textAlign: 'center' },
  backupHint:   { fontSize: 12, color: DS.ink500, marginTop: SP.md, lineHeight: 17 },
  backupBtnSub: { fontSize: 11, color: 'rgba(255,255,255,0.80)', textAlign: 'center' },
  clearBtn:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SP.xs, marginTop: SP.md, paddingVertical: SP.sm, borderWidth: 1, borderColor: DS.dangerText, borderRadius: R.md },
  clearBtnTxt:  { fontSize: 13, fontWeight: '600', color: DS.dangerText },
  privacyNote:  { fontSize: 11, color: DS.ink500, textAlign: 'center', marginTop: SP.sm, lineHeight: 16 },
  themeDropdown:    { flexDirection: 'row', alignItems: 'center', gap: SP.sm, borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, paddingVertical: SP.md, paddingHorizontal: SP.md, backgroundColor: DS.surface, marginTop: SP.xs },
  themeDot:         { width: 20, height: 20, borderRadius: 10 },
  themeDropdownTxt: { flex: 1, fontSize: 15, color: DS.ink900, fontWeight: '600' },
  overlay:          { flex: 1, backgroundColor: 'rgba(11,26,42,0.35)' },
  sheet:            { backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: SP.lg, paddingTop: SP.sm, paddingBottom: SP.xxxl },
  grab:             { width: 40, height: 5, backgroundColor: DS.line200, borderRadius: R.pill, alignSelf: 'center', marginBottom: SP.md },
  sheetTitle:       { fontSize: 17, fontWeight: '700', color: DS.ink900, marginBottom: SP.sm },
  themeRow:         { flexDirection: 'row', alignItems: 'center', gap: SP.md, paddingVertical: SP.sm + 2 },
  themeRowDot:      { width: 20, height: 20, borderRadius: 10 },
  themeRowTxt:      { flex: 1, fontSize: 15, color: DS.ink900, fontWeight: '600' },

  getStartedCard: { backgroundColor: DS.blue050, borderColor: '#B9D3F2', alignItems: 'center', paddingVertical: SP.xxl },
  getStartedTitle:{ fontSize: 18, fontWeight: '700', color: DS.navy900, marginBottom: SP.xs },
  getStartedBody: { fontSize: 13, color: DS.ink600, textAlign: 'center', marginBottom: SP.lg, paddingHorizontal: SP.lg },
  getStartedBtn:  { flexDirection: 'row', alignItems: 'center', gap: SP.xs, backgroundColor: DS.blue600, borderRadius: R.pill, paddingVertical: SP.md, paddingHorizontal: SP.xxl },
  getStartedBtnTxt:{ color: '#fff', fontWeight: '700', fontSize: 15 },

  choiceRow:    { flexDirection: 'row', alignItems: 'center', gap: SP.md, paddingVertical: SP.md, borderBottomWidth: 1, borderBottomColor: DS.line100 },
  choiceTitle:  { fontSize: 15, fontWeight: '600', color: DS.ink900 },
  choiceBody:   { fontSize: 12, color: DS.ink500, marginTop: 2 },
});
