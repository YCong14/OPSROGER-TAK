<div align="center">

<img src="immagini/banner.webp" width="100%" alt="OPSROGER-TAK">

**The squad's shared tactical map: units, routes and plans, live for everyone.**

<p>
<a href="https://opsroger-tak.vercel.app"><img src="https://img.shields.io/badge/OPEN-THE%20MAP-d4af5a?style=for-the-badge&labelColor=1c1c1a" alt="Open the map"></a>
<a href="https://drive.google.com/drive/folders/1aNht4-3zNclrdiIk4wFi7Pp6pz-_BBuo"><img src="https://img.shields.io/badge/BRM5%20MAPS-GOOGLE%20DRIVE-d4af5a?style=for-the-badge&labelColor=1c1c1a" alt="BRM5 maps on Google Drive"></a>
</p>

<p>
<a href="https://github.com/YCong14/OPSROGER-TAK/stargazers"><img src="https://img.shields.io/github/stars/YCong14/OPSROGER-TAK?style=flat-square&labelColor=1c1c1a&color=d4af5a" alt="Stars"></a>
<a href="LICENSE"><img src="https://img.shields.io/github/license/YCong14/OPSROGER-TAK?style=flat-square&labelColor=1c1c1a&color=d4af5a" alt="License"></a>
<a href="https://github.com/YCong14/OPSROGER-TAK/commits"><img src="https://img.shields.io/github/last-commit/YCong14/OPSROGER-TAK?style=flat-square&labelColor=1c1c1a&color=d4af5a" alt="Last update"></a>
</p>

[Italiano](README.md) · **English** · [Credits](CREDITS.md) · [License](LICENSE)

Based on [RO-TAK](https://github.com/rice-evans/RO-TAK) by rice-evans. Unofficial fan project for *Blackhawk Rescue Mission 5*.

</div>

![An example plan on the Sawang map](immagini/mappa-en.webp)

## Features

| Tool | What it is for |
|---|---|
| **Real-time rooms** | A host, editors and five squads on the same map |
| **Military symbols** | American (MIL-STD-2525) and NATO (APP-6), drag and drop. Inside the [radio](https://github.com/YCong14/OPSROGER-RADIO/blob/main/README.en.md#who-places-symbols-on-the-map), Command verifies the JTACs’ symbols and air support is run from there too |
| **Operations** | Briefing, objectives to tick off and an archive |
| **Plans** | Up to eight per room, plus points of interest with descriptions |
| **Activity** | Who did what, with recovery of deleted marks |
| **Maps** | Ronograd and Sawang, plus your own |
| **Create your map** | From an aerial photo to a drawn map: teach it the colours, it draws, you fix the rest |
| **Squad guide** | [How to sign in, what each role does and which keys to use](https://opsroger-tak.vercel.app/guida.html?l=en) |
| **3D view** | Terrain, buildings, bridges and tunnels. Symbols can be placed and moved here too |
| **Briefing room** | Prepare the mission, then download it as a PNG or copy it to Discord |

| Home page | Ronograd in 3D |
|:---:|:---:|
| ![Home page](immagini/ingresso-en.jpg) | ![Ronograd 3D](immagini/ronograd-3d.jpg) |

## Ronograd in 3D

We rebuilt it from measurements taken in the game: mountains, roads, bridges, the terraced mine, the hangars and 266 blocks for buildings, tanks and tunnel mouths. Military symbols can be dragged straight onto the terrain in 3D, and everyone in the room sees them at once.

## Briefing room

![The same briefing in the Newspaper, Online news and TV broadcast themes](immagini/briefing-en.webp)

Write the reason for the mission and its tasks, and add pictures. Then choose the look: card, newspaper, poster, webjournal, online news or TV broadcast, with the lettering and emblem you want.

You get a PNG, or a compact text for Discord whose time adapts to each reader's time zone. **Present** shows it full screen, picture by picture, for example while streaming on Discord. Everything stays in the browser. The news-style themes always state that it is an in-game event.

## Create your map

![The photo on the left, the drawn map on the right](immagini/crea-en.webp)

Everything runs in the browser: the photo is never sent to anyone.

## What we have built

- [x] **The base:** RO-TAK in Italian and English, with our own look
- [x] **Rooms:** host, editors and five squads in real time, with a team code
- [x] **The operations room:** operations, plans, points of interest and an activity log
- [x] **The maps:** Ronograd with measurements and Sawang with its grid
- [x] **The radio:** [OPSROGER Radio](https://github.com/YCong14/OPSROGER-RADIO), with the map in the centre
- [x] **Radio roles:** who hears whom, as in a real radio net ([all the roles](https://github.com/YCong14/OPSROGER-RADIO/blob/main/README.en.md#roles-who-hears-whom))
- [x] **Create your map, stage 1:** from a photo to a drawn map
- [x] **Ronograd in 3D:** heights measured in the game, buildings, bridges, tunnels and symbols in 3D
- [x] **The briefing room:** missions to share as a PNG or on Discord, in six themes

**Planned**

- [ ] Create your map, stage 2: joining several photos, removing haze, game coordinates

## Two tools, one operations room

| **OPSROGER-TAK** (you are here)<br>The shared tactical map | [**OPSROGER Radio**](https://github.com/YCong14/OPSROGER-RADIO)<br>The radio, with the map in the middle |
|:---:|:---:|

Each works on its own. Together, the radio shows the map in the middle and you talk without leaving it.

## More

<details>
<summary><b>What it does not do</b></summary>
<br>

- It does not touch the game: it is a separate web page that neither reads nor changes Roblox
- It does not ask for an email or sign-up: rooms only need a name and the team code
- Without the team code you can use it alone, but you cannot join rooms

</details>

<details>
<summary><b>What changed from RO-TAK</b></summary>
<br>

Added: Italian, squads, plans, operations, activity log, 3D view with buildings and symbols, briefing room, making maps from a photo, side toolbar, edits that survive a lost connection, and access with a team code. Removed: Miro import. The code is split into one file per area.

</details>

<details>
<summary><b>Setup</b></summary>
<br>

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

</details>

<details>
<summary><b>Known limits</b></summary>
<br>

- Tested with only a few real users. The free Supabase plan limits messages per second.
- Ronograd in 3D: heights are measured at the main points and estimated in between. The inside of the tunnels is not drawn.
- Briefings are saved only in the browser you write them in: download the PNG of the important ones.
- The Sawang grid position is approximate, about 50 metres.
- Create your map makes more mistakes with snow, haze and small photos: expect to fix those by hand.
- The team code protects the rooms, but do not use it for confidential data.

</details>

## License

Code under the [MIT](LICENSE) license. Game maps, emblems and names are excluded: see [CREDITS.md](CREDITS.md).
