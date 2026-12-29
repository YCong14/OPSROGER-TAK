/* Minimappa, misura, ping, ridisegno e ricerca del segno sotto il cursore. */
const MM_MAX = 104;
function mmGeom() {
  const k = MM_MAX / Math.max(img.width, img.height);
  return { k, w: Math.max(1, Math.round(img.width * k)), h: Math.max(1, Math.round(img.height * k)) };
}
function paintMini() {
  if (ctx.canvas !== c) return;
  const st = $('stage');
  const hide = () => { mm.style.display = 'none'; st.classList.remove('mm'); };
  if (!img) return hide();
  const r = c.getBoundingClientRect(), T = 46;
  const fs = Math.min(r.width / img.width, (r.height - T) / img.height);
  if (!(v.s > fs * 1.3)) return hide();
  const g = mmGeom(), d = Math.min(2, dpr), W = g.w * d, H = g.h * d;
  if (mmFor !== img || mmD !== d) {
    mmThumb = document.createElement('canvas'); mmThumb.width = W; mmThumb.height = H;
    const tc = mmThumb.getContext('2d'); tc.imageSmoothingQuality = 'high'; tc.drawImage(img, 0, 0, W, H);
    mmFor = img; mmD = d;
  }
  if (mm.width !== W || mm.height !== H) { mm.width = W; mm.height = H; }
  mm.style.width = g.w + 'px'; mm.style.height = g.h + 'px'; mm.style.display = 'block'; st.classList.add('mm');
  mmc.setTransform(1, 0, 0, 1, 0, 0);
  mmc.drawImage(mmThumb, 0, 0);
  mmc.fillStyle = 'rgba(0,0,0,.5)'; mmc.fillRect(0, 0, W, H);
  const q = [[0, T], [r.width, T], [r.width, r.height], [0, r.height]].map(p => { const w = toWorld(p[0], p[1]); return [w[0] * g.k * d, w[1] * g.k * d]; });
  const path = () => { mmc.beginPath(); q.forEach((p, i) => i ? mmc.lineTo(p[0], p[1]) : mmc.moveTo(p[0], p[1])); mmc.closePath(); };
  mmc.save(); path(); mmc.clip(); mmc.drawImage(mmThumb, 0, 0); mmc.restore();
  items.forEach(it => {
    if (it.x === undefined || it.type === 'text' || hiddenIt(it) || (it.type === 'num' && setg.hideNums)) return;
    mmc.fillStyle = it.color || '#fff'; mmc.fillRect(it.x * g.k * d - d, it.y * g.k * d - d, 2 * d, 2 * d);
  });
  path(); mmc.strokeStyle = '#facc15'; mmc.lineWidth = Math.max(1, d); mmc.stroke();
}
function mmGo(e) {
  const g = mmGeom(), b = mm.getBoundingClientRect(), r = c.getBoundingClientRect(), T = 46;
  const p = [(e.clientX - b.left) / g.k, (e.clientY - b.top) / g.k];
  const co = Math.cos(v.r), si_ = Math.sin(v.r), cx = r.width / 2, cy = T + (r.height - T) / 2;
  v.x = cx - v.s * (co * p[0] - si_ * p[1]);
  v.y = cy - v.s * (si_ * p[0] + co * p[1]);
  draw();
}
mm.addEventListener('pointerdown', e => { e.preventDefault(); mmDown = true; mm.setPointerCapture(e.pointerId); mmGo(e); });
mm.addEventListener('pointermove', e => { if (mmDown) mmGo(e); });
const mmUp = () => { if (mmDown) { mmDown = false; save(); } };
mm.addEventListener('pointerup', mmUp);
mm.addEventListener('pointercancel', mmUp);

