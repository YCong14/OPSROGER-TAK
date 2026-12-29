/* Supabase, controllo dei dati, persone, immagini e presenza. */
const FIX = window.SQUAD_CONFIG || {};
let CFG = FIX;
if (!FIX.supabaseUrl) { try { CFG = Object.assign({}, FIX, JSON.parse(localStorage.getItem('squad-srv') || '{}')); } catch (e) {} }
let teamKey = '';
try { teamKey = localStorage.getItem('squad-team') || ''; } catch (e) {}
const SUPABASE_URL = CFG.supabaseUrl || '';
const SUPABASE_KEY = CFG.supabaseKey || '';
let createClient = null;
let libReady = Promise.resolve();
if (SUPABASE_URL) libReady = new Promise(res => {
  const sc = document.createElement('script');
  sc.src = 'lib/supabase.js';
  sc.onload = () => { createClient = window.supabase && window.supabase.createClient; res(); };
  sc.onerror = () => res();
  document.head.appendChild(sc);
});
let sb = null, room = null, channel = null, curPath = null, roomHasMap = false, errTimer = null;
let hostHash = null, roomLocked = false, isHost = false, myKey = '', myHash = '';
let isEditor = false, peers = [], myMid = '', hostPeople = null;
const SITE = CFG.siteUrl || (/^https?:/.test(location.protocol) ? location.origin + location.pathname.replace(/index\.html$/, '') : '');
const ro = () => OP.d.st === 'done' && !!room || (!!(room && roomLocked && !isHost && !isEditor));
const hostOnly = () => !!(room && hostHash && !isHost);
const sha256hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('');
const rndKey = () => { const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
const memberKey = (() => { let k = ''; try { k = localStorage.getItem('atak-member') || ''; } catch (e) {} if (!/^[a-f0-9]{32}$/.test(k)) { k = rndKey(); try { localStorage.setItem('atak-member', k); } catch (e) {} } return k; })();
const parseInvite = raw => { const r = String(raw || '').match(/[?&]room=([a-z0-9-]+)/i); return { code: r ? r[1] : '' }; };
const hostKeyOf = c => { try { return localStorage.getItem('atak-host-' + c) || ''; } catch (e) { return ''; } };
const clientId = Math.random().toString(36).slice(2);
const decorAvs = $('avs').innerHTML;

const uuid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));

function db() {
  if (!sb) sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { transport: WebSocket },
    global: { fetch: (u, o) => { const h = new Headers((o && o.headers) || {}); if (String(u && u.url || u).includes('/rest/v1/')) { h.set('x-member-key', memberKey); if (myKey) h.set('x-host-key', myKey); if (teamKey) h.set('x-team-key', teamKey); } return fetch(u, Object.assign({}, o, { headers: h })); } },
  });
  return sb;
}

function showErr(msg) {
  const e = $('joinErr');
  e.textContent = msg || '';
  e.style.display = msg ? 'block' : 'none';
}
function fail(err) {
  const lm = err && err.message;
  if (typeof lm === 'string' && /removed from this room|rooms_not_banned|marks_not_banned/i.test(lm)) { kicked(); return; }
  if (typeof lm === 'string' && /another squad/i.test(lm)) { toast(lm); loadSquads(); syncRoom().catch(() => {}); return; }
  if (typeof lm === 'string' && /locked|only the host/i.test(lm)) { toast(lm); syncRoom().catch(() => {}); return; }
  showErr((err && err.message) || String(err));
  toast('Sync problem: open the menu for details');
}

function confirmTap(id, fn) {
  const b = $('b-' + id);
  if (b.classList.contains('arm')) { b.classList.remove('arm'); fn(); return; }
  b.classList.add('arm');
  setTimeout(() => b.classList.remove('arm'), 3000);
}

