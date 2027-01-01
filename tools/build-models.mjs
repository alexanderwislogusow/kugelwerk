// Schreibt die selbst gebauten 3D-Teile als Modelldateien: node tools/build-models.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MODELS } from './parts.js';

const ROLES = ['body', 'dark', 'accent', 'pale', 'steel', 'post', 'clear', 'red', 'green', 'blue'];
const file = (name) => `src/lib/scene/models/${name}.bin`;
// Diese Steine behalten ihren weißen Grundkörper, neu ist nur die Mechanik.
const KEEP = { Starter: ['body', 'dark'], Cannon: ['body', 'dark'] };

/** Teile einer vorhandenen Datei als Rohbytes. */
function read(name) {
  const b = readFileSync(file(name));
  const levels = [];
  let at = 3;
  for (let l = 0; l < b[2]; l++) {
    const parts = [];
    for (let n = b[at++]; n > 0; n--) {
      const size = 5 + b.readUInt16LE(at + 1) * 9 + b.readUInt16LE(at + 3) * 2;
      parts.push({ role: ROLES[b[at]], bytes: b.subarray(at, at + size) });
      at += size;
    }
    levels.push(parts);
  }
  return levels;
}
function encode(role, geometries) {
  const plain = geometries.map((g) => {
    const f = g.index ? g.toNonIndexed() : g.clone();
    f.deleteAttribute('uv');
    return f;
  });
  const g = mergeVertices(mergeGeometries(plain), 1e-3);
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), count = p.count;
  if (count > 65535 || g.index.count > 65535) throw new Error(`${role}: zu viele Punkte (${count}, ${g.index.count})`);
  if (p.array.some((v) => Math.abs(v) >= 16)) throw new Error(`${role}: zu groß für das Dateiformat`);
  const b = Buffer.alloc(5 + count * 9 + g.index.count * 2);
  b[0] = ROLES.indexOf(role);
  b.writeUInt16LE(count, 1);
  b.writeUInt16LE(g.index.count, 3);
  let at = 5;
  for (let axis = 0; axis < 3; axis++) {
    let last = 0;
    for (let i = 0; i < count; i++, at += 2) {
      const v = Math.round(p.array[i * 3 + axis] * 2000);
      b.writeInt16LE(((v - last) << 16) >> 16, at);
      last = v;
    }
  }
  for (let axis = 0; axis < 3; axis++) {
    let last = 0;
    for (let i = 0; i < count; i++, at++) {
      const v = Math.round(n.array[i * 3 + axis] * 127);
      b.writeInt8(((v - last) << 24) >> 24, at);
      last = v;
    }
  }
  let last = 0;
  for (let i = 0; i < g.index.count; i++, at += 2) {
    const v = g.index.array[i];
    b.writeInt16LE(((v - last) << 16) >> 16, at);
    last = v;
  }
  return b;
}
for (const [name, make] of Object.entries(MODELS)) {
  const keep = KEEP[name] ?? [];
  const roles = new Map();
  for (const { role, geometry } of make()) {
    if (keep.includes(role)) continue;
    roles.set(role, [...(roles.get(role) ?? []), geometry]);
  }
  const own = [...roles].map(([role, list]) => encode(role, list));
  const old = keep.length ? read(name) : [[], []];
  const out = [Buffer.from([2, 1, keep.length ? 2 : 1])];
  for (const level of keep.length ? old : [[]]) {
    const parts = [...level.filter((x) => keep.includes(x.role)).map((x) => x.bytes), ...own];
    out.push(Buffer.from([parts.length]), ...parts);
  }
  const all = Buffer.concat(out);
  writeFileSync(file(name), all);
  console.log(name, Math.round(all.length / 1024) + ' KB');
}
