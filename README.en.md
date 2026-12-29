<div align="center">

<p><a href="https://drive.google.com/drive/folders/1aNht4-3zNclrdiIk4wFi7Pp6pz-_BBuo"><img src="https://img.shields.io/badge/BRM5%20MAPS-GOOGLE%20DRIVE-2ea44f?style=for-the-badge" alt="BRM5 maps on Google Drive"></a></p>

<img src="immagini/operazione.webp" width="100%" alt="Example operation drawn with OPSROGER-TAK on the Sawang map">

# OPSROGER-TAK

**The squad's shared tactical map: units, routes and plans, live for everyone.**

<p>
<a href="https://github.com/YCong14/OPSROGER-TAK/stargazers"><img src="https://img.shields.io/github/stars/YCong14/OPSROGER-TAK?style=flat" alt="Stars"></a>
<a href="LICENSE"><img src="https://img.shields.io/github/license/YCong14/OPSROGER-TAK?style=flat" alt="License"></a>
<a href="https://github.com/YCong14/OPSROGER-TAK/commits"><img src="https://img.shields.io/github/last-commit/YCong14/OPSROGER-TAK?style=flat" alt="Last update"></a>
<img src="https://img.shields.io/badge/JavaScript-f7df1e?style=flat&logo=javascript&logoColor=black" alt="JavaScript">
<img src="https://img.shields.io/badge/Supabase-3ecf8e?style=flat&logo=supabase&logoColor=white" alt="Supabase">
</p>

<p><a href="https://opsroger-tak.vercel.app"><img src="https://img.shields.io/badge/OPEN%20THE%20MAP-1f6feb?style=for-the-badge" alt="Open the map"></a></p>

[Italiano](README.md) · **English** · [Setup](#setup) · [Credits](CREDITS.md) · [License](LICENSE)

Based on [RO-TAK](https://github.com/rice-evans/RO-TAK) by rice-evans. Unofficial fan project for *Blackhawk Rescue Mission 5*.

</div>

## Features

- Real-time rooms with a host, editors and five squads
- American (MIL-STD-2525) and NATO (APP-6) symbols to drag onto the map
- Operations with a briefing, objectives to tick off and an archive
- Up to eight plans per room, and points of interest with descriptions
- A log of who did what, with recovery of deleted marks
- Ronograd and Sawang maps, plus your own
- 3D terrain view

| Home page | 3D view of Ronograd |
|---|---|
| ![Home page](immagini/ingresso-en.jpg) | ![3D view of Ronograd](immagini/ronograd-3d.jpg) |

## What it does not do

- It does not touch the game: it is a separate web page that neither reads nor changes Roblox
- It does not ask for an email or sign-up: rooms only need a name and the team code
- Without the team code you can use it alone, but you cannot join rooms

## What changed from RO-TAK

Added: Italian, squads, plans, operations, activity log, 3D view, side toolbar, edits that survive a lost connection, and access with a team code. Removed: Miro import. The code is split into one file per area.

## Setup

You need a free [Supabase](https://supabase.com) account and static hosting, for example [Vercel](https://vercel.com). Without Supabase the app still works, but only for one person.

1. Create a Supabase project.
2. Open `database/installazione.sql`, write your team code where indicated and run it in the SQL Editor.
3. In `sito/config.js`, enter the project URL and the **publishable** key.
4. Publish the `sito` folder. There is nothing to build.

`database/aggiornamenti` holds the same steps separately, for updating an existing installation.

| Folder or file | Contents |
|---|---|
| `sito` | The website |
| `database/installazione.sql` | Full database setup |
| `database/aggiornamenti` | Database updates, one by one |
| `immagini` | Pictures for this page |

> **Never publish** the SQL file with your team code in it, or the Supabase `sb_secret_` key.

## Known limits

- Tested with only a few real users. The free Supabase plan limits messages per second.
- Almost all Ronograd heights are estimates: only one was measured.
- The Sawang grid position is approximate, about 50 metres.
- The team code protects the rooms, but do not use it for confidential data.

## License

Code under the [MIT](LICENSE) license. Game maps, emblems and names are excluded: see [CREDITS.md](CREDITS.md).
