# Shop Finder Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A Home tile opening a searchable list of ProMaster-friendly shops — Kip Approved pinned first, then nearest first — with Call / Directions / Email buttons.

**Architecture:** Bundled data (`src/data/shops.ts`, already generated with coordinates). Pure helpers in `src/utils/shopFinder.ts` (rank, filter, labels, URLs, re-sort throttle) carry all logic and are unit-tested. A thin `ShopFinderScreen` + `ShopCard` render them, reading GPS from `vehicleStore` and units from App. Design: `docs/plans/2026-12-01-shop-finder-design.md`.

**Tech Stack:** Expo SDK 54, React Native 0.81, TypeScript, Zustand, Jest (jest-expo), `@expo/vector-icons` (MaterialCommunityIcons), RN `Linking`.

**Working dir:** `C:\GitHub\promaster_dash-redesign\mobile` (branch `redesign`). Run tests with `npx jest <path>`; type check with `npx tsc --noEmit`. Commit with a heredoc (`git commit -F - <<'EOF' … EOF`) ending in `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Do not push.

---

### Task 1: Shop data integrity tests

`src/data/shops.ts` already exists (generated, uncommitted): `export interface Shop` and `export const SHOPS: readonly Shop[]` with 56 entries. Do NOT edit the data except to fix a real defect the tests expose (report it).

**Files:**
- Test: `src/data/__tests__/shops.test.ts`
- Commit: `src/data/shops.ts` too

**Step 1: Write the test**

```ts
import { SHOPS } from '../shops';

