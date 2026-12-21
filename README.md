# KESTREL DUSK

An original low-poly 3D tactical fighter flight simulator built from scratch for desktop browsers with vendored Three.js and zero external runtime network requests.

Fly the original **KF-24 Kestrel** twin-tail tactical jet across the **Solara Archipelago** through golden dusk skies, sheer volcanic canyons, and stormy moonlit night recon flights — managing airspeed, turn energy, stall recovery, fuel burn, airframe integrity, and PAPI-guided graded landings at **Cape Vernal Airbase (Runway 09/27)**.

## Sorties

1. **Sortie 01 — Dusk Archipelago Patrol** (`Golden Dusk`)
   - Thread aerial patrol gates across Saffron Ridge and Aurelia Atoll, radar-lock and intercept 3 autonomous target drones (`Space`), then intercept the Runway 09 approach corridor for a graded touchdown.
2. **Sortie 02 — Basalt Canyon Intercept** (`Crimson Late Dusk`)
   - High-speed low-altitude run through sheer canyon cliffs in Basalt Narrows with limited tactical fuel (`64%`). Balance afterburner speed against fuel burn or declare an emergency Bingo Fuel RTB (`T`).
3. **Sortie 03 — Vespera Night Recon** (`Vespera Night IFR`)
   - Navigate gusting crosswinds and rain over illuminated harbor towns and the sweeping searchlight beam of Caldera Lighthouse, followed by an instrument-assisted night approach onto lit Runway 09.

## Desktop Controls

| Input | Action |
|---|---|
| `W` / `S` or `↑` / `↓` | Pitch Down / Pitch Up (`I` toggles pitch invert) |
| `A` / `D` or `←` / `→` | Roll Left / Roll Right |
| `Q` / `E` | Rudder Yaw Left / Right |
| `Shift` / `Ctrl` / Mouse Wheel | Increase / Decrease Throttle (`IDLE` → `MIL` → `AB`) |
| `F` | Toggle Flaps (lowers stall speed for landing) |
| `G` | Toggle Retractable Landing Gear |
| `B` | Hold Airbrake / Runway Wheel Brakes |
| `Space` | Fire Radar-Locked Intercept Pulse |
| `T` | Declare Emergency Bingo Fuel RTB (when eligible) |
| `C` / `V` | Cycle Camera (`CHASE` → `3D COCKPIT` → `CINEMATIC`) |
| `M` | Mute / Unmute Procedural WebAudio |
| `R` / `Esc` | Restart Sortie / Pause |

## Project Structure

```text
index.html          — Entry point & desktop avionics HUD markup
styles.css          — Frosted-glass tactical HUD, target brackets & menus
vendor/
  three.min.js      — Vendored Three.js r149 (100% offline, zero CDN calls)
src/
  config.js         — World constants, atmosphere themes, flight tuning & RNG
  sky.js            — Dusk/night GLSL sky dome, lighting, polyhedral clouds & rain
  ocean.js          — GPU-displaced flat-shaded low-poly ocean with sunset glints
  terrain.js        — Procedural terraced archipelago, Runway 09/27 airbase, PAPI, lighthouse & instanced trees
  aircraft.js       — Articulated KF-24 Kestrel 3D fighter, afterburners, contrails, gear & explosion pool
  cockpit.js        — 3D volumetric cockpit frame, collimated green HUD glass & 3 live backlit MFDs
  physics.js        — Aerodynamic lift/drag, stall buffet, fuel burn, damage & graded runway landing evaluation
  missions.js       — 3 sorties, glowing gates, target drones, radar lock & scoring
  radar.js          — Heading-up circular tactical radar minimap renderer
  hud.js            — Desktop HUD controller, target diamond projections & debrief/crash overlays
  audio.js          — 100% procedural WebAudio synthesizer (jet, wind, stall horn, lock tone, chimes)
  main.js           — Renderer, camera rig, input manager & main game loop
screenshots/
  01-cover-dusk-chase.jpg
  02-cockpit-mfd.jpg
  03-night-recon.jpg
  04-runway-approach.jpg
```

## Running Locally

Open `index.html` directly in desktop Chrome/Edge, or serve the repository root over any static HTTP server (e.g. `npx serve .`). Zero build step and zero external network calls required.
