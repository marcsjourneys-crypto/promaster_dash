import { GAUGE_VIDEOS, gaugeVideo } from '../gaugeVideos';
import { isGaugeId } from '../../config/displayGauges';

describe('gauge explainer videos', () => {
  it('every entry is for a gauge that exists', () => {
    for (const id of Object.keys(GAUGE_VIDEOS)) expect(isGaugeId(id)).toBe(true);
  });

  it('every video id is an 11-character YouTube id', () => {
    for (const v of Object.values(GAUGE_VIDEOS)) expect(v.id).toMatch(/^[A-Za-z0-9_-]{11}$/);
  });

  it('all four fuel trims share the fuel-trim video', () => {
    const ids = ['stftBank1Pct', 'ltftBank1Pct', 'stftBank2Pct', 'ltftBank2Pct'].map((g) => gaugeVideo(g)?.id);
    expect(new Set(ids)).toEqual(new Set(['SyCFPQlLI3Q']));
  });

  it('a gauge with no video gets null', () => {
    expect(gaugeVideo('rpm')).toBeNull();
    expect(gaugeVideo('speed')).toBeNull();
    expect(gaugeVideo('toString')).toBeNull();
  });
});
