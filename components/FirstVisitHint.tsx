import { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Pressable } from 'react-native';
import AppModal from './Sheet';
import { useTheme, type Palette } from '../lib/theme';
import { loadSettings, saveSettings } from '../lib/settings';

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24 };
const R  = { md: 10, lg: 14 };

/**
 * A one-time explainer shown the first time a section becomes active, then
 * never again — tracked by `id` in settings.seen_hints. Pass `active` as the
 * screen's own isActive/focus flag so it only checks/shows once the user
 * actually views this section, not just on mount (screens in the tab pager
 * all mount together).
 */
export default function FirstVisitHint({ id, title, body, active }: {
  id: string; title: string; body: string; active: boolean;
}) {
  const DS = useTheme();
  const s = useMemo(() => makeStyles(DS), [DS]);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    loadSettings().then(settings => {
      if (!cancelled && !settings.seen_hints.includes(id)) setVisible(true);
    });
    return () => { cancelled = true; };
  }, [active, id]);

  const dismiss = () => {
    setVisible(false);
    loadSettings().then(settings => {
      if (!settings.seen_hints.includes(id)) {
        saveSettings({ ...settings, seen_hints: [...settings.seen_hints, id] });
      }
    });
  };

  return (
    <AppModal visible={visible} transparent animationType="fade" onRequestClose={dismiss} accessibilityViewIsModal={true}>
      <Pressable style={s.overlay} onPress={dismiss} />
      <View style={s.wrap} pointerEvents="box-none">
        <View style={s.card}>
          <Text style={s.title}>{title}</Text>
          <Text style={s.body}>{body}</Text>
          <TouchableOpacity style={s.btn} onPress={dismiss} accessibilityRole="button" accessibilityLabel="Got it">
            <Text style={s.btnTxt}>Got it</Text>
          </TouchableOpacity>
        </View>
      </View>
    </AppModal>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(11,26,42,0.45)' },
  wrap:    { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: SP.xl },
  card:    { backgroundColor: DS.surface, borderRadius: R.lg, padding: SP.xl, width: '100%', maxWidth: 360 },
  title:   { fontSize: 17, fontWeight: '700', color: DS.ink900, marginBottom: SP.sm },
  body:    { fontSize: 14, color: DS.ink600, lineHeight: 20, marginBottom: SP.lg },
  btn:     { backgroundColor: DS.blue600, borderRadius: R.md, paddingVertical: SP.sm + 2, alignItems: 'center' },
  btnTxt:  { color: '#fff', fontWeight: '700', fontSize: 15 },
});
