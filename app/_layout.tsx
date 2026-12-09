import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Sentry from '@sentry/react-native';
import { initDb, ensureCollectionMigration } from '../lib/db';
import { loadSettings, saveSettings } from '../lib/settings';
import { runBggSync } from '../lib/sync';
import { ThemeProvider, useTheme } from '../lib/theme';
import { useKeepOutRight } from '../lib/layout';
import OnboardingSplash from '../components/OnboardingSplash';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// DSN is a public client identifier, not a secret — safe to read from an
// EXPO_PUBLIC_ var and bundle into the app (same pattern as EXPO_PUBLIC_BGG_TOKEN).
Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  // Captures unhandled JS exceptions and native crashes automatically.
  // Without a DSN (e.g. a dev build with no .env), this is a silent no-op.
  enableAutoSessionTracking: true,
  tracesSampleRate: 1.0,
});

// Runs at module load, before any screen mounts. Screens like the Dashboard
// query the DB synchronously as soon as they mount (via useFocusEffect), and
// child effects fire before a parent's useEffect in the same commit — so on
// a fresh install, calling initDb() from RootLayout's own useEffect raced
// against those queries and could crash with "no such table" on first launch.
initDb();

function RootLayout() {
  // null = not yet determined (avoids flashing the splash for returning users
  // while settings load, which is async and can't be known before first paint)
  const [showOnboarding, setShowOnboarding] = useState<boolean | null>(null);

  useEffect(() => {
    loadSettings().then(s => {
      setShowOnboarding(!s.onboarding_seen);
      // Backfill an existing single-collection library into one named collection
      ensureCollectionMigration(s.bgg_username || '', s.bgg_username || 'My Collection');
      // Sync automatically at most once a day when a BGG username is
      // configured, instead of requiring a manual tap every time — silent,
      // best-effort, and never blocks the UI.
      const stale = !s.last_bgg_sync || (Date.now() - new Date(s.last_bgg_sync).getTime()) > ONE_DAY_MS;
      if (s.bgg_username && stale) {
        runBggSync().catch(() => {});
      }
    });
    // Fix any protocol-relative URLs stored before the https normalisation fix
    import('../lib/db').then(d => d.fixProtocolRelativeUrls());
  }, []);

  const dismissOnboarding = () => {
    setShowOnboarding(false);
    loadSettings().then(s => saveSettings({ ...s, onboarding_seen: true }));
  };

  return (
    <Sentry.ErrorBoundary fallback={ErrorFallback}>
      <ThemeProvider>
        <StatusBar style="light" />
        <KeepOutShell><Stack screenOptions={{ headerShown: false }} /></KeepOutShell>
        <OnboardingSplash visible={!!showOnboarding} onDismiss={dismissOnboarding} />
      </ThemeProvider>
    </Sentry.ErrorBoundary>
  );
}

/** Keeps the app clear of the iPhone Duo's floating clock and battery panel (see lib/layout.ts).
 * The strip it leaves is the page colour, so the system's dark text on it stays readable. */
function KeepOutShell({ children }: { children: React.ReactNode }) {
  const DS = useTheme();
  const right = useKeepOutRight();
  return <View style={{ flex: 1, backgroundColor: DS.bg, paddingRight: right }}>{children}</View>;
}

function ErrorFallback({ resetError }: { resetError: () => void }) {
  return (
    <View style={fallbackStyles.container}>
      <Text style={fallbackStyles.emoji}>🎲</Text>
      <Text style={fallbackStyles.title}>Something went wrong</Text>
      <Text style={fallbackStyles.body}>
        The app hit an unexpected error. It's been reported automatically — tap below to try again.
      </Text>
      <TouchableOpacity style={fallbackStyles.button} onPress={resetError} accessibilityRole="button" accessibilityLabel="Try again">
        <Text style={fallbackStyles.buttonText}>Try Again</Text>
      </TouchableOpacity>
    </View>
  );
}

const fallbackStyles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#F4F6F8' },
  emoji: { fontSize: 48, marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '700', color: '#16202B', marginBottom: 8, textAlign: 'center' },
  body: { fontSize: 14, color: '#51606E', textAlign: 'center', marginBottom: 24, lineHeight: 20 },
  button: { backgroundColor: '#1366C9', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});

export default Sentry.wrap(RootLayout);
