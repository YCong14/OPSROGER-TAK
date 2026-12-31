/* Mouse, tocco, selezione e trascinamento. */
const ptrs = new Map();
let pinch = null, ignore = false;
function pinchNow() {
  const a = [...ptrs.values()], r = c.getBoundingClientRect();
  return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, ang: Math.atan2(a[1].y - a[0].y, a[1].x - a[0].x),
    mx: (a[0].x + a[1].x) / 2 - r.left, my: (a[0].y + a[1].y) / 2 - r.top };
}
function startPinch() { stopFollow(); pinch = { ...pinchNow(), v: { ...v }, rot: false, off: 0 }; ignore = true; }
function updatePinch() {
  if (ptrs.size < 2) return;
  const n = pinchNow();
  const s = Math.min(150, Math.max(0.02, pinch.v.s * n.d / pinch.d));
  const da = normA(n.ang - pinch.ang);
  if (!pinch.rot && Math.abs(da) > 0.2) { pinch.rot = true; pinch.off = da; }
  let r = pinch.v.r || 0;
  if (pinch.rot) { r = normA(r + da - pinch.off); if (Math.abs(r) < 0.07) r = 0; }
  const w = [(Math.cos(pinch.v.r) * (pinch.mx - pinch.v.x) + Math.sin(pinch.v.r) * (pinch.my - pinch.v.y)) / pinch.v.s,
             (-Math.sin(pinch.v.r) * (pinch.mx - pinch.v.x) + Math.cos(pinch.v.r) * (pinch.my - pinch.v.y)) / pinch.v.s];
  v.s = s; v.r = r;
  v.x = n.mx - s * (Math.cos(r) * w[0] - Math.sin(r) * w[1]);
  v.y = n.my - s * (Math.sin(r) * w[0] + Math.cos(r) * w[1]);
  draw();
}

c.addEventListener('mousedown', e => e.preventDefault());
c.addEventListener('contextmenu', e => e.preventDefault());

