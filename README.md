<div align="center">

<img src="immagini/banner.webp" width="100%" alt="OPSROGER-TAK">

**La mappa tattica condivisa della squadra: unità, percorsi e piani, in diretta per tutti.**

<p>
<a href="https://opsroger-tak.vercel.app"><img src="https://img.shields.io/badge/APRI-LA%20MAPPA-d4af5a?style=for-the-badge&labelColor=1c1c1a" alt="Apri la mappa"></a>
<a href="https://drive.google.com/drive/folders/1aNht4-3zNclrdiIk4wFi7Pp6pz-_BBuo"><img src="https://img.shields.io/badge/MAPPE%20BRM5-GOOGLE%20DRIVE-d4af5a?style=for-the-badge&labelColor=1c1c1a" alt="Mappe BRM5 su Google Drive"></a>
</p>

<p>
<a href="https://github.com/YCong14/OPSROGER-TAK/stargazers"><img src="https://img.shields.io/github/stars/YCong14/OPSROGER-TAK?style=flat-square&labelColor=1c1c1a&color=d4af5a" alt="Stelle"></a>
<a href="LICENSE"><img src="https://img.shields.io/github/license/YCong14/OPSROGER-TAK?style=flat-square&labelColor=1c1c1a&color=d4af5a" alt="Licenza"></a>
<a href="https://github.com/YCong14/OPSROGER-TAK/commits"><img src="https://img.shields.io/github/last-commit/YCong14/OPSROGER-TAK?style=flat-square&labelColor=1c1c1a&color=d4af5a" alt="Ultimo aggiornamento"></a>
</p>

**Italiano** · [English](README.en.md) · [Crediti](CREDITI.md) · [Licenza](LICENSE)

