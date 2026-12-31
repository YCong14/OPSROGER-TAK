/* Vista 3D: si guarda, si mettono e si spostano simboli e punti; il resto si disegna in 2D. WebGL2 senza librerie. La mappa e i disegni sono la "pelle" del terreno,
   simboli e punti stanno in piedi sopra. */
const T3 = { on: false, cam: { x: .5, y: .5, d: 1.35, yaw: 0, pit: .85 }, ex: 1, gl: null, raf: 0, sig: '', img: null, hf: null, spots: [], box: [], edi: true, ne: 0 };
let ediBtn = null;
let flat3 = false; // vero mentre si disegna la pelle: simboli e punti restano fuori
const _hid3 = hiddenIt; hiddenIt = it => _hid3(it) || (flat3 && (it.type === 'sym' || it.type === 'wp'));
const cv3 = elx('canvas'), ov3 = elx('canvas'); cv3.id = 'c3'; ov3.id = 'o3'; $('c').after(cv3, ov3);
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; },
  persp(f, a, n, r) { const t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); },
  look(e, c1, up) { const s = (a, b) => a.map((q, i) => q - b[i]), n = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l); }, x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; const z = n(s(e, c1)), r = n(x(up, z)), u = x(z, r); return new Float32Array([r[0], u[0], z[0], 0, r[1], u[1], z[1], 0, r[2], u[2], z[2], 0, -d(r, e), -d(u, e), -d(z, e), 1]); }
};
const mx3 = () => Math.max(img.width, img.height);
// Altezza di uno stud nella scena: vera se la scala e' nota, altrimenti la cima vale il 9% del lato lungo.
function up3() { const C = altCal(), t = T3.hf.top; return (C ? C.s / mx3() : t ? .09 / t : .004) * T3.ex; }
function gl3() {
  if (T3.gl) return T3.gl;
  const gl = cv3.getContext('webgl2', { antialias: true, alpha: false }); if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, `#version 300 es
in vec3 a; in vec3 n; uniform mat4 m; uniform float k; uniform vec2 sz; out vec2 uv; out vec3 nn; void main() { uv = a.xz / sz; nn = normalize(vec3(n.x * k, 1., n.z * k)); gl_Position = m * vec4(a.x, a.y * k, a.z, 1.); }`));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; in vec2 uv; in vec3 nn; uniform sampler2D t; uniform vec3 sea; uniform vec2 sz; uniform vec4 br[8]; uniform float bw[8]; out vec4 o;
void main() { vec2 p = uv * sz; // sotto un ponte si ripete il terreno accanto, non la foto del ponte
  for (int i = 0; i < 8; i++) { if (bw[i] <= 0.) continue; vec2 d = br[i].zw - br[i].xy; float L = length(d); d /= L; vec2 q = p - br[i].xy; float u = dot(q, d), v = dot(q, vec2(-d.y, d.x)); if (u >= 0. && u <= L && abs(v) < bw[i]) { p += vec2(-d.y, d.x) * (v < 0. ? -1. : 1.) * 2. * (bw[i] - abs(v)); break; } }
  vec4 c = texture(t, p / sz); vec3 b = mix(sea, c.rgb, c.a); float l = dot(normalize(nn), normalize(vec3(-.55, .75, -.45))); o = vec4(b * clamp(.62 + .62 * l, .45, 1.35), 1.); }`));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
  gl.useProgram(p); gl.enable(gl.DEPTH_TEST);
  T3.u = {}; ['m', 'k', 'sz', 'sea', 't', 'br', 'bw'].forEach(q => { T3.u[q] = gl.getUniformLocation(p, q); });
  T3.vb = gl.createBuffer(); T3.ib = gl.createBuffer(); T3.tex = gl.createTexture();
  gl.bindBuffer(gl.ARRAY_BUFFER, T3.vb); [['a', 0], ['n', 12]].forEach(([q, o]) => { const l = gl.getAttribLocation(p, q); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, o); });
  // edifici: il tetto prende la pelle della mappa, i muri un colore ricavato dal tetto
  const e = gl.createProgram();
  gl.attachShader(e, sh(gl.VERTEX_SHADER, `#version 300 es
