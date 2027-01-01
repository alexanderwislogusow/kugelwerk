import '@fontsource/barlow-condensed/500.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800-italic.css';
import './style.css';
import Worker from './worker.js?worker&inline';
import { createCourseView, webglAvailable } from '$lib/scene/render';
import { buildSteps, stepItems, SMALL_STEPS } from '$lib/scene/steps';
import { store, save, wipe, backup, readBackup, restore } from './store.js';
import * as cat from './catalog.js';
import * as sound from './sound.js';
import { generate, USABLE, WISHES } from './generator.js';
import { MODELS, IDEAS, stl, preview } from './print.js';
import heroCourse from './hero.json';

const app = document.getElementById('app');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const $ = (q, el = app) => el.querySelector(q);
const all = (q, el = app) => [...el.querySelectorAll(q)];
const android = window.Kugelwerk; // Brücke zur Android-App, sonst undefined
const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 4 7 12l8 8"/></svg>';
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;

let leave = () => {};
let here = () => home();
function show(html, view) {
  leave(); leave = () => {};
  app.innerHTML = `<div class="view">${html}</div>`;
  // Nur am Startbildschirm darf ein Update die App schließen.
  android?.calm?.(view === home);
  here = view;
  const b = $('.back');
  if (b) b.onclick = () => { sound.click(); goBack(); };
}
let goBack = home;
window.kugelwerkSaved = (ok) => toast(ok ? 'Datei gespeichert.' : 'Nicht gespeichert.');
window.kugelwerkBack = () => { if ($('.home')) return false; goBack(); return true; };
addEventListener('keydown', (e) => { if (e.key === 'Escape') window.kugelwerkBack(); });
addEventListener('pointerdown', sound.wake, { capture: true });

let toastT;
function toast(text) {
  const t = document.getElementById('toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600);
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.getElementById('confetti'), x = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  const bits = Array.from({ length: 130 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.55, vx: (Math.random() - 0.5) * 24, vy: -Math.random() * 20 - 5, r: Math.random() * 6, c: ['#ff6a2b', '#1c2421', '#fff', '#c9ec6a'][(Math.random() * 4) | 0], s: 7 + Math.random() * 9 }));
  let n = 0;
  (function fall() {
    x.clearRect(0, 0, c.width, c.height);
    for (const b of bits) {
      b.vy += 0.55; b.vx *= 0.985; b.x += b.vx; b.y += b.vy; b.r += 0.12;
      x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.fillStyle = b.c; x.beginPath();
      for (let i = 0; i < 6; i++) x.lineTo(b.s * Math.cos((i * Math.PI) / 3), b.s * Math.sin((i * Math.PI) / 3) * Math.cos(b.r));
      x.fill(); x.restore();
    }
    if (++n < 130) requestAnimationFrame(fall); else x.clearRect(0, 0, c.width, c.height);
  })();
}
function view3d(el, course, options = {}) {
  if (!webglAvailable()) { el.innerHTML = '<p class="empty">Dieses Gerät kann leider kein 3D anzeigen.</p>'; return null; }
  return createCourseView(el, course, { autoplay: true, fullscreen: true, ...options });
}
/** Anna wird zu Annas, Max zu Max’. */
const owner = (name) => name + (/[sßxz]$/i.test(name) ? '’' : 's');
const countOf = (have) => Object.values(have).reduce((a, b) => a + b, 0);

