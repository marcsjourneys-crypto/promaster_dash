import { formatGaugeValue, gaugeCardProps } from '../gaugeFormat';
import { displayGaugeValues, barScale, gaugeStatusLabel } from '../gaugeFormat';
import { getPidDef } from '../../config/pidRegistry';
import { makeUnits } from '../units';

const IMP = makeUnits({ tempUnit: 'F', speedUnit: 'mph' });
const MET = makeUnits({ tempUnit: 'C', speedUnit: 'kph' });

const trans = getPidDef('transF')!;
const volt = getPidDef('voltageV')!;
const stft = getPidDef('stftBank1Pct')!;
const load = getPidDef('engineLoadPct')!;
const oil = getPidDef('oilPressurePsi')!;

it('renders the placeholder for missing data', () => {
  expect(formatGaugeValue(trans, null, IMP)).toBe('--');
});

it('formats temperatures with no decimals', () => {
  expect(formatGaugeValue(trans, 218.7, IMP)).toBe('219');
});

it('converts temperatures before formatting', () => {
  expect(formatGaugeValue(trans, 212, MET)).toBe('100');
});

it('formats voltage with one decimal', () => {
  expect(formatGaugeValue(volt, 14.23, IMP)).toBe('14.2');
});

it('signs fuel trim', () => {
  expect(formatGaugeValue(stft, 3.5, IMP)).toBe('+3.5');
  expect(formatGaugeValue(stft, -3.5, IMP)).toBe('-3.5');
});

it('formats pressure_low with no decimals', () => {
  expect(formatGaugeValue(oil, 41.6, IMP)).toBe('42');
});

it('leaves PSI alone in metric — only temperatures convert', () => {
  expect(formatGaugeValue(oil, 41.6, MET)).toBe('42');
});

it('formats percentages with one decimal', () => {
  expect(formatGaugeValue(load, 37.26, IMP)).toBe('37.3');
});

// ---- gaugeCardProps ----
//
// warn/crit MUST convert in lockstep with value/min/max. If they ever diverge,
// a critical oil pressure or trans temp renders as healthy.

describe('gaugeCardProps', () => {
  it('converts warn and crit alongside min and max for a temperature gauge', () => {
    const p = gaugeCardProps(trans, 212, MET);
    expect(p.min).toBeCloseTo(60, 5);      // 140°F
    expect(p.max).toBeCloseTo(137.778, 3); // 280°F
    expect(p.warn).toBeCloseTo(104.444, 3); // 220°F
    expect(p.crit).toBeCloseTo(118.333, 3); // 245°F
    expect(p.rawValue).toBeCloseTo(100, 5);
    expect(p.value).toBe('100');
    expect(p.unit).toBe('°C');
    expect(p.title).toBe('TRANS TEMP');
    expect(p.mode).toBe('temp');
  });

  it('leaves warn, crit, min and max alone for a gauge whose unit never converts', () => {
    const p = gaugeCardProps(oil, 32, MET);
    expect(p.min).toBe(0);
    expect(p.max).toBe(100);
    expect(p.warn).toBe(25);
    expect(p.crit).toBe(7);
    expect(p.rawValue).toBe(32);
    expect(p.value).toBe('32');
    expect(p.unit).toBe('PSI');
  });

  it('reports missing data as the placeholder with a null rawValue', () => {
    const p = gaugeCardProps(trans, null, IMP);
    expect(p.value).toBe('--');
    expect(p.rawValue).toBeNull();
    // Thresholds still resolve, so the bar keeps its zones
    expect(p.warn).toBe(220);
    expect(p.crit).toBe(245);
  });

  it('does not set scale — the slot size owns that', () => {
    expect('scale' in gaugeCardProps(trans, 200, IMP)).toBe(false);
  });
});

// ---- displayGaugeValues / barScale ----

const NO_DISC = { supported: new Set<string>(), done: false };
const TRIMS_DENIED = { supported: new Set<string>(['0C']), done: true };

const store = {
  speedMph: 50, rpm: 2150.4, transF: 200, coolantF: null, voltageV: 14.1,
  oilPressurePsi: 40, oilTempF: 210, engineLoadPct: 30, intakeAirF: 90,
  fuelLevelPct: 55, ambientAirF: 70, stftBank1Pct: 1.5, ltftBank1Pct: -2,
  stftBank2Pct: 0, ltftBank2Pct: 0,
};

