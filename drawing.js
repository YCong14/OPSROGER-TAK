/* Dimensioni, forme, note, connettori e disegno dei segni. */
function resize() {
  dpr = window.devicePixelRatio || 1;
  const r = c.getBoundingClientRect();
  c.width = Math.round(r.width * dpr);
  c.height = Math.round(r.height * dpr);
  draw();
}

function fit() {
  if (!img) return;
  const r = c.getBoundingClientRect();
  const T = 46, h = r.height - T;
  const s = Math.min(r.width / img.width, h / img.height);
  v = { s, r: 0, x: (r.width - img.width * s) / 2, y: T + (h - img.height * s) / 2 };
}

function rotHandle(it) { const b = bbox(it); return [(b[0] + b[2]) / 2, b[1] - 5 / v.s - 22 / v.s]; }
function boxPts(it) {
  const cx = (it.a[0] + it.b[0]) / 2, cy = (it.a[1] + it.b[1]) / 2, hx = Math.abs(it.b[0] - it.a[0]) / 2, hy = Math.abs(it.b[1] - it.a[1]) / 2;
  const co = Math.cos(it.rot || 0), si = Math.sin(it.rot || 0);
  return [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]].map(q => [cx + q[0] * co - q[1] * si, cy + q[0] * si + q[1] * co]);
}
const ROTATABLE = it => it.type === 'pen' || it.type === 'line' || it.type === 'arrow' || it.type === 'box' || it.type === 'fire' || it.type === 'img' || it.type === 'shape';
function shapePts(it) {
  const cx = (it.a[0] + it.b[0]) / 2, cy = (it.a[1] + it.b[1]) / 2, w = Math.abs(it.b[0] - it.a[0]), h = Math.abs(it.b[1] - it.a[1]), co = Math.cos(it.rot || 0), si = Math.sin(it.rot || 0);
  return (SHP[it.k] || SHP.rect).map(q => { const x = q[0] * w, y = q[1] * h; return [cx + x * co - y * si, cy + x * si + y * co]; });
}
const ATT = { shape: 1, box: 1, note: 1, sym: 1, num: 1, wp: 1 };
function geomOf(t) {
  if (t.type === 'sym') return { c: [t.x, t.y], r: symR() };
  if (t.type === 'num' || t.type === 'wp') return { c: [t.x, t.y], r: badgeD() * 0.5 };
  if (t.type === 'note') return { c: [t.x, t.y], w: t.z, h: t.z, rot: -v.r, poly: SHP.rect };
  return { c: [(t.a[0] + t.b[0]) / 2, (t.a[1] + t.b[1]) / 2], w: Math.abs(t.b[0] - t.a[0]), h: Math.abs(t.b[1] - t.a[1]), rot: t.type === 'frame' ? 0 : t.rot || 0, poly: SHP[t.type === 'shape' ? t.k : 'rect'] || SHP.rect };
}
function toLocal(g, p) {
  const dx = p[0] - g.c[0], dy = p[1] - g.c[1], co = Math.cos(g.rot), si = Math.sin(g.rot);
  return [(dx * co + dy * si) / (g.w || 1), (-dx * si + dy * co) / (g.h || 1)];
}
function attachAt(p) {
  for (let i = items.length - 1; i >= 0; i--) {
    const t = items[i];
    if (!ATT[t.type] || t.k === 'map' || hiddenIt(t) || (t.type === 'num' && setg.hideNums)) continue;
    const g = geomOf(t);
    if (g.r !== undefined) { if (Math.hypot(p[0] - g.c[0], p[1] - g.c[1]) < g.r * 1.3) return { id: t.id, u: [0, 0] }; continue; }
    const L = toLocal(g, p);
    if (Math.abs(L[0]) > 0.5 || Math.abs(L[1]) > 0.5) continue;
    const small = g.w * v.s < 160 && g.h * v.s < 160, edge = Math.min((0.5 - Math.abs(L[0])) * g.w, (0.5 - Math.abs(L[1])) * g.h) * v.s < 14;
    if (small || edge) return { id: t.id, u: small && Math.max(Math.abs(L[0]), Math.abs(L[1])) < 0.2 ? [0, 0] : L };
  }
  return null;
}
function anchor(t, u, toward) {
  const g = geomOf(t);
  if (g.r !== undefined) { const dx = toward[0] - g.c[0], dy = toward[1] - g.c[1], l = Math.hypot(dx, dy); return l > g.r ? [g.c[0] + dx / l * g.r, g.c[1] + dy / l * g.r] : g.c.slice(); }
  let lx = u[0] * g.w, ly = u[1] * g.h;
  if (Math.hypot(lx, ly) < 1e-9) { const L = toLocal(g, toward); lx = L[0] * g.w; ly = L[1] * g.h; }
  if (Math.hypot(lx, ly) < 1e-9) return g.c.slice();
  let best = Infinity; const P = g.poly.map(q => [q[0] * g.w, q[1] * g.h]);
  for (let i = 0; i < P.length; i++) {
    const p1 = P[i], p2 = P[(i + 1) % P.length], ex = p2[0] - p1[0], ey = p2[1] - p1[1], D = ex * ly - lx * ey;
    if (Math.abs(D) < 1e-12) continue;
    const tt = (ex * p1[1] - ey * p1[0]) / D, sv = (lx * p1[1] - ly * p1[0]) / D;
    if (tt > 0 && sv >= -1e-9 && sv <= 1 + 1e-9) best = Math.min(best, tt);
  }
  if (isFinite(best)) { lx *= best; ly *= best; }
  const co = Math.cos(g.rot), si = Math.sin(g.rot);
  return [g.c[0] + lx * co - ly * si, g.c[1] + lx * si + ly * co];
}
function tgt(id) {
  if (!id) return null;
  const t = items.find(i => i.id === id);
  return t && ATT[t.type] && t.k !== 'map' && !hiddenIt(t) && !(t.type === 'num' && setg.hideNums) ? t : null;
}
function connEnds(it) {
  const ta = tgt(it.ca), tb = tgt(it.cb), ra = ta ? geomOf(ta).c : it.a, rb = tb ? geomOf(tb).c : it.b;
  return [ta ? anchor(ta, it.ua || [0, 0], rb) : it.a, tb ? anchor(tb, it.ub || [0, 0], ra) : it.b];
}
function connPts(it) {
  const [A, B] = connEnds(it), dx = B[0] - A[0], dy = B[1] - A[1], hz = Math.abs(dx) >= Math.abs(dy);
  let q;
  if (it.s === 'e') q = hz ? [A, [A[0] + dx / 2, A[1]], [A[0] + dx / 2, B[1]], B] : [A, [A[0], A[1] + dy / 2], [B[0], A[1] + dy / 2], B];
  else if (it.s === 'c') {
    const c1 = hz ? [A[0] + dx / 2, A[1]] : [A[0], A[1] + dy / 2], c2 = hz ? [B[0] - dx / 2, B[1]] : [B[0], B[1] - dy / 2];
    q = [];
    for (let i = 0; i <= 32; i++) { const t = i / 32, m = 1 - t, k0 = m * m * m, k1 = 3 * m * m * t, k2 = 3 * m * t * t, k3 = t * t * t; q.push([k0 * A[0] + k1 * c1[0] + k2 * c2[0] + k3 * B[0], k0 * A[1] + k1 * c1[1] + k2 * c2[1] + k3 * B[1]]); }
  } else q = [A, B];
  return q.filter((p, i) => !i || Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) > 1e-6);
}
function detach(it, keep) {
  if (it.type !== 'conn') return;
  const E = connEnds(it);
  if (it.ca && !(keep && keep.has(it.ca))) { it.a = E[0]; delete it.ca; delete it.ua; }
  if (it.cb && !(keep && keep.has(it.cb))) { it.b = E[1]; delete it.cb; delete it.ub; }
}
function wrapLines(t, w) {
  const out = [];
  String(t).split('\n').forEach(par => { let line = ''; par.split(/\s+/).forEach(wd => { const tl = line ? line + ' ' + wd : wd; if (!line || ctx.measureText(tl).width <= w) line = tl; else { out.push(line); line = wd; } }); out.push(line); });
  return out;
}
function textBlock(t, w, h, max, fill, stroke) {
  let fs = max, L = [];
  for (let i = 0; i < 16; i++) { ctx.font = `700 ${fs}px ${FF}`; L = wrapLines(t, w); if (L.length * fs * 1.2 <= h && Math.max(...L.map(l => ctx.measureText(l).width)) <= w) break; fs *= 0.85; }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const y0 = -(L.length - 1) * fs * 0.6;
  L.forEach((l, i) => { const y = y0 + i * fs * 1.2; if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = fs / 6; ctx.strokeText(l, 0, y); } ctx.fillStyle = fill; ctx.fillText(l, 0, y); });
}
function inFrame(f) {
  const b = bbox(f);
  return items.filter(i => i !== f && i.k !== 'map' && !meta(i) && !hiddenIt(i) && (() => { const q = bbox(i), x = (q[0] + q[2]) / 2, y = (q[1] + q[3]) / 2; return x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]; })());
}
function groupDrag(list, p) {
  list = list.filter(mayEdit);
  return { group: list.map(it => ({ it, before: clone(it), base: clone(it) })), ids: new Set(list.map(i => i.id)), p0: p, moved: false };
}
function frameTitleW(it) { ctx.font = `600 ${13 / v.s}px ${FF}`; return it.n ? ctx.measureText(it.n).width : 0; }
function rdp(P, eps) {
  if (P.length < 3) return P.slice();
  let dm = 0, k = 0;
  for (let i = 1; i < P.length - 1; i++) { const d = segDist(P[i], P[0], P[P.length - 1]); if (d > dm) { dm = d; k = i; } }
  if (dm > eps) { const a = rdp(P.slice(0, k + 1), eps), b = rdp(P.slice(k), eps); return a.slice(0, -1).concat(b); }
  return [P[0], P[P.length - 1]];
}
function smartShape(s) {
  const P = s.pts; if (P.length < 8) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  P.forEach(q => { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); });
  const W = x1 - x0, H = y1 - y0, dg = Math.hypot(W, H);
  if (dg * v.s < 24) return null;
  const A = P[0], B = P[P.length - 1], gap = Math.hypot(B[0] - A[0], B[1] - A[1]), base = { id: s.id, color: s.color, w: s.w };
  if (gap > dg * 0.25) {
    let dev = 0; P.forEach(q => { dev = Math.max(dev, segDist(q, A, B)); });
    return dev < gap * 0.08 ? Object.assign(base, { type: 'conn', s: 's', a: A, b: B }) : null;
  }
  if (W * v.s < 12 || H * v.s < 12) return null;
  const box = { type: 'shape', a: [x0, y0], b: [x1, y1] }, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const rs = P.map(q => Math.hypot((q[0] - cx) / (W / 2), (q[1] - cy) / (H / 2))), m = rs.reduce((a, b) => a + b, 0) / rs.length;
  const sd = Math.sqrt(rs.reduce((a, r) => a + (r - m) * (r - m), 0) / rs.length) / m;
  if (sd < 0.075) return Object.assign(base, box, { k: 'ell' });
  const sp = rdp(P.concat([A]), dg * 0.08).slice(0, -1), n = sp.length;
  const cor = sp.filter((q, i) => {
    const a = sp[(i + n - 1) % n], b = sp[(i + 1) % n], u = [q[0] - a[0], q[1] - a[1]], w = [b[0] - q[0], b[1] - q[1]];
    const lu = Math.hypot(u[0], u[1]), lw = Math.hypot(w[0], w[1]); if (!lu || !lw) return false;
    return Math.acos(Math.max(-1, Math.min(1, (u[0] * w[0] + u[1] * w[1]) / lu / lw))) > 0.55;
  });
  if (cor.length === 3) return Object.assign(base, box, { k: 'tri' });
  if (cor.length === 4) {
    const cn = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], dc = cor.reduce((a, q) => a + Math.min(...cn.map(c => Math.hypot(q[0] - c[0], q[1] - c[1]))), 0) / 4;
    return Object.assign(base, box, { k: dc < dg * 0.15 ? 'rect' : 'dia' });
  }
  if (sd < 0.12) return Object.assign(base, box, { k: 'ell' });
  return null;
}
function lassoSel(L) {
  if (L.length < 3) { draw(); return; }
  const got = items.filter(it => mayEdit(it) && it.k !== 'map' && !meta(it) && !hiddenIt(it) && !(it.type === 'num' && setg.hideNums) && (() => { const b = bbox(it); return inPoly([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], L); })());
  setTool('pan');
  if (got.length === 1) { sel = got[0]; multi = []; } else { sel = null; multi = got; }
  if (!got.length) toast('Nothing selected');
  draw();
}
function placeNote(p) {
  const it = { id: uuid(), type: 'note', color, x: p[0], y: p[1], z: 70 * unit() };
  items.push(it); record({ t: 'add', it }); pushAdd(it); save(); draw(); editText(it);
}
function editText(it) {
  if (lockedOut()) return;
  commitText();
  const g = it.type === 'frame' ? [Math.min(it.a[0], it.b[0]), Math.min(it.a[1], it.b[1])] : it.type === 'note' ? [it.x, it.y] : [(it.a[0] + it.b[0]) / 2, (it.a[1] + it.b[1]) / 2];
  const co = Math.cos(v.r), si = Math.sin(v.r), sx = v.x + v.s * (co * g[0] - si * g[1]), sy = v.y + v.s * (si * g[0] + co * g[1]);
  tp = { edit: it };
  txt.style.display = 'block'; txt.style.left = sx + 'px'; txt.style.top = sy + 'px';
  txt.style.transform = it.type === 'frame' ? 'translateY(-100%)' : 'translate(-50%,-50%)';
  txt.style.color = '#fff'; txt.maxLength = it.type === 'frame' ? 40 : 200;
  txt.value = (it.type === 'frame' ? it.n : it.t) || '';
  setTimeout(() => { txt.focus(); txt.select(); }, 0);
}
function rotPivot(it) {
  if (it.type === 'pen') { const b = bbox(it), h = it.w / 2; return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }
  return [(it.a[0] + it.b[0]) / 2, (it.a[1] + it.b[1]) / 2];
}
function rotateFrom(it, b, ang) {
  const pv = rotPivot(b), co = Math.cos(ang), si = Math.sin(ang);
  const rp = q => [pv[0] + (q[0] - pv[0]) * co - (q[1] - pv[1]) * si, pv[1] + (q[0] - pv[0]) * si + (q[1] - pv[1]) * co];
  if (it.type === 'pen') it.pts = b.pts.map(rp);
  else if (it.type === 'box' || it.type === 'img' || it.type === 'shape') it.rot = (b.rot || 0) + ang;
  else { it.a = rp(b.a); it.b = rp(b.b); }
}
function rotateSel(ang) {
  if (!sel || !ROTATABLE(sel) || lockedOut()) return;
  const before = clone(sel); rotateFrom(sel, before, ang);
  record({ t: 'mod', it: sel, before }); pushUpd(sel); save(); draw();
}
function arrowHead(x, y, an, hl) {
  const sp = 0.5;
  ctx.beginPath();
  ctx.moveTo(x - hl * Math.cos(an - sp), y - hl * Math.sin(an - sp));
  ctx.lineTo(x, y);
  ctx.lineTo(x - hl * Math.cos(an + sp), y - hl * Math.sin(an + sp));
  ctx.stroke();
}
function fireGeom(it) {
  const dx = it.b[0] - it.a[0], dy = it.b[1] - it.a[1], ln = Math.hypot(dx, dy);
  if (ln < 1e-6) return null;
  const base = Math.atan2(dy, dx), ar = it.arms || fireArms(it.ang);
  const an = ar.map(q => base + q[0]), le = ar.map(q => q[1] * ln);
  const at = (p, i) => [p[0] + le[i] * Math.cos(an[i]), p[1] + le[i] * Math.sin(an[i])];
  return { ln, base, la: le[0], lb: le[2], na: an[0], nb: an[2], aa: at(it.a, 0), pa: at(it.a, 1), ab: at(it.b, 2), pb: at(it.b, 3) };
}
function fireArms(deg) {
  const t = Math.min(85, Math.max(5, deg || 45)) * Math.PI / 180;
  return [[Math.PI + t, 0.5], [Math.PI - t, 0.5], [-t, 0.5], [t, 0.5]];
}
const imgCache = new Map();
const imgUrl = p => p.startsWith('data:') ? p : SUPABASE_URL + '/storage/v1/object/public/maps/' + p.split('/').map(encodeURIComponent).join('/');
function itemImg(it) {
  let im = imgCache.get(it.p);
  if (!im) { im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => draw(); im.src = imgUrl(it.p); imgCache.set(it.p, im); }
  return im;
}
function drawAll() {
  items.forEach(it => { if (it.k === 'map') drawItem(it); });
  items.forEach(it => { if (it.type === 'frame') drawItem(it); });
  items.forEach(it => { if (it.type === 'img' && it.k !== 'map') drawItem(it); });
  items.forEach(it => { if (it.type !== 'img' && it.type !== 'frame') drawItem(it); });
}
function drawItem(it) {
  if (hiddenIt(it)) return;
  if (it.type === 'img') {
    const cx = (it.a[0] + it.b[0]) / 2, cy = (it.a[1] + it.b[1]) / 2, w = Math.abs(it.b[0] - it.a[0]), h = Math.abs(it.b[1] - it.a[1]), im = itemImg(it);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(it.rot || 0);
    if (im.complete && im.naturalWidth) ctx.drawImage(im, -w / 2, -h / 2, w, h);
    else { ctx.fillStyle = 'rgba(20,20,22,.7)'; ctx.fillRect(-w / 2, -h / 2, w, h); }
    ctx.restore(); return;
  }
  ctx.lineCap = 'butt'; ctx.lineJoin = it.type === 'pen' ? 'bevel' : 'miter'; ctx.miterLimit = 4;
  ctx.strokeStyle = ctx.fillStyle = it.color;
  ctx.lineWidth = it.w || 1;
  if (it.type === 'sym') { ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(-v.r); drawSym(ctx, it, 0, 0, symS()); ctx.restore(); return; }
  if (meta(it)) return;
  if (it.type === 'wp') {
    const d = badgeD(), r = d * 0.42, cy = -1.9 * r;
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(-v.r);
    const th = Math.acos(r / -cy), shape = () => { ctx.beginPath(); ctx.arc(0, cy, r, Math.PI / 2 + th, Math.PI / 2 - th + TAU); ctx.lineTo(0, 0); ctx.closePath(); };
    shape(); ctx.lineWidth = d * 0.16; ctx.strokeStyle = '#000'; ctx.lineJoin = 'miter'; ctx.stroke();
    shape(); ctx.fillStyle = it.color; ctx.fill();
    wpGlyph(it, cy, r);
    ctx.font = `800 ${d * 0.7}px "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = d * 0.18; ctx.strokeStyle = '#000'; ctx.strokeText(it.n, r + d * 0.18, cy);
    ctx.fillStyle = '#fff'; ctx.fillText(it.n, r + d * 0.18, cy);
    ctx.restore(); return;
  }
  if (it.type === 'num') {
    if (setg.hideNums) return;
    const d = badgeD();
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(-v.r);
    ctx.beginPath(); ctx.arc(0, 0, d / 2, 0, TAU);
    ctx.fillStyle = it.color; ctx.fill();
    ctx.lineWidth = d * 0.09; ctx.strokeStyle = inkFor(it.color) === '#111' ? '#111' : '#fff'; ctx.stroke();
    badgeFont(ctx, d, it.n); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = inkFor(it.color); ctx.fillText(it.n, 0, d * 0.04);
    ctx.restore(); return;
  }
  if (it.type === 'note') {
    const h = it.z / 2;
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(-v.r);
    ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
    ctx.fillStyle = it.color; ctx.fillRect(-h, -h, it.z, it.z);
    ctx.shadowColor = 'transparent';
    if (it.t) textBlock(it.t, it.z * 0.84, it.z * 0.84, it.z * 0.2, inkFor(it.color), null);
    ctx.restore(); return;
  }
  if (it.type === 'frame') {
    const b = bbox(it);
    ctx.save(); ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    ctx.lineWidth = 2 / v.s; ctx.strokeStyle = it.color; ctx.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    if (it.n) { ctx.font = `600 ${13 / v.s}px ${FF}`; ctx.textBaseline = 'bottom'; ctx.textAlign = 'left'; ctx.lineJoin = 'round'; ctx.lineWidth = 3 / v.s; ctx.strokeStyle = '#000'; ctx.strokeText(it.n, b[0], b[1] - 4 / v.s); ctx.fillStyle = '#fff'; ctx.fillText(it.n, b[0], b[1] - 4 / v.s); }
    ctx.restore(); return;
  }
  if (it.type === 'shape') {
    const k = shapePts(it), cx = (it.a[0] + it.b[0]) / 2, cy = (it.a[1] + it.b[1]) / 2, w = Math.abs(it.b[0] - it.a[0]), h = Math.abs(it.b[1] - it.a[1]);
    ctx.beginPath();
    if (it.k === 'ell') ctx.ellipse(cx, cy, w / 2, h / 2, it.rot || 0, 0, TAU);
    else { k.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); }
    if (it.f) { ctx.save(); ctx.globalAlpha = 0.35; ctx.fill(); ctx.restore(); }
    if (it.d) ctx.setLineDash([it.w * 3, it.w * 2.2]);
    ctx.stroke(); ctx.setLineDash([]);
    if (it.t) {
      const cl = it.k === 'call', nar = it.k === 'tri' || it.k === 'dia' || it.k === 'star';
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(it.rot || 0); if (cl) ctx.translate(0, -h * 0.125);
      textBlock(it.t, w * (nar ? 0.5 : 0.8), h * (cl ? 0.6 : nar ? 0.45 : 0.8), Math.min(w, h) * 0.22, it.color, '#000');
      ctx.restore();
    }
    return;
  }
  if (it.type === 'conn') {
    const q = connPts(it), n = q.length;
    if (n < 2) return;
    ctx.lineJoin = 'round';
    if (it.d) ctx.setLineDash([it.w * 3, it.w * 2.2]);
    ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.setLineDash([]);
    let L = 0; for (let i = 1; i < n; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]);
    const hl = Math.min(Math.max(it.w * 7, unit() * 1.6), L * 0.4);
    ctx.lineJoin = 'miter';
    if (it.h1) arrowHead(q[n - 1][0], q[n - 1][1], Math.atan2(q[n - 1][1] - q[n - 2][1], q[n - 1][0] - q[n - 2][0]), hl);
    if (it.h0) arrowHead(q[0][0], q[0][1], Math.atan2(q[0][1] - q[1][1], q[0][0] - q[1][0]), hl);
    return;
  }
  if (it.type === 'pen') {
    if (it.hl) { ctx.save(); ctx.globalAlpha = 0.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; }
    ctx.beginPath();
    it.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
    if (it.pts.length === 1) { const q = it.pts[0], h = (it.w || 1) / 2; ctx.fillRect(q[0] - h, q[1] - h, h * 2, h * 2); } else ctx.stroke();
    if (it.hl) ctx.restore();
  } else if (it.type === 'line') {
    ctx.beginPath(); ctx.moveTo(it.a[0], it.a[1]); ctx.lineTo(it.b[0], it.b[1]); ctx.stroke();
  } else if (it.type === 'arrow') {
    const [ax, ay] = it.a, [bx, by] = it.b, ln = Math.hypot(bx - ax, by - ay);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    arrowHead(bx, by, Math.atan2(by - ay, bx - ax), Math.min(Math.max(it.w * 7, unit() * 1.6), ln * 0.6));
  } else if (it.type === 'fire') {
    const g = fireGeom(it); if (!g) return;
    ctx.miterLimit = 8;
    ctx.beginPath();
    ctx.moveTo(g.pa[0], g.pa[1]); ctx.lineTo(it.a[0], it.a[1]); ctx.lineTo(g.aa[0], g.aa[1]);
    ctx.moveTo(g.pb[0], g.pb[1]); ctx.lineTo(it.b[0], it.b[1]); ctx.lineTo(g.ab[0], g.ab[1]);
    ctx.moveTo(it.a[0], it.a[1]); ctx.lineTo(it.b[0], it.b[1]);
    ctx.stroke();
    const h0 = Math.max(it.w * 7, unit() * 1.6);
    arrowHead(g.aa[0], g.aa[1], g.na, Math.min(h0, g.la * 0.6)); arrowHead(g.ab[0], g.ab[1], g.nb, Math.min(h0, g.lb * 0.6));
  } else if (it.type === 'box') {
    const k = boxPts(it);
    ctx.beginPath(); k.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath();
    if (it.f) { ctx.save(); ctx.globalAlpha = 0.35; ctx.fill(); ctx.restore(); }
    if (it.d) ctx.setLineDash([it.w * 3, it.w * 2.2]);
    ctx.stroke(); ctx.setLineDash([]);
  } else if (it.type === 'text') {
    ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(-v.r);
    ctx.font = `700 ${it.fs}px "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textBaseline = 'top'; ctx.textAlign = 'left';
    ctx.strokeStyle = '#000'; ctx.lineWidth = it.fs / 6;
    ctx.strokeText(it.t, 0, 0);
    ctx.fillText(it.t, 0, 0);
    ctx.restore();
  }
}

const mm = $('mm'), mmc = mm.getContext('2d');
let mmThumb = null, mmFor = null, mmD = 0, mmDown = false, meas = null;