/* Display immer an: in der App über Android, im Browser über dessen eigene Sperre. */
let lock = null;
async function applyAwake() {
  if (android) return android.keepOn?.(store.awake);
  try {
    if (!store.awake) { await lock?.release(); lock = null; }
    else if (document.visibilityState === 'visible' && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen');
  } catch { /* Der Browser erlaubt es nicht. */ }
}
document.addEventListener('visibilitychange', applyAwake);
/** Macht aus einem Knopf den Schalter dafür. */
function awakeButton(b) {
  const label = () => { b.textContent = store.awake ? 'Display immer an ✓' : 'Display immer an'; b.setAttribute('aria-pressed', store.awake); };
  label();
  b.onclick = () => { store.awake = !store.awake; save(); applyAwake(); label(); sound.click(); toast(store.awake ? 'Das Display bleibt an, solange das Kugelwerk offen ist.' : 'Das Display geht wieder von selbst aus.'); };
}

/* ---------- Start ---------- */
function home() {
  const n = countOf(cat.stock());
  show(`<div class="home" style="height:100%"><div class="stage" aria-hidden="true"></div><div class="front">
    <div><h1>${store.name ? esc(owner(store.name)) + ' Kugelwerk' : 'Kugelwerk'}</h1><p class="sub">${n ? `${n} Teile warten auf eine neue Bahn.` : 'Zeig mir deine Teile, und ich erfinde dir neue Bahnen.'}</p></div>
    <div id="news"></div>
    <div><div class="menu">
      <button class="go" id="m-new">Neue Bahn<small>erfinden lassen</small></button>
      <button class="go alt" id="m-parts">Meine Teile<small>${n ? 'Sets und Einzelteile' : 'hier geht es los'}</small></button>
      <button class="go alt" id="m-saved">Meine Bahnen<small>${many(store.saved.length, 'gespeichert', 'gespeichert')}</small></button>
      <button class="go alt" id="m-shop">Werkstatt<small>Teile selbst drucken</small></button>
    </div><div class="foot"><button class="quiet" id="m-info">Einstellungen und Infos</button></div></div></div></div>`, home);
  const v = view3d($('.stage'), heroCourse, { spin: true });
  leave = () => v?.dispose();
  $('#m-new').onclick = () => { sound.click(); n ? fresh() : parts(); };
  $('#m-parts').onclick = () => { sound.click(); parts(); };
  $('#m-saved').onclick = () => { sound.click(); savedList(); };
  $('#m-shop').onclick = () => { sound.click(); shop(); };
  $('#m-info').onclick = () => { sound.click(); settings(); };
  showNews();
}

/* ---------- Teile ---------- */
let tab = 'sets', query = '';
function parts() {
  goBack = home;
  show(`<div class="page"><div class="bar"><button class="back" aria-label="Zurück">${BACK}</button><h2>Meine Teile</h2>
    <div class="tabs"><button data-t="sets">Sets</button><button data-t="single">Einzelteile</button></div></div>
    <div class="body"><div class="sum" id="sum"></div><div class="find"><input type="search" id="find" autocomplete="off" aria-label="Suchen"></div><div id="list"></div></div>
    <div class="dock"><p id="dockp"></p><button class="go" id="build">Neue Bahn erfinden</button></div></div>`, parts);
  const find = $('#find');
  find.value = query;
  let wait;
  find.oninput = () => { query = find.value; clearTimeout(wait); wait = setTimeout(list, 120); };
  for (const b of all('.tabs button')) b.onclick = () => { sound.click(); tab = b.dataset.t; query = find.value = ''; list(); };
  $('#build').onclick = () => { sound.click(); fresh(); };
  $('#list').onclick = (e) => {
    const b = e.target.closest('button[data-d]');
    if (b) change(b.closest('.card'), +b.dataset.d);
    if (e.target.closest('#reload')) reloadSets(e.target.closest('#reload'));
  };
  list();
}
function sumUp() {
  const have = cat.stock(), n = countOf(have), s = Object.values(store.sets).reduce((a, b) => a + b, 0);
  $('#sum').innerHTML = `<span><b>${s}</b> ${s === 1 ? 'Set' : 'Sets'}</span><span><b>${n}</b> Teile</span>`;
  $('#build').disabled = !n;
  $('#dockp').textContent = n ? 'Fehlt ein Teil oder ist eins dazugekommen? Das änderst du bei den Einzelteilen.' : 'Tippe beim ersten Set, das du hast, auf das Plus.';
}
const num = (n, min = 0) => `<div class="num"><button data-d="-1" aria-label="Eins weniger" ${n <= min ? 'disabled' : ''}>−</button><output>${n}</output><button class="plus" data-d="1" aria-label="Eins mehr">+</button></div>`;
function setCard(s) {
  const n = store.sets[s.id] ?? 0;
  return `<div class="card ${n ? 'on' : ''}" data-set="${esc(s.id)}"><div class="pics">${cat.setPics(s.id).map((p) => `<img src="${p}" alt="">`).join('')}</div><b>${esc(s.name)}</b><small>${many(Object.values(s.content).reduce((a, b) => a + b, 0), 'Teil', 'Teile')}${s.articles.length ? ', Nr. ' + esc(s.articles.join(', ')) : ''}</small>${num(n)}</div>`;
}
function partCard(p, have) {
  const n = have[p] ?? 0;
  return `<div class="card ${n ? 'on' : ''}" data-part="${esc(p)}"><div class="pics">${cat.pic(p) ? `<img src="${cat.pic(p)}" alt="">` : ''}</div><b>${esc(cat.partName(p))}</b>${num(n)}</div>`;
}
function list() {
  for (const b of all('.tabs button')) b.setAttribute('aria-pressed', b.dataset.t === tab);
  const find = $('#find'), el = $('#list');
  find.placeholder = tab === 'sets' ? 'Name oder Nummer vom Karton' : 'Teil suchen';
  sumUp();
  if (tab === 'sets') {
    const hits = cat.findSets(query);
    const mine = hits.filter((s) => store.sets[s.id]), rest = hits.filter((s) => !store.sets[s.id]);
    const block = (title, sets) => (sets.length ? `<h3>${title}</h3><div class="grid">${sets.map(setCard).join('')}</div>` : '');
    el.innerHTML = hits.length
      ? block('Das habe ich', mine) + cat.FAMILIES.map((f) => block(f, rest.filter((s) => cat.family(s.id) === f))).join('')
      : `<div class="empty"><h3>Dieses Set kenne ich noch nicht</h3><p>Ganz neue Sets kann ich nachladen. Dafür brauchst du Internet. Wenn es dann immer noch fehlt, trag die Teile bei den Einzelteilen ein.</p><button class="go" id="reload">Neue Sets suchen</button></div>`;
  } else {
    const q = query.trim().toLowerCase(), have = cat.stock();
    const ps = cat.allParts().filter((p) => !q || cat.partMatches(p, q));
    el.innerHTML = cat.GROUPS.map(([g, title]) => {
      const inG = ps.filter((p) => cat.groupOf(p) === g).sort((a, b) => !!have[b] - !!have[a] || cat.partName(a).localeCompare(cat.partName(b), 'de'));
      return inG.length ? `<h3>${title}</h3><div class="grid">${inG.map((p) => partCard(p, have)).join('')}</div>` : '';
    }).join('') || '<p class="empty">So ein Teil habe ich nicht gefunden.</p>';
  }
}
function change(card, d) {
  const { set, part } = card.dataset;
  if (set) {
    const n = Math.max(0, Math.min(20, (store.sets[set] ?? 0) + d));
    if (n) store.sets[set] = n; else delete store.sets[set];
  } else {
    const have = cat.stock()[part] ?? 0;
    if (have + d < 0) return;
    store.corr[part] = (store.corr[part] ?? 0) + d;
    if (!store.corr[part]) delete store.corr[part];
  }
  if (!save()) toast('Der Speicher ist voll.');
  d > 0 ? sound.snap() : sound.click();
  const t = document.createElement('div');
  t.innerHTML = set ? setCard(cat.sets().find((s) => s.id === set)) : partCard(part, cat.stock());
  const fresh = t.firstElementChild;
  if (d > 0) fresh.classList.add('pop');
  card.replaceWith(fresh);
  fresh.querySelector(`[data-d="${d}"]`)?.focus({ preventScroll: true });
  sumUp();
}
async function reloadSets(b) {
  b.disabled = true; b.textContent = 'Ich suche …';
  try {
    const n = await cat.updateSets(true);
    toast(n ? `${many(n, 'neues Set', 'neue Sets')} gefunden!` : 'Keine neuen Sets gefunden.');
  } catch { toast('Das hat nicht geklappt. Ist das Internet an?'); }
  if ($('#list')) list();
}

/* ---------- Neue Bahn ---------- */
const SIZES = [
  { n: 9, name: 'Klein', text: 'Schnell aufgebaut', d: 'M10 20 Q60 20 90 60' },
  { n: 18, name: 'Mittel', text: 'Mit mehr Kurven', d: 'M10 12 Q70 5 60 34 T110 40 Q140 40 150 62' },
  { n: 999, name: 'Riesig', text: 'So viele Teile wie möglich', d: 'M8 8 Q70 0 62 24 T20 40 Q20 62 80 54 T140 20 Q180 10 176 40 T190 64' }
];
let size = 1, wishes = [], current = null;
function fresh() {
  goBack = home;
  const have = cat.stock();
  const can = WISHES.filter((w, i) => WISHES.findIndex((x) => cat.tileName(x.kind) === cat.tileName(w.kind)) === i && w.parts.every((p) => (have[p] ?? 0) >= w.parts.filter((x) => x === p).length));
  wishes = wishes.filter((w) => can.some((c) => c.kind === w));
  const idle = Object.keys(have).filter((p) => have[p] && !USABLE.has(p));
  show(`<div class="page"><div class="bar"><button class="back" aria-label="Zurück">${BACK}</button><h2>Neue Bahn</h2></div>
    <div class="body"><h3>Wie groß?</h3><div class="sizes">${SIZES.map((s, i) => `<button data-i="${i}" aria-pressed="${i === size}"><svg viewBox="0 0 200 72" fill="none" stroke-linecap="round" aria-hidden="true"><path d="${s.d}" stroke="var(--ink)" stroke-width="11"/><path d="${s.d}" stroke="#fff" stroke-width="4"/><circle r="8" fill="var(--hot)"><animateMotion dur="${1.6 + i * 0.9}s" repeatCount="indefinite" path="${s.d}"/></circle></svg><b>${s.name}</b><small>${s.text}</small></button>`).join('')}</div>
    ${can.length ? `<h3>Das soll unbedingt rein</h3><div class="wishes">${can.map((w) => `<button class="wish" data-k="${w.kind}" aria-pressed="${wishes.includes(w.kind)}"><img src="${cat.tilePic(w.kind)}" alt="">${esc(cat.tileName(w.kind))}</button>`).join('')}</div>` : ''}
    ${idle.length ? `<p>Noch nicht einbauen kann ich: ${esc(idle.map(cat.partName).join(', '))}.</p>` : ''}</div>
    <div class="dock"><p>Ich probiere viele Bahnen aus und lasse in jeder die Kugeln rechnerisch rollen.</p><button class="go" id="start">Bahn erfinden</button></div></div>`, fresh);
  for (const b of all('.sizes button')) b.onclick = () => { sound.click(); size = +b.dataset.i; for (const x of all('.sizes button')) x.setAttribute('aria-pressed', x === b); };
  for (const b of all('.wish')) b.onclick = () => {
    const k = b.dataset.k, on = wishes.includes(k);
    if (!on && wishes.length >= 3) return toast('Höchstens drei Wünsche auf einmal.');
    on ? sound.click() : sound.snap();
    wishes = on ? wishes.filter((x) => x !== k) : [...wishes, k];
    b.setAttribute('aria-pressed', !on);
  };
  $('#start').onclick = () => { sound.click(); invent(); };
}
let job = 0;
function invent() {
  const mine = ++job;
  const layer = document.createElement('div');
  layer.className = 'load';
  const p = 'M20 20 Q150 10 160 60 T300 90 Q420 100 400 150 T540 190';
  layer.innerHTML = `<svg viewBox="0 0 560 210" fill="none" stroke-linecap="round" aria-hidden="true"><path d="${p}" stroke="var(--ink)" stroke-width="30"/><path d="${p}" stroke="#fff" stroke-width="9"/>${['#f0531c', '#2f7fd6', '#fff'].map((c, i) => `<circle r="13" fill="${c}"><animateMotion dur="1.9s" begin="${-i * 0.55}s" repeatCount="indefinite" path="${p}"/></circle>`).join('')}</svg><h2 role="status">Steine werden gestapelt …</h2><button class="quiet">Abbrechen</button>`;
  $('.view').append(layer);
  const lines = ['Kugeln rollen zur Probe …', 'Diese Kurve war zu eng …', 'Schienen werden gelegt …', 'Noch ein Versuch …'];
  let i = 0;
  let stones = 0;
  const talk = setInterval(() => (layer.querySelector('h2').textContent = stones && i % 2 ? `Schon ${stones} Steine …` : lines[(i >> 1) % lines.length], i++), 1100);
  const req = { stock: cat.stock(), wishes: [...wishes], size: SIZES[size].n, seed: (Math.random() * 2 ** 31) | 0, ms: [3000, 7000, 15000][size] };
  let worker;
  const done = (r) => {
    clearInterval(talk); worker?.terminate();
    if (mine !== job) return;
    layer.remove();
    if (r.courses) { current = r.courses; store.built += r.courses.length; save(); sound.hooray(); return track(0); }
    const needs = { BaseLayer: 'eine große Grundplatte (mit Mini-Platten kann ich noch nicht planen)', Starter: 'einen Startstein', GoalBasin: 'ein Ziel', Curve: 'Kurven' };
    toast(r.error === 'missing' ? 'Mir fehlt noch: ' + r.parts.map((x) => needs[x]).join(', ') : r.error === 'wish' ? `Für „${cat.tileName(r.kind)}“ reichen die Teile nicht.` : 'Dafür habe ich keine Bahn gefunden. Probier eine andere Größe oder weniger Wünsche.');
  };
  layer.querySelector('button').onclick = () => { job++; clearInterval(talk); worker?.terminate(); layer.remove(); };
  leave = () => { job++; clearInterval(talk); worker?.terminate(); };
  const plain = () => setTimeout(() => done(generate({ ...req, ms: 2500 })), 60);
  try {
    worker = new Worker();
    worker.onmessage = (e) => { if (e.data.stones) stones = e.data.stones; else done(e.data); };
    worker.onerror = (e) => { e.preventDefault(); worker.terminate(); worker = null; if (mine === job) plain(); };
    worker.postMessage(req);
  } catch { plain(); }
}

/* ---------- Ansehen ---------- */
const withDefaults = (c) => ({ code: '', title: '', ...c });
function track(i, saved = null) {
  const course = saved ? saved.course : current[i];
  goBack = saved ? savedList : fresh;
  const t = course.scene.tiles.length, r = course.scene.rails.length, k = course.marbles.length;
  show(`<div class="track" style="height:100%"><div class="stage"></div><div class="hud"><div class="top"><button class="back" aria-label="Zurück">${BACK}</button>
    <div class="t"><h2>${saved ? esc(saved.title) : 'Deine neue Bahn'}</h2><p>${t} Bahnteile, ${many(r, 'Schiene', 'Schienen')}, ${many(k, 'Kugel', 'Kugeln')}</p></div>
    ${!saved && current.length > 1 ? `<div class="tabs">${current.map((_, j) => `<button data-j="${j}" aria-pressed="${j === i}" aria-label="Vorschlag ${j + 1}">${j + 1}</button>`).join('')}</div>` : ''}</div>
    <div class="ctl"><button class="go" id="b-build">Nachbauen</button><button class="go alt small" id="b-ride">Mitfahren</button><button class="go alt small" id="b-need">Teile</button><span class="sp"></span>
    ${saved ? '<button class="go alt small" id="b-del">Löschen</button>' : '<button class="go alt small" id="b-save">Merken</button><button class="go alt small" id="b-more">Andere Bahn</button>'}</div></div></div>`, () => track(i, saved));
  let cheered = false;
  const v = view3d($('.stage'), withDefaults(course), { spin: true, onTile: sound.tile, onArrived: () => { if (!cheered) { cheered = true; confetti(); sound.hooray(); } } });
  leave = () => v?.dispose();
  for (const b of all('.tabs button')) b.onclick = () => { sound.click(); track(+b.dataset.j); };
  $('#b-build').onclick = () => { sound.click(); build(course, () => track(i, saved)); };
  let rider = -1;
  $('#b-ride').onclick = (e) => {
    sound.click();
    rider = rider + 1 >= k ? -1 : rider + 1;
    if (rider >= 0) v?.restart();
    v?.ride(rider < 0 ? null : rider);
    e.currentTarget.textContent = rider < 0 ? 'Mitfahren' : rider + 1 < k ? 'Nächste Kugel' : 'Aussteigen';
  };
  $('#b-need').onclick = () => {
    sound.click();
    const old = $('.need');
    if (old) return old.remove();
    const d = document.createElement('div');
    d.className = 'need';
    d.innerHTML = `<h3>Das brauchst du</h3><ul>${Object.entries(course.parts).sort((a, b) => b[1] - a[1]).map(([p, n]) => `<li><img src="${cat.pic(p)}" alt="">${esc(cat.partName(p))}<b>${n}</b></li>`).join('')}</ul>`;
    $('.track').append(d);
  };
  if (saved) {
    let sure = false;
    $('#b-del').onclick = (e) => {
      if (!sure) { sure = true; e.currentTarget.textContent = 'Wirklich löschen?'; return; }
      store.saved = store.saved.filter((x) => x.id !== saved.id); save(); savedList();
    };
  } else {
    $('#b-more').onclick = () => { sound.click(); fresh(); invent(); };
    $('#b-save').onclick = (e) => {
      const b = e.currentTarget; b.disabled = true;
      keep(course); b.textContent = 'Gemerkt';
    };
    if (store.saved.some((s) => s.course === course)) { $('#b-save').disabled = true; $('#b-save').textContent = 'Gemerkt'; }
  }
}
function picture(course) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:-900px;width:480px;height:300px';
  document.body.append(el);
  try {
    const v = createCourseView(el, withDefaults(course), { autoplay: false });
    const url = v.still(null, 480, 300);
    v.dispose();
    return url;
  } catch { return ''; } finally { el.remove(); }
}
function keep(course) {
  const nr = 1 + Math.max(0, ...store.saved.map((s) => +(/^Bahn (\d+)$/.exec(s.title)?.[1] ?? 0)));
  store.saved.unshift({ id: Date.now(), title: 'Bahn ' + nr, course, shot: picture(course) });
  if (save()) { sound.snap(); toast('Gemerkt als Bahn ' + nr); } else { store.saved.shift(); toast('Der Speicher ist voll. Lösch erst eine alte Bahn.'); }
}

