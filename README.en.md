# OPSROGER-TAK

[Italiano](README.md) · **English**

Shared tactical map for *Blackhawk Rescue Mission 5* (Roblox) squads. It runs in the browser, in Italian and English.

**Based on [RO-TAK](https://github.com/rice-evans/RO-TAK) by rice-evans.** Unofficial fan project.

![Home page](immagini/ingresso-en.jpg)

## Features

- Real-time rooms with a host, editors and five squads
- American (MIL-STD-2525) and NATO (APP-6) symbols to drag onto the map
- Operations with a briefing, objectives to tick off and an archive
- Up to eight plans per room, and points of interest with descriptions
- A log of who did what, with recovery of deleted marks
- Ronograd and Sawang maps, plus your own
- 3D terrain view

![Ronograd in 3D](immagini/ronograd-3d.jpg)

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
