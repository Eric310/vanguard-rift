# Vanguard Rift asset credits

The game bundles a local asset library so the browser build does not depend on external image hosts at runtime.

## NASA, USGS, and Solar System Scope maps

Equirectangular maps live in `public/textures/` at 2K browser resolution.

| Body | Source | License |
| --- | --- | --- |
| Earth day map, clouds | Solar System Scope, based on NASA Blue Marble | CC BY 4.0, credit Solar System Scope |
| Moon | Solar System Scope, based on NASA LRO / Clementine | CC BY 4.0, credit Solar System Scope |
| Mercury | Solar System Scope, based on NASA MESSENGER | CC BY 4.0, credit Solar System Scope |
| Venus surface | Solar System Scope, based on NASA Magellan radar | CC BY 4.0, credit Solar System Scope |
| Venus atmosphere | Solar System Scope | CC BY 4.0, credit Solar System Scope |
| Mars | Solar System Scope, based on NASA Viking / MGS | CC BY 4.0, credit Solar System Scope |
| Jupiter | Solar System Scope, based on NASA Cassini | CC BY 4.0, credit Solar System Scope |
| Saturn and rings | Solar System Scope, based on NASA Cassini | CC BY 4.0, credit Solar System Scope |
| Uranus, Neptune | Solar System Scope, based on Voyager 2 | CC BY 4.0, credit Solar System Scope |
| Io | USGS Astrogeology, Galileo SSI + Voyager color mosaic | Public domain, NASA/JPL/USGS |
| Europa | USGS Astrogeology, Galileo SSI + Voyager mosaic | Public domain, NASA/JPL/USGS |
| Ganymede | USGS Astrogeology, Galileo SSI + Voyager color mosaic | Public domain, NASA/JPL/USGS |
| Callisto | USGS Astrogeology, Galileo SSI + Voyager mosaic | Public domain, NASA/JPL/USGS |
| Titan | USGS Astrogeology, Cassini ISS mosaic PIA19658 | Public domain, NASA/JPL/USGS |
| Enceladus | NASA/JPL-Caltech/SSI/LPI color map PIA18435 | Public domain, via Wikimedia Commons |
| Pluto | NASA New Horizons spherical mosaic | Public domain, NASA/JHUAPL/SwRI. This source image is a disk mosaic, not a full cylindrical map. |
| Europa archive mosaic | NASA Voyager + Galileo SSI | Public domain, NASA/JPL/USGS |
| Phobos | USGS Viking global mosaic | Public domain, USGS / NASA |

Solar System Scope textures: https://www.solarsystemscope.com/textures/ and Wikimedia Commons. Credit: Solar System Scope.

Earth night lights and the ocean specular mask already bundled with the game remain Solar System Scope, CC BY 4.0. Moon bump and normal maps remain NASA Scientific Visualization Studio CGI Moon Kit, public domain.

## Poly Haven CC0 library

Curated 1K files live in `public/assets/`. Poly Haven assets are CC0 1.0.

- `metal_plate` — industrial hull and hangar plate
- `rocky_terrain_02` — asteroid and regolith surface
- `concrete_floor_worn_001` — landing pad
- `aerial_rocks_02` — rocky ground
- `asphalt_02` — starport apron
- `aerial_grass_rock` — habitat ground
- HDRIs `kloppenheim_06_puresky` and `kloofendal_48d_partly_cloudy_puresky`
- Models `boulder_01`, `Barrel_01`, and `power_box_01`

Source: https://polyhaven.com

## Game license

Vanguard Rift code is MIT. See LICENSE. Third-party maps and models keep the licenses above.

---

## Streamed NASA / ESA Multi-Resolution LOD Imagery (`textures/lod/`)

The live browser build streams GPU-compressed KTX2 (Basis Universal ETC1S albedo + UASTC normal) level-of-detail pyramids on demand as you approach each world (capped at 2K on mobile devices and up to 4K on desktop). No NASA or ESA logos or insignia are used, and Vanguard Rift is an independent open-source project not affiliated with or endorsed by NASA or ESA.

- **Earth:** NASA Earth Observatory *Blue Marble: Next Generation* (Public Domain).
- **Moon (orbital + real ground photography):** NASA Scientific Visualization Studio *CGI Moon Kit* (LRO LROC WAC + LOLA, Public Domain), plus real lunar surface photography from **Apollo 11** (`as11-37-5458`, NASA JSC, Public Domain) and **Apollo 17 Taurus-Littrow** (`jsc2004e20304`, NASA JSC, Public Domain).
- **Mars (orbital + real ground & HiRISE photography):** Orbital base via Solar System Scope (CC BY 4.0, based on NASA Viking / MGS), plus **Perseverance Mastcam-Z** (`PIA24264`, NASA/JPL-Caltech/MSSS/ASU, Public Domain), **Curiosity** (`PIA16074`, NASA/JPL-Caltech, Public Domain), and **MRO HiRISE** Proctor Crater Dunes (`PIA22040`, NASA/JPL-Caltech/Univ. of Arizona, Public Domain).
- **Mercury:** Orbital base via Solar System Scope (CC BY 4.0, based on NASA MESSENGER MDIS) & **MESSENGER** Hemingway Color (`PIA18808`, NASA/JHUAPL/Carnegie Institution of Washington, Public Domain).
- **Jupiter (cloud tops only — no solid surface):** Orbital base via Solar System Scope (CC BY 4.0, based on NASA Cassini), plus **Juno JunoCam** Great Red Spot close-up (`PIA21772`, NASA/JPL-Caltech/SwRI/MSSS, Public Domain).
- **Europa:** USGS Astrogeology / NASA Voyager & Galileo SSI Global Mosaic (Public Domain).
- **Saturn (cloud tops only — no solid surface):** Solar System Scope (CC BY 4.0, based on NASA/JPL/SSI Cassini).
- **Titan (orbital + real lander photography):** Cassini ISS global mosaic (`PIA19658`, NASA/JPL/USGS, Public Domain), plus **ESA/NASA Huygens** lander descent and surface photography (`PIA07232`, `PIA07234`, ESA/NASA/JPL/University of Arizona, Public Domain).
- **Pluto:** **New Horizons** LORRI + MVIC enhanced color (`PIA19952`, NASA/JHUAPL/SwRI, Public Domain).
- **Exoplanets (Veyra, Nyx, Ravel, Eddy, Cinder, Brim):** Scientifically inspired artistic visuals — no real close-up surface photographs exist for exoplanets.

### KTX2 / Basis Universal Transcoder

- **Three.js `KTX2Loader`** (r170, MIT License) and **Basis Universal Transcoder** (`js/vendor/basis/basis_transcoder.js`, `basis_transcoder.wasm`, Apache-2.0 License, Binomial LLC / Khronos Group).
- Encoded offline with **Khronos KTX-Software** `toktx` v4.4.2 (Apache-2.0 License).
