import { View, Text, StyleSheet } from 'react-native';
import { useMemo, type ReactNode } from 'react';
import { useTheme, type Palette } from '../lib/theme';

const DS = {
  navy900: '#0E2A47',
}

const FONT = {
  title: { fontSize: 17, fontWeight: '700' as const },
}

const SP = { lg: 16 }

export default function ScreenHeader({ title, right }: { title: string; right?: ReactNode }) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  return (
    <View style={s.header}>
      <Text style={s.title}>{title}</Text>
      {right ? <View style={s.right}>{right}</View> : null}
    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  header: { backgroundColor: DS.hdr, borderBottomWidth: 4, borderBottomColor: DS.stripe, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SP.lg, paddingVertical: SP.lg },
  title:  { color: '#fff', ...FONT.title },
  right:  { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
