/** Small heading above a group of BGG search results (Main games, Expansions, Promos). */
import { useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme, type Palette } from '../lib/theme';

export default function SearchSectionHeader({ title, count }: { title: string; count: number }) {
  const DS = useTheme();
  const s = useMemo(() => makeStyles(DS), [DS]);
  return (
    <View style={s.wrap} accessible accessibilityRole="header" accessibilityLabel={`${title}, ${count}`}>
      <Text style={s.txt}>{title}</Text>
      <Text style={s.count}>{count}</Text>
    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  wrap:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: DS.blue050, paddingHorizontal: 10, paddingVertical: 6, marginTop: 8, borderRadius: 6 },
  txt:   { fontSize: 12, fontWeight: '800', letterSpacing: 0.5, textTransform: 'uppercase', color: DS.blue700 },
  count: { fontSize: 12, fontWeight: '700', color: DS.blue700 },
});
