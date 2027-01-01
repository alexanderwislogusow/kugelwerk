// Alles, was sich das Tablet merkt. Bleibt auf dem Gerät.
const KEY = 'kugelwerk.v1';
const empty = { name: '', sets: {}, corr: {}, saved: [], sound: true, auto: true, awake: false, extra: [], checked: 0, built: 0 };
export const store = { ...empty };
try { Object.assign(store, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* ohne Speicher geht es auch */ }
/** Speichert. false, wenn kein Platz ist. */
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch { return false; }
}
export function wipe() { Object.assign(store, structuredClone(empty)); save(); }

/* ---------- Sicherung ---------- */
/** Alles Wichtige als Text für eine Datei. */
export function backup() {
  const { name, sets, corr, saved, extra, files, built, print } = store;
  return JSON.stringify({ kugelwerk: 1, am: new Date().toISOString().slice(0, 10), name, sets, corr, saved, extra, files, built, print });
}
const plain = (o) => o !== null && typeof o === 'object' && !Array.isArray(o);
const counts = (o, low) => Object.fromEntries(Object.entries(plain(o) ? o : {}).filter(([k, n]) => /^[\w-]{1,80}$/.test(k) && Number.isInteger(n) && n >= low && n < 10000));
// In Bahnen stehen nur Zahlen und kurze Kennwörter, alles andere ist keine Bahn.
const tidy = (v) => v === null || typeof v === 'number' || typeof v === 'boolean' || (typeof v === 'string' && /^[\w -]{0,60}$/.test(v))
  || (typeof v === 'object' && Object.entries(v).every(([k, x]) => (Array.isArray(v) || /^[\w:,-]{1,60}$/.test(k)) && tidy(x)));
const course = (c) => plain(c) && plain(c.scene) && ['layers', 'tiles', 'rails', 'pillars', 'walls'].every((k) => Array.isArray(c.scene[k]))
  && c.scene.tiles.length > 0 && Array.isArray(c.marbles) && plain(c.parts) && tidy({ ...c, title: '' });
/** Liest eine Sicherung. null, wenn die Datei keine ist. */
export function readBackup(text) {
  let d;
  try { d = JSON.parse(text); } catch { return null; }
  if (!plain(d) || d.kugelwerk !== 1) return null;
  const list = (v) => (Array.isArray(v) ? v : []);
  return {
    name: String(d.name ?? '').slice(0, 18), sets: counts(d.sets, 1), corr: counts(d.corr, -9999), built: Number.isInteger(d.built) ? d.built : 0,
    saved: list(d.saved).filter((s) => plain(s) && course(s.course) && Number.isFinite(s.id)).map((s) => ({
      id: s.id, title: String(s.title ?? 'Bahn').slice(0, 60), course: s.course, shot: /^data:image\/(png|jpeg|webp);base64,[\w+/=]*$/.test(s.shot) ? s.shot : ''
    })),
    extra: list(d.extra).filter((s) => plain(s) && /^[\w-]{1,80}$/.test(s.id)).map((s) => ({ id: s.id, name: String(s.name).slice(0, 120), articles: list(s.articles).map(String), content: counts(s.content, 1) })),
    ...(Array.isArray(d.files) ? { files: d.files.map(String) } : {}), ...(plain(d.print) && tidy(d.print) ? { print: d.print } : {})
  };
}
/** Ersetzt den Stand durch die Sicherung. false, wenn der Platz nicht reicht. */
export function restore(data) {
  const old = structuredClone(store);
  Object.assign(store, data);
  if (save()) return true;
  Object.assign(store, old); save();
  return false;
}
