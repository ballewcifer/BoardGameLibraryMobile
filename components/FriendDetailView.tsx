/** One friend's plays and loans, shown beside the Friends list on wide screens. */
import { useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as db from '../lib/db';
import { filterPlays, NO_PLAY_FILTERS } from '../lib/playStats';
import { formatDateUS } from '../lib/format';
import { useTheme, type Palette } from '../lib/theme';
import type { User } from '../lib/types';
import { CloseButton } from './Sheet';

interface Props {
  friend: User;
  /** Bumped by the list when data may have changed, so this view re-reads it. */
  version: number;
  onEdit: () => void;
  onOpenGame: (bggId: number) => void;
  /** Close the pane (two-pane layout). */
  onClose?: () => void;
}

export default function FriendDetailView({ friend, version, onEdit, onOpenGame, onClose }: Props) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const name = `${friend.first_name} ${friend.last_name}`.trim();

  const { plays, wins, loans } = useMemo(() => {
    const ps = filterPlays(db.listPlays(), { ...NO_PLAY_FILTERS, friend: name });
    const lower = name.toLowerCase();
    return {
      plays: ps,
      wins: ps.filter(p => (p.winner ?? '').split(',').some(w => w.trim().toLowerCase() === lower)).length,
      loans: db.loanHistory(undefined, friend.id),
    };
  }, [friend.id, name, version]);   // eslint-disable-line react-hooks/exhaustive-deps
  const out = loans.filter(l => !l.returned_at);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <ScrollView contentContainerStyle={s.scroll}>
      <View style={s.head}>
        <View style={s.avatar}><Text style={s.avatarTxt} accessible={false}>{friend.first_name[0]}{friend.last_name[0] ?? ''}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={s.name} accessibilityRole="header">{name}</Text>
          {friend.bgg_username ? <Text style={s.sub}>BGG: {friend.bgg_username}</Text> : null}
          <Text style={s.sub}>Friend since {formatDateUS(friend.created_at)}</Text>
        </View>
        <TouchableOpacity onPress={onEdit} style={s.editBtn} accessibilityRole="button" accessibilityLabel={`Edit ${name}`}>
          <Ionicons name="pencil-outline" size={18} color={DS.blue600} />
          <Text style={s.editTxt}>Edit</Text>
        </TouchableOpacity>
        {onClose ? <CloseButton onPress={onClose} label={`Close ${name}`} /> : null}
      </View>

      <View style={s.tiles}>
        {[['Plays', plays.length], ['Wins', wins], ['Has now', out.length]].map(([label, n]) => (
          <View key={label} style={s.tile} accessible={true} accessibilityLabel={`${label}: ${n}`}>
            <Text style={s.tileNum}>{n}</Text>
            <Text style={s.tileLbl}>{label}</Text>
          </View>
        ))}
      </View>

      <View style={s.card}>
        <Text style={s.section}>Borrowed</Text>
        {loans.length === 0 ? <Text style={s.empty}>Hasn't borrowed anything yet.</Text> : loans.slice(0, 20).map(l => {
          const overdue = !l.returned_at && !!l.due_date && l.due_date < today;
          return (
            <TouchableOpacity key={l.id} style={s.row} onPress={() => onOpenGame(l.game_id)} accessibilityRole="button"
              accessibilityLabel={`${l.game_name}, ${l.returned_at ? `returned ${formatDateUS(l.returned_at)}` : overdue ? 'overdue' : 'still out'}`}>
              <Text style={s.rowName} numberOfLines={1}>{l.game_name}</Text>
              <Text style={[s.rowNote, !l.returned_at && { color: overdue ? DS.dangerSolid : DS.blue600 }]}>
                {l.returned_at ? `Returned ${formatDateUS(l.returned_at)}` : overdue ? 'Overdue' : `Out since ${formatDateUS(l.checked_out_at)}`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={s.card}>
        <Text style={s.section}>Plays</Text>
        {plays.length === 0 ? <Text style={s.empty}>No plays with {friend.first_name} yet.</Text> : plays.slice(0, 30).map(p => (
          <TouchableOpacity key={p.id} style={s.row} onPress={() => onOpenGame(p.game_id)} accessibilityRole="button"
            accessibilityLabel={`${p.game_name}, ${formatDateUS(p.played_at)}${p.winner ? `, winner ${p.winner}` : ''}`}>
            <Text style={s.rowName} numberOfLines={1}>{p.game_name}</Text>
            <Text style={s.rowNote}>{formatDateUS(p.played_at)}{p.winner ? `  ·  🏆 ${p.winner}` : ''}</Text>
          </TouchableOpacity>
        ))}
        {plays.length > 30 ? <Text style={s.empty}>and {plays.length - 30} earlier</Text> : null}
      </View>
    </ScrollView>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  scroll:   { padding: 16, gap: 12 },
  head:     { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: DS.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: DS.line200 },
  avatar:   { width: 52, height: 52, borderRadius: 26, backgroundColor: DS.navy900, alignItems: 'center', justifyContent: 'center' },
  avatarTxt:{ color: '#fff', fontWeight: '700', fontSize: 17 },
  name:     { fontSize: 18, fontWeight: '700', color: DS.ink900 },
  sub:      { fontSize: 12, color: DS.ink500, marginTop: 2 },
  editBtn:  { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 8 },
  editTxt:  { color: DS.blue600, fontWeight: '600' },
  tiles:    { flexDirection: 'row', gap: 8 },
  tile:     { flex: 1, backgroundColor: DS.surface, borderRadius: 12, borderWidth: 1, borderColor: DS.line200, paddingVertical: 12, alignItems: 'center' },
  tileNum:  { fontSize: 22, fontWeight: '800', color: DS.ink900 },
  tileLbl:  { fontSize: 11, fontWeight: '700', color: DS.ink600, textTransform: 'uppercase', letterSpacing: 0.4 },
  card:     { backgroundColor: DS.surface, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: DS.line200 },
  section:  { fontSize: 15, fontWeight: '700', color: DS.navy900, marginBottom: 6 },
  empty:    { fontSize: 14, color: DS.ink500, paddingVertical: 4 },
  row:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: DS.line100 },
  rowName:  { flex: 1, fontSize: 15, color: DS.ink900 },
  rowNote:  { fontSize: 13, color: DS.ink600, fontWeight: '600' },
});
