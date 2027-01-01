// Baut aus einem Teilevorrat neue Bahnen. Arbeitet rein auf Zahlen, damit es
// im Hintergrund (Web Worker) und in Node für Tests läuft.
// Höhen zählen in kleinen Höhensteinen. Seiten 0..5 wie im Szenenformat.
import data from './data.json' with { type: 'json' };

const SIDE = [[0, -1], [1, -1], [1, 0], [0, 1], [-1, 1], [-1, 0]];
const UNIT = 0.36;
const FLOOR = 0.27;
const EXIT = 2.1;
const R = 2.5;
const PLATES = [[0, 0], [0, 5], [-6, 3], [-6, 8], [0, -5], [-6, -2], [6, 2], [6, -3], [0, 10], [-6, 13], [6, 7]];
export const SLOTS = [[0, 0], [0, -1], [0, -2], [0, -3], [0, -4], [1, -1], [1, -2], [1, -3], [1, -4], [2, -1], [2, -2], [2, -3], [2, -4], [2, -5], [3, -2], [3, -3], [3, -4], [3, -5], [4, -2], [4, -3], [4, -4], [4, -5], [4, -6], [5, -3], [5, -4], [5, -5], [5, -6]];
// Länge in Feldern, Bauteil, größtes Gefälle (Grenzen aus Messungen in der
// Original-App: 5, 7, 8; hier mit Reserve).
const RAILS = [
  { n: 2, part: 'StraightSmall', length: 'Short', max: 4 },
  { n: 3, part: 'StraightMedium', length: 'Medium', max: 6 },
  { n: 4, part: 'StraightLarge', length: 'Long', max: 7 }
];
const MAX_E = 7;

// Was der Bahnbauer einsetzen kann. need: Schwung beim Reinrollen,
// gain: Schwung dazu, once: nur eine Kugel, tall: Platz nach oben.
const SPEC = {
  Curve: { parts: ['Curve'] },
  Cross: { parts: ['Cross'] },
  Threeway: { parts: ['ThreeWay'], merge: 1 },
  TwoWay: { parts: ['TwoWay'], merge: 1, flow: [[2, 0], [4, 0]] },
  SwitchLeft: { parts: ['TwoWay', 'SwitchInsert'], split: 1 },
  SwitchRight: { parts: ['TwoWay', 'SwitchInsert'], split: 1 },
  StraightCurveCrossing: { parts: ['StraightCurveCrossing'] },
  CurveCrossing: { parts: ['CurveCrossing'] },
  DoubleBigCurve: { parts: ['DoubleBigCurve'] },
  DoubleSmallCurve: { parts: ['DoubleSmallCurve'] },
  TripleSmallCurve: { parts: ['TripleSmallCurve'] },
  MultiJunction: { parts: ['MultiJunction'] },
  TwoInOneSmallCurveA: { parts: ['TwoInOneSmallCurveA'], merge: 1 },
  TwoInOneSmallCurveB: { parts: ['TwoInOneSmallCurveB'], merge: 1 },
  RibbonCurve: { parts: ['RibbonCurve'] },
  StraightTunnel: { parts: ['StraightTunnel', 'BasicStraight'], tall: 6, star: 1 },
  CurveTunnel: { parts: ['CurveTunnel', 'BasicOpen'], tall: 6, star: 1 },
  Loop: { parts: ['Loop'], need: 4, gain: -2, tall: 14, star: 3 },
  Cannon: { parts: ['Cannon'], gain: 4, once: 1, star: 3, marbles: 3 },
  Hammer: { parts: ['Hammer'], gain: 1.5, once: 1, tall: 10, star: 3 },
  ElectricCannon: { parts: ['ElectricCannon'], gain: 2.5, star: 3 },
  FinishTrigger: { parts: ['FinishTrigger'], star: 1 },
  Trigger: { parts: ['Trigger'], star: 1 },
  ScrewSmall: { parts: ['SpiralBase', 'SpiralEntrance'], flow: [[0, 3]], tall: 8, star: 2, calm: 1 },
  ScrewMedium: { parts: ['SpiralBase', 'SpiralEntrance', ...Array(5).fill('SpiralCurve')], flow: [[2, 3]], tall: 12, star: 3, calm: 1 },
  ScrewLarge: { parts: ['SpiralBase', 'SpiralEntrance', ...Array(12).fill('SpiralCurve')], flow: [[0, 3]], tall: 20, star: 3, calm: 1 },
  LiftSmall: { parts: ['LiftEntrance', 'LiftExit', 'LiftHeightTube'], flow: [[0, 3]], tall: 20, star: 3, lift: 1 },
  LiftLarge: { parts: ['LiftEntrance', 'LiftExit', 'LiftHeightTube', 'LiftHeightTube'], flow: [[0, 3]], tall: 27, star: 3, lift: 1 }
};
const STARTS = { Starter: { parts: ['Starter'], out: [0, 2, 4] }, DomeStarter: { parts: ['DomeStarter'], out: [0] } };
const ENDS = {
  GoalBasin: { parts: ['GoalBasin', 'BasicClosed'], in: [0, 2, 4] },
  GoalRail: { parts: ['GoalRail'], in: [0] },
  FinishArena: { parts: ['FinishArena'], in: [3] }
};

