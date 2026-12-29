/* Piani e posizione "Sono qui". Lo stato PL sta in core.js. */
const elx = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const planName = id => (PL.list.find(p => p.id === id) || PL.list[0]).name;
const planBoss = () => !room || (boss() && !PL.missing && !ro());
function cleanPlans(l) {
  const out = [];
  (Array.isArray(l) ? l : []).slice(0, 8).forEach(p => { if (p && typeof p.id === 'string' && /^[a-z0-9]{1,8}$/.test(p.id) && typeof p.name === 'string' && p.name.trim() && !out.some(q => q.id === p.id)) out.push({ id: p.id, name: isBad(p.name) ? 'Piano' : p.name.trim().slice(0, 24) }); });
  return out.length ? out : [{ id: 'a', name: 'Piano A' }];
}
function setPlans(list, live, cur) { PL.list = cleanPlans(list); PL.live = PL.list.some(p => p.id === live) ? live : PL.list[0].id; PL.cur = PL.list.some(p => p.id === cur) ? cur : PL.live; paintPlan(); }
function resetPlans() { PL.missing = false; setPlans(null); }
function viewPlan(id) {
  if (!PL.list.some(p => p.id === id)) return;
  PL.cur = id; sel = null; multi = []; meas = null; paintPlan(); save(); draw(); paintSide(true);
}
// Dal database: elenco dei piani e quale l'host sta mostrando.
function roomPlans(r, first) {
  if (!('plans' in r)) { PL.missing = true; if (first) setPlans(null); return; }
  PL.missing = false;
  // piano eliminato: via i suoi segni anche qui, senza aspettare gli avvisi uno per uno
  const next = new Set(cleanPlans(r.plans).map(p => p.id)), gone = PL.list.filter(p => !next.has(p.id)).map(p => p.id);
  if (!first && gone.length) { const out = new Set(items.filter(it => it.k !== 'map' && !meta(it) && gone.includes(planOf(it)) && !outbox.has(it.id))); if (out.size) { out.forEach(it => srv.delete(it.id)); items = items.filter(it => !out.has(it)); clearHist(); } }
  const was = PL.live, cur = PL.cur; setPlans(r.plans, r.plan, first ? r.plan : cur);
  if (!first && PL.live !== was && PL.cur !== PL.live) { viewPlan(PL.live); toast('Now showing: ' + planName(PL.live)); }
  if (first || PL.cur !== cur) { sel = null; multi = []; draw(); paintSide(true); }
}
async function planCall(fn, args, then) {
  const code = room, r = await run(db().rpc(fn, Object.assign({ r: room }, args)));
  if (room !== code) return false;
  if (r.error) { toast(transient(r) ? 'Could not reach the server' : r.error.message); return false; }
  if (then) then(); return true;
}
const putPlans = (list, live, cur) => room ? planCall('plan_set', { l: list, p: live }, () => { setPlans(list, live, cur); }) : (setPlans(list, live, cur), Promise.resolve(true));
let planEdit = '', planArm = '';
async function newPlan(copy) {
  if (PL.list.length >= 8) return toast('Plan limit reached (8)');
  let i = 0, nm; do { nm = 'Piano ' + String.fromCharCode(65 + i++); } while (PL.list.some(p => p.name === nm));
  const from = PL.cur, id = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  const src = copy ? items.filter(it => it.k !== 'map' && !meta(it) && planOf(it) === from) : [];
  if (!await putPlans(PL.list.concat({ id, name: nm }), PL.live, id)) return;
  if (src.length) {
    const ids = new Map(src.map(it => [it.id, uuid()]));
    const l = src.map(it => { const n = clone(it); n.id = ids.get(it.id); ['ca', 'cb'].forEach(k => { if (n[k]) n[k] = ids.get(n[k]) || n[k]; }); return n; });
    PL.cur = id; items.push(...l); record({ t: 'import', list: l }); pushAdd(l);
  }
  viewPlan(id); planEdit = id; paintPlanMenu();
}
async function dropPlan(id) {
  if (PL.list.length < 2) return;
  const rest = PL.list.filter(p => p.id !== id), live = PL.live === id ? rest[0].id : PL.live, cur = PL.cur === id ? live : PL.cur;
  const mine = items.filter(it => it.k !== 'map' && !meta(it) && planOf(it) === id);
  if (room && !await planCall('plan_del', { p: id })) return;
  if (room) mine.forEach(it => { outbox.delete(it.id); srv.delete(it.id); });
  items = items.filter(it => !mine.includes(it)); clearHist();
  setPlans(rest, live, cur); viewPlan(PL.cur); paintPlanMenu();
}
/* pulsante in alto e menu dei piani */
const planPill = elx('button'); planPill.id = 'planPill'; planPill.type = 'button'; planPill.title = 'Plans'; planPill.setAttribute('aria-haspopup', 'true');
planPill.append(elx('span', 'pn'), elx('b', '', '▾')); $('title').after(planPill);
const planMenu = elx('div'); planMenu.id = 'planMenu'; $('stage').appendChild(planMenu);
[planPill, planMenu].forEach(e => e.addEventListener('pointerdown', x => x.stopPropagation()));
planPill.onclick = () => { planEdit = planArm = ''; planMenu.classList.toggle('open'); paintPlanMenu(); };
c.addEventListener('pointerdown', () => planMenu.classList.remove('open'));
function paintPlan() { planPill.firstChild.textContent = planName(PL.cur); planPill.classList.toggle('off', !!room && PL.cur !== PL.live); paintPlanMenu(); }
function paintPlanMenu() {
  if (!planMenu.classList.contains('open')) return;
  planMenu.textContent = '';
  const btn = (t, cls, f, ti) => { const b = elx('button', 'sb ' + cls, t); if (ti) b.title = ti; b.onclick = f; return b; };
  PL.list.forEach(p => {
    const r = elx('div', 'plrow' + (p.id === PL.cur ? ' on' : ''));
    if (planEdit === p.id) {
      const i = elx('input'); i.type = 'text'; i.maxLength = 24; i.value = p.name; i.setAttribute('aria-label', 'Plan name');
      const ok = () => { const n = i.value.trim(); planEdit = ''; if (!n || n === p.name) return paintPlanMenu(); if (isBad(n)) { toast('That name is not allowed'); return paintPlanMenu(); } putPlans(PL.list.map(q => q.id === p.id ? { id: q.id, name: n } : q), PL.live, PL.cur).then(() => { save(); paintPlanMenu(); }); };
      i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') ok(); if (e.key === 'Escape') { planEdit = ''; paintPlanMenu(); } });
      r.append(i, btn('Save', '', ok)); planMenu.appendChild(r); setTimeout(() => { i.focus(); i.select(); }, 0); return;
    }
    const n = elx('button', 'plname'); n.append(elx('span', 'pn', p.name)); if (room && p.id === PL.live) n.appendChild(elx('small', '', 'Shown to all'));
    n.onclick = () => { viewPlan(p.id); if (!planBoss()) planMenu.classList.remove('open'); }; r.appendChild(n);
    if (planBoss()) {
      if (room && p.id !== PL.live) r.appendChild(btn('Show to all', '', () => putPlans(PL.list, p.id, p.id).then(ok => { if (ok) viewPlan(p.id); })));
      r.appendChild(btn('✎', 'alt', () => { planEdit = p.id; paintPlanMenu(); }, 'Rename'));
      if (PL.list.length > 1) r.appendChild(btn(planArm === p.id ? 'Delete?' : '✕', planArm === p.id ? 'warn' : 'alt', () => { if (planArm === p.id) { planArm = ''; dropPlan(p.id); return; } planArm = p.id; paintPlanMenu(); setTimeout(() => { if (planArm === p.id) { planArm = ''; paintPlanMenu(); } }, 3000); }, 'Delete plan'));
    }
    planMenu.appendChild(r);
  });
  if (room && PL.missing && isHost) planMenu.appendChild(elx('div', 'pe', 'To use plans, run 003-piani.sql in Supabase'));
  if (planBoss() && PL.list.length < 8) { const f = elx('div', 'plnew'); f.append(btn('New empty plan', '', () => newPlan(false)), btn('Copy this plan', 'alt', () => newPlan(true))); planMenu.appendChild(f); }
}

