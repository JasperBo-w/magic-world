<div align="center">

# Magic World · Small Magic

**English** | [简体中文](README.zh-CN.md)

[![Showcase Page](https://img.shields.io/badge/Showcase_Page-GitHub_Pages-d9a95b?style=for-the-badge)](https://jasperbo-w.github.io/magic-world/)
[![Play Online](https://img.shields.io/badge/Play_Online-jasperbo.top-6c5ce7?style=for-the-badge)](https://jasperbo.top/?sandbox)

A 3D painted-meadow magic sandbox remix built with **Three.js** and **three-avbd**, based on [**Small Magic**](https://patch.gg/games/blendi/small-magic) by **Patch (`blendi`)**. It expands the original 11-spell sandbox to 29 playable spells, destructible villages and terrain, custom Blender characters and weapons, dynamic hand casting, and seamless day-to-starry-night transitions.

![Magic World — Judgment Cut End under Starry Night](docs/cover.jpg)

| Solar Blade (日轮断界) | I Am Atomic (原子) | Meadow & Vesper Staff |
| :---: | :---: | :---: |
| ![Solar Blade](docs/shot-solar.jpg) | ![I Am Atomic](docs/shot-atomic.jpg) | ![Meadow & Staff](docs/shot-meadow.jpg) |

</div>

---

## Highlights

- **29 Playable Spells** — From elemental Fire, Ice Age, Wind, and full-map Growth restoration to large-scale cinematic ultimates including Singularity, Cleave, Sky Judgment, Atomic, Limitless (Blue / Red / Hollow Purple), dual-form Domain Expansion, The World, Kirin, Almighty Push, Gate of Babylon, Judgment Cut End, Perfect Susanoo, Quake, Crimson Crystal Bloom, Planetary Devastation, Senbonzakura Kageyoshi, and Solar Blade.
- **Real-Time Destruction & Restoration** — Buildings, trees, and meadow terrain fracture, crater, burn, and freeze dynamically via `src/physics/` and vendored `three-avbd`. Press `R` or cast Growth (`4`) to restore the world.
- **1st & 3rd Person with Custom Blender Assets** — Includes custom models (`dio.glb`, `nocturne.glb`, `aster.glb`, `solar.glb`, `vesper.glb`) and editable Blender sources in `art/`, paired with dynamic hand-sign rigs and staff/blade animations.
- **Day & Starry Night Cycle** — Press `L` anytime for a smooth transition between sunlit meadow, dusk, and moonlit starry night.
- **Zero-Asset-Dependency Procedural Core** — Procedural sky, meadow, physics, and Web Audio synthesis work out of the box locally.

---

## Live Links

- **Bilingual Showcase Page (GitHub Pages):** https://jasperbo-w.github.io/magic-world/
- **Online Sandbox Deployment:** https://jasperbo.top/?sandbox *(deployed separately via Cloudflare Workers; may lag behind the latest local build)*

---

## Controls

| Action | Key / Mouse |
| --- | --- |
| Move | `W` `A` `S` `D` / Arrow Keys |
| Look / Aim | Mouse (click canvas to lock pointer) |
| Cast / Charge | Left Mouse Button (some spells support Right Click alternate mode) |
| Switch Spell | Hotkeys below or Mouse Wheel |
| Jump / Air Jump | `Space` |
| Dash / Sprint | `Shift` |
| Toggle 1st / 3rd Person | `V` |
| Toggle Day / Starry Night | `L` |
| Reset Meadow & Buildings | `R` |
| Mute / Unmute Audio | `M` |
| Pause Menu | `P` |

---

## 29-Spell Roster

| Key | Spell | Key | Spell | Key | Spell |
| :---: | --- | :---: | --- | :---: | --- |
| `1` | Fire (火焰) | `]` | Atomic (原子) | `Q` | Quake (空震) |
| `2` | Ice Age (冰河时代) | `B` | Hollow Purple (虚式茈) | `I` | Crimson Crystal Bloom (绯晶花葬) |
| `3` | Wind (风) | `C` | Lapse Blue (苍) | `O` | Planetary Devastation (地爆天星) |
| `4` | Growth · Restoration (生长) | `N` | Reversal Red (赫) | `;` | Senbonzakura Kageyoshi (千本樱景严) |
| `5` | Explosion (爆炸) | `G` | Domain Expansion (领域展开 · L/R dual) | `,` | Solar Blade (日轮断界) |
| `6` | Singularity (奇点) | `T` | The World (替身·世界 · L/R) | | |
| `7` | Tornado (龙卷风) | `K` | Kirin (麒麟) | | |
| `8` | Time · Stop & Rewind (时间) | `X` | Almighty Push (神罗天征) | | |
| `9` | Cleave · Triple Slash (斩击) | `Z` | Gate of Babylon (王之财宝 · L/R) | | |
| `0` | Gather (聚日) | `J` | Judgment Cut End (次元斩·绝) | | |
| `-` | Zenith (天顶) | `U` | Perfect Susanoo (须佐能乎 · L/R) | | |
| `=` | Meteor (陨石) | | | | |
| `[` | Sky Judgment (符阵) | | | | |

---

## Running Locally

Requires **Node.js 20+**.

```bash
npm install
npm run build
npm run serve
```

Then open `http://127.0.0.1:5550/?sandbox` (add `&third` to start in third-person view).

---

## Upstream Attribution & Credits

This project is a fan remix and extension built on top of the original [**Small Magic**](https://patch.gg/games/blendi/small-magic) by **Patch (`blendi`)**. All credit for the original meadow renderer, base 11 spells, physics integration, and core framework belongs to the original authors.

- **Original Project:** [Small Magic](https://patch.gg/games/blendi/small-magic) by **Patch (`blendi`)** (published on [patch.gg](https://patch.gg))
- **3D Engine:** [Three.js](https://threejs.org/) (`0.186.1`, MIT)
- **Destruction Physics:** [three-avbd](https://github.com/sbobyn/three-avbd) by **Steven Bobyn** (MIT, with parts after Chris Giles & Erin Catto) and Patch's destruction block (`src/physics/`, MIT)
- **Music (CC BY 4.0):** Kevin MacLeod (*Achaidh Cheide*, *Enchanted Valley*, *Evening Fall (Harp)*, *Agnus Dei X*) and Scott Buckley (*Fate and Fortune*)
- **Footstep SFX (CC0 1.0):** Kenney's Impact Sounds

## Assets & License Notes

- Original upstream Mixamo wizard (`public/people/wizard.glb`) and Sonniss GDC audio recordings (`public/audio/*.ogg`) are intentionally excluded from this repository due to third-party redistribution terms. See [MISSING_ASSETS.md](MISSING_ASSETS.md) for details.
- Custom original models (`aster.glb`, `dio.glb`, `nocturne.glb`, `solar.glb`, `vesper.glb`) and procedural Web Audio effects are included so the sandbox runs directly.
- Original code retains its upstream licence; please see [LICENSE](LICENSE), [LICENCE-NOTES.md](LICENCE-NOTES.md), and [public/CREDITS.md](public/CREDITS.md) for full terms and attribution.
