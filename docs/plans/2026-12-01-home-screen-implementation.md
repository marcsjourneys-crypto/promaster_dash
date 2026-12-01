# Home Screen and Tile Navigation Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Open the app on a Home screen of tiles, with live maintenance status, a
history-stack Back, and GPS/trip recording that runs regardless of screen.

**Architecture:** No navigation library. `App.tsx` replaces its single `screen`
state with a history stack driven by two pure functions in `utils/navigation.ts`.
`HomeScreen` renders `HomeTile`s; the Maintenance tile text and colour come from a
pure `summarizeMaintenance`. GPS and demo data move from `DashboardScreen` into a
render-nothing `VehicleDataPipeline` mounted by `App`.

**Tech Stack:** Expo SDK 54, React Native, TypeScript, Zustand, Jest (`jest-expo`),
`@expo/vector-icons` (MaterialCommunityIcons), `expo-constants`.

**Design:** `docs/plans/2026-12-01-home-screen-design.md`

**Working directory:** `C:\GitHub\promaster_dash-redesign` (branch `redesign`). All
`npx` commands run from `mobile/`. Baseline before starting: 116 tests pass,
`npx tsc --noEmit` is clean.

---

### Task 1: Navigation stack (pure)

**Files:**
- Create: `mobile/src/utils/navigation.ts`
- Test: `mobile/src/utils/__tests__/navigation.test.ts`

**Step 1: Write the failing test**

```ts
/** History-stack navigation: push to open, pop to go back, Home is the root. */

import { pushScreen, popScreen, HOME } from '../navigation';

describe('pushScreen', () => {
  it('opens a tile screen on top of home', () => {
    expect(pushScreen([HOME], 'trips')).toEqual([HOME, 'trips']);
  });

  it('opening home resets the stack', () => {
    expect(pushScreen([HOME, 'dashboard', 'ble'], HOME)).toEqual([HOME]);
  });

  it('opening the screen already on top does nothing', () => {
    const stack = [HOME, 'dashboard'];
    expect(pushScreen(stack, 'dashboard')).toBe(stack);
  });
});

describe('popScreen', () => {
  it('tile then back returns home', () => {
    expect(popScreen(pushScreen([HOME], 'maintenance'))).toEqual([HOME]);
  });

  it('gauges -> bluetooth -> back returns to gauges', () => {
    const s = pushScreen(pushScreen([HOME], 'dashboard'), 'ble');
    expect(popScreen(s)).toEqual([HOME, 'dashboard']);
  });

  it('settings -> debug -> back -> back lands on settings, then home', () => {
    const s = pushScreen(pushScreen([HOME], 'settings'), 'debug');
    const once = popScreen(s);
    expect(once).toEqual([HOME, 'settings']);
    expect(popScreen(once)).toEqual([HOME]);
  });

  it('back at home stays at home', () => {
    expect(popScreen([HOME])).toEqual([HOME]);
  });

  it('back from an empty stack falls back to home', () => {
    expect(popScreen([])).toEqual([HOME]);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest src/utils/__tests__/navigation.test.ts`
Expected: FAIL, `Cannot find module '../navigation'`.

**Step 3: Write minimal implementation**

```ts
/**
 * Screen history for App.tsx. The visible screen is the last entry; Home is
 * always the root. Pure so it can be unit-tested without rendering.
 */

export const HOME = 'home';

/** Open `target`. Home resets the history; re-opening the top screen is a no-op. */
export function pushScreen<S extends string>(stack: readonly S[], target: S): S[] {
  if (target === HOME) return [target];
  if (stack[stack.length - 1] === target) return stack as S[];
  return [...stack, target];
}

/** Go back one level, never below Home. */
export function popScreen<S extends string>(stack: readonly S[]): S[] {
  if (stack.length <= 1) return [HOME as S];
  return stack.slice(0, -1);
}
```

**Step 4: Run test to verify it passes**