describe('SHOPS data', () => {
  it('has 56 shops with unique ids', () => {
    expect(SHOPS).toHaveLength(56);
    expect(new Set(SHOPS.map((s) => s.id)).size).toBe(SHOPS.length);
  });

  it('has no duplicate name + street', () => {
    const keys = SHOPS.map((s) => `${s.name}|${s.street}`.toLowerCase());
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('every shop has name, street, city, region and plausible North American coordinates', () => {
    for (const s of SHOPS) {
      expect(s.name.trim()).not.toBe('');
      expect(s.street.trim()).not.toBe('');
      expect(s.city.trim()).not.toBe('');
      expect(s.region).toMatch(/^[A-Z]{2}$/);
      expect(s.lat).toBeGreaterThan(24);
      expect(s.lat).toBeLessThan(50);
      expect(s.lon).toBeGreaterThan(-125);
      expect(s.lon).toBeLessThan(-66);
    }
  });

  it('phones, when present, have 10 digits', () => {
    for (const s of SHOPS.filter((x) => x.phone)) {
      expect(s.phone!.replace(/\D/g, '')).toHaveLength(10);
    }
  });

  it('exactly the four Kip Approved shops are flagged', () => {
    expect(SHOPS.filter((s) => s.kipApproved).map((s) => s.name).sort()).toEqual([
      '239 Mechanics',
      'HQ Autocare',
      'Motorcity Mechanic',
      "Pyro'z Mechanic & Vivid Customs",
    ]);
  });

  it('only the Canadian shop is outside the US', () => {
    expect(SHOPS.filter((s) => s.country === 'CA').map((s) => s.region)).toEqual(['ON']);
  });
});
```

**Step 2:** Run `npx jest src/data/__tests__/shops.test.ts` — expected PASS (data already exists; if anything fails, report rather than "fixing" the test).

**Step 3: Commit**

```bash
git add src/data/shops.ts src/data/__tests__/shops.test.ts
git commit -F - <<'EOF'
feat: bundled ProMaster-friendly shop list with coordinates

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```

---

### Task 2: Pure helpers — `src/utils/shopFinder.ts`

**Files:**
- Create: `src/utils/shopFinder.ts`
- Test: `src/utils/__tests__/shopFinder.test.ts`

Existing helpers to reuse: `haversineMiles(lat1, lon1, lat2, lon2)` in `src/utils/geo.ts`; `Units` from `src/utils/units.ts` has `distance(mi, decimals)` (returns converted number string, or a placeholder for null) and `distanceLabel` ('mi' | 'km'); `makeUnits({ tempUnit, speedUnit })` builds one; `IMPERIAL_UNITS` is exported.

**Step 1: Write the failing tests**

```ts
import type { Shop } from '../../data/shops';
import { makeUnits, IMPERIAL_UNITS } from '../units';
import {
  rankShops, filterShops, distanceText, phoneUrl, directionsUrl, emailUrl, movedEnough, RESORT_MILES,
} from '../shopFinder';

const shop = (over: Partial<Shop>): Shop => ({
  id: 'x', name: 'Shop', street: '1 Main St', city: 'Town', region: 'AZ', postal: '85000',
  country: 'US', lat: 33, lon: -112, kipApproved: false, ...over,
});

const A = shop({ id: 'a', name: 'Alpha', region: 'TX', lat: 33.0, lon: -101.0 });
const B = shop({ id: 'b', name: 'Bravo', region: 'AZ', lat: 33.4, lon: -111.9 });
const K = shop({ id: 'k', name: 'Kip Far', region: 'FL', lat: 26.6, lon: -81.9, kipApproved: true });
const K2 = shop({ id: 'k2', name: 'Kip Near', region: 'GA', lat: 33.4, lon: -112.0, kipApproved: true });
const PHX = { lat: 33.45, lon: -112.07 };

describe('rankShops', () => {
  it('puts Kip Approved first, each group nearest first', () => {
    expect(rankShops([A, K, B, K2], PHX).map((r) => r.shop.id)).toEqual(['k2', 'k', 'b', 'a']);
  });
  it('gives distances in miles when located', () => {
    const rows = rankShops([B], PHX);
    expect(rows[0].miles).toBeGreaterThan(5);
    expect(rows[0].miles).toBeLessThan(15);
  });
  it('without location: Kip first, then region A-Z, then name, and null miles', () => {
    const C = shop({ id: 'c', name: 'Aardvark', region: 'AZ' });
    const rows = rankShops([A, C, K, B, K2], null);
    expect(rows.map((r) => r.shop.id)).toEqual(['k', 'k2', 'c', 'b', 'a']);
    expect(rows.every((r) => r.miles === null)).toBe(true);
  });
  it('does not mutate the input', () => {
    const input = [A, B];
    rankShops(input, PHX);
    expect(input).toEqual([A, B]);
  });
});

describe('filterShops', () => {
  const rows = rankShops([A, B, K, shop({ id: 'z', name: 'Zed', city: 'Lubbock', postal: '79423' })], null);
  it('empty query and no chip returns all', () => {
    expect(filterShops(rows, '  ', false)).toHaveLength(4);
  });
  it('matches name, city, region and postal, case-insensitive', () => {
    expect(filterShops(rows, 'bravo', false).map((r) => r.shop.id)).toEqual(['b']);
    expect(filterShops(rows, 'LUBBOCK', false).map((r) => r.shop.id)).toEqual(['z']);
    expect(filterShops(rows, 'fl', false).map((r) => r.shop.id)).toEqual(['k']);
    expect(filterShops(rows, '7942', false).map((r) => r.shop.id)).toEqual(['z']);
  });
  it('kipOnly keeps only Kip shops, combined with the query', () => {
    expect(filterShops(rows, '', true).map((r) => r.shop.id)).toEqual(['k']);
    expect(filterShops(rows, 'bravo', true)).toEqual([]);
  });
});

describe('distanceText', () => {
  it('one decimal under 10, whole numbers above', () => {
    expect(distanceText(3.24, IMPERIAL_UNITS)).toBe('3.2 mi');
    expect(distanceText(123.6, IMPERIAL_UNITS)).toBe('124 mi');
  });
  it('converts to km for metric', () => {
    expect(distanceText(10, makeUnits({ tempUnit: 'C', speedUnit: 'kph' }))).toBe('16 km');
  });
  it('null miles gives empty string', () => {
    expect(distanceText(null, IMPERIAL_UNITS)).toBe('');
  });
});

describe('links', () => {
  it('phoneUrl keeps digits only', () => {
    expect(phoneUrl('(623) 383-5315')).toBe('tel:6233835315');
  });
  it('directionsUrl encodes the full address for Apple Maps', () => {
    expect(directionsUrl(shop({ street: '745 NE 19th Place', city: 'Cape Coral', region: 'FL', postal: '33909' })))
      .toBe('https://maps.apple.com/?daddr=745%20NE%2019th%20Place%2C%20Cape%20Coral%2C%20FL%2033909&dirflg=d');
  });
  it('directionsUrl adds Canada for Canadian shops', () => {
    expect(directionsUrl(shop({ street: '40 Morrow Rd', city: 'Barrie', region: 'ON', postal: 'L4N 3V8', country: 'CA' })))
      .toContain('Canada');
  });
  it('emailUrl', () => {
    expect(emailUrl('a@b.com')).toBe('mailto:a@b.com');
  });
});

describe('movedEnough', () => {
  it('true when there was no origin yet', () => {
    expect(movedEnough(null, PHX)).toBe(true);
  });
  it('false for small moves, true beyond RESORT_MILES', () => {
    expect(movedEnough(PHX, { lat: 33.452, lon: -112.07 })).toBe(false); // ~0.14 mi
    expect(movedEnough(PHX, { lat: 33.47, lon: -112.07 })).toBe(true);   // ~1.4 mi
    expect(RESORT_MILES).toBe(0.5);
  });
});
```

**Step 2:** Run `npx jest src/utils/__tests__/shopFinder.test.ts` — expected FAIL (module not found).

**Step 3: Implement**

```ts
/** Ordering, search, labels and links for the Shop Finder. Pure so it can be unit-tested. */

import type { Shop } from '../data/shops';
import { haversineMiles } from './geo';
import type { Units } from './units';

export interface LatLon { lat: number; lon: number }

/** A shop with its straight-line distance from the phone, or null when there is no fix. */
export interface ShopRow { shop: Shop; miles: number | null }

/** The list re-sorts only after the phone moves this far, so it doesn't reshuffle under a thumb. */
export const RESORT_MILES = 0.5;

/** Kip Approved first; within each group nearest first, or region then name without a fix. */
export function rankShops(shops: readonly Shop[], here: LatLon | null): ShopRow[] {
  const rows: ShopRow[] = shops.map((shop) => ({
    shop,
    miles: here ? haversineMiles(here.lat, here.lon, shop.lat, shop.lon) : null,
  }));
  return rows.sort((a, b) => {
    if (a.shop.kipApproved !== b.shop.kipApproved) return a.shop.kipApproved ? -1 : 1;
    if (a.miles !== null && b.miles !== null && a.miles !== b.miles) return a.miles - b.miles;
    return a.shop.region.localeCompare(b.shop.region) || a.shop.name.localeCompare(b.shop.name);
  });
}

/** Case-insensitive match on name, street, city, region and postal code; optional Kip-only filter. */
export function filterShops(rows: readonly ShopRow[], query: string, kipOnly: boolean): ShopRow[] {
  const q = query.trim().toLowerCase();
  return rows.filter(({ shop }) => {
    if (kipOnly && !shop.kipApproved) return false;
    if (!q) return true;
    return [shop.name, shop.street, shop.city, shop.region, shop.postal]
      .some((f) => f.toLowerCase().includes(q));
  });
}

/** "3.2 mi" / "124 mi" / "16 km"; empty when there is no distance. */
export function distanceText(miles: number | null, units: Units): string {
  if (miles === null || !Number.isFinite(miles)) return '';
  const shown = Number(units.distance(miles, 1));
  return `${units.distance(miles, shown < 10 ? 1 : 0)} ${units.distanceLabel}`;
}

export function phoneUrl(phone: string): string {
  return `tel:${phone.replace(/\D/g, '')}`;
}

/** Apple Maps driving directions to the shop's address. */
export function directionsUrl(shop: Shop): string {
  const parts = [shop.street, shop.city, `${shop.region} ${shop.postal}`.trim()];
  if (shop.country === 'CA') parts.push('Canada');
  return `https://maps.apple.com/?daddr=${encodeURIComponent(parts.join(', '))}&dirflg=d`;
}

export function emailUrl(email: string): string {
  return `mailto:${email}`;
}

/** Whether the sort origin should move to `next`. */
export function movedEnough(prev: LatLon | null, next: LatLon): boolean {
  if (!prev) return true;
  return haversineMiles(prev.lat, prev.lon, next.lat, next.lon) >= RESORT_MILES;
}
```

**Step 4:** Run the test — expected PASS. If a distance expectation is off because of `Units.distance` formatting, fix the implementation, not the expectation, unless the expectation is mathematically wrong (report it).

**Step 5:** Commit `feat: shop finder ranking, search and link helpers`.

---

### Task 3: `ShopCard` component

**Files:**
- Create: `src/components/ShopCard.tsx`

Props: `{ row: ShopRow; units: Units }`. Layout (dark card like their app; use `colors` from `src/config/theme.ts`):
- Card: `backgroundColor: 'rgba(35, 32, 26, 0.90)'`, `borderWidth: 2`, `borderColor: colors.amber` for Kip shops else `'rgba(255, 220, 160, 0.33)'`, `borderRadius: 12`, `padding: 12`, `gap: 8`.
- Top row: name (`colors.amber`, `fonts.sizeMd`, weight 900, `flex: 1`) and, for Kip shops, a badge: amber background, rounded, `MaterialCommunityIcons name="check-decagram"` + text `KIP APPROVED` (dark text `colors.bg`, `fonts.sizeXs`, weight 900).
- Address row: `map-marker-outline` icon, two lines — `street` and `city, region postal` — in `colors.textSecondary`, `fonts.sizeSm`; distance (`distanceText`) right-aligned in `colors.textPrimary`, weight 800.
- Note line (if `shop.note`): `information-outline` icon + note, `colors.textMuted`, `fonts.sizeXs`, italic.
- Buttons row (`flexDirection: 'row', gap: 8`): **CALL** (`phone`) only if `shop.phone`, **DIRECTIONS** (`directions`), **EMAIL** (`email-outline`) only if `shop.email`. Each `flex: 1, minHeight: 44`, border `colors.amberBorder`, radius 8, icon + label in `colors.textPrimary`, `fonts.sizeSm`, weight 900. Under CALL show nothing else; the phone number is shown in the call button's accessibility label.
- `open(url)` helper: `Linking.openURL(url).catch(() => Alert.alert("Can't open", 'This phone could not open that link.'))`.
- Accessibility: each button `accessibilityRole="button"` with labels `Call ${name}, ${phone}`, `Directions to ${name}`, `Email ${name}`. The card's text block can stay default.
- Cap Dynamic Type on the name/badge/distance with `maxFontSizeMultiplier={1.4}`.

No unit test (render-only; logic lives in Task 2). Run `npx tsc --noEmit` — expected clean. Commit `feat: shop card with call, directions and email`.

---

### Task 4: `ShopFinderScreen`

**Files:**
- Create: `src/screens/ShopFinderScreen.tsx`

Props: `{ onBack: () => void; units: Units }`.

Behaviour:
- Header like `AlertHistoryScreen.tsx` (← Back pressable, title `SHOP FINDER`, count of shown rows on the right). Reuse its header styles pattern (copy, don't import).
- Location: `const lat = useVehicleStore((s) => s.lat); const lon = useVehicleStore((s) => s.lon); const gpsOk = useVehicleStore((s) => s.gpsOk);`. Keep `origin` in state (`LatLon | null`). In a `useEffect` on `[lat, lon, gpsOk]`: if `gpsOk && lat !== null && lon !== null` and `movedEnough(origin, {lat, lon})`, set origin. (Never clear an origin once set — a brief GPS dropout must not flip the list to state order.)
- `const ranked = useMemo(() => rankShops(SHOPS, origin), [origin]);`
- `const shown = useMemo(() => filterShops(ranked, query, kipOnly), [ranked, query, kipOnly]);`
- Search: `TextInput` with `magnify` icon, placeholder `Search by name, city, state or ZIP`, `autoCorrect={false}`, `autoCapitalize="none"`, `clearButtonMode="while-editing"`, `returnKeyType="search"`; border `colors.amberBorder`, text `colors.textPrimary`, placeholder colour `'rgb(185, 178, 165)'`, minHeight 44.
- Chip next to / under search: `KIP APPROVED ONLY` toggle (amber fill when on), `accessibilityRole="button"`, `accessibilityState={{ selected: kipOnly }}`, minHeight 44.
- When `origin === null`, a one-line note above the list: `Turn on location to sort by distance` (`colors.textMuted`, `fonts.sizeXs`).
- `FlatList` of `shown`, `keyExtractor={(r) => r.shop.id}`, `renderItem` → `<ShopCard row={item} units={units} />`, `ItemSeparatorComponent` gap 10, `keyboardShouldPersistTaps="handled"`, `keyboardDismissMode="on-drag"`.
- Empty: `No shops match "${query}"` plus a `CLEAR` button that resets query and `kipOnly`.

Run `npx tsc --noEmit`. Commit `feat: shop finder screen`.

---

### Task 5: Wire into navigation, Home and App

**Files:**
- Modify: `src/utils/navigation.ts` — add `'shops'` to `Screen`.
- Modify: `src/screens/HomeScreen.tsx` — add `wide?: boolean` to `TileDef`; insert `{ screen: 'shops', icon: 'garage-variant', title: 'Shop Finder', subtitle: 'Find nearby shops' }` right after Maintenance; mark Settings `wide: true`; pass `wide={t.wide}` to `HomeTile`. Update the GRID comment.
- Modify: `App.tsx` — import `ShopFinderScreen`; render `{screen === 'shops' && <ShopFinderScreen onBack={handleBack} units={units} />}` next to the other screens.
- If `src/utils/__tests__/navigation.test.ts` enumerates screens, add `'shops'`.

Run `npx jest` (all) and `npx tsc --noEmit` — both clean. Commit `feat: Shop Finder tile on Home`.

---

### Task 6: Docs, version, phone checklist

- `mobile/app.json`: `ios.buildNumber` `"2"` → `"3"` (version stays 2.7.0). No prebuild needed (no native changes).
- Phone checklist (Marc, TestFlight 2.7.0 (3)):
  1. Home shows Shop Finder after Maintenance; Settings is full width at the bottom.
  2. With GPS: four Kip shops on top, nearest Kip first, then nearest others; distances in mi (km after switching to KPH in Settings).
  3. Location off: note shows, order is Kip then by state.
  4. Search "lubbock", "MA", "02771", "brake" each give sensible results; nonsense shows the empty message and CLEAR works.
  5. Kip chip shows exactly four.
  6. Call opens the dialler with the right number; no Call button on 4V Auto Tech, Ted and Earl's, D and J, Thomas Auto.
  7. Directions opens Apple Maps to the right place (check Action Tire in Canada and Elite Fleet in Bend).
  8. Email appears only on DSP Fleet Auto Services.
  9. Driving: list doesn't reshuffle constantly.
- Commit `chore: build 3 for the Shop Finder TestFlight upload`.
