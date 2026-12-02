/**
 * Dial maths. Angles are degrees clockwise from 12 o'clock; the dial sweeps
 * 240 degrees, open at the bottom. Zones come from the same warn/crit limits
 * the alerts use, so the dial and the alerts agree.
 */

import type { GaugeMode } from '../config/pidRegistry';

export const DIAL_SWEEP = 240;
export const DIAL_START = -DIAL_SWEEP / 2;
export const DIAL_END = DIAL_SWEEP / 2;

/** Angle for a value, clamped to the ends. Null (no needle) for no reading. */
export function valueToAngle(value: number | null, min: number, max: number): number | null {
  if (value === null || !Number.isFinite(value)) return null;
  if (!(max > min)) return DIAL_START;
  const t = (Math.min(max, Math.max(min, value)) - min) / (max - min);
  return DIAL_START + t * DIAL_SWEEP;
}

export function polar(cx: number, cy: number, r: number, angle: number): { x: number; y: number } {
  const rad = (angle * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

const n = (v: number) => v.toFixed(2);

/** SVG path for a clockwise arc from one angle to another. '' if empty. */
export function arcPath(cx: number, cy: number, r: number, from: number, to: number): string {
  if (!(to > from)) return '';
  const a = polar(cx, cy, r, from);
  const b = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${n(a.x)} ${n(a.y)} A ${n(r)} ${n(r)} 0 ${large} 1 ${n(b.x)} ${n(b.y)}`;
}

export type ZoneLevel = 'warn' | 'crit';

/** A coloured band on the dial, in value units. */
export interface DialZone {
  from: number;
  to: number;
  level: ZoneLevel;
}

/**
 * Warning bands for a gauge kind. Mirrors how SegmentBar and gaugeStatusLabel
 * read the limits: voltage has a LOW warn and a HIGH crit; oil pressure is
 * bad when low; fuel trim is centre-zero and, having no crit and no alert,
 * only ever goes amber.
 */
export function dialZones(
  mode: GaugeMode,
  min: number,
  max: number,
  warn: number | null,
  crit: number | null,
): DialZone[] {
  const zones: DialZone[] = [];
  const add = (from: number, to: number, level: ZoneLevel) => {
    const a = Math.max(min, from);
    const b = Math.min(max, to);
    if (b > a) zones.push({ from: a, to: b, level });
  };

  switch (mode) {
    case 'temp':
    case 'percent':
      if (warn !== null) add(warn, crit ?? max, 'warn');
      if (crit !== null) add(crit, max, 'crit');
      break;
    case 'volt':
      if (warn !== null) add(min, warn, 'warn');
      if (crit !== null) add(crit, max, 'crit');
      break;
    case 'pressure_low':
      if (crit !== null) add(min, crit, 'crit');
      if (warn !== null) add(crit ?? min, warn, 'warn');
      break;
    case 'fuel_trim': {
      if (crit !== null) add(min, -crit, 'crit');
      if (warn !== null) {
        const edge = crit ?? Infinity;
        add(-edge, -warn, 'warn');
        add(warn, edge, 'warn');
      }
      if (crit !== null) add(crit, max, 'crit');
      break;
    }
    default:
      break; // info: plain arc
  }
  return zones;
}