c.addEventListener('pointerdown', e => {
  if ($('menu').classList.contains('open')) { $('menu').classList.remove('open'); return; }
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { commitText(); endDrag(); cur = null; erasing = false; pan = null; startPinch(); draw(); return; }
  if (ptrs.size > 2 || ignore) return;
  $('drawbar').classList.remove('open');
  if (ro() && !(tool === 'sym' && SIG.on) && tool !== 'pan' && tool !== 'meas' && tool !== 'ping' && tool !== 'lasso' && e.button === 0) { toast(OP.d.st === 'done' ? 'Operation closed: read only' : 'Room is locked'); return; }
  if (tool !== 'text') commitText();
  c.setPointerCapture(e.pointerId);
  if (calib && calib.stage === 'tap' && e.button === 0) {
    pan = { sx: e.clientX, sy: e.clientY, vx: v.x, vy: v.y }; calib.down = { x: e.clientX, y: e.clientY }; return;
  }
  if (tool === 'pan' && e.button === 0) {
    const p = world(e), tol = (matchMedia('(pointer: coarse)').matches ? 18 : 10) / v.s;
    if (sel && sel.type === 'fire' && items.includes(sel) && !lockedOut()) {
      const g = fireGeom(sel);
      if (g) {
        let bi = -1, bd = Infinity;
        [g.aa, g.pa, g.ab, g.pb].forEach((q, i) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; bi = i; } });
        if (bd < tol * 1.2 + 6 / v.s) { drag = { it: sel, before: clone(sel), arm: bi, moved: false }; return; }
      }
    }
    if (sel && ROTATABLE(sel) && items.includes(sel) && !lockedOut()) {
      const hp = rotHandle(sel);
      if (Math.hypot(p[0] - hp[0], p[1] - hp[1]) < tol * 1.2 + 7 / v.s) { const pv = rotPivot(sel); drag = { it: sel, before: clone(sel), rot: true, pv, a0: Math.atan2(p[1] - pv[1], p[0] - pv[0]), moved: false }; return; }
    }
    if (sel && sel.type === 'conn' && items.includes(sel) && !lockedOut()) {
      const k = connEnds(sel).findIndex(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < tol * 1.2 + 7 / v.s);
      if (k > -1) { drag = { it: sel, before: clone(sel), end: k, moved: false }; return; }
    }
    const hi = topHit(p, tol), h = hi < 0 ? null : items[hi];
    if (multi.length && h && multi.includes(h)) { drag = groupDrag(multi, p); return; }
    multi = [];
    peek = null;
    if (h && !mayEdit(h)) { sel = null; peekAt(h); deny(h); draw(); return; }
    sel = h;
    if (h) { if (h.type === 'frame') { drag = groupDrag([h].concat(inFrame(h)), p); } else drag = { it: h, before: clone(h), p0: p, moved: false }; draw(); return; }
    draw();
  }
  if (e.button === 1 || e.button === 2 || tool === 'pan') {
    stopFollow(); pan = { sx: e.clientX, sy: e.clientY, vx: v.x, vy: v.y };
    c.style.cursor = 'grabbing';
    return;
  }
  if (e.button !== 0) return;
  const p = world(e), w = SIZES[si] * unit();
  if (tool === 'pen' || tool === 'hl') { cur = { id: uuid(), type: 'pen', color, w: tool === 'hl' ? w * 4 : w, pts: [p] }; if (tool === 'hl') cur.hl = true; }
  else if (tool === 'shape') { cur = { id: uuid(), type: 'shape', k: opt.shape, color, w, a: p, b: p }; if (fillOn) cur.f = true; if (opt.dash) cur.d = true; }
  else if (tool === 'conn') { cur = { id: uuid(), type: 'conn', color, w, s: opt.cs, a: p, b: p }; if (opt.h0) cur.h0 = true; if (opt.h1) cur.h1 = true; if (opt.dash) cur.d = true; const t = attachAt(p); if (t) { cur.ca = t.id; cur.ua = t.u; } }
  else if (tool === 'frame') cur = { id: uuid(), type: 'frame', color, a: p, b: p, n: '' };
  else if (tool === 'lasso') cur = { type: 'lasso', pts: [p] };
  else if (tool === 'note') placeNote(p);
  else if (tool === 'line' || tool === 'box' || tool === 'arrow') { cur = { id: uuid(), type: tool, color, w, a: p, b: p }; if (tool === 'box' && fillOn) cur.f = true; }
  else if (tool === 'fire') cur = { id: uuid(), type: 'fire', color, w, ang: fireAng, a: p, b: p };
  else if (tool === 'text') openText(e);
  else if (tool === 'sym') placeSym(p);
  else if (tool === 'num') placeNum(p);
  else if (tool === 'wp') placeWp(p);
  else if (tool === 'eraser') { erasing = true; erase(p); }
  else if (tool === 'meas') { measDown(e); return; }
  else if (tool === 'ping') { sendPing(p); return; }
  else if (tool === 'here') { placeHere(p); return; }
  else if (tool === 'alt') { altClick(p); return; }
  draw();
});

c.addEventListener('pointermove', e => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch) { updatePinch(); return; }
  if (ignore) return;
  if (drag) {
    const p = world(e);
    if (drag.arm !== undefined) {
      const it = drag.it, g0 = fireGeom(drag.before);
      if (g0) {
        const o = drag.arm < 2 ? drag.before.a : drag.before.b, ar = clone(drag.before.arms || fireArms(drag.before.ang));
        ar[drag.arm] = [normA(Math.atan2(p[1] - o[1], p[0] - o[0]) - g0.base), Math.min(4, Math.max(0.05, Math.hypot(p[0] - o[0], p[1] - o[1]) / g0.ln))];
        it.arms = ar;
      }
    } else if (drag.rot) {
      let a = Math.atan2(p[1] - drag.pv[1], p[0] - drag.pv[0]) - drag.a0;
      if (!e.altKey) a = Math.round(a / (Math.PI / 36)) * (Math.PI / 36);
      rotateFrom(drag.it, drag.before, a);
    } else if (drag.group) {
      if (!drag.moved) drag.group.forEach(g => { if (g.it.type === 'conn') { detach(g.it, drag.ids); g.base = clone(g.it); } });
      drag.group.forEach(g => moveFrom(g.it, g.base, p[0] - drag.p0[0], p[1] - drag.p0[1]));
    } else if (drag.end !== undefined) {
      const it = drag.it; drag.lp = p;
      if (drag.end) { it.b = p; delete it.cb; delete it.ub; } else { it.a = p; delete it.ca; delete it.ua; }
    } else {
      if (!drag.moved && drag.it.type === 'conn') { detach(drag.it); drag.base = clone(drag.it); }
      moveFrom(drag.it, drag.base || drag.before, p[0] - drag.p0[0], p[1] - drag.p0[1]);
    }
    drag.moved = true; draw(); return;
  }
  if (pan) {
    v.x = pan.vx + (e.clientX - pan.sx);
    v.y = pan.vy + (e.clientY - pan.sy);
    draw(); return;
  }
  if (erasing) { erase(world(e)); return; }
  if (tool === 'meas') { measMove(e); return; }
  if (!cur) return;
  const p = world(e);
  if (cur.type === 'pen' || cur.type === 'lasso') cur.pts.push(p); else cur.b = p;
  draw();
});