/* ---------- Nachbauen ---------- */
function build(course, back) {
  goBack = back;
  const steps = buildSteps(course.scene, 'de', SMALL_STEPS);
  let at = 0;
  show(`<div class="make"><div class="pic"><div class="stage"></div><button class="go alt small awake" id="awake"></button></div><div class="step"><div style="display:flex;gap:14px;align-items:center"><button class="back" aria-label="Zurück">${BACK}</button><h2 id="st"></h2></div><div class="prog"><div></div></div><ul></ul><div class="nav"><button class="go alt small" id="prev">Zurück</button><button class="go" id="next">Weiter</button></div></div></div>`, () => build(course, back));
  const v = view3d($('.stage'), withDefaults(course), { autoplay: false, steps });
  awakeButton($('#awake'));
  leave = () => v?.dispose();
  const draw = () => {
    v?.setStep(at);
    const items = stepItems(course.scene, steps[at], 'de');
    const kindOf = (key) => { const n = +key.slice(1); return key === 'plates' ? 'BaseLayer' : key[0] === 't' ? course.scene.tiles[n].kind : key[0] === 'r' ? { Short: 'StraightSmall', Medium: 'StraightMedium', Long: 'StraightLarge' }[course.scene.rails[n].length] : ''; };
    $('#st').textContent = `Schritt ${at + 1} von ${steps.length}`;
    $('.prog div').style.width = ((at + 1) / steps.length) * 100 + '%';
    $('.step ul').innerHTML = items.map((it, i) => `<li><button data-i="${i}" aria-pressed="false">${it.number ? `<span class="n">${it.number}</span>` : ''}<img src="${cat.tilePic(kindOf(it.key))}" alt=""><span>${it.count > 1 ? it.count + ' × ' : ''}${esc(kindOf(it.key) ? cat.tileName(kindOf(it.key)) : it.label)}<small>${esc(it.detail)}</small></span><i></i></button></li>`).join('');
    for (const b of all('.step li button')) b.onclick = () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on); b.querySelector('i').textContent = on ? '✓' : '';
      on ? sound.snap() : sound.click();
      v?.pointOut(on ? [] : items[+b.dataset.i].spots);
    };
    $('#prev').disabled = at === 0;
    $('#next').textContent = at === steps.length - 1 ? 'Fertig!' : 'Weiter';
  };
  $('#prev').onclick = () => { sound.click(); at--; draw(); };
  $('#next').onclick = () => {
    if (at < steps.length - 1) { sound.click(); at++; return draw(); }
    sound.hooray(); confetti(); toast('Geschafft! Jetzt lass die Kugeln rollen.'); back();
  };
  draw();
}

