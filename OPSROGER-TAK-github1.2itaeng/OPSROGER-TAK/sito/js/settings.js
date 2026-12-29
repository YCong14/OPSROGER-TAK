/* Numeri, bussola, impostazioni e testo. */
function paintSelNum() {
  if (!sel || document.activeElement === selNum) return;
  const g = gdim(sel);
  selNum.disabled = !(g > 0);
  selNum.value = g > 0 ? (sel.type === 'sym' || sel.type === 'num' || sel.type === 'wp' ? Math.max(0.1, r1(g / unit())) : Math.max(1, Math.round(g / unit()))) : '';
}
function applySelNum() {
  if (!sel) return;
  const n = parseFloat(selNum.value), g = gdim(sel);
  if (n > 0 && g > 0) scaleSel(n * unit() / g);
  selNum.blur(); paintSelNum();
}
selNum.onchange = applySelNum;
selNum.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') applySelNum(); };

function placeNum(p) {
  if (setg.hideNums) toggleNums(true);
  const it = { id: uuid(), type: 'num', color, n: numPre + nextNum, x: p[0], y: p[1] };
  nextNum = Math.min(99999, nextNum + 1);
  items.push(it); record({ t: 'add', it }); pushAdd(it); save(); paintNum();
}
function placeSym(p) {
  const it = Object.assign({ id: uuid(), type: 'sym' }, sbItem(), { x: p[0], y: p[1], s: symS() });
  items.push(it); record({ t: 'add', it }); pushAdd(it); save();
}

let cmpLast = 0, cmpAng = 0;
function paintNav() {
  const deg = v.r * 180 / Math.PI;
  cmpAng += normA(v.r - cmpLast); cmpLast = v.r;
  $('compass').firstChild.style.transform = `rotate(${cmpAng}rad)`;
  $('hdg').style.display = Math.abs(deg) >= 0.5 ? 'block' : 'none';
  $('hdg').textContent = Math.round(deg) + '°';
  const ri = $('rotIn'); if (ri && document.activeElement !== ri) ri.value = Math.round(deg);
}
function paintNumTog() { $('numTog').classList.toggle('off', setg.hideNums); }
function toggleNums(on) {
  setg.hideNums = on === undefined ? !setg.hideNums : !on;
  try { localStorage.setItem('atak-set', JSON.stringify(setg)); } catch (e) {}
  paintNumTog(); draw(); paintSide(true);
}
$('numTog').onclick = () => toggleNums();
$('numTog').addEventListener('pointerdown', e => e.stopPropagation());
paintNumTog();
$('compass').onclick = () => setRot(0);
$('rotL').onclick = () => setRot(v.r - Math.PI / 12);
$('rotR').onclick = () => setRot(v.r + Math.PI / 12);
['compass', 'rotL', 'rotR', 'numbar'].forEach(id => $(id).addEventListener('pointerdown', e => e.stopPropagation()));

function setSetting(k, val) {
  if (!isFinite(val)) return;
  const [lo, hi] = SET_RANGE[k];
  setg[k] = Math.min(hi, Math.max(lo, val));
  try { localStorage.setItem('atak-set', JSON.stringify(setg)); } catch (e) {}
  paintSettings(); draw();
}
const SETROWS = {};
function buildSettings() {
  const box = $('settings');
  const h = document.createElement('div'); h.className = 's h'; h.className = 'sh'; h.textContent = 'Settings (this device only)'; box.appendChild(h);
  const row = (label, key) => {
    const l = document.createElement('span'); l.textContent = label;
    const rg = document.createElement('input'); rg.type = 'range'; rg.min = SET_RANGE[key][0]; rg.max = SET_RANGE[key][1]; rg.step = 0.5;
    const nm = document.createElement('input'); nm.type = 'number'; nm.step = 'any'; nm.min = SET_RANGE[key][0]; nm.max = SET_RANGE[key][1];
    rg.oninput = () => setSetting(key, parseFloat(rg.value));
    nm.onchange = () => setSetting(key, parseFloat(nm.value));
    nm.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') nm.blur(); };
    box.append(l, rg, nm); SETROWS[key] = [rg, nm];
  };
  row('Symbol size (all symbols)', 'sym');
  row('Number badge size', 'badge');
  const l = document.createElement('span'); l.textContent = 'Map rotation (°)';
  const rg = document.createElement('input'); rg.type = 'range'; rg.min = -180; rg.max = 180; rg.step = 1; rg.id = 'rotRg';
  const nm = document.createElement('input'); nm.type = 'number'; nm.min = -180; nm.max = 180; nm.id = 'rotIn';
  rg.oninput = () => setRot(parseFloat(rg.value) * Math.PI / 180);
  nm.onchange = () => { const d = parseFloat(nm.value); if (isFinite(d)) setRot(d * Math.PI / 180); nm.blur(); };
  nm.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') nm.blur(); };
  box.append(l, rg, nm);
  const b = document.createElement('button'); b.textContent = 'Reset to north-up'; b.onclick = () => setRot(0); box.appendChild(b);
  paintSettings();
}
function paintSettings() {
  for (const k in SETROWS) { SETROWS[k][0].value = setg[k]; if (document.activeElement !== SETROWS[k][1]) SETROWS[k][1].value = r1(setg[k]); }
  const rg = $('rotRg'); if (rg) rg.value = Math.round(v.r * 180 / Math.PI);
}
const _paintNav = paintNav;
paintNav = function () { _paintNav(); const rg = $('rotRg'); if (rg) rg.value = Math.round(v.r * 180 / Math.PI); };

