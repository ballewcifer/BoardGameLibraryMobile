import { Image as CachedImage } from 'expo-image';
import { useCallback, useEffect, useState, useMemo } from 'react';
import { useTheme, type Palette } from '../lib/theme';
import { View, Text, ScrollView, Image, TouchableOpacity, StyleSheet, Alert, TextInput, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import AppModal, { SheetBody, SheetHandle, CloseButton } from './Sheet';
import { router, useFocusEffect } from 'expo-router';
import { getDraft, setDraft, clearDraft } from '../lib/drafts';
import { useSplit } from '../lib/layout';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as db from '../lib/db';
import { decodeEntities, STATUS_FLAGS, STATUS_LABELS, STATUS_COLORS } from '../lib/bgg';
import { loadSettings } from '../lib/settings';
import type { Game, Loan, User } from '../lib/types';
import { formatDateUS } from '../lib/format';
import PlayerPicker from '../components/PlayerPicker';
import WinnerPicker from '../components/WinnerPicker';
import DateInput from '../components/DateInput';

// Design tokens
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
  okText:     '#1E6E32', okBg:   '#E6F4EA', okSolid:   '#2E7D32',
  warnText:   '#8A5300', warnBg: '#FFF3E0', warnSolid: '#B26A00',
  dangerText: '#B3261E', dangerBg:'#FCEBEA', dangerSolid:'#C62828',
  infoText:   '#0F52A3', infoBg: '#E7F0FB',
  starText:   '#835D00', starFill:'#F2A900',
};

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

const FONT = {
  display:   { fontSize: 22, fontWeight: '700' as const },
  title:     { fontSize: 17, fontWeight: '700' as const },
  cardTitle: { fontSize: 15, fontWeight: '700' as const },
  body:      { fontSize: 14, fontWeight: '400' as const },
  bodyBold:  { fontSize: 14, fontWeight: '700' as const },
  label:     { fontSize: 11, fontWeight: '700' as const, textTransform: 'uppercase' as const, letterSpacing: 0.4 },
  caption:   { fontSize: 12, fontWeight: '400' as const },
};

interface Props {
  bggId: number;
  /** In the right-hand pane of the two-pane layout: no Back bar, and links open in the pane. */
  embedded?: boolean;
  /** Open another game (an expansion or the base game). Defaults to pushing its page. */
  onOpenGame?: (bggId: number) => void;
  /** Something about this game changed (checked out, played, edited), so lists can refresh. */
  onChanged?: () => void;
  /** The game was removed from the library. Defaults to going back. */
  onRemoved?: () => void;
  /** Close the pane (two-pane layout), where there is no Back button. */
  onClose?: () => void;
}

interface LogPlayDraft { date: string; players: string; winner: string; duration: string; scores: string; notes: string; }
interface CheckoutDraft { friend: string; due: string; notes: string; }

/** One game's page. Used full-screen by app/game/[id].tsx and in the right-hand pane of the
 * Games and Plays tabs on wide screens. An open Log Play or Check Out form is kept in
 * lib/drafts, so folding or unfolding the phone (which can rebuild this view) never loses it.
 * Give each game its own instance (key={bggId}). */
