// Zeichnet alle Teilebilder mit den 3D-Modellen der App:
//   node tools/pictures.mjs <Ordner murmelbahn/data> <Ausgabeordner> [Teil ...]
// Die Szenen folgen scripts/piece-pictures.mjs aus Murmelbahn (Apache 2.0).
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { createServer } from 'vite';
const { chromium } = createRequire(import.meta.url)('playwright');
const [DATA, OUT, ...only] = process.argv.slice(2);
const MODELS = 'src/lib/scene/models';
const data = (name) => JSON.parse(readFileSync(join(DATA, name), 'utf8'));
const tiles = data('tiles.json');
const flow = data('tile_flow.json');
const catches = data('tile_catches.json');
const demos = data('piece_demos.json');

const empty = { layers: [], tiles: [], pillars: [], walls: [], rails: [], connectors: [] };
const tile = (kind, extra = {}) => ({
  kind,
  cell: [0, 0],
  level: 0,
  stackers: 0,
  rotation: 0,
  retainer: null,
  holder: 0,
  ...extra
});

function grooves(kind) {
  const list = catches[kind]?.transitions ?? flow[kind]?.transitions ?? [];
  const pairs = list
    .filter((t) => typeof t.from === 'number' && typeof t.to === 'number' && t.from !== t.to)
    .map((t) => [Math.min(t.from, t.to), Math.max(t.from, t.to)]);
  return [...new Map(pairs.map((p) => [p.join(), p])).values()];
}

const RADIUS = 2.5;
const point = ([q, r], side, y) => {
  const centre = (a, b) => [1.5 * RADIUS * a, RADIUS * Math.sqrt(3) * (b + a / 2)];
  const [dq, dr] = [
    [0, -1],
    [1, -1],
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0]
  ][((side % 6) + 6) % 6];
  const [cx, cz] = centre(q, r);
  const [nx, nz] = centre(q + dq, r + dr);
  const along = 2.1 / (RADIUS * Math.sqrt(3));
  return [cx + (nx - cx) * along, y, cz + (nz - cz) * along];
};

const layer = (kind) => [{ id: 0, kind, cell: [0, 0], lower: -1, upper: 0 }];
const wall = (length, balconies = []) => ({
  ...empty,
  tiles: [tile('StackerTowerClosed'), tile('StackerTowerClosed', { cell: [0, -length] })],
  walls: [{ from: [0, 0], to: [0, -length], base: 0, balconies }]
});

/** Parts that are no tile and no rail with a demo. */
const PARTS = {
  Stacker: { ...empty, pillars: [{ cell: [0, 0], lower: 0, upper: 2 }] },
  StackerSmall: { ...empty, pillars: [{ cell: [0, 0], lower: 0, upper: 1 }] },
  // A plate nothing stands on is drawn faded.
  BaseLayer: {
    ...empty,
    layers: layer('BaseLayerPiece'),
    tiles: [tile('Curve', { cell: [3, -3] })]
  },
  LightStacker: { ...empty, pillars: [{ cell: [0, 0], lower: 0, upper: 2 }] },
  LightStackerSmall: { ...empty, pillars: [{ cell: [0, 0], lower: 0, upper: 1 }] },
  LargeClearLayer: { ...empty, layers: layer('LargeLayer') },
  SmallClearLayer: { ...empty, layers: layer('SmallLayer') },
  WallSmall: wall(2),
  WallMedium: wall(3),
  WallLarge: wall(4),
  Balcony: wall(3, [
    { id: 1, cell: [1, -2], wall_cell: [0, -1], column: 1, row: 2, east: true, level: 6 }
  ]),
  BasicOpen: { ...empty, tiles: [tile('BasicOpen')] },
  BasicClosed: { ...empty, tiles: [tile('BasicClosed')] },
  BasicStraight: { ...empty, tiles: [tile('BasicStraight')] }
};

/** Pieces with something high, turned so that their front is seen. */
const TURNED = /^(Bridge|Lever|Dynamo|TurboLift|VerticalCannon.*)$/;

function sceneOf(kind) {
  let scene;
  const demo = demos[kind];
  if (PARTS[kind]) scene = PARTS[kind];
  else if (demo?.rails) {
    const r = demo.rails[0];
    if (kind === demo.tiles[0].kind) scene = { ...empty, tiles: [tile(kind)] };
    else {
      const end = (t, side) => {
        const at = demo.tiles[t];
        const cell = at.cell;
        return { cell, side, point: point(cell, side, at.level * 0.36 + 0.27) };
      };
      scene = {
        ...empty,
        rails: [
          { kind: r.kind, length: null, ends: [end(r.from, r.from_side), end(r.to, r.to_side)] }
        ]
      };
    }
  } else if (kind === 'ZiplineStart') {
    const placed = demo.tiles
      .slice(0, 2)
      .map((t) => tile(t.kind, { cell: t.cell, rotation: t.rotation }));
    scene = { ...empty, tiles: placed, ropes: [{ start: 0, end: 1 }] };
  } else if (tiles[kind] || existsSync(join(MODELS, `${kind}.bin`)))
    scene = { ...empty, tiles: [tile(kind, { rotation: kind === 'Loop' ? 1 : TURNED.test(kind) ? 3 : 0 })] };
  else return null;
  const kinds = [...new Set(scene.tiles.map((t) => t.kind))];
  return {
    version: 11,
    ...scene,
    exits: Object.fromEntries(kinds.map((k) => [k, tiles[k]?.exits ?? []])),
    grooves: Object.fromEntries(kinds.map((k) => [k, grooves(k)]))
  };
}


const server = await createServer({
  configFile: 'vite.config.js',
  logLevel: 'error',
  server: { port: Number(process.env.PORT ?? 5198), host: '127.0.0.1', hmr: false, fs: { strict: false } }
});
await server.listen();
const info = await server.ssrLoadModule('/src/lib/piece-info.ts');
const kinds = info.PIECES.flatMap((p) => p.variants.map((v) => v.kind));
// STEINE=1 zeichnet Einsätze so, wie sie in ihrem Stein sitzen.
const own = process.env.STEINE ? [] : Object.keys((await import('./parts.js')).PICTURES);
const names = [...new Set([...own, ...kinds])].filter((k) => k !== 'KstNoppen').filter((k) => !only.length || only.includes(k));
// Mehrere Läufe teilen sich die Arbeit: TEIL=0/4 bis TEIL=3/4.
const [part, of] = (process.env.TEIL ?? '0/1').split('/').map(Number);
const jobs = names.filter((_, i) => i % of === part);
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const worker = async () => {
  const page = await browser.newPage({ viewport: { width: 480, height: 400 } });
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`http://127.0.0.1:${process.env.PORT ?? 5198}/tools/pictures.html`);
  await page.waitForFunction('window.ready');
  for (let k; (k = jobs.shift()); ) {
    const scene = own.includes(k)
      ? { version: 11, ...empty, tiles: [tile('Part:' + k)], exits: {}, grooves: {} }
      : sceneOf(k);
    if (!scene) {
      console.error(k + ': nichts zu zeichnen');
      continue;
    }
    // SkyTrax-Steine haben an den Ecken Noppen, die im 3D-Modell fehlen.
    if (/^Kst(?!Slide|Bernoulli)/.test(k) && !own.includes(k)) scene.tiles = [...scene.tiles, tile('Part:KstNoppen')];
    await page.evaluate((s) => window.draw(s), scene);
    await page.screenshot({ path: join(OUT, k + '.png'), omitBackground: true });
  }
};
await worker();
await browser.close();
await server.close();
