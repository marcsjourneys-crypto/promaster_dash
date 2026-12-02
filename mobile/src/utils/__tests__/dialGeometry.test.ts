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
    // lower-left to lower-right, clockwise over the top
    expect(arcPath(50, 50, 40, -120, 120)).toBe('M 15.36 70.00 A 40.00 40.00 0 1 1 84.64 70.00');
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
    // percent stays plain even with limits, matching the bar and the label
    expect(dialZones('percent', 0, 100, 80, 90)).toEqual([]);
  });

  it('a missing crit stretches the warn band to the end', () => {
    expect(dialZones('temp', 140, 280, 220, null)).toEqual([
      { from: 220, to: 280, level: 'warn' },
    ]);
    expect(dialZones('pressure_low', 0, 100, 25, null)).toEqual([
      { from: 0, to: 25, level: 'warn' },
    ]);
  });

  it('fuel_trim with a crit: amber then red at both ends', () => {
    expect(dialZones('fuel_trim', -25, 25, 10, 20)).toEqual([
      { from: -25, to: -20, level: 'crit' },
      { from: -20, to: -10, level: 'warn' },
      { from: 10, to: 20, level: 'warn' },
      { from: 20, to: 25, level: 'crit' },
    ]);
  });

  it('a zero-width range has no bands', () => {
    expect(dialZones('temp', 100, 100, 50, 80)).toEqual([]);
  });

  it('clips limits to the range and drops empty zones', () => {
    expect(dialZones('temp', 140, 280, 300, 320)).toEqual([]);
    expect(dialZones('temp', 140, 280, 100, 245)).toEqual([
      { from: 140, to: 245, level: 'warn' },
      { from: 245, to: 280, level: 'crit' },
    ]);
  });
});