in vec3 a; in vec3 n; in vec4 c; uniform mat4 m; uniform float k; uniform vec2 sz; out vec2 uv; out vec3 nn; out vec4 cc; void main() { uv = a.xz / sz; nn = n; cc = c; gl_Position = m * vec4(a.x, a.y * k, a.z, 1.); }`));
  gl.attachShader(e, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; in vec2 uv; in vec3 nn; in vec4 cc; uniform sampler2D t; out vec4 o;
void main() { vec3 b = mix(cc.rgb, texture(t, uv).rgb, cc.a); float l = dot(normalize(nn), normalize(vec3(-.55, .75, -.45))); o = vec4(b * clamp(.66 + .5 * l, .42, 1.2), 1.); }`));
  gl.linkProgram(e); if (!gl.getProgramParameter(e, gl.LINK_STATUS)) throw new Error('link');
  T3.p = p; T3.e = e; T3.ue = {}; ['m', 'k', 'sz', 't'].forEach(q => { T3.ue[q] = gl.getUniformLocation(e, q); });
  T3.vt = gl.createVertexArray(); T3.ve = gl.createVertexArray(); T3.eb = gl.createBuffer();
  gl.bindVertexArray(T3.vt); gl.bindBuffer(gl.ARRAY_BUFFER, T3.vb); [['a', 0], ['n', 12]].forEach(([q, o]) => { const l = gl.getAttribLocation(p, q); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, o); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, T3.ib);
  gl.bindVertexArray(T3.ve); gl.bindBuffer(gl.ARRAY_BUFFER, T3.eb); [['a', 3, 0], ['n', 3, 12], ['c', 4, 24]].forEach(([q, z, o]) => { const l = gl.getAttribLocation(e, q); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, z, gl.FLOAT, false, 40, o); });
  gl.bindVertexArray(T3.vt); return (T3.gl = gl);
}
// Altezza di quello che si vede in quel punto: terreno, ponte o tetto.
function topAt(x, y) {
  let h = heightAt(x, y); if (!T3.edi) return h;
  for (const b of T3.box) {
    const dx = x - b.x, dy = y - b.y, r = Math.max(b.w, b.l) * 2; if (b.t <= h || Math.abs(dx) > r || Math.abs(dy) > r) continue;
    const u = dx * b.co + dy * b.si, z = dy * b.co - dx * b.si; if (b.f === 6 ? Math.abs(u) < b.w * .54 && z < 0 && z > -b.l * 1.44 : b.f === 0 || b.f === 5 ? Math.abs(u) < b.w && Math.abs(z) < b.l : Math.hypot(dx, dy) < b.w) h = b.t;
  } return h;
}
// Dal puntatore al punto della mappa: si segue lo sguardo finche' tocca qualcosa.
function pick3(ev) {
  const r = ov3.getBoundingClientRect(), C = cam3(), S = mx3(), nx = (ev.clientX - r.left) / r.width * 2 - 1 - C.off, ny = 1 - (ev.clientY - r.top) / r.height * 2, n = a => { const l = Math.hypot(...a) || 1; return a.map(q => q / l); };
  const f = n(C.t.map((q, i) => q - C.e[i])), d0 = n([-f[2], 0, f[0]]), up = [d0[1] * f[2] - d0[2] * f[1], d0[2] * f[0] - d0[0] * f[2], d0[0] * f[1] - d0[1] * f[0]], k = Math.tan(.4), d = n(f.map((q, i) => q + d0[i] * nx * k * r.width / r.height + up[i] * ny * k));
  const X = img.width / S, Y = img.height / S, at = t => C.e.map((q, i) => q + d[i] * t), giu = q => q[1] - (q[0] < 0 || q[2] < 0 || q[0] > X || q[2] > Y ? 0 : topAt(q[0] * S, q[2] * S) * C.k);
  let a = 0; for (let t = 0, i = 0; t < 12 && i < 4000; i++) {
    const g = giu(at(t)); if (g <= 0) { let b = t; for (let j = 0; j < 18; j++) { const m = (a + b) / 2; if (giu(at(m)) <= 0) b = m; else a = m; } const q = at(b); return q[0] < 0 || q[2] < 0 || q[0] > X || q[2] > Y ? null : [q[0] * S, q[2] * S]; }
    a = t; t += Math.min(g < .05 ? .003 : .04, Math.max(.0008, g * .5));
  } return null;
}
/* ---------- edifici in volume ----------
   Vengono dall'elenco "edi" della mappa: [x, z, largo, lungo, angolo, altezza, forma, colore]
   forma: 0 blocco, 1 serbatoio, 2 cupola, 3 ciminiera, 4 sfera, 5 blocco che nell'immagine non c'e',
   6 hangar coperto di terra (x, z = centro della facciata) */
