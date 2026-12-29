/* Quote del terreno: punti con l'altezza (tipo "alt"), costa trovata dall'immagine e rilievo calcolato in mezzo.
   Le altezze sono in "stud", l'unita' del gioco: 1 stud = 0,3048 m (ricavato confrontando griglia e coordinate di BRM5). */
const STUD = .3048, ALT_MAX = 400;
const alts = () => items.filter(i => i.type === 'alt');
const altBoss = () => !room || ((!hostHash || boss()) && !ro());
const mText = z => Math.round(z * STUD) + ' m';

/* ---------- costa ---------- */
let maskFor = null, maskOut = null;
function landMask() { // griglia al massimo 255 x 255: 1 = terra
  if (maskFor === img && maskOut) return maskOut;
  const k = 254 / Math.max(img.width, img.height), W = Math.max(8, Math.round(img.width * k) + 1), H = Math.max(8, Math.round(img.height * k) + 1), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, W, H);
  const land = new Uint8Array(W * H).fill(1); let d = null; try { d = x.getImageData(0, 0, W, H).data; } catch (e) {}
  let sea = [9, 20, 30], island = false;
  if (d) {
    const edge = []; for (let i = 0; i < W; i++) edge.push(i, (H - 1) * W + i); for (let j = 0; j < H; j++) edge.push(j * W, j * W + W - 1);
    const med = q => edge.map(i => d[i * 4 + q]).sort((a, b) => a - b)[edge.length >> 1], ref = [med(0), med(1), med(2), med(3)];
    const wet = i => ref[3] < 40 ? d[i * 4 + 3] < 128 : Math.hypot(d[i * 4] - ref[0], d[i * 4 + 1] - ref[1], d[i * 4 + 2] - ref[2]) < 24;
    if (edge.filter(wet).length > edge.length * .6) { // il bordo e' quasi tutto dello stesso colore: e' mare
      const q = edge.filter(wet); q.forEach(i => { land[i] = 0; });
      while (q.length) { const i = q.pop(), a = i % W, b = (i / W) | 0; [[a > 0, i - 1], [a < W - 1, i + 1], [b > 0, i - W], [b < H - 1, i + W]].forEach(([ok, n]) => { if (ok && land[n] && wet(n)) { land[n] = 0; q.push(n); } }); }
      // scritte e bandierine isolate in mare non sono isole
      const seen = new Uint8Array(W * H);
      for (let s = 0; s < W * H; s++) { if (!land[s] || seen[s]) continue; const g = [s]; seen[s] = 1; for (let n = 0; n < g.length; n++) { const i = g[n], a = i % W; [a > 0 && i - 1, a < W - 1 && i + 1, i >= W && i - W, i < W * (H - 1) && i + W].forEach(m => { if (m !== false && land[m] && !seen[m]) { seen[m] = 1; g.push(m); } }); } if (g.length < W * H * .0012) g.forEach(i => { land[i] = 0; }); }
      island = true; if (ref[3] >= 40) sea = ref.slice(0, 3);
    }
  }
  maskFor = img; return (maskOut = { W, H, land, island, sea });
}

/* ---------- scala: dai punti di cui si conoscono anche le coordinate nel gioco ---------- */
function altCal() {
  const l = alts().filter(a => num(a.wx) && num(a.wz) && !a.e); return calPts(l) || calGrid();
}
// La griglia di BRM5 e' in metri: est = (x + 8192) * 0,3048, nord = (8192 - z) * 0,3048.
function calGrid() {
  if (!grid) return null; const m = gk(), s = STUD / m.kx; if (!(s > 0) || !(m.ky < 0) || Math.abs(-STUD / m.ky / s - 1) > .05) return null;
  return { s, err: 0, at: (wx, wz) => fromGrid([(wx + 8192) * STUD - .5, (8192 - wz) * STUD - .5]) };
}
function calPts(l) {
  if (l.length < 2) return null;
  const m = f => l.reduce((s, a) => s + f(a), 0) / l.length, X = m(a => a.wx), Z = m(a => a.wz), px = m(a => a.x), py = m(a => a.y);
  let n = 0, d = 0; l.forEach(a => { n += (a.wx - X) * (a.x - px) + (a.wz - Z) * (a.y - py); d += (a.wx - X) ** 2 + (a.wz - Z) ** 2; });
  if (d < 200 * 200 || n <= 0) return null; // troppo vicini tra loro per misurare
  const s = n / d, err = Math.max(...l.map(a => Math.hypot(px + s * (a.wx - X) - a.x, py + s * (a.wz - Z) - a.y)));
  return { s, err, at: (wx, wz) => [px + s * (wx - X), py + s * (wz - Z)] };
}

