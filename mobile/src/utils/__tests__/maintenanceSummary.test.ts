/** Text and tone for the Home screen's Maintenance tile. */

import { summarizeMaintenance } from '../maintenanceSummary';
import type { ServiceStatus } from '../../services/maintenanceService';

const rows = (...s: ServiceStatus[]) => s.map((status) => ({ status }));

describe('summarizeMaintenance', () => {
  it('shows all up to date when nothing is due', () => {
    expect(summarizeMaintenance(rows('OK', 'UPCOMING', 'UNKNOWN')))
      .toEqual({ text: 'All up to date', tone: 'normal' });
  });

  it('counts due-soon items in amber', () => {
    expect(summarizeMaintenance(rows('DUE SOON', 'OK', 'DUE SOON')))
      .toEqual({ text: '2 due soon', tone: 'warn' });
  });

  it('overdue wins over due soon and shows in red', () => {
    expect(summarizeMaintenance(rows('DUE SOON', 'OVERDUE', 'OK')))
      .toEqual({ text: '1 overdue', tone: 'bad' });
  });

  it('falls back to the plain subtitle when the schedule is empty', () => {
    expect(summarizeMaintenance([])).toEqual({ text: 'Track maintenance', tone: 'normal' });
  });

  it('falls back to the plain subtitle when the schedule could not load', () => {
    expect(summarizeMaintenance(null)).toEqual({ text: 'Track maintenance', tone: 'normal' });
  });
});
