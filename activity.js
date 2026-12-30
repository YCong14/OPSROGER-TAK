/* Chi ha fatto cosa: registro della stanza, autore nella scheda, ripristino dei segni cancellati, copia in una stanza nuova. */
const LOG = { list: [], room: '', at: 0, busy: false, missing: false, err: false };
const KIND = { pen: 'Drawing', shape: 'Shape', conn: 'Connector', note: 'Note', frame: 'Frame', fire: 'Fire arc', img: 'Image', text: 'Text', num: 'Number', timer: 'Timer', wp: 'Point', sym: 'Symbol' };
const agoS = s => s < 60 ? 'now' : s < 3600 ? Math.floor(s / 60) + ' min' : s < 86400 ? Math.floor(s / 3600) + ' h' : Math.floor(s / 86400) + ' d';
const noSql = r => /log_list|log_old|mark_who|room_copy|schema cache|PGRST202/i.test((r.error.message || '') + (r.error.code || ''));
const logOpen = () => sideTab === 'lg' && sideEl.classList.contains('open');
async function loadLog() {
  if (!room || LOG.busy) return; LOG.busy = true; const code = room, r = await run(db().rpc('log_list', { r: code })); LOG.busy = false;
  if (room !== code) return; LOG.at = Date.now(); LOG.room = code;
  LOG.missing = !!r.error && noSql(r); LOG.err = !!r.error && !LOG.missing; if (!r.error) LOG.list = (Array.isArray(r.data) ? r.data : []).map(x => Object.assign(x, { t: Date.now() - x.ago * 1000 })); paintLog();
}
let logT = 0; const logSoon = () => { if (room && logOpen() && !logT) logT = setTimeout(() => { logT = 0; if (logOpen()) loadLog(); }, 2500 + Math.random() * 1500); };
[['onInsert', f => { onInsert = f; }, onInsert], ['onUpdate', f => { onUpdate = f; }, onUpdate], ['onDelete', f => { onDelete = f; }, onDelete]].forEach(([, set, was]) => set(row => { was(row); logSoon(); }));