const mod = (n) => ((n % 6) + 6) % 6;
const offOf = (kind, side) => {
  const e = data.kinds[kind].exits.filter((x) => x.side === side);
  return e.length ? Math.round((Math.max(...e.map((x) => x.height)) - FLOOR) / UNIT) : 0;
};
const offLow = (kind, side) => {
  const e = data.kinds[kind].exits.filter((x) => x.side === side);
  return e.length ? Math.round((Math.min(...e.map((x) => x.height)) - FLOOR) / UNIT) : 0;
};
for (const [kind, s] of Object.entries(SPEC)) {
  s.flow ??= data.kinds[kind].flow;
  s.ways = s.flow.map(([a, b]) => {
    const turn = Math.min(mod(a - b), mod(b - a));
    return { from: a, to: b, inOff: offOf(kind, a), outOff: offLow(kind, b), cost: turn === 1 ? 0.8 : turn === 2 ? 0.6 : 0.45, sharp: turn === 1 };
  });
  if (s.lift) for (const w of s.ways) w.outOff = offOf(kind, w.to);
}
/** Alle Bauteile, die in Bahnen eingebaut werden können. */
export const USABLE = new Set([
  ...Object.values(SPEC).flatMap((s) => s.parts), 'Starter', 'DomeStarter', 'GoalBasin', 'BasicClosed', 'GoalRail', 'FinishArena',
  'BaseLayer', 'Stacker', 'StackerSmall', 'StraightSmall', 'StraightMedium', 'StraightLarge', 'MarbleRed', 'MarbleGreen', 'MarbleBlue', 'MarbleSilver', 'MarbleGold'
]);
/** Besondere Teile, die man sich wünschen kann. */
export const WISHES = Object.entries(SPEC).filter(([, s]) => s.star || s.split).map(([kind, s]) => ({ kind, parts: s.parts }));

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const key = (c) => c[0] + ',' + c[1];
const can = (stock, parts) => {
  const n = {};
  for (const p of parts) if ((stock[p] ?? 0) < (n[p] = (n[p] ?? 0) + 1)) return false;
  return true;
};
const take = (stock, parts) => { for (const p of parts) stock[p]--; };

