// Seite, auf der tools/pictures.mjs die Teilebilder zeichnet.
import { createCourseView } from '$lib/scene/render';
import { addModel, loadModels } from '$lib/scene/models';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PICTURES } from './parts.js';

for (const [name, make] of Object.entries(PICTURES)) {
  const roles = new Map();
  for (const { role, geometry } of make()) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.deleteAttribute('uv');
    roles.set(role, [...(roles.get(role) ?? []), g]);
  }
  let height = 0;
  const parts = [...roles].map(([role, list]) => {
    const g = mergeVertices(mergeGeometries(list), 1e-4);
    g.computeBoundingBox();
    height = Math.max(height, g.boundingBox.max.y);
    return { role, positions: g.getAttribute('position').array, normals: g.getAttribute('normal').array, index: g.index.array };
  });
  addModel('Part:' + name, { whole: true, levels: [parts], height });
}
window.pictures = Object.keys(PICTURES);

let view;
window.draw = async (scene) => {
  await loadModels(scene);
  view?.dispose();
  view = createCourseView(
    document.getElementById('v'),
    { code: '', title: '', scene, marbles: [] },
    { autoplay: false, transparent: true, closeUp: true }
  );
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
};
window.ready = true;
