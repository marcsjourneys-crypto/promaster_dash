# Configurable gauge screen — design

**Status:** phase 1 done and passed on the phone (2026-12-01). Phase 2 (dials) implemented 2026-12-01, awaiting the phone test.
**Branch:** `redesign` (worktree `C:\GitHub\promaster_dash-redesign`).
**Builds on:** `2026-12-01-home-screen-design.md`.

## Why

Users have asked for more control over the gauge screen:

1. Switch between today's bar gauges and traditional dials. This is the most requested.
2. Choose which gauges appear.
3. Choose how many appear.

Today the screen has a fixed speed/RPM readout, then a two-column scrolling list of
bar cards. Settings can only switch each of the 13 gauges on or off; order and size
are fixed. A separate focus mode shows up to three gauges full-screen.

The aim is flexibility in how people see their gauges, without making the screen
harder to read while driving.

## Decisions

- **Layouts with slots, not a scrolling list.** You choose a layout and assign a
  gauge to each slot. Everything fits on screen with no scrolling. Focus mode is
  folded in as the 1-, 2- and 3-gauge layouts, and the FOCUS button is removed.
- **One page now, stored as a list of pages.** Swiping between several pages is
  deferred. The saved format holds a list with one entry, so pages can be added
  later without migrating again.
- **Speed and RPM become ordinary gauges.** They can be placed, made big, or left
  off. The default layout includes them.
- **Six layouts:** `1`, `2`, `3` (stacked), `3+` (one big over two), `4` (2×2) and
  `6` (2×3). An 8-gauge layout is left out because dials that small are unreadable.
- **Style is a single bar/dial setting for the whole screen.** Per-gauge style is
  deferred.
- **Configured on the gauge screen**, through an edit mode, with the bar/dial switch
  also in Settings.
- **Edit mode is locked above 5 mph.**
- **Alerts don't depend on what is on screen.** The readings alerts need are always
  polled, so hiding a gauge never silences its warning.

## Saved setup

```ts
type LayoutId = '1' | '2' | '3' | '3+' | '4' | '6';
type GaugeStyle = 'bar' | 'dial';

interface GaugePage {
  layout: LayoutId;
  slots: (GaugeId | null)[];   // length = the layout's slot count; null = empty
}

interface GaugeSetup {
  pages: GaugePage[];          // exactly one page for now
}
```

`GaugeId` is any placeable gauge: `speed`, `rpm`, and the 13 existing ids
(`transF`, `oilPressurePsi`, `coolantF`, `oilTempF`, `intakeAirF`, `ambientAirF`,
`voltageV`, `engineLoadPct`, `stftBank1Pct`, `ltftBank1Pct`, `stftBank2Pct`,
`ltftBank2Pct`, `fuelLevelPct`).

Stored in `Settings` as `gaugeSetup` and `gaugeStyle`, replacing `enabledPids`,
`focusPids` and `focusActive`.

- **Each gauge appears at most once per page.**
- **Unsupported fuel trims** (after PID discovery) show "N/A" in their slot rather
  than disappearing, so the layout never shifts.

### Defaults

- **New installs:** layout `6` with speed, RPM, trans temp, coolant, oil pressure and
  voltage. Style `bar`, matching today.
- **Existing installs, first launch of this version:** layout `6`. Speed and RPM fill
  the first two slots, and the first four of the user's previously enabled gauges
  (in registry order) fill the rest. Any remaining slots are left empty. The old
  fields are dropped after migration.

### Changing layout

Gauges keep their order. Going to a smaller layout keeps the first N. Going to a
bigger one appends empty slots. A gauge dropped by shrinking is not remembered.

## What the van is polled for

The poll list is the gauges placed on the page **plus the alert set**:

| Reading | Why it is always polled |
|---|---|
| `transF`, `coolantF` | temperature alerts; trip stats and breadcrumbs also record them |
| `intakeAirF` | intake-air alerts |
| `voltageV` | voltage alerts; breadcrumbs also record it |

These come from `computeAlert` in `vehicleStore.ts`.

