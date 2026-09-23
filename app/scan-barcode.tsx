import { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Platform, Linking } from 'react-native';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme, type Palette } from '../lib/theme';
import { lookupUpc } from '../lib/upc';

const SP = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
const R  = { sm: 6, md: 10, lg: 14, pill: 999 };

type Status = 'scanning' | 'looking-up' | 'not-found' | 'error';

export default function ScanBarcode() {
  const DS = useTheme();
  const s = useMemo(() => makeStyles(DS), [DS]);
  const [permission, requestPermission] = useCameraPermissions();
  const [status, setStatus] = useState<Status>('scanning');
  const [errorMsg, setErrorMsg] = useState('');
  const lastScannedRef = useRef<string | null>(null);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) {
      requestPermission();
    }
  }, [permission]);

  const goToAddGame = (query?: string, brand?: string) => {
    router.replace(query ? { pathname: '/add-game', params: brand ? { q: query, b: brand } : { q: query } } : '/add-game');
  };

  const onScanned = async (result: BarcodeScanningResult) => {
    if (status !== 'scanning' || lastScannedRef.current === result.data) return;
    lastScannedRef.current = result.data;
    setStatus('looking-up');
    try {
      const found = await lookupUpc(result.data);
      if (found) {
        goToAddGame(found.title, found.brand);
      } else {
        setStatus('not-found');
      }
    } catch (e: any) {
      setErrorMsg(e.message ?? String(e));
      setStatus('error');
    }
  };

  const tryAgain = () => {
    lastScannedRef.current = null;
    setStatus('scanning');
  };

  return (
    <View style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.back} accessibilityRole="button" accessibilityLabel="Back" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={22} color="#fff" />
        </TouchableOpacity>
        <Text style={s.title} accessibilityRole="header">Scan Barcode</Text>
        <View style={s.betaPill} accessible={true} accessibilityLabel="Beta feature">
          <Text style={s.betaPillTxt}>BETA</Text>
        </View>
      </View>

      {!permission ? (
        <View style={s.center} />
      ) : !permission.granted ? (
        <View style={s.center}>
          <Ionicons name="camera-outline" size={48} color={DS.ink500} />
          {permission.canAskAgain ? (
            <>
              <Text style={s.permText}>Camera access is needed to scan a barcode.</Text>
              <TouchableOpacity style={s.primaryBtn} onPress={requestPermission} accessibilityRole="button" accessibilityLabel="Grant camera permission">
                <Text style={s.primaryBtnTxt}>Grant Permission</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={s.permText}>Camera access was denied. Enable it in Settings to scan a barcode.</Text>
              <TouchableOpacity style={s.primaryBtn} onPress={() => Linking.openSettings()} accessibilityRole="button" accessibilityLabel="Open Settings">
                <Text style={s.primaryBtnTxt}>Open Settings</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      ) : (
        <View style={s.cameraWrap}>
          <CameraView
            style={StyleSheet.absoluteFill}
            onBarcodeScanned={status === 'scanning' ? onScanned : undefined}
            barcodeScannerSettings={{ barcodeTypes: ['upc_a', 'upc_e', 'ean13', 'ean8'] }}
          />
          <View style={s.frame} pointerEvents="none" />

          {status === 'looking-up' && (
            <View style={s.overlay}>
              <ActivityIndicator color="#fff" size="large" />
              <Text style={s.overlayText}>Looking up barcode…</Text>
            </View>
          )}

          {status === 'not-found' && (
            <View style={s.overlay}>
              <Text style={s.overlayTitle}>No match found</Text>
              <Text style={s.overlayText}>This barcode isn't in the lookup database. Try again, or search for the game by name instead.</Text>
              <TouchableOpacity style={s.primaryBtn} onPress={tryAgain} accessibilityRole="button" accessibilityLabel="Scan again">
                <Text style={s.primaryBtnTxt}>Scan Again</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.secondaryBtn} onPress={() => goToAddGame()} accessibilityRole="button" accessibilityLabel="Search manually instead">
                <Text style={s.secondaryBtnTxt}>Search Manually</Text>
              </TouchableOpacity>
            </View>
          )}

          {status === 'error' && (
            <View style={s.overlay}>
              <Text style={s.overlayTitle}>Lookup failed</Text>
              <Text style={s.overlayText}>{errorMsg}</Text>
              <TouchableOpacity style={s.primaryBtn} onPress={tryAgain} accessibilityRole="button" accessibilityLabel="Try again">
                <Text style={s.primaryBtnTxt}>Try Again</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.secondaryBtn} onPress={() => goToAddGame()} accessibilityRole="button" accessibilityLabel="Search manually instead">
                <Text style={s.secondaryBtnTxt}>Search Manually</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      {status === 'scanning' && (
        <View style={s.betaNote}>
          <Text style={s.betaNoteTxt}>Barcode scanning is in beta and can't recognize every game. If it misses, search by name.</Text>
        </View>
      )}
      {status === 'scanning' && (
        <TouchableOpacity style={s.manualLink} onPress={() => goToAddGame()} accessibilityRole="button" accessibilityLabel="Type the game name instead">
          <Text style={s.manualLinkTxt}>Type it instead</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const makeStyles = (DS: Palette) => StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: {
    backgroundColor: DS.navy900,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SP.lg,
    paddingBottom: SP.md,
    paddingTop: Platform.OS === 'ios' ? 50 : SP.md,
  },
  back:  { padding: SP.sm, marginRight: SP.sm },
  title: { color: '#fff', fontSize: 17, fontWeight: '700' },
  betaPill: { marginLeft: SP.sm, borderWidth: 1, borderColor: '#fff', borderRadius: R.pill, paddingHorizontal: SP.sm, paddingVertical: 2 },
  betaPillTxt: { color: '#fff', fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  betaNote: { backgroundColor: DS.navy900, paddingHorizontal: SP.lg, paddingTop: SP.md },
  betaNoteTxt: { color: 'rgba(255,255,255,0.85)', fontSize: 12, textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SP.xxxl, backgroundColor: DS.bg, gap: SP.md },
  permText: { fontSize: 14, color: DS.ink600, textAlign: 'center' },
  cameraWrap: { flex: 1 },
  frame: {
    position: 'absolute', top: '30%', left: '12%', right: '12%', height: '25%',
    borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)', borderRadius: R.lg,
  },
  overlay: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(11,26,42,0.92)', padding: SP.xxl, alignItems: 'center', gap: SP.sm,
  },
  overlayTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  overlayText:  { color: 'rgba(255,255,255,0.85)', fontSize: 13, textAlign: 'center', marginBottom: SP.sm },
  primaryBtn:   { backgroundColor: DS.blue600, borderRadius: R.md, paddingVertical: SP.md, paddingHorizontal: SP.xxl, alignSelf: 'stretch', alignItems: 'center' },
  primaryBtnTxt:{ color: '#fff', fontWeight: '700', fontSize: 15 },
  secondaryBtn: { paddingVertical: SP.sm, alignItems: 'center' },
  secondaryBtnTxt: { color: 'rgba(255,255,255,0.85)', fontWeight: '600', fontSize: 14 },
  manualLink:   { backgroundColor: DS.navy900, paddingVertical: SP.md, alignItems: 'center' },
  manualLinkTxt:{ color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: '600' },
});
