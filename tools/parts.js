// Eigene 3D-Zeichnungen der Teile, nach den echten Formen und Farben gebaut.
// Maße wie in den übrigen Modellen: y nach oben, Steine 0,72 hoch, Ecken bei x = ±2,46.
import * as THREE from 'three';

const { PI, round, sin, cos, hypot, min, max, abs, sqrt, atan2 } = Math;
const RAD = PI / 180;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const H = 0.72, FLOOR = 0.25;
/** Abstand des Sechseckrands in Richtung t. */
const hexAt = (r, t) => (r * cos(30 * RAD)) / cos((((t / RAD) % 60) + 60) % 60 * RAD - 30 * RAD);
const dirOf = (s) => [sin(60 * s * RAD), -cos(60 * s * RAD)];
const hexDist = (x, z) => hypot(x, z) / hexAt(1, atan2(z, x));

/** Fläche aus Zeilen von Punkten, auf Wunsch von beiden Seiten sichtbar. */
function sheet(rows, { both = false, mask = null, flip = false } = {}) {
  const w = rows[0].length, pos = rows.flat(2), idx = [];
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < w; j++) {
    if (mask && !mask(i, j)) continue;
    const a = i * w + j, b = a + 1, c = a + w, d = c + 1;
    if (both || !flip) idx.push(a, b, c, b, d, c);
    if (both || flip) idx.push(a, c, b, b, c, d);
  }
  let g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  if (!both) { g.computeVertexNormals(); return g; }
  // Beide Seiten brauchen eigene Normalen.
  g = g.toNonIndexed(); g.computeVertexNormals();
  return g;
}

/** Stein mit beliebiger Oberfläche h(x, z) zwischen Innen- und Außenrand. */
function relief(h, { outer = (t) => hexAt(2.46, t), inner = null, rings = 40, seg = 144, y0 = 0, edge = 0.06 } = {}) {
  const rows = [], at = (t, r) => [cos(t) * r, sin(t) * r];
  const line = (f) => Array.from({ length: seg + 1 }, (_, j) => f((j / seg) * 2 * PI));
  if (inner) rows.push(line((t) => { const [x, z] = at(t, inner(t)); return [x, y0, z]; }));
  for (let i = 0; i <= rings; i++) rows.push(line((t) => {
    const a = inner ? inner(t) : 0, b = outer(t) - edge, [x, z] = at(t, a + ((b - a) * i) / rings);
    return [x, h(x, z), z];
  }));
  const rim = (r, f) => rows.push(line((t) => { const [x, z] = at(t, outer(t) - r), [u, v] = at(t, outer(t)); return [x, f(h(u, v)), z]; }));
  rim(0, (y) => max(y0, y - edge)); rim(0, (y) => max(y0, y - edge)); rim(0, () => y0);
  const g = sheet(rows, { flip: false }).toNonIndexed();
  // Kanten bleiben hart, Rundungen weich.
  return crease(g, 38);
}
function crease(g, deg) {
  const p = g.getAttribute('position'), n = new Float32Array(p.count * 3), map = new Map(), limit = cos(deg * RAD);
  const fn = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    const f = new THREE.Vector3().crossVectors(b, c); fn.push(f);
    for (let k = 0; k < 3; k++) { const key = [0, 1, 2].map((q) => Math.round(p.array[(i + k) * 3 + q] * 2000)).join(); if (!map.has(key)) map.set(key, []); map.get(key).push(f); }
  }
  for (let i = 0; i < p.count; i++) {
    const f = fn[(i / 3) | 0], key = [0, 1, 2].map((q) => Math.round(p.array[i * 3 + q] * 2000)).join(), s = new THREE.Vector3(), l = f.length();
    for (const o of map.get(key)) if (l && o.length() && f.dot(o) / l / o.length() > limit) s.add(o);
    s.normalize().toArray(n, i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return g;
}
/** Rinne nach Seite s: Höhe ihres Bodens an (x, z), sonst top. */
function groove(x, z, sides, { top = H, from = 0, w = 0.5, floor = FLOOR } = {}) {
  let y = top;
  for (const s of sides) {
    const [dx, dz] = dirOf(s), along = x * dx + z * dz, off = abs(x * dz - z * dx);
    const d = along < from ? hypot(off, along - from) : off;
    if (d < w) y = min(y, floor + (top - floor) * (1 - sqrt(max(0, 1 - (d / w) ** 2))));
    // Die zwei kleinen Kerben, in denen die Schienen einrasten.
    if (along > 1.72 && abs(off - 0.36) < 0.1 && along > from) y = min(y, floor + 0.02);
  }
  return y;
}
const extrude = (shape, depth, y = 0, bevel = 0.05) => new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 24 }).rotateX(PI / 2).translate(0, y + depth - bevel, 0);
const box = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r, h, x = 0, y = 0, z = 0, r2 = r) => new THREE.CylinderGeometry(r2, r, h, 40).translate(x, y + h / 2, z);
const ball = (x, y, z, r = 0.42) => new THREE.SphereGeometry(r, 32, 20).translate(x, y, z);
const poly = (pts) => new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z)));
const hexPath = (r) => poly(Array.from({ length: 6 }, (_, i) => [r * cos(i * 60 * RAD), r * sin(i * 60 * RAD)]));
const hexRing = (r, hole, h, y = 0) => { const s = hexPath(r); s.holes.push(hexPath(hole)); return extrude(s, h, y); };
const whole = (...list) => list.map(([role, geometry]) => ({ role, geometry }));

