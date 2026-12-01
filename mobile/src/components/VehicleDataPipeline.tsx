/**
 * Runs the GPS + trip pipeline (live) or the mock data generator (demo) for as
 * long as the app is open, whichever screen is showing. Renders nothing.
 *
 * This used to live in DashboardScreen, which meant trips only recorded while
 * the gauges were on screen. With Home as the start screen, a drive without
 * opening the gauges would have recorded nothing.
 *
 * It also keeps the phone awake while the OBD adapter is connected. GPS uses a
 * foreground-only watcher, so once the phone auto-locks, fixes stop and the trip
 * stops recording. The old start screen (the gauges) kept the phone awake; Home
 * does not. "Adapter connected" stands in for "in the van", so the phone still
 * sleeps normally when someone is only checking the maintenance log.
 */

import { useEffect } from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useGPS } from '../hooks/useGPS';
import { useMockData } from '../hooks/useMockData';
import { useVehicleStore } from '../store/vehicleStore';

/** Own tag, so it never releases the gauge screen's keep-awake (default tag). */
const KEEP_AWAKE_TAG = 'obd-connected';

export function VehicleDataPipeline({ liveMode }: { liveMode: boolean }) {
  useGPS(liveMode);
  useMockData(!liveMode);

  const bleConnected = useVehicleStore((s) => s.bleConnected);
  useEffect(() => {
    if (!bleConnected) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [bleConnected]);

  return null;
}
