/**
 * Dial maths. Angles are degrees clockwise from 12 o'clock; the dial sweeps
 * 240 degrees, open at the bottom. Zones come from the gauge's registry
 * warn/crit limits, the same ones the bar and gaugeStatusLabel use. (The
 * alerts in vehicleStore use their own hard-coded limits, which differ for
 * some gauges; see the vault's Next Steps.)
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

/** Point on a circle at an angle (degrees clockwise from 12 o'clock). */
export function polar(cx: number, cy: number, r: number, angle: number): { x: number; y: number } {
  const rad = (angle * Math.PI) / 180;
  return { x: cx + r * Math.sin(rad), y: cy - r * Math.cos(rad) };
}

const fmt = (v: number) => v.toFixed(2);

/** SVG path for a clockwise arc from one angle to another. '' if empty or no radius. */
export function arcPath(cx: number, cy: number, r: number, from: number, to: number): string {
  if (!(to > from) || !(r > 0)) return '';
  const a = polar(cx, cy, r, from);
  const b = polar(cx, cy, r, to);
  const large = to - from > 180 ? 1 : 0;
  return `M ${fmt(a.x)} ${fmt(a.y)} A ${fmt(r)} ${fmt(r)} 0 ${large} 1 ${fmt(b.x)} ${fmt(b.y)}`;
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
 * only ever goes amber. Percent and info gauges get no bands, as on the bar
 * (no percent gauge has limits, and the label shows none for them).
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
      break; // info, percent: plain arc
  }
  return zones;
}

/**
 * The red bands a dial draws: only the danger zones, no amber. Voltage has no
 * low crit, so its low (warn) band counts as danger too: a flat battery or a
 * dead alternator is as urgent as overcharging.
 */
export function dialRedZones(
  mode: GaugeMode,
  min: number,
  max: number,
  warn: number | null,
  crit: number | null,
): DialZone[] {
  return dialZones(mode, min, max, warn, crit)
    .filter((z) => z.level === 'crit' || mode === 'volt')
    .map((z) => ({ ...z, level: 'crit' as const }));
}

/** A round step near span/6: 1, 2, 2.5 or 5 times a power of ten. */
export function niceStep(span: number): number {
  if (!(span > 0) || !Number.isFinite(span)) return 1;
  const raw = span / 6;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const norm = raw / mag;
  const pick = [1, 2, 2.5, 5, 10].find((n) => n >= norm - 1e-9) ?? 10;
  return pick * mag;
}

export interface DialTicks {
  /** Labelled values. */
  major: number[];
  /** Small unlabelled ticks between the majors (majors not repeated). */
  minor: number[];
  step: number;
}

/** Tick values for a dial's range: round majors, 4 or 5 minors per major. */
export function dialTicks(min: number, max: number): DialTicks {
  if (!(max > min)) return { major: [], minor: [], step: 1 };
  const step = niceStep(max - min);
  const norm = step / 10 ** Math.floor(Math.log10(step) + 1e-9); // 1..10
  const minorStep = step / (Math.abs(norm - 2) < 1e-9 ? 4 : 5);
  const clean = (v: number) => Number(v.toFixed(6)) + 0; // drop float noise and -0
  const major: number[] = [];
  const minor: number[] = [];
  for (let i = Math.ceil(min / minorStep - 1e-9); i * minorStep <= max + 1e-9; i++) {
    const v = clean(i * minorStep);
    const isMajor = Math.abs(v / step - Math.round(v / step)) < 1e-6;
    (isMajor ? major : minor).push(v);
  }
  return { major, minor, step };
}

/** Label for a major tick: "2k" for thousands, one decimal for sub-1 steps. */
export function formatTick(v: number, step: number): string {
  if (Math.abs(v) >= 1000 && v % 1000 === 0) return `${v / 1000}k`;
  const s = step < 1 ? v.toFixed(1) : String(Math.round(v));
  return s === '-0' ? '0' : s;
}
