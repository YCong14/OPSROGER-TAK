/* Punti d'interesse: categorie, elenco e scheda con la descrizione (anche per i simboli). */
const CATS = [['', 'Point', 'M12 8v8M8 12h8'], ['base', 'Base', 'M5 11l7-6 7 6v8H5z'], ['depot', 'Depot', 'M5 8l7-4 7 4v8l-7 4-7-4zM5 8l7 4 7-4M12 12v8'], ['lz', 'Landing zone', 'M8 5v14M16 5v14M8 12h8'], ['obj', 'Objective', 'M12 4l2.4 5.2 5.6.6-4.2 3.8 1.2 5.6L12 16.4 7 19.2l1.2-5.6L4 9.8l5.6-.6z'], ['danger', 'Danger', 'M12 4v10M12 18.5v.5']];
const catOf = it => CATS.find(k => k[0] === (it.cat || '')) || CATS[0];
const catPath = new Map(); const pathOf = k => { if (!catPath.has(k[0])) catPath.set(k[0], new Path2D(k[2])); return catPath.get(k[0]); };
function wpGlyph(it, cy, r) { // dentro il segnaposto
  const k = catOf(it), ink = inkFor(it.color);
  if (!k[0]) { ctx.beginPath(); ctx.arc(0, cy, r * .38, 0, TAU); ctx.fillStyle = ink; ctx.fill(); return; }
  ctx.save(); ctx.translate(0, cy); const s = r * 1.25 / 24; ctx.scale(s, s); ctx.translate(-12, -12); ctx.lineWidth = 2.8; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = ink; ctx.stroke(pathOf(k)); ctx.restore();
}
let ptCat = ''; try { ptCat = localStorage.getItem('squad-cat') || ''; } catch (e) {} if (!CATS.some(k => k[0] === ptCat)) ptCat = '';
/* barra delle categorie: compare con lo strumento Punto */
const ptBar = elx('div'); ptBar.id = 'ptbar'; $('stage').appendChild(ptBar); ptBar.addEventListener('pointerdown', e => e.stopPropagation());
CATS.forEach(k => { const b = elx('button'); b.type = 'button'; b.innerHTML = svg(k[2]); b.appendChild(elx('span', '', k[1])); b.dataset.k = k[0]; b.onclick = () => { ptCat = k[0]; try { localStorage.setItem('squad-cat', ptCat); } catch (e) {} paintPtBar(); }; ptBar.appendChild(b); });
function paintPtBar() { ptBar.classList.toggle('open', tool === 'wp'); ptBar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.k === ptCat)); }
const _toolPt = setTool; setTool = t => { _toolPt(t); paintPtBar(); };
placeWp = function (p) {
  const base = I18N.t(CATS.find(k => k[0] === ptCat)[1]), used = new Set(items.filter(i => i.type === 'wp' && !planOff(i)).map(i => i.n)); let n = 1; while (used.has(base + ' ' + n)) n++;
  const it = { id: uuid(), type: 'wp', color, n: (base + ' ' + n).slice(0, 24), x: p[0], y: p[1] }; if (ptCat) it.cat = ptCat;
  if (hidL.has('wp')) toggleLayer('wp'); hidPt.delete('c:' + ptCat);
  items.push(it); record({ t: 'add', it }); pushAdd(it); save(); setTool('pan'); sel = it; draw(); paintSide(true);
};
function hidePt(k, on) { if (on) hidPt.add(k); else hidPt.delete(k); try { localStorage.setItem('squad-hidpt', JSON.stringify([...hidPt].slice(-300))); } catch (e) {} draw(); paintSide(true); }