function endPointer(e) {
  ptrs.delete(e.pointerId);
  if (pinch) { if (ptrs.size < 2) { pinch = null; save(); } if (!ptrs.size) ignore = false; return; }
  if (ignore) { if (!ptrs.size) ignore = false; return; }
  if (drag) { endDrag(); return; }
  if (pan) {
    if (calib && calib.down) { const d = Math.hypot(e.clientX - calib.down.x, e.clientY - calib.down.y); calib.down = null; if (d < 6) { pan = null; calibTap(world(e)); return; } }
    pan = null;
    c.style.cursor = tool === 'pan' ? 'grab' : tool === 'text' ? 'text' : 'crosshair';
    save(); return;
  }
  if (erasing) { erasing = false; return; }
  if (tool === 'meas') { measUp(e); return; }
  if (cur) {
    if (cur.type === 'lasso') { const L = cur.pts; cur = null; lassoSel(L); return; }
    let it = cur; cur = null;
    if (it.type === 'shape' || it.type === 'frame') {
      const x0 = Math.min(it.a[0], it.b[0]), y0 = Math.min(it.a[1], it.b[1]), x1 = Math.max(it.a[0], it.b[0]), y1 = Math.max(it.a[1], it.b[1]);
      if ((x1 - x0) * v.s < 8 && (y1 - y0) * v.s < 8) { const hw = (it.type === 'frame' ? 120 : 25) * unit(), hh = (it.type === 'frame' ? 80 : 25) * unit(); it.a = [it.a[0] - hw, it.a[1] - hh]; it.b = [it.a[0] + 2 * hw, it.a[1] + 2 * hh]; }
      else { it.a = [x0, y0]; it.b = [x1, y1]; }
      if (it.type === 'frame') it.n = 'Frame ' + (items.filter(i => i.type === 'frame').length + 1);
    }
    if (it.type === 'pen' && !it.hl && opt.smart) it = smartShape(it) || it;
    if (it.type === 'conn') { const t = attachAt(it.b); if (t && t.id !== it.ca) { it.cb = t.id; it.ub = t.u; } }
    const real = it.type === 'pen' || it.type === 'shape' || it.type === 'frame' || it.a[0] !== it.b[0] || it.a[1] !== it.b[1];
    if (real) { items.push(it); record({ t: 'add', it }); pushAdd(it); }
    save(); draw();
  }
}
c.addEventListener('pointerup', endPointer);
c.addEventListener('pointercancel', endPointer);

c.addEventListener('wheel', e => {
  e.preventDefault(); stopFollow();
  const r = c.getBoundingClientRect();
  const px = e.clientX - r.left, py = e.clientY - r.top;
  if (e.altKey) { setRot(v.r + (e.deltaY < 0 ? 1 : -1) * Math.PI / 36, px, py); return; }
  const ns = Math.min(150, Math.max(0.02, v.s * (e.deltaY < 0 ? 1.1 : 1 / 1.1)));
  v.x = px - (px - v.x) * (ns / v.s);
  v.y = py - (py - v.y) * (ns / v.s);
  v.s = ns;
  draw(); save();
}, { passive: false });

