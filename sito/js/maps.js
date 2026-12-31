/* Mappa, salvataggio locale, crediti e link. */
function clearAll() {
  if (hostOnly()) return toast('Only the host can clear the room');
  commitText();
  // Con piu' piani si svuota solo quello che si vede; mappe affiancate e timer restano.
  const gone = items.filter(i => i.type !== 'alt' && (PL.list.length < 2 || (!planOff(i) && i.k !== 'map' && !meta(i))));
  if (!gone.length) return;
  record({ t: 'clear', list: gone });
  const ids = gone.map(i => i.id), set = new Set(gone);
  items = items.filter(i => !set.has(i));
  pushDel(ids);
  save(); draw();
}
addEventListener('keydown', e => {
  if (!/INPUT|TEXTAREA/.test(e.target.tagName) && (e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) { e.preventDefault(); if (e.key.toLowerCase() === 'y' || e.shiftKey) redo(); else undo(); }
});

function setTitle() { $('title').textContent = room ? room.replace(/-/g, ' ').toUpperCase() + (roomLocked ? ' · LOCKED' : '') : name; }
function setImg(src, opt = {}) {
  return new Promise(res => {
    const i = new Image(), web = /^https?:/.test(src); let giro = 0;
    if (web) i.crossOrigin = 'anonymous'; // la mappa della stanza sta su un altro server: senza permesso il 3D e l'esportazione non possono leggerla
    i.onload = () => {
      if (opt.solo && room) return res(false);
      img = i;
      if (opt.reset) { items = []; clearHist(); resetPlans(); }
      if (opt.fit) fit();
      if (opt.reset && !room) save();
      setTitle();
      draw();
      res(true);
    };
    i.onerror = () => { // copia vecchia in memoria senza permesso: si richiede; se il server non lo da', si vede almeno in 2D
      if (web && giro < 2) { giro++; if (giro === 2) i.removeAttribute('crossorigin'); i.src = src + (giro === 1 ? (src.includes('?') ? '&' : '?') + 'c=1' : ''); } else res(false);
    };
    i.src = src;
  });
}
function seedSyms() {
  if (!img) return;
  const z = symS(), g = z * 1.9, x0 = img.width + g, y0 = g * 0.6;
  const rows = [['10', '121100', 5], ['10', '120500', 2], ['30', '120500', 2], ['01', '110100', 2], ['01', '110200', 2]];
  const list = [];
  rows.forEach(([set, icon, n], r) => ['3', '6'].forEach((si, side) => {
    for (let i = 0; i < n; i++) list.push({ id: uuid(), type: 'sym', sidc: sidc20(si, set, { icon }), std: '2525', o: {}, x: x0 + side * 5.7 * g + i * g, y: y0 + r * g, s: z });
  }));
  list.forEach(it => { items.push(it); record({ t: 'add', it }); });
  pushAdd(list); save(); draw();
}
function loadFile(f) {
  if (!f || !f.type.startsWith('image/')) return;
  const cr = pendCredit; pendCredit = null;
  if (hostOnly()) return toast('Only the host can change the map');
  if (room) { squadMapLoaded(f); uploadMap(f, cr); return; }
  squadStash(); mapKey = String(f.size);
  setCredit(cr, true); setGrid(null, true);
  name = f.name ? f.name.replace(/\.[^.]+$/, '') : 'OPSROGER-TAK';
  const fr = new FileReader();
  fr.onload = () => {
    try { localStorage.removeItem('atak-map'); } catch (_) {}
    squadKeepCurrent(f); squadMapLoaded(f);
    const carry = !img && items.length > 0; // disegnato sul nero: i segni restano
    setImg(fr.result, { reset: !carry, fit: true }).then(ok => { if (ok) { if (carry) save(); const k = mapKey; squadUnstash(carry).then(() => { if (mapKey !== k || room) return; const m = mapPreset(k); if (m && m.grid && !grid) setGrid(m.grid, true); altRestore(k); }); } });
  };
  fr.readAsDataURL(f);
}
$('file').onchange = e => { loadFile(e.target.files[0]); e.target.value = ''; };
document.addEventListener('paste', e => {
  for (const it of e.clipboardData.items) if (it.type.startsWith('image/')) loadFile(it.getAsFile());
});
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); loadFile(e.dataTransfer.files[0]); });

let mapKey = ''; // riconosce la mappa aperta, per ritrovarne i segni
function save() {
  if (room) return;
  try { localStorage.setItem('atak', JSON.stringify({ items, v, name, map: mapKey, pl: { list: PL.list, cur: PL.cur } })); } catch (e) {}
}
function load() {
  try {
    const d = JSON.parse(localStorage.getItem('atak') || 'null');
    const m = localStorage.getItem('atak-map');
    if (d) { items = d.items || []; v = d.v || v; v.r = v.r || 0; name = d.name && d.name !== 'ROGER-TAK' ? d.name : name; mapKey = typeof d.map === 'string' ? d.map : ''; if (d.pl) setPlans(d.pl.list, d.pl.cur, d.pl.cur); items.forEach(i => { i.id = i.id || uuid(); }); }
    if (m && items.length) setImg(m, { solo: true });
    setCredit(localStorage.getItem('atak-credit'));
    loadGridLocal();
  } catch (e) {}
}