/* ---------- rilievo: ogni quota pesa di piu' da vicino, la costa vale zero ---------- */
let hfSig = '', hfOut = null;
function heightField() {
  const M = landMask(), l = alts(), sig = l.map(a => [a.x, a.y, a.z].map(Math.round).join()).join('|');
  if (hfOut && hfSig === sig && hfOut.img === img) return hfOut;
  const { W, H, land } = M, N = W * H, k = (W - 1) / img.width, h = new Float32Array(N), dist = new Float32Array(N).fill(1e4);
  if (M.island) {
    for (let i = 0; i < N; i++) if (!land[i]) dist[i] = 0;
    const rel = (i, n, c) => { if (dist[n] + c < dist[i]) dist[i] = dist[n] + c; };
    for (let j = 0; j < H; j++) for (let a = 0; a < W; a++) { const i = j * W + a; if (a) rel(i, i - 1, 1); if (j) { rel(i, i - W, 1); if (a) rel(i, i - W - 1, 1.414); if (a < W - 1) rel(i, i - W + 1, 1.414); } }
    for (let j = H - 1; j >= 0; j--) for (let a = W - 1; a >= 0; a--) { const i = j * W + a; if (a < W - 1) rel(i, i + 1, 1); if (j < H - 1) { rel(i, i + W, 1); if (a) rel(i, i + W - 1, 1.414); if (a < W - 1) rel(i, i + W + 1, 1.414); } }
  }
  const top = Math.max(0, ...l.map(a => a.z)), base = top ? Math.max(6, top * .012) : 1, P = l.map(a => [a.x * k, a.y * k, a.z]);
  for (let j = 0; j < H; j++) for (let a = 0; a < W; a++) {
    const i = j * W + a; if (!land[i]) continue;
    let s = 0, w = M.island ? .9 / Math.pow(dist[i], 2.6) : P.length ? 1e-6 : 1;
    for (const p of P) { const q = 1 / Math.pow((p[0] - a) ** 2 + (p[1] - j) ** 2 + .8, 1.3); s += q * p[2]; w += q; }
    h[i] = Math.max(base * Math.min(1, dist[i] / 2), s / w);
  }
  // una passata leggera: toglie gli scalini, lascia le cime
  const o = h.slice(); for (let j = 1; j < H - 1; j++) for (let a = 1; a < W - 1; a++) { const i = j * W + a; if (land[i]) h[i] = o[i] * .5 + (o[i - 1] + o[i + 1] + o[i - W] + o[i + W]) * .125; }
  hfSig = sig; return (hfOut = { img, W, H, h, top, M });
}
function heightAt(x, y) {
  const f = heightField(), a = Math.min(f.W - 1.001, Math.max(0, x / img.width * (f.W - 1))), b = Math.min(f.H - 1.001, Math.max(0, y / img.height * (f.H - 1))), i = a | 0, j = b | 0, u = a - i, t = b - j, g = (p, q) => f.h[q * f.W + p];
  return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - t) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * t;
}

