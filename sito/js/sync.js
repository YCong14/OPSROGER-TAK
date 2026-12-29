/* Sincronizzazione della stanza.
   - Ogni modifica passa da una coda: se la rete cade resta in attesa (anche chiudendo la pagina) e poi parte da sola.
   - "srv" ricorda l'ultima versione nota al database: cosi' si uniscono i singoli campi, non gli oggetti interi.
   - Annulla e Ripeti non toccano i campi cambiati nel frattempo da un compagno. */
'use strict';
const srv = new Map(), outbox = new Map(), sentLog = new Map();
let redoS = [], netLive = false, everSynced = false, flushing = false, flushT = 0, backoff = 0, syncing = null, liveSeen = null, tokens = 20, tokT = Date.now();

const canon = x => Array.isArray(x) ? '[' + x.map(canon).join() + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join() + '}' : JSON.stringify(x);
const PAIRS = [['x', 'y'], ['a', 'b'], ['end', 'left']]; // campi che hanno senso solo insieme
function diffIt(from, to) {
  const set = {}, un = [];
  for (const k in to) if (k !== 'id' && canon(from[k]) !== canon(to[k])) set[k] = to[k];
  for (const k in from) if (k !== 'id' && !(k in to)) un.push(k);
  PAIRS.forEach(p => { if (p.some(k => k in set)) p.forEach(k => { if (k in to) set[k] = to[k]; }); });
  return Object.keys(set).length || un.length ? { set: clone(set), un } : null;
}
function patchIt(it, d) { if (!d) return; d.un.forEach(k => delete it[k]); Object.assign(it, clone(d.set)); }
function become(it, n) { for (const k in it) delete it[k]; Object.assign(it, clone(n)); }
const dragged = it => !!(drag && (drag.it === it || (drag.group && drag.group.some(g => g.it === it))));

/* ---------- cronologia: Annulla e Ripeti ---------- */
function record(h) { if (h.keep) delete h.keep; else if (h.t === 'add') stamp(h.it); else if (h.t === 'import') h.list.forEach(stamp); hist.push(h); if (hist.length > 300) hist.shift(); redoS = []; paintHist(); }
function clearHist() { hist = []; redoS = []; paintHist(); }
function paintHist() { const u = document.getElementById('b-undo'), r = document.getElementById('b-redo'); if (u) u.classList.toggle('dim', !hist.length); if (r) r.classList.toggle('dim', !redoS.length); }
// Quando un compagno cambia un campo, il valore nuovo entra anche nelle versioni "prima" della mia cronologia.
function rebaseHist(it, d) {
  const fix = b => { if (b) patchIt(b, d); };
  [hist, redoS].forEach(s => s.forEach(h => { if (h.t === 'mod' && h.it === it) fix(h.before); else if (h.t === 'mods') h.list.forEach(x => { if (x.it === it) fix(x.before); }); }));
  if (drag) { if (drag.it === it) fix(drag.before); if (drag.group) drag.group.forEach(g => { if (g.it === it) fix(g.before); }); }
}
const numStep = (it, by) => { if (it.type === 'num' && it.n === numPre + (by < 0 ? nextNum - 1 : nextNum)) { nextNum += by; paintNum(); } };
// Applica un passo e restituisce il passo contrario.
function applyHist(h) {
  const back = x => { const before = clone(x.it); if (!items.includes(x.it)) return null; become(x.it, x.before); pushUpd(x.it); return { it: x.it, before }; };
  const out = l => { const r = l.map(it => ({ it, i: items.indexOf(it) })).filter(x => x.i > -1).sort((a, b) => a.i - b.i); const gone = new Set(r.map(x => x.it)); items = items.filter(i => !gone.has(i)); pushDel(r.map(x => x.it.id)); return r; };
  const into = l => { const r = l.filter(x => !items.some(i => i.id === x.it.id)); r.forEach(x => items.splice(Math.min(x.i, items.length), 0, x.it)); if (r.length) pushAdd(r.map(x => x.it)); return r.map(x => x.it); };
  if (h.t === 'add') { numStep(h.it, -1); const r = out([h.it]); return r.length ? { t: 'del', it: h.it, i: r[0].i } : null; }
  if (h.t === 'del') { const r = into([h]); if (r.length) numStep(h.it, 1); return r.length ? { t: 'add', it: h.it } : null; }
  if (h.t === 'clear') { const r = into(h.list.map((it, i) => ({ it, i }))); return r.length ? { t: 'import', list: r } : null; }
  if (h.t === 'import') { const r = out(h.list); return r.length ? { t: 'dels', list: r } : null; }
  if (h.t === 'dels') { const r = into(h.list); return r.length ? { t: 'import', list: r } : null; }
  if (h.t === 'mod') { const r = back(h); return r && Object.assign({ t: 'mod' }, r); }
  if (h.t === 'mods') { const r = h.list.map(back).filter(Boolean); return r.length ? { t: 'mods', list: r } : null; }
  return null;
}
function step(from, to) {
  commitText();
  if (!from.length || lockedOut()) return;
  let r = null;
  while (from.length && !r) r = applyHist(from.pop()); // salta i passi su oggetti che un compagno ha eliminato
  if (r) {
    to.push(r);
    const q = r.it || (r.list && r.list[0] && (r.list[0].it || r.list[0])); if (q && planOff(q)) viewPlan(planOf(q)); // mostra il piano in cui e' successo
  }
  if (sel && !items.includes(sel)) sel = null;
  multi = multi.filter(i => items.includes(i));
  save(); draw(); paintHist();
}
function undo() { step(hist, redoS); }
function redo() { step(redoS, hist); }