const num = n => typeof n === 'number' && isFinite(n);
const pt = p => Array.isArray(p) && p.length === 2 && num(p[0]) && num(p[1]);
function cleanOpts(o) {
  const r = {};
  if (!o || typeof o !== 'object') return r;
  TEXT_KEYS.forEach(([k]) => { const v = o[k]; if (typeof v === 'string' || typeof v === 'number') { const t = String(v).slice(0, 60); if (t) r[k] = t; } });
  if (COLOR_MODES.some(c => c[0] === o.colorMode)) r.colorMode = o.colorMode;
  ['fill', 'frame', 'icon'].forEach(k => { if (typeof o[k] === 'boolean') r[k] = o[k]; });
  if (Number.isInteger(o.stack) && o.stack >= 1 && o.stack <= 6) r.stack = o.stack;
  if (RR.some(x => x[0] === o.reinforcedReduced)) r.reinforcedReduced = o.reinforcedReduced;
  return r;
}
const KNOWN = new Set('id type color pts w hl k a b rot f d t s h0 h1 ca ua cb ub x y z n ang arms p sidc std o end left fs constructor prototype'.split(' '));
function cleanItem(d, id) {
  const it = cleanItemRaw(d, id);
  if (!it) return null;
  let extra = 0;
  for (const k in d) {
    if (k in it || KNOWN.has(k) || !/^[a-z][A-Za-z0-9]{0,15}$/.test(k) || ++extra > 12) continue;
    const x = d[k];
    if (typeof x === 'boolean' || num(x) || (typeof x === 'string' && x.length <= 2000 && !isBad(x))) it[k] = x;
  }
  const vals = [it.n, it.t]; if (it.o) Object.keys(it.o).forEach(k => vals.push(typeof it.o[k] === 'string' ? it.o[k] : ''));
  return vals.some(v => isBad(v)) ? null : it;
}
function cleanItemRaw(d, id) {
  if (!d || typeof d !== 'object' || typeof id !== 'string') return null;
  const color = typeof d.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(d.color) ? d.color : '#ff7a1a';
  if (d.type === 'pen') {
    if (!Array.isArray(d.pts) || !d.pts.length || d.pts.length > 5000 || !d.pts.every(pt) || !num(d.w)) return null;
    const o = { id, type: 'pen', color, w: d.w, pts: d.pts };
    if (d.hl === true) o.hl = true;
    return o;
  }
  if (d.type === 'shape') {
    if (!pt(d.a) || !pt(d.b) || !num(d.w) || !SHK.includes(d.k)) return null;
    const o = { id, type: 'shape', k: d.k, color, w: d.w, a: d.a, b: d.b };
    if (num(d.rot) && d.rot) o.rot = d.rot % TAU;
    if (d.f === true) o.f = true;
    if (d.d === true) o.d = true;
    if (typeof d.t === 'string' && d.t.trim()) o.t = d.t.slice(0, 200);
    return o;
  }
  if (d.type === 'conn') {
    if (!pt(d.a) || !pt(d.b) || !num(d.w)) return null;
    const okId = x => typeof x === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(x), okU = u => Array.isArray(u) && u.length === 2 && num(u[0]) && num(u[1]) && Math.abs(u[0]) <= 1 && Math.abs(u[1]) <= 1;
    const o = { id, type: 'conn', color, w: d.w, s: ['s', 'e', 'c'].includes(d.s) ? d.s : 's', a: d.a, b: d.b };
    ['h0', 'h1', 'd'].forEach(k => { if (d[k] === true) o[k] = true; });
    if (okId(d.ca)) { o.ca = d.ca; o.ua = okU(d.ua) ? d.ua : [0, 0]; }
    if (okId(d.cb)) { o.cb = d.cb; o.ub = okU(d.ub) ? d.ub : [0, 0]; }
    return o;
  }
  if (d.type === 'note') {
    if (!num(d.x) || !num(d.y) || !num(d.z) || d.z <= 0 || d.z > 1e6) return null;
    const o = { id, type: 'note', color, x: d.x, y: d.y, z: d.z };
    if (typeof d.t === 'string' && d.t.trim()) o.t = d.t.slice(0, 200);
    return o;
  }
  if (d.type === 'frame') {
    if (!pt(d.a) || !pt(d.b) || d.a[0] === d.b[0] || d.a[1] === d.b[1]) return null;
    const o = { id, type: 'frame', color, a: d.a, b: d.b };
    if (typeof d.n === 'string' && d.n.trim()) o.n = d.n.slice(0, 40);
    return o;
  }
  if (d.type === 'fire') {
    if (!pt(d.a) || !pt(d.b) || !num(d.w)) return null;
    const o = { id, type: 'fire', color, w: d.w, ang: num(d.ang) ? Math.min(85, Math.max(5, d.ang)) : 45, a: d.a, b: d.b };
    if (Array.isArray(d.arms) && d.arms.length === 4 && d.arms.every(q => Array.isArray(q) && q.length === 2 && num(q[0]) && num(q[1]))) o.arms = d.arms.map(q => [normA(q[0]), Math.min(4, Math.max(0.05, q[1]))]);
    return o;
  }
  if (d.type === 'line' || d.type === 'box' || d.type === 'arrow') {
    if (!pt(d.a) || !pt(d.b) || !num(d.w)) return null;
    const o = { id, type: d.type, color, w: d.w, a: d.a, b: d.b };
    if (d.type === 'box' && num(d.rot) && d.rot) o.rot = d.rot % TAU;
    if (d.type === 'box' && d.f === true) o.f = true;
    if (d.type === 'box' && d.d === true) o.d = true;
    return o;
  }
  if (d.type === 'img') {
    if (typeof d.p !== 'string' || !pt(d.a) || !pt(d.b) || d.a[0] === d.b[0] || d.a[1] === d.b[1]) return null;
    const ok = room ? new RegExp('^' + room + '/[0-9]{1,16}\\.(png|jpg|webp|gif)$').test(d.p) : d.p.length < 4e6 && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(d.p);
    if (!ok) return null;
    const o = { id, type: 'img', p: d.p, a: d.a, b: d.b };
    if (num(d.rot) && d.rot) o.rot = d.rot % TAU;
    if (d.k === 'map') { o.k = 'map'; o.n = typeof d.n === 'string' && d.n.trim() ? d.n.slice(0, 24) : 'Map'; delete o.rot; }
    return o;
  }
  if (d.type === 'sym') {
    const okS = typeof d.sidc === 'string' && (/^\d{20}$/.test(d.sidc) || /^[A-Z][A-Z-]{3}[A-Z0-9-]{11}$/.test(d.sidc));
    if (!okS || !num(d.x) || !num(d.y) || !num(d.s) || d.s <= 0 || d.s > 100000) return null;
    return { id, type: 'sym', sidc: d.sidc, std: d.std === 'APP6' ? 'APP6' : '2525', o: cleanOpts(d.o), x: d.x, y: d.y, s: d.s };
  }
  if (d.type === 'wp') {
    if (typeof d.n !== 'string' || !d.n.trim() || !num(d.x) || !num(d.y)) return null;
    return { id, type: 'wp', color, n: d.n.slice(0, 24), x: d.x, y: d.y };
  }
  if (d.type === 'alt') {
    if (!num(d.x) || !num(d.y) || !num(d.z) || Math.abs(d.z) > 20000) return null;
    const o = { id, type: 'alt', x: d.x, y: d.y, z: d.z };
    if (num(d.wx) && num(d.wz)) { o.wx = d.wx; o.wz = d.wz; }
    if (d.e === true) o.e = true;
    return o;
  }
  if (d.type === 'timer') {
    if (typeof d.n !== 'string' || !num(d.d) || d.d < 1 || d.d > 86400 || !num(d.end) || d.end < 0 || !num(d.left) || d.left < 0 || d.left > 86400) return null;
    return { id, type: 'timer', color, n: d.n.slice(0, 24), d: d.d, end: d.end, left: d.left };
  }
  if (d.type === 'num') {
    if (typeof d.n !== 'string' || !d.n || !num(d.x) || !num(d.y)) return null;
    return { id, type: 'num', color, n: d.n.slice(0, 8), x: d.x, y: d.y };
  }
  if (d.type === 'text') {
    if (typeof d.t !== 'string' || !num(d.x) || !num(d.y) || !num(d.fs)) return null;
    return { id, type: 'text', color, t: d.t.slice(0, 200), x: d.x, y: d.y, fs: d.fs };
  }
  return null;
}

