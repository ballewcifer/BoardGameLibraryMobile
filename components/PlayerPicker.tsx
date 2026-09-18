/**
 * PlayerPicker — select existing members and/or type custom names.
 * Returns a comma-separated string of player names.
 */
import { useState, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, Modal, Pressable, TextInput,
  FlatList, StyleSheet, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { User } from '../lib/types';
import { useTheme, type Palette } from '../lib/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FriendFormModal from './FriendFormModal';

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
  ink500:  '#6B7785',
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
  const [friendOpen, setFriendOpen] = useState(false);
  const [pendingName, setPendingName] = useState({ first: '', last: '' });

  // Two native modals swapping in the same tick flicker on Android — let the
  // first finish dismissing before the next opens.
  const later = (fn: () => void) => {
    if (Platform.OS === 'android') setTimeout(fn, 300); else fn();
  };

  const selected = new Set(
    value.split(',').map(s => s.trim()).filter(Boolean)
  );

  // Names already on this play that don't match a current member — e.g. the
  // member was deleted since, or the name was always just typed in. Without
  // surfacing these as rows, they're stuck in `value` with no way to remove them.
  const memberNames = new Set(users.map(u => `${u.first_name} ${u.last_name}`));
  const orphanNames = [...selected].filter(name => !memberNames.has(name));
  const rows = [
    ...users.map(u => ({ key: `u${u.id}`, name: `${u.first_name} ${u.last_name}`, isMember: true })),
    ...orphanNames.map(name => ({ key: `o${name}`, name, isMember: false })),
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
    // Not an existing friend — ask for first/last name the same way Add Friend
    // does, rather than guessing where to split what was typed.
    const lastSpace = typed.lastIndexOf(' ');
    setPendingName({
      first: lastSpace === -1 ? typed : typed.slice(0, lastSpace),
      last:  lastSpace === -1 ? '' : typed.slice(lastSpace + 1),
    });
    setOpen(false);
    later(() => setFriendOpen(true));
  };

  const closeFriendForm = () => {
    setFriendOpen(false);
    if (!single) later(() => setOpen(true));
  };

  const clear = () => onChange('');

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

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
        accessibilityViewIsModal={true}
      >
        <KeyboardAvoidingView style={s.modalRoot} behavior="padding">
        <Pressable style={s.overlay} onPress={() => setOpen(false)} />
        <View style={[s.sheet, { paddingBottom: Math.max(SP.xxxl, insets.bottom + SP.lg) }]}>
          <View style={s.grab} />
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

          {(users.length > 0 || orphanNames.length > 0) && (
            <FlatList
              keyboardShouldPersistTaps="handled"
              data={rows}
              keyExtractor={r => r.key}
              style={{ maxHeight: 260, flexShrink: 1 }}
              renderItem={({ item: r }) => {
                const checked = selected.has(r.name);
                return (
                  <TouchableOpacity
                    style={s.row}
                    onPress={() => toggle(r.name)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked }}
                    accessibilityLabel={r.isMember ? r.name : `${r.name}, not a current friend`}
                  >
                    <View style={[s.checkbox, checked && s.checkboxChecked]}>
                      {checked && <Ionicons name="checkmark" size={14} color={DS.surface} />}
                    </View>
                    <Text style={s.rowTxt}>{r.name}</Text>
                    {!r.isMember && <Text style={s.rowHint}>not a friend</Text>}
                  </TouchableOpacity>
                );
              }}
              ItemSeparatorComponent={() => <View style={s.sep} />}
            />
          )}

          {!single && (
            <TouchableOpacity
              style={s.doneBtn}
              onPress={() => setOpen(false)}
              accessibilityRole="button"
              accessibilityLabel={`Done, ${selected.size} player${selected.size !== 1 ? 's' : ''} selected`}
            >
              <Text style={s.doneBtnTxt}>Done  ({selected.size} selected)</Text>
            </TouchableOpacity>
          )}
        </View>
        </KeyboardAvoidingView>
      </Modal>

      <FriendFormModal
        visible={friendOpen}
        onClose={closeFriendForm}
        onSaved={u => { onFriendAdded?.(); applyName(u.name); }}
        initialFirst={pendingName.first}
        initialLast={pendingName.last}
      />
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