/* ---------- coda delle scritture ---------- */
function queue(id, op) {
  const e = outbox.get(id);
  if (e) { e.op = op; e.ver++; } else outbox.set(id, { op, ver: 1, fly: 0, t: Date.now() });
}
function queued() { persistOutbox(); paintNet(); clearTimeout(flushT); flushT = setTimeout(flushOutbox, 0); }
function pushAdd(list) {
  if (!room || lockedOut()) return;
  list = Array.isArray(list) ? list : [list];
  list.forEach(it => { const e = outbox.get(it.id); queue(it.id, srv.has(it.id) && !(e && e.fly) ? 'upd' : 'add'); });
  if (list.length) queued();
}
function pushUpd(it) {
  if (!room || lockedOut() || !items.includes(it)) return;
  const e = outbox.get(it.id), old = srv.get(it.id);
  if (old && !mayEdit(old)) { become(it, old); deny(old); draw(); return; }
  queue(it.id, e && e.op === 'add' ? 'add' : 'upd'); queued();
}
function pushDel(ids) {
  if (!room || !ids.length || lockedOut()) return;
  const kept = ids.filter(id => srv.has(id) && !mayEdit(srv.get(id)));
  if (kept.length) { // non sono miei: tornano al loro posto
    deny(srv.get(kept[0])); ids = ids.filter(id => !kept.includes(id));
    setTimeout(() => { kept.forEach(id => { if (srv.has(id) && !items.some(i => i.id === id)) items.push(clone(srv.get(id))); }); draw(); paintSide(true); }, 0);
  }
  ids.forEach(id => { const e = outbox.get(id); if (e && e.op === 'add' && !e.fly && !srv.has(id)) outbox.delete(id); else queue(id, 'del'); });
  queued();
}
let savingBox = false, saveAgain = false;
async function persistOutbox() {
  if (!room || !window.squadKV) return;
  if (savingBox) { saveAgain = true; return; }
  savingBox = true;
  do {
    saveAgain = false;
    const code = room, l = [];
    outbox.forEach((e, id) => {
      const it = items.find(i => i.id === id);
      if (e.op === 'del') l.push({ id, op: 'del' });
      else if (it && e.op === 'add') l.push({ id, op: 'add', it: clone(it) });
      else if (it) l.push({ id, op: 'upd', d: srv.has(id) ? diffIt(srv.get(id), it) : null });
    });
    try { await (l.length ? squadKV.put('outbox:' + code, l) : squadKV.del('outbox:' + code)); } catch (e) {}
  } while (saveAgain && room);
  savingBox = false;
}
const transient = r => { const s = r.status, m = String((r.error && r.error.message) || ''); return s === 0 || s === 408 || s === 429 || s >= 500 || (!s && /fetch|network|load failed|timeout/i.test(m)); };
const run = async q => { try { return await q; } catch (e) { return { error: { message: String((e && e.message) || e) }, status: 0 }; } };
// Supabase gratuito accetta circa 100 messaggi al secondo, contati per ogni persona che li riceve.
async function pace(rows) {
  for (;;) {
    const n = Math.max(1, peers.length), rate = 80 / n, now = Date.now();
    tokens = Math.min(Math.max(10, 200 / n), tokens + (now - tokT) / 1000 * rate); tokT = now;
    if (tokens > 0) { tokens -= rows; return; }
    await new Promise(r => setTimeout(r, Math.min(1000, -tokens / rate * 1000 + 30)));
  }
}
function logSent(id, data) { const a = sentLog.get(id) || []; a.push(canon(data)); if (a.length > 8) a.shift(); sentLog.set(id, a); }
async function flushOutbox() {
  if (flushing || !room || !outbox.size || !everSynced) return;
  flushing = true;
  const code = room; let bad = null, again = false;
  const pick = op => [...outbox].filter(([, e]) => e.op === op).map(([id, e]) => ({ id, e, ver: e.ver, it: op === 'del' ? null : items.find(i => i.id === id) }));
  const settle = (j, data) => { // il database ha accettato
    if (j.e.op === 'del' && !data) srv.delete(j.id); else if (data) srv.set(j.id, data); else srv.delete(j.id);
    j.e.fly = 0;
    if (outbox.get(j.id) !== j.e) return;
    if (j.e.ver === j.ver) outbox.delete(j.id);
    else if (data && j.e.op === 'add') j.e.op = 'upd';
    else if (!data && j.e.op === 'upd') j.e.op = 'add';
  };
  const reject = (j, err) => { // rifiutato: si torna alla versione del database
    j.e.fly = 0; outbox.delete(j.id); bad = err;
    const i = items.findIndex(x => x.id === j.id);
    if (i > -1) { if (srv.has(j.id)) become(items[i], srv.get(j.id)); else items.splice(i, 1); }
  };
  const release = l => l.forEach(j => { j.e.fly = 0; });
  let net = false;
  try {
    const adds = pick('add');
    adds.filter(j => !j.it).forEach(j => outbox.delete(j.id));
    let jobs = adds.filter(j => j.it), size = 50;
    while (jobs.length && !net && room === code) {
      const l = jobs.splice(0, size); await pace(l.length); if (room !== code) return;
      const data = l.map(j => { j.e.fly = 1; j.ver = j.e.ver; const d = clone(j.it); logSent(j.id, d); return d; });
      const r = await run(db().from('marks').upsert(l.map((j, i) => ({ id: j.id, room: code, data: data[i] })), { onConflict: 'id', ignoreDuplicates: true }));
      if (room !== code) return;
      if (!r.error) l.forEach((j, i) => settle(j, data[i]));
      else if (transient(r)) { release(l); net = true; }
      else if (l.length > 1) { release(l); jobs = l.concat(jobs); size = 1; } // isola quello che non va
      else reject(l[0], r.error);
    }
    const ups = pick('upd');
    while (ups.length && !net && room === code) {
      const l = ups.splice(0, 6).filter(j => { if (!j.it) outbox.delete(j.id); return j.it; });
      if (!l.length) continue;
      await pace(l.length); if (room !== code) return;
      await Promise.all(l.map(async j => {
        if (outbox.get(j.id) !== j.e || j.e.op !== 'upd') return;
        const d = clone(j.it); j.e.fly = 1; j.ver = j.e.ver; logSent(j.id, d);
        const r = await run(db().from('marks').update({ data: d }).eq('id', j.id));
        if (room !== code) return;
        if (!r.error) settle(j, d); else if (transient(r)) { j.e.fly = 0; net = true; } else reject(j, r.error);
      }));
    }
    const dels = pick('del'), chunk = isHost ? 100 : 40;
    while (dels.length && !net && room === code) {
      const l = dels.splice(0, chunk).filter(j => outbox.get(j.id) === j.e && j.e.op === 'del');
      if (!l.length) continue;
      l.forEach(j => { j.e.fly = 1; j.ver = j.e.ver; });
      const r = await run(db().from('marks').delete().in('id', l.map(j => j.id)));
      if (room !== code) return;
      if (!r.error) l.forEach(j => settle(j, null));
      else if (transient(r)) { release(l); net = true; }
      else { l.forEach(j => { j.e.fly = 0; outbox.delete(j.id); }); bad = r.error; }
    }
    again = outbox.size > 0;
  } finally {
    flushing = false;
    if (room === code) {
      persistOutbox(); paintNet();
      if (bad) { draw(); fail(bad); syncRoom().catch(() => {}); }
      clearTimeout(flushT);
      if (net) { backoff = Math.min(30000, backoff ? backoff * 2 : 1500); flushT = setTimeout(flushOutbox, backoff); }
      else { backoff = 0; if (again) flushT = setTimeout(flushOutbox, 50); }
    } else if (room && outbox.size) flushT = setTimeout(flushOutbox, 50);
  }
}