/** Halbes Rohr entlang eines Wegs, mit Sichtschlitzen. */
function halfPipe(path, { r = 0.72, slots = [], base = 0.3, n = 72 } = {}) {
  const shell = (rr, flip) => {
    const rows = [];
    for (let i = 0; i <= n; i++) {
      const [x, z] = path(i / n), [x2, z2] = path(min(1, i / n + 0.004)), [x1, z1] = path(max(0, i / n - 0.004));
      const l = hypot(x2 - x1, z2 - z1), nx = -(z2 - z1) / l, nz = (x2 - x1) / l;
      rows.push(Array.from({ length: 33 }, (_, j) => { const a = (j / 32) * PI; return [x + nx * cos(a) * rr, base + sin(a) * rr * 1.12, z + nz * cos(a) * rr]; }));
    }
    const open = (i, j) => slots.some((s) => { const a = abs(j + 0.5 - 16) / 11; return a < 1 && abs((i + 0.5) / n - s) < 0.045 * sqrt(1 - a * a); });
    return sheet(rows, { flip, both: true, mask: (i, j) => !open(i, j) });
  };
  return [shell(r, false), shell(r - 0.1, true)];
}
/** Gebogene Rutsche um die Mitte, von Winkel a0 bis a1, mit Anstieg. */
function slide(a0, a1, r0, r1, y0, y1, dip = 0.35) {
  const rows = (d) => Array.from({ length: 41 }, (_, i) => Array.from({ length: 21 }, (_, j) => {
    const t = i / 40, v = j / 20, a = (a0 + (a1 - a0) * t) * RAD, r = r0 + (r1 - r0) * v;
    return [cos(a) * r, y0 + (y1 - y0) * t + dip * (4 * (v - 0.5) ** 2) - d, sin(a) * r];
  }));
  const top = rows(0), low = rows(0.12), rim = (k) => [top.map((r) => r[k]), low.map((r) => r[k])];
  return [sheet(top, { both: true }), sheet(low, { both: true }), sheet(rim(0), { both: true }), sheet(rim(20), { both: true }), sheet([top[0], low[0]], { both: true }), sheet([top[40], low[40]], { both: true })];
}
const all = (role, list) => list.map((g) => [role, g]);
const clearTube = (r, h, x, y, z) => [
  ['clear', new THREE.CylinderGeometry(r, r, h, 40, 1, true).translate(x, y + h / 2, z)],
  ['clear', new THREE.TorusGeometry(r, 0.06, 10, 40).rotateX(PI / 2).translate(x, y, z)],
  ['clear', new THREE.TorusGeometry(r, 0.06, 10, 40).rotateX(PI / 2).translate(x, y + h, z)]
];

/** Sechseckige Mulde der Basissteine, darin sitzen die Einsätze. */
const basic = (sides, hole) => relief((x, z) => min(groove(x, z, sides, { from: 1.3 }), hexDist(x, z) < 1.6 ? 0.14 : H), { inner: hole ? (t) => hexAt(1.15, t) : null });
const insertGoal = (y = 0, r = 2.3, h = 0.5) => relief((x, z) => y + h - 0.13 * (1 - smooth(r * 0.78, r * 0.84, hexDist(x, z))), { outer: (t) => hexAt(r, t), y0: y });

/** Die flache grüne Startscheibe: drei Mulden für Kugeln, kleine Delle in der Mitte. */
const cage = () => relief((x, z) => {
  let y = 1.34 - 0.2 * (1 - smooth(0, 0.62, hypot(x, z)));
  for (const s of [0, 2, 4]) { const [dx, dz] = dirOf(s), d = hypot(x - dx * 1.2, z - dz * 1.2); y = min(y, 0.5 + 0.84 * smooth(0.34, 0.62, d)); }
  return y;
}, { outer: (t) => hexAt(1.78, t), y0: 0.4, rings: 30, seg: 108 });

function goalRail(z0 = -2.35) {
  const s = new THREE.Shape();
  // Zwei Zinken, Steg mit Fenstern, runde Schale am Ende.
  s.moveTo(-0.62, z0); s.lineTo(-0.34, z0); s.lineTo(-0.34, z0 + 0.75); s.lineTo(0.34, z0 + 0.75); s.lineTo(0.34, z0); s.lineTo(0.62, z0);
  s.lineTo(0.66, z0 + 0.5); s.lineTo(0.62, 1.2); s.lineTo(0.55, 1.3); s.lineTo(-0.55, 1.3); s.lineTo(-0.62, 1.2); s.lineTo(-0.66, z0 + 0.5); s.closePath();
  for (const z of [-1.25, -0.35, 0.55]) s.holes.push(poly([[-0.33, z], [0.33, z], [0.33, z + 0.52], [-0.33, z + 0.52]]));
  const dish = relief((x, z) => 0.12 + 0.4 * smooth(0.45, 0.84, hypot(x, z)) * (z < -0.5 && abs(x) < 0.5 ? 0.25 : 1), { outer: () => 0.92, seg: 72, rings: 24 }).translate(0, 0, 1.55);
  const wall = (x) => box(x, 0.3, -0.35, 0.12, 0.34, 2.9), hook = (x) => box(x, 0.36, z0 + 0.42, 0.26, 0.44, 0.34);
  return whole(['accent', extrude(s, 0.2, 0.06)], ['accent', dish], ['accent', wall(-0.58)], ['accent', wall(0.58)], ['accent', hook(-0.5)], ['accent', hook(0.5)]);
}
const pipePlate = (r = 1.7) => extrude(hexPath(r), 0.32);
const bend = (a, b) => (t) => { const [ax, az] = dirOf(a), [bx, bz] = dirOf(b), u = 1 - t; return [2.15 * (u * u * ax + t * t * bx), 2.15 * (u * u * az + t * t * bz)]; };
const arch = () => {
  const curve = new THREE.CatmullRomCurve3([[-2.0, 0.5], [-1.75, 1.15], [-1.05, 1.95], [0, 2.3], [1.05, 1.95], [1.75, 1.15], [2.0, 0.5]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  return new THREE.TubeGeometry(curve, 60, 0.34, 20).scale(1, 1, 1.15);
};
const archFill = () => {
  const s = new THREE.Shape(); s.moveTo(-1.7, 0); s.quadraticCurveTo(-1.3, 2.05, 0, 2.15); s.quadraticCurveTo(1.3, 2.05, 1.7, 0);
  s.lineTo(0.45, 0); s.lineTo(0.45, 0.5); s.absarc(0, 0.5, 0.45, 0, PI, false); s.lineTo(-0.45, 0); s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false, curveSegments: 24 }).translate(0, 0.3, -0.45);
};
/** Ein Feld einer Platte mit Loch in der Mitte. */
const plateCell = ([q, r], R = 2.5) => hexRing(R * 0.985, R * 0.5, 0.36).translate(1.5 * R * q, 0, R * sqrt(3) * (r + q / 2));

