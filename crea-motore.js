/* Crea la tua mappa: il motore. Gira in un worker, tutto sul computer di chi lo usa: le foto non partono mai.
   Foto + esempi di colore -> una classe per ogni punto -> zone pulite -> contorni da disegnare.
   Classi: 0 acqua, 1 terreno, 2 neve, 3 roccia, 4 bosco, 5 piazzale, 6 strada, 7 edificio. */
const N = 8, ACQUA = 0, TERRENO = 1, BOSCO = 4, PIAZZALE = 5, STRADA = 6, EDIFICIO = 7;
let W = 0, H = 0, F = null, VOID = null, base = null, baseKey = '';

// Media su un quadrato di lato 2r+1, in tempo costante per punto.
function box(src, r, out) {
  const t = new Float32Array(W * H), o = out || new Float32Array(W * H);
  for (let y = 0; y < H; y++) { const k = y * W; let s = src[k] * (r + 1); for (let i = 1; i <= r; i++) s += src[k + Math.min(i, W - 1)]; for (let x = 0; x < W; x++) { t[k + x] = s; s += src[k + Math.min(x + r + 1, W - 1)] - src[k + Math.max(x - r, 0)]; } }
  const q = 1 / ((2 * r + 1) ** 2), s = new Float32Array(W);
  for (let x = 0; x < W; x++) { let a = t[x] * (r + 1); for (let i = 1; i <= r; i++) a += t[Math.min(i, H - 1) * W + x]; s[x] = a; }
  for (let y = 0; y < H; y++) { const k = y * W, a = Math.min(y + r + 1, H - 1) * W, b = Math.max(y - r, 0) * W; for (let x = 0; x < W; x++) { o[k + x] = s[x] * q; s[x] += t[a + x] - t[b + x]; } }
  return o;
}
function init(px, w, h) {
  W = w; H = h; const n = W * H, L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n); VOID = new Uint8Array(n);
  const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }
  const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + .13793;
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    if (px[j + 3] < 128) VOID[i] = 1;
    const r = lin[px[j]], g = lin[px[j + 1]], b = lin[px[j + 2]], X = f((.4124 * r + .3576 * g + .1805 * b) / .9505), Y = f(.2126 * r + .7152 * g + .0722 * b), Z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089);
    L[i] = 116 * Y - 16; A[i] = 500 * (X - Y); B[i] = 200 * (Y - Z);
  }
  const sq = new Float32Array(n); for (let i = 0; i < n; i++) sq[i] = L[i] * L[i];
  const m = box(L, 4), q = box(sq, 4), T = new Float32Array(n); for (let i = 0; i < n; i++) T[i] = Math.min(18, Math.sqrt(Math.max(0, q[i] - m[i] * m[i])));
  F = [box(L, 1), box(A, 2), box(B, 2), box(T, 2)]; base = null; baseKey = '';
}
const PESI = [.8, 1.7, 1.7, .7];
function campione(s) {
  const o = [0, 0, 0, 0]; let n = 0; const x0 = Math.round(s.x), y0 = Math.round(s.y);
  for (let y = Math.max(0, y0 - 2); y <= Math.min(H - 1, y0 + 2); y++) for (let x = Math.max(0, x0 - 2); x <= Math.min(W - 1, x0 + 2); x++) { const i = y * W + x; for (let k = 0; k < 4; k++) o[k] += F[k][i]; n++; }
  return o.map((v, k) => v / Math.max(1, n) * PESI[k]);
}
// Ogni punto prende la classe dell'esempio che gli somiglia di piu'.
function classifica(es) {
  const P = es.map(campione), C = es.map(e => e.c), n = W * H, out = new Uint8Array(n), m = P.length, [a, b, c, d] = F;
  let last = 0;
  for (let i = 0; i < n; i++) {
    if (VOID[i]) { out[i] = ACQUA; continue; }
    const p = a[i] * PESI[0], q = b[i] * PESI[1], r = c[i] * PESI[2], s = d[i] * PESI[3]; let best = 1e9, w = last;
    for (let k = 0; k < m; k++) { const z = P[k], e = (p - z[0]) ** 2 + (q - z[1]) ** 2 + (r - z[2]) ** 2 + (s - z[3]) ** 2; if (e < best) { best = e; w = k; } }
    last = w; out[i] = C[w];
  }
  return out;
}
// La maggioranza dei vicini decide: spariscono i puntini isolati.
function maggioranza(M, r) {
  const n = W * H, best = new Float32Array(n).fill(-1), out = new Uint8Array(n), t = new Float32Array(n), has = new Uint8Array(N); for (let i = 0; i < n; i++) has[M[i]] = 1;
  const w = [1, 1, 1, 1, 1, 1.05, 1.3, 1.25]; let o = null;
  for (let c = 0; c < N; c++) { if (!has[c]) continue; for (let i = 0; i < n; i++) t[i] = M[i] === c ? w[c] : 0; o = box(t, r, o); for (let i = 0; i < n; i++) if (o[i] > best[i]) { best[i] = o[i]; out[i] = c; } }
  return out;
}
function macchie(M, min) { // zone troppo piccole: diventano come quello che hanno attorno
  const n = W * H, seen = new Uint8Array(n), q = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    if (seen[s]) continue; const c = M[s]; let a = 0, b = 0; const near = new Int32Array(N); q[b++] = s; seen[s] = 1;
    while (a < b) { const i = q[a++], x = i % W; for (let k = 0; k < 4; k++) { const j = k === 0 ? (x ? i - 1 : -1) : k === 1 ? (x < W - 1 ? i + 1 : -1) : k === 2 ? i - W : i + W; if (j < 0 || j >= n) continue; if (M[j] !== c) near[M[j]]++; else if (!seen[j]) { seen[j] = 1; q[b++] = j; } } }
    if (b < min[c]) { let w = -1, v = 0; for (let k = 0; k < N; k++) if (near[k] > v) { v = near[k]; w = k; } if (w >= 0) for (let i = 0; i < b; i++) M[q[i]] = w; }
  }
}
function pennella(M, st) {
  for (const s of st) { const r = s.r, r2 = r * r, p = s.p; for (let k = 0; k < p.length; k += 2) {
    const x0 = p[k], y0 = p[k + 1], x1 = k + 3 < p.length ? p[k + 2] : x0, y1 = k + 3 < p.length ? p[k + 3] : y0, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy;
    const ax = Math.max(0, Math.floor(Math.min(x0, x1) - r)), bx = Math.min(W - 1, Math.ceil(Math.max(x0, x1) + r)), ay = Math.max(0, Math.floor(Math.min(y0, y1) - r)), by = Math.min(H - 1, Math.ceil(Math.max(y0, y1) + r));
    for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) { const t = l2 ? Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / l2)) : 0; if ((x - x0 - t * dx) ** 2 + (y - y0 - t * dy) ** 2 <= r2) M[y * W + x] = s.c; }
  } }
}
function naturale(M) { // il terreno sotto strade, piazzali ed edifici: quello naturale piu' vicino
  const n = W * H, O = new Uint8Array(n), q = new Int32Array(n); let a = 0, b = 0;
  for (let i = 0; i < n; i++) if (M[i] < PIAZZALE) { O[i] = M[i]; q[b++] = i; } else O[i] = 255;
  if (!b) return O.fill(TERRENO);
  while (a < b) { const i = q[a++], x = i % W, c = O[i]; if (x && O[i - 1] === 255) { O[i - 1] = c; q[b++] = i - 1; } if (x < W - 1 && O[i + 1] === 255) { O[i + 1] = c; q[b++] = i + 1; } if (i >= W && O[i - W] === 255) { O[i - W] = c; q[b++] = i - W; } if (i + W < n && O[i + W] === 255) { O[i + W] = c; q[b++] = i + W; } }
  return O;
}
const maschera = (M, f) => { const o = new Float32Array(W * H); let n = 0; for (let i = 0; i < o.length; i++) if (f(M[i])) { o[i] = 1; n++; } return n ? o : null; };
function chiudi(m, r) { // unisce le interruzioni: allarga e poi restringe
  if (r < 1) return m; const n = W * H, g = box(m, r), a = new Float32Array(n); const e = .5 / ((2 * r + 1) ** 2); for (let i = 0; i < n; i++) a[i] = g[i] > e ? 1 : 0;
  const h = box(a, r), k = 1 - e; for (let i = 0; i < n; i++) a[i] = m[i] || h[i] > k ? 1 : 0; return a;
}
// Contorni morbidi ("marching squares") con il bordo dell'immagine chiuso.
function contorni(m, r, eps) {
  const f = r ? box(box(m, r), r) : m, w = W + 2, h = H + 2, next = new Int32Array(2 * w * h).fill(-1), t = .5, val = (x, y) => x < 1 || y < 1 || x > W || y > H ? 0 : f[(y - 1) * W + x - 1], start = [];
  const link = (a, b) => { next[a] = b; start.push(a); };
  for (let y = 0; y < h - 1; y++) { let a = val(0, y) > t, d = val(0, y + 1) > t; for (let x = 0; x < w - 1; x++) {
    const b = val(x + 1, y) > t, c = val(x + 1, y + 1) > t, k = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
    if (k && k !== 15) { const T = 2 * (y * w + x), B = 2 * ((y + 1) * w + x), L = T + 1, R = T + 3;
      switch (k) { case 1: link(L, T); break; case 2: link(T, R); break; case 4: link(R, B); break; case 8: link(B, L); break; case 3: link(L, R); break; case 6: link(T, B); break; case 12: link(R, L); break; case 9: link(B, T); break; case 5: link(L, T); link(R, B); break; case 10: link(T, R); link(B, L); break; case 14: link(T, L); break; case 13: link(R, T); break; case 11: link(B, R); break; case 7: link(L, B); } }
    a = b; d = c;
  } }
  const at = e => { const v = e & 1, i = e >> 1, x = i % w, y = (i - x) / w, p = val(x, y), q = v ? val(x, y + 1) : val(x + 1, y), s = (t - p) / (q - p || 1); return v ? [x - .5, y + s - .5] : [x + s - .5, y - .5]; }, out = [];
  for (const s of start) { if (next[s] < 0) continue; const P = []; let e = s; while (next[e] >= 0) { const n = next[e]; next[e] = -1; P.push(at(e)); e = n; } if (P.length > 5) { const q = semplifica(P, eps); if (q.length >= 6) out.push(q); } }
  return out;
}
function semplifica(P, eps) { // Douglas-Peucker su un anello
  const n = P.length; let far = 0, fd = -1; for (let i = 1; i < n; i++) { const d = (P[i][0] - P[0][0]) ** 2 + (P[i][1] - P[0][1]) ** 2; if (d > fd) { fd = d; far = i; } }
  const keep = new Uint8Array(n + 1), Q = P.concat([P[0]]), st = [[0, far], [far, n]]; keep[0] = keep[far] = 1; const e2 = eps * eps;
  while (st.length) { const [a, b] = st.pop(); if (b - a < 2) continue; const [x0, y0] = Q[a], dx = Q[b][0] - x0, dy = Q[b][1] - y0, l = dx * dx + dy * dy || 1e-9; let m = -1, k = 0; for (let i = a + 1; i < b; i++) { const t = Math.max(0, Math.min(1, ((Q[i][0] - x0) * dx + (Q[i][1] - y0) * dy) / l)), d = (Q[i][0] - x0 - t * dx) ** 2 + (Q[i][1] - y0 - t * dy) ** 2; if (d > m) { m = d; k = i; } } if (m > e2) { keep[k] = 1; st.push([a, k], [k, b]); } }
  const o = []; for (let i = 0; i < n; i++) if (keep[i]) o.push(P[i][0], P[i][1]); return new Float32Array(o);
}
function rettangolo(p) { // il rettangolo piu' piccolo che contiene la forma
  const v = []; for (let i = 0; i < p.length; i += 2) v.push([p[i], p[i + 1]]); v.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = l => { const h = []; for (const q of l) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; }, hull = half(v).concat(half(v.slice().reverse()));
  let best = null; for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1e-6) continue; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const q of hull) { const s = q[0] * ux + q[1] * uy, t = -q[0] * uy + q[1] * ux; if (s < a0) a0 = s; if (s > a1) a1 = s; if (t < b0) b0 = t; if (t > b1) b1 = t; } const A = (a1 - a0) * (b1 - b0); if (!best || A < best.A) best = { A, p: new Float32Array([a0 * ux - b0 * uy, a0 * uy + b0 * ux, a1 * ux - b0 * uy, a1 * uy + b0 * ux, a1 * ux - b1 * uy, a1 * uy + b1 * ux, a0 * ux - b1 * uy, a0 * uy + b1 * ux]) }; }
  return best;
}
const dentro = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
const area = p => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } return Math.abs(a) / 2; };
function lavora(o) {
  const k = JSON.stringify([o.esempi, o.dettaglio]), u = Math.sqrt(W * H) / 1000; // u: le misure crescono con la foto
  if (k !== baseKey) {
    const r = Math.max(1, Math.round((6 - o.dettaglio) * u)); base = maggioranza(maggioranza(classifica(o.esempi), r), Math.max(1, Math.round(r * .6)));
    const z = (6 - o.dettaglio) * (6 - o.dettaglio) * u * u; macchie(base, [40, 60, 45, 45, 45, 22, 30, 5].map(v => v * z)); baseKey = k;
  }
  const M = base.slice(); pennella(M, o.pennello);
  const nat = naturale(M), strati = [];
  for (let c = 1; c < PIAZZALE; c++) { const m = maschera(nat, v => v >= c); let c1 = false; if (m) for (let i = 0; i < nat.length; i++) if (nat[i] === c) { c1 = true; break; } if (m && (c1 || c === 1)) strati.push({ c, f: contorni(m, Math.max(1, Math.round(2 * u)), .55 * u) }); }
  for (const c of [PIAZZALE, STRADA]) { let m = maschera(M, v => v === c); if (m) { m = chiudi(m, c === STRADA ? Math.round(o.unisci * u) : Math.round(2 * u)); strati.push({ c, f: contorni(m, Math.max(1, Math.round(1.6 * u)), .6 * u) }); } }
  const case_ = [], b = maschera(M, v => v === EDIFICIO);
  if (b) for (const p of contorni(b, 1, 1.1 * u)) { const A = area(p); if (A < 14 * u * u) continue; const r = rettangolo(p), q = r ? A / r.A : 1;
    // Una macchia storta e sfrangiata quasi mai e' un edificio: resta solo se l'ha dipinta una persona.
    if (q < .56 && !o.pennello.some(t => t.c === EDIFICIO && dentro(p, t.p[0], t.p[1]))) continue; case_.push(q > .74 && r ? r.p : p); }
  let acqua = false; for (let i = 0; i < nat.length; i++) if (nat[i] === ACQUA) { acqua = true; break; }
  return { strati, edifici: case_, acqua };
}
onmessage = e => { const d = e.data; try { if (d.t === 'foto') { init(new Uint8ClampedArray(d.px), d.w, d.h); postMessage({ t: 'pronta', id: d.id }); } else if (d.t === 'fai') postMessage({ t: 'fatta', id: d.id, r: lavora(d) }); } catch (x) { postMessage({ t: 'errore', id: d.id, m: String(x && x.message || x) }); } };
