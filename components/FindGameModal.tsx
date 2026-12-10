/** Game picker: "what should we play?" Choose how many people, how long, how heavy and whether
 * it's cooperative, then tap Pick: the app suggests one game that fits. Nothing is listed until
 * you pick. Opened from the Dashboard's quick actions. */
import { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Pressable, ScrollView, StyleSheet } from 'react-native';
import AppModal, { SheetBody, SheetHandle } from './Sheet';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as db from '../lib/db';
import { decodeEntities, isExpansionOrPromo } from '../lib/bgg';
import type { Game } from '../lib/types';
import { useTheme, type Palette } from '../lib/theme';

const PLAYERS = ['Any', '1', '2', '3', '4', '5', '6', '7', '8+'] as const;
const TIMES: [string, string][] = [['Any', 'Any'], ['30', '≤ 30 min'], ['60', '≤ 1 hr'], ['90', '≤ 1½ hr'], ['120', '≤ 2 hr']];
const WEIGHTS: [string, string][] = [['Any', 'Any'], ['light', 'Light'], ['medium', 'Medium'], ['heavy', 'Heavy']];
const COOP: [string, string][] = [['Any', 'Any'], ['coop', '🤝 Cooperative'], ['competitive', '⚔️ Competitive']];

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
  const [coop, setCoop] = useState('Any');
  const [inOnly, setInOnly] = useState(true);
  const [unplayed, setUnplayed] = useState(false);
  const [picked, setPicked] = useState<Game | 'none' | null>(null);
  const [games, setGames] = useState<Game[]>([]);
  const [outIds, setOutIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!visible) return;
    setGames(db.listGames('').filter(g => !isExpansionOrPromo(g)).map(g => ({ ...g, name: decodeEntities(g.name) ?? g.name })));
    setOutIds(new Set(db.currentlyCheckedOut().map(l => l.bgg_id).filter((x): x is number => x != null)));
    setPicked(null);
  }, [visible]);

  const results = useMemo(
    () => games.filter(g =>
      fitsPlayers(g, players) && fitsTime(g, time) && fitsWeight(g, weight)
      && !(inOnly && (g.own !== 1 || outIds.has(g.bgg_id)))
      && !(unplayed && !(g.own === 1 && g.is_unplayed))
      && !(coop === 'coop' && g.is_cooperative !== 1)
      && !(coop === 'competitive' && g.is_cooperative !== 0)),
    [games, players, time, weight, coop, inOnly, unplayed, outIds],
  );
  useEffect(() => { setPicked(null); }, [players, time, weight, coop, inOnly, unplayed]);

  const open = (id: number) => { onClose(); router.push(`/game/${id}`); };
  const pickOne = () => {
    if (!results.length) { setPicked('none'); return; }
    const current = picked && picked !== 'none' ? picked.bgg_id : null;
    const others = results.length > 1 ? results.filter(g => g.bgg_id !== current) : results;
    setPicked(others[Math.floor(Math.random() * others.length)]);
  };

  const chips = (label: string, opts: [string, string][], value: string, set: (v: string) => void) => (
    <>
      <Text style={s.label}>{label}</Text>
      <View style={s.chipRow}>
        {opts.map(([v, lab]) => (
          <TouchableOpacity key={v} style={[s.chip, value === v && s.chipOn]} onPress={() => set(v)}
            accessibilityRole="button" accessibilityLabel={`${label}: ${lab}`} accessibilityState={{ selected: value === v }}>
            <Text style={[s.chipTxt, value === v && s.chipTxtOn]}>{lab}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </>
  );

  return (
    <AppModal visible={visible} transparent animationType="slide" onRequestClose={onClose} accessibilityViewIsModal={true}>
      <Pressable style={s.overlay} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <SheetBody style={[s.sheet, { paddingBottom: Math.max(20, insets.bottom + 12) }]}>
        <SheetHandle showClose={false}>
          <View style={s.titleRow}>
            <Text style={s.title} accessibilityRole="header">Game picker</Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={24} color={DS.ink600} />
            </TouchableOpacity>
          </View>
        </SheetHandle>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 16 }}>
          {chips('Players', PLAYERS.map(p => [p, p]), players, setPlayers)}
          {chips('Max play time', TIMES, time, setTime)}
          {chips('Complexity', WEIGHTS, weight, setWeight)}
          {chips('Cooperative / Competitive', COOP, coop, setCoop)}
          <TouchableOpacity style={s.toggle} onPress={() => setInOnly(v => !v)}
            accessibilityRole="checkbox" accessibilityState={{ checked: inOnly }} accessibilityLabel="Only games on the shelf (not checked out)">
            <Ionicons name={inOnly ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
            <Text style={s.toggleTxt}>Only games on the shelf (not checked out)</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.toggle} onPress={() => setUnplayed(v => !v)}
            accessibilityRole="checkbox" accessibilityState={{ checked: unplayed }} accessibilityLabel="Only games I haven't played">
            <Ionicons name={unplayed ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
            <Text style={s.toggleTxt}>Only games I haven't played</Text>
          </TouchableOpacity>

          {picked === 'none' ? (
            <View style={s.resultBox} accessibilityLiveRegion="polite">
              <Text style={s.resultName}>No games match.</Text>
              <Text style={s.resultMeta}>Try loosening the criteria.</Text>
            </View>
          ) : picked ? (
            <View style={s.resultBox} accessibilityLiveRegion="polite">
              <Text style={s.resultName}>{picked.name}</Text>
              <Text style={s.resultMeta}>
                {[picked.year, picked.min_players && picked.max_players ? `${picked.min_players}–${picked.max_players}p` : null,
                  picked.playing_time ? `${picked.playing_time}m` : null, picked.weight ? `Complexity ${picked.weight.toFixed(1)}/5` : null].filter(Boolean).join(' · ')}
              </Text>
              <TouchableOpacity style={s.openBtn} onPress={() => open(picked.bgg_id)} accessibilityRole="button" accessibilityLabel={`Open ${picked.name}`}>
                <Text style={s.openTxt}>Open</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <TouchableOpacity style={s.pickBtn} onPress={pickOne} accessibilityRole="button" accessibilityLabel={picked && picked !== 'none' ? 'Pick again' : 'Pick a game'}>
            <Text style={s.pickTxt}>{picked && picked !== 'none' ? '🎲  Pick again' : '🎲  Pick'}</Text>
          </TouchableOpacity>
        </ScrollView>
      </SheetBody>
    </AppModal>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  overlay:    { flex: 1, backgroundColor: 'rgba(11,26,42,0.35)' },
  sheet:      { maxHeight: '88%', backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, paddingHorizontal: 16, paddingTop: 8 },
  grab:       { width: 40, height: 5, backgroundColor: DS.line200, borderRadius: 999, alignSelf: 'center', marginBottom: 10 },
  titleRow:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title:      { fontSize: 18, fontWeight: '800', color: DS.ink900 },
  label:      { fontSize: 12, fontWeight: '700', color: DS.ink600, textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 12, marginBottom: 6 },
  chipRow:    { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flexShrink: 0 },
  chip:       { minWidth: 40, minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: DS.line200, alignItems: 'center', justifyContent: 'center', backgroundColor: DS.surface },
  chipOn:     { backgroundColor: DS.blue600, borderColor: DS.blue600 },
  chipTxt:    { fontSize: 14, fontWeight: '600', color: DS.ink900 },
  chipTxtOn:  { color: '#fff' },
  toggle:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, minHeight: 36 },
  toggleTxt:  { flex: 1, fontSize: 14, color: DS.ink900 },
  resultBox:  { marginTop: 14, backgroundColor: DS.blue050, borderRadius: 10, padding: 14 },
  resultName: { fontSize: 18, fontWeight: '800', color: DS.blue700 },
  resultMeta: { fontSize: 13, color: DS.ink600, marginTop: 4 },
  openBtn:    { marginTop: 10, alignSelf: 'flex-start', borderWidth: 1, borderColor: DS.blue600, borderRadius: 999, paddingHorizontal: 18, minHeight: 36, alignItems: 'center', justifyContent: 'center' },
  openTxt:    { color: DS.blue700, fontWeight: '700', fontSize: 14 },
  pickBtn:    { marginTop: 14, marginBottom: 4, backgroundColor: DS.blue600, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  pickTxt:    { color: '#fff', fontWeight: '700', fontSize: 16 },
});