/** Ein Versuch. Liefert ein Layout oder null. */
function attempt(stock0, wishes, target, rand, starts) {
  let stock = { ...stock0 };
  let wish = [...wishes];
  const plates = Math.min(stock.BaseLayer ?? 0, Math.max(2, Math.ceil(target / 7)), PLATES.length);
  const floor = new Set();
  for (const p of PLATES.slice(0, plates)) for (const s of SLOTS) floor.add(key([p[0] + s[0], p[1] + s[1]]));
  const units = 2 * (stock.Stacker ?? 0) + (stock.StackerSmall ?? 0);
  const startKind = can(stock, STARTS.Starter.parts) ? 'Starter' : 'DomeStarter';
  if (!can(stock, STARTS[startKind].parts)) return null;
  const outs = STARTS[startKind].out;
  const ways = Math.min(starts, outs.length);
  const big = wishes.some((w) => SPEC[w].ways[0].inOff > 5) ? 5 : 0;
  const H = Math.max(4, Math.min(26, 4 + Math.round((1.15 * target) / ways), Math.round((1.45 * units) / (target + 2)) + big + Math.floor(rand() * 3) - 1));

  let tiles = [], rails = [], at = new Map(), over = new Map(), edge = new Map();
  let used = 0;
  const addTile = (kind, cell, level, rot, parts) => {
    tiles.push({ kind, cell, level, rot, busy: new Set() });
    at.set(key(cell), tiles.length - 1);
    take(stock, parts);
    used += level;
    const w = wish.indexOf(kind);
    if (w >= 0) wish.splice(w, 1);
    return tiles.length - 1;
  };
  const cells = [...floor].map((s) => s.split(',').map(Number));
  const order = outs.slice().sort(() => rand() - 0.5).slice(0, ways);
  // Der Start steht so, dass vor jedem benutzten Tor Platz ist.
  let s0, r0;
  for (let i = 0; i < 40; i++) {
    s0 = cells[Math.floor(rand() * cells.length)];
    r0 = Math.floor(rand() * 6);
    if (order.every((o) => [1, 2, 3].every((n) => floor.has(key([s0[0] + SIDE[mod(o - r0)][0] * n, s0[1] + SIDE[mod(o - r0)][1] * n]))))) break;
  }
  const start = addTile(startKind, s0, H, r0, STARTS[startKind].parts);
  let ends = [];
  for (const o of order) ends.push({ tile: start, side: mod(o - tiles[start].rot), lv: H, e: 2, once: false, len: 0 });

  const clearOver = (cell, level, tall) => (over.get(key(cell)) ?? []).every((h) => h >= level + tall);
  const goalsLeft = () => Object.values(ENDS).reduce((n, g) => n + (can(stock, g.parts) ? Math.min(...g.parts.map((p) => stock[p])) : 0), 0);
  const leadsTo = (ti, side, goal) => {
    // führt der Weg ab (Teil, Ausgang) wieder zu goal?
    const todo = [[ti, side]], seen = new Set();
    while (todo.length) {
      const [t, s] = todo.pop();
      if (t === goal.tile && s === goal.side) return true;
      const k = t + ':' + s;
      if (seen.has(k)) continue;
      seen.add(k);
      const e = edge.get(k);
      if (!e) continue;
      for (const w of SPEC[tiles[e.to].kind]?.ways ?? []) if (mod(w.from - tiles[e.to].rot) === e.side) todo.push([e.to, mod(w.to - tiles[e.to].rot)]);
    }
    return false;
  };

  // Sackgassen: ein paar Schritte zurück und anders weiter.
  const past = [];
  let undo = 0;
  const keep = () => past.push({
    stock: { ...stock }, wish: [...wish], tiles: tiles.map((t) => ({ ...t, busy: new Set(t.busy) })), rails: [...rails],
    at: new Map(at), over: new Map(over), edge: new Map(edge), ends: [...ends], used
  });
  const back3 = () => {
    if (++undo > 70 || !past.length) return false;
    let p;
    for (let n = 1 + Math.floor(rand() * Math.min(4, 1 + undo / 8)); n > 0 && past.length; n--) p = past.pop();
    ({ stock, wish, tiles, rails, at, over, edge, ends, used } = p);
    return true;
  };
  while (ends.length) {
    if (tiles.length > target * 1.5 + 8) return null;
    const pickI = rand() < 0.75 ? ends.reduce((b, e, i) => (e.lv > ends[b].lv ? i : b), 0) : Math.floor(rand() * ends.length);
    const end = ends[pickI];
    const closing = tiles.length >= target - ends.length && !wish.length;
    const goals = goalsLeft();
    const pathLeft = Math.max(1, (target - tiles.length) / ends.length);
    const aim = end.lv / (pathLeft + 1);
    const from = tiles[end.tile];
    const dir = SIDE[end.side];
    const back = mod(end.side + 3);
    let best = null, bestScore = -1e9;
    const offer = (score, make) => { score += rand() * (undo ? 6 : 3); if (score > bestScore) { bestScore = score; best = make; } };

    const reaches = [];
    const near = [from.cell[0] + dir[0], from.cell[1] + dir[1]];
    for (let d = 0; d <= 2; d++) reaches.push({ cell: near, drop: d, rail: null });
    for (const r of RAILS) {
      if (!(stock[r.part] > 0)) continue;
      const cell = [from.cell[0] + dir[0] * r.n, from.cell[1] + dir[1] * r.n];
      for (let d = 0; d <= r.max; d++) {
        let free = true;
        const mid = [];
        for (let i = 1; i < r.n && free; i++) {
          const c = [from.cell[0] + dir[0] * i, from.cell[1] + dir[1] * i], k = key(c);
          const h = end.lv - (d * i) / r.n;
          const t = at.get(k);
          if (t !== undefined && h < tiles[t].level + Math.max(4, SPEC[tiles[t].kind]?.tall ?? 6)) free = false;
          if ((over.get(k) ?? []).some((o) => Math.abs(o - h) < 4)) free = false;
          mid.push([k, h]);
        }
        if (free) reaches.push({ cell, drop: d, rail: r, mid });
      }
    }
    for (const q of reaches) {
      const lv = end.lv - q.drop;
      if (lv < 0) continue;
      const e = Math.min(MAX_E, end.e + q.drop - (q.rail ? 0.25 * q.rail.n : 0));
      if (e < 0.5) continue;
      const fit = -Math.abs(q.drop - aim) * (q.rail ? 0.7 : 1) + (q.rail ? 1.6 : q.drop ? -0.6 : 0);
      const ti = at.get(key(q.cell));
      if (ti !== undefined) {
        // In ein schon gebautes Teil einmünden oder es kreuzen.
        const t = tiles[ti];
        if (t.busy.has(back)) continue;
        if (ENDS[t.kind]) {
          if (ENDS[t.kind].in.some((s) => mod(s - t.rot) === back) && t.level === lv)
            offer(fit + (closing ? 12 : pathLeft > 3 ? -8 : 2), { q, ti, lv, e, done: true });
          continue;
        }
        const spec = SPEC[t.kind];
        if (!spec || spec.split || spec.once) continue;
        for (const w of spec.ways) {
          if (mod(w.from - t.rot) !== back || t.level + w.inOff !== lv) continue;
          const out = mod(w.to - t.rot);
          if (e < (spec.need ?? 0) || (w.sharp && e > 6)) continue;
          if (edge.has(ti + ':' + out) || ends.some((x) => x.tile === ti && x.side === out)) {
            if (leadsTo(ti, out, end)) continue;
            offer(fit + 4 + (closing ? 7 : ends.length > goals ? 6 : 0), { q, ti, lv, e, done: true });
          } else if (!t.busy.has(out)) {
            offer(fit + 5 + (closing ? -2 : 0), { q, ti, lv, e, way: w, out });
          }
        }
        continue;
      }
      if (!floor.has(key(q.cell))) continue;
      for (const [kind, g] of Object.entries(ENDS)) {
        if (!can(stock, g.parts) || !clearOver(q.cell, lv, 5) || used + lv > units) continue;
        // Die Zielschiene liegt unten auf der Platte, nicht auf Höhensteinen.
        if (kind === 'GoalRail' && lv > 0) continue;
        for (const s of g.in) {
          // Ziele möglichst tief.
          offer(fit - lv * 0.8 + (closing ? 10 : -9), { q, lv, e, goal: kind, rot: mod(s - back) });
        }
      }
      for (const [kind, spec] of Object.entries(SPEC)) {
        if (!can(stock, spec.parts) || e < (spec.need ?? 0)) continue;
        const wanted = wish.includes(kind);
        if (spec.split && (ends.length + 1 > goals + 1 || (closing && !wanted))) continue;
        if (spec.marbles && (stock.MarbleSilver ?? 0) < 1) continue;
        for (const w of spec.ways) {
          const level = lv - w.inOff;
          if (level < 0 || used + level > units || !clearOver(q.cell, level, spec.tall ?? 4)) continue;
          if (w.sharp && e > 6) continue;
          const rot = mod(w.from - back);
          const out = mod(w.to - rot);
          // Der Ausgang braucht Platz.
          const next = [q.cell[0] + SIDE[out][0], q.cell[1] + SIDE[out][1]];
          let score = fit + (w.sharp ? -0.5 : 0);
          if (!floor.has(key(next))) score -= 7;
          else if (at.has(key(next))) score -= 2;
          const next2 = [next[0] + SIDE[out][0], next[1] + SIDE[out][1]];
          if (!floor.has(key(next2))) score -= 1.5;
          if (spec.star) score += spec.star + 1;
          if (spec.lift) score += lv < 4 ? 3 : -6;
          if (wanted) score += 14;
          if (spec.merge) score += 0.6;
          if (spec.split) score += 2;
          if (closing && !wanted) score -= 4;
          offer(score, { q, lv, e, kind, level, rot, way: w, out, spec });
        }
      }
    }
    if (!best) {
      if (back3()) continue;
      return null;
    }
    keep();
    const { q } = best;
    ends.splice(pickI, 1);
    let to;
    if (best.ti !== undefined) to = best.ti;
    else if (best.goal) to = addTile(best.goal, q.cell, best.lv, best.rot, ENDS[best.goal].parts);
    else to = addTile(best.kind, q.cell, best.level, best.rot, best.spec.parts);
    if (q.rail) {
      stock[q.rail.part]--;
      rails.push({ length: q.rail.length, a: [from.cell, end.side, end.lv], b: [q.cell, back, best.lv] });
      for (const [k, h] of q.mid) over.set(k, [...(over.get(k) ?? []), h]);
    }
    edge.set(end.tile + ':' + end.side, { to, side: back });
    tiles[end.tile].busy.add(end.side);
    tiles[to].busy.add(back);
    if (best.way && !best.done) {
      const t = tiles[to], spec = SPEC[t.kind];
      const outsNow = spec.split ? [2, 4] : [best.way.to];
      for (const o of outsNow) {
        const w = spec.ways.find((x) => x.to === o && x.from === best.way.from) ?? best.way;
        const e = Math.min(MAX_E, best.e - w.cost + (spec.gain ?? 0));
        ends.push({ tile: to, side: mod(o - t.rot), lv: t.level + w.outOff, e: spec.calm ? 2 : spec.lift ? 3 : e, len: end.len + 1 });
      }
    }
  }
  if (wish.length) return null;
  // Höhensteine aufteilen: große zuerst, fehlende durch zwei kleine ersetzen.
  let large = 0, small = 0;
  for (const t of tiles) { large += t.level >> 1; small += t.level & 1; }
  const short = Math.max(0, large - (stock.Stacker ?? 0));
  if (small + 2 * short > (stock.StackerSmall ?? 0)) return null;
  return { tiles, rails, edge, plates, start, outs: order.map((o) => mod(o - tiles[start].rot)), stackers: { large: large - short, small: small + 2 * short } };
}

