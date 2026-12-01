# Configurable Gauges, Phase 1 (Layouts + Edit Mode, Bar Style) Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the gauge screen's fixed speed readout and scrolling gauge list
with a layout of slots (1, 2, 3, 3+, 4 or 6) that the user configures in an edit
mode on the gauge screen, with focus mode folded in and removed.

**Architecture:** Pure modules hold everything testable:
- `displayGauges.ts`: what can be placed;
- `gaugeLayout.ts`: layouts, the saved setup, migration, the poll list;
- `gaugeFormat.ts`: the display values for any gauge, and the bar size for a slot.

React components only render: `GaugeLayout`, `EditStrip` and `GaugePicker`, with
`DashboardScreen` owning the edit-mode draft. The saved setup lives in `Settings`
as `gaugeSetup` (a list of pages, one page for now). The OBD poll list becomes the
placed gauges plus the readings alerts need.

**Tech Stack:** Expo SDK 54, React Native 0.81, TypeScript, Zustand, Jest
(`jest-expo`), AsyncStorage.

**Design:** `docs/plans/2026-12-01-configurable-gauges-design.md`. Phase 2 (dials,
the Bar | Dial switch) is a separate plan.

**Working directory:** `C:\GitHub\promaster_dash-redesign` (branch `redesign`). Run
`npx` from `mobile/`. Baseline before starting: 129 tests pass, `npx tsc --noEmit`
is clean.

**Commit trailer:** end every commit message with a blank line and
`Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. In PowerShell, write the
message to a file and use `git commit -F <file>`. Quotes inside a here-string break
`-m`.

---

### Task 1: Placeable gauges

**Files:**
- Create: `mobile/src/config/displayGauges.ts`
- Test: `mobile/src/config/__tests__/displayGauges.test.ts`

Speed and RPM are not in `PID_REGISTRY`. RPM is polled unconditionally by
`obdService`, and speed comes from GPS (`store.speedMph`), so they are display-only.

**Step 1: Write the failing test**

```ts
/** What can be placed in a gauge slot. */

import { DISPLAY_GAUGE_IDS, isGaugeId, gaugeLabel } from '../displayGauges';
import { PID_REGISTRY } from '../pidRegistry';

describe('displayGauges', () => {
  it('offers speed and RPM first, then every registry gauge in display order', () => {
    expect(DISPLAY_GAUGE_IDS.slice(0, 2)).toEqual(['speed', 'rpm']);
    expect(DISPLAY_GAUGE_IDS).toHaveLength(2 + PID_REGISTRY.length);
    expect(DISPLAY_GAUGE_IDS[2]).toBe('transF'); // displayOrder 1
  });

  it('has no duplicates', () => {
    expect(new Set(DISPLAY_GAUGE_IDS).size).toBe(DISPLAY_GAUGE_IDS.length);
  });

  it('recognises valid ids and rejects anything else', () => {
    expect(isGaugeId('speed')).toBe(true);
    expect(isGaugeId('coolantF')).toBe(true);
    expect(isGaugeId('nopeNotReal')).toBe(false);
    expect(isGaugeId(42)).toBe(false);
    expect(isGaugeId(null)).toBe(false);
  });

  it('labels display-only gauges and registry gauges', () => {
    expect(gaugeLabel('speed')).toBe('SPEED');
    expect(gaugeLabel('rpm')).toBe('RPM');
    expect(gaugeLabel('transF')).toBe('TRANS TEMP');
  });
});
```

**Step 2: Run it to see it fail**

Run: `npx jest src/config/__tests__/displayGauges.test.ts`
Expected: FAIL, `Cannot find module '../displayGauges'`.

**Step 3: Implement**

```ts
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
```

**Step 4: Run it to see it pass**

Run: `npx jest src/config/__tests__/displayGauges.test.ts`
Expected: PASS, 4 tests.

**Step 5: Commit**: `feat: list of placeable gauges, speed and RPM included`

---

### Task 2: Layouts, the saved setup, migration and the poll list

**Files:**
- Create: `mobile/src/config/gaugeLayout.ts`
- Test: `mobile/src/config/__tests__/gaugeLayout.test.ts`

The alerts read `transF`, `coolantF`, `oilTempF`, `oilPressurePsi`,
`intakeAirF` and `voltageV` (`computeAlert` in `store/vehicleStore.ts`). These must
always be polled.

**Step 1: Write the failing test**

```ts
/** Gauge layouts, the saved setup, migration from old settings, and polling. */

import {
  LAYOUTS,
  LAYOUT_IDS,
  slotCount,
  DEFAULT_GAUGE_SETUP,
  normalizeSetup,
  setupFromEnabledPids,
  changeLayout,
  setSlot,
  pollPidIds,
  ALERT_PIDS,
} from '../gaugeLayout';

const page = (s: { pages: { layout: string; slots: (string | null)[] }[] }) => s.pages[0];

describe('layouts', () => {
  it('offers 1, 2, 3, 3+, 4 and 6', () => {
    expect(LAYOUT_IDS).toEqual(['1', '2', '3', '3+', '4', '6']);
    expect(LAYOUT_IDS.map(slotCount)).toEqual([1, 2, 3, 3, 4, 6]);
  });

  it('3+ is one big row over a row of two', () => {
    expect(LAYOUTS['3+'].rows.map((r) => r.cols)).toEqual([1, 2]);
    expect(LAYOUTS['3+'].rows[0].flex).toBeGreaterThan(LAYOUTS['3+'].rows[1].flex);
  });
});

