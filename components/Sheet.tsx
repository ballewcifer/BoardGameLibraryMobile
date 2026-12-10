/** Shared pieces for every pop-up in the app.
 *
 * AppModal: use it in place of React Native's Modal. A Modal opens in its own window, outside the
 *   app's root view, so it misses the strip the root keeps clear of the iPhone Duo's floating clock
 *   and battery panel (see lib/layout.ts). AppModal leaves the same strip free, filled with the dim
 *   backdrop (or the page colour for a full-screen modal) so it matches what's beside it.
 * SheetBody: the sheet's own box. It follows the finger while the sheet is dragged down.
 * SheetHandle: the grab bar at the top of a sheet, with an X on the right. Dragging it down far
 *   enough (or flicking it) closes the sheet; anything passed as children (a title row) is part
 *   of the area that can be dragged.
 *
 * Swipe-to-close uses React Native's own PanResponder and Animated, so it needs no
 * GestureHandlerRootView inside the Modal's separate window. */
import React, { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import {
  Modal, View, Animated, PanResponder, TouchableOpacity, StyleSheet,
  type ModalProps, type ViewProps, type StyleProp, type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/theme';
import { useKeepOutRight } from '../lib/layout';

const DIM = 'rgba(11,26,42,0.35)';
/** How far (pt) a sheet has to be pulled down, or how fast flicked, before letting go closes it. */
const CLOSE_DISTANCE = 90;
const CLOSE_VELOCITY = 0.8;

type SheetCtx = { close?: () => void; drag: Animated.Value };
const Ctx = createContext<SheetCtx | null>(null);

export default function AppModal({ children, transparent, onRequestClose, visible = true, ...rest }: ModalProps) {
  const DS = useTheme();
  const right = useKeepOutRight();
  const drag = useRef(new Animated.Value(0)).current;
  // Each time the modal opens, the sheet starts in place, even if it was last swiped away.
  useEffect(() => { if (visible) drag.setValue(0); }, [visible, drag]);
  const ctx = useMemo<SheetCtx>(() => ({
    close: onRequestClose ? () => onRequestClose(undefined as any) : undefined,
    drag,
  }), [onRequestClose, drag]);

  return (
    <Modal visible={visible} transparent={transparent} onRequestClose={onRequestClose} {...rest}>
      <Ctx.Provider value={ctx}>
        <View style={st.row}>
          <View style={st.fill}>{children}</View>
          {right > 0
            ? <View pointerEvents="none" style={{ width: right, backgroundColor: transparent ? DIM : DS.bg }} />
            : null}
        </View>
      </Ctx.Provider>
    </Modal>
  );
}

export function SheetBody({ style, children, ...rest }: ViewProps & { style?: StyleProp<ViewStyle> }) {
  const ctx = useContext(Ctx);
  // Only downward drags move the sheet; pulling up leaves it where it is.
  const translateY = ctx ? ctx.drag.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp' }) : 0;
  return (
    <Animated.View {...rest} style={[style, { transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

interface HandleProps {
  children?: React.ReactNode;
  /** Show the X on the right of the grab bar (default). Turn off when the title row below already has one. */
  showClose?: boolean;
  /** Show the grab bar itself (default). */
  bar?: boolean;
  /** Defaults to the enclosing AppModal's onRequestClose. */
  onClose?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function SheetHandle({ children, showClose = true, bar = true, onClose, style }: HandleProps) {
  const DS = useTheme();
  const ctx = useContext(Ctx);
  const close = onClose ?? ctx?.close;
  const closeRef = useRef(close);
  closeRef.current = close;

  const pan = useMemo(() => {
    const drag = ctx?.drag;
    const settle = () => { if (drag) Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start(); };
    return PanResponder.create({
      // Taps (the X) go through; a mostly-downward drag takes over.
      onMoveShouldSetPanResponder: (_, g) => g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_, g) => drag?.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > CLOSE_DISTANCE || g.vy > CLOSE_VELOCITY) closeRef.current?.();
        // Spring back as well: if the screen chose not to close (or it's closing), nothing is left hanging.
        settle();
      },
      onPanResponderTerminate: settle,
    });
  }, [ctx]);

  return (
    <View {...pan.panHandlers} style={[st.handle, style]}>
      <View style={st.barRow}>
        {bar ? <View style={[st.bar, { backgroundColor: DS.line200 }]} /> : null}
        {showClose && close ? (
          <TouchableOpacity style={st.x} onPress={close} accessibilityRole="button" accessibilityLabel="Close"
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close" size={22} color={DS.ink500} />
          </TouchableOpacity>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** An X for screens and panes that aren't sheets (e.g. a two-pane detail view). */
export function CloseButton({ onPress, color, label = 'Close', style }: { onPress: () => void; color?: string; label?: string; style?: StyleProp<ViewStyle> }) {
  const DS = useTheme();
  return (
    <TouchableOpacity onPress={onPress} style={style} accessibilityRole="button" accessibilityLabel={label}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
      <Ionicons name="close" size={24} color={color ?? DS.ink600} />
    </TouchableOpacity>
  );
}

const st = StyleSheet.create({
  row:    { flex: 1, flexDirection: 'row' },
  fill:   { flex: 1 },
  handle: { marginTop: -8, marginBottom: 8 },
  barRow: { height: 28, alignItems: 'center', justifyContent: 'center' },
  bar:    { width: 40, height: 5, borderRadius: 999 },
  x:      { position: 'absolute', right: 0, top: 3 },
});
