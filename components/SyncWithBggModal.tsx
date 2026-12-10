/**
 * SyncWithBggModal — the "Sync with BGG" bottom sheet: username, password
 * (private collections), and an optional "claim this collection as my own"
 * step that adds the owner as a friend and marks them the device owner.
 *
 * Shared between the Games tab's ⋯ menu and the Dashboard's "Add Games" /
 * empty-state flow so both offer exactly the same fields and behavior
 * instead of drifting apart (the Dashboard's own copy used to be a
 * username-only shortcut with no password or claim step).
 */
import { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Pressable,
  ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Alert,
} from 'react-native';
import AppModal, { SheetBody, SheetHandle } from './Sheet';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, type Palette } from '../lib/theme';
import { loadSettings, saveSettings } from '../lib/settings';
import { runBggSync } from '../lib/sync';
import * as db from '../lib/db';

/** After a sync: offer to remove games that are no longer in any synced BGG collection. Nothing is
 * removed unless the user says so; "Keep them" is remembered so the same games aren't asked about again. */
function askAboutLeftGames(games: { bgg_id: number; name: string; plays: number }[], onRemoved: () => void, then: () => void) {
  const n = games.length;
  const shown = games.slice(0, 12).map(g => '• ' + g.name + (g.plays ? ` (${g.plays} play${g.plays === 1 ? '' : 's'})` : ''));
  if (n > 12) shown.push(`…and ${n - 12} more`);
  const withPlays = games.filter(g => g.plays).length;
  const lines = [
    `${n} game${n === 1 ? ' is' : 's are'} in this library but no longer in your BoardGameGeek collection:`,
    '',
    ...shown,
  ];
  if (withPlays) lines.push('', `Removing also deletes the logged plays of ${withPlays === 1 ? 'the game' : 'the games'} with plays.`);
  lines.push('', 'Games you added by hand show here too. Keep them and you won’t be asked again.');
  Alert.alert('Games no longer on BGG', lines.join(String.fromCharCode(10)), [
    {
      text: 'Keep them', style: 'cancel', onPress: async () => {
        const cur = await loadSettings();
        const ids = Array.from(new Set([...(cur.kept_unsynced_ids ?? []), ...games.map(g => g.bgg_id)]));
        await saveSettings({ ...cur, kept_unsynced_ids: ids });
        then();
      },
    },
    {
      text: `Remove ${n}`, style: 'destructive', onPress: () => {
        for (const g of games) db.deleteGame(g.bgg_id);
        onRemoved();
        Alert.alert('Removed', `Removed ${n} game${n === 1 ? '' : 's'} from the library.`);
      },
    },
  ]);
}

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Called after a successful sync so the caller can refresh its own data. */
  onSynced?: (gameCount: number) => void;
}

