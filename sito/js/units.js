/* Aggiunte della squadra: barra laterale delle unita', stato rapido, libreria mappe, lingua. */
(function () {
  const AFF = [['3', 'Friend', '#3b82f6', '#fff'], ['6', 'Enemy', '#ef4444', '#fff'], ['4', 'Neutral', '#22c55e', '#111'], ['1', 'Unknown', '#facc15', '#111']];
  const STA = [['0', 'Active', '#555', '#fff'], ['3', 'Disabled', '#f59e0b', '#111'], ['4', 'Destroyed', '#ddd', '#111']];
  // [nome, gruppo di simboli, icona, modificatore 1]
  const UNITS = [
    ['Troops', [['Infantry', '10', '121100'], ['Mech infantry', '10', '121102'], ['Special forces', '10', '121700'], ['Sniper', '10', '121500'], ['Recon', '10', '121300'], ['Medic', '10', '161300'], ['Anti-tank', '10', '120400'], ['Mortar', '10', '130800'], ['Machine gun', '15', '110200'], ['Anti-air team', '10', '130100'], ['Engineers', '10', '140700'], ['Bomb disposal', '10', '140800'], ['Artillery', '10', '130300'], ['Military police', '10', '141200'], ['Supply', '10', '160200']]],
    ['Ground vehicles', [['Tank', '15', '120200'], ['IFV', '15', '120101'], ['APC', '15', '120103'], ['Armored car', '15', '120110'], ['Truck', '15', '140601'], ['Pickup', '15', '160201'], ['Car', '15', '160100'], ['Ambulance', '15', '140200'], ['Anti-air missiles', '15', '111100'], ['Howitzer', '15', '110900'], ['Rocket artillery', '15', '111600'], ['Radar', '15', '220300']]],
    ['Aircraft', [['Helicopter', '01', '110200'], ['Attack heli', '01', '110200', '01'], ['Transport heli', '01', '110200', '03'], ['Medevac heli', '01', '110200', '14'], ['Fighter', '01', '110104'], ['Attack plane', '01', '110102'], ['Cargo plane', '01', '110107'], ['Drone', '01', '110300']]],
    ['Boats', [['Patrol boat', '30', '120500'], ['RHIB', '30', '120801'], ['Landing craft', '30', '120308']]],
    ['Places and threats', [['Base', '20', '120802'], ['Hospital', '20', '120702'], ['Ammo cache', '20', '110300'], ['Warehouse', '20', '112000'], ['IED', '40', '110300'], ['Mine', '15', '210100'], ['Explosion', '40', '110600']]],
  ];
  // nome e schieramento di un simbolo, per il registro delle attivita'
  window.symName = s => { const a = (AFF.find(q => q[0] === s[3]) || AFF[3])[1]; for (const g of UNITS) for (const u of g[1]) if (u[1] === s.slice(4, 6) && u[2] === s.slice(10, 16) && (u[3] || '00') === (s.slice(16, 18) || '00')) return [u[0], a]; return ['Symbol', a]; };
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  const STD = [['2525', 'USA', '#3b82f6', '#fff'], ['APP6', 'NATO', '#3b82f6', '#fff']];
  let aff = '6', sta = '0', armed = null, std = '2525';
  try { if (localStorage.getItem('squad-std') === 'APP6') std = 'APP6'; } catch (e) {}
  const itemOf = u => ({ sidc: sidc20(aff, u[1], { icon: u[2], m1: u[3] || '00', status: sta }), std, o: {} });

  /* ---------- barra laterale ---------- */
  const U = el('div'); U.id = 'units';
  U.addEventListener('pointerdown', e => e.stopPropagation());
  const head = el('div', 'u-head'); head.appendChild(el('span', '', 'Units'));
  const x = el('button', 'u-x', '✕'); x.title = 'Close'; x.onclick = () => toggle(false); head.appendChild(x);
  const seg = (list, get, set) => {
    const s = el('div', 'u-seg');
    list.forEach(([v0, n, bg, ink]) => { const b = el('button', '', n); b.type = 'button'; b.style.setProperty('--k', bg); b.style.setProperty('--i', ink); b.onclick = () => set(v0); b.dataset.v = v0; s.appendChild(b); });
    s.paint = () => { const g = get(); s.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.v === g); b.setAttribute('aria-pressed', b.dataset.v === g); }); };
    s.paint(); return s;
  };
  const lab = (t, s) => { const d = el('div'); d.append(el('div', 'u-lab', t), s); return d; };
  const segA = seg(AFF, () => aff, n => { aff = n; segA.paint(); tiles(); });
  const segS = seg(STA, () => sta, n => { sta = n; segS.paint(); tiles(); });
  const segT = seg(STD, () => std, n => { std = n; SB.std = n; try { localStorage.setItem('squad-std', n); } catch (e) {} segT.paint(); tiles(); });
  segT.children[0].title = 'MIL-STD-2525D'; segT.children[1].title = 'APP-6D'; SB.std = std;
  const list = el('div'); list.id = 'uList';
  const hint = el('div', 'u-hint');
  const adv = el('button', 'u-adv', 'Other symbols…'); adv.onclick = () => { if (matchMedia('(max-width: 760px)').matches) toggle(false); disarm(); setTool('sym'); openSym(null); };
  U.append(head, lab('Symbol standard', segT), lab('Side', segA), lab('Condition', segS), list, hint, adv);
  $('stage').appendChild(U);
  const paintHint = () => { hint.textContent = armed ? 'Now click the map to place it. Esc cancels.' : 'Drag a symbol onto the map, or click it and then click the map.'; };

  function tiles() {
    const st = list.scrollTop; list.textContent = '';
    UNITS.forEach(([cat, us]) => {
      list.appendChild(el('h4', '', cat));
      const g = el('div', 'u-grid');
      us.forEach(u => {
        const b = el('button', 'u-tile' + (armed === u ? ' on' : '')); b.type = 'button';
        b.append(thumb(46, 38, (cx, w, h) => drawThumb(cx, itemOf(u), w, h)), el('span', '', u[0]));
        b.addEventListener('pointerdown', e => startDrag(e, u));
        b.onclick = e => { if (e.detail === 0 || !b.dataset.skip) arm(u); delete b.dataset.skip; };
        b.oncontextmenu = e => e.preventDefault();
        g.appendChild(b);
      });
      list.appendChild(g);
    });
    list.scrollTop = st; paintHint();
  }
  function arm(u) {
    if (!SIG.on && lockedOut()) return; // nella radio decide il ruolo, non il blocco della stanza
    if (armed === u) { disarm(); return; }
    setTool('sym'); closeSym(); armed = u; tiles();
    if (narrow()) { hide(); toast('Now click the map to place it. Esc cancels.'); }
  }
  function disarm() { if (!armed) return; armed = null; if (tool === 'sym') setTool('pan'); tiles(); }
  function put(u, p) {
    if (SIG.on) { armed = null; setTool('pan'); tiles(); if (narrow()) hide(); SIG.put(itemOf(u), p); return; }
    if (hidL.has('sym')) toggleLayer('sym');
    const it = Object.assign({ id: uuid(), type: 'sym' }, itemOf(u), { x: p[0], y: p[1], s: symS() });
    items.push(it); record({ t: 'add', it }); pushAdd(it); save();
    armed = null; setTool('pan'); sel = it; tiles(); if (narrow()) hide(); draw();
  }
  const _place = placeSym;
  placeSym = p => { if (armed) put(armed, p); else if (SIG.on) { const it = sbItem(); closeSym(); setTool('pan'); SIG.put(it, p); } else _place(p); };
  // Qualsiasi altro strumento annulla il simbolo in attesa.
  const _setTool = setTool;
  setTool = t => { _setTool(t); if (t !== 'sym' && armed) { armed = null; tiles(); } };

  function startDrag(e, u) {
    if (e.button !== 0) return;
    const btn = e.currentTarget, x0 = e.clientX, y0 = e.clientY; let g = null;
    const move = ev => {
      if (ev.pointerId !== e.pointerId) return;
      if (!g) {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
        if (!SIG.on && lockedOut()) { end(); return; }
        const z = T3.on ? 44 : Math.min(110, Math.max(26, symS() * v.s * 1.6));
        g = thumb(z, z * .85, (cx, w, h) => drawThumb(cx, itemOf(u), w, h)); g.id = 'uGhost'; document.body.appendChild(g);
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      }
      g.style.left = ev.clientX + 'px'; g.style.top = ev.clientY + 'px';
    };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      const had = !!g; end();
      if (!had) return;
      btn.dataset.skip = '1'; setTimeout(() => { delete btn.dataset.skip; }, 0);
      // Fuori dalla mappa: non si piazza niente.
      const sotto = document.elementFromPoint(ev.clientX, ev.clientY), q = sotto === c ? world(ev) : sotto === ov3 ? pick3(ev) : null; if (q) put(u, q);
    };
    const cancel = ev => { if (ev.pointerId === e.pointerId) end(); };
    const end = () => { if (g) g.remove(); g = null; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); };
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
  }
  const narrow = () => innerWidth <= 760;
  const hide = () => { U.classList.remove('open'); $('stage').classList.remove('units'); };
  function toggle(on, keep) {
    U.classList.toggle('open', on); $('stage').classList.toggle('units', on);
    $('b-sym').classList.toggle('on', on || tool === 'sym');
    if (!on) disarm(); else { closeSym(); tiles(); }
    if (!keep) { try { localStorage.setItem('squad-units', on ? '1' : '0'); } catch (e) {} }
  }
  $('b-sym').onclick = () => toggle(!U.classList.contains('open'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && armed) { disarm(); e.stopPropagation(); } }, true);

  // La mappa si centra nello spazio libero accanto alla barra.
  const _fit = fit;
  fit = function () {
    _fit(); if (!img || IS_ELECTRON) return;
    const open = U.classList.contains('open') && !narrow();
    const R = c.getBoundingClientRect(), w = R.width, h = R.height, L = Math.max(0, (open ? U : $('toolbar')).getBoundingClientRect().right - R.left + 8), k = (w - L) / w;
    v.s *= k; v.x = v.x * k + L; v.y = v.y * k + h * (1 - k) / 2; draw();
  };

  /* ---------- barra rapida: cambia un simbolo gia' piazzato ---------- */
  const B = el('div'); B.id = 'symbar'; B.addEventListener('pointerdown', e => e.stopPropagation());
  const isSym = i => i && i.type === 'sym' && /^\d{20}$/.test(i.sidc);
  const targets = () => tool !== 'pan' ? [] : multi.length ? multi.filter(isSym) : isSym(sel) ? [sel] : [];
  const same = at => { const t = targets().map(i => i.sidc[at]); return t.length && t.every(q => q === t[0]) ? t[0] : ''; };
  function change(at, val, only) {
    if (lockedOut()) return;
    const l = targets().filter(i => i.sidc.substr(at, val.length) !== val && (!only || only(i))).map(it => ({ it, before: clone(it) }));
    if (!l.length) return;
    l.forEach(q => { q.it.sidc = q.it.sidc.slice(0, at) + val + q.it.sidc.slice(at + val.length); pushUpd(q.it); });
    record({ t: 'mods', list: l }); save(); draw();
  }
  const bA = seg(AFF, () => same(3), n => change(3, n)), bS = seg(STA, () => same(6), n => change(6, n));
  const dup = el('button', 'dup', 'Duplicate');
  dup.onclick = () => {
    if (lockedOut()) return;
    const made = targets().map(i => Object.assign(clone(i), { id: uuid(), x: i.x + symS() * 1.3 }));
    if (!made.length) return;
    made.forEach(it => { items.push(it); record({ t: 'add', it }); }); pushAdd(made);
    if (multi.length) multi = made; else sel = made[0];
    save(); draw();
  };
  // Livello (squadra, plotone...): solo per le unita' di terra.
  const isLand = i => i.sidc.substr(4, 2) === '10';
  const ech = mkSelect([['', 'Size…']].concat(ECHS.slice(0, 9)), '', q => { if (q) change(8, q, isLand); }); ech.title = 'Unit size'; ech.className = 'ech';
  B.append(bA, el('i'), bS, el('i'), ech, dup); $('stage').appendChild(B);
  let last = '';
  const _draw = draw;
  draw = function () {
    _draw();
    const n = targets().length, lt = targets().filter(isLand), ec = lt.length && lt.every(i => i.sidc.substr(8, 2) === lt[0].sidc.substr(8, 2)) ? lt[0].sidc.substr(8, 2) : '', sig = n + same(3) + '|' + same(6) + '|' + lt.length + ec;
    if (sig !== last) { last = sig; B.classList.toggle('open', n > 0); bA.paint(); bS.paint(); ech.style.display = lt.length ? '' : 'none'; ech.value = ec; }
  };

  /* ---------- libreria mappe (salvata in questo browser) ---------- */
  let dbp = null;
  const idb = () => dbp || (dbp = new Promise((ok, no) => { const r = indexedDB.open('squad-tak', 1); r.onupgradeneeded = () => { r.result.createObjectStore('maps', { keyPath: 'id' }); r.result.createObjectStore('kv'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }));
  const op = (store, mode, fn) => idb().then(d => new Promise((ok, no) => { const t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); }));
  window.squadKV = { get: k => op('kv', 'readonly', s => s.get(k)), put: (k, x) => op('kv', 'readwrite', s => s.put(x, k)), del: k => op('kv', 'readwrite', s => s.delete(k)) };
  // Segni, piani e griglia di ogni mappa, usando l'app da soli.
  window.squadStash = () => { if (room || !mapKey) return; const k = 'ws:' + mapKey, w = clone({ items, v, pl: { list: PL.list, cur: PL.cur }, grid }); op('kv', 'readwrite', s => s.put(w, k)).catch(() => {}); }; // copia subito: la scrittura parte dopo, a mappa gia' cambiata
  window.squadUnstash = async carry => {
    const k = mapKey; let w = null; try { w = await op('kv', 'readonly', s => s.get('ws:' + k)); } catch (e) {}
    if (!w || room || mapKey !== k || (items.length && !carry)) return;
    const extra = carry ? items : []; // segni fatti sullo schermo nero, prima di aprire la mappa
    setPlans(w.pl && w.pl.list, w.pl && w.pl.cur, w.pl && w.pl.cur); items = (w.items || []).map(i => cleanItem(i, i.id)).filter(Boolean).concat(extra); if (w.v) v = w.v; if (w.grid) setGrid(w.grid, true);
    save(); draw(); paintSide(true);
  };
  let mine = [];
  const refresh = () => op('maps', 'readonly', s => s.getAll()).then(a => { mine = (a || []).sort((p, q) => q.t - p.t); paintSide(true); }).catch(() => {});
  // Secondo salvataggio dei segni: localStorage da solo a volte si perde e si ferma a 5 MB.
  const PREFS = ['squad-srv', 'squad-team', 'squad-lang', 'squad-std', 'squad-units', 'atak-name', 'atak-set', 'atak-member', 'atak-tour'];
  let bkT = 0, bkLast = 0;
  const backup = () => { clearTimeout(bkT); bkT = 0; if (room || !restored) return; const st = clone({ items, v, name, map: mapKey, pl: { list: PL.list, cur: PL.cur } }); op('kv', 'readwrite', s => s.put(st, 'state')).catch(() => {}); };
  const backPrefs = () => { const o = {}; PREFS.forEach(k => { const q = localStorage.getItem(k); if (q !== null) o[k] = q; }); if (Object.keys(o).length) op('kv', 'readwrite', s => s.put(o, 'prefs')).catch(() => {}); };
  let restored = false;
  const _save = save;
  save = function () { _save(); if (room) return; const now = Date.now(); if (now - bkLast > 400) { bkLast = now; backup(); } else { clearTimeout(bkT); bkT = setTimeout(() => { bkLast = Date.now(); backup(); }, 200); } };
  addEventListener('pagehide', () => { if (bkT) backup(); });
  async function restore() {
    try {
      let lost = false, had = false;
      try { lost = localStorage.getItem('squad-alive') === null; had = localStorage.getItem('atak') !== null; localStorage.setItem('squad-alive', '1'); } catch (e) {}
      const p = lost ? await op('kv', 'readonly', s => s.get('prefs')) : null;
      if (p) {
        PREFS.forEach(k => { if (typeof p[k] === 'string' && localStorage.getItem(k) === null) localStorage.setItem(k, p[k]); });
        if (p['squad-srv'] || p['squad-team']) { const st = await op('kv', 'readonly', s => s.get('state')); if (!had && st) localStorage.setItem('atak', JSON.stringify(st)); location.reload(); return; }
        if (p['squad-lang'] && p['squad-lang'] !== I18N.lang) $('lang').querySelectorAll('button')[p['squad-lang'] === 'it' ? 0 : 1].click();
      }
      if (!had && !room && !items.length) {
        const st = await op('kv', 'readonly', s => s.get('state'));
        if (st && Array.isArray(st.items) && !items.length && !room) { items = st.items.map(i => cleanItem(i, i.id)).filter(Boolean); v = st.v || v; name = st.name && st.name !== 'ROGER-TAK' ? st.name : name; mapKey = st.map || ''; if (st.pl) setPlans(st.pl.list, st.pl.cur, st.pl.cur); setTitle(); draw(); }
      }
    } catch (e) {} finally { restored = true; }
    setInterval(backPrefs, 20000); setTimeout(backPrefs, 1500);
    addEventListener('pagehide', backPrefs);
  }
  // Chiamate da index.html
  window.squadKeepCurrent = f => op('kv', 'readwrite', s => s.put(f, 'current')).catch(() => toast('Too big to keep after closing'));
  window.squadLoadCurrent = () => op('kv', 'readonly', s => s.get('current')).catch(() => null);
  window.squadMapLoaded = f => {
    if (f.squadLib) return;
    const same = mine.find(m => m.name === f.name && m.blob.size === f.size);
    const id = same ? same.id : uuid();
    op('maps', 'readwrite', s => s.put({ id, name: f.name || 'Map', blob: f, t: Date.now() })).then(refresh).catch(() => toast('Could not save the map to your library'));
  };
  async function blobOf(m) {
    if (m.data) { const [h, b] = m.data.split(','), bin = atob(b), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: h.slice(5).split(';')[0] }); }
    const r = await fetch(m.file); if (!r.ok) throw new Error(); return r.blob();
  }
  const okImg = f => /^image\/(png|jpeg|webp|gif)$/.test(f.type);
  async function addToLibrary(files) {
    const l = [...files].filter(okImg);
    if (!l.length) return toast('Use PNG, JPG, WebP or GIF images');
    let n = 0, lastM = null;
    for (const f of l) {
      const m = { id: uuid(), name: f.name || 'Map', blob: f, t: Date.now() + n };
      try { await op('maps', 'readwrite', s => s.put(m)); n++; lastM = m; } catch (e) { toast('Could not save the map to your library'); break; }
    }
    await refresh();
    if (!n) return;
    // Una mappa sola si apre subito, se non ne sostituisce una che la stanza sta usando.
    if (n === 1 && l.length === 1 && (!room || (!roomHasMap && !hostOnly()))) return openMap(base(lastM.name), async () => lastM.blob);
    toast(hostOnly() ? 'Saved in your list. Only the host can change the room map' : n === 1 ? 'Map saved. Press Open to use it' : n + ' maps saved. Press Open on the one to use');
  }
  const base = n => String(n).replace(/\.[a-z0-9]{2,5}$/i, '');
  const libIn = el('input'); libIn.type = 'file'; libIn.multiple = true; libIn.accept = 'image/png,image/jpeg,image/webp,image/gif'; libIn.id = 'libFile'; libIn.style.display = 'none';
  libIn.onchange = () => { addToLibrary([...libIn.files]); libIn.value = ''; }; document.body.appendChild(libIn);
  const nameField = m => {
    const i = el('input'); i.type = 'text'; i.maxLength = 40; i.value = base(m.name); i.title = 'Rename'; i.style.flex = '1';
    i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); });
    i.onchange = () => { const t = i.value.trim(); if (!t) { i.value = base(m.name); return; } m.name = t; op('maps', 'readwrite', s => s.put(m)).then(refresh).catch(() => {}); };
    return i;
  };
  async function openMap(name0, get) {
    try {
      const b = await get(), f = new File([b], name0 + '.' + (b.type.split('/')[1] || 'png'), { type: b.type });
      f.squadLib = true; loadFile(f);
    } catch (e) { toast('Could not read that image'); }
  }
  const btn = (t, c, f, ti) => { const b = el('button', 'sb ' + (c || ''), t); if (ti) b.title = ti; b.onclick = f; return b; };
  // In stanza cambiare mappa toglie i segni a tutti: serve un secondo clic. Fuori, ogni mappa conserva i suoi.
  const guarded = (label, f) => btn(label, '', e => { const b = e.currentTarget; if (!room || !items.length || !roomHasMap || b.dataset.arm) { f(); return; } b.dataset.arm = 1; b.classList.add('warn'); b.textContent = 'Clears marks?'; setTimeout(() => { delete b.dataset.arm; b.classList.remove('warn'); b.textContent = label; }, 3000); });
  const row = (n, bs) => { const r = el('div', 'srowi'); r.append(el('span', 'pn', n), ...bs); return r; };
  const _side = paintSide;
  paintSide = function (force) {
    _side(force);
    const ml = $('mpList'); if (!sideEl.classList.contains('open') || ml.querySelector('.sqlib')) return;
    const d = el('div', 'sqlib');
    d.appendChild(el('div', 'pe', 'My maps'));
    d.appendChild(btn('Add my maps', '', () => libIn.click()));
    if (!IS_ELECTRON && location.protocol !== 'file:') d.appendChild(btn('Create your map', '', () => { location.href = 'crea.html'; })); // da una foto dall'alto a una mappa disegnata
    if (!mine.length) d.appendChild(el('div', 'pe', 'Choose one or more images. They stay saved in this browser.'));
    mine.forEach(m => { const n = base(m.name), r = el('div', 'srowi'); r.append(nameField(m), ...[guarded('Open', () => openMap(n, async () => m.blob)), btn('✕', 'alt', () => op('maps', 'readwrite', s => s.delete(m.id)).then(refresh), 'Remove from library')]); d.appendChild(r); });
    d.appendChild(el('div', 'pe', 'Included maps'));
    (window.SQUAD_MAPS || []).forEach(m => d.appendChild(row(m.name, [guarded('Open', () => openMap(m.name, () => blobOf(m)))])));
    ml.appendChild(d);
  };
  refresh();

  /* ---------- stanze: codice squadra e server ---------- */
  const T = el('div'); T.id = 'srv';
  const inp = (ph, val, type) => { const i = el('input'); i.type = type || 'text'; i.placeholder = ph; i.value = val || ''; i.autocomplete = 'off'; i.spellcheck = false; i.addEventListener('keydown', e => e.stopPropagation()); return i; };
  const tk = inp('Team code', teamKey, 'password'); tk.id = 'teamIn'; tk.autocomplete = 'new-password'; tk.maxLength = 80;
  tk.oninput = () => { teamKey = tk.value.trim(); try { localStorage.setItem('squad-team', teamKey); backPrefs(); } catch (e) {} };
  tk.addEventListener('keydown', e => { if (e.key === 'Enter' && !room) $('joinBtn').click(); });
  T.appendChild(tk);
  if (!FIX.supabaseUrl) {
    const det = el('details'); det.open = !SUPABASE_URL; det.appendChild(el('summary', '', 'Connect Supabase'));
    const u = inp('Project URL: https://….supabase.co', CFG.supabaseUrl), k = inp('Publishable key: sb_publishable_…', CFG.supabaseKey), msg = el('div', 'srvmsg'), b = el('button', '', 'Save and reload'); u.id = 'srvUrl'; k.id = 'srvKey'; b.id = 'srvSave';
    const secret = q => { if (/^sb_secret_/i.test(q)) return true; try { return JSON.parse(atob(q.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch (e) { return false; } };
    b.onclick = () => {
      const m = /^(https:\/\/[a-z0-9-]+\.supabase\.co)(?:\/.*)?$/i.exec(u.value.trim()), key = k.value.trim();
      if (!u.value.trim() && !key) { localStorage.removeItem('squad-srv'); backPrefs(); setTimeout(() => location.reload(), 300); return; }
      if (!m) { msg.textContent = 'The URL must look like https://name.supabase.co'; return; }
      if (secret(key)) { k.value = ''; msg.textContent = 'That is a secret key: never use it here. Copy the publishable one.'; return; }
      if (!/^sb_publishable_/.test(key) && !/^eyJ/.test(key)) { msg.textContent = 'The key must start with sb_publishable_'; return; }
      try { localStorage.setItem('squad-srv', JSON.stringify({ supabaseUrl: m[1].toLowerCase(), supabaseKey: key })); backPrefs(); } catch (e) {}
      setTimeout(() => location.reload(), 300);
    };
    det.append(u, k, b, msg); T.appendChild(det);
  }
  $('recent').before(T);
  const _joined = setJoinedUI; setJoinedUI = on => { _joined(on); tk.readOnly = on; share.hidden = !on; paintNet(); };
  if (room) { tk.readOnly = true; }
  // Link di invito aperto senza codice squadra: mostra subito dove scriverlo.
  try { const q = new URLSearchParams(location.search).get('room'); if (q && !teamKey && SUPABASE_URL) { $('roomIn').value = roomKey(q).replace(/-/g, ' '); $('menu').classList.add('open'); setTimeout(() => tk.focus(), 1300); } } catch (e) {}

  /* ---------- lingua e crediti ---------- */
  const L = el('div'); L.id = 'lang'; L.dataset.noi18n = '1';
  [['it', 'IT', 'Italiano'], ['en', 'EN', 'English']].forEach(([k, n, t]) => { const b = el('button', I18N.lang === k ? 'on' : '', n); b.type = 'button'; b.title = t; b.onclick = () => { I18N.set(k); backPrefs(); L.querySelectorAll('button').forEach(q => q.classList.toggle('on', q === b)); }; L.appendChild(b); });
  $('avs').before(L);
  const share = $('shareBtn'); share.onclick = () => $('invBtn').click(); share.addEventListener('pointerdown', e => e.stopPropagation());
  const cr = el('div', 'sqcred', 'Based on RO-TAK by rice-evans, MIT license.'); $('menu').appendChild(cr);

  tiles();
  let open = innerWidth > 900 && !IS_ELECTRON && window.parent === window; // dentro la radio parte chiuso: piu' spazio alla mappa
  try { const s = localStorage.getItem('squad-units'); if (s) open = s === '1' && innerWidth > 760; } catch (e) {}
  toggle(open, true); setTool('pan'); if (open) $('b-sym').classList.add('on');

  // Si parte dallo schermo nero. La mappa torna da sola solo se ci avevo lasciato dei segni.
  window.squadStart = async () => {
    if (img || room) return;
    if (items.length || PL.list.length > 1) { const f = await squadLoadCurrent(); if (f && !img && !room) setImg(URL.createObjectURL(f), { solo: true }); return; }
    squadStash(); // conserva la griglia di quella mappa
    mapKey = ''; name = 'OPSROGER-TAK'; v = { x: 0, y: 0, s: 1, r: 0 }; setCredit(null, true); setGrid(null, true);
    try { localStorage.removeItem('atak-map'); } catch (e) {}
    op('kv', 'readwrite', s => s.delete('current')).catch(() => {});
    setTitle(); save(); draw();
  };
  restore().then(squadStart);
})();
