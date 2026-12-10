/** RecapModal: pick a month or year, preview the recap card, and share it as a picture. */
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { View, Text, TouchableOpacity, ScrollView, FlatList, Pressable, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import AppModal from './Sheet';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import type { Game, Play } from '../lib/types';
import { useTheme, type Palette } from '../lib/theme';
import {
  buildRecap, defaultRecapPeriod, periodTitle, shiftPeriod, tileHelp, type RecapPeriod, type TileRow,
} from '../lib/recapStats';
import RecapCard, { RECAP_CARD_WIDTH } from './RecapCard';
import { useSplit } from '../lib/layout';

interface Props { visible: boolean; onClose: () => void; plays: Play[]; games: Game[]; }

export default function RecapModal({ visible, onClose, plays, games }: Props) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const { split } = useSplit();
  const insets = useSafeAreaInsets();   // the modal draws under the system bars, so pad clear of them
  const shotRef = useRef<ComponentRef<typeof View>>(null);
  const [period, setPeriod] = useState<RecapPeriod>(() => defaultRecapPeriod(plays));
  const [ready, setReady]   = useState(false);
  const [busy, setBusy]     = useState(false);
  const [detail, setDetail] = useState<{ title: string; message: string; rows?: TileRow[] } | null>(null);

  useEffect(() => { if (visible) setPeriod(defaultRecapPeriod(plays)); }, [visible]);   // eslint-disable-line react-hooks/exhaustive-deps

  const recap = useMemo(() => buildRecap(plays, games, period), [plays, games, period]);
  const key = periodTitle(period) + period.kind;

  // The card reports when its covers have loaded; the timeout keeps Share usable on a bad connection
  // (a cover that never arrives is simply left out of the picture).
  useEffect(() => {
    setReady(false);
    const t = setTimeout(() => setReady(true), 7000);
    return () => clearTimeout(t);
  }, [key]);
  const onSettled = useCallback(() => setReady(true), []);

  const today = new Date();
  const atLatest = period.kind === 'year'
    ? period.year >= today.getFullYear()
    : period.year * 12 + period.month >= today.getFullYear() * 12 + today.getMonth() + 1;

  const setKind = (kind: 'month' | 'year') => {
    if (kind === period.kind) return;
    setPeriod(kind === 'year'
      ? { kind: 'year', year: period.kind === 'month' ? period.year : today.getFullYear() }
      : defaultRecapPeriod(plays));
  };

  const explain = useCallback((label: string) => setDetail(tileHelp(label, recap)), [recap]);
  useEffect(() => { setDetail(null); }, [key, visible]);

  const share = async () => {
    if (!ready || busy || recap.plays === 0) return;
    setBusy(true);
    try {
      if (!(await Sharing.isAvailableAsync())) { Alert.alert('Sharing is not available on this device'); return; }
      const uri = await captureRef(shotRef, { format: 'png', quality: 1, result: 'tmpfile' });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: `My ${recap.title} board game recap`, UTI: 'public.png' });
    } catch (e: any) {
      Alert.alert('Could not share the recap', e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  };

  /** The explanation of one number: in a sheet over the card on a phone, beside it when wide. */
  const detailBody = (inSheet: boolean) => detail && (
    <View style={inSheet ? undefined : s.flex1}>
      <Text style={s.sheetTitle} accessibilityRole="header">{detail.title}</Text>
      <Text style={s.sheetMsg}>{detail.message}</Text>
      {detail.rows ? (
        <>
          <Text style={s.sheetCount}>
            {detail.rows.length === 0 ? 'None this period.' : `${detail.rows.length} in ${recap.title}`}
          </Text>
          <FlatList
            data={detail.rows}
            keyExtractor={(r, i) => `${i}-${r.name}`}
            style={s.sheetList}
            renderItem={({ item }) => (
              <View style={s.sheetRow} accessible={true} accessibilityLabel={`${item.name}, ${item.note}`}>
                <Text style={s.sheetRowName} numberOfLines={2}>{item.name}</Text>
                <Text style={s.sheetRowNote}>{item.note}</Text>
              </View>
            )}
            ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: DS.line100 }} />}
          />
        </>
      ) : null}
      <TouchableOpacity style={s.sheetClose} onPress={() => setDetail(null)} accessibilityRole="button" accessibilityLabel="Done">
        <Text style={s.sheetCloseTxt}>Done</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <AppModal visible={visible} animationType="slide" onRequestClose={() => (detail ? setDetail(null) : onClose())} accessibilityViewIsModal={true}>
      <View style={s.root}>
        <View style={[s.top, { paddingTop: Math.max(36, insets.top + 8) }]}>
          <TouchableOpacity onPress={onClose} style={s.topBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="Close recap">
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={s.topTitle}>Share a recap</Text>
          <View style={s.topBtn} />
        </View>

        <View style={s.controls}>
          <View style={s.seg}>
            {(['month', 'year'] as const).map(k => (
              <TouchableOpacity key={k} style={[s.segBtn, period.kind === k && s.segOn]} onPress={() => setKind(k)}
                accessibilityRole="button" accessibilityLabel={k === 'month' ? 'By month' : 'By year'} accessibilityState={{ selected: period.kind === k }}>
                <Text style={[s.segTxt, period.kind === k && s.segTxtOn]}>{k === 'month' ? 'Month' : 'Year'}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={s.nav}>
            <TouchableOpacity style={s.navBtn} onPress={() => setPeriod(shiftPeriod(period, -1))} accessibilityRole="button" accessibilityLabel="Previous period">
              <Ionicons name="chevron-back" size={22} color={DS.blue600} />
            </TouchableOpacity>
            <Text style={s.navLabel} accessibilityLiveRegion="polite">{periodTitle(period)}</Text>
            <TouchableOpacity style={[s.navBtn, atLatest && { opacity: 0.3 }]} disabled={atLatest} onPress={() => setPeriod(shiftPeriod(period, 1))}
              accessibilityRole="button" accessibilityLabel="Next period" accessibilityState={{ disabled: atLatest }}>
              <Ionicons name="chevron-forward" size={22} color={DS.blue600} />
            </TouchableOpacity>
          </View>
        </View>

        {/* On a wide screen (a foldable's inner screen or a tablet) the explanation of a tapped
            number sits beside the card instead of sliding up over it. */}
        <View style={split ? s.splitRow : s.flex1}>
          <ScrollView style={split ? s.splitCard : s.flex1} contentContainerStyle={s.previewWrap}>
            <View ref={shotRef} collapsable={false} style={s.shot}>
              <RecapCard key={key} recap={recap} onImagesSettled={onSettled} onTilePress={explain} />
            </View>
            <Text style={s.hint}>Tap a number to see what it means.</Text>
          </ScrollView>
          {split ? (
            <View style={s.sidePane}>
              {detail ? detailBody(false) : (
                <View style={s.sideEmpty}>
                  <Ionicons name="information-circle-outline" size={36} color={DS.ink500} />
                  <Text style={s.sideEmptyTxt}>Tap any number on the card to see what it means and which games or players it counts.</Text>
                </View>
              )}
            </View>
          ) : null}
        </View>

        <View style={[s.bottom, { paddingBottom: Math.max(24, insets.bottom + 12) }]}>
          <TouchableOpacity style={[s.shareBtn, (!ready || busy || recap.plays === 0) && { opacity: 0.5 }]} onPress={share}
            disabled={!ready || busy || recap.plays === 0} accessibilityRole="button"
            accessibilityLabel={recap.plays === 0 ? 'Share, unavailable: no plays in this period' : ready ? 'Share this recap as a picture' : 'Loading cover art'}>
            {busy || !ready
              ? <ActivityIndicator color="#fff" />
              : <Ionicons name="share-outline" size={20} color="#fff" />}
            <Text style={s.shareTxt}>{recap.plays === 0 ? 'No plays in this period' : !ready ? 'Loading covers...' : 'Share'}</Text>
          </TouchableOpacity>
        </View>

        {detail && !split ? (
          <View style={StyleSheet.absoluteFill} accessibilityViewIsModal={true}>
            <Pressable style={s.scrim} onPress={() => setDetail(null)} accessibilityRole="button" accessibilityLabel="Close" />
            <View style={[s.sheet, { paddingBottom: Math.max(28, insets.bottom + 16) }]}>
              {detailBody(true)}
            </View>
          </View>
        ) : null}
      </View>
    </AppModal>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  root:        { flex: 1, backgroundColor: DS.bg },
  top:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: DS.hdr, borderBottomWidth: 4, borderBottomColor: DS.stripe, paddingHorizontal: 12, paddingTop: 36, paddingBottom: 12 },
  topBtn:      { width: 40, alignItems: 'center' },
  topTitle:    { color: '#fff', fontSize: 17, fontWeight: '700' },
  controls:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, gap: 10 },
  seg:         { flexDirection: 'row', borderWidth: 1, borderColor: DS.line200, borderRadius: 999, overflow: 'hidden', backgroundColor: DS.surface },
  segBtn:      { minHeight: 40, paddingHorizontal: 16, justifyContent: 'center' },
  segOn:       { backgroundColor: DS.blue600 },
  segTxt:      { fontSize: 14, fontWeight: '600', color: DS.ink600 },
  segTxtOn:    { color: '#fff' },
  nav:         { flexDirection: 'row', alignItems: 'center' },
  navBtn:      { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navLabel:    { minWidth: 92, textAlign: 'center', fontSize: 16, fontWeight: '700', color: DS.ink900 },
  flex1:       { flex: 1 },
  splitRow:    { flex: 1, flexDirection: 'row' },
  splitCard:   { flexGrow: 0, width: RECAP_CARD_WIDTH + 32 },
  sidePane:    { flex: 1, backgroundColor: DS.surface, borderLeftWidth: 1, borderLeftColor: DS.line200, padding: 20 },
  sideEmpty:   { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 12 },
  sideEmptyTxt:{ fontSize: 15, lineHeight: 21, color: DS.ink500, textAlign: 'center' },
  previewWrap: { alignItems: 'center', paddingVertical: 12, paddingBottom: 24 },
  shot:        { borderRadius: 14, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  hint:        { marginTop: 10, fontSize: 13, color: DS.ink500 },
  scrim:       { flex: 1, backgroundColor: 'rgba(11,26,42,0.45)' },
  sheet:       { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '75%', backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 20, paddingBottom: 28 },
  sheetTitle:  { fontSize: 18, fontWeight: '800', color: DS.ink900, marginBottom: 8 },
  sheetMsg:    { fontSize: 14, lineHeight: 20, color: DS.ink600 },
  sheetCount:  { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase', color: DS.ink600, marginTop: 14, marginBottom: 6 },
  sheetList:   { flexGrow: 0, flexShrink: 1, borderTopWidth: 1, borderTopColor: DS.line100 },
  sheetRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 10 },
  sheetRowName:{ flex: 1, fontSize: 15, color: DS.ink900 },
  sheetRowNote:{ fontSize: 13, color: DS.ink600, fontWeight: '600' },
  sheetClose:  { minHeight: 46, borderRadius: 12, backgroundColor: DS.blue600, alignItems: 'center', justifyContent: 'center', marginTop: 14 },
  sheetCloseTxt:{ color: '#fff', fontSize: 15, fontWeight: '700' },
  bottom:      { padding: 14, paddingBottom: 24, backgroundColor: DS.surface, borderTopWidth: 1, borderTopColor: DS.line200 },
  shareBtn:    { minHeight: 50, borderRadius: 12, backgroundColor: DS.blue600, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  shareTxt:    { color: '#fff', fontSize: 16, fontWeight: '700' },
});