/* ---------- Gespeichert ---------- */
function savedList() {
  goBack = home;
  const have = cat.stock();
  show(`<div class="page"><div class="bar"><button class="back" aria-label="Zurück">${BACK}</button><h2>Meine Bahnen</h2></div><div class="body">${store.saved.length
    ? `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr))">${store.saved.map((s) => {
      const short = Object.entries(s.course.parts).filter(([p, n]) => (have[p] ?? 0) < n).length;
      return `<button class="card" data-id="${s.id}" style="text-align:left">${s.shot ? `<img class="shot" src="${esc(s.shot)}" alt="">` : ''}<b>${esc(s.title)}</b><small>${s.course.scene.tiles.length} Bahnteile. ${short ? 'Dafür fehlen dir gerade Teile.' : 'Kannst du bauen.'}</small></button>`;
    }).join('')}</div>` : `<div class="empty"><img src="${cat.pic('Starter')}" alt=""><h3>Hier ist noch nichts</h3><p>Lass dir eine Bahn erfinden und tippe auf „Merken“.</p><button class="go" id="first">Neue Bahn</button></div>`}</div></div>`, savedList);
  for (const b of all('.card')) b.onclick = () => { sound.click(); track(0, store.saved.find((s) => s.id === +b.dataset.id)); };
  const f = $('#first');
  if (f) f.onclick = () => { sound.click(); countOf(have) ? fresh() : parts(); };
}

