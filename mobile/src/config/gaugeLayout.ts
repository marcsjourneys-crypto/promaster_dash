/**
 * Gauge screen layouts and the saved setup. Pure so it is tested without a
 * renderer. See docs/plans/2026-12-01-configurable-gauges-design.md.
 *
 * The setup is a list of pages so swiping between pages can be added later
 * without another migration. For now there is always exactly one page.
 */

import { getPidDef, getSortedPids } from './pidRegistry';
import { isGaugeId, isDisplayOnly, type GaugeId } from './displayGauges';

export type LayoutId = '1' | '2' | '3' | '3+' | '4' | '6';

export interface LayoutRow {
  /** Slots in this row. */
  cols: number;
  /** Share of the height relative to the other rows. */
  flex: number;
}

export interface LayoutDef {
  label: string;
  rows: LayoutRow[];
}

export const LAYOUTS: Record<LayoutId, LayoutDef> = {
  '1': { label: '1', rows: [{ cols: 1, flex: 1 }] },
  '2': { label: '2', rows: [{ cols: 1, flex: 1 }, { cols: 1, flex: 1 }] },
  '3': { label: '3', rows: [{ cols: 1, flex: 1 }, { cols: 1, flex: 1 }, { cols: 1, flex: 1 }] },
  '3+': { label: '3+', rows: [{ cols: 1, flex: 3 }, { cols: 2, flex: 2 }] },
  '4': { label: '4', rows: [{ cols: 2, flex: 1 }, { cols: 2, flex: 1 }] },
  '6': { label: '6', rows: [{ cols: 2, flex: 1 }, { cols: 2, flex: 1 }, { cols: 2, flex: 1 }] },
};

// Written out: Object.keys puts integer-like keys first, so '3+' would sort last.
export const LAYOUT_IDS: readonly LayoutId[] = ['1', '2', '3', '3+', '4', '6'];

export function slotCount(layout: LayoutId): number {
  return LAYOUTS[layout].rows.reduce((n, r) => n + r.cols, 0);
}

export interface GaugePage {
  layout: LayoutId;
  /** One entry per slot; null is an empty slot. */
  slots: (GaugeId | null)[];
}

export interface GaugeSetup {
  pages: GaugePage[];
  /**
   * The slots last used in each layout, so switching 6 -> 2 -> 6 brings the
   * six back instead of keeping only the first two (Kip, 2026-12-12). Only the
   * page's current layout is drawn and polled; these are just remembered.
   */
  byLayout?: Partial<Record<LayoutId, (GaugeId | null)[]>>;
}

/** Bar or dial, for the whole gauge screen. Per-gauge style is deferred. */
export type GaugeStyle = 'bar' | 'dial';
export const DEFAULT_GAUGE_STYLE: GaugeStyle = 'bar';

export function normalizeGaugeStyle(raw: unknown): GaugeStyle {
  return raw === 'dial' ? 'dial' : 'bar';
}

export const DEFAULT_GAUGE_SETUP: GaugeSetup = {
  pages: [{
    layout: '6',
    slots: ['speed', 'rpm', 'transF', 'coolantF', 'oilPressurePsi', 'voltageV'],
  }],
};

/**
 * Readings polled whether or not they are on screen, so their alerts always work.
 *
 * Oil pressure (Mode 22 DID 022A) and oil temp (DID 0121) also alert, but are
 * deliberately NOT here: neither is confirmed on the van, and each Mode 22 read
 * costs ~5 adapter round trips. Always polling them would slow every gauge and
 * risk a false, un-silenceable CRITICAL low-oil-pressure alert. They are polled,
 * and alert, only when placed on the gauge screen, as before the layout rework.
 * Marc's call, 2026-12-01; revisit once both are confirmed on the van.
 */
export const ALERT_PIDS: readonly string[] = ['transF', 'coolantF', 'intakeAirF', 'voltageV'];

function isLayoutId(v: unknown): v is LayoutId {
  // Not `v in LAYOUTS`: that is true for 'constructor', 'toString', etc.
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(LAYOUTS, v);
}

/** Fit `ids` to `layout`: valid ids only, no duplicates, padded or cut to size. */
function fitSlots(layout: LayoutId, ids: readonly unknown[]): (GaugeId | null)[] {
  const n = slotCount(layout);
  const seen = new Set<string>();
  const out: (GaugeId | null)[] = [];
  for (let i = 0; i < n; i++) {
    const id = ids[i];
    if (isGaugeId(id) && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    } else {
      out.push(null);
    }
  }
  return out;
}

