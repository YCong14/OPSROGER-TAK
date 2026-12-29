/* Pagina iniziale: si vede aprendo l'indirizzo senza invito e senza una stanza gia' in corso. */
(() => {
  const H = $('home'), root = document.documentElement; if (!H || IS_ELECTRON) return;
  const mk = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const map = (window.SQUAD_MAPS || [])[0], photos = (CFG.homePhotos || []).filter(p => typeof p === 'string').slice(0, 6);
  let built = false, prompt = null;

  // Curve di livello: un rilievo inventato, sempre uguale, disegnato una volta sola.
  function relief(cv) {
    const w = cv.width = Math.min(1600, innerWidth), h = cv.height = Math.min(1000, innerHeight), x = cv.getContext('2d'), g = 14, nx = Math.ceil(w / g) + 1, ny = Math.ceil(h / g) + 1;
    const hills = []; let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 16; i++) hills.push([rnd() * w, rnd() * h, 90 + rnd() * 240, .4 + rnd()]);
    const f = (i, j) => hills.reduce((a, q) => a + q[3] * Math.exp(-((i * g - q[0]) ** 2 + (j * g - q[1]) ** 2) / (2 * q[2] * q[2])), 0);
    const z = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) z.push(f(i, j));
    for (let L = 1; L < 34; L++) {
      const t = L * .1; x.beginPath();
      for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const a = z[j * nx + i], b = z[j * nx + i + 1], c = z[(j + 1) * nx + i + 1], d = z[(j + 1) * nx + i], p = [];
        if (a > t !== b > t) p.push([i + (t - a) / (b - a), j]); if (b > t !== c > t) p.push([i + 1, j + (t - b) / (c - b)]);
        if (d > t !== c > t) p.push([i + (t - d) / (c - d), j + 1]); if (a > t !== d > t) p.push([i, j + (t - a) / (d - a)]);
        for (let k = 0; k + 1 < p.length; k += 2) { x.moveTo(p[k][0] * g, p[k][1] * g); x.lineTo(p[k + 1][0] * g, p[k + 1][1] * g); }
      }
      x.lineWidth = L % 5 ? 1 : 1.8; x.strokeStyle = L % 5 ? 'rgba(150,165,150,.13)' : 'rgba(150,165,150,.24)'; x.stroke();
    }
  }
  function build() {
    if (built) return; built = true;
    const bg = $('homeBg');
    if (photos.length) { bg.className = 'ph n' + photos.length; photos.forEach(p => { const d = mk('div'); d.style.backgroundImage = 'url("' + encodeURI(p) + '")'; bg.appendChild(d); }); }
    else { const cv = mk('canvas'); bg.appendChild(cv); relief(cv); }
    if (!map) return;
    const box = $('homeMap'), im = mk('img'); im.alt = ''; im.draggable = false; im.src = map.data || map.file; box.appendChild(im);
    // Un'operazione d'esempio: due percorsi e qualche reparto, in percentuale sulla mappa.
    box.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 160 155.3" aria-hidden="true"><path class="r1" pathLength="1" d="M38.3 60.4C45.9 72.3 53.5 66.9 62.1 74.4S71.9 83.1 78.4 84.2"/><path class="r2" pathLength="1" d="M107.6 64.7C113.0 68.0 116.2 72.3 120.6 79.9"/></svg>');
    const sym = (id, x, y) => { try { const s = new ms.Symbol(id, { size: 26 }), d = mk('i'); d.style.left = x + '%'; d.style.top = y + '%'; d.innerHTML = s.asSVG(); box.appendChild(d); } catch (e) {} };
    const F = '10031000001211000000', E = '10061000001211000000', T = '10031000151202000000';
    [[F, 23.8, 38.8], [T, 21.6, 43.0], [F, 67.1, 41.8], [F, 70.3, 39.7], [E, 49.2, 54.7], [E, 51.9, 52.2], [E, 75.2, 51.4], [E, 28.7, 75.6], [E, 33.0, 71.5]].forEach(q => sym(...q));
  }
  function show() { try { sessionStorage.removeItem('opsr-in'); } catch (e) {} build(); root.classList.add('land'); H.hidden = false; $('case').inert = true; closeSide(); $('menu').classList.remove('open'); lang(); }
  function enter(toRoom) {
    try { sessionStorage.setItem('opsr-in', '1'); } catch (e) {} // ricaricando la scheda si resta sulla mappa
    root.classList.remove('land'); H.hidden = true; $('case').inert = false; resize(); draw();
    if (toRoom) { if (!$('menu').classList.contains('open')) $('b-menu').click(); const t = $('teamIn'), i = t && t.offsetParent && !t.value ? t : $('roomIn'); setTimeout(() => i.focus(), 0); }
    else { try { if (!localStorage.getItem('atak-tour')) setTimeout(() => tourShow(0), 500); } catch (e) {} }
  }
  function lang() { H.querySelectorAll('#homeLang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === I18N.lang)); }
  $('homeIn').onclick = () => enter(false); $('homeRoom').onclick = () => enter(true);
  H.querySelectorAll('#homeLang button').forEach(b => { b.onclick = () => { const o = [...$('lang').querySelectorAll('button')].find(q => q.textContent.trim().toLowerCase() === b.dataset.l); if (o) o.click(); lang(); }; });
  // "Installa" compare solo se il browser lo permette (Chrome ed Edge).
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; $('homeInst').hidden = false; });
  addEventListener('appinstalled', () => { $('homeInst').hidden = true; });
  $('homeInst').onclick = async () => { if (!prompt) return; prompt.prompt(); try { await prompt.userChoice; } catch (e) {} prompt = null; $('homeInst').hidden = true; };
  const t = $('title'); t.style.cursor = 'pointer'; t.title = 'Home page'; t.addEventListener('click', () => { if (!room) show(); });
  if (root.classList.contains('land')) show();
})();