async function refreshMe() {
  if (!room) return;
  const code = room, r = await db().rpc('room_join', { r: code, n: myNick });
  if (room !== code) return;
  if (r.error) { if (/removed from this room/i.test(r.error.message || '')) kicked(); return; }
  myMid = (r.data && r.data.id) || '';
  const e = !!(r.data && r.data.editor);
  if (e !== isEditor) { isEditor = e; setTitle(); roomUI(); }
  trackMe();
}
let refTimer = null;
function refreshSoon() { if (refTimer) return; refTimer = setTimeout(() => { refTimer = null; refreshMe(); if (isHost) loadPeople(); loadSquadsSoon(200); }, 1000); }
function kicked() { if (!room) return; leaveRoom(); showErr('You were removed from this room'); }
let pplTimer = null;
function loadPeople() {
  if (!room || !isHost) { hostPeople = null; return; }
  clearTimeout(pplTimer);
  pplTimer = setTimeout(async () => {
    const code = room, r = await db().rpc('room_people', { r: code });
    if (room !== code || !isHost || r.error) return;
    hostPeople = r.data; paintSide(true);
  }, 300);
}
async function memberAct(id, act) {
  if (!room || !isHost) return;
  const r = await db().rpc('room_set', { r: room, target: id, act });
  if (r.error) { fail(r.error); return; }
  toast(act === 'kick' ? 'Kicked' : act === 'unban' ? 'Unbanned' : act === 'editor' ? 'Made editor' : 'Removed editor');
  try { if (channel) channel.send({ type: 'broadcast', event: 'members', payload: {} }); } catch (e) {}
  loadPeople();
}
let lastTrack = '';
function trackMe(force) {
  if (!channel || !channel.up) return;
  const me = { here, name: myNick, lead: leading, mid: myMid, role: isHost ? 'host' : isEditor ? 'editor' : '' }, sig = JSON.stringify(me);
  if (!force && sig === lastTrack) return;
  lastTrack = sig;
  try { channel.track(me); } catch (e) {}
}
let lkT = 0;
function lockedOut() {
  if (!ro()) return false;
  if (Date.now() - lkT > 1500) { lkT = Date.now(); toast(OP.d.st === 'done' ? 'Operation closed: read only' : 'Room is locked'); setTimeout(() => syncRoom().catch(() => {}), 50); }
  return true;
}
function onRoom(r) {
  if (!r) return;
  roomHasMap = !!r.map_path;
  if ('locked' in r && r.locked !== roomLocked) { roomLocked = !!r.locked; setTitle(); roomUI(); }
  if ('op' in r) takeOp(r);
  if ('plans' in r) roomPlans(r, false);
  if ('credit' in r) setCredit(r.credit);
  if ('grid' in r) setGrid(r.grid, true);
  if (r.map_path && r.map_path !== curPath) { clearHist(); showRemoteMap(r.map_path); }
}
function showRemoteMap(path) {
  if (typeof path !== 'string' || !/^[a-z0-9-]+\/[0-9]+\.[a-z0-9]+$/i.test(path)) return;
  curPath = path;
  const { data } = db().storage.from('maps').getPublicUrl(path);
  setImg(data.publicUrl, { fit: true }).then(ok => { if (!ok && curPath === path) { curPath = ''; toast('The room map did not load. Reload the page to try again'); } });
}

