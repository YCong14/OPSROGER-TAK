<div align="center">

<p><a href="https://drive.google.com/drive/folders/1aNht4-3zNclrdiIk4wFi7Pp6pz-_BBuo"><img src="https://img.shields.io/badge/MAPPE%20BRM5-GOOGLE%20DRIVE-2ea44f?style=for-the-badge" alt="Mappe BRM5 su Google Drive"></a></p>

<img src="immagini/operazione.webp" width="100%" alt="Operazione d'esempio disegnata con OPSROGER-TAK sulla mappa di Sawang">

# OPSROGER-TAK

**La mappa tattica condivisa della squadra: unità, percorsi e piani, in diretta per tutti.**

<p>
<a href="https://github.com/YCong14/OPSROGER-TAK/stargazers"><img src="https://img.shields.io/github/stars/YCong14/OPSROGER-TAK?style=flat" alt="Stelle"></a>
<a href="LICENSE"><img src="https://img.shields.io/github/license/YCong14/OPSROGER-TAK?style=flat" alt="Licenza"></a>
<a href="https://github.com/YCong14/OPSROGER-TAK/commits"><img src="https://img.shields.io/github/last-commit/YCong14/OPSROGER-TAK?style=flat" alt="Ultimo aggiornamento"></a>
<img src="https://img.shields.io/badge/JavaScript-f7df1e?style=flat&logo=javascript&logoColor=black" alt="JavaScript">
<img src="https://img.shields.io/badge/Supabase-3ecf8e?style=flat&logo=supabase&logoColor=white" alt="Supabase">
</p>

<p><a href="https://opsroger-tak.vercel.app"><img src="https://img.shields.io/badge/APRI%20LA%20MAPPA-1f6feb?style=for-the-badge" alt="Apri la mappa"></a></p>

**Italiano** · [English](README.en.md) · [Installazione](#installazione) · [Crediti](CREDITI.md) · [Licenza](LICENSE)

Basato su [RO-TAK](https://github.com/rice-evans/RO-TAK) di rice-evans. Progetto di fan per *Blackhawk Rescue Mission 5*, non ufficiale.

</div>

## Cosa fa

- Stanze in tempo reale con host, editor e cinque squadre
- Simboli americani (MIL-STD-2525) e NATO (APP-6) da trascinare
- Operazioni con briefing, obiettivi da spuntare e archivio
- Fino a otto piani per stanza e punti d'interesse con descrizione
- Registro di chi ha fatto cosa, con ripristino dei segni cancellati
- Mappe di Ronograd e Sawang, più le proprie
- Vista 3D del terreno

| Pagina iniziale | Vista 3D di Ronograd |
|---|---|
| ![Pagina iniziale](immagini/ingresso.jpg) | ![Vista 3D di Ronograd](immagini/ronograd-3d.jpg) |

## Cosa non fa

- Non tocca il gioco: è una pagina web separata, non legge e non modifica Roblox
- Non chiede email né registrazione: per le stanze bastano un nome e il codice squadra
- Senza codice squadra si può usare da soli, ma non entrare nelle stanze

## Cosa è cambiato rispetto a RO-TAK

Aggiunti: italiano, squadre, piani, operazioni, registro delle attività, vista 3D, barra degli strumenti laterale, modifiche che non si perdono senza rete e accesso con codice squadra. Tolta l'importazione da Miro. Il codice è diviso in file per area.

## Installazione

Serve un account gratuito su [Supabase](https://supabase.com) e uno spazio per siti statici, per esempio [Vercel](https://vercel.com). Senza Supabase l'app funziona lo stesso, ma solo da soli.

1. Crea un progetto Supabase.
2. Apri `database/installazione.sql`, scrivi il codice della tua squadra dove indicato ed eseguilo nel SQL Editor.
3. In `sito/config.js` metti l'indirizzo del progetto e la chiave **publishable**.
4. Pubblica la cartella `sito`. Non c'è niente da compilare.

`database/aggiornamenti` contiene gli stessi passaggi separati, per chi aggiorna un'installazione esistente.

> **Non pubblicare mai** il file SQL con dentro il tuo codice squadra, né la chiave `sb_secret_` di Supabase.

## Limiti noti

- Provato con pochi utenti reali. Il piano gratuito di Supabase limita i messaggi al secondo.
- Le quote di Ronograd sono quasi tutte stime: una sola è misurata.
- La posizione della griglia di Sawang è approssimativa, circa 50 metri.
- Il codice squadra protegge le stanze, ma non va usato per dati riservati.

## Licenza

Codice con licenza [MIT](LICENSE). Mappe, stemmi e nomi del gioco sono esclusi: vedi [CREDITI.md](CREDITI.md).
