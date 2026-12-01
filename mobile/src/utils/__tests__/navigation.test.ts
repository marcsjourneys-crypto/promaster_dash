/** History-stack navigation: push to open, pop to go back, Home is the root. */

import { pushScreen, popScreen, HOME } from '../navigation';

describe('pushScreen', () => {
  it('opens a tile screen on top of home', () => {
    expect(pushScreen([HOME], 'trips')).toEqual([HOME, 'trips']);
  });

  it('opening home resets the stack', () => {
    expect(pushScreen([HOME, 'dashboard', 'ble'], HOME)).toEqual([HOME]);
  });

  it('opening the screen already on top does nothing', () => {
    const stack = [HOME, 'dashboard'];
    expect(pushScreen(stack, 'dashboard')).toBe(stack);
  });
});

describe('popScreen', () => {
  it('tile then back returns home', () => {
    expect(popScreen(pushScreen([HOME], 'maintenance'))).toEqual([HOME]);
  });

  it('gauges -> bluetooth -> back returns to gauges', () => {
    const s = pushScreen(pushScreen([HOME], 'dashboard'), 'ble');
    expect(popScreen(s)).toEqual([HOME, 'dashboard']);
  });

  it('settings -> debug -> back -> back lands on settings, then home', () => {
    const s = pushScreen(pushScreen([HOME], 'settings'), 'debug');
    const once = popScreen(s);
    expect(once).toEqual([HOME, 'settings']);
    expect(popScreen(once)).toEqual([HOME]);
  });

  it('back at home stays at home', () => {
    expect(popScreen([HOME])).toEqual([HOME]);
  });

  it('back from an empty stack falls back to home', () => {
    expect(popScreen([])).toEqual([HOME]);
  });
});
