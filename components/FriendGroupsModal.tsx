/**
 * FriendGroupsModal — create, name, edit and delete groups of friends ("Tuesday crew").
 * A group can be added to a play in one tap from the player picker.
 *
 * One sheet with two views: the list of groups, and an editor for a single group.
 * Deleting a group never touches the friends in it.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Pressable, KeyboardAvoidingView, ScrollView, StyleSheet, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AppModal, { SheetBody, SheetHandle } from './Sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, type Palette } from '../lib/theme';
import * as db from '../lib/db';
import type { FriendGroup, User } from '../lib/types';

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

interface Props {
  visible: boolean;
  onClose: () => void;
  users: User[];
  /** Called after any group is created, changed or deleted. */
  onChanged?: () => void;
}

interface Draft { id: number | null; name: string; ids: Set<number> }

export default function FriendGroupsModal({ visible, onClose, users, onChanged }: Props) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const insets = useSafeAreaInsets();
  const [groups, setGroups] = useState<FriendGroup[]>(() => db.listFriendGroups());
  const [draft, setDraft]   = useState<Draft | null>(null);

  // Friends can be removed (or groups changed in a backup restore) while this is closed.
  useEffect(() => { if (visible) { setGroups(db.listFriendGroups()); setDraft(null); } }, [visible]);

  const reload = () => { setGroups(db.listFriendGroups()); onChanged?.(); };
  const nameOf = (id: number) => { const u = users.find(x => x.id === id); return u ? `${u.first_name} ${u.last_name}`.trim() : ''; };

  const startNew  = () => setDraft({ id: null, name: '', ids: new Set() });
  const startEdit = (g: FriendGroup) => setDraft({ id: g.id, name: g.name, ids: new Set(g.user_ids) });
  const toggle = (id: number) => setDraft(d => {
    if (!d) return d;
    const ids = new Set(d.ids);
    if (ids.has(id)) ids.delete(id); else ids.add(id);
    return { ...d, ids };
  });

  const save = () => {
    if (!draft) return;
    if (!draft.name.trim()) { Alert.alert('Name the group', 'Give the group a name, like “Tuesday crew”.'); return; }
    try {
      if (draft.id == null) db.addFriendGroup(draft.name, [...draft.ids]);
      else db.updateFriendGroup(draft.id, draft.name, [...draft.ids]);
    } catch (e: any) {
      Alert.alert('Could not save', e?.message ?? 'Something went wrong.');
      return;
    }
    setDraft(null);
    reload();
  };

  const remove = () => {
    if (!draft || draft.id == null) return;
    const id = draft.id;
    Alert.alert('Delete group?', `Delete “${draft.name}”? The friends in it stay on your friends list.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { db.deleteFriendGroup(id); setDraft(null); reload(); } },
    ]);
  };

  const close = () => { setDraft(null); onClose(); };

  return (
    <AppModal visible={visible} transparent animationType="slide" onRequestClose={draft ? () => setDraft(null) : close}
      accessibilityViewIsModal={true}>
      <KeyboardAvoidingView style={s.modalRoot} behavior="padding">
        <Pressable style={s.overlay} onPress={close} />
        <SheetBody style={[s.sheet, { paddingBottom: Math.max(SP.xxxl, insets.bottom + SP.lg) }]}>
          <SheetHandle />
          {draft ? (
            <>
              <Text style={s.title}>{draft.id == null ? 'New group' : 'Edit group'}</Text>
              <Text style={s.label}>Group name</Text>
              <TextInput style={s.input} value={draft.name} onChangeText={name => setDraft({ ...draft, name })}
                placeholder="e.g. Tuesday crew" placeholderTextColor={DS.ink500} autoFocus={draft.id == null}
                maxLength={40} accessibilityLabel="Group name" />
              <Text style={s.label}>Friends in this group ({draft.ids.size})</Text>
              <ScrollView style={s.pickList} keyboardShouldPersistTaps="handled">
                {users.map(u => {
                  const on = draft.ids.has(u.id);
                  return (
                    <TouchableOpacity key={u.id} style={s.row} onPress={() => toggle(u.id)} accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }} accessibilityLabel={`${u.first_name} ${u.last_name}`}>
                      <View style={[s.checkbox, on && s.checkboxOn]}>
                        {on && <Ionicons name="checkmark" size={14} color="#fff" />}
                      </View>
                      <Text style={s.rowTxt}>{u.first_name} {u.last_name}</Text>
                      {u.is_favorite ? <Ionicons name="star" size={14} color={DS.starFill} /> : null}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              <TouchableOpacity style={s.btn} onPress={save} accessibilityRole="button" accessibilityLabel="Save group">
                <Text style={s.btnTxt}>Save group</Text>
              </TouchableOpacity>
              <View style={s.footRow}>
                <TouchableOpacity style={s.linkBtn} onPress={() => setDraft(null)} accessibilityRole="button" accessibilityLabel="Back to the groups">
                  <Text style={s.linkTxt}>Back</Text>
                </TouchableOpacity>
                {draft.id != null ? (
                  <TouchableOpacity style={s.linkBtn} onPress={remove} accessibilityRole="button" accessibilityLabel="Delete this group">
                    <Text style={s.dangerTxt}>Delete group</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </>
          ) : (
            <>
              <Text style={s.title}>Friend groups</Text>
              <Text style={s.hint}>Make a group like “Tuesday crew”, then add everyone in it to a play with one tap.</Text>
              {users.length === 0 ? (
                <Text style={s.empty}>Add some friends first, then you can group them.</Text>
              ) : groups.length === 0 ? (
                <Text style={s.empty}>No groups yet.</Text>
              ) : (
                <ScrollView style={s.groupList}>
                  {groups.map(g => (
                    <TouchableOpacity key={g.id} style={s.groupRow} onPress={() => startEdit(g)} accessibilityRole="button"
                      accessibilityLabel={`Edit group ${g.name}, ${g.user_ids.length} friends`}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.groupName}>{g.name}</Text>
                        <Text style={s.groupSub} numberOfLines={1}>
                          {g.user_ids.length
                            ? g.user_ids.map(nameOf).filter(Boolean).join(', ')
                            : 'No friends yet'}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={DS.ink500} />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
              {users.length > 0 ? (
                <TouchableOpacity style={s.btn} onPress={startNew} accessibilityRole="button" accessibilityLabel="Create a new group">
                  <Text style={s.btnTxt}>New group</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity style={s.linkBtn} onPress={close} accessibilityRole="button" accessibilityLabel="Close">
                <Text style={s.linkTxt}>Close</Text>
              </TouchableOpacity>
            </>
          )}
        </SheetBody>
      </KeyboardAvoidingView>
    </AppModal>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  modalRoot: { flex: 1 },
  overlay:   { flex: 1, backgroundColor: 'rgba(11,26,42,0.35)' },
  sheet:     { backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderTopWidth: 1, borderLeftWidth: 1,
               borderRightWidth: 1, borderColor: DS.line200, paddingHorizontal: SP.lg, paddingTop: SP.sm, maxHeight: '85%' },
  title:     { fontSize: 17, fontWeight: '700', color: DS.ink900, marginBottom: SP.sm },
  hint:      { fontSize: 13, color: DS.ink500, marginBottom: SP.md },
  label:     { fontSize: 12, fontWeight: '700', color: DS.ink600, marginBottom: SP.xs, letterSpacing: 0.4, textTransform: 'uppercase' },
  input:     { borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, padding: SP.md, fontSize: 15, marginBottom: SP.md,
               color: DS.ink900, backgroundColor: DS.surface },
  empty:     { textAlign: 'center', color: DS.ink500, fontStyle: 'italic', fontSize: 14, marginVertical: SP.xl },
  groupList: { maxHeight: 300, marginBottom: SP.sm },
  groupRow:  { flexDirection: 'row', alignItems: 'center', paddingVertical: SP.md, borderBottomWidth: 1, borderBottomColor: DS.line100 },
  groupName: { fontSize: 15, fontWeight: '600', color: DS.ink900 },
  groupSub:  { fontSize: 12, color: DS.ink500, marginTop: 2 },
  pickList:  { maxHeight: 260, marginBottom: SP.sm },
  row:       { flexDirection: 'row', alignItems: 'center', paddingVertical: SP.md, borderBottomWidth: 1, borderBottomColor: DS.line100 },
  checkbox:  { width: 22, height: 22, borderRadius: R.sm, borderWidth: 2, borderColor: DS.line200, marginRight: SP.md,
               alignItems: 'center', justifyContent: 'center', backgroundColor: DS.surface },
  checkboxOn:{ backgroundColor: DS.blue600, borderColor: DS.blue600 },
  rowTxt:    { fontSize: 15, color: DS.ink900, flex: 1 },
  btn:       { backgroundColor: DS.blue600, borderRadius: R.md, padding: SP.lg, alignItems: 'center', marginTop: SP.xs },
  btnTxt:    { color: '#fff', fontWeight: '700', fontSize: 15 },
  footRow:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  linkBtn:   { alignItems: 'center', padding: SP.md, marginTop: SP.xs },
  linkTxt:   { color: DS.ink600, fontWeight: '600', fontSize: 14 },
  dangerTxt: { color: DS.dangerText, fontWeight: '600', fontSize: 14 },
});
