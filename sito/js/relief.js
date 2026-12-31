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
  let { W, H, land } = M, N = W * H, k = (W - 1) / img.width, h = new Float32Array(N), dist = new Float32Array(N).fill(1e4);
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
  const mp = mapPreset(altKey()), C = mp && calGrid(), cl = (v, m) => Math.max(0, Math.min(m, Math.round(v))), al = u => h[cl(u[1], H - 1) * W + cl(u[0], W - 1)];
  let roadD = null, U = 1, pit = null;
  // le mappe con strade o gradoni misurati usano una griglia fitta il doppio
  if (C && (mp.str || mp.gra)) {
    const w0 = W, h0 = H, a0 = h, l0 = land; U = 2; W = w0 * 2 - 1; H = h0 * 2 - 1; N = W * H; k *= 2; h = new Float32Array(N); land = new Uint8Array(N);
    for (let j = 0; j < H; j++) for (let a = 0; a < W; a++) { const x = a >> 1, y = j >> 1, X = x + (a & 1), Y = y + (j & 1), i = j * W + a, q = [y * w0 + x, y * w0 + X, Y * w0 + x, Y * w0 + X]; h[i] = (a0[q[0]] + a0[q[1]] + a0[q[2]] + a0[q[3]]) / 4; land[i] = l0[q[0]] || l0[q[1]] || l0[q[2]] || l0[q[3]] ? 1 : 0; }
  }
  // sotto i ponti c'e' mare, anche se nell'immagine il ponte sembra terra
  if (C && mp.pon) for (const [x1, z1, x2, z2, w] of mp.pon) {
    const p = C.at(x1, z1).map(v => v * k), q = C.at(x2, z2).map(v => v * k), dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), r = w * C.s * k / 2 + 1.5, o = r + 2, wet = (x, y) => !land[cl(y, H - 1) * W + cl(x, W - 1)];
    for (let t = 0; t <= L; t += .5) { const x = p[0] + dx * t / L, y = p[1] + dy * t / L, nx = -dy / L, ny = dx / L; if (wet(x + nx * o, y + ny * o) && wet(x - nx * o, y - ny * o)) for (let b = cl(y - r - 1, H - 1); b <= cl(y + r + 1, H - 1); b++) for (let a = cl(x - r - 1, W - 1); a <= cl(x + r + 1, W - 1); a++) if (Math.abs((a - x) * dx / L + (b - y) * dy / L) <= .6 && Math.abs((a - x) * nx + (b - y) * ny) <= r) h[b * W + a] = 0; }
  }
  // strade: il terreno intorno si accorda all'altezza misurata, la carreggiata resta piana
  if (C && mp.str) {
    const R = 9 * U, V = U * U, D = roadD = new Float32Array(N).fill(1e4), Q = new Float32Array(N), n = new Float32Array(N), d = new Float32Array(N), S = [];
    for (const r of mp.str) for (let i = 0; i + 5 < r.length; i += 3) S.push([...C.at(r[i], r[i + 1]).map(v => v * k), r[i + 2], ...C.at(r[i + 3], r[i + 4]).map(v => v * k), r[i + 5]]);
    for (const [x1, y1, h1, x2, y2, h2] of S) {
      const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1, e = (h1 + h2) / 2 - al([(x1 + x2) / 2, (y1 + y2) / 2]);
      for (let j = Math.max(0, Math.floor(Math.min(y1, y2) - R)); j <= Math.min(H - 1, Math.max(y1, y2) + R); j++) for (let a = Math.max(0, Math.floor(Math.min(x1, x2) - R)); a <= Math.min(W - 1, Math.max(x1, x2) + R); a++) {
        const i = j * W + a; if (!land[i]) continue;
        const t = Math.max(0, Math.min(1, ((a - x1) * dx + (j - y1) * dy) / L)), q = Math.hypot(a - x1 - t * dx, j - y1 - t * dy), w = Math.exp(-q * q / 14 / V);
        n[i] += w * e; d[i] += w; if (q < D[i]) { D[i] = q; Q[i] = h1 + (h2 - h1) * t; }
      }
    }
    for (let i = 0; i < N; i++) if (D[i] < R) {
      const v = Math.max(1, h[i] + n[i] / Math.max(d[i], 1e-6) * Math.exp(-D[i] * D[i] / 20 / V)), t = Math.max(0, Math.min(1, (2.6 - D[i]) / 1.6));
      h[i] = v + (Q[i] - v) * t;
    }
  }
  // gradoni e fondi piatti misurati: [altezza, sfumatura del bordo, x, z, x, z...], dal piu' grande al piu' piccolo
  if (C && mp.gra) {
    pit = new Uint8Array(N);
    for (const g of mp.gra) {
      const P = []; for (let i = 2; i + 1 < g.length; i += 2) P.push(C.at(g[i], g[i + 1]).map(v => v * k));
      const f = g[1] * C.s * k, xs = P.map(p => p[0]), ys = P.map(p => p[1]);
      for (let b = cl(Math.min(...ys) - f - 1, H - 1); b <= cl(Math.max(...ys) + f + 1, H - 1); b++) for (let a = cl(Math.min(...xs) - f - 1, W - 1); a <= cl(Math.max(...xs) + f + 1, W - 1); a++) {
        let dn = false, e = 1e9; P.forEach((p, i) => { const q = P[(i + 1) % P.length], dx = q[0] - p[0], dy = q[1] - p[1], t = Math.max(0, Math.min(1, ((a - p[0]) * dx + (b - p[1]) * dy) / (dx * dx + dy * dy || 1))); e = Math.min(e, Math.hypot(a - p[0] - t * dx, b - p[1] - t * dy)); if ((p[1] > b) !== (q[1] > b) && a < p[0] + (b - p[1]) / (q[1] - p[1]) * dx) dn = !dn; });
        const i = b * W + a, t = dn ? 1 : Math.max(0, 1 - e / f); if (!t || (roadD && roadD[i] < 1.8)) continue;
        h[i] += (g[0] - h[i]) * t * t * (3 - 2 * t); if (dn) pit[i] = 1;
      }
    }
  }
  // sopra le gallerie la montagna sale subito dietro la bocca, senza toccare la strada
  if (C && mp.gob) for (const [x, z, g, r] of mp.gob) {
    const [px, py] = C.at(x, z).map(v => v * k), q = r * C.s * k;
    for (let j = cl(py - 2 * q, H - 1); j <= cl(py + 2 * q, H - 1); j++) for (let a = cl(px - 2 * q, W - 1); a <= cl(px + 2 * q, W - 1); a++) {
      const i = j * W + a, d = Math.hypot(a - px, j - py) / q; if (!land[i] || d > 2) continue;
      const t = d < .55 ? 1 : (1 + Math.cos((d - .55) / 1.45 * Math.PI)) / 2; if (g > h[i]) h[i] += (g - h[i]) * t * (d > .8 && roadD && roadD[i] < 1.6 ? 0 : 1);
    }
  }
  // le quote misurate comandano: il terreno passa esattamente da li' (tranne sulla carreggiata)
  if (C && mp.str) for (let g = 0; g < 3; g++) for (const m of l) if (!m.e) {
    const x = m.x * k, y = m.y * k; if (x < 1 || y < 1 || x > W - 2 || y > H - 2) continue;
    const i = Math.floor(x), j = Math.floor(y), u = x - i, t = y - j, v = (h[j * W + i] * (1 - u) + h[j * W + i + 1] * u) * (1 - t) + (h[j * W + W + i] * (1 - u) + h[j * W + W + i + 1] * u) * t, e = m.z - v;
    for (let b = cl(y - 5 * U, H - 1); b <= cl(y + 5 * U, H - 1); b++) for (let a = cl(x - 5 * U, W - 1); a <= cl(x + 5 * U, W - 1); a++) { const n = b * W + a, q = Math.max(0, Math.hypot(a - x, b - y) - .75); if (land[n]) h[n] += e * Math.exp(-q * q / 3.5 / (pit && pit[n] ? 1 : U * U)) * (roadD ? Math.min(1, Math.max(0, roadD[n] - .9)) : 1); }
  }
  // ponti: il piano sta staccato dal terreno, che sotto resta com'e' e non lo buca mai
  const pon = [];
  if (C && mp.pon) for (const [x1, z1, x2, z2, w, h1, h2] of mp.pon) {
    const p = C.at(x1, z1), q = C.at(x2, z2), dx = q[0] - p[0], dy = q[1] - p[1], b = { p, q, r: w * C.s / 2, h1, h2, dx, dy, L: dx * dx + dy * dy }; pon.push(b);
    for (let j = cl(Math.min(p[1], q[1]) * k - 4, H - 1); j <= cl(Math.max(p[1], q[1]) * k + 4, H - 1); j++) for (let a = cl(Math.min(p[0], q[0]) * k - 2, W - 1); a <= cl(Math.max(p[0], q[0]) * k + 2, W - 1); a++) {
      const t = ((a / k - p[0]) * dx + (j / k - p[1]) * dy) / b.L, i = j * W + a; if (t >= 0 && t <= 1 && Math.hypot(a / k - p[0] - t * dx, j / k - p[1] - t * dy) <= b.r + 1.3 / k) h[i] = Math.min(h[i], h1 + (h2 - h1) * t - 2);
    }
  }
  hfSig = sig; return (hfOut = { img, W, H, h, top, M, pon });
}
function heightAt(x, y, giu) { // giu: il terreno anche dove sopra passa un ponte
  const f = heightField(); if (!giu) for (const b of f.pon) { const t = ((x - b.p[0]) * b.dx + (y - b.p[1]) * b.dy) / b.L; if (t >= 0 && t <= 1 && Math.hypot(x - b.p[0] - t * b.dx, y - b.p[1] - t * b.dy) <= b.r) return b.h1 + (b.h2 - b.h1) * t; }
  const a = Math.min(f.W - 1.001, Math.max(0, x / img.width * (f.W - 1))), b = Math.min(f.H - 1.001, Math.max(0, y / img.height * (f.H - 1))), i = a | 0, j = b | 0, u = a - i, t = b - j, g = (p, q) => f.h[q * f.W + p];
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
  const m = mapPreset(key), nv = (m && m.altv) || 1; let l = null, ov = 1; try { l = await squadKV.get('alt:' + key); ov = (await squadKV.get('altv:' + key)) || 1; } catch (e) {}
  if (room !== was || !altBoss()) return;
  // La mappa inclusa ha quote nuove: le stime vecchie si buttano, quelle misurate da chi usa l'app restano.
  if (ov < nv) {
    squadKV.put('altv:' + key, nv).catch(() => {}); const cur = alts(); if (!Array.isArray(l) && cur.length) l = clone(cur);
    if (Array.isArray(l) && l.length) { const p = altPreset(key), mie = l.filter(a => !a.e && !p.some(q => Math.hypot(q.x - a.x, q.y - a.y) < 3)); l = p.filter(q => !mie.some(a => Math.hypot(q.x - a.x, q.y - a.y) < 3)).concat(mie); if (cur.length && !room) items = items.filter(i => i.type !== 'alt'); }
  }
  if (alts().length) return;
  if (!Array.isArray(l)) l = altPreset(key); // null = mai toccate, elenco vuoto = tolte apposta
  if (l.length) altPush(l);
}
// La mappa dell'ultima volta si riapre da sola, senza passare da "Apri": anche li' si guarda se ci sono quote nuove.
setTimeout(function f(n) { if (room) return; if (img && mapPreset(mapKey)) { if (alts().length) altRestore(mapKey); } else if (!(n > 8)) setTimeout(f, 700, (n || 0) + 1); }, 1500);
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