// Azioni di fila della stessa persona stanno in una riga sola.
function logGroups() {
  const out = []; LOG.list.forEach(x => { const g = out[out.length - 1]; if (g && g.who === x.who && g.act === x.act && g.last - x.t < 90000) { g.l.push(x); g.last = x.t; } else out.push({ who: x.who, name: x.name, squad: x.squad, act: x.act, l: [x], t: x.t, last: x.t }); }); return out;
}
function whatParts(w) { // pezzi separati, cosi' le parole si traducono e i nomi no
  if (w.k === 'map') return [['', 'Side map']];
  if (w.type === 'sym') { const s = window.symName ? symName(w.sidc || '') : null; return s ? [['', s[0]], ['aff', s[1]]] : [['', 'Symbol']]; }
  if (w.type === 'wp' || w.type === 'timer') return [['', KIND[w.type]], ['pn', w.n || '']];
  if (w.type === 'num') return [['', 'Number'], ['pn', String(w.n || '')]];
  if (w.type === 'text' || w.type === 'note') return [['', KIND[w.type]], ['pn', w.text ? '“' + w.text + '”' : '']];
  return [['', KIND[w.type] || 'Drawing']];
}
const ACT = { add: 'added', upd: 'changed', del: 'deleted' };
function paintLog() {
  const b = $('lgList'); if (!b || !logOpen()) return; const top = sideEl.scrollTop; b.textContent = '';
  const say = t => b.appendChild(elx('div', 'pe', t));
  if (!room) return say('Join a room to see who did what'); if (LOG.missing) return say('To see who did what, run 004-attivita.sql in Supabase');
  if (LOG.room !== room) return say('Loading…'); if (LOG.err) say('Could not reach the server'); if (!LOG.list.length) return say('Nothing yet. From now on every change shows up here');
  const live = new Set(items.map(i => i.id));
  logGroups().slice(0, 120).forEach(g => {
    const q = sqOf(g.squad), r = elx('div', 'lgrow ' + g.act), d = elx('i', 'dot'); d.style.background = q ? q.color : '#777'; const m = elx('button', 'lgt'); m.type = 'button'; const l1 = elx('span', 'lg1'); l1.append(elx('span', 'pn', isBad(g.name) ? 'Player' : g.name), elx('span', 'lga', ACT[g.act]));
    const l2 = elx('span', 'lg2'); if (g.l.length === 1) whatParts(g.l[0].what || {}).forEach(([c1, t]) => { if (t) l2.appendChild(elx('span', c1, isBad(t) ? '…' : t)); }); else l2.appendChild(elx('span', '', g.l.length + ' marks')); m.append(l1, l2);
    const it = g.act !== 'del' && g.l.map(x => items.find(i => i.id === x.mark)).find(Boolean); if (it) { m.title = 'Show on the map'; m.onclick = () => logGo(it); } else m.disabled = true;
    r.append(d, m, elx('span', 'lgw', agoS((Date.now() - g.t) / 1000)));
    const back = g.act === 'del' ? g.l.filter(x => x.back && !live.has(x.mark)) : [];
    if (back.length && !ro()) { const u = elx('button', 'sb alt', 'Restore'); u.type = 'button'; u.onclick = () => { u.disabled = true; logBack(back); }; r.appendChild(u); }
    b.appendChild(r);
  });
  sideEl.scrollTop = top;
}
function logGo(it) {
  if (it.type === 'timer') return openSide('tm'); if (planOff(it)) viewPlan(planOf(it)); closeSide(); if (T3.on) close3();
  const p = num(it.x) && num(it.y) ? [it.x, it.y] : it.a && it.b ? [(it.a[0] + it.b[0]) / 2, (it.a[1] + it.b[1]) / 2] : it.pts && it.pts.length ? it.pts[it.pts.length >> 1] : null; if (!p) return;
  centerOn(p, true); setTool('pan'); if (hasCard(it)) { if (mayEdit(it)) sel = it; else { sel = null; peekAt(it); } } draw();
}
async function logBack(l) {
  const code = room, r = await run(db().rpc('log_old', { r: code, l: l.map(x => x.id) })); if (room !== code) return; if (r.error) { toast('Could not reach the server'); return paintLog(); }
  const seen = new Set(items.map(i => i.id)), all = (r.data || []).filter(x => x && !seen.has(x.id) && seen.add(x.id)).map(x => cleanItem(x.data, x.id)).filter(Boolean), ok = all.filter(mayEdit);
  if (!ok.length) { toast(all.length ? 'Those marks belong to another squad' : 'Nothing to restore'); return paintLog(); }
  items.push(...ok); record({ t: 'import', list: ok, keep: true }); pushAdd(ok); if (planOff(ok[0])) viewPlan(planOf(ok[0])); save(); draw(); paintLog(); toast(ok.length + ' marks restored'); logSoon();
}
const _sideLog = paintSide; paintSide = force => { _sideLog(force); if (logOpen()) { if (LOG.room !== room || Date.now() - LOG.at > 15000) loadLog(); paintLog(); } };
{ const was = tbox; tbox = $('b-nl').parentNode; LABEL.log = 'Activity'; const b = mk('log', svg('M12 7v5l3 2M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4'), 'Who did what', () => openSide('lg')); tbox = was; $('b-nl').after(b); }

/* autore nella scheda del segno */
const whoC = new Map(); let whoN = 0;
const _cardWho = paintCard; paintCard = () => {
  const before = cardSig; _cardWho(); const id = card.dataset.id; if (cardSig === before || !id || !room || LOG.missing) return;
  const w = elx('div', 'cdw'); card.appendChild(w); const n = ++whoN, show = d => { w.textContent = ''; if (!d) return; [['Placed by', d.by, d.byAgo], ['Changed by', d.ed, d.edAgo]].forEach(([t, nm, s]) => { if (!nm) return; const l = elx('div'); l.append(elx('span', '', t), elx('span', 'pn', isBad(nm) ? 'Player' : nm), elx('span', 'lgw', agoS(s))); w.appendChild(l); }); };
  const c0 = whoC.get(id); if (c0) show(c0.d); if (c0 && Date.now() - c0.t < 4000) return;
  setTimeout(async () => { if (n !== whoN || !room) return; const code = room, r = await run(db().rpc('mark_who', { r: code, m: id })); if (room !== code) return; if (r.error) { if (noSql(r)) LOG.missing = true; return; } if (whoC.size > 300) whoC.clear(); whoC.set(id, { t: Date.now(), d: r.data }); if (card.dataset.id === id && w.isConnected) show(r.data); }, 250);
};