let credit = null, pendCredit = null;
const okUrl = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch (e) { return ''; } };
function cleanCredit(c) {
  if (!c) return null;
  if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { return null; } }
  if (!c || typeof c.t !== 'string' || !c.t.trim()) return null;
  return { t: c.t.trim().slice(0, 160), u: okUrl(c.u || '').slice(0, 300) };
}
function paintCredit() {
  const e = $('credit');
  e.style.display = credit ? 'block' : 'none';
  e.textContent = credit ? '© ' + credit.t : '';
  e.title = credit && credit.u ? credit.u : '';
  if ($('srcCredit') && document.activeElement !== $('srcCredit')) { $('srcCredit').value = credit ? credit.t : ''; $('srcLink').value = credit ? credit.u : ''; }
}
function setCredit(c, persist) {
  credit = cleanCredit(c); paintCredit();
if (document.fonts) Promise.all([500, 600, 700].map(w => document.fonts.load(w + ' 16px "IBM Plex Sans"'))).then(() => { try { draw(); } catch (e) {} }).catch(() => {});
  if (persist && !room) { try { credit ? localStorage.setItem('atak-credit', JSON.stringify(credit)) : localStorage.removeItem('atak-credit'); } catch (e) {} }
}
const leaveEl = document.createElement('div');
leaveEl.id = 'leave'; leaveEl.hidden = true;
leaveEl.innerHTML = '<div class="lv-panel" role="dialog" aria-modal="true" aria-labelledby="lvT"><h2 id="lvT">Leaving OPSROGER-TAK</h2><p id="lvP">You are about to open a link outside the site:</p><div id="lvUrl"></div><p id="lvGh" hidden>RO-TAK is open source. You can read the code and download it from <a href="https://github.com/rice-evans/RO-TAK/releases">its GitHub</a> instead.</p><div class="lv-btns"><button type="button" id="lvNo">Stay here</button><button type="button" id="lvGo">Open link</button></div></div>';
document.body.appendChild(leaveEl);
let leaveTo = '', leaveDl = '';
function closeLeave() { leaveEl.hidden = true; leaveTo = ''; leaveDl = ''; }
function showLeave(title, text, origin, rest, go, gh) {
  document.getElementById('lvT').textContent = title;
  document.getElementById('lvP').textContent = text;
  document.getElementById('lvGo').textContent = go;
  document.getElementById('lvGh').hidden = !gh;
  const box = document.getElementById('lvUrl'); box.textContent = '';
  const host = document.createElement('b'); host.textContent = origin;
  box.append(host, document.createTextNode(rest));
  leaveEl.hidden = false; document.getElementById('lvNo').focus();
}
function askLeave(u) {
  let x; try { x = new URL(u); } catch (e) { return; }
  if (!/^https?:$/.test(x.protocol)) return;
  leaveDl = ''; leaveTo = x.href;
  showLeave('Leaving OPSROGER-TAK', 'You are about to open a link outside the site:', x.origin, x.href.slice(x.origin.length), 'Open link', false);
}
function askDownload(u) {
  leaveTo = ''; leaveDl = u;
  showLeave('Downloading RO-TAK', 'You are about to download a file:', 'https://github.com', '/rice-evans/RO-TAK/releases/latest', 'Download', true);
}
document.getElementById('lvNo').onclick = closeLeave;
document.getElementById('lvGo').onclick = () => { const d = leaveDl, u = leaveTo; closeLeave(); if (d) { location.href = d; return; } if (!u) return; if (IS_ELECTRON) window.rotak.openExternal(u); else window.open(u, '_blank', 'noopener,noreferrer'); };
leaveEl.addEventListener('pointerdown', e => { e.stopPropagation(); if (e.target === leaveEl) closeLeave(); });
document.addEventListener('keydown', e => { if (!leaveEl.hidden && e.key === 'Escape') { e.stopPropagation(); closeLeave(); } }, true);
function interceptLink(e) {
  const a = e.target && e.target.closest && e.target.closest('a[href]');
  if (!a) return;
  let u; try { u = new URL(a.href, location.href); } catch (err) { return; }
  if (!/^https?:$/.test(u.protocol) || u.origin === location.origin) return;
  e.preventDefault(); e.stopPropagation(); askLeave(u.href);
}
document.addEventListener('click', interceptLink, true);
document.addEventListener('auxclick', interceptLink, true);
function openLink(u) { if (u) askLeave(u); }
$('credit').addEventListener('pointerdown', e => e.stopPropagation());
$('credit').onclick = () => credit && openLink(credit.u);

paintCredit();

let grid = null, calib = null, gotoPt = null;
const pt2 = a => Array.isArray(a) && a.length === 2 && a.every(n => typeof n === 'number' && isFinite(n));
