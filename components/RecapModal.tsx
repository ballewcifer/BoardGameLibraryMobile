/** RecapModal: pick a month or year, preview the recap card, and share it as a picture. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Modal, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import type { Game, Play } from '../lib/types';
import { useTheme, type Palette } from '../lib/theme';
import {
  buildRecap, defaultRecapPeriod, periodTitle, shiftPeriod, type RecapPeriod,
} from '../lib/recapStats';
import RecapCard from './RecapCard';

interface Props { visible: boolean; onClose: () => void; plays: Play[]; games: Game[]; }

export default function RecapModal({ visible, onClose, plays, games }: Props) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const shotRef = useRef<View>(null);
  const [period, setPeriod] = useState<RecapPeriod>(() => defaultRecapPeriod(plays));
  const [ready, setReady]   = useState(false);
  const [busy, setBusy]     = useState(false);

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

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} accessibilityViewIsModal={true}>
      <View style={s.root}>
        <View style={s.top}>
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

        <ScrollView contentContainerStyle={s.previewWrap}>
          <View ref={shotRef} collapsable={false} style={s.shot}>
            <RecapCard key={key} recap={recap} onImagesSettled={onSettled} />
          </View>
        </ScrollView>

        <View style={s.bottom}>
          <TouchableOpacity style={[s.shareBtn, (!ready || busy || recap.plays === 0) && { opacity: 0.5 }]} onPress={share}
            disabled={!ready || busy || recap.plays === 0} accessibilityRole="button"
            accessibilityLabel={recap.plays === 0 ? 'Share, unavailable: no plays in this period' : ready ? 'Share this recap as a picture' : 'Loading cover art'}>
            {busy || !ready
              ? <ActivityIndicator color="#fff" />
              : <Ionicons name="share-outline" size={20} color="#fff" />}
            <Text style={s.shareTxt}>{recap.plays === 0 ? 'No plays in this period' : !ready ? 'Loading covers...' : 'Share'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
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
  previewWrap: { alignItems: 'center', paddingVertical: 12, paddingBottom: 24 },
  shot:        { borderRadius: 14, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  bottom:      { padding: 14, paddingBottom: 24, backgroundColor: DS.surface, borderTopWidth: 1, borderTopColor: DS.line200 },
  shareBtn:    { minHeight: 50, borderRadius: 12, backgroundColor: DS.blue600, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  shareTxt:    { color: '#fff', fontSize: 16, fontWeight: '700' },
});
