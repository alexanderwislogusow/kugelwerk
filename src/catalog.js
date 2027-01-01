import data from './data.json';
import pics from './pics.json';
import { PIECES } from '$lib/piece-info';
import { setPictures } from '$lib/sets';
import { store, save } from './store.js';

const NAMES = {
  BaseLayer: 'Grundplatte', MiniBaseLayer: 'Mini-Grundplatte', HalfMiniBaseLayer: 'Halbe Mini-Grundplatte', MicroBaseLayer: 'Micro-Grundplatte',
  LargeClearLayer: 'Transparente Ebene groß', SmallClearLayer: 'Transparente Ebene klein',
  Stacker: 'Höhenstein groß', StackerSmall: 'Höhenstein klein', StackerAngled: 'Schräger Höhenstein',
  StackerTowerClosed: 'Säule geschlossen', StackerTowerOpened: 'Säule offen', LightStacker: 'Leucht-Höhenstein groß', LightStackerSmall: 'Leucht-Höhenstein klein',
  WallSmall: 'Wand kurz', WallMedium: 'Wand mittel', WallLarge: 'Wand lang', Balcony: 'Balkon', DoubleBalcony: 'Doppelbalkon',
  StraightSmall: 'Schiene kurz', StraightMedium: 'Schiene mittel', StraightLarge: 'Schiene lang', Starter: 'Startstein', Curve: 'Kurve', Cross: 'Kreuzung',
  ThreeWay: 'Dreiweg-Stein', TwoWay: 'Zweiweg-Stein', SwitchInsert: 'Weichen-Einsatz', TwoEntranceFunnel: 'Trichter, 2 Eingänge', ThreeEntranceFunnel: 'Trichter, 3 Eingänge',
  Cannon: 'Gauß-Kanone', BasicClosed: 'Basisstein geschlossen', BasicOpen: 'Basisstein offen', BasicStraight: 'Basisstein gerade',
  GoalBasin: 'Ziel-Einsatz', GoalRail: 'Zielschiene', Catch: 'Fang-Einsatz', Drop: 'Fall-Einsatz', Splash: 'Spritz-Einsatz', StraightTunnel: 'Tunnel gerade', CurveTunnel: 'Tunnel Kurve', SwitchTunnel: 'Tunnel Weiche',
  MarbleRed: 'Kugel rot', MarbleGreen: 'Kugel grün', MarbleBlue: 'Kugel blau', MarbleSilver: 'Kugel silber', MarbleGold: 'Kugel gold',
  Loop: 'Looping', Hammer: 'Hammer', Catapult: 'Katapult', Cascade: 'Kaskade', Volcano: 'Vulkan', Trampoline: 'Trampolin', Zipline: 'Seilbahn', Bridge: 'Brücke',
  SpiralBase: 'Spirale Unterteil', SpiralCurve: 'Spirale Kurve', SpiralEntrance: 'Spirale Einlauf', LiftEntrance: 'Lift Eingang', LiftExit: 'Lift Ausgang', LiftHeightTube: 'Lift Rohr',
  CurveCrossing: 'Kurven-Kreuzung', DoubleBigCurve: 'Doppelkurve groß', DoubleSmallCurve: 'Doppelkurve klein', TripleSmallCurve: 'Dreifachkurve', MultiJunction: 'Mehrfach-Kreuzung',
  StraightCurveCrossing: 'Gerade-Kurve-Kreuzung', VerticalCannon: 'Vertikale Kanone', FlexTube: 'Flextube', Releaser: 'Releaser', Catcher: 'Fänger'
};
const TILE_NAMES = {
  Threeway: 'Dreiweg-Stein', TwoWay: 'Zweiweg-Stein', SwitchLeft: 'Weiche', SwitchRight: 'Weiche', GoalBasin: 'Zielstein', ScrewSmall: 'Spirale klein', ScrewMedium: 'Spirale mittel', ScrewLarge: 'Spirale groß',
  LiftSmall: 'Lift klein', LiftLarge: 'Lift groß'
};
const PIC = {
  ThreeWay: 'Threeway', TwoEntranceFunnel: 'Spiral', ColorSwap: 'ColorSwapEmpty', Dipper: 'DipperLeft', DropdownSwitch: 'DropdownSwitchLeft', Carousel: 'CarouselSameExits', Mixer: 'MixerSameExits',
  LiftEntrance: 'LiftSmall', LiftExit: 'LiftSmall', LiftHeightTube: 'LiftLarge', SpiralBase: 'ScrewSmall', SpiralCurve: 'ScrewMedium', SpiralEntrance: 'ScrewSmall', SwitchInsert: 'SwitchLeft',
  Releaser: 'Releaser1', SpaceTube: 'SpaceTubeAligned', Trampoline: 'Trampolin0', VerticalCannon: 'VerticalCannon0', Zipline: 'ZiplineStart', MiniBaseLayer: 'BaseLayer', HalfMiniBaseLayer: 'BaseLayer', MicroBaseLayer: 'BaseLayer'
};
export const GROUPS = [
  ['track', 'Bahnsteine'], ['rails', 'Schienen'], ['height', 'Höhe'], ['ends', 'Start und Ziel'], ['action', 'Action-Steine'], ['plates', 'Platten'], ['power', 'POWER'], ['skytrax', 'SkyTrax'], ['other', 'Kugeln und mehr']
];
const info = new Map();
for (const p of PIECES) for (const part of p.parts) info.set(part, p);
const split = (s) => s.replace(/^Kst/, 'SkyTrax ').replace(/([a-z])([A-Z0-9])/g, '$1 $2');
export const partName = (p) => NAMES[p] ?? split(p);
export const tileName = (k) => TILE_NAMES[k] ?? partName(k);
export const partText = (p) => info.get(p)?.text?.[1] ?? '';
export const groupOf = (p) => info.get(p)?.group ?? 'other';
export const pic = (p) => pics[p] ?? pics[PIC[p]] ?? pics[info.get(p)?.variants[0]?.kind] ?? '';

