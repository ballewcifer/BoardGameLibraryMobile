/**
 * Centralised design tokens + 10 colour themes (parity with desktop/web).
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
}

// Neutrals, status, and star colours are constant across themes.
const NEUTRALS = {
  ink900: '#16202B', ink600: '#51606E', ink500: '#6B7785',
  line200: '#D9E0E7', line100: '#EAEEF2', surface: '#FFFFFF', bg: '#F4F6F8',
  okText: '#1E6E32', okBg: '#E6F4EA', okSolid: '#2E7D32',
  warnText: '#8A5300', warnBg: '#FFF3E0', warnSolid: '#B26A00',
  dangerText: '#B3261E', dangerBg: '#FCEBEA', dangerSolid: '#C62828',
  infoText: '#0F52A3', infoBg: '#E7F0FB',
  starText: '#B07A00', starFill: '#F2A900',
};

type Brand = Pick<Palette, 'navy900' | 'navy800' | 'navy700' | 'blue600' | 'blue700' | 'blue800' | 'blue050'>;

const BRAND: Record<string, Brand> = {
  'Classic Navy': { navy900: '#0E2A47', navy800: '#13395F', navy700: '#1B4B79', blue600: '#1366C9', blue700: '#0F52A3', blue800: '#0B3F80', blue050: '#E7F0FB' },
  'Ocean':        { navy900: '#0A2A43', navy800: '#0E3D5F', navy700: '#12527E', blue600: '#1488D6', blue700: '#106BA8', blue800: '#0C527F', blue050: '#E4F1FB' },
  'Teal':         { navy900: '#0B2E33', navy800: '#10464D', navy700: '#155E67', blue600: '#0E8C99', blue700: '#0B6E78', blue800: '#08545C', blue050: '#E4F4F5' },
  'Forest':       { navy900: '#10331F', navy800: '#16492C', navy700: '#1C5E39', blue600: '#1F8A4C', blue700: '#176B3A', blue800: '#11512C', blue050: '#E6F4EA' },
  'Slate':        { navy900: '#1C2530', navy800: '#2A3744', navy700: '#384857', blue600: '#3D6FA5', blue700: '#305885', blue800: '#244468', blue050: '#E9EFF6' },
  'Indigo':       { navy900: '#1A1F4E', navy800: '#262C6E', navy700: '#33398E', blue600: '#3D47C4', blue700: '#30389B', blue800: '#252C79', blue050: '#E9EAF9' },
  'Purple':       { navy900: '#2A1240', navy800: '#3E1B5E', navy700: '#52247B', blue600: '#7A33C9', blue700: '#5F28A0', blue800: '#491E7C', blue050: '#F0E9FB' },
  'Burgundy':     { navy900: '#3A1220', navy800: '#561B2F', navy700: '#73243E', blue600: '#B3264C', blue700: '#8E1E3D', blue800: '#6E172F', blue050: '#FBE9EE' },
  'Crimson':      { navy900: '#3F0F15', navy800: '#5E171F', navy700: '#7D202B', blue600: '#C62434', blue700: '#9C1C29', blue800: '#79151F', blue050: '#FBE8EA' },
  'Bronze':       { navy900: '#3A2A0E', navy800: '#574016', navy700: '#74561E', blue600: '#B5832A', blue700: '#8E6620', blue800: '#6E4F19', blue050: '#F7EFDF' },
  // Accessible: maximum contrast (black bar + vivid blue accent)
  'High Contrast':     { navy900: '#000000', navy800: '#1A1A1A', navy700: '#333333', blue600: '#0B57D0', blue700: '#0842A0', blue800: '#063078', blue050: '#E8F0FE' },
  // Accessible: Okabe-Ito blue — distinguishable for common colour blindness
  'Colour-blind Safe': { navy900: '#00344A', navy800: '#004C6B', navy700: '#00638C', blue600: '#0072B2', blue700: '#005B8F', blue800: '#00466E', blue050: '#E1F0F8' },
};

export const THEME_NAMES = Object.keys(BRAND);

export function paletteFor(name: string): Palette {
  return { ...NEUTRALS, ...(BRAND[name] || BRAND['Classic Navy']) };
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
