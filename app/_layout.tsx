import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { initDb, ensureCollectionMigration } from '../lib/db';
import { loadSettings } from '../lib/settings';
import { ThemeProvider } from '../lib/theme';

export default function RootLayout() {
  useEffect(() => {
    initDb();
    // Backfill an existing single-collection library into one named collection
    loadSettings().then(s =>
      ensureCollectionMigration(s.bgg_username || '', s.bgg_username || 'My Collection'));
    // Fix any protocol-relative URLs stored before the https normalisation fix
    import('../lib/db').then(d => d.fixProtocolRelativeUrls());
  }, []);
  return (
    <ThemeProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  );
}
