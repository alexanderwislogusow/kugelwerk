// Prüft den Bahnbauer: node test.mjs [Fall] [Millisekunden] [Durchgänge]
import { generate, SLOTS } from './src/generator.js';
import data from './src/data.json' with { type: 'json' };

const sum = (ids) => { const o = {}; for (const i of ids) for (const [k, n] of Object.entries(data.sets.find((s) => s.id === i).content)) o[k] = (o[k] ?? 0) + n; return o; };
const all = [
  [['starter'], []], [['starter_lite'], []], [['starter'], ['Cannon']], [['starter'], ['SwitchLeft']], [['starter', 'action_looping', 'action_hammer'], ['Loop', 'Hammer']],
  [['starter', 'action_spiral'], ['ScrewMedium']], [['starter', 'ext_lifter', 'ext_tunnel'], ['LiftSmall', 'StraightTunnel']], [['pro_starter_giant', 'ext_trax', 'ext_buildings'], []],
  [['power_starter_launch'], []], [['starter_race'], []], [['starter', 'starter', 'ext_trax', 'ext_trax', 'pro_starter_giant'], []]
];
const ENDS = ['GoalBasin', 'GoalRail', 'FinishArena'], MAX = { Short: [2, 4], Medium: [3, 6], Long: [4, 7] };
const SIDE = [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]];
const cases = process.argv[2] ? [all[+process.argv[2]]] : all, ms = +(process.argv[3] ?? 2000), runs = +process.argv[4] || 2;
let bad = 0;
const fail = (...t) => { bad++; console.log('FEHLER', ...t); };
const at = (a, b) => a + '' === b + '';

function inspect(c, stock, wishes) {
  const { tiles, rails, layers } = c.scene;
  for (const [p, n] of Object.entries(c.parts)) if (n > (stock[p] ?? 0)) fail('zu viel', p, n, stock[p]);
  let units = 0;
  for (const t of tiles) units += t.level;
  if (units !== 2 * (c.parts.Stacker ?? 0) + (c.parts.StackerSmall ?? 0)) fail('Höhensteine stimmen nicht');
  if (new Set(tiles.map((t) => t.cell + '')).size !== tiles.length) fail('zwei Steine auf einem Feld');
  for (const w of wishes) if (!tiles.some((t) => t.kind === w)) fail('Wunsch fehlt', w);
  for (const t of tiles) {
    const p = layers[t.holder]?.cell;
    if (!p || !SLOTS.some((s) => at([p[0] + s[0], p[1] + s[1]], t.cell))) fail('Stein neben der Platte');
    if (t.level < 0 || (t.kind === 'GoalRail' && t.level)) fail('falsche Höhe', t.kind, t.level);
  }
  const paths = new Map();
  for (const r of rails) {
    const [a, b] = r.ends, [n, max] = MAX[r.length], drop = (a.point[1] - b.point[1]) / 0.36;
    if (!at([a.cell[0] + SIDE[a.side][0] * n, a.cell[1] + SIDE[a.side][1] * n], b.cell) || b.side !== (a.side + 3) % 6) fail('Schiene passt nicht');
    if (drop < -0.01 || drop > max + 0.01) fail('Schiene zu steil', r.length, drop);
    for (let i = 1; i < n; i++) {
      const cell = [a.cell[0] + SIDE[a.side][0] * i, a.cell[1] + SIDE[a.side][1] * i], h = (a.point[1] - 0.27) / 0.36 - (drop * i) / n;
      const t = tiles.find((x) => at(x.cell, cell));
      if (t && h < t.level + 4 - 0.01) fail('Schiene stößt an', t.kind);
      for (const o of paths.get(cell + '') ?? []) if (Math.abs(o - h) < 4 - 0.01) fail('Schienen stoßen zusammen');
      paths.set(cell + '', [...(paths.get(cell + '') ?? []), h]);
    }
  }
  const used = new Set();
  for (const m of c.marbles) {
    const steps = m.run.steps;
    if (!ENDS.includes(tiles[steps.at(-1).tile].kind)) fail('kein Ziel');
    if (!/Starter/.test(tiles[steps[0].tile].kind)) fail('kein Start');
    steps.forEach((s, i) => {
      used.add(s.tile);
      if (!i) return;
      const a = tiles[steps[i - 1].tile], b = tiles[s.tile], d = [b.cell[0] - a.cell[0], b.cell[1] - a.cell[1]];
      const n = (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[0] + d[1])) / 2, side = steps[i - 1].left;
      if (!at([SIDE[side][0] * n, SIDE[side][1] * n], d) || s.entered !== (side + 3) % 6) fail('Weg springt');
      if (n > 1 && !rails.some((r) => at(r.ends[0].cell, a.cell) && at(r.ends[1].cell, b.cell))) fail('Schiene fehlt');
    });
  }
  if (used.size !== tiles.length) fail('unbenutzter Stein');
}

for (const [ids, wishes] of cases) {
  const stock = sum(ids), mean = {};
  for (const size of [9, 18, 999]) {
    const counts = [], rails = [], balls = [];
    for (let s = 1; s <= runs; s++) {
      const r = generate({ stock, wishes, size, seed: s * 77, ms });
      if (!r.courses) { counts.push(r.error); continue; }
      for (const c of r.courses) inspect(c, stock, wishes);
      counts.push(r.courses[0].scene.tiles.length); rails.push(r.courses[0].scene.rails.length); balls.push(r.courses[0].marbles.length);
    }
    const good = counts.filter(Number);
    mean[size] = good.reduce((a, b) => a + b, 0) / good.length;
    console.log(ids.join('+'), wishes.join(), size === 999 ? 'riesig' : size, '| Steine', counts.join(' '), '| Schienen', rails.join(' '), '| Kugeln', balls.join(' '));
  }
  if (mean[999] <= mean[9] * 1.5) fail('Riesig ist nicht größer als Klein');
}
console.log('Fehler:', bad);
if (bad) process.exit(1);
