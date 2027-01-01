/* Barra degli strumenti, colori e pannello dei simboli completo. */
const tb = $('toolbar');
// Etichette brevi: l'icona da sola non basta a capire lo strumento.
const LABEL = { open: 'Maps', img: 'Image', pan: 'Move', text: 'Text', num: 'Number', wp: 'Point', sym: 'Units', meas: 'Bearing', ping: 'Ping', eraser: 'Erase', draw: 'Pen, shapes', here: 'I am here', color: 'Color', size: 'Size', nl: '9-line', menu: 'Menu' };
let tbox = tb; // gruppo in cui finisce il prossimo pulsante
function mk(id, html, title, fn) {
  const b = document.createElement('button');
  b.id = 'b-' + id; b.type = 'button'; b.title = title; b.innerHTML = html; b.onclick = fn;
  if (LABEL[id]) { const t = document.createElement('span'); t.className = 'tl'; t.textContent = LABEL[id]; b.appendChild(t); }
  tbox.appendChild(b); return b;
}
function group(title, cls) { const g = document.createElement('div'); g.className = 'tg ' + (cls || ''); if (title) { const h = document.createElement('div'); h.className = 'th'; h.textContent = title; g.appendChild(h); } tb.appendChild(g); tbox = g; }
const svg = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;

