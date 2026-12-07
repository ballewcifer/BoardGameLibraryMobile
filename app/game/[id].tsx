import { useEffect } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import GameDetailView from '../../components/GameDetailView';
import { useSplit } from '../../lib/layout';

/** A game's own page. The page itself is components/GameDetailView, which the Games and Plays
 * tabs also show beside their lists on wide screens. */
export default function GameDetailScreen() {
  const { id, handoff } = useLocalSearchParams<{ id: string; handoff?: string }>();
  const { split } = useSplit();

  // Opened because the phone was folded while this game was in the right pane: unfolding
  // again returns to the two-pane view, which still has this game (and any open form).
  useEffect(() => {
    if (handoff === '1' && split && router.canGoBack()) router.back();
  }, [split, handoff]);

  const bggId = parseInt(id, 10);
  return <GameDetailView key={bggId} bggId={bggId} />;
}
