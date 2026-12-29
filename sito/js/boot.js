/* Ingresso in stanza e avvio. */
function roomKey(raw) { const iv = parseInvite(raw); if (iv.code) raw = iv.code; return String(raw || '').trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 24).replace(/-$/, ''); }
function joinLabel() {
  clearTimeout(joinTimer); const my = ++joinChk;
  if (room) return;
  $('joinBtn').textContent = 'Join';
  const code = roomKey($('roomIn').value);
  if (!SUPABASE_URL || !teamKey || !code || isBad(code)) return;
  joinTimer = setTimeout(async () => {
    try {
      await libReady;
      if (!createClient || my !== joinChk || room) return;
      const r = await db().from('rooms').select('code').eq('code', code).maybeSingle();
      if (my !== joinChk || room || r.error) return;
      $('joinBtn').textContent = r.data ? 'Join' : 'Create';
    } catch (e) {}
  }, 350);
}
function setJoinedUI(on) {
  $('joinBtn').textContent = on ? 'Leave' : 'Join';
  $('joinBtn').classList.toggle('leave', on);
  $('roomIn').readOnly = on;
  $('nameIn').readOnly = on;
  paintRecent();
  if (!on) joinLabel();
}
let hbTimer = null;
const recentRooms = () => {
  try {
    const a = JSON.parse(localStorage.getItem('atak-recent') || '[]');
    return Array.isArray(a) ? a.filter(x => x && typeof x.code === 'string' && /^[a-z0-9-]{1,24}$/.test(x.code) && Date.now() - x.t < 6048e5).slice(0, 8) : [];
  } catch (e) { return []; }
};
function rememberRoom(code) {
  try { const a = recentRooms().filter(x => x.code !== code); a.unshift({ code, t: Date.now() }); localStorage.setItem('atak-recent', JSON.stringify(a.slice(0, 8))); } catch (e) {}
}
function forgetRoom(code) {
  try { localStorage.setItem('atak-recent', JSON.stringify(recentRooms().filter(x => x.code !== code))); } catch (e) {}
}
function paintRecent() {
  const box = $('recent'), list = room ? [] : recentRooms();
  box.textContent = ''; box.classList.toggle('on', list.length > 0);
  list.forEach(x => {
    const w = document.createElement('div'); w.className = 'rc';
    const b = document.createElement('button'); b.textContent = x.code.replace(/-/g, ' '); b.onclick = () => joinRoom(x.code, $('nameIn').value.trim());
    const d = document.createElement('button'); d.className = 'rx'; d.textContent = '✕'; d.title = 'Remove'; d.onclick = () => { forgetRoom(x.code); paintRecent(); };
    w.append(b, d); box.appendChild(w);
  });
}
function txDialog(title, text, readOnly, actionLabel, onAction) {
  const old = $('txm'); if (old) old.remove();
  const m = document.createElement('div'); m.id = 'txm';
  const p = document.createElement('div'); p.className = 'lv-panel';
  const h = document.createElement('h2'); h.textContent = title;
  const ta = document.createElement('textarea'); ta.value = text; ta.readOnly = readOnly; ta.spellcheck = false; ta.autocomplete = 'off';
  if (!readOnly) ta.placeholder = 'Paste here';
  const row = document.createElement('div'); row.className = 'lv-btns';
  const close = document.createElement('button'); close.className = 'alt'; close.textContent = 'Close'; close.onclick = () => m.remove();
  const go = document.createElement('button'); go.textContent = actionLabel;
  go.onclick = () => { if (onAction(ta.value, ta)) m.remove(); };
  row.append(close, go); p.append(h, ta, row); m.appendChild(p);
  m.addEventListener('pointerdown', e => { if (e.target === m) m.remove(); });
  m.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') m.remove(); });
  document.body.appendChild(m);
  if (readOnly) ta.select(); else ta.focus();
}
function exportMarks() {
  const list = items.filter(i => i.type !== 'timer');
  if (!list.length) { toast('Nothing to export'); return; }
  const text = JSON.stringify({ app: 'rotak', version: 1, items: list });
  txDialog('Export marks', text, true, 'Copy', (t, ta) => {
    const done = () => toast('Copied');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => { ta.select(); document.execCommand('copy') ? done() : toast('Select and copy the text'); });
    else { ta.select(); document.execCommand('copy') ? done() : toast('Select and copy the text'); }
    return false;
  });
}
function importDialog() {
  if (lockedOut()) return;
  txDialog('Import marks', '', false, 'Import', t => importMarks(t));
}
function importMarks(text) {
  if (lockedOut()) return false;
  text = String(text || '').trim();
  if (!text) { toast('Paste the text first'); return false; }
  if (text.length > 5e6) { toast('Text is too large'); return false; }
  let d; try { d = JSON.parse(text); } catch (e) { toast('Not OPSROGER-TAK text'); return false; }
  if (!d || d.app !== 'rotak' || !Array.isArray(d.items)) { toast('Not OPSROGER-TAK text'); return false; }
  const list = [];
  for (const raw of d.items.slice(0, 1500)) { if (raw && raw.type === 'timer') continue; const it = cleanItem(raw, uuid()); if (it) list.push(it); }
  if (!list.length) { toast('Nothing to import'); return false; }
  items.push(...list); record({ t: 'import', list }); pushAdd(list); save(); draw();
  toast('Imported ' + list.length + ' marks');
  return true;
}
function touchRoom() { if (room) db().from('rooms').update({ last_active: new Date().toISOString() }).eq('code', room).then(() => {}, () => {}); }
function teardown() {
  clearInterval(hbTimer); hbTimer = null;
  if (channel) { try { db().removeChannel(channel); } catch (e) {} channel = null; }
}