/* Platten: Kästchen mit Loch, an den Rändern abgeschnitten wie beim Original. */
const ROW = 2.5 * sqrt(3);
/** Schneidet ein Vieleck an der Geraden nx·x + nz·z = d ab, übrig bleibt die kleinere Seite. */
function clip(poly, [nx, nz, d]) {
  const out = [], f = (p) => nx * p[0] + nz * p[2] - d;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], fa = f(a), fb = f(b);
    if (fa <= 1e-9) out.push(a);
    if ((fa < -1e-9 && fb > 1e-9) || (fa > 1e-9 && fb < -1e-9)) { const t = fa / (fa - fb); out.push(a.map((v, k) => v + (b[k] - v) * t)); }
  });
  return out.length > 2 ? out : [];
}
/**
 * cells: { q, v, green, cuts } mit v = Zeile (halbe Zeilen in ungeraden Spalten),
 * cuts = Schnittgeraden, notches = ausgesparte Rechtecke [x0, x1, z0, z1], tabs = Laschen.
 */
function plateShape(cells, { notches = [], tabs = [] } = {}) {
  const tris = { body: [], blue: [] };
  const facing = (list, poly, [x, y, z]) => {
    for (let i = 1; i + 1 < poly.length; i++) {
      const [a, b, c] = [poly[0], poly[i], poly[i + 1]], u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
      const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      list.push(...(n[0] * x + n[1] * y + n[2] * z >= 0 ? [a, b, c] : [a, c, b]));
    }
  };
  for (const { q, v, green, cuts = [] } of cells) {
    const list = tris[green ? 'blue' : 'body'], X = 3.75 * q, Z = ROW * v;
    // Rille am Rand, schmaler Steg, Schräge nach innen, Loch.
    const ring = [[2.5, 0.29], [2.43, 0.36], [2.3, 0.36], [1.3, 0.24], [1.3, 0]];
    const at = ([r, y], k) => [X + r * cos(k * 60 * RAD), y, Z + r * sin(k * 60 * RAD)];
    for (let k = 0; k < 6; k++) for (let i = 0; i + 1 < ring.length; i++) {
      let parts = [[at(ring[i], k), at(ring[i], k + 1), at(ring[i + 1], k + 1), at(ring[i + 1], k)]];
      for (const c of cuts) parts = parts.map((x) => clip(x, c)).filter((x) => x.length);
      for (const [x0, x1, z0, z1] of notches) {
        const sides = [[-1, 0, -x0], [1, 0, x1], [0, -1, -z0], [0, 1, z1]];
        parts = parts.flatMap((x) => {
          const rest = [];
          for (const [a, b, d] of sides) { const o = clip(x, [-a, -b, -d]); if (o.length) rest.push(o); x = clip(x, [a, b, d]); if (!x.length) break; }
          return rest;
        });
      }
      const inward = i === 3 ? [-cos((k + 0.5) * 60 * RAD), 0, -sin((k + 0.5) * 60 * RAD)] : [0, 1, 0];
      for (const part of parts) {
        facing(list, part, inward);
        if (i === 3) continue;
        // Wo geschnitten wurde, kommt eine Wand hin.
        part.forEach((a, n) => {
          const b = part[(n + 1) % part.length], m = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
          const wall = (nx, nz) => facing(list, [a, b, [b[0], 0, b[2]], [a[0], 0, a[2]]], [nx, 0, nz]);
          const on = ([x, z, d]) => abs(x * a[0] + z * a[2] - d) < 1e-6 && abs(x * b[0] + z * b[2] - d) < 1e-6;
          for (const c of cuts) if (on(c)) wall(c[0], c[1]);
          for (const [x0, x1, z0, z1] of notches) if (m[0] > x0 - 1e-4 && m[0] < x1 + 1e-4 && m[1] > z0 - 1e-4 && m[1] < z1 + 1e-4)
            for (const c of [[1, 0, x0], [-1, 0, -x1], [0, 1, z0], [0, -1, -z1]]) if (on(c)) wall(c[0], c[1]);
          if (!i && !n) {
            // Außenkante des Kästchens, im Inneren der Platte unsichtbar.
            const e = [cos((k + 0.5) * 60 * RAD), sin((k + 0.5) * 60 * RAD)];
            if (on([e[0], e[1], e[0] * X + e[1] * Z + 2.5 * cos(30 * RAD)])) wall(...e);
          }
        });
      }
    }
  }
  const made = Object.entries(tris).filter(([, l]) => l.length).map(([role, l]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(l.flat(), 3));
    return [role, crease(g, 20)];
  });
  return whole(...made, ...tabs.map(([x, z, turn]) => ['body', new THREE.BoxGeometry(1.5, 0.12, 0.84).rotateY(turn * RAD).translate(x, 0.06, z)]));
}
/** Große Grundplatte: Rechteck aus 27 ganzen Kästchen, oben und unten je drei halbe. */
function basePlate() {
  const gap = 0.02, x0 = -1.875 + gap, x1 = 5 * 3.75 + 1.875 - gap, z0 = -4.5 * ROW + gap, z1 = 0.5 * ROW - gap;
  const cuts = [[-1, 0, -x0], [1, 0, x1], [0, -1, -z0], [0, 1, z1]], cells = [];
  for (let q = -1; q <= 6; q++) {
    const odd = abs(q) % 2 === 1;
    for (let v = odd ? 0.5 : 0; v >= (odd ? -4.5 : -4); v--) cells.push({ q, v, cuts, green: v === (odd ? -1.5 : -4) });
  }
  return plateShape(cells, {
    notches: [...[0, 2, 4].map((q) => [3.75 * q - 0.8, 3.75 * q + 0.8, z1 - 0.42, z1 + 1]), ...[-1, -3].map((v) => [x1 - 0.42, x1 + 1, ROW * v - 0.8, ROW * v + 0.8])],
    tabs: [...[0, 2, 4].map((q) => [3.75 * q, z0, 0]), ...[-1, -3].map((v) => [x0, ROW * v, 90])]
    // Mitte der Platte auf den Nullpunkt, sonst ist sie zu breit für das Dateiformat.
  }).map((p) => ({ ...p, geometry: p.geometry.translate(-2.5 * 3.75, 0, 2 * ROW) }));
}
/** Kleine runde Platte: sieben ganze Kästchen, sechs halbe außen herum. */
function miniPlate() {
  const cells = [{ q: 0, v: 0, green: true }];
  for (let k = 0; k < 6; k++) {
    const [x, z] = dirOf(k), a = k * 60 * RAD;
    cells.push({ q: round(x * ROW / 3.75), v: z });
    cells.push({ q: 2 * cos(a), v: (7.5 * sin(a)) / ROW, green: k === 1 || k === 4, cuts: [[cos(a), sin(a), 7.5]] });
  }
  return plateShape(cells, { tabs: [1, 3, 5].map((k) => { const [x, z] = dirOf(k); return [x * 1.5 * ROW, z * 1.5 * ROW, -60 * k]; }) });
}
/** Halbe kleine Platte: drei ganze Kästchen und angeschnittene Nachbarn. */
function halfMiniPlate() {
  const cut = (q, v, x, z, more = 0) => [x, z, x * 3.75 * q + z * ROW * v + more];
  // Kleine Ecke außen an einem Kästchen, in Richtung Seite k.
  const tip = (q, v, k) => {
    const [dx, dz] = dirOf(k), px = 3.75 * q + dx * ROW / 2, pz = ROW * v + dz * ROW / 2;
    const side = (s) => { const nx = dx * 0.5 - s * dz * 0.866, nz = dz * 0.5 + s * dx * 0.866; return [nx, nz, nx * (px - s * dz * 1.25) + nz * (pz + s * dx * 1.25)]; };
    return { q: q + dx * ROW / 3.75, v: v + dz, cuts: [[dx, dz, dx * px + dz * pz + 1], side(1), side(-1)] };
  };
  return plateShape([
    { q: 0, v: 0, green: true }, { q: 0, v: 1 }, { q: 1, v: 1.5, green: true },
    { q: -1, v: 0.5, cuts: [cut(-1, 0.5, -1, 0)] }, { q: 1, v: 0.5, cuts: [cut(1, 0.5, 0.866, -0.5)] }, { q: 0, v: 2, cuts: [cut(0, 2, -0.5, 0.866)] },
    tip(0, 0, 0), tip(1, 1.5, 2)
  ], { tabs: [[dirOf(1)[0] * ROW / 2, dirOf(1)[1] * ROW / 2, -60], [dirOf(5)[0] * ROW / 2, dirOf(5)[1] * ROW / 2, 60], [3.75 + dirOf(1)[0] * ROW / 2, ROW * 1.5 + dirOf(1)[1] * ROW / 2, -60], [3.75, ROW * 2, 0]] });
}
const disc = (q, r, n) => (abs(q) + abs(r) + abs(q + r)) / 2 <= n;
const hexField = (n) => { const o = []; for (let q = -n; q <= n; q++) for (let r = -n; r <= n; r++) if (disc(q, r, n)) o.push([q, r]); return o; };
const stone = (h, r = 2.4) => relief((x, z) => h - (hexDist(x, z) < r * 0.62 ? h * 0.42 : h * 0.42 * 0) , { outer: (t) => hexAt(r, t), edge: 0.08 });

