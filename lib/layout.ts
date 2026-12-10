/** Wide-screen layout: the list on the left and the selected item's details on the right.
 * Turns on for any window at least SPLIT_MIN_WIDTH points wide: Android tablets, a foldable's inner
 * screen (iPhone Duo, Android foldables). On an iPad, only in landscape (IPAD_SPLIT_MIN_WIDTH). Phones and a foldable's
 * outer screen keep the one-column layout. */
import { useEffect, useRef } from 'react';
import { Platform, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';

export const SPLIT_MIN_WIDTH = 600;
/** iPads only split when held sideways: every iPad is under this width upright (the 13-inch is
 * 1024 pt) and over it in landscape (the iPad mini is 1133 pt), so portrait keeps one column. */
export const IPAD_SPLIT_MIN_WIDTH = 1100;

/** The iPhone Duo draws its clock and battery as a small panel floating in the top-right corner of
 * each screen, on top of the app. Apps are meant to keep clear of it, so on a Duo-shaped iPhone
 * screen (an iPhone, but nearly as wide as it is tall, unlike any regular phone) the app leaves
 * this many points free down the right-hand edge. Measured from real Duo screenshots: the panel
 * is about 55 pt wide and sits 20-28 pt in from the edge. */
export const DUO_KEEP_OUT = 84;

/** Width kept free on the right for the system's status panel (0 on every other device). */
export function useKeepOutRight(): number {
  const { width, height } = useWindowDimensions();
  const duoShaped = Platform.OS === 'ios' && !(Platform as any).isPad
    && Math.max(width, height) / Math.min(width, height) < 1.7;
  return duoShaped ? DUO_KEEP_OUT : 0;
}

export function useSplit() {
  const win = useWindowDimensions();
  const width = win.width - useKeepOutRight();     // the app's own width, minus the kept-free strip
  const split = width >= ((Platform as any).isPad ? IPAD_SPLIT_MIN_WIDTH : SPLIT_MIN_WIDTH);
  const listWidth = split ? Math.max(280, Math.round(width * (width >= 900 ? 0.42 : 0.46))) : width;
  return { width, split, listWidth, paneWidth: width - listWidth };
}

/** Folding the phone (wide to narrow) while a game is open in the right pane: carry on with
 * that game on its own page, so nothing on screen disappears. The page goes back to the
 * two-pane view by itself when the phone is unfolded again (see app/game/[id].tsx). Any form
 * that was open comes along too, through lib/drafts. */
export function useFoldHandoff(split: boolean, selectedGameId: number | null, isActive: boolean) {
  const wasSplit = useRef(split);
  useEffect(() => {
    if (wasSplit.current && !split && isActive && selectedGameId != null) {
      router.push({ pathname: '/game/[id]', params: { id: String(selectedGameId), handoff: '1' } });
    }
    wasSplit.current = split;
  }, [split]);   // eslint-disable-line react-hooks/exhaustive-deps
}
