/**
 * Centralised design tokens + 12 colour themes (parity with desktop/web).
 * Screens call `useTheme()` to get the active palette and build their styles
 * with `useMemo(() => makeStyles(DS), [DS])`, so a theme switch re-skins live.
 */
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface Palette {
  navy900: string; navy800: string; navy700: string;
  blue600: string; blue700: string; blue800: string; blue050: string;
  ink900: string; ink600: string; ink500: string;
  line200: string; line100: string; surface: string; bg: string;
  okText: string; okBg: string; okSolid: string;
  warnText: string; warnBg: string; warnSolid: string;
  dangerText: string; dangerBg: string; dangerSolid: string;
  infoText: string; infoBg: string;
  starText: string; starFill: string;
  // Per-theme extras: header/footer bars, dashboard card colours, accent stripe
  hdr: string; ftr: string; card1: string; card2: string; card3: string; card4: string; stripe: string;
}

// Ink, surface, status, and star colours are constant across themes; bg/line tints follow the theme.
// Every text colour here reads at 4.5:1 or better (WCAG AA) on each theme's backgrounds, and each
// theme's accent (blue600) does too on white, its page background and its pale tint (blue050).
const NEUTRALS = {
  ink900: '#16202B', ink600: '#51606E', ink500: '#5A6674',
  line200: '#D9E0E7', line100: '#EAEEF2', surface: '#FFFFFF', bg: '#F4F6F8',
  okText: '#1E6E32', okBg: '#E6F4EA', okSolid: '#2E7D32',
  warnText: '#8A5300', warnBg: '#FFF3E0', warnSolid: '#B26A00',
  dangerText: '#B3261E', dangerBg: '#FCEBEA', dangerSolid: '#C62828',
  infoText: '#0F52A3', infoBg: '#E7F0FB',
  starText: '#835D00', starFill: '#F2A900',
};

type Brand = Pick<Palette, 'navy900' | 'navy800' | 'navy700' | 'blue600' | 'blue700' | 'blue800' | 'blue050'>;

const BRAND: Record<string, Brand> = {
  'Classic Navy': { navy900: '#0E2A47', navy800: '#13395F', navy700: '#1B4B79', blue600: '#1366C9', blue700: '#0F52A3', blue800: '#0B3F80', blue050: '#E7F0FB' },
  'Ocean':        { navy900: '#0A2A43', navy800: '#0E3D5F', navy700: '#12527E', blue600: '#1070AF', blue700: '#106BA8', blue800: '#0C527F', blue050: '#E4F1FB' },
  'Teal':         { navy900: '#0B2E33', navy800: '#10464D', navy700: '#155E67', blue600: '#0C7782', blue700: '#0B6E78', blue800: '#08545C', blue050: '#E4F4F5' },
  'Forest':       { navy900: '#10331F', navy800: '#16492C', navy700: '#1C5E39', blue600: '#1C7C44', blue700: '#176B3A', blue800: '#11512C', blue050: '#E6F4EA' },
  'Slate':        { navy900: '#1C2530', navy800: '#2A3744', navy700: '#384857', blue600: '#3D6FA5', blue700: '#305885', blue800: '#244468', blue050: '#E9EFF6' },
  'Indigo':       { navy900: '#1A1F4E', navy800: '#262C6E', navy700: '#33398E', blue600: '#3D47C4', blue700: '#30389B', blue800: '#252C79', blue050: '#E9EAF9' },
  'Purple':       { navy900: '#2A1240', navy800: '#3E1B5E', navy700: '#52247B', blue600: '#7A33C9', blue700: '#5F28A0', blue800: '#491E7C', blue050: '#F0E9FB' },
  'Burgundy':     { navy900: '#3A1220', navy800: '#561B2F', navy700: '#73243E', blue600: '#B3264C', blue700: '#8E1E3D', blue800: '#6E172F', blue050: '#FBE9EE' },
  'Crimson':      { navy900: '#3F0F15', navy800: '#5E171F', navy700: '#7D202B', blue600: '#C62434', blue700: '#9C1C29', blue800: '#79151F', blue050: '#FBE8EA' },
  'Bronze':       { navy900: '#3A2A0E', navy800: '#574016', navy700: '#74561E', blue600: '#8B6520', blue700: '#8E6620', blue800: '#6E4F19', blue050: '#F7EFDF' },
  // Accessible: maximum contrast (black bar + vivid blue accent)
  'High Contrast':     { navy900: '#000000', navy800: '#1A1A1A', navy700: '#333333', blue600: '#0B57D0', blue700: '#0842A0', blue800: '#063078', blue050: '#E8F0FE' },
  // Accessible: Okabe-Ito blue — distinguishable for common colour blindness
  'Colour-blind Safe': { navy900: '#00344A', navy800: '#004C6B', navy700: '#00638C', blue600: '#006FAD', blue700: '#005B8F', blue800: '#00466E', blue050: '#E1F0F8' },
};

type Extra = Pick<Palette, 'hdr' | 'ftr' | 'card1' | 'card2' | 'card3' | 'card4' | 'stripe' | 'bg' | 'line100' | 'line200'>;