const centreOf = it => (it.type === 'sym' || it.type === 'num' || it.type === 'wp') ? [it.x, it.y] : (b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2])(bbox(it));
function measSnap(p) {
  const tol = (matchMedia('(pointer: coarse)').matches ? 18 : 10) / v.s;
  for (let i = items.length - 1; i >= 0; i--) if (!meta(items[i]) && hit(items[i], p, tol)) return { pt: centreOf(items[i]), it: items[i] };
  return { pt: p, it: null };
}
function measDown(e) {
  const s = measSnap(world(e));
  if (!meas || meas.stage === 'done') meas = { a: s.pt, ia: s.it, b: s.pt, ib: null, stage: 'drag', sx: e.clientX, sy: e.clientY };
  else if (meas.stage === 'wait') { meas.b = s.pt; meas.ib = s.it; meas.stage = 'done'; }
  draw();
}
function measMove(e) {
  if (!meas || meas.stage === 'done') return;
  const s = measSnap(world(e));
  meas.b = s.pt; meas.ib = s.it; draw();
}
function measUp(e) {
  if (!meas || meas.stage !== 'drag') return;
  meas.stage = Math.hypot(e.clientX - meas.sx, e.clientY - meas.sy) > 8 ? 'done' : 'wait';
  draw();
}
function measText() {
  const dx = meas.b[0] - meas.a[0], dy = meas.b[1] - meas.a[1];
  if (!dx && !dy) return '';
  const deg = ((Math.round(Math.atan2(dx, -dy) * 180 / Math.PI) % 360) + 360) % 360;
  let t = String(deg).padStart(3, '0') + '°';
  return t;
}
function drawMeas() {
  if (!meas) return;
  const a = meas.a, b = meas.b, u = 1 / v.s, F = '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
  const ring = (q, rad) => { ctx.beginPath(); ctx.arc(q[0], q[1], rad * u, 0, TAU); ctx.stroke(); };
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5 * u; ctx.setLineDash([5 * u, 4 * u]);
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0], a[1] - 46 * u); ctx.stroke();
  ctx.setLineDash([]);
  ctx.save(); ctx.translate(a[0], a[1] - 54 * u); ctx.rotate(-v.r);
  ctx.font = `700 ${11 * u}px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('N', 0, 0);
  ctx.restore();
  ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.5 * u;
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  ring(a, meas.ia ? 16 : 5);
  ring(b, meas.ib ? 16 : 5);
  const t = measText();
  if (t) {
    ctx.save(); ctx.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ctx.rotate(-v.r);
    ctx.font = `700 ${13 * u}px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const gt = grid && img ? fmt8(toGrid(b)) : '', tw = Math.max(ctx.measureText(t).width, gt ? ctx.measureText(gt).width : 0), top = gt ? -50 : -32;
    ctx.fillStyle = 'rgba(20,20,22,.94)'; ctx.fillRect(-tw / 2 - 7 * u, top * u, tw + 14 * u, (gt ? 40 : 22) * u);
    ctx.fillStyle = '#facc15'; ctx.fillText(t, 0, (gt ? -39 : -21) * u);
    if (gt) ctx.fillText(gt, 0, -21 * u);
    ctx.restore();
  }
  ctx.restore();
}
addEventListener('keydown', e => { if (e.key === 'Escape' && meas && e.target.tagName !== 'INPUT') { meas = null; draw(); } });

