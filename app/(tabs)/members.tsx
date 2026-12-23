import { useCallback, useState, useEffect, useMemo } from 'react';
import { useTheme, type Palette } from '../../lib/theme';
import { View, Text, SectionList, TouchableOpacity, StyleSheet, Alert, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as db from '../../lib/db';
import type { User } from '../../lib/types';
import ScreenHeader from '../../components/ScreenHeader';
import FirstVisitHint from '../../components/FirstVisitHint';
import FriendFormModal from '../../components/FriendFormModal';
import FriendGroupsModal from '../../components/FriendGroupsModal';
import { formatDateUS } from '../../lib/format';
import { router } from 'expo-router';
import FriendDetailView from '../../components/FriendDetailView';
import { useSplit } from '../../lib/layout';
import { registerBackHandler } from '../../lib/backStack';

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

export default function Members({ isActive = true }: { isActive?: boolean }) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const [users, setUsers]           = useState<User[]>([]);
  const [modalOpen, setModalOpen]   = useState(false);
  const [editing, setEditing]       = useState<User | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [groupsOpen, setGroupsOpen] = useState(false);

  // Wide screens: the list on the left, the picked friend's plays and loans on the right.
  const { split, listWidth, paneWidth } = useSplit();
  const [openId, setOpenId]   = useState<number | null>(null);
  const [version, setVersion] = useState(0);
  const load = useCallback(() => { setUsers(db.listUsers()); setVersion(v => v + 1); }, []);
  useEffect(() => { if (isActive) load(); }, [isActive]);
  useEffect(() => {
    if (!isActive || !split || openId == null) return;
    return registerBackHandler(() => { setOpenId(null); return true; });
  }, [isActive, split, openId]);
  const openFriend = users.find(u => u.id === openId) ?? null;

  const toggleFavorite = (u: User) => { db.setUserFavorite(u.id, !u.is_favorite); load(); };

  // Headings only appear once there is a favorite; until then it is one plain list.
  const favorites = users.filter(u => u.is_favorite);
  const sections = favorites.length
    ? [{ title: 'Favorites', data: favorites }, { title: 'Other friends', data: users.filter(u => !u.is_favorite) }]
        .filter(x => x.data.length)
    : [{ title: '', data: users }];

  const openAdd  = () => { setEditing(null); setModalOpen(true); };
  const openEdit = (u: User) => { setEditing(u); setModalOpen(true); };

  const remove = (u: User) => {
    Alert.alert('Remove friend?', `Remove ${u.first_name} ${u.last_name}? Their checkout history will also be deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => { db.deleteUser(u.id); if (openId === u.id) setOpenId(null); load(); } },
    ]);
  };

  return (
    <View style={[s.container, s.splitRow]}>
      <View style={[s.listCol, split && { width: listWidth, flex: 0 }]}>
      <FirstVisitHint
        id="friends"
        active={isActive}
        title="👋 What are Friends?"
        body="Friends are the people you play games with and lend games to — family, roommates, or actual friends. Add them here, then check games in and out or log who played from the Games tab."
      />
      <ScreenHeader
        title="Friends"
        right={
          <>
            <TouchableOpacity onPress={() => setGroupsOpen(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Friend groups">
              <Ionicons name="people-circle-outline" size={26} color="#fff" />
            </TouchableOpacity>
            <View style={{ width: SP.md }} />
            <TouchableOpacity onPress={openAdd} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Add new friend">
              <Ionicons name="person-add-outline" size={24} color="#fff" />
            </TouchableOpacity>
          </>
        }
      />

      <SectionList
        sections={users.length ? sections : []}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => section.title
          ? <Text style={s.sectionTitle} accessibilityRole="header">{section.title}</Text> : null}
        keyExtractor={u => String(u.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); setRefreshing(false); }} />}
        contentContainerStyle={{ padding: SP.md }}
        ItemSeparatorComponent={() => <View style={{ height: SP.sm }} />}
        ListEmptyComponent={<Text style={s.empty}>No friends yet. Add one to enable check-outs.</Text>}
        renderItem={({ item: u }) => (
          <View style={[s.card, split && openId === u.id && s.cardOpen]}>
            <View style={s.avatar}>
              <Text style={s.avatarTxt} accessible={false}>{u.first_name[0]}{u.last_name[0]}</Text>
            </View>
            <TouchableOpacity style={s.info} onPress={() => (split ? setOpenId(u.id) : openEdit(u))} accessibilityRole="button"
              accessibilityLabel={split ? `Show ${u.first_name} ${u.last_name}'s plays and loans` : `Edit ${u.first_name} ${u.last_name}`}>
              <Text style={s.name}>{u.first_name} {u.last_name}</Text>
              {u.bgg_username ? <Text style={s.since}>BGG: {u.bgg_username}</Text> : null}
              <Text style={s.since}>Friend since {formatDateUS(u.created_at)}</Text>
            </TouchableOpacity>
            {/* Star and trash sit well apart so a tap on one can't land on the other. */}
            <View style={s.actions}>
              <TouchableOpacity onPress={() => toggleFavorite(u)} style={s.removeBtn} accessibilityRole="button"
                accessibilityState={{ selected: !!u.is_favorite }}
                accessibilityLabel={u.is_favorite ? `Remove ${u.first_name} ${u.last_name} from favorites` : `Add ${u.first_name} ${u.last_name} to favorites`}
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 0 }}>
                <Ionicons name={u.is_favorite ? 'star' : 'star-outline'} size={22} color={u.is_favorite ? DS.starFill : DS.ink500} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => remove(u)} style={s.removeBtn} accessibilityRole="button" accessibilityLabel={`Remove ${u.first_name} ${u.last_name}`} hitSlop={{ top: 8, bottom: 8, left: 0, right: 4 }}>
                <Ionicons name="trash-outline" size={20} color={DS.dangerSolid} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
      </View>

      {split ? (
        <View style={[s.pane, { width: paneWidth }]}>
          {openFriend ? (
            <FriendDetailView key={openFriend.id} friend={openFriend} version={version}
              onEdit={() => openEdit(openFriend)} onOpenGame={id => router.push(`/game/${id}`)} onClose={() => setOpenId(null)} />
          ) : (
            <View style={s.paneEmpty}>
              <Ionicons name="people-outline" size={40} color={DS.ink500} />
              <Text style={s.paneEmptyTxt}>Pick a friend to see their plays and what they've borrowed.</Text>
            </View>
          )}
        </View>
      ) : null}

      <FriendGroupsModal visible={groupsOpen} onClose={() => setGroupsOpen(false)} users={users} />

      <FriendFormModal
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => load()}
        friend={editing}
        showBggUsername
      />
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
  sectionTitle: { fontSize: 12, fontWeight: '700', color: DS.ink600, letterSpacing: 0.4, textTransform: 'uppercase', paddingTop: SP.sm, paddingBottom: SP.sm },
  card:         { backgroundColor: DS.surface, borderRadius: R.lg, padding: SP.lg, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: DS.line200, shadowColor: 'rgba(16,32,47,0.08)', shadowOpacity: 1, shadowOffset: { width: 0, height: 1 }, shadowRadius: 3, elevation: 2 },
  avatar:       { width: 44, height: 44, borderRadius: 22, backgroundColor: DS.navy900, alignItems: 'center', justifyContent: 'center', marginRight: SP.md },
  avatarTxt:    { color: '#fff', fontWeight: '700', fontSize: 15 },
  info:         { flex: 1 },
  name:         { fontSize: 15, fontWeight: '600', color: DS.ink900 },
  since:        { fontSize: 12, color: DS.ink500, marginTop: 2 },
  actions:      { flexDirection: 'row', alignItems: 'center', gap: SP.xxl },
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
  sheetBtn:     { backgroundColor: DS.blue600, borderRadius: R.md, padding: SP.lg, alignItems: 'center', marginTop: SP.xs },
  sheetBtnTxt:  { color: '#fff', fontWeight: '700', fontSize: 15 },
});
