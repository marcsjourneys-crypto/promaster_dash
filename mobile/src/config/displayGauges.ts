/**
 * Every gauge that can be placed in a slot: speed and RPM (display-only; RPM
 * is always polled and speed comes from GPS), then the PID registry in display
 * order. Pure so it is tested without a renderer.
 */

import { getPidDef, getSortedPids } from './pidRegistry';

export type DisplayOnlyId = 'speed' | 'rpm';

/** Any id that can sit in a slot. Registry ids are plain strings. */
export type GaugeId = DisplayOnlyId | string;

const DISPLAY_ONLY: Record<DisplayOnlyId, string> = { speed: 'SPEED', rpm: 'RPM' };

export const DISPLAY_GAUGE_IDS: readonly GaugeId[] = [
  'speed',
  'rpm',
  ...getSortedPids().map((p) => p.id),
];

const VALID = new Set<string>(DISPLAY_GAUGE_IDS);

/** Settings are merged from disk without validation, so check anything read back. */
export function isGaugeId(id: unknown): id is GaugeId {
  return typeof id === 'string' && VALID.has(id);
}

export function isDisplayOnly(id: GaugeId): id is DisplayOnlyId {
  return id === 'speed' || id === 'rpm';
}

export function gaugeLabel(id: GaugeId): string {
  if (isDisplayOnly(id)) return DISPLAY_ONLY[id];
  return getPidDef(id)?.label ?? id;
}
