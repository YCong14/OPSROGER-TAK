/* Sala briefing: scheda di una missione da scaricare in PNG o copiare come testo per Discord. Tutto resta nel browser. */
(() => {
  const $ = i => document.getElementById(i), MAXI = 6, LIM = 2000, T = {
    it: { tema: 'Tema', carattere: 'Stile delle scritte', stemma: 'Stemma', mettiSt: 'Aggiungi uno stemma', cambiaSt: 'Cambia stemma', viaSt: 'Togli', stemmaT: 'Se lo lasci vuoto, l’immagine esce senza. Meglio un PNG con lo sfondo trasparente.', testata: 'Nome della testata', tema_scheda: 'Scheda', tema_giornale: 'Giornale', tema_poster: 'Poster', tema_web: 'Webjournal', tema_news: 'News online', tema_tv: 'Telecronaca', car_auto: 'Automatico (del tema)', car_plex: 'Moderno', car_roman: 'Roman (Times)', car_elegante: 'Elegante', car_macchina: 'Macchina da scrivere', car_manifesto: 'Manifesto', car_stencil: 'Stencil militare', car_digitale: 'Digitale', car_gotico: 'Gotico', notaTv: 'In TV entrano il titolo, l’inizio del testo, i primi compiti e due immagini. In basso resta scritto che è un evento di gioco.', notaNews: 'In basso resta scritto, in piccolo, che è un evento di gioco.', pagina: 'Sala briefing', miei: 'I miei briefing', nuovo: 'Nuovo', elimina: 'Elimina', sicuro: 'Sicuro?', nome: 'Nome della missione', luogo: 'Luogo', quando: 'Quando', log: 'Briefing log', compiti: 'Compiti', extra: 'Compiti facoltativi', immagini: 'Immagini dell’operazione', immaginiT: 'Fino a 6. Puoi anche trascinarle qui o incollarle con Ctrl+V. La prima è quella grande.', scegli: 'Aggiungi immagini', aggiungi: 'Aggiungi', privato: 'Il briefing si salva da solo su questo dispositivo e non viene inviato a nessuno.', vImg: 'Immagine', vTxt: 'Testo per Discord', scarica: 'Scarica PNG', copiaI: 'Copia immagine', copia: 'Copia il testo', parte: 'Copia la parte %', pNome: 'Convoglio Goldson', pLuogo: 'Soulisvuono, Finlandia', pLog: 'Perché si parte, cosa sappiamo, cosa ci aspettiamo…', pCompito: 'Nuovo compito', pDida: 'Descrizione', senza: 'Senza nome', su: 'Sposta su', giu: 'Sposta giù', via: 'Togli', fatto: 'Fatto', copiato: 'Copiato: ora incolla su Discord', noCopia: 'Il browser non mi lascia copiare. Usa Scarica PNG', noCopiaT: 'Il browser non mi lascia copiare. Seleziona il testo a mano', scaricato: 'Immagine scaricata', noFoto: 'Questo file non è un’immagine che riesco ad aprire', troppe: 'Al massimo 6 immagini', noSalva: 'Non riesco a salvare: lo spazio del browser potrebbe essere pieno', sta: '% caratteri su 2000: sta in un messaggio', lungo: '% caratteri: Discord ne accetta 2000, quindi l’ho diviso in % messaggi', vuoto: 'Scrivi qualcosa e qui compare il testo', ant: 'Anteprima dell’immagine del briefing' },
    en: { tema: 'Theme', carattere: 'Lettering style', stemma: 'Emblem', mettiSt: 'Add an emblem', cambiaSt: 'Change emblem', viaSt: 'Remove', stemmaT: 'Leave it empty and the image has none. A PNG with a transparent background works best.', testata: 'Publication name', tema_scheda: 'Card', tema_giornale: 'Newspaper', tema_poster: 'Poster', tema_web: 'Webjournal', tema_news: 'Online news', tema_tv: 'TV broadcast', car_auto: 'Automatic (theme’s own)', car_plex: 'Modern', car_roman: 'Roman (Times)', car_elegante: 'Elegant', car_macchina: 'Typewriter', car_manifesto: 'Billboard', car_stencil: 'Military stencil', car_digitale: 'Digital', car_gotico: 'Blackletter', notaTv: 'On TV you get the title, the start of the text, the first tasks and two images. A small line says it is an in-game event.', notaNews: 'A small line at the bottom says it is an in-game event.', pagina: 'Briefing room', miei: 'My briefings', nuovo: 'New', elimina: 'Delete', sicuro: 'Sure?', nome: 'Mission name', luogo: 'Location', quando: 'When', log: 'Briefing log', compiti: 'Tasks', extra: 'Optional tasks', immagini: 'Operation images', immaginiT: 'Up to 6. You can also drop them here or paste with Ctrl+V. The first one is the large one.', scegli: 'Add images', aggiungi: 'Add', privato: 'The briefing saves itself on this device and is not sent to anyone.', vImg: 'Image', vTxt: 'Text for Discord', scarica: 'Download PNG', copiaI: 'Copy image', copia: 'Copy text', parte: 'Copy part %', pNome: 'Goldson convoy', pLuogo: 'Soulisvuono, Finland', pLog: 'Why we go, what we know, what to expect…', pCompito: 'New task', pDida: 'Description', senza: 'Untitled', su: 'Move up', giu: 'Move down', via: 'Remove', fatto: 'Done', copiato: 'Copied: now paste it in Discord', noCopia: 'The browser won’t let me copy. Use Download PNG', noCopiaT: 'The browser won’t let me copy. Select the text by hand', scaricato: 'Image downloaded', noFoto: 'I can’t open this file as an image', troppe: 'Six images at most', noSalva: 'Could not save: the browser storage may be full', sta: '% characters of 2000: fits in one message', lungo: '% characters: Discord accepts 2000, so I split it into % messages', vuoto: 'Write something and the text appears here', ant: 'Preview of the briefing image' }
  };
  let lang = null; try { lang = localStorage.getItem('squad-lang'); } catch (e) {} if (lang !== 'it' && lang !== 'en') lang = /^it/i.test(navigator.language || '') ? 'it' : 'en';
  const tr = (k, ...v) => { let i = 0; return T[lang][k].replace(/%/g, () => v[i++]); }, loc = () => lang === 'it' ? 'it-IT' : 'en-GB';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  let tA; const avviso = (t, male) => { const a = $('avviso'); a.textContent = t; a.className = 'si' + (male ? ' male' : ''); clearTimeout(tA); tA = setTimeout(() => { a.className = ''; }, 3200); };
  const nuovoB = () => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t: '', l: '', w: '', b: '', g: [], f: [], im: [], tema: 'scheda', car: '', te: '', st: null, at: 0 });
  let B = nuovoB(), tutti = [], vista = 'img'; const bmp = new Map(); // immagine -> { i, u }

  /* ---------- memoria del browser ---------- */
  let dbP = null; const db = () => dbP || (dbP = new Promise((ok, no) => { const r = indexedDB.open('opsr-briefing', 1); r.onupgradeneeded = () => r.result.createObjectStore('b', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const st = async (m, f) => { const d = await db(); return new Promise((ok, no) => { const x = d.transaction('b', m), r = f(x.objectStore('b')); x.oncomplete = () => ok(r.result); x.onerror = x.onabort = () => no(x.error); }); };
  const pieno = b => !!(b.te || b.t || b.l || b.w || b.b || b.g.length || b.f.length || b.im.length);
  let tS = 0, dopo = Promise.resolve();
  function salva() { clearTimeout(tS); tS = 0; if (!pieno(B)) return dopo; B.at = Date.now(); const c = { ...B, g: B.g.map(x => ({ ...x })), f: B.f.map(x => ({ ...x })), im: B.im.map(x => ({ ...x })) }; const k = tutti.findIndex(x => x.id === c.id); if (k < 0) tutti.unshift(c); else tutti[k] = c; elenco(); try { localStorage.setItem('briefing-ult', c.id); } catch (e) {} return dopo = dopo.then(() => st('readwrite', s => s.put(c))).catch(() => avviso(tr('noSalva'), true)); }
  const cambia = () => { clearTimeout(tS); tS = setTimeout(salva, 500); disegna(); };
  addEventListener('pagehide', () => { if (tS) salva(); }); document.addEventListener('visibilitychange', () => { if (document.hidden && tS) salva(); });
  function elenco() { const q = $('quale'), l = tutti.slice().sort((a, b) => b.at - a.at); if (!l.some(x => x.id === B.id)) l.unshift(B); q.textContent = ''; l.forEach(x => { const o = el('option', '', (x.id === B.id ? B.t : x.t) || tr('senza')); o.value = x.id; q.appendChild(o); }); q.value = B.id; $('elimina').disabled = !pieno(B) && tutti.length === 0; }
  function apri(b) { if (tS) salva(); B = { ...nuovoB(), ...b, g: b.g.map(x => ({ ...x })), f: b.f.map(x => ({ ...x })), im: b.im.map(x => ({ ...x })) }; bmp.forEach(x => URL.revokeObjectURL(x.u)); bmp.clear(); ['t', 'l', 'w', 'b', 'te'].forEach(k => { $(k).value = B[k]; }); if (!BRIEF.TEMI[B.tema]) B.tema = 'scheda'; aspetto(); try { localStorage.setItem('briefing-ult', B.id); } catch (e) {} elenco(); liste(); disegna(); }

  /* ---------- modulo ---------- */
  ['t', 'l', 'w', 'b', 'te'].forEach(k => { $(k).addEventListener('input', () => { B[k] = $(k).value; if (k === 't') $('quale').selectedOptions[0].textContent = B.t || tr('senza'); cambia(); }); });
  $('modulo').onsubmit = e => e.preventDefault();
  const IC = { su: 'M6 15l6-6 6 6', giu: 'M6 9l6 6 6-6', via: 'M18 6L6 18M6 6l12 12' };
  function tasto(k, no, f) { const b = el('button'); b.type = 'button'; b.title = tr(k); b.setAttribute('aria-label', tr(k)); b.disabled = !!no; b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + IC[k] + '"/></svg>'; b.onclick = f; return b; }
  const mossa = (a, i, j) => { a.splice(j, 0, a.splice(i, 1)[0]); liste(); cambia(); };
  function comandi(li, a, i) { li.append(tasto('su', i === 0, () => mossa(a, i, i - 1)), tasto('giu', i === a.length - 1, () => mossa(a, i, i + 1)), tasto('via', false, () => { a.splice(i, 1); liste(); cambia(); })); }
  function liste() {
    [['g', 'compiti'], ['f', 'extra']].forEach(([k, n]) => { const o = $(k); o.textContent = ''; B[k].forEach((x, i) => { const li = el('li', x.ok ? 'ok' : ''), c = el('input'), t = el('input'); c.type = 'checkbox'; c.checked = !!x.ok; c.title = tr('fatto'); c.setAttribute('aria-label', tr('fatto') + ': ' + x.t); c.onchange = () => { x.ok = c.checked; li.className = x.ok ? 'ok' : ''; cambia(); }; t.type = 'text'; t.maxLength = 140; t.value = x.t; t.setAttribute('aria-label', tr(n) + ' ' + (i + 1)); t.oninput = () => { x.t = t.value; cambia(); }; t.onchange = () => { if (!t.value.trim()) { B[k] = B[k].filter(y => y !== x); liste(); cambia(); } }; li.append(c, t); comandi(li, B[k], i); o.appendChild(li); }); });
    const o = $('im'); o.textContent = ''; B.im.forEach((x, i) => { const li = el('li'), im = el('img'), t = el('input'); im.alt = ''; im.src = bitmap(x).u; t.type = 'text'; t.maxLength = 90; t.value = x.d; t.placeholder = tr('pDida'); t.setAttribute('aria-label', tr('pDida') + ' ' + (i + 1)); t.oninput = () => { x.d = t.value; cambia(); }; li.append(im, t); comandi(li, B.im, i); o.appendChild(li); }); $('scegli').disabled = B.im.length >= MAXI;
  }
  function aggiungi(k) { const i = $(k + 'N'), r = i.value.split(/\n/).map(x => x.trim()).filter(Boolean); if (!r.length) return i.focus(); r.forEach(t => { if (B[k].length < 20) B[k].push({ t: t.slice(0, 140), ok: false }); }); i.value = ''; liste(); cambia(); i.focus(); }
  ['g', 'f'].forEach(k => { $(k + 'A').onclick = () => aggiungi(k); $(k + 'N').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); aggiungi(k); } });
    $(k + 'N').addEventListener('paste', e => { const r = (e.clipboardData.getData('text') || '').split(/\r?\n/).map(x => x.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim()).filter(Boolean); if (r.length < 2) return; e.preventDefault(); r.forEach(t => { if (B[k].length < 20) B[k].push({ t: t.slice(0, 140), ok: false }); }); liste(); cambia(); }); }); // un elenco incollato diventa piu' compiti
  $('nuovo').onclick = () => { if (tS) salva(); apri({ ...nuovoB(), tema: B.tema, car: B.car, te: B.te, st: B.st }); $('t').focus(); };
  $('quale').onchange = () => { const b = tutti.find(x => x.id === $('quale').value); if (b) apri(b); };
  let tE = 0; const calma = () => { clearTimeout(tE); tE = 0; $('elimina').className = ''; $('elimina').textContent = tr('elimina'); };
  $('elimina').onclick = async () => { if (!tE) { $('elimina').className = 'sicuro'; $('elimina').textContent = tr('sicuro'); tE = setTimeout(calma, 3500); return; } calma(); clearTimeout(tS); tS = 0; const id = B.id; tutti = tutti.filter(x => x.id !== id); dopo = dopo.then(() => st('readwrite', s => s.delete(id))).catch(() => {}); apri(tutti.slice().sort((a, b) => b.at - a.at)[0] || nuovoB()); };

  /* ---------- aspetto: tema, caratteri, stemma, testata ---------- */
  function aspetto() {
    const o = $('temi'); o.textContent = ''; Object.keys(BRIEF.TEMI).forEach(k => { const b = el('button', '', tr('tema_' + k)); b.type = 'button'; b.setAttribute('aria-pressed', B.tema === k); b.onclick = () => { B.tema = k; aspetto(); cambia(); $('temi').querySelector('[aria-pressed="true"]').focus(); }; o.appendChild(b); });
    const q = $('car'); q.textContent = ''; [''].concat(['plex', 'roman', 'elegante', 'macchina', 'manifesto', 'stencil', 'digitale', 'gotico']).forEach(k => { const z = el('option', '', tr('car_' + (k || 'auto'))); z.value = k; q.appendChild(z); }); q.value = B.car || '';
    $('notaTema').textContent = B.tema === 'tv' ? tr('notaTv') : BRIEF.notizia(B.tema) ? tr('notaNews') : ''; $('lTe').hidden = !BRIEF.notizia(B.tema); $('te').placeholder = BRIEF.TESTI[lang].te[B.tema] || '';
    const s = $('anteStemma'); s.textContent = ''; if (B.st) { const i = el('img'); i.alt = tr('stemma'); i.src = bitmap(B.st).u; s.appendChild(i); } $('mettiSt').textContent = tr(B.st ? 'cambiaSt' : 'mettiSt'); $('viaSt').hidden = !B.st;
  }
  $('car').onchange = () => { B.car = $('car').value; cambia(); };
  $('mettiSt').onclick = () => $('fileSt').click(); $('viaSt').onclick = () => { B.st = null; aspetto(); cambia(); };
  $('fileSt').onchange = async e => { const f = e.target.files[0], di = B; e.target.value = ''; if (!f) return; const i = new Image(), u = URL.createObjectURL(f); try { i.src = u; await i.decode(); } catch (x) { URL.revokeObjectURL(u); return avviso(tr('noFoto'), true); } // le trasparenze restano
    const w = i.naturalWidth || 512, h = i.naturalHeight || 512, k = Math.min(1, 700 / Math.max(w, h)), c = el('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); const o = await new Promise(r => c.toBlob(r, 'image/png')); if (!o || B !== di) return; B.st = { k: Math.random().toString(36).slice(2), f: o }; aspetto(); cambia(); };

  /* ---------- immagini ---------- */
  function bitmap(x) { let q = bmp.get(x.k); if (!q) { q = { i: new Image(), u: URL.createObjectURL(x.f) }; q.i.onload = disegna; q.i.src = q.u; bmp.set(x.k, q); } return q; }
  async function prendi(files) {
    const di = B; for (const f of files) {
      if (di.im.length >= MAXI) { avviso(tr('troppe'), true); break; }
      let b = null; try { b = await createImageBitmap(f); } catch (e) {} if (!b) { avviso(tr('noFoto'), true); continue; }
      const k = Math.min(1, 1800 / Math.max(b.width, b.height)), c = el('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); const x = c.getContext('2d'); x.fillStyle = '#0d0e10'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close();
      const o = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)); if (!o) { avviso(tr('noFoto'), true); continue; } if (B !== di) return; di.im.push({ k: Math.random().toString(36).slice(2), f: o, d: '', w: c.width, h: c.height });
    } if (B === di) { liste(); cambia(); }
  }
  $('scegli').onclick = () => $('file').click(); $('file').onchange = e => { prendi([...e.target.files]); e.target.value = ''; };
  addEventListener('paste', e => { const f = [...(e.clipboardData ? e.clipboardData.files : [])].filter(x => /^image\//.test(x.type)); if (f.length) { e.preventDefault(); prendi(f); } });
  let sopra = 0; const conFile = e => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  addEventListener('dragenter', e => { if (conFile(e)) { sopra++; document.body.classList.add('sopra'); } }); addEventListener('dragleave', e => { if (conFile(e) && --sopra <= 0) { sopra = 0; document.body.classList.remove('sopra'); } });
  addEventListener('dragover', e => { if (conFile(e)) e.preventDefault(); }); addEventListener('drop', e => { if (!conFile(e)) return; e.preventDefault(); sopra = 0; document.body.classList.remove('sopra'); prendi([...e.dataTransfer.files]); });

  /* ---------- disegno: i temi stanno in briefing-temi.js ---------- */
  const loc1 = q => q.filter(z => z.t.trim()).map(z => ({ t: z.t.trim(), ok: !!z.ok })), data = () => { const d = B.w ? new Date(B.w) : null; return d && !isNaN(d) ? d : null; };
  function dati() {
    const d = data(), X = BRIEF.TESTI[lang], s = B.st && bitmap(B.st).i; return { tema: B.tema, car: B.car, T: X, loc: loc(), titolo: B.t.trim() || X.senza, luogo: B.l.trim(), haData: !!d, data: d || new Date(), testo: B.b.trim(), g: loc1(B.g), f: loc1(B.f), testata: B.te.trim() || (X.te[B.tema] || ''), stemma: s && s.complete && s.naturalWidth ? s : null, im: B.im.map(q => ({ d: q.d.trim(), i: bitmap(q).i })).filter(q => q.i.complete && q.i.naturalWidth) };
  }
  const caricati = new Set(); function dipingi(c, k = 1) { BRIEF.disegna(c, dati(), k); BRIEF.font(B.tema, B.car).forEach(n => { if (caricati.has(n) || !document.fonts) return; caricati.add(n); Promise.all(['400', '500', '600', '700', '900', 'italic 400'].map(w => document.fonts.load(w + ' 30px ' + n).catch(() => {}))).then(() => { disegna(); }); }); }
  let rq = 0; function disegna() { if (rq) return; rq = requestAnimationFrame(() => { rq = 0; dipingi($('c')); $('c').setAttribute('aria-label', tr('ant') + (B.t ? ': ' + B.t : '')); testo(); }); }

  /* ---------- testo per Discord ---------- */
  function discord() {
    const o = []; if (B.t.trim()) o.push('# ' + B.t.trim()); const d = data(), s = d ? Math.floor(d / 1000) : 0, r = []; if (B.l.trim()) r.push('📍 ' + B.l.trim()); if (d) r.push('🕘 <t:' + s + ':F> (<t:' + s + ':R>)'); if (r.length) o.push(r.join('\n'));
    if (B.b.trim()) o.push('**' + tr('log') + '**\n' + B.b.trim().split('\n').map(x => '> ' + x).join('\n')); [['g', 'compiti'], ['f', 'extra']].forEach(([k, n]) => { const l = B[k].filter(q => q.t.trim()); if (l.length) o.push('**' + tr(n) + '**\n' + l.map(q => (q.ok ? '✅ ' : '⬜ ') + q.t.trim()).join('\n')); }); return o.join('\n');
  }
  function parti(t) {
    const o = []; let r = ''; t.split('\n').forEach(l => {
      const pr = l.startsWith('> ') ? '> ' : ''; for (;;) {
        const posto = LIM - (r ? r.length + 1 : 0); if (l.length <= posto) { r = r ? r + '\n' + l : l; return; }
        if (l.length > 300 && posto > 300) { let n = l.lastIndexOf(' ', posto); if (n < posto / 2) n = posto; r = r ? r + '\n' + l.slice(0, n) : l.slice(0, n); l = pr + l.slice(n).trimStart(); }
        o.push(r); r = '';
      } }); if (r) o.push(r); return o;
  }
  // Anteprima come la mostra Discord: titolo grande, grassetti, citazione, data leggibile. Si copia il testo vero.
  function comeDiscord(t) {
    const d = el('div', 'dc'), data1 = B.w ? new Date(B.w) : null; let q = null; t.split('\n').forEach(l => {
      if (l.startsWith('> ')) { if (!q) { q = el('blockquote'); d.appendChild(q); } q.appendChild(el('div', '', l.slice(2) || '\u00a0')); return; } q = null;
      if (l.startsWith('# ')) return d.appendChild(el('h3', '', l.slice(2))); const m = /^\*\*(.+)\*\*$/.exec(l); if (m) return d.appendChild(el('strong', '', m[1]));
      const r = el('div'); l.split(/(<t:\d+:[FR]>)/).forEach(x => { const z = /^<t:\d+:([FR])>$/.exec(x); if (!z || !data1) return r.append(x); const g = Math.round((data1 - Date.now()) / 864e5), h = Math.round((data1 - Date.now()) / 36e5); r.appendChild(el('span', 'ora', z[1] === 'F' ? data1.toLocaleString(loc(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : new Intl.RelativeTimeFormat(loc(), { numeric: 'auto' }).format(Math.abs(h) < 24 ? h : g, Math.abs(h) < 24 ? 'hour' : 'day'))); }); d.appendChild(r);
    }); return d;
  }
  let ultT = null; function testo() {
    const t = discord(), k = lang + t; if (k === ultT) return; ultT = k; const p = parti(t), c = $('conto'), o = $('parti'); c.className = p.length > 1 ? 'male' : ''; c.textContent = !t ? tr('vuoto') : p.length > 1 ? tr('lungo', t.length, p.length) : tr('sta', t.length); o.textContent = '';
    p.forEach((q, i) => { const d = el('div'), b = el('button', 'pieno', p.length > 1 ? tr('parte', i + 1) : tr('copia')); b.type = 'button'; b.onclick = async () => { try { await navigator.clipboard.writeText(q); avviso(tr('copiato')); } catch (e) { avviso(tr('noCopiaT'), true); } }; d.append(comeDiscord(q), b); o.appendChild(d); });
  }

  /* ---------- esportazione ---------- */
  const pronto = async () => { await Promise.all((B.st ? [B.st] : []).concat(B.im).map(q => bitmap(q).i.decode().catch(() => {}))); };
  async function png() { await pronto(); const c = el('canvas'); let b = null; for (const k of [1, .8, .62]) { dipingi(c, k); b = await new Promise(r => c.toBlob(r, 'image/png')); if (b && b.size < 9.5e6) break; } return b; } // Discord gratis: 10 MB
  $('scarica').onclick = async () => { const b = await png(); if (!b) return; const a = el('a'); a.href = URL.createObjectURL(b); a.download = 'briefing-' + ((B.t || tr('senza')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'opsroger') + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); avviso(tr('scaricato')); };
  $('copiaI').onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })]); avviso(tr('copiato')); } catch (e) { avviso(tr('noCopia'), true); } };
  const mostra = v => { vista = v; $('pImg').hidden = v !== 'img'; $('pTxt').hidden = v !== 'txt'; $('viste').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === v)); };
  $('viste').onclick = e => { const v = e.target.dataset.v; if (v) mostra(v); };

  /* ---------- lingua e avvio ---------- */
  function parole() { document.documentElement.lang = lang; document.title = tr('pagina') + ' · OPSROGER-TAK'; document.querySelectorAll('[data-t]').forEach(e => { e.textContent = tr(e.dataset.t); }); $('t').placeholder = tr('pNome'); $('l').placeholder = tr('pLuogo'); $('b').placeholder = tr('pLog'); $('gN').placeholder = $('fN').placeholder = tr('pCompito'); $('gN').setAttribute('aria-label', tr('pCompito')); $('fN').setAttribute('aria-label', tr('pCompito')); $('lingua').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === lang)); elenco(); liste(); aspetto(); disegna(); }
  $('lingua').onclick = e => { const l = e.target.dataset.l; if (l) { lang = l; try { localStorage.setItem('squad-lang', l); } catch (x) {} parole(); } };
  mostra('img'); parole();
  st('readonly', s => s.getAll()).then(l => { tutti = l || []; if (pieno(B)) return elenco(); let u = ''; try { u = localStorage.getItem('briefing-ult') || ''; } catch (e) {} const b = tutti.find(x => x.id === u) || tutti.slice().sort((a, z) => z.at - a.at)[0]; if (b) apri(b); else elenco(); }).catch(() => {});
})();