async function openChannel(code) {
  const old = channel; channel = null;
  if (old) { try { await db().removeChannel(old); } catch (e) {} if (room !== code || channel) return; }
  const ch = channel = db().channel('atak:' + code, { config: { presence: { key: clientId } } });
  ch
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'marks', filter: 'room=eq.' + code }, p => onInsert(p.new))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'marks', filter: 'room=eq.' + code }, p => onUpdate(p.new))
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'marks' }, p => onDelete(p.old))
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: 'code=eq.' + code }, p => onRoom(p.new))
    .on('broadcast', { event: 'ping' }, m => onPing(m && m.payload))
    .on('broadcast', { event: 'view' }, m => onView(m && m.payload))
    .on('broadcast', { event: 'members' }, () => refreshSoon())
    .on('broadcast', { event: 'squads' }, () => loadSquadsSoon(300 + Math.random() * 1200))
    .on('broadcast', { event: 'gone' }, () => onGone())
    .on('broadcast', { event: 'moved' }, m => onMoved(m && m.payload))
    .on('presence', { event: 'sync' }, () => { if (channel === ch) renderPresence(ch.presenceState()); })
    .subscribe(st => {
      if (room !== code || channel !== ch) return;
      ch.up = st === 'SUBSCRIBED';
      if (ch.up) { trackMe(true); keepAwake(); resync(); return; }
      netLive = false; paintNet();
      // Il client si ricollega da solo; se il canale viene chiuso lo riapriamo noi.
      if (st === 'CLOSED') setTimeout(() => { if (room === code && channel === ch) openChannel(code); }, 3000);
    });
}
async function joinRoom(code, nick) {
  const iv = parseInvite(code);
  if (iv.code) code = iv.code;
  const rawCode = String(code || '');
  code = rawCode.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 24).replace(/-$/, '');
  nick = String(nick || '').slice(0, 16) || 'Player' + Math.floor(100 + Math.random() * 900);
  if (!code) return showErr('Enter a room code');
  if (isBad(rawCode) || isBad(code) || isBad(nick)) return showErr('That name or room code is not allowed');
  if (!SUPABASE_URL) return showErr('Shared rooms are not set up yet');
  await libReady;
  if (!createClient) return showErr('Could not load sync library');
  if (!/^https:\/\//.test(SUPABASE_URL) || !SUPABASE_KEY) return showErr('Server not set');
  if (!teamKey) return showErr('Enter the team code');
  const tc = await db().rpc('team_ok');
  if (tc.error) return showErr(/team_ok|schema cache|PGRST202/i.test((tc.error.message || '') + (tc.error.code || '')) ? 'The database is not ready: run supabase.sql' : /api key|jwt/i.test(tc.error.message || '') ? 'The Supabase key is not valid' : 'Could not reach the server');
  if (tc.data !== true) return showErr('Wrong team code');
  teardown();
  myNick = nick; pings = [];
  room = code; curPath = null; roomHasMap = false; hostHash = null; roomLocked = false; isHost = false; myKey = ''; myHash = ''; isEditor = false; myMid = ''; hostPeople = null; peers = []; roomUI(); setCredit(null); loadGridLocal();
  items = []; resetSync(); resetSquads(); resetPlans(); here = null; img = null; v = { x: 0, y: 0, s: 1, r: 0 };
  $('roomIn').value = code.replace(/-/g, ' '); $('nameIn').value = nick;
  setJoinedUI(true); showErr(''); setTitle(); draw();
  try { localStorage.setItem('atak-room', JSON.stringify({ code, name: nick })); localStorage.setItem('atak-name', nick); } catch (e) {}
  rememberRoom(code);
  if (!IS_ELECTRON && /^\/play/.test(location.pathname)) { try { history.replaceState(null, '', '/play?room=' + encodeURIComponent(code)); } catch (e) {} }
  try {
    try { myKey = hostKeyOf(code) || rndKey(); myHash = await sha256hex(myKey); } catch (e) { myKey = ''; myHash = ''; }
    let up = await db().from('rooms').upsert(myHash ? { code, host_hash: myHash } : { code }, { onConflict: 'code', ignoreDuplicates: true });
    if (up.error && /host_hash/i.test(up.error.message || '')) up = await db().from('rooms').upsert({ code }, { onConflict: 'code', ignoreDuplicates: true });
    if (up.error) throw up.error;
    if (room !== code) return;
    const j = await db().rpc('room_join', { r: code, n: nick });
    if (room !== code) return;
    if (j.error) throw j.error;
    myMid = (j.data && j.data.id) || ''; isEditor = !!(j.data && j.data.editor);
    touchRoom(); hbTimer = setInterval(() => { touchRoom(); refreshMe(); }, 300000);
    openChannel(code);
  } catch (e) { fail(e); }
}

