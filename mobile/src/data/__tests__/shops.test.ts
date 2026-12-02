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
      // Loose enough for future Alaska, Hawaii and Canadian shops.
      expect(s.lat).toBeGreaterThan(18);
      expect(s.lat).toBeLessThan(62);
      expect(s.lon).toBeGreaterThan(-170);
      expect(s.lon).toBeLessThan(-52);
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
