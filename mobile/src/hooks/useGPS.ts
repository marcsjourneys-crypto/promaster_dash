/**
 * Hook that starts GPS and feeds location updates into the vehicle store.
 */

import { useEffect, useRef } from 'react';
import { useVehicleStore } from '../store/vehicleStore';
import { startLocationUpdates, stopLocationUpdates } from '../services/gpsService';
import { dlog } from '../services/debugLog';
import type { GPSData } from '../models/types';

/** Start the GPS → store pipeline while `enabled` (live mode). */
export function useGPS(enabled: boolean) {
  const updateGPS = useVehicleStore((s) => s.updateGPS);
  const started = useRef(false);

  useEffect(() => {
    if (!enabled || started.current) {
      if (!enabled) dlog('GPS: useGPS mounted with enabled=false — live GPS OFF (demo mode?)');
      return;
    }
    started.current = true;
    dlog('GPS: useGPS pipeline starting (app level, live mode)');

    let mounted = true;

    async function start() {
      const ok = await startLocationUpdates(async (data: GPSData) => {
        if (!mounted) return;
        updateGPS(data);
      });

      // Cleanup may have run while startLocationUpdates was awaiting the
      // permission prompt; its stop was then a no-op, so stop the watcher that
      // has just been created rather than leave GPS powered with nothing reading it.
      if (!mounted) {
        stopLocationUpdates();
        dlog('GPS: pipeline stopped while starting — watcher stopped');
        return;
      }

      if (!ok) {
        dlog('GPS: pipeline start FAILED — no location updates will flow');
        console.warn('GPS failed to start — check permissions');
      }
    }

    start().catch((e: any) => {
      dlog(`GPS: pipeline start THREW: ${e.message ?? e}`);
    });

    return () => {
      mounted = false;
      stopLocationUpdates();
      started.current = false;
    };
  }, [enabled, updateGPS]);
}
