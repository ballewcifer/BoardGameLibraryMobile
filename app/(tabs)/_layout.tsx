import { useRef, useState, useCallback, useMemo } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, BackHandler } from 'react-native';
import { useFocusEffect } from 'expo-router';
import PagerView from 'react-native-pager-view';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import DashboardScreen from './index';
import GamesScreen     from './games';
import MembersScreen   from './members';
import HistoryScreen   from './history';
import PlaysScreen     from './plays';
import { useTheme, type Palette } from '../../lib/theme';
import { runBackHandlers } from '../../lib/backStack';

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
  dangerText: '#B3261E', dangerBg:'#FCEBEA',dangerSolid:'#C62828',
  infoText:   '#0F52A3', infoBg: '#E7F0FB',
  starText:   '#835D00', starFill:'#F2A900',
};

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

const TABS = [
  { name: 'Dashboard', icon: 'bar-chart' as const, Component: DashboardScreen },
  { name: 'Games',     icon: 'dice'      as const, Component: GamesScreen },
  { name: 'Friends',   icon: 'people'    as const, Component: MembersScreen },
  { name: 'Plays',     icon: 'trophy'    as const, Component: PlaysScreen },
  { name: 'Lending',   icon: 'swap-horizontal' as const, Component: HistoryScreen },
];

export default function TabLayout() {
  const DS = useTheme();
  const s  = useMemo(() => makeStyles(DS), [DS]);
  const pagerRef               = useRef<PagerView>(null);
  const [activeIndex, setActive] = useState(0);
  const activeRef              = useRef(0);
  const historyRef             = useRef<number[]>([]);   // tabs visited before this one, for Back
  const insets                 = useSafeAreaInsets();

  // Every tab change (tap, swipe, or a Dashboard shortcut) goes through here so Back can retrace it.
  const changeTab = useCallback((i: number, record = true) => {
    if (i === activeRef.current) return;
    if (record) historyRef.current = [...historyRef.current.slice(-29), activeRef.current];
    activeRef.current = i;
    setActive(i);
  }, []);

  const goTo = useCallback((i: number) => {
    pagerRef.current?.setPage(i);
    changeTab(i);
  }, [changeTab]);

  // Android Back: a screen's own sub-view first, then the previous tab, then (on the first
  // tab with nothing left to retrace) the normal behavior of leaving the app. Only live while
  // the tabs are on top, so Back on a pushed screen (game details, add game) still pops it.
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (runBackHandlers()) return true;
      const prev = historyRef.current[historyRef.current.length - 1];
      if (prev === undefined) return false;
      historyRef.current = historyRef.current.slice(0, -1);
      pagerRef.current?.setPage(prev);
      changeTab(prev, false);
      return true;
    });
    return () => sub.remove();
  }, [changeTab]));

  return (
    <View style={s.root}>
      <StatusBar style="light" />

      {/* Navy status-bar spacer — fills the area behind the status bar */}
      <View style={{ height: insets.top, backgroundColor: DS.hdr }} />

      <PagerView
        ref={pagerRef}
        style={s.pager}
        initialPage={0}
        onPageSelected={e => changeTab(e.nativeEvent.position)}
        overScrollMode="never"
      >
        {TABS.map(({ name, Component }, i) => (
          <View key={name} style={s.page}>
            {i === 0
              ? <DashboardScreen isActive={activeIndex === 0} navigate={goTo} />
              : <Component isActive={activeIndex === i} />}
          </View>
        ))}
      </PagerView>

      {/* Bottom tab bar */}
      <View style={[s.tabBar, { paddingBottom: insets.bottom || SP.sm }]}>
        {TABS.map(({ name, icon }, i) => {
          const active = activeIndex === i;
          return (
            <TouchableOpacity
              key={name}
              style={s.tabItem}
              onPress={() => goTo(i)}
              accessibilityRole="tab"
              accessibilityLabel={name}
              accessibilityState={{ selected: active }}
            >
              {active && <View style={s.tabIndicator} />}
              <Ionicons
                name={active ? icon : `${icon}-outline` as any}
                size={24}
                color={active ? DS.surface : 'rgba(255,255,255,0.82)'}
              />
              <Text style={[s.tabLabel, active && s.tabLabelActive]}>{name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  root:           { flex: 1, backgroundColor: DS.hdr },
  pager:          { flex: 1, backgroundColor: DS.bg },
  page:           { flex: 1 },
  tabBar: {
    flexDirection:    'row',
    backgroundColor:  DS.ftr,
    borderTopWidth:   1,
    borderTopColor:   'rgba(255,255,255,0.14)',
  },
  tabIndicator: { position: 'absolute', top: 0, left: '22%', right: '22%', height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: DS.stripe },
  tabItem: {
    flex:           1,
    alignItems:     'center',
    paddingTop:     SP.sm,
    paddingBottom:  SP.xs / 2,
  },
  tabLabel: {
    fontSize:   10,
    color:      'rgba(255,255,255,0.82)',
    marginTop:  SP.xs / 2,
    fontWeight: '400',
  },
  tabLabelActive: {
    color:      DS.surface,
    fontWeight: '600',
  },
});