Run: `npx jest src/utils/__tests__/navigation.test.ts`
Expected: PASS, 8 tests.

**Step 5: Commit**

```bash
git add mobile/src/utils/navigation.ts mobile/src/utils/__tests__/navigation.test.ts
git commit -m "feat: history-stack navigation helpers for the home screen"
```

---

### Task 2: Maintenance tile summary (pure)

**Files:**
- Create: `mobile/src/utils/maintenanceSummary.ts`
- Test: `mobile/src/utils/__tests__/maintenanceSummary.test.ts`

`ServiceStatus` is `'OK' | 'UPCOMING' | 'DUE SOON' | 'OVERDUE' | 'UNKNOWN'`
(`mobile/src/services/maintenanceService.ts:3`). Import it as a type only, so the
test does not load the SQLite-backed service.

**Step 1: Write the failing test**

```ts
/** Text and tone for the Home screen's Maintenance tile. */

import { summarizeMaintenance } from '../maintenanceSummary';
import type { ServiceStatus } from '../../services/maintenanceService';

const rows = (...s: ServiceStatus[]) => s.map((status) => ({ status }));

describe('summarizeMaintenance', () => {
  it('shows all up to date when nothing is due', () => {
    expect(summarizeMaintenance(rows('OK', 'UPCOMING', 'UNKNOWN')))
      .toEqual({ text: 'All up to date', tone: 'normal' });
  });

  it('counts due-soon items in amber', () => {
    expect(summarizeMaintenance(rows('DUE SOON', 'OK', 'DUE SOON')))
      .toEqual({ text: '2 due soon', tone: 'warn' });
  });

  it('overdue wins over due soon and shows in red', () => {
    expect(summarizeMaintenance(rows('DUE SOON', 'OVERDUE', 'OK')))
      .toEqual({ text: '1 overdue', tone: 'bad' });
  });

  it('falls back to the plain subtitle when the schedule is empty', () => {
    expect(summarizeMaintenance([])).toEqual({ text: 'Track maintenance', tone: 'normal' });
  });

  it('falls back to the plain subtitle when the schedule could not load', () => {
    expect(summarizeMaintenance(null)).toEqual({ text: 'Track maintenance', tone: 'normal' });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest src/utils/__tests__/maintenanceSummary.test.ts`
Expected: FAIL, `Cannot find module '../maintenanceSummary'`.

**Step 3: Write minimal implementation**

```ts
/**
 * The Maintenance tile's live status line. Only OVERDUE and DUE SOON count,
 * matching the launch popup this replaces. Pure for testing.
 */

import type { ServiceStatus } from '../services/maintenanceService';

export type TileTone = 'normal' | 'warn' | 'bad';

export interface TileSummary {
  text: string;
  tone: TileTone;
}

const FALLBACK: TileSummary = { text: 'Track maintenance', tone: 'normal' };

export function summarizeMaintenance(
  schedule: readonly { status: ServiceStatus }[] | null,
): TileSummary {
  if (!schedule || schedule.length === 0) return FALLBACK;
  const overdue = schedule.filter((r) => r.status === 'OVERDUE').length;
  if (overdue > 0) return { text: `${overdue} overdue`, tone: 'bad' };
  const dueSoon = schedule.filter((r) => r.status === 'DUE SOON').length;
  if (dueSoon > 0) return { text: `${dueSoon} due soon`, tone: 'warn' };
  return { text: 'All up to date', tone: 'normal' };
}
```

**Step 4: Run test to verify it passes**

Run: `npx jest src/utils/__tests__/maintenanceSummary.test.ts`
Expected: PASS, 5 tests.

**Step 5: Commit**

```bash
git add mobile/src/utils/maintenanceSummary.ts mobile/src/utils/__tests__/maintenanceSummary.test.ts
git commit -m "feat: maintenance status summary for the home tile"
```

---

### Task 3: Add the icon and constants packages

**Files:**
- Modify: `mobile/package.json`, `mobile/package-lock.json`

