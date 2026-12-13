/** Data transfer objects for GPS and alerts. */

export interface GPSData {
  lat: number | null;
  lon: number | null;
  speedMph: number | null;
  headingDeg: number | null;
  elevationFt: number | null;
  fixOk: boolean;
  gradePct: number | null;
  timestamp: number; // Unix timestamp (ms)
}

export interface EventRecord {
  ts: number;
  eventType: 'alert' | 'dtc';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  lat: number | null;
  lon: number | null;
}

/** Threshold constants for gauges and alerts. */
export const TRANS_RANGE: [number, number] = [140, 280];
export const TRANS_WARN = 220;
export const TRANS_CRIT = 245;

export const COOL_RANGE: [number, number] = [140, 270];
export const COOL_WARN = 240;
export const COOL_CRIT = 255;

export const VOLT_RANGE: [number, number] = [11, 15.5];
export const VOLT_LOW = 12.2;
export const VOLT_HIGH = 15;

export const FUEL_TRIM_WARN = 10; // %, absolute value
