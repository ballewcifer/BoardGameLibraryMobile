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
import { STATUS_FLAGS, STATUS_LABELS, type BggStatus } from '../lib/bgg';

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

interface Props {
  value: BggStatus;
  onChange: (v: BggStatus) => void;
}

export default function StatusPicker({ value, onChange }: Props) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.scroll}>
      {STATUS_FLAGS.map(flag => (
        <TouchableOpacity
          key={flag}
          style={[s.chip, value === flag && s.chipActive]}
          onPress={() => onChange(flag)}
          accessibilityRole="button"
          accessibilityLabel={STATUS_LABELS[flag]}
          accessibilityState={{ selected: value === flag }}
        >
          <Text style={[s.chipTxt, value === flag && s.chipTxtActive]}>{STATUS_LABELS[flag]}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  scroll:         { gap: SP.xs, alignItems: 'center', paddingVertical: SP.xs },
  chip:           { paddingHorizontal: SP.sm + 2, paddingVertical: SP.xs, borderRadius: R.pill, backgroundColor: DS.line100 },
  chipActive:     { backgroundColor: DS.blue050, borderWidth: 1, borderColor: '#B9D3F2' },
  chipTxt:        { fontSize: 12, fontWeight: '600', color: DS.ink600 },
  chipTxtActive:  { color: DS.blue700 },
});
