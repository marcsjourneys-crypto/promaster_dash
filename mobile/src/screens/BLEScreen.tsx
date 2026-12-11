/** OBD connection screen — supports MFi (classic BT) and BLE transports. */

import React, { useState, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  ActivityIndicator,
  StyleSheet,
  Alert,
  SafeAreaView,
} from 'react-native';
import { colors, fonts } from '../config/theme';
import { useVehicleStore } from '../store/vehicleStore';
import {
  scanForDevices,
  connectToDevice,
  disconnect,
  isConnected,
  getConnectedDeviceName,
  setTransport,
  getTransport,
  type ScannedDevice,
  type TransportType,
} from '../services/obdTransport';
import { initializeAdapter, startPolling, stopPolling, setTransCandidate, getTransCandidate, saveTransCandidate, getLockedProtocol, setTransProvider } from '../services/obdService';
import { scanCandidates, selectBestCandidate, type CandidateResult } from '../services/transTempCandidates';
import { resolveTransPath, latchTransPath } from '../services/transPathResolver';
import { provider62TE, getLast62ScanResult } from '../services/provider62TE';
// TEMPORARY DIAGNOSTIC (948TE probe mode) — see trans948Probe.ts to remove
import { TRANS_PROBE_MODE, run948ProbeSweep } from '../services/trans948Probe';
// TEMPORARY DIAGNOSTIC (body-module address sweep) — see bodySweep.ts to remove
import { BODY_SWEEP_MODE, runBodySweep } from '../services/bodySweep';
import { DIAGNOSTICS_ENABLED } from '../config/diagnostics';

import { dlog } from '../services/debugLog';
import AsyncStorage from '@react-native-async-storage/async-storage';

const LAST_DEVICE_KEY = '@promaster/lastDevice';

interface BLEScreenProps {
  onBack: () => void;
}