/* ---------- "Sono qui": viaggia con la presenza, sparisce quando si esce ---------- */
let here = null;
function dropHere() { if (!here) return; here = null; trackMe(); toast('Position removed'); draw(); }
function placeHere(p) {
  if (!room) { toast('Join a room to share your position'); setTool('pan'); return; }
  here = { x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10, t: Date.now() };
  trackMe(); setTool('pan'); draw();
}
// Finche' sono visibile resta in basso una barretta con il pulsante per togliersi.
const hereBar = elx('div'); hereBar.id = 'herebar'; hereBar.setAttribute('role', 'status');
{ const b = elx('button', '', 'Remove my position'); b.type = 'button'; b.onclick = dropHere; hereBar.append(elx('span', '', 'The squad can see where you are'), b); }
$('stage').appendChild(hereBar); hereBar.addEventListener('pointerdown', e => e.stopPropagation());
function paintHere() { hereBar.classList.toggle('open', !!(room && here)); }
const okHere = h => h && num(h.x) && num(h.y) && Math.abs(h.x) < 1e6 && Math.abs(h.y) < 1e6 && num(h.t) ? { x: h.x, y: h.y, t: h.t } : null;
const agoTxt = t => { const m = Math.floor(Math.max(0, Date.now() - t) / 60000); return m < 1 ? '' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h'; };
const _drawHere = draw;
draw = function () {
  _drawHere(); paintHere();
  if (!room || hidL.has('here')) return;
  const l = peers.filter(p => !p.me && p.here).map(p => ({ h: p.here, n: p.name, mid: p.mid })); if (here) l.push({ h: here, n: myNick, mid: myMid, me: true });
  if (!l.length) return;
  const k = dpr, co = Math.cos(v.r), sn = Math.sin(v.r);
  l.forEach(q => {
    const x = v.x + v.s * (co * q.h.x - sn * q.h.y), y = v.y + v.s * (sn * q.h.x + co * q.h.y), m = SQ.people.get(q.mid), sq = sqOf(q.mid === myMid && SQ.me ? SQ.me.squad : m && m.squad), col = sq ? sq.color : '#ddd', ago = agoTxt(q.h.t);
    ctx.save(); ctx.setTransform(k, 0, 0, k, k * x, k * y);
    ctx.globalAlpha = Date.now() - q.h.t > 6e5 ? .55 : 1; // vecchia di oltre 10 minuti
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fillStyle = 'rgba(20,20,22,.55)'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.font = '600 12px "IBM Plex Sans", system-ui, sans-serif'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    const t = (q.me ? I18N.t('You') : q.n) + (ago ? ' · ' + ago : ''); ctx.lineWidth = 3.5; ctx.strokeStyle = '#000'; ctx.lineJoin = 'round'; ctx.strokeText(t, 17, 0); ctx.fillStyle = '#fff'; ctx.fillText(t, 17, 0);
    ctx.restore();
  });
};
setInterval(() => { if (room && (here || peers.some(p => p.here))) draw(); }, 30000);
paintPlan(); // il nome del piano si vede da subito
