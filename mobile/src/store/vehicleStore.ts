/**
 * Zustand store — single source of truth for vehicle state.
 * Replaces Python VehicleState dataclass + Qt signals.
 */

import { create } from 'zustand';
import type { GPSData, EventRecord } from '../models/types';
import {
  TRANS_WARN,
  TRANS_CRIT,
  COOL_WARN,
  COOL_CRIT,
  VOLT_HIGH,
} from '../models/types';
import { formatCodes } from '../data/dtcLookup';
import type { TempUnit } from '../config/settings';
import { makeUnits } from '../utils/units';

export type AlertPriority = 'none' | 'warning' | 'critical';

/**
 * Engine running vs key-on-engine-off (Kip, 2026-12-12: key on, engine off
 * raised "Battery low" and "Oil pressure low"). RPM is always polled, so it
 * tells the two apart: above this is running, 0 is off, in between cranking.
 */
export const ENGINE_RUNNING_RPM = 400;
/**
 * After the engine starts, alerts that depend on it running (oil pressure,
 * charging) wait this long: oil pressure needs a moment to build, and a
 * reading taken before the start must not count.
 */
export const ENGINE_SETTLE_S = 10;
/**
 * Battery thresholds. Engine off, a healthy battery sags to about 12.0 V
 * with the key on (fuel pump, fans, lights), so only a really low one
 * alerts. Engine running, the alternator should hold well above 12.6 V;
 * below that the battery is discharging.
 */
export const BATT_LOW_ENGINE_OFF = 11.8;
export const CHARGING_LOW_RUNNING = 12.6;
/** A low voltage must last this long before it alerts: cranking dips it for a few seconds. */
export const VOLT_LOW_HOLD_S = 8;
/** How long the Alert History "Test alert" banner stays up. */
export const TEST_ALERT_S = 8;
export const TEST_ALERT_MESSAGE = 'TEST ALERT: this is how a warning looks';

/** All OBD gauge fields that can be updated via updateOBD. */
export interface OBDData {
  transF: number | null;
  coolantF: number | null;
  voltageV: number | null;
  rpm: number | null;
  obdSpeedMph: number | null;
  oilPressurePsi: number | null;
  oilTempF: number | null;
  engineLoadPct: number | null;
  intakeAirF: number | null;
  fuelLevelPct: number | null;
  ambientAirF: number | null;
  stftBank1Pct: number | null;
  ltftBank1Pct: number | null;
  stftBank2Pct: number | null;
  ltftBank2Pct: number | null;
}

export interface VehicleStore extends OBDData {
  // GPS
  speedMph: number | null;
  gpsOk: boolean;
  lat: number | null;
  lon: number | null;
  headingDeg: number | null;
  elevationFt: number | null;
  gradePct: number | null;
  climbing: boolean;

  // Trip
  tripActive: boolean;
  currentTripId: number | null;
  tripStartTs: number | null;
  tripDistanceMi: number;

  // DTC
  dtcCount: number;
  activeDtcs: string[];

  // Alerts
  alertMessage: string | null;
  alertPriority: AlertPriority;
  alertHistory: EventRecord[];
  /** Epoch seconds the engine was last seen starting; null when not running or unknown. */
  engineRunningSince: number | null;
  /** Epoch seconds the voltage first read low in the current low spell. */
  voltLowSince: number | null;
  /** Epoch seconds the test alert ends; null when none is showing. */
  testAlertUntil: number | null;

  // Connection status
  bleConnected: boolean;

  // Night mode
  nightMode: boolean;

  /** Temperature unit for alert text — display only, thresholds stay in °F. */
  tempUnit: TempUnit;

  // Mode 01 PID discovery (for hiding unsupported gauge cards)
  supportedMode01Pids: Set<string>;
  mode01DiscoveryDone: boolean;

  // Actions
  updateGPS: (data: GPSData) => void;
  updateOBD: (data: Partial<OBDData>) => void;
  updateDTCs: (codes: string[]) => void;
  setTripState: (active: boolean, tripId: number | null, startTs: number | null) => void;
  updateTripDistance: (distanceMi: number) => void;
  setBleConnected: (connected: boolean) => void;
  toggleNightMode: () => void;
  pushAlert: (event: EventRecord) => void;
  clearAlert: () => void;
  computeAlert: () => void;
  /** Show a sample warning banner for TEST_ALERT_S seconds. Not logged. */
  startTestAlert: () => void;
  /** Clear every OBD reading, so a lost dongle shows dashes, not frozen values. */
  clearOBD: () => void;
  setSupportedMode01Pids: (pids: Set<string>) => void;
  setTempUnit: (unit: TempUnit) => void;
}