// Derived from each theme's brand hue (identical values on desktop/web). Cards stay in the
// theme's colour neighbourhood; white text on every card is >= 4.5:1.
const EXTRA: Record<string, Extra> = {
  'Classic Navy':     { hdr: '#1B4B79', ftr: '#1B4B79', card1: '#1B4B79', card2: '#5B55CD', card3: '#226F72', card4: '#8D3EC6', stripe: '#6C5AE2', bg: '#F3F6F9', line100: '#EAEDF0', line200: '#D6DBE1' },
  'Ocean':            { hdr: '#12527E', ftr: '#12527E', card1: '#12527E', card2: '#4D5ACB', card3: '#21726A', card4: '#7F46C9', stripe: '#5A5CE2', bg: '#F3F7F9', line100: '#EAEEF0', line200: '#D6DCE1' },
  'Teal':             { hdr: '#155E67', ftr: '#155E67', card1: '#155E67', card2: '#3467B2', card3: '#217352', card4: '#6455CE', stripe: '#5A86E2', bg: '#F3F8F9', line100: '#EAF0F0', line200: '#D6E0E1' },
  'Forest':           { hdr: '#1C5E39', ftr: '#1C5E39', card1: '#1C5E39', card2: '#2E706B', card3: '#357430', card4: '#3B6A91', stripe: '#5AE1E2', bg: '#F3F9F6', line100: '#EAF0ED', line200: '#D6E1DA' },
  'Slate':            { hdr: '#384857', ftr: '#384857', card1: '#384857', card2: '#5E5CB2', card3: '#346E6F', card4: '#8250AA', stripe: '#685AE2', bg: '#F3F6F9', line100: '#EAEDF0', line200: '#D6DBE1' },
  'Indigo':           { hdr: '#33398E', ftr: '#33398E', card1: '#33398E', card2: '#7952AD', card3: '#416B8B', card4: '#954899', stripe: '#9F5AE2', bg: '#F3F4F9', line100: '#EAEAF0', line200: '#D6D6E1' },
  'Purple':           { hdr: '#52247B', ftr: '#52247B', card1: '#52247B', card2: '#9A449C', card3: '#5C5EB8', card4: '#A34775', stripe: '#E25ADA', bg: '#F6F3F9', line100: '#EDEAF0', line200: '#DBD6E1' },
  'Burgundy':         { hdr: '#73243E', ftr: '#73243E', card1: '#73243E', card2: '#99523D', card3: '#A4428D', card4: '#75642F', stripe: '#E2855A', bg: '#F9F3F5', line100: '#F0EAEC', line200: '#E1D6D9' },
  'Crimson':          { hdr: '#7D202B', ftr: '#7D202B', card1: '#7D202B', card2: '#915A36', card3: '#A73E7D', card4: '#6C6728', stripe: '#E29C5A', bg: '#F9F3F4', line100: '#F0EAEB', line200: '#E1D6D7' },
  'Bronze':           { hdr: '#74561E', ftr: '#74561E', card1: '#74561E', card2: '#636C2D', card3: '#9E4F42', card4: '#44702F', stripe: '#C4E25A', bg: '#F9F7F3', line100: '#F0EEEA', line200: '#E1DDD6' },
  'High Contrast':    { hdr: '#333333', ftr: '#333333', card1: '#000000', card2: '#1C5F4D', card3: '#5F1C48', card4: '#824517', stripe: '#FFD54F', bg: '#F5F5F5', line100: '#E6E6E6', line200: '#BDBDBD' },
  'Colour-blind Safe':{ hdr: '#00638C', ftr: '#00638C', card1: '#004C6B', card2: '#26826A', card3: '#D02597', card4: '#5F391C', stripe: '#5A62E2', bg: '#F3F7F9', line100: '#EAEEF0', line200: '#D6DDE1' },
};

export const THEME_NAMES = Object.keys(BRAND);

export function paletteFor(name: string): Palette {
  const n = BRAND[name] ? name : 'Classic Navy';
  return { ...NEUTRALS, ...BRAND[n], ...EXTRA[n] };
}

interface ThemeCtx { name: string; palette: Palette; setTheme: (n: string) => void; }
const ThemeContext = createContext<ThemeCtx>({
  name: 'Classic Navy', palette: paletteFor('Classic Navy'), setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [name, setName] = useState('Classic Navy');
  useEffect(() => {
    AsyncStorage.getItem('ui_theme').then(v => { if (v && BRAND[v]) setName(v); }).catch(() => {});
  }, []);
  const setTheme = useCallback((n: string) => {
    if (!BRAND[n]) return;
    setName(n);
    AsyncStorage.setItem('ui_theme', n).catch(() => {});
  }, []);
  return React.createElement(
    ThemeContext.Provider,
    { value: { name, palette: paletteFor(name), setTheme } },
    children,
  );
}

export function useTheme(): Palette { return useContext(ThemeContext).palette; }
export function useThemeControls(): ThemeCtx { return useContext(ThemeContext); }