Both exist only nested under `node_modules/expo/node_modules/`, so the app cannot
import them until they are declared. `npx expo install` picks the SDK 54 versions.
The icon names used in Tasks 4, 5 and 8 (`gauge`, `oil`, `map-marker-path`,
`engine-outline`, `bell-alert-outline`, `bluetooth`, `cog-outline`, `home-outline`)
were checked against the MaterialCommunityIcons glyph map.

**Step 1: Install**

Run: `npx expo install @expo/vector-icons expo-constants`
Expected: both added to `dependencies` in `package.json`.

**Step 2: Verify nothing broke**

Run: `npx tsc --noEmit` then `npx jest`
Expected: clean; 129 tests pass (116 + 8 + 5).

**Step 3: Commit**

```bash
git add mobile/package.json mobile/package-lock.json
git commit -m "chore: declare @expo/vector-icons and expo-constants"
```

---

### Task 4: HomeTile component

**Files:**
- Create: `mobile/src/components/HomeTile.tsx`

No unit test: the project does not render components in Jest. Logic lives in
Task 2. Verified by `tsc` here and on the phone in Task 9.

**Step 1: Write the component**

```tsx
/** One Home screen tile: icon, title, one-line subtitle, optional alert tone. */

import React from 'react';
import { Pressable, Text, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, fonts } from '../config/theme';
import type { TileTone } from '../utils/maintenanceSummary';

export type TileIcon = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

interface HomeTileProps {
  icon: TileIcon;
  title: string;
  subtitle: string;
  tone?: TileTone;
  wide?: boolean;
  onPress: () => void;
}

const TONE_COLOR: Record<TileTone, string> = {
  normal: 'rgba(150, 145, 135, 0.78)',
  warn: colors.amber,
  bad: 'rgb(240, 80, 60)',
};

export function HomeTile({ icon, title, subtitle, tone = 'normal', wide, onPress }: HomeTileProps) {
  const alert = tone !== 'normal';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        wide ? styles.wide : styles.half,
        alert && { borderColor: TONE_COLOR[tone] },
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
    >
      <View style={wide ? styles.rowContent : styles.colContent}>
        <MaterialCommunityIcons name={icon} size={wide ? 40 : 34} color={colors.amber} />
        <View style={wide ? styles.wideText : styles.centerText}>
          <Text style={styles.title}>{title}</Text>
          <Text style={[styles.subtitle, { color: TONE_COLOR[tone] }]} numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: 'rgba(35, 32, 26, 0.90)',
    borderWidth: 2,
    borderColor: 'rgba(255, 220, 160, 0.33)',
    borderRadius: 14,
    padding: 14,
    justifyContent: 'center',
  },
  half: { width: '48.5%', minHeight: 130 },
  wide: { width: '100%', minHeight: 100 },
  pressed: { opacity: 0.7 },
  colContent: { alignItems: 'center', gap: 8 },
  rowContent: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  centerText: { alignItems: 'center' },
  wideText: { flex: 1 },
  title: {
    color: colors.textPrimary,
    fontSize: fonts.sizeMd,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: fonts.sizeXs,
    fontWeight: '700',
    marginTop: 2,
  },
});
```

**Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: clean. A bad icon name is a type error, since `TileIcon` is the
glyph-name union.

**Step 3: Commit**

```bash
git add mobile/src/components/HomeTile.tsx
git commit -m "feat: HomeTile component"
```

---

### Task 5: HomeScreen

**Files:**
- Create: `mobile/src/screens/HomeScreen.tsx`

`getScheduleWithStatus(severeDuty)` is at `mobile/src/services/maintenanceService.ts:153`.
Home is unmounted when another screen shows (App renders screens conditionally), so
loading on mount re-checks the schedule every time Home appears.

**Step 1: Write the screen**