const tool1 = (t, title) => mk(t, svg(ICONS[t]), title, () => setTool(t));
group('Map');
tool1('pan', 'Move / select');
mk('open', svg(ICONS.open), 'Maps', () => openSide('mp'));
group('Mark');
tool1('sym', 'Units and vehicles'); tool1('wp', 'Point of interest'); tool1('here', 'Show the squad where you are'); tool1('ping', 'Flash a spot for everyone'); tool1('meas', 'Measure bearing');
group('Draw');
const DRAWS = [['pen', 'Pen'], ['hl', 'Highlighter'], ['conn', 'Connector'], ['shape', 'Shapes'], ['note', 'Sticky note'], ['frame', 'Frame'], ['fire', 'Fire arc'], ['lasso', 'Lasso select']];
const DOPT = ['pen', 'shape', 'conn'];
let lastDraw = 'pen';
const drawBtn = mk('draw', svg(ICONS.pen), 'Drawing', () => {
  const db = $('drawbar'), was = db.classList.contains('open');
  if (!DRAWS.some(d => d[0] === tool)) setTool(lastDraw);
  $('palette').classList.remove('open'); $('menu').classList.remove('open'); closeSym();
  db.classList.toggle('open', !was); popAt(db, drawBtn);
});
tool1('text', 'Text'); tool1('num', 'Number badge');
mk('img', svg(ICONS.img), 'Add image', () => { if (!lockedOut()) $('imgFile').click(); });
tool1('eraser', 'Erase');
const dTools = document.createElement('div'), dOpts = document.createElement('div');
dTools.className = dOpts.className = 'drow'; dOpts.id = 'dopts';
$('drawbar').append(dTools, dOpts);
DRAWS.forEach(([t, title]) => {
  const b = document.createElement('button'); b.id = 'b-' + t; b.title = title; b.innerHTML = svg(ICONS[t]);
  b.onclick = () => { setTool(t); if (DOPT.includes(t)) { $('drawbar').classList.add('open'); popAt($('drawbar'), drawBtn); } };
  dTools.appendChild(b);
});
let fillOn = false;
try { fillOn = localStorage.getItem('atak-fill') === '1'; } catch (e) {}
const opt = { shape: 'rect', cs: 's', h0: false, h1: true, dash: false, smart: false };
try { const o = JSON.parse(localStorage.getItem('atak-dopt') || '{}'); if (o && typeof o === 'object') Object.keys(opt).forEach(k => { if (typeof o[k] === typeof opt[k]) opt[k] = o[k]; }); } catch (e) {}
if (!SHK.includes(opt.shape)) opt.shape = 'rect';
if (!['s', 'e', 'c'].includes(opt.cs)) opt.cs = 's';
const saveOpt = () => { try { localStorage.setItem('atak-dopt', JSON.stringify(opt)); localStorage.setItem('atak-fill', fillOn ? '1' : ''); } catch (e) {} };
const FILL_SVG = '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2" style="fill:currentColor;fill-opacity:.35"/></svg>';
function paintOpts() {
  dOpts.textContent = '';
  const add = (ic, title, on, fn) => { const b = document.createElement('button'); b.title = title; b.innerHTML = ic.startsWith('<') ? ic : svg(ic); b.classList.toggle('on', !!on); b.onclick = () => { fn(); saveOpt(); paintOpts(); }; dOpts.appendChild(b); };
  const gap = () => dOpts.appendChild(document.createElement('i'));
  if (tool === 'pen') add(ICONS.smart, 'Smart shapes', opt.smart, () => { opt.smart = !opt.smart; });
  if (tool === 'shape') {
    SHK.forEach(k => add(ICONS['s_' + k], SHN[k], opt.shape === k, () => { opt.shape = k; }));
    gap(); add(FILL_SVG, 'Fill', fillOn, () => { fillOn = !fillOn; }); add(ICONS.dash, 'Dashed', opt.dash, () => { opt.dash = !opt.dash; });
  }
  if (tool === 'conn') {
    [['s', 'Straight'], ['e', 'Elbow'], ['c', 'Curved']].forEach(([k, n]) => add(ICONS['c_' + k], n, opt.cs === k, () => { opt.cs = k; }));
    gap(); add(ICONS.h0, 'Start arrow', opt.h0, () => { opt.h0 = !opt.h0; }); add(ICONS.h1, 'End arrow', opt.h1, () => { opt.h1 = !opt.h1; }); add(ICONS.dash, 'Dashed', opt.dash, () => { opt.dash = !opt.dash; });
  }
}
group('', 'tr');
mk('color', '<i></i>', 'Color', () => { $('menu').classList.remove('open'); $('drawbar').classList.remove('open'); closeSym(); $('palette').classList.toggle('open'); popAt($('palette'), $('colorBtn')); });
mk('size', '<i></i>', 'Size', () => { si = (si + 1) % SIZES.length; paintSize(); });
group('', 'tr');
mk('undo', svg(ICONS.undo), 'Undo', () => undo());
mk('redo', svg(ICONS.redo), 'Redo', () => redo());
mk('clear', svg(ICONS.clear), 'Clear', () => hostOnly() ? toast('Only the host can clear the room') : room && items.length ? confirmTap('clear', clearAll) : clearAll());
group('');
mk('nl', svg(ICONS.nl), '9-lines and notes', () => nlOpen(!$('nl').classList.contains('open')));
mk('menu', svg(ICONS.menu), 'Menu', () => { if (typeof closeSide === 'function') closeSide(); $('palette').classList.remove('open'); $('drawbar').classList.remove('open'); $('numbar').classList.remove('open'); closeSym(); $('menu').classList.toggle('open'); if ($('menu').classList.contains('open')) buildLegend(); });
// Su web la barra sta a sinistra: larga con i nomi, stretta con le sole icone.
const NELLA_RADIO = window.parent !== window; if (NELLA_RADIO) document.documentElement.classList.add('inradio');
const tbSmall = () => NELLA_RADIO || innerWidth <= 760; // dentro la radio si parte sempre da poche icone
const tbTog = document.createElement('button'); tbTog.id = 'tbTog'; tbTog.type = 'button'; tbTog.innerHTML = NELLA_RADIO ? svg('M5 12h.01M12 12h.01M19 12h.01') + svg('M6 15l6-6 6 6') : svg(ICONS.side); tb.prepend(tbTog);
function tbSize(min, keep) { const s = $('stage'); s.classList.toggle('tbmin', min); s.classList.toggle('tbover', !min && tbSmall()); tbTog.title = NELLA_RADIO ? (min ? 'All tools' : 'Fewer tools') : min ? 'Show names' : 'Icons only'; if (keep) { try { localStorage.setItem('squad-tb', min ? '1' : '0'); } catch (e) {} } }
tbTog.onclick = () => tbSize(!$('stage').classList.contains('tbmin'), !tbSmall());
{ let m = tbSmall(); try { if (!m) m = localStorage.getItem('squad-tb') === '1'; } catch (e) {} if (!IS_ELECTRON) tbSize(m); }
addEventListener('resize', () => { if (!IS_ELECTRON && tbSmall() && !$('stage').classList.contains('tbmin')) tbSize(true); });
// Sfumatura in fondo quando ci sono altri pulsanti da scorrere.
const tbMore = () => tb.classList.toggle('more', tb.scrollTop + tb.clientHeight < tb.scrollHeight - 6);
tb.addEventListener('scroll', tbMore, { passive: true }); new ResizeObserver(tbMore).observe(tb);
tb.addEventListener('click', e => { if (tbSmall() && e.target.closest('.tg button')) tbSize(true); });
if (NELLA_RADIO) tb.addEventListener('click', e => { if (e.target.closest('#b-draw')) tbSize(true); }, true); // prima si stringe, poi il riquadro dei disegni si apre accanto
if (NELLA_RADIO) addEventListener('pointerdown', e => { if (!$('stage').classList.contains('tbmin') && !tb.contains(e.target)) tbSize(true); }, true);
// Apre un riquadro accanto al pulsante che lo comanda.
function popAt(p, b) {
  if (IS_ELECTRON || !p.classList.contains('open')) return;
  const s = $('stage').getBoundingClientRect(), r = b.getBoundingClientRect(); p.style.top = '0px'; p.style.top = Math.max(52, Math.min(r.top - s.top - 4, s.height - p.offsetHeight - 12)) + 'px';
}
$('b-color').id = 'colorBtn'; $('b-size').id = 'sizeBtn';

