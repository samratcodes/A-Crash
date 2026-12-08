// Recorded voices for the story's spoken lines (the subtitles of ui.js). A line has a recording when the id made from its text,
// voKey(text), is listed in /audio/vo/index.json; the file is /audio/vo/<id>.mp3. The generator (public/audio/vo/README.txt) makes the
// files from the same text with the same key, so editing a line's words simply leaves it unvoiced until it is generated again.
export function voKey(text) {
  const t = String(text || '').trim();
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return 's_' + h.toString(16).padStart(8, '0');
}
let LIST = null;
/** the set of recorded ids (filled in once the index has loaded; empty until then) */
export function voList() {
  if (!LIST) {
    LIST = new Set();
    try { if (typeof fetch !== 'undefined') fetch('/audio/vo/index.json').then((r) => (r.ok ? r.json() : [])).then((a) => { for (const k of a || []) LIST.add(String(k)); }).catch(() => {}); } catch (e) { /* offline */ }
  }
  return LIST;
}
/** the speakers whose lines are voiced; the rest (terminal text, tips, tracking) stay text only */
export const VOICED = (who) => who !== 'sys' && who !== 'tip' && who !== 'track';