/* ---------- modifiche in arrivo ---------- */
function applyRemote(id, n, own) {
  const it = items.find(i => i.id === id), old = srv.get(id), e = outbox.get(id);
  srv.set(id, clone(n));
  if (!it || (e && e.op === 'del')) return;
  const mine = old && ((e && e.op === 'upd') || dragged(it)) ? diffIt(old, it) : null;
  if (e && e.op === 'add') { if (!old) return; }
  if (!own) { const d = diffIt(old || it, n); if (d) rebaseHist(it, d); }
  become(it, n); patchIt(it, mine);
}
function onInsert(row) {
  if (!row) return;
  if (liveSeen) { liveSeen.add(row.id); liveSeen.gone.delete(row.id); }
  const n = cleanItem(row.data, row.id); if (!n) return;
  if (items.some(i => i.id === row.id)) { if (!srv.has(row.id)) srv.set(row.id, clone(n)); return; }
  const e = outbox.get(row.id); srv.set(row.id, clone(n));
  if (e && e.op === 'del') return;
  items.push(n); draw();
}
function onUpdate(row) {
  if (!row) return;
  const n = cleanItem(row.data, row.id); if (!n) return;
  if (liveSeen) liveSeen.add(row.id);
  const log = sentLog.get(row.id), at = log ? log.lastIndexOf(canon(row.data)) : -1;
  if (at > -1 && at < log.length - 1) return; // eco di una mia versione gia' superata
  if (!items.some(i => i.id === row.id) && !outbox.has(row.id)) { srv.set(row.id, clone(n)); items.push(n); draw(); return; }
  applyRemote(row.id, n, at > -1); draw();
}
function onDelete(old) {
  if (!old) return;
  if (liveSeen) { liveSeen.delete(old.id); liveSeen.gone.add(old.id); }
  if (!srv.has(old.id) && !items.some(i => i.id === old.id)) return;
  srv.delete(old.id); sentLog.delete(old.id);
  const e = outbox.get(old.id);
  if (e && e.op === 'add') return;
  if (e && !e.fly) outbox.delete(old.id);
  const i = items.findIndex(x => x.id === old.id);
  if (i > -1) { if (sel === items[i]) sel = null; multi = multi.filter(m => m !== items[i]); if (dragged(items[i])) drag = null; items.splice(i, 1); draw(); }
  paintNet();
}
// Lettura completa a pagine: Supabase restituisce al massimo 1000 righe per volta.
async function readMarks(code) {
  const rows = new Map();
  for (let from = 0; from < 20000;) {
    const r = await run(db().from('marks').select('id,data').eq('room', code).order('created_at').order('id').range(from, from + 999));
    if (r.error) throw Object.assign(new Error(r.error.message), { net: transient(r) });
    r.data.forEach(x => rows.set(x.id, x.data));
    if (!r.data.length) break;
    from += r.data.length;
    if (r.data.length < 100) break;
  }
  return rows;
}
function syncRoom() { if (!syncing) syncing = doSync().finally(() => { syncing = null; }); return syncing; }
async function doSync() {
  const code = room; if (!code) return;
  const r = await run(db().from('rooms').select('*').eq('code', code).single());
  if (room !== code) return;
  if (r.error) throw Object.assign(new Error(r.error.message), { net: transient(r) });
  roomHasMap = !!r.data.map_path;
  hostHash = r.data.host_hash || null; roomLocked = !!r.data.locked; isHost = !!(hostHash && myHash && hostHash === myHash);
  if (isHost) { try { localStorage.setItem('atak-host-' + code, myKey); } catch (e) {} }
  takeOp(r.data);
  if (ro() && outbox.size) { outbox.clear(); toast('Room locked while you were away: your unsent changes were dropped'); }
  setTitle(); roomUI(); trackMe(); loadPeople();
  setCredit(r.data.credit); roomPlans(r.data, !everSynced);
  if ('grid' in r.data) setGrid(r.data.grid, true);
  if (r.data.map_path && r.data.map_path !== curPath) showRemoteMap(r.data.map_path);
  let left = [];
  if (!everSynced && window.squadKV) { try { left = (await squadKV.get('outbox:' + code)) || []; } catch (e) {} }
  liveSeen = new Set(); liveSeen.gone = new Set();
  let rows; const seen = liveSeen;
  try { rows = await readMarks(code); } finally { if (liveSeen === seen) liveSeen = null; }
  if (room !== code) return;
  const first = !everSynced, order = [];
  rows.forEach((data, id) => {
    if (seen.gone.has(id)) return;
    const n = cleanItem(data, id); if (!n) return;
    if (seen.has(id)) return; // gia' aggiornato in diretta durante la lettura
    const it = items.find(i => i.id === id), e = outbox.get(id);
    if (it) applyRemote(id, n, false); else { srv.set(id, clone(n)); if (!(e && e.op === 'del')) order.push(n); }
  });
  items = items.filter(i => { const e = outbox.get(i.id); if (rows.has(i.id) && !seen.gone.has(i.id) || seen.has(i.id) || (e && e.op === 'add')) return true; outbox.delete(i.id); srv.delete(i.id); return false; });
  items.push(...order);
  // Modifiche rimaste in attesa dall'ultima volta.
  (Array.isArray(left) && !ro() ? left : []).forEach(x => {
    if (!x || typeof x.id !== 'string' || outbox.has(x.id)) return;
    const i = items.findIndex(q => q.id === x.id);
    if (x.op === 'add' && i < 0) { const it = cleanItem(x.it, x.id); if (it) { items.push(it); queue(x.id, 'add'); } }
    else if (x.op === 'upd' && i > -1 && x.d) { const t = clone(items[i]); patchIt(t, x.d); const n = cleanItem(t, x.id); if (n) { become(items[i], n); queue(x.id, 'upd'); } }
    else if (x.op === 'del' && i > -1) { items.splice(i, 1); queue(x.id, 'del'); }
  });
  if (sel && !items.includes(sel)) sel = null;
  multi = multi.filter(i => items.includes(i));
  if (first) clearHist();
  everSynced = true; showErr(''); draw(); paintSide(false); queued();
}
function resetSync() { srv.clear(); outbox.clear(); sentLog.clear(); clearTimeout(flushT); backoff = 0; everSynced = false; netLive = false; liveSeen = null; syncing = null; clearHist(); paintNet(); }