/* ---------- Werkstatt ---------- */
let model = 0;
const values = Object.fromEntries(MODELS.map((m) => [m.id, Object.fromEntries(m.fields.map((f) => [f[0], store.print?.[m.id]?.[f[0]] ?? f[2]]))]));
async function giveFile(name, bytes, type = 'model/stl') {
  if (android) {
    let s = '';
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    android.save(name, btoa(s));
    return 'Such einen Ordner aus.';
  }
  const claude = window.claude?.use ? await window.claude.use('downloads') : null;
  if (claude) { await claude.save({ filename: name, data: new Blob([bytes], { type }) }); return 'Datei gespeichert.'; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  return 'Datei gespeichert.';
}
function shop() {
  goBack = home;
  show(`<div class="page"><div class="bar"><button class="back" aria-label="Zurück">${BACK}</button><h2>Werkstatt</h2></div><div class="body"><p>Hier entstehen Dateien für den 3D-Drucker. Maße einstellen, STL speichern und im Druckprogramm öffnen.</p>
    <div class="chips" style="margin-top:14px">${MODELS.map((m, i) => `<button data-m="${i}">${m.name}</button>`).join('')}</div>
    <div class="shop"><div class="box"></div><div id="form"></div></div>
    <h3>Ideen aus dem Netz</h3><p>Links öffnen sich im Browser. Kaufen oder laden bitte nur mit einem Erwachsenen. Ob ein Teil passt, sagen nur die Anbieter, ich habe keins ausprobiert.</p>
    <div class="grid">${IDEAS.map(([n, t, w, u]) => `<a class="card" href="${u}" target="_blank" rel="noopener"><b>${n}</b><small>${t}</small><em>${w} öffnen</em></a>`).join('')}</div></div></div>`, shop);
  const look = webglAvailable() ? preview($('.box')) : null;
  leave = () => look?.dispose();
  const pick = () => {
    const m = MODELS[model], v = values[m.id];
    for (const b of all('.chips button')) b.setAttribute('aria-pressed', +b.dataset.m === model);
    $('#form').innerHTML = `<h3>${m.name}</h3><p>${m.text}</p><p class="${m.fit ? 'warn' : ''}" style="margin-top:8px">${m.hint}</p>${m.fields.map(([k, n, , min, max]) => `<div class="field"><label for="f-${k}">${n} in mm</label><input type="number" id="f-${k}" data-k="${k}" value="${v[k]}" min="${min}" max="${max}" step="any" inputmode="decimal"></div>`).join('')}<p id="bad" role="alert"></p>
      <div class="nav" style="margin-top:14px;flex-wrap:wrap"><button class="go" id="stl">STL speichern</button>${m.part ? '<button class="go alt small" id="mine">Gedruckt! Zu meinen Teilen</button>' : ''}</div>`;
    const redraw = () => {
      let bad = '';
      for (const [k, n, , min, max] of m.fields) { const x = parseFloat($('#f-' + k).value.replace(',', '.')); if (!(x >= min && x <= max)) bad = `${n}: bitte zwischen ${String(min).replace('.', ',')} und ${max}.`; else v[k] = x; }
      bad ||= m.check?.(v) ?? '';
      $('#bad').textContent = bad; $('#stl').disabled = !!bad;
      if (!bad) { look?.show(m.make(v)); store.print = values; save(); }
    };
    for (const f of all('.field input')) f.oninput = redraw;
    $('#stl').onclick = async () => { sound.click(); try { toast(await giveFile(`kugelwerk-${m.id}.stl`, stl(m, v))); } catch { toast('Nicht gespeichert.'); } };
    const mine = $('#mine');
    if (mine) mine.onclick = () => {
      const p = Math.abs(v.h - 10) < 0.01 ? 'Stacker' : Math.abs(v.h - 5) < 0.01 ? 'StackerSmall' : '';
      if (!p) return toast('Zählen kann ich nur Steine mit 5 oder 10 mm Höhe.');
      store.corr[p] = (store.corr[p] ?? 0) + 1; save(); sound.snap();
      toast(`${cat.partName(p)}: jetzt ${cat.stock()[p]} Stück`);
    };
    redraw();
  };
  for (const b of all('.chips button')) b.onclick = () => { sound.click(); model = +b.dataset.m; pick(); };
  pick();
}

/* ---------- Einstellungen, Neuigkeiten ---------- */
function settings() {
  goBack = home;
  show(`<div class="page"><div class="bar"><button class="back" aria-label="Zurück">${BACK}</button><h2>Einstellungen</h2></div><div class="body"><div class="info">
    <label for="name"><h3>Wem gehört dieses Kugelwerk?</h3></label><input type="text" id="name" maxlength="18" value="${esc(store.name)}" placeholder="Dein Name" autocomplete="off">
    <div class="nav" style="flex-wrap:wrap"><button class="go alt small" id="snd"></button><button class="go alt small awake" id="awake"></button><button class="go alt small" id="upd">Neue Sets suchen</button><button class="go alt small" id="wipe">Alles löschen</button></div>
    <h3>Sicherung</h3><p>Speichert Teile und Bahnen in eine Datei. Damit bekommst du alles zurück, auch auf einem anderen Gerät.</p>
    <div class="nav" style="flex-wrap:wrap"><button class="go alt small" id="bak">Sicherung speichern</button><button class="go alt small" id="imp">Sicherung laden</button></div><div id="impask"></div>
    ${android?.getUpdate ? '<h3>Updates</h3><p>Neue Versionen werden geladen und eingebaut, sobald du die App am Startbildschirm verlässt.</p><div class="nav" style="flex-wrap:wrap"><button class="go alt small" id="auto"></button></div>' : ''}
    <h3>Gut zu wissen</h3>
    <p>Die App rechnet vor, ob jede Kugel ankommt. Auf dem Tisch kann es trotzdem haken. Dann hilft meist ein Höhenstein mehr am Anfang.</p>
    <p>Namen, Teile und Bahnen bleiben auf diesem Gerät. Ins Internet geht die App nur, um neue Sets und App-Versionen zu suchen.</p>
    <p>Kugelwerk ist ein privates Fan-Projekt und gehört nicht zu Ravensburger. GraviTrax ist eine Marke von Ravensburger. Set-Inhalte, Teiledaten, 3D-Modelle und 3D-Ansicht stammen aus dem offenen Projekt Murmelbahn von Lars Francke, Copyright 2023–2026, Apache-Lizenz 2.0 (murmelbahn.app). Die 3D-Ansicht wurde für diese App angepasst.</p>
    <p>${cat.sets().length} Sets bekannt. Version ${__BUILD__ || 'Vorschau'}.</p></div></div></div>`, settings);
  $('#name').oninput = (e) => { store.name = e.target.value.trim(); save(); };
  const snd = () => ($('#snd').textContent = store.sound ? 'Ton ausschalten' : 'Ton einschalten');
  snd();
  awakeButton($('#awake'));
  $('#snd').onclick = () => { store.sound = !store.sound; save(); snd(); sound.wake(); sound.click(); };
  $('#upd').onclick = (e) => { const b = e.currentTarget; reloadSets(b).then(() => { b.disabled = false; b.textContent = 'Neue Sets suchen'; }); };
  $('#bak').onclick = async () => { sound.click(); try { toast(await giveFile(`kugelwerk-sicherung-${new Date().toISOString().slice(0, 10)}.json`, new TextEncoder().encode(backup()), 'application/json')); } catch { toast('Nicht gespeichert.'); } };
  $('#imp').onclick = () => { sound.click(); takeFile(); };
  const auto = $('#auto');
  if (auto) {
    const label = () => (auto.textContent = store.auto ? 'Automatische Updates ausschalten' : 'Automatische Updates einschalten');
    label();
    auto.onclick = () => { store.auto = !store.auto; save(); label(); sound.click(); if (!store.auto) android.holdUpdate(); else if (update) startUpdate(); };
  }
  let sure = false;
  $('#wipe').onclick = (e) => { if (!sure) { sure = true; e.currentTarget.textContent = 'Wirklich alle Teile und Bahnen löschen?'; return; } wipe(); applyAwake(); toast('Alles gelöscht.'); home(); };
}
/** Lässt eine Sicherung auswählen. */
function takeFile() {
  if (android) return android.open ? android.open() : toast('Dafür brauchst du die neue App-Version.');
  const f = document.createElement('input');
  f.type = 'file'; f.accept = '.json,application/json';
  f.onchange = async () => { if (f.files[0]) window.kugelwerkOpened(await f.files[0].text()); };
  f.click();
}
window.kugelwerkOpened = (text) => {
  const data = text === null ? null : readBackup(text), box = $('#impask');
  if (!data) return toast('Das ist keine Kugelwerk-Sicherung.');
  if (!box) return;
  const sets = Object.values(data.sets).reduce((a, b) => a + b, 0);
  box.innerHTML = `<p>Gefunden: ${many(sets, 'Set', 'Sets')} und ${many(data.saved.length, 'Bahn', 'Bahnen')}${data.name ? ` von ${esc(data.name)}` : ''}. Was jetzt in der App steht, wird ersetzt.</p><div class="nav"><button class="go small" id="impyes">Ja, ersetzen</button><button class="go alt small" id="impno">Abbrechen</button></div>`;
  box.scrollIntoView({ block: 'center' });
  $('#impno').onclick = () => { box.innerHTML = ''; };
  $('#impyes').onclick = () => { if (restore(data)) { sound.hooray(); home(); toast('Sicherung geladen.'); } else toast('Dafür ist zu wenig Platz auf dem Gerät.'); };
};

/* Updates der Android-App. Laden und Installieren erledigt die Brücke. */
let update = null; // { nr, state: 'new' | 'allow' | 'load' | 'ready' | 'failed' }
function startUpdate() {
  if (!android.canInstall()) update.state = 'allow';
  else if (update.state !== 'ready') { update.state = 'load'; android.getUpdate(update.nr, store.auto); }
  else if (store.auto) android.getUpdate(update.nr, true);
  showNews();
}
window.kugelwerkUpdate = (state) => { if (update) { update.state = state; showNews(); } };
window.kugelwerkResumed = () => { if (update?.state === 'allow' && android.canInstall()) startUpdate(); };
const UPDATES = {
  new: ['Es gibt eine neue Version vom Kugelwerk.', 'Laden'],
  allow: ['Neue Version! Erlaube einmal, dass das Kugelwerk sich selbst erneuert.', 'Erlauben'],
  load: ['Eine neue Version wird geladen …', ''],
  ready: ['Die neue Version ist da. Danach das Kugelwerk einfach wieder öffnen.', 'Einbauen'],
  failed: ['Die neue Version ließ sich nicht einbauen.', '']
};
let news = null;
function showNews() {
  const el = $('#news');
  if (el && update) {
    const [text, button] = UPDATES[update.state];
    el.innerHTML = `<div class="news"><span>${text}</span>${button ? `<button id="up">${button}</button>` : update.state === 'failed' ? `<a href="${apk()}" target="_blank" rel="noopener">Selbst herunterladen</a>` : ''}</div>`;
    const b = $('#up');
    if (b) b.onclick = () => { sound.click(); if (update.state === 'ready') android.installUpdate(); else if (update.state === 'allow') android.askInstall(); else startUpdate(); };
    return;
  }
  if (el && news) { el.innerHTML = `<div class="news"><span>${esc(news.text)}</span>${news.url ? `<a href="${esc(news.url)}" target="_blank" rel="noopener">Herunterladen</a>` : ''}</div>`; }
}
const apk = () => `https://github.com/${__REPO__}/releases/latest/download/kugelwerk.apk`;
async function checkOnline() {
  if (!android && __BUILD__ === 0) return;
  try { const n = await cat.updateSets(); if (n) news = { text: `${many(n, 'neues Set ist', 'neue Sets sind')} dazugekommen.` }; } catch { /* offline */ }
  if (android && __BUILD__ && /^[\w.-]+\/[\w.-]+$/.test(__REPO__)) {
    try {
      const r = await (await fetch(`https://api.github.com/repos/${__REPO__}/releases/latest`)).json();
      const nr = +(/^v(\d+)$/.exec(r.tag_name)?.[1] ?? 0);
      if (nr > __BUILD__ && android.getUpdate) { update = { nr, state: 'new' }; if (store.auto) startUpdate(); }
      else if (nr > __BUILD__) news = { text: 'Es gibt eine neue Version vom Kugelwerk.', url: apk() };
    } catch { /* offline oder privat */ }
  }
  showNews();
}
applyAwake();
home();
checkOnline();
