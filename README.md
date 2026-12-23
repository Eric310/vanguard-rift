# Vanguard Rift

Vanguard Rift — Multiplayer Space Exploration & Science Adventure. Fly solo immediately, or open a hangar and bring up to three friends into the same stages.

Vanguard Rift is released under the MIT License. See [LICENSE](LICENSE).

## Play in the browser

```bash
npm install
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

- **Solo Play** starts a local run with no room required.
- **Play with Friends** creates a 4-character room code and a copyable invite link (`?room=CODE`). Friends pick a callsign and ship colour, meet in the 3D hangar, and the squadron lead launches the run.

The same Node process serves the game and the WebSocket co-op server on `/ws`. It listens on `PORT` when that environment variable is set.

## Controls

| Action | Input |
| --- | --- |
| Steer | Mouse pointer, or WASD / arrow keys. D / Right moves the ship right on screen; A / Left moves it left |
| Mouse Steer | On by default. Toggle with V or the MOUSE STEER button |
| Graphics quality | QUALITY: HIGH by default. MED lowers pixel ratio, shadows, particles, and bloom |
| Ship customization | Hull color, hull pattern, and exhaust trail on the title hangar and Drydock Refit Bay |
| Main Menu | MAIN MENU on the flight HUD returns to the title screen |
| Aim | Mouse reticle |
| Fire | Space, or toggle auto-fire with F |
| Super-cruise / hyper-boost | Shift |
| Chase / bird's-eye camera | C, or the CAM button |
| Scan a recon site | R, or the SCAN button |
| Land and EVA | During Recon Drop, LAND & EXIT SHIP. Walk with WASD, look with the mouse or Q/E, jump with Space, jetpack with Shift, scan with R, board with E or BOARD SHIP |
| Galaxy / warp map | Galaxy Map button. WARP jumps to orbit. LAND & EXPLORE drops straight onto that world in a spacesuit |
| Navigation map landing | Select a planet or moon, then LAND & EXPLORE |
| Navigation map and course | M, or the NAV MAP button. Click stops to plot a route |
| Mission guidance | Automatic HUD arrow and objective banner. WARP TO MISSION jumps to a mission in another sector |
| Squadron voice | VOICE button. Hold T to talk. Mute stops the microphone |
| Touch controls | Auto on phones and tablets, or the TOUCH button. Left stick steers; Fire, Boost, and Missile sit on the right |
| Nova bomb | E, when the special meter is full |
| Music | MUSIC button on the flight HUD, or N. Off silences only the ambient track |
| Mute | Mute button |
| Leave the end screen | Enter |

## Campaign

The squadron flies a real Solar System route. Pick a sector on the map, then launch.

- **Stage 1 — Luna Relay Defense:** Earth and the Moon, with the Lunar Dreadnought.
- **Stage 2 — Red Frontier:** Mars and Phobos, with the Phobos Warden.
- **Stage 3 — Jovian Siege:** Jupiter, Europa, and a distant Saturn, ending with the Dreadnought flagship.
- **Stage 4 — Ringward Patrol:** Saturn and its rings.

Between sectors the squadron hyper-warps. The HUD shows speed climbing from km/s into multiples of lightspeed, then the destination world rushes in. Hold Shift in combat for super-cruise.

The Galaxy / Warp Map opens from the lobby and the flight HUD. Home is the Milky Way Solar System. Warp Speed can also reach the Andromeda Rift, Whirlpool Expanse, and Sombrero Core. A solar jump costs 10 power and a jump to another galaxy costs 32. Power drains in combat, and a Space City dock recharges it.

Haven One, Arcadia Cylinder, and the outer-galaxy cylinders are rotating O'Neill habitats. Dock to repair, recharge, refit the hull, wing pods, nacelles, and utility module, and install recon blueprints.

Fleet Command is a separate citadel spacedock: stacked glowing rings, berth slips, and an instanced allied fleet. Dock there to turn in recon intel, post or take missions, recharge, and refit.

Dyson Spheres in the outer galaxies have entry and exit apertures. Fly through the hollow interior, charge in the collector rings, scan the inner relays, and leave by the far portal. O'Neill cylinders open on the central axis so a dock run flies in one end-cap and out the other.

Space backdrops are layered: near, mid, and far star fields, volumetric nebula clouds, dust lanes, Saturn ring grit, and distant stations move with true parallax as the squadron flies and warps.

Near a planet or moon, Recon Drop starts a descent. Surface detail sharpens as altitude falls, alien structures come into view, and a scan tags intel. Lift off to return to orbit. Player-created missions can target any mapped world and can use the Planetary Recon objective.

Alien scout beacons sit off the Moon, a swarm hive holds Phobos and Mars, and an ancient enclave orbits Europa and Saturn's rings. Alien craft are organic and bioluminescent, unlike the metallic squadron ships.

## V5 survey loop

Solar System flight is a peaceful survey. Repair telescopes, stations, relays, and buildings with R, refuel at pit-stop stations, and fly close to each labeled world. Efficiency falls with upkeep. Maintenance restores it. If efficiency reaches zero, the debrief offers a restart. Hostile alien encounters stay beyond warp, in the outer galaxies. The Codex covers Solar System astronomy, missions, relativistic flight, and the early universe. Camera modes cycle through chase, bird's-eye, cockpit, and the ship interior.

## Planetary imagery

Worlds use bundled equirectangular maps in `public/textures/`, served locally so the game does not depend on external image hosts.

- Earth surface: NASA Blue Marble Next Generation.
- Moon color and elevation: NASA LRO, via the Scientific Visualization Studio CGI Moon Kit.
- Phobos and Europa: USGS Viking and Galileo/Voyager mosaics.
- Mars, Jupiter, Saturn, Earth clouds, night lights, and the ocean specular mask: Solar System Scope, CC BY 4.0, based on NASA imagery. Credit: Solar System Scope.

Nine flagship Solar System worlds (Earth, Moon, Mars, Mercury, Jupiter, Europa, Saturn, Titan, and Pluto) also use **streamed GPU-compressed KTX2 LOD pyramids** (`textures/lod/`) grounded in real NASA and ESA orbital, orbiter, and lander/rover photography — loading tiny 512px starter maps at boot and streaming up to 2K on phones or 4K + close-up surface detail on desktop.

See `CREDITS.md` and `textures/ATTRIBUTION.txt` for full mission archive attributions and licences.

## Contribute

1. Fork the repository and create a branch for the change.
2. Run `npm install` and `npm start`, then check Solo Play and a co-op room.
3. Keep the simulation in `js/sim.js` authoritative for both solo and the server.
4. Open a pull request describing the gameplay or fix.

Please keep changes playable at 1280×720 and avoid adding secrets or external runtime services.

## Later: desktop download or a GitHub mirror

The browser build is the game. A standalone Windows or Mac download can wrap this same client and server later with Electron or a similar shell: keep `npm start` as the local server, point the window at `http://127.0.0.1:3000`, and ship Node with the app. The project is a normal Git repository, so it can be mirrored to GitHub without changing the game code.

## Scripts

- `npm start` — run the game server
- `npm run build` — syntax-check the server and client modules

## License

MIT © 2026 Eric Stammers. Three.js is vendored under its own MIT license.