let pings = [], pingRaf = 0, pingSent = 0, myNick = '';
const pingSeen = new Map();
const PING_MS = 3600;
function addPing(x, y, col, nm) {
  if (pings.length >= 12) pings.shift();
  pings.push({ x, y, col, nm, t0: performance.now() });
  if (!pingRaf) pingRaf = requestAnimationFrame(pingTick);
}
function pingTick() {
  const now = performance.now();
  pings = pings.filter(q => now - q.t0 < PING_MS);
  draw();
  pingRaf = pings.length ? requestAnimationFrame(pingTick) : 0;
}
function sendPing(p) {
  const now = Date.now();
  if (now - pingSent < 350) return;
  pingSent = now;
  addPing(p[0], p[1], color, '');
  if (!room || !channel) return;
  try {
    const r = channel.send({ type: 'broadcast', event: 'ping', payload: { id: clientId, x: p[0], y: p[1], c: color, n: myNick } });
    if (r && r.catch) r.catch(() => {});
  } catch (e) {}
}
function onPing(d) {
  if (!d || typeof d !== 'object' || d.id === clientId || typeof d.id !== 'string') return;
  if (!num(d.x) || !num(d.y) || Math.abs(d.x) > 1e6 || Math.abs(d.y) > 1e6) return;
  const now = Date.now(), key = d.id.slice(0, 40);
  if (now - (pingSeen.get(key) || 0) < 300) return;
  if (pingSeen.size > 200) pingSeen.clear();
  pingSeen.set(key, now);
  const col = typeof d.c === 'string' && /^#[0-9a-f]{6}$/i.test(d.c) ? d.c : '#ffffff';
  let nm = typeof d.n === 'string' ? d.n.slice(0, 16) : '';
  if (isBad(nm)) nm = 'Player';
  addPing(d.x, d.y, col, nm);
}
function drawPings() {
  if (!pings.length || ctx.canvas !== c) return;
  const now = performance.now(), u = 1 / v.s, F = '"IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.save();
  pings.forEach(q => {
    const a = now - q.t0, fade = Math.max(0, 1 - a / PING_MS);
    ctx.strokeStyle = q.col; ctx.fillStyle = q.col;
    for (let k = 0; k < 3; k++) {
      const ph = (a - k * 700) / 1500;
      if (ph <= 0 || ph >= 1) continue;
      ctx.globalAlpha = (1 - ph) * 0.9;
      ctx.lineWidth = 3 * u;
      ctx.beginPath(); ctx.arc(q.x, q.y, (8 + 56 * ph) * u, 0, TAU); ctx.stroke();
    }
    ctx.globalAlpha = Math.min(1, fade * 1.6);
    ctx.beginPath(); ctx.arc(q.x, q.y, 6 * u, 0, TAU); ctx.fill();
    ctx.lineWidth = 2 * u; ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.arc(q.x, q.y, 6 * u, 0, TAU); ctx.stroke();
    if (q.nm) {
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(-v.r);
      ctx.font = `700 ${12 * u}px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(q.nm).width;
      ctx.globalAlpha = Math.min(1, fade * 1.6) * 0.92;
      ctx.fillStyle = 'rgba(20,20,22,.92)'; ctx.fillRect(-tw / 2 - 6 * u, -34 * u, tw + 12 * u, 18 * u);
      ctx.fillStyle = '#fff'; ctx.fillText(q.nm, 0, -25 * u);
      ctx.restore();
    }
  });
  ctx.restore();
}
// Senza mappa: lo stemma UNIDB, tenue, al centro della parte di schermo libera dai pannelli.
const embImg = $('homeLogo'); if (embImg && !embImg.complete) embImg.addEventListener('load', () => { if (!img) draw(); });
function emblem(w, h) {
  if (!embImg || !embImg.naturalWidth) return;
  const k = dpr, R = c.getBoundingClientRect(), U = $('units'), p = U && U.classList.contains('open') && innerWidth > 760 ? U : $('toolbar'), L = Math.max(0, p.getBoundingClientRect().right - R.left) * k;
  const s = Math.min((w - L) * .62, h * .56, embImg.naturalWidth * k), t = s * embImg.naturalHeight / embImg.naturalWidth;
  ctx.save(); ctx.globalAlpha = .13; ctx.drawImage(embImg, L + (w - L - s) / 2, (h - t) / 2 + 14 * k, s, t); ctx.restore();
}
function draw() {
  const w = c.width, h = c.height;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = img ? '#141416' : '#000'; // senza mappa: tutto nero
  ctx.fillRect(0, 0, w, h);
  if (!img) emblem(w, h);

  { const k = dpr * v.s, co = Math.cos(v.r), si_ = Math.sin(v.r); ctx.setTransform(k * co, k * si_, -k * si_, k * co, dpr * v.x, dpr * v.y); }
  if (img) ctx.drawImage(img, 0, 0);
  drawGrid();
  drawAll();
  drawGridMarks();
  drawMeas();
  drawPings();
  if (cur) {
    if (cur.type === 'lasso') { ctx.save(); ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 1.5 / v.s; ctx.setLineDash([5 / v.s, 4 / v.s]); ctx.fillStyle = 'rgba(59,130,246,.08)'; ctx.beginPath(); cur.pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    else drawItem(cur);
  }
  multi = multi.filter(i => items.includes(i) && !hiddenIt(i));
  if (multi.length) {
    ctx.save(); ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2 / v.s; ctx.setLineDash([6 / v.s, 4 / v.s]);
    multi.forEach(it => { const b = bbox(it), pad = 5 / v.s; ctx.save(); if (UPRIGHT(it)) { ctx.translate(it.x, it.y); ctx.rotate(-v.r); ctx.translate(-it.x, -it.y); } ctx.strokeRect(b[0] - pad, b[1] - pad, b[2] - b[0] + 2 * pad, b[3] - b[1] + 2 * pad); ctx.restore(); });
    ctx.restore();
  }
  if (sel && (!items.includes(sel) || hiddenIt(sel) || (sel.type === 'num' && setg.hideNums))) sel = null;
  if (sel) {
    const b = bbox(sel), pad = 5 / v.s;
    ctx.save(); ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2 / v.s; ctx.setLineDash([6 / v.s, 4 / v.s]);
    if (UPRIGHT(sel)) { ctx.translate(sel.x, sel.y); ctx.rotate(-v.r); ctx.translate(-sel.x, -sel.y); }
    ctx.strokeRect(b[0] - pad, b[1] - pad, b[2] - b[0] + 2 * pad, b[3] - b[1] + 2 * pad);
    if (sel.type === 'fire' && tool === 'pan') {
      const g = fireGeom(sel);
      if (g) { ctx.setLineDash([]); ctx.fillStyle = '#141416'; [g.aa, g.pa, g.ab, g.pb].forEach(q => { ctx.beginPath(); ctx.arc(q[0], q[1], 6 / v.s, 0, TAU); ctx.fill(); ctx.stroke(); }); }
    }
    if (sel.type === 'conn' && tool === 'pan') {
      ctx.setLineDash([]); ctx.fillStyle = '#141416';
      connEnds(sel).forEach(q => { ctx.beginPath(); ctx.arc(q[0], q[1], 6 / v.s, 0, TAU); ctx.fill(); ctx.stroke(); });
    }
    if (ROTATABLE(sel) && tool === 'pan') {
      const hp = rotHandle(sel);
      ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(hp[0], hp[1] + 14 / v.s); ctx.lineTo(hp[0], hp[1]); ctx.stroke();
      ctx.beginPath(); ctx.arc(hp[0], hp[1], 7 / v.s, 0, TAU); ctx.fillStyle = '#141416'; ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  const anySel = (!!sel || multi.length > 0) && tool === 'pan';
  $('selbar').classList.toggle('open', anySel);
  $('selbar').classList.toggle('multi', !sel && multi.length > 0);
  $('stage').classList.toggle('hassel', anySel);
  const shw = (id, on) => { $(id).style.display = on ? 'flex' : 'none'; };
  shw('selFill', sel && (sel.type === 'shape' || sel.type === 'box')); $('selFill').classList.toggle('on', !!(sel && sel.f));
  shw('selDash', sel && (sel.type === 'shape' || sel.type === 'box' || sel.type === 'conn')); $('selDash').classList.toggle('on', !!(sel && sel.d));
  shw('selStyle', sel && sel.type === 'conn'); shw('selHead', sel && sel.type === 'conn');
  if (sel && sel.type === 'conn' && $('selStyle').dataset.s !== sel.s) { $('selStyle').dataset.s = sel.s; $('selStyle').innerHTML = svg(ICONS['c_' + (sel.s || 's')]); }
  if (sel && sel.type === 'conn') $('selHead').classList.toggle('on', !!(sel.h0 || sel.h1));
  paintSelNum(); paintNav(); _drawSide();
  $('selbar').classList.toggle('rot', !!sel && ROTATABLE(sel));
  $('selAng').style.display = sel && sel.type === 'fire' ? 'block' : 'none';
  if (sel && sel.type === 'fire' && document.activeElement !== $('selAng')) $('selAng').value = Math.round(sel.ang || 45);
  $('selLbl').style.display = sel && sel.type === 'num' ? 'block' : 'none';
  if (sel && (sel.type === 'num' || sel.type === 'wp') && document.activeElement !== $('selLbl')) { $('selLbl').maxLength = sel.type === 'wp' ? 24 : 8; $('selLbl').value = sel.n; }
  $('selEdit').style.display = sel && ((sel.type === 'sym' && /^\d{20}$/.test(sel.sidc)) || sel.type === 'note' || sel.type === 'shape' || sel.type === 'frame') ? 'flex' : 'none';
  if (sel) $('selEdit').title = sel.type === 'sym' ? 'Edit symbol' : sel.type === 'frame' ? 'Rename' : 'Edit text';
  if (sbEdit && sel !== sbEdit) closeSym();
  paintMini();
}

const toWorld = (px, py) => {
  const dx = px - v.x, dy = py - v.y, co = Math.cos(v.r), si_ = Math.sin(v.r);
  return [(co * dx + si_ * dy) / v.s, (-si_ * dx + co * dy) / v.s];
};
const world = e => { const r = c.getBoundingClientRect(); return toWorld(e.clientX - r.left, e.clientY - r.top); };
function recenter() {
  if (!img) return;
  stopFollow();
  const r = c.getBoundingClientRect(), T = 46, h = r.height - T - 56;
  const co = Math.cos(v.r), si_ = Math.sin(v.r), wx = img.width / 2, wy = img.height / 2;
  const bw = Math.abs(img.width * co) + Math.abs(img.height * si_), bh = Math.abs(img.width * si_) + Math.abs(img.height * co);
  const s = Math.min(r.width / bw, h / bh);
  v.s = s; v.x = r.width / 2 - s * (co * wx - si_ * wy); v.y = T + h / 2 - s * (si_ * wx + co * wy);
  draw(); save();
}
$('ctrBtn').onclick = recenter;
function setRot(r2, px, py) {
  stopFollow();
  const b = c.getBoundingClientRect();
  if (px === undefined) { px = b.width / 2; py = b.height / 2; }
  const w = toWorld(px, py);
  v.r = Math.abs(normA(r2)) < 1e-9 ? 0 : normA(r2);
  const co = Math.cos(v.r), si_ = Math.sin(v.r);
  v.x = px - v.s * (co * w[0] - si_ * w[1]);
  v.y = py - v.s * (si_ * w[0] + co * w[1]);
  draw(); save();
}

function segDist(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}
function inPoly(p, k) {
  let c = false;
  for (let i = 0, j = k.length - 1; i < k.length; j = i++) if ((k[i][1] > p[1]) !== (k[j][1] > p[1]) && p[0] < (k[j][0] - k[i][0]) * (p[1] - k[i][1]) / (k[j][1] - k[i][1]) + k[i][0]) c = !c;
  return c;
}
function topHit(p, tol) {
  for (let i = items.length - 1; i >= 0; i--) if (items[i].type !== 'img' && items[i].type !== 'frame' && hit(items[i], p, tol)) return i;
  for (let i = items.length - 1; i >= 0; i--) if (items[i].type === 'img' && hit(items[i], p, tol)) return i;
  for (let i = items.length - 1; i >= 0; i--) if (items[i].type === 'frame' && hit(items[i], p, tol)) return i;
  return -1;
}
function hit(it, p, tol) {
  if (hiddenIt(it)) return false;
  if (it.type === 'sym') return Math.hypot(p[0] - it.x, p[1] - it.y) < symR() + tol;
  if (meta(it)) return false;
  if (it.type === 'wp') {
    const r = badgeD() * 0.42, dx = p[0] - it.x, dy = p[1] - it.y, co = Math.cos(v.r), si_ = Math.sin(v.r);
    const lx = co * dx - si_ * dy, ly = si_ * dx + co * dy;
    return Math.abs(lx) < r + tol && ly > -2.9 * r - tol && ly < tol;
  }
  if (it.type === 'num') return !setg.hideNums && Math.hypot(p[0] - it.x, p[1] - it.y) < badgeD() / 2 + tol;
  if (it.type === 'pen') {
    for (let i = 0; i < it.pts.length; i++)
      if (segDist(p, it.pts[i], it.pts[i + 1] || it.pts[i]) < tol + it.w / 2) return true;
    return false;
  }
  if (it.type === 'line' || it.type === 'arrow') return segDist(p, it.a, it.b) < tol + it.w / 2;
  if (it.type === 'fire') {
    const g = fireGeom(it); if (!g) return false;
    const r = tol + it.w / 2;
    return [[it.a, it.b], [it.a, g.aa], [it.a, g.pa], [it.b, g.ab], [it.b, g.pb]].some(q => segDist(p, q[0], q[1]) < r);
  }
  if (it.type === 'img') return it.k !== 'map' && inPoly(p, boxPts(it));
  if (it.type === 'shape') { const k = shapePts(it); return ((it.f || it.t) && inPoly(p, k)) || k.some((q, i) => segDist(p, q, k[(i + 1) % k.length]) < tol + it.w / 2); }
  if (it.type === 'conn') { const q = connPts(it); for (let i = 0; i < q.length - 1; i++) if (segDist(p, q[i], q[i + 1]) < tol + it.w / 2) return true; return false; }
  if (it.type === 'note') {
    const dx = p[0] - it.x, dy = p[1] - it.y, co = Math.cos(v.r), si_ = Math.sin(v.r), lx = co * dx - si_ * dy, ly = si_ * dx + co * dy;
    return Math.abs(lx) < it.z / 2 + tol && Math.abs(ly) < it.z / 2 + tol;
  }
  if (it.type === 'frame') {
    const b = bbox(it), ft = 18 / v.s;
    if (p[0] >= b[0] - tol && p[0] <= b[0] + frameTitleW(it) + tol && p[1] >= b[1] - ft - tol && p[1] <= b[1] + tol) return true;
    const k = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]];
    return k.some((q, i) => segDist(p, q, k[(i + 1) % 4]) < tol + 3 / v.s);
  }
  if (it.type === 'box') {
    const k = boxPts(it);
    return (it.f && inPoly(p, k)) || k.some((q, i) => segDist(p, q, k[(i + 1) % 4]) < tol + it.w / 2);
  }
  ctx.font = `700 ${it.fs}px "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`;
  const tw = ctx.measureText(it.t).width, dx = p[0] - it.x, dy = p[1] - it.y, co = Math.cos(v.r), si_ = Math.sin(v.r);
  const lx = co * dx - si_ * dy, ly = si_ * dx + co * dy;
  return lx > -tol && lx < tw + tol && ly > -tol && ly < it.fs + tol;
}
function erase(p) {
  const tol = (matchMedia('(pointer: coarse)').matches ? 18 : 10) / v.s;
  const i = topHit(p, tol);
  if (i < 0 || items[i].type === 'img') return;
  if (!mayEdit(items[i])) return deny(items[i]);
  record({ t: 'del', it: items[i], i });
  pushDel([items[i].id]);
  items.splice(i, 1);
  save(); draw();
}
