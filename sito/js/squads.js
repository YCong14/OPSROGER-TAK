/* Squadre: chi sta dove, a chi appartiene ogni segno, chi puo' modificarlo.
   Le regole vere sono nel database (db/002-squadre.sql): qui si anticipano per non far fare gesti a vuoto. */
const SQ = { on: false, missing: false, list: [], me: null, people: new Map(), draw: null, open: '' };
const sqOf = id => SQ.list.find(q => q.id === id) || null;
const boss = () => isHost || isEditor;
const mySq = () => (SQ.on && SQ.me && SQ.me.squad) || '';
const letterOf = q => { const w = q.name.trim().split(/\s+/); return (w[w.length - 1][0] || '?').toUpperCase(); };
const inkOf = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 140 ? '#111' : '#fff'; };
// Un segno senza squadra e' comune: lo modificano tutti.
function mayEdit(it) { return !room || !SQ.on || !it || !it.sq || !sqOf(it.sq) || boss() || it.sq === mySq(); }
const drawSq = () => { const d = SQ.draw === null ? mySq() : SQ.draw; return d && sqOf(d) && (boss() || d === mySq()) ? d : ''; };
function stamp(it) {
  if (meta(it) || it.k === 'map') return;
  it.pl = PL.cur;
  if (!room || !SQ.on) return;
  if (it.sq && sqOf(it.sq) && mayEdit(it)) return;
  const d = drawSq(); if (d) it.sq = d; else delete it.sq;
  if (it.sq && hidSq.has(it.sq)) hideSq(it.sq, false);
}
let denyT = 0;
function deny(it) { if (Date.now() - denyT < 1200) return; denyT = Date.now(); const q = sqOf(it.sq); toast('This mark belongs to: ' + (q ? q.name : '?')); }

/* ---------- dati ---------- */
let sqT = 0, sqBusy = false;
async function loadSquads() {
  if (!room) return;
  if (sqBusy) { loadSquadsSoon(300); return; }
  sqBusy = true;
  const code = room, r = await run(db().rpc('squad_state', { r: code }));
  sqBusy = false;
  if (room !== code) return;
  if (r.error) {
    if (/removed from this room/i.test(r.error.message)) return kicked();
    if (/squad_state|schema cache|PGRST202|does not exist/i.test(r.error.message + (r.error.code || ''))) { SQ.on = false; SQ.missing = true; paintSq(); }
    return;
  }
  const was = mySq(), first = !SQ.on, d = r.data;
  SQ.on = true; SQ.missing = false; SQ.list = d.squads || []; SQ.me = d.me; SQ.people = new Map((d.people || []).map(p => [p.id, p]));
  const now = mySq();
  if (now !== was) {
    SQ.draw = null; const q = sqOf(now);
    if (q) { color = q.color; paintColor(); if (!first || was) toast('You are now in: ' + q.name); }
  }
  if (sel && !mayEdit(sel)) sel = null;
  multi = multi.filter(mayEdit);
  paintSq();
  if (first && !now && !isHost && innerWidth > 760 && !sideEl.classList.contains('open')) openSide('pp');
}
function loadSquadsSoon(ms) { clearTimeout(sqT); sqT = setTimeout(loadSquads, ms); }
function resetSquads() { clearTimeout(sqT); Object.assign(SQ, { on: false, missing: false, list: [], me: null, people: new Map(), draw: null, open: '' }); paintSq(); }
async function sqCall(fn, args) {
  if (!room) return;
  const r = await run(db().rpc(fn, Object.assign({ r: room }, args)));
  if (r.error) toast(transient(r) ? 'Could not reach the server' : r.error.message);
  else { try { channel.send({ type: 'broadcast', event: 'squads', payload: {} }); } catch (e) {} }
  await loadSquads();
}
const moveTo = (id, s) => sqCall('squad_move', { target: id, s: s || '' });