let legendDone = false;
function thumb(w, h, fn) {
  const cv = document.createElement('canvas'), r = window.devicePixelRatio || 1;
  cv.width = w * r; cv.height = h * r; cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const x = cv.getContext('2d'); x.scale(r, r); fn(x, w, h); return cv;
}
function buildLegend() {
  const L = $('legend');
  if (legendDone || !MS) return;
  legendDone = true;
  const add = (cls, cv, text) => { const d = document.createElement('div'); d.className = cls; d.appendChild(cv); if (text) { const t = document.createElement('span'); t.textContent = text; d.appendChild(t); } L.appendChild(d); return d; };
  const fr = document.createElement('div'); fr.className = 'lgfr';
  fr.appendChild(document.createElement('span'));
  ['Ground', 'Sea', 'Air', 'Subsurface'].forEach(n => { const h = document.createElement('span'); h.className = 'lgh'; h.textContent = n; fr.appendChild(h); });
  SI.forEach(([si, name]) => {
    const n = document.createElement('span'); n.textContent = name; n.style.justifySelf = 'start'; fr.appendChild(n);
    ['10', '30', '01', '35'].forEach(set => fr.appendChild(thumb(40, 34, (x, w, h) => drawThumb(x, { sidc: sidc20(si, set), std: '2525' }, w, h))));
  });
  L.appendChild(fr);
  const item = (f, name) => add('lg', thumb(34, 30, (x, w, h) => drawThumb(x, { sidc: sidc20('3', '10', Object.assign({ icon: '121100' }, f)), std: '2525' }, w, h)), name);
  ECHS.slice(1).forEach(([c, n]) => item({ amp: c }, n));
  HQTFD.slice(1).forEach(([c, n]) => item({ hqtfd: c }, n));
  STATUS.slice(1).forEach(([c, n]) => item({ status: c }, n));
  CTX.slice(1).forEach(([c, n]) => item({ ctx: c }, n));
}

const sp = $('sympanel');
const SB = { std: '2525', ctx: '0', si: '3', set: '10', status: '0', hqtfd: '0', amp: '00', icon: '121100', m1: '00', m2: '00',
  o: { colorMode: 'palette', fill: true, frame: true, icon: true, stack: 1, reinforcedReduced: '' } };
