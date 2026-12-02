/** Old gauge fields migrate to gaugeSetup on load. */

import { migrateStoredSettings, DEFAULT_SETTINGS } from '../settings';
import { DEFAULT_GAUGE_SETUP } from '../gaugeLayout';

describe('migrateStoredSettings', () => {
  it('builds gaugeSetup from enabledPids and drops the old fields', () => {
    const out = migrateStoredSettings({
      tempUnit: 'C', enabledPids: ['transF'], focusPids: ['transF'], focusActive: true,
    });
    expect(out.tempUnit).toBe('C');
    expect(out.gaugeSetup.pages[0].slots).toEqual(['speed', 'rpm', 'transF', null, null, null]);
    expect(out).not.toHaveProperty('enabledPids');
    expect(out).not.toHaveProperty('focusPids');
    expect(out).not.toHaveProperty('focusActive');
  });

  it('keeps and repairs an existing gaugeSetup', () => {
    const out = migrateStoredSettings({
      gaugeSetup: { pages: [{ layout: '2', slots: ['rpm', 'bogus'] }] },
    });
    expect(out.gaugeSetup).toEqual({ pages: [{ layout: '2', slots: ['rpm', null] }] });
  });

  it('a stored blob with neither falls back to the registry defaults', () => {
    const out = migrateStoredSettings({});
    // default-enabled in display order: transF, coolantF, voltageV, stftBank1Pct
    expect(out.gaugeSetup.pages[0].slots)
      .toEqual(['speed', 'rpm', 'transF', 'coolantF', 'voltageV', 'stftBank1Pct']);
  });

  it('new installs get the designed default', () => {
    expect(DEFAULT_SETTINGS.gaugeSetup).toEqual(DEFAULT_GAUGE_SETUP);
  });

  it('gauge style defaults to bar, keeps dial, and repairs garbage', () => {
    expect(DEFAULT_SETTINGS.gaugeStyle).toBe('bar');
    expect(migrateStoredSettings({}).gaugeStyle).toBe('bar');
    expect(migrateStoredSettings({ gaugeStyle: 'dial' }).gaugeStyle).toBe('dial');
    expect(migrateStoredSettings({ gaugeStyle: 'sparkle' }).gaugeStyle).toBe('bar');
    expect(migrateStoredSettings({ gaugeStyle: 7 }).gaugeStyle).toBe('bar');
  });
});
