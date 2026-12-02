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

/** Full state / province names (lower case) to their two-letter codes. */
const REGION_NAMES: Record<string, string> = {
  alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA',
  colorado: 'CO', connecticut: 'CT', delaware: 'DE', 'district of columbia': 'DC',
  florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN',
  iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD',
  massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO',
  montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ',
  'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND',
  ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI',
  'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT',
  vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI',
  wyoming: 'WY',
  alberta: 'AB', 'british columbia': 'BC', manitoba: 'MB', 'new brunswick': 'NB',
  'newfoundland and labrador': 'NL', newfoundland: 'NL', 'nova scotia': 'NS', ontario: 'ON',
  'prince edward island': 'PE', quebec: 'QC', 'québec': 'QC', saskatchewan: 'SK',
  'northwest territories': 'NT', nunavut: 'NU', yukon: 'YT',
};

/**
 * The region a query names exactly, or null. A full name always counts; a
 * two-letter code counts only when some row is in that region, so "fl" means
 * Florida rather than every "Fleet", while "in" (no Indiana shops) still
 * searches text.
 */
function exactRegion(rows: readonly ShopRow[], q: string): string | null {
  const byName = REGION_NAMES[q.replace(/\s+/g, ' ')];
  if (byName) return byName;
  const code = q.toUpperCase();
  if (/^[A-Z]{2}$/.test(code) && rows.some((r) => r.shop.region === code)) return code;
  return null;
}

/**
 * Case-insensitive match on name, street, city, region and postal code. A query
 * that is exactly a state/province code or name matches that region only.
 * Optional Kip-only filter.
 */
export function filterShops(rows: readonly ShopRow[], query: string, kipOnly: boolean): ShopRow[] {
  const q = query.trim().toLowerCase();
  const region = q ? exactRegion(rows, q) : null;
  return rows.filter(({ shop }) => {
    if (kipOnly && !shop.kipApproved) return false;
    if (!q) return true;
    if (region) return shop.region === region;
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