/**
 * Settings are merged from disk without validation. Repair anything stored so
 * the gauge screen can never be handed a layout it cannot draw.
 */
export function normalizeSetup(raw: unknown): GaugeSetup {
  const first = (raw as GaugeSetup | undefined)?.pages?.[0];
  if (!first || typeof first !== 'object') return DEFAULT_GAUGE_SETUP;
  const layout = isLayoutId(first.layout) ? first.layout : '6';
  const slots = fitSlots(layout, Array.isArray(first.slots) ? first.slots : []);
  const out: GaugeSetup = { pages: [{ layout, slots }] };
  const rawBy = (raw as GaugeSetup).byLayout;
  if (rawBy && typeof rawBy === 'object') {
    const byLayout: Partial<Record<LayoutId, (GaugeId | null)[]>> = {};
    for (const id of LAYOUT_IDS) {
      const saved = (rawBy as Record<string, unknown>)[id];
      if (Array.isArray(saved)) byLayout[id] = fitSlots(id, saved);
    }
    if (Object.keys(byLayout).length > 0) out.byLayout = byLayout;
  }
  return out;
}

/**
 * Migration from the old on/off gauge list: layout 6, speed and RPM first, then
 * the first four previously enabled gauges in registry display order.
 */
export function setupFromEnabledPids(enabledPids: unknown): GaugeSetup {
  const enabled = new Set(Array.isArray(enabledPids) ? enabledPids : []);
  const picked = getSortedPids()
    .filter((p) => enabled.has(p.id))
    .slice(0, 4)
    .map((p) => p.id);
  return { pages: [{ layout: '6', slots: fitSlots('6', ['speed', 'rpm', ...picked]) }] };
}

/**
 * Switch layout. The layout being left is remembered; a layout used before
 * comes back exactly as it was. One never used starts from the current
 * gauges in order (shrinking keeps the first N), topped up from the gauges
 * remembered for other layouts.
 */
export function changeLayout(setup: GaugeSetup, layout: LayoutId): GaugeSetup {
  const [page, ...rest] = setup.pages;
  if (layout === page.layout) return setup;
  const byLayout = { ...setup.byLayout, [page.layout]: page.slots };
  const remembered = setup.byLayout?.[layout];
  let slots: (GaugeId | null)[];
  if (remembered) {
    slots = fitSlots(layout, remembered);
  } else {
    // Current gauges first, then others remembered (biggest layouts first).
    const pool: GaugeId[] = page.slots.filter((s): s is GaugeId => s !== null);
    for (const id of [...LAYOUT_IDS].reverse()) {
      for (const g of byLayout[id] ?? []) if (g !== null && !pool.includes(g)) pool.push(g);
    }
    slots = fitSlots(layout, pool);
  }
  return { pages: [{ layout, slots }, ...rest], byLayout };
}

/** Put `id` (or nothing) in slot `index`. A gauge already on the page moves. */
export function setSlot(setup: GaugeSetup, index: number, id: GaugeId | null): GaugeSetup {
  const [page, ...rest] = setup.pages;
  if (index < 0 || index >= page.slots.length) return setup;
  const slots = page.slots.map((s) => (id !== null && s === id ? null : s));
  slots[index] = id;
  return { ...setup, pages: [{ ...page, slots }, ...rest] };
}

/**
 * Readings that stop being polled when the poll list changes from `prev` to
 * `next`, as a store patch setting each to null. Without this the last value
 * stays in the store, and computeAlert keeps alerting on it: removing a gauge
 * that shows a bad oil-pressure reading would not clear its CRITICAL banner.
 */
export function clearedReadings(
  prev: Iterable<string>,
  next: Iterable<string>,
): Record<string, null> {
  const keep = new Set(next);
  const out: Record<string, null> = {};
  for (const id of prev) {
    if (!keep.has(id) && getPidDef(id)) out[id] = null;
  }
  return out;
}

/** OBD readings to poll: everything placed (except display-only) plus the alert set. */
export function pollPidIds(setup: GaugeSetup): string[] {
  const ids = new Set<string>(ALERT_PIDS);
  for (const page of setup.pages) {
    for (const id of page.slots) {
      if (id !== null && !isDisplayOnly(id) && getPidDef(id)) ids.add(id);
    }
  }
  return [...ids];
}
