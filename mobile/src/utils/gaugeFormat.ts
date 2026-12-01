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
 * The dashboard and focus mode both render the same card, and the thresholds
 * are the reason this is shared rather than copy-pasted: `warn` and `crit` must
 * pass through the same unit conversion as `value`, `min` and `max`. If one
 * side is converted and the other is not, a critical reading renders inside the
 * healthy zone of the segment bar — silently, with no error anywhere.
 *
 * `scale` is deliberately excluded: it is a per-view display choice (focus mode
 * passes FOCUS_SCALE, the dashboard leaves it at 1), not a property of the PID.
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

const SPEED_MAX_MPH = 100;
const RPM_MAX = 7000; // no redline zone until the van's is confirmed (vault Next Steps)

export function displayGaugeValues(
  id: GaugeId,
  readings: GaugeReadings,
  units: Units,
  discovery: Mode01Discovery,
): DisplayGaugeValues {
  if (id === 'speed') {
    const mph = readings.speedMph ?? null;
    return {
      title: gaugeLabel(id),
      value: units.speed(mph),
      unit: units.speedLabel,
      rawValue: mph === null ? null : convertSpeed(mph, units.speedUnit),
      min: 0,
      max: convertSpeed(SPEED_MAX_MPH, units.speedUnit),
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
      value: rpm === null ? '--' : Math.round(rpm).toString(),
      unit: 'RPM',
      rawValue: rpm,
      min: 0,
      max: RPM_MAX,
      mode: 'info',
      warn: null,
      crit: null,
      unsupported: false,
    };
  }
  const pid = getPidDef(id)!;
  if (!isFuelTrimSupported(pid, discovery)) {
    return { ...gaugeCardProps(pid, null, units), value: 'N/A', unsupported: true };
  }
  return { ...gaugeCardProps(pid, readings[id] ?? null, units), unsupported: false };
}

/**
 * How much to enlarge a bar gauge to fill its slot. 1 matches today's
 * dashboard cards (~170 x 140 pt). Limited by whichever dimension runs out
 * first, so text never overflows sideways; capped so a single gauge stays sane.
 */
export function barScale(width: number, height: number): number {
  const s = Math.min(width / 170, height / 140);
  if (!Number.isFinite(s)) return 0.8;
  return Math.min(3, Math.max(0.8, s));
}
