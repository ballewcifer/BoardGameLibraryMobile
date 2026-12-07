import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, Platform, KeyboardAvoidingView } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as db from '../lib/db';
import StatusPicker from '../components/StatusPicker';
import type { BggStatus } from '../lib/bgg';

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

// Parse a TextInput's numeric string, tolerating blank/invalid input as "unset".
const toInt   = (v: string): number | undefined => { const n = parseInt(v, 10); return Number.isNaN(n) ? undefined : n; };
const toFloat = (v: string): number | undefined => { const n = parseFloat(v); return Number.isNaN(n) ? undefined : n; };
// Comma-separated free text → trimmed, re-joined with ", " — matches how
// BGG-sourced games store categories/mechanics/designers/publishers.
const normList = (v: string): string | undefined => {
  const joined = v.split(',').map(t => t.trim()).filter(Boolean).join(', ');
  return joined || undefined;
};

export default function AddGameManual() {
  const [name, setName]                 = useState('');
  const [year, setYear]                 = useState('');
  const [minPlayers, setMinPlayers]     = useState('');
  const [maxPlayers, setMaxPlayers]     = useState('');
  const [minPlaytime, setMinPlaytime]   = useState('');
  const [maxPlaytime, setMaxPlaytime]   = useState('');
  const [playingTime, setPlayingTime]   = useState('');
  const [minAge, setMinAge]             = useState('');
  const [weight, setWeight]             = useState('');
  const [description, setDescription]   = useState('');
  const [categories, setCategories]     = useState('');
  const [mechanics, setMechanics]       = useState('');
  const [designers, setDesigners]       = useState('');
  const [publishers, setPublishers]     = useState('');
  const [bestPlayers, setBestPlayers]   = useState('');
  const [coop, setCoop]                 = useState<'unset' | 'coop' | 'competitive'>('unset');
  const [isExpansion, setIsExpansion]   = useState(false);
  const [status, setStatus]             = useState<BggStatus | null>(null);
  const [saving, setSaving]             = useState(false);

  const save = () => {
    const trimmedName = name.trim();
    if (!trimmedName) { Alert.alert('Name required', 'Enter a name for the game.'); return; }
    setSaving(true);
    try {
      db.upsertGame({
        // Real BGG ids are always positive — a negative synthetic id marks
        // this as a manually-added game with no BGG match.
        bgg_id: -Date.now(),
        name: trimmedName,
        year: toInt(year),
        min_players: toInt(minPlayers),
        max_players: toInt(maxPlayers),
        min_playtime: toInt(minPlaytime),
        max_playtime: toInt(maxPlaytime),
        playing_time: toInt(playingTime),
        min_age: toInt(minAge),
        weight: toFloat(weight),
        description: description.trim() || undefined,
        categories: normList(categories),
        mechanics: normList(mechanics),
        designers: normList(designers),
        publishers: normList(publishers),
        best_players: bestPlayers.trim() || undefined,
        is_cooperative: coop === 'coop' ? 1 : coop === 'competitive' ? 0 : null,
        is_expansion: isExpansion ? 1 : 0,
        own: status === 'own' ? 1 : 0,
        bgg_status: status,
      });
      Alert.alert('Added!', `"${trimmedName}" added to your library.`, [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch (e: any) {
      Alert.alert('Error', e.message ?? String(e));
    } finally { setSaving(false); }
  };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.back} accessibilityRole="button" accessibilityLabel="Back" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={s.title}>Add Game Manually</Text>
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={{ padding: SP.lg }} keyboardShouldPersistTaps="handled">
          <Text style={s.hint}>Enter a game's details yourself — useful for games not on BoardGameGeek.</Text>

          <Text style={s.label}>Name</Text>
          <TextInput style={s.input} value={name} onChangeText={setName} placeholder="e.g. Catan" placeholderTextColor={DS.ink500} autoFocus />

          <Text style={s.label}>Year</Text>
          <TextInput style={s.input} value={year} onChangeText={setYear} placeholder="Optional" placeholderTextColor={DS.ink500} keyboardType="number-pad" />

          <Text style={s.label}>Players</Text>
          <View style={s.row}>
            <TextInput style={[s.input, s.rowInput]} value={minPlayers} onChangeText={setMinPlayers} placeholder="Min" placeholderTextColor={DS.ink500} keyboardType="number-pad" accessibilityLabel="Minimum players" />
            <TextInput style={[s.input, s.rowInput]} value={maxPlayers} onChangeText={setMaxPlayers} placeholder="Max" placeholderTextColor={DS.ink500} keyboardType="number-pad" accessibilityLabel="Maximum players" />
          </View>

          <Text style={s.label}>Play Time (minutes)</Text>
          <View style={s.row}>
            <TextInput style={[s.input, s.rowInput]} value={minPlaytime} onChangeText={setMinPlaytime} placeholder="Min" placeholderTextColor={DS.ink500} keyboardType="number-pad" accessibilityLabel="Minimum play time" />
            <TextInput style={[s.input, s.rowInput]} value={maxPlaytime} onChangeText={setMaxPlaytime} placeholder="Max" placeholderTextColor={DS.ink500} keyboardType="number-pad" accessibilityLabel="Maximum play time" />
            <TextInput style={[s.input, s.rowInput]} value={playingTime} onChangeText={setPlayingTime} placeholder="Typical" placeholderTextColor={DS.ink500} keyboardType="number-pad" accessibilityLabel="Typical play time" />
          </View>

          <Text style={s.label}>Min Age</Text>
          <TextInput style={s.input} value={minAge} onChangeText={setMinAge} placeholder="Optional" placeholderTextColor={DS.ink500} keyboardType="number-pad" />

          <Text style={s.label}>Complexity (1–5)</Text>
          <TextInput style={s.input} value={weight} onChangeText={setWeight} placeholder="Optional" placeholderTextColor={DS.ink500} keyboardType="decimal-pad" />

          <Text style={s.label}>Best Players</Text>
          <TextInput style={s.input} value={bestPlayers} onChangeText={setBestPlayers} placeholder="e.g. 3-4" placeholderTextColor={DS.ink500} />

          <Text style={s.label}>Description</Text>
          <TextInput style={[s.input, s.multiline]} value={description} onChangeText={setDescription} placeholder="Optional" placeholderTextColor={DS.ink500} multiline numberOfLines={4} textAlignVertical="top" />

          <Text style={s.label}>Categories</Text>
          <TextInput style={s.input} value={categories} onChangeText={setCategories} placeholder="Comma-separated, optional" placeholderTextColor={DS.ink500} />

          <Text style={s.label}>Mechanics</Text>
          <TextInput style={s.input} value={mechanics} onChangeText={setMechanics} placeholder="Comma-separated, optional" placeholderTextColor={DS.ink500} />

          <Text style={s.label}>Designers</Text>
          <TextInput style={s.input} value={designers} onChangeText={setDesigners} placeholder="Comma-separated, optional" placeholderTextColor={DS.ink500} />

          <Text style={s.label}>Publishers</Text>
          <TextInput style={s.input} value={publishers} onChangeText={setPublishers} placeholder="Comma-separated, optional" placeholderTextColor={DS.ink500} />

          <Text style={s.label}>Cooperative?</Text>
          <View style={s.chipRow}>
            {([['unset', 'Unset'], ['coop', 'Cooperative'], ['competitive', 'Competitive']] as const).map(([val, lab]) => (
              <TouchableOpacity key={val} style={[s.chip, coop === val && s.chipActive]} onPress={() => setCoop(val)} accessibilityRole="button" accessibilityLabel={lab} accessibilityState={{ selected: coop === val }}>
                <Text style={[s.chipTxt, coop === val && s.chipTxtActive]}>{lab}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity style={s.checkRow} onPress={() => setIsExpansion(v => !v)} accessibilityRole="checkbox" accessibilityLabel="Is this an expansion?" accessibilityState={{ checked: isExpansion }}>
            <Ionicons name={isExpansion ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
            <Text style={s.checkTxt}>This is an expansion</Text>
          </TouchableOpacity>

          <Text style={s.label}>Status (optional)</Text>
          <StatusPicker value={status} onChange={setStatus} />

          <TouchableOpacity style={[s.sheetBtn, { marginTop: SP.lg }]} onPress={save} disabled={saving} accessibilityRole="button" accessibilityLabel={saving ? 'Saving' : 'Add to Library'} accessibilityState={{ disabled: saving }}>
            <Text style={s.sheetBtnTxt}>{saving ? 'Saving…' : 'Add to Library'}</Text>
          </TouchableOpacity>
        </ScrollView>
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
  hint: {
    fontSize: 12,
    color: DS.ink500,
    marginBottom: SP.lg,
    fontStyle: 'italic',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: DS.ink600,
    marginBottom: SP.xs,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  input: {
    backgroundColor: DS.surface,
    borderRadius: R.md,
    borderWidth: 1,
    borderColor: DS.line200,
    paddingVertical: SP.md,
    paddingHorizontal: SP.md,
    fontSize: 15,
    color: DS.ink900,
    marginBottom: SP.md,
  },
  multiline: {
    minHeight: 90,
  },
  row: {
    flexDirection: 'row',
    gap: SP.sm,
  },
  rowInput: {
    flex: 1,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SP.xs,
    marginBottom: SP.md,
  },
  chip: {
    paddingHorizontal: SP.md,
    paddingVertical: SP.xs + 2,
    borderRadius: R.pill,
    backgroundColor: DS.surface,
    borderWidth: 1,
    borderColor: DS.line200,
  },
  chipActive: {
    backgroundColor: DS.blue050,
    borderColor: '#B9D3F2',
  },
  chipTxt: {
    fontSize: 13,
    fontWeight: '600',
    color: DS.ink600,
  },
  chipTxtActive: {
    color: DS.blue700,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SP.sm,
    paddingVertical: SP.sm,
    marginBottom: SP.md,
  },
  checkTxt: {
    fontSize: 14,
    color: DS.ink900,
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
