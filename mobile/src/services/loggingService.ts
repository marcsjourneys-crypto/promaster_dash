/** SQLite database: connection, schema and migrations (maintenance tables). */

import * as SQLite from 'expo-sqlite';

const DB_NAME = 'promaster_dash.db';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS maintenance_log (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    service_type TEXT    NOT NULL,
    service_date TEXT    NOT NULL,
    odometer     INTEGER,
    cost         REAL,
    notes        TEXT,
    created_at   TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS maintenance_schedule (
    id                     INTEGER PRIMARY KEY AUTOINCREMENT,
    service_type           TEXT    NOT NULL UNIQUE,
    label                  TEXT    NOT NULL,
    interval_months        INTEGER NOT NULL,
    interval_months_severe INTEGER,
    active                 INTEGER DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_mlog_type ON maintenance_log(service_type);
CREATE INDEX IF NOT EXISTS idx_mlog_date ON maintenance_log(service_date);
`;

let db: SQLite.SQLiteDatabase | null = null;

/** Expose DB instance for other services that share this database. */
export function getDb(): SQLite.SQLiteDatabase | null {
  return db;
}

/** Initialize database connection and schema. */
export async function initDatabase(): Promise<boolean> {
  try {
    db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync('PRAGMA foreign_keys = ON;');
    await db.execAsync('PRAGMA journal_mode = WAL;');
    await db.execAsync(SCHEMA);
    // Trip tracking was removed — drop its tables (and their GPS history) from
    // older installs, then VACUUM once so the file actually shrinks. Best-effort:
    // a failure here must not stop the maintenance tables from loading.
    try {
      const legacy = await db.getFirstAsync<{ n: number }>(
        `SELECT COUNT(*) AS n FROM sqlite_master
         WHERE type = 'table' AND name IN ('trips', 'breadcrumbs', 'events')`,
      );
      if (legacy && legacy.n > 0) {
        await db.execAsync(`
          DROP TABLE IF EXISTS breadcrumbs;
          DROP TABLE IF EXISTS events;
          DROP TABLE IF EXISTS trips;
        `);
        await db.execAsync('VACUUM');
      }
    } catch (e) {
      console.warn('Dropping legacy trip tables failed:', e);
    }
    // Add mileage interval columns to maintenance_schedule (safe migration)
    try {
      await db.execAsync('ALTER TABLE maintenance_schedule ADD COLUMN interval_miles INTEGER');
    } catch (_) {}
    try {
      await db.execAsync('ALTER TABLE maintenance_schedule ADD COLUMN interval_miles_severe INTEGER');
    } catch (_) {}
    // Backfill researched mileage values and correct wrong month intervals for existing installs
    await db.execAsync(`
      UPDATE maintenance_schedule SET
        interval_miles = CASE service_type
          WHEN 'oil'                THEN 10000
          WHEN 'tires_rotated'      THEN 7500
          WHEN 'cabin_air_filter'   THEN 30000
          WHEN 'engine_air_filter'  THEN 30000
          WHEN 'brake_fluid'        THEN 32000
          WHEN 'transmission_fluid' THEN 60000
          WHEN 'coolant'            THEN 150000
          WHEN 'serpentine_belt'    THEN 90000
          WHEN 'spark_plugs'        THEN 100000
          ELSE interval_miles END,
        interval_miles_severe = CASE service_type
          WHEN 'oil'                THEN 5000
          WHEN 'tires_rotated'      THEN 6000
          WHEN 'cabin_air_filter'   THEN 15000
          WHEN 'engine_air_filter'  THEN 15000
          WHEN 'brake_fluid'        THEN 32000
          WHEN 'transmission_fluid' THEN 30000
          WHEN 'coolant'            THEN 75000
          WHEN 'serpentine_belt'    THEN 60000
          WHEN 'spark_plugs'        THEN 100000
          ELSE interval_miles_severe END,
        interval_months = CASE service_type
          WHEN 'cabin_air_filter'   THEN 24
          WHEN 'brake_fluid'        THEN 24
          WHEN 'transmission_fluid' THEN 72
          ELSE interval_months END,
        interval_months_severe = CASE service_type
          WHEN 'cabin_air_filter'   THEN 12
          WHEN 'brake_fluid'        THEN 24
          WHEN 'transmission_fluid' THEN 36
          WHEN 'serpentine_belt'    THEN 36
          ELSE interval_months_severe END
    `);
    return true;
  } catch (e) {
    console.warn('Database init failed:', e);
    return false;
  }
}

/** Close the database. */
export async function closeDatabase(): Promise<void> {
  if (db) {
    await db.closeAsync();
    db = null;
  }
}

/**
 * Seed the maintenance_log with realistic demo entries for demo mode.
 * No-ops immediately if any log entries already exist.
 */
export async function seedDemoMaintenance(): Promise<boolean> {
  if (!db) return false;
  try {
    const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM maintenance_log');
    if (row && row.count > 0) return false;

    const now = new Date();
    const dateAgo = (days: number): string => {
      const d = new Date(now);
      d.setDate(d.getDate() - days);
      return d.toISOString().slice(0, 10);
    };

    const entries: {
      service_type: string;
      service_date: string;
      odometer: number;
      cost: number | null;
      notes: string | null;
    }[] = [
      // Oil changes — multiple entries to show history; last ~4 months ago → DUE SOON
      { service_type: 'oil', service_date: dateAgo(118), odometer: 87450, cost: 74.99, notes: 'Full synthetic 5W-20, Mopar filter' },
      { service_type: 'oil', service_date: dateAgo(303), odometer: 81200, cost: 69.99, notes: null },
      { service_type: 'oil', service_date: dateAgo(488), odometer: 74800, cost: 72.50, notes: 'Used Pennzoil Platinum' },
      // Tire rotation — last ~5 months ago → UPCOMING
      { service_type: 'tires_rotated', service_date: dateAgo(152), odometer: 86100, cost: 29.99, notes: null },
      { service_type: 'tires_rotated', service_date: dateAgo(335), odometer: 79900, cost: 29.99, notes: null },
      // Cabin air filter — last ~14 months ago → OVERDUE (12-month interval)
      { service_type: 'cabin_air_filter', service_date: dateAgo(427), odometer: 78300, cost: 24.95, notes: 'OEM replacement' },
      // Engine air filter — last ~8 months ago → UPCOMING
      { service_type: 'engine_air_filter', service_date: dateAgo(248), odometer: 83500, cost: 34.99, notes: null },
      // Transmission fluid — last ~20 months ago → UPCOMING (24-month interval)
      { service_type: 'transmission_fluid', service_date: dateAgo(608), odometer: 65000, cost: 189.00, notes: 'ATF+4, dealer service' },
      // Coolant — last ~3.5 years ago → still within 60-month interval
      { service_type: 'coolant', service_date: dateAgo(1280), odometer: 42000, cost: 145.00, notes: 'Full flush at dealer' },
      // Serpentine belt — inspected ~4 years ago
      { service_type: 'serpentine_belt', service_date: dateAgo(1460), odometer: 35000, cost: null, notes: 'Inspected, no replacement needed' },
    ];

    for (const e of entries) {
      await db.runAsync(
        `INSERT INTO maintenance_log (service_type, service_date, odometer, cost, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [e.service_type, e.service_date, e.odometer, e.cost, e.notes, new Date().toISOString()],
      );
    }

    console.log('Demo: seeded maintenance log entries');
    return true;
  } catch (e) {
    console.warn('seedDemoMaintenance failed:', e);
    return false;
  }
}

/** Remove maintenance records (cleans up demo data on live mode restore). */
export async function clearDemoData(): Promise<void> {
  if (!db) return;
  try {
    await db.execAsync('DELETE FROM maintenance_log');
    console.log('Demo: cleared demo data');
  } catch (e) {
    console.warn('clearDemoData failed:', e);
  }
}
