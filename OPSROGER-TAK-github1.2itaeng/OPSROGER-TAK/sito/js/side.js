/* Avvisi, pannello laterale, waypoint, timer e persone. */
const BAD_TOK = /\b(?:nigg(?:er|a|ah|uh|az|as)s?|fag(?:s|got|gots|git|it|ot)?|dykes?|trann(?:y|ies)|shemales?|chinks?|gooks?|spic(?:s|k|ks)?|kikes?|coons?|wetbacks?|beaners?|pakis?|towelheads?|japs?|darkies?|retard(?:s|ed)?)\b/;
const BAD_SQ = /n+i+g{2,}(?:e+r+|a+h+|a+(?!r))|f+a+g{2,}o+t+/;
function normBad(t) { return String(t).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/0/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[4@]/g, 'a').replace(/[5$]/g, 's').replace(/7/g, 't').replace(/8/g, 'b'); }
function isBad(t) { if (typeof t !== 'string' || !t) return false; const n = normBad(t); return BAD_TOK.test(n.replace(/[^a-z]+/g, ' ')) || BAD_SQ.test(n.replace(/[^a-z]/g, '')); }
let toastT = null;
function toast(msg) {
  let e = document.getElementById('toast');
  if (!e) { e = document.createElement('div'); e.id = 'toast'; document.body.appendChild(e); }
  e.textContent = msg; e.style.opacity = '1'; clearTimeout(toastT); toastT = setTimeout(() => { e.style.opacity = '0'; }, 3200);
}

const LEGAL = {};
const lg = $('llg'), lgOpen = () => !lg.hidden;
function showLg(k) {
  const [title, blocks] = LEGAL[k], body = $('lgBody'); body.textContent = '';
  $('lgTitle').textContent = title;
  blocks.forEach(([t, v]) => {
    let e;
    if (t === 'h') { e = document.createElement('h3'); e.textContent = v; }
    else if (t === 'ul') { e = document.createElement('ul'); v.forEach(x => { const li = document.createElement('li'); li.textContent = x; e.appendChild(li); }); }
    else { e = document.createElement('p'); if (t === 'p up') e.className = 'up'; e.textContent = v; }
    body.appendChild(e);
  });
  lg.hidden = false; lg.querySelector('.lg-panel').scrollTop = 0;
  const p = null;
  if (!IS_ELECTRON && p) {
    document.title = title + ' | OPSROGER-TAK';
    if (location.pathname !== p) { try { history.pushState(null, '', p); } catch (e) {} }
  }
}
const LEGAL_PATH = { privacy: '/privacy', terms: '/tos' };
const closeLg = () => {
  lg.hidden = true;
  if (!IS_ELECTRON && /^\/(privacy|tos)\/?$/.test(location.pathname)) { document.title = 'OPSROGER-TAK | Tactical map for Roblox'; try { history.replaceState(null, '', '/'); } catch (e) {} }
};
$('lgX').onclick = closeLg;
lg.onclick = e => { if (e.target === lg) closeLg(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && lgOpen()) { closeLg(); e.preventDefault(); e.stopPropagation(); } }, true);

var sideReady = false;
let wpN = 1;
function _drawSide() { if (typeof sideReady === 'undefined' || !sideReady) return; paintSide(false); paintChips(false); }
function placeWp(p) {
  const used = new Set(items.filter(i => i.type === 'wp').map(i => i.n));
  while (used.has('WP ' + wpN)) wpN++;
  const it = { id: uuid(), type: 'wp', color, n: 'WP ' + wpN, x: p[0], y: p[1] };
  wpN++;
  items.push(it); record({ t: 'add', it }); pushAdd(it); save(); paintSide(true);
}
function centerOn(p, ring) {
  stopFollow();
  const b = c.getBoundingClientRect(), co = Math.cos(v.r), si_ = Math.sin(v.r);
  v.x = b.width / 2 - v.s * (co * p[0] - si_ * p[1]); v.y = b.height / 2 - v.s * (si_ * p[0] + co * p[1]);
  if (ring) { gotoPt = p; clearTimeout(goGrid.t); goGrid.t = setTimeout(() => { gotoPt = null; draw(); }, 6000); }
  save(); draw();
}
const sideEl = $('side'); let sideTab = 'wp';
$('avs').addEventListener('click', () => { if (room) openSide('pp'); });
$('avs').addEventListener('pointerdown', e => e.stopPropagation());
function openSide(tab) {
  if (sideEl.classList.contains('open') && sideTab === tab) { closeSide(); return; }
  sideTab = tab; commitText(); closeSym();
  ['menu', 'palette', 'numbar'].forEach(i => $(i).classList.remove('open'));
  sideEl.classList.add('open'); paintSide(true);
}
function closeSide() { sideEl.classList.remove('open'); $('wpBtn').classList.remove('on'); $('tmBtn').classList.remove('on'); $('lyBtn').classList.remove('on'); }
$('wpBtn').onclick = () => openSide('wp');
$('tmBtn').onclick = () => openSide('tm');
$('lyBtn').onclick = () => openSide('ly');
$('sideX').onclick = closeSide;
sideEl.querySelectorAll('#sideTabs button[data-tab]').forEach(b => b.onclick = () => { sideTab = b.dataset.tab; paintSide(true); });
['wpBtn', 'tmBtn', 'lyBtn', 'tchips', 'side', 'follow', 'tour'].forEach(id => $(id).addEventListener('pointerdown', e => e.stopPropagation()));
$('b-menu').addEventListener('click', () => closeSide());

