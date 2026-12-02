# Configurable gauges, phase 2: dials — implementation plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or subagent-driven-development) to implement this plan task-by-task.

**Goal:** Add a dial style for the gauge screen, and a Bar | Dial switch in edit mode and in Settings → Gauges.

**Design:** `docs/plans/2026-12-01-configurable-gauges-design.md`, sections "Drawing a gauge" and "Edit mode". Phase 1 is on `redesign` at `ac55691` and passed on the phone.

**Architecture:**
- **Pure dial maths in `utils/dialGeometry.ts`, unit-tested:** value to angle, SVG arc paths, and warn/crit zones per gauge kind.
- **`DialGauge` renders it** with `react-native-svg`. That is already a dependency, because `TripChart` uses it, so **no new native module and no prebuild** (this corrects the design doc).
- **Style is stored as `Settings.gaugeStyle`** (`'bar' | 'dial'`), next to `gaugeSetup`. The edit-mode draft carries it, so Cancel reverts it too.
- **The warning-label logic** (CAUTION, DANGER, LOW, HIGH, OK, LEAN, RICH) moves out of `SegmentBar` into a shared pure function, so the bar and the dial always say the same thing.

**Tech stack:** Expo SDK 54, React Native 0.81, TypeScript, Jest (`jest-expo`), react-native-svg 15.12.1.

**Deviations from the design doc, on purpose:**
- **No separate `Gauge` and `BarGauge` components.** `GaugeCard` stays the bar, and `GaugeLayout`'s `Slot` chooses between it and `DialGauge`. The extra wrappers would add nothing.
- **Fuel-trim zones beyond ±warn are amber, not red.** Fuel trim has no `crit` and raises no alert, so amber is the honest colour. The bar paints those segments red; leave the bar alone.
- **No numbers at the ends of the arc.** At layout 6 sizes they collide with the title in the bottom opening, and the value is shown in the middle anyway.

**Working directory for every command:** `C:\GitHub\promaster_dash-redesign\mobile` (branch `redesign`).

**Commits:** end every message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. On Windows, use Git Bash with a heredoc (`git commit -F - <<'EOF' ... EOF`). PowerShell here-strings break on quotes, and `Set-Content` adds a BOM.

---

### Task 1: Shared warning label

**Files:**
- Modify: `mobile/src/utils/gaugeFormat.ts` (add `gaugeStatusLabel`)
- Modify: `mobile/src/components/SegmentBar.tsx` (use it)
- Test: `mobile/src/utils/__tests__/gaugeFormat.test.ts` (append)

**Step 1: Write the failing test.** Append to `gaugeFormat.test.ts`:

```ts
import { gaugeStatusLabel } from '../gaugeFormat';

describe('gaugeStatusLabel', () => {
  it('temp: caution at warn, danger at crit', () => {
    expect(gaugeStatusLabel('temp', 200, 220, 245)).toBe('');
    expect(gaugeStatusLabel('temp', 220, 220, 245)).toBe('CAUTION');
    expect(gaugeStatusLabel('temp', 250, 220, 245)).toBe('DANGER');
  });

  it('volt: low below warn, high above crit, otherwise OK', () => {
    expect(gaugeStatusLabel('volt', 12.0, 12.2, 15)).toBe('LOW');
    expect(gaugeStatusLabel('volt', 13.8, 12.2, 15)).toBe('OK');
    expect(gaugeStatusLabel('volt', 15.2, 12.2, 15)).toBe('HIGH');
  });

  it('pressure_low: low is bad', () => {
    expect(gaugeStatusLabel('pressure_low', 40, 25, 7)).toBe('');
    expect(gaugeStatusLabel('pressure_low', 20, 25, 7)).toBe('CAUTION');
    expect(gaugeStatusLabel('pressure_low', 5, 25, 7)).toBe('DANGER');
  });

  it('fuel_trim: lean or rich beyond warn', () => {
    expect(gaugeStatusLabel('fuel_trim', 5, 10, null)).toBe('');
    expect(gaugeStatusLabel('fuel_trim', 12, 10, null)).toBe('LEAN');
    expect(gaugeStatusLabel('fuel_trim', -12, 10, null)).toBe('RICH');
  });

  it('nothing for no reading, info or percent', () => {
    expect(gaugeStatusLabel('temp', null, 220, 245)).toBe('');
    expect(gaugeStatusLabel('info', 50, null, null)).toBe('');
    expect(gaugeStatusLabel('percent', 99, null, null)).toBe('');
  });
});
```

