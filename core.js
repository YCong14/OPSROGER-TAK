/* Stato, costanti, livelli e disegno dei simboli. */
const IS_ELECTRON = !!window.rotak;
let dragging = false, pinned = false;
try { pinned = !!localStorage.getItem('atak-pin'); } catch (e) {}
let charcoal = false;
try { charcoal = localStorage.getItem('atak-case') === 'charcoal'; } catch (e) {}
const $ = id => document.getElementById(id);

const c = $('c'); let ctx = c.getContext('2d');

const COLORS = ['#ff7a1a', '#ef4444', '#facc15', '#22c55e', '#3b82f6', '#ffffff', '#111111'];
const SIZES = [0.3, 0.6, 1.2];
const ICONS = {
  here: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v3M12 19v3M2 12h3M19 12h3',
  nl: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4',
  side: 'M15 6l-6 6 6 6',
  open: 'M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4zM9 4v13.5M15 6.5V20',
  redo: 'M21 7v6h-6M21 13a9 9 0 1 0-3 6.7',
  pan: 'M12 2v20M2 12h20M15 19l-3 3-3-3M9 5l3-3 3 3M19 9l3 3-3 3M5 9l-3 3 3 3',
  pen: 'M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5ZM15 5l4 4',
  line: 'M5 19L19 5',
  arrow: 'M7 7h10v10M7 17L17 7',
  fire: 'M7 12h10M2 17l5-5-5-5M2 11V7h4M22 17l-5-5 5-5M18 7h4v4',
  box: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z',
  text: 'M4 7V4h16v3M9 20h6M12 4v16',
  ping: 'M4.9 19.1C1 15.2 1 8.8 4.9 4.9M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5M12 12h.01M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5M19.1 4.9C23 8.8 23 15.2 19.1 19.1',
  meas: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM16.24 7.76l-2.12 6.36-6.36 2.12 2.12-6.36z',
  eraser: 'M7 21l-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21M22 21H7M5 11l9 9',
  undo: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11',
  clear: 'M3 6h18M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2M10 11v6M14 11v6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  num: 'M4 9h16M4 15h16M10 3L8 21M16 3l-2 18',
  wp: 'M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  img: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM9 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM21 15l-5-5L5 21',
  hl: 'M9 11l-6 6v3h9l3-3M22 12l-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4',
  conn: 'M5 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 19h4V7h6M14 4l3 3-3 3',
  shape: 'M12 3l4 6H8zM3 14h7v7H3zM17.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
  note: 'M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3zM15 3v4a2 2 0 0 0 2 2h4',
  frame: 'M22 6H2M22 18H2M6 2v20M18 2v20',
  lasso: 'M7 22a5 5 0 0 1-2-4M3.3 14A6.8 6.8 0 0 1 2 10c0-4.4 4.5-8 10-8s10 3.6 10 8-4.5 8-10 8a12 12 0 0 1-5-1M5 18a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  smart: 'M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5',
  dash: 'M3 12h4M10 12h4M17 12h4',
  c_s: 'M5 19L19 5',
  c_e: 'M4 19h8V5h8',
  c_c: 'M4 19C4 9 20 15 20 5',
  h0: 'M19 12H5M11 6l-6 6 6 6',
  h1: 'M5 12h14M13 6l6 6-6 6',
  s_rect: 'M4 5h16v14H4z',
  s_ell: 'M12 19c4.4 0 8-3.1 8-7s-3.6-7-8-7-8 3.1-8 7 3.6 7 8 7z',
  s_tri: 'M12 4l9 16H3z',
  s_dia: 'M12 3l9 9-9 9-9-9z',
  s_star: 'M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z',
  s_hex: 'M7 4h10l5 8-5 8H7l-5-8z',
  s_call: 'M4 4h16v11H11l-5 5v-5H4z',
  sym: 'M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z',
};

