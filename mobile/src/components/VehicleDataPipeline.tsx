/**
 * Runs the GPS + trip pipeline (live) or the mock data generator (demo) for as
 * long as the app is open, whichever screen is showing. Renders nothing.
 *
 * This used to live in DashboardScreen, which meant trips only recorded while
 * the gauges were on screen. With Home as the start screen, a drive without
 * opening the gauges would have recorded nothing.
 */

import { useGPS } from '../hooks/useGPS';
import { useMockData } from '../hooks/useMockData';

export function VehicleDataPipeline({ liveMode }: { liveMode: boolean }) {
  useGPS(liveMode);
  useMockData(!liveMode);
  return null;
}
