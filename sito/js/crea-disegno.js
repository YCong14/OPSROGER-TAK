/* Crea la tua mappa: gli stili e il disegno. Riceve i contorni del motore e li colora, a qualunque grandezza. */
const STILI = {
  chiara: { acqua: '#b0d0e2', riva: ['#bbd8e7', '#c6dfec'], costa: '#4a7896', n: ['#b0d0e2', '#eeeddc', '#fbfcfd', '#ddd6c4', '#c7dcb0'], bordo: ['', '', '#c9d3da', '#b2a48a', '#a9c68e'], trama: ['', '', '', '#b9ab90', '#7fa86c'], piazzale: '#d6d6d4', pbordo: '#787876', cassa: '#78461e', strada: '#f7b25c', casa: '#3a3634', cbordo: '#141414' },
  scura: { acqua: '#0c1116', riva: ['#10171e', '#141e26'], costa: '#788284', n: ['#0c1116', '#262824', '#3a3d3e', '#32322e', '#263626'], bordo: ['', '', '#5a5e60', '#504e46', '#3a5238'], trama: ['', '', '', '#45433b', '#46683f'], piazzale: '#4a4a48', pbordo: '#787874', cassa: '#14120c', strada: '#d4af5a', casa: '#c8c6be', cbordo: '#f0eee6' }
};
// Quello che tocca il bordo della foto finisce fuori: cosi' non resta una riga lungo il margine.
let orloW = 0, orloH = 0; const orlo = (v, m) => m && v < .7 ? -30 : m && v > m - .7 ? m + 30 : v;
function anello(p, k, path) { for (let i = 0; i < p.length; i += 2) path[i ? 'lineTo' : 'moveTo'](orlo(p[i], orloW) * k, orlo(p[i + 1], orloH) * k); path.closePath(); }
const forma = (loops, k) => { const q = new Path2D(); loops.forEach(p => anello(p, k, q)); return q; };
const areaDi = p => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } return Math.abs(a) / 2; };
// Gli edifici trovati dal programma, senza quelli tolti a mano e quelli piu' piccoli della misura scelta.
const edificiVisti = g => { const l = (g.piccoli || 0) * 5 * Math.sqrt(g.w * g.h) / 1000; return g.r.edifici.filter(p => areaDi(p) >= l * l && !g.togli.some(t => dentro(p, t[0], t[1]))); };
function trama(x, tipo, col, m) { // puntini per il bosco, trattini per la roccia: sempre uguali
  const s = Math.max(24, Math.round(64 * m)), c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'); let r = 11; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647; g.fillStyle = g.strokeStyle = col; g.lineWidth = Math.max(.7, 1.2 * m); g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const a = (.12 + .76 * ((i % 3 + .15 + .6 * rnd()) / 3)) * s, b = (.12 + .76 * ((Math.floor(i / 3) + .15 + .6 * rnd()) / 3)) * s; g.beginPath(); if (tipo === 4) { g.arc(a, b, Math.max(1, 2.5 * m), 0, 7); g.fill(); } else { const t = rnd() * 3; g.moveTo(a - 3 * m * Math.cos(t), b - 3 * m * Math.sin(t)); g.lineTo(a + 3 * m * Math.cos(t), b + 3 * m * Math.sin(t)); g.stroke(); } }
  return x.createPattern(c, 'repeat');
}
// g: { w, h, r: risultato del motore, oggetti: [...], togli: [[x, y], ...] }   k: da punti di lavoro a punti disegnati
function dentro(p, x, y) { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y) && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; }
function disegnaMappa(x, g, stile, k) {
  const S = STILI[stile] || STILI.chiara, W = g.w * k, H = g.h * k, m = Math.sqrt(g.w * g.h) / 1000 * k; orloW = g.w; orloH = g.h; x.save(); x.lineJoin = x.lineCap = 'round';
  x.fillStyle = g.r.acqua ? S.acqua : S.n[1]; x.fillRect(0, 0, W, H);
  const di = c => g.r.strati.find(s => s.c === c);
  g.r.strati.filter(s => s.c < 5).forEach((s, i) => {
    const q = forma(s.f, k);
    if (!i && g.r.acqua) { S.riva.forEach((c, j) => { x.strokeStyle = c; x.lineWidth = (j ? 16 : 34) * m; x.stroke(q); }); }
    x.fillStyle = S.n[s.c]; x.fill(q, 'evenodd');
    if (S.trama[s.c]) { x.fillStyle = trama(x, s.c, S.trama[s.c], m); x.fill(q, 'evenodd'); }
    if (S.bordo[s.c]) { x.strokeStyle = S.bordo[s.c]; x.lineWidth = Math.max(.6, 1.1 * m); x.stroke(q); }
    if (!i && g.r.acqua) { x.strokeStyle = S.costa; x.lineWidth = Math.max(1, 2.4 * m); x.stroke(q); }
  });
  const pz = di(5), st = di(6), vie = g.oggetti.filter(o => o.t === 'strada'), linea = o => { const q = new Path2D(); q.moveTo(o.p[0] * k, o.p[1] * k); for (let i = 2; i < o.p.length; i += 2) q.lineTo(o.p[i] * k, o.p[i + 1] * k); return q; };
  if (pz) { const q = forma(pz.f, k); x.fillStyle = S.piazzale; x.fill(q, 'evenodd'); x.strokeStyle = S.pbordo; x.lineWidth = Math.max(.8, 1.8 * m); x.stroke(q); }
  const b = Math.max(1, 1.7 * m), qs = st && forma(st.f, k), ql = vie.map(linea);
  x.strokeStyle = S.cassa; if (qs) { x.lineWidth = 2 * b; x.stroke(qs); } ql.forEach((q, i) => { x.lineWidth = vie[i].w * k + 2 * b; x.stroke(q); });
  x.fillStyle = x.strokeStyle = S.strada; if (qs) x.fill(qs, 'evenodd'); ql.forEach((q, i) => { x.lineWidth = vie[i].w * k; x.stroke(q); });
  x.fillStyle = S.casa; x.strokeStyle = S.cbordo; x.lineWidth = Math.max(.7, 1.3 * m); x.lineJoin = 'miter';
  edificiVisti(g).concat(g.oggetti.filter(o => o.t === 'edificio').map(o => o.p)).forEach(p => { const q = forma([p], k); x.fill(q); x.stroke(q); });
  x.restore();
}