/* segnalino "i" sui segni che hanno una descrizione */
const _drawAllPt = drawAll;
drawAll = function () {
  _drawAllPt();
  items.forEach(it => {
    if (!it.desc || (it.type !== 'wp' && it.type !== 'sym') || hiddenIt(it)) return;
    const b = bbox(it), r = Math.min(7 / v.s, Math.max(symS() * .3, 3.5 / v.s));
    ctx.save(); ctx.translate(b[0], b[3]); ctx.rotate(-v.r); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = r * .2; ctx.strokeStyle = '#111'; ctx.stroke();
    if (r * v.s > 4) { ctx.fillStyle = '#111'; ctx.font = `700 ${r * 1.4}px "IBM Plex Sans", system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('i', 0, r * .08); } ctx.restore();
  });
};

/* scheda del segno: si modifica se e' mio, altrimenti si legge */
const card = elx('div'); card.id = 'card'; $('stage').appendChild(card); card.addEventListener('pointerdown', e => e.stopPropagation()); card.addEventListener('wheel', e => e.stopPropagation());
let peek = null, cardSig = '';
const hasCard = it => it && (it.type === 'wp' || it.type === 'sym');
function peekAt(it) { peek = hasCard(it) ? it : null; }
function cardEdit(it, key, val) {
  if (!items.includes(it) || lockedOut() || (it[key] || '') === val) return;
  if (isBad(val)) { toast('That text is not allowed'); cardSig = ''; draw(); return; }
  const before = clone(it); if (val) it[key] = val; else delete it[key];
  record({ t: 'mod', it, before }); pushUpd(it); save(); draw(); paintSide(true);
}
function paintCard() {
  if (peek && (!items.includes(peek) || hiddenIt(peek) || sel)) peek = null;
  const it = tool === 'pan' && !multi.length ? (hasCard(sel) ? sel : peek) : null, edit = !!it && it === sel && !ro() && mayEdit(it);
  const q = it && room && SQ.on && sqOf(it.sq), sig = it ? [it.id, it.n, it.cat, it.desc, edit, q && q.name].join('|') : '';
  if (sig === cardSig) return;
  if (it && card.dataset.id === it.id && card.contains(document.activeElement) && edit) return; // sto scrivendo
  if (card.contains(document.activeElement)) document.activeElement.blur();
  cardSig = sig; card.classList.toggle('open', !!it); card.textContent = ''; card.dataset.id = it ? it.id : ''; if (!it) return;
  const h = elx('div', 'cdh');
  if (it.type === 'wp' && edit) { const n = elx('input'); n.type = 'text'; n.maxLength = 24; n.value = it.n; n.setAttribute('aria-label', 'Name'); n.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') n.blur(); }); n.onchange = () => { const t = n.value.trim(); if (t) cardEdit(it, 'n', t); else n.value = it.n; }; h.appendChild(n); }
  else h.appendChild(it.type === 'wp' ? elx('span', 'pn', it.n) : elx('span', 'pt', 'Symbol'));
  const x = elx('button', 'u-x', '✕'); x.title = 'Close'; x.onclick = () => { peek = null; sel = null; draw(); }; h.appendChild(x); card.appendChild(h);
  if (it.type === 'wp') {
    if (edit) { const s = elx('select'); s.setAttribute('aria-label', 'Category'); CATS.forEach(k => { const o = elx('option', '', k[1]); o.value = k[0]; s.appendChild(o); }); s.value = catOf(it)[0]; s.onchange = () => { s.blur(); cardEdit(it, 'cat', s.value); }; card.appendChild(s); }
    else card.appendChild(elx('div', 'pe', catOf(it)[1]));
  }
  if (q) { const d = elx('div', 'pn sqn', q.name); d.style.setProperty('--c', q.color); card.appendChild(d); }
  if (edit) { const t = elx('textarea'); t.maxLength = 500; t.rows = 3; t.placeholder = 'Add a description…'; t.value = it.desc || ''; t.setAttribute('aria-label', 'Description'); t.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') t.blur(); }); t.onchange = () => cardEdit(it, 'desc', t.value.trim()); card.appendChild(t); }
  else if (it.desc) card.appendChild(elx('div', 'gc cdt', it.desc)); else card.appendChild(elx('div', 'pe', 'No description'));
}
const _drawPt = draw; draw = function () { _drawPt(); paintCard(); };

/* elenco nel pannello: per categoria, con conteggio e occhio */
const EYE = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6', EYE0 = EYE + 'M4 4l16 16';
function paintPoints(wl, wps) {
  const btn = (t, cls, f, ti) => { const b = elx('button', 'sb ' + cls, t); if (ti) b.title = ti; b.onclick = f; return b; };
  const eye = (k, off) => { const b = btn('', 'alt eye' + (off ? ' off' : ''), () => hidePt(k, !off), off ? 'Show' : 'Hide'); b.innerHTML = svg(off ? EYE0 : EYE); return b; };
  if (!wps.length) wl.appendChild(elx('div', 'pe', 'No points yet. Choose the Point tool and click the map.'));
  CATS.slice(1).concat([CATS[0]]).forEach(k => {
    const l = wps.filter(w => catOf(w) === k).sort((a, b) => a.n.localeCompare(b.n, undefined, { numeric: true })); if (!l.length) return;
    const off = hidPt.has('c:' + k[0]), h = elx('div', 'pth'); h.innerHTML = svg(k[2]); h.append(elx('span', 'pt', k[1]), elx('span', 'pr', String(l.length)), eye('c:' + k[0], off)); wl.appendChild(h);
    l.forEach(w => {
      const o = off || hidPt.has(w.id), r = elx('div', 'srowi' + (o ? ' off' : '')), d = elx('i', 'dot'); d.style.background = w.color; const n = elx('button', 'ptn'); n.appendChild(elx('span', 'pn', w.n)); if (w.desc) n.appendChild(elx('small', 'gc', w.desc)); n.title = 'Open';
      n.onclick = () => { if (o) { hidPt.delete(w.id); hidePt('c:' + k[0], false); } closeSide(); centerOn([w.x, w.y], true); setTool('pan'); if (mayEdit(w)) sel = w; else { sel = null; peekAt(w); } draw(); };
      r.append(d, n); if (grid) r.appendChild(elx('span', 'gc', fmt8(toGrid([w.x, w.y]))));
      r.appendChild(eye(w.id, hidPt.has(w.id)));
      if (mayEdit(w) && !ro()) r.appendChild(btn('✕', 'alt', () => { const i = items.indexOf(w); if (i > -1) { record({ t: 'del', it: w, i }); items.splice(i, 1); pushDel([w.id]); save(); draw(); paintSide(true); } }, 'Delete'));
      wl.appendChild(r);
    });
  });
}
