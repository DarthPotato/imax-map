'use strict';
{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ı/g, 'i').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const US = /-(US|LR|MM)$/i.test(navigator.language || '') || navigator.language === 'en';
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;

// The four answers. Marker shape and color both carry the answer.
const V = {
  real: {name: 'Real IMAX', color: '--real', w: '62%', say: 'It can show the full tall 1.43 picture for any movie made that way.', rule: 'Fills a 1.43 screen with a GT laser projector. One theater in India does it with film alone.'},
  part: {name: 'Real on 70mm nights', color: '--part', w: '80%', say: 'It fills the tall screen only when it runs a 70mm film print. Its digital projector shows the shorter 1.90 picture.', rule: 'Has a tall screen and a 70mm film projector, but its digital projector stops at 1.90.'},
  lie: {name: 'LieMAX', color: '--lie', w: '125%', say: 'The picture stops at 1.90, so movies made for the tall frame are cropped.', rule: 'The picture never gets taller than 1.90. Some have a big old 1.43 screen that is no longer filled.'},
  dome: {name: 'Dome', color: '--dome', w: '90%', say: 'A tilted dome screen that wraps around you, mostly for museum films.', rule: 'A curved screen that wraps around the seats. It’s an original IMAX format, but not a flat movie screen, so it gets its own label.'}
};
// The source abbreviates these, but people type the full name.
const REGION = {US: {AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming'},
  CA: {AB: 'Alberta', BC: 'British Columbia', MB: 'Manitoba', NB: 'New Brunswick', NL: 'Newfoundland and Labrador', NS: 'Nova Scotia', ON: 'Ontario', PE: 'Prince Edward Island', QC: 'Quebec', SK: 'Saskatchewan'},
  AU: {ACT: 'Australian Capital Territory', NSW: 'New South Wales', NT: 'Northern Territory', QLD: 'Queensland', SA: 'South Australia', TAS: 'Tasmania', VIC: 'Victoria', WA: 'Western Australia'}};
const P = {film: '70mm film', gt: 'GT laser', laser: 'Laser', xenon: 'Xenon'};

const shape = (v, hollow) => {
  const a = hollow ? `fill="none" stroke="var(${V[v].color})" stroke-width="2.6"` : `fill="var(${V[v].color})"`;
  if (v === 'dome') return `<svg viewBox="0 0 40 30" aria-hidden="true"><path d="M5 25a15 15 0 0 1 30 0z" ${a}/></svg>`;
  if (v === 'lie') return `<svg viewBox="0 0 40 30" aria-hidden="true"><rect x="4" y="7.5" width="32" height="16.8" ${a}/></svg>`;
  if (v === 'part') return `<svg viewBox="0 0 40 30" aria-hidden="true"><rect x="4" y="3" width="32" height="24" fill="none" stroke="var(--part)" stroke-width="2.6"/>${hollow ? '' : '<rect x="4" y="7.5" width="32" height="15" fill="var(--part)"/>'}</svg>`;
  return `<svg viewBox="0 0 40 30" aria-hidden="true"><rect x="4" y="3" width="32" height="24" ${a}/></svg>`;
};

const state = {v: new Set, p: new Set, q: '', from: null, shown: 40, sel: null, big: false};
let T = [], hits = [], map, sync;
const countries = new Set;

const km = (a, b) => {
  const r = Math.PI / 180, h = Math.sin((b.y - a.y) * r / 2) ** 2 + Math.cos(a.y * r) * Math.cos(b.y * r) * Math.sin((b.x - a.x) * r / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
};
const far = (d, approx) => { const n = US ? d * .6214 : d; return (approx ? 'about ' : '') + (n < 10 ? Math.max(.1, n).toFixed(1) : Math.round(n).toLocaleString()) + (US ? ' mi' : ' km'); };
const ft = m => Math.round(m * 3.28084);
const size = t => t.h && t.w ? (US ? `${ft(t.w)} × ${ft(t.h)} ft` : `${t.w} × ${t.h} m`) : t.w ? (US ? `${ft(t.w)} ft wide` : `${t.w} m wide`) : t.h ? (US ? `${ft(t.h)} ft tall` : `${t.h} m tall`) : '';
const where = t => [t.c, t.r && t.r !== t.c ? t.r : '', t.k].filter(Boolean).join(', ');
const order = {real: 0, part: 1, dome: 2, lie: 3};
const best = (a, b) => order[a.v] - order[b.v] || (b.w || 0) * (b.h || b.w || 0) - (a.w || 0) * (a.h || a.w || 0) || a.n.localeCompare(b.n);

function passes(t, skip) {
  if (skip !== 'v' && state.v.size && !state.v.has(t.v)) return false;
  if (skip !== 'p' && state.p.size && !t.p.some(x => state.p.has(x))) return false;
  if (countries.has(state.q) && state.q !== 'georgia') return t.fk === state.q; // "spain" shouldn't bring up Port of Spain, but Georgia is a state too
  return !state.q || state.q.split(' ').every(w => t.s.includes(' ' + w));
}

function filters() {
  const cv = {}, cp = {};
  for (const t of T) {
    if (passes(t, 'v')) cv[t.v] = (cv[t.v] || 0) + 1;
    if (passes(t, 'p')) for (const p of t.p) cp[p] = (cp[p] || 0) + 1;
  }
  $('tiles').innerHTML = Object.keys(V).map(v => `<button type="button" id="v-${v}" data-v="${v}" aria-pressed="${state.v.has(v)}">${shape(v)}<b>${(cv[v] || 0).toLocaleString()}</b>${v === 'part' ? '70mm nights' : V[v].name}</button>`).join('');
  $('chips').innerHTML = Object.keys(P).map(p => `<button type="button" id="p-${p}" data-p="${p}" aria-pressed="${state.p.has(p)}">${P[p]} <span>${(cp[p] || 0).toLocaleString()}</span></button>`).join('');
}

function row(t) {
  const info = state.from ? far(t.d, t.a) : size(t);
  const pr = t.p.map(p => P[p]).join(' + ');
  return `<li><button type="button" data-t="${t.i}">${shape(t.v, t.a)}<span><b>${esc(t.n)}</b><small>${esc(where(t))}</small><small>${V[t.v].name}${pr ? ' · ' + pr : ''}</small></span><i>${info}</i></button></li>`;
}

function render(fit) {
  hits = T.filter(t => passes(t));
  if (state.from) { for (const t of T) t.d = km(state.from, t); hits.sort((a, b) => a.d - b.d); } else hits.sort(best);
  const focus = document.activeElement?.id;
  filters();
  if (focus && /^[vp]-/.test(focus)) $(focus)?.focus();
  $('count').textContent = hits.length ? `${hits.length.toLocaleString()} theater${hits.length === 1 ? '' : 's'}, ${state.from ? 'nearest first' : 'best picture first'}` : 'No theaters match.';
  $('clear').hidden = !(state.v.size || state.p.size || state.q || state.from);
  $('list').innerHTML = hits.slice(0, state.shown).map(row).join('');
  $('more').hidden = hits.length <= state.shown;
  drawPins();
  if (fit && hits.length) map.fitBounds(L.latLngBounds(hits.map(t => [t.y, t.x])).pad(.15), {maxZoom: close(), animate: !reduce});
}

// A theater's screen, to scale, with a person in front of it.
function screenArt(t, o = {}) {
  const w = t.w, h = t.h || t.w / 1.43, W = 320, k = Math.min(270 / 34, 200 / 25), sw = w * k, sh = h * k, x = (W - sw) / 2, top = 10, H = 25 * k + 24, base = H - 10, y = base - 1.2 * k - sh;
  const c = `var(${V[t.v].color})`, dig = Math.min(sh, sw / 1.9), dy = y + (sh - dig) / 2;
  const px = Math.max(12, x - 10), ph = 1.75 * k;
  let pic;
  if (t.v === 'part') pic = `<rect x="${x}" y="${y}" width="${sw}" height="${sh}" fill="${c}" opacity=".35"/><rect x="${x}" y="${dy}" width="${sw}" height="${dig}" fill="${c}"/>`;
  else if (t.v === 'lie' && sh > dig * 1.12) pic = `<rect x="${x}" y="${dy}" width="${sw}" height="${dig}" fill="${c}"/>`;
  else pic = `<rect x="${x}" y="${y}" width="${sw}" height="${sh}" fill="${c}"/>`;
  return `<svg viewBox="0 ${Math.max(0, y - top)} ${W} ${H - Math.max(0, y - top)}" role="img" aria-label="${esc(o.label || 'The screen drawn to scale beside a person')}">
  <line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="var(--rule)" stroke-width="2"/>${pic}
  <rect x="${x}" y="${y}" width="${sw}" height="${sh}" fill="none" stroke="var(--ink)" stroke-width="1.5"/>
  <g fill="var(--ink)"><circle cx="${px}" cy="${base - ph + 2}" r="2.2"/><path d="M${px - 2.6} ${base}v-${ph - 5}q2.6-2.4 5.2 0v${ph - 5}z"/></g></svg>`;
}

function shortfall(t) {
  if (!t.w || !t.h) return 0;
  return Math.round(100 * (1 - Math.min(1, t.w / 1.9 / t.h)));
}

function nearestReal(t) {
  let b = null, bd = 1e9;
  for (const r of T) if (r.v === 'real' || r.v === 'part') { const d = km(t, r); if (d < bd) { bd = d; b = r; } }
  return b && [b, bd];
}

function detail(t, move, fromHistory) {
  const was = state.sel;
  state.sel = t;
  const v = V[t.v], gap = shortfall(t);
  let say = v.say;
  if (t.v === 'lie') {
    if (t.g === 'tall') say = `The screen is the old tall shape, but the projector only fills part of it${gap ? `, leaving about ${gap}% of it empty` : ''}.`;
    else if (t.g === 'film') say = 'It does run 70mm film, but on a wide screen, so the tall picture is cropped.';
    else if (t.p.includes('gt')) say = 'It has the top laser projector, but on a wide 1.90 screen, so the tall picture is cropped.';
    else if (t.p.includes('laser')) say = 'The laser is bright and sharp, but the picture stops at 1.90, so movies made for the tall frame are cropped.';
    else if (t.p.includes('xenon')) say = 'This is the older 2K lamp system that the nickname was made for. The picture stops at 1.90.';
  }
  if (t.g === 'filmonly') say = 'It runs 70mm film on a tall screen and has no digital projector listed.';
  const art = t.w && t.v !== 'dome' ? `<figure class="screen">${screenArt(t)}<figcaption>${t.w && t.h ? `${ft(t.w)} × ${ft(t.h)} ft (${t.w} × ${t.h} m), next to a person of 5 ft 9.` : `${ft(t.w)} ft (${t.w} m) wide. The height isn’t listed, so it’s drawn at 1.43.`}${t.v === 'part' && gap ? ` The solid band is all the digital picture fills. 70mm film fills the rest.` : ''}</figcaption></figure>` : '';
  const rows = [['Projector', t.dp], ['Film projector', t.fp], ['Last 70mm', t.f && t.f + (t.fp ? '' : '. No film projector is listed now.')], ['Screen', [t.st, size(t) && !art ? size(t) : ''].filter(Boolean).join(', ') || (art ? '' : 'Size not listed')], ['Sound', t.sd]].filter(r => r[1]);
  const nr = t.v === 'lie' || t.v === 'dome' ? nearestReal(t) : null;
  const q = encodeURIComponent(`${t.o} ${t.c} ${t.k}`);
  $('detail').innerHTML = `<button id="back" type="button">‹ All theaters</button>
  <h2>${esc(t.n)}</h2><p class="where">${esc(where(t))}</p>
  <div class="verdict" style="--c:var(${v.color});--w:${v.w}"><strong>${v.name}</strong><p>${esc(say)}</p></div>${art}
  <dl>${rows.map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>
  ${nr ? `<button class="nearest" type="button" data-t="${nr[0].i}"><b>Nearest tall picture: ${esc(nr[0].n)}</b>${esc(where(nr[0]))}, ${far(nr[1], t.a || nr[0].a)}. ${nr[0].v === 'part' ? 'Tall on 70mm film only.' : 'Real IMAX.'}</button>` : ''}
  ${t.z ? `<p class="note">${esc(t.z)}</p>` : ''}
  ${t.a && !/cruise/.test(t.z || '') ? '<p class="note">The marker is at the city center. We couldn’t confirm the exact spot.</p>' : ''}
  <div class="go"><a href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">Find in Google Maps</a>${t.u ? `<a href="${esc(t.u)}" target="_blank" rel="noopener">Showtimes on imax.com</a>` : ''}</div>`;
  $('browse').hidden = true; $('detail').hidden = false; $('panel').scrollTop = 0; $('detail').focus({preventScroll: true});
  // Opening a theater adds one history step, so the phone's Back button closes it instead of leaving the site.
  if (!fromHistory) try { const link = !was && location.hash.length > 1; history[was || link ? 'replaceState' : 'pushState'](was ? history.state : link ? null : {list: 1}, '', '#' + t.i); } catch {}
  document.title = `${t.n}, ${t.c || t.k}: ${v.name}`;
  if (move) map.flyTo([t.y, t.x], Math.max(map.getZoom(), close()), {duration: .8, animate: !reduce});
  drawPins();
}
function closeDetail(fromHistory) {
  const t = state.sel; if (!t) return;
  state.sel = null; $('detail').hidden = true; $('browse').hidden = false;
  document.title = title;
  if (fromHistory !== true) try { if (history.state?.list) history.back(); else history.replaceState(null, '', location.pathname + location.search); } catch {}
  ($('list').querySelector(`[data-t="${t.i}"]`) || $('openguide')).focus({preventScroll: true});
  $('panel').scrollTop = listTop; drawPins(); home();
}
// Back to the full map, or to the search results or the area around you.
const WORLD = [[-38, -125], [62, 150]];
function home() {
  const near = state.from && [[state.from.y, state.from.x], ...hits.slice(0, 6).map(t => [t.y, t.x])];
  const b = near || (state.q && hits.length ? hits.map(t => [t.y, t.x]) : null);
  map.fitBounds(b ? L.latLngBounds(b).pad(.2) : WORLD, {maxZoom: close(), animate: !reduce});
}
const title = document.title;
let listTop = 0;
const open = (i, move, fromHistory) => { const t = T.find(x => x.i === i); if (!t) return; if (!$('browse').hidden) listTop = $('panel').scrollTop; detail(t, move, fromHistory); };

// Map
const Pin = L.CircleMarker.extend({
  _updatePath() {
    const r = this._renderer; if (!r._drawing || this._empty()) return;
    const c = r._ctx, p = this._point, o = this.options, s = this._radius, v = o.t.v;
    const w = s * 1.9, h = v === 'lie' ? w / 1.9 : w / 1.36;
    c.beginPath();
    if (v === 'dome') { c.arc(p.x, p.y + s * .45, s, Math.PI, 0); c.closePath(); } else c.rect(p.x - w / 2, p.y - h / 2, w, h);
    if (s < 4.2 && v === 'lie') { c.lineWidth = 1.4; c.strokeStyle = o.halo; c.stroke(); c.globalAlpha = o.t.a ? .65 : 1; c.fillStyle = o.color; c.fill(); c.globalAlpha = 1; }
    else if (o.t.a) { c.fillStyle = o.hole; c.fill(); c.lineWidth = Math.max(1, s * .3); c.strokeStyle = o.color; c.stroke(); }
    else { c.fillStyle = o.color; c.fill(); c.lineWidth = 1; c.strokeStyle = o.halo; c.stroke(); }
    if (o.on) { c.beginPath(); c.arc(p.x, p.y, s * 2, 0, 7); c.lineWidth = 3; c.strokeStyle = o.ink; c.stroke(); }
  }
});
let linked = null; // the theater a direct link opened, until the street map is ready to zoom into
let pins, pinCanvas, base, labels, places = [], tiles = false;
// Without street tiles there is nothing to see up close, so stay further out.
const close = () => tiles ? 12 : 7;
const css = n => { const e = document.createElement('i'); e.style.color = `var(${n})`; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
const radius = t => { const r = Math.min(10, 2.9 + Math.max(0, map.getZoom() - 2) * 1.05); return t.v === 'lie' ? r : r * 1.4 + 1; };
function drawPins() {
  if (!pins) return;
  pins.clearLayers();
  const col = {}; for (const v in V) col[v] = css(V[v].color);
  const hole = css('--bg'), halo = css('--edge'), ink = css('--ink');
  const list = [...hits].sort((a, b) => order[b.v] - order[a.v]);
  if (state.sel && !list.includes(state.sel)) list.push(state.sel);
  for (const t of list) new Pin([t.y, t.x], {renderer: pinCanvas, radius: radius(t), t, color: col[t.v], hole, halo, ink, on: t === state.sel}).addTo(pins);
}
let world = null;
function drawBase() {
  const w = world; if (!w) return;
  const land = css('--land'), edge = css('--edge'), line = css('--line'), sea = css('--sea');
  base.clearLayers();
  const flip = r => r.map(c => [c[1], c[0]]), renderer = L.canvas({pane: 'base', padding: .4}), o = {renderer, interactive: false, smoothFactor: .7};
  L.polygon(w.land.map(p => p.map(flip)), {...o, color: edge, weight: 1, fillColor: land, fillOpacity: 1}).addTo(base);
  L.polyline(w.lines.map(flip), {...o, color: line, weight: .8}).addTo(base);
  L.polygon(w.lakes.map(p => p.map(flip)), {...o, stroke: false, fillColor: sea, fillOpacity: 1}).addTo(base);
}
function drawLabels() {
  labels.clearLayers();
  const z = map.getZoom(); if (z < 3.5 || (tiles && z >= 8)) return;
  const b = map.getBounds(), used = [], max = z < 4.5 ? 1 : z < 5.5 ? 3 : z < 6.5 ? 5 : 9;
  for (const [n, y, x, k] of places) {
    if (k > max) break;
    if (!b.contains([y, x])) continue;
    const p = map.latLngToContainerPoint([y, x]);
    if (used.some(u => Math.abs(u.x - p.x) < 95 && Math.abs(u.y - p.y) < 26)) continue;
    used.push(p);
    L.marker([y, x], {interactive: false, keyboard: false, pane: 'names', icon: L.divIcon({className: 'place', iconSize: [0, 0], html: `<span>${esc(n)}</span>`})}).addTo(labels);
    if (used.length > 40) break;
  }
}
function startMap() {
  map = L.map('map', {zoomSnap: .5, minZoom: .5, maxZoom: 9, zoomControl: false, worldCopyJump: false, maxBounds: [[-70, -215], [86, 215]], maxBoundsViscosity: .8, attributionControl: true});
  map.attributionControl.setPrefix(false).addAttribution('r/IMAX, Overture, GeoNames, Natural Earth');
  L.control.zoom({position: 'bottomleft'}).addTo(map);
  map.createPane('base').style.zIndex = 150; map.createPane('names').style.zIndex = 380; map.createPane('pins').style.zIndex = 450;
  base = L.layerGroup().addTo(map); labels = L.layerGroup().addTo(map); pins = L.featureGroup().addTo(map);
  pinCanvas = L.canvas({pane: 'pins', padding: .3, tolerance: matchMedia('(pointer:coarse)').matches ? 9 : 3});
  map.fitBounds(WORLD, {animate: false});
  map.on('zoomend', drawPins).on('moveend', drawLabels);
  // One handler for every tap: the nearest marker under the finger, or empty map, which closes the open theater.
  const reach = matchMedia('(pointer:coarse)').matches ? 16 : 5;
  map.on('click', e => {
    const at = map.mouseEventToLayerPoint(e.originalEvent); let hit = null, best = 1e9;
    pins.eachLayer(l => { const d = l._point.distanceTo(at) - l._radius; if (d < reach && d < best) { best = d; hit = l.options.t; } });
    if (hit) open(hit.i); else if (state.sel) closeDetail();
  });
  const tip = L.tooltip({direction: 'top', offset: [0, -8]});
  if (matchMedia('(hover:hover)').matches) pins.on('mouseover', e => { const t = e.layer.options.t; tip.setLatLng([t.y, t.x]).setContent(`${esc(t.n)}<br>${V[t.v].name}`).addTo(map); }).on('mouseout', () => tip.remove());
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { drawBase(); drawPins(); });
  new MutationObserver(() => { drawBase(); drawPins(); }).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
  new ResizeObserver(() => map.invalidateSize()).observe($('mapwrap'));
  // Street tiles when zoomed in, only where the page is allowed to load them.
  const url = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', probe = new Image;
  probe.onload = () => { tiles = true; map.setMaxZoom(17); if (linked && linked === state.sel) map.setView([linked.y, linked.x], close(), {animate: false}); L.tileLayer(url, {minZoom: 8, maxZoom: 17, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map); drawLabels(); };
  probe.src = 'https://tile.openstreetmap.org/0/0/0.png';
}

// Guide
function guide() {
  const box = (x, y, w, h, a) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${a}/>`;
  const wide = 330, full = wide / 1.43, short = wide / 1.9, off = (full - short) / 2;
  $('compare').innerHTML = `<svg viewBox="0 0 520 ${full + 4}" role="img" aria-label="A 1.90 picture laid over a 1.43 picture of the same width. The 1.90 one is about a quarter shorter.">
  ${box(2, 2, wide, full, 'fill="var(--real)"')}${box(2, 2 + off, wide, short, 'fill="var(--lie)"')}
  <path fill="none" stroke="var(--ink)" stroke-width="2" d="M348 2v${full}M342 2h12M342 ${full + 2}h12M438 ${2 + off}v${short}M432 ${2 + off}h12M432 ${2 + off + short}h12"/>
  <g font-size="25" font-weight="700"><text x="358" y="${full / 2 - 2}">1.43</text><text x="448" y="${full / 2 - 2}">1.90</text></g>
  <g font-size="19"><text x="358" y="${full / 2 + 22}">real</text><text x="448" y="${full / 2 + 22}">LieMAX</text></g></svg>
  <figcaption>Two pictures of the same width. The red strips at the top and bottom are what a 1.90 theater leaves out, about 25% of the tall frame.</figcaption>`;
  $('rule').innerHTML = Object.keys(V).map(v => `<div>${shape(v)}<dt>${V[v].name}</dt><dd>${V[v].rule}</dd></div>`).join('');
  const lie = T.filter(t => t.v === 'lie'), top = t => ['gt', 'laser', 'xenon'].find(p => t.p.includes(p));
  if ($('rank')) $('rank').innerHTML = [
    ['gt', 'GT laser on a wide screen', 'Two 4K laser projectors, the same system the real ones use. Only the screen holds it back.'],
    ['laser', 'Laser', 'One 4K laser projector. Brighter and sharper than xenon.'],
    ['xenon', 'Xenon', 'Two older 2K projectors lit by lamps. The most common kind.']
  ].map(([p, name, say]) => `<li><b>${name}</b><span>${say}</span><small>${lie.filter(t => top(t) === p).length.toLocaleString()} theaters</small></li>`).join('');
  const cut = lie.filter(t => t.p.includes('film')).map(t => esc(t.n.replace(/ IMAX$/, '')));
  const med = f => { const a = T.filter(t => t.w && t.h && f(t)), m = k => a.map(t => t[k]).sort((x, y) => x - y)[a.length >> 1]; return {w: m('w'), h: m('h')}; };
  const F = [
    ['70mm film', 'film', {...med(t => t.p.includes('film') && t.v !== 'dome' && t.st === '1.43 tall'), v: 'real'}, 'The original. The film runs sideways through the projector, and each frame is 15 holes long and roughly nine times the size of a regular 35mm frame. That’s why it’s also called 15/70. It fills a full 1.43 screen.' + (cut.length ? ` On a wide 1.90 screen the top and bottom get cropped, as at ${cut.slice(0, 3).join(' and ')}.` : ''), 'Look for “IMAX 70mm” in the showtime. The same theater often runs digital on other days.'],
    ['GT laser', 'gt', {...med(t => t.p.includes('gt') && t.v === 'real'), v: 'real'}, 'Two 4K laser projectors working together, first installed in December 2014. It’s the only digital IMAX system that can fill a flat 1.43 screen.', 'A “with Laser” label doesn’t tell you which laser it is. Some GT projectors also sit in front of wide 1.90 screens, and those count as LieMAX here.'],
    ['Laser', 'laser', {...med(t => t.v === 'lie' && t.p.includes('laser')), v: 'lie'}, 'One 4K laser projector, made for regular multiplexes from 2018. Fans call it CoLa, for commercial laser. A cheaper version called XT came in 2021. Both stop at 1.90.', 'It’s brighter and sharper than xenon, and it’s what most “IMAX with Laser” signs mean.'],
    ['Xenon', 'xenon', {...med(t => t.v === 'lie' && t.p.includes('xenon')), v: 'lie'}, 'Two 2K projectors lit by xenon lamps, from 2008. This system put IMAX into ordinary multiplexes, and the LieMAX nickname took off a year later when fans noticed how much smaller the screens were.', 'If the listing says plain “IMAX” with no mention of laser or 70mm, it’s probably this.'],
    ['Dome', 'dome', null, 'Called OMNIMAX when it opened in San Diego in 1973. A fisheye lens throws the picture onto a tilted dome that fills your side vision. Some domes still run film and others have switched to laser.', 'You’ll find them in science museums, usually showing documentaries.']
  ];
  const n = {dome: T.filter(t => t.v === 'dome').length}; for (const p in P) n[p] = T.filter(t => t.p.includes(p)).length;
  $('formats').innerHTML = F.map(([name, k, t, a, b]) => `<section>${t ? screenArt(t, {label: `Typical ${name} screen beside a person`}) : '<svg viewBox="0 0 320 170" role="img" aria-label="A dome screen over tilted seats"><path d="M40 150a120 120 0 0 1 240 0z" fill="var(--dome)"/><path d="M86 150l120-44v44z" fill="var(--ink)"/><line x1="0" x2="320" y1="151" y2="151" stroke="var(--rule)" stroke-width="2"/></svg>'}<div><h4>${name}</h4><p>${a}</p><p class="spot">${b}</p><p class="spot">${n[k].toLocaleString()} on this map${t ? `. A typical screen is ${US ? `${ft(t.w)} × ${ft(t.h)} ft` : `${t.w} × ${t.h} m`}, drawn to scale here` : ''}.</p></div></section>`).join('');
  $('synced').textContent = new Date(sync.synced).toLocaleDateString(undefined, {year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'});
  $('fixes').textContent = `${sync.exact.toLocaleString()} of ${sync.total.toLocaleString()} theaters have an exact location. The other ${(sync.total - sync.exact).toLocaleString()}, most of them in China, sit at the city center. ${sync.widths} screens were listed narrower than they are tall, almost certainly from a missing digit, so we corrected the width and say so on each one.`;
}

// Events
const toggle = (set, x) => { set.has(x) ? set.delete(x) : set.add(x); state.shown = 40; render(); };
$('tiles').onclick = e => { const b = e.target.closest('[data-v]'); if (b) toggle(state.v, b.dataset.v); };
$('chips').onclick = e => { const b = e.target.closest('[data-p]'); if (b) toggle(state.p, b.dataset.p); };
$('panel').addEventListener('click', e => { if (e.target.closest('#back')) return closeDetail(); const b = e.target.closest('[data-t]'); if (b) open(b.dataset.t, true); });
$('more').onclick = () => { state.shown += 80; render(); };
let wait;
$('q').oninput = () => { clearTimeout(wait); wait = setTimeout(() => { state.q = fold($('q').value); state.shown = 40; $('msg').hidden = true; render(!!state.q); }, 180); };
$('find').onsubmit = e => { e.preventDefault(); $('q').blur(); };
$('clear').onclick = () => { state.v.clear(); state.p.clear(); state.q = ''; state.from = null; $('q').value = ''; $('msg').hidden = true; state.shown = 40; render(); home(); $('q').focus({preventScroll: true}); };
const tell = s => { $('msg').textContent = s; $('msg').hidden = false; };
$('near').onclick = () => {
  const no = () => tell('Your browser didn’t share a location. Type your city in the search box instead.');
  if (!navigator.geolocation) return no();
  tell('Finding you');
  navigator.geolocation.getCurrentPosition(p => {
    state.from = {y: p.coords.latitude, x: p.coords.longitude}; state.q = ''; $('q').value = ''; state.shown = 40; render();
    const r = nearestReal(state.from); tell(`Nearest tall picture: ${r[0].n}, ${far(r[1], r[0].a)} away.${r[0].v === 'part' ? ' Tall on 70mm film only.' : ''}`);
    home();
  }, no, {timeout: 12000, maximumAge: 6e5});
};
$('grow').onclick = () => { state.big = !state.big; $('app').classList.toggle('big', state.big); $('grow').textContent = state.big ? 'Smaller map' : 'Bigger map'; $('grow').setAttribute('aria-pressed', state.big); };
const showGuide = () => { $('guide').showModal(); $('guide').scrollTop = 0; };
$('openguide').onclick = showGuide; $('openguide2').onclick = showGuide;
$('closeguide').onclick = () => $('guide').close();
$('guide').onclick = e => { if (e.target === $('guide')) $('guide').close(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('detail').hidden && !$('guide').open) closeDetail(); });
const follow = () => { const i = location.hash.slice(1); if (!i) closeDetail(true); else if (i !== state.sel?.i) open(i, true, true); };
addEventListener('popstate', follow); addEventListener('hashchange', follow);

const get = u => fetch(u).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
const failed = e => { $('loading').textContent = 'The map data didn’t load. Reload the page to try again.'; console.error(e); };
// The theater list is much smaller than the map shapes, so it goes up first.
const shapes = get('data/world.json'); shapes.catch(() => {});
get('data/theaters.json').then(d => {
  sync = d[0]; T = d.slice(1);
  for (const t of T) { t.p ||= []; countries.add(t.fk = fold(t.k)); t.s = ' ' + fold([t.o, t.c, t.r, REGION[t.cc]?.[t.r], t.k, t.kk, t.cc].filter(Boolean).join(' ')); }
  startMap(); render(); guide();
  if (location.hash.length > 1) { open(location.hash.slice(1), true); linked = state.sel; }
  return shapes;
}).then(w => { world = w; places = w.places; drawBase(); drawLabels(); $('loading').remove(); }).catch(failed);
}
