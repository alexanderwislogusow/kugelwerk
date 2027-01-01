// Alles, was sich das Tablet merkt. Bleibt auf dem Gerät.
const KEY = 'kugelwerk.v1';
const empty = { name: '', sets: {}, corr: {}, saved: [], sound: true, extra: [], checked: 0, built: 0 };
export const store = { ...empty };
try { Object.assign(store, JSON.parse(localStorage.getItem(KEY) ?? '{}')); } catch { /* ohne Speicher geht es auch */ }
/** Speichert. false, wenn kein Platz ist. */
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch { return false; }
}
export function wipe() { Object.assign(store, structuredClone(empty)); save(); }