function leaveRoom() {
  if (outbox.size) toast('Unsent changes are kept: they leave when you rejoin');
  teardown();
  resetSquads(); resetPlans(); here = null; planMenu.classList.remove('open');
  releaseAwake();
  pings = [];
  room = null; curPath = null; roomHasMap = false; hostHash = null; roomLocked = false; isHost = false; myKey = ''; myHash = ''; isEditor = false; myMid = ''; hostPeople = null; peers = []; roomUI();
  try { localStorage.removeItem('atak-room'); } catch (e) {}
  if (!IS_ELECTRON && /^\/play/.test(location.pathname)) { try { history.replaceState(null, '', '/play'); } catch (e) {} }
  setJoinedUI(false); showErr(''); renderPresence(null);
  items = []; resetSync(); img = null; name = 'OPSROGER-TAK'; v = { x: 0, y: 0, s: 1, r: 0 };
  load(); setTitle(); draw();
  squadStart();
}

$('roomIn').addEventListener('input', joinLabel);
$('joinBtn').onclick = () => room ? leaveRoom() : joinRoom($('roomIn').value, $('nameIn').value.trim());
['roomIn', 'nameIn'].forEach(id => $(id).addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter' && !room) $('joinBtn').click();
}));

function tick() {
  const d = new Date();
  $('clock').textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}
setInterval(tick, 10000); tick();

if (IS_ELECTRON) window.rotak.onLocked(l => $('case').classList.toggle('locked', l));

function stopDrag() { if (dragging) { dragging = false; window.rotak.send('drag-end'); } }
$('case').addEventListener('mousedown', e => {
  if (!IS_ELECTRON || pinned || e.button !== 0 || e.target.closest('#stage')) return;
  dragging = true;
  window.rotak.send('drag-start');
});
addEventListener('mouseup', stopDrag);
addEventListener('blur', stopDrag);

if (IS_ELECTRON) $('frame').src = charcoal ? 'frame-charcoal.png' : 'frame.png';
if (IS_ELECTRON) new ResizeObserver(() => document.documentElement.style.setProperty('--tb', $('toolbar').offsetHeight + 'px')).observe($('toolbar'));
new ResizeObserver(resize).observe(c);
window.addEventListener('resize', resize);
setInterval(paintNet, 1000);
paintColor(); paintSize(); setTool('pan');
load();
resize();
paintRecent();
try {
  $('nameIn').value = localStorage.getItem('atak-name') || ('Player' + Math.floor(100 + Math.random() * 900));
  const r = JSON.parse(localStorage.getItem('atak-room') || 'null');
  const q = !IS_ELECTRON && new URLSearchParams(location.search).get('room');
  if (q) joinRoom(q, $('nameIn').value);
  else if (r && r.code) joinRoom(r.code, $('nameIn').value);
} catch (e) {}
try { if (!document.documentElement.classList.contains('land') && !localStorage.getItem('atak-tour')) setTimeout(() => tourShow(0), 1200); } catch (e) {}