**Step 2: Run it and confirm it fails.**
`npx jest src/utils/__tests__/gaugeFormat.test.ts`, expected FAIL: `gaugeStatusLabel` is not a function.

**Step 3: Implement.** Add to `gaugeFormat.ts`, after `formatGaugeValue`:

```ts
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
  if (value === null) return '';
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
```

In `SegmentBar.tsx`:
- import it: `import { gaugeStatusLabel } from '../utils/gaugeFormat';`
- in the fuel-trim branch, replace the `trimLabel` computation with `const trimLabel = gaugeStatusLabel(mode, value, warn, crit);`
- in the main branch, replace the whole `let label = ''; if (value !== null) { ... }` block with `const label = gaugeStatusLabel(mode, value, warn, crit);`

Make no other change to the bar.

**Step 4: Run all tests.**
`npx jest`, expected: all pass (162 plus the new ones). `npx tsc --noEmit` is clean.

**Step 5: Commit.**
```bash
git add src/utils/gaugeFormat.ts src/utils/__tests__/gaugeFormat.test.ts src/components/SegmentBar.tsx
git commit -F - <<'EOF'
refactor: share the gauge warning label between bar and dial

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 2: Dial geometry

**Files:**
- Create: `mobile/src/utils/dialGeometry.ts`
- Test: `mobile/src/utils/__tests__/dialGeometry.test.ts`

**Step 1: Write the failing test.** Create `dialGeometry.test.ts`:

```ts
/** Dial maths: angles, arc paths and warning zones. */

import {
  DIAL_START, DIAL_END, valueToAngle, polar, arcPath, dialZones,
} from '../dialGeometry';

describe('valueToAngle', () => {
  it('sweeps 240 degrees, open at the bottom', () => {
    expect(DIAL_START).toBe(-120);
    expect(DIAL_END).toBe(120);
  });

  it('maps min, mid and max', () => {
    expect(valueToAngle(0, 0, 100)).toBe(-120);
    expect(valueToAngle(50, 0, 100)).toBe(0);
    expect(valueToAngle(100, 0, 100)).toBe(120);
  });

  it('clamps out-of-range values to the ends', () => {
    expect(valueToAngle(-5, 0, 100)).toBe(-120);
    expect(valueToAngle(500, 0, 100)).toBe(120);
  });

  it('puts zero at the top of a centre-zero range (fuel trim)', () => {
    expect(valueToAngle(0, -25, 25)).toBe(0);
  });

  it('no reading means no needle', () => {
    expect(valueToAngle(null, 0, 100)).toBeNull();
    expect(valueToAngle(NaN, 0, 100)).toBeNull();
  });

  it('survives a zero-width range', () => {
    expect(valueToAngle(5, 10, 10)).toBe(-120);
  });
});

describe('polar', () => {
  it('measures clockwise from 12 o\'clock', () => {
    const top = polar(50, 50, 10, 0);
    expect(top.x).toBeCloseTo(50);
    expect(top.y).toBeCloseTo(40);
    const right = polar(50, 50, 10, 90);
    expect(right.x).toBeCloseTo(60);
    expect(right.y).toBeCloseTo(50);
  });
});

describe('arcPath', () => {
  it('draws the full sweep as a large arc', () => {
    expect(arcPath(50, 50, 40, -120, 120)).toMatch(/^M [\d.-]+ [\d.-]+ A 40\.00 40\.00 0 1 1 [\d.-]+ [\d.-]+$/);
  });

  it('a short arc is not a large arc', () => {
    expect(arcPath(50, 50, 40, 0, 30)).toContain(' 0 0 1 ');
  });

  it('nothing for an empty or reversed span', () => {
    expect(arcPath(50, 50, 40, 30, 30)).toBe('');
    expect(arcPath(50, 50, 40, 30, 10)).toBe('');
  });
});

