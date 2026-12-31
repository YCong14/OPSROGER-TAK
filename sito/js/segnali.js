/* Simboli militari dentro OPSROGER Radio. Li tiene il server della radio, che conosce i ruoli e decide chi vede cosa:
   HOST e Comando li mettono e li vedono tutti; quelli dei JTAC aspettano la conferma. Con la mappa aperta da sola tutto questo resta spento. */
window.SIG = (function () {
  const FRESCO = 10 * 60000, S = { on: false, role: '', list: [], skew: 0 }, tr = t => I18N.t(t);
  const boss = () => S.role === 'host' || S.role === 'comando', jt = () => S.role === 'jtac', can = () => boss() || jt();
  const dico = m => { if (window.parent !== window) window.parent.postMessage(Object.assign({ opsr: 'sig' }, m), '*'); };
  const now = () => Date.now() + S.skew;

  /* ---- che mappa e' questa: proporzioni piu' un'impronta di 64 punti, cosi' vale anche se l'immagine e' stata rimpicciolita ---- */
  let mi = null, mk = null;
  function mapId() {
    if (!img) return null; if (mi === img) return mk; let f = '';
    try {
      const k = document.createElement('canvas'); k.width = 9; k.height = 8; const x = k.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, 9, 8);
      const d = x.getImageData(0, 0, 9, 8).data, g = i => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; let b = '';
      for (let r = 0; r < 8; r++) for (let q = 0; q < 8; q++) b += g(r * 9 + q) > g(r * 9 + q + 1) ? 1 : 0;
      for (let i = 0; i < 64; i += 4) f += parseInt(b.slice(i, i + 4), 2).toString(16);
    } catch (e) {}
    const p = mapPreset(altKey()); mi = img; mk = { w: img.width, h: img.height, f, n: p ? p.name.replace(/ \(.*/, '') : name }; return mk;
  }
  const bits = (a, b) => { let n = 0; for (let i = 0; i < 16; i++) { let q = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (q) { n += q & 1; q >>= 1; } } return n; };
  const qui = s => { const m = mapId(), k = s.map; if (!m || !k) return false; if (!m.f || !k.f) return m.w === k.w && m.h === k.h; return Math.abs(m.w / m.h - k.w / k.h) < .01 && bits(m.f, k.f) <= 8; };

  const list = () => S.on && img && !hidL.has('sym') ? S.list.filter(s => qui(s) && !(s.st === 'ok' && S.list.some(q => q.rep === s.id && q.mine))) : [];
  const itOf = s => { if (!s.it) s.it = { id: s.id, type: 'sym', sig: s, o: {} }; s.it.sidc = s.sidc; s.it.std = s.std; s.it.x = s.x * img.width; s.it.y = s.y * img.height; return s.it; };
  // Non invecchiano le cose che stanno ferme: luoghi, mine, IED, mezzi abbattuti e simboli amici.
  const fermo = s => s.sidc.slice(4, 6) === '20' || /^(15210100|40110300|40110600)$/.test(s.sidc.slice(4, 6) + s.sidc.slice(10, 16)) || s.sidc[6] === '4' || s.sidc[3] === '3';
  const eta = s => Math.max(0, now() - s.seen), vecchio = s => s.st === 'ok' && !fermo(s) && eta(s) > FRESCO;
  const fa = t => { const m = Math.floor(Math.max(0, now() - t) / 60000), it = I18N.lang === 'it'; const q = m < 1 ? '' : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60 ? m % 60 + ' min' : ''); return !q ? (it ? 'adesso' : 'just now') : it ? q.trim() + ' fa' : q.trim() + ' ago'; };
  const nome = s => { const [n, a] = symName(s.sidc); let t = n; if (n === 'Symbol') { const g = ((window.SYMDATA || {})[s.std] || {})[s.sidc.slice(4, 6)], e = g && g.i.find(q => q[0] === s.sidc.slice(10, 16)); if (e) t = e[1].split(' / ').pop(); } return [tr(t).replace(/\u00AD/g, ''), tr(a), s.sidc[6] === '4' ? tr('Destroyed') : s.sidc[6] === '3' ? tr('Disabled') : '']; };

  /* ---- disegno: ctx gia' girato e centrato sul simbolo; R = meta' del simbolo ---- */
  const nuovi = new Map();
  function segno(o, s, R) {
    const w = s.st === 'wait', t = nuovi.get(s.id), d = t ? performance.now() - t : 9e9;
    if (d < 5000) { const k = d % 1250 / 1250; o.beginPath(); o.arc(0, 0, R * (1 + k * 1.6), 0, TAU); o.lineWidth = R * .14; o.strokeStyle = `rgba(212,175,90,${1 - k})`; o.stroke(); }
    if (w || aperto === s.id) { o.beginPath(); o.arc(0, 0, R * 1.35, 0, TAU); o.lineWidth = R * .12; if (w) o.setLineDash([R * .34, R * .22]); o.strokeStyle = w ? '#d4af5a' : '#fff'; o.stroke(); o.setLineDash([]); }
    const l = [s.n > 1 ? '×' + s.n : '', s.sure ? '' : '?', vecchio(s) ? Math.floor(eta(s) / 60000) + '′' : ''].filter(Boolean).join(' '); if (!l) return;
    o.font = `700 ${R * .72}px "IBM Plex Sans", system-ui, sans-serif`; o.textAlign = 'center'; o.textBaseline = 'top'; o.lineWidth = R * .22; o.lineJoin = 'round'; o.strokeStyle = '#000'; o.strokeText(l, 0, R * .95); o.fillStyle = w ? '#f1d68f' : '#fff'; o.fillText(l, 0, R * .95);
  }
  const raggio = () => Math.max(symS() * .55, 11 / v.s);
  const _all = drawAll; drawAll = function () {
    _all(); if (flat3) return;
    list().forEach(s => { const it = itOf(s), R = raggio(); ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(-v.r); ctx.globalAlpha = vecchio(s) ? .5 : 1; drawSym(ctx, it, 0, 0, R / .55); segno(ctx, s, R); ctx.restore(); });
  };
  let anim = 0; const batti = () => { anim = 0; const t = performance.now(); for (const [k, q] of nuovi) if (t - q > 5000) nuovi.delete(k); draw(); if (typeof ask3 === 'function') ask3(); if (nuovi.size) anim = requestAnimationFrame(batti); };

  /* ---- scheda: passando il mouse si legge, cliccando si decide ---- */
  const box = elx('div'); box.id = 'sigcard'; const coda = elx('div'); coda.id = 'sigbox'; $('stage').append(coda, box);
  [box, coda].forEach(e => { e.addEventListener('pointerdown', q => q.stopPropagation()); e.addEventListener('wheel', q => q.stopPropagation()); e.addEventListener('keydown', q => { if (q.target.matches('input') && q.key !== 'Escape') q.stopPropagation(); }); }); // fuori dalla nota il tasto per parlare deve funzionare
  let aperto = '', mira = '', bozza = null, sposta = '', firma = '';
  const trova = id => S.list.find(s => s.id === id) || null;
  const raw = e => { e.dataset.noi18n = '1'; return e; };
  const bt = (t, f, c) => { const b = elx('button', 'sb ' + (c || ''), t); b.type = 'button'; b.onclick = f; return b; };
  const riga = (a, b) => { const d = elx('div', 'sgr'); d.append(elx('span', 'pe', a), raw(elx('b', '', b))); return d; };
  function testa(s, chiudi) {
    const h = elx('div', 'sgh'), [n, a, c] = nome(s), t = raw(elx('div', 'sgn')); t.append(elx('b', '', n + (s.n > 1 ? ' ×' + s.n : '')), elx('span', '', [a, c].filter(Boolean).join(' · ')));
    h.append(thumb(44, 38, (x, w, q) => drawThumb(x, { sidc: s.sidc, std: s.std, o: {} }, w, q)), t); if (chiudi) { const x = elx('button', 'u-x', '✕'); x.title = 'Close'; x.onclick = chiudi; h.append(x); } return h;
  }
  const dati = (s, mod) => { // mod: sotto c'e' il modulo, che mostra gia' nota e certezza
    const d = elx('div', 'sgd'); d.append(riga('Placed by', s.by), riga('When', fa(s.at)));
    d.append(riga('Source', tr(s.sat ? 'Our satellite' : 'JTAC on the ground')));
    if (s.st === 'wait') d.append(elx('div', 'sgw', s.rep ? 'Change waiting for Command' : 'Waiting for Command')); else if (!s.sat && s.ok) d.append(riga('Confirmed by', s.ok));
    if (!s.sure && !mod) d.append(elx('div', 'pe', 'Probable, not certain'));
    if (s.seen - s.at > 60000) d.append(riga('Last seen', fa(s.seen))); if (vecchio(s)) d.append(elx('div', 'sgw', 'Old: it may have moved'));
    if (s.note && !mod) d.append(raw(elx('div', 'sgt', s.note))); return d;
  };
  // quanti, sicuro o probabile, nota
  function modulo(s, salva) {
    const f = elx('div', 'sgf'), q = elx('div', 'sgq'), n = raw(elx('output', '', '×' + s.n)), set = k => { s.n = Math.min(99, Math.max(1, s.n + k)); n.textContent = '×' + s.n; salva({ n: s.n }); };
    const me = bt('−', () => set(-1)), pi = bt('+', () => set(1)); me.setAttribute('aria-label', 'Fewer'); pi.setAttribute('aria-label', 'More'); q.append(elx('span', 'pe', 'How many'), me, n, pi);
    const c = elx('div', 'u-seg'); [[true, 'Certain'], [false, 'Probable']].forEach(([k, t]) => { const b = elx('button', s.sure === k ? 'on' : '', t); b.type = 'button'; b.style.setProperty('--k', '#d4af5a'); b.style.setProperty('--i', '#111'); b.setAttribute('aria-pressed', s.sure === k); b.onclick = () => { s.sure = k; c.querySelectorAll('button').forEach((x, i) => { x.classList.toggle('on', !i === k); x.setAttribute('aria-pressed', !i === k); }); salva({ sure: k }); }; c.append(b); });
    const t = elx('input'); t.type = 'text'; t.maxLength = 80; t.placeholder = 'Note: what it is doing, where it is going'; t.value = s.note; t.setAttribute('aria-label', 'Note'); t.onchange = () => { if (isBad(t.value)) { t.value = ''; return toast('That text is not allowed'); } s.note = t.value.trim(); salva({ note: s.note }); };
    f.append(q, c, t); return f;
  }
  const chiudi = () => { aperto = ''; bozza = null; firma = ''; dipingi(); draw(); };
  const MOTIVI = ['Not confirmed', 'Wrong position', 'Already reported'];
  let rifiuto = '';
  function azioni(s) {
    const r = elx('div', 'sgb'), manda = m => dico(Object.assign({ id: s.id }, m)), prop = () => { if (jt() && s.st === 'ok') toast('Sent to Command'); };
    if (boss() && s.st === 'wait') {
      if (rifiuto === s.id) { r.append(elx('div', 'pe', 'Why?')); MOTIVI.forEach(t => r.append(bt(t, () => { rifiuto = ''; manda({ act: 'no', why: t }); chiudi(); }))); r.append(bt('Back', () => { rifiuto = ''; firma = ''; dipingi(); }, 'alt')); return r; }
      r.append(bt('Confirm', () => { manda({ act: 'ok' }); chiudi(); }, 'si'), bt('Reject', () => { rifiuto = s.id; firma = ''; dipingi(); }, 'no'));
    } else if (s.st === 'ok') r.append(bt('Still there', () => { manda({ act: 'seen' }); prop(); if (jt()) chiudi(); }));
    r.append(bt('Move', () => { sposta = s.id; box.classList.remove('open'); toast('Click the new position. Esc cancels.'); cur3(); }));
    const giu = s.sidc[6] === '4'; r.append(bt(giu ? 'Set active' : 'Set destroyed', () => { manda({ act: 'edit', sidc: s.sidc.slice(0, 6) + (giu ? '0' : '4') + s.sidc.slice(7) }); prop(); if (jt() && s.st === 'ok') chiudi(); }));
    if (boss() || s.st === 'wait') r.append(bt(boss() ? 'Remove' : 'Withdraw', () => { manda({ act: 'del' }); chiudi(); }, 'alt'));
    return r;
  }
  const puo = s => boss() || (jt() && (s.st === 'ok' || s.mine));
  function colloca(px, py) { // vicino al simbolo, senza uscire dallo schermo; sul telefono sta in basso (CSS)
    if (innerWidth <= 760) { box.style.left = box.style.top = ''; return; }
    const R = $('stage').getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight; let x = px - R.left + 24, y = py - R.top - 30; if (x + w > R.width - 8) x = px - R.left - w - 24; box.style.left = Math.max(8, x) + 'px'; box.style.top = Math.max(8, Math.min(R.height - h - 8, y)) + 'px';
  }
  function punto(s) { // dov'e' il simbolo sullo schermo
    const R = c.getBoundingClientRect(); if (T3.on) { const q = (T3.spots || []).find(q => q.it.id === s.id); return q ? [R.left + q.x, R.top + q.y] : [R.left + R.width / 2, R.top + R.height / 2]; }
    const X = s.x * img.width, Y = s.y * img.height, a = Math.cos(v.r), b = Math.sin(v.r); return [R.left + v.x + v.s * (a * X - b * Y), R.top + v.y + v.s * (b * X + a * Y)];
  }
  function dipingi() {
    const s = bozza || trova(aperto) || trova(mira), solo = !!s && !bozza && s.id !== aperto; if (aperto && !trova(aperto)) aperto = '';
    if (!s || sposta || !img) { box.classList.remove('open'); firma = ''; return; }
    const g = [s.id, solo, S.role, s.st, s.x, s.y, s.sidc, s.n, s.sure, s.note, s.seen, s.ok, Math.floor(now() / 30000), rifiuto === s.id, I18N.lang].join('|'); if (g === firma) return;
    if (!solo && box.dataset.id === (s.id || '-') && box.contains(document.activeElement) && document.activeElement.matches('input')) return; // sto scrivendo la nota
    firma = g; box.dataset.id = s.id || '-'; box.textContent = ''; box.classList.toggle('solo', solo); box.append(testa(s, solo ? null : chiudi));
    if (bozza) { box.append(modulo(bozza, () => {})); const r = elx('div', 'sgb'); r.append(bt('Report to Command', () => { const t = box.querySelector('input'); if (t) t.onchange(); dico({ act: 'add', map: mapId(), x: bozza.x, y: bozza.y, sidc: bozza.sidc, std: bozza.std, n: bozza.n, sure: bozza.sure, note: bozza.note }); toast('Sent to Command'); chiudi(); }, 'si'), bt('Cancel', chiudi, 'alt')); box.append(r); }
    else { const mod = !solo && puo(s) && (boss() || s.st === 'wait'); box.append(dati(s, mod)); if (!solo && puo(s)) { if (mod) box.append(modulo(s, m => dico(Object.assign({ act: 'edit', id: s.id }, m)))); box.append(azioni(s)); } }
    box.classList.add('open'); colloca(...punto(s));
  }

  /* ---- elenco da verificare ---- */
  let codaF = '';
  function dipingiCoda() {
    const w = S.on && can() ? S.list.filter(s => s.st === 'wait' && (boss() || s.mine)) : [], altre = {}; if (S.on && img) S.list.forEach(s => { if (!qui(s)) altre[s.map.n || '?'] = (altre[s.map.n || '?'] || 0) + 1; }); else if (S.on) S.list.forEach(s => { altre[s.map.n || '?'] = (altre[s.map.n || '?'] || 0) + 1; });
    const g = JSON.stringify([w.map(s => [s.id, s.sidc, s.n, s.by, qui(s)]), altre, S.role, Math.floor(now() / 30000), I18N.lang, !!img]); if (g === codaF) return; codaF = g;
    coda.textContent = ''; const nA = Object.keys(altre); coda.classList.toggle('open', !!w.length || !!nA.length); if (!w.length && !nA.length) return;
    if (w.length) { const h = elx('div', 'sgc'); h.append(elx('span', '', boss() ? 'To verify' : 'Waiting for Command'), raw(elx('b', '', w.length))); coda.append(h); }
    w.sort((a, b) => a.at - b.at).slice(0, 6).forEach(s => {
      const r = elx('div', 'sgi'), k = elx('button', 'sgk'); k.type = 'button'; const [n, a] = nome(s), t = raw(elx('span')); t.append(elx('b', '', n + (s.n > 1 ? ' ×' + s.n : '') + (s.sure ? '' : ' ?')), elx('i', '', s.by + ' · ' + fa(s.at)));
      k.append(thumb(34, 30, (x, q, z) => drawThumb(x, { sidc: s.sidc, std: s.std, o: {} }, q, z)), t); k.title = 'Show on the map'; k.onclick = () => { if (!qui(s)) return toast('This one is on another map'); if (T3.on) { const m = mx3(); T3.cam.x = s.x * img.width / m; T3.cam.y = s.y * img.height / m; ask3(); } else centerOn([s.x * img.width, s.y * img.height], true); aperto = s.id; firma = ''; setTimeout(() => { dipingi(); draw(); }, 60); };
      r.append(k); if (boss()) { const y = bt('✓', () => dico({ act: 'ok', id: s.id }), 'si'); y.title = 'Confirm'; y.setAttribute('aria-label', 'Confirm'); r.append(y); } coda.append(r);
    });
    if (w.length > 6) coda.append(raw(elx('div', 'pe', '+' + (w.length - 6))));
    nA.forEach(n => coda.append(raw(elx('div', 'pe', (I18N.lang === 'it' ? `Simboli su ${n}: ${altre[n]}. Apri quella mappa per vederli.` : `Symbols on ${n}: ${altre[n]}. Open that map to see them.`)))));
  }

  /* ---- mouse e dito, in 2D e in 3D ---- */
  function sotto(e) {
    if (!S.on || !img) return null;
    if (T3.on) { const q = spot3(e); return q && q.it.sig ? trova(q.it.id) : null; }
    const p = world(e), R = raggio() * 1.1 + (e.pointerType === 'touch' ? 8 / v.s : 0); return list().filter(s => Math.hypot(s.x * img.width - p[0], s.y * img.height - p[1]) < R).pop() || null;
  }
  const cur3 = () => { const k = sposta ? 'crosshair' : ''; c.style.cursor = k; ov3.style.cursor = k; };
  let giu = null;
  [c, ov3].forEach(el => {
    el.addEventListener('pointerdown', e => { giu = e.button === 0 && tool === 'pan' ? [e.clientX, e.clientY] : null; }, true);
    el.addEventListener('pointermove', e => { if (e.pointerType === 'touch' || e.buttons || !S.on) return; const s = tool === 'pan' && !sposta ? sotto(e) : null, id = s ? s.id : ''; if (id !== mira) { mira = id; if (!sposta) el.style.cursor = id ? 'pointer' : ''; firma = ''; dipingi(); } });
    el.addEventListener('pointerleave', () => { if (mira) { mira = ''; dipingi(); } });
    el.addEventListener('pointerup', e => {
      const t = giu && Math.hypot(e.clientX - giu[0], e.clientY - giu[1]) < 6; giu = null; if (!t || !S.on || tool !== 'pan') return;
      if (sposta) { const q = T3.on ? pick3(e) : world(e), s = trova(sposta); sposta = ''; cur3(); if (!s || !q) return; const x = q[0] / img.width, y = q[1] / img.height; if (x < 0 || y < 0 || x > 1 || y > 1) return toast('Click on the map'); dico({ act: 'edit', id: s.id, x, y }); if (jt() && s.st === 'ok') { toast('Sent to Command'); chiudi(); } return; }
      const s = sotto(e); if (s) { aperto = s.id; bozza = null; rifiuto = ''; firma = ''; sel = null; multi = []; dipingi(); draw(); } else if (aperto || bozza) chiudi();
    });
  });
  addEventListener('keydown', e => { if (e.key !== 'Escape' || !(sposta || aperto || bozza)) return; if (sposta) { sposta = ''; cur3(); firma = ''; dipingi(); } else chiudi(); e.stopPropagation(); }, true);
  const _d = draw; draw = function () { _d(); if (S.on) { if (aperto || mira || bozza) { firma = firma && innerWidth > 760 && box.classList.contains('open') ? (colloca(...punto(bozza || trova(aperto) || trova(mira) || { x: .5, y: .5 })), firma) : firma; dipingi(); } dipingiCoda(); } };

  /* ---- dal pannello Unita' alla radio ---- */
  function put(it, p) {
    if (!can()) return toast('Only JTAC, Command and HOST can place symbols');
    if (!img) return toast('Open a map first'); const x = p[0] / img.width, y = p[1] / img.height; if (x < 0 || y < 0 || x > 1 || y > 1) return toast('Click on the map');
    if (boss()) return dico({ act: 'add', map: mapId(), x, y, sidc: it.sidc, std: it.std, n: 1, sure: true, note: '' });
    aperto = ''; rifiuto = ''; firma = ''; bozza = { id: '', x, y, sidc: it.sidc, std: it.std, n: 1, sure: true, note: '', at: now(), seen: now(), st: 'wait' }; setTimeout(() => { dipingi(); draw(); }, 0);
  }

  /* ---- dalla radio ---- */
  addEventListener('message', e => {
    const m = e.data; if (window.parent === window || e.source !== window.parent || !m || m.opsr !== 'segnali') return;
    const prima = S.on, c0 = can(), was = new Map(S.list.map(s => [s.id, s.st]));
    S.on = !!m.on; S.role = String(m.role || ''); S.skew = Number(m.skew) || 0;
    S.list = (Array.isArray(m.list) ? m.list : []).filter(s => s && typeof s.id === 'string' && /^\d{20}$/.test(s.sidc) && s.x >= 0 && s.x <= 1 && s.y >= 0 && s.y <= 1 && s.map).slice(0, 400).map(s => Object.assign({}, s, { std: s.std === 'APP6' ? 'APP6' : '2525', n: Math.min(99, Math.max(1, s.n | 0)), sure: s.sure !== false, note: String(s.note || '').slice(0, 80), by: String(s.by || '').slice(0, 20), ok: String(s.ok || '').slice(0, 20) }));
    if (prima && !m.first) S.list.forEach(s => { if (was.get(s.id) !== s.st) nuovi.set(s.id, performance.now()); }); if (nuovi.size && !anim) anim = requestAnimationFrame(batti);
    $('stage').classList.toggle('sigon', S.on); $('stage').classList.toggle('nosym', S.on && !can()); if (S.on && !can()) { bozza = null; sposta = ''; if (c0 || !prima) { $('units').classList.remove('open'); $('stage').classList.remove('units'); } if (tool === 'sym') setTool('pan'); }
    if (!S.on) { aperto = mira = ''; bozza = null; codaF = ''; coda.classList.remove('open'); box.classList.remove('open'); }
    draw(); if (T3.on) ask3();
  });
  setInterval(() => { if (S.on && S.list.length && !document.hidden) { draw(); if (T3.on) ask3(); } }, 20000);
  return { get on() { return S.on; }, can, list, itOf, segno, vecchio, put, get role() { return S.role; }, mapId };
})();
