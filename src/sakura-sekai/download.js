// The big files of the game: Ten-chan and the song. Their download starts with the page, next to the engine's own
// code, and everyone who needs one gets it here. The title shows how much has arrived.
const SIZE = typeof __SIZES__ === "object" ? __SIZES__ : { model: 0, song: 0 }; // in bytes, measured when the page is built
const URLS = { model: new URL("./models/Ten-chan.vrm", import.meta.url).href, song: new URL("./theme.mp3", import.meta.url).href };
const files = new Map(), watchers = new Set();

// Bytes here and bytes in all, of everything that has been asked for.
export function progress() {
  let got = 0, all = 0;
  for (const f of files.values()) { got += Math.max(f.got, f.had); all += f.all; }
  return { got, all };
}
export function onProgress(fn) { watchers.add(fn); return () => watchers.delete(fn); }
const tell = () => { for (const fn of watchers) fn(); };

// Starts a download, or joins the one that is running.
export function grab(name) {
  let file = files.get(name);
  if (!file?.data) {
    // What was here once stays counted: another graphics level asks again, and gets the browser's own copy.
    const had = file?.whole ? file.all : 0;
    files.set(name, file = { got: 0, had, all: had || SIZE[name] });
    file.data = receive(URLS[name], file, tell); tell(); // how much is coming is known before the first byte is here
    file.data.catch(() => { file.data = null; }); // the next one who asks tries again
  }
  return file.data;
}
// The bytes aren't needed any more. The browser keeps a copy of its own for the next time.
export const release = (name) => { const file = files.get(name); if (file) file.data = null; };

export async function receive(url, file, tell, get = fetch) {
  const r = await get(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const parts = [], reader = r.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); file.got += value.length; file.all = Math.max(file.all, file.got); tell();
  }
  file.all = file.got; file.whole = true; tell();
  return new Blob(parts).arrayBuffer();
}
