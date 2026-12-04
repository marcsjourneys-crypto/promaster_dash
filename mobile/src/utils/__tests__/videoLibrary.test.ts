import type { VideoCategory } from '../../data/videos';
import { VIDEO_CATEGORIES } from '../../data/videos';
import { filterCategories, thumbUrl, videoCount, watchUrl } from '../videoLibrary';

const CATS: VideoCategory[] = [
  { name: 'Body', videos: [{ id: 'a', title: 'Cowl Sealing' }, { id: 'b', title: 'Grille Removal' }] },
  { name: 'Engine', videos: [{ id: 'c', title: 'Alternator Replacement' }, { id: 'd', title: 'Pentastar Tick' }] },
  { name: 'HVAC', videos: [] },
];

describe('filterCategories', () => {
  it('no query: every category with videos, in order', () => {
    expect(filterCategories(CATS, '  ').map((c) => c.name)).toEqual(['Body', 'Engine']);
  });

  it('a category-name match keeps the whole category', () => {
    const r = filterCategories(CATS, 'engine');
    expect(r).toHaveLength(1);
    expect(r[0].videos).toHaveLength(2);
  });

  it('a title match keeps only the matching videos', () => {
    const r = filterCategories(CATS, 'REPLACEMENT');
    expect(r.map((c) => c.name)).toEqual(['Engine']);
    expect(r[0].videos.map((v) => v.id)).toEqual(['c']);
  });

  it('matches across categories', () => {
    expect(videoCount(filterCategories(CATS, 'al'))).toBe(3); // Cowl Sealing, Grille Removal, Alternator
  });

  it('empty categories never show, even by name', () => {
    expect(filterCategories(CATS, 'hvac')).toEqual([]);
  });

  it('nothing matches: empty list', () => {
    expect(filterCategories(CATS, 'zzz')).toEqual([]);
  });
});

describe('links', () => {
  it('watch and thumbnail URLs', () => {
    expect(watchUrl('oXp1qL3x-Yw')).toBe('https://www.youtube.com/watch?v=oXp1qL3x-Yw');
    expect(thumbUrl('Pu_Qqiijkck')).toBe('https://i.ytimg.com/vi/Pu_Qqiijkck/mqdefault.jpg');
  });
});

describe('VIDEO_CATEGORIES data', () => {
  const all = VIDEO_CATEGORIES.flatMap((c) => c.videos);

  it('IDs look like YouTube IDs and are unique', () => {
    for (const v of all) expect(v.id).toMatch(/^[A-Za-z0-9_-]{11}$/);
    expect(new Set(all.map((v) => v.id)).size).toBe(all.length);
  });

  it('every video has a title and category names are unique', () => {
    for (const v of all) expect(v.title.trim()).not.toBe('');
    const names = VIDEO_CATEGORIES.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
  });
});
