/** Video Library helpers: search and YouTube links. Pure, so they can be unit-tested. */

import type { VideoCategory } from '../data/videos';

/** Opens in the YouTube app when it is installed, otherwise in Safari. */
export function watchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;
}

/** YouTube's 320x180 thumbnail: 16:9, with no black bars. */
export function thumbUrl(id: string): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
}

/**
 * Categories to show for a search. Empty categories are always hidden. With no
 * query, every other category shows in full. A query that matches a
 * category's name keeps the whole category; otherwise only the videos whose
 * titles match are kept, and categories left empty drop out.
 */
export function filterCategories(categories: readonly VideoCategory[], query: string): VideoCategory[] {
  const q = query.trim().toLowerCase();
  const out: VideoCategory[] = [];
  for (const cat of categories) {
    if (cat.videos.length === 0) continue;
    if (!q || cat.name.toLowerCase().includes(q)) {
      out.push(cat);
      continue;
    }
    const videos = cat.videos.filter((v) => v.title.toLowerCase().includes(q));
    if (videos.length > 0) out.push({ ...cat, videos });
  }
  return out;
}

/** Total videos across the given categories. */
export function videoCount(categories: readonly VideoCategory[]): number {
  return categories.reduce((n, c) => n + c.videos.length, 0);
}