async function shrinkImage(f) {
  if (f.size <= 10e6) return f;
  const bmp = await createImageBitmap(f), k = Math.min(1, 4096 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
  return b ? new File([b], 'map.jpg', { type: 'image/jpeg' }) : f;
}
async function shrinkTo(f, max) {
  const bmp = await createImageBitmap(f), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  if (k === 1 && f.size <= 2.5e6) return { f, w: bmp.width, h: bmp.height };
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  let b = await new Promise(r => c.toBlob(r, 'image/webp', 0.85));
  if (!b || b.type !== 'image/webp') b = await new Promise(r => c.toBlob(r, 'image/png'));
  return { f: b ? new File([b], 'image.' + (b.type === 'image/webp' ? 'webp' : 'png'), { type: b.type }) : f, w: c.width, h: c.height };
}
async function sendImage(f) {
  const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' }[f.type];
  if (!ext) throw new Error('Could not read that image');
  const path = room + '/' + Date.now() + String(Math.floor(100 + Math.random() * 900)) + '.' + ext;
  const r = await db().storage.from('maps').upload(path, f, { contentType: f.type });
  if (r.error) { console.warn('upload', r.error); throw new Error('Upload failed' + (r.error.message ? ': ' + r.error.message : '')); }
  return path;
}
async function uploadImage(f) {
  try { return await sendImage(f); } catch (e) { toast(e.message || 'Upload failed'); return ''; }
}
const fileUrl = f => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(''); fr.readAsDataURL(f); });
async function addImages(list) {
  const files = [...list].filter(f => /^image\/(png|jpeg|webp|gif)$/.test(f.type)).slice(0, 10);
  if (!files.length || lockedOut()) return;
  if (imgCount() >= IMG_MAX) return toast('Image limit reached (' + IMG_MAX + ')');
  const my = room, r = c.getBoundingClientRect(), ctr = toWorld(r.width / 2, r.height / 2), span = Math.min(r.width, r.height) * 0.4 / v.s;
  let n = 0;
  for (const f0 of files) {
    let s;
    try { s = await shrinkTo(f0, my ? 2048 : 1280); } catch (e) { toast('Could not read that image'); continue; }
    if (s.f.size > 12e6) { toast('Image is too large (12 MB max)'); continue; }
    if (my) toast('Uploading image...');
    const p = my ? await uploadImage(s.f) : await fileUrl(s.f);
    if (room !== my) return;
    if (!p) continue;
    const k = span / Math.max(s.w, s.h), hw = s.w * k / 2, hh = s.h * k / 2, off = n * span * 0.08, cx = ctr[0] + off, cy = ctr[1] + off;
    const it = { id: uuid(), type: 'img', p, a: [cx - hw, cy - hh], b: [cx + hw, cy + hh] };
    if (v.r) it.rot = -v.r;
    const ok = cleanItem(it, it.id); if (!ok) continue;
    if (imgCount() >= IMG_MAX) { toast('Image limit reached (' + IMG_MAX + ')'); break; }
    items.push(ok); record({ t: 'add', it: ok }); pushAdd(ok); n++;
    if (!my) { try { localStorage.setItem('atak', JSON.stringify({ items, v, name })); } catch (e) { toast('Too big to keep after closing'); } }
    setTool('pan'); sel = ok; draw();
  }
  if (n) toast(n === 1 ? 'Image added' : n + ' images added');
}
$('imgFile').onchange = e => { addImages(e.target.files); e.target.value = ''; };
const IMG_MAX = 50, MAP_MAX = 10;
const imgCount = () => items.filter(i => i.type === 'img').length + (img ? 1 : 0);
const mapCount = () => items.filter(i => i.k === 'map').length + (img ? 1 : 0);
const mapName = (f, i) => { const t = String(f.name || '').replace(/\.[^.]+$/, '').replace(/[^A-Za-z0-9 _-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24); return t && !isBad(t) ? t : 'Map ' + i; };
function rightEdge() {
  let x = img ? img.width : 0;
  items.forEach(it => { if (!meta(it)) { try { x = Math.max(x, bbox(it)[2]); } catch (e) {} } });
  return x;
}
function fitRect(b) {
  stopFollow();
  const r = c.getBoundingClientRect(), T = 46, w = b[2] - b[0], h = b[3] - b[1];
  if (!(w > 0 && h > 0)) return;
  const s = Math.min(r.width * 0.94 / w, (r.height - T) * 0.94 / h);
  v = { s, r: 0, x: (r.width - w * s) / 2 - b[0] * s, y: T + (r.height - T - h * s) / 2 - b[1] * s };
  save(); draw();
}
async function addMaps(list) {
  if (!img) { const f = [...list][0]; if (f) loadFile(f); return; }
  if (hostOnly()) return toast('Only the host can change maps');
  const files = [...list].filter(f => /^image\/(png|jpeg|webp|gif)$/.test(f.type));
  if (!files.length || lockedOut()) return;
  const my = room, H = img.height;
  let n = 0;
  for (const f0 of files) {
    if (mapCount() >= MAP_MAX) { toast('Map limit reached (' + MAP_MAX + ')'); break; }
    if (imgCount() >= IMG_MAX) { toast('Image limit reached (' + IMG_MAX + ')'); break; }
    let s;
    try { s = await shrinkTo(f0, 4096); } catch (e) { toast('Could not read that image'); continue; }
    if (s.f.size > 12e6) { toast('Image is too large (12 MB max)'); continue; }
    if (my) toast('Uploading map...');
    const p = my ? await uploadImage(s.f) : await fileUrl(s.f);
    if (room !== my) return;
    if (!p) continue;
    const x0 = rightEdge() + H * 0.05, w = H * s.w / s.h;
    const it = cleanItem({ id: uuid(), type: 'img', k: 'map', n: mapName(f0, mapCount() + 1), p, a: [x0, 0], b: [x0 + w, H] }, uuid());
    if (!it) continue;
    items.push(it); record({ t: 'add', it }); pushAdd(it); n++;
    if (!my) { try { localStorage.setItem('atak', JSON.stringify({ items, v, name })); } catch (e) { toast('Too big to keep after closing'); } }
    fitRect(bbox(it));
  }
  if (n) toast(n === 1 ? 'Map added' : n + ' maps added');
  paintSide(true);
}
function delMap(it) {
  if (hostOnly()) return toast('Only the host can change maps');
  if (lockedOut()) return;
  const i = items.indexOf(it); if (i < 0) return;
  record({ t: 'del', it, i }); pushDel([it.id]); items.splice(i, 1); save(); draw(); paintSide(true);
}
$('mapFile').onchange = e => { addMaps(e.target.files); e.target.value = ''; };
async function uploadMap(f, cr) {
  showErr('');
  const my = room, akey = String(f.size);
  try { f = await shrinkImage(f); } catch (e) {}
  if (f.size > 12e6) return showErr('Image is too large (12 MB max)');
  toast('Uploading image...');
  let out;
  try {
    out = { path: await sendImage(f) };
  } catch (e) { toast(e.message || 'Upload failed'); return showErr(e.message || 'Upload failed'); }
  if (room !== my) return;
  toast('Map uploaded');
  const keep = !roomHasMap; // prima mappa della stanza: i segni gia' messi restano
  const path = out.path;
  curPath = path; roomHasMap = true;
  try { localStorage.removeItem('squad-altkey:' + room); } catch (e) {} // le quote della mappa di prima restano salvate
  if (!keep) { items = []; const wasSynced = everSynced; here = null; trackMe(); resetSync(); everSynced = wasSynced; netLive = true; persistOutbox(); }
  const loaded = setImg(URL.createObjectURL(f), { fit: true });
  if (!keep) { const d = await db().from('marks').delete().eq('room', room); if (d.error) fail(d.error); }
  await loaded;
  const pre = mapPreset(akey), pg = pre && pre.grid ? cleanGrid(pre.grid) : null;
  setCredit(cr || null); setGrid(pg, true);
  let u = await db().from('rooms').update({ map_path: path, credit: cr ? JSON.stringify(cr) : null, grid: pg ? JSON.stringify(pg) : null }).eq('code', room);
  if (u.error && /credit|grid/i.test(u.error.message || '')) u = await db().from('rooms').update({ map_path: path }).eq('code', room);
  if (u.error) fail(u.error); else if (room === my) altRestore(akey);
}

function hue(str) { let h = 0; for (const ch of str) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; }
function renderPresence(state) {
  const box = $('avs');
  if (!state) { box.innerHTML = decorAvs; leaders = []; followId = null; leading = false; peers = []; paintFollow(); paintSide(true); return; }
  const entries = Object.entries(state).filter(([k, a]) => a[0] && typeof a[0].name === 'string' && a[0].name);
  const clean = n => isBad(n) ? 'Player' : n.slice(0, 16);
  const people = entries.map(([k, a]) => clean(a[0].name));
  peers = entries.map(([k, a]) => ({ id: k, mid: typeof a[0].mid === 'string' ? a[0].mid : '', name: clean(a[0].name), here: okHere(a[0].here), me: k === clientId, lead: a[0].lead === true, role: a[0].role === 'host' || a[0].role === 'editor' ? a[0].role : '' }));
  paintSide(false);
  if (isHost) loadPeople();
  leaders = entries.filter(([k, a]) => k !== clientId && a[0].lead === true).map(([k, a]) => ({ id: k, name: clean(a[0].name) }));
  if (followId && !leaders.some(l => l.id === followId)) followId = null;
  paintFollow(); if (sideReady) draw();
  box.textContent = '';
  const add = (text, bg, title) => {
    const d = document.createElement('div');
    d.className = 'av'; d.style.background = bg; d.textContent = text;
    if (title) d.title = title;
    box.appendChild(d);
  };
  peers.slice(0, 4).forEach(p => { const m = SQ.people.get(p.mid), q = m && sqOf(m.squad); add(p.name.slice(0, 1).toUpperCase(), q ? q.color : 'hsl(' + hue(p.name) + ',55%,42%)', p.name); if (q) box.lastChild.style.color = inkOf(q.color); });
  if (people.length > 4) add('+' + (people.length - 4), '#333');
}

let leading = false, followId = null, leaders = [], lastView = '', lastViewAt = 0;
function viewMsg() {
  const r = c.getBoundingClientRect(), w = toWorld(r.width / 2, r.height / 2);
  return { id: clientId, cx: w[0], cy: w[1], ww: r.width / v.s, wh: r.height / v.s, r: v.r };
}
function viewLoop() {
  if (!leading || !channel || !img) return;
  const m = viewMsg(), sig = [m.cx, m.cy, m.ww, m.wh, m.r].map(x => x.toFixed(2)).join(), now = Date.now();
  if (sig === lastView ? now - lastViewAt < Math.max(2000, peers.length * 250) : now - lastViewAt < Math.max(240, peers.length * 25)) return;
  lastView = sig; lastViewAt = now;
  try { channel.send({ type: 'broadcast', event: 'view', payload: m }); } catch (e) {}
}
setInterval(viewLoop, 250);
const okNum = (x, lo, hi) => typeof x === 'number' && isFinite(x) && x >= lo && x <= hi;
function onView(m) {
  if (!m || m.id !== followId || m.id === clientId || !img) return;
  if (!okNum(m.cx, -1e7, 1e7) || !okNum(m.cy, -1e7, 1e7) || !okNum(m.ww, 1e-3, 1e8) || !okNum(m.wh, 1e-3, 1e8) || !okNum(m.r, -10, 10)) return;
  const r = c.getBoundingClientRect(), s = Math.min(150, Math.max(0.02, Math.min(r.width / m.ww, r.height / m.wh)));
  glideTo({ s, r: m.r, cx: m.cx, cy: m.cy }, r);
}
let glide = 0;
function glideTo(t, r) {
  cancelAnimationFrame(glide);
  const w = toWorld(r.width / 2, r.height / 2), a = { s: v.s, r: v.r, cx: w[0], cy: w[1] }, t0 = performance.now(), ms = Math.min(700, Math.max(200, peers.length * 25));
  const turn = Math.atan2(Math.sin(t.r - a.r), Math.cos(t.r - a.r));
  const go = now => {
    if (!followId) return;
    const k = Math.min(1, (now - t0) / ms), q = (x, y) => x + (y - x) * k;
    const s = a.s * Math.pow(t.s / a.s, k), rot = k === 1 ? t.r : a.r + turn * k, cx = q(a.cx, t.cx), cy = q(a.cy, t.cy), co = Math.cos(rot), sn = Math.sin(rot);
    v.s = s; v.r = rot; v.x = r.width / 2 - s * (co * cx - sn * cy); v.y = r.height / 2 - s * (sn * cx + co * cy);
    draw();
    if (k < 1) glide = requestAnimationFrame(go);
  };
  glide = requestAnimationFrame(go);
}
function setLeading(on) {
  leading = !!on; lastView = '';
  if (leading) followId = null;
  trackMe();
  paintFollow();
}
function startFollow(id) { if (leading) setLeading(false); followId = id; paintFollow(); paintSide(true); }
function stopFollow() { if (followId) { followId = null; paintFollow(); } }
function paintFollow() {
  const cur = leaders.find(l => l.id === followId);
  let txt = '', btn = '', fn = null;
  if (leading) { txt = 'Leading the room'; btn = 'Stop'; fn = () => setLeading(false); }
  else if (cur) { txt = 'Following ' + cur.name; btn = 'Stop'; fn = stopFollow; }
  else if (leaders.length) { txt = leaders[0].name + ' is leading'; btn = 'Follow'; fn = () => startFollow(leaders[0].id); }
  $('follow').style.display = txt ? 'flex' : 'none';
  $('followTxt').textContent = txt; $('followBtn').textContent = btn; $('followBtn').onclick = fn;
  roomUI();
}