const switchBlade = () => {
  const s = new THREE.Shape();
  s.moveTo(-2.0, 0.1); s.bezierCurveTo(-1.6, -1.2, -0.9, -2.0, 0.1, -2.0); s.lineTo(1.15, -2.0); s.quadraticCurveTo(1.45, -1.9, 1.3, -1.6);
  s.bezierCurveTo(0.7, -0.6, 1.2, 0.6, 2.0, 1.95); s.quadraticCurveTo(2.0, 2.25, 1.7, 2.1); s.bezierCurveTo(0.9, 0.9, -0.4, 0.1, -1.9, 0.35); s.quadraticCurveTo(-2.1, 0.3, -2.0, 0.1);
  return extrude(s, 0.5);
};
const capsule = (r, len, x, y, z) => new THREE.CapsuleGeometry(r, len, 10, 24).translate(x, y, z);

/** Silberne Schiene: zwei Stäbe, Querstege, an beiden Enden die Rasthaken. */
function rail(len, { bars = [], y = () => 0, ring = false, narrow = false }) {
  const side = (t) => (narrow ? 0.07 + 0.33 * smooth(0.1, 0.02, min(t, 1 - t)) : 0.4 + (ring ? 0.4 * sqrt(max(0, 1 - ((t - 0.5) / 0.055) ** 2)) : 0));
  const rod = (k) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 81 }, (_, i) => new THREE.Vector3(k * side(i / 80), 0.12 + y(i / 80), (i / 80 - 0.5) * len))), 160, 0.09, 10);
  const at = (t) => [0.12 + y(t), (t - 0.5) * len];
  const list = [rod(-1), rod(1)];
  for (const t of bars) { const [h, z] = at(t); list.push(box(0, h - 0.05, z, 2 * side(t), 0.08, 0.3)); }
  for (const t of [0.03, 0.97]) {
    const [h, z] = at(t), out = t < 0.5 ? -1 : 1;
    list.push(box(0, h - 0.04, z - out * 0.25, 0.84, 0.1, 0.5));
    for (const k of [-1, 1]) { list.push(box(k * 0.48, h + 0.16, z - out * 0.2, 0.1, 0.42, 0.55)); list.push(ball(k * 0.42, h, z + out * 0.3, 0.16)); }
  }
  return whole(...all('body', list));
}
/** Durchsichtige Wand: Pfosten mit Lochreihen, dazwischen sechseckige Fenster. */
function wallPart(n) {
  const w = 2.6, h = 6, s = poly([[-0.35, 0], [w * n + 0.35, 0], [w * n + 0.35, h], [-0.35, h]]), posts = [];
  for (let i = 0; i < n; i++) for (const y of [1.6, 4.4]) {
    s.holes.push(new THREE.Path(Array.from({ length: 6 }, (_, k) => new THREE.Vector2(w * (i + 0.5) + 0.85 * cos(k * 60 * RAD), y + 1.2 * sin(k * 60 * RAD)))));
  }
  for (let i = 0; i <= n; i++) {
    posts.push(['clear', box(w * i, h / 2, 0.15, 0.6, h + 0.5, 0.5)]);
    for (let k = 0; k < 11; k++) posts.push(['steel', new THREE.CylinderGeometry(0.09, 0.09, 0.54, 16).rotateX(PI / 2).translate(w * i, 0.5 + k * 0.5, 0.15)]);
  }
  const panel = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: false }).translate(0, 0, 0.04);
  return whole(['clear', panel], ...posts).map((p) => ({ ...p, geometry: p.geometry.translate((-w * n) / 2, 0, 0).rotateY(-35 * RAD) }));
}
/** Schwarze Säule mit Rillen und grünem Deckel. */
function tower(open) {
  const list = [];
  for (let i = 0; i < 8; i++) {
    const gap = open && i > 1 && i < 6;
    if (!gap) list.push(['body', extrude(hexPath(1.9), 0.56, i * 0.62, 0.06)]);
    else for (let k = 0; k < 6; k++) { const a = k * 60 * RAD; if (k !== 3 && k !== 4) list.push(['body', box(cos(a) * 1.5, i * 0.62 + 0.28, sin(a) * 1.5, 0.75, 0.62, 0.75)]); else list.push(['body', box(cos(a) * 1.62, i * 0.62 + 0.28, sin(a) * 1.62, 0.34, 0.62, 0.34)]); }
  }
  for (let i = 0; i < 7; i++) if (!(open && i > 0 && i < 6)) list.push(['body', extrude(hexPath(1.72), 0.12, i * 0.62 + 0.53, 0)]);
  list.push(['accent', hexRing(1.5, 0.02, 0.1, 4.9)], ['body', hexRing(1.92, 1.52, 0.2, 4.86)]);
  return whole(...list);
}
const skyRing = (h) => { const s = hexPath(2.4); const p = new THREE.Path(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * 2 * PI, r = 0.95 + 0.55 * max(0, cos(3 * (a - 30 * RAD))) ** 2; i ? p.lineTo(cos(a) * r, sin(a) * r) : p.moveTo(cos(a) * r, sin(a) * r); } s.holes.push(p); return extrude(s, h, 0, 0.06); };
const knobs = (r, h) => Array.from({ length: 6 }, (_, i) => cyl(r, h, 2.0 * cos(i * 60 * RAD), 0, 2.0 * sin(i * 60 * RAD), r * 0.75));
const skyTile = () => relief((x, z) => groove(x, z, [0, 1, 2, 3, 4, 5], { from: 1.2 }));
/** Grüne Halbschale, außen mit Kerben, an den Enden kleine Haken. */
function notched(path, { at, outer, n = 220, m = 64 }) {
  const shell = (r) => {
    const rows = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n, [x, z] = path(t), [x2, z2] = path(min(1, t + 0.004)), [x1, z1] = path(max(0, t - 0.004)), l = hypot(x2 - x1, z2 - z1), nx = -(z2 - z1) / l, nz = (x2 - x1) / l;
      return Array.from({ length: m + 1 }, (_, j) => { const a = (j / m) * PI; return [x + nx * cos(a) * r, 0.2 + sin(a) * r, z + nz * cos(a) * r]; });
    });
    const open = (i, j) => { const t = (i + 0.5) / n, v = (j + 0.5) / m, side = outer(t) ? v : 1 - v; return at.some((c) => abs(t - c) < 0.028 * clamp((0.36 - side) / 0.3)); };
    return sheet(rows, { both: true, mask: (i, j) => !open(i, j) });
  };
  const hook = (t, d) => { const [x, z] = path(t), [u, v] = path(t + d), l = hypot(x - u, z - v), ex = (x - u) / l, ez = (z - v) / l, k = outer(t) ? 1 : -1, sx = -ez * k * (d > 0 ? 1 : -1), sz = ex * k * (d > 0 ? 1 : -1); return [new THREE.BoxGeometry(0.7, 0.16, 0.2).rotateY(atan2(-ez, ex)).translate(x + ex * 0.25 + sx * 0.6, 0.24, z + ez * 0.25 + sz * 0.6), new THREE.BoxGeometry(0.16, 0.2, 0.34).rotateY(atan2(-ez, ex)).translate(x + ex * 0.55 + sx * 0.6, 0.24, z + ez * 0.55 + sz * 0.6)]; };
  return [shell(0.74), shell(0.66), ...hook(0, 0.01), ...hook(1, -0.01)];
}