describe('dialZones', () => {
  it('temp: amber warn to crit, red beyond crit', () => {
    expect(dialZones('temp', 140, 280, 220, 245)).toEqual([
      { from: 220, to: 245, level: 'warn' },
      { from: 245, to: 280, level: 'crit' },
    ]);
  });

  it('volt: amber below the low warn, red above the high crit', () => {
    expect(dialZones('volt', 11, 15.5, 12.2, 15)).toEqual([
      { from: 11, to: 12.2, level: 'warn' },
      { from: 15, to: 15.5, level: 'crit' },
    ]);
  });

  it('pressure_low: red below crit, amber from crit to warn', () => {
    expect(dialZones('pressure_low', 0, 100, 25, 7)).toEqual([
      { from: 0, to: 7, level: 'crit' },
      { from: 7, to: 25, level: 'warn' },
    ]);
  });

  it('fuel_trim: amber at both ends beyond warn', () => {
    expect(dialZones('fuel_trim', -25, 25, 10, null)).toEqual([
      { from: -25, to: -10, level: 'warn' },
      { from: 10, to: 25, level: 'warn' },
    ]);
  });

  it('plain arc for info or no limits', () => {
    expect(dialZones('info', 0, 7000, null, null)).toEqual([]);
    expect(dialZones('percent', 0, 100, null, null)).toEqual([]);
  });

  it('clips limits to the range and drops empty zones', () => {
    expect(dialZones('temp', 140, 280, 300, 320)).toEqual([]);
    expect(dialZones('temp', 140, 280, 100, 245)).toEqual([
      { from: 140, to: 245, level: 'warn' },
      { from: 245, to: 280, level: 'crit' },
    ]);
  });
});
```

**Step 2: Run it and confirm it fails.**
`npx jest src/utils/__tests__/dialGeometry.test.ts`, expected FAIL: cannot find module `../dialGeometry`.

**Step 3: Implement.** Create `dialGeometry.ts`:

```ts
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
```

**Step 4: Run all tests.**
`npx jest`, expected: all pass. `npx tsc --noEmit` is clean.

**Step 5: Commit.**
```bash
git add src/utils/dialGeometry.ts src/utils/__tests__/dialGeometry.test.ts
git commit -F - <<'EOF'
feat: dial geometry — angles, arc paths and warning zones

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 3: The `gaugeStyle` setting

**Files:**
- Modify: `mobile/src/config/gaugeLayout.ts` (add `GaugeStyle`, `DEFAULT_GAUGE_STYLE`, `normalizeGaugeStyle`)
- Modify: `mobile/src/config/settings.ts`
- Test: `mobile/src/config/__tests__/settingsMigration.test.ts` (append)

**Step 1: Write the failing test.** Append inside the `describe('migrateStoredSettings', ...)` block:

```ts
  it('gauge style defaults to bar, keeps dial, and repairs garbage', () => {
    expect(DEFAULT_SETTINGS.gaugeStyle).toBe('bar');
    expect(migrateStoredSettings({}).gaugeStyle).toBe('bar');
    expect(migrateStoredSettings({ gaugeStyle: 'dial' }).gaugeStyle).toBe('dial');
    expect(migrateStoredSettings({ gaugeStyle: 'sparkle' }).gaugeStyle).toBe('bar');
    expect(migrateStoredSettings({ gaugeStyle: 7 }).gaugeStyle).toBe('bar');
  });
```

**Step 2: Run it and confirm it fails.**
`npx jest src/config/__tests__/settingsMigration.test.ts`, expected FAIL (`gaugeStyle` undefined).

**Step 3: Implement.**

In `gaugeLayout.ts`, near the other exported types:

```ts
/** Bar or dial, for the whole gauge screen. Per-gauge style is deferred. */
export type GaugeStyle = 'bar' | 'dial';
export const DEFAULT_GAUGE_STYLE: GaugeStyle = 'bar';

export function normalizeGaugeStyle(raw: unknown): GaugeStyle {
  return raw === 'dial' ? 'dial' : 'bar';
}
```

