/** Compare two collections side by side: what's only in one, what's in both, what's only in the
 * other. On a wide screen (a foldable's inner screen or a tablet) the three lists sit next to each
 * other; on a phone they're three tabs. Opened from the Games tab's collection bar. */
import { useEffect, useMemo, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ScrollView, Image, StyleSheet } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as db from '../lib/db';
import { decodeEntities } from '../lib/bgg';
import type { Game } from '../lib/types';
import { useTheme, type Palette } from '../lib/theme';
import { useSplit } from '../lib/layout';
import ScreenHeader from '../components/ScreenHeader';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Bucket = 'a' | 'both' | 'b';

export default function CompareCollections() {
  const DS = useTheme();
  const s = useMemo(() => makeStyles(DS), [DS]);
  const { split } = useSplit();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ a?: string; b?: string }>();

  const collections = useMemo(() => db.listCollections().filter(c => c.game_count > 0), []);
  const games = useMemo(
    () => db.listGames('', false).map(g => ({ ...g, name: decodeEntities(g.name) ?? g.name })),
    [],
  );
  const gcMap = useMemo(() => db.gameCollectionMap(), []);

  const [a, setA] = useState<number | null>(() => {
    const p = params.a ? parseInt(params.a, 10) : NaN;
    return collections.some(c => c.id === p) ? p : collections[0]?.id ?? null;
  });
  const [b, setB] = useState<number | null>(() => {
    const p = params.b ? parseInt(params.b, 10) : NaN;
    return collections.some(c => c.id === p) && p !== a ? p : collections.find(c => c.id !== a)?.id ?? null;
  });
  const [tab, setTab] = useState<Bucket>('a');

  // Never compare a collection with itself: picking the other side's collection swaps them.
  const pickA = (id: number) => { if (id === b) setB(a); setA(id); };
  const pickB = (id: number) => { if (id === a) setA(b); setB(id); };
  useEffect(() => { setTab('a'); }, [a, b]);

  const buckets = useMemo(() => {
    const out: Record<Bucket, Game[]> = { a: [], both: [], b: [] };
    for (const g of games) {
      const m = gcMap[g.bgg_id] || [];
      const inA = a != null && m.includes(a);
      const inB = b != null && m.includes(b);
      if (inA && inB) out.both.push(g);
      else if (inA) out.a.push(g);
      else if (inB) out.b.push(g);
    }
    return out;
  }, [games, gcMap, a, b]);

  const nameOf = (id: number | null) => collections.find(c => c.id === id)?.name ?? '—';
  const titles: Record<Bucket, string> = {
    a: `Only in ${nameOf(a)}`,
    both: 'In both',
    b: `Only in ${nameOf(b)}`,
  };

  const picker = (label: string, value: number | null, onPick: (id: number) => void) => (
    <View style={s.pickRow}>
      <Text style={s.pickLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
        {collections.map(c => (
          <TouchableOpacity key={c.id} style={[s.chip, value === c.id && s.chipOn]} onPress={() => onPick(c.id)}
            accessibilityRole="button" accessibilityLabel={`${label} ${c.name}`} accessibilityState={{ selected: value === c.id }}>
            <Text style={[s.chipTxt, value === c.id && s.chipTxtOn]}>{c.name} ({c.game_count})</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const list = (bucket: Bucket) => (
    <FlatList
      data={buckets[bucket]}
      keyExtractor={g => String(g.bgg_id)}
      contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
      ListEmptyComponent={<Text style={s.empty}>No games.</Text>}
      renderItem={({ item: g }) => (
        <TouchableOpacity style={s.row} onPress={() => router.push(`/game/${g.bgg_id}`)}
          accessibilityRole="button" accessibilityLabel={g.name}>
          <View style={s.thumb}>
            {g.thumbnail_url
              ? <Image source={{ uri: g.thumbnail_url }} style={{ width: '100%', height: '100%', resizeMode: 'contain' }} accessible={false} />
              : <Text>🎲</Text>}
          </View>
          <Text style={s.rowName} numberOfLines={2}>{g.name}</Text>
        </TouchableOpacity>
      )}
    />
  );

  return (
    <View style={s.root}>
      <View style={{ height: insets.top, backgroundColor: DS.hdr }} />
      <ScreenHeader
        title="Compare collections"
        right={
          <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
        }
      />
      {collections.length < 2 ? (
        <Text style={s.empty}>You need at least two collections with games to compare.</Text>
      ) : (
        <>
          <View style={s.pickers}>
            {picker('Compare', a, pickA)}
            {picker('with', b, pickB)}
          </View>
          {split ? (
            <View style={s.cols}>
              {(['a', 'both', 'b'] as Bucket[]).map(k => (
                <View key={k} style={s.col}>
                  <Text style={s.colTitle} numberOfLines={2} accessibilityRole="header">{titles[k]} · {buckets[k].length}</Text>
                  {list(k)}
                </View>
              ))}
            </View>
          ) : (
            <>
              <View style={s.tabs}>
                {(['a', 'both', 'b'] as Bucket[]).map(k => (
                  <TouchableOpacity key={k} style={[s.tab, tab === k && s.tabOn]} onPress={() => setTab(k)}
                    accessibilityRole="button" accessibilityLabel={`${titles[k]}, ${buckets[k].length} games`} accessibilityState={{ selected: tab === k }}>
                    <Text style={[s.tabTxt, tab === k && s.tabTxtOn]} numberOfLines={2}>{titles[k]}</Text>
                    <Text style={[s.tabCount, tab === k && s.tabTxtOn]}>{buckets[k].length}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flex: 1 }}>{list(tab)}</View>
            </>
          )}
        </>
      )}
    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  root:      { flex: 1, backgroundColor: DS.bg },
  pickers:   { paddingVertical: 8, gap: 4, backgroundColor: DS.surface, borderBottomWidth: 1, borderBottomColor: DS.line200 },
  pickRow:   { flexDirection: 'row', alignItems: 'center' },
  pickLabel: { width: 76, paddingLeft: 12, fontSize: 13, fontWeight: '700', color: DS.ink600 },
  chips:     { gap: 6, paddingRight: 12 },
  chip:      { borderWidth: 1, borderColor: DS.line200, borderRadius: 999, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center', backgroundColor: DS.surface },
  chipOn:    { backgroundColor: DS.blue600, borderColor: DS.blue600 },
  chipTxt:   { fontSize: 13, fontWeight: '600', color: DS.ink900 },
  chipTxtOn: { color: '#fff' },
  cols:      { flex: 1, flexDirection: 'row' },
  col:       { flex: 1, minWidth: 0, borderRightWidth: 1, borderRightColor: DS.line200 },
  colTitle:  { fontSize: 14, fontWeight: '700', color: DS.ink900, padding: 12, backgroundColor: DS.blue050 },
  tabs:      { flexDirection: 'row', padding: 8, gap: 6 },
  tab:       { flex: 1, minHeight: 52, borderRadius: 10, borderWidth: 1, borderColor: DS.line200, backgroundColor: DS.surface, alignItems: 'center', justifyContent: 'center', padding: 4 },
  tabOn:     { backgroundColor: DS.blue600, borderColor: DS.blue600 },
  tabTxt:    { fontSize: 12, fontWeight: '600', color: DS.ink900, textAlign: 'center' },
  tabCount:  { fontSize: 15, fontWeight: '800', color: DS.ink900 },
  tabTxtOn:  { color: '#fff' },
  row:       { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: DS.line100, backgroundColor: DS.surface },
  thumb:     { width: 40, height: 40, borderRadius: 6, backgroundColor: DS.line100, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  rowName:   { flex: 1, fontSize: 14, color: DS.ink900 },
  empty:     { padding: 16, fontSize: 14, color: DS.ink500, fontStyle: 'italic' },
});