**Changed after review (Marc, 2026-12-01):** oil pressure (`oilPressurePsi`, Mode 22
DID 022A) and oil temp (`oilTempF`, DID 0121) also alert, but are **not** always
polled. Neither is confirmed on the van. Each Mode 22 read costs about 5 adapter
round trips, so always polling them would slow every gauge. Worse, a wrong
oil-pressure reading would raise a CRITICAL alert nobody could turn off. They are
polled, and alert, only when placed on the gauge screen, as before this change.
Revisit once both are confirmed. Note that the default layout places oil pressure,
so by default it is polled. Marc chose to keep it in the default (2026-12-01). RPM is polled
unconditionally by the poll scheduler, and speed comes from GPS, so neither adds
to the OBD load. Fewer gauges on screen still means faster updates for those that
remain, since the adapter answers one request at a time.

## Drawing a gauge

One `Gauge` component renders either style. It sizes itself to its slot.
Focus mode's fixed `FOCUS_SCALE` 2.4 multiplier is replaced by sizing from the
slot's measured dimensions.

**Bar:** today's `GaugeCard`, meaning title, big value and unit, and the segment
bar, sized by slot.

**Dial:**
- a 240° arc, open at the bottom, from the gauge's minimum to its maximum;
- a needle at the current value, clamped to the ends of the arc;
- the value and unit large in the centre, the title beneath;
- zones from the existing `warn` and `crit` limits, so the dial and alerts agree:

| Gauge kind (`GaugeMode`) | Zones |
|---|---|
| `temp`, `volt`, `percent` (high is bad) | amber from warn to crit, red beyond crit |
| `pressure_low` (oil pressure) | red below crit, amber from crit to warn |
| `fuel_trim` | zero at the top, zones at both ends |
| `info`, or no limits (ambient, fuel level) | plain arc |

- **No reading:** "--" and no needle.
- **Needle movement:** it jumps to each new value (about 1 Hz). Animation is deferred.
- **Size:** the largest circle that fits the slot. In layout 6 that is about 170 pt
  across on a standard iPhone.

Voltage has a low warn (12.2) and a high crit (15). The registry's `volt` mode
already encodes how the bar treats this, and the dial must follow the same rule.
Check `SegmentBar` when implementing rather than assuming high-is-bad.

### Speed and RPM

These are not in the PID registry today, so they need display definitions:

| Gauge | Range | Zones |
|---|---|---|
| Speed | 0–100 mph, or 0–160 km/h with metric units | none |
| RPM | 0–7,000 | none until the van's redline is confirmed |

The RPM redline is unknown; it is tracked in the vault's Next Steps.

## Gauge screen

Top to bottom:
1. **Status row 1:** Home, TRIP, heading, and an edit (pencil) button where FOCUS was.
2. **Status row 2:** elevation, grade, Bluetooth, gear. Unchanged.
3. **The alert banner** and **the trip bar**. Unchanged.
4. **The layout**, filling the remaining height, with no scrolling.

The speed/RPM hero and the scrolling gauge list are removed.

## Edit mode

Tapping the pencil enters edit mode:
- **A strip above the layout** shows:
  - six layout thumbnails, with the current one highlighted; a tap switches immediately;
  - a Bar | Dial switch.
- **Each slot** shows a dashed amber outline and a "change" label over the live gauge.
- **Tapping a slot** opens a picker listing every gauge with its live value, plus
  "Empty". Gauges already on the page are greyed out with a note saying which slot
  holds them.
- **Done** saves and leaves edit mode. **Cancel** discards all changes.
- **Locked while moving:** the pencil is disabled while speed is above 5 mph, and
  edit mode closes itself, discarding changes, if speed rises above 5 mph. Speed is
  the higher of GPS and OBD speed: iOS reports no GPS speed in tunnels and urban
  canyons, which would otherwise unlock editing mid-drive (changed after the final
  review).
- **Other buttons are inert while editing** (Home, Bluetooth, gear, alert banner),
  because leaving the screen would silently drop the draft.
