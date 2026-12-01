/** What can be placed in a gauge slot. */

import { DISPLAY_GAUGE_IDS, isGaugeId, gaugeLabel } from '../displayGauges';
import { PID_REGISTRY } from '../pidRegistry';

describe('displayGauges', () => {
  it('offers speed and RPM first, then every registry gauge in display order', () => {
    expect(DISPLAY_GAUGE_IDS.slice(0, 2)).toEqual(['speed', 'rpm']);
    expect(DISPLAY_GAUGE_IDS).toHaveLength(2 + PID_REGISTRY.length);
    expect(DISPLAY_GAUGE_IDS[2]).toBe('transF'); // displayOrder 1
  });

  it('has no duplicates', () => {
    expect(new Set(DISPLAY_GAUGE_IDS).size).toBe(DISPLAY_GAUGE_IDS.length);
  });

  it('recognises valid ids and rejects anything else', () => {
    expect(isGaugeId('speed')).toBe(true);
    expect(isGaugeId('coolantF')).toBe(true);
    expect(isGaugeId('nopeNotReal')).toBe(false);
    expect(isGaugeId(42)).toBe(false);
    expect(isGaugeId(null)).toBe(false);
  });

  it('labels display-only gauges and registry gauges', () => {
    expect(gaugeLabel('speed')).toBe('SPEED');
    expect(gaugeLabel('rpm')).toBe('RPM');
    expect(gaugeLabel('transF')).toBe('TRANS TEMP');
  });
});