export default function GameDetailView({ bggId, embedded = false, onOpenGame, onChanged, onRemoved, onClose }: Props) {
  // In the two-pane view the forms (Check Out, Log Play, Edit) open over the list on the left,
  // so the game's details stay in view on the right while you fill them in.
  const { split, listWidth } = useSplit();
  const insets = useSafeAreaInsets();
  const docked = embedded && split;
  const dockedSheet = docked
    ? { width: listWidth, height: '100%' as const, maxHeight: '100%' as const, borderTopLeftRadius: 0, borderTopRightRadius: 18, borderBottomRightRadius: 18, paddingTop: insets.top + 16, paddingBottom: Math.max(24, insets.bottom + 16) }
    : null;
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const [ownedBy, setOwnedBy] = useState<string[]>([]);
  const openGame = (id: number) => (onOpenGame ? onOpenGame(id) : router.push(`/game/${id}`));
  const lpKey = `logplay:${bggId}`;
  const coKey = `checkout:${bggId}`;
  const lpDraft = getDraft<LogPlayDraft>(lpKey);
  const coDraft = getDraft<CheckoutDraft>(coKey);

  const [game, setGame]       = useState<Game | null>(null);
  const [loan, setLoan]       = useState<Loan | null>(null);
  const [users, setUsers]     = useState<User[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(!!coDraft);
  const [logPlayOpen, setLogPlayOpen]   = useState(!!lpDraft);

  // Checkout form — friendName works like the Log Play player picker: pick
  // an existing friend or type a new one, resolved (and auto-created if new)
  // at checkout time.
  const [friendName, setFriendName] = useState(coDraft?.friend ?? '');
  const [dueDate, setDueDate]       = useState(coDraft?.due ?? '');
  const [coNotes, setCoNotes]       = useState(coDraft?.notes ?? '');
  const [allowedIds, setAllowedIds] = useState<number[]>([]);
  const [canCheckoutHere, setCanCheckoutHere] = useState(true);

  // Log play form
  const [playDate, setPlayDate]       = useState(lpDraft?.date ?? '');
  const [players, setPlayers]         = useState(lpDraft?.players ?? '');
  const [winner, setWinner]           = useState(lpDraft?.winner ?? '');
  const [duration, setDuration]       = useState(lpDraft?.duration ?? '');
  const [playScores, setPlayScores]   = useState(lpDraft?.scores ?? '');
  const [playNotes, setPlayNotes]     = useState(lpDraft?.notes ?? '');

  // Keep an open form's contents in a draft while it is open (see lib/drafts).
  useEffect(() => {
    if (logPlayOpen) setDraft<LogPlayDraft>(lpKey, { date: playDate, players, winner, duration, scores: playScores, notes: playNotes });
  }, [logPlayOpen, playDate, players, winner, duration, playScores, playNotes, lpKey]);
  useEffect(() => {
    if (checkoutOpen) setDraft<CheckoutDraft>(coKey, { friend: friendName, due: dueDate, notes: coNotes });
  }, [checkoutOpen, friendName, dueDate, coNotes, coKey]);
  const closeLogPlay = () => { setLogPlayOpen(false); clearDraft(lpKey); };
  const closeCheckout = () => { setCheckoutOpen(false); clearDraft(coKey); };

  // Edit game personal data
  const [editOpen, setEditOpen]     = useState(false);
  const [editComment, setEditComment] = useState('');
  const [editTags, setEditTags]       = useState('');
  const [editRating, setEditRating]   = useState('');
  const [editBestAt, setEditBestAt]   = useState('');
  const [editInsert, setEditInsert]   = useState(false);
  const [editUnplayed, setEditUnplayed] = useState(false);
  const [editHasPlays, setEditHasPlays] = useState(false);
  const [editCoop, setEditCoop]       = useState<0 | 1 | null>(null);
  const [editStatus, setEditStatus]   = useState<string | null>('own');
  const [expansions, setExpansions]   = useState<Game[]>([]);
  const [gamePlays, setGamePlays]     = useState<{ id: number; played_at: string; winner?: string | null }[]>([]);

  const load = useCallback(() => {
    const g = db.getGame(bggId);
    if (g) {
      // Decode any HTML entities left by older imports (e.g. Aeon&#039;s End)
      g.name = decodeEntities(g.name) ?? g.name;
      if (g.description) g.description = decodeEntities(g.description) ?? g.description;
    }
    setGame(g);
    setExpansions(db.listExpansionsOf(bggId));
    setGamePlays(db.listPlays(bggId));
    setLoan(db.openLoanForGame(bggId));
    setOwnedBy(db.gameOwnerLabels(db.listCollections().filter(c => c.game_count > 0), db.listUsers(), db.gameCollectionMap())[bggId] ?? []);
    const us = db.listUsers();
    setUsers(us);
    // Members who may borrow this game (owners of a claimed collection that
    // contains it, plus members who claimed nothing).
    setAllowedIds(db.membersAllowedToCheckout(bggId, us));
    // If this device has claimed its synced collection as its own, only
    // games in that collection may be checked out here.
    loadSettings().then(s => {
      const claimed = s.claimed_bgg_username;
      setCanCheckoutHere(!claimed || db.gameInUsernameCollection(claimed, bggId));
    });
  }, [bggId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  const changed = () => { load(); onChanged?.(); };

  if (!game) return <View style={s.container}><Text style={s.empty}>Game not found.</Text></View>;

  const today = new Date().toISOString().slice(0, 10);
  const overdue = !!(loan?.due_date && loan.due_date < today);

  const checkOut = () => {
    const name = friendName.trim();
    if (!name) { Alert.alert('Enter a friend'); return; }
    const existing = users.find(
      u => `${u.first_name} ${u.last_name}`.trim().toLowerCase() === name.toLowerCase());
    let userId: number;
    if (existing) {
      userId = existing.id;
    } else {
      // New name, not a current friend — auto-create them, same as logging a
      // play with a new player name does.
      const lastSpace = name.lastIndexOf(' ');
      const first = lastSpace === -1 ? name : name.slice(0, lastSpace);
      const last  = lastSpace === -1 ? '' : name.slice(lastSpace + 1);
      userId = db.addUser(first, last);
    }
    if (!db.userCanCheckout(userId, bggId)) {
      Alert.alert('Not in their collection',
        'That friend has claimed a collection and can only check out games from it.');
      return;
    }
    try {
      db.checkOut(bggId, userId, coNotes, dueDate || undefined);
      closeCheckout();
      setFriendName(''); setDueDate(''); setCoNotes('');
      changed();
    } catch (e: any) { Alert.alert('Error', e.message); }
  };

  const checkIn = () => {
    Alert.alert('Check in', `Mark "${game.name}" as returned?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Check In', onPress: () => { try { db.checkIn(bggId); changed(); } catch (e: any) { Alert.alert('Error', e.message); } } },
    ]);
  };

  const savePlay = () => {
    if (!playDate) { Alert.alert('Date required'); return; }
    db.logPlay(bggId, playDate, players, winner, playNotes,
      duration ? parseInt(duration, 10) : undefined,
      playScores.trim() || undefined);
    closeLogPlay();
    setPlayers(''); setWinner(''); setDuration(''); setPlayScores(''); setPlayNotes('');
    changed();   // refresh this page: drops the "not played yet" banner and shows the new play
  };

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to set a custom image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      const uri = result.assets[0].uri;
      db.getDb().runSync('UPDATE games SET image_path = ? WHERE bgg_id = ?', [uri, bggId]);
      changed();
    }
  };

  const openEditGame = () => {
    if (!game) return;
    setEditComment(game.my_comment ?? '');
    setEditTags(game.tags ?? '');
    setEditRating(game.my_rating != null ? String(game.my_rating) : '');
    setEditBestAt(game.best_players ?? '');
    setEditInsert(!!game.has_insert);
    setEditUnplayed(!!game.is_unplayed);
    setEditHasPlays(db.listPlays(bggId).length > 0);
    setEditCoop(game.is_cooperative === 1 ? 1 : game.is_cooperative === 0 ? 0 : null);
    setEditStatus(game.bgg_status ?? (game.own === 1 ? 'own' : null));
    setEditOpen(true);
  };

  const saveGameEdit = () => {
    const rating = editRating.trim() ? parseFloat(editRating.trim()) : null;
    db.getDb().runSync(
      'UPDATE games SET my_comment=?, tags=?, my_rating=?, best_players=?, has_insert=?, is_unplayed=?, is_cooperative=?, own=?, bgg_status=? WHERE bgg_id=?',
      [editComment.trim() || null, editTags.trim() || null, rating, editBestAt.trim() || null, editInsert ? 1 : 0,
       // Only an owned game with no logged plays can be "unplayed".
       editUnplayed && !editHasPlays && editStatus === 'own' ? 1 : 0, editCoop,
       editStatus === 'own' ? 1 : 0, editStatus, bggId]
    );
    setEditOpen(false);
    changed();
  };

  const removeGame = () => {
    if (!game) return;
    Alert.alert(
      'Remove from Library?',
      `Remove "${game.name}" from Board Game Library?\n\n` +
      'This will delete its check-out history and play logs from this app only.\n\n' +
      "This does NOT delete the game from BGG. If it is still in your BGG collection, it will be added back the next time you sync.",
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => {
          db.deleteGame(bggId);
          setEditOpen(false);
          if (onRemoved) onRemoved(); else router.back();
        } },
      ],
    );
  };

  // Status badge data
  const statusBadge = loan
    ? overdue
      ? { bg: DS.dangerBg, text: DS.dangerText, dot: DS.dangerSolid, label: `Overdue — ${loan.first_name} ${loan.last_name}` }
      : { bg: DS.warnBg,   text: DS.warnText,   dot: DS.warnSolid,   label: `Out · ${loan.first_name} ${loan.last_name}${loan.due_date ? ` · Due ${formatDateUS(loan.due_date)}` : ''}` }
    : { bg: DS.okBg, text: DS.okText, dot: DS.okSolid, label: 'Available' };

  return (
    <View style={s.container}>
      {/* Back button (the two-pane layout has the list beside it instead) */}
      {embedded ? null : <TouchableOpacity style={s.back} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back to games list">
        <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        <Text style={s.backTxt}>Games</Text>
      </TouchableOpacity>}
      {embedded && onClose ? (
        <View style={s.paneBar}>
          <CloseButton onPress={onClose} label="Close game details" />
        </View>
      ) : null}

      <ScrollView contentContainerStyle={s.scroll}>
        {/* Header card */}
        <View style={s.headerRow}>
          <TouchableOpacity onPress={pickImage} style={s.thumbWrap}
            accessibilityRole="button" accessibilityLabel={`${game.name} cover image. Tap to change.`}>
            {game.image_path || game.image_url || game.thumbnail_url
              ? <CachedImage
                  cachePolicy="memory-disk"
                  source={{ uri: game.image_path ?? (() => {
                    // Prefer the full-resolution image over the tiny thumbnail
                    const u = game.image_url || game.thumbnail_url!;
                    return u.startsWith('//') ? `https:${u}` : u;
                  })() }}
                  style={s.thumb}
                />
              : <View style={[s.thumb, s.thumbPlaceholder]}><Text style={{ fontSize: 32 }}>🎲</Text></View>}
            <View style={s.camOverlay}>
              <Ionicons name="camera-outline" size={18} color="#fff" />
            </View>
          </TouchableOpacity>
          <View style={s.headerInfo}>
            <Text style={s.title}>{game.name}</Text>
            <Text style={s.meta}>
              {[game.year,
                game.min_players && game.max_players ? `${game.min_players}–${game.max_players}p` : null,
                game.playing_time ? `${game.playing_time} min` : null,
                game.weight ? `Complexity ${game.weight.toFixed(1)}/5` : null,
                game.is_cooperative === 1 ? '🤝 Cooperative' : game.is_cooperative === 0 ? '⚔️ Competitive' : null,
              ].filter(Boolean).join(' · ')}
            </Text>
            {game.avg_rating ? <Text style={s.meta}>BGG ★ {game.avg_rating.toFixed(1)}</Text> : null}
            {game.designers ? <Text style={s.meta}>By {game.designers}</Text> : null}
            {game.base_game_id ? (
              db.getGame(game.base_game_id) ? (
                <TouchableOpacity onPress={() => openGame(game.base_game_id!)} accessibilityRole="link" accessibilityLabel={`Expansion for ${game.base_game_name}, open base game`}>
                  <Text style={[s.meta, { color: DS.blue600 }]}>Expansion for {game.base_game_name} →</Text>
                </TouchableOpacity>
              ) : (
                <Text style={s.meta}>Expansion for {game.base_game_name}</Text>
              )
            ) : null}
          </View>
        </View>

        {/* Status banner — dot + word + bg. Owned games get the loan-based
            Available/Out/Overdue banner; every other BGG status (Wishlist,
            For Trade, ...) gets its own colored banner instead, so the
            different statuses stand apart at a glance. */}
        {game.own === 1 ? (
          <View style={[s.banner, { backgroundColor: statusBadge.bg }]}>
            <View style={[s.statusDot, { backgroundColor: statusBadge.dot }]} />
            <Text style={[s.bannerTxt, { color: statusBadge.text }]}>{statusBadge.label}</Text>
            {loan && <Text style={[s.bannerSub, { color: statusBadge.text }]}>{`since ${formatDateUS(loan.checked_out_at)}`}</Text>}
          </View>
        ) : game.bgg_status ? (
          <View style={[s.banner, { backgroundColor: STATUS_COLORS[game.bgg_status as keyof typeof STATUS_COLORS].bg }]}>
            <Text style={[s.bannerTxt, { color: STATUS_COLORS[game.bgg_status as keyof typeof STATUS_COLORS].text }]}>
              {STATUS_LABELS[game.bgg_status as keyof typeof STATUS_LABELS] ?? game.bgg_status}
            </Text>
          </View>
        ) : null}

        {ownedBy.length > 0 ? (
          <View style={s.ownedBy} accessible accessibilityLabel={`Owned by ${ownedBy.join(', ')}`}>
            <Ionicons name="people-outline" size={16} color={DS.blue700} />
            <Text style={s.ownedByTxt}>Owned by {ownedBy.join(', ')}</Text>
          </View>
        ) : null}

        {/* "Not played yet" — only when the user marked it; logging a play clears it. */}
        {game.own === 1 && game.is_unplayed ? (
          <View style={[s.banner, { backgroundColor: DS.card2 }]} accessible={true} accessibilityLabel="Not played yet. Log a play to clear this.">
            <Ionicons name="sparkles-outline" size={16} color="#FFFFFF" />
            <Text style={[s.bannerTxt, { color: '#FFFFFF' }]}>Not played yet</Text>
            <Text style={[s.bannerSub, { color: '#FFFFFF' }]}>Log a play to clear</Text>
          </View>
        ) : null}

        {/* Actions */}
        <View style={s.actions}>
          {game.own !== 1 ? null : loan
            ? <TouchableOpacity style={s.actionBtnOutline} onPress={checkIn} accessibilityRole="button" accessibilityLabel={`Check in ${game.name}`}>
                <Ionicons name="return-down-back" size={18} color={DS.ink900} />
                <Text style={s.actionTxtOutline}>Check In</Text>
              </TouchableOpacity>
            : canCheckoutHere
            ? <TouchableOpacity
                style={s.actionBtnPrimary}
                onPress={() => setCheckoutOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Check out ${game.name}`}>
                <Ionicons name="arrow-forward-circle" size={18} color="#fff" />
                <Text style={s.actionTxtPrimary}>Check Out</Text>
              </TouchableOpacity>
            : <View style={[s.actionBtnOutline, { opacity: 0.7 }]}>
                <Ionicons name="lock-closed-outline" size={16} color={DS.ink500} />
                <Text style={[s.actionTxtOutline, { color: DS.ink500 }]}>Not in your collection</Text>
              </View>}
          <TouchableOpacity style={s.actionBtnOutline} onPress={() => { if (!logPlayOpen) setPlayDate(today); setLogPlayOpen(true); }} accessibilityRole="button" accessibilityLabel="Log a play for this game">
            <Ionicons name="trophy" size={18} color={DS.ink900} />
            <Text style={s.actionTxtOutline}>Log Play</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.actionBtnOutline, !!game.is_favorite && s.actionBtnFav]}
            onPress={() => { db.setFavorite(bggId, !game.is_favorite); changed(); }}
            accessibilityRole="button"
            accessibilityLabel={game.is_favorite ? 'Remove from favorites' : 'Add to favorites'}>
            <Text style={{ fontSize: 16, color: game.is_favorite ? DS.starFill : DS.ink500 }} accessible={false}>{game.is_favorite ? '★' : '☆'}</Text>
            <Text style={[s.actionTxtOutline, !!game.is_favorite && { color: DS.starText }]}>
              {game.is_favorite ? 'Unfavorite' : 'Favorite'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.actionBtnOutline} onPress={openEditGame} accessibilityRole="button" accessibilityLabel="Edit game details">
            <Ionicons name="pencil-outline" size={18} color={DS.ink900} />
            <Text style={s.actionTxtOutline}>Edit</Text>
          </TouchableOpacity>
        </View>

        {/* Tags */}
        {game.tags ? (
          <View style={s.tags}>
            {game.tags.split(',').map((t, i) => (
              <View key={i} style={s.tag}><Text style={s.tagTxt}>{t.trim()}</Text></View>
            ))}
          </View>
        ) : null}

        {/* Expansions you own */}
        {expansions.length > 0 ? (
          <View style={s.card}>
            <Text style={s.sectionTitle}>Expansions You Own</Text>
            {expansions.map(e => (
              <TouchableOpacity key={e.bgg_id} style={s.expansionRow} onPress={() => openGame(e.bgg_id)} accessibilityRole="link" accessibilityLabel={`Open ${e.name}`}>
                <Text style={s.body}>{e.name}</Text>
                <Ionicons name="chevron-forward" size={16} color={DS.ink500} />
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {/* Play history — how many times, and when */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Plays</Text>
          {gamePlays.length === 0 ? (
            <Text style={s.body}>Not played yet. Tap Log Play to record the first one.</Text>
          ) : (
            <>
              <Text style={s.body} accessibilityLabel={`Played ${gamePlays.length} time${gamePlays.length !== 1 ? 's' : ''}, last on ${formatDateUS(gamePlays[0].played_at)}`}>
                {`Played ${gamePlays.length} time${gamePlays.length !== 1 ? 's' : ''} · last ${formatDateUS(gamePlays[0].played_at)}`}
              </Text>
              {gamePlays.slice(0, 10).map(p => (
                <View key={p.id} style={s.expansionRow}>
                  <Text style={s.body}>{formatDateUS(p.played_at)}</Text>
                  {p.winner ? <Text style={s.body}>Winner: {p.winner}</Text> : null}
                </View>
              ))}
              {gamePlays.length > 10 ? <Text style={s.body}>and {gamePlays.length - 10} earlier</Text> : null}
            </>
          )}
        </View>

        {/* Comment */}
        {game.my_comment ? (
          <View style={s.card}>
            <Text style={s.sectionTitle}>Your Note</Text>
            <Text style={s.body}>{game.my_comment}</Text>
          </View>
        ) : null}

        {/* Description */}
        {game.description ? (
          <View style={s.card}>
            <Text style={s.sectionTitle}>Description</Text>
            <Text style={s.body} numberOfLines={6}>{game.description}</Text>
          </View>
        ) : null}

        {/* Details */}
        <View style={s.card}>
          <Text style={s.sectionTitle}>Details</Text>
          {game.categories ? <Text style={s.detailRow}><Text style={s.detailKey}>Categories: </Text>{game.categories}</Text> : null}
          {game.mechanics  ? <Text style={s.detailRow}><Text style={s.detailKey}>Mechanics: </Text>{game.mechanics}</Text>  : null}
          {game.publishers ? <Text style={s.detailRow}><Text style={s.detailKey}>Publisher: </Text>{game.publishers}</Text> : null}
        </View>
      </ScrollView>

      {/* Check-out sheet */}
      <AppModal visible={checkoutOpen} transparent animationType="slide" onRequestClose={closeCheckout} accessibilityViewIsModal={true}>
        <KeyboardAvoidingView style={[s.modalRoot, docked && s.modalRootDocked]} behavior="padding">
        <Pressable style={docked ? s.overlayDocked : s.overlay} disabled={docked} accessible={!docked} onPress={closeCheckout} />
        <SheetBody style={[s.sheet, dockedSheet]}>
          <SheetHandle bar={!docked} />
          <Text style={s.sheetTitle}>Check Out — {game.name}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={s.label}>Friend *</Text>
          <PlayerPicker
            single
            users={users.filter(u => allowedIds.includes(u.id))}
            value={friendName}
            onChange={setFriendName}
            label="Friend"
            placeholder="Tap to select or add a friend…"
            onFriendAdded={load}
          />
          {users.length > 0 && users.filter(u => allowedIds.includes(u.id)).length === 0 && (
            <Text style={s.body}>No current friend can check out this game — it isn't in any claimed
              collection. Type a new name to add a friend who can (friends who claim nothing can borrow
              any game).</Text>
          )}

          <Text style={s.label}>Due Date (optional)</Text>
          <DateInput value={dueDate} onChange={setDueDate} placeholder="Optional" nullable />

          <Text style={s.label}>Notes</Text>
          <TextInput style={s.input} value={coNotes} onChangeText={setCoNotes} placeholder="Optional" placeholderTextColor={DS.ink500} />

          <TouchableOpacity style={s.sheetBtn} onPress={checkOut} accessibilityRole="button" accessibilityLabel="Check Out">
            <Text style={s.sheetBtnTxt}>Check Out</Text>
          </TouchableOpacity>
          </ScrollView>
        </SheetBody>
        </KeyboardAvoidingView>
      </AppModal>

      {/* Log play sheet */}
      <AppModal visible={logPlayOpen} transparent animationType="slide" onRequestClose={closeLogPlay} accessibilityViewIsModal={true}>
        <KeyboardAvoidingView style={[s.modalRoot, docked && s.modalRootDocked]} behavior="padding">
        <Pressable style={docked ? s.overlayDocked : s.overlay} disabled={docked} accessible={!docked} onPress={closeLogPlay} />
        <SheetBody style={[s.sheet, dockedSheet]}>
          <SheetHandle bar={!docked} />
          <Text style={s.sheetTitle}>Log Play — {game.name}</Text>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={s.label}>Date *</Text>
            <DateInput value={playDate} onChange={setPlayDate} />
            <Text style={s.label}>Players</Text>
            <PlayerPicker users={users} value={players} onChange={setPlayers} onFriendAdded={load} />
            <Text style={s.label}>Winner</Text>
            <WinnerPicker players={players} value={winner} onChange={setWinner} />
            <Text style={s.label}>Duration (minutes)</Text>
            <TextInput style={s.input} value={duration} onChangeText={setDuration} keyboardType="number-pad" placeholder="90" placeholderTextColor={DS.ink500} />
            <Text style={s.label}>Scores</Text>
            <TextInput style={s.input} value={playScores} onChangeText={setPlayScores} placeholder='e.g. "Alice: 45, Bob: 37"' placeholderTextColor={DS.ink500} />
            <Text style={s.label}>Notes</Text>
            <TextInput style={s.input} value={playNotes} onChangeText={setPlayNotes} placeholderTextColor={DS.ink500} />
            <TouchableOpacity style={s.sheetBtn} onPress={savePlay} accessibilityRole="button" accessibilityLabel="Save Play">
              <Text style={s.sheetBtnTxt}>Save Play</Text>
            </TouchableOpacity>
          </ScrollView>
        </SheetBody>
        </KeyboardAvoidingView>
      </AppModal>

      {/* Edit Game personal data modal */}
      <AppModal visible={editOpen} transparent animationType="slide" onRequestClose={() => setEditOpen(false)} accessibilityViewIsModal={true}>
        <KeyboardAvoidingView style={[s.modalRoot, docked && s.modalRootDocked]} behavior="padding">
        <Pressable style={docked ? s.overlayDocked : s.overlay} disabled={docked} accessible={!docked} onPress={() => setEditOpen(false)} />
        <SheetBody style={[s.sheet, dockedSheet]}>
          <SheetHandle bar={!docked} />
          <Text style={s.sheetTitle}>Edit — {game.name}</Text>
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={s.label}>My Rating (1–10)</Text>
            <TextInput style={s.input} value={editRating} onChangeText={setEditRating} keyboardType="decimal-pad" placeholder="e.g. 8.5" placeholderTextColor={DS.ink500} />
            <Text style={s.label}>Best At (players)</Text>
            <TextInput style={s.input} value={editBestAt} onChangeText={setEditBestAt} keyboardType="number-pad" placeholder="e.g. 4" placeholderTextColor={DS.ink500} />
            <Text style={s.label}>Tags (comma-separated)</Text>
            <TextInput style={s.input} value={editTags} onChangeText={setEditTags} placeholder="Family, Strategy, Filler" placeholderTextColor={DS.ink500} />
            <Text style={s.label}>My Note / Comment</Text>
            <TextInput
              style={[s.input, { height: 90, textAlignVertical: 'top' }]}
              value={editComment}
              onChangeText={setEditComment}
              placeholder="Your thoughts on this game…"
              placeholderTextColor={DS.ink500}
              multiline
            />
            <TouchableOpacity
              style={s.toggleRow}
              onPress={() => setEditInsert(v => !v)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: editInsert }}
              accessibilityLabel="Has 3D insert"
            >
              <Text style={s.toggleLbl}>Has 3D Insert</Text>
              <Ionicons name={editInsert ? 'checkbox' : 'square-outline'} size={24} color={editInsert ? DS.blue600 : DS.ink500} />
            </TouchableOpacity>
            {editStatus === 'own' && !editHasPlays ? (
              <TouchableOpacity
                style={s.toggleRow}
                onPress={() => setEditUnplayed(v => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: editUnplayed }}
                accessibilityLabel="Not played yet"
              >
                <Text style={s.toggleLbl}>Not played yet</Text>
                <Ionicons name={editUnplayed ? 'checkbox' : 'square-outline'} size={24} color={editUnplayed ? DS.blue600 : DS.ink500} />
              </TouchableOpacity>
            ) : null}
            <Text style={s.label}>Cooperative or Competitive</Text>
            <View style={s.coopRow}>
              {([['Unset', null], ['Cooperative', 1], ['Competitive', 0]] as const).map(([label, val]) => (
                <TouchableOpacity
                  key={label}
                  style={[s.coopChip, editCoop === val && s.coopChipActive]}
                  onPress={() => setEditCoop(val)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: editCoop === val }}
                  accessibilityLabel={label}
                >
                  <Text style={[s.coopChipTxt, editCoop === val && s.coopChipTxtActive]}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={s.label}>Collection</Text>
            <View style={s.coopRow}>
              {/* Every status gets its own color here too, matching the
                  read-only badges and the add-game StatusPicker. */}
              {(['own', ...STATUS_FLAGS.filter(f => f !== 'own')] as const).map(val => {
                const c = STATUS_COLORS[val];
                const active = editStatus === val;
                return (
                  <TouchableOpacity
                    key={val}
                    style={[s.coopChip, { backgroundColor: c.bg, borderColor: active ? c.text : 'transparent' }]}
                    onPress={() => setEditStatus(active ? null : val)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={STATUS_LABELS[val]}
                  >
                    <Text style={[s.coopChipTxt, { color: c.text }, active && s.coopChipTxtActive]}>{STATUS_LABELS[val]}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={s.btnRow}>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setEditOpen(false)} accessibilityRole="button" accessibilityLabel="Cancel">
                <Text style={s.cancelBtnTxt}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.saveBtn} onPress={saveGameEdit} accessibilityRole="button" accessibilityLabel="Save">
                <Text style={s.saveBtnTxt}>Save</Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity style={s.removeBtn} onPress={removeGame} accessibilityRole="button" accessibilityLabel="Remove from Library">
              <Ionicons name="trash-outline" size={16} color={DS.dangerSolid} />
              <Text style={s.removeBtnTxt}>Remove from Library</Text>
            </TouchableOpacity>
          </ScrollView>
        </SheetBody>
        </KeyboardAvoidingView>
      </AppModal>
    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  container:        { flex: 1, backgroundColor: DS.bg },
  back:             { flexDirection: 'row', alignItems: 'center', gap: SP.xs, paddingHorizontal: SP.lg, paddingTop: 52, paddingBottom: SP.md, backgroundColor: DS.hdr, borderBottomWidth: 4, borderBottomColor: DS.stripe },
  paneBar:          { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: SP.lg, paddingTop: SP.sm },
  backTxt:          { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  scroll:           { padding: SP.lg, gap: SP.md },
  headerRow:        { flexDirection: 'row', gap: SP.md, backgroundColor: DS.surface, borderRadius: R.lg, padding: SP.md, borderWidth: 1, borderColor: DS.line200, shadowColor: 'rgba(16,32,47,0.08)', shadowOffset: { width: 0, height: 1 }, shadowRadius: 3, shadowOpacity: 1, elevation: 1 },
  thumbWrap:        { position: 'relative', width: 104, height: 132 },
  thumb:            { width: 104, height: 132, borderRadius: R.md, resizeMode: 'contain', backgroundColor: DS.line100 },
  thumbPlaceholder: { backgroundColor: DS.blue050, alignItems: 'center', justifyContent: 'center' },
  camOverlay:       { position: 'absolute', bottom: SP.xs, right: SP.xs, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: R.md, padding: 3 },
  headerInfo:       { flex: 1 },
  title:            { fontSize: 16, fontWeight: '700', color: DS.ink900, marginBottom: SP.xs, lineHeight: 22 },
  meta:             { fontSize: 12, color: DS.ink600, marginTop: 2 },
  ownedBy:          { flexDirection: 'row', alignItems: 'center', gap: SP.sm, paddingHorizontal: SP.xs },
  ownedByTxt:       { flex: 1, fontSize: 14, fontWeight: '600', color: DS.blue700 },
  banner:           { flexDirection: 'row', alignItems: 'center', gap: SP.sm, borderRadius: R.md, paddingHorizontal: SP.md, paddingVertical: SP.sm },
  statusDot:        { width: 7, height: 7, borderRadius: R.pill },
  bannerTxt:        { fontSize: 13, fontWeight: '600', flex: 1 },
  bannerSub:        { fontSize: 12, fontWeight: '400' },
  actions:          { flexDirection: 'row', gap: SP.sm, flexWrap: 'wrap' },
  actionBtnPrimary: { flexDirection: 'row', alignItems: 'center', gap: SP.sm, backgroundColor: DS.blue600, borderRadius: R.md, paddingHorizontal: SP.md, paddingVertical: 11 },
  actionTxtPrimary: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  actionBtnOutline: { flexDirection: 'row', alignItems: 'center', gap: SP.sm, backgroundColor: DS.surface, borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, paddingHorizontal: SP.md, paddingVertical: 11 },
  actionTxtOutline: { color: DS.ink900, fontWeight: '600', fontSize: 14 },
  actionBtnFav:     { borderColor: DS.starFill, backgroundColor: '#FFFBF0' },
  tags:             { flexDirection: 'row', flexWrap: 'wrap', gap: SP.sm },
  tag:              { backgroundColor: DS.blue050, borderRadius: R.pill, paddingHorizontal: SP.md, paddingVertical: SP.xs },
  tagTxt:           { color: DS.blue700, fontSize: 12, fontWeight: '600' },
  card:             { backgroundColor: DS.surface, borderRadius: R.lg, padding: SP.md, borderWidth: 1, borderColor: DS.line200, shadowColor: 'rgba(16,32,47,0.08)', shadowOffset: { width: 0, height: 1 }, shadowRadius: 3, shadowOpacity: 1, elevation: 1 },
  sectionTitle:     { fontSize: 15, fontWeight: '700', color: DS.navy900, marginBottom: SP.sm },
  body:             { fontSize: 14, color: DS.ink600, lineHeight: 21 },
  expansionRow:     { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: SP.sm, borderBottomWidth: 1, borderBottomColor: DS.line100 },
  detailRow:        { fontSize: 14, color: DS.ink900, marginBottom: SP.xs, lineHeight: 20 },
  detailKey:        { fontWeight: '600', color: DS.ink500 },
  empty:            { textAlign: 'center', color: DS.ink500, marginTop: 80, fontSize: 15 },
  modalRoot:        { flex: 1 },
  overlay:          { flex: 1, backgroundColor: 'rgba(11,26,42,0.35)' },
  modalRootDocked:  { flexDirection: 'row-reverse' },
  overlayDocked:    { flex: 1, backgroundColor: 'rgba(11,26,42,0.06)' },
  sheet:            { backgroundColor: DS.surface, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: SP.lg, paddingBottom: 44, maxHeight: '85%' },
  sheetGrab:        { width: 40, height: 5, backgroundColor: DS.line200, borderRadius: R.pill, alignSelf: 'center', marginBottom: SP.md },
  sheetTitle:       { fontSize: 17, fontWeight: '700', marginBottom: SP.lg, color: DS.ink900 },
  label:            { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: SP.xs, color: DS.ink600 },
  input:            { borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, padding: SP.md, fontSize: 15, marginBottom: SP.md, color: DS.ink900, backgroundColor: DS.surface },
  sheetBtn:         { backgroundColor: DS.blue600, borderRadius: R.md, padding: SP.md, alignItems: 'center', marginTop: SP.xs, marginBottom: SP.sm },
  sheetBtnTxt:      { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  toggleRow:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: SP.sm, marginBottom: SP.md },
  toggleLbl:        { fontSize: 15, color: DS.ink900, fontWeight: '500' },
  coopRow:          { flexDirection: 'row', gap: SP.sm, marginBottom: SP.md },
  coopChip:         { flex: 1, paddingVertical: SP.sm + 2, borderRadius: R.pill, backgroundColor: DS.surface, borderWidth: 1, borderColor: DS.line200, alignItems: 'center' },
  coopChipActive:   { backgroundColor: DS.blue050, borderColor: '#B9D3F2' },
  coopChipTxt:      { fontSize: 13, fontWeight: '600', color: DS.ink600 },
  coopChipTxtActive:{ color: DS.blue700 },
  btnRow:           { flexDirection: 'row', gap: SP.md, marginTop: SP.sm, marginBottom: SP.sm },
  cancelBtn:        { flex: 1, backgroundColor: DS.bg, borderWidth: 1, borderColor: DS.line200, borderRadius: R.md, padding: SP.md, alignItems: 'center' },
  cancelBtnTxt:     { color: DS.ink600, fontWeight: '600', fontSize: 14 },
  saveBtn:          { flex: 1, backgroundColor: DS.blue600, borderRadius: R.md, padding: SP.md, alignItems: 'center' },
  saveBtnTxt:       { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  removeBtn:        { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: SP.xs, padding: SP.md, marginTop: SP.xs },
  removeBtnTxt:     { color: DS.dangerSolid, fontWeight: '600', fontSize: 14 },
});