/** Bild eines fertigen Steins, bei Einsätzen also samt weißem Grundstein. */
export const tilePic = (k) => pics['Stein:' + k] ?? pic(k);

/** Alle Sets: die mitgelieferten und die später nachgeladenen. */
export const sets = () => [...data.sets, ...store.extra.filter((x) => !data.sets.some((s) => s.id === x.id))];
let seen = -1, pictures = {};
export function setPics(id) {
  const all = sets();
  if (all.length !== seen) { pictures = setPictures(all); seen = all.length; }
  return (pictures[id] ?? []).map(pic).filter(Boolean);
}
export const family = (id) => (/starter/.test(id) ? 'Starter-Sets' : /^(pro_)?(ext|power_ext)/.test(id) ? 'Erweiterungen' : /^game|_game/.test(id) ? 'The Game' : /^go_/.test(id) ? 'GO' : /^advent/.test(id) ? 'Adventskalender' : 'Action-Steine und -Sets');
export const FAMILIES = ['Starter-Sets', 'Erweiterungen', 'Action-Steine und -Sets', 'The Game', 'GO', 'Adventskalender'];
export const allParts = () => [...new Set(sets().flatMap((s) => Object.keys(s.content)))];

/** Name, Artikelnummer oder die ganze Zahl unter dem Strichcode. */
export function findSets(text) {
  const q = text.trim().toLowerCase();
  if (!q) return sets();
  const digits = q.replace(/\D/g, '');
  const ean = digits.length === 13 && digits.startsWith('4005556') ? digits.slice(7, 12) : '';
  return sets().filter((s) => s.name.toLowerCase().includes(q) || (digits.length > 2 && s.articles.some((a) => a.includes(digits) || a === ean)));
}
export function stock() {
  const have = {};
  const by = new Map(sets().map((s) => [s.id, s]));
  for (const [id, n] of Object.entries(store.sets)) for (const [p, c] of Object.entries(by.get(id)?.content ?? {})) have[p] = (have[p] ?? 0) + c * n;
  for (const [p, n] of Object.entries(store.corr)) have[p] = Math.max(0, (have[p] ?? 0) + n);
  return have;
}

/** Holt neu erschienene Sets aus der offenen Datenbank, höchstens einmal am Tag. */
export async function updateSets(force = false) {
  if (!force && Date.now() - store.checked < 864e5) return 0;
  const base = 'https://raw.githubusercontent.com/lfrancke/murmelbahn/HEAD/';
  const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(u); return r.json(); };
  const list = await get('https://api.github.com/repos/lfrancke/murmelbahn/contents/data/sets');
  const known = new Set(sets().map((s) => s.id));
  // Der Dateiname kann vom Namen im Set abweichen, deshalb auch Dateien merken.
  const files = new Set(store.files ?? data.files);
  const fresh = list.filter((f) => /^[\w-]+\.json$/.test(f.name) && !files.has(f.name));
  let facts = {};
  if (fresh.length) facts = await get(base + 'frontend/src/lib/set-facts.json').catch(() => ({}));
  let added = 0;
  for (const f of fresh) {
    const s = await get(base + 'data/sets/' + f.name);
    files.add(f.name);
    if (typeof s.id !== 'string' || known.has(s.id)) continue;
    const content = Object.fromEntries(Object.entries(s.content ?? {}).filter(([k, n]) => /^\w+$/.test(k) && Number.isInteger(n) && n > 0 && n < 1000));
    const name = s.names?.find((n) => n.language_code === 'de')?.name ?? s.names?.[0]?.name ?? s.id;
    store.extra.push({ id: s.id, name: String(name), articles: (facts[s.id]?.articles ?? []).map(String), content });
    added++;
  }
  store.files = [...files];
  store.checked = Date.now();
  save();
  return added;
}
