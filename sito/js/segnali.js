/* Simboli militari dentro OPSROGER Radio. Li tiene il server della radio, che conosce i ruoli e decide chi vede cosa:
   HOST e Comando li mettono e li vedono tutti; quelli dei JTAC aspettano la conferma. Con la mappa aperta da sola tutto questo resta spento. */
window.SIG = (function () {
  const FRESCO = 10 * 60000, S = { on: false, role: '', list: [], skew: 0, cas: [], med: [], exf: null, ask: false, opts: {} }, tr = t => I18N.t(t);
  const boss = () => S.role === 'host' || S.role === 'comando', jt = () => S.role === 'jtac', pil = () => ['pilota', 'copilota', 'mitragliere'].includes(S.role), vola = () => S.role === 'pilota' || S.role === 'copilota', can = () => boss() || jt();
  const dico = m => { if (window.parent !== window) window.parent.postMessage(Object.assign({ opsr: 'sig' }, m), '*'); };
  const casa = m => { if (window.parent !== window) window.parent.postMessage(Object.assign({ opsr: 'mis' }, m), '*'); };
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
  const raggio = () => Math.min(17 / v.s, Math.max(symS() * .55, 11 / v.s)); // mai cosi' grandi da coprire la mappa
  const _all = drawAll; drawAll = function () {
    _all(); if (flat3) return;
    if (S.on && (S.cas.length || S.med.length || S.exf) && img) { // l'area sta sotto i simboli
      const m = ctx.getTransform(), pr = (x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); aree(ctx, pr, dpr); ctx.restore();
    }
    list().forEach(s => { const it = itOf(s), R = raggio(); ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(-v.r); ctx.globalAlpha = vecchio(s) ? .5 : 1; drawSym(ctx, it, 0, 0, R / .55); segno(ctx, s, R); ctx.restore(); });
  };
  let anim = 0; const batti = () => { anim = 0; const t = performance.now(); for (const [k, q] of nuovi) if (t - q > 5000) nuovi.delete(k); draw(); if (typeof ask3 === 'function') ask3(); if (nuovi.size) anim = requestAnimationFrame(batti); };

  /* ---- supporto aereo: area di attacco. Solo contorno: sotto si deve vedere la mappa ---- */
  const AREA = [0, .02, .035, .055], VENTI = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], vento = d => d < 0 ? tr('Pilot decides') : (I18N.lang === 'it' ? { SW: 'SO', W: 'O', NW: 'NO' }[VENTI[d / 45]] : '') || VENTI[d / 45];
  const TIPO = { any: 'Any weapon', bomb: 'Bombs', rocket: 'Rockets', gun: 'Gun run' }, SCELTE = [['Small', 1], ['Mid', 2], ['Large', 3]];
  const casQui = () => S.on && img ? S.cas.filter(qui) : [], casDi = id => S.cas.find(q => q.sig === id) || null;
  const VIA = 10000, passata = q => q.old && now() - q.old.at < VIA ? q.old : null; // per 10 secondi si vede anche da dove si e' spostato
  /* ---- zone EXFIL: verdi e trasparenti. Croce = feriti, bandiera = fine missione ---- */
  const exQui = () => S.on && img ? [...S.med.map(q => Object.assign({ tipo: 'med' }, q)), ...(S.exf ? [Object.assign({ tipo: 'fine', id: 'fine' }, S.exf)] : [])].filter(qui) : [], raggioEx = q => AREA[q.tipo === 'fine' ? q.size : 1] * img.width, exPos = new Map();
  const ZONA = ['Safe', 'Enemies possible', 'Enemies nearby'];
  function icona(o, tipo, x, y, r, col) { // una croce verde oppure una bandiera, in un cerchio scuro
    o.beginPath(); o.arc(x, y, r, 0, TAU); o.fillStyle = 'rgba(10,20,14,.88)'; o.fill(); o.lineWidth = r * .16; o.strokeStyle = col; o.stroke(); o.fillStyle = col;
    if (tipo === 'med') { const a = r * .2, b = r * .62; o.fillRect(x - a, y - b, a * 2, b * 2); o.fillRect(x - b, y - a, b * 2, a * 2); }
    else { o.fillRect(x - r * .42, y - r * .62, r * .14, r * 1.24); o.beginPath(); o.moveTo(x - r * .28, y - r * .62); o.lineTo(x + r * .58, y - r * .28); o.lineTo(x - r * .28, y + r * .06); o.closePath(); o.fill(); }
  }
  function exfil(o, pr, k) {
    exPos.clear(); o.save(); o.lineJoin = 'round'; o.textAlign = 'center'; o.textBaseline = 'middle';
    exQui().forEach(q => {
      const X = q.x * img.width, Y = q.y * img.height, R = raggioEx(q), P = [], m = pr(X, Y); if (!m) return; for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, z = pr(X + Math.cos(a) * R, Y + Math.sin(a) * R); if (!z) { P.length = 0; break; } P.push(z); }
      if (P.length && Math.max(...P.map(z => z[0])) - Math.min(...P.map(z => z[0])) < 58 * k) P.forEach((z, i) => { const a = i / 72 * TAU; z[0] = m[0] + Math.cos(a) * 29 * k; z[1] = m[1] + Math.sin(a) * 29 * k; }); // da lontano il cerchio resta leggibile
      const certa = q.tipo === 'fine' || q.st === 'go' || q.st === 'load', col = certa ? '#22e06b' : '#d4af5a'; exPos.set(q.id, [m[0] / k, m[1] / k]); let su = m[1] - 20 * k, gp = m[1] + 20 * k, largo = 0;
      if (P.length) { const giro = () => { o.beginPath(); P.forEach((z, i) => i ? o.lineTo(z[0], z[1]) : o.moveTo(z[0], z[1])); o.closePath(); }; giro(); o.setLineDash([9 * k, 6 * k]); o.lineWidth = 4.5 * k; o.strokeStyle = 'rgba(0,0,0,.55)'; o.stroke(); o.lineWidth = (certa ? 2.6 : 1.8) * k; o.strokeStyle = col; o.stroke(); o.setLineDash([]); su = Math.min(su, ...P.map(z => z[1])); gp = Math.max(gp, ...P.map(z => z[1])); largo = Math.max(...P.map(z => z[0])) - Math.min(...P.map(z => z[0])); }
      icona(o, q.tipo, m[0], m[1], 14 * k, col);
      const scritta = (t, y, c) => { o.font = `800 ${Math.max(11, Math.min(18, largo / k / 9)) * k}px "IBM Plex Sans", system-ui, sans-serif`; o.lineWidth = 4 * k; o.strokeStyle = 'rgba(0,0,0,.85)'; o.strokeText(t, m[0], y); o.fillStyle = c; o.fillText(t, m[0], y); };
      scritta(tr(q.tipo === 'fine' ? 'EXFIL END OF MISSION' : 'EXFIL WOUNDED') + (q.tipo === 'med' ? ' ' + q.n : '') + (certa ? '' : ' ?'), su - 12 * k, col); if (q.tipo === 'med' && q.sec) scritta(tr(ZONA[q.sec]).toUpperCase(), gp + 13 * k, q.sec === 2 ? '#ff5a5a' : '#facc15');
    });
    o.restore();
  }
  function aree(o, pr, k) { attacchi(o, pr, k); exfil(o, pr, k); }
  function attacchi(o, pr, k) { // pr: dalla mappa allo schermo   k: pixel per punto
    o.save(); o.lineJoin = 'round'; o.textAlign = 'center'; o.textBaseline = 'middle';
    casQui().forEach(q => {
      const viva = q.st === 'auth' || q.st === 'ack', X = q.x * img.width, Y = q.y * img.height, R = AREA[q.size] * img.width, P = []; if (q.st === 'done') return;
      const v0 = passata(q); if (v0) {
        const X0 = v0.x * img.width, Y0 = v0.y * img.height, L = []; for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, z = pr(X0 + Math.cos(a) * R, Y0 + Math.sin(a) * R); if (z) L.push(z); }
        if (L.length === 72) { o.beginPath(); L.forEach((z, i) => i ? o.lineTo(z[0], z[1]) : o.moveTo(z[0], z[1])); o.closePath(); o.setLineDash([5 * k, 7 * k]); o.lineWidth = 2.2 * k; o.strokeStyle = 'rgba(210,210,210,.75)'; o.stroke(); o.setLineDash([]); }
        const A = pr(X0, Y0), B = pr(X, Y), d = A && B ? Math.hypot(B[0] - A[0], B[1] - A[1]) : 0; if (d > 24 * k) { const n = Math.atan2(B[1] - A[1], B[0] - A[0]), E = [B[0] - Math.cos(n) * 20 * k, B[1] - Math.sin(n) * 20 * k], h = 12 * k, fr = () => { o.beginPath(); o.moveTo(A[0], A[1]); o.lineTo(E[0], E[1]); o.moveTo(E[0] - Math.cos(n - .5) * h, E[1] - Math.sin(n - .5) * h); o.lineTo(E[0], E[1]); o.lineTo(E[0] - Math.cos(n + .5) * h, E[1] - Math.sin(n + .5) * h); }; fr(); o.lineWidth = 6 * k; o.strokeStyle = 'rgba(0,0,0,.6)'; o.stroke(); fr(); o.lineWidth = 3 * k; o.strokeStyle = '#facc15'; o.stroke(); }
      }
      for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, z = pr(X + Math.cos(a) * R, Y + Math.sin(a) * R); if (!z) return; P.push(z); }
      const col = viva ? '#ff2d2d' : '#d4af5a', giro = () => { o.beginPath(); P.forEach((z, i) => i ? o.lineTo(z[0], z[1]) : o.moveTo(z[0], z[1])); o.closePath(); };
      giro(); o.setLineDash([9 * k, 6 * k]); o.lineWidth = 4.5 * k; o.strokeStyle = 'rgba(0,0,0,.55)'; o.stroke(); o.lineWidth = (viva ? 2.6 : 1.8) * k; o.strokeStyle = col; o.stroke(); o.setLineDash([]);
      const su = P.reduce((a, z) => z[1] < a[1] ? z : a), giuP = P.reduce((a, z) => z[1] > a[1] ? z : a), largo = Math.max(...P.map(z => z[0])) - Math.min(...P.map(z => z[0]));
      const scritta = (t, x, y) => { o.font = `800 ${Math.max(11, Math.min(20, largo / k / 8)) * k}px "IBM Plex Sans", system-ui, sans-serif`; o.lineWidth = 4 * k; o.strokeStyle = 'rgba(0,0,0,.85)'; o.strokeText(t, x, y); o.fillStyle = col; o.fillText(t, x, y); };
      if (viva) { scritta('CAUTION', su[0], su[1] - 12 * k); if (largo > 90 * k) scritta('CAUTION', giuP[0], giuP[1] + 13 * k); } else scritta('CAS ?', su[0], su[1] - 12 * k);
      if (q.dir >= 0) { // da dove arriva l'aereo
        const a = q.dir * Math.PI / 180, d = [Math.sin(a), -Math.cos(a)], A = pr(X + d[0] * R * 2.3, Y + d[1] * R * 2.3), B = pr(X + d[0] * R * 1.12, Y + d[1] * R * 1.12); if (!A || !B) return;
        const n = Math.atan2(B[1] - A[1], B[0] - A[0]), h = 13 * k, fr = () => { o.beginPath(); o.moveTo(A[0], A[1]); o.lineTo(B[0], B[1]); o.moveTo(B[0] - Math.cos(n - .5) * h, B[1] - Math.sin(n - .5) * h); o.lineTo(B[0], B[1]); o.lineTo(B[0] - Math.cos(n + .5) * h, B[1] - Math.sin(n + .5) * h); };
        fr(); o.lineWidth = 6 * k; o.strokeStyle = 'rgba(0,0,0,.6)'; o.stroke(); fr(); o.lineWidth = 3 * k; o.strokeStyle = viva ? '#fff' : col; o.stroke();
      }
    });
    o.restore();
  }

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
  const chiudi = () => { aperto = ''; bozza = null; modCas = null; casAp = ''; exAp = ''; modEx = null; nega = ''; firma = ''; dipingi(true); draw(); };
  const MOTIVI = ['Not confirmed', 'Wrong position', 'Already reported'];
  let rifiuto = '';
  function azioni(s) {
    const r = elx('div', 'sgb'), manda = m => dico(Object.assign({ id: s.id }, m)), prop = () => { if (jt() && s.st === 'ok') toast('Sent to Command'); };
    if (boss() && s.st === 'wait') {
      if (rifiuto === s.id) { r.append(elx('div', 'pe', 'Why?')); MOTIVI.forEach(t => r.append(bt(t, () => { rifiuto = ''; manda({ act: 'no', why: t }); chiudi(); }))); r.append(bt('Back', () => { rifiuto = ''; firma = ''; dipingi(true); }, 'alt')); return r; }
      r.append(bt('Confirm', () => { manda({ act: 'ok' }); chiudi(); }, 'si'), bt('Reject', () => { rifiuto = s.id; firma = ''; dipingi(true); }, 'no'));
    } else if (s.st === 'ok') r.append(bt('Still there', () => { manda({ act: 'seen' }); prop(); if (jt()) chiudi(); }));
    r.append(bt('Move', () => { sposta = s.id; box.classList.remove('open'); toast('Click the new position. Esc cancels.'); cur3(); }));
    if (can() && S.opts.cas && s.st === 'ok' && s.sidc[3] !== '3' && s.sidc[6] !== '4' && !casDi(s.id)) r.prepend(bt('Request air support', () => { modCas = { kind: 'any', dir: -1, size: 2, near: false, note: '' }; firma = ''; dipingi(true); }, 'si'));
    const giu = s.sidc[6] === '4'; r.append(bt(giu ? 'Set active' : 'Set destroyed', () => { manda({ act: 'edit', sidc: s.sidc.slice(0, 6) + (giu ? '0' : '4') + s.sidc.slice(7) }); prop(); if (jt() && s.st === 'ok') chiudi(); }));
    if (boss() || s.st === 'wait') r.append(bt(boss() ? 'Remove' : 'Withdraw', () => { manda({ act: 'del' }); chiudi(); }, 'alt'));
    return r;
  }
  /* ---- scheda del supporto aereo ---- */
  let modCas = null, casAp = '', nega = '';
  const STATO = { req: 'Waiting for Command', auth: 'Authorised: waiting for a pilot', ack: 'Pilot on the way', done: 'Attack done: result needed' };
  const coord = q => { if (!grid) return ''; try { return fmt8(toGrid([q.x * img.width, q.y * img.height])); } catch (e) { return ''; } };
  function scegli(l, val, f) { const g = elx('div', 'u-seg'); l.forEach(([t, k]) => { const b = elx('button', k === val ? 'on' : '', t); b.type = 'button'; b.dataset.k = k; b.style.setProperty('--k', '#d4af5a'); b.style.setProperty('--i', '#111'); b.setAttribute('aria-pressed', k === val); b.onclick = () => { g.querySelectorAll('button').forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); f(k); }; g.append(b); }); return g; }
  function formCas(s) {
    const m = modCas, f = elx('div', 'sgf'); f.append(elx('div', 'pe', 'Weapon'), scegli(Object.entries(TIPO).map(([k, t]) => [t, k]), m.kind, k => { m.kind = k; }));
    const d = elx('select'); d.setAttribute('aria-label', 'Attack from'); [[-1, 'Pilot decides']].concat(VENTI.map((q, i) => [i * 45, vento(i * 45)])).forEach(([k, t]) => { const o = elx('option', '', t); o.value = k; d.append(o); }); d.value = m.dir; d.onchange = () => { m.dir = +d.value; };
    f.append(elx('div', 'pe', 'Attack from'), d, elx('div', 'pe', 'Area'), scegli(SCELTE, m.size, k => { m.size = k; }), elx('div', 'pe', 'Friendlies nearby?'), scegli([['No', false], ['Yes', true]], m.near, k => { m.near = k; }));
    const t = elx('input'); t.type = 'text'; t.maxLength = 80; t.placeholder = 'Note for the pilot'; t.setAttribute('aria-label', 'Note for the pilot'); t.value = m.note; t.oninput = () => { m.note = t.value; }; f.append(t);
    const r = elx('div', 'sgb'); r.append(bt(boss() ? 'Order CAS' : 'Request CAS', () => { if (isBad(m.note)) return toast('That text is not allowed'); casa({ act: 'cas_req', sig: s.id, kind: m.kind, dir: m.dir, size: m.size, near: m.near, note: m.note.trim() }); toast(boss() ? 'Sent to the pilots' : 'Sent to Command'); chiudi(); }, 'si'), bt('Cancel', () => { modCas = null; firma = ''; dipingi(true); }, 'alt')); f.append(r); return f;
  }
  const NEGA = ['Friendlies too close', 'Not needed now', 'No aircraft'], NONPOSSO = ['No ammunition', 'Low fuel', 'Too much anti-air', 'Busy'];
  function schedaCas(q) {
    const d = elx('div', 'sgd'), ac = (a, x) => casa(Object.assign({ act: a, id: q.id }, x)), r = elx('div', 'sgb'), noi = boss() || jt();
    d.append(elx('div', 'sgw', STATO[q.st])); if (q.moved) d.append(elx('div', 'sgr1', q.mypil ? 'TARGET MOVED: new coordinates' : 'Target moved: the pilot has not confirmed yet')); if (q.near) d.append(elx('div', 'sgr1', 'WARNING: friendlies nearby'));
    d.append(riga('Requested by', q.by)); if (q.ok) d.append(riga('Authorised by', q.ok)); if (q.pilot) d.append(riga('Pilot', q.pilot)); d.append(riga('Weapon', tr(TIPO[q.kind] || TIPO.any)), riga('Attack from', vento(q.dir)), riga('Area', tr(SCELTE[q.size - 1][0]))); const k = coord(q); if (k && qui(q)) d.append(riga('Coordinates', k)); d.append(riga('When', fa(q.at))); if (q.note) d.append(raw(elx('div', 'sgt', q.note)));
    const lista = (chi, l, a) => { r.append(elx('div', 'pe', 'Why?')); l.forEach(t => r.append(bt(t, () => { nega = ''; ac(a, { why: t }); chiudi(); }))); r.append(bt('Back', () => { nega = ''; firma = ''; dipingi(true); }, 'alt')); };
    if (nega === q.id) { vola() ? lista(0, NONPOSSO, 'cas_cant') : lista(0, NEGA, 'cas_no'); return [d, r]; }
    if (boss() && q.st === 'req') r.append(bt('Authorise', () => ac('cas_ok'), 'si'), bt('Deny', () => { nega = q.id; firma = ''; dipingi(true); }, 'no'));
    if (vola() && q.st === 'auth') r.append(bt('Copy, on my way', () => ac('cas_ack'), 'si')); if (vola() && q.mypil && q.st === 'ack') r.append(q.moved ? bt('New position received', () => ac('cas_pos'), 'si') : bt('Attack done', () => ac('cas_done'), 'si')); if (vola() && (q.st === 'auth' || (q.mypil && q.st === 'ack'))) r.append(bt('Unable', () => { nega = q.id; firma = ''; dipingi(true); }));
    if (noi && q.st === 'done') { r.append(elx('div', 'pe', 'How did it go?')); [['Destroyed!', 'destroyed'], ['Damaged', 'damaged'], ['Missed', 'missed']].forEach(([t, k]) => r.append(bt(t, () => { ac('cas_res', { res: k }); chiudi(); }, k === 'destroyed' ? 'si' : ''))); }
    if (noi && q.st !== 'done' && trova(q.sig) && qui(q)) r.append(bt('Move target', () => { sposta = q.sig; box.classList.remove('open'); toast('Click the new position. Esc cancels.'); cur3(); }));
    if (noi && q.st !== 'done' && !(boss() && q.st === 'req')) r.append(bt('ABORT', () => { ac('cas_abort'); chiudi(); }, 'no')); return [d, r];
  }
  /* ---- schede delle zone EXFIL ---- */
  let exAp = '', modEx = null; // modEx: il modulo che sto compilando
  const STMED = { req: 'Waiting for a pilot', pok: 'Pilot ready: waiting for Command', go: 'Helicopter on the way', load: 'Wounded on board' }, SEGNALA = [['None', 'none'], ['Smoke', 'smoke'], ['Light signal', 'light']];
  const feriti = q => `${q.lie} ${tr('lying')} · ${q.walk} ${tr('walking')}`, NOMED = ['Landing zone too hot', 'Low fuel', 'Busy'], NEGAMED = ['Area not safe', 'Treat them there', 'Not needed now'];
  function chiediEx(tipo) { if (!img) return toast('Open a map first'); chiudi(); setTool('pan'); sposta = 'nuova:' + tipo; toast(tipo === 'med' ? 'Click where the helicopter should land. Esc cancels.' : 'Click the exit area. Esc cancels.'); cur3(); }
  function testaEx(tipo, t, sotto2) { const h = elx('div', 'sgh'), n = raw(elx('div', 'sgn')), x = elx('button', 'u-x', '✕'); x.title = 'Close'; x.onclick = chiudi; n.append(elx('b', '', t), elx('span', '', sotto2)); h.append(miniEx(tipo), n, x); return h; }
  const miniEx = tipo => thumb(34, 34, (x, a, z) => icona(x, tipo, a / 2, z / 2, Math.min(a, z) * .44, '#22e06b'));
  function formEx() {
    const m = modEx, f = elx('div', 'sgf'), med = m.tipo === 'med', r = elx('div', 'sgb');
    if (med) {
      [['lie', 'Lying down'], ['walk', 'Can walk']].forEach(([k, t]) => { const q = elx('div', 'sgq'), n = raw(elx('output', '', m[k])), set = d => { m[k] = Math.min(9, Math.max(0, m[k] + d)); n.textContent = m[k]; }, a = bt('−', () => set(-1)), b = bt('+', () => set(1)); a.setAttribute('aria-label', I18N.t('Fewer') + ': ' + I18N.t(t)); b.setAttribute('aria-label', I18N.t('More') + ': ' + I18N.t(t)); q.append(elx('span', 'pe', t), a, n, b); f.append(q); });
      f.append(elx('div', 'pe', 'Is the area safe?'), scegli(ZONA.map((t, i) => [['Safe', 'Maybe', 'Enemies'][i], i]), m.sec, k => { m.sec = k; }), elx('div', 'pe', 'How do you mark it?'), scegli(SEGNALA, m.mark, k => { m.mark = k; }));
    } else f.append(elx('div', 'pe', 'Area'), scegli(SCELTE, m.size, k => { m.size = k; S.exf || draw(); }));
    const t = elx('input'); t.type = 'text'; t.maxLength = 80; t.placeholder = med ? 'Note for the pilot' : 'Note for everyone'; t.setAttribute('aria-label', t.placeholder); t.value = m.note; t.oninput = () => { m.note = t.value; }; f.append(t);
    r.append(bt(med ? 'Send to the pilots' : 'Show to everyone', () => { if (isBad(m.note)) return toast('That text is not allowed'); if (med && !(m.lie + m.walk)) return toast('Say how many wounded'); casa(med ? { act: 'med_req', map: mapId(), x: m.x, y: m.y, lie: m.lie, walk: m.walk, sec: m.sec, mark: m.mark, note: m.note.trim() } : { act: 'exf_set', map: mapId(), x: m.x, y: m.y, size: m.size, note: m.note.trim() }); chiudi(); }, 'si'), bt('Cancel', chiudi, 'alt')); f.append(r); return f;
  }
  function schedaEx(q) {
    const d = elx('div', 'sgd'), r = elx('div', 'sgb'), k = coord(q), muovi = () => bt('Move', () => { sposta = 'ex:' + q.id; box.classList.remove('open'); toast('Click the new position. Esc cancels.'); cur3(); });
    if (q.tipo === 'fine') { d.append(elx('div', 'pe', 'Everyone leaves from here at the end'), riga('Placed by', q.by), riga('When', fa(q.at))); if (k) d.append(riga('Coordinates', k)); if (q.note) d.append(raw(elx('div', 'sgt', q.note))); if (boss()) r.append(muovi(), bt('Remove', () => { casa({ act: 'exf_off' }); chiudi(); }, 'alt')); return [d, r]; }
    const ac = (a, x) => casa(Object.assign({ act: a, id: q.id }, x)), piena = q.by !== undefined; d.append(elx('div', 'sgw', STMED[q.st])); if (q.sec) d.append(elx('div', 'sgr1', ZONA[q.sec])); if (k) d.append(riga('Coordinates', k)); if (!piena) return [d, r];
    d.append(riga('Wounded', feriti(q)), riga('Requested by', q.by)); if (q.pilot) d.append(riga('Pilot', q.pilot)); if (q.ok) d.append(riga('Confirmed by', q.ok)); d.append(riga('Signal', tr((SEGNALA.find(z => z[1] === q.mark) || SEGNALA[0])[0])), riga('When', fa(q.at))); if (q.note) d.append(raw(elx('div', 'sgt', q.note)));
    if (nega === q.id) { r.append(elx('div', 'pe', 'Why?')); const pl = vola() && !boss(); (pl ? NOMED : NEGAMED).forEach(t => r.append(bt(t, () => { nega = ''; ac(pl ? 'med_cant' : 'med_no', { why: t }); chiudi(); }))); r.append(bt('Back', () => { nega = ''; firma = ''; dipingi(true); }, 'alt')); return [d, r]; }
    const no = (t, c) => bt(t, () => { nega = q.id; firma = ''; dipingi(true); }, c);
    if (vola() && q.st === 'req') r.append(bt('I can go', () => ac('med_ok'), 'si'), no('Unable')); if (vola() && q.mypil && (q.st === 'pok' || q.st === 'go')) { if (q.st === 'go') r.append(bt('Wounded on board', () => ac('med_load'), 'si')); r.append(no('Unable')); } if (vola() && q.mypil && q.st === 'load') r.append(bt('Wounded delivered', () => { ac('med_done'); chiudi(); }, 'si'));
    if (boss() && q.st === 'pok') r.append(bt('Confirm: helicopter goes', () => ac('med_go'), 'si')); if (boss() && (q.st === 'req' || q.st === 'pok')) r.append(no('Deny', 'no'));
    if ((boss() || q.mine) && q.st !== 'load') { const g = scegli([['Safe', 0], ['Maybe', 1], ['Enemies', 2]], q.sec, z => ac('med_edit', { sec: z })); g.style.width = '100%'; r.append(elx('div', 'pe', 'Is the area safe?'), g, muovi()); if (!boss() || q.st === 'go') r.append(bt('Cancel the request', () => { ac('med_off'); chiudi(); }, 'no')); }
    if (boss() && q.st === 'load') r.append(bt('Cancel the request', () => { ac('med_off'); chiudi(); }, 'no'));
    return [d, r];
  }
  function apriEx(id, centra) { const q = [...S.med.map(z => Object.assign({ tipo: 'med' }, z)), ...(S.exf ? [Object.assign({ tipo: 'fine', id: 'fine' }, S.exf)] : [])].find(z => z.id === id); if (!q) return; if (!qui(q)) return toast('This one is on another map'); if (centra) { if (T3.on) { const m = mx3(); T3.cam.x = q.x * img.width / m; T3.cam.y = q.y * img.height / m; ask3(); } else centerOn([q.x * img.width, q.y * img.height], false); } aperto = ''; bozza = null; modCas = null; casAp = ''; modEx = null; nega = ''; exAp = id; firma = ''; setTimeout(() => { dipingi(true); draw(); }, 60); }
  const puntoEx = q => { const R = c.getBoundingClientRect(), z = exPos.get(q.id); return z ? [R.left + z[0], R.top + z[1]] : punto(q); }, collocaEx = q => q.id ? colloca(...puntoEx(q), T3.on ? 90 : Math.max(85, Math.min(150, raggioEx(q) * v.s + 20))) : colloca(...punto(q), 50);
  const sottoEx = e => { const R = c.getBoundingClientRect(), x = e.clientX - R.left, y = e.clientY - R.top; for (const [id, z] of exPos) if (Math.hypot(z[0] - x, z[1] - y) < (e.pointerType === 'touch' ? 26 : 18)) return id; return ''; };
  const exDi = id => exQui().find(q => q.id === id) || null;
  const puo = s => boss() || (jt() && (s.st === 'ok' || s.mine));
  function colloca(px, py, via = 24, sin = false) { // vicino al simbolo, senza uscire dallo schermo; sul telefono sta in basso (CSS)
    if (innerWidth <= 760) { box.style.left = box.style.top = ''; return; }
    const R = $('stage').getBoundingClientRect(), w = box.offsetWidth, h = box.offsetHeight; const X = px - R.left; let x = X + via, y = py - R.top - 30; if ((sin && X - w - via > 150) || x + w > (coda.classList.contains('open') && coda.offsetLeft > 400 ? coda.offsetLeft : R.width) - 8) x = X - w - via; box.style.left = Math.max(8, x) + 'px'; box.style.top = Math.max(8, Math.min(R.height - h - 8, y)) + 'px';
  }
  function punto(s) { // dov'e' il simbolo sullo schermo
    const R = c.getBoundingClientRect(); if (T3.on) { const q = (T3.spots || []).find(q => q.it.id === (s.sig || s.id)); return q ? [R.left + q.x, R.top + q.y] : [R.left + R.width / 2, R.top + R.height / 2]; }
    const X = s.x * img.width, Y = s.y * img.height, a = Math.cos(v.r), b = Math.sin(v.r); return [R.left + v.x + v.s * (a * X - b * Y), R.top + v.y + v.s * (b * X + a * Y)];
  }
  // la scheda del CAS resta fuori dall'area e dalla parte opposta all'arrivo dell'aereo
  const collocaCas = q => colloca(...punto(q), T3.on ? 90 : Math.min(170, AREA[q.size] * img.width * v.s + 22), q.dir > 0 && q.dir < 180);
  let premuto = 0; addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('#sigcard,#sigbox')) premuto = Date.now(); }, true); ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { if (premuto) setTimeout(() => { premuto = 0; if (S.on) { dipingi(); dipingiCoda(); } }, 30); }, true)); // mai ridisegnare sotto il dito
  function dipingi(ora) {
    if (Date.now() - premuto < 2000 && !ora) return;
    const ex = exAp && exDi(exAp); if (exAp && !ex) exAp = '';
    if ((ex || modEx) && !sposta && img) {
      const z = modEx || ex, g = ['ex', JSON.stringify(ex ? z : [z.x, z.y]), S.role, nega, Math.floor(now() / 30000), I18N.lang].join('|'); if (g === firma || (modEx && firma.startsWith('ex|') && box.contains(document.activeElement))) return; firma = g; box.dataset.id = z.id || '-'; box.textContent = ''; box.classList.remove('solo');
      box.append(testaEx(z.tipo, tr(z.tipo === 'fine' ? 'EXFIL END OF MISSION' : 'EXFIL WOUNDED') + (z.n ? ' ' + z.n : ''), z.squad ? tr('Squad') + ' ' + (I18N.lang === 'it' ? z.squad : { ROSSO: 'RED', ARANCIONE: 'ORANGE', BLU: 'BLUE', VERDE: 'GREEN', GIALLO: 'YELLOW' }[z.squad] || z.squad) : ''), ...(modEx ? [formEx()] : schedaEx(z))); box.classList.add('open'); collocaEx(z); return;
    }
    const q = casAp && S.cas.find(z => z.id === casAp); if (casAp && !q) casAp = '';
    if (q && !sposta && img) {
      const g = ['cas', JSON.stringify(q), S.role, nega, Math.floor(now() / 30000), I18N.lang].join('|'); if (g === firma) return; firma = g; box.dataset.id = q.id; box.textContent = ''; box.classList.remove('solo');
      const h = testa({ sidc: q.sidc, std: '2525', n: q.q }, chiudi); h.querySelector('b').prepend('CAS ' + q.n + ' · '); box.append(h, ...schedaCas(q)); box.classList.add('open'); collocaCas(q); return;
    }
    const s = bozza || trova(aperto) || trova(mira), solo = !!s && !bozza && s.id !== aperto; if (aperto && !trova(aperto)) aperto = '';
    if (!s || sposta || !img) { box.classList.remove('open'); firma = ''; return; }
    const g = [s.id, solo, S.role, s.st, s.x, s.y, s.sidc, s.n, s.sure, s.note, s.seen, s.ok, Math.floor(now() / 30000), rifiuto === s.id, I18N.lang, !!modCas, S.opts.cas, !!casDi(s.id)].join('|'); if (g === firma) return;
    if (!solo && box.dataset.id === (s.id || '-') && box.contains(document.activeElement) && document.activeElement.matches('input')) return; // sto scrivendo la nota
    firma = g; box.dataset.id = s.id || '-'; box.textContent = ''; box.classList.toggle('solo', solo); box.append(testa(s, solo ? null : chiudi));
    if (modCas && !solo && !bozza) { box.append(formCas(s)); box.classList.add('open'); colloca(...punto(s)); return; }
    if (bozza) { box.append(modulo(bozza, () => {})); const r = elx('div', 'sgb'); r.append(bt('Report to Command', () => { const t = box.querySelector('input'); if (t) t.onchange(); dico({ act: 'add', map: mapId(), x: bozza.x, y: bozza.y, sidc: bozza.sidc, std: bozza.std, n: bozza.n, sure: bozza.sure, note: bozza.note }); toast('Sent to Command'); chiudi(); }, 'si'), bt('Cancel', chiudi, 'alt')); box.append(r); }
    else { const mod = !solo && puo(s) && (boss() || s.st === 'wait'); box.append(dati(s, mod)); if (!solo && puo(s)) { if (mod) box.append(modulo(s, m => dico(Object.assign({ act: 'edit', id: s.id }, m)))); box.append(azioni(s)); } }
    box.classList.add('open'); colloca(...punto(s));
  }

  /* ---- elenco da verificare ---- */
  let codaF = '', azAp = false;
  function dipingiCoda() {
    if (Date.now() - premuto < 2000) return;
    const w = S.on && can() ? S.list.filter(s => s.st === 'wait' && (boss() || s.mine)) : [], altre = {}; if (S.on && img) S.list.forEach(s => { if (!qui(s)) altre[s.map.n || '?'] = (altre[s.map.n || '?'] || 0) + 1; }); else if (S.on) S.list.forEach(s => { altre[s.map.n || '?'] = (altre[s.map.n || '?'] || 0) + 1; });
    const cs = S.on ? S.cas.filter(q => q.by !== undefined && (can() || pil())) : [];
    const ms = S.on ? S.med.filter(q => q.by !== undefined || qui(q)) : [], chiede = S.on && !!img && S.ask && !S.med.some(q => q.mine), azi = !S.on || !img ? [] : [can() && [boss() ? 'Place a symbol' : 'Report an enemy', () => { if (!$('units').classList.contains('open')) $('b-sym').click(); }], chiede && ['Request a helicopter for wounded', () => chiediEx('med')], boss() && !S.exf && ['Set the exit area', () => chiediEx('fine')]].filter(Boolean);
    const g = JSON.stringify([ms, azi.map(q => q[0]), azAp, S.exf, cs.map(q => [q.id, q.st, q.moved, q.n, q.pilot, q.sidc, qui(q)]), w.map(s => [s.id, s.sidc, s.n, s.by, qui(s)]), altre, S.role, Math.floor(now() / 30000), I18N.lang, !!img]); if (g === codaF) return; codaF = g;
    coda.textContent = ''; const nA = Object.keys(altre), righe = !!(ms.length || S.exf || w.length || cs.length || nA.length), qc = righe || !!azi.length; coda.classList.toggle('open', qc); coda.classList.toggle('solo', !righe && !azAp); if (!qc) { azAp = false; return; }
    if (cs.length) { const h = elx('div', 'sgc cas'); h.append(elx('span', '', 'Air support'), raw(elx('b', '', cs.length))); coda.append(h); }
    cs.forEach(q => { const k = elx('button', 'sgk'); k.type = 'button'; const t = raw(elx('span')); t.append(elx('b', '', 'CAS ' + q.n + ' · ' + nome({ sidc: q.sidc, std: '2525' })[0] + (q.q > 1 ? ' ×' + q.q : '')), elx('i', '', tr(q.moved ? 'Target moved' : STATO[q.st]) + (q.pilot ? ' · ' + q.pilot : ''))); k.append(thumb(34, 30, (x, a, z) => drawThumb(x, { sidc: q.sidc, std: '2525', o: {} }, a, z)), t); k.title = 'Show on the map'; k.onclick = () => apriCas(q); coda.append(k); });
    if (w.length) { const h = elx('div', 'sgc'); h.append(elx('span', '', boss() ? 'To verify' : 'Waiting for Command'), raw(elx('b', '', w.length))); coda.append(h); }
    w.sort((a, b) => a.at - b.at).slice(0, 6).forEach(s => {
      const r = elx('div', 'sgi'), k = elx('button', 'sgk'); k.type = 'button'; const [n, a] = nome(s), t = raw(elx('span')); t.append(elx('b', '', n + (s.n > 1 ? ' ×' + s.n : '') + (s.sure ? '' : ' ?')), elx('i', '', s.by + ' · ' + fa(s.at)));
      k.append(thumb(34, 30, (x, q, z) => drawThumb(x, { sidc: s.sidc, std: s.std, o: {} }, q, z)), t); k.title = 'Show on the map'; k.onclick = () => { if (!qui(s)) return toast('This one is on another map'); if (T3.on) { const m = mx3(); T3.cam.x = s.x * img.width / m; T3.cam.y = s.y * img.height / m; ask3(); } else centerOn([s.x * img.width, s.y * img.height], true); aperto = s.id; firma = ''; setTimeout(() => { dipingi(); draw(); }, 60); };
      r.append(k); if (boss()) { const y = bt('✓', () => dico({ act: 'ok', id: s.id }), 'si'); y.title = 'Confirm'; y.setAttribute('aria-label', 'Confirm'); r.append(y); } coda.append(r);
    });
    if (w.length > 6) coda.append(raw(elx('div', 'pe', '+' + (w.length - 6))));
    const voce = (id, tipo, t, s) => { const k = elx('button', 'sgk'), n = raw(elx('span')); k.type = 'button'; n.append(elx('b', '', t), elx('i', '', s)); k.append(miniEx(tipo), n); k.title = 'Show on the map'; k.onclick = () => apriEx(id, true); coda.append(k); };
    if (ms.length || S.exf) { const h = elx('div', 'sgc'); h.append(raw(elx('span', '', 'EXFIL'))); coda.append(h); }
    ms.forEach(q => voce(q.id, 'med', tr('Wounded') + ' ' + q.n + (q.lie === undefined ? '' : ' · ' + (q.lie + q.walk)), tr(STMED[q.st]) + (q.pilot ? ' · ' + q.pilot : ''))); if (S.exf) voce('fine', 'fine', tr('End of mission'), tr('Everyone leaves from here'));
    nA.forEach(n => coda.append(raw(elx('div', 'pe', (I18N.lang === 'it' ? `Simboli su ${n}: ${altre[n]}. Apri quella mappa per vederli.` : `Symbols on ${n}: ${altre[n]}. Open that map to see them.`)))));
    // in fondo: quello che il mio ruolo puo' fare adesso
    if (azi.length) { const g = elx('div', 'sgaz'), b = bt(azAp ? 'Close' : '+ Action', () => { azAp = !azAp; codaF = ''; premuto = 0; dipingiCoda(); }, azAp ? 'alt' : righe ? '' : 'si'); b.setAttribute('aria-expanded', azAp); if (azAp) azi.forEach(([t, f]) => g.append(bt(t, () => { azAp = false; codaF = ''; f(); premuto = 0; dipingiCoda(); }))); if (azAp) coda.append(g); coda.append(b); }
  }

  function apriCas(q) {
    if (!qui(q)) return toast('This one is on another map'); const X = q.x * img.width, Y = q.y * img.height, R = AREA[q.size] * img.width;
    if (T3.on) { const m = mx3(); T3.cam.x = X / m; T3.cam.y = Y / m; T3.cam.d = Math.min(T3.cam.d, .5); ask3(); } else { if (R * v.s < 70) v.s = 80 / R; centerOn([X, Y], false); }
    aperto = ''; bozza = null; modCas = null; nega = ''; casAp = q.id; firma = ''; setTimeout(() => { dipingi(); draw(); }, 60);
  }

  /* ---- mouse e dito, in 2D e in 3D ---- */
  function sotto(e) {
    if (!S.on || !img) return null;
    if (T3.on) { const q = spot3(e); return q && q.it.sig ? trova(q.it.id) : null; }
    const p = world(e), R = raggio() * 1.1 + (e.pointerType === 'touch' ? 8 / v.s : 0); return list().filter(s => Math.hypot(s.x * img.width - p[0], s.y * img.height - p[1]) < R).pop() || null;
  }
  // Gomma e tasto Canc: tolgono simboli e zone a chi ne ha il diritto, agli altri spiegano chi puo' farlo. Se c'e' gente in volo si apre la scheda, per non annullare per sbaglio.
  function togli(id, ex) {
    if (ex) {
      const q = exDi(ex); if (!q) return; if (q.tipo === 'fine') { if (!boss()) return toast('Only Command and HOST can remove it'); casa({ act: 'exf_off' }); return chiudi(); }
      if (!boss() && !q.mine) return toast('Only who asked, Command and HOST can remove it'); if (q.st === 'go' || q.st === 'load') { toast('The helicopter is already working on it: cancel from here'); return apriEx(ex); } casa({ act: 'med_off', id: q.id }); return chiudi();
    }
    const s = trova(id); if (!s) return; if (!boss() && !(jt() && s.mine && s.st === 'wait')) return toast('Only Command and HOST can remove it'); const k = casDi(s.id); if (k && k.st !== 'done') { toast('There is an air strike on it: press ABORT first'); return apriCas(k); } dico({ act: 'del', id: s.id }); chiudi();
  }
  addEventListener('keydown', e => { if ((e.key !== 'Delete' && e.key !== 'Backspace') || !S.on || !(aperto || exAp) || e.target.matches('input, textarea, select')) return; e.preventDefault(); e.stopImmediatePropagation(); togli(aperto, exAp); }, true);
  const cur3 = () => { const k = sposta ? 'crosshair' : ''; c.style.cursor = k; ov3.style.cursor = k; };
  let giu = null;
  [c, ov3].forEach(el => {
    el.addEventListener('pointerdown', e => { if (S.on && !document.hasFocus()) window.focus(); if (S.on && tool === 'eraser' && e.button === 0) { const z = sottoEx(e), s = z ? null : sotto(e); if (z || s) { e.stopImmediatePropagation(); e.preventDefault(); togli(s && s.id, z); return; } } giu = e.button === 0 && tool === 'pan' ? [e.clientX, e.clientY] : null; }, true);
    el.addEventListener('pointermove', e => { if (e.pointerType === 'touch' || e.buttons || !S.on) return; const s = tool === 'pan' && !sposta ? sotto(e) : null, id = s ? s.id : ''; if (!id && !mira && !sposta && tool === 'pan' && (S.med.length || S.exf)) el.style.cursor = sottoEx(e) ? 'pointer' : ''; if (id !== mira) { mira = id; if (!sposta) el.style.cursor = id ? 'pointer' : ''; firma = ''; dipingi(true); } });
    el.addEventListener('pointerleave', () => { if (mira) { mira = ''; dipingi(); } });
    el.addEventListener('pointerup', e => {
      const t = giu && Math.hypot(e.clientX - giu[0], e.clientY - giu[1]) < 6; giu = null; if (!t || !S.on || tool !== 'pan') return;
      if (/^(nuova|ex):/.test(sposta)) {
        const q = T3.on ? pick3(e) : world(e), [a, id] = sposta.split(':'); if (!q) return; const x = q[0] / img.width, y = q[1] / img.height; if (x < 0 || y < 0 || x > 1 || y > 1) return toast('Click on the map'); sposta = ''; cur3(); firma = ''; if ($('toast')) $('toast').style.opacity = '0';
        if (a === 'nuova') { modEx = { tipo: id, x, y, lie: 1, walk: 0, sec: 0, mark: 'none', size: 2, note: '' }; setTimeout(() => { dipingi(true); draw(); }, 0); } else casa(id === 'fine' ? { act: 'exf_move', x, y } : { act: 'med_edit', id, x, y }); return;
      }
      if (sposta) { const q = T3.on ? pick3(e) : world(e), s = trova(sposta); sposta = ''; cur3(); if (!s || !q) return; const x = q[0] / img.width, y = q[1] / img.height; if (x < 0 || y < 0 || x > 1 || y > 1) return toast('Click on the map'); dico({ act: 'edit', id: s.id, x, y }); if (jt() && s.st === 'ok') { toast('Sent to Command'); chiudi(); } return; }
      const zx = sottoEx(e); if (zx) { apriEx(zx); return; }
      exAp = ''; modEx = null; const s = sotto(e), kq = s && S.cas.find(q => q.sig === s.id && q.by !== undefined); if (kq && (can() || pil())) { aperto = ''; bozza = null; modCas = null; nega = ''; casAp = kq.id; firma = ''; dipingi(true); draw(); } else if (s) { casAp = ''; modCas = null; aperto = s.id; bozza = null; rifiuto = ''; firma = ''; sel = null; multi = []; dipingi(); draw(); } else if (box.classList.contains('open')) chiudi();
    });
  });
  addEventListener('keydown', e => { if (e.key !== 'Escape' || !(sposta || aperto || bozza || casAp || exAp || modEx)) return; if (sposta) { sposta = ''; cur3(); firma = ''; dipingi(true); } else chiudi(); e.stopPropagation(); }, true);
  const _d = draw; draw = function () { _d(); if (S.on) { if (exAp || modEx) { const q = modEx || exDi(exAp); if (q && innerWidth > 760 && box.classList.contains('open')) collocaEx(q); dipingi(); } else if (aperto || mira || bozza || casAp) { firma = firma && innerWidth > 760 && box.classList.contains('open') ? ((q => q ? collocaCas(q) : colloca(...punto(bozza || trova(aperto) || trova(mira) || { x: .5, y: .5 })))(S.cas.find(z => z.id === casAp)), firma) : firma; dipingi(); } dipingiCoda(); } };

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
    if ((m.lang === 'it' || m.lang === 'en') && m.lang !== I18N.lang) { const b = $('lang') && $('lang').querySelectorAll('button')[m.lang === 'it' ? 0 : 1]; if (b) b.click(); else I18N.set(m.lang); } // la lingua la decide la radio
    S.on = !!m.on; S.role = String(m.role || ''); S.skew = Number(m.skew) || 0;
    const cp = new Map(S.cas.map(q => [q.id, q.x + ',' + q.y])); S.opts = m.opts || {}; S.cas = (Array.isArray(m.cas) ? m.cas : []).filter(q => q && typeof q.id === 'string' && q.map && q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1 && AREA[q.size]).slice(0, 20);
    S.cas.forEach(q => { if (cp.has(q.id) && cp.get(q.id) !== q.x + ',' + q.y) { setTimeout(() => { draw(); if (T3.on) ask3(); }, VIA + 200); if (q.mypil && qui(q)) setTimeout(() => apriCas(q), 50); } }); // il pilota si ritrova subito sul punto nuovo
    const okP = q => q && q.map && q.x >= 0 && q.x <= 1 && q.y >= 0 && q.y <= 1, mp = new Map(S.med.map(q => [q.id, q.x + ',' + q.y])); S.ask = !!m.ask; S.exf = okP(m.exf) && AREA[m.exf.size] ? m.exf : null; S.med = (Array.isArray(m.med) ? m.med : []).filter(q => okP(q) && typeof q.id === 'string' && STMED[q.st]).slice(0, 10);
    S.med.forEach(q => { if (q.mypil && mp.has(q.id) && mp.get(q.id) !== q.x + ',' + q.y && qui(q)) setTimeout(() => apriEx(q.id, true), 50); });
    S.list = (Array.isArray(m.list) ? m.list : []).filter(s => s && typeof s.id === 'string' && /^\d{20}$/.test(s.sidc) && s.x >= 0 && s.x <= 1 && s.y >= 0 && s.y <= 1 && s.map).slice(0, 400).map(s => Object.assign({}, s, { std: s.std === 'APP6' ? 'APP6' : '2525', n: Math.min(99, Math.max(1, s.n | 0)), sure: s.sure !== false, note: String(s.note || '').slice(0, 80), by: String(s.by || '').slice(0, 20), ok: String(s.ok || '').slice(0, 20) }));
    if (prima && !m.first) S.list.forEach(s => { if (was.get(s.id) !== s.st) nuovi.set(s.id, performance.now()); }); if (nuovi.size && !anim) anim = requestAnimationFrame(batti);
    $('stage').classList.toggle('sigon', S.on); $('stage').classList.toggle('nosym', S.on && !can()); if (S.on && !can()) { bozza = null; if (!/^(nuova|ex):/.test(sposta)) sposta = ''; if (c0 || !prima) { $('units').classList.remove('open'); $('stage').classList.remove('units'); } if (tool === 'sym') setTool('pan'); }
    if (!S.on) { aperto = mira = exAp = ''; modEx = null; bozza = null; codaF = ''; coda.classList.remove('open'); box.classList.remove('open'); }
    draw(); if (T3.on) ask3();
  });
  setInterval(() => { if (S.on && (S.list.length || S.cas.length || S.med.length) && !document.hidden) { draw(); if (T3.on) ask3(); } }, 20000);
  return { get on() { return S.on; }, get cas() { return S.cas; }, get zone() { return S.cas.length + S.med.length + (S.exf ? 1 : 0); }, get med() { return S.med; }, get exf() { return S.exf; }, aree, can, list, itOf, segno, vecchio, put, get role() { return S.role; }, mapId };
})();