let sel = null, drag = null, fireAng = 45, multi = [];
const clone = o => JSON.parse(JSON.stringify(o));
function bbox(it) {
  if (it.type === 'pen') {
    let a = Infinity, b = Infinity, x = -Infinity, y = -Infinity;
    it.pts.forEach(q => { a = Math.min(a, q[0]); b = Math.min(b, q[1]); x = Math.max(x, q[0]); y = Math.max(y, q[1]); });
    return [a - it.w / 2, b - it.w / 2, x + it.w / 2, y + it.w / 2];
  }
  if (it.type === 'img') {
    const k = boxPts(it);
    return [Math.min(...k.map(q => q[0])), Math.min(...k.map(q => q[1])), Math.max(...k.map(q => q[0])), Math.max(...k.map(q => q[1]))];
  }
  if (it.type === 'box') {
    const k = boxPts(it), h = it.w / 2;
    return [Math.min(...k.map(q => q[0])) - h, Math.min(...k.map(q => q[1])) - h, Math.max(...k.map(q => q[0])) + h, Math.max(...k.map(q => q[1])) + h];
  }
  if (it.type === 'shape') { const k = shapePts(it), h = it.w / 2; return [Math.min(...k.map(q => q[0])) - h, Math.min(...k.map(q => q[1])) - h, Math.max(...k.map(q => q[0])) + h, Math.max(...k.map(q => q[1])) + h]; }
  if (it.type === 'conn') { const k = connPts(it), h = it.w / 2; return [Math.min(...k.map(q => q[0])) - h, Math.min(...k.map(q => q[1])) - h, Math.max(...k.map(q => q[0])) + h, Math.max(...k.map(q => q[1])) + h]; }
  if (it.type === 'note') { const h = it.z / 2; return [it.x - h, it.y - h, it.x + h, it.y + h]; }
  if (it.type === 'frame') return [Math.min(it.a[0], it.b[0]), Math.min(it.a[1], it.b[1]), Math.max(it.a[0], it.b[0]), Math.max(it.a[1], it.b[1])];
  if (it.type === 'line' || it.type === 'arrow') {
    const h = it.w / 2;
    return [Math.min(it.a[0], it.b[0]) - h, Math.min(it.a[1], it.b[1]) - h, Math.max(it.a[0], it.b[0]) + h, Math.max(it.a[1], it.b[1]) + h];
  }
  if (it.type === 'fire') {
    const g = fireGeom(it), h = it.w / 2, q = [it.a, it.b].concat(g ? [g.aa, g.pa, g.ab, g.pb] : []);
    return [Math.min(...q.map(x => x[0])) - h, Math.min(...q.map(x => x[1])) - h, Math.max(...q.map(x => x[0])) + h, Math.max(...q.map(x => x[1])) + h];
  }
  if (it.type === 'sym') { const z = symS(); return [it.x - z * .55, it.y - z * .6, it.x + z * .55, it.y + z * .5]; }
  if (it.type === 'num') { const h = badgeD() / 2; return [it.x - h, it.y - h, it.x + h, it.y + h]; }
  if (it.type === 'wp') { const r = badgeD() * 0.42; return [it.x - r, it.y - 2.9 * r, it.x + r, it.y]; }
  ctx.font = `700 ${it.fs}px "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`;
  return [it.x, it.y, it.x + ctx.measureText(it.t).width, it.y + it.fs];
}
function moveFrom(it, b, dx, dy) {
  if (it.type === 'pen') it.pts = b.pts.map(q => [q[0] + dx, q[1] + dy]);
  else if (it.type === 'line' || it.type === 'box' || it.type === 'arrow' || it.type === 'fire' || it.type === 'img' || it.type === 'shape' || it.type === 'conn' || it.type === 'frame') { it.a = [b.a[0] + dx, b.a[1] + dy]; it.b = [b.b[0] + dx, b.b[1] + dy]; }
  else { it.x = b.x + dx; it.y = b.y + dy; }
}
function gdim(it) {
  if (it.type === 'sym') return symS();
  if (it.type === 'num' || it.type === 'wp') return badgeD();
  if (it.type === 'note') return it.z;
  if (it.type === 'text') { ctx.font = `700 ${it.fs}px "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`; return ctx.measureText(it.t).width; }
  if (it.type === 'pen') {
    let a = Infinity, b = Infinity, x = -Infinity, y = -Infinity;
    it.pts.forEach(q => { a = Math.min(a, q[0]); b = Math.min(b, q[1]); x = Math.max(x, q[0]); y = Math.max(y, q[1]); });
    return Math.max(x - a, y - b);
  }
  return Math.max(Math.abs(it.b[0] - it.a[0]), Math.abs(it.b[1] - it.a[1]));
}
function scaleSel(f) {
  if (!sel || !isFinite(f) || f <= 0 || f === 1) return;
  if (sel.type === 'sym') { setSetting('sym', setg.sym * f); return; }
  if (sel.type === 'num' || sel.type === 'wp') { setSetting('badge', setg.badge * f); return; }
  const before = clone(sel), bb = bbox(sel), cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
  const sc = q => [cx + (q[0] - cx) * f, cy + (q[1] - cy) * f];
  if (sel.type === 'pen') sel.pts = sel.pts.map(sc);
  else if (sel.type === 'line' || sel.type === 'box' || sel.type === 'arrow' || sel.type === 'fire' || sel.type === 'img' || sel.type === 'shape' || sel.type === 'conn' || sel.type === 'frame') { sel.a = sc(sel.a); sel.b = sc(sel.b); }
  else if (sel.type === 'note') sel.z = Math.min(1e5, Math.max(2, sel.z * f));
  else sel.fs = Math.min(5000, Math.max(2, sel.fs * f));
  record({ t: 'mod', it: sel, before });
  pushUpd(sel); save(); draw();
}
function endDrag() {
  if (!drag) return;
  if (drag.moved) {
    if (drag.group) { record({ t: 'mods', list: drag.group.map(g => ({ it: g.it, before: g.before })) }); drag.group.forEach(g => pushUpd(g.it)); }
    else {
      if (drag.end !== undefined && drag.lp) { const t = attachAt(drag.lp); if (t) { if (drag.end) { drag.it.cb = t.id; drag.it.ub = t.u; } else { drag.it.ca = t.id; drag.it.ua = t.u; } } }
      record({ t: 'mod', it: drag.it, before: drag.before }); pushUpd(drag.it);
    }
    save();
  }
  drag = null;
}
$('selDel').onclick = () => {
  if (lockedOut()) return;
  const list = (multi.length ? multi : sel ? [sel] : []).map(it => ({ it, i: items.indexOf(it) })).filter(x => x.i > -1 && x.it.k !== 'map').sort((a, b) => a.i - b.i);
  if (!list.length) return;
  for (let j = list.length - 1; j >= 0; j--) items.splice(list[j].i, 1);
  record(list.length === 1 ? { t: 'del', it: list[0].it, i: list[0].i } : { t: 'dels', list });
  const ids = list.map(x => x.it.id); for (let j = 0; j < ids.length; j += 100) pushDel(ids.slice(j, j + 100));
  sel = null; multi = []; save(); draw();
};
const selMod = fn => { if (!sel || lockedOut()) return; const before = clone(sel); fn(sel); record({ t: 'mod', it: sel, before }); pushUpd(sel); save(); draw(); };
$('selFill').onclick = () => selMod(s => { if (s.f) delete s.f; else s.f = true; });
$('selDash').onclick = () => selMod(s => { if (s.d) delete s.d; else s.d = true; });
$('selStyle').onclick = () => selMod(s => { s.s = { s: 'e', e: 'c', c: 's' }[s.s] || 'e'; });
$('selHead').onclick = () => selMod(s => { const k = (s.h0 ? 2 : 0) + (s.h1 ? 1 : 0), n = { 0: 1, 1: 3, 2: 1, 3: 0 }[k]; delete s.h0; delete s.h1; if (n & 2) s.h0 = true; if (n & 1) s.h1 = true; });
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable || document.documentElement.classList.contains('land')) return;
  if ((e.key === 'Delete' || e.key === 'Backspace') && tool === 'pan' && (sel || multi.length)) { e.preventDefault(); $('selDel').click(); }
  else if (e.key === 'Escape' && (sel || multi.length)) { sel = null; multi = []; draw(); }
});
c.addEventListener('dblclick', e => {
  if (tool !== 'pan' || lockedOut()) return;
  const i = topHit(world(e), (TOUCH ? 18 : 10) / v.s), it = i < 0 ? null : items[i];
  if (it && !mayEdit(it)) return deny(it);
  if (it && (it.type === 'note' || it.type === 'shape' || it.type === 'frame')) editText(it);
});
$('selRotL').onclick = () => rotateSel(-Math.PI / 12);
$('selRotR').onclick = () => rotateSel(Math.PI / 12);
$('selEdit').onclick = () => { if (!sel) return; if (sel.type === 'sym') openSym(sel); else editText(sel); };
const selNum = $('selNum');
