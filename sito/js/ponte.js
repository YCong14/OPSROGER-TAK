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
}
