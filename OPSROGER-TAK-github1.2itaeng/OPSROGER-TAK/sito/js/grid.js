/* Coordinate e griglia. */
function cleanGrid(g) {
  if (typeof g === 'string') { try { g = JSON.parse(g); } catch (e) { return null; } }
  if (!g || !pt2(g.a) || !pt2(g.b) || !pt2(g.ea) || !pt2(g.eb)) return null;
  if (g.a[0] === g.b[0] || g.a[1] === g.b[1] || g.ea[0] === g.eb[0] || g.ea[1] === g.eb[1]) return null;
  return { a: g.a, b: g.b, ea: g.ea, eb: g.eb };
}
const gkey = () => 'atak-grid:' + (room || 'solo');
function setGrid(g, persist) {
  grid = cleanGrid(g);
  if (persist) { try { grid ? localStorage.setItem(gkey(), JSON.stringify(grid)) : localStorage.removeItem(gkey()); } catch (e) {} }
  paintGridUI(); draw();
}
function loadGridLocal() { try { grid = cleanGrid(localStorage.getItem(gkey())); } catch (e) { grid = null; } paintGridUI(); }
const gk = () => ({ kx: (grid.eb[0] - grid.ea[0]) / (grid.b[0] - grid.a[0]), ky: (grid.eb[1] - grid.ea[1]) / (grid.b[1] - grid.a[1]) });
const toGrid = p => { const m = gk(); return [grid.ea[0] + (p[0] - grid.a[0]) * m.kx, grid.ea[1] + (p[1] - grid.a[1]) * m.ky]; };
const fromGrid = g => { const m = gk(); return [grid.a[0] + (g[0] - grid.ea[0]) / m.kx, grid.a[1] + (g[1] - grid.ea[1]) / m.ky]; };
const pad = (n, l) => { n = Math.round(n); return (n < 0 ? '-' : '') + String(Math.abs(n)).padStart(l, '0'); };
const fmt8 = g => pad(g[0], 4) + ' ' + pad(g[1], 4);
const fmt6 = g => pad(Math.floor(g[0] / 10), 3) + ' ' + pad(Math.floor(g[1] / 10), 3);

function parseGrid(t) {
  const g = String(t || '').trim().split(/[^0-9]+/).filter(Boolean);
  let e, n, l;
  if (g.length === 1 && (g[0].length === 10 || g[0].length === 8 || g[0].length === 6)) { l = g[0].length / 2; e = g[0].slice(0, l); n = g[0].slice(l); }
  else if (g.length === 2 && g[0].length === g[1].length && (g[0].length === 5 || g[0].length === 4 || g[0].length === 3)) { l = g[0].length; e = g[0]; n = g[1]; }
  else return null;
  const k = l === 3 ? 10 : 1;
  return [parseInt(e, 10) * k, parseInt(n, 10) * k];
}