- **Removing a gauge clears its last reading**, so an alert raised by that reading
  clears with it (changed after the final review).

## Settings → Gauges

The on/off gauge list and the focus picker are replaced by:
- the **Bar | Dial** switch (the same setting edit mode changes);
- **Reset gauge layout**, which restores the default.

## Code layout

New, pure and unit-tested:
- `mobile/src/config/displayGauges.ts`: every placeable gauge (registry entries
  plus speed and RPM) with label, unit, range, mode and limits.
- `mobile/src/config/gaugeLayout.ts`: layout definitions (slot count and row
  split), `GaugeSetup` types, the default, migration from old settings, resizing on
  layout change, and the poll list.
- `mobile/src/utils/dialGeometry.ts`: value to angle (clamped), zone arcs per gauge
  kind, and no reading meaning no needle.

New components:
- `Gauge` (chooses `BarGauge` or `DialGauge`)
- `BarGauge` (from `GaugeCard`, sized by slot)
- `DialGauge`
- `GaugeLayout`
- `EditStrip`
- `GaugePicker`

Changed: `DashboardScreen`, `settings.ts`, `SettingsScreen`, `obdService` (fed the poll
list), `App.tsx`.

Removed: `FocusView`, `utils/focusLayout.ts` and its test.

`react-native-svg` was already a dependency (TripChart uses it), so the dials add no
native module.

**As built in phase 2 (differs from the above on purpose):**
- No separate `Gauge` / `BarGauge` components: `GaugeCard` stays the bar, and
  `GaugeLayout`'s `Slot` chooses it or `DialGauge`.
- Fuel-trim bands beyond ±warn are amber, not red: fuel trim has no crit and raises
  no alert. (The bar still paints those segments red.)
- Percent gauges get no bands, matching the bar and the warning word.
- No numbers at the ends of the arc: at layout 6 they collide with the title.
- Dial bands follow the registry limits, as the bar does. The banner alerts in
  `vehicleStore` use their own hard-coded limits, which differ for oil pressure,
  oil temp and intake air. Unifying them is a separate job (vault Next Steps).

## Phases

1. **Layouts and edit mode, bar style only.** The structural change, usable on the
   phone before any dial exists.
2. **Dial style** and the live Bar | Dial switch.

## Testing

Jest:
- **`gaugeLayout`:**
  - default setup;
  - migration from old settings, with 0, 2 and 10 previously enabled gauges;
  - shrinking and growing a layout;
  - the poll list always includes the alert set;
  - no duplicates.
- **`dialGeometry`:**
  - min, max, mid and out-of-range values;
  - zones for each gauge kind;
  - a null value gives no needle.
- **Existing tests** still pass. `tsc --noEmit` is clean.

On the phone:
- every layout in both styles;
- dials are readable in layout 6 in daylight;
- the edit lock above 5 mph;
- an existing setup migrates correctly;
- an alert still fires for a gauge that is not on screen;
- "N/A" appears for an unsupported fuel trim.

## Out of scope

Multiple pages and swiping, per-gauge style, an 8-gauge layout, needle animation, the
RPM redline, and landscape.

## Changes after phone testing (2026-12-03)

- **Edit lock removed.** Users didn't like being blocked above 5 mph, so the pencil works at any speed. The sections above that describe the lock are historical.
- **Dials restyled** after sample apps Marc shared:
  - Tick marks: a major tick at each round value (step picked near a sixth of the range: 1, 2, 2.5 or 5 × 10ⁿ) and 4–5 minor ticks between. RPM labels read "2k", "4k".
  - Majors are numbered when the dial is at least 120 pt across; smaller dials (6-up layout on small phones) show ticks only.
  - **Red is the only colour**, a band on the outer edge over the danger zone. No amber. Voltage has no low crit, so its low (warn) band is drawn red as well. Fuel trim has no crit, so it has no colour. The status word under the value (CAUTION / DANGER / LOW) is unchanged.
  - The grey track is gone; the ticks are the scale.
