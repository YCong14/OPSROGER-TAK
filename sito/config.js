// Impostazioni della squadra. Finche' supabaseUrl e' vuoto le stanze condivise restano spente
// (oppure si collegano dal menu dell'app). La chiave da usare e' quella "publishable", MAI quella "secret".
// EN: team settings. While supabaseUrl is empty, shared rooms stay off (or connect from the app menu).
// Use the "publishable" key, NEVER the "secret" one.
window.SQUAD_CONFIG = {
  supabaseUrl: '',
  supabaseKey: '',
  siteUrl: '',
  // Foto di sfondo della pagina iniziale (da 1 a 6), per esempio: ['foto/1.jpg', 'foto/2.jpg']. Vuoto = curve di livello.
  // EN: home page background photos (1 to 6), for example ['foto/1.jpg', 'foto/2.jpg']. Empty = contour lines.
  homePhotos: [],
};
