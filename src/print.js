// Druckbare Teile für die Werkstatt, in Millimetern, Z nach oben.
import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';

const hex = (flat, turn = 0) => {
  const r = flat / Math.sqrt(3), s = new THREE.Shape();
  for (let i = 0; i < 6; i++) s[i ? 'lineTo' : 'moveTo'](r * Math.cos((i * Math.PI) / 3 + turn), r * Math.sin((i * Math.PI) / 3 + turn));
  s.closePath();
  return s;
};
const circle = (r) => new THREE.Path().absarc(0, 0, r, 0, Math.PI * 2, true);
const box = (x, y, w, h) => { const s = new THREE.Shape(); s.moveTo(x, y); s.lineTo(x + w, y); s.lineTo(x + w, y + h); s.lineTo(x, y + h); s.closePath(); return s; };
const up = (shape, h, z = 0, x = 0, y = 0) => new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 48 }).translate(x, y, z);

export const MODELS = [
  {
    id: 'stein', name: 'Höhenstein nach Maß', fit: true, part: true,
    text: 'Ersatz für fehlende Höhensteine, oder gleich ein extra hoher.',
    hint: 'Die Startwerte für Breite, Zapfen und Loch sind geschätzt. Miss einen echten Höhenstein mit dem Messschieber und trag die Werte ein. Druck erst einen zur Probe. Sitzt er zu fest, gib mehr Spiel.',
    fields: [['h', 'Höhe', 10, 5, 100], ['w', 'Breite über die flachen Seiten', 28, 15, 60], ['zd', 'Zapfen oben, Durchmesser', 16, 4, 40], ['zh', 'Zapfen oben, Höhe', 3, 1, 10], ['ld', 'Loch unten, Durchmesser', 16, 4, 45], ['lt', 'Loch unten, Tiefe', 3.5, 1, 12], ['s', 'Spiel', 0.25, 0, 1]],
    check: (v) => (v.ld + v.s >= v.w - 2.4 ? 'Das Loch ist zu groß für den Stein.' : v.lt + 1 > v.h ? 'Das Loch ist tiefer als der Stein.' : v.zd >= v.w ? 'Der Zapfen ist breiter als der Stein.' : ''),
    make: (v) => {
      const ring = hex(v.w); ring.holes.push(circle((v.ld + v.s) / 2));
      const pin = new THREE.Shape().absarc(0, 0, (v.zd - v.s) / 2, 0, Math.PI * 2, false);
      return [up(ring, v.lt + 0.2), up(hex(v.w), v.h - v.lt, v.lt), up(pin, v.zh + 0.5, v.h - 0.5)];
    }
  },
  {
    id: 'wabe', name: 'Waben-Sortierbox', text: 'Sieben Fächer für Kurven, Höhensteine und Kleinteile.',
    hint: 'Mit 70 mm Fachweite ist die Box rund 220 mm breit. Muss auf dein Druckbett passen.',
    fields: [['w', 'Fachweite', 60, 25, 75], ['h', 'Höhe', 35, 10, 120], ['t', 'Wandstärke', 2, 1.2, 4]],
    make: (v) => [[0, 0], ...Array.from({ length: 6 }, (_, i) => [Math.cos(Math.PI / 6 + (i * Math.PI) / 3), Math.sin(Math.PI / 6 + (i * Math.PI) / 3)])].flatMap(([a, b]) => {
      const d = v.w + v.t, ring = hex(v.w + 2 * v.t); ring.holes.push(hex(v.w));
      return [up(hex(v.w + 2 * v.t), 1.6, 0, a * d, b * d), up(ring, v.h - 1.4, 1.4, a * d, b * d)];
    })
  },
  {
    id: 'schale', name: 'Kugel-Schale', text: 'Sechseckige Schale, damit keine Kugel vom Tisch rollt.',
    hint: 'Braucht keine genauen Maße. Gut als erster Druck.',
    fields: [['w', 'Breite', 90, 40, 200], ['h', 'Höhe', 18, 8, 60], ['t', 'Wandstärke', 2.4, 1.2, 5]],
    make: (v) => { const ring = hex(v.w); ring.holes.push(hex(v.w - 2 * v.t)); return [up(hex(v.w), 2), up(ring, v.h - 1.8, 1.8)]; }
  },
  {
    id: 'ziel', name: 'Zielflagge', text: 'Karierte Flagge mit Steckfuß für den Zielbereich.',
    hint: 'Flagge und Fuß liegen nebeneinander auf dem Druckbett. Nach dem Drucken zusammenstecken. Für zwei Farben beim Karomuster in 2 mm Höhe das Filament wechseln.',
    fields: [['b', 'Breite der Flagge', 48, 24, 120], ['h', 'Höhe des Masts', 90, 50, 200], ['s', 'Spiel im Fuß', 0.3, 0, 1]],
    make: (v) => {
      const q = v.b / 6, out = [up(box(0, 0, 5, v.h), 2), up(box(4, v.h - 4 * q, v.b, 4 * q), 2)];
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2 === 0) out.push(up(box(5 + i * q - 0.02, v.h - 4 * q + j * q - 0.02, q - 0.1, q + 0.04 - 0.1), 1.2, 1.8));
      const foot = hex(34), a = (5 + v.s) / 2, b = (2 + v.s) / 2;
      const slot = new THREE.Path(); slot.moveTo(-a, -b); slot.lineTo(-a, b); slot.lineTo(a, b); slot.lineTo(a, -b); slot.closePath();
      const ring = hex(34); ring.holes.push(slot);
      return [...out, up(foot, 1.4, 0, -26, 20), up(ring, 7, 1.2, -26, 20)];
    }
  }
];

