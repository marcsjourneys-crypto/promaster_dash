/** Dial maths: angles, arc paths and warning zones. */

import {
  DIAL_START, DIAL_END, valueToAngle, polar, arcPath, dialZones,
  dialRedZones, niceStep, dialTicks, formatTick,
} from '../dialGeometry';

describe('dialRedZones', () => {
  it('temp: only the crit band, no amber', () => {
    expect(dialRedZones('temp', 140, 280, 220, 245)).toEqual([{ from: 245, to: 280, level: 'crit' }]);
  });
  it('volt: the low band is danger too', () => {
    expect(dialRedZones('volt', 11, 15.5, 12.2, 15)).toEqual([
      { from: 11, to: 12.2, level: 'crit' },
      { from: 15, to: 15.5, level: 'crit' },
    ]);
  });
  it('oil pressure: only below crit', () => {
    expect(dialRedZones('pressure_low', 0, 100, 25, 7)).toEqual([{ from: 0, to: 7, level: 'crit' }]);
  });
  it('fuel trim without crit: no colour', () => {
    expect(dialRedZones('fuel_trim', -25, 25, 10, null)).toEqual([]);
  });
});

describe('niceStep', () => {
  it('picks 1/2/2.5/5 x 10^n near a sixth of the span', () => {
    expect(niceStep(140)).toBe(25);
    expect(niceStep(100)).toBe(20);
    expect(niceStep(4.5)).toBe(1);
    expect(niceStep(50)).toBe(10);
    expect(niceStep(7000)).toBe(2000);
    expect(niceStep(6)).toBe(1);
  });
  it('falls back to 1 for a bad span', () => {
    expect(niceStep(0)).toBe(1);
    expect(niceStep(NaN)).toBe(1);
  });
});

describe('dialTicks', () => {
  it('temperature 140-280: majors every 25, minors every 5', () => {
    const t = dialTicks(140, 280);
    expect(t.major).toEqual([150, 175, 200, 225, 250, 275]);
    expect(t.minor).toContain(140);
    expect(t.minor).toContain(280);
    expect(t.minor).not.toContain(150);
    expect(t.major.length + t.minor.length).toBe(29); // 140..280 every 5
  });
  it('RPM 0-7000: majors every 2000, minors every 500', () => {
    const t = dialTicks(0, 7000);
    expect(t.major).toEqual([0, 2000, 4000, 6000]);
    expect(t.minor).toHaveLength(11);
  });
  it('voltage 11-15.5: whole volts, minors every 0.2', () => {
    const t = dialTicks(11, 15.5);
    expect(t.major).toEqual([11, 12, 13, 14, 15]);
    expect(t.minor).toContain(11.2);
    expect(t.minor).toContain(15.4);
  });
  it('centre-zero fuel trim has a clean 0', () => {
    expect(dialTicks(-25, 25).major).toEqual([-20, -10, 0, 10, 20]);
  });
  it('a converted (Celsius) range starts at the first round value', () => {
    expect(dialTicks(60, 137.8).major).toEqual([60, 80, 100, 120]);
  });
  it('empty for a bad range', () => {
    expect(dialTicks(5, 5)).toEqual({ major: [], minor: [], step: 1 });
  });
});

describe('formatTick', () => {
  it('thousands as k, sub-1 steps with a decimal, -0 as 0', () => {
    expect(formatTick(4000, 2000)).toBe('4k');
    expect(formatTick(12.5, 0.5)).toBe('12.5');
    expect(formatTick(150, 25)).toBe('150');
    expect(formatTick(-0, 10)).toBe('0');
  });
});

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