/** Lässt alle Kugeln rollen. null, wenn eine nicht ankommt. */
export function roll(layout) {
  const { tiles, edge, start, outs } = layout;
  const state = new Map(), spent = new Map();
  const runs = [];
  const rounds = tiles.some((t) => SPEC[t.kind]?.split) ? 2 : 1;
  for (let round = 0; round < rounds; round++) {
    for (const out of outs) {
      const steps = [{ tile: start, entered: null, left: out, time: round * 6 }];
      let tile = start, side = out, e = 2, lv = tiles[start].level, flat = 0;
      for (let n = 0; ; n++) {
        if (n > 300) return null;
        const go = edge.get(tile + ':' + side);
        if (!go) return null;
        const t = tiles[go.to];
        const time = steps[steps.length - 1].time + 0.5;
        if (ENDS[t.kind]) {
          if (e + (lv - t.level) < 0.3) return null;
          steps.push({ tile: go.to, entered: go.side, left: null, time });
          break;
        }
        const spec = SPEC[t.kind];
        let ways = spec.ways.filter((w) => mod(w.from - t.rot) === go.side);
        if (spec.split) {
          const s = state.get(go.to) ?? (t.kind === 'SwitchLeft' ? 1 : 0);
          ways = ways.filter((w) => w.to === (s ? 4 : 2));
          state.set(go.to, 1 - s);
        }
        const w = ways[0];
        if (!w) return null;
        const drop = lv - (t.level + w.inOff);
        if (drop < 0) return null;
        const cells = (Math.abs(t.cell[0] - tiles[tile].cell[0]) + Math.abs(t.cell[1] - tiles[tile].cell[1]) + Math.abs(t.cell[0] - tiles[tile].cell[0] + t.cell[1] - tiles[tile].cell[1])) / 2;
        e = Math.min(MAX_E, e + drop - (cells > 1 ? 0.25 * cells : 0));
        flat = drop ? 0 : flat + 1;
        if (e < 0.5 || flat > 6 || e < (spec.need ?? 0)) return null;
        if (spec.once) {
          const c = (spent.get(go.to) ?? 0) + 1;
          spent.set(go.to, c);
          if (c > 1) return null;
        }
        e = spec.calm ? 2 : spec.lift ? 3 : Math.min(MAX_E, e - w.cost + (spec.gain ?? 0));
        if (spec.gain > 0) flat = 0;
        lv = t.level + w.outOff;
        side = mod(w.to - t.rot);
        tile = go.to;
        steps.push({ tile, entered: go.side, left: side, time });
      }
      runs.push({ start, run: { outcome: 'Finished', steps, stop: null, sequence: round } });
    }
  }
  return runs;
}