/* copia in una stanza nuova: chi copia e' host, gli altri ricevono l'invito a spostarsi */
const cpBox = elx('div'); cpBox.id = 'cpbox'; $('joinErr').after(cpBox);
function paintCopy(open) {
  cpBox.textContent = ''; if (!room) return;
  if (!open) { const b = elx('button', 'mbtn', 'Copy to a new room'); b.type = 'button'; b.title = 'Same map, plans and marks. You become the host'; b.onclick = () => paintCopy(true); cpBox.appendChild(b); return; }
  const m = /^(.*?)-(\d{1,3})$/.exec(room), i = elx('input'), go = elx('button', 'mbtn', 'Create'); i.type = 'text'; i.maxLength = 24; i.value = (m ? m[1] : room).slice(0, 20) + '-' + (m ? +m[2] + 1 : 2); i.setAttribute('aria-label', 'New room name'); go.type = 'button';
  i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go.click(); if (e.key === 'Escape') paintCopy(); }); go.onclick = async () => { go.disabled = true; if (!await copyRoom(i.value)) go.disabled = false; };
  cpBox.append(elx('div', 'pe', 'Same map, plans and marks. You become the host, the others get a button to follow you'), i, go); i.focus(); i.select();
}
async function copyRoom(name) {
  const dest = String(name).trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/-+/g, '-').replace(/^-|-$/g, ''), old = room, nick = myNick;
  if (!dest) { toast('Enter a room code'); return false; } if (dest === old) { toast('That room already exists'); return false; }
  if (outbox.size) { flushOutbox(); toast('Some changes are still leaving. Try again in a moment'); return false; }
  const key = rndKey(), hash = await sha256hex(key), r = await run(db().rpc('room_copy', { r: old, dest, host: hash }));
  if (r.error) { toast(noSql(r) ? 'To copy a room, run 004-attivita.sql in Supabase' : transient(r) ? 'Could not reach the server' : r.error.message); return false; }
  try { localStorage.setItem('atak-host-' + dest, key); const k = localStorage.getItem('squad-altkey:' + old); if (k) localStorage.setItem('squad-altkey:' + dest, k); } catch (e) {}
  if (room !== old) return true;
  try { await Promise.race([channel.send({ type: 'broadcast', event: 'moved', payload: { code: dest, name: nick } }), new Promise(f => setTimeout(f, 1500))]); } catch (e) {}
  $('menu').classList.remove('open'); await joinRoom(dest, nick); toast('New room ready: you are the host'); return true;
}
const mvBar = elx('div'); mvBar.id = 'mvbar'; mvBar.setAttribute('role', 'status'); $('stage').appendChild(mvBar); mvBar.addEventListener('pointerdown', e => e.stopPropagation());
function onMoved(p) {
  if (!room || !p || typeof p.code !== 'string' || !/^[a-z0-9-]{1,24}$/.test(p.code) || p.code === room || isBad(p.code)) return;
  const nm = typeof p.name === 'string' && !isBad(p.name) ? p.name.slice(0, 16) : 'Player', go = elx('button', '', 'Go there'), no = elx('button', 'alt', '✕'); go.type = no.type = 'button'; no.title = 'Close';
  go.onclick = () => { mvBar.classList.remove('open'); if (outbox.size) toast('Unsent changes are kept: they leave when you rejoin'); joinRoom(p.code, myNick); }; no.onclick = () => mvBar.classList.remove('open');
  mvBar.textContent = ''; mvBar.append(elx('span', 'pn', nm), elx('span', '', 'opened the room'), elx('span', 'pn', p.code.replace(/-/g, ' ')), go, no); mvBar.classList.add('open');
}
const _joinedLog = setJoinedUI; setJoinedUI = on => { _joinedLog(on); LOG.list = []; LOG.room = ''; LOG.at = 0; LOG.missing = false; whoC.clear(); mvBar.classList.remove('open'); paintCopy(); };
