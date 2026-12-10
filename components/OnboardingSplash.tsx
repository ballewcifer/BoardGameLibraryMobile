import { useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import AppModal from './Sheet';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, type Palette } from '../lib/theme';

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

const STEPS: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }[] = [
  {
    icon: 'sync-outline',
    title: 'Sync your BoardGameGeek collection',
    body: 'Connect your BGG username to import your whole collection in one go — or add games one at a time if you’d rather not.',
  },
  {
    icon: 'people-outline',
    title: 'Add Friends',
    body: 'Friends are the people you lend games to — family, roommates, or actual friends. Add them so you can check games in and out.',
  },
  {
    icon: 'trophy-outline',
    title: 'Log plays and track history',
    body: 'Record who played, who won, and see stats build up over time on your Dashboard.',
  },
];

export default function OnboardingSplash({ visible, onDismiss }: { visible: boolean; onDismiss: () => void }) {
  const DS = useTheme();
  const s = useMemo(() => makeStyles(DS), [DS]);

  return (
    <AppModal visible={visible} animationType="fade" onRequestClose={onDismiss} accessibilityViewIsModal={true}>
      <View style={s.container}>
        <ScrollView contentContainerStyle={s.scroll}>
          <Text style={s.emoji}>🎲</Text>
          <Text style={s.title}>Board Game Library</Text>
          <Text style={s.subtitle}>Your personal lending library for board games.</Text>

          {STEPS.map(step => (
            <View key={step.title} style={s.step}>
              <View style={s.stepIcon}>
                <Ionicons name={step.icon} size={22} color={DS.surface} />
              </View>
              <View style={s.stepText}>
                <Text style={s.stepTitle}>{step.title}</Text>
                <Text style={s.stepBody}>{step.body}</Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <TouchableOpacity style={s.button} onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Get started">
          <Text style={s.buttonTxt}>Get Started</Text>
        </TouchableOpacity>
      </View>
    </AppModal>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  container: { flex: 1, backgroundColor: DS.navy900, paddingHorizontal: SP.xl, paddingTop: 72, paddingBottom: SP.xl },
  scroll:    { flexGrow: 1 },
  emoji:     { fontSize: 56, textAlign: 'center', marginBottom: SP.sm },
  title:     { fontSize: 26, fontWeight: '800', color: '#fff', textAlign: 'center' },
  subtitle:  { fontSize: 15, color: 'rgba(255,255,255,0.75)', textAlign: 'center', marginTop: SP.xs, marginBottom: SP.xxxl },
  step:      { flexDirection: 'row', alignItems: 'flex-start', marginBottom: SP.xl, gap: SP.md },
  stepIcon:  { width: 44, height: 44, borderRadius: 22, backgroundColor: DS.blue600, alignItems: 'center', justifyContent: 'center' },
  stepText:  { flex: 1, paddingTop: 2 },
  stepTitle: { fontSize: 16, fontWeight: '700', color: '#fff', marginBottom: 4 },
  stepBody:  { fontSize: 14, color: 'rgba(255,255,255,0.75)', lineHeight: 20 },
  button:    { backgroundColor: DS.blue600, borderRadius: R.md, paddingVertical: SP.lg, alignItems: 'center', marginTop: SP.md },
  buttonTxt: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
