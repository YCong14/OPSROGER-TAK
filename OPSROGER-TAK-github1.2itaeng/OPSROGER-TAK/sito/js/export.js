/* Esportazione immagine e pulsanti del menu. */
async function exportImage() {
  if (!img) return;
  const W = img.width, H = img.height, E = Math.max(1, Math.max(W, H) / 1200);
  const off = document.createElement('canvas'); off.width = W; off.height = H;
  const sv = { ctx, v, dpr, sel, cur, gotoPt, calib };
  try {
    ctx = off.getContext('2d'); v = { x: 0, y: 0, s: 1 / E, r: 0 }; dpr = E; sel = null; cur = null; gotoPt = null; calib = null;
    ctx.drawImage(img, 0, 0);
    drawGrid([W / E, H / E], [6, 6, W / E - 6, H / E - 6]);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawAll();
    if (credit) {
      const fs = Math.max(12, Math.round(Math.max(W, H) / 90));
      ctx.font = `600 ${fs}px "IBM Plex Sans", system-ui, -apple-system, "Segoe UI", sans-serif`; ctx.textBaseline = 'bottom'; ctx.textAlign = 'left';
      ctx.lineWidth = fs / 4; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.fillStyle = '#fff';
      ctx.strokeText('© ' + credit.t, fs * 0.6, H - fs * 0.5); ctx.fillText('© ' + credit.t, fs * 0.6, H - fs * 0.5);
    }
  } finally { ({ ctx, v, dpr, sel, cur, gotoPt, calib } = sv); draw(); }
  const blob = await new Promise(res => off.toBlob(res, 'image/png'));
  if (!blob) return;
  const base = (room || (name !== 'OPSROGER-TAK' && name) || 'map').toString().replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-') || 'map';
  const fname = base + '-OPSROGER-TAK.png';
  const file = new File([blob], fname, { type: 'image/png' });
  try { if (TOUCH && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
let roomUI = () => {};
(function () {
  const mkb = (t, fn) => { const x = document.createElement('button'); x.className = 'mbtn'; x.textContent = t; x.style.display = 'none'; x.onclick = fn; return x; };
  const inv = mkb('Copy invite link', async () => {
    if (!room) return;
    const url = SITE ? SITE.replace(/\/$/, '') + '/?room=' + encodeURIComponent(room) : room;
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {}
    if (!ok) { try { const t = document.createElement('textarea'); t.value = url; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch (e) {} }
    toast(ok ? (SITE ? 'Link copied' : 'Room code copied') : url);
  });
  const lk = mkb('Lock room', () => {
    if (!room || !isHost) return;
    const want = !roomLocked;
    roomLocked = want; setTitle(); roomUI();
    db().from('rooms').update({ locked: want }).eq('code', room).then(r => { if (r.error) { roomLocked = !want; setTitle(); roomUI(); fail(r.error); } });
  });
  const copyText = async url => {
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {}
    if (!ok) { try { const t = document.createElement('textarea'); t.value = url; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch (e) {} }
    return ok;
  };
  roomUI = () => {
    inv.style.display = room ? '' : 'none';
    lk.style.display = room && isHost ? '' : 'none';
    lk.textContent = roomLocked ? 'Unlock room' : 'Lock room';
  };
  const b = document.createElement('button'); b.className = 'mbtn'; b.id = 'exportBtn'; b.textContent = 'Save map as image';
  b.onclick = () => { $('menu').classList.remove('open'); exportImage(); };
  const ex = document.createElement('button'); ex.className = 'mbtn'; ex.textContent = 'Export marks'; ex.onclick = () => { $('menu').classList.remove('open'); exportMarks(); };
  const im = document.createElement('button'); im.className = 'mbtn'; im.textContent = 'Import marks'; im.onclick = () => { $('menu').classList.remove('open'); importDialog(); };
  $('gridsec').before(b); b.after(ex, im);
  if (IS_ELECTRON) {
    const ub = document.createElement('button'); ub.className = 'mbtn'; ub.id = 'updBtn'; ub.style.display = 'none';
    let upd = null;
    ub.onclick = () => { $('menu').classList.remove('open'); if (!upd) return; if (upd.state === 'ready') window.rotak.installUpdate(); else if (upd.url) window.rotak.openExternal(upd.url); };
    b.before(ub);
    const pn = document.createElement('button'); pn.className = 'mbtn';
    const paintPin = () => { pn.textContent = pinned ? 'Unlock position' : 'Lock position'; };
    pn.onclick = () => { pinned = !pinned; try { localStorage.setItem('atak-pin', pinned ? '1' : ''); } catch (e) {} paintPin(); $('menu').classList.remove('open'); toast(pinned ? 'Position locked' : 'Position unlocked'); };
    paintPin(); b.before(pn);
    const cs = document.createElement('button'); cs.className = 'mbtn';
    const paintCase = () => { cs.textContent = charcoal ? 'FDE case' : 'Charcoal case'; };
    cs.onclick = () => { charcoal = !charcoal; try { localStorage.setItem('atak-case', charcoal ? 'charcoal' : ''); } catch (e) {} $('frame').src = charcoal ? 'frame-charcoal.png' : 'frame.png'; paintCase(); $('menu').classList.remove('open'); };
    paintCase(); b.before(cs);
    window.rotak.onUpdate(u => { upd = u; ub.textContent = u.state === 'ready' ? 'Restart to update to ' + u.version : 'Update to ' + u.version; ub.style.display = ''; toast('Update ' + u.version + (u.state === 'ready' ? ' ready' : ' available')); });
  }
  const ld = mkb('Lead the room', () => { if (!room) return; setLeading(!leading); $('menu').classList.remove('open'); });
  const tu = mkb('Tutorial', () => { $('menu').classList.remove('open'); tourShow(0); }); tu.style.display = '';
  const baseUI = roomUI;
  roomUI = () => { baseUI(); ld.style.display = room ? '' : 'none'; ld.textContent = leading ? 'Stop leading' : 'Lead the room'; };
  inv.id = 'invBtn';
  b.before(inv, lk, ld, tu);
})();
