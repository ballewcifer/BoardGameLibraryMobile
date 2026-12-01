/**
 * RecapCard: the shareable "my plays this month/year" picture. Fixed width so the captured image is
 * the same shape on every phone. Colours follow the user's theme.
 *
 * BoardGameGeek's XML API terms require the "Powered by BGG" logo and a credit to BGG on any
 * public-facing use of its data, which includes this image once it is shared, so both are always
 * in the footer. Cover art is shown whole (resizeMode "contain"), never cropped.
 */
import { useEffect, useMemo, useRef } from 'react';
import { View, Text, Image, StyleSheet, TouchableOpacity } from 'react-native';
import { useTheme, type Palette } from '../lib/theme';
import type { Recap, RecapGame } from '../lib/recapStats';

export const RECAP_CARD_WIDTH = 360;
const PAD = 14;
const GAP = 6;
const INNER = RECAP_CARD_WIDTH - PAD * 2;
const LOGO = require('../assets/powered-by-bgg.png');
const ICON = require('../assets/icon.png');

interface Props {
  recap: Recap;
  /** Called once every cover has loaded or failed, so the caller knows it is safe to capture. */
  onImagesSettled?: () => void;
  /** When given, the number tiles are tappable (used in the preview only; the shared picture looks identical). */
  onTilePress?: (label: string) => void;
}

function Cover({ game, size, rank, onDone, s }: { game: RecapGame; size: number | { w: number; h: number }; rank: number; onDone: () => void; s: ReturnType<typeof makeStyles> }) {
  const w = typeof size === 'number' ? size : size.w;
  const h = typeof size === 'number' ? size : size.h;
  const badge = w >= 150 ? 34 : w >= 100 ? 28 : 22;
  return (
    <View style={[s.cover, { width: w, height: h }]}
      accessible={true} accessibilityLabel={`Number ${rank}: ${game.name}, ${game.count} play${game.count !== 1 ? 's' : ''}`}>
      {game.image_url ? (
        <Image source={{ uri: game.image_url }} style={StyleSheet.absoluteFill} resizeMode="contain" onLoad={onDone} onError={onDone} />
      ) : (
        <Text style={s.coverName} numberOfLines={4}>{game.name}</Text>
      )}
      <View style={[s.badge, { width: badge, height: badge, borderRadius: badge / 2 }]}>
        <Text style={[s.badgeTxt, { fontSize: badge * 0.5 }]}>{game.count}</Text>
      </View>
    </View>
  );
}