const centre = ([q, r]) => [1.5 * R * q, Math.sqrt(3) * R * (r + q / 2)];
function point(cell, side, lv) {
  const [x, z] = centre(cell), [dx, dz] = centre(SIDE[side]), l = Math.hypot(dx, dz);
  return [x + (dx / l) * EXIT, lv * UNIT + FLOOR, z + (dz / l) * EXIT];
}

const onPlate = (p, c) => SLOTS.some((s) => p[0] + s[0] === c[0] && p[1] + s[1] === c[1]);
const touch = (p, q) => SLOTS.some((s) => SIDE.some((d) => onPlate(q, [p[0] + s[0] + d[0], p[1] + s[1] + d[1]])));
const joined = (ps) => {
  const seen = new Set(ps.slice(0, 1));
  for (const p of seen) for (const q of ps) if (!seen.has(q) && touch(p, q)) seen.add(q);
  return seen.size === ps.length;
};
/** Nur die Platten, auf denen etwas steht oder die andere verbinden. */
function neededPlates(layout) {
  let ps = PLATES.slice(0, layout.plates);
  for (const p of [...ps].reverse()) {
    const rest = ps.filter((q) => q !== p);
    if (rest.length && !layout.tiles.some((t) => onPlate(p, t.cell)) && joined(rest)) ps = rest;
  }
  return ps;
}

