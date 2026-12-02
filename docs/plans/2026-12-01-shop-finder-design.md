# Shop Finder — Design

**Status:** approved 2026-12-01, branch `redesign`.

## Goal

A Home tile that opens a list of ProMaster-friendly repair shops, nearest first, with Kip Approved shops pinned to the top and one-tap Call / Directions. Based on the shop finder in the ProMasters Only app (list supplied by Marc, 56 shops after removing a duplicate).

## Decisions

- **Data is bundled** in `mobile/src/data/shops.ts`. ~56 shops; works with no signal. Kept in one file so it could later be swapped for a downloaded list without touching the screen.
- **Coordinates looked up once, offline.** US Census geocoder for 49 shops; ArcGIS for six it could not match (HQ Autocare and Elite Fleet by business listing); OpenStreetMap for the Canadian shop. No geocoding on the phone.
- **Order:** Kip Approved first, then everyone else. Within each group: nearest first when the app has a GPS fix; otherwise region (state/province) A–Z, then name.
- **Distance** is straight-line (`haversineMiles` in `utils/geo.ts`), shown in mi or km per the speed-unit setting. Labelled as distance, not drive time.
- **Re-sort throttle:** the sort origin only moves when the phone has moved 0.5 mi from the last origin, so the list does not reshuffle under a thumb.
- **Location** comes from the app-level GPS already in `vehicleStore` (`lat`, `lon`, `gpsOk`). The screen never asks for permission itself. No fix → region order and a note: "No GPS fix yet — sorted by state".
- **Search** matches name, city, region, postal code and street, case-insensitive, as you type. A query that is exactly a state/province code (with shops) or full name filters to that region only, so "FL" doesn't match "Elite Fleet". **Kip Approved only** chip filters to the four Kip shops.
- **Card:** name + KIP APPROVED badge; street, city/region/postal; distance on the right; optional note line (e.g. "PM Specialist"); buttons **Call** (hidden with no phone), **Directions** (Apple Maps by address), **Email** (only where an email exists). Buttons ≥ 44 pt.
- **Links:** `tel:` with digits only; `https://maps.apple.com/?daddr=<address>`; `mailto:`. Opened with `Linking.openURL`; failure shows an Alert. No `canOpenURL`, so no Info.plist change and no prebuild.
- **Home tile:** "Shop Finder", icon `garage-variant`, subtitle "Find nearby shops", placed after Maintenance. Settings becomes the full-width last tile so the grid has no orphan.

## Data notes

- Duplicate CNS Transmission (Loveland, CO) dropped.
- Kip Approved: Pyro'z (AZ), 239 Mechanics (FL), Motorcity Mechanic (GA), HQ Autocare (TX).
- No phone: 4V Auto Tech, Ted and Earl's, D and J Auto Repair, Thomas Auto Repair.
- Missing ZIPs filled from the Census match. Phone typos normalised to `(xxx) xxx-xxxx`.
- Elite Fleet's map listing is on American Ln, ~0.5 mi from the listed Woodbury Ln address; coordinates use the listing.
- "NEW SHOPS" grouping not carried over (goes stale).

## Out of scope

Map view, in-app editing, downloading the list from a server, opening hours, ratings.

## Testing

Jest: data integrity (unique ids, valid coordinates, 10-digit phones, exactly the four Kip shops, no duplicate name+street); sort (Kip first, distance, region fallback); search; distance label in mi/km; URL builders; re-sort throttle.

## Status

Built 2026-12-01 (`013e10c`..`bcc6f6f`), 217 tests, reviewed. TestFlight 2.7.0 (3). Phone checklist: Task 6 of the implementation plan.

Data to confirm with the owners: CNS (Loveland CO) has a 303 number and Northeast RV (Beavertown PA) a 717 number, both outside their area codes (probably mobiles). A&M Trans uses the Genesee County "G4031" street prefix; if Apple Maps misplaces it, change to "4031 S Saginaw St".
