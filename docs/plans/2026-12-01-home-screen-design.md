# Home screen and tile navigation — design

**Status:** approved 2026-12-01, not yet implemented.
**Branch:** `redesign` (worktree `C:\GitHub\promaster_dash-redesign`), branched from `main` without TPMS.

## Why

The app opens straight onto the gauge dashboard, and the dashboard carries its own
navigation: a TRIPS / SCAN CODES / MAINT LOG button row, a settings gear, and a
tappable BLE pill. Moving navigation to a home screen of tiles frees space on the
gauge screen, and suits people who open the app to check the maintenance log rather
than to drive.

This is the first step of a larger redesign. The gauges themselves will change
later; this keeps the gauge screen as it is apart from the navigation buttons, so
the new flow can be tried on the phone first.

## Decisions

- **The app always opens on Home.** Not auto-switching to gauges when the OBD
  adapter connects: someone checking maintenance in the driveway shouldn't land on
  gauges.
- **Tiles are static, except Maintenance.** Each tile shows an icon, a title and a
  fixed subtitle. Maintenance alone shows live status, because overdue service is
  critical and should be visible on opening.
- **The launch "Maintenance Due" popup is removed.** The Maintenance tile replaces it.
- **Back returns to the screen that opened the current one.** Not always to Home:
  checking an alert or the Bluetooth screen mid-drive must return to the gauges.
- **No navigation library yet.** App.tsx's existing `screen` state gets a `home`
  value and a "came from" value. React Navigation or Expo Router (swipe-back,
  transitions) is deferred until the layout settles.
- **GPS and trip recording move to app level.** They currently live in
  `DashboardScreen` via `useGPS`, so with Home first a drive without opening the
  gauges would record no trip. OBD polling already runs at service level and is
  unaffected.

## Home screen

Header: "PROMASTER DASH", with the app version (from `app.json`, currently 2.5) in
small muted text beneath it.

Tiles in a two-column grid, using the existing dark and amber theme. Gauges spans the
full width at the top as the most-used, largest target; the other six sit in three
rows of two.

| Tile | Subtitle | Opens |
|---|---|---|
| Gauges | Live engine data | `dashboard` |
| Maintenance | live status | `maintenance` |
| Trips | Drives and routes | `trips` |
| Scan Codes | Read and clear faults | `codes` |
| Alert History | Recent warnings | `alerts` |
| Bluetooth | OBD adapter | `ble` |
| Settings | Units, gauges, limits | `settings` |

The Debug Log stays behind Settings.

**Maintenance tile** — built from `getScheduleWithStatus(severeDuty)`, re-read every
time Home is shown:

| Schedule | Subtitle | Tone |
|---|---|---|
| any OVERDUE | `N overdue` | red text and border |
| no overdue, any DUE SOON | `N due soon` | amber |
| neither | `All up to date` | muted |
| schedule unavailable (DB failed) or empty (not yet seeded) | `Track maintenance` | muted |

Items never serviced (`UNKNOWN`) and `UPCOMING` items don't count; only OVERDUE and
DUE SOON do, the same as the old launch popup.

**Icons:** `@expo/vector-icons` (bundled with Expo), replacing nothing; the app has no
icon set today.

## Navigation

- `App.tsx` adds `'home'` to `Screen` and keeps a history stack that starts as
  `['home']`. The visible screen is the top of the stack.
- `pushScreen(stack, target)`: opening a screen pushes it. Opening `home` resets
  the stack to `['home']`. Opening the screen already on top does nothing.
- `popScreen(stack)`: Back pops one level, never below `['home']`.
- Settings' back still reloads settings before leaving, as today.
- So Home → Settings → Debug Log → Back → Back lands on Settings, then Home; and
  Home → Gauges → Bluetooth → Back lands on Gauges.

(The first draft used a single `returnTo` value with a special case for the Debug
Log. It looped: opening the Debug Log overwrote `returnTo` with `settings`, so Back
from Settings returned to Settings. The stack replaces it.)

## Gauge screen changes

- Remove the bottom TRIPS / SCAN CODES / MAINT LOG row.
- Add a Home button (house icon) at the left of the top status row. That row does
  not wrap and its children do not shrink, so check on a real phone that FOCUS
  still fits. If it doesn't, the Home button goes on the second row instead, after
  checking with Marc.
- Everything else stays: TRIP / heading / FOCUS, ELEV / GRADE / BLE / gear, the
  alert banner, the trip bar, speed and RPM, the gauge cards. The BLE pill, gear and
  alert banner still navigate, and Back from those screens returns to the gauges.
- Focus mode is unchanged and exits back to the gauges.
- `useKeepAwake` stays on the gauge screen.
- **Added after the final review:** the phone is also kept awake on any screen while
  the OBD adapter is connected (`VehicleDataPipeline`, its own wake-lock tag). GPS
  uses a foreground-only watcher, so without this, opening the app on Home and
  driving off let the phone auto-lock and the trip stop recording. The old start
  screen (the gauges) kept the phone awake. Adapter connected stands in for "in the
  van"; the phone sleeps normally when only the maintenance log is being checked.
  Demo mode reports the adapter as connected, so it keeps the phone awake too.

## GPS and trips

`useGPS(liveMode)` and `useMockData(!liveMode)` move from `DashboardScreen` to
`App`, mounted once the disclaimer is accepted. `useGPS` already initialises the
database and restores the trip, so App's own `initDatabase()` / `restoreTrip()`
startup stays and `useGPS` keeps its idempotent calls. The double start-up noted in
the vault is not made worse; removing it is out of scope.

## Code layout

New:
- `mobile/src/screens/HomeScreen.tsx`
- `mobile/src/components/HomeTile.tsx`
- `mobile/src/utils/maintenanceSummary.ts` — pure: schedule rows → `{ text, tone }`
- `mobile/src/utils/navigation.ts` — pure: `pushScreen`, `popScreen`
- `mobile/src/components/VehicleDataPipeline.tsx` — renders nothing; runs `useGPS`
  and `useMockData` at app level

Changed:
- `mobile/App.tsx`
- `mobile/src/screens/DashboardScreen.tsx`
- `mobile/package.json` (`@expo/vector-icons`)

Other screens need no edits: they already call `onBack`.

## Testing

Jest, alongside the existing `utils/__tests__`:
- `maintenanceSummary`: nothing due; only due-soon; overdue with due-soon; empty
  schedule.
- `navigation`: tile then back; gauges → Bluetooth then back; Settings → Debug Log
  then back twice; Home resets the stack; back at Home stays at Home; pushing the
  current screen again is a no-op.

All existing tests (116) and `tsc --noEmit` must still pass.

On the phone:
- FOCUS still fits beside the Home button.
- The Maintenance tile updates after logging a service.
- A trip records when driving without ever opening the gauges.

## Build

JavaScript plus a bundled Expo library. The next TestFlight upload needs build 6 or
higher if build 5 was uploaded from `feature/tpms-rf`; `main` and this branch are at 4.

## Out of scope

Dark mode and keep-awake switches on Home, live status on other tiles, a navigation
library with swipe gestures, the gauge redesign, and TPMS.