/* ---------- mappa: distintivo e filtro ---------- */
function hideSq(id, on) { if (on) hidSq.add(id); else hidSq.delete(id); try { localStorage.setItem('squad-hid', JSON.stringify([...hidSq])); } catch (e) {} draw(); paintSide(true); }
const badgeAt = it => it.type === 'pen' ? it.pts[0] : it.a && it.type !== 'img' ? it.a : (b => [b[0], b[1]])(bbox(it));
const _drawAll = drawAll;
drawAll = function () {
  _drawAll();
  if (!room || !SQ.on) return;
  const r = Math.min(8.5 / v.s, Math.max(symS() * .34, 4 / v.s));
  items.forEach(it => {
    const q = it.sq && !meta(it) && !hiddenIt(it) && !(it.type === 'num' && setg.hideNums) && sqOf(it.sq); if (!q) return;
    const p = badgeAt(it);
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(-v.r);
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = q.color; ctx.fill(); ctx.lineWidth = r * .22; ctx.strokeStyle = '#fff'; ctx.stroke();
    if (r * v.s > 4.5) { ctx.fillStyle = inkOf(q.color); ctx.font = `700 ${r * 1.25}px "IBM Plex Sans", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(letterOf(q), 0, r * .08); }
    ctx.restore();
  });
};

/* ---------- barra in alto ---------- */
const sqPill = document.createElement('button'); sqPill.id = 'sqPill'; sqPill.type = 'button'; sqPill.hidden = true;
sqPill.append(document.createElement('i'), document.createElement('span'));
sqPill.onclick = () => openSide('pp'); sqPill.addEventListener('pointerdown', e => e.stopPropagation());
$('net').after(sqPill);
function paintSq() {
  const q = sqOf(mySq());
  sqPill.hidden = !room || !SQ.on; sqPill.classList.toggle('none', !q && !isHost); sqPill.firstChild.hidden = !q;
  sqPill.firstChild.textContent = q ? letterOf(q) : ''; sqPill.firstChild.style.cssText = q ? `background:${q.color};color:${inkOf(q.color)}` : '';
  const t = sqPill.lastChild; t.textContent = q ? q.name : isHost ? 'Squads' : 'Choose your squad'; if (q) t.dataset.noi18n = '1'; else delete t.dataset.noi18n;
  if (room && channel && channel.presenceState) renderPresence(channel.presenceState());
  draw(); paintSide(true);
}

/* ---------- barra di selezione: a quale squadra appartiene ---------- */
const sqSel = document.createElement('select'); sqSel.id = 'sqSel'; sqSel.title = 'Squad'; $('selDel').before(sqSel);
const sqTargets = () => (multi.length ? multi : sel ? [sel] : []).filter(i => i.k !== 'map' && !meta(i));
function fillSq(s, val, mixed) {
  s.textContent = '';
  const add = (v, t, raw) => { const o = document.createElement('option'); o.value = v; o.textContent = t; if (raw) o.dataset.noi18n = '1'; s.appendChild(o); };
  if (mixed) add('?', 'Mixed'); add('', 'Shared by all');
  SQ.list.filter(q => boss() || q.id === mySq()).forEach(q => add(q.id, q.name, true));
  s.value = mixed ? '?' : val;
}
sqSel.onchange = () => {
  const to = sqSel.value; if (to === '?' || lockedOut()) return;
  const list = sqTargets().filter(i => mayEdit(i) && (i.sq || '') !== to).map(it => ({ it, before: clone(it) }));
  if (!list.length) return;
  list.forEach(x => { if (to) x.it.sq = to; else delete x.it.sq; pushUpd(x.it); });
  record({ t: 'mods', list }); sqSel.blur(); draw();
};
let sqSig = '';
const _drawSq = draw;
draw = function () {
  _drawSq();
  const t = room && SQ.on ? sqTargets() : [], mixed = t.some(i => (i.sq || '') !== (t[0].sq || '')), val = t.length ? t[0].sq || '' : '';
  const sig = !t.length ? '' : [mixed, val, boss(), mySq(), SQ.list.map(q => q.id + q.name).join()].join('|');
  if (sig === sqSig) return; sqSig = sig;
  sqSel.style.display = t.length && room && SQ.on && (boss() || mySq()) ? '' : 'none';
  if (t.length) fillSq(sqSel, val, mixed);
};

/* ---------- pannello laterale ---------- */
const mkEl2 = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
function sqLayers(ll) {
  if (!room || !SQ.on) return;
  ll.appendChild(mkEl2('div', 'pe', 'Squads'));
  SQ.list.concat({ id: '-', name: 'Shared marks' }).forEach(q => {
    const b = mkEl2('button', 'lyrow' + (hidSq.has(q.id) ? '' : ' on')), t = mkEl2('span', '', q.name); if (q.id !== '-') t.dataset.noi18n = '1';
    b.append(t, mkEl2('i')); b.onclick = () => hideSq(q.id, !hidSq.has(q.id)); ll.appendChild(b);
  });
}
function paintSquads(pl) {
  const btn = (t, c, f, ti) => { const b = mkEl2('button', 'sb ' + (c || ''), t); if (ti) b.title = ti; b.onclick = f; return b; };
  const mine = mySq(), lead = !!(SQ.me && SQ.me.leader);
  if (boss() || mine) {
    const r = mkEl2('label', 'srowi sqdraw'), s = mkEl2('select'); fillSq(s, drawSq(), false);
    s.onchange = () => { SQ.draw = s.value; const q = sqOf(s.value); if (q) { color = q.color; paintColor(); } s.blur(); paintSide(true); };
    r.append(mkEl2('span', '', 'New marks belong to'), s); pl.appendChild(r);
  }
  // Presenti (dal canale) uniti a chi e' passato nelle ultime 24 ore (dal database).
  const online = new Map(peers.filter(p => p.mid).map(p => [p.mid, p])), all = [];
  SQ.people.forEach(p => { const o = online.get(p.id), me = p.id === SQ.me.id; if (o || me || isHost) all.push({ id: p.id, name: p.name, squad: sqOf(p.squad) ? p.squad : '', leader: p.leader, editor: p.editor, me, pp: o, off: !o && !me }); });
  peers.filter(p => !p.me && !SQ.people.has(p.mid)).forEach(p => all.push({ id: '', name: p.name, squad: '', pp: p }));
  const person = p => {
    const box = mkEl2('div', 'sqp'), r = mkEl2('div', 'srowi' + (p.off ? ' off' : '')), q = sqOf(p.squad), av = mkEl2('div', 'pav', p.name.slice(0, 1).toUpperCase());
    av.style.background = q ? q.color : '#555'; av.style.color = q ? inkOf(q.color) : '#fff';
    r.append(av, mkEl2('span', 'pn', p.name));
    const role = p.me ? (isHost ? 'Host' : isEditor ? 'Editor' : '') : p.pp && p.pp.role === 'host' ? 'Host' : p.editor || (p.pp && p.pp.role === 'editor') ? 'Editor' : '';
    [p.me ? 'You' : '', p.leader ? 'Leader' : '', role, p.pp && p.pp.lead ? 'Leading' : '', p.off ? 'Offline' : ''].filter(Boolean).forEach(t => r.appendChild(mkEl2('span', 'pr' + (t === 'Leader' ? ' cap' : ''), t)));
    if (p.pp && p.pp.lead && !p.me) r.appendChild(btn(followId === p.pp.id ? 'Stop' : 'Follow', followId === p.pp.id ? 'alt' : '', () => { if (followId === p.pp.id) stopFollow(); else startFollow(p.pp.id); paintSide(true); }));
    const viaLead = !boss() && lead && !p.me && (p.squad === mine || !p.squad);
    if (p.id && (boss() || viaLead)) r.appendChild(btn(SQ.open === p.id ? '▴' : '▾', 'alt', () => { SQ.open = SQ.open === p.id ? '' : p.id; paintSide(true); }, 'Manage'));
    box.appendChild(r);
    if (p.id && SQ.open === p.id && (boss() || viaLead)) {
      const a = mkEl2('div', 'sqact');
      if (boss()) {
        a.appendChild(mkEl2('span', 'pe', 'Move to'));
        const g = mkEl2('div', 'sqmv');
        SQ.list.forEach(s => { const b = btn(letterOf(s), 'sqb' + (s.id === p.squad ? ' cur' : ''), () => moveTo(p.id, s.id), s.name); b.style.background = s.color; b.style.color = inkOf(s.color); b.dataset.noi18n = '1'; b.setAttribute('aria-label', s.name); g.appendChild(b); });
        if (p.squad) g.appendChild(btn('No squad', 'alt', () => moveTo(p.id, '')));
        a.appendChild(g);
        if (p.squad) a.appendChild(btn(p.leader ? 'Remove as leader' : 'Make leader', 'alt', () => sqCall('squad_lead', { target: p.id, yes: !p.leader })));
      } else a.appendChild(p.squad ? btn('Remove from squad', 'alt', () => moveTo(p.id, '')) : btn('Add to my squad', '', () => moveTo(p.id, mine)));
      if (isHost && !p.me) {
        a.appendChild(btn(p.editor ? 'Remove editor' : 'Make editor', 'alt', () => memberAct(p.id, p.editor ? 'viewer' : 'editor')));
        const armed = kickArm.id === p.id && Date.now() - kickArm.t < 3000;
        a.appendChild(btn(armed ? 'Confirm' : 'Kick', armed ? 'warn' : 'alt', () => {
          if (kickArm.id === p.id && Date.now() - kickArm.t < 3000) { kickArm = { id: '', t: 0 }; memberAct(p.id, 'kick'); return; }
          kickArm = { id: p.id, t: Date.now() }; paintSide(true); setTimeout(() => paintSide(true), 3100);
        }));
      }
      box.appendChild(a);
    }
    return box;
  };
  const order = l => l.sort((a, b) => (b.leader || 0) - (a.leader || 0) || (b.me || 0) - (a.me || 0) || (a.off || 0) - (b.off || 0) || a.name.localeCompare(b.name));
  SQ.list.forEach(q => {
    const l = order(all.filter(p => p.squad === q.id)), h = mkEl2('div', 'sqh'); h.style.setProperty('--c', q.color);
    const i = mkEl2('i', '', letterOf(q)); i.style.color = inkOf(q.color); h.appendChild(i);
    if (isHost && SQ.open === '#' + q.id) {
      const n = mkEl2('input'); n.type = 'text'; n.maxLength = 24; n.value = q.name; n.setAttribute('aria-label', 'Squad name'); const cl = mkEl2('input'); cl.type = 'color'; cl.value = q.color; cl.title = 'Color';
      n.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') ok.click(); });
      const ok = btn('Save', '', () => { SQ.open = ''; sqCall('squad_edit', { s: q.id, n: n.value, c: cl.value }); }); h.append(n, cl, ok);
    } else {
      const n = mkEl2('span', 'pn', q.name); h.append(n, mkEl2('span', 'pr', String(l.filter(p => !p.off).length)));
      if (isHost) h.appendChild(btn('✎', 'alt', () => { SQ.open = '#' + q.id; paintSide(true); }, 'Rename'));
      h.appendChild(q.id === mine ? btn('Leave squad', 'alt', () => moveTo(null, '')) : btn('Join squad', mine ? 'alt' : '', () => moveTo(null, q.id)));
    }
    pl.appendChild(h); l.forEach(p => pl.appendChild(person(p)));
  });
  const free = order(all.filter(p => !p.squad));
  if (free.length) { pl.appendChild(mkEl2('div', 'pe', 'Without a squad')); free.forEach(p => pl.appendChild(person(p))); }
  if (isHost && hostPeople && (hostPeople.bans || []).length) {
    pl.appendChild(mkEl2('div', 'pe', 'Kicked'));
    hostPeople.bans.forEach(b => { const r = mkEl2('div', 'srowi off'); r.append(mkEl2('span', 'pn', b.name), btn('Unban', 'alt', () => memberAct(b.id, 'unban'))); pl.appendChild(r); });
  }
}