let tool = 'pen', color = COLORS[0], si = 1;
let img = null, name = 'OPSROGER-TAK';
let items = [], hist = [];
let v = { x: 0, y: 0, s: 1, r: 0 };
let cur = null, pan = null, erasing = false, tp = null, dpr = 1;
const setg = { sym: 24, badge: 16, hideNums: false, showGrid: true };
try { const o = JSON.parse(localStorage.getItem('atak-set') || '{}'); if (o.sym > 0) setg.sym = o.sym; if (o.badge > 0) setg.badge = o.badge; setg.hideNums = !!o.hideNums; setg.showGrid = o.showGrid !== false; } catch (e) {}
const LAYERS = [['img', 'Images'], ['sym', 'Symbols'], ['draw', 'Drawings'], ['note', 'Sticky notes'], ['frame', 'Frames'], ['text', 'Text'], ['num', 'Numbers'], ['wp', 'Points'], ['here', 'Positions']];
const LAYER_OF = { img: 'img', sym: 'sym', pen: 'draw', line: 'draw', arrow: 'draw', fire: 'draw', box: 'draw', shape: 'draw', conn: 'draw', note: 'note', frame: 'frame', text: 'text', num: 'num', wp: 'wp' };
const hidL = new Set();
try { (JSON.parse(localStorage.getItem('atak-layers') || '[]') || []).forEach(k => { if (typeof k === 'string') hidL.add(k); }); } catch (e) {}
const hidSq = new Set(); // squadre nascoste solo per me; '-' = segni comuni
try { (JSON.parse(localStorage.getItem('squad-hid') || '[]') || []).forEach(k => { if (typeof k === 'string') hidSq.add(k); }); } catch (e) {}
// Piani: ogni segno appartiene a un piano (campo "pl"); mappe e timer sono di tutti i piani.
const OP = { d: { t: '', b: '', w: '', st: '', end: '', g: [] }, missing: false }; // operazione della stanza
const PL = { list: [{ id: 'a', name: 'Piano A' }], cur: 'a', live: 'a', missing: false };
const planOf = it => it.pl && PL.list.some(p => p.id === it.pl) ? it.pl : PL.list[0].id;
const meta = it => it.type === 'timer' || it.type === 'alt'; // non sono segni sulla mappa: valgono per tutti i piani
const planOff = it => it.k !== 'map' && !meta(it) && planOf(it) !== PL.cur;
const hidPt = new Set(); // punti nascosti solo per me: id, oppure 'c:' + categoria
try { (JSON.parse(localStorage.getItem('squad-hidpt') || '[]') || []).forEach(k => { if (typeof k === 'string') hidPt.add(k); }); } catch (e) {}
let hiddenIt = it => { if (it.k === 'map') return false; if (planOff(it)) return true; if (it.type === 'wp' && hidPt.size && (hidPt.has(it.id) || hidPt.has('c:' + (it.cat || '')))) return true; if (hidSq.size && room && SQ.on && !meta(it) && hidSq.has(it.sq && sqOf(it.sq) ? it.sq : '-')) return true; const k = LAYER_OF[it.type]; return !!k && k !== 'num' && hidL.has(k); };
const layerOn = k => k === 'num' ? !setg.hideNums : !hidL.has(k);
function toggleLayer(k) {
  if (k === 'num') { toggleNums(); return; }
  if (hidL.has(k)) hidL.delete(k); else hidL.add(k);
  try { localStorage.setItem('atak-layers', JSON.stringify([...hidL])); } catch (e) {}
  draw(); paintSide(true);
}
const SET_RANGE = { sym: [1, 300], badge: [0.5, 120] };
const r1 = n => Math.round(n * 10) / 10;
let nextNum = 1, numPre = '';
const TAU = Math.PI * 2;
const SHP = (() => {
  const fit = P => { const xs = P.map(q => q[0]), ys = P.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return P.map(q => [(q[0] - x0) / (x1 - x0) - .5, (q[1] - y0) / (y1 - y0) - .5]); };
  const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  return {
    rect: [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]],
    ell: ring(48, i => [Math.cos(i / 48 * TAU) / 2, Math.sin(i / 48 * TAU) / 2]),
    tri: [[0, -.5], [.5, .5], [-.5, .5]],
    dia: [[0, -.5], [.5, 0], [0, .5], [-.5, 0]],
    star: fit(ring(10, i => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .4 : 1; return [Math.cos(a) * r, Math.sin(a) * r]; })),
    hex: [[-.5, 0], [-.25, -.5], [.25, -.5], [.5, 0], [.25, .5], [-.25, .5]],
    call: [[-.5, -.5], [.5, -.5], [.5, .25], [-.05, .25], [-.3, .5], [-.25, .25], [-.5, .25]],
  };
})();
const SHK = Object.keys(SHP), SHN = { rect: 'Rectangle', ell: 'Circle', tri: 'Triangle', dia: 'Diamond', star: 'Star', hex: 'Hexagon', call: 'Callout' };
const FF = '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
const normA = a => { a = ((a % TAU) + TAU) % TAU; return a > Math.PI ? a - TAU : a; };