export function toCourse(layout, marbles) {
  const plates = neededPlates(layout);
  const kinds = [...new Set(layout.tiles.map((t) => t.kind))];
  const endOf = ([cell, side, lv]) => ({ cell, side, point: point(cell, side, lv) });
  const scene = {
    version: 11,
    layers: plates.map((cell, i) => ({ id: i, kind: 'BaseLayerPiece', cell, lower: -1, upper: 0 })),
    tiles: layout.tiles.map((t) => ({
      kind: t.kind, cell: t.cell, level: t.level, stackers: t.level, rotation: t.rot, retainer: null,
      holder: Math.max(0, plates.findIndex((p) => onPlate(p, t.cell)))
    })),
    pillars: [], walls: [],
    rails: layout.rails.map((r) => ({ kind: 'Straight', length: r.length, ends: [endOf(r.a), endOf(r.b)] })),
    connectors: [], spans: [], ropes: [],
    exits: Object.fromEntries(kinds.map((k) => [k, data.kinds[k].exits])),
    grooves: Object.fromEntries(kinds.map((k) => [k, uniquePairs(SPEC[k]?.flow ?? [])]))
  };
  const parts = {};
  const add = (p, n = 1) => { if (n) parts[p] = (parts[p] ?? 0) + n; };
  for (const t of layout.tiles) for (const p of (SPEC[t.kind] ?? STARTS[t.kind] ?? ENDS[t.kind]).parts) add(p);
  for (const r of layout.rails) add(RAILS.find((x) => x.length === r.length).part);
  add('BaseLayer', plates.length);
  add('Stacker', layout.stackers.large);
  add('StackerSmall', layout.stackers.small);
  return { code: '', title: '', scene, marbles, parts };
}
function uniquePairs(flow) {
  const s = new Map();
  for (const [a, b] of flow) s.set(Math.min(a, b) + ',' + Math.max(a, b), [Math.min(a, b), Math.max(a, b)]);
  return [...s.values()];
}

