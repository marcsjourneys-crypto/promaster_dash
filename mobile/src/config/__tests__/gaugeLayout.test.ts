/** Gauge layouts, the saved setup, migration from old settings, and polling. */

import {
  LAYOUTS,
  LAYOUT_IDS,
  slotCount,
  DEFAULT_GAUGE_SETUP,
  normalizeSetup,
  setupFromEnabledPids,
  changeLayout,
  setSlot,
  pollPidIds,
  ALERT_PIDS,
  clearedReadings,
} from '../gaugeLayout';

const page = (s: { pages: { layout: string; slots: (string | null)[] }[] }) => s.pages[0];

describe('layouts', () => {
  it('offers 1, 2, 3, 3+, 4 and 6', () => {
    expect(LAYOUT_IDS).toEqual(['1', '2', '3', '3+', '4', '6']);
    expect(LAYOUT_IDS.map(slotCount)).toEqual([1, 2, 3, 3, 4, 6]);
  });

  it('3+ is one big row over a row of two', () => {
    expect(LAYOUTS['3+'].rows.map((r) => r.cols)).toEqual([1, 2]);
    expect(LAYOUTS['3+'].rows[0].flex).toBeGreaterThan(LAYOUTS['3+'].rows[1].flex);
  });
});

describe('default setup', () => {
  it('is one page, layout 6, speed RPM trans coolant oil-pressure voltage', () => {
    expect(DEFAULT_GAUGE_SETUP.pages).toHaveLength(1);
    expect(page(DEFAULT_GAUGE_SETUP)).toEqual({
      layout: '6',
      slots: ['speed', 'rpm', 'transF', 'coolantF', 'oilPressurePsi', 'voltageV'],
    });
  });
});

describe('setupFromEnabledPids (migration)', () => {
  it('puts speed and RPM first, then the first four enabled in registry order', () => {
    const s = setupFromEnabledPids(['voltageV', 'stftBank1Pct', 'transF', 'coolantF', 'fuelLevelPct']);
    // registry displayOrder: transF 1, coolantF 2, voltageV 5, fuelLevelPct 9, stftBank1Pct 50
    expect(page(s)).toEqual({
      layout: '6',
      slots: ['speed', 'rpm', 'transF', 'coolantF', 'voltageV', 'fuelLevelPct'],
    });
  });

  it('leaves slots empty when fewer gauges were enabled', () => {
    expect(page(setupFromEnabledPids(['coolantF'])).slots)
      .toEqual(['speed', 'rpm', 'coolantF', null, null, null]);
  });

  it('handles none enabled', () => {
    expect(page(setupFromEnabledPids([])).slots).toEqual(['speed', 'rpm', null, null, null, null]);
  });

  it('ignores unknown ids and non-arrays', () => {
    expect(page(setupFromEnabledPids(['bogus', 'transF'])).slots[2]).toBe('transF');
    expect(page(setupFromEnabledPids(undefined)).slots).toEqual(['speed', 'rpm', null, null, null, null]);
  });
});

describe('normalizeSetup', () => {
  it('returns the default for garbage', () => {
    expect(normalizeSetup(undefined)).toEqual(DEFAULT_GAUGE_SETUP);
    expect(normalizeSetup({ pages: [] })).toEqual(DEFAULT_GAUGE_SETUP);
    expect(normalizeSetup('x')).toEqual(DEFAULT_GAUGE_SETUP);
  });

  it('fixes an unknown layout, wrong slot count, bad ids and duplicates', () => {
    const fixed = normalizeSetup({
      pages: [{ layout: '4', slots: ['speed', 'speed', 'bogus', 'transF', 'coolantF'] }],
    });
    expect(page(fixed)).toEqual({ layout: '4', slots: ['speed', null, null, 'transF'] });
    expect(page(normalizeSetup({ pages: [{ layout: '9', slots: [] }] })).layout).toBe('6');
  });

  it('rejects object-prototype names as layouts instead of crashing', () => {
    for (const layout of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
      expect(page(normalizeSetup({ pages: [{ layout, slots: [] }] })).layout).toBe('6');
    }
  });

  it('survives other malformed shapes', () => {
    expect(normalizeSetup({ pages: [null] })).toEqual(DEFAULT_GAUGE_SETUP);
    expect(normalizeSetup({ pages: 'x' })).toEqual(DEFAULT_GAUGE_SETUP);
    expect(page(normalizeSetup({ pages: [{ layout: 4, slots: [{}, 7, 'rpm'] }] })))
      .toEqual({ layout: '6', slots: [null, null, 'rpm', null, null, null] });
  });

  it('keeps a valid setup as is', () => {
    const ok = { pages: [{ layout: '2', slots: ['rpm', null] }] };
    expect(normalizeSetup(ok)).toEqual(ok);
  });
});

