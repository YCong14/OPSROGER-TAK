# OPSROGER-TAK

**Italiano** · [English](README.en.md)

Mappa tattica condivisa per squadre di *Blackhawk Rescue Mission 5* (Roblox). Funziona nel browser, in italiano e in inglese.

**Basato su [RO-TAK](https://github.com/rice-evans/RO-TAK) di rice-evans.** Progetto di fan, non ufficiale.

![Schermata d'ingresso](immagini/ingresso.jpg)

## Cosa fa

- Stanze in tempo reale con host, editor e cinque squadre
- Simboli americani (MIL-STD-2525) e NATO (APP-6) da trascinare
- Operazioni con briefing, obiettivi da spuntare e archivio
- Fino a otto piani per stanza e punti d'interesse con descrizione
- Registro di chi ha fatto cosa, con ripristino dei segni cancellati
- Mappe di Ronograd e Sawang, più le proprie
- Vista 3D del terreno

![Ronograd in 3D](immagini/ronograd-3d.jpg)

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