/* ---------- collegamento ---------- */
let resyncT = 0;
function resync() {
  clearTimeout(resyncT); if (!room) return;
  const code = room;
  syncRoom().then(() => { if (room === code) { loadSquads(); netLive = !!(channel && channel.up); paintNet(); backoff = 0; flushOutbox(); } })
    .catch(e => { if (room !== code) return; if (e && e.net) { netLive = false; paintNet(); resyncT = setTimeout(resync, 5000); } else fail(e); });
}
addEventListener('online', () => { if (room) { backoff = 0; resync(); } });
addEventListener('offline', () => { paintNet(); });
addEventListener('beforeunload', e => { if (room && outbox.size) { e.preventDefault(); e.returnValue = ''; } });
function paintNet() {
  const p = document.getElementById('net'); if (!p) return;
  const n = outbox.size, old = n ? Date.now() - Math.min(...[...outbox.values()].map(e => e.t)) : 0;
  const st = !room ? '' : navigator.onLine === false ? 'off' : !netLive ? 'wait' : n && old > 1500 ? 'send' : 'ok';
  p.className = st; p.hidden = !st;
  p.lastChild.textContent = st === 'off' ? 'No connection' : st === 'wait' ? (everSynced ? 'Reconnecting…' : 'Connecting…') : st === 'send' ? 'Sending…' : 'Connected';
  p.title = n ? n + ' changes waiting to be sent' : st === 'ok' ? 'Everything is saved' : '';
  const b = p.querySelector('b'); b.textContent = n && st !== 'ok' ? String(n) : ''; b.hidden = !b.textContent;
}