function clipSeg(a, b, r) {
  let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1];
  for (const [pp, qq] of [[-dx, a[0] - r[0]], [dx, r[2] - a[0]], [-dy, a[1] - r[1]], [dy, r[3] - a[1]]]) {
    if (pp === 0) { if (qq < 0) return null; }
    else { const k = qq / pp; if (pp < 0) { if (k > t1) return null; if (k > t0) t0 = k; } else { if (k < t0) return null; if (k < t1) t1 = k; } }
  }
  return [[a[0] + t0 * dx, a[1] + t0 * dy], [a[0] + t1 * dx, a[1] + t1 * dy]];
}
function drawGrid(box, ins) {
  if (!grid || !img || !setg.showGrid) return;
  const m = gk(), W = img.width, H = img.height, cw = box ? box[0] : c.width / dpr, ch = box ? box[1] : c.height / dpr;
  const px = Math.min(Math.abs(v.s / m.kx), Math.abs(v.s / m.ky));
  const step = [1, 10, 100, 1000, 10000].find(x => x * px >= 30) || 10000;
  const co = Math.cos(v.r), si_ = Math.sin(v.r);
  const P = (x, y) => [v.x + v.s * (co * x - si_ * y), v.y + v.s * (si_ * x + co * y)];
  const full = [0, 0, cw, ch], inset = ins || [6, 58, cw - 6, ch - 64];
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.font = '700 10px "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const axis = vertical => {
    const i = vertical ? 0 : 1;
    const a = toGrid([0, 0])[i], b = toGrid([W, H])[i];
    const lo = Math.ceil(Math.min(a, b) / step), hi = Math.floor(Math.max(a, b) / step);
    if (hi - lo > 400) return;
    for (let k = lo; k <= hi; k++) {
      const val = k * step, w = fromGrid([val, val])[i];
      const p0 = vertical ? P(w, 0) : P(0, w), p1 = vertical ? P(w, H) : P(W, w);
      const seg = clipSeg(p0, p1, full); if (!seg) continue;
      const major = (k * step) % (step * 10) === 0;
      ctx.strokeStyle = major ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.45)'; ctx.lineWidth = major ? 1.4 : 1;
      ctx.beginPath(); ctx.moveTo(seg[0][0], seg[0][1]); ctx.lineTo(seg[1][0], seg[1][1]); ctx.stroke();
      const ls = clipSeg(p0, p1, inset); if (!ls) continue;
      const e = (vertical ? ls[0][1] <= ls[1][1] : ls[0][0] <= ls[1][0]) ? ls[0] : ls[1];
      const txt = (vertical ? 'E ' : 'N ') + pad(val, 4), tx = e[0] + 3, ty = vertical ? e[1] + 8 : e[1] - 7;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(txt, tx, ty);
      ctx.fillStyle = '#fff'; ctx.fillText(txt, tx, ty);
    }
  };
  axis(true); axis(false);
  ctx.restore();
}
function drawGridMarks() {
  const cross = (p, col) => { const r = 12 / v.s; ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 2 / v.s; ctx.beginPath(); ctx.moveTo(p[0] - r, p[1]); ctx.lineTo(p[0] + r, p[1]); ctx.moveTo(p[0], p[1] - r); ctx.lineTo(p[0], p[1] + r); ctx.stroke(); ctx.beginPath(); ctx.arc(p[0], p[1], r * .6, 0, TAU); ctx.stroke(); ctx.restore(); };
  if (calib) { calib.pts.forEach(q => cross(q.w, '#3b82f6')); if (calib.cur) cross(calib.cur, '#facc15'); }
  if (gotoPt) { ctx.save(); ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3 / v.s; ctx.beginPath(); ctx.arc(gotoPt[0], gotoPt[1], 18 / v.s, 0, TAU); ctx.stroke(); ctx.restore(); }
}

const coordEl = $('coord');
function showCoord(p) {
  if (!grid || !img) { coordEl.style.display = 'none'; return; }
  const g = toGrid(p);
  coordEl.style.display = 'block'; coordEl.textContent = fmt8(g) + '  (' + fmt6(g) + ')';
}
c.addEventListener('pointermove', e => { if (grid && !calib) showCoord(world(e)); });
c.addEventListener('pointerdown', e => { if (grid) showCoord(world(e)); });

const gbar = $('gridbar'), gbIn = $('gbIn');
function gbShow(msg, input) { gbar.classList.add('open'); $('gbMsg').textContent = msg; gbIn.style.display = input ? 'block' : 'none'; $('gbOk').style.display = input ? 'block' : 'none'; if (input) { gbIn.value = ''; setTimeout(() => gbIn.focus(), 0); } }
function calibEnd(msg) { calib = null; gbar.classList.remove('open'); gridMsg(msg || ''); paintGridUI(); draw(); }
function calibStart() {
  if (!img) return gridMsg('Open a map first');
  commitText(); $('menu').classList.remove('open'); $('numbar').classList.remove('open'); $('palette').classList.remove('open'); closeSym();
  calib = { n: 1, pts: [], cur: null, stage: 'tap', down: null };
  gbShow('Point 1: tap a spot on the map whose grid you know', false); draw();
}
function calibTap(p) {
  calib.cur = p; calib.stage = 'enter';
  gbShow('Point ' + calib.n + ': type its grid (8 digits best)', true); draw();
}
function calibOk() {
  if (!calib || calib.stage !== 'enter') return;
  const g = parseGrid(gbIn.value);
  if (!g) { $('gbMsg').textContent = 'Type it like 1234 5678 (or 123 456)'; return; }
  calib.pts.push({ w: calib.cur, g }); calib.cur = null;
  if (calib.n === 1) { calib.n = 2; calib.stage = 'tap'; gbShow('Point 2: tap a second spot, far from the first and not in line with it', false); draw(); return; }
  const [A, B] = calib.pts, big = Math.max(img.width, img.height);
  const cand = cleanGrid({ a: A.w, ea: A.g, b: B.w, eb: B.g });
  if (!cand || Math.abs(A.w[0] - B.w[0]) < big * 0.02 || Math.abs(A.w[1] - B.w[1]) < big * 0.02) {
    calib.pts = []; calib.n = 1; calib.stage = 'tap'; gbShow('Those points are too close or in a line. Start again: tap point 1', false); draw(); return;
  }
  const kx = (B.g[0] - A.g[0]) / (B.w[0] - A.w[0]), ky = (B.g[1] - A.g[1]) / (B.w[1] - A.w[1]);
  const warn = kx < 0 || ky > 0 ? ' Note: on this map east or north runs the opposite way to normal. Check your numbers.' : '';
  setGrid(cand, true); pushGrid();
  calibEnd('Calibrated. Hover or tap a known spot to check the readout.' + warn);
}
$('gbOk').onclick = calibOk;
$('gbX').onclick = () => calibEnd('');
gbIn.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') calibOk(); if (e.key === 'Escape') calibEnd(''); });
gbar.addEventListener('pointerdown', e => e.stopPropagation());
async function pushGrid() {
  if (!room) return;
  const r = await db().from('rooms').update({ grid: grid ? JSON.stringify(grid) : null }).eq('code', room);
  if (r.error) gridMsg('Calibration saved for you only. To share it, add the grid column in Supabase (see SQL).');
}

