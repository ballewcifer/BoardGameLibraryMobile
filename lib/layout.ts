/** Wide-screen layout: the list on the left and the selected item's details on the right.
 * Turns on for any window at least SPLIT_MIN_WIDTH points wide: tablets, a foldable's inner
 * screen (iPhone Duo, Android foldables), or a resized iPad window. Phones and a foldable's
 * outer screen keep the one-column layout. */
import { useEffect, useRef } from 'react';
import { useWindowDimensions } from 'react-native';
import { router } from 'expo-router';

export const SPLIT_MIN_WIDTH = 600;

export function useSplit() {
  const { width } = useWindowDimensions();
  const split = width >= SPLIT_MIN_WIDTH;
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
