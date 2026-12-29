/* Operazione: titolo, briefing, obiettivi, stato. Una stanza con un titolo e' un'operazione; l'archivio e' l'elenco di quelle con un titolo. */
const ST = { prep: ['In preparation', '#f59e0b'], live: ['In progress', '#22c55e'], done: ['Closed', '#a1a1aa'] };
const AR = { list: [], at: 0, busy: false, err: '' };
let opView = 'op', opEdit = '', opArm = '', opWait = false;
const opOpen = () => sideTab === 'op' && sideEl.classList.contains('open');
const opSt = () => ST[OP.d.st] ? OP.d.st : 'prep', goals = () => OP.d.g || [];
const okTxt = (t, n) => typeof t === 'string' && !isBad(t) ? t.slice(0, n) : '';
function cleanOp(o) {
  o = o && typeof o === 'object' ? o : {};
  return { t: okTxt(o.t, 48), b: okTxt(o.b, 4000), w: typeof o.w === 'string' && !isNaN(Date.parse(o.w)) ? o.w : '', st: own2(ST, o.st) ? o.st : '', end: typeof o.end === 'string' ? o.end : '',
    g: (Array.isArray(o.g) ? o.g : []).slice(0, 40).map(g => g && typeof g.id === 'string' && okTxt(g.t, 120) ? { id: g.id, t: okTxt(g.t, 120), sq: typeof g.sq === 'string' ? g.sq : '', pt: typeof g.pt === 'string' ? g.pt : '', done: g.done === true, by: okTxt(g.by, 16) } : null).filter(Boolean) };
}
const own2 = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
function takeOp(r) { // dal database, all'ingresso e a ogni cambiamento
  if (!('op' in r)) { OP.missing = true; OP.d = cleanOp(); return; }
  const n = cleanOp(r.op), was = OP.d.st; if (!OP.missing && JSON.stringify(n) === JSON.stringify(OP.d)) return;
  OP.missing = false; OP.d = n; setTitle();
  if (was !== undefined && was !== n.st && n.st && everSynced) { toast(n.st === 'done' ? 'Operation closed: read only' : n.st === 'live' ? 'Operation started' : 'Operation back in preparation'); if (n.st === 'done') { sel = null; multi = []; setTool('pan'); } }
  paintOp(); draw();
}
async function opCall(fn, a, next) {
  const code = room, r = await run(db().rpc(fn, Object.assign({ r: room }, a))); if (room !== code) return false;
  if (r.error) { toast(transient(r) ? 'Could not reach the server' : /op_set|op_goal|op_drop|schema cache/i.test(r.error.message || '') ? 'To use operations, run 005-operazioni.sql in Supabase' : r.error.message); paintOp(true); return false; }
  if (next) { OP.d = cleanOp(next(clone(OP.d))); setTitle(); paintOp(); } return true;
}
const opPut = p => opCall('op_set', { p }, d => Object.assign(d, p));
const goalPut = g => opCall('op_goal', { act: 'put', g: { id: g.id, t: g.t, sq: g.sq || '', pt: g.pt || '' } }, d => { const i = d.g.findIndex(x => x.id === g.id); if (i < 0) d.g.push(g); else d.g[i] = Object.assign(d.g[i], g); return d; });
const goalDel = id => opCall('op_goal', { act: 'del', g: { id } }, d => { d.g = d.g.filter(x => x.id !== id); return d; });
const goalTick = (id, on) => opCall('op_goal', { act: 'tick', g: { id, done: on } }, d => { const x = d.g.find(q => q.id === id); if (x) { x.done = on; x.by = on ? myNick : ''; } return d; });
const mayTick = g => opSt() !== 'done' && (boss() || !g.sq || !sqOf(g.sq) || g.sq === mySq());
const whenTxt = w => w ? new Date(w).toLocaleString(I18N.lang === 'it' ? 'it-IT' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
const dayTxt = w => w ? new Date(w).toLocaleDateString(I18N.lang === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const localIn = w => { if (!w) return ''; const d = new Date(w), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };

function paintOp(force) {
  const b = $('opList'); if (!b || !opOpen()) return;
  if (!force && b.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { opWait = true; return; } // sto scrivendo: aggiorno dopo
  opWait = false; const top = sideEl.scrollTop; b.textContent = '';
  const tabs = elx('div', 'optabs'); [['op', 'This operation'], ['ar', 'All operations']].forEach(([k, t]) => { const q = elx('button', 'sb alt' + (view() === k ? ' on' : ''), t); q.type = 'button'; q.onclick = () => { opView = k; paintOp(true); if (k === 'ar') loadAr(); }; if (k === 'op' && !room) q.disabled = true; tabs.appendChild(q); }); b.appendChild(tabs);
  if (view() === 'ar') paintAr(b); else paintOne(b); sideEl.scrollTop = top;
}
const view = () => room ? opView : 'ar';
$('side').addEventListener('focusout', () => setTimeout(() => { if (opWait) paintOp(); }, 0));
const opBtn = (t, cl, f, ti) => { const q = elx('button', 'sb ' + (cl || ''), t); q.type = 'button'; if (ti) q.title = ti; q.onclick = f; return q; };
function armed(key, t, sure, cl, f) { const on = opArm === key; return opBtn(on ? sure : t, on ? 'warn' : cl, () => { if (on) { opArm = ''; f(); return; } opArm = key; paintOp(true); setTimeout(() => { if (opArm === key) { opArm = ''; paintOp(); } }, 3500); }); }
function opField(tag, label, val, max, save) {
  const w = elx('label', 'opf'); w.appendChild(elx('span', '', label)); const i = elx(tag); if (tag === 'input') i.type = 'text'; i.maxLength = max; i.value = val; i.setAttribute('aria-label', label);
  i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && tag === 'input') i.blur(); }); i.onchange = () => { const t = i.value.trim(); if (isBad(t)) { toast('That text is not allowed'); i.value = val; return; } if (t !== val) save(t); }; w.appendChild(i); return w;
}
function paintOne(b) {
  if (OP.missing) return void b.appendChild(elx('div', 'pe', 'To use operations, run 005-operazioni.sql in Supabase'));
  const d = OP.d, st = opSt(), ed = boss() && st !== 'done';
  if (!boss() && !d.t && !d.b && !goals().length) return void b.appendChild(elx('div', 'pe', 'No operation here yet. Host and editors can add title, briefing and goals'));
  if (boss()) { const s = elx('div', 'opst'); Object.keys(ST).forEach(k => { const on = st === k, q = k === 'done' && !on ? armed('done', ST[k][0], 'Close it?', 'alt', () => opPut({ st: k })) : opBtn(ST[k][0], 'alt' + (on ? ' on' : ''), () => { if (!on) opPut({ st: k }); }); if (on) q.style.setProperty('--c', ST[k][1]); s.appendChild(q); }); b.appendChild(s); }
  else { const s = elx('div', 'opbadge', ST[st][0]); s.style.setProperty('--c', ST[st][1]); b.appendChild(s); }
  if (st === 'done') b.appendChild(elx('div', 'pe', boss() ? 'Read only. Choose another state to reopen it' : 'Read only'));
  if (ed) {
    b.appendChild(opField('input', 'Title', d.t, 48, t => opPut({ t })));
    const w = elx('label', 'opf'), i = elx('input'); i.type = 'datetime-local'; i.value = localIn(d.w); i.setAttribute('aria-label', 'When'); i.addEventListener('keydown', e => e.stopPropagation()); i.onblur = () => { const n = i.value ? new Date(i.value).toISOString() : ''; if (localIn(n) !== localIn(d.w)) opPut({ w: n }); }; w.append(elx('span', '', 'When'), i); b.appendChild(w);
    const f = opField('textarea', 'Briefing', d.b, 4000, t => opPut({ b: t })); f.lastChild.rows = 6; f.lastChild.placeholder = 'Situation, mission, how it unfolds, radio…'; b.appendChild(f);
  } else { if (d.t) b.appendChild(elx('div', 'opt gc', d.t)); if (d.w) b.appendChild(elx('div', 'pe gc', whenTxt(d.w))); if (d.b) b.appendChild(elx('div', 'opb gc', d.b)); }
  const l = goals(), h = elx('div', 'pth'); h.append(elx('span', 'pt', 'Goals'), elx('span', 'pr gc', l.filter(g => g.done).length + ' / ' + l.length)); b.appendChild(h);
  l.forEach(g => b.appendChild(goalRow(g, ed)));
  if (!l.length && !ed) b.appendChild(elx('div', 'pe', 'No goals'));
  if (ed) { const r = elx('div', 'opnew'), i = elx('input'); i.type = 'text'; i.maxLength = 120; i.placeholder = 'New goal'; i.setAttribute('aria-label', 'New goal'); const go = async () => { const t = i.value.trim(); if (!t) return; if (isBad(t)) return toast('That text is not allowed'); i.value = ''; if (await goalPut({ id: Math.random().toString(36).slice(2, 10).padEnd(8, '0'), t, sq: '', pt: '' })) { paintOp(true); const n = b.querySelector('.opnew input'); if (n) n.focus(); } }; i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') go(); }); r.append(i, opBtn('Add', '', go)); b.appendChild(r); }
  if (isHost) { const z = elx('div', 'opend'); z.appendChild(armed('drop', 'Delete room', 'Delete for everyone?', 'alt', async () => { const code = room; if (await opCall('op_drop', {})) { try { channel.send({ type: 'broadcast', event: 'gone', payload: {} }); } catch (e) {} forgetRoom(code); leaveRoom(); toast('Room deleted'); } })); b.appendChild(z); }
}
function goalRow(g, ed) {
  const q = sqOf(g.sq), p = g.pt && items.find(i => i.id === g.pt), r = elx('div', 'opg' + (g.done ? ' ok' : '')), k = elx('input'); k.type = 'checkbox'; k.checked = g.done; k.disabled = !mayTick(g); k.setAttribute('aria-label', g.t); k.onchange = () => { const on = k.checked; k.blur(); goalTick(g.id, on); };
  if (opEdit === g.id && ed) {
    const w = elx('div', 'opge'), t = elx('input'), s = elx('select'), pt = elx('select'); t.type = 'text'; t.maxLength = 120; t.value = g.t; t.setAttribute('aria-label', 'Goal');
    const opt = (sel0, v0, tx, pn) => { const o = elx('option', pn ? 'pn' : '', tx); o.value = v0; sel0.appendChild(o); };
    opt(s, '', 'Everyone'); SQ.list.forEach(x => opt(s, x.id, x.name, 1)); s.value = q ? g.sq : ''; opt(pt, '', 'No point'); items.filter(i => i.type === 'wp').sort((a, c1) => a.n.localeCompare(c1.n)).forEach(i => opt(pt, i.id, i.n, 1)); pt.value = p ? g.pt : '';
    s.setAttribute('aria-label', 'Squad'); pt.setAttribute('aria-label', 'Point on the map');
    const ok = () => { const x = t.value.trim(); if (!x || isBad(x)) return toast('That text is not allowed'); opEdit = ''; document.activeElement && document.activeElement.blur(); goalPut(Object.assign({}, g, { t: x, sq: s.value, pt: pt.value })); };
    t.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') ok(); if (e.key === 'Escape') { opEdit = ''; paintOp(true); } });
    const z = elx('div', 'opnew'); z.append(opBtn('Save', '', ok), opBtn('Delete', 'alt', () => { opEdit = ''; goalDel(g.id); })); w.append(t, s, pt, z); r.appendChild(w); setTimeout(() => t.focus(), 0); return r;
  }
  const m = elx('div', 'opgt'); m.appendChild(elx('span', 'gc', g.t)); const u = elx('div', 'opgu'); if (q) { const e = elx('span', 'pn', q.name); e.style.setProperty('--c', q.color); e.className += ' opsq'; u.appendChild(e); } if (g.done && g.by) u.append(elx('span', '', 'Done by'), elx('span', 'pn', g.by)); if (u.childNodes.length) m.appendChild(u);
  r.append(k, m); if (p) r.appendChild(opBtn('Go', 'alt', () => logGo(p), p.n)); if (ed) r.appendChild(opBtn('✎', 'alt', () => { opEdit = g.id; paintOp(true); }, 'Edit')); return r;
}
/* archivio */
async function loadAr() {
  if (AR.busy || !SUPABASE_URL) return; if (!teamKey) { AR.err = 'Write the team code in the menu first'; return paintOp(); }
  AR.busy = true; let r; try { await libReady; r = await run(db().rpc('op_list')); } catch (e) { r = { error: { message: '' }, status: 0 }; } AR.busy = false; AR.at = Date.now();
  AR.err = r.error ? (/op_list|schema cache/i.test(r.error.message || '') ? 'To use operations, run 005-operazioni.sql in Supabase' : /team code/i.test(r.error.message || '') ? 'Wrong team code' : 'Could not reach the server') : ''; if (!r.error) AR.list = Array.isArray(r.data) ? r.data : []; paintOp();
}
function paintAr(b) {
  if (AR.err) return void b.appendChild(elx('div', 'pe', AR.err)); if (!AR.at) return void b.appendChild(elx('div', 'pe', 'Loading…'));
  if (!AR.list.length) return void b.appendChild(elx('div', 'pe', 'No operations yet. A room appears here when it gets a title'));
  ['live', 'prep', 'done'].forEach(k => { const l = AR.list.filter(x => (own2(ST, x.st) ? x.st : 'prep') === k); if (!l.length) return; const h = elx('div', 'pth'), d = elx('i', 'dot'); d.style.background = ST[k][1]; h.append(d, elx('span', 'pt', k === 'done' ? 'Archive' : ST[k][0]), elx('span', 'pr gc', String(l.length))); b.appendChild(h);
    l.forEach(x => { const r = elx('div', 'lgrow'), m = elx('div', 'lgt'), l2 = elx('span', 'lg2'); m.appendChild(elx('span', 'opn gc', okTxt(x.t, 48) || '…')); const w = k === 'done' ? dayTxt(x.end) : whenTxt(x.w); l2.append(elx('span', 'pn', String(x.code).replace(/-/g, ' '))); if (w) l2.appendChild(elx('span', 'aff gc', w)); if (x.n) { const e = elx('span', 'aff'); e.append(elx('span', '', 'Goals'), elx('span', 'gc', ' ' + x.ok + '/' + x.n)); l2.appendChild(e); } m.appendChild(l2);
      r.append(m, x.code === room ? elx('span', 'lgw', 'You are here') : opBtn('Open', '', () => { const n = myNick || $('nameIn').value.trim(); if (!n) { closeSide(); $('roomIn').value = x.code.replace(/-/g, ' '); $('menu').classList.add('open'); $('nameIn').focus(); return toast('Write your name, then press Join'); } opView = 'op'; joinRoom(x.code, n); })); b.appendChild(r); }); });
}
const _sideOp = paintSide; paintSide = force => { _sideOp(force); if (opOpen()) { if (view() === 'ar' && Date.now() - AR.at > 20000 && !AR.busy) loadAr(); paintOp(); } };
const _titleOp = setTitle; setTitle = () => { _titleOp(); const t = $('title'); if (room && OP.d.t) { t.textContent = OP.d.t + (roomLocked ? ' · LOCKED' : ''); } t.title = room ? room.replace(/-/g, ' ') : 'Home page'; };
const _joinedOp = setJoinedUI; setJoinedUI = on => { if (AR.at) AR.at = 1; OP.d = cleanOp(); OP.missing = false; opEdit = opArm = ''; _joinedOp(on); setTitle(); paintOp(true); };
{ const was = tbox; tbox = $('b-nl').parentNode; LABEL.op = 'Operation'; const b = mk('op', svg('M6 3v18M6 4h12l-3 4 3 4H6'), 'Briefing, goals and archive', () => openSide('op')); tbox = was; $('b-nl').before(b); }
// L'host ha eliminato la stanza: prima di uscire controllo che sia vero.
async function onGone() { const code = room; if (!code) return; const r = await run(db().from('rooms').select('code').eq('code', code)); if (room !== code || r.error || !Array.isArray(r.data) || r.data.length) return; outbox.clear(); forgetRoom(code); leaveRoom(); toast('Room deleted'); }