/**
 * Sucht bis zu drei verschiedene Bahnen.
 * req: { stock, wishes: [kind], size: tiles, seed, ms }
 */
export function generate(req, clock = () => performance.now()) {
  const stock = Object.fromEntries(Object.entries(req.stock).map(([k, n]) => [k, Math.max(0, n | 0)]));
  const problems = [];
  if (!(stock.BaseLayer > 0)) problems.push('BaseLayer');
  if (!(stock.Starter > 0) && !(stock.DomeStarter > 0)) problems.push('Starter');
  if (!Object.values(ENDS).some((g) => can(stock, g.parts))) problems.push('GoalBasin');
  if (!(stock.Curve > 0) && !Object.entries(SPEC).some(([k, s]) => !s.star && k !== 'Curve' && can(stock, s.parts))) problems.push('Curve');
  if (problems.length) return { error: 'missing', parts: problems };
  const need = { ...stock };
  for (const w of req.wishes ?? []) {
    if (!SPEC[w] || !can(need, SPEC[w].parts)) return { error: 'wish', kind: w };
    take(need, SPEC[w].parts);
  }
  const ways = Object.entries(SPEC).reduce((n, [, s]) => n + (can(stock, s.parts) ? Math.min(...s.parts.map((p) => stock[p])) : 0), 0);
  const units = 2 * (stock.Stacker ?? 0) + (stock.StackerSmall ?? 0);
  const target = Math.max(6, Math.min(req.size, Math.round(ways * 0.9) + 2, Math.round(5 * Math.sqrt(units)) + 4));
  const rand = rng(req.seed);
  const t0 = clock();
  const found = [];
  let tries = 0;
  while (clock() - t0 < (req.ms ?? 4000) && tries < 60000) {
    tries++;
    const starts = target < 10 ? 1 : target < 20 ? 1 + Math.floor(rand() * 2) : 1 + Math.floor(rand() * 3);
    // Die Zielgröße schwankt, damit auch knappe Vorräte etwas ergeben.
    // Findet sich lange nichts, geht es mit kleineren Bahnen weiter.
    const late = !found.length && clock() - t0 > (req.ms ?? 4000) * 0.6;
    const aim = Math.max(6, Math.round(target * (late ? 0.3 : 0.55) + target * 0.5 * rand() + (!found.length && tries > 3000 ? rand() * 8 : 0)));
    const layout = attempt(stock, req.wishes ?? [], aim, rand, found.length || tries < 2000 ? starts : 1 + (tries % 3));
    if (!layout) continue;
    const marbles = roll(layout);
    if (!marbles) continue;
    const loose = ['MarbleRed', 'MarbleGreen', 'MarbleBlue', 'MarbleSilver', 'MarbleGold'].reduce((n, p) => n + (stock[p] ?? 0), 0);
    if (loose && layout.outs.length > loose) continue;
    const kinds = new Set(layout.tiles.map((t) => t.kind));
    const visited = new Set(marbles.flatMap((m) => m.run.steps.map((s) => s.tile)));
    if (visited.size < layout.tiles.length) continue;
    const longest = Math.max(...marbles.map((m) => m.run.steps.length));
    const score = Math.min(layout.tiles.length, req.size) + longest * 0.8 + kinds.size * 1.5 + layout.rails.length * 0.8 + layout.outs.length * 2
      + [...kinds].reduce((n, k) => n + (SPEC[k]?.star ?? 0) * 2, 0) + layout.tiles[layout.start].level * 0.3;
    found.push({ layout, marbles, score });
    if (found.length >= 120) break;
  }
  if (!found.length) return { error: 'none', tries };
  found.sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const f of found) {
    const sig = new Set(f.layout.tiles.map((t) => t.kind + key(t.cell)));
    if (chosen.every((c) => [...sig].filter((s) => c.sig.has(s)).length < sig.size * 0.5)) chosen.push({ ...f, sig });
    if (chosen.length === 3) break;
  }
  return { courses: chosen.map((c) => toCourse(c.layout, c.marbles)), tries, found: found.length, target };
}
