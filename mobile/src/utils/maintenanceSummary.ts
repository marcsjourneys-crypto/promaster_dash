/**
 * The Maintenance tile's live status line. Only OVERDUE and DUE SOON count,
 * matching the launch popup this replaces. Pure for testing.
 */

import type { ServiceStatus } from '../services/maintenanceService';

export type TileTone = 'normal' | 'warn' | 'bad';

export interface TileSummary {
  text: string;
  tone: TileTone;
}

const FALLBACK: TileSummary = { text: 'Track maintenance', tone: 'normal' };

export function summarizeMaintenance(
  schedule: readonly { status: ServiceStatus }[] | null,
): TileSummary {
  if (!schedule || schedule.length === 0) return FALLBACK;
  const overdue = schedule.filter((r) => r.status === 'OVERDUE').length;
  if (overdue > 0) return { text: `${overdue} overdue`, tone: 'bad' };
  const dueSoon = schedule.filter((r) => r.status === 'DUE SOON').length;
  if (dueSoon > 0) return { text: `${dueSoon} due soon`, tone: 'warn' };
  return { text: 'All up to date', tone: 'normal' };
}