const fmtT = sec => { sec = Math.ceil(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0'); };
const timerList = () => items.filter(i => i.type === 'timer');
const tLeft = t => t.end ? Math.max(0, (t.end - Date.now()) / 1000) : t.left;
const tDone = t => t.end > 0 && t.end <= Date.now();
function tUpd(t) { pushUpd(t); save(); paintSide(true); paintChips(true); }
function tStart(t) { if (t.end) return; const s = t.left > 0 ? t.left : t.d; t.left = s; t.end = Date.now() + s * 1000; tUpd(t); }
function tPause(t) { if (!t.end) return; t.left = tLeft(t); t.end = 0; tUpd(t); }
function tReset(t) { t.end = 0; t.left = t.d; tUpd(t); }
function tDel(t) { const i = items.indexOf(t); if (i > -1) items.splice(i, 1); pushDel([t.id]); save(); paintSide(true); paintChips(true); }
function addTimer(n, secs) {
  if (!(secs >= 1)) return;
  if (isBad(n)) { toast('That text is not allowed'); return; }
  const it = { id: uuid(), type: 'timer', color, n: (n || 'Timer').trim().slice(0, 24) || 'Timer', d: Math.min(86400, Math.round(secs)), end: 0, left: Math.min(86400, Math.round(secs)) };
  items.push(it); pushAdd(it); save(); paintSide(true); paintChips(true);
}
$('tnAdd').onclick = () => {
  const secs = (parseInt($('tnMin').value, 10) || 0) * 60 + (parseInt($('tnSec').value, 10) || 0);
  addTimer($('tnName').value, secs); $('tnName').value = ''; $('tnMin').value = ''; $('tnSec').value = '';
};
[['1:00', 60], ['5:00', 300], ['10:00', 600], ['15:00', 900]].forEach(([l, sc]) => {
  const b = document.createElement('button'); b.className = 'sb alt'; b.textContent = l; b.onclick = () => addTimer($('tnName').value, sc); $('tnQuick').appendChild(b);
});
['tnName', 'tnMin', 'tnSec'].forEach(id => $(id).addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $('tnAdd').click(); }));