Basato su [RO-TAK](https://github.com/rice-evans/RO-TAK) di rice-evans. Progetto di fan per *Blackhawk Rescue Mission 5*, non ufficiale.

</div>

![Un piano di esempio sulla mappa di Sawang](immagini/mappa.webp)

## Cosa fa

| Strumento | A cosa serve |
|---|---|
| **Stanze in tempo reale** | Host, editor e cinque squadre, sulla stessa mappa |
| **Simboli militari** | Americani (MIL-STD-2525) e NATO (APP-6), da trascinare. Dentro la [radio](https://github.com/YCong14/OPSROGER-RADIO#chi-mette-i-simboli-sulla-mappa) quelli dei JTAC li verifica il Comando, e da lì si gestisce anche il supporto aereo |
| **Operazioni** | Briefing, obiettivi da spuntare e archivio |
| **Piani** | Fino a otto per stanza, più i punti d’interesse con descrizione |
| **Attività** | Chi ha fatto cosa, con ripristino dei segni cancellati |
| **Mappe** | Ronograd e Sawang, più le proprie |
| **Crea la tua mappa** | Da una foto dall’alto a una mappa disegnata: insegni i colori, il programma disegna, tu correggi |
| **Guida per la squadra** | [Come si entra, cosa fa ogni ruolo e quali tasti usare](https://opsroger-tak.vercel.app/guida.html) |
| **Vista 3D** | Rilievo, edifici, ponti e gallerie. I simboli si mettono e si spostano anche qui |
| **Sala briefing** | Prepari la missione e la scarichi in PNG o la copi su Discord |

| Pagina iniziale | Ronograd in 3D |
|:---:|:---:|
| ![Pagina iniziale](immagini/ingresso.jpg) | ![Ronograd 3D](immagini/ronograd-3d.jpg) |

## Ronograd in 3D

L’abbiamo ricostruita con misure prese nel gioco: montagne, strade, ponti, la miniera a gradoni, gli hangar e 266 blocchi tra edifici, serbatoi e bocche delle gallerie. In 3D si mettono i simboli militari trascinandoli sul terreno, e chi è nella stanza li vede subito.

## Sala briefing

![Lo stesso briefing nei temi Giornale, News online e Telecronaca](immagini/briefing.webp)

Scrivi il motivo della missione, i compiti e aggiungi le immagini. Poi scegli l’aspetto: scheda, giornale, poster, webjournal, news online o telecronaca, con lo stile delle scritte e lo stemma che vuoi.

Esce un PNG, oppure un testo compatto per Discord con l’ora che si adatta al fuso di chi legge. Con **Presenta** lo mostri a tutto schermo, immagine per immagine, per esempio in diretta su Discord. Resta tutto nel browser. I temi in stile notizia dichiarano sempre che è un evento di gioco.

## Crea la tua mappa

![A sinistra la foto, a destra la mappa disegnata](immagini/crea.webp)

Funziona tutto nel browser: la foto non viene inviata a nessuno.

## Cosa abbiamo fatto

- [x] **La base:** RO-TAK in italiano e inglese, con la nostra grafica
- [x] **Le stanze:** host, editor e cinque squadre in tempo reale, con codice squadra
- [x] **La sala operativa:** operazioni, piani, punti d’interesse e registro delle attività
- [x] **Le mappe:** Ronograd con le misure e Sawang con la griglia
- [x] **La radio:** [OPSROGER Radio](https://github.com/YCong14/OPSROGER-RADIO), con la mappa al centro
- [x] **I ruoli in radio:** chi sente chi, come in una vera rete radio ([tutti i ruoli](https://github.com/YCong14/OPSROGER-RADIO#ruoli-chi-sente-chi))
- [x] **Crea la tua mappa, tappa 1:** da una foto a una mappa disegnata
- [x] **Ronograd in 3D:** altezze misurate nel gioco, edifici, ponti, gallerie e simboli in 3D
- [x] **La sala briefing:** missioni da condividere in PNG o su Discord, in sei temi

**In programma**

- [ ] Crea la tua mappa, tappa 2: unire più foto, togliere la nebbia, coordinate del gioco

## Due strumenti, una sala operativa

| **OPSROGER-TAK** (sei qui)<br>La mappa tattica condivisa | [**OPSROGER Radio**](https://github.com/YCong14/OPSROGER-RADIO)<br>La radio, con la mappa al centro |
|:---:|:---:|

Funzionano anche da soli. Insieme, la radio mostra la mappa al centro e si parla senza lasciarla.

## Per saperne di più

<details>
<summary><b>Cosa non fa</b></summary>
<br>

- Non tocca il gioco: è una pagina web separata, non legge e non modifica Roblox
- Non chiede email né registrazione: per le stanze bastano un nome e il codice squadra
- Senza codice squadra si può usare da soli, ma non entrare nelle stanze

</details>

<details>
<summary><b>Cosa è cambiato rispetto a RO-TAK</b></summary>
<br>

Aggiunti: italiano, squadre, piani, operazioni, registro delle attività, vista 3D con edifici e simboli, sala briefing, creazione di mappe da una foto, barra degli strumenti laterale, modifiche che non si perdono senza rete e accesso con codice squadra. Tolta l'importazione da Miro. Il codice è diviso in file per area.

</details>

<details>
<summary><b>Installazione</b></summary>
<br>

Serve un account gratuito su [Supabase](https://supabase.com) e uno spazio per siti statici, per esempio [Vercel](https://vercel.com). Senza Supabase l'app funziona lo stesso, ma solo da soli.

1. Crea un progetto Supabase.
2. Apri `database/installazione.sql`, scrivi il codice della tua squadra dove indicato ed eseguilo nel SQL Editor.
3. In `sito/config.js` metti l'indirizzo del progetto e la chiave **publishable**.
4. Pubblica la cartella `sito`. Non c'è niente da compilare.

`database/aggiornamenti` contiene gli stessi passaggi separati, per chi aggiorna un'installazione esistente.

> **Non pubblicare mai** il file SQL con dentro il tuo codice squadra, né la chiave `sb_secret_` di Supabase.

</details>

<details>
<summary><b>Limiti noti</b></summary>
<br>

- Provato con pochi utenti reali. Il piano gratuito di Supabase limita i messaggi al secondo.
- Ronograd in 3D: le altezze sono misurate nei punti principali, tra l’uno e l’altro sono stimate. L’interno delle gallerie non è disegnato.
- I briefing si salvano solo nel browser in cui li scrivi: scarica il PNG di quelli importanti.
- La posizione della griglia di Sawang è approssimativa, circa 50 metri.
- Crea la tua mappa sbaglia più spesso con la neve, la nebbia e le foto piccole: lì serve correggere a mano.
- Il codice squadra protegge le stanze, ma non va usato per dati riservati.

</details>

## Licenza

Codice con licenza [MIT](LICENSE). Mappe, stemmi e nomi del gioco sono esclusi: vedi [CREDITI.md](CREDITI.md).
