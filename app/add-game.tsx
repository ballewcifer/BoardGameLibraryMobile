import { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, SectionList, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, Platform, ScrollView, KeyboardAvoidingView, Keyboard } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { searchGames, fetchGameDetails, deriveCooperative, groupSearchResults, type BggStatus } from '../lib/bgg';
import SearchSectionHeader from '../components/SearchSectionHeader';
import { queryVariants } from '../lib/upc';
import * as db from '../lib/db';
import StatusPicker from '../components/StatusPicker';
import type { SearchResult, GameDetails } from '../lib/bgg';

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

export default function AddGame() {
  const { q, b } = useLocalSearchParams<{ q?: string; b?: string }>();
  const [query, setQuery] = useState(q ?? '');
  const [searched, setSearched] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [details, setDetails]   = useState<GameDetails | null>(null);
  const [status, setStatus]     = useState<BggStatus | null>(null);
  const [saving, setSaving]     = useState(false);

  // The barcode-scan search retries several variants and can take a while
  // (each BGG "still processing" response is a 3s retry). If the user edits
  // the box and searches again before it finishes, the slow scan search was
  // resolving later and stomping the newer, correct results with its own
  // stale (often empty) ones. Only the most recently *started* call is
  // allowed to write its results.
  const searchSeqRef = useRef(0);
  const runSearch = async (variants: string[]) => {
    variants = variants.map(v => v.trim()).filter(Boolean);
    if (!variants.length) return;
    const mySeq = ++searchSeqRef.current;
    Keyboard.dismiss();
    setLoading(true);
    setResults([]);
    setSearched(null);
    try {
      let found: SearchResult[] = [];
      let used = variants[0];
      for (const v of variants) {
        found = await searchGames(v);
        used = v;
        if (found.length) break;
      }
      if (searchSeqRef.current !== mySeq) return found; // superseded by a newer search
      setQuery(used);
      setSearched(used);
      setResults(found.slice(0, 30));
      return found;
    } catch (e: any) {
      if (searchSeqRef.current === mySeq) Alert.alert('Search failed', e.message);
    } finally {
      if (searchSeqRef.current === mySeq) setLoading(false);
    }
  };

  const search = () => runSearch([query]);

  // Arriving from barcode scan (?q=<guessed name>) — search with the
  // retailer title cleaned up, and jump straight to confirm on a single match.
  useEffect(() => {
    if (!q) return;
    runSearch(queryVariants(q, b)).then(found => {
      if (found && found.length === 1) selectResult(found[0]);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  // Select a result → fetch its full details for the confirm step.
  const selectResult = async (item: SearchResult) => {
    setSelected(item);
    setDetails(null);
    setStatus(null);
    try {
      const d = await fetchGameDetails(item.bgg_id);
      if (!d) { Alert.alert('Not found'); setSelected(null); return; }
      setDetails(d);
    } catch (e: any) {
      Alert.alert('Error', e.message);
      setSelected(null);
    }
  };

  const confirmAdd = () => {
    if (!details) return;
    setSaving(true);
    try {
      db.upsertGame({
        bgg_id: details.bgg_id, name: details.name, year: details.year,
        image_url: details.image_url, thumbnail_url: details.thumbnail_url,
        min_players: details.min_players, max_players: details.max_players,
        min_playtime: details.min_playtime, max_playtime: details.max_playtime,
        playing_time: details.playing_time, min_age: details.min_age,
        weight: details.weight, avg_rating: details.avg_rating,
        description: details.description,
        categories: details.categories.join(', '),
        mechanics: details.mechanics.join(', '),
        designers: details.designers.join(', '),
        publishers: details.publishers.join(', '),
        is_cooperative: deriveCooperative(details.mechanics),
        base_game_id: details.base_game_id, base_game_name: details.base_game_name,
        is_expansion: details.is_expansion ? 1 : 0,
        own: db.ownFlagFor(details.bgg_id, status),
        bgg_status: status,
      });
      Alert.alert('Added!', `"${details.name}" added to your library.`, [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally { setSaving(false); }
  };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.back} accessibilityRole="button" accessibilityLabel="Back" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={s.title}>Add from BGG</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      {!selected ? (
        <>
          <View style={s.searchRow}>
            <TextInput
              style={s.input}
              value={query}
              onChangeText={setQuery}
              placeholder="Search BoardGameGeek…"
              placeholderTextColor={DS.ink500}
              returnKeyType="search"
              onSubmitEditing={search}
              autoFocus
            />
            <TouchableOpacity style={s.searchBtn} onPress={search} accessibilityRole="button" accessibilityLabel="Search">
              <Ionicons name="search" size={20} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity style={s.searchBtn} onPress={() => router.push('/scan-barcode')} accessibilityRole="button" accessibilityLabel="Scan a barcode (beta)">
              <Ionicons name="barcode-outline" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
          <Text style={s.hint}>Search BoardGameGeek to add a game with its full details filled in automatically.</Text>
          {loading && <ActivityIndicator style={{ marginTop: SP.xxxl }} color={DS.blue600} size="large" />}
          <SectionList
            sections={groupSearchResults(results)}
            stickySectionHeadersEnabled={false}
            renderSectionHeader={({ section }) => <SearchSectionHeader title={section.title} count={section.data.length} />}
            keyboardShouldPersistTaps="handled"
            keyExtractor={r => String(r.bgg_id)}
            renderItem={({ item }) => (
              <TouchableOpacity style={s.result} onPress={() => selectResult(item)} accessibilityRole="button" accessibilityLabel={`${item.name}${item.year ? `, ${item.year}` : ''}`}>
                <View style={{ flex: 1 }}>
                  <Text style={s.resultName}>{item.name}</Text>
                  {item.year ? <Text style={s.resultYear}>{item.year}</Text> : null}
                </View>
                <View style={s.addPill}>
                  <Text style={s.addPillTxt}>Add</Text>
                </View>
              </TouchableOpacity>
            )}
            contentContainerStyle={{ padding: SP.md }}
            ItemSeparatorComponent={() => <View style={s.sep} />}
            ListEmptyComponent={!loading ? (
              <Text style={s.empty}>
                {searched ? `No BGG matches for "${searched}". Try fewer words or just the game's title.` : 'Search BGG to add a game to your library.'}
              </Text>
            ) : undefined}
          />
        </>
      ) : (
        /* Confirm step */
        <ScrollView contentContainerStyle={{ padding: SP.lg }}>
          <TouchableOpacity style={s.backRow} onPress={() => { setSelected(null); setDetails(null); }} accessibilityRole="button" accessibilityLabel="Back to results">
            <Ionicons name="arrow-back" size={16} color={DS.blue600} />
            <Text style={s.backTxt}>Back to results</Text>
          </TouchableOpacity>
          {!details
            ? <ActivityIndicator style={{ marginTop: SP.xxxl }} color={DS.blue600} size="large" />
            : (
              <View>
                <Text style={s.confirmName}>{details.name}</Text>
                <Text style={s.confirmMeta}>
                  {[details.year,
                    details.min_players && details.max_players ? `${details.min_players}–${details.max_players} players` : null,
                    details.playing_time ? `${details.playing_time} min` : null,
                    details.weight ? `Complexity ${details.weight.toFixed(1)}/5` : null,
                  ].filter(Boolean).join(' · ')}
                </Text>
                {details.designers?.length ? <Text style={s.confirmMeta}>By {details.designers.join(', ')}</Text> : null}
                {details.description
                  ? <Text style={s.confirmDesc} numberOfLines={4}>{details.description}</Text>
                  : null}
                <Text style={[s.label, { marginTop: SP.md }]}>Status (optional)</Text>
                <StatusPicker value={status} onChange={setStatus} />
                <TouchableOpacity style={[s.sheetBtn, { marginTop: SP.lg }]} onPress={confirmAdd} disabled={saving} accessibilityRole="button" accessibilityLabel="Add to Library" accessibilityState={{ disabled: saving }}>
                  {saving
                    ? <ActivityIndicator color="#fff" />
                    : <Text style={s.sheetBtnTxt}>Add to Library</Text>}
                </TouchableOpacity>
              </View>
            )}
        </ScrollView>
      )}
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DS.bg,
  },
  header: {
    backgroundColor: DS.navy900,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SP.lg,
    paddingBottom: SP.md,
    paddingTop: Platform.OS === 'ios' ? 50 : SP.md,
  },
  back: {
    padding: SP.sm,
    marginRight: SP.sm,
  },
  title: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
  },
  searchRow: {
    flexDirection: 'row',
    gap: SP.sm,
    padding: SP.md,
    paddingBottom: 0,
  },
  input: {
    flex: 1,
    backgroundColor: DS.surface,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: DS.line200,
    paddingVertical: SP.md,
    paddingHorizontal: SP.md,
    fontSize: 15,
    color: DS.ink900,
    shadowColor: 'rgba(16,32,47,0.08)',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 1,
    shadowRadius: 3,
    elevation: 2,
  },
  searchBtn: {
    backgroundColor: DS.blue600,
    borderRadius: R.md,
    paddingHorizontal: SP.lg,
    justifyContent: 'center',
  },
  hint: {
    fontSize: 12,
    color: DS.ink500,
    marginTop: SP.sm,
    marginHorizontal: SP.md,
    fontStyle: 'italic',
  },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DS.surface,
    paddingVertical: SP.md,
    paddingHorizontal: SP.lg,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: DS.line200,
  },
  resultName: {
    fontSize: 15,
    fontWeight: '600',
    color: DS.ink900,
  },
  resultYear: {
    fontSize: 12,
    color: DS.ink600,
    marginTop: SP.xs,
  },
  sep: {
    height: SP.sm,
  },
  addPill: {
    backgroundColor: DS.blue600,
    borderRadius: R.pill,
    paddingVertical: SP.xs + 2,
    paddingHorizontal: SP.lg,
    marginLeft: SP.md,
  },
  addPillTxt: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  empty: {
    textAlign: 'center',
    color: DS.ink500,
    padding: SP.xxxl + SP.sm,
    fontSize: 14,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SP.xs,
    marginBottom: SP.lg,
  },
  backTxt: {
    color: DS.blue600,
    fontWeight: '600',
    fontSize: 14,
  },
  confirmName: {
    fontSize: 20,
    fontWeight: '700',
    color: DS.ink900,
  },
  confirmMeta: {
    fontSize: 13,
    color: DS.ink600,
    marginTop: SP.xs,
  },
  confirmDesc: {
    fontSize: 13,
    color: DS.ink600,
    marginTop: SP.md,
    lineHeight: 19,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: DS.ink600,
    marginBottom: SP.xs,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  sheetBtn: {
    backgroundColor: DS.blue600,
    borderRadius: R.md,
    padding: SP.lg,
    alignItems: 'center',
  },
  sheetBtnTxt: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 15,
  },
});
