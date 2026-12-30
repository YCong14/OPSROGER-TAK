// Quando la mappa e' aperta dentro OPSROGER Radio, i tasti arrivano qui: tenendo premuto il tasto scelto nella radio (V di partenza) la si avvisa di trasmettere.
// Il messaggio dice solo "premuto" o "lasciato". Aperta da sola, la mappa non fa niente di tutto questo.
if (window.parent !== window) {
  let down = false, code = 'KeyV';
  addEventListener('message', e => { if (e.source === window.parent && e.data && e.data.opsr === 'tasto' && /^[A-Za-z0-9]{1,24}$/.test(e.data.code)) { say(false); code = e.data.code; } });
  const say = on => { if (on !== down) { down = on; window.parent.postMessage({ opsr: 'ptt', down: on }, '*'); } };
  const typing = t => t && t.tagName && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable);
  addEventListener('keydown', e => { if (e.code === code && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target)) { if (code === 'Space') e.preventDefault(); if (!e.repeat) say(true); } });
  addEventListener('keyup', e => { if (e.code === code) say(false); });
  addEventListener('blur', () => say(false)); document.addEventListener('visibilitychange', () => { if (document.hidden) say(false); });
  window.parent.postMessage({ opsr: 'ciao' }, '*');
}