export const useVehicleStore = create<VehicleStore>((set, get) => ({
  // Initial state — OBD gauges
  transF: null,
  coolantF: null,
  voltageV: null,
  rpm: null,
  obdSpeedMph: null,
  oilPressurePsi: null,
  oilTempF: null,
  engineLoadPct: null,
  intakeAirF: null,
  fuelLevelPct: null,
  ambientAirF: null,
  stftBank1Pct: null,
  ltftBank1Pct: null,
  stftBank2Pct: null,
  ltftBank2Pct: null,

  // GPS
  speedMph: null,
  gpsOk: false,
  lat: null,
  lon: null,
  headingDeg: null,
  elevationFt: null,
  gradePct: null,
  climbing: false,
  tripActive: false,
  currentTripId: null,
  tripStartTs: null,
  tripDistanceMi: 0,
  dtcCount: 0,
  activeDtcs: [],
  alertMessage: null,
  alertPriority: 'none',
  alertHistory: [],
  engineRunningSince: null,
  voltLowSince: null,
  testAlertUntil: null,
  bleConnected: false,
  nightMode: false,
  tempUnit: 'F',
  supportedMode01Pids: new Set<string>(),
  mode01DiscoveryDone: false,

  updateGPS: (data: GPSData) =>
    set({
      lat: data.lat,
      lon: data.lon,
      speedMph: data.speedMph,
      headingDeg: data.headingDeg,
      elevationFt: data.elevationFt,
      gpsOk: data.fixOk,
      gradePct: data.gradePct,
      climbing: (data.gradePct ?? 0) > 0.5,
    }),

  updateOBD: (data) => {
    if ('rpm' in data) {
      const rpm = data.rpm;
      const wasRunning = get().engineRunningSince !== null;
      const running = rpm !== null && rpm !== undefined && rpm > ENGINE_RUNNING_RPM;
      if (running && !wasRunning) {
        // Just started. Drop any oil pressure read with the engine off (0 PSI)
        // so the settle window starts from a fresh reading.
        set({ ...data, engineRunningSince: Date.now() / 1000, oilPressurePsi: data.oilPressurePsi ?? null });
      } else if (!running && wasRunning) {
        set({ ...data, engineRunningSince: null });
      } else {
        set(data);
      }
    } else {
      set(data);
    }
    // Recompute alert after OBD update
    get().computeAlert();
  },

  clearOBD: () => {
    set({
      transF: null, coolantF: null, voltageV: null, rpm: null, obdSpeedMph: null,
      oilPressurePsi: null, oilTempF: null, engineLoadPct: null, intakeAirF: null,
      fuelLevelPct: null, ambientAirF: null, stftBank1Pct: null, ltftBank1Pct: null,
      stftBank2Pct: null, ltftBank2Pct: null,
      engineRunningSince: null, voltLowSince: null,
    });
    get().computeAlert();
  },

  updateDTCs: (codes: string[]) => {
    set({ dtcCount: codes.length, activeDtcs: codes });
    get().computeAlert();
  },

  setTripState: (active, tripId, startTs) =>
    set({
      tripActive: active,
      currentTripId: tripId,
      tripStartTs: startTs,
      tripDistanceMi: active ? 0 : get().tripDistanceMi,
    }),

  updateTripDistance: (distanceMi: number) => set({ tripDistanceMi: distanceMi }),

  setBleConnected: (connected: boolean) => {
    set({ bleConnected: connected });
    if (!connected) get().clearOBD();
  },

  toggleNightMode: () => set((s) => ({ nightMode: !s.nightMode })),

  pushAlert: (event: EventRecord) =>
    set((s) => ({
      alertHistory: [event, ...s.alertHistory].slice(0, 100),
    })),

  clearAlert: () => set({ alertMessage: null, alertPriority: 'none' }),

  /** Recompute the current alert based on priority: DTC > critical temps > warnings > voltage. */
  computeAlert: () => {
    const s = get();
    // Thresholds below stay in °F; only the message text is converted.
    const u = makeUnits({ tempUnit: s.tempUnit, speedUnit: 'mph' });
    const t = (f: number) => `${u.temp(f)}${u.tempLabel}`;

    const fireAlert = (message: string, priority: AlertPriority, severity: 'warning' | 'critical') => {
      // Push to history only when the message changes (avoid duplicate entries)
      if (s.alertMessage !== message) {
        get().pushAlert({
          ts: Date.now() / 1000,
          eventType: 'alert',
          severity,
          message,
          tripId: s.currentTripId,
          lat: s.lat,
          lon: s.lon,
        });
      }
      set({ alertMessage: message, alertPriority: priority });
    };

    // Priority 1: DTCs
    if (s.dtcCount > 0) {
      fireAlert(`CHECK ENGINE: ${formatCodes(s.activeDtcs)}`, 'critical', 'critical');
      return;
    }

    // Priority 2: Critical conditions
    if (s.transF !== null && s.transF >= TRANS_CRIT) {
      fireAlert(`TRANS TEMP CRITICAL: ${t(s.transF)}`, 'critical', 'critical');
      return;
    }
    if (s.coolantF !== null && s.coolantF >= COOL_CRIT) {
      fireAlert(`COOLANT CRITICAL: ${t(s.coolantF)}`, 'critical', 'critical');
      return;
    }
    // Engine-dependent alerts wait until the engine has run ENGINE_SETTLE_S.
    const now = Date.now() / 1000;
    const settled = s.engineRunningSince !== null && now - s.engineRunningSince >= ENGINE_SETTLE_S;
    const engineOff = s.rpm !== null && s.rpm <= 0;

    // Oil pressure critical — only when engine running (RPM > 800) to avoid idle false alarms
    if (settled && s.oilPressurePsi !== null && s.rpm !== null && s.rpm > 800 && s.oilPressurePsi <= 10) {
      fireAlert(`OIL PRESSURE CRITICAL: ${s.oilPressurePsi.toFixed(0)} PSI`, 'critical', 'critical');
      return;
    }
    if (s.oilTempF !== null && s.oilTempF >= 270) {
      fireAlert(`OIL TEMP CRITICAL: ${t(s.oilTempF)}`, 'critical', 'critical');
      return;
    }

    // Priority 3: Warnings
    if (s.transF !== null && s.transF >= TRANS_WARN) {
      fireAlert(`Trans temp warning: ${t(s.transF)}`, 'warning', 'warning');
      return;
    }
    if (s.coolantF !== null && s.coolantF >= COOL_WARN) {
      fireAlert(`Coolant warning: ${t(s.coolantF)}`, 'warning', 'warning');
      return;
    }
    if (settled && s.oilPressurePsi !== null && s.rpm !== null && s.rpm > 800 && s.oilPressurePsi <= 20) {
      fireAlert(`Oil pressure low: ${s.oilPressurePsi.toFixed(0)} PSI`, 'warning', 'warning');
      return;
    }
    if (s.oilTempF !== null && s.oilTempF >= 250) {
      fireAlert(`Oil temp warning: ${t(s.oilTempF)}`, 'warning', 'warning');
      return;
    }
    if (s.intakeAirF !== null && s.intakeAirF >= 180) {
      fireAlert(`INTAKE AIR CRITICAL: ${t(s.intakeAirF)}`, 'critical', 'critical');
      return;
    }
    if (s.intakeAirF !== null && s.intakeAirF >= 160) {
      fireAlert(`Intake air temp warning: ${t(s.intakeAirF)}`, 'warning', 'warning');
      return;
    }

    // Priority 4: Voltage abnormal. Engine running: is it charging? Engine
    // off: is the battery itself low? Cranking or just started: neither, the
    // starter drags the voltage down for a moment.
    const v = s.voltageV;
    const lowKind: 'charging' | 'battery' | null =
      v === null ? null
        : settled ? (v < CHARGING_LOW_RUNNING ? 'charging' : null)
        : engineOff || s.rpm === null ? (v < BATT_LOW_ENGINE_OFF ? 'battery' : null)
        : null;
    if (lowKind === null) {
      if (s.voltLowSince !== null) set({ voltLowSince: null });
    } else if (s.voltLowSince === null) {
      set({ voltLowSince: now });
    } else if (now - s.voltLowSince >= VOLT_LOW_HOLD_S && v !== null) {
      fireAlert(
        lowKind === 'charging' ? `Not charging: ${v.toFixed(1)}V` : `Battery low: ${v.toFixed(1)}V`,
        'warning',
        'warning',
      );
      return;
    }
    if (s.voltageV !== null && s.voltageV > VOLT_HIGH) {
      fireAlert(`Voltage high: ${s.voltageV.toFixed(1)}V`, 'warning', 'warning');
      return;
    }

    // No real alert: show the test banner if one is running.
    if (s.testAlertUntil !== null && now < s.testAlertUntil) {
      set({ alertMessage: TEST_ALERT_MESSAGE, alertPriority: 'warning' });
      return;
    }
    set({ alertMessage: null, alertPriority: 'none', testAlertUntil: null });
  },

  startTestAlert: () => {
    set({ testAlertUntil: Date.now() / 1000 + TEST_ALERT_S });
    get().computeAlert();
    // OBD updates recompute often, but not when no dongle is connected.
    setTimeout(() => get().computeAlert(), TEST_ALERT_S * 1000 + 50);
  },

  setSupportedMode01Pids: (pids) => set({ supportedMode01Pids: pids, mode01DiscoveryDone: true }),

  setTempUnit: (unit) => set({ tempUnit: unit }),
}));