function edi3() {
  const gl = T3.gl, m = mapPreset(altKey()), C = calGrid(), o = []; T3.ne = T3.np = 0; T3.box = [];
  if (m && C) {
    const S = mx3(), tri = (P, N, c) => P.forEach((p, i) => { const n = N.length === 3 ? N[i] : N[0]; o.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], c[3]); });
    const quad = (a, b, c1, d, n, c) => { tri([a, b, c1], [n], c); tri([a, c1, d], [n], c); };
    // ponti: piano con la pelle della mappa, spessore, sponde e piloni
    const cem = [.42, .42, .4, 0];
    for (const b of T3.hf.pon) {
      const L = Math.sqrt(b.L), ux = b.dx / L, uy = b.dy / L, at = (t, d, y) => [(b.p[0] + b.dx * t - uy * d) / S, y, (b.p[1] + b.dy * t + ux * d) / S], al = t => b.h1 + (b.h2 - b.h1) * t, R = b.r, sp = 11;
      quad(at(0, -R, al(0)), at(1, -R, al(1)), at(1, R, al(1)), at(0, R, al(0)), [0, 1, 0], [0, 0, 0, 1]); quad(at(0, -R, al(0) - sp), at(1, -R, al(1) - sp), at(1, R, al(1) - sp), at(0, R, al(0) - sp), [0, -1, 0], cem);
      [-1, 1].forEach(g => quad(at(0, g * R, al(0) + 3), at(1, g * R, al(1) + 3), at(1, g * R, al(1) - sp), at(0, g * R, al(0) - sp), [-uy * g, 0, ux * g], cem));
      const n = Math.round(L / C.s / 210); for (let i = 0; i < n; i++) {
        const t = (i + .5) / n, y1 = al(t) - sp, y0 = heightAt(b.p[0] + b.dx * t, b.p[1] + b.dy * t, true) - 4, e = 9 * C.s / L, r = R * .62; if (y1 - y0 < 22) continue;
        quad(at(t - e, -r, y0), at(t - e, r, y0), at(t - e, r, y1), at(t - e, -r, y1), [-ux, 0, -uy], cem); quad(at(t + e, -r, y0), at(t + e, r, y0), at(t + e, r, y1), at(t + e, -r, y1), [ux, 0, uy], cem);
        [-1, 1].forEach(g => quad(at(t - e, g * r, y0), at(t + e, g * r, y0), at(t + e, g * r, y1), at(t - e, g * r, y1), [-uy * g, 0, ux * g], cem));
      }
    }
    T3.np = o.length / 10;
    for (const [x, z, w, l, an, h, f, col] of m.edi || []) {
      const p = C.at(x, z), r = an * Math.PI / 180, q = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16) / 255), g0 = heightAt(p[0], p[1]), s = C.s / S, X = p[0] / S, Z = p[1] / S;
      T3.box.push({ x: p[0], y: p[1], co: Math.cos(r), si: Math.sin(r), w: w * C.s / 2, l: l * C.s / 2, t: g0 + h, f });
      const muro = q.map(v => Math.min(1, v * .72 + .1)).concat(0), tetto = f === 5 ? q.concat(0) : q.concat(1);
      const at = (dx, dz) => [X + (dx * Math.cos(r) - dz * Math.sin(r)) * s, Z + (dx * Math.sin(r) + dz * Math.cos(r)) * s];
      if (f === 0 || f === 5) {
        const c4 = [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]].map(k => at(...k)), low = Math.min(g0, ...c4.map(k => heightAt(k[0] * S, k[1] * S))) - 3, top = g0 + h;
        c4.forEach((a, i) => { const b = c4[(i + 1) % 4], nx = b[1] - a[1], nz = a[0] - b[0], d = Math.hypot(nx, nz) || 1; quad([a[0], low, a[1]], [b[0], low, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], [nx / d, 0, nz / d], muro); });
        quad(...c4.map(k => [k[0], top, k[1]]), [0, 1, 0], tetto);
      } else if (f === 6) { // hangar coperto di terra: fianchi in pendenza con la pelle della mappa, facciata con l'apertura
        const P = (a, y, b) => { const q = at(a, b); return [q[0], y, q[1]]; }, b0 = Math.min(g0, heightAt((X * S), (Z * S))) - 4, y1 = g0 + h, A = w / 2, T = w * .27, u = (a, b) => [a * Math.cos(r) - b * Math.sin(r), .6, a * Math.sin(r) + b * Math.cos(r)], tx = [0, 0, 0, 1], y2 = g0 + 46;
        quad(P(-T, y1, 0), P(T, y1, 0), P(T, y1, -l * .72), P(-T, y1, -l * .72), [0, 1, 0], tx); quad(P(-A, b0, 0), P(-T, y1, 0), P(-T, y1, -l * .72), P(-A, b0, -l), u(-.8, 0), tx); quad(P(A, b0, 0), P(T, y1, 0), P(T, y1, -l * .72), P(A, b0, -l), u(.8, 0), tx); quad(P(-A, b0, -l), P(A, b0, -l), P(T, y1, -l * .72), P(-T, y1, -l * .72), u(0, -.8), tx);
        const n = u(0, 1); n[1] = 0; quad(P(-A, b0, 0), P(A, b0, 0), P(T, y1, 0), P(-T, y1, 0), n, muro); quad(P(-A * .52, b0, 2), P(A * .52, b0, 2), P(A * .48, y2, 2), P(-A * .48, y2, 2), n, [.05, .05, .06, 0]);
      } else {
        const R = w / 2, n = 24, giro = (y, rr) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * Math.PI * 2; return [X + Math.cos(t) * rr * s, y, Z + Math.sin(t) * rr * s, Math.cos(t), Math.sin(t)]; });
        const fascia = (y0, r0, y1, r1, ny0, ny1, c) => { const A = giro(y0, r0), B = giro(y1, r1), nv = (v, ny) => { const k = Math.sqrt(Math.max(0, 1 - ny * ny)); return [v[3] * k, ny, v[4] * k]; }; for (let i = 0; i < n; i++) { tri([A[i], A[i + 1], B[i + 1]], [nv(A[i], ny0), nv(A[i + 1], ny0), nv(B[i + 1], ny1)], c); tri([A[i], B[i + 1], B[i]], [nv(A[i], ny0), nv(B[i + 1], ny1), nv(B[i], ny1)], c); } };
        const tappo = (y, rr, c) => { const A = giro(y, rr); for (let i = 0; i < n; i++) tri([[X, y, Z], A[i], A[i + 1]], [[0, 1, 0]], c); };
        if (f === 1) { fascia(g0 - 6, R, g0 + h, R, 0, 0, muro); tappo(g0 + h, R, tetto); }
        else if (f === 3) { fascia(g0 - 6, R, g0 + h, R * .6, 0, 0, muro); tappo(g0 + h, R * .6, q.map(v => v * .4).concat(0)); }
        else { const mezza = f === 2 ? Math.min(R, h * .6) : h / 2, y0 = f === 2 ? g0 + h - mezza : g0 + h / 2, k0 = f === 2 ? 0 : -6; if (f === 2) fascia(g0 - 6, R, y0, R, 0, 0, muro); for (let i = k0; i < 6; i++) { const a = i / 6 * Math.PI / 2, b = (i + 1) / 6 * Math.PI / 2; fascia(y0 + Math.sin(a) * mezza, Math.cos(a) * R, y0 + Math.sin(b) * mezza, Math.cos(b) * R, Math.sin(a), Math.sin(b), q.concat(0)); } }
      }
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, T3.eb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(o), gl.STATIC_DRAW); T3.ne = o.length / 10; ediBtn.hidden = T3.ne === T3.np;
}
cv3.addEventListener('webglcontextlost', e => { e.preventDefault(); T3.gl = null; if (T3.on) { close3(); toast('3D view stopped by the graphics card. Open it again'); } });
function mesh3() {
  const gl = T3.gl, f = heightField(), { W, H, h } = f, a = new Float32Array(W * H * 6), sx = img.width / mx3() / (W - 1), sy = img.height / mx3() / (H - 1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 6, g = (p, q) => h[Math.min(H - 1, Math.max(0, q)) * W + Math.min(W - 1, Math.max(0, p))]; a[o] = i * sx; a[o + 1] = h[j * W + i]; a[o + 2] = j * sy; a[o + 3] = (g(i - 1, j) - g(i + 1, j)) / (2 * sx); a[o + 5] = (g(i, j - 1) - g(i, j + 1)) / (2 * sy); }
  const id = new Uint32Array((W - 1) * (H - 1) * 6); let n = 0; for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const q = j * W + i; id[n++] = q; id[n++] = q + W; id[n++] = q + 1; id[n++] = q + 1; id[n++] = q + W; id[n++] = q + W + 1; }
  gl.bindVertexArray(T3.vt); gl.bindBuffer(gl.ARRAY_BUFFER, T3.vb); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, T3.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, id, gl.STATIC_DRAW); T3.n = n; T3.hf = f; edi3();
}
function skin3() { // mappa + disegni in un'unica immagine
  const gl = T3.gl, lim = Math.min(TOUCH ? 2048 : 4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)), k = Math.min(Math.max(1, Math.min(2, 2048 / mx3())), lim / mx3()), off = document.createElement('canvas'); off.width = Math.round(img.width * k); off.height = Math.round(img.height * k);
  const sv = { ctx, v, dpr, sel, cur, gotoPt, calib };
  try { flat3 = true; ctx = off.getContext('2d'); v = { x: 0, y: 0, s: k, r: 0 }; dpr = 1; sel = null; cur = null; gotoPt = null; calib = null; ctx.drawImage(img, 0, 0, off.width, off.height); ctx.setTransform(k, 0, 0, k, 0, 0); drawAll(); }
  finally { flat3 = false; ({ ctx, v, dpr, sel, cur, gotoPt, calib } = sv); }
  gl.bindTexture(gl.TEXTURE_2D, T3.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(q => gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE)); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}
