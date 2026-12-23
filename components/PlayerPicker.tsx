/**
 * PlayerPicker — select existing members and/or type custom names.
 * Returns a comma-separated string of player names.
 */
import { useState, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, Pressable, TextInput, FlatList, ScrollView, StyleSheet, KeyboardAvoidingView,
} from 'react-native';
import AppModal, { SheetBody, SheetHandle } from './Sheet';
import { Ionicons } from '@expo/vector-icons';
import type { User } from '../lib/types';
import { useTheme, type Palette } from '../lib/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FriendForm } from './FriendFormModal';
import * as db from '../lib/db';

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
  dangerText: '#B3261E',
};

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

interface Props {
  users: User[];
  value: string;
  onChange: (v: string) => void;
  label?: string;
  /** Single-select mode: tapping a row or adding a custom name replaces the
   * value and closes the sheet immediately, instead of accumulating a
   * comma-separated list. Used for the checkout flow, where exactly one
   * friend is needed — but typing a name with no match still works the same
   * way it does for players, resolved/auto-created by the caller at save time. */
  single?: boolean;
  placeholder?: string;
  /** Called after a new friend is created from a typed name, so the caller can
   * refresh its `users` list. */
  onFriendAdded?: () => void;
}

export default function PlayerPicker({ users, value, onChange, label = 'Players', single = false, placeholder, onFriendAdded }: Props) {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const insets = useSafeAreaInsets();
  const [open, setOpen]     = useState(false);
  const [custom, setCustom] = useState('');
  // Adding a new friend swaps this same sheet over to the Add Friend form
  // (rather than opening a second modal on top), so checking a game out to —
  // or logging a play with — someone new never stacks more than one sheet
  // above the screen that asked.
  const [adding, setAdding] = useState(false);
  const [pendingName, setPendingName] = useState({ first: '', last: '' });

  const close = () => { setOpen(false); setAdding(false); };

  const selected = new Set(
    value.split(',').map(s => s.trim()).filter(Boolean)
  );

  // Names already on this play that don't match a current member — e.g. the
  // member was deleted since, or the name was always just typed in. Without
  // surfacing these as rows, they're stuck in `value` with no way to remove them.
  const fullName = (u: User) => `${u.first_name} ${u.last_name}`.trim();
  const memberNames = new Set(users.map(fullName));
  const orphanNames = [...selected].filter(name => !memberNames.has(name));
  // Favorites first (listUsers already orders them so), under their own heading.
  const starred = users.some(u => u.is_favorite);
  const rows = [
    ...users.map((u, i) => ({
      key: `u${u.id}`, name: fullName(u), isMember: true, favorite: !!u.is_favorite,
      heading: !starred ? '' : i === 0 ? 'Favorites' : !u.is_favorite && users[i - 1].is_favorite ? 'Other friends' : '',
    })),
    ...orphanNames.map(name => ({ key: `o${name}`, name, isMember: false, favorite: false, heading: '' })),
  ];

  const toggle = (name: string) => {
    if (single) {
      onChange(selected.has(name) ? '' : name);
      setOpen(false);
      return;
    }
    const next = new Set(selected);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    onChange([...next].join(', '));
  };

  const applyName = (name: string) => {
    if (single) {
      onChange(name);
      setOpen(false);
      return;
    }
    const next = new Set(selected);
    next.add(name);
    onChange([...next].join(', '));
  };

  const addCustom = () => {
    const typed = custom.trim();
    if (!typed) return;
    setCustom('');
    const match = users.find(
      u => `${u.first_name} ${u.last_name}`.trim().toLowerCase() === typed.toLowerCase());
    if (match) { applyName(`${match.first_name} ${match.last_name}`.trim()); return; }
    // Not an existing friend. Split what was typed at the last space.
    const lastSpace = typed.lastIndexOf(' ');
    const first = lastSpace === -1 ? typed : typed.slice(0, lastSpace);
    const last  = lastSpace === -1 ? '' : typed.slice(lastSpace + 1);
    if (single) {
      // Loaning: the + just adds the friend and selects them — no form. (A
      // one-word name is fine; the last name is simply left blank.)
      db.addUser(first, last);
      onFriendAdded?.();
      applyName(`${first} ${last}`.trim());
      return;
    }
    // Log Play: ask for first/last name the same way Add Friend does.
    setPendingName({ first, last });
    setAdding(true);
  };

  const clear = () => onChange('');

  // Groups of friends ("Tuesday crew"): one tap adds all of them; tapping again, with all of them
  // already chosen, takes them off. Read when the sheet opens, so a group edited elsewhere shows up.
  const groups = useMemo(() => {
    if (!open || single) return [];
    return db.listFriendGroups()
      .map(g => ({
        id: g.id, name: g.name,
        names: g.user_ids.map(id => users.find(u => u.id === id)).filter((u): u is User => !!u).map(fullName),
      }))
      .filter(g => g.names.length > 0);
  }, [open, single, users]);
  const toggleGroup = (names: string[]) => {
    const next = new Set(selected);
    const allIn = names.every(n => next.has(n));
    for (const n of names) { if (allIn) next.delete(n); else next.add(n); }
    onChange([...next].join(', '));
  };

  return (
    <>
      <TouchableOpacity
        style={s.trigger}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Select ${single ? 'a friend' : 'players'}, currently: ${value || 'none selected'}`}
      >
        <View style={{ flex: 1 }}>
          {value
            ? <Text style={s.triggerTxt}>{value}</Text>
            : <Text style={s.placeholder}>{placeholder ?? `Tap to select ${single ? 'a friend' : 'players'}…`}</Text>}
        </View>
        <Ionicons name={single ? 'person' : 'people'} size={18} color={DS.ink500} />
      </TouchableOpacity>

      <AppModal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={close}
        accessibilityViewIsModal={true}
      >
        <KeyboardAvoidingView style={s.modalRoot} behavior="padding">
        <Pressable style={s.overlay} onPress={close} />
        <SheetBody style={[s.sheet, { paddingBottom: Math.max(SP.xxxl, insets.bottom + SP.lg) }]}>
          <SheetHandle />
          {adding ? (
            <FriendForm
              initialFirst={pendingName.first}
              initialLast={pendingName.last}
              onSaved={u => { onFriendAdded?.(); setAdding(false); applyName(u.name); }}
              onCancel={() => setAdding(false)}
            />
          ) : (<>
          <View style={s.sheetHeader}>
            <Text style={s.sheetTitle}>{label}</Text>
            {selected.size > 0 && (
              <TouchableOpacity
                onPress={clear}
                accessibilityRole="button"
                accessibilityLabel={single ? 'Clear selected friend' : 'Clear all selected players'}
              >
                <Text style={s.clearTxt}>{single ? 'Clear' : 'Clear all'}</Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={s.customRow}>
            <TextInput
              style={s.customInput}
              value={custom}
              onChangeText={setCustom}
              placeholder={single ? 'Add a new friend…' : 'Add custom name…'}
              placeholderTextColor={DS.ink500}
              returnKeyType="done"
              onSubmitEditing={addCustom}
              accessibilityLabel={single ? 'Add a new friend' : 'Add a custom player name'}
            />
            <TouchableOpacity
              style={s.addBtn}
              onPress={addCustom}
              accessibilityRole="button"
              accessibilityLabel={single ? 'Add friend' : 'Add custom player name'}
            >
              <Ionicons name="add" size={20} color={DS.surface} />
            </TouchableOpacity>
          </View>

          {groups.length > 0 && (
            <View style={s.groupsBlock}>
              <Text style={s.groupTxt} accessibilityRole="header">Groups</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
                contentContainerStyle={s.chipRow}>
                {groups.map(g => {
                  const allIn = g.names.every(n => selected.has(n));
                  return (
                    <TouchableOpacity key={g.id} style={[s.chip, allIn && s.chipOn]} onPress={() => toggleGroup(g.names)}
                      accessibilityRole="button" accessibilityState={{ selected: allIn }}
                      accessibilityLabel={`${allIn ? 'Remove' : 'Add'} group ${g.name}, ${g.names.length} friends`}>
                      <Ionicons name={allIn ? 'checkmark-circle' : 'people-outline'} size={16} color={allIn ? DS.surface : DS.blue600} />
                      <Text style={[s.chipTxt, allIn && s.chipTxtOn]}>{g.name} ({g.names.length})</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {(users.length > 0 || orphanNames.length > 0) && (
            <FlatList
              keyboardShouldPersistTaps="handled"
              data={rows}
              keyExtractor={r => r.key}
              style={{ maxHeight: 260, flexShrink: 1 }}
              renderItem={({ item: r }) => {
                const checked = selected.has(r.name);
                return (
                  <View>
                  {r.heading ? <Text style={s.groupTxt} accessibilityRole="header">{r.heading}</Text> : null}
                  <TouchableOpacity
                    style={s.row}
                    onPress={() => toggle(r.name)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    accessibilityLabel={r.isMember ? `${r.name}${r.favorite ? ', favorite' : ''}` : `${r.name}, not a current friend`}
                  >
                    <View style={[s.checkbox, checked && s.checkboxChecked]}>
                      {checked && <Ionicons name="checkmark" size={14} color={DS.surface} />}
                    </View>
                    <Text style={s.rowTxt}>{r.name}</Text>
                    {r.favorite && <Ionicons name="star" size={14} color={DS.starFill} />}
                    {!r.isMember && <Text style={s.rowHint}>not a friend</Text>}
                  </TouchableOpacity>
                  </View>
                );
              }}
              ItemSeparatorComponent={() => <View style={s.sep} />}
            />
          )}

          {!single && (
            <TouchableOpacity
              style={s.doneBtn}
              onPress={close}
              accessibilityRole="button"
              accessibilityLabel={`Done, ${selected.size} player${selected.size !== 1 ? 's' : ''} selected`}
            >
              <Text style={s.doneBtnTxt}>Done  ({selected.size} selected)</Text>
            </TouchableOpacity>
          )}
          </>)}
        </SheetBody>
        </KeyboardAvoidingView>
      </AppModal>
    </>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  trigger: {
    borderWidth: 1,
    borderColor: DS.line200,
    borderRadius: R.md,
    paddingVertical: SP.md,
    paddingHorizontal: SP.lg,
    marginBottom: SP.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: DS.surface,
  },
  triggerTxt: {
    fontSize: 15,
    color: DS.ink900,
    flex: 1,
  },
  placeholder: {
    fontSize: 15,
    color: DS.ink500,
  },
  modalRoot: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11,26,42,0.35)',
  },
  sheet: {
    backgroundColor: DS.surface,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: DS.line200,
    paddingHorizontal: SP.lg,
    paddingBottom: SP.xxxl,
    paddingTop: SP.sm,
    maxHeight: '85%',
  },
  grab: {
    width: 40,
    height: 5,
    backgroundColor: DS.line200,
    borderRadius: R.pill,
    alignSelf: 'center',
    marginBottom: SP.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SP.md,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: DS.ink900,
  },
  clearTxt: {
    fontSize: 13,
    color: DS.dangerText,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: SP.md,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: R.sm,
    borderWidth: 2,
    borderColor: DS.line200,
    marginRight: SP.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: DS.surface,
  },
  checkboxChecked: {
    backgroundColor: DS.blue600,
    borderColor: DS.blue600,
  },
  rowTxt: {
    fontSize: 15,
    color: DS.ink900,
    flex: 1,
  },
  groupTxt: {
    fontSize: 11,
    fontWeight: '700',
    color: DS.ink600,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    paddingTop: SP.sm,
  },
  groupsBlock: {
    marginBottom: SP.sm,
  },
  chipRow: {
    gap: SP.sm,
    paddingVertical: SP.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SP.xs,
    borderWidth: 1,
    borderColor: DS.blue600,
    borderRadius: R.pill,
    paddingVertical: SP.sm,
    paddingHorizontal: SP.md,
    backgroundColor: DS.surface,
  },
  chipOn: {
    backgroundColor: DS.blue600,
  },
  chipTxt: {
    fontSize: 14,
    fontWeight: '600',
    color: DS.blue600,
  },
  chipTxtOn: {
    color: DS.surface,
  },
  rowHint: {
    fontSize: 11,
    color: DS.dangerText,
    fontStyle: 'italic',
  },
  sep: {
    height: 1,
    backgroundColor: DS.line100,
  },
  customRow: {
    flexDirection: 'row',
    gap: SP.sm,
    marginBottom: SP.md,
  },
  customInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: DS.line200,
    borderRadius: R.md,
    paddingVertical: SP.md,
    paddingHorizontal: SP.lg,
    fontSize: 15,
    color: DS.ink900,
    backgroundColor: DS.bg,
  },
  addBtn: {
    backgroundColor: DS.blue600,
    borderRadius: R.md,
    paddingHorizontal: SP.lg,
    justifyContent: 'center',
  },
  doneBtn: {
    backgroundColor: DS.blue600,
    borderRadius: R.md,
    padding: SP.lg,
    alignItems: 'center',
    marginTop: SP.md,
  },
  doneBtnTxt: {
    color: DS.surface,
    fontWeight: '700',
    fontSize: 15,
  },
});
