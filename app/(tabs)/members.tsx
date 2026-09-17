import { useCallback, useState, useEffect, useMemo } from 'react';
import { useTheme, type Palette } from '../../lib/theme';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Modal, TextInput, Alert, Pressable, RefreshControl, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as db from '../../lib/db';
import * as bgg from '../../lib/bgg';
import { loadSettings } from '../../lib/settings';
import type { User } from '../../lib/types';
import ScreenHeader from '../../components/ScreenHeader';
import FirstVisitHint from '../../components/FirstVisitHint';
import { formatDateUS } from '../../lib/format';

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
  ink500:  '#6B7785',
  line200: '#D9E0E7',
  line100: '#EAEEF2',
  surface: '#FFFFFF',
  bg:      '#F4F6F8',
  okText:     '#1E6E32', okBg:   '#E6F4EA', okSolid:   '#2E7D32',
  warnText:   '#8A5300', warnBg: '#FFF3E0', warnSolid: '#B26A00',
  dangerText: '#B3261E', dangerBg:'#FCEBEA', dangerSolid:'#C62828',
  infoText:   '#0F52A3', infoBg: '#E7F0FB',
  starText:   '#B07A00', starFill:'#F2A900',
};

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

export default function Members({ isActive = true }: { isActive?: boolean }) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const [users, setUsers]           = useState<User[]>([]);
  const [modalOpen, setModalOpen]   = useState(false);
  const [first, setFirst]           = useState('');
  const [last, setLast]             = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Optional BGG import when adding a friend — lets the friend's collection
  // be browsed and copied from without them needing the app themselves.
  const [bggUsername, setBggUsername]           = useState('');
  const [importCollection, setImportCollection] = useState(false);
  const [importMessage, setImportMessage]       = useState('');

  const load = useCallback(() => setUsers(db.listUsers()), []);
  useEffect(() => { if (isActive) load(); }, [isActive]);

  const add = async () => {
    if (!first.trim() || !last.trim()) { Alert.alert('Both names required'); return; }
    const uid = db.addUser(first.trim(), last.trim());
    const username = bggUsername.trim();
    if (importCollection && username) {
      setImportMessage('Connecting to BGG…');
      try {
        const settings = await loadSettings();
        const collection = await bgg.fetchCollection(
          username,
          settings.bgg_token || undefined,
          (done, total) => setImportMessage(`Fetching details ${done} of ${total}…`),
        );
        let saved = 0;
        const total = collection.length;
        for (const g of collection) {
          saved++;
          if (saved === 1 || saved % 10 === 0 || saved === total) {
            setImportMessage(`Saving ${saved} of ${total} games…`);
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
            // unknown status defaults to owned (matches runBggSync).
            own: (g.bgg_status == null || g.bgg_status === 'own') ? 1 : 0,
            bgg_status: g.bgg_status,
            is_expansion: g.is_expansion ? 1 : 0,
          });
        }
        // Link every synced game (owned, wishlist, for-trade, etc.) to this
        // collection, then claim it for the friend just added.
        const cid = db.getOrCreateCollection(username, username);
        db.replaceCollectionGames(cid, collection.map(g => g.bgg_id));
        db.claimCollection(cid, uid);
      } catch (e: any) {
        // The friend is still added even if the import fails — surface the
        // import error separately rather than rolling back addUser.
        Alert.alert('Import failed', e.message ?? String(e));
      } finally {
        setImportMessage('');
      }
    }
    setFirst(''); setLast(''); setBggUsername(''); setImportCollection(false);
    setModalOpen(false);
    load();
  };

  const remove = (u: User) => {
    Alert.alert('Remove friend?', `Remove ${u.first_name} ${u.last_name}? Their checkout history will also be deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => { db.deleteUser(u.id); load(); } },
    ]);
  };

  return (
    <View style={s.container}>
      <FirstVisitHint
        id="friends"
        active={isActive}
        title="👋 What are Friends?"
        body="Friends are the people you play games with and lend games to — family, roommates, or actual friends. Add them here, then check games in and out or log who played from the Games tab."
      />
      <ScreenHeader
        title="Friends"
        right={
          <TouchableOpacity onPress={() => setModalOpen(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Add new friend">
            <Ionicons name="person-add-outline" size={24} color="#fff" />
          </TouchableOpacity>
        }
      />

      <FlatList
        data={users}
        keyExtractor={u => String(u.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); setRefreshing(false); }} />}
        contentContainerStyle={{ padding: SP.md }}
        ItemSeparatorComponent={() => <View style={{ height: SP.sm }} />}
        ListEmptyComponent={<Text style={s.empty}>No friends yet. Add one to enable check-outs.</Text>}
        renderItem={({ item: u }) => (
          <View style={s.card}>
            <View style={s.avatar}>
              <Text style={s.avatarTxt} accessible={false}>{u.first_name[0]}{u.last_name[0]}</Text>
            </View>
            <View style={s.info}>
              <Text style={s.name}>{u.first_name} {u.last_name}</Text>
              <Text style={s.since}>Friend since {formatDateUS(u.created_at)}</Text>
            </View>
            <TouchableOpacity onPress={() => remove(u)} style={s.removeBtn} accessibilityRole="button" accessibilityLabel={`Remove ${u.first_name} ${u.last_name}`} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="trash-outline" size={20} color={DS.dangerSolid} />
            </TouchableOpacity>
          </View>
        )}
      />

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)} accessibilityViewIsModal={true}>
        <KeyboardAvoidingView
          style={s.modalRoot}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable style={s.overlay} onPress={() => setModalOpen(false)} />
          <View style={s.sheet}>
            <View style={s.grab} />
            <Text style={s.sheetTitle}>Add Friend</Text>
            <Text style={s.hint}>Adding friends lets you track plays and loan out games to them.</Text>
            <Text style={s.label}>First Name</Text>
            <TextInput style={s.input} placeholder="e.g. Jane" value={first} onChangeText={setFirst} autoFocus />
            <Text style={s.label}>Last Name</Text>
            <TextInput style={s.input} placeholder="e.g. Smith" value={last} onChangeText={setLast} returnKeyType="done" onSubmitEditing={add} editable={!importMessage} />

            <Text style={s.hint}>Optional — import their BoardGameGeek collection so you can browse it and add games to your own library.</Text>
            <Text style={s.label}>BGG Username (optional)</Text>
            <TextInput style={s.input} placeholder="e.g. friendname" value={bggUsername} onChangeText={setBggUsername} autoCapitalize="none" autoCorrect={false} editable={!importMessage} />
            <TouchableOpacity
              style={s.checkRow}
              onPress={() => setImportCollection(v => !v)}
              disabled={!bggUsername.trim() || !!importMessage}
              accessibilityRole="checkbox"
              accessibilityLabel="Import their collection"
              accessibilityState={{ checked: importCollection, disabled: !bggUsername.trim() }}
            >
              <Ionicons
                name={importCollection && bggUsername.trim() ? 'checkbox' : 'square-outline'}
                size={20}
                color={bggUsername.trim() ? DS.blue600 : DS.ink500}
              />
              <Text style={[s.checkTxt, !bggUsername.trim() && { color: DS.ink500 }]}>Import their collection</Text>
            </TouchableOpacity>

            {importMessage ? (
              <View style={s.importRow}>
                <ActivityIndicator size="small" color={DS.blue600} />
                <Text style={s.importTxt}>{importMessage}</Text>
              </View>
            ) : null}

            <TouchableOpacity style={s.sheetBtn} onPress={add} disabled={!!importMessage} accessibilityRole="button" accessibilityLabel="Add" accessibilityState={{ disabled: !!importMessage }}>
              {importMessage
                ? <ActivityIndicator color="#fff" />
                : <Text style={s.sheetBtnTxt}>Add</Text>}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  container:    { flex: 1, backgroundColor: DS.bg },
  card:         { backgroundColor: DS.surface, borderRadius: R.lg, padding: SP.lg, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: DS.line200, shadowColor: 'rgba(16,32,47,0.08)', shadowOpacity: 1, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3, elevation: 2 },
  avatar:       { width: 44, height: 44, borderRadius: 22, backgroundColor: DS.navy900, alignItems: 'center', justifyContent: 'center', marginRight: SP.md },
  avatarTxt:    { color: '#fff', fontWeight: '700', fontSize: 15 },
  info:         { flex: 1 },
  name:         { fontSize: 15, fontWeight: '600', color: DS.ink900 },
  since:        { fontSize: 12, color: DS.ink500, marginTop: 2 },
  removeBtn:    { padding: SP.sm },
  empty:        { textAlign: 'center', color: DS.ink500, marginTop: 40, fontStyle: 'italic', fontSize: 14 },
  modalRoot:    { flex: 1 },
  overlay:      { flex: 1, backgroundColor: 'rgba(11,26,42,0.35)' },
  sheet:        { backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: SP.xxl, paddingBottom: 40 },
  grab:         { width: 40, height: 5, backgroundColor: DS.line200, borderRadius: R.pill, alignSelf: 'center', marginBottom: SP.lg },
  sheetTitle:   { fontSize: 17, fontWeight: '700', marginBottom: SP.lg, color: DS.ink900 },
  hint:         { fontSize: 12, color: DS.ink500, marginBottom: SP.xs, fontStyle: 'italic' },
  label:        { fontSize: 12, fontWeight: '700', color: DS.ink600, marginBottom: SP.xs, letterSpacing: 0.4, textTransform: 'uppercase' },
  input:        { borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, padding: SP.md, fontSize: 15, marginBottom: SP.md, color: DS.ink900, backgroundColor: DS.surface },
  checkRow:     { flexDirection: 'row', alignItems: 'center', gap: SP.sm, paddingVertical: SP.sm, marginBottom: SP.sm },
  checkTxt:     { fontSize: 14, color: DS.ink900 },
  importRow:    { flexDirection: 'row', alignItems: 'center', gap: SP.sm, marginBottom: SP.md },
  importTxt:    { fontSize: 13, color: DS.ink600 },
  sheetBtn:     { backgroundColor: DS.blue600, borderRadius: R.md, padding: SP.lg, alignItems: 'center', marginTop: SP.xs },
  sheetBtnTxt:  { color: '#fff', fontWeight: '700', fontSize: 15 },
});