let sideSig = '';
let kickArm = { id: '', t: 0 };
function paintSide(force) {
  if (!sideEl.classList.contains('open')) return;
  const wps = items.filter(i => i.type === 'wp' && !planOff(i)), tms = timerList();
  const sig = sideTab + JSON.stringify(wps.map(w => [w.id, w.n, w.cat, w.desc, w.sq, Math.round(w.x), Math.round(w.y), w.color])) + JSON.stringify(tms.map(t => [t.id, t.n, t.d, t.end, t.left])) + (grid ? JSON.stringify(grid) : '') + JSON.stringify(peers) + JSON.stringify(hostPeople) + (room || '') + [...hidL].join() + setg.hideNums + JSON.stringify(items.filter(i => i.k === 'map').map(m => [m.id, m.n])) + (img ? img.width + 'x' + img.height : '') + imgCount();
  if (!force && sig === sideSig) return;
  if (!force && sideEl.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName)) return;
  sideSig = sig;
  sideEl.className = 'open tab-' + sideTab;
  sideEl.querySelectorAll('#sideTabs button[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === sideTab));
  $('wpBtn').classList.toggle('on', sideTab === 'wp'); $('tmBtn').classList.toggle('on', sideTab === 'tm'); $('lyBtn').classList.toggle('on', sideTab === 'ly');
  const mkb = (txt, cls, fn, title) => { const b = document.createElement('button'); b.className = 'sb ' + (cls || ''); b.textContent = txt; if (title) b.title = title; b.onclick = fn; return b; };
  const nameIn = (it, max) => { const i = document.createElement('input'); i.type = 'text'; i.maxLength = max; i.value = it.n; i.autocomplete = 'off';
    i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); });
    i.onchange = () => { const t = i.value.trim().slice(0, max); if (isBad(t)) toast('That text is not allowed'); if (!t || isBad(t)) { i.value = it.n; return; } if (t === it.n) return; const before = clone(it); it.n = t; record({ t: 'mod', it, before }); pushUpd(it); save(); draw(); };
    return i; };
  const wl = $('wpList'); wl.textContent = '';
  paintPoints(wl, wps);
  const tl = $('tmList'); tl.textContent = '';
  tms.forEach(t => {
    const r = document.createElement('div'); r.className = 'srowi'; r.dataset.tid = t.id;
    const tt = document.createElement('span'); tt.className = 'tt'; tt.dataset.tt = t.id;
    r.append(nameIn(t, 24), tt, mkb(t.end ? '❚❚' : '▶', '', () => (t.end ? tPause(t) : tStart(t)), t.end ? 'Pause' : 'Start'), mkb('↺', 'alt', () => tReset(t), 'Reset'), mkb('✕', 'alt', () => tDel(t), 'Delete'));
    tl.appendChild(r);
  });
  const ll = $('lyList'); ll.textContent = '';
  LAYERS.forEach(([k, label]) => {
    const b = document.createElement('button'); b.className = 'lyrow' + (layerOn(k) ? ' on' : '');
    const t = document.createElement('span'); t.textContent = label;
    b.append(t, document.createElement('i')); b.onclick = () => toggleLayer(k); ll.appendChild(b);
  });
  sqLayers(ll);
  const ml = $('mpList'); ml.textContent = '';
  const mrow = (label, btns) => { const r = document.createElement('div'); r.className = 'srowi'; const n = document.createElement('span'); n.className = 'pn'; n.textContent = label; r.appendChild(n); btns.forEach(b => r.appendChild(b)); ml.appendChild(r); };
  if (img) {
    mrow(room ? 'Main map' : (name && name !== 'OPSROGER-TAK' ? name : 'Main map'), [
      mkb('Go', '', () => fitRect([0, 0, img.width, img.height])),
      mkb('Replace', 'alt', e => { if (hostOnly()) return toast('Only the host can change maps'); const b = e.currentTarget; if (!room || !roomHasMap || b.dataset.arm) { delete b.dataset.arm; $('file').click(); return; } b.dataset.arm = 1; b.textContent = 'Clears room?'; setTimeout(() => { delete b.dataset.arm; b.textContent = 'Replace'; }, 3000); })]);
    items.filter(i => i.k === 'map').forEach(m => mrow(m.n, [mkb('Go', '', () => fitRect(bbox(m))), mkb('✕', 'alt', () => delMap(m), 'Delete map')]));
    const info = document.createElement('div'); info.className = 'pe'; info.textContent = mapCount() + '/' + MAP_MAX + ' maps · ' + imgCount() + '/' + IMG_MAX + ' images'; ml.appendChild(info);
  }
  if (img) ml.appendChild(mkb('Add map', '', () => { if (hostOnly()) return toast('Only the host can change maps'); if (img && mapCount() >= MAP_MAX) return toast('Map limit reached (' + MAP_MAX + ')'); (img ? $('mapFile') : $('file')).click(); }));
  const pl = $('ppList'); pl.textContent = '';
  if (room && isHost && SQ.missing) { const m = document.createElement('div'); m.className = 'pe'; m.textContent = 'To use squads, run 002-squadre.sql in Supabase'; pl.appendChild(m); }
  const prow = (name, tag, off) => {
    const r = document.createElement('div'); r.className = 'srowi' + (off ? ' off' : '');
    const av = document.createElement('div'); av.className = 'pav'; av.style.background = 'hsl(' + hue(name) + ',55%,42%)'; av.textContent = name.slice(0, 1).toUpperCase();
    const n = document.createElement('span'); n.className = 'pn'; n.textContent = name;
    r.append(av, n);
    if (tag) { const t = document.createElement('span'); t.className = 'pr'; t.textContent = tag; r.appendChild(t); }
    pl.appendChild(r); return r;
  };
  const followBtn = pp => mkb(followId === pp.id ? 'Stop' : 'Follow', followId === pp.id ? 'alt' : '', () => { if (followId === pp.id) stopFollow(); else startFollow(pp.id); paintSide(true); });
  if (room && SQ.on) paintSquads(pl);
  else if (room && isHost && hostPeople) {
    const online = new Map(peers.filter(p => p.mid && !p.me).map(p => [p.mid, p]));
    const known = new Set((hostPeople.members || []).map(m => m.id));
    (hostPeople.members || []).slice().sort((a, b) => (b.me - a.me) || (online.has(b.id) - online.has(a.id)) || a.name.localeCompare(b.name)).forEach(m => {
      const pp = online.get(m.id), off = !m.me && !pp;
      const tag = m.me ? 'Host' : [m.editor ? 'Editor' : '', pp && pp.lead ? 'Leading' : '', off ? 'Offline' : ''].filter(Boolean).join(', ');
      const r = prow(m.name + (m.me ? ' (you)' : ''), tag, off);
      if (m.me) return;
      if (pp && pp.lead) r.appendChild(followBtn(pp));
      r.appendChild(mkb(m.editor ? 'Remove editor' : 'Make editor', 'alt', () => memberAct(m.id, m.editor ? 'viewer' : 'editor')));
      const armed = kickArm.id === m.id && Date.now() - kickArm.t < 3000;
      r.appendChild(mkb(armed ? 'Confirm' : 'Kick', armed ? 'warn' : 'alt', () => {
        if (kickArm.id === m.id && Date.now() - kickArm.t < 3000) { kickArm = { id: '', t: 0 }; memberAct(m.id, 'kick'); return; }
        kickArm = { id: m.id, t: Date.now() }; paintSide(true); setTimeout(() => paintSide(true), 3100);
      }));
    });
    peers.filter(p => !p.me && (!p.mid || !known.has(p.mid))).forEach(pp => prow(pp.name, 'Old version', false));
    if ((hostPeople.bans || []).length) {
      const h = document.createElement('div'); h.className = 'pe'; h.textContent = 'Kicked'; pl.appendChild(h);
      hostPeople.bans.forEach(b => prow(b.name, '', true).appendChild(mkb('Unban', 'alt', () => memberAct(b.id, 'unban'))));
    }
  } else {
    if (!peers.length) { const e = document.createElement('div'); e.className = 'pe'; e.textContent = room ? 'Only you' : 'Not in a room'; pl.appendChild(e); }
    peers.slice().sort((a, b) => (b.me - a.me) || a.name.localeCompare(b.name)).forEach(pp => {
      const tag = [pp.role === 'host' ? 'Host' : pp.role === 'editor' ? 'Editor' : '', pp.lead ? 'Leading' : ''].filter(Boolean).join(', ');
      const r = prow(pp.name + (pp.me ? ' (you)' : ''), tag, false);
      if (pp.lead && !pp.me) r.appendChild(followBtn(pp));
    });
  }
  tickTimes();
}
let chipSig = '';
function paintChips(force) {
  const act = timerList().filter(t => t.end > 0);
  const sig = act.map(t => t.id + ':' + t.end).join(',');
  if (!force && sig === chipSig) return;
  chipSig = sig;
  const box = $('tchips'); box.textContent = '';
  act.slice(0, 3).forEach(t => {
    const e = document.createElement('div'); e.className = 'tchip'; e.dataset.cid = t.id; e.onclick = () => openSide('tm');
    box.appendChild(e);
  });
  if (act.length > 3) { const e = document.createElement('div'); e.className = 'tchip'; e.textContent = '+' + (act.length - 3); e.onclick = () => openSide('tm'); box.appendChild(e); }
  tickTimes();
}
const alarmed = new Set(); let actx = null;
function beep() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)(); if (actx.state === 'suspended') actx.resume();
    [0, 0.35, 0.7].forEach(dt => { const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
      const t0 = actx.currentTime + dt; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25); o.start(t0); o.stop(t0 + 0.3); });
  } catch (e) {}
}
function tickTimes() {
  const now = Date.now();
  timerList().forEach(t => {
    const done = t.end > 0 && t.end <= now;
    if (done && !alarmed.has(t.id + '|' + t.end)) { alarmed.add(t.id + '|' + t.end); if (now - t.end < 15000) beep(); }
    const txt = done ? 'DONE' : fmtT(tLeft(t));
    document.querySelectorAll('[data-tt="' + t.id + '"]').forEach(e => { e.textContent = txt; e.parentNode.classList.toggle('done', done); });
    document.querySelectorAll('[data-cid="' + t.id + '"]').forEach(e => { e.textContent = (t.n + ' ' + txt); e.classList.toggle('done', done); });
  });
}
setInterval(() => { if (timerList().length) tickTimes(); }, 500);
sideReady = true;
