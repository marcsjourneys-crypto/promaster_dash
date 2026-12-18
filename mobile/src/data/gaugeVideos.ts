/**
 * Gauge explainer videos: the ProMasters Only YouTube video that explains
 * what each gauge shows. A gauge with an entry gets an "i" button that opens
 * it; a gauge without one shows no button. `id` is the YouTube video ID (the
 * part after youtu.be/). Keys are gauge ids (config/displayGauges.ts).
 */

export interface GaugeVideo {
  id: string;
  title: string;
}

const FUEL_TRIMS: GaugeVideo = { id: 'SyCFPQlLI3Q', title: 'Long and Short Term Fuel Trims' };

export const GAUGE_VIDEOS: Readonly<Record<string, GaugeVideo>> = {
  // One video covers short and long term trims on both banks.
  stftBank1Pct: FUEL_TRIMS,
  ltftBank1Pct: FUEL_TRIMS,
  stftBank2Pct: FUEL_TRIMS,
  ltftBank2Pct: FUEL_TRIMS,
  intakeAirF: { id: '9mhRXLKZvTc', title: 'Intake Air Temp' },
  oilTempF: { id: 'YLzwpbcMgdQ', title: 'Oil Temp Gauge' },
  transF: { id: '3XXcWM8Uaus', title: 'Transmission Fluid Temp' },
  // "Engine Power" video, shown on the ENG LOAD gauge.
  engineLoadPct: { id: 'oaiXW5ldF4k', title: 'Engine Power' },
  oilPressurePsi: { id: 'wDDiuWIXbyY', title: 'Oil Pressure' },
  coolantF: { id: 'T167bdTBhu4', title: 'Coolant Temp' },
  voltageV: { id: 'YUQn27jzbj8', title: 'Voltage' },
};

/** The explainer video for a gauge, or null when it has none. */
export function gaugeVideo(gaugeId: string): GaugeVideo | null {
  return Object.prototype.hasOwnProperty.call(GAUGE_VIDEOS, gaugeId) ? GAUGE_VIDEOS[gaugeId] : null;
}