export function BLEScreen({ onBack }: BLEScreenProps) {
  const [transport, setTransportState] = useState<TransportType>(getTransport());
  const [scanning, setScanning] = useState(false);
  const [devices, setDevices] = useState<ScannedDevice[]>([]);
  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(isConnected());
  const [connectedName, setConnectedName] = useState(getConnectedDeviceName());
  const [scanningTrans, setScanningTrans] = useState(false);
  const [probing948, setProbing948] = useState(false); // TEMPORARY DIAGNOSTIC (948TE probe)
  const [bodySweeping, setBodySweeping] = useState(false); // TEMPORARY DIAGNOSTIC (body sweep)
  const [transResults, setTransResults] = useState<CandidateResult[]>([]);
  const [adapterSupports29bit, setAdapterSupports29bit] = useState<boolean | null>(null);
  const [savedDevice, setSavedDevice] = useState<ScannedDevice | null>(null);
  const setBleConnected = useVehicleStore((s) => s.setBleConnected);

  // Check connection on mount and load saved device.
  // Force BLE transport — MFi is hidden in this build.
  useEffect(() => {
    if (getTransport() !== 'ble') {
      setTransport('ble');
      setTransportState('ble');
    }
    setConnected(isConnected());
    setConnectedName(getConnectedDeviceName());
    AsyncStorage.getItem(LAST_DEVICE_KEY).then((raw) => {
      if (raw) {
        try { setSavedDevice(JSON.parse(raw)); } catch {}
      }
    });
  }, []);

  const handleToggleTransport = useCallback(() => {
    const next: TransportType = transport === 'mfi' ? 'ble' : 'mfi';
    setTransport(next);
    setTransportState(next);
    setDevices([]);
  }, [transport]);

  const handleScan = useCallback(async () => {
    setDevices([]);
    setScanning(true);
    dlog(`Scan: Starting (transport=${transport})...`);

    const stopScan = await scanForDevices((device) => {
      setDevices((prev) => {
        if (prev.some((d) => d.id === device.id)) return prev;
        return [...prev, device];
      });
    }, 10000);

    setTimeout(() => {
      setScanning(false);
    }, 10000);

    return stopScan;
  }, []);

  const handleConnect = useCallback(async (device: ScannedDevice) => {
    setConnecting(true);
    dlog(`Connect: Tapped ${device.name ?? device.id}`);
    const ok = await connectToDevice(device.id);

    if (ok) {
      // Save this device for future quick-reconnect
      AsyncStorage.setItem(LAST_DEVICE_KEY, JSON.stringify(device)).catch(() => {});

      dlog('Connect: Transport connected, initializing ELM327...');
      const initOk = await initializeAdapter();
      if (initOk) {
        setConnected(true);
        setConnectedName(device.name);
        setBleConnected(true);

        // Resolve the transmission path (62TE / 948TE / unavailable). The
        // 62TE candidate load/auto-scan that used to live here runs verbatim
        // inside provider62TE.probe().
        await resolveTransPath();
        const scan29bit = getLast62ScanResult()?.supports29bit ?? null;
        setAdapterSupports29bit(scan29bit);

        // The 62TE scan inside resolveTransPath() drives the ELM327 through
        // 29-bit physical addressing (ATSH18DA..F1) + Mode 22 probes. On
        // fragile clones (e.g. V020) that leaves the CAN peripheral in a state
        // the scan's soft cleanup (ATSH/ATSP/ATAR) can't undo, so every
        // following Mode 01 poll returns NO DATA — coolant, fuel trims, and
        // DTCs all go dead, and only ATRV voltage (adapter-internal) keeps
        // working. A full ATZ re-init is the only reliable recovery. Only
        // 29-bit probes poison the bus, so re-init just when the adapter
        // accepted them. The resolved path and candidate survive re-init
        // (both are already in memory + AsyncStorage).
        // The 948TE path needs no equivalent guard here: it ships with no
        // promoted candidates, so probe948TE() puts nothing on the bus until
        // one is promoted, and the probe sweep re-inits in its own finally.
        if (scan29bit) {
          dlog('Trans: Re-initializing adapter after 29-bit scan to clear CAN state...');
          await initializeAdapter();
        }

        startPolling();
        dlog('Connect: SUCCESS — polling started');
        Alert.alert('Connected', `Connected to ${device.name ?? device.id}. OBD polling started.`);
      } else {
        dlog('Connect: ELM327 init FAILED');
        Alert.alert('Init Failed', 'Connected to adapter but ELM327 initialization failed.');
        await disconnect();
      }
    } else {
      dlog('Connect: Transport connect FAILED');
      Alert.alert('Connection Failed', `Could not connect to ${device.name ?? device.id}`);
    }
    setConnecting(false);
  }, [setBleConnected]);

  const handleDisconnect = useCallback(async () => {
    stopPolling();
    await disconnect();
    setConnected(false);
    setConnectedName(null);
    setBleConnected(false);
    setTransCandidate(null);
    setTransProvider(null);
    setTransResults([]);
    setAdapterSupports29bit(null);
  }, [setBleConnected]);

  const handleScanTrans = useCallback(async () => {
    setScanningTrans(true);
    stopPolling();
    // Track whether 29-bit probes ran so the finally can recover the bus.
    let needsReinit = false;
    try {
      const { results, supports29bit } = await scanCandidates(getLockedProtocol());
      needsReinit = supports29bit;
      setTransResults(results);
      setAdapterSupports29bit(supports29bit);

      const best = selectBestCandidate(results);
      if (best) {
        setTransCandidate(best);
        await saveTransCandidate(best);
        // A successful manual scan proves the 62TE path — install and latch it
        // so the poll schedule includes trans temp.
        setTransProvider(provider62TE);
        await latchTransPath('62TE');
        Alert.alert(
          'Trans Temp Found',
          `Working: ${best.name}\nHeader: ${best.header}\nDID: ${best.did}`,
        );
      } else {
        Alert.alert('No Trans Temp', 'None of the candidate DIDs returned valid data.');
      }
    } catch (e: any) {
      Alert.alert('Scan Error', e.message);
    } finally {
      // A 29-bit scan can poison fragile clones so all Mode 01 polls return
      // NO DATA (see handleConnect). A full ATZ re-init is the only reliable
      // recovery; run it before resuming polling. The saved candidate survives.
      if (needsReinit) await initializeAdapter();
      startPolling();
      setScanningTrans(false);
    }
  }, []);

  // TEMPORARY DIAGNOSTIC — 948TE probe sweep (see trans948Probe.ts to remove)
  const handle948Probe = useCallback(async () => {
    setProbing948(true);
    stopPolling();
    try {
      await run948ProbeSweep();
      Alert.alert(
        'Probe Complete',
        'Open Settings → Data → View Debug Log and SHARE the [948TE-PROBE] SUMMARY block.',
      );
    } catch (e: any) {
      Alert.alert('Probe Error', e.message);
    } finally {
      startPolling();
      setProbing948(false);
    }
  }, []);

  // TEMPORARY DIAGNOSTIC — body-module address sweep (see bodySweep.ts to remove)
  const handleBodySweep = useCallback(async () => {
    Alert.alert(
      'Run Body Sweep?',
      'PARKED ONLY. This walks 29-bit module addresses and takes several minutes, ' +
        'blanking the gauges until it finishes and re-initializes the adapter. Do not drive.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Run',
          style: 'destructive',
          onPress: async () => {
            setBodySweeping(true);
            stopPolling();
            try {
              await runBodySweep();
              Alert.alert(
                'Body Sweep Complete',
                'Open Settings → Data → View Debug Log and SHARE the [BODY-SWEEP] SUMMARY block.',
              );
            } catch (e: any) {
              Alert.alert('Body Sweep Error', e.message);
            } finally {
              startPolling();
              setBodySweeping(false);
            }
          },
        },
      ],
    );
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnText}>← Back</Text>
        </Pressable>
        <Text style={styles.title}>OBD DONGLE</Text>
        {/* Marks a diagnostics build (npm run ios:diag) — absent in tester builds */}
        {DIAGNOSTICS_ENABLED && (
          <View style={styles.diagBadge}>
            <Text style={styles.diagBadgeText}>DIAG</Text>
          </View>
        )}
      </View>

      {/* Transport — BLE only in this build */}
      <View style={styles.transportRow}>
        <View style={[styles.transportBtn, styles.transportActive]}>
          <Text style={[styles.transportBtnText, styles.transportActiveText]}>BLE</Text>
        </View>
      </View>
      <Text style={styles.transportNote}>
        BLE mode: Use VgateFwUpdater app to switch VLinker MS to BLE+BT mode first.
      </Text>

      {/* Connection Status */}
      <View style={[styles.statusCard, connected ? styles.statusConnected : styles.statusDisconnected]}>
        <Text style={styles.statusTitle}>
          {connected ? 'CONNECTED' : 'DISCONNECTED'}
        </Text>
        {connected && connectedName && (
          <Text style={styles.statusDetail}>{connectedName}</Text>
        )}
        {connected && getTransCandidate() && (
          <Text style={styles.statusDetail}>
            Trans temp: {getTransCandidate()!.name}
          </Text>
        )}
        {connected && adapterSupports29bit === true && (
          <Text style={styles.capabilityOk}>29-bit CAN: supported</Text>
        )}
        {connected && adapterSupports29bit === false && (
          <Text style={styles.capabilityWarning}>
            29-bit CAN: not supported — trans temp may be unavailable
          </Text>
        )}
      </View>

      {/* Actions */}
      {/* Quick reconnect to last device */}
      {!connected && savedDevice && (
        <Pressable
          style={styles.reconnectBtn}
          onPress={() => handleConnect(savedDevice)}
          disabled={connecting}
        >
          <Text style={styles.reconnectBtnText}>
            {connecting ? 'CONNECTING...' : `RECONNECT TO ${savedDevice.name ?? savedDevice.id}`}
          </Text>
        </Pressable>
      )}

      {connected ? (
        <View style={styles.actionsRow}>
          {/*
            Trans temp is found automatically on connect, so the manual scan is
            a troubleshooting tool: diagnostics builds only (users found it confusing).
          */}
          {DIAGNOSTICS_ENABLED && (
            <Pressable style={styles.actionBtn} onPress={handleScanTrans} disabled={scanningTrans || connecting}>
              {scanningTrans ? (
                <ActivityIndicator color={colors.textPrimary} />
              ) : (
                <Text style={styles.actionBtnText}>SCAN TRANS TEMP</Text>
              )}
            </Pressable>
          )}
          {/* TEMPORARY DIAGNOSTIC — 948TE probe button (see trans948Probe.ts to remove) */}
          {TRANS_PROBE_MODE && (
            <Pressable style={styles.actionBtn} onPress={handle948Probe} disabled={probing948 || scanningTrans || connecting}>
              {probing948 ? (
                <ActivityIndicator color={colors.textPrimary} />
              ) : (
                <Text style={styles.actionBtnText}>948TE PROBE</Text>
              )}
            </Pressable>
          )}
          {/* TEMPORARY DIAGNOSTIC — body-module sweep button (see bodySweep.ts to remove) */}
          {BODY_SWEEP_MODE && (
            <Pressable style={styles.actionBtn} onPress={handleBodySweep} disabled={bodySweeping || probing948 || scanningTrans || connecting}>
              {bodySweeping ? (
                <ActivityIndicator color={colors.textPrimary} />
              ) : (
                <Text style={styles.actionBtnText}>BODY SWEEP</Text>
              )}
            </Pressable>
          )}
          <Pressable style={[styles.actionBtn, styles.disconnectBtn]} onPress={handleDisconnect}>
            <Text style={styles.disconnectBtnText}>DISCONNECT</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          style={styles.scanBtn}
          onPress={handleScan}
          disabled={scanning || connecting}
        >
          {scanning ? (
            <View style={styles.scanningRow}>
              <ActivityIndicator color={colors.textPrimary} />
              <Text style={styles.scanBtnText}>Scanning...</Text>
            </View>
          ) : (
            <Text style={styles.scanBtnText}>SCAN FOR OBD ADAPTERS</Text>
          )}
        </Pressable>
      )}

      {/* Scanned Devices List */}
      {!connected && (
        <FlatList
          data={devices}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <Pressable
              style={styles.deviceCard}
              onPress={() => handleConnect(item)}
              disabled={connecting}
            >
              <View style={styles.deviceInfo}>
                <Text style={styles.deviceName}>
                  {item.name || 'Unknown Device'}
                </Text>
                <Text style={styles.deviceId}>{item.id}</Text>
              </View>
              <View style={styles.deviceRssi}>
                <Text style={styles.rssiText}>
                  {item.rssi !== null ? `${item.rssi} dBm` : ''}
                </Text>
              </View>
              {connecting && (
                <ActivityIndicator color={colors.amber} />
              )}
            </Pressable>
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              {scanning
                ? 'Searching for OBD adapters...'
                : 'Tap SCAN to find your VLinker MS adapter'}
            </Text>
          }
          contentContainerStyle={styles.list}
        />
      )}

      {/* Trans Temp Scan Results */}
      {transResults.length > 0 && (
        <View style={styles.transSection}>
          <Text style={styles.transSectionTitle}>TRANS TEMP CANDIDATES</Text>
          {adapterSupports29bit === false && (
            <Text style={styles.transCapabilityNote}>
              Adapter lacks 29-bit CAN — 29-bit candidates skipped. If no 11-bit candidate worked, trans temp is not available on this adapter/vehicle combination.
            </Text>
          )}
          {transResults.map((r, i) => (
            <View key={i} style={[
              styles.transRow,
              r.success && styles.transRowSuccess,
              r.skipped && styles.transRowSkipped,
            ]}>
              <Text style={[styles.transName, r.skipped && styles.transNameDim]}>
                {r.candidate.name}
              </Text>
              <Text style={[styles.transResult, r.success && styles.transResultSuccess]}>
                {r.skipped ? '—' : r.success ? `${r.tempF?.toFixed(0)}°F` : 'No data'}
              </Text>
            </View>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 12,
  },
  backBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: colors.bgPill,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amberBorder,
  },
  backBtnText: {
    color: colors.textPrimary,
    fontSize: fonts.sizeSm,
    fontWeight: '800',
  },
  diagBadge: {
    marginLeft: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: colors.amber,
  },
  diagBadgeText: {
    color: colors.amber,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  title: {
    color: colors.textPrimary,
    fontSize: fonts.sizeLg,
    fontWeight: '900',
    letterSpacing: 1,
  },
  statusCard: {
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 10,
    borderWidth: 2,
    marginBottom: 12,
  },
  statusConnected: {
    backgroundColor: 'rgba(25, 45, 35, 0.86)',
    borderColor: colors.tripBorder,
  },
  statusDisconnected: {
    backgroundColor: 'rgba(45, 25, 20, 0.86)',
    borderColor: 'rgba(180, 35, 25, 0.3)',
  },
  statusTitle: {
    color: colors.textPrimary,
    fontSize: fonts.sizeMd,
    fontWeight: '900',
    letterSpacing: 1,
  },
  statusDetail: {
    color: colors.textMuted,
    fontSize: fonts.sizeSm,
    marginTop: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: 'rgba(35, 32, 26, 0.90)',
    borderWidth: 2,
    borderColor: 'rgba(255, 220, 160, 0.33)',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  actionBtnText: {
    color: colors.textPrimary,
    fontSize: fonts.sizeSm,
    fontWeight: '900',
    letterSpacing: 1,
  },
  disconnectBtn: {
    borderColor: 'rgba(180, 35, 25, 0.5)',
  },
  disconnectBtnText: {
    color: 'rgba(220, 80, 60, 0.9)',
    fontSize: fonts.sizeSm,
    fontWeight: '900',
  },
  reconnectBtn: {
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: 'rgba(220, 140, 35, 0.15)',
    borderWidth: 2,
    borderColor: colors.amber,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  reconnectBtnText: {
    color: colors.amber,
    fontSize: fonts.sizeSm,
    fontWeight: '900',
    letterSpacing: 1,
  },
  scanBtn: {
    marginHorizontal: 16,
    backgroundColor: 'rgba(35, 32, 26, 0.90)',
    borderWidth: 2,
    borderColor: colors.amber,
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: 16,
  },
  scanningRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  scanBtnText: {
    color: colors.textPrimary,
    fontSize: fonts.sizeMd,
    fontWeight: '900',
    letterSpacing: 1,
  },
  list: {
    paddingHorizontal: 16,
  },
  deviceCard: {
    backgroundColor: colors.bgCard,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    padding: 14,
    marginBottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
  },
  deviceInfo: {
    flex: 1,
  },
  deviceName: {
    color: colors.textPrimary,
    fontSize: fonts.sizeMd,
    fontWeight: '800',
  },
  deviceId: {
    color: colors.textMuted,
    fontSize: fonts.sizeXs,
    marginTop: 2,
  },
  deviceRssi: {
    marginLeft: 10,
  },
  rssiText: {
    color: colors.textMuted,
    fontSize: fonts.sizeXs,
  },
  emptyText: {
    color: colors.textMuted,
    fontSize: fonts.sizeSm,
    textAlign: 'center',
    marginTop: 30,
  },
  transSection: {
    paddingHorizontal: 16,
    marginTop: 12,
  },
  transSectionTitle: {
    color: colors.textMuted,
    fontSize: fonts.sizeSm,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 8,
  },
  transRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: colors.bgCard,
    borderRadius: 6,
    marginBottom: 4,
  },
  transRowSuccess: {
    backgroundColor: 'rgba(25, 45, 35, 0.86)',
    borderWidth: 1,
    borderColor: colors.tripBorder,
  },
  transName: {
    color: colors.textPrimary,
    fontSize: fonts.sizeSm,
    fontWeight: '700',
  },
  transportRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  transportBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: 'rgba(255, 220, 160, 0.2)',
    backgroundColor: colors.bgCard,
    alignItems: 'center',
  },
  transportActive: {
    borderColor: colors.amber,
    backgroundColor: 'rgba(220, 140, 35, 0.15)',
  },
  transportBtnText: {
    color: colors.textMuted,
    fontSize: fonts.sizeSm,
    fontWeight: '800',
  },
  transportActiveText: {
    color: colors.amber,
  },
  transportNote: {
    color: colors.textMuted,
    fontSize: fonts.sizeXs,
    paddingHorizontal: 16,
    marginBottom: 10,
    lineHeight: 16,
  },
  transResult: {
    color: colors.textMuted,
    fontSize: fonts.sizeSm,
    fontWeight: '800',
  },
  transResultSuccess: {
    color: colors.tripGreen,
    fontWeight: '900',
  },
  transRowSkipped: {
    opacity: 0.35,
  },
  transNameDim: {
    color: colors.textMuted,
  },
  transCapabilityNote: {
    color: colors.amber,
    fontSize: fonts.sizeXs,
    marginBottom: 8,
    lineHeight: 16,
  },
  capabilityOk: {
    color: colors.tripGreen,
    fontSize: fonts.sizeXs,
    marginTop: 6,
  },
  capabilityWarning: {
    color: colors.amber,
    fontSize: fonts.sizeXs,
    marginTop: 6,
  },
});