describe('displayGaugeValues', () => {
  it('speed converts with the speed unit', () => {
    const v = displayGaugeValues('speed', store, MET, NO_DISC);
    expect(v.title).toBe('SPEED');
    expect(v.value).toBe('80');
    expect(v.unit).toBe('KPH');
    expect(v.max).toBe(160);
    expect(v.warn).toBeNull();
  });

  it('speed prefers the van (OBD) over GPS, falling back to GPS', () => {
    expect(displayGaugeValues('speed', { ...store, obdSpeedMph: 0 }, IMP, NO_DISC).rawValue).toBe(0);
    expect(displayGaugeValues('speed', { ...store, obdSpeedMph: 61.6 }, IMP, NO_DISC).value).toBe('62');
    expect(displayGaugeValues('speed', { ...store, obdSpeedMph: null }, IMP, NO_DISC).rawValue).toBe(50);
  });

  it('speed tops out at a round 100 mph in imperial', () => {
    expect(displayGaugeValues('speed', store, IMP, NO_DISC).max).toBe(100);
  });

  it('no speed or rpm reading shows the placeholder and no bar value', () => {
    const empty = { ...store, speedMph: null, rpm: null };
    expect(displayGaugeValues('speed', empty, IMP, NO_DISC)).toMatchObject({ value: '--', rawValue: null });
    expect(displayGaugeValues('rpm', empty, IMP, NO_DISC)).toMatchObject({ value: '--', rawValue: null });
  });

  it('a non-finite rpm shows the placeholder, not "NaN"', () => {
    expect(displayGaugeValues('rpm', { ...store, rpm: NaN }, IMP, NO_DISC))
      .toMatchObject({ value: '--', rawValue: null });
  });

  it('an unknown id renders a placeholder instead of crashing', () => {
    expect(displayGaugeValues('goneFromRegistry', store, IMP, NO_DISC))
      .toMatchObject({ value: '--', rawValue: null, unsupported: true });
  });

  it('a fuel trim the ECU supports is shown normally', () => {
    const ok = { supported: new Set<string>(['06']), done: true };
    expect(displayGaugeValues('stftBank1Pct', store, IMP, ok))
      .toMatchObject({ value: '+1.5', unsupported: false });
  });

  it('rpm is a whole number on a 0-7000 range with no zones', () => {
    const v = displayGaugeValues('rpm', store, IMP, NO_DISC);
    expect(v).toMatchObject({ title: 'RPM', value: '2150', unit: 'RPM', min: 0, max: 7000, warn: null, crit: null });
  });

  it('registry gauges match gaugeCardProps', () => {
    expect(displayGaugeValues('transF', store, MET, NO_DISC))
      .toEqual({ ...gaugeCardProps(trans, 200, MET), unsupported: false });
  });

  it('missing data shows the placeholder', () => {
    expect(displayGaugeValues('coolantF', store, IMP, NO_DISC).value).toBe('--');
  });

  it('a fuel trim the ECU denied is marked unsupported and shows N/A', () => {
    const v = displayGaugeValues('stftBank1Pct', store, IMP, TRIMS_DENIED);
    expect(v.unsupported).toBe(true);
    expect(v.value).toBe('N/A');
    expect(v.rawValue).toBeNull();
  });
});

describe('barScale', () => {
  // The card's fixed padding (38 pt across, 42 pt down) is taken off first.
  it('is about 1 for a 2-column slot in layout 6', () => {
    expect(barScale(180, 185)).toBeCloseTo(1.08, 1); // width-limited: 142/132
  });

  it('shrinks for a short slot, e.g. layout 6 on a small phone in edit mode', () => {
    expect(barScale(182, 118)).toBeCloseTo(0.78, 1); // height-limited: 76/98
  });

  it('grows for one big slot but is capped', () => {
    expect(barScale(370, 560)).toBeCloseTo(2.52, 1);
    expect(barScale(2000, 2000)).toBe(3);
  });

  it('never drops below the minimum', () => {
    expect(barScale(60, 60)).toBe(0.6);
    expect(barScale(0, 0)).toBe(0.6);
    expect(barScale(NaN, 100)).toBe(0.6);
  });
});


describe('gaugeStatusLabel', () => {
  it('temp: caution at warn, danger at crit', () => {
    expect(gaugeStatusLabel('temp', 200, 220, 245)).toBe('');
    expect(gaugeStatusLabel('temp', 220, 220, 245)).toBe('CAUTION');
    expect(gaugeStatusLabel('temp', 250, 220, 245)).toBe('DANGER');
  });

  it('volt: low below warn, high above crit, otherwise OK', () => {
    expect(gaugeStatusLabel('volt', 12.0, 12.2, 15)).toBe('LOW');
    expect(gaugeStatusLabel('volt', 13.8, 12.2, 15)).toBe('OK');
    expect(gaugeStatusLabel('volt', 15.2, 12.2, 15)).toBe('HIGH');
  });

  it('pressure_low: low is bad', () => {
    expect(gaugeStatusLabel('pressure_low', 40, 25, 7)).toBe('');
    expect(gaugeStatusLabel('pressure_low', 20, 25, 7)).toBe('CAUTION');
    expect(gaugeStatusLabel('pressure_low', 5, 25, 7)).toBe('DANGER');
  });

  it('fuel_trim: lean or rich beyond warn', () => {
    expect(gaugeStatusLabel('fuel_trim', 5, 10, null)).toBe('');
    expect(gaugeStatusLabel('fuel_trim', 12, 10, null)).toBe('LEAN');
    expect(gaugeStatusLabel('fuel_trim', -12, 10, null)).toBe('RICH');
  });

  it('exact edges match the dial zones', () => {
    expect(gaugeStatusLabel('temp', 245, 220, 245)).toBe('DANGER');
    expect(gaugeStatusLabel('volt', 12.2, 12.2, 15)).toBe('OK');
    expect(gaugeStatusLabel('volt', 15, 12.2, 15)).toBe('OK');
    expect(gaugeStatusLabel('pressure_low', 25, 25, 7)).toBe('CAUTION');
    expect(gaugeStatusLabel('pressure_low', 7, 25, 7)).toBe('DANGER');
    expect(gaugeStatusLabel('fuel_trim', 10, 10, null)).toBe('');
    expect(gaugeStatusLabel('fuel_trim', -10, 10, null)).toBe('');
  });

  it('nothing for a garbage reading', () => {
    expect(gaugeStatusLabel('volt', NaN, 12.2, 15)).toBe('');
    expect(gaugeStatusLabel('temp', Infinity, 220, 245)).toBe('');
  });

  it('nothing for no reading, info or percent', () => {
    expect(gaugeStatusLabel('temp', null, 220, 245)).toBe('');
    expect(gaugeStatusLabel('info', 50, null, null)).toBe('');
    expect(gaugeStatusLabel('percent', 99, null, null)).toBe('');
  });
});