/** Teile, die es so als 3D-Modell in der App gibt (Name = Modelldatei). */
export const MODELS = {
  BasePlate: () => basePlate(),
  Starter: () => whole(['body', relief((x, z) => groove(x, z, [0, 2, 4]))], ['accent', cage()]),
  StarterKnob: () => whole(['accent', relief((x, z) => 0.12 - 0.06 * (1 - smooth(0.05, 0.22, hypot(x, z))), { outer: () => 0.34, seg: 36, rings: 8, edge: 0.03 })]),
  GoalBasin: () => whole(['body', basic([0, 2, 4], false)], ['accent', insertGoal(0.12, 1.56, 0.3)]),
  GoalRail: () => goalRail(),
  Cannon: () => whole(['body', relief((x, z) => groove(x, z, [0, 3]))], ['pale', arch()], ['accent', archFill()], ['steel', ball(0, 0.69, 0.85)], ['steel', ball(0, 0.69, 1.68)]),
  BasicOpen: () => whole(['body', basic([0, 2, 4], true)]),
  BasicClosed: () => whole(['body', basic([0, 2, 4], false)]),
  BasicStraight: () => whole(['body', basic([0, 3], true)]),
  RibbonCurve: () => whole(['body', relief((x, z) => {
    const d = hypot(x - 0.25, z + 0.55), ring = d < 1.55 ? FLOOR + 0.5 * min(1, ((d - 0.95) / 0.6) ** 2) : H, mid = d < 0.45 ? 0.5 : ring;
    return min(mid, groove(x, z, [2, 3], { from: 0.6 }));
  }, { rings: 56 })]),
  Volcano: () => whole(
    ['body', relief((x, z) => groove(x, z, [0, 1, 3, 5]))],
    ['accent', relief((x, z) => { const d = hypot(x, z); let y = 1.5 - 0.55 * (1 - smooth(0.75, 1.0, d)); if (z > 0.7 && abs(x) < 0.5) y = 0.95 + 0.3 * abs(x); return y; }, { outer: (t) => hexAt(1.75, t), y0: 0.45 })],
    ['green', ball(0, 1.45, -0.5, 0.46)], ['red', ball(-0.45, 1.45, 0.28, 0.46)], ['blue', ball(0.45, 1.45, 0.28, 0.46)]
  ),
  Spinner: () => whole(
    ['body', relief((x, z) => groove(x, z, [0, 1, 2, 3, 4, 5]))],
    ['accent', relief((x, z) => 1.15 + 0.12 * (1 - hypot(x, z) / 1.7), { outer: (t) => 1.72 - 0.34 * max(0, cos(6 * (t - 30 * RAD))) ** 4, y0: 0.7 })],
    ['accent', capsule(0.34, 1.0, 0, 1.75, 0)]
  )
};