In `settings.ts`:
- Import `DEFAULT_GAUGE_STYLE`, `normalizeGaugeStyle` and `type GaugeStyle` from `./gaugeLayout`.
- In `interface Settings`, under `gaugeSetup`, add:
  ```ts
  // Gauge screen: bar or dial for every gauge
  gaugeStyle: GaugeStyle;
  ```
- In `DEFAULT_SETTINGS`, under `gaugeSetup`, add `gaugeStyle: DEFAULT_GAUGE_STYLE,`.
- In `migrateStoredSettings`, pull `gaugeStyle` out alongside `gaugeSetup` and normalize it:
  ```ts
  const { enabledPids, focusPids: _f, focusActive: _a, gaugeSetup, gaugeStyle, ...rest } = stored;
  ...
  return {
    ...DEFAULT_SETTINGS,
    ...(rest as Partial<Settings>),
    gaugeSetup: setup,
    gaugeStyle: normalizeGaugeStyle(gaugeStyle),
  };
  ```

**Step 4: Run all tests.**
`npx jest`, expected: all pass. `npx tsc --noEmit` is clean.

**Step 5: Commit.**
```bash
git add src/config/gaugeLayout.ts src/config/settings.ts src/config/__tests__/settingsMigration.test.ts
git commit -F - <<'EOF'
feat: gaugeStyle setting (bar or dial), defaulting to bar

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 4: `DialGauge` component

**Files:**
- Create: `mobile/src/components/DialGauge.tsx`

There is no component test harness in this repo; the maths is covered by Task 2, and the drawing is checked on the phone (Task 8).

**Step 1: Implement.** Create `DialGauge.tsx`:

```tsx
/**
 * Round dial: a 240 degree arc open at the bottom, warn/crit zones from the
 * gauge's limits, and a pointer at the current value. Value and unit in the
 * middle, title in the bottom opening. Sizes itself to the slot it is given.
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path, Line } from 'react-native-svg';
import { colors } from '../config/theme';
import { DIAL_START, DIAL_END, arcPath, dialZones, polar, valueToAngle } from '../utils/dialGeometry';
import { gaugeStatusLabel, type GaugeCardValues } from '../utils/gaugeFormat';

interface DialGaugeProps extends GaugeCardValues {
  /** The slot's measured size, in points. */
  width: number;
  height: number;
}

/** Card frame padding (matches GaugeCard) plus breathing room round the circle. */
const FRAME = 5;
const INSET = 6;