let skinT = 0;
const skinSig = () => PL.cur + [...hidL].join() + [...hidSq].join() + JSON.stringify(items.filter(i => i.type !== 'sym' && i.type !== 'wp' && i.type !== 'alt' && i.type !== 'timer' && !hiddenIt(i)), (k, x) => typeof x === 'string' && x.length > 300 ? x.length : x);
function sync3() { // chiamata a ogni ridisegno della mappa 2D
  if (!T3.on) return; if (!img) return close3();
  if (T3.img !== img) { T3.img = img; T3.sig = ''; T3.hf = null; mesh3(); try { skin3(); } catch (e) { console.warn(e); close3(); return toast('3D cannot read this map image. Reload the page and try again'); } T3.sig = skinSig(); }
  else { if (heightField() !== T3.hf) mesh3(); if (!skinT) skinT = setTimeout(() => { skinT = 0; if (!T3.on || !img) return; const s = skinSig(); if (s !== T3.sig) { T3.sig = s; skin3(); ask3(); } }, 350); }
  ask3();
}
const ask3 = () => { if (T3.on && !T3.raf) T3.raf = requestAnimationFrame(() => { T3.raf = 0; if (T3.on && img) paint3(); }); };
// Spazio coperto a sinistra da strumenti e pannello Unita': la vista si centra in quello libero.
function lato3() { const r = ov3.getBoundingClientRect(); if (innerWidth <= 760 || !r.width) return 0; const u = $('units'), q = (u && u.classList.contains('open') ? u : $('toolbar')).getBoundingClientRect().right - r.left; return Math.max(0, Math.min(.45, q / r.width)); }
new MutationObserver(() => ask3()).observe($('stage'), { attributes: true, attributeFilter: ['class'] });
function cam3() {
  const q = T3.cam, k = up3(), s = mx3(), ty = heightAt(q.x * s, q.y * s) * k, cp = Math.cos(q.pit), t = [q.x, ty, q.y], e = [q.x + q.d * cp * Math.sin(q.yaw), ty + q.d * Math.sin(q.pit), q.y + q.d * cp * Math.cos(q.yaw)];
  const g = heightAt(e[0] * s, e[2] * s) * k + .01; if (e[0] > 0 && e[2] > 0 && e[0] < 1 && e[2] < 1 && e[1] < g) e[1] = g; // mai sotto terra
  const P = M4.persp(.8, cv3.width / cv3.height, .004, 12), off = lato3(); P[8] = -off;
  return { e, t, k, off, m: M4.mul(P, M4.look(e, t, [0, 1, 0])) };
}
function paint3() {
  const gl = T3.gl, r = c.getBoundingClientRect(), dp = Math.min(2, window.devicePixelRatio || 1), W = Math.max(1, Math.round(r.width * dp)), H = Math.max(1, Math.round(r.height * dp)); if (cv3.width !== W || cv3.height !== H) { cv3.width = ov3.width = W; cv3.height = ov3.height = H; }
  const C = cam3(), sea = T3.hf.M.sea.map(q => q / 255), S = mx3();
  gl.viewport(0, 0, W, H); gl.clearColor(...sea.map(q => q * 1.07), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.useProgram(T3.p); gl.bindVertexArray(T3.vt); gl.uniformMatrix4fv(T3.u.m, false, C.m); gl.uniform1f(T3.u.k, C.k); gl.uniform2f(T3.u.sz, img.width / S, img.height / S); gl.uniform3f(T3.u.sea, ...sea); const br = new Float32Array(32), bw = new Float32Array(8); T3.hf.pon.slice(0, 8).forEach((b, i) => { br.set([b.p[0] / S, b.p[1] / S, b.q[0] / S, b.q[1] / S], i * 4); bw[i] = b.r * 1.12 / S; }); gl.uniform4fv(T3.u.br, br); gl.uniform1fv(T3.u.bw, bw); gl.bindTexture(gl.TEXTURE_2D, T3.tex); gl.drawElements(gl.TRIANGLES, T3.n, gl.UNSIGNED_INT, 0);
  const quanti = T3.edi ? T3.ne : T3.np; if (quanti) { gl.useProgram(T3.e); gl.bindVertexArray(T3.ve); gl.uniformMatrix4fv(T3.ue.m, false, C.m); gl.uniform1f(T3.ue.k, C.k); gl.uniform2f(T3.ue.sz, img.width / S, img.height / S); gl.drawArrays(gl.TRIANGLES, 0, quanti); }
  // simboli, punti e posizioni in piedi
  const o = ov3.getContext('2d'); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, W, H); o.setTransform(dp, 0, 0, dp, 0, 0); const list = [], m = C.m;
  const put = (it, x, y, kind) => { const a = x / S, b = y / S, h = topAt(x, y) * C.k, w = m[3] * a + m[7] * h + m[11] * b + m[15]; if (w <= .01) return; const sx = ((m[0] * a + m[4] * h + m[8] * b + m[12]) / w + 1) / 2 * r.width, sy = (1 - (m[1] * a + m[5] * h + m[9] * b + m[13]) / w) / 2 * r.height; if (sx < -60 || sy < -20 || sx > r.width + 60 || sy > r.height + 90) return;
    let hid = false; for (let i = 1; i < 48 && !hid; i++) { const t = i / 48, u = a + (C.e[0] - a) * t, z = b + (C.e[2] - b) * t; if (u < 0 || z < 0 || u > img.width / S || z > img.height / S) break; if (heightAt(u * S, z * S) * C.k > h + (C.e[1] - h) * t + .004) hid = true; } list.push({ it, kind, sx, sy, w, hid }); };
  items.forEach(it => { if ((it.type === 'sym' || it.type === 'wp') && !hiddenIt(it)) put(it, it.x, it.y, it.type); });
  if (SIG.cas.length) SIG.aree(o, (x, y) => { const a = x / S, b = y / S, h = topAt(x, y) * C.k, w = m[3] * a + m[7] * h + m[11] * b + m[15]; return w <= .01 ? null : [((m[0] * a + m[4] * h + m[8] * b + m[12]) / w + 1) / 2 * r.width, (1 - (m[1] * a + m[5] * h + m[9] * b + m[13]) / w) / 2 * r.height]; }, 1);
  SIG.list().forEach(s => { const it = SIG.itOf(s); put(it, it.x, it.y, 'sym'); });
  if (room && !hidL.has('here')) { peers.forEach(p => { if (!p.me && p.here) put(p, p.here.x, p.here.y, 'here'); }); if (here) put({ name: I18N.t('You'), mid: myMid }, here.x, here.y, 'here'); }
  list.sort((a, b) => b.w - a.w); T3.spots = [];
  const label = (t, x, y) => { o.font = '600 12px "IBM Plex Sans", system-ui, sans-serif'; o.textBaseline = 'middle'; o.textAlign = 'left'; o.lineWidth = 3.5; o.lineJoin = 'round'; o.strokeStyle = '#000'; o.strokeText(t, x, y); o.fillStyle = '#fff'; o.fillText(t, x, y); };
  list.forEach(q => {
    const z = Math.min(1.5, Math.max(.6, .95 / q.w)), it = q.it, up = 30 * z; o.globalAlpha = q.hid ? .3 : 1;
    const sq = q.kind === 'here' ? sqOf((SQ.people.get(it.mid) || {}).squad || (it.mid === myMid && SQ.me ? SQ.me.squad : '')) : null, col = q.kind === 'wp' ? it.color : sq ? sq.color : '#fff';
    o.beginPath(); o.moveTo(q.sx, q.sy); o.lineTo(q.sx, q.sy - up); o.lineWidth = 3.5; o.strokeStyle = '#000'; o.stroke(); o.lineWidth = 1.5; o.strokeStyle = '#fff'; o.stroke(); o.beginPath(); o.arc(q.sx, q.sy, 2.5, 0, TAU); o.fillStyle = '#fff'; o.fill();
    const y = q.sy - up;
    if (it === sel) { o.beginPath(); o.arc(q.sx, y, 21 * z, 0, TAU); o.fillStyle = 'rgba(59,130,246,.28)'; o.fill(); o.lineWidth = 2; o.strokeStyle = '#3b82f6'; o.stroke(); }
    if (q.kind === 'sym') { const s = symImg(it, 100, 3); if (s) { const k = 30 * z / 100; if (it.sig && SIG.vecchio(it.sig)) o.globalAlpha *= .5; o.drawImage(s.cv, q.sx - s.ax * k, y - s.ay * k, s.w * k, s.h * k); if (it.sig) { o.save(); o.translate(q.sx, y); SIG.segno(o, it.sig, 15 * z); o.restore(); } } }
    else { const R = (q.kind === 'wp' ? 11 : 8) * z; o.beginPath(); o.arc(q.sx, y, R, 0, TAU); o.fillStyle = col; o.fill(); o.lineWidth = 2; o.strokeStyle = q.kind === 'wp' ? '#000' : '#fff'; o.stroke(); if (q.kind === 'wp') { const sv = ctx; ctx = o; o.save(); o.translate(q.sx, y); try { wpGlyph(it, 0, R); } finally { o.restore(); ctx = sv; } } label(q.kind === 'wp' ? it.n : it.name, q.sx + R + 5, y); }
    if (q.kind !== 'here') T3.spots.push({ it, x: q.sx, y, r: Math.max(TOUCH ? 22 : 14, 18 * z), fy: q.sy });
  }); o.globalAlpha = 1;
  paintCard();
}
function open3() {
  if (!img) return toast('Open a map first');
  let ok = null; try { ok = gl3(); } catch (e) { console.warn(e); } if (!ok) return toast('This browser cannot show 3D');
  if (tool !== 'pan') setTool('pan'); stopFollow(); sel = null; multi = []; meas = null; closeSide(); $('menu').classList.remove('open');
  T3.on = true; T3.img = null; $('stage').classList.add('v3'); $('b-v3').classList.add('on'); home3(); draw(); toast(TOUCH ? 'One finger turns, two fingers zoom and move' : 'Drag to turn, right button to move, wheel to zoom');
}
function close3() { if (!T3.on) return; T3.on = false; $('stage').classList.remove('v3'); $('b-v3').classList.remove('on'); peek = null; draw(); }
function home3() { const S = mx3(), b = seaBox() || [0, 0, img.width, img.height], w = (b[2] - b[0]) / S, h = (b[3] - b[1]) / S, A = c.clientWidth * (1 - lato3()) / c.clientHeight; T3.cam = { x: (b[0] + b[2]) / 2 / S, y: (b[1] + b[3]) / 2 / S, d: Math.max(w / A, h * .85) * 1.45, yaw: 0, pit: .8 }; ask3(); }
const _draw3 = draw; draw = function () { _draw3(); if (T3.on) sync3(); };
const _tool3 = setTool; setTool = t => { if (T3.on && !['pan', 'sym', 'wp'].includes(t)) close3(); _tool3(t); ov3.style.cursor = t === 'pan' ? '' : 'crosshair'; };
const spot3 = e => { const r = ov3.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return T3.spots.filter(q => Math.hypot(q.x - x, q.y - y) < q.r).pop() || null; };