/* ---------- le quote seguono la mappa, anche in un'altra stanza ---------- */
const altKey = () => { if (!room) return mapKey; try { return localStorage.getItem('squad-altkey:' + room) || ''; } catch (e) { return ''; } };
let altSaved = '', altT = 0;
const altKeep = () => { if (!altT) altT = setTimeout(() => { altT = 0; altKeepNow(); }, 500); };
function altKeepNow() {
  const k = altKey(), l = alts(); if (!k || !window.squadKV) return;
  const s = k + JSON.stringify(l); if (s === altSaved) return; if (!l.length && !altSaved.startsWith(k)) return; altSaved = s; squadKV.put('alt:' + k, clone(l)).catch(() => {});
}
const mapPreset = key => (window.SQUAD_MAPS || []).find(m => m.bytes && String(m.bytes) === key) || null;
function altPreset(key) {
  const m = mapPreset(key), g = m && cleanGrid(m.grid); if (!g || !m.alt) return [];
  const kx = (g.eb[0] - g.ea[0]) / (g.b[0] - g.a[0]), ky = (g.eb[1] - g.ea[1]) / (g.b[1] - g.a[1]), at = q => ({ type: 'alt', x: g.a[0] + ((q[0] + 8192) * STUD - .5 - g.ea[0]) / kx, y: g.a[1] + ((8192 - q[2]) * STUD - .5 - g.ea[1]) / ky, z: q[1] });
  return (m.hi || []).map(q => Object.assign(at(q), { wx: q[0], wz: q[2] })).concat(m.alt.map(q => Object.assign(at(q), { e: true })));
}
async function altRestore(key) {
  if (!key || !window.squadKV) return; const was = room;
  if (room) { try { localStorage.setItem('squad-altkey:' + room, key); } catch (e) {} }
  let l = null; try { l = await squadKV.get('alt:' + key); } catch (e) {}
  if (room !== was || alts().length || !altBoss()) return;
  if (!Array.isArray(l)) l = altPreset(key); // null = mai toccate, elenco vuoto = tolte apposta
  if (l.length) altPush(l);
}
function altPush(l) {
  l = l.slice(0, ALT_MAX - alts().length).map(a => { const id = uuid(); return cleanItem(Object.assign(clone(a), { id }), id); }).filter(Boolean); if (!l.length) return 0;
  items.push(...l); record({ t: 'import', list: l }); pushAdd(l); save(); draw(); return l.length;
}

/* ---------- stime di partenza, in proporzione al rettangolo che contiene le isole ---------- */
const RONO = [832,165,800,808,198,640,780,230,400,860,250,250,980,90,160,937,235,60,890,320,90,640,420,25,625,340,25,660,490,25,840,410,230,924,440,130,990,420,110,930,480,330,800,380,200,780,665,780,825,585,560,745,640,450,905,590,150,956,608,842,990,580,420,1010,630,300,870,530,200,780,530,330,890,685,20,760,750,90,745,810,50,620,720,60,575,830,40,690,630,70,560,760,60,1100,460,40,1080,380,110,1130,560,70,1195,350,380,1255,405,300,1290,350,90,1250,375,120,1250,450,160,1310,440,130,1240,530,50,1270,580,20,1205,560,12];
function seaBox() { const M = landMask(); if (!M.island) return null; let a = 1e9, b = 1e9, c1 = -1, d = -1; for (let i = 0; i < M.W * M.H; i++) if (M.land[i]) { const x = i % M.W, y = (i / M.W) | 0; a = Math.min(a, x); b = Math.min(b, y); c1 = Math.max(c1, x); d = Math.max(d, y); } return c1 < 0 ? null : [a, b, c1, d].map((q, i) => q / (i % 2 ? M.H - 1 : M.W - 1) * (i % 2 ? img.height : img.width)); }
function ronograd() {
  const b = seaBox(), r = b && (b[2] - b[0]) / (b[3] - b[1]);
  if (!b || Math.abs(r - 821 / 838) > .09) return toast('This does not look like the whole Ronograd map, with sea all around');
  const l = []; for (let i = 0; i < RONO.length; i += 3) l.push({ type: 'alt', x: b[0] + (RONO[i] - 527) / 821 * (b[2] - b[0]), y: b[1] + (RONO[i + 1] - 50) / 838 * (b[3] - b[1]), z: RONO[i + 2], e: true });
  const n = altPush(l); if (n) toast('Estimated relief added. Replace it with measured heights when you have them'); paintAlt(true);
}