const MS = window.ms || (typeof module === 'object' && module && module.exports && (module.exports.ms || module.exports)) || null;
const SD = window.SYMDATA || {};
const MS_COLORS = { Civilian: '#a855f7', Friend: '#3b82f6', Hostile: '#ef4444', Neutral: '#22c55e', Unknown: '#facc15', Suspect: '#f59e0b' };
const TEXT_KEYS = [
  ['uniqueDesignation', 'Unit name / designation'], ['higherFormation', 'Higher formation'], ['additionalInformation', 'Additional information'],
  ['type', 'Type'], ['staffComments', 'Staff comments'], ['quantity', 'Quantity'], ['altitudeDepth', 'Altitude / depth'], ['speed', 'Speed'],
  ['direction', 'Direction (degrees)'], ['dtg', 'Date time group'], ['location', 'Location'], ['combatEffectiveness', 'Combat effectiveness'],
  ['commonIdentifier', 'Common identifier'], ['evaluationRating', 'Evaluation rating'], ['iffSif', 'IFF / SIF / AIS'],
  ['signatureEquipment', 'Signature equipment'], ['specialHeadquarters', 'Special headquarters'], ['platformType', 'Platform type'],
  ['guardedUnit', 'Guarded unit'], ['specialDesignator', 'Special designator'], ['equipmentTeardownTime', 'Equipment teardown time'],
];
const CTX = [['0', 'Reality'], ['1', 'Exercise'], ['2', 'Simulation']];
const SI = [['3', 'Friend'], ['6', 'Hostile'], ['4', 'Neutral'], ['1', 'Unknown'], ['2', 'Assumed friend'], ['5', 'Suspect'], ['0', 'Pending']];
const STATUS = [['0', 'Present'], ['1', 'Planned / anticipated'], ['2', 'Present, fully capable'], ['3', 'Present, damaged'], ['4', 'Present, destroyed'], ['5', 'Present, full to capacity']];
const HQTFD = [['0', 'None'], ['1', 'Feint / dummy'], ['2', 'Headquarters'], ['3', 'Feint / dummy headquarters'], ['4', 'Task force'], ['5', 'Feint / dummy task force'], ['6', 'Task force headquarters'], ['7', 'Feint / dummy task force headquarters']];
const ECHS = [['00', 'None'], ['11', 'Team / crew'], ['12', 'Squad'], ['13', 'Section'], ['14', 'Platoon / detachment'], ['15', 'Company / battery / troop'], ['16', 'Battalion / squadron'], ['17', 'Regiment / group'], ['18', 'Brigade'], ['21', 'Division'], ['22', 'Corps'], ['23', 'Army'], ['24', 'Army group / front'], ['25', 'Region / theater'], ['26', 'Command']];
const MOBS = [['00', 'None'], ['31', 'Wheeled, limited cross-country'], ['32', 'Wheeled, cross-country'], ['33', 'Tracked'], ['34', 'Wheeled and tracked'], ['35', 'Towed'], ['36', 'Rail'], ['37', 'Pack animals'], ['41', 'Over snow, prime mover'], ['42', 'Sled'], ['51', 'Barge'], ['52', 'Amphibious']];
const AMP_SETS = { '10': ECHS, '11': ECHS, '15': MOBS };
const COLOR_MODES = [['palette', 'App colors'], ['Light', 'Light'], ['Medium', 'Medium'], ['Dark', 'Dark']];
const RR = [['', 'None'], ['R', 'Reinforced'], ['D', 'Reduced'], ['RD', 'Reinforced and reduced']];
const sidc20 = (si, set, f) => { f = f || {}; return '10' + (f.ctx || '0') + si + set + (f.status || '0') + (f.hqtfd || '0') + (f.amp || '00') + (f.icon || '000000') + (f.m1 || '00') + (f.m2 || '00'); };