/* comandi: trascina = gira, tasto destro o Maiusc = sposta, rotella = zoom; con due dita zoom e spostamento */
const p3 = new Map(); let g3 = null, tap3 = null, mv3 = null;
const lim3 = () => { const q = T3.cam, S = mx3(); q.x = Math.min(img.width / S, Math.max(0, q.x)); q.y = Math.min(img.height / S, Math.max(0, q.y)); q.d = Math.min(3, Math.max(.06, q.d)); q.pit = Math.min(1.55, Math.max(.12, q.pit)); ask3(); };
const pan3 = (dx, dy) => { const q = T3.cam, k = q.d * .85 / ov3.clientHeight, s = Math.sin(q.yaw), k2 = Math.cos(q.yaw), f = dy / Math.max(.35, Math.sin(q.pit)); q.x -= (dx * k2 + f * s) * k; q.y -= (f * k2 - dx * s) * k; };
ov3.addEventListener('contextmenu', e => e.preventDefault());
ov3.addEventListener('pointerdown', e => { $('menu').classList.remove('open'); $('planMenu').classList.remove('open'); ov3.setPointerCapture(e.pointerId); p3.set(e.pointerId, [e.clientX, e.clientY]); tap3 = p3.size === 1 && e.button === 0 ? [e.clientX, e.clientY] : null; g3 = null;
  // un simbolo afferrato si sposta, il resto gira la visuale
  if (drag) endDrag(); mv3 = null; const s = tap3 && tool === 'pan' && spot3(e); if (s && !s.it.sig && mayEdit(s.it) && !ro()) { const r = ov3.getBoundingClientRect(); mv3 = { it: s.it, before: clone(s.it), dx: s.x + r.left - e.clientX, dy: s.fy + r.top - e.clientY }; } });
