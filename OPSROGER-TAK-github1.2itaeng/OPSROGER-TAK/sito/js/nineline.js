/* 9-line, note e guida iniziale. */
const TOUR = [
  ['Draw', 'Pick a tool on the left, then click or drag on the map. Units opens symbols to drag, Point adds places of interest.'],
  ['Move and layers', 'Drag with the move tool to pan. Scroll or pinch to zoom. Alt-scroll or twist two fingers to rotate. The stack button beside the compass hides layers for you only.'],
  ['Bearing and ping', 'Compass tool: drag from one point to another to read the bearing. Ping tool: tap to flash a spot for everyone in the room.'],
  ['Rooms', 'Open the menu, enter a room code and join. Copy the invite link to bring people in. Lead the room and anyone can follow your view.'],
];
if (IS_ELECTRON) TOUR.unshift(['Size', MOD + '+Shift+Up / Down makes the whole overlay bigger or smaller. ' + MOD + '+Shift+Plus / Minus scales just the buttons and text.']);
const NL = {
  m: [
    ['1', 'Pickup site', 'grid'],
    ['2', 'Frequency and callsign', 'text', '41.5 DUSTOFF'],
    ['3', 'Patients by precedence', 'count', [['A', 'Urgent'], ['B', 'Urgent surgical'], ['C', 'Priority'], ['D', 'Routine'], ['E', 'Convenience']]],
    ['4', 'Special equipment', 'one', [['A', 'None'], ['B', 'Hoist'], ['C', 'Extraction'], ['D', 'Ventilator']]],
    ['5', 'Patients by type', 'count', [['L', 'Litter'], ['A', 'Ambulatory']]],
    ['6', 'Security at pickup site', 'one', [['N', 'No enemy'], ['P', 'Possible enemy'], ['E', 'Enemy, caution'], ['X', 'Enemy, escort']]],
    ['7', 'Marking', 'one', [['A', 'Panels'], ['B', 'Pyro'], ['C', 'Smoke'], ['D', 'None'], ['E', 'Other']]],
    ['8', 'Nationality and status', 'many', [['A', 'Friendly mil'], ['B', 'Friendly civ'], ['C', 'Other mil'], ['D', 'Other civ'], ['E', 'EPW']]],
    ['9', 'CBRN', 'one', [['-', 'None'], ['C', 'Chemical'], ['B', 'Biological'], ['R', 'Radiological'], ['N', 'Nuclear']]],
  ],
  c: [
    ['', 'Control type', 'one', [['1', 'Type 1'], ['2', 'Type 2'], ['3', 'Type 3']]],
    ['1', 'IP / BP', 'text'],
    ['2', 'Heading and offset', 'text', '270 LEFT'],
    ['3', 'Distance', 'text', '6.5 NM'],
    ['4', 'Target elevation', 'text', '120 FT'],
    ['5', 'Target description', 'text'],
    ['6', 'Target location', 'grid'],
    ['7', 'Mark type and code', 'text', 'LASER 1688'],
    ['8', 'Friendlies', 'text', 'S 800M'],
    ['9', 'Egress', 'text'],
    ['R', 'Remarks and restrictions', 'area'],
  ],
};
const nlEl = $('nl');
let nlTab = 'm', nlPick = null, nlD = { m: {}, c: {}, n: '' };
try { const o = JSON.parse(localStorage.getItem('atak-9line') || 'null'); if (o && typeof o === 'object') { nlD = { m: o.m && typeof o.m === 'object' ? o.m : {}, c: o.c && typeof o.c === 'object' ? o.c : {}, n: typeof o.n === 'string' ? o.n : '' }; if (['m', 'c', 'n'].includes(o.t)) nlTab = o.t; } } catch (e) {}
const nlSave = () => { try { localStorage.setItem('atak-9line', JSON.stringify(Object.assign({ t: nlTab }, nlD))); } catch (e) {} };
const PICK_SVG = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="1.5"/></svg>';
function nlPaint() {
  nlEl.querySelectorAll('#nlTabs button[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === nlTab));
  const body = $('nlBody'); body.textContent = '';
  $('nlFoot').style.display = nlTab === 'n' ? 'none' : 'flex';
  if (nlTab === 'n') {
    const t = document.createElement('textarea'); t.className = 'nlnotes'; t.value = nlD.n; t.maxLength = 20000;
    t.oninput = () => { nlD.n = t.value; nlSave(); };
    body.appendChild(t); return;
  }
  const D = nlD[nlTab];
  NL[nlTab].forEach(([n, label, type, ex], i) => {
    const k = 'l' + i, r = document.createElement('div'); r.className = 'nlr';
    const num = document.createElement('b'); num.textContent = n || '–'; const lab = document.createElement('span'); lab.textContent = label;
    const f = document.createElement('div'); f.className = 'nlf';
    r.append(num, lab, f);
    if (type === 'text' || type === 'grid') {
      const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 60; inp.value = typeof D[k] === 'string' ? D[k] : ''; if (typeof ex === 'string') inp.placeholder = ex;
      inp.oninput = () => { D[k] = inp.value; nlSave(); };
      f.appendChild(inp);
      if (type === 'grid') {
        const pk = document.createElement('button'); pk.type = 'button'; pk.className = 'nlpk' + (nlPick && nlPick.k === k && nlPick.t === nlTab ? ' on' : ''); pk.title = 'Pick on map'; pk.innerHTML = PICK_SVG;
        pk.onclick = () => { if (!grid) return toast('Calibrate the grid first'); nlPick = nlPick && nlPick.k === k ? null : { t: nlTab, k }; if (nlPick) toast('Tap the map'); nlPaint(); };
        f.appendChild(pk);
      }
    } else if (type === 'area') {
      const t = document.createElement('textarea'); t.maxLength = 500; t.value = typeof D[k] === 'string' ? D[k] : '';
      t.oninput = () => { D[k] = t.value; nlSave(); };
      f.appendChild(t);
    } else if (type === 'count') {
      const v = D[k] && typeof D[k] === 'object' ? D[k] : (D[k] = {});
      ex.forEach(([c, l]) => {
        const w = document.createElement('label'); w.className = 'nlc'; w.append(c + ' ' + l);
        const inp = document.createElement('input'); inp.type = 'number'; inp.min = 0; inp.max = 99; inp.inputMode = 'numeric'; inp.value = v[c] || '';
        inp.oninput = () => { const x = Math.max(0, Math.min(99, parseInt(inp.value, 10) || 0)); if (x) v[c] = x; else delete v[c]; nlSave(); };
        w.appendChild(inp); f.appendChild(w);
      });
    } else {
      ex.forEach(([c, l]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'nlo'; b.textContent = (c === '-' ? '' : c + ' ') + l;
        const on = type === 'many' ? Array.isArray(D[k]) && D[k].includes(c) : D[k] === c;
        b.classList.toggle('on', on);
        b.onclick = () => {
          if (type === 'many') { const a = Array.isArray(D[k]) ? D[k] : []; D[k] = a.includes(c) ? a.filter(x => x !== c) : a.concat(c); }
          else D[k] = D[k] === c ? '' : c;
          nlSave(); nlPaint();
        };
        f.appendChild(b);
      });
    }
    body.appendChild(r);
  });
}
function nlText() {
  const D = nlD[nlTab], out = [nlTab === 'm' ? 'MEDEVAC 9-LINE' : 'CAS 9-LINE'];
  NL[nlTab].forEach(([n, label, type, ex], i) => {
    const v = D['l' + i]; let t = '';
    if (type === 'count') t = v && typeof v === 'object' ? ex.filter(([c]) => v[c]).map(([c]) => v[c] + c).join(' ') : '';
    else if (type === 'many') t = Array.isArray(v) ? ex.filter(([c]) => v.includes(c)).map(([c, l]) => c + ' ' + l).join(', ') : '';
    else if (type === 'one') { const o = ex.find(([c]) => c === v); t = o ? (o[0] === '-' ? o[1] : o[0] + ' ' + o[1]) : ''; }
    else t = typeof v === 'string' ? v.trim() : '';
    out.push((n ? 'LINE ' + n : label) + ': ' + (t ? t.toUpperCase() : 'N/A'));
  });
  return out.join('\n');
}
function nlOpen(on) { nlEl.classList.toggle('open', on); $('stage').classList.toggle('nlopen', on); if (!on) { nlPick = null; if (document.activeElement && nlEl.contains(document.activeElement)) document.activeElement.blur(); } else nlPaint(); }
$('nlGrip').onclick = () => nlOpen(!nlEl.classList.contains('open'));
$('nlEdge').querySelector('.hit').addEventListener('click', () => nlOpen(true));
$('nlEdge').addEventListener('pointerdown', e => e.stopPropagation());
$('nlX').onclick = () => nlOpen(false);
nlEl.querySelectorAll('#nlTabs button[data-t]').forEach(b => b.onclick = () => { nlTab = b.dataset.t; nlPick = null; nlSave(); nlPaint(); });
nlEl.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') nlOpen(false); });
nlEl.addEventListener('pointerdown', e => e.stopPropagation());
nlEl.addEventListener('wheel', e => e.stopPropagation());
$('nlCopy').onclick = async () => { const t = nlText(); try { await navigator.clipboard.writeText(t); toast('Copied'); } catch (e) { toast('Could not copy'); } };
$('nlClear').onclick = () => {
  const b = $('nlClear');
  if (!b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = 'Clear?'; setTimeout(() => { b.classList.remove('arm'); b.textContent = 'Clear'; }, 3000); return; }
  b.classList.remove('arm'); b.textContent = 'Clear'; nlD[nlTab] = {}; nlPick = null; nlSave(); nlPaint();
};
c.addEventListener('pointerdown', e => {
  if (!nlPick || e.button !== 0) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (grid) { nlD[nlPick.t]['l' + nlPick.k.slice(1)] = fmt8(toGrid(world(e))); nlSave(); toast('Grid set'); }
  nlPick = null; nlPaint();
}, true);
let tourAt = 0;
function tourEnd() { $('tour').style.display = 'none'; try { localStorage.setItem('atak-tour', '1'); } catch (e) {} }
function tourShow(i) {
  tourAt = i; const last = i === TOUR.length - 1;
  $('tourT').textContent = TOUR[i][0]; $('tourB').textContent = TOUR[i][1];
  const d = $('tourDots'); d.textContent = '';
  TOUR.forEach((_, k) => { const e = document.createElement('i'); if (k === i) e.className = 'on'; d.appendChild(e); });
  $('tourSkip').style.display = last ? 'none' : '';
  $('tourNext').textContent = last ? 'Done' : 'Next';
  $('tour').style.display = 'flex';
}
$('tourNext').onclick = () => { if (tourAt >= TOUR.length - 1) tourEnd(); else tourShow(tourAt + 1); };
$('tourSkip').onclick = tourEnd;

let wake = null;
async function keepAwake() {
  try {
    if (IS_ELECTRON || !room || !navigator.wakeLock || wake) return;
    wake = await navigator.wakeLock.request('screen');
    wake.addEventListener('release', () => { wake = null; });
  } catch (e) {}
}
function releaseAwake() { try { if (wake) wake.release(); } catch (e) {} wake = null; }
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && room) { resync(); keepAwake(); }
});
document.addEventListener('gesturestart', e => e.preventDefault());

let joinChk = 0, joinTimer = null;