const GR = {};
function gridMsg(t) { const e = $('gridMsg'); if (e) { e.textContent = t || ''; e.style.display = t ? 'block' : 'none'; } }
function paintGridUI() { if (GR.st) { GR.st.textContent = grid ? 'Grid calibrated' : 'Not calibrated'; GR.show.checked = setg.showGrid; } if (!grid) coordEl.style.display = 'none'; }
function goGrid(mark) {
  if (!grid) return gridMsg('Calibrate first');
  const g = parseGrid(GR.go.value); if (!g) return gridMsg('Type it like 1234 5678');
  const p = fromGrid(g);
  if (p[0] < 0 || p[1] < 0 || p[0] > img.width || p[1] > img.height) return gridMsg('That grid is off the map');
  gridMsg('');
  const b = c.getBoundingClientRect(), co = Math.cos(v.r), si_ = Math.sin(v.r);
  v.x = b.width / 2 - v.s * (co * p[0] - si_ * p[1]); v.y = b.height / 2 - v.s * (si_ * p[0] + co * p[1]);
  gotoPt = p; clearTimeout(goGrid.t); goGrid.t = setTimeout(() => { gotoPt = null; draw(); }, 8000);
  if (mark) { const it = { id: uuid(), type: 'num', color, n: 'X', x: p[0], y: p[1] }; items.push(it); record({ t: 'add', it }); pushAdd(it); }
  $('menu').classList.remove('open'); save(); draw();
}
(function buildGridSec() {
  const box = $('gridsec');
  const el = (t, cls, txt) => { const e = document.createElement(t); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
  box.append(el('div', 'sh', 'Grid coordinates'));
  GR.st = el('div', 'gst', ''); box.append(GR.st);
  const cal = el('button', '', 'Calibrate (2 points)'); cal.onclick = calibStart;
  const clr = el('button', 'alt', 'Clear grid'); clr.onclick = () => { setGrid(null, true); pushGrid(); gridMsg(''); };
  box.append(cal, clr);
  const lb = el('label'); GR.show = document.createElement('input'); GR.show.type = 'checkbox';
  GR.show.onchange = () => { setg.showGrid = GR.show.checked; try { localStorage.setItem('atak-set', JSON.stringify(setg)); } catch (e) {} draw(); };
  lb.append(GR.show, document.createTextNode('Show grid lines')); lb.style.gridColumn = '1 / -1'; box.append(lb);
  GR.go = document.createElement('input'); GR.go.type = 'text'; GR.go.placeholder = 'Go to grid: 1234 5678'; GR.go.autocomplete = 'off';
  GR.go.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') goGrid(false); });
  GR.go.style.gridColumn = '1 / -1'; box.append(GR.go);
  const go = el('button', '', 'Go there'); go.onclick = () => goGrid(false);
  const mk2 = el('button', 'alt', 'Go and mark'); mk2.onclick = () => goGrid(true);
  const gm = el('div', ''); gm.id = 'gridMsg';
  box.append(go, mk2, gm);
  paintGridUI();
})();