export function DialGauge({
  title, value, unit, rawValue, min, max, mode, warn, crit, width, height,
}: DialGaugeProps) {
  const d = Math.max(0, Math.min(width, height) - 2 * (FRAME + INSET));
  const sw = d * 0.09;            // arc thickness
  const c = d / 2;                // centre (x and y)
  const r = c - sw / 2 - 1;       // arc radius, to the middle of the stroke

  const angle = valueToAngle(rawValue, min, max);
  const zones = dialZones(mode, min, max, warn, crit);
  const status = gaugeStatusLabel(mode, rawValue, warn, crit);
  const at = (v: number) => valueToAngle(v, min, max) ?? DIAL_START;

  const tip = angle === null ? null : polar(c, c, r + sw / 2, angle);
  const tail = angle === null ? null : polar(c, c, r * 0.68, angle);

  return (
    <View style={styles.card}>
      <View style={styles.inner}>
        {d > 0 && (
          <View style={{ width: d, height: d }}>
            <Svg width={d} height={d}>
              <Path
                d={arcPath(c, c, r, DIAL_START, DIAL_END)}
                stroke={colors.segEmpty}
                strokeWidth={sw}
                fill="none"
              />
              {zones.map((z, i) => (
                <Path
                  key={i}
                  d={arcPath(c, c, r, at(z.from), at(z.to))}
                  stroke={z.level === 'crit' ? colors.segCrit : colors.segWarn}
                  strokeWidth={sw}
                  fill="none"
                />
              ))}
              {tip && tail && (
                <Line
                  x1={tail.x} y1={tail.y} x2={tip.x} y2={tip.y}
                  stroke={colors.textPrimary}
                  strokeWidth={Math.max(2, sw * 0.45)}
                  strokeLinecap="round"
                />
              )}
            </Svg>

            {/* Value, unit and status, centred inside the arc. */}
            <View style={[styles.centre, { paddingHorizontal: d * 0.2 }]} pointerEvents="none">
              <Text
                style={[styles.value, { fontSize: d * 0.22 }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.5}
              >
                {value}
              </Text>
              <Text style={[styles.unit, { fontSize: d * 0.08 }]} numberOfLines={1}>
                {unit}
              </Text>
              {status !== '' && (
                <Text style={[styles.status, { fontSize: d * 0.065 }]} numberOfLines={1}>
                  {status}
                </Text>
              )}
            </View>

            {/* Title in the opening at the bottom of the arc. */}
            <Text
              style={[styles.title, { fontSize: d * 0.085, bottom: d * 0.03, left: d * 0.15, right: d * 0.15 }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
              pointerEvents="none"
            >
              {title}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Same frame as GaugeCard, so switching style keeps the screen's look.
  card: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: 'rgba(70, 62, 48, 0.86)',
    padding: FRAME,
  },
  inner: {
    flex: 1,
    borderRadius: 8,
    backgroundColor: colors.bgCard,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  centre: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    color: colors.textPrimary,
    fontWeight: '900',
    textAlign: 'center',
  },
  unit: {
    color: colors.textMuted,
    fontWeight: '800',
  },
  status: {
    color: colors.textSecondary,
    fontWeight: '800',
    letterSpacing: 1,
    marginTop: 2,
  },
  title: {
    position: 'absolute',
    color: colors.textSecondary,
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
});
```

**Step 2: Type-check.** `npx tsc --noEmit` is clean. `npx jest` still passes.

**Step 3: Commit.**
```bash
git add src/components/DialGauge.tsx
git commit -F - <<'EOF'
feat: DialGauge — 240 degree arc with warning zones and a pointer

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 5: The layout draws either style

**Files:**
- Modify: `mobile/src/components/GaugeLayout.tsx`

**Step 1: Implement.**
- Import `DialGauge` from `./DialGauge` and `type GaugeStyle` from `../config/gaugeLayout`.
- Add `gaugeStyle: GaugeStyle;` to `GaugeLayoutProps`, with doc comment `/** Bar or dial for every slot. */`, destructure it, and pass `gaugeStyle={gaugeStyle}` to each `<Slot>`.
- Add `gaugeStyle: GaugeStyle;` to `SlotProps` and destructure it.
- In `Slot`, replace the GaugeCard line inside the IIFE:

```tsx
        const { unsupported: _u, ...card } = displayGaugeValues(id, readings, units, discovery);
        return gaugeStyle === 'dial'
          ? <DialGauge {...card} width={size.w} height={size.h} />
          : <GaugeCard {...card} scale={barScale(size.w, size.h)} />;
```

Update the file's header comment: "Each slot measures itself so the gauge (bar or dial) can size to fit."

**Step 2: Type-check.** `npx tsc --noEmit` now fails in `DashboardScreen.tsx` (missing `gaugeStyle`). That is expected and is fixed in Task 6. Do not commit yet; go straight to Task 6.

---

### Task 6: Bar | Dial switch in edit mode

**Files:**
- Modify: `mobile/src/components/EditStrip.tsx`
- Modify: `mobile/src/screens/DashboardScreen.tsx`
- Modify: `mobile/App.tsx`

**Step 1: EditStrip.** Add the switch to the actions row, before Cancel, so the strip gets no taller.
- Import `type GaugeStyle` from `../config/gaugeLayout`.
- Props: add `gaugeStyle: GaugeStyle;` and `onChangeStyle: (style: GaugeStyle) => void;`. Update the header comment to "layout choice, Bar | Dial, Cancel, Done".
- Replace the actions `<View>` with:

```tsx
      <View style={styles.actions}>
        <View style={styles.styleToggle}>
          {(['bar', 'dial'] as const).map((s) => (
            <Pressable
              key={s}
              style={[styles.styleBtn, gaugeStyle === s && styles.styleBtnOn]}
              onPress={() => onChangeStyle(s)}
              accessibilityRole="button"
              accessibilityLabel={s === 'bar' ? 'Bar gauges' : 'Dial gauges'}
              accessibilityState={{ selected: gaugeStyle === s }}
            >
              <Text style={[styles.btnText, gaugeStyle === s && styles.btnDoneText]}>
                {s.toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>
        <Pressable style={styles.btn} onPress={onCancel} accessibilityRole="button">
          <Text style={styles.btnText}>CANCEL</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.btnDone]} onPress={onDone} accessibilityRole="button">
          <Text style={[styles.btnText, styles.btnDoneText]}>DONE</Text>
        </Pressable>
      </View>
```

- Add styles:

```ts
  styleToggle: {
    flex: 1.3,
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    overflow: 'hidden',
  },
  styleBtn: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  styleBtnOn: { backgroundColor: 'rgba(160, 120, 40, 0.90)' },
```

**Step 2: DashboardScreen.** The draft now carries the style, so Cancel reverts it and Done saves both.
- Import `type GaugeStyle` alongside `GaugeSetup`.
- Props:
  ```ts
  gaugeSetup: GaugeSetup;
  gaugeStyle: GaugeStyle;
  onSaveGaugeSetup: (setup: GaugeSetup, style: GaugeStyle) => void;
  ```
  and destructure `gaugeStyle`.
- Replace the draft state and its uses:

```tsx
  type Draft = { setup: GaugeSetup; style: GaugeStyle };
  const [draft, setDraft] = React.useState<Draft | null>(null);
```

  - Edit button: `onPress={() => setDraft({ setup: gaugeSetup, style: gaugeStyle })}`
  - `const shownSetup = draft?.setup ?? gaugeSetup;` and `const shownStyle = draft?.style ?? gaugeStyle;`
  - EditStrip:
    ```tsx
        <EditStrip
          layout={page.layout}
          gaugeStyle={shownStyle}
          onChangeLayout={(l) => setDraft((d) => (d ? { ...d, setup: changeLayout(d.setup, l) } : d))}
          onChangeStyle={(s) => setDraft((d) => (d ? { ...d, style: s } : d))}
          onCancel={() => setDraft(null)}
          onDone={() => { if (draft) onSaveGaugeSetup(draft.setup, draft.style); setDraft(null); }}
        />
    ```
  - GaugeLayout: add `gaugeStyle={shownStyle}`.
  - GaugePicker `onPick`:
    ```tsx
          setDraft((d) => (d && pickerSlot !== null ? { ...d, setup: setSlot(d.setup, pickerSlot, id) } : d));
    ```
  - The moving-discard effect and `editing = draft !== null` are unchanged.

**Step 3: App.tsx.**
- Import `type GaugeStyle` alongside `GaugeSetup`.
- Change the handler:

```tsx
  const handleSaveGaugeSetup = useCallback((gaugeSetup: GaugeSetup, gaugeStyle: GaugeStyle) => {
    const next = { ...settings, gaugeSetup, gaugeStyle };
    setSettings(next);
    setEnabledPids(pollPidIds(gaugeSetup));
    saveSettings(next).catch(() => {});
  }, [settings]);
```

- On `<DashboardScreen>`, add `gaugeStyle={settings.gaugeStyle}`.

**Step 4: Verify.** `npx tsc --noEmit` is clean and `npx jest` passes.

**Step 5: Commit (Tasks 5 and 6 together).**
```bash
git add src/components/GaugeLayout.tsx src/components/EditStrip.tsx src/screens/DashboardScreen.tsx App.tsx
git commit -F - <<'EOF'
feat: Bar | Dial switch in gauge edit mode

The style rides in the edit draft with the layout, so Cancel reverts it
and Done saves both.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 7: Bar | Dial in Settings → Gauges

**Files:**
- Modify: `mobile/src/screens/SettingsScreen.tsx`

**Step 1: Implement.** In the `activeTab === 'gauges'` block, above `GAUGE LAYOUT`, add a style row in the same pattern as the Temperature units toggle on the Display tab (`unitRow`, `unitToggle`, `unitBtn`, `unitBtnActive`, `unitBtnText`, `unitBtnTextActive`):

```tsx
            <Text style={styles.sectionHeader}>GAUGE STYLE</Text>
            <View style={styles.unitRow}>
              <Text style={styles.switchLabel}>Gauges</Text>
              <View style={styles.unitToggle}>
                {(['bar', 'dial'] as const).map((s) => (
                  <Pressable
                    key={s}
                    style={[styles.unitBtn, settings.gaugeStyle === s && styles.unitBtnActive]}
                    onPress={() => update('gaugeStyle', s)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: settings.gaugeStyle === s }}
                  >
                    <Text style={[styles.unitBtnText, settings.gaugeStyle === s && styles.unitBtnTextActive]}>
                      {s.toUpperCase()}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
```

Give the existing `GAUGE LAYOUT` header `style={[styles.sectionHeader, { marginTop: 20 }]}`, as the Display tab does for its second section. In its info text, change "Choose the layout and what each slot shows" to "Choose the layout, bar or dial, and what each slot shows".

**Reset gauge layout** stays layout-only; it does not touch the style.

The screen saves on "← Save" and App reloads settings on the way back (`handleSettingsBack`), so no App change is needed.

**Step 2: Verify.** `npx tsc --noEmit` is clean and `npx jest` passes.

**Step 3: Commit.**
```bash
git add src/screens/SettingsScreen.tsx
git commit -F - <<'EOF'
feat: Bar | Dial switch in Settings > Gauges

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 8: Docs, final check, push

**Step 1:** In `docs/plans/2026-12-01-configurable-gauges-design.md`:
- set **Status** to "phase 1 done and tested on the phone; phase 2 (dials) implemented, awaiting phone test";
- in "Code layout", replace the `react-native-svg` paragraph with: "`react-native-svg` was already a dependency (TripChart), so no new native module and no prebuild.";
- note the three deviations listed at the top of this plan.

**Step 2:** `npx tsc --noEmit` is clean and `npx jest` passes all. Record the test count.

**Step 3: Commit and push.**
```bash
git add ../docs/plans
git commit -F - <<'EOF'
docs: configurable gauges design updated for phase 2

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
git push origin redesign
```

---

### Task 9: Phone checklist (Marc, on the Mac)

On the Mac, in the `promaster_dash-redesign` worktree: `git pull`, then in `mobile/` run `npm run prebuild:ios` and `npm run ios:device`. The dials need no prebuild, but the app rename to ProMasters Only (`430ab4b`) changed the display name in `app.json`, which does.

- [ ] Edit mode shows BAR | DIAL beside Cancel and Done; nothing on the strip is cut off.
- [ ] Switching to DIAL redraws the gauges live in the draft; Cancel goes back to bars; DIAL then Done keeps dials after leaving and reopening the app.
- [ ] Settings → Gauges → BAR / DIAL changes the gauge screen after "← Save".
- [ ] Each layout (1, 2, 3, 3+, 4, 6) in dial style: circles fit, nothing overlaps the next slot, and titles in the bottom opening are readable.
- [ ] Layout 6 dials are readable at arm's length in daylight.
- [ ] Trans temp, coolant: amber band then red band at the top end. Voltage: amber at the low end, red at the high end. Oil pressure (if placed): red at the low end, then amber.
- [ ] Fuel trim: pointer straight up at 0, amber bands at both ends; an unsupported trim shows N/A with no pointer.
- [ ] Speed and RPM: plain arc, pointer moves with the van; "--" and no pointer before data arrives.
- [ ] Celsius / km/h: bands and pointer still line up with the numbers.
- [ ] The edit lock above 5 mph still discards the draft, including a style change.
- [ ] Bars look exactly as before (the label refactor changed nothing visible).
