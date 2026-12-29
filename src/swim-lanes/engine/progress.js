// Best stars per level, kept in the browser.

const KEY = "swimlanes.v1";

function browserStorage() {
  try { return globalThis.localStorage ?? null; } catch { return null; }
}

// { 1: 3, 3: 2 } means three stars on level 1 and two on level 3.
export function loadProgress(storage = browserStorage()) {
  try {
    const stars = JSON.parse(storage.getItem(KEY))?.stars ?? {};
    return Object.fromEntries(Object.entries(stars).filter(([, n]) => n === 1 || n === 2 || n === 3));
  } catch {
    return {};
  }
}

// Keeps the better of the old and new result, and returns all stars.
export function saveStars(level, stars, storage = browserStorage()) {
  const all = loadProgress(storage);
  if (!(all[level] >= stars)) all[level] = stars;
  try { storage.setItem(KEY, JSON.stringify({ stars: all })); } catch { /* private mode or full: play on without saving */ }
  return all;
}