function paintNum() {
  if (document.activeElement !== $('nVal')) $('nVal').value = nextNum;
  if (document.activeElement !== $('nPre')) $('nPre').value = numPre;
}
$('nMinus').onclick = () => { nextNum = Math.max(0, nextNum - 1); paintNum(); };
$('nPlus').onclick = () => { nextNum = Math.min(99999, nextNum + 1); paintNum(); };
$('nVal').onchange = () => { const n = parseInt($('nVal').value, 10); nextNum = isFinite(n) ? Math.min(99999, Math.max(0, n)) : nextNum; $('nVal').blur(); paintNum(); };
$('nPre').oninput = () => { numPre = $('nPre').value.slice(0, 3); };
['nVal', 'nPre', 'selLbl', 'selAng'].forEach(id => $(id).addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') $(id).blur(); }));
$('selLbl').onchange = () => {
  if (!sel || (sel.type !== 'num' && sel.type !== 'wp')) return;
  const t = $('selLbl').value.trim().slice(0, sel.type === 'wp' ? 24 : 8); if (isBad(t)) toast('That text is not allowed'); if (!t || isBad(t) || t === sel.n) { $('selLbl').value = sel.n; return; }
  const before = clone(sel); sel.n = t; record({ t: 'mod', it: sel, before }); pushUpd(sel); save(); draw();
};
$('selAng').onchange = () => {
  if (!sel || sel.type !== 'fire' || lockedOut()) return;
  const n = parseFloat($('selAng').value);
  if (!isFinite(n)) { $('selAng').value = Math.round(sel.ang || 45); return; }
  const before = clone(sel); sel.ang = fireAng = Math.min(85, Math.max(5, Math.round(n))); delete sel.arms;
  record({ t: 'mod', it: sel, before }); pushUpd(sel); save(); draw();
};
buildSettings(); paintNum();

const txt = $('txt');
function openText(e) {
  commitText();
  const r = c.getBoundingClientRect();
  tp = { p: world(e) };
  txt.style.display = 'block';
  txt.style.left = (e.clientX - r.left) + 'px';
  txt.style.top = (e.clientY - r.top) + 'px';
  txt.style.color = color;
  txt.value = '';
  setTimeout(() => txt.focus(), 0);
}
function commitText() {
  if (!tp) return;
  let t = txt.value.trim();
  if (t && isBad(t)) { toast('That text is not allowed'); t = tp.edit ? null : ''; }
  if (tp.edit) {
    const it = tp.edit, k = it.type === 'frame' ? 'n' : 't';
    if (t !== null && items.includes(it) && (it[k] || '') !== t) { const before = clone(it); if (t) it[k] = t; else delete it[k]; record({ t: 'mod', it, before }); pushUpd(it); save(); }
  } else if (t) {
    const it = { id: uuid(), type: 'text', color, t, x: tp.p[0], y: tp.p[1], fs: 18 * unit() };
    items.push(it); record({ t: 'add', it }); pushAdd(it); save();
  }
  tp = null; txt.style.display = 'none'; txt.value = ''; txt.style.transform = ''; txt.removeAttribute('maxlength');
  draw();
}
txt.onkeydown = e => {
  if (e.key === 'Enter') commitText();
  if (e.key === 'Escape') { txt.value = ''; commitText(); }
};
txt.onblur = commitText;