/** Einsätze und Teile, die nur als Bild in der Teileliste vorkommen. */
export const PICTURES = {
  GoalBasin: () => whole(['accent', insertGoal()]),
  Catch: () => whole(['accent', relief((x, z) => {
    const e = hexDist(x, z) / 2.3, tilt = (x * 0.8 + z * 0.6) / 2.3;
    return 0.62 + 0.28 * smooth(0.74, 0.95, e) * smooth(0.55, -0.1, tilt) - 0.2 * (1 - smooth(0.3, 0.9, e)) - 0.14 * smooth(0, 1, tilt) + 0.1 * sin((x - z) * 1.3);
  }, { outer: (t) => hexAt(2.3, t), edge: 0.1 })]),
  Drop: () => {
    const [dx, dz] = dirOf(0), tilt = new THREE.Vector3(dx, 0.75, dz).normalize();
    const hole = new THREE.CircleGeometry(0.56, 48).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tilt)).translate(dx * 0.36, 0.62, dz * 0.36);
    return whole(['accent', relief((x, z) => {
      // Breite Rinne vom Rand bis unter die halbe Kuppel.
      const al = x * dx + z * dz, off = abs(x * dz - z * dx), d = hypot(x + dx * 0.05, z + dz * 0.05);
      const top = 0.5 + (d < 1.15 ? 0.95 * sqrt(1 - (d / 1.15) ** 2) : 0);
      const low = 0.12 + 0.3 * smooth(0.5, 1.9, al);
      return top + (low - top) * smooth(0.86, 0.5, off) * smooth(-0.1, 0.62, al);
    }, { outer: (t) => hexAt(2.3, t), rings: 90, seg: 288 })], ['post', hole]);
  },
  Splash: () => whole(['accent', relief((x, z) => {
    let d = 9; for (const s of [0, 2, 4]) { const [dx, dz] = dirOf(s), al = x * dx + z * dz; d = min(d, al > 0 ? abs(x * dz - z * dx) : hypot(x, z)); }
    return 0.25 + 1.35 * smooth(0.25, 1.5, d);
  }, { outer: (t) => hexAt(2.3, t), edge: 0.1, rings: 50 })]),
  SwitchInsert: () => whole(['accent', switchBlade()]),
  GoalRail: () => goalRail(),
  StraightTunnel: () => whole(['accent', pipePlate()], ...all('accent', halfPipe((t) => [0, -2.2 + 4.4 * t], { slots: [0.22, 0.5, 0.78] }))),
  CurveTunnel: () => whole(['accent', pipePlate()], ...all('accent', halfPipe(bend(0, 4), { slots: [0.22, 0.5, 0.78] }))),
  SwitchTunnel: () => whole(['accent', pipePlate()], ...[1, 3, 5].flatMap((s) => { const [dx, dz] = dirOf(s); return all('accent', halfPipe((t) => [dx * 2.1 * t, dz * 2.1 * t], { slots: [0.66] })); }), ['accent', new THREE.SphereGeometry(0.8, 40, 20, 0, 2 * PI, 0, PI / 2).scale(1, 1.05, 1).translate(0, 0.3, 0)]),
  SpiralBase: () => whole(['body', relief((x, z) => groove(x, z, [5], { from: 1.25 }))], ['accent', hexRing(0.62, 0.34, 0.95, 0.6)], ...all('accent', slide(215, 300, 0.5, 1.8, 0.66, 1.25, 0.3))),
  SpiralCurve: () => whole(['accent', hexRing(0.9, 0.48, 0.7)], ...all('accent', slide(-5, 100, 0.75, 2.6, 0.4, 1.3, 0.5))),
  SpiralEntrance: () => whole(['accent', hexRing(0.9, 0.48, 0.7)], ...all('accent', slide(-10, 60, 0.75, 2.5, 0.5, 1.1, 0.5)), ...all('accent', slide(60, 100, 0.75, 3.0, 1.1, 1.2, 0.5))),
  LiftEntrance: () => whole(['body', relief((x, z) => groove(x, z, [5], { from: 0.2 }))], ['green', cyl(0.48, 0.5, 1.15, 0.7, 0.5)], ['green', cyl(0.3, 0.5, 0, 0.7, -0.1)], ...clearTube(0.72, 1.5, 0, 0.72, -0.1)),
  LiftExit: () => whole(...clearTube(0.8, 1.6, 0, 0, 0), ['clear', box(1.35, 1.35, 0, 1.9, 0.12, 1.0)], ['clear', box(1.35, 1.6, -0.48, 1.9, 0.5, 0.1)], ['clear', box(1.35, 1.6, 0.48, 1.9, 0.5, 0.1)]),
  LiftHeightTube: () => whole(...clearTube(0.8, 3.2, 0, 0, 0)),
  MiniBaseLayer: () => miniPlate(),
  HalfMiniBaseLayer: () => halfMiniPlate(),
  // Kleiner, damit sie ganz ins Bild passt.
  BaseLayer: () => basePlate().map((p) => ({ ...p, geometry: p.geometry.scale(0.4, 0.4, 0.4) })),
  MicroBaseLayer: () => whole(['body', hexRing(2.2, 1.45, 0.36)], ['accent', hexRing(1.5, 1.22, 0.44)], ...[1, 3, 5].map((s) => { const [dx, dz] = dirOf(s); return ['body', new THREE.BoxGeometry(1.5, 0.36, 0.7).rotateY((-60 * s) * RAD).translate(dx * 2.05, 0.18, dz * 2.05)]; })),
  LargeClearLayer: () => whole(...hexField(2).map((c) => ['clear', plateCell(c)])),
  SmallClearLayer: () => whole(...hexField(1).map((c) => ['clear', plateCell(c)])),
  Stacker: () => whole(['body', stone(0.8)]),
  StackerSmall: () => whole(['body', stone(0.42)]),
  LightStacker: () => whole(['body', stone(0.8)]),
  LightStackerSmall: () => whole(['body', stone(0.42)]),
  StackerAngled: () => whole(['body', relief((x, z) => 0.62 + x * 0.14 - (hexDist(x, z) < 1.5 ? 0.24 : 0), { outer: (t) => hexAt(2.4, t), edge: 0.08 })]),
  Catcher: () => {
    // Graue Röhre, vorn bis zur Mitte U-förmig geschlitzt: zwei runde Zinken.
    const tube = (r) => {
      const rows = Array.from({ length: 161 }, (_, i) => Array.from({ length: 145 }, (_, j) => { const a = (j / 144) * 2 * PI; return [cos(a) * r, 1.2 + sin(a) * r, -2 + (i / 160) * 4]; }));
      const gone = (i, j) => {
        const a = ((j + 0.5) / 144) * 2 * PI, z = -2 + ((i + 0.5) / 160) * 4, x = cos(a) * r, y = sin(a) * r;
        return (z > -0.2 ? abs(x) < 0.72 : hypot(x, z + 0.2) < 0.72) || z > 2 - 0.9 * (1 - sqrt(max(0, 1 - (y / 0.92) ** 2)));
      };
      return sheet(rows, { both: true, mask: (i, j) => !gone(i, j) });
    };
    return whole(['body', tube(1.15)], ['post', tube(1.03)]).map((p) => ({ ...p, geometry: p.geometry.rotateY(150 * RAD) }));
  },
  Balcony: () => whole(['clear', hexRing(1.9, 1.45, 0.36)], ['clear', hexRing(1.55, 1.2, 0.14)], ['clear', box(-2.35, 0.18, 0, 1.3, 0.36, 0.75)], ['accent', box(-2.4, 0.22, 0, 0.95, 0.38, 0.45)]),
  DoubleBalcony: () => whole(...[-1.75, 1.75].flatMap((x) => [['clear', hexRing(1.5, 1.1, 0.36).translate(x, 0, 0)], ['clear', hexRing(1.2, 0.95, 0.14).translate(x, 0, 0)]]), ['clear', box(0, 0.18, 0, 0.8, 0.36, 0.5)]),
  WallSmall: () => wallPart(1),
  WallMedium: () => wallPart(2),
  WallLarge: () => wallPart(3),
  StackerTowerClosed: () => tower(false),
  StackerTowerOpened: () => tower(true),
  LightBase: () => whole(['body', relief((x, z) => { const d = hexDist(x, z); return 1.1 - (d < 1.15 ? 0.1 : 0) - (d < 0.45 ? 0.15 : 0); }, { outer: (t) => hexAt(2.4, t), edge: 0.1 })], ['accent', hexRing(0.3, 0.12, 0.1, 0.88)]),
  /** Die sechs Noppen an den Ecken der SkyTrax-Steine. */
  KstNoppen: () => whole(...knobs(0.42, 1.05).map((g) => ['body', g])),
  KstHs5: () => whole(['body', skyRing(0.4)]),
  KstHs20: () => whole(['body', skyRing(0.8)], ...knobs(0.5, 1.5).map((g) => ['body', g])),
  KstStarter: () => whole(['body', skyTile()], ...knobs(0.3, 1.05).map((g) => ['body', g]), ['accent', relief((x, z) => {
    let y = 1.0; const a = (atan2(z, x) / RAD + 360) % 72, d = hypot(x, z);
    if (d > 0.55 && d < 1.5 && abs(a - 36) < 20) y -= 0.3 * smooth(0.55, 0.8, d) * smooth(20, 12, abs(a - 36)); return y;
  }, { outer: () => 1.55, y0: 0.6, rings: 40 })]),
  KstFinish: () => whole(['body', skyTile()], ...knobs(0.3, 1.05).map((g) => ['body', g]), ['accent', relief((x, z) => { const d = hypot(x, z); return 0.95 - 0.12 * smooth(1.48, 1.38, d) + 0.12 * smooth(0.22, 0.12, d); }, { outer: () => 1.6, y0: 0.6 })]),
  FlexTube: () => {
    const way = (t) => t < 0.5 ? [-1.5 + 1.5 * sin(t * PI), -1.5 * cos(t * PI)] : [1.5 - 1.5 * sin((1 - t) * PI), 1.5 * cos((1 - t) * PI)];
    const turned = (t) => way(t).reverse();
    return whole(...all('accent', notched(turned, { at: [0.08, 0.2, 0.32, 0.68, 0.8, 0.92], outer: (t) => (t < 0.5 ? 1 : 0) })), ...all('accent', halfPipe((t) => turned(0.44 + 0.12 * t), { r: 0.82, base: 0.2, n: 12 })));
  },
  UTurn: () => whole(...all('accent', notched((t) => { const a = (-30 + 240 * t) * RAD; return [cos(a) * 1.6, -sin(a) * 1.6]; }, { at: [0.1, 0.26, 0.42, 0.58, 0.74, 0.9], outer: () => 1 }))),
  StraightSmall: () => rail(4.4, { bars: [] }),
  StraightMedium: () => rail(8.7, { bars: [0.5] }),
  StraightLarge: () => rail(13, { bars: [0.25, 0.5, 0.75] }),
  Bernoulli: () => rail(13, { bars: [0.25, 0.5, 0.75], y: (t) => 3.4 * (1 - sin(min(1, t * 1.12) * PI / 2)) ** 1.3 + 0.9 * max(0, t - 0.75) }),
  Slow: () => rail(13, { bars: Array.from({ length: 13 }, (_, i) => (i + 1) / 14) }),
  Narrow: () => rail(13, { bars: [], narrow: true }),
  DropHill: () => rail(8.7, { bars: [0.44, 0.56], ring: true, y: (t) => 1.1 * sin(t * PI) ** 2 }),
  DropValley: () => rail(8.7, { bars: [0.44, 0.56], ring: true, y: (t) => 1.1 * (1 - sin(t * PI) ** 2) }),
  MarbleRed: () => whole(['red', ball(0, 1, 0, 1)]),
  MarbleGreen: () => whole(['green', ball(0, 1, 0, 1)]),
  MarbleBlue: () => whole(['blue', ball(0, 1, 0, 1)]),
  MarbleSilver: () => whole(['steel', ball(0, 1, 0, 1)]),
  MarbleGold: () => whole(['steel', ball(0, 1, 0, 1)])
};
