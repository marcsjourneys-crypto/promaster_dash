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

  describe('exact region queries', () => {
    const fleetOR = shop({ id: 'ef', name: 'Elite Fleet Automotive', region: 'OR' });
    const fleetMA = shop({ id: 'dsp', name: 'DSP Fleet Auto Services', region: 'MA' });
    const flShop = shop({ id: 'fl1', name: 'Gulf Coast Garage', region: 'FL' });
    const maShop = shop({ id: 'ma2', name: 'Bay State Auto', region: 'MA', street: '9 Flint St' });
    const brakes = shop({ id: 'br', name: 'Brake Masters', region: 'IN' });
    const all = rankShops([fleetOR, fleetMA, flShop, maShop, brakes, K], null);
    const ids = (q: string, kip = false) => filterShops(all, q, kip).map((r) => r.shop.id).sort();

    it('"FL" and "fl" match Florida only, not "Fleet" names', () => {
      expect(ids('FL')).toEqual(['fl1', 'k']);
      expect(ids(' fl ')).toEqual(['fl1', 'k']);
    });
    it('full state names work, case-insensitive', () => {
      expect(ids('florida')).toEqual(['fl1', 'k']);
      expect(ids('Massachusetts')).toEqual(['dsp', 'ma2']);
    });
    it('"MA" returns only MA rows', () => {
      expect(ids('MA')).toEqual(['dsp', 'ma2']);
    });
    it('combines with kipOnly', () => {
      expect(ids('fl', true)).toEqual(['k']);
      expect(ids('ma', true)).toEqual([]);
    });
    it('non-codes still substring-match', () => {
      expect(ids('brake')).toEqual(['br']);
      expect(ids('fleet')).toEqual(['dsp', 'ef']);
    });
    it('a code with no shops in that region falls back to text search', () => {
      // No shop is in TN, so "tn" searches text and finds nothing here.
      expect(ids('tn')).toEqual([]);
      // "IN" does have a shop here, so it is the region.
      expect(ids('in')).toEqual(['br']);
    });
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