```tsx
/** Start screen: a grid of tiles to every part of the app. */

import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, ScrollView } from 'react-native';
import Constants from 'expo-constants';
import { colors, fonts } from '../config/theme';
import { HomeTile, type TileIcon } from '../components/HomeTile';
import { getScheduleWithStatus } from '../services/maintenanceService';
import { summarizeMaintenance, type TileSummary } from '../utils/maintenanceSummary';

interface HomeScreenProps {
  onNavigate: (screen: string) => void;
  severeDuty: boolean;
}

interface TileDef {
  screen: string;
  icon: TileIcon;
  title: string;
  subtitle: string;
}

/** Below the full-width Gauges tile, in two-column order. Maintenance is filled in live. */
const GRID: TileDef[] = [
  { screen: 'maintenance', icon: 'oil', title: 'Maintenance', subtitle: '' },
  { screen: 'trips', icon: 'map-marker-path', title: 'Trips', subtitle: 'Drives and routes' },
  { screen: 'codes', icon: 'engine-outline', title: 'Scan Codes', subtitle: 'Read and clear faults' },
  { screen: 'alerts', icon: 'bell-alert-outline', title: 'Alert History', subtitle: 'Recent warnings' },
  { screen: 'ble', icon: 'bluetooth', title: 'Bluetooth', subtitle: 'OBD adapter' },
  { screen: 'settings', icon: 'cog-outline', title: 'Settings', subtitle: 'Units, gauges, limits' },
];

export function HomeScreen({ onNavigate, severeDuty }: HomeScreenProps) {
  const [maint, setMaint] = useState<TileSummary>(summarizeMaintenance(null));

  useEffect(() => {
    let live = true;
    getScheduleWithStatus(severeDuty)
      .then((rows) => { if (live) setMaint(summarizeMaintenance(rows)); })
      .catch(() => { if (live) setMaint(summarizeMaintenance(null)); });
    return () => { live = false; };
  }, [severeDuty]);

  const version = Constants.expoConfig?.version;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>PROMASTER DASH</Text>
        {version && <Text style={styles.version}>Version {version}</Text>}
      </View>

      <ScrollView contentContainerStyle={styles.grid}>
        <HomeTile
          wide
          icon="gauge"
          title="Gauges"
          subtitle="Live engine data"
          onPress={() => onNavigate('dashboard')}
        />
        {GRID.map((t) => {
          const isMaint = t.screen === 'maintenance';
          return (
            <HomeTile
              key={t.screen}
              icon={t.icon}
              title={t.title}
              subtitle={isMaint ? maint.text : t.subtitle}
              tone={isMaint ? maint.tone : 'normal'}
              onPress={() => onNavigate(t.screen)}
            />
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16 },
  title: {
    color: colors.textPrimary,
    fontSize: fonts.sizeXl,
    fontWeight: '900',
    letterSpacing: 2,
  },
  version: {
    color: 'rgba(150, 145, 135, 0.78)',
    fontSize: fonts.sizeXs,
    fontWeight: '700',
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
    paddingHorizontal: 12,
    paddingBottom: 24,
  },
});
```

**Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: clean.

**Step 3: Commit**

```bash
git add mobile/src/screens/HomeScreen.tsx
git commit -m "feat: HomeScreen with tile grid and live maintenance status"
```

---

### Task 6: Move GPS and demo data to app level

**Files:**
- Create: `mobile/src/components/VehicleDataPipeline.tsx`
- Modify: `mobile/src/screens/DashboardScreen.tsx:5-12,36-57`

Hooks cannot be called conditionally in `App`, and the pipeline should only start
after the disclaimer is accepted (as today, when the dashboard first mounts). A
component that renders nothing, mounted inside the accepted branch, does both.

**Step 1: Create the pipeline component**