ov3.addEventListener('pointermove', e => {
  const o = p3.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY], dx = n[0] - o[0], dy = n[1] - o[1]; p3.set(e.pointerId, n);
  if (tap3 && Math.hypot(n[0] - tap3[0], n[1] - tap3[1]) > 5) tap3 = null;
  if (mv3 && p3.size === 1) { if (tap3) return; if (!drag) { sel = mv3.it; peek = null; drag = { it: mv3.it, before: mv3.before, moved: false }; } const q = pick3({ clientX: n[0] + mv3.dx, clientY: n[1] + mv3.dy }); if (q) { mv3.it.x = q[0]; mv3.it.y = q[1]; drag.moved = true; ask3(); } return; }
  if (p3.size === 1) { if (e.buttons & 6 || e.shiftKey) pan3(dx, dy); else { T3.cam.yaw -= dx * .006; T3.cam.pit += dy * .005; } }
  else { const a = [...p3.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1, w = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2]; if (g3) { T3.cam.d *= g3.d / d; pan3(w[0] - g3.w[0], w[1] - g3.w[1]); } g3 = { d, w }; }
  lim3();
});
const end3 = e => {
  p3.delete(e.pointerId); g3 = null; const tocco = e.type === 'pointerup' && tap3; tap3 = null; mv3 = null;
  if (drag) { endDrag(); draw(); return; } if (!tocco) return;
  if (tool === 'sym' || tool === 'wp') { if (!(tool === 'sym' && SIG.on) && lockedOut()) return; const q = pick3(e); if (!q) return toast('Click on the map'); if (tool === 'sym') placeSym(q); else placeWp(q); draw(); return; }
  const s = spot3(e), it = s && !s.it.sig && s.it; peek = null; sel = it && mayEdit(it) ? it : null; if (it && !sel) { peekAt(it); deny(it); } draw();
};
ov3.addEventListener('pointerup', end3); ov3.addEventListener('pointercancel', end3);
ov3.addEventListener('wheel', e => { e.preventDefault(); T3.cam.d *= Math.exp(Math.max(-80, Math.min(80, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * .0016); lim3(); }, { passive: false });
addEventListener('keydown', e => { if (e.key === 'Escape' && T3.on && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { if (tool !== 'pan') setTool('pan'); else if (sel) { sel = null; draw(); } else close3(); } });
addEventListener('resize', ask3);

/* barra in basso */
const hud3 = elx('div'); hud3.id = 'hud3'; $('stage').appendChild(hud3); hud3.addEventListener('pointerdown', e => e.stopPropagation());
{ const b = (t, f, cl) => { const q = elx('button', cl || '', t); q.type = 'button'; q.onclick = f; hud3.appendChild(q); return q; };
  b('Back to 2D', close3, 'pri'); b('From above', () => { T3.cam.pit = 1.55; T3.cam.yaw = 0; lim3(); }); b('Reset view', home3);
  const l = elx('label'), i = elx('input'), n = elx('output', '', '×1'); n.setAttribute('data-noi18n', ''); i.type = 'range'; i.min = .5; i.max = 4; i.step = .25; i.value = 1; i.oninput = () => { T3.ex = +i.value; n.textContent = '×' + T3.ex; ask3(); }; l.append(elx('span', '', 'Relief'), i, n); hud3.appendChild(l);
  ediBtn = b('Buildings', () => { T3.edi = !T3.edi; ediBtn.classList.toggle('on', T3.edi); ediBtn.setAttribute('aria-pressed', T3.edi); ask3(); }, 'on'); ediBtn.setAttribute('aria-pressed', true); ediBtn.hidden = true;
  b('Heights', () => { close3(); setTool('alt'); }); }
/* pulsante nella barra degli strumenti, sotto Mappe */
{ LABEL.v3 = '3D view'; const was = tbox; tbox = $('b-open').parentNode; const b = mk('v3', svg('M12 3l9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8'), 'Look at the map in 3D', () => T3.on ? close3() : open3()); tbox = was; $('b-open').after(b); }