describe('default setup', () => {
  it('is one page, layout 6, speed RPM trans coolant oil-pressure voltage', () => {
    expect(DEFAULT_GAUGE_SETUP.pages).toHaveLength(1);
    expect(page(DEFAULT_GAUGE_SETUP)).toEqual({
      layout: '6',
      slots: ['speed', 'rpm', 'transF', 'coolantF', 'oilPressurePsi', 'voltageV'],
    });
  });
});

describe('setupFromEnabledPids (migration)', () => {
  it('puts speed and RPM first, then the first four enabled in registry order', () => {
    const s = setupFromEnabledPids(['voltageV', 'stftBank1Pct', 'transF', 'coolantF', 'fuelLevelPct']);
    // registry displayOrder: transF 1, coolantF 2, voltageV 5, fuelLevelPct 9, stftBank1Pct 50
    expect(page(s)).toEqual({
      layout: '6',
      slots: ['speed', 'rpm', 'transF', 'coolantF', 'voltageV', 'fuelLevelPct'],
    });
  });

  it('leaves slots empty when fewer gauges were enabled', () => {
    expect(page(setupFromEnabledPids(['coolantF'])).slots)
      .toEqual(['speed', 'rpm', 'coolantF', null, null, null]);
  });

  it('handles none enabled', () => {
    expect(page(setupFromEnabledPids([])).slots).toEqual(['speed', 'rpm', null, null, null, null]);
  });

  it('ignores unknown ids and non-arrays', () => {
    expect(page(setupFromEnabledPids(['bogus', 'transF'])).slots[2]).toBe('transF');
    expect(page(setupFromEnabledPids(undefined)).slots).toEqual(['speed', 'rpm', null, null, null, null]);
  });
});

describe('normalizeSetup', () => {
  it('returns the default for garbage', () => {
    expect(normalizeSetup(undefined)).toEqual(DEFAULT_GAUGE_SETUP);
    expect(normalizeSetup({ pages: [] })).toEqual(DEFAULT_GAUGE_SETUP);
    expect(normalizeSetup('x')).toEqual(DEFAULT_GAUGE_SETUP);
  });

  it('fixes an unknown layout, wrong slot count, bad ids and duplicates', () => {
    const fixed = normalizeSetup({
      pages: [{ layout: '4', slots: ['speed', 'speed', 'bogus', 'transF', 'coolantF'] }],
    });
    expect(page(fixed)).toEqual({ layout: '4', slots: ['speed', null, null, 'transF'] });
    expect(page(normalizeSetup({ pages: [{ layout: '9', slots: [] }] })).layout).toBe('6');
  });

  it('keeps a valid setup as is', () => {
    const ok = { pages: [{ layout: '2', slots: ['rpm', null] }] };
    expect(normalizeSetup(ok)).toEqual(ok);
  });
});

describe('changeLayout', () => {
  const six = DEFAULT_GAUGE_SETUP;

  it('shrinking keeps the first N in order', () => {
    expect(page(changeLayout(six, '3+'))).toEqual({
      layout: '3+', slots: ['speed', 'rpm', 'transF'],
    });
  });

  it('growing appends empty slots', () => {
    const two = changeLayout(six, '2');
    expect(page(changeLayout(two, '4')).slots).toEqual(['speed', 'rpm', null, null]);
  });

  it('does not mutate its input', () => {
    changeLayout(six, '1');
    expect(page(six).slots).toHaveLength(6);
  });
});

describe('setSlot', () => {
  it('places a gauge', () => {
    expect(page(setSlot(DEFAULT_GAUGE_SETUP, 5, 'fuelLevelPct')).slots[5]).toBe('fuelLevelPct');
  });

  it('empties a slot', () => {
    expect(page(setSlot(DEFAULT_GAUGE_SETUP, 0, null)).slots[0]).toBeNull();
  });

  it('moving a gauge already on the page empties its old slot', () => {
    const s = page(setSlot(DEFAULT_GAUGE_SETUP, 5, 'speed')).slots;
    expect(s[5]).toBe('speed');
    expect(s[0]).toBeNull();
  });

  it('ignores an out-of-range slot', () => {
    expect(setSlot(DEFAULT_GAUGE_SETUP, 9, 'transF')).toEqual(DEFAULT_GAUGE_SETUP);
  });
});

describe('pollPidIds', () => {
  it('always includes the alert readings', () => {
    const onlySpeed = { pages: [{ layout: '1' as const, slots: ['speed'] }] };
    expect(new Set(pollPidIds(onlySpeed))).toEqual(new Set(ALERT_PIDS));
  });

  it('adds placed registry gauges but not speed or RPM', () => {
    const ids = pollPidIds(setSlot(DEFAULT_GAUGE_SETUP, 5, 'fuelLevelPct'));
    expect(ids).toContain('fuelLevelPct');
    expect(ids).not.toContain('speed');
    expect(ids).not.toContain('rpm');
    expect(new Set(ids).size).toBe(ids.length);
  });
});
```

**Step 2: Run it to see it fail**

Run: `npx jest src/config/__tests__/gaugeLayout.test.ts`
Expected: FAIL, `Cannot find module '../gaugeLayout'`.

**Step 3: Implement**

```ts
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

