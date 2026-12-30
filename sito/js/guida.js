/* Guida per la squadra: lingua e scelta del ruolo. Il link puo' portare gia' lingua e ruolo, es. guida.html?l=en&r=pilota */
(() => {
  const q = new URLSearchParams(location.search), all = s => [...document.querySelectorAll(s)]; let l = q.get('l');
  try { if (l !== 'it' && l !== 'en') l = localStorage.getItem('squad-lang'); } catch (e) {} if (l !== 'it' && l !== 'en') l = /^it/i.test(navigator.language || '') ? 'it' : 'en';
  let r = q.get('r'); if (!document.getElementById('p-it-' + r)) r = 'membro';
  function mostra() {
    document.documentElement.lang = l; document.title = (l === 'it' ? 'Guida per la squadra' : 'Squad guide') + ' · OPSROGER';
    all('.l').forEach(e => { e.hidden = e.lang !== l; }); all('#lingua button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === l));
    all('.ruolo').forEach(p => { p.hidden = p.dataset.r !== r; }); all('.tabs button').forEach(b => { b.setAttribute('aria-selected', b.dataset.r === r); b.tabIndex = b.dataset.r === r ? 0 : -1; });
  }
  all('#lingua button').forEach(b => { b.onclick = () => { l = b.dataset.l; try { localStorage.setItem('squad-lang', l); } catch (e) {} mostra(); }; });
  all('.tabs button').forEach(b => { b.onclick = () => { r = b.dataset.r; mostra(); }; b.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const t = [...b.parentNode.children], n = t[(t.indexOf(b) + d + t.length) % t.length]; n.click(); n.focus(); }; });
  mostra(); if (/^#(it|en)-/.test(location.hash)) { const e = document.getElementById(l + location.hash.slice(3)); if (e) e.scrollIntoView(); }
})();