```tsx
/**
 * Runs the GPS + trip pipeline (live) or the mock data generator (demo) for as
 * long as the app is open, whichever screen is showing. Renders nothing.
 *
 * This used to live in DashboardScreen, which meant trips only recorded while
 * the gauges were on screen. With Home as the start screen, a drive without
 * opening the gauges would have recorded nothing.
 */

import { useGPS } from '../hooks/useGPS';
import { useMockData } from '../hooks/useMockData';

export function VehicleDataPipeline({ liveMode }: { liveMode: boolean }) {
  useGPS(liveMode);
  useMockData(!liveMode);
  return null;
}
```

**Step 2: Remove the hooks from DashboardScreen**

In `mobile/src/screens/DashboardScreen.tsx`:
- Delete the imports `import { useMockData } from '../hooks/useMockData';` and
  `import { useGPS } from '../hooks/useGPS';`.
- Delete `useLiveGPS?: boolean;` from `DashboardScreenProps` and
  `useLiveGPS = false,` from the destructured props.
- Delete the two lines `useGPS(useLiveGPS);` and `useMockData(!useLiveGPS);`.
  Keep `useKeepAwake();`.

**Step 3: Type-check**

Run: `npx tsc --noEmit`
Expected: one error in `App.tsx`: `useLiveGPS` does not exist on
`DashboardScreenProps`. Task 7 fixes it. Do not commit yet.

---

### Task 7: Wire Home, the stack and the pipeline into App

**Files:**
- Modify: `mobile/App.tsx`

**Step 1: Imports and screen type**

- Remove `Alert` from the `react-native` import (delete the whole import line;
  nothing else uses it).
- Change `import { seedDefaultSchedule, getScheduleWithStatus } from ...` to
  `import { seedDefaultSchedule } from './src/services/maintenanceService';`.
- Add:
  ```ts
  import { HomeScreen } from './src/screens/HomeScreen';
  import { VehicleDataPipeline } from './src/components/VehicleDataPipeline';
  import { pushScreen, popScreen } from './src/utils/navigation';
  ```
- Replace the `Screen` type with:
  ```ts
  type Screen =
    | 'home' | 'dashboard' | 'trips' | 'ble' | 'settings' | 'alerts' | 'debug'
    | 'maintenance' | 'codes';
  ```
- Delete `let reminderShown = false;`.

**Step 2: State**

Replace `const [screen, setScreen] = useState<Screen>('dashboard');` with:

```ts
  // History stack; the visible screen is the top. Home is always the root.
  const [stack, setStack] = useState<Screen[]>(['home']);
  const screen = stack[stack.length - 1];
```

**Step 3: Remove the launch popup**

In `startup()`, replace the whole `if (dbOk) { ... }` block with:

```ts
      if (dbOk) {
        // The Home screen's Maintenance tile replaced the old "Maintenance Due"
        // launch popup.
        seedDefaultSchedule().catch(() => {});
      }
```

Update the effect's comment from "coordinate for maintenance reminder" to
"Load settings and DB on startup".

**Step 4: Navigation handlers**

Replace `handleNavigate` and `handleSettingsBack` with:

```ts
  const handleNavigate = useCallback((s: string) => {
    if (s === 'scan') s = 'codes'; // legacy route name
    setStack((prev) => pushScreen(prev, s as Screen));
  }, []);

  const handleBack = useCallback(() => {
    setStack((prev) => popScreen(prev));
  }, []);

  // When leaving settings, reload to pick up any changes
  const handleSettingsBack = useCallback(() => {
    loadSettings().then((s) => {
      setSettings(s);
      setEnabledPids(s.enabledPids);
    });
    setStack((prev) => popScreen(prev));
  }, []);
```

**Step 5: Render**

Inside the `disclaimerAccepted === true` fragment:
- Add first: `<VehicleDataPipeline liveMode={liveMode} />`
- Add:
  ```tsx
          {screen === 'home' && (
            <HomeScreen onNavigate={handleNavigate} severeDuty={settings.severeDuty} />
          )}
  ```
