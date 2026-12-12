/**
 * Key on, engine off must not raise engine-running alerts (Kip, 2026-12-12:
 * "Battery low" and "Oil pressure low" with the key on and the engine off).
 */

import {
  useVehicleStore,
  ENGINE_SETTLE_S,
  VOLT_LOW_HOLD_S,
  TEST_ALERT_S,
  TEST_ALERT_MESSAGE,
} from '../vehicleStore';

let now = 1_000_000_000; // ms
const advance = (s: number) => { now += s * 1000; };
const st = () => useVehicleStore.getState();

beforeEach(() => {
  now = 1_000_000_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
  useVehicleStore.setState({
    transF: null, coolantF: null, oilTempF: null, intakeAirF: null,
    voltageV: null, oilPressurePsi: null, rpm: null,
    dtcCount: 0, activeDtcs: [],
    alertMessage: null, alertPriority: 'none', alertHistory: [],
    engineRunningSince: null, voltLowSince: null, testAlertUntil: null,
    tempUnit: 'F',
  });
});

afterEach(() => jest.restoreAllMocks());

describe('key on, engine off', () => {
  it('a normal key-on battery sag (12.0 V) does not alert', () => {
    st().updateOBD({ rpm: 0, voltageV: 12.0 });
    advance(60);
    st().updateOBD({ voltageV: 12.0 });
    expect(st().alertMessage).toBeNull();
  });

  it('oil pressure 0 does not alert', () => {
    st().updateOBD({ rpm: 0, oilPressurePsi: 0, voltageV: 12.4 });
    advance(60);
    st().updateOBD({ oilPressurePsi: 0 });
    expect(st().alertMessage).toBeNull();
  });

  it('a really low battery alerts once it has lasted a few seconds', () => {
    st().updateOBD({ rpm: 0, voltageV: 11.5 });
    expect(st().alertMessage).toBeNull();
    advance(VOLT_LOW_HOLD_S);
    st().updateOBD({ voltageV: 11.5 });
    expect(st().alertMessage).toBe('Battery low: 11.5V');
  });

  it('a brief dip (cranking) never alerts', () => {
    st().updateOBD({ rpm: 0, voltageV: 10.2 });
    advance(3);
    st().updateOBD({ rpm: 250, voltageV: 10.5 });  // cranking
    advance(2);
    st().updateOBD({ rpm: 750, voltageV: 14.1 });  // started
    advance(30);
    st().updateOBD({ voltageV: 14.1 });
    expect(st().alertMessage).toBeNull();
    expect(st().alertHistory).toHaveLength(0);
  });
});

describe('engine running', () => {
  const start = () => {
    st().updateOBD({ rpm: 0, oilPressurePsi: 0, voltageV: 12.3 });
    advance(5);
    st().updateOBD({ rpm: 900 });
  };

  it('starting clears the engine-off oil pressure reading', () => {
    start();
    expect(st().oilPressurePsi).toBeNull();
    expect(st().engineRunningSince).not.toBeNull();
  });

  it('low oil pressure waits for the engine to settle, then alerts', () => {
    start();
    st().updateOBD({ oilPressurePsi: 5 });
    expect(st().alertMessage).toBeNull();
    advance(ENGINE_SETTLE_S);
    st().updateOBD({ oilPressurePsi: 5 });
    expect(st().alertMessage).toBe('OIL PRESSURE CRITICAL: 5 PSI');
  });

  it('not charging alerts after it holds', () => {
    start();
    advance(ENGINE_SETTLE_S);
    st().updateOBD({ voltageV: 12.2 });
    advance(VOLT_LOW_HOLD_S);
    st().updateOBD({ voltageV: 12.2 });
    expect(st().alertMessage).toBe('Not charging: 12.2V');
  });

  it('shutting off stops the engine alerts', () => {
    start();
    advance(ENGINE_SETTLE_S);
    st().updateOBD({ oilPressurePsi: 5 });
    expect(st().alertPriority).toBe('critical');
    st().updateOBD({ rpm: 0, oilPressurePsi: 0 });
    expect(st().engineRunningSince).toBeNull();
    expect(st().alertMessage).toBeNull();
  });
});

describe('lost dongle', () => {
  it('clears every reading so nothing stays frozen', () => {
    st().updateOBD({ rpm: 900, voltageV: 14, coolantF: 200, obdSpeedMph: 40 });
    st().setBleConnected(false);
    expect(st()).toMatchObject({ rpm: null, voltageV: null, coolantF: null, obdSpeedMph: null, engineRunningSince: null });
  });
});

describe('test alert', () => {
  beforeEach(() => jest.useFakeTimers({ doNotFake: ['Date'] }));
  afterEach(() => jest.useRealTimers());

  it('shows a warning banner, is not logged, and goes away', () => {
    st().startTestAlert();
    expect(st()).toMatchObject({ alertMessage: TEST_ALERT_MESSAGE, alertPriority: 'warning' });
    expect(st().alertHistory).toHaveLength(0);
    advance(TEST_ALERT_S + 1);
    jest.runAllTimers();
    expect(st().alertMessage).toBeNull();
  });

  it('a real alert wins over the test', () => {
    st().startTestAlert();
    st().updateOBD({ coolantF: 260 });
    expect(st().alertMessage).toBe('COOLANT CRITICAL: 260°F');
  });
});
