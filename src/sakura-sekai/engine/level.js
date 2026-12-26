// The graphics level a visit starts with: the one the player picked, or High.
//
// Two things start the next visit one level lower: the page broke down while it was
// making the world (a phone out of memory reloads it, and would go round in circles),
// or the game hardly moved with everything already turned down.
export const QUALITY = ["low", "mid", "high"];

const PICK = "sakura.graphics", TOP = "sakura.top", OPENING = "sakura.opening";
const read = (key) => { try { const q = localStorage.getItem(key); return QUALITY.includes(q) ? q : null; } catch { return null; /* storage is off */ } };
const write = (key, q) => { try { if (q) localStorage.setItem(key, q); else localStorage.removeItem(key); } catch { /* storage is off */ } };

export const lower = (q) => QUALITY[Math.max(0, QUALITY.indexOf(q) - 1)];

export function firstLevel() {
  const broke = read(OPENING);
  if (broke) { write(OPENING); tooMuch(broke); if (read(PICK) === broke) write(PICK); }
  return read(PICK) ?? read(TOP) ?? "high";
}
export const pickLevel = (q) => write(PICK, q);
export const opening = (q) => write(OPENING, q); // this level is being made
export const opened = () => write(OPENING);      // it runs, or the player left
export const tooMuch = (q) => write(TOP, lower(q));