let sbEdit = null, sbBefore = null, sbBuilt = false, sbUpdT = 0;
const sbSidc = () => sidc20(SB.si, SB.set, SB);
function sbItem() {
  const o = {};
  Object.keys(SB.o).forEach(k => { if (SB.o[k] !== '' && SB.o[k] !== undefined) { if (isBad(String(SB.o[k]))) { toast('That text is not allowed'); return; } o[k] = SB.o[k]; } });
  return { sidc: sbSidc(), std: SB.std, o: clone(o) };
}
const E = {};
function mkEl(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
function field(label, el) { const f = mkEl('label', 'sb-f'); f.appendChild(mkEl('span', '', label)); f.appendChild(el); return f; }
function mkSelect(opts, val, on) {
  const e = document.createElement('select');
  opts.forEach(([v, n]) => { const o = document.createElement('option'); o.value = v; o.textContent = n; e.appendChild(o); });
  e.value = val; e.onchange = () => on(e.value); return e;
}
function fillSelect(e, opts, val, grouped) {
  e.innerHTML = '';
  let g = null, gname = null;
  opts.forEach(o => {
    const cat = grouped ? o[2] : '';
    if (cat !== gname) { gname = cat; g = cat ? document.createElement('optgroup') : null; if (g) { g.label = cat; e.appendChild(g); } }
    const op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; (g || e).appendChild(op);
  });
  e.value = opts.some(o => o[0] === val) ? val : (opts[0] ? opts[0][0] : '');
}
function sbData() { return (SD[SB.std] || {})[SB.set] || { i: [], a: [], b: [] }; }
function sbDirty() {
  if (sbEdit) {
    const n = sbItem();
    sbEdit.sidc = n.sidc; sbEdit.std = n.std; sbEdit.o = n.o;
    draw();
    clearTimeout(sbUpdT); sbUpdT = setTimeout(() => { pushUpd(sbEdit); save(); }, 350);
  }
  sbPreview();
}
function sbPreview() {
  const it = sbItem();
  const cv = E.prev, x = cv.getContext('2d'), r = window.devicePixelRatio || 1;
  x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, cv.width, cv.height);
  drawThumb(x, it, cv.width / r, cv.height / r);
  E.code.textContent = it.sidc;
}
function sbIcons() {
  const q = E.q.value.trim().toLowerCase(), list = sbData().i.filter(e => !q || e[1].toLowerCase().includes(q) || e[0].includes(q)).slice(0, 150);
  E.list.innerHTML = '';
  if (E.io) E.io.disconnect();
  E.io = new IntersectionObserver(es => es.forEach(en => {
    if (!en.isIntersecting) return;
    const d = en.target; E.io.unobserve(d);
    d.prepend(thumb(34, 30, (x, w, h) => drawThumb(x, { sidc: sidc20(SB.si, SB.set, { icon: d.dataset.c, ctx: SB.ctx }), std: SB.std }, w, h)));
  }), { root: E.list });
  list.forEach(([c, n]) => {
    const d = mkEl('div', 'sb-row' + (c === SB.icon ? ' on' : ''));
    d.dataset.c = c; d.appendChild(mkEl('span', '', n));
    d.onclick = () => { SB.icon = c; E.list.querySelectorAll('.on').forEach(e => e.classList.remove('on')); d.classList.add('on'); sbDirty(); };
    E.list.appendChild(d); E.io.observe(d);
  });
}
function sbSet() {
  const d = sbData(), amps = AMP_SETS[SB.set];
  if (!d.i.some(e => e[0] === SB.icon)) SB.icon = d.i.length ? d.i[0][0] : '000000';
  fillSelect(E.m1, [['00', 'Unspecified']].concat(d.a.filter(m => m[0] !== '00')), SB.m1, true); SB.m1 = E.m1.value;
  fillSelect(E.m2, [['00', 'Unspecified']].concat(d.b.filter(m => m[0] !== '00')), SB.m2, true); SB.m2 = E.m2.value;
  if (amps) { fillSelect(E.amp, amps, SB.amp); SB.amp = E.amp.value; } else { fillSelect(E.amp, [['00', 'Not available']], '00'); SB.amp = '00'; }
  E.amp.disabled = !amps;
  E.m1.disabled = d.a.length < 2; E.m2.disabled = d.b.length < 2;
  sbIcons();
}
function sbSync() {
  E.std.value = SB.std; E.ctx.value = SB.ctx; E.si.value = SB.si; E.set.value = SB.set; E.status.value = SB.status; E.hqtfd.value = SB.hqtfd;
  sbSet();
  E.m1.value = SB.m1; E.m2.value = SB.m2; E.amp.value = SB.amp;
  E.cm.value = SB.o.colorMode || 'palette'; E.fill.checked = SB.o.fill !== false; E.frame.checked = SB.o.frame !== false; E.icon.checked = SB.o.icon !== false;
  E.stack.value = String(SB.o.stack || 1); E.rr.value = SB.o.reinforcedReduced || '';
  TEXT_KEYS.forEach(([k]) => { E['t_' + k].value = SB.o[k] === undefined ? '' : SB.o[k]; });
  sbPreview();
}
function sbBuild() {
  if (sbBuilt) return;
  sbBuilt = true;
  const setOpts = () => Object.keys(SD[SB.std] || {}).map(k => [k, SD[SB.std][k].n]);
  const on = k => v => { SB[k] = v; sbDirty(); };
  const head = mkEl('div', 'sb-head');
  E.prev = document.createElement('canvas'); E.prev.width = 150 * (window.devicePixelRatio || 1); E.prev.height = 96 * (window.devicePixelRatio || 1); E.prev.style.width = '150px'; E.prev.style.height = '96px';
  head.appendChild(E.prev); E.code = mkEl('div', 'sb-code'); head.appendChild(E.code);
  sp.appendChild(head);
  const g = mkEl('div', 'sb-grid'); sp.appendChild(g);
  E.std = mkSelect([['2525', 'MIL-STD-2525D'], ['APP6', 'APP-6D']], SB.std, v => { SB.std = v; fillSelect(E.set, setOpts(), SB.set); SB.set = E.set.value; sbSet(); sbDirty(); });
  E.ctx = mkSelect(CTX, SB.ctx, on('ctx')); E.si = mkSelect(SI, SB.si, on('si'));
  E.set = mkSelect(setOpts(), SB.set, v => { SB.set = v; SB.icon = ''; SB.m1 = SB.m2 = SB.amp = '00'; sbSet(); sbDirty(); });
  E.status = mkSelect(STATUS, SB.status, on('status')); E.hqtfd = mkSelect(HQTFD, SB.hqtfd, on('hqtfd'));
  E.amp = mkSelect(ECHS, SB.amp, on('amp'));
  E.m1 = mkSelect([['00', 'Unspecified']], '00', on('m1')); E.m2 = mkSelect([['00', 'Unspecified']], '00', on('m2'));
  const oo = (k, f) => v => { SB.o[k] = f ? f(v) : v; sbDirty(); };
  E.cm = mkSelect(COLOR_MODES, SB.o.colorMode, oo('colorMode'));
  E.stack = mkSelect([1, 2, 3, 4, 5, 6].map(n => [String(n), String(n)]), '1', oo('stack', Number));
  E.rr = mkSelect(RR, '', oo('reinforcedReduced'));
  [['Standard', E.std], ['Context', E.ctx], ['Affiliation', E.si], ['Symbol set', E.set], ['Status', E.status], ['Headquarters / task force', E.hqtfd],
   ['Echelon / mobility', E.amp], ['Modifier 1', E.m1], ['Modifier 2', E.m2], ['Reinforced / reduced', E.rr], ['Stack', E.stack], ['Colors', E.cm]]
    .forEach(([l, e]) => g.appendChild(field(l, e)));
  const chk = mkEl('div', 'sb-chk'); sp.appendChild(chk);
  [['fill', 'Fill'], ['frame', 'Frame'], ['icon', 'Icon']].forEach(([k, l]) => {
    const lb = mkEl('label'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = true; cb.onchange = () => { SB.o[k] = cb.checked; sbDirty(); };
    E[k] = cb; lb.appendChild(cb); lb.appendChild(mkEl('span', '', l)); chk.appendChild(lb);
  });
  E.q = document.createElement('input'); E.q.type = 'search'; E.q.placeholder = 'Search symbols'; E.q.className = 'sb-q'; E.q.oninput = sbIcons;
  sp.appendChild(E.q);
  E.list = mkEl('div', 'sb-list'); sp.appendChild(E.list);
  const det = mkEl('details', 'sb-txt'); det.appendChild(mkEl('summary', '', 'Text'));
  const tg = mkEl('div', 'sb-grid'); det.appendChild(tg);
  TEXT_KEYS.forEach(([k, l]) => {
    const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 60; inp.oninput = () => { SB.o[k] = inp.value; sbDirty(); };
    inp.onkeydown = e => e.stopPropagation(); E['t_' + k] = inp; tg.appendChild(field(l, inp));
  });
  sp.appendChild(det);
  E.q.onkeydown = e => e.stopPropagation();
  sbSet();
}
function openSym(edit) {
  sbBuild();
  $('palette').classList.remove('open'); $('menu').classList.remove('open');
  if (edit) {
    const m = /^10(\d)(\d)(\d\d)(\d)(\d)(\d\d)(\d{6})(\d\d)(\d\d)$/.exec(edit.sidc);
    if (!m) return;
    sbEdit = edit; sbBefore = clone(edit);
    Object.assign(SB, { ctx: m[1], si: m[2], set: m[3], status: m[4], hqtfd: m[5], amp: m[6], icon: m[7], m1: m[8], m2: m[9], std: edit.std || '2525' });
    SB.o = Object.assign({ colorMode: 'palette', fill: true, frame: true, icon: true, stack: 1, reinforcedReduced: '' }, edit.o || {});
    fillSelect(E.set, Object.keys(SD[SB.std] || {}).map(k => [k, SD[SB.std][k].n]), SB.set);
  } else { sbEdit = null; sbBefore = null; }
  sp.classList.add('open');
  sbSync();
}
function closeSym() {
  clearTimeout(sbUpdT);
  if (sbEdit) {
    if (JSON.stringify(sbBefore) !== JSON.stringify(sbEdit)) { record({ t: 'mod', it: sbEdit, before: sbBefore }); pushUpd(sbEdit); save(); }
    sbEdit = null; sbBefore = null;
  }
  sp.classList.remove('open');
}
$('b-sym').onclick = () => {
  const was = tool === 'sym', open = sp.classList.contains('open') && !sbEdit;
  setTool('sym');
  if (was && open) closeSym(); else openSym(null);
};

COLORS.forEach(col => {
  const s = document.createElement('div');
  s.className = 'sw'; s.style.background = col; s.dataset.c = col;
  s.onclick = () => {
    color = col; paintColor(); $('palette').classList.remove('open');
    if (tool === 'pan' && sel && sel.type !== 'sym' && sel.color !== col && !ro()) { const before = clone(sel); sel.color = col; record({ t: 'mod', it: sel, before }); pushUpd(sel); save(); draw(); }
    if (tool === 'pan' && multi.length && !ro()) { const list = multi.filter(i => i.type !== 'sym' && i.type !== 'img' && i.color !== col).map(it => ({ it, before: clone(it) })); list.forEach(x => { x.it.color = col; pushUpd(x.it); }); if (list.length) { record({ t: 'mods', list }); save(); draw(); } }
  };
  $('palette').appendChild(s);
});

const MOD = /Mac/i.test(navigator.platform) ? 'Cmd' : 'Ctrl';
const TOUCH = matchMedia('(pointer: coarse)').matches;
const BINDS = IS_ELECTRON ? [
  ['Click-through on / off', MOD + '+Shift+A'],
  ['Show / hide', MOD + '+Shift+H'],
  ['Scale', MOD + '+Shift+Up / Down'],
  ['UI size', MOD + '+Shift+Plus / Minus'],
  ['Opacity', MOD + '+Shift+Left / Right'],
  ['Quit', MOD + '+Shift+Q'],
  ['Undo', MOD + '+Z'],
  ['Redo', MOD + '+Y'],
  ['Paste map', MOD + '+V'],
  ['Move / scale item', 'Move tool, click it'],
  ['Measure bearing', 'Measure tool, click two points'],
  ['Ping', 'Ping tool, click a spot'],
  ['Zoom map', 'Scroll'],
  ['Rotate map', 'Alt+scroll or ↺ ↻'],
  ['North up', 'Tap the compass'],
  ['Pan map', 'Right / middle drag'],
  ['Move phone', 'Drag frame or header'],
  ['Confirm / cancel text', 'Enter / Esc'],
] : TOUCH ? [
  ['Draw', 'One finger'],
  ['Zoom and pan map', 'Two fingers'],
  ['Rotate map', 'Twist two fingers'],
  ['North up', 'Tap the compass'],
  ['Pan with one finger', 'Move tool'],
  ['Move / scale item', 'Move tool, tap it'],
  ['Measure bearing', 'Measure tool, tap two points'],
  ['Ping', 'Ping tool, tap a spot'],
  ['Confirm text', 'Enter'],
] : [
  ['Undo', MOD + '+Z'],
  ['Redo', MOD + '+Y'],
  ['Paste map', MOD + '+V'],
  ['Move / scale item', 'Move tool, click it'],
  ['Measure bearing', 'Measure tool, click two points'],
  ['Ping', 'Ping tool, click a spot'],
  ['Zoom map', 'Scroll'],
  ['Rotate map', 'Alt+scroll or ↺ ↻'],
  ['North up', 'Click the compass'],
  ['Pan map', 'Right / middle drag'],
  ['Confirm / cancel text', 'Enter / Esc'],
];
$('binds').style.gridTemplateRows = 'repeat(' + Math.ceil(BINDS.length / 2) + ', auto)';
BINDS.forEach(([a, k]) => {
  const r = document.createElement('div');
  r.innerHTML = `<span>${a}</span><b>${k}</b>`;
  $('binds').appendChild(r);
});

function paintColor() {
  $('colorBtn').firstChild.style.background = color;
  document.querySelectorAll('.sw').forEach(s => s.classList.toggle('on', s.dataset.c === color));
}
function paintSize() {
  const i = $('sizeBtn').firstChild, d = [5, 9, 13][si];
  i.style.width = i.style.height = d + 'px';
}
function setTool(t) {
  commitText();
  tool = t;
  ['pan', 'pen', 'hl', 'conn', 'shape', 'note', 'frame', 'fire', 'lasso', 'text', 'num', 'wp', 'sym', 'meas', 'ping', 'here', 'eraser'].forEach(x => $('b-' + x).classList.toggle('on', x === t));
  if (t !== 'pan') multi = [];
  $('drawbar').classList.remove('open');
  const isD = DRAWS.some(d => d[0] === t);
  if (isD) { lastDraw = t; drawBtn.querySelector('svg').outerHTML = svg(ICONS[t]); }
  paintOpts();
  drawBtn.classList.toggle('on', isD);
  if (t !== 'sym') closeSym();
  $('numbar').classList.toggle('open', t === 'num');
  if (t === 'num') { $('palette').classList.remove('open'); $('menu').classList.remove('open'); paintNum(); }
  if (t !== 'meas') meas = null;
  if (t !== 'pan') { endDrag(); sel = null; draw(); }
  c.style.cursor = t === 'pan' ? 'grab' : t === 'text' ? 'text' : 'crosshair';
}
