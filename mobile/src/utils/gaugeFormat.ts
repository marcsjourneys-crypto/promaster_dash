/** Format a store value for display on a gauge card, in the active units. */

import {
  getPidDef,
  isFuelTrimSupported,
  type GaugeMode,
  type PidDef,
  type Mode01Discovery,
} from '../config/pidRegistry';
import { gaugeLabel, type GaugeId } from '../config/displayGauges';
import type { Units } from './units';
import { convertSpeed } from './units';

export function formatGaugeValue(
  pid: PidDef,
  rawValue: number | null,
  units: Units,
): string {
  const value = units.gaugeValue(pid.unit, rawValue);
  if (value === null) return '--';
  // Fuel trim: signed, 1 decimal
  if (pid.gaugeMode === 'fuel_trim') {
    return (value > 0 ? '+' : '') + value.toFixed(1);
  }
  // Temperatures and pressures: no decimals
  if (pid.gaugeMode === 'temp' || pid.gaugeMode === 'pressure_low') {
    return value.toFixed(0);
  }
  // Voltage: 1 decimal
  if (pid.gaugeMode === 'volt') {
    return value.toFixed(1);
  }
  // Percentages: 1 decimal
  if (pid.gaugeMode === 'percent') {
    return value.toFixed(1);
  }
  // Info gauges: variable
  if (pid.unit === 'g/s') return value.toFixed(1);
  if (pid.unit === '\u00b0') return value.toFixed(1);
  return value.toFixed(0);
}

/**
 * The word shown on a gauge for its current reading: CAUTION / DANGER for
 * temperatures and oil pressure, LOW / OK / HIGH for voltage, LEAN / RICH for
 * fuel trim. Shared by the bar and the dial so they never disagree.
 * `value`, `warn` and `crit` must be in the same units.
 */
export function gaugeStatusLabel(
  mode: GaugeMode,
  value: number | null,
  warn: number | null,
  crit: number | null,
): string {
  if (value === null || !Number.isFinite(value)) return ''; // as valueToAngle: no needle, no word
  switch (mode) {
    case 'temp':
      if (crit !== null && value >= crit) return 'DANGER';
      if (warn !== null && value >= warn) return 'CAUTION';
      return '';
    case 'volt':
      if (warn !== null && value < warn) return 'LOW';
      if (crit !== null && value > crit) return 'HIGH';
      return 'OK';
    case 'pressure_low':
      if (crit !== null && value <= crit) return 'DANGER';
      if (warn !== null && value <= warn) return 'CAUTION';
      return '';
    case 'fuel_trim':
      if (warn !== null && Math.abs(value) > warn) return value > 0 ? 'LEAN' : 'RICH';
      return '';
    default:
      return ''; // percent, info: no thresholds to report
  }
}

/** Everything a <GaugeCard> needs except `scale`, which the caller owns. */
export interface GaugeCardValues {
  title: string;
  value: string;
  unit: string;
  rawValue: number | null;
  min: number;
  max: number;
  mode: GaugeMode;
  warn: number | null;
  crit: number | null;
}

/**
 * Build the full <GaugeCard> prop set for a PID.
 *
 * Every registry gauge slot renders through this, and the thresholds are the
 * reason this is shared rather than copy-pasted: `warn` and `crit` must
 * pass through the same unit conversion as `value`, `min` and `max`. If one
 * side is converted and the other is not, a critical reading renders inside the
 * healthy zone of the segment bar — silently, with no error anywhere.
 *
 * `scale` is deliberately excluded: it comes from the slot size (barScale), not
 * from the PID.
 */
export function gaugeCardProps(
  pid: PidDef,
  rawValue: number | null,
  units: Units,
): GaugeCardValues {
  return {
    title: pid.label,
    value: formatGaugeValue(pid, rawValue, units),
    unit: units.gaugeUnit(pid.unit),
    rawValue: units.gaugeValue(pid.unit, rawValue),
    min: units.gaugeValue(pid.unit, pid.range[0])!,
    max: units.gaugeValue(pid.unit, pid.range[1])!,
    mode: pid.gaugeMode,
    warn: units.gaugeValue(pid.unit, pid.warn),
    crit: units.gaugeValue(pid.unit, pid.crit),
  };
}