describe('changeLayout', () => {
  const six = DEFAULT_GAUGE_SETUP;

  it('shrinking keeps the first N in order', () => {
    expect(page(changeLayout(six, '3+'))).toEqual({
      layout: '3+', slots: ['speed', 'rpm', 'transF'],
    });
  });

  it('going back to a layout restores it exactly (6 -> 2 -> 6)', () => {
    const two = changeLayout(six, '2');
    expect(page(two).slots).toEqual(['speed', 'rpm']);
    expect(page(changeLayout(two, '6'))).toEqual(page(six));
  });

  it('each layout keeps its own gauges', () => {
    let s = changeLayout(six, '2');
    s = setSlot(s, 1, 'fuelLevelPct');            // 2-up: speed, fuel
    s = changeLayout(s, '6');                      // the six come back untouched
    expect(page(s)).toEqual(page(six));
    s = changeLayout(s, '2');                      // and so does the 2-up edit
    expect(page(s).slots).toEqual(['speed', 'fuelLevelPct']);
  });

  it('a layout never used tops up from the remembered gauges', () => {
    const two = changeLayout(six, '2');
    expect(page(changeLayout(two, '4')).slots).toEqual(['speed', 'rpm', 'transF', 'coolantF']);
  });

  it('a layout never used, with nothing remembered, pads with empty slots', () => {
    const s = { pages: [{ layout: '2' as const, slots: ['speed', 'rpm'] }] };
    expect(page(changeLayout(s, '4')).slots).toEqual(['speed', 'rpm', null, null]);
  });

  it('switching to the current layout changes nothing', () => {
    expect(changeLayout(six, '6')).toBe(six);
  });

  it('only the current layout is polled', () => {
    const two = changeLayout(six, '2');
    expect(pollPidIds(two)).not.toContain('oilPressurePsi');
  });

  it('survives a save and reload', () => {
    const two = changeLayout(six, '2');
    const reloaded = normalizeSetup(JSON.parse(JSON.stringify(two)));
    expect(page(changeLayout(reloaded, '6'))).toEqual(page(six));
  });

  it('normalizeSetup repairs remembered layouts and drops junk', () => {
    const s = normalizeSetup({
      pages: [{ layout: '2', slots: ['speed', 'rpm'] }],
      byLayout: { '4': ['transF', 'transF', 'bogus'], '9': ['speed'], constructor: ['x'] },
    });
    expect(s.byLayout).toEqual({ '4': ['transF', null, null, null] });
  });

  it('does not mutate its input', () => {
    changeLayout(six, '1');
    expect(page(six).slots).toHaveLength(6);
  });
});

describe('setSlot', () => {
  it('places a gauge', () => {
    expect(page(setSlot(DEFAULT_GAUGE_SETUP, 5, 'fuelLevelPct')).slots[5]).toBe('fuelLevelPct');
  });

  it('empties a slot', () => {
    expect(page(setSlot(DEFAULT_GAUGE_SETUP, 0, null)).slots[0]).toBeNull();
  });

  it('moving a gauge already on the page empties its old slot', () => {
    const s = page(setSlot(DEFAULT_GAUGE_SETUP, 5, 'speed')).slots;
    expect(s[5]).toBe('speed');
    expect(s[0]).toBeNull();
  });

  it('ignores an out-of-range slot', () => {
    expect(setSlot(DEFAULT_GAUGE_SETUP, 9, 'transF')).toEqual(DEFAULT_GAUGE_SETUP);
  });
});

describe('clearedReadings', () => {
  it('nulls readings that stop being polled, so their alerts clear', () => {
    expect(clearedReadings(['transF', 'oilPressurePsi', 'oilTempF'], ['transF']))
      .toEqual({ oilPressurePsi: null, oilTempF: null });
  });

  it('clears nothing when nothing is dropped, or on the first call', () => {
    expect(clearedReadings(['transF'], ['transF', 'coolantF'])).toEqual({});
    expect(clearedReadings([], ['transF'])).toEqual({});
  });

  it('only touches registry readings', () => {
    expect(clearedReadings(['bogus', 'transF'], [])).toEqual({ transF: null });
  });
});

describe('pollPidIds', () => {
  it('always polls trans, coolant, intake air and voltage, but not the unconfirmed oil readings', () => {
    expect([...ALERT_PIDS].sort()).toEqual(['coolantF', 'intakeAirF', 'transF', 'voltageV']);
    const onlySpeed = { pages: [{ layout: '1' as const, slots: ['speed'] }] };
    expect(pollPidIds(onlySpeed)).not.toContain('oilPressurePsi');
    expect(pollPidIds(onlySpeed)).not.toContain('oilTempF');
  });

  it('polls oil pressure when it is placed', () => {
    expect(pollPidIds(DEFAULT_GAUGE_SETUP)).toContain('oilPressurePsi');
  });

  it('ignores an unknown id left in a slot', () => {
    const stale = { pages: [{ layout: '2' as const, slots: ['goneFromRegistry', 'rpm'] }] };
    expect(pollPidIds(stale)).not.toContain('goneFromRegistry');
  });

  it('always includes the alert readings', () => {
    const onlySpeed = { pages: [{ layout: '1' as const, slots: ['speed'] }] };
    expect(new Set(pollPidIds(onlySpeed))).toEqual(new Set(ALERT_PIDS));
  });

  it('adds placed registry gauges but not speed or RPM', () => {
    const ids = pollPidIds(setSlot(DEFAULT_GAUGE_SETUP, 5, 'fuelLevelPct'));
    expect(ids).toContain('fuelLevelPct');
    expect(ids).not.toContain('speed');
    expect(ids).not.toContain('rpm');
    expect(new Set(ids).size).toBe(ids.length);
  });
});
