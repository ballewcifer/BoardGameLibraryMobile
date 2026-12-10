/**
 * FriendFormModal — the one sheet for creating or editing a Friend, so adding
 * one from the Friends tab, checking a game out to someone new, and logging a
 * play with a new player all ask for the same fields the same way.
 *
 * First and last name are always required. The optional BGG username is only
 * offered where `showBggUsername` is set (the Friends tab) — inline creation
 * from Check Out / Log Play keeps it to just the name.
 */
import { useMemo, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Pressable, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Alert,
} from 'react-native';
import AppModal, { SheetBody, SheetHandle } from './Sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, type Palette } from '../lib/theme';
import * as db from '../lib/db';
import type { User } from '../lib/types';

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

interface FormProps {
  /** Called after the friend is saved. */
  onSaved: (user: { id: number; name: string }) => void;
  /** When set, renders a "Back" link (used when the form is shown inline
   * inside another sheet instead of in its own modal). */
  onCancel?: () => void;
  /** When set, the form edits this friend instead of adding a new one. */
  friend?: User | null;
  /** Prefill for add mode (e.g. a name typed into a picker). */
  initialFirst?: string;
  initialLast?: string;
  showBggUsername?: boolean;
}

/**
 * The form itself, with no Modal around it — so the same fields and
 * validation can be shown in FriendFormModal's own sheet, or swapped inline
 * into another sheet (the friend picker) without stacking a third modal.
 */
export function FriendForm({
  onSaved, onCancel, friend, initialFirst = '', initialLast = '', showBggUsername = false,
}: FormProps) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const editing = !!friend;

  const [first, setFirst] = useState(friend?.first_name ?? initialFirst);
  const [last, setLast]   = useState(friend?.last_name ?? initialLast);
  const [bggUser, setBggUser] = useState(friend?.bgg_username ?? '');

  const save = () => {
    const f = first.trim(), l = last.trim();
    if (!f || !l) { Alert.alert('Both names required'); return; }
    const full = `${f} ${l}`.toLowerCase();
    const dupe = db.listUsers().find(
      u => u.id !== friend?.id && `${u.first_name} ${u.last_name}`.trim().toLowerCase() === full);
    if (dupe) { Alert.alert('Already a friend', `${dupe.first_name} ${dupe.last_name} is already in your friends list.`); return; }
    const bgg = showBggUsername ? bggUser.trim() : (friend?.bgg_username ?? '');
    let id: number;
    if (friend) {
      db.updateUser(friend.id, f, l, bgg);
      id = friend.id;
    } else {
      id = db.addUser(f, l, bgg);
    }
    onSaved({ id, name: `${f} ${l}` });
  };

  return (
    <View>
      <Text style={s.sheetTitle}>{editing ? 'Edit Friend' : 'Add Friend'}</Text>
      <Text style={s.hint}>
        {editing
          ? 'Update this friend’s details.'
          : 'Adding friends lets you track plays and loan out games to them.'}
      </Text>
      <Text style={s.label}>First Name</Text>
      <TextInput style={s.input} placeholder="e.g. Jane" placeholderTextColor={DS.ink500} value={first}
        onChangeText={setFirst} autoFocus accessibilityLabel="First name" />
      <Text style={s.label}>Last Name</Text>
      <TextInput style={s.input} placeholder="e.g. Smith" placeholderTextColor={DS.ink500} value={last}
        onChangeText={setLast} returnKeyType={showBggUsername ? 'next' : 'done'}
        onSubmitEditing={showBggUsername ? undefined : save} accessibilityLabel="Last name" />
      {showBggUsername ? (
        <>
          <Text style={s.label}>BGG Username (optional)</Text>
          <TextInput style={s.input} placeholder="e.g. janesmith" placeholderTextColor={DS.ink500}
            value={bggUser} onChangeText={setBggUser} autoCapitalize="none" autoCorrect={false}
            returnKeyType="done" onSubmitEditing={save} accessibilityLabel="BoardGameGeek username, optional" />
        </>
      ) : null}
      <TouchableOpacity style={s.btn} onPress={save} accessibilityRole="button"
        accessibilityLabel={editing ? 'Save' : 'Add'}>
        <Text style={s.btnTxt}>{editing ? 'Save' : 'Add'}</Text>
      </TouchableOpacity>
      {onCancel ? (
        <TouchableOpacity style={s.backBtn} onPress={onCancel} accessibilityRole="button"
          accessibilityLabel="Back to the friend list">
          <Text style={s.backTxt}>Back</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

interface Props extends Omit<FormProps, 'onCancel'> {
  visible: boolean;
  onClose: () => void;
}

export default function FriendFormModal({
  visible, onClose, onSaved, friend, initialFirst = '', initialLast = '', showBggUsername = false,
}: Props) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const insets = useSafeAreaInsets();

  return (
    <AppModal visible={visible} transparent animationType="slide" onRequestClose={onClose} accessibilityViewIsModal={true}>
      <KeyboardAvoidingView style={s.modalRoot} behavior="padding">
        <Pressable style={s.overlay} onPress={onClose} />
        <SheetBody style={[s.sheet, { paddingBottom: Math.max(40, insets.bottom + SP.lg) }]}>
          <SheetHandle />
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {/* Modal unmounts its children while hidden, so the form's state
                starts fresh (from the friend / prefill props) on every open. */}
            <FriendForm
              friend={friend}
              initialFirst={initialFirst}
              initialLast={initialLast}
              showBggUsername={showBggUsername}
              onSaved={u => { onSaved(u); onClose(); }}
            />
          </ScrollView>
        </SheetBody>
      </KeyboardAvoidingView>
    </AppModal>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  modalRoot:  { flex: 1 },
  overlay:    { flex: 1, backgroundColor: 'rgba(11,26,42,0.35)' },
  sheet:      { backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: SP.xxl, paddingBottom: 40, maxHeight: '85%' },
  grab:       { width: 40, height: 5, backgroundColor: DS.line200, borderRadius: R.pill, alignSelf: 'center', marginBottom: SP.lg },
  sheetTitle: { fontSize: 17, fontWeight: '700', marginBottom: SP.lg, color: DS.ink900 },
  hint:       { fontSize: 12, color: DS.ink500, marginBottom: SP.xs, fontStyle: 'italic' },
  label:      { fontSize: 12, fontWeight: '700', color: DS.ink600, marginBottom: SP.xs, letterSpacing: 0.4, textTransform: 'uppercase' },
  input:      { borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, padding: SP.md, fontSize: 15, marginBottom: SP.md, color: DS.ink900, backgroundColor: DS.surface },
  btn:        { backgroundColor: DS.blue600, borderRadius: R.md, padding: SP.lg, alignItems: 'center', marginTop: SP.xs },
  btnTxt:     { color: '#fff', fontWeight: '700', fontSize: 15 },
  backBtn:    { alignItems: 'center', padding: SP.md, marginTop: SP.xs },
  backTxt:    { color: DS.ink600, fontWeight: '600', fontSize: 14 },
});