/** Gauge values for any slot, plus whether the vehicle can supply it at all. */
export interface DisplayGaugeValues extends GaugeCardValues {
  /** A fuel trim the ECU reported as unsupported: shown as N/A, never polled. */
  unsupported: boolean;
}

/** The store fields a slot can read (OBDData plus GPS speed). */
export type GaugeReadings = Record<string, number | null | undefined>;

/** Round numbers per unit, so a dial's end label reads 100 or 160, not 160.9. */
const SPEED_MAX: Record<Units['speedUnit'], number> = { mph: 100, kph: 160 };
const RPM_MAX = 7000; // no redline zone until the van's is confirmed (vault Next Steps)

export function displayGaugeValues(
  id: GaugeId,
  readings: GaugeReadings,
  units: Units,
  discovery: Mode01Discovery,
): DisplayGaugeValues {
  if (id === 'speed') {
    // The van's own speed (OBD 010D) when connected: it reads 0 the moment
    // the wheels stop. GPS speed lags and can hold the last value at a stop
    // (Kip, 2026-12-12), so it is only the fallback without the dongle.
    const obd = readings.obdSpeedMph;
    const mph = (obd !== null && obd !== undefined && Number.isFinite(obd) ? Math.round(obd) : null)
      ?? readings.speedMph ?? null;
    return {
      title: gaugeLabel(id),
      value: units.speed(mph),
      unit: units.speedLabel,
      rawValue: mph === null ? null : convertSpeed(mph, units.speedUnit),
      min: 0,
      max: SPEED_MAX[units.speedUnit],
      mode: 'info',
      warn: null,
      crit: null,
      unsupported: false,
    };
  }
  if (id === 'rpm') {
    const rpm = readings.rpm ?? null;
    return {
      title: gaugeLabel(id),
      value: rpm === null || !Number.isFinite(rpm) ? '--' : Math.round(rpm).toString(),
      unit: 'RPM',
      rawValue: rpm !== null && Number.isFinite(rpm) ? rpm : null,
      min: 0,
      max: RPM_MAX,
      mode: 'info',
      warn: null,
      crit: null,
      unsupported: false,
    };
  }
  const pid = getPidDef(id);
  if (!pid) {
    // Only reachable if a slot skipped normalizeSetup (e.g. a gauge removed
    // from the registry while a setup is in memory). Never crash the screen.
    return {
      title: id, value: '--', unit: '', rawValue: null, min: 0, max: 1,
      mode: 'info', warn: null, crit: null, unsupported: true,
    };
  }
  if (!isFuelTrimSupported(pid, discovery)) {
    return { ...gaugeCardProps(pid, null, units), value: 'N/A', unsupported: true };
  }
  return { ...gaugeCardProps(pid, readings[id] ?? null, units), unsupported: false };
}

/**
 * GaugeCard's fixed padding (frame 5+5, inner 14+14 across; 5+5 + 12+8 + bar
 * margin 8 + value margin 4 down) does not scale, so it is taken off before
 * dividing by what does: ~132 pt of text width and ~98 pt of text and bar
 * height at scale 1.
 */
const CARD_FIXED_W = 38;
const CARD_FIXED_H = 42;
const CARD_CONTENT_W = 132;
const CARD_CONTENT_H = 98;

/**
 * How much to enlarge a bar gauge to fill its slot. Limited by whichever
 * dimension runs out first; capped so a single gauge stays sane. The card
 * also shrinks the value text to fit and clips, as a backstop for estimates.
 */
export function barScale(width: number, height: number): number {
  const s = Math.min(
    (width - CARD_FIXED_W) / CARD_CONTENT_W,
    (height - CARD_FIXED_H) / CARD_CONTENT_H,
  );
  if (!Number.isFinite(s)) return 0.6;
  return Math.min(3, Math.max(0.6, s));
}
