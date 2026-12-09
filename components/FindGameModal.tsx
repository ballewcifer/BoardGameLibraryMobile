/** FindGameModal: "what can we play?" Pick how many people, how long and how heavy, and the
 * games you own that fit are listed straight away (tap one to open it, or let the app pick one).
 * Opened from the Dashboard's quick actions. */
import { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Modal, Pressable, FlatList, Image, StyleSheet, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as db from '../lib/db';
import { decodeEntities } from '../lib/bgg';
import type { Game } from '../lib/types';
import { useTheme, type Palette } from '../lib/theme';

const PLAYERS = ['Any', '1', '2', '3', '4', '5', '6', '7', '8+'] as const;
const TIMES: [string, string][] = [['Any', 'Any'], ['30', '≤ 30 min'], ['60', '≤ 1 hr'], ['90', '≤ 1½ hr'], ['120', '≤ 2 hr']];
const WEIGHTS: [string, string][] = [['Any', 'Any'], ['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']];

function fitsPlayers(g: Game, p: string) {
  if (p === 'Any') return true;
  if (p === '8+') return !!(g.max_players && g.max_players >= 8);
  const n = parseInt(p, 10), lo = g.min_players || 1, hi = g.max_players || g.min_players;
  return !!hi && lo <= n && n <= hi;
}
function fitsTime(g: Game, t: string) {
  if (t === 'Any') return true;
  const pt = g.playing_time ?? g.max_playtime ?? g.min_playtime;
  return pt != null && pt <= parseInt(t, 10);
}
function fitsWeight(g: Game, w: string) {
  if (w === 'Any') return true;
  const x = g.weight;
  if (x == null) return false;
  return w === 'light' ? x >= 1 && x <= 2 : w === 'medium' ? x > 2 && x <= 3 : x > 3;
}

export default function FindGameModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const DS = useTheme();
  const s = useMemo(() => makeStyles(DS), [DS]);
  const insets = useSafeAreaInsets();
  const [players, setPlayers] = useState<string>('Any');
  const [time, setTime] = useState('Any');
  const [weight, setWeight] = useState('Any');
  const [inOnly, setInOnly] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);
  const [games, setGames] = useState<Game[]>([]);
  const [outIds, setOutIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!visible) return;
    setGames(db.listGames('').filter(g => g.is_expansion !== 1).map(g => ({ ...g, name: decodeEntities(g.name) ?? g.name })));
    setOutIds(new Set(db.currentlyCheckedOut().map(l => l.bgg_id).filter((x): x is number => x != null)));
    setPicked(null);
  }, [visible]);

  const results = useMemo(
    () => games.filter(g => fitsPlayers(g, players) && fitsTime(g, time) && fitsWeight(g, weight) && !(inOnly && outIds.has(g.bgg_id))),
    [games, players, time, weight, inOnly, outIds],
  );
  useEffect(() => { setPicked(null); }, [players, time, weight, inOnly]);

  const open = (id: number) => { onClose(); router.push(`/game/${id}`); };
  const pickOne = () => {
    if (!results.length) return;
    const others = results.length > 1 ? results.filter(g => g.bgg_id !== picked) : results;
    setPicked(others[Math.floor(Math.random() * others.length)].bgg_id);
  };
  const pickedGame = results.find(g => g.bgg_id === picked) ?? null;

  const chips = (label: string, opts: [string, string][], value: string, set: (v: string) => void) => (
    <>
      <Text style={s.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRow}>
        {opts.map(([v, lab]) => (
          <TouchableOpacity key={v} style={[s.chip, value === v && s.chipOn]} onPress={() => set(v)}
            accessibilityRole="button" accessibilityLabel={`${label}: ${lab}`} accessibilityState={{ selected: value === v }}>
            <Text style={[s.chipTxt, value === v && s.chipTxtOn]}>{lab}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} accessibilityViewIsModal={true}>
      <Pressable style={s.overlay} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={[s.sheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
        <View style={s.grab} />
        <View style={s.titleRow}>
          <Text style={s.title} accessibilityRole="header">Game picker</Text>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color={DS.ink600} />
          </TouchableOpacity>
        </View>
        {chips('Players', PLAYERS.map(p => [p, p]), players, setPlayers)}
        {chips('Time', TIMES, time, setTime)}
        {chips('Complexity', WEIGHTS, weight, setWeight)}
        <TouchableOpacity style={s.toggle} onPress={() => setInOnly(v => !v)}
          accessibilityRole="checkbox" accessibilityState={{ checked: inOnly }} accessibilityLabel="Only games on the shelf (not checked out)">
          <Ionicons name={inOnly ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
          <Text style={s.toggleTxt}>Only games on the shelf (not checked out)</Text>
        </TouchableOpacity>

        <View style={s.resultHead}>
          <Text style={s.count} accessibilityLiveRegion="polite">{results.length} game{results.length !== 1 ? 's' : ''} fit</Text>
          <TouchableOpacity style={[s.pickBtn, !results.length && { opacity: 0.4 }]} disabled={!results.length} onPress={pickOne}
            accessibilityRole="button" accessibilityLabel="Pick one for me">
            <Ionicons name="shuffle" size={16} color="#fff" />
            <Text style={s.pickTxt}>Pick one for me</Text>
          </TouchableOpacity>
        </View>
        {pickedGame ? (
          <TouchableOpacity style={s.pickedCard} onPress={() => open(pickedGame.bgg_id)} accessibilityRole="button" accessibilityLabel={`Picked: ${pickedGame.name}. Open it`}>
            <Ionicons name="sparkles" size={18} color={DS.blue700} />
            <Text style={s.pickedName} numberOfLines={1}>{pickedGame.name}</Text>
            <Ionicons name="chevron-forward" size={18} color={DS.blue700} />
          </TouchableOpacity>
        ) : null}
        <FlatList
          data={results}
          keyExtractor={g => String(g.bgg_id)}
          style={s.list}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={s.empty}>No games fit. Try fewer limits.</Text>}
          renderItem={({ item: g }) => (
            <TouchableOpacity style={s.row} onPress={() => open(g.bgg_id)} accessibilityRole="button" accessibilityLabel={g.name}>
              <View style={s.thumb}>
                {g.thumbnail_url
                  ? <Image source={{ uri: g.thumbnail_url }} style={{ width: '100%', height: '100%', resizeMode: 'contain' }} accessible={false} />
                  : <Text>🎲</Text>}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.rowName} numberOfLines={1}>{g.name}</Text>
                <Text style={s.rowMeta} numberOfLines={1}>
                  {[g.min_players && g.max_players ? `${g.min_players}–${g.max_players}p` : null, g.playing_time ? `${g.playing_time} min` : null, g.weight ? `weight ${g.weight.toFixed(1)}` : null].filter(Boolean).join(' · ')}
                </Text>
              </View>
              {outIds.has(g.bgg_id) ? <Text style={s.out}>Out</Text> : null}
            </TouchableOpacity>
          )}
        />
      </View>
    </Modal>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(11,26,42,0.35)' },
  sheet:      { maxHeight: '88%', backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 16, paddingTop: 8 },
  grab:       { width: 40, height: 5, backgroundColor: DS.line200, borderRadius: 999, alignSelf: 'center', marginBottom: 10 },
  titleRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title:      { fontSize: 18, fontWeight: '800', color: DS.ink900 },
  label:      { fontSize: 12, fontWeight: '700', color: DS.ink600, textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 12, marginBottom: 6 },
  chipRow:    { gap: 6 },
  chip:       { minWidth: 40, minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: DS.line200, alignItems: 'center', justifyContent: 'center', backgroundColor: DS.surface },
  chipOn:     { backgroundColor: DS.blue600, borderColor: DS.blue600 },
  chipTxt:    { fontSize: 14, fontWeight: '600', color: DS.ink900 },
  chipTxtOn:  { color: '#fff' },
  toggle:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, minHeight: 36 },
  toggleTxt:  { fontSize: 14, color: DS.ink900 },
  resultHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, marginBottom: 6 },
  count:      { fontSize: 15, fontWeight: '700', color: DS.ink900 },
  pickBtn:    { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: DS.blue600, borderRadius: 999, paddingHorizontal: 14, minHeight: 36 },
  pickTxt:    { color: '#fff', fontWeight: '700', fontSize: 14 },
  pickedCard: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: DS.blue050, borderRadius: 10, padding: 12, marginBottom: 6 },
  pickedName: { flex: 1, fontSize: 16, fontWeight: '800', color: DS.blue700 },
  list:       { flexGrow: 0, flexShrink: 1, borderTopWidth: 1, borderTopColor: DS.line100 },
  row:        { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: DS.line100 },
  thumb:      { width: 40, height: 40, borderRadius: 6, backgroundColor: DS.line100, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  rowName:    { fontSize: 15, fontWeight: '600', color: DS.ink900 },
  rowMeta:    { fontSize: 12, color: DS.ink500, marginTop: 2 },
  out:        { fontSize: 12, fontWeight: '700', color: DS.warnText, backgroundColor: DS.warnBg, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  empty:      { padding: 16, fontSize: 14, color: DS.ink500, fontStyle: 'italic', textAlign: 'center' },
});
