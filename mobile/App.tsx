import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { StatusBar } from 'expo-status-bar';
import { AppSplash } from './src/screens/AppSplash';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { TripsScreen } from './src/screens/TripsScreen';
import { BLEScreen } from './src/screens/BLEScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { AlertHistoryScreen } from './src/screens/AlertHistoryScreen';
import { DebugLogScreen } from './src/screens/DebugLogScreen';
import { loadSettings, saveSettings, type Settings, DEFAULT_SETTINGS } from './src/config/settings';
import { loadDisclaimerStatus, saveDisclaimerAccepted } from './src/config/legalConfig';
import { DisclaimerScreen } from './src/screens/DisclaimerScreen';
import { setEnabledPids } from './src/services/obdService';
import { seedDefaultSchedule } from './src/services/maintenanceService';
import { MaintenanceScreen } from './src/screens/MaintenanceScreen';
import { CodesScreen } from './src/screens/CodesScreen';
import { ShopFinderScreen } from './src/screens/ShopFinderScreen';
import { VideoLibraryScreen } from './src/screens/VideoLibraryScreen';
import { initDatabase, seedDemoTrips, seedDemoMaintenance, clearDemoData } from './src/services/loggingService';
import { restoreTrip, tickWatchdog } from './src/services/tripManager';
import { makeUnits } from './src/utils/units';
import { useVehicleStore } from './src/store/vehicleStore';
import { HomeScreen } from './src/screens/HomeScreen';
import { VehicleDataPipeline } from './src/components/VehicleDataPipeline';
import { pushScreen, popScreen, type Screen } from './src/utils/navigation';
import { pollPidIds, type GaugeSetup, type GaugeStyle } from './src/config/gaugeLayout';

