/* Apre in OPSROGER-TAK la mappa appena fatta in "Crea la tua mappa" (crea.html la mette tra le mie mappe). */
(async () => {
  let id = null; try { id = sessionStorage.getItem('opsr-apri'); sessionStorage.removeItem('opsr-apri'); } catch (e) {} if (!id) return;
  try {
    if (localStorage.getItem('atak-room') || room) return toast('The map is in My maps: open it from there'); // in una stanza decide l'host
    const d = await new Promise((ok, no) => { const r = indexedDB.open('squad-tak', 1); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
    const m = await new Promise((ok, no) => { const r = d.transaction('maps', 'readonly').objectStore('maps').get(id); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); d.close(); if (!m) return;
    await new Promise(r => setTimeout(r, 500)); // prima finisce l'avvio normale, che riapre l'ultima mappa
    const f = new File([m.blob], m.name, { type: m.blob.type }); f.squadLib = true; loadFile(f); toast('Map opened');
  } catch (e) { toast('The map is in My maps: open it from there'); }
})();