function symOpts(it, size) {
  const o = it.o || {};
  const opt = { size, standard: it.std === 'APP6' ? 'APP6' : '2525', civilianColor: false, colorMode: (!o.colorMode || o.colorMode === 'palette') ? MS_COLORS : o.colorMode,
    fill: o.fill !== false, frame: o.frame !== false, icon: o.icon !== false, outlineWidth: 3, outlineColor: 'rgb(255,255,255)', strokeWidth: 4,
    infoFields: true, infoOutlineWidth: 4, infoOutlineColor: 'rgb(255,255,255)' };
  TEXT_KEYS.forEach(([k]) => {
    if (o[k] === undefined || o[k] === '') return;
    if (k === 'direction') { const n = parseFloat(o[k]); if (isFinite(n)) opt[k] = n; } else opt[k] = String(o[k]);
  });
  if (o.stack > 1) opt.stack = o.stack;
  if (o.reinforcedReduced) opt.reinforcedReduced = o.reinforcedReduced;
  return opt;
}
const symCache = new Map();
function symImg(it, size, ratio) {
  const k = it.sidc + '|' + it.std + '|' + JSON.stringify(it.o || {}) + '|' + size + '|' + ratio;
  if (symCache.has(k)) return symCache.get(k);
  let r = null;
  try {
    const m = new MS.Symbol(it.sidc, symOpts(it, size));
    const a = m.getAnchor(), z = m.getSize();
    r = { cv: m.asCanvas(ratio), ax: a.x, ay: a.y, w: z.width, h: z.height };
    if (/^\d{8}(?!00)/.test(it.sidc)) {
      const p = Math.max(1, Math.round(ratio * size * .035)), w = r.cv.width + 2 * p, h = r.cv.height + 2 * p, big = document.createElement('canvas'), t = document.createElement('canvas');
      big.width = t.width = w; big.height = t.height = h;
      const g = t.getContext('2d'), G = big.getContext('2d');
      for (let i = 0; i < 12; i++) g.drawImage(r.cv, p + Math.cos(i * Math.PI / 6) * p, p + Math.sin(i * Math.PI / 6) * p);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
      G.drawImage(t, 0, 0); G.drawImage(r.cv, p, p);
      const u = p * r.w / r.cv.width;
      r = { cv: big, ax: r.ax + u, ay: r.ay + u, w: r.w + 2 * u, h: r.h + 2 * u };
    }
  } catch (e) {}
  if (symCache.size > 400) symCache.clear();
  symCache.set(k, r);
  return r;
}
function drawSym(c, it, x, y, s) {
  if (!MS || !it.sidc) return;
  const r = symImg(it, 100, 3);
  if (!r) return;
  const k = s / 100;
  c.drawImage(r.cv, x - r.ax * k, y - r.ay * k, r.w * k, r.h * k);
}
function drawThumb(x, it, w, h) {
  const r = MS && symImg(it, 40, 3);
  if (!r) return;
  const k = Math.min((w - 4) / r.w, (h - 4) / r.h);
  x.drawImage(r.cv, (w - r.w * k) / 2, (h - r.h * k) / 2, r.w * k, r.h * k);
}
const unit = () => img ? Math.max(img.width, img.height) / 500 : 1;
const symS = () => setg.sym * unit();
const badgeD = () => setg.badge * unit();
const symR = () => symS() * 0.6;
const UPRIGHT = it => it.type === 'sym' || it.type === 'text' || it.type === 'num' || it.type === 'wp' || it.type === 'note';
function badgeFont(c, d, n) {
  let fs = d * 0.62;
  c.font = `800 ${fs}px "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`;
  const w = c.measureText(n).width;
  if (w > d * 0.8) { fs *= d * 0.8 / w; c.font = `800 ${fs}px "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`; }
  return fs;
}
const inkFor = col => { const h = (col || '#fff').replace('#', ''); const f = h.length === 3 ? h.split('').map(x => x + x).join('') : h;
  const r = parseInt(f.slice(0, 2), 16), g = parseInt(f.slice(2, 4), 16), b = parseInt(f.slice(4, 6), 16); return (r * .299 + g * .587 + b * .114) > 150 ? '#111' : '#fff'; };