/* ---------- strumento Quote ---------- */
const altBar = elx('div'); altBar.id = 'altbar'; $('stage').appendChild(altBar); ['pointerdown', 'wheel'].forEach(e => altBar.addEventListener(e, x => x.stopPropagation()));
let altQ = [], altSel = null, altPaint = '';
function altParse(t) {
  const out = [];
  t.split(/\n+/).forEach(line => {
    let s = line.replace(/^\s*\[[\d:. ]+\]\s*/, '').trim(); if (!s) return;
    const tp = /^teleport\s+player\s+\S+\s+(.+)$/i.exec(s); if (tp) s = tp[1];
    const n = s.replace(/(\d),(\d)/g, '$1.$2').split(/[\s,;]+/).map(Number);
    if (n.length >= 3 && n.length <= 4 && n.every(isFinite)) out.push({ wx: n[0], z: n[1], wz: n[2] });
    else if (n.length === 1 && isFinite(n[0])) out.push({ z: n[0] });
  });
  return out.filter(o => o.z >= -500 && o.z <= 20000);
}
function altAdd(p, o) {
  if (alts().length >= ALT_MAX) return toast('Height limit reached (' + ALT_MAX + ')');
  // una quota misurata sostituisce le stime vicine
  const near = o.e ? [] : alts().filter(a => a.e && Math.hypot(a.x - p[0], a.y - p[1]) < Math.max(img.width, img.height) * .035);
  near.forEach(a => altDrop(a));
  altPush([Object.assign({ type: 'alt', x: p[0], y: p[1] }, o)]);
}
function altDrop(a) { const i = items.indexOf(a); if (i < 0) return; record({ t: 'del', it: a, i }); items.splice(i, 1); pushDel([a.id]); save(); }
function altAuto() { // con la scala nota le righe del gioco si mettono da sole
  const C = altCal(); if (!C || !altQ.length) return; let n = 0, out = 0;
  altQ = altQ.filter(o => { if (!num(o.wx)) return true; const p = C.at(o.wx, o.wz); if (p[0] < 0 || p[1] < 0 || p[0] > img.width || p[1] > img.height) out++; else { altAdd(p, o); n++; } return false; });
  if (n || out) toast(n + ' heights placed' + (out ? ', ' + out + ' outside the map' : ''));
}
function altClick(p) {
  if (!img || !altBoss()) return;
  const near = alts().map(a => [Math.hypot(a.x - p[0], a.y - p[1]) * v.s, a]).sort((a, b) => a[0] - b[0])[0];
  if (!altQ.length) { altSel = near && near[0] < 16 ? near[1] : null; if (!altSel) toast('Write a height first, then click the map'); }
  else { const o = altQ.shift(); altAdd(p, o); altSel = null; altAuto(); if (!altQ.length && num(o.z) && !num(o.wx)) altQ = [{ z: o.z }]; }
  paintAlt(true); draw();
}
function paintAlt(force) {
  const on = tool === 'alt'; altBar.classList.toggle('open', on); if (!on) { altPaint = ''; altQ = []; altSel = null; return; }
  if (altSel && !items.includes(altSel)) altSel = null;
  const l = alts(), C = img && altCal(), sig = [l.length, l.filter(a => a.e).length, !!C, altQ.length, altSel && altSel.id, !!img, altBoss()].join(); if (!force && sig === altPaint) return; altPaint = sig;
  const keep = altBar.querySelector('textarea'), txt = keep ? keep.value : ''; altBar.textContent = '';
  const btn = (t, cl, f) => { const b = elx('button', 'sb ' + cl, t); b.type = 'button'; b.onclick = f; return b; };
  const h = elx('div', 'cdh'); h.append(elx('span', 'pt', 'Terrain heights'), btn('✕', 'alt', () => setTool('pan'))); altBar.appendChild(h);
  if (!img) { altBar.appendChild(elx('div', 'pe', 'Open a map first')); return; }
  if (!altBoss()) { altBar.appendChild(elx('div', 'pe', 'Only host and editors can change heights')); return; }
  if (altSel) { const r = elx('div', 'alrow'); r.append(elx('b', '', Math.round(altSel.z) + ' (' + mText(altSel.z) + ')'), elx('span', 'pe', altSel.e ? 'Estimated' : 'Measured'), btn('Delete', 'warn', () => { altDrop(altSel); altSel = null; draw(); paintAlt(true); })); altBar.appendChild(r); }
  const t = elx('textarea'); t.rows = 3; t.value = txt; t.placeholder = '842\nteleport player Nome 924 841.67 2968.2 0'; t.setAttribute('aria-label', 'Heights'); t.addEventListener('keydown', e => e.stopPropagation()); altBar.appendChild(t);
  altBar.appendChild(btn('Use these heights', '', () => { const q = altParse(t.value); if (!q.length) return toast('Write a height, or paste the line from the game'); altQ = q; t.value = ''; altSel = null; altAuto(); paintAlt(true); draw(); }));
  const o = altQ[0]; altBar.appendChild(elx('div', 'almsg', o ? (num(o.wx) ? 'Click where this point is: ' + Math.round(o.wx) + ' / ' + Math.round(o.wz) + ', height ' + Math.round(o.z) : 'Click the map to place height ' + Math.round(o.z)) : C ? 'Scale found: lines from the game are placed by themselves' : 'After two points with game coordinates, the others are placed by themselves'));
  altBar.appendChild(elx('div', 'pe', l.length + ' heights, ' + l.filter(a => a.e).length + ' estimated'));
  const f = elx('div', 'alrow'); f.appendChild(btn('See in 3D', '', () => open3()));
  if (!l.length) f.appendChild(btn('Ronograd: estimated relief', 'alt', () => { const q = altPreset(altKey()); if (q.length) { altPush(q); paintAlt(true); } else ronograd(); }));
  else { const b = btn(l.some(a => a.e) ? 'Remove estimates' : 'Remove all', 'alt', () => { if (!b.dataset.arm) { b.dataset.arm = 1; b.textContent = 'Sure?'; setTimeout(() => paintAlt(true), 3000); return; } const e = l.some(a => a.e), g = alts().filter(a => !e || a.e); record({ t: 'clear', list: g }); const s = new Set(g); items = items.filter(i => !s.has(i)); pushDel(g.map(i => i.id)); save(); draw(); paintAlt(true); }); f.appendChild(b); }
  altBar.appendChild(f);
}
const _toolAlt = setTool; setTool = t => { _toolAlt(t); paintAlt(true); draw(); };
const _drawAlt = draw; draw = function () {
  _drawAlt(); if (!img) return; altKeep(); if (tool !== 'alt') return; paintAlt();
  const co = Math.cos(v.r), sn = Math.sin(v.r);
  alts().forEach(a => { const x = v.x + v.s * (co * a.x - sn * a.y), y = v.y + v.s * (sn * a.x + co * a.y); ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, dpr * x, dpr * y);
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(6.5, 5); ctx.lineTo(-6.5, 5); ctx.closePath(); ctx.fillStyle = a === altSel ? '#3b82f6' : a.e ? '#a1a1aa' : '#facc15'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#000'; ctx.stroke();
    ctx.font = '600 11px "IBM Plex Sans", system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; const t = (a.e ? '~' : '') + Math.round(a.z); ctx.strokeText(t, 10, 0); ctx.fillStyle = '#fff'; ctx.fillText(t, 10, 0); ctx.restore(); });
};