- Remove `useLiveGPS={liveMode}` from `<DashboardScreen ...>`.
- Change every `onBack={() => setScreen('dashboard')}` to `onBack={handleBack}`
  (Trips, BLE, Alert History, Debug Log, Codes, Maintenance). Settings keeps
  `onBack={handleSettingsBack}`.

**Step 6: Verify**

Run: `npx tsc --noEmit`
Expected: clean. (`grep -n "setScreen" App.tsx` returns nothing.)

Run: `npx jest`
Expected: 129 tests pass.

**Step 7: Commit**

```bash
git add mobile/App.tsx mobile/src/components/VehicleDataPipeline.tsx mobile/src/screens/DashboardScreen.tsx
git commit -m "feat: open on the Home screen with history-stack navigation

GPS and demo data move to app level so trips record whichever screen is
showing. The launch maintenance popup is replaced by the Home tile."
```

---

### Task 8: Gauge screen — Home button, no bottom row

**Files:**
- Modify: `mobile/src/screens/DashboardScreen.tsx`

**Step 1: Add the Home button**

Add the import:
```ts
import { MaterialCommunityIcons } from '@expo/vector-icons';
```

In the first `statusBar` row, insert before the TRIP pill:

```tsx
        <Pressable
          style={styles.homeBtn}
          onPress={() => onNavigate?.('home')}
          accessibilityRole="button"
          accessibilityLabel="Home"
        >
          <MaterialCommunityIcons name="home-outline" size={24} color={colors.textPrimary} />
        </Pressable>
```

Add to `styles`, after `iconBtn`:

```ts
  // Fixed 44pt square: Apple's minimum touch target, and no wider, because this
  // row does not wrap and its children do not shrink (see focusBtn).
  homeBtn: {
    backgroundColor: colors.bgPill,
    borderWidth: 1,
    borderColor: colors.amberBorder,
    borderRadius: 8,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
```

**Step 2: Remove the bottom button row**

Delete the `{/* ---- Bottom action buttons ---- */}` block (the `actionRow` View
with TRIPS / SCAN CODES / MAINT LOG) and the `actionRow`, `actionBtn` and
`actionBtnText` styles.

**Step 3: Verify**

Run: `npx tsc --noEmit` then `npx jest`
Expected: clean; 129 tests pass.

**Step 4: Commit**

```bash
git add mobile/src/screens/DashboardScreen.tsx
git commit -m "feat: Home button on the gauge screen; drop the bottom nav row"
```

---

### Task 9: Check on the phone

Build on the Mac (see the vault's `Local iOS Builds`): pull `redesign`, `npm install`
in `mobile/`, then `npx expo prebuild --platform ios` (or `npm run prebuild:ios`) so
the new native pieces are linked — Task 3 added `expo-font` as a config plugin and the
icon fonts, so a JS-only reload is not enough. Then `npm run ios:device`. Check:

1. The app opens on Home; Gauges is the full-width top tile.
2. Maintenance tile: red "N overdue", amber "N due soon", or "All up to date".
   Log a service, go back, and the tile updates.
3. Each tile opens its screen, and Back returns to Home.
4. Gauges → BLE pill → Back returns to Gauges. Same for the gear and the alert banner.
5. Home → Settings → View Debug Log → Back → Back lands on Settings, then Home.
6. The gauge screen's top row fits: Home, TRIP, heading and FOCUS, nothing pushed
   off the right edge. If FOCUS doesn't fit, stop and ask Marc before moving
   anything.
7. Connect the OBD adapter, go back to Home and leave the phone alone: it must not
   auto-lock. Drive with Home showing and never open Gauges; a trip appears in Trips.
   Disconnect the adapter on Home: the phone auto-locks normally again.
8. Demo mode (Settings): Gauges shows moving mock data. **Do not switch demo mode
   back off on a phone with real data:** the known `clearDemoData` bug can wipe
   real trips or maintenance (see the vault's Next Steps).
9. No "Maintenance Due" popup at launch.

Record results in the vault under `07 Logs/Vehicle Test Logs/`.