// Written out: Object.keys lists integer-like keys first, so '3+' would sort last.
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
}

export const DEFAULT_GAUGE_SETUP: GaugeSetup = {
  pages: [{
    layout: '6',
    slots: ['speed', 'rpm', 'transF', 'coolantF', 'oilPressurePsi', 'voltageV'],
  }],
};

/** Readings computeAlert uses: polled whether or not they are on screen. */
export const ALERT_PIDS: readonly string[] = [
  'transF', 'coolantF', 'oilTempF', 'oilPressurePsi', 'intakeAirF', 'voltageV',
];

function isLayoutId(v: unknown): v is LayoutId {
  return typeof v === 'string' && v in LAYOUTS;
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
  return { pages: [{ layout, slots }] };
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

/** Switch layout keeping gauges in order: shrinking keeps the first N. */
export function changeLayout(setup: GaugeSetup, layout: LayoutId): GaugeSetup {
  const [page, ...rest] = setup.pages;
  return { pages: [{ layout, slots: fitSlots(layout, page.slots) }, ...rest] };
}

/** Put `id` (or nothing) in slot `index`. A gauge already on the page moves. */
export function setSlot(setup: GaugeSetup, index: number, id: GaugeId | null): GaugeSetup {
  const [page, ...rest] = setup.pages;
  if (index < 0 || index >= page.slots.length) return setup;
  const slots = page.slots.map((s) => (id !== null && s === id ? null : s));
  slots[index] = id;
  return { pages: [{ ...page, slots }, ...rest] };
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
```

**Step 4: Run it to see it pass**

Run: `npx jest src/config/__tests__/gaugeLayout.test.ts`
Expected: PASS. Then `npx tsc --noEmit` clean.

**Step 5: Commit**: `feat: gauge layouts, saved setup, migration and poll list`

---

### Task 3: Display values for any gauge, and bar size for a slot

**Files:**
- Modify: `mobile/src/utils/gaugeFormat.ts` (append)
- Test: `mobile/src/utils/__tests__/gaugeFormat.test.ts` (append)

`gaugeCardProps` stays the single place unit conversion happens for registry
gauges (see its comment). Speed and RPM get their own branch.

**Step 1: Append failing tests**

```ts
import { displayGaugeValues, barScale } from '../gaugeFormat';

const NO_DISC = { supported: new Set<string>(), done: false };
const TRIMS_DENIED = { supported: new Set<string>(['0C']), done: true };

const store = {
  speedMph: 50, rpm: 2150.4, transF: 200, coolantF: null, voltageV: 14.1,
  oilPressurePsi: 40, oilTempF: 210, engineLoadPct: 30, intakeAirF: 90,
  fuelLevelPct: 55, ambientAirF: 70, stftBank1Pct: 1.5, ltftBank1Pct: -2,
  stftBank2Pct: 0, ltftBank2Pct: 0,
};

describe('displayGaugeValues', () => {
  it('speed converts with the speed unit', () => {
    const v = displayGaugeValues('speed', store, MET, NO_DISC);
    expect(v.title).toBe('SPEED');
    expect(v.value).toBe('80');
    expect(v.unit).toBe('KPH');
    expect(v.max).toBeCloseTo(160.9, 0);
    expect(v.warn).toBeNull();
  });

  it('rpm is a whole number on a 0-7000 range with no zones', () => {
    const v = displayGaugeValues('rpm', store, IMP, NO_DISC);
    expect(v).toMatchObject({ title: 'RPM', value: '2150', unit: 'RPM', min: 0, max: 7000, warn: null, crit: null });
  });

  it('registry gauges match gaugeCardProps', () => {
    expect(displayGaugeValues('transF', store, MET, NO_DISC))
      .toEqual({ ...gaugeCardProps(trans, 200, MET), unsupported: false });
  });

  it('missing data shows the placeholder', () => {
    expect(displayGaugeValues('coolantF', store, IMP, NO_DISC).value).toBe('--');
  });

  it('a fuel trim the ECU denied is marked unsupported and shows N/A', () => {
    const v = displayGaugeValues('stftBank1Pct', store, IMP, TRIMS_DENIED);
    expect(v.unsupported).toBe(true);
    expect(v.value).toBe('N/A');
    expect(v.rawValue).toBeNull();
  });
});

describe('barScale', () => {
  it('is about 1 for a 2-column slot in layout 6', () => {
    expect(barScale(180, 185)).toBeCloseTo(1.06, 1);
  });

  it('grows for one big slot but is capped', () => {
    expect(barScale(370, 560)).toBeCloseTo(2.18, 1);
    expect(barScale(2000, 2000)).toBe(3);
  });

  it('never drops below the readable minimum', () => {
    expect(barScale(60, 60)).toBe(0.8);
    expect(barScale(0, 0)).toBe(0.8);
  });
});
```

**Step 2: Run it to see it fail**

Run: `npx jest src/utils/__tests__/gaugeFormat.test.ts`
Expected: FAIL, `displayGaugeValues` / `barScale` are not exported.

**Step 3: Implement (append to `gaugeFormat.ts`)**

Add `isFuelTrimSupported, getPidDef, type Mode01Discovery` to the existing
`pidRegistry` import, and `import { convertSpeed } from './units';` plus
`import { gaugeLabel, type GaugeId } from '../config/displayGauges';`.

```ts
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
```

`gaugeLabel` returns the registry label for registry ids, matching
`gaugeCardProps`'s `title`.

**Step 4: Run it to see it pass**

Run: `npx jest src/utils/__tests__/gaugeFormat.test.ts`, then `npx tsc --noEmit`.
Expected: PASS, clean. If `barScale(180,185)` isn't ~1.06 or `(370,560)` isn't
~2.18, the formula was changed. Keep the formula and the tests in step.

**Step 5: Commit**: `feat: display values for any gauge slot and bar sizing`

---

### Task 4: Settings — store the setup, migrate the old fields

**Files:**
- Modify: `mobile/src/config/settings.ts`
- Test: `mobile/src/config/__tests__/settingsMigration.test.ts`

**Step 1: Write the failing test**

```ts
/** Old gauge fields migrate to gaugeSetup on load. */

import { migrateStoredSettings, DEFAULT_SETTINGS } from '../settings';
import { DEFAULT_GAUGE_SETUP } from '../gaugeLayout';

describe('migrateStoredSettings', () => {
  it('builds gaugeSetup from enabledPids and drops the old fields', () => {
    const out = migrateStoredSettings({
      tempUnit: 'C', enabledPids: ['transF'], focusPids: ['transF'], focusActive: true,
    });
    expect(out.tempUnit).toBe('C');
    expect(out.gaugeSetup.pages[0].slots).toEqual(['speed', 'rpm', 'transF', null, null, null]);
    expect(out).not.toHaveProperty('enabledPids');
    expect(out).not.toHaveProperty('focusPids');
    expect(out).not.toHaveProperty('focusActive');
  });

  it('keeps and repairs an existing gaugeSetup', () => {
    const out = migrateStoredSettings({
      gaugeSetup: { pages: [{ layout: '2', slots: ['rpm', 'bogus'] }] },
    });
    expect(out.gaugeSetup).toEqual({ pages: [{ layout: '2', slots: ['rpm', null] }] });
  });

  it('a stored blob with neither falls back to the registry defaults', () => {
    const out = migrateStoredSettings({});
    // default-enabled in display order: transF, coolantF, voltageV, stftBank1Pct
    expect(out.gaugeSetup.pages[0].slots)
      .toEqual(['speed', 'rpm', 'transF', 'coolantF', 'voltageV', 'stftBank1Pct']);
  });

  it('new installs get the designed default', () => {
    expect(DEFAULT_SETTINGS.gaugeSetup).toEqual(DEFAULT_GAUGE_SETUP);
  });
});
```

`jest-expo` already mocks AsyncStorage? Check: if importing `settings.ts` fails on
`@react-native-async-storage/async-storage`, add to `package.json` `jest.moduleNameMapper`
`"^@react-native-async-storage/async-storage$": "@react-native-async-storage/async-storage/jest/async-storage-mock"`
and say so in the report.

**Step 2: Run it to see it fail**

Run: `npx jest src/config/__tests__/settingsMigration.test.ts`
Expected: FAIL, `migrateStoredSettings` is not exported.

**Step 3: Implement**

In `settings.ts`:
- Replace `import { getDefaultEnabledPids } from './pidRegistry';` with
  `import { getDefaultEnabledPids } from './pidRegistry';` (keep it) and add
  `import { DEFAULT_GAUGE_SETUP, normalizeSetup, setupFromEnabledPids, type GaugeSetup } from './gaugeLayout';`.
- In `Settings`, delete the focus block (`focusPids`, `focusActive` and their comment)
  and the `enabledPids` block. Add:
  ```ts
  // Gauge screen: layout and gauge per slot (see config/gaugeLayout.ts)
  gaugeSetup: GaugeSetup;
  ```
- In `DEFAULT_SETTINGS`, delete `focusPids`, `focusActive` and `enabledPids`; add
  `gaugeSetup: DEFAULT_GAUGE_SETUP,`.
- Add, and use it in `loadSettings` (`return migrateStoredSettings(JSON.parse(json));`):

```ts
/**
 * Merge a stored blob over the defaults, migrating the pre-2026-12 gauge fields
 * (enabledPids, focusPids, focusActive) to gaugeSetup. A blob with no
 * enabledPids predates that field, when the registry defaults applied.
 */
export function migrateStoredSettings(stored: Record<string, unknown>): Settings {
  const { enabledPids, focusPids: _f, focusActive: _a, gaugeSetup, ...rest } = stored;
  const setup = gaugeSetup !== undefined
    ? normalizeSetup(gaugeSetup)
    : setupFromEnabledPids(enabledPids ?? getDefaultEnabledPids());
  return { ...DEFAULT_SETTINGS, ...(rest as Partial<Settings>), gaugeSetup: setup };
}
```

**Step 4: Run it to see it pass**

Run: `npx jest src/config/__tests__/settingsMigration.test.ts`. Expected: PASS.
`npx tsc --noEmit` now reports errors in `App.tsx`, `DashboardScreen.tsx`,
`SettingsScreen.tsx` and `focusLayout`/`FocusView` users. Tasks 5–9 fix those. Do not
commit until Task 5 compiles. Commit Tasks 4 and 5 together.

---

### Task 5: Poll list and App wiring

**Files:**
- Modify: `mobile/App.tsx`

**Step 1:** In `App.tsx`:
- `import { pollPidIds, type GaugeSetup } from './src/config/gaugeLayout';`
- Replace both `setEnabledPids(s.enabledPids)` calls with
  `setEnabledPids(pollPidIds(s.gaugeSetup))`.
- Delete `handleSetFocusActive` and its long comment. Add, following the same
  "build `next` outside the updater" rule that comment explained:

```ts
  // Saved from the gauge screen's edit mode. `next` is built outside the
  // updater: a setState updater must be pure, and StrictMode calls it twice.
  // The poll list follows the setup so newly placed gauges get data.
  const handleSaveGaugeSetup = useCallback((gaugeSetup: GaugeSetup) => {
    const next = { ...settings, gaugeSetup };
    setSettings(next);
    setEnabledPids(pollPidIds(gaugeSetup));
    saveSettings(next).catch(() => {});
  }, [settings]);
```

- In `<DashboardScreen>` replace the `enabledPids`, `focusPids`, `focusActive` and
  `onSetFocusActive` props with `gaugeSetup={settings.gaugeSetup}` and
  `onSaveGaugeSetup={handleSaveGaugeSetup}`.

`setEnabledPids` replaces the poller's set immediately. A gauge placed while
connected starts updating on the poller's next pass.

`App.tsx` will not compile until Task 8 changes `DashboardScreen`'s props. That's
expected; carry on.

---

### Task 6: GaugeLayout component

**Files:**
- Create: `mobile/src/components/GaugeLayout.tsx`

No Jest render tests (the project has none). Checked by `tsc` and on the phone.

```tsx
/**
 * Draws one gauge page: rows of slots that fill the available height, no
 * scrolling. Each slot measures itself so the bar can size to fit.
 */

import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, type LayoutChangeEvent } from 'react-native';
import { GaugeCard } from './GaugeCard';
import { colors, fonts } from '../config/theme';
import { LAYOUTS, type GaugePage } from '../config/gaugeLayout';
import type { GaugeId } from '../config/displayGauges';
import { barScale, displayGaugeValues, type GaugeReadings } from '../utils/gaugeFormat';
import type { Mode01Discovery } from '../config/pidRegistry';
import type { Units } from '../utils/units';

interface GaugeLayoutProps {
  page: GaugePage;
  readings: GaugeReadings;
  units: Units;
  discovery: Mode01Discovery;
  /** Edit mode: slots are outlined and tappable. */
  editing?: boolean;
  onSlotPress?: (index: number) => void;
}

export function GaugeLayout({ page, readings, units, discovery, editing, onSlotPress }: GaugeLayoutProps) {
  let index = 0;
  return (
    <View style={styles.page}>
      {LAYOUTS[page.layout].rows.map((row, r) => (
        <View key={r} style={[styles.row, { flex: row.flex }]}>
          {Array.from({ length: row.cols }, () => {
            const i = index++;
            return (
              <Slot
                key={i}
                id={page.slots[i] ?? null}
                readings={readings}
                units={units}
                discovery={discovery}
                editing={!!editing}
                onPress={onSlotPress ? () => onSlotPress(i) : undefined}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

interface SlotProps {
  id: GaugeId | null;
  readings: GaugeReadings;
  units: Units;
  discovery: Mode01Discovery;
  editing: boolean;
  onPress?: () => void;
}

function Slot({ id, readings, units, discovery, editing, onPress }: SlotProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) =>
    setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  const body = id === null
    ? <View style={styles.empty}><Text style={styles.emptyText}>{editing ? '+ ADD' : ''}</Text></View>
    : (() => {
        const { unsupported: _u, ...card } = displayGaugeValues(id, readings, units, discovery);
        return <GaugeCard {...card} scale={barScale(size.w, size.h)} />;
      })();

  return (
    <Pressable
      style={[styles.slot, editing && styles.slotEditing]}
      onLayout={onLayout}
      onPress={onPress}
      disabled={!editing}
      accessibilityRole={editing ? 'button' : undefined}
      accessibilityLabel={editing ? `Change slot: ${id ?? 'empty'}` : undefined}
    >
      {size.h > 0 && body}
      {editing && <Text style={styles.changeTag}>CHANGE</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, gap: 6 },
  row: { flexDirection: 'row', gap: 6 },
  slot: { flex: 1, borderRadius: 10 },
  slotEditing: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.amber },
  empty: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { color: colors.amber, fontSize: fonts.sizeSm, fontWeight: '900', letterSpacing: 1 },
  changeTag: {
    position: 'absolute',
    top: 6,
    right: 8,
    color: colors.amber,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
```

Run `npx tsc --noEmit`. The only errors should be the expected ones from Tasks 4–5,
none in `GaugeLayout.tsx`.

---

### Task 7: EditStrip and GaugePicker

**Files:**
- Create: `mobile/src/components/EditStrip.tsx`
- Create: `mobile/src/components/GaugePicker.tsx`

**EditStrip**: layout thumbnails, plus Cancel and Done. (Phase 2 adds Bar | Dial.)

```tsx
/** Edit-mode controls above the gauge layout: layout choice, Cancel, Done. */

import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { colors, fonts } from '../config/theme';
import { LAYOUTS, LAYOUT_IDS, type LayoutId } from '../config/gaugeLayout';

interface EditStripProps {
  layout: LayoutId;
  onLayout: (layout: LayoutId) => void;
  onCancel: () => void;
  onDone: () => void;
}

export function EditStrip({ layout, onLayout, onCancel, onDone }: EditStripProps) {
  return (
    <View style={styles.strip}>
      <View style={styles.thumbs}>
        {LAYOUT_IDS.map((id) => (
          <Pressable
            key={id}
            style={[styles.thumb, id === layout && styles.thumbOn]}
            onPress={() => onLayout(id)}
            accessibilityRole="button"
            accessibilityLabel={`Layout ${LAYOUTS[id].label}`}
          >
            <Thumb id={id} on={id === layout} />
          </Pressable>
        ))}
      </View>
      <View style={styles.actions}>
        <Pressable style={styles.btn} onPress={onCancel}>
          <Text style={styles.btnText}>CANCEL</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnDone]} onPress={onDone}>
          <Text style={[styles.btnText, styles.btnDoneText]}>DONE</Text>
        </Pressable>
      </View>
    </View>
  );
}

/** A tiny picture of the layout: rows of boxes in proportion. */
function Thumb({ id, on }: { id: LayoutId; on: boolean }) {
  const fill = on ? colors.amber : 'rgba(255, 220, 160, 0.45)';
  return (
    <View style={styles.thumbInner}>
      {LAYOUTS[id].rows.map((row, r) => (
        <View key={r} style={{ flex: row.flex, flexDirection: 'row', gap: 2 }}>
          {Array.from({ length: row.cols }, (_, c) => (
            <View key={c} style={{ flex: 1, backgroundColor: fill, borderRadius: 2 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    backgroundColor: colors.bgPill,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    borderRadius: 10,
    padding: 8,
    marginBottom: 6,
    gap: 8,
  },
  thumbs: { flexDirection: 'row', justifyContent: 'space-between' },
  thumb: {
    width: 48,
    height: 56,
    padding: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amberBorder,
  },
  thumbOn: { borderColor: colors.amber, borderWidth: 2 },
  thumbInner: { flex: 1, gap: 2 },
  actions: { flexDirection: 'row', gap: 8 },
  btn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDone: { backgroundColor: 'rgba(160, 120, 40, 0.90)', borderColor: colors.amber },
  btnText: { color: colors.textPrimary, fontSize: fonts.sizeSm, fontWeight: '900', letterSpacing: 1 },
  btnDoneText: { color: '#fff' },
});
```

**GaugePicker**: a modal list of every gauge with its live value, plus Empty.

```tsx
/** Choose the gauge for one slot. Gauges elsewhere on the page are marked. */

import React from 'react';
import { Modal, View, Text, Pressable, FlatList, StyleSheet, SafeAreaView } from 'react-native';
import { colors, fonts } from '../config/theme';
import { DISPLAY_GAUGE_IDS, gaugeLabel, type GaugeId } from '../config/displayGauges';
import { displayGaugeValues, type GaugeReadings } from '../utils/gaugeFormat';
import type { Mode01Discovery } from '../config/pidRegistry';
import type { Units } from '../utils/units';

interface GaugePickerProps {
  visible: boolean;
  slotIndex: number;
  slots: (GaugeId | null)[];
  readings: GaugeReadings;
  units: Units;
  discovery: Mode01Discovery;
  onPick: (id: GaugeId | null) => void;
  onClose: () => void;
}

export function GaugePicker({
  visible, slotIndex, slots, readings, units, discovery, onPick, onClose,
}: GaugePickerProps) {
  const rows: (GaugeId | null)[] = [...DISPLAY_GAUGE_IDS, null];
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.header}>
          <Text style={styles.title}>SLOT {slotIndex + 1}</Text>
          <Pressable style={styles.close} onPress={onClose} accessibilityRole="button">
            <Text style={styles.closeText}>CLOSE</Text>
          </Pressable>
        </View>
        <FlatList
          data={rows}
          keyExtractor={(id) => id ?? '__empty'}
          renderItem={({ item: id }) => {
            const current = slots[slotIndex] === id;
            const elsewhere = id !== null && !current ? slots.indexOf(id) : -1;
            const v = id === null ? null : displayGaugeValues(id, readings, units, discovery);
            return (
              <Pressable
                style={[styles.row, current && styles.rowCurrent]}
                onPress={() => onPick(id)}
                accessibilityRole="button"
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, elsewhere >= 0 && styles.dim]}>
                    {id === null ? 'EMPTY' : gaugeLabel(id)}
                  </Text>
                  {elsewhere >= 0 && (
                    <Text style={styles.note}>In slot {elsewhere + 1}: picking moves it here</Text>
                  )}
                </View>
                {v && (
                  <Text style={[styles.value, elsewhere >= 0 && styles.dim]}>
                    {v.value} {v.unsupported ? '' : v.unit}
                  </Text>
                )}
              </Pressable>
            );
          }}
        />
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  title: { flex: 1, color: colors.textPrimary, fontSize: fonts.sizeLg, fontWeight: '900', letterSpacing: 1 },
  close: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    justifyContent: 'center',
  },
  closeText: { color: colors.textPrimary, fontSize: fonts.sizeSm, fontWeight: '900' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 220, 160, 0.10)',
  },
  rowCurrent: { backgroundColor: 'rgba(160, 120, 40, 0.25)' },
  label: { color: colors.textPrimary, fontSize: fonts.sizeMd, fontWeight: '800' },
  value: { color: colors.textSecondary, fontSize: fonts.sizeMd, fontWeight: '700' },
  dim: { opacity: 0.55 },
  note: { color: colors.amber, fontSize: fonts.sizeXs, fontWeight: '700', marginTop: 2 },
});
```

The design says a gauge already placed is "greyed out with a note". Here it stays
tappable and **moves** (`setSlot` empties its old slot), which is what the note
says. This is gentler than blocking it.

---

### Task 8: Gauge screen

**Files:**
- Modify: `mobile/src/screens/DashboardScreen.tsx`

Changes:

1. **Imports:** remove `ScrollView`, `GaugeCard`, `getSortedPids`, `isFuelTrimSupported`,
   `gaugeCardProps`, `resolveFocusGauges`, `FocusView`. Add `GaugeLayout`,
   `EditStrip`, `GaugePicker`, and from `gaugeLayout`: `changeLayout`, `setSlot`,
   `type GaugeSetup`.
2. **Props:** replace `enabledPids`, `focusPids`, `focusActive`, `onSetFocusActive` with
   `gaugeSetup: GaugeSetup` and `onSaveGaugeSetup: (s: GaugeSetup) => void`.
3. **Delete:**
   - the `focusGauges` memo, the effect that clears `focusActive`, and the
     early-return FocusView block, with their comments;
   - the FOCUS button;
   - the speed hero (`speedHero` JSX and its styles);
   - the gauge `ScrollView` and its styles (`gaugesScroll`, `gaugesContainer`,
     `gaugeCardHalf`, `gaugeCardFull`);
   - the `focusBtn*` styles.

   Keep the explanatory comment about the non-wrapping `statusBar` row and move it
   to the pencil button.
4. **Edit state and the 5 mph lock**, after the store destructure:

```tsx
  // Edit mode holds a draft; nothing is saved until Done. Locked above 5 mph:
  // fiddling with a picker is not something to do while driving.
  const EDIT_MAX_MPH = 5;
  const moving = (speedMph ?? 0) > EDIT_MAX_MPH;
  const [draft, setDraft] = React.useState<GaugeSetup | null>(null);
  const [pickerSlot, setPickerSlot] = React.useState<number | null>(null);
  const editing = draft !== null;

  React.useEffect(() => {
    if (moving && editing) {
      setPickerSlot(null);
      setDraft(null); // discard: the van started moving
    }
  }, [moving, editing]);

  const shownSetup = draft ?? gaugeSetup;
  const page = shownSetup.pages[0];
  const discovery = { supported: supportedMode01Pids, done: mode01DiscoveryDone };
```

5. **Pencil button** in the first status row, where FOCUS was (`marginLeft: 'auto'`):

```tsx
        <Pressable
          style={[styles.editBtn, moving && styles.editBtnDisabled]}
          onPress={() => setDraft(gaugeSetup)}
          disabled={moving || editing}
          accessibilityRole="button"
          accessibilityLabel={moving ? 'Edit gauges (stop the van first)' : 'Edit gauges'}
        >
          <MaterialCommunityIcons name="pencil-outline" size={22} color={colors.amber} />
        </Pressable>
```

   Styles: `editBtn` is the same as `homeBtn` but with `marginLeft: 'auto'` and
   `borderColor: colors.amber`, `borderWidth: 2`. `editBtnDisabled` is `{ opacity: 0.35 }`.
   Check that `pencil-outline` exists in the MaterialCommunityIcons glyph map
   (`node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/MaterialCommunityIcons.json`).
6. **Body**: after the trip bar, replace the hero and the scroll list with:

```tsx
      {editing && (
        <EditStrip
          layout={page.layout}
          onLayout={(l) => setDraft((d) => (d ? changeLayout(d, l) : d))}
          onCancel={() => setDraft(null)}
          onDone={() => { if (draft) onSaveGaugeSetup(draft); setDraft(null); }}
        />
      )}

      <View style={styles.gauges}>
        <GaugeLayout
          page={page}
          readings={store as unknown as GaugeReadings}
          units={units}
          discovery={discovery}
          editing={editing}
          onSlotPress={editing ? setPickerSlot : undefined}
        />
      </View>

      <GaugePicker
        visible={pickerSlot !== null}
        slotIndex={pickerSlot ?? 0}
        slots={page.slots}
        readings={store as unknown as GaugeReadings}
        units={units}
        discovery={discovery}
        onPick={(id) => {
          setDraft((d) => (d && pickerSlot !== null ? setSlot(d, pickerSlot, id) : d));
          setPickerSlot(null);
        }}
        onClose={() => setPickerSlot(null)}
      />
```

   Style `gauges: { flex: 1, marginTop: 4 }`. Remove `rpm` and the now-unused
   `OBDData` import if `tsc` flags them. Keep `speedMph` (it's used for the lock).

7. Run `npx tsc --noEmit`. Expected remaining errors: only in `SettingsScreen.tsx`
   and the focus files (Tasks 9–10).

---

### Task 9: Settings → Gauges

**Files:**
- Modify: `mobile/src/screens/SettingsScreen.tsx`

- Remove the imports `getPidsByGroup`, `GROUP_LABELS`, `type PidGroup`,
  `MAX_FOCUS_GAUGES`, and `getSortedPids` if unused. Add
  `import { DEFAULT_GAUGE_SETUP } from '../config/gaugeLayout';`.
- Delete `togglePid`, `toggleFocusPid`, `pidGroups` and `enabledSet`.
- Replace the whole `activeTab === 'gauges'` block with:

```tsx
        {activeTab === 'gauges' && (
          <>
            <Text style={styles.sectionHeader}>GAUGE LAYOUT</Text>
            <Text style={styles.infoText}>
              Choose the layout and what each slot shows from the gauge screen: tap
              the pencil (top right) while stopped. Readings the alerts need are
              always read from the van, whether or not they are on screen.
            </Text>
            <Pressable
              style={styles.dataBtn}
              onPress={() => {
                Alert.alert('Reset gauge layout', 'Go back to the default six gauges?', [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Reset',
                    style: 'destructive',
                    onPress: () => {
                      setSettings((prev) => ({ ...prev, gaugeSetup: DEFAULT_GAUGE_SETUP }));
                      setModified(true);
                    },
                  },
                ]);
              }}
            >
              <Text style={styles.dataBtnText}>RESET GAUGE LAYOUT</Text>
            </Pressable>
          </>
        )}
```

  (`dataBtn` / `dataBtnText` already exist in this file. Check their names.)
- **Thresholds tab:** every `enabledSet.has('…') &&` guard is removed, so all
  threshold controls show. They are not tied to on-screen gauges any more.
- The `update` callback's value type includes `string[]` only for `enabledPids`. Leave
  it unless `tsc` complains.

---

### Task 10: Remove focus mode

**Files:**
- Delete: `mobile/src/components/FocusView.tsx`, `mobile/src/utils/focusLayout.ts`,
  `mobile/src/utils/__tests__/focusLayout.test.ts`

Then:
- `grep -rn "focus" mobile/src mobile/App.tsx -i` should show nothing related to focus
  mode. Old comments mentioning `FOCUS_SCALE` in `gaugeFormat.ts` and `GaugeCard.tsx`
  should be updated to say the scale comes from the slot size (`barScale`).
- `grep -rn "enabledPids\|getDefaultEnabledPids" mobile/src mobile/App.tsx`: only
  `settings.ts` (migration) and `pidRegistry.ts` remain.

**Verify:** `npx tsc --noEmit` clean. `npx jest` all pass. The count changes: the
focus tests are removed and the new ones added. Report the number.

**Commit** the Tasks 4–10 work as logical commits, each one compiling. Suggested:
1. Tasks 4+5+8+9+10 have to land together to compile:
   `feat: configurable gauge layout replaces the gauge list and focus mode`
2. Tasks 6 and 7 may be committed first on their own (they compile alone):
   `feat: GaugeLayout, EditStrip and GaugePicker components`

Order: commit Tasks 6–7, then 4+5+8+9+10.

---

### Task 11: Check on the phone

Build on the Mac: pull `redesign`, `npm install` in `mobile/`, `npm run prebuild:ios`,
`npm run ios:device`. Check:

1. **Migration:** after upgrading from the previous build, the gauge screen shows
   layout 6 with speed, RPM, then the gauges previously enabled.
2. **No scrolling:** every layout (1, 2, 3, 3+, 4, 6) fills the screen and nothing
   overflows. Text fits in the 6 layout's slots.
3. **Pencil:** it opens edit mode; layout thumbnails switch instantly; tap a slot,
   pick a gauge, and it appears. Cancel discards; Done saves and survives an app
   restart.
4. **Moving a gauge:** picking one already on the page moves it, and its old slot
   becomes empty.
5. **5 mph lock:** while moving faster than 5 mph the pencil is dimmed. Edit mode
   closes, discarding changes, if speed goes above 5 mph.
6. **Alerts:** remove coolant from the layout; a coolant alert (demo mode generates
   high values) still shows in the banner.
7. **Polling:** place fuel level, connect to the van, and it updates. Remove it; the
   debug log's "Enabled PIDs" line no longer lists it.
8. **N/A:** a fuel trim the van doesn't support shows N/A.
9. **Settings → Gauges → Reset gauge layout** restores the default after Save.
10. **No FOCUS button**, and the top row fits: Home, TRIP, heading, pencil.

Record results in the vault under `07 Logs/Vehicle Test Logs/`.