export default function App() {
  // History stack; the visible screen is the top. Home is always the root.
  const [stack, setStack] = useState<Screen[]>(['home']);
  const screen = stack[stack.length - 1];
  const [liveMode, setLiveMode] = useState(true);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [dbReady, setDbReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  // null = still loading (splash visible); false = not accepted; true = accepted
  const [disclaimerAccepted, setDisclaimerAccepted] = useState<boolean | null>(null);
  const demoSeeded = useRef(false);

  // Load settings and DB on startup
  useEffect(() => {
    let watchdogTimer: ReturnType<typeof setInterval> | null = null;

    async function startup() {
      const [dbResult, settingsResult] = await Promise.allSettled([
        initDatabase().then(async (ok) => {
          if (ok) await restoreTrip().catch(() => {});
          return ok;
        }),
        loadSettings(),
      ]);

      const dbOk = dbResult.status === 'fulfilled' && dbResult.value;
      const s = settingsResult.status === 'fulfilled' ? settingsResult.value : DEFAULT_SETTINGS;

      // Check disclaimer before revealing the app — fail-safe returns false on error
      const { accepted } = await loadDisclaimerStatus();

      setSettings(s);
      setEnabledPids(pollPidIds(s.gaugeSetup));
      setDisclaimerAccepted(accepted);
      setDbReady(true); // triggers splash to begin hiding

      if (dbOk) {
        // The Home screen's Maintenance tile replaced the old "Maintenance Due"
        // launch popup.
        seedDefaultSchedule().catch(() => {});
      }

      watchdogTimer = setInterval(tickWatchdog, 60_000);
    }

    startup();

    return () => {
      if (watchdogTimer) clearInterval(watchdogTimer);
    };
  }, []);

  // Seed demo data when demo mode activates; clear it when switching back to live.
  // demoSeeded ref tracks whether seeding actually ran (seed functions no-op if real
  // data exists) so we never accidentally wipe real trips on a live→demo→live cycle.
  useEffect(() => {
    if (!dbReady) return;
    if (!liveMode) {
      Promise.all([seedDemoTrips(), seedDemoMaintenance()])
        .then(([t, m]) => { if (t || m) demoSeeded.current = true; })
        .catch(() => {});
    } else if (demoSeeded.current) {
      demoSeeded.current = false;
      clearDemoData().catch(() => {});
    }
  }, [liveMode, dbReady]);

  // Display units — derived from settings, applied at render time only
  const units = useMemo(
    () => makeUnits({ tempUnit: settings.tempUnit, speedUnit: settings.speedUnit }),
    [settings.tempUnit, settings.speedUnit],
  );

  // Alert messages are built inside the store, so it needs the temperature unit
  useEffect(() => {
    useVehicleStore.getState().setTempUnit(settings.tempUnit);
  }, [settings.tempUnit]);

  const handleNavigate = useCallback((s: Screen) => {
    setStack((prev) => pushScreen(prev, s));
  }, []);

  const handleBack = useCallback(() => {
    setStack((prev) => popScreen(prev));
  }, []);

  // When leaving settings, reload to pick up any changes
  const handleSettingsBack = useCallback(() => {
    loadSettings().then((s) => {
      setSettings(s);
      setEnabledPids(pollPidIds(s.gaugeSetup));
    });
    setStack((prev) => popScreen(prev));
  }, []);

  // Saved from the gauge screen's edit mode. `next` is built outside the
  // updater: a setState updater must be pure, and StrictMode calls it twice.
  // The poll list follows the setup so newly placed gauges get data.
  const handleSaveGaugeSetup = useCallback((gaugeSetup: GaugeSetup, gaugeStyle: GaugeStyle) => {
    const next = { ...settings, gaugeSetup, gaugeStyle };
    setSettings(next);
    setEnabledPids(pollPidIds(gaugeSetup));
    saveSettings(next).catch(() => {});
  }, [settings]);

  const handleDisclaimerAccept = useCallback(async () => {
    await saveDisclaimerAccepted();
    setDisclaimerAccepted(true);
  }, []);

  return (
    <>
      <StatusBar style="light" />
      {!splashDone && (
        <AppSplash dbReady={dbReady} onReady={() => setSplashDone(true)} />
      )}
      {/* Disclaimer gate — blocks the entire app until accepted at current version */}
      {splashDone && disclaimerAccepted === false && (
        <DisclaimerScreen onAccept={handleDisclaimerAccept} />
      )}
      {/* Normal app — only rendered once disclaimer is accepted */}
      {splashDone && disclaimerAccepted === true && (
        <>
          <VehicleDataPipeline liveMode={liveMode} />
          {screen === 'home' && (
            <HomeScreen onNavigate={handleNavigate} severeDuty={settings.severeDuty} />
          )}
          {screen === 'dashboard' && (
            <DashboardScreen
              onNavigate={handleNavigate}
              units={units}
              gaugeSetup={settings.gaugeSetup}
              gaugeStyle={settings.gaugeStyle}
              onSaveGaugeSetup={handleSaveGaugeSetup}
            />
          )}
          {screen === 'trips' && (
            <TripsScreen onBack={handleBack} units={units} />
          )}
          {screen === 'ble' && (
            <BLEScreen onBack={handleBack} />
          )}
          {screen === 'settings' && (
            <SettingsScreen
              onBack={handleSettingsBack}
              liveMode={liveMode}
              onLiveModeChange={setLiveMode}
              onNavigate={handleNavigate}
            />
          )}
          {screen === 'alerts' && (
            <AlertHistoryScreen
              onBack={handleBack}
              onTestAlert={() => {
                useVehicleStore.getState().startTestAlert();
                handleNavigate('dashboard');
              }}
            />
          )}
          {screen === 'debug' && (
            <DebugLogScreen onBack={handleBack} />
          )}
          {screen === 'codes' && (
            <CodesScreen onBack={handleBack} />
          )}
          {screen === 'shops' && (
            <ShopFinderScreen onBack={handleBack} units={units} />
          )}
          {screen === 'videos' && (
            <VideoLibraryScreen onBack={handleBack} />
          )}
          {screen === 'maintenance' && (
            <MaintenanceScreen
              onBack={handleBack}
              severeDuty={settings.severeDuty}
              wizardComplete={settings.maintenanceWizardComplete}
              onWizardComplete={(duty) => {
                setSettings((prev) => ({ ...prev, severeDuty: duty, maintenanceWizardComplete: true }));
                loadSettings().then((s) => setSettings(s));
              }}
            />
          )}
        </>
      )}
    </>
  );
}