export default function RecapCard({ recap, onImagesSettled, onTilePress }: Props) {
  const DS = useTheme();
  const s = useMemo(() => makeStyles(DS), [DS]);

  const withImages = recap.topGames.filter(g => g.image_url).length;
  const done = useRef(0);
  const fired = useRef(false);
  const settle = () => {
    done.current++;
    if (!fired.current && done.current >= withImages) { fired.current = true; onImagesSettled?.(); }
  };
  useEffect(() => {
    if (withImages === 0 && !fired.current) { fired.current = true; onImagesSettled?.(); }
  }, [withImages, onImagesSettled]);

  const [first, second, third, ...rest] = recap.topGames;
  const heroW = Math.round((INNER - GAP) * 0.62);
  const sideW = INNER - GAP - heroW;
  const sideH = Math.round((heroW - GAP) / 2);
  const smallW = Math.floor((INNER - GAP * 3) / 4);
  const restRows: RecapGame[][] = [];
  for (let i = 0; i < rest.length; i += 4) restRows.push(rest.slice(i, i + 4));
  const peak = Math.max(...recap.bars.map(b => b.count), 1);
  const month = recap.bars.length > 12;

  // A tile with no data is left out rather than shown empty; the rest share each row's width.
  const tiles: [string, string][] = [
    [String(recap.plays), 'PLAYS'], [String(recap.games), 'GAMES'], [String(recap.players), 'PLAYERS'],
    [String(recap.newGames), 'NEW'], [String(recap.hIndex), 'H-INDEX'],
    ...(recap.hours == null ? [] : [[String(recap.hours), 'HOURS'] as [string, string]]),
  ];
  const tileRows: [string, string][][] = [];
  for (let i = 0; i < tiles.length; i += 3) tileRows.push(tiles.slice(i, i + 3));

  return (
    <View style={s.card} collapsable={false}>
      <View style={s.header}>
        <Image source={ICON} style={s.icon} />
        <View style={{ flex: 1 }}>
          <Text style={s.appName}>Board Game Library</Text>
          <Text style={s.title}>{recap.title} recap</Text>
        </View>
      </View>

      <View style={s.body}>
        <View style={s.tiles}>
          {tileRows.map((row, ri) => (
            <View key={ri} style={s.tileRow}>
              {row.map(([v, l]) => onTilePress ? (
                <TouchableOpacity key={l} style={s.tile} activeOpacity={0.7} onPress={() => onTilePress(l)}
                  accessibilityRole="button" accessibilityLabel={`${v} ${l.toLowerCase()}. Tap to learn what this means`}>
                  <Text style={s.tileNum}>{v}</Text>
                  <Text style={s.tileLbl}>{l}</Text>
                </TouchableOpacity>
              ) : (
                <View key={l} style={s.tile} accessible={true} accessibilityLabel={`${v} ${l.toLowerCase()}`}>
                  <Text style={s.tileNum}>{v}</Text>
                  <Text style={s.tileLbl}>{l}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>

        {first ? (
          <>
            <Text style={s.section}>MOST PLAYED</Text>
            <View style={{ flexDirection: 'row', gap: GAP }}>
              <Cover game={first} size={heroW} rank={1} onDone={settle} s={s} />
              <View style={{ gap: GAP }}>
                {second ? <Cover game={second} size={{ w: sideW, h: sideH }} rank={2} onDone={settle} s={s} /> : null}
                {third ? <Cover game={third} size={{ w: sideW, h: sideH }} rank={3} onDone={settle} s={s} /> : null}
              </View>
            </View>
            {restRows.map((row, ri) => (
              <View key={ri} style={{ flexDirection: 'row', gap: GAP, marginTop: GAP }}>
                {row.map((g, i) => <Cover key={g.game_id} game={g} size={smallW} rank={4 + ri * 4 + i} onDone={settle} s={s} />)}
              </View>
            ))}
          </>
        ) : (
          <Text style={s.empty}>No plays logged in this period.</Text>
        )}

        {recap.plays > 0 ? (
          <View style={s.panel} accessible={true}
            accessibilityLabel={`${recap.barsTitle}. Busiest ${month ? 'day' : 'month'} had ${peak} play${peak !== 1 ? 's' : ''}.`}>
            <Text style={s.panelTitle}>{recap.barsTitle}</Text>
            <View style={s.bars}>
              {recap.bars.map((b, i) => (
                <View key={i} style={s.barSlot}>
                  <View style={[s.bar, { height: Math.max(b.count ? 3 : 1, Math.round((b.count / peak) * 56)), backgroundColor: b.count ? DS.card2 : DS.line200 }]} />
                </View>
              ))}
            </View>
            <View style={s.axis}>
              {month
                ? (<><Text style={s.axisTxt}>1</Text><Text style={s.axisTxt}>{recap.bars.length}</Text></>)
                : recap.bars.map((b, i) => <Text key={i} style={[s.axisTxt, { flex: 1, textAlign: 'center' }]}>{b.label[0]}</Text>)}
            </View>
          </View>
        ) : null}

        {recap.categories.length ? (
          <View style={s.panel}>
            <Text style={s.panelTitle}>{recap.categoryCount} categor{recap.categoryCount !== 1 ? 'ies' : 'y'}</Text>
            {recap.categories.map(c => (
              <View key={c.name} style={s.catRow}>
                <Text style={s.catName} numberOfLines={1}>{c.name}</Text>
                <Text style={s.catPct}>{c.pct}%</Text>
              </View>
            ))}
            <Text style={s.catNote}>Share of the games played</Text>
          </View>
        ) : null}
      </View>

      <View style={s.footer}>
        <Image source={LOGO} style={s.logo} resizeMode="contain" accessibilityLabel="Powered by BGG" />
        <Text style={s.credit}>Game data and cover art from BoardGameGeek. Made with Board Game Library.</Text>
      </View>
    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  card:      { width: RECAP_CARD_WIDTH, backgroundColor: DS.bg, overflow: 'hidden' },
  header:    { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: DS.hdr, borderBottomWidth: 4, borderBottomColor: DS.stripe, paddingHorizontal: PAD, paddingVertical: 14 },
  icon:      { width: 44, height: 44, borderRadius: 10, backgroundColor: '#fff' },
  appName:   { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '600' },
  title:     { color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 1 },
  body:      { padding: PAD },
  tiles:     { gap: GAP },
  tileRow:   { flexDirection: 'row', gap: GAP },
  tile:      { flex: 1, backgroundColor: DS.surface, borderRadius: 12, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: DS.line200 },
  tileNum:   { fontSize: 24, fontWeight: '800', color: DS.ink900 },
  tileLbl:   { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: DS.ink600, marginTop: 1 },
  section:   { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: DS.ink600, marginTop: 16, marginBottom: 8 },
  cover:     { backgroundColor: '#1B2530', borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  coverName: { color: '#fff', fontSize: 11, fontWeight: '700', textAlign: 'center', padding: 6 },
  badge:     { position: 'absolute', left: 5, bottom: 5, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.6)' },
  badgeTxt:  { color: '#fff', fontWeight: '800' },
  empty:     { color: DS.ink500, fontStyle: 'italic', textAlign: 'center', marginVertical: 24 },
  panel:     { backgroundColor: DS.surface, borderRadius: 12, padding: 12, marginTop: 12, borderWidth: 1, borderColor: DS.line200 },
  panelTitle:{ fontSize: 13, fontWeight: '800', color: DS.ink900, marginBottom: 8 },
  bars:      { flexDirection: 'row', alignItems: 'flex-end', height: 60 },
  barSlot:   { flex: 1, marginHorizontal: 0.75, justifyContent: 'flex-end' },
  bar:       { width: '100%', borderRadius: 2 },
  axis:      { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  axisTxt:   { fontSize: 10, color: DS.ink500 },
  catRow:    { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  catName:   { flex: 1, fontSize: 14, color: DS.ink900 },
  catPct:    { fontSize: 14, fontWeight: '700', color: DS.ink900 },
  catNote:   { fontSize: 10, color: DS.ink500, marginTop: 6 },
  footer:    { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', paddingHorizontal: PAD, paddingVertical: 10, borderTopWidth: 1, borderTopColor: DS.line200 },
  logo:      { width: 112, height: 33 },
  credit:    { flex: 1, fontSize: 10, color: DS.ink600, lineHeight: 13 },
});