export default function SyncWithBggModal({ visible, onClose, onSynced }: Props) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const insets = useSafeAreaInsets();

  const [username, setUsername]   = useState('');
  const [password, setPassword]   = useState('');
  const [claimMine, setClaimMine] = useState(false);
  const [claimedUsername, setClaimedUsername] = useState<string | null>(null);
  const [syncing, setSyncing]       = useState(false);
  const [syncMessage, setSyncMessage] = useState('');

  // Reset to the saved settings each time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    setSyncMessage('');
    setClaimMine(false);
    loadSettings().then(s => {
      setUsername(s.bgg_username);
      setPassword(s.bgg_password);
      setClaimedUsername(s.claimed_bgg_username ?? null);
    });
  }, [visible]);

  const doSync = async () => {
    if (!username.trim()) { Alert.alert('Username required', 'Enter your BoardGameGeek username.'); return; }
    setSyncing(true);
    setSyncMessage('Connecting to BGG…');
    try {
      const existing = await loadSettings();
      await saveSettings({ ...existing, bgg_username: username.trim(), bgg_password: password });
      const result = await runBggSync({ onStatus: setSyncMessage, claimMine });
      if (result.claimed) setClaimedUsername(username.trim());
      onSynced?.(result.gameCount);
      onClose();
      const done = () => Alert.alert('Synced!', `Imported ${result.gameCount} games from BoardGameGeek.`);
      if (result.leftBgg.length) askAboutLeftGames(result.leftBgg, () => onSynced?.(result.gameCount), done);
      else done();
    } catch (e: any) {
      Alert.alert('Sync failed', e.message ?? String(e));
    } finally {
      setSyncing(false);
      setSyncMessage('');
    }
  };

  return (
    <AppModal visible={visible} transparent animationType="slide" onRequestClose={onClose} accessibilityViewIsModal={true}>
      <KeyboardAvoidingView style={s.modalRoot} behavior="padding">
        <Pressable style={s.overlay} onPress={onClose} />
        <SheetBody style={[s.sheet, { paddingBottom: Math.max(44, insets.bottom + SP.lg) }]}>
          <SheetHandle />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Text style={s.sheetTitle}>Sync with BGG</Text>
            <Text style={s.hint}>Syncing imports your full BoardGameGeek collection — owned games, wishlist, and for-trade items.</Text>
            <Text style={s.label}>BGG Username</Text>
            <TextInput style={s.input} value={username} onChangeText={setUsername} placeholder="e.g. Ballewcifer" placeholderTextColor={DS.ink500} autoCapitalize="none" autoCorrect={false} accessibilityLabel="BoardGameGeek username" />
            <Text style={s.label}>BGG Password</Text>
            <Text style={s.hint}>Needed only for private collections. Leave blank if your collection is public.</Text>
            <TextInput style={s.input} value={password} onChangeText={setPassword} placeholder="Optional" placeholderTextColor={DS.ink500} secureTextEntry autoCapitalize="none" autoCorrect={false} accessibilityLabel="BoardGameGeek password" />
            {claimedUsername ? (
              <Text style={s.hint}>You've already claimed "{claimedUsername}" as your own collection.</Text>
            ) : (
              <>
                <TouchableOpacity style={s.checkRow} onPress={() => setClaimMine(v => !v)}
                  accessibilityRole="checkbox" accessibilityState={{ checked: claimMine }}
                  accessibilityLabel="Claim this collection as my own">
                  <Ionicons name={claimMine ? 'checkbox' : 'square-outline'} size={20} color={DS.blue600} />
                  <Text style={s.checkTxt}>Claim this collection as my own</Text>
                </TouchableOpacity>
                <Text style={s.hint}>Marks this synced collection as yours, so this device only lets you check games out from it. Doesn't add a friend — that only happens when you add one directly or type a new name while checking out or logging a play.</Text>
              </>
            )}
            <TouchableOpacity style={s.syncBtn} onPress={doSync} disabled={syncing} accessibilityRole="button" accessibilityLabel="Sync now">
              {syncing ? <ActivityIndicator color="#fff" /> : <Text style={s.syncBtnTxt}>Sync Now</Text>}
            </TouchableOpacity>
            {syncing && syncMessage ? <Text style={s.syncStatus}>{syncMessage}</Text> : null}
          </ScrollView>
        </SheetBody>
      </KeyboardAvoidingView>
    </AppModal>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  modalRoot:   { flex: 1 },
  overlay:     { flex: 1, backgroundColor: 'rgba(11,26,42,0.35)' },
  sheet:       { backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: SP.xxl, paddingBottom: 44, maxHeight: '85%' },
  grabHandle:  { width: 40, height: 5, backgroundColor: DS.line200, borderRadius: R.pill, alignSelf: 'center', marginBottom: SP.md },
  sheetTitle:  { fontSize: 17, fontWeight: '700', color: DS.ink900, marginBottom: SP.lg },
  hint:        { fontSize: 12, color: DS.ink500, marginBottom: SP.xs, fontStyle: 'italic' },
  label:       { fontSize: 12, fontWeight: '700', color: DS.ink600, marginBottom: SP.xs, letterSpacing: 0.4, textTransform: 'uppercase' },
  input:       { borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, padding: SP.sm + 2, fontSize: 15, color: DS.ink900, marginBottom: SP.md, backgroundColor: DS.surface },
  checkRow:    { flexDirection: 'row', alignItems: 'center', gap: SP.sm, paddingVertical: SP.xs },
  checkTxt:    { fontSize: 14, color: DS.ink900, flex: 1 },
  syncBtn:     { backgroundColor: DS.blue600, borderRadius: R.md, padding: SP.md + 2, alignItems: 'center', marginTop: SP.sm },
  syncBtnTxt:  { color: '#fff', fontWeight: '700', fontSize: 15 },
  syncStatus:  { fontSize: 12, color: DS.ink500, textAlign: 'center', marginTop: SP.sm },
});