export function stl(model, values) {
  const g = new THREE.Group();
  for (const geo of model.make(values)) g.add(new THREE.Mesh(geo));
  g.updateMatrixWorld(true);
  const view = new STLExporter().parse(g, { binary: true });
  return new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
}

/** Dreht das Teil in einer kleinen Vorschau. Gibt { show, dispose } zurück. */
export function preview(el) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  el.append(r.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, 1, 3000), pivot = new THREE.Group();
  scene.add(pivot, new THREE.HemisphereLight(0xffffff, 0x59635e, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.4); sun.position.set(-1, 2, 1.5); scene.add(sun);
  const mat = new THREE.MeshStandardMaterial({ color: 0x9fd62a, roughness: 0.45 });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame = 0;
  const clear = () => { pivot.traverse((o) => o.geometry?.dispose()); pivot.clear(); };
  const loop = () => {
    const w = el.clientWidth, h = el.clientHeight;
    if (w && (r.domElement.width !== Math.round(w * r.getPixelRatio()) || r.domElement.height !== Math.round(h * r.getPixelRatio()))) { r.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    if (!still) pivot.rotation.y += 0.008;
    r.render(scene, cam);
    frame = requestAnimationFrame(loop);
  };
  loop();
  return {
    show(geos) {
      clear();
      const g = new THREE.Group();
      for (const geo of geos) g.add(new THREE.Mesh(geo, mat));
      g.rotation.x = -Math.PI / 2;
      const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()).length();
      g.position.sub(c);
      pivot.add(g);
      cam.position.set(0, size * 1.05, size * 1.6); cam.lookAt(0, 0, 0);
    },
    dispose() { cancelAnimationFrame(frame); clear(); mat.dispose(); r.dispose(); r.forceContextLoss(); r.domElement.remove(); }
  };
}

export const IDEAS = [
  ['Spiralfall', 'Die Kugel kreiselt nach unten. Höhe und Drehwinkel kann man einstellen.', 'Printables', 'https://www.printables.com/model/980242'],
  ['Große Spirale', 'Ein 3D-gedrucktes Spiralteil, laut Anbieter passend zu den Kurvensteinen.', 'Etsy', 'https://www.etsy.com/listing/1848518304/gravitrax-compatible-large-spiral'],
  ['Höhensteine von 1 bis 10', 'Fertige Dateien für zehn verschiedene Höhen.', 'Printables', 'https://www.printables.com/model/55887'],
  ['Höhenstein mit Loch', 'Besteht aus zwei Hälften zum Zusammenstecken.', 'Printables', 'https://www.printables.com/model/88169'],
  ['Gerade Schienen', 'Extra Schienen in mehreren Längen.', 'Printables', 'https://www.printables.com/model/55310'],
  ['Stapelturm für Steine', 'Hält die Bahnsteine ordentlich übereinander.', 'MakerWorld', 'https://makerworld.com/en/models/1451902'],
  ['Gitterbox mit Bauplatte', 'Aufbewahrung, auf deren Seiten man auch bauen kann.', 'MakerWorld', 'https://makerworld.com/en/models/627202'],
  ['Kugelbox mit Deckel', 'Platz für 25 Kugeln.', 'MakerWorld', 'https://makerworld.com/en/models/1473668'],
  ['Zubehör von Bastlern', 'Halter, Türme und Extras, die andere Fans gebaut haben.', 'Etsy', 'https://www.etsy.com/market/gravitrax_accessories'],
  ['Noch mehr zum Stöbern', 'Alle gedruckten Teile, die Leute auf Etsy anbieten.', 'Etsy', 'https://www.etsy.com/market/gravitrax_3d_parts']
];
