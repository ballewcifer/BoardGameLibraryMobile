/**
 * StatusPicker — single-select, horizontally-scrollable row of BGG collection
 * status chips (own, fortrade, preordered, …). Used everywhere a game is
 * added (from BGG or manually) so the caller can tag it with the same
 * bgg_status a real BGG sync would have given it. Visual pattern matches
 * games.tsx's compare-mode chips (cmpChip/cmpScroll).
 */
import { useMemo } from 'react';
import { ScrollView, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useTheme, type Palette } from '../lib/theme';
import { STATUS_FLAGS, STATUS_LABELS, STATUS_COLORS, type BggStatus } from '../lib/bgg';

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

interface Props {
  value: BggStatus | null;              // null = no status: just in the library, not Owned/Wishlist/etc.
  onChange: (v: BggStatus | null) => void;
}

export default function StatusPicker({ value, onChange }: Props) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scroll}>
      <TouchableOpacity
        style={[s.chip, { backgroundColor: DS.line100, borderColor: value === null ? DS.ink600 : 'transparent' }]}
        onPress={() => onChange(null)}
        accessibilityRole="button"
        accessibilityLabel="No status"
        accessibilityState={{ selected: value === null }}
      >
        <Text style={[s.chipTxt, { color: DS.ink600 }, value === null && s.chipTxtActive]}>No status</Text>
      </TouchableOpacity>
      {STATUS_FLAGS.map(flag => {
        const c = STATUS_COLORS[flag];
        const active = value === flag;
        return (
          <TouchableOpacity
            key={flag}
            // Every status gets its own color, not just a generic
            // selected/unselected look, so the options are as easy to tell
            // apart here as the read-only badges elsewhere in the app.
            style={[s.chip, { backgroundColor: c.bg, borderColor: active ? c.text : 'transparent' }]}
            onPress={() => onChange(flag)}
            accessibilityRole="button"
            accessibilityLabel={STATUS_LABELS[flag]}
            accessibilityState={{ selected: active }}
          >
            <Text style={[s.chipTxt, { color: c.text }, active && s.chipTxtActive]}>{STATUS_LABELS[flag]}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  scroll:         { gap: SP.xs, alignItems: 'center', paddingVertical: SP.xs },
  chip:           { paddingHorizontal: SP.sm + 2, paddingVertical: SP.xs, borderRadius: R.pill, borderWidth: 2 },
  chipTxt:        { fontSize: 12, fontWeight: '600' },
  chipTxtActive:  { fontWeight: '800' },
});
