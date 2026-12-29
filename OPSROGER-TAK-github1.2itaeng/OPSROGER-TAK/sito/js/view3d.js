/* Vista 3D: si guarda, non si disegna. WebGL2 senza librerie. La mappa e i disegni sono la "pelle" del terreno,
   simboli e punti stanno in piedi sopra. */
const T3 = { on: false, cam: { x: .5, y: .5, d: 1.35, yaw: 0, pit: .85 }, ex: 1, gl: null, raf: 0, sig: '', img: null, hf: null, spots: [] };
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
precision highp float; in vec2 uv; in vec3 nn; uniform sampler2D t; uniform vec3 sea; out vec4 o;
void main() { vec4 c = texture(t, uv); vec3 b = mix(sea, c.rgb, c.a); float l = dot(normalize(nn), normalize(vec3(-.55, .75, -.45))); o = vec4(b * clamp(.62 + .62 * l, .45, 1.35), 1.); }`));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link');
  gl.useProgram(p); gl.enable(gl.DEPTH_TEST);
  T3.u = {}; ['m', 'k', 'sz', 'sea', 't'].forEach(q => { T3.u[q] = gl.getUniformLocation(p, q); });
  T3.vb = gl.createBuffer(); T3.ib = gl.createBuffer(); T3.tex = gl.createTexture();
  gl.bindBuffer(gl.ARRAY_BUFFER, T3.vb); [['a', 0], ['n', 12]].forEach(([q, o]) => { const l = gl.getAttribLocation(p, q); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, o); });
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, T3.ib); return (T3.gl = gl);
}
cv3.addEventListener('webglcontextlost', e => { e.preventDefault(); T3.gl = null; if (T3.on) { close3(); toast('3D view stopped by the graphics card. Open it again'); } });
function mesh3() {
  const gl = T3.gl, f = heightField(), { W, H, h } = f, a = new Float32Array(W * H * 6), sx = img.width / mx3() / (W - 1), sy = img.height / mx3() / (H - 1);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = (j * W + i) * 6, g = (p, q) => h[Math.min(H - 1, Math.max(0, q)) * W + Math.min(W - 1, Math.max(0, p))]; a[o] = i * sx; a[o + 1] = h[j * W + i]; a[o + 2] = j * sy; a[o + 3] = (g(i - 1, j) - g(i + 1, j)) / (2 * sx); a[o + 5] = (g(i, j - 1) - g(i, j + 1)) / (2 * sy); }
  const id = new Uint16Array((W - 1) * (H - 1) * 6); let n = 0; for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) { const q = j * W + i; id[n++] = q; id[n++] = q + W; id[n++] = q + 1; id[n++] = q + 1; id[n++] = q + W; id[n++] = q + W + 1; }
  gl.bindBuffer(gl.ARRAY_BUFFER, T3.vb); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, T3.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, id, gl.STATIC_DRAW); T3.n = n; T3.hf = f;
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
  if (T3.img !== img) { T3.img = img; T3.sig = ''; T3.hf = null; mesh3(); skin3(); T3.sig = skinSig(); }
  else { if (heightField() !== T3.hf) mesh3(); if (!skinT) skinT = setTimeout(() => { skinT = 0; if (!T3.on || !img) return; const s = skinSig(); if (s !== T3.sig) { T3.sig = s; skin3(); ask3(); } }, 350); }
  ask3();
}
const ask3 = () => { if (T3.on && !T3.raf) T3.raf = requestAnimationFrame(() => { T3.raf = 0; if (T3.on && img) paint3(); }); };
function cam3() {
  const q = T3.cam, k = up3(), s = mx3(), ty = heightAt(q.x * s, q.y * s) * k, cp = Math.cos(q.pit), t = [q.x, ty, q.y], e = [q.x + q.d * cp * Math.sin(q.yaw), ty + q.d * Math.sin(q.pit), q.y + q.d * cp * Math.cos(q.yaw)];
  const g = heightAt(e[0] * s, e[2] * s) * k + .01; if (e[0] > 0 && e[2] > 0 && e[0] < 1 && e[2] < 1 && e[1] < g) e[1] = g; // mai sotto terra
  return { e, k, m: M4.mul(M4.persp(.8, cv3.width / cv3.height, .004, 12), M4.look(e, t, [0, 1, 0])) };
}
function paint3() {
  const gl = T3.gl, r = c.getBoundingClientRect(), dp = Math.min(2, window.devicePixelRatio || 1), W = Math.max(1, Math.round(r.width * dp)), H = Math.max(1, Math.round(r.height * dp)); if (cv3.width !== W || cv3.height !== H) { cv3.width = ov3.width = W; cv3.height = ov3.height = H; }
  const C = cam3(), sea = T3.hf.M.sea.map(q => q / 255), S = mx3();
  gl.viewport(0, 0, W, H); gl.clearColor(...sea.map(q => q * 1.07), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(T3.u.m, false, C.m); gl.uniform1f(T3.u.k, C.k); gl.uniform2f(T3.u.sz, img.width / S, img.height / S); gl.uniform3f(T3.u.sea, ...sea); gl.bindTexture(gl.TEXTURE_2D, T3.tex); gl.drawElements(gl.TRIANGLES, T3.n, gl.UNSIGNED_SHORT, 0);
  // simboli, punti e posizioni in piedi
  const o = ov3.getContext('2d'); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, W, H); o.setTransform(dp, 0, 0, dp, 0, 0); const list = [], m = C.m;
  const put = (it, x, y, kind) => { const a = x / S, b = y / S, h = heightAt(x, y) * C.k, w = m[3] * a + m[7] * h + m[11] * b + m[15]; if (w <= .01) return; const sx = ((m[0] * a + m[4] * h + m[8] * b + m[12]) / w + 1) / 2 * r.width, sy = (1 - (m[1] * a + m[5] * h + m[9] * b + m[13]) / w) / 2 * r.height; if (sx < -60 || sy < -20 || sx > r.width + 60 || sy > r.height + 90) return;
    let hid = false; for (let i = 1; i < 48 && !hid; i++) { const t = i / 48, u = a + (C.e[0] - a) * t, z = b + (C.e[2] - b) * t; if (u < 0 || z < 0 || u > img.width / S || z > img.height / S) break; if (heightAt(u * S, z * S) * C.k > h + (C.e[1] - h) * t + .004) hid = true; } list.push({ it, kind, sx, sy, w, hid }); };
  items.forEach(it => { if ((it.type === 'sym' || it.type === 'wp') && !hiddenIt(it)) put(it, it.x, it.y, it.type); });
  if (room && !hidL.has('here')) { peers.forEach(p => { if (!p.me && p.here) put(p, p.here.x, p.here.y, 'here'); }); if (here) put({ name: I18N.t('You'), mid: myMid }, here.x, here.y, 'here'); }
  list.sort((a, b) => b.w - a.w); T3.spots = [];
  const label = (t, x, y) => { o.font = '600 12px "IBM Plex Sans", system-ui, sans-serif'; o.textBaseline = 'middle'; o.textAlign = 'left'; o.lineWidth = 3.5; o.lineJoin = 'round'; o.strokeStyle = '#000'; o.strokeText(t, x, y); o.fillStyle = '#fff'; o.fillText(t, x, y); };
  list.forEach(q => {
    const z = Math.min(1.5, Math.max(.6, .95 / q.w)), it = q.it, up = 30 * z; o.globalAlpha = q.hid ? .3 : 1;
    const sq = q.kind === 'here' ? sqOf((SQ.people.get(it.mid) || {}).squad || (it.mid === myMid && SQ.me ? SQ.me.squad : '')) : null, col = q.kind === 'wp' ? it.color : sq ? sq.color : '#fff';
    o.beginPath(); o.moveTo(q.sx, q.sy); o.lineTo(q.sx, q.sy - up); o.lineWidth = 3.5; o.strokeStyle = '#000'; o.stroke(); o.lineWidth = 1.5; o.strokeStyle = '#fff'; o.stroke(); o.beginPath(); o.arc(q.sx, q.sy, 2.5, 0, TAU); o.fillStyle = '#fff'; o.fill();
    const y = q.sy - up;
    if (q.kind === 'sym') { const s = symImg(it, 100, 3); if (s) { const k = 30 * z / 100; o.drawImage(s.cv, q.sx - s.ax * k, y - s.ay * k, s.w * k, s.h * k); } }
    else { const R = (q.kind === 'wp' ? 11 : 8) * z; o.beginPath(); o.arc(q.sx, y, R, 0, TAU); o.fillStyle = col; o.fill(); o.lineWidth = 2; o.strokeStyle = q.kind === 'wp' ? '#000' : '#fff'; o.stroke(); if (q.kind === 'wp') { const sv = ctx; ctx = o; o.save(); o.translate(q.sx, y); try { wpGlyph(it, 0, R); } finally { o.restore(); ctx = sv; } } label(q.kind === 'wp' ? it.n : it.name, q.sx + R + 5, y); }
    if (q.kind !== 'here') T3.spots.push({ it, x: q.sx, y, r: 18 * z });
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
function home3() { const S = mx3(), b = seaBox() || [0, 0, img.width, img.height], w = (b[2] - b[0]) / S, h = (b[3] - b[1]) / S, A = c.clientWidth / c.clientHeight; T3.cam = { x: (b[0] + b[2]) / 2 / S, y: (b[1] + b[3]) / 2 / S, d: Math.max(w / A, h * .85) * 1.45, yaw: 0, pit: .8 }; ask3(); }
const _draw3 = draw; draw = function () { _draw3(); if (T3.on) sync3(); };
const _tool3 = setTool; setTool = t => { if (T3.on && t !== 'pan') close3(); _tool3(t); };

/* comandi: trascina = gira, tasto destro o Maiusc = sposta, rotella = zoom; con due dita zoom e spostamento */
const p3 = new Map(); let g3 = null, tap3 = null;
const lim3 = () => { const q = T3.cam, S = mx3(); q.x = Math.min(img.width / S, Math.max(0, q.x)); q.y = Math.min(img.height / S, Math.max(0, q.y)); q.d = Math.min(3, Math.max(.06, q.d)); q.pit = Math.min(1.55, Math.max(.12, q.pit)); ask3(); };
const pan3 = (dx, dy) => { const q = T3.cam, k = q.d * .85 / ov3.clientHeight, s = Math.sin(q.yaw), k2 = Math.cos(q.yaw), f = dy / Math.max(.35, Math.sin(q.pit)); q.x -= (dx * k2 + f * s) * k; q.y -= (f * k2 - dx * s) * k; };
ov3.addEventListener('contextmenu', e => e.preventDefault());
ov3.addEventListener('pointerdown', e => { $('menu').classList.remove('open'); $('planMenu').classList.remove('open'); ov3.setPointerCapture(e.pointerId); p3.set(e.pointerId, [e.clientX, e.clientY]); tap3 = p3.size === 1 && e.button === 0 ? [e.clientX, e.clientY] : null; g3 = null; });
ov3.addEventListener('pointermove', e => {
  const o = p3.get(e.pointerId); if (!o) return; const n = [e.clientX, e.clientY], dx = n[0] - o[0], dy = n[1] - o[1]; p3.set(e.pointerId, n);
  if (tap3 && Math.hypot(n[0] - tap3[0], n[1] - tap3[1]) > 5) tap3 = null;
  if (p3.size === 1) { if (e.buttons & 6 || e.shiftKey) pan3(dx, dy); else { T3.cam.yaw -= dx * .006; T3.cam.pit += dy * .005; } }
  else { const a = [...p3.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]) || 1, w = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2]; if (g3) { T3.cam.d *= g3.d / d; pan3(w[0] - g3.w[0], w[1] - g3.w[1]); } g3 = { d, w }; }
  lim3();
});
const end3 = e => { p3.delete(e.pointerId); g3 = null; if (e.type === 'pointerup' && tap3) { const r = ov3.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, s = T3.spots.filter(q => Math.hypot(q.x - x, q.y - y) < q.r).pop(); sel = null; peekAt(s && s.it); paintCard(); } tap3 = null; };
ov3.addEventListener('pointerup', end3); ov3.addEventListener('pointercancel', end3);
ov3.addEventListener('wheel', e => { e.preventDefault(); T3.cam.d *= Math.exp(Math.max(-80, Math.min(80, e.deltaMode ? e.deltaY * 30 : e.deltaY)) * .0016); lim3(); }, { passive: false });
addEventListener('keydown', e => { if (e.key === 'Escape' && T3.on && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) close3(); });
addEventListener('resize', ask3);

/* barra in basso */
const hud3 = elx('div'); hud3.id = 'hud3'; $('stage').appendChild(hud3); hud3.addEventListener('pointerdown', e => e.stopPropagation());
{ const b = (t, f, cl) => { const q = elx('button', cl || '', t); q.type = 'button'; q.onclick = f; hud3.appendChild(q); return q; };
  b('Back to 2D', close3, 'pri'); b('From above', () => { T3.cam.pit = 1.55; T3.cam.yaw = 0; lim3(); }); b('Reset view', home3);
  const l = elx('label'), i = elx('input'), n = elx('output', '', '×1'); n.setAttribute('data-noi18n', ''); i.type = 'range'; i.min = .5; i.max = 4; i.step = .25; i.value = 1; i.oninput = () => { T3.ex = +i.value; n.textContent = '×' + T3.ex; ask3(); }; l.append(elx('span', '', 'Relief'), i, n); hud3.appendChild(l);
  b('Heights', () => { close3(); setTool('alt'); }); }
/* pulsante nella barra degli strumenti, sotto Mappe */
{ LABEL.v3 = '3D view'; const was = tbox; tbox = $('b-open').parentNode; const b = mk('v3', svg('M12 3l9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8'), 'Look at the map in 3D', () => T3.on ? close3() : open3()); tbox = was; $('b-open').after(b); }
