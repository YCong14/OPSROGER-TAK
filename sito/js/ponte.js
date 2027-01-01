// Quando la mappa e' aperta dentro OPSROGER Radio, i tasti arrivano qui: tenendo premuto un tasto della radio (V di partenza, piu' quelli rapidi) la si avvisa di trasmettere.
// Il messaggio dice solo quale di quei tasti e' premuto o lasciato. Aperta da sola, la mappa non fa niente di tutto questo.
if (window.parent !== window) {
  let giu = '', code = 'KeyV', altri = []; const buono = c => typeof c === 'string' && /^[A-Za-z0-9]{1,24}$/.test(c);
  const say = (on, c) => { if (on ? giu : !giu) return; const k = on ? c : giu; giu = on ? c : ''; window.parent.postMessage({ opsr: 'ptt', down: on, code: k }, '*'); };
  addEventListener('message', e => { if (e.source === window.parent && e.data && e.data.opsr === 'tasto' && buono(e.data.code)) { say(false); code = e.data.code; altri = Array.isArray(e.data.altri) ? e.data.altri.filter(buono).slice(0, 8) : []; } });
  const typing = t => t && t.tagName && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable);
  addEventListener('keydown', e => { if ((e.code === code || altri.includes(e.code)) && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)) { if (e.code === 'Space') e.preventDefault(); if (!e.repeat) say(true, e.code); } });
  addEventListener('keyup', e => { if (e.code === giu) say(false); });
  addEventListener('blur', () => say(false)); document.addEventListener('visibilitychange', () => { if (document.hidden) say(false); });
  addEventListener('pointerdown', () => window.parent.postMessage({ opsr: 'clic' }, '*'), true); // la radio chiude menu e canali
  window.parent.postMessage({ opsr: 'ciao' }, '*');

  /* ---- la stanza della missione: la sceglie il Comando nella radio, qui si entra con un clic ---- */
  const SQR = { ROSSO: 'alfa', ARANCIONE: 'beta', BLU: 'gamma', VERDE: 'delta', GIALLO: 'epsilon' }, bar = elx('div'); bar.id = 'stz'; bar.setAttribute('role', 'region'); document.body.append(bar);
  let R = null, no = '', dove = null, entro = false, errore = '', firma = '', chiedi = false;
  const say2 = () => { if (dove !== (room || '')) { dove = room || ''; window.parent.postMessage({ opsr: 'stanza', code: dove }, '*'); } };
  async function entra(cod) {
    if (entro || !R) return; if (cod !== undefined) { if (!cod) { errore = 'Enter the team code'; return dipingi(); } const t = $('teamIn'); t.value = cod; t.oninput(); }
    if (!teamKey) { chiedi = true; return dipingi(); }
    const q = R; entro = true; errore = ''; dipingi(); if (document.documentElement.classList.contains('land')) $('homeIn').click(); if (room) leaveRoom();
    let nick = q.name.slice(0, 16).trim(); if (!nick || isBad(nick)) nick = $('nameIn').value;
    try { await joinRoom(q.code, nick); } catch (e) { showErr('Could not reach the server'); }
    if (!room) { errore = $('joinErr').textContent || 'Could not reach the server'; showErr(''); chiedi = errore === 'Wrong team code' || /codice squadra/i.test(errore); entro = false; return dipingi(); }
    chiedi = false; $('menu').classList.remove('open');
    for (let i = 0; i < 40 && room === q.code && !SQ.on && !SQ.missing; i++) await new Promise(r => setTimeout(r, 250));      // la squadra si sceglie da sola, se non ne ho gia' una
    const s = SQR[q.squad]; if (room === q.code && s && SQ.on && !mySq() && sqOf(s)) { await moveTo(null, s); if (sideEl.classList.contains('open')) closeSide(); }
    entro = false; say2(); dipingi();
  }
  function dipingi() {
    const on = !!R && room !== R.code && no !== R.code || (entro && !!R), g = JSON.stringify([on, R, entro, errore, chiedi, !!room, I18N.lang]); if (g === firma) return; firma = g; bar.textContent = ''; bar.classList.toggle('open', on); if (!on) return;
    const t = elx('div', 'stt'), n = elx('b', '', R.code.replace(/-/g, ' ')); n.dataset.noi18n = '1'; t.append(elx('span', '', 'Mission room'), n); bar.append(t); let i = null;
    if (chiedi) { i = elx('input'); i.type = 'password'; i.maxLength = 80; i.autocomplete = 'new-password'; i.placeholder = 'Team code (only the first time)'; i.setAttribute('aria-label', 'Team code'); i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') entra(i.value.trim()); }; bar.append(i); }
    const b = elx('button', 'si', entro ? 'Joining…' : room ? 'Change room' : 'Join'); b.type = 'button'; b.disabled = entro; b.onclick = () => entra(i ? i.value.trim() : undefined); bar.append(b);
    if (!entro) { const x = elx('button', 'u-x', '✕'); x.type = 'button'; x.title = 'Close'; x.onclick = () => { no = R.code; dipingi(); }; bar.append(x); } if (errore) bar.append(elx('div', 'ste', errore)); if (i) setTimeout(() => i.focus(), 0);
  }
  addEventListener('message', e => {
    if (e.source !== window.parent || !e.data || e.data.opsr !== 'segnali') return; const q = e.data.room, v = q && typeof q.code === 'string' && /^[a-z0-9-]{1,24}$/.test(q.code) ? { code: q.code, name: String(q.name || ''), squad: String(q.squad || '') } : null;
    if (!v || !R || v.code !== R.code) { errore = ''; chiedi = false; } if (!v) no = ''; R = v; dipingi();
  });
  setInterval(() => { say2(); dipingi(); }, 1000);
}
