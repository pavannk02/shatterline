# SHATTER//LINE

A zero-dependency HTML5 kinetic dash-slash arcade game built with Canvas 2D and a procedural Web Audio synthesizer.

Hold to dilate time, aim a laser vector with wall-bank ricochet previews, and release to shatter chains of enemies in a single dash. Slicing any enemy or parrying a plasma orb **immediately refunds your dash**, fueling endless flow-state chains.

## Features

- **Chrono-Aim & Instant Flow** — Hold pointer/touch to slow time to `0.18×` with a dynamic low-pass audio swoop; release to warp-dash along the exact predicted path (single-source-of-truth raycast + wall-bounce preview with lock-on diamond reticles).
- **Risk-Reward Chain Combat** — Multikill bonuses (`DOUBLE`, `TRIPLE`, `QUAD`, `OVERKILL`, `GODLIKE`), **wall-bank ricochet** bonuses, **orb parrying** into homing golden seeker shards, **counter-slicing** telegraphing Lancers, and flanking **Shielders** (front attacks clank safely; bounce off a wall behind them to shatter!).
- **Two Game Modes**
  - **Arcade** — Escalating waves, a 12-module **upgrade draft** after every wave (Ricochet Lens, Twin Echo, Arc Lightning, Phase Lance, Fever Magnet, Prism Split, Chrono Core, Nova Capacitor, Aegis Plating, Glass Overdrive, Singularity Land, Vampiric Chain), and **Prism Warden** boss fights every 5th wave.
  - **Frenzy 60** — 60-second nonstop score rush where taking a hit deducts `3.0s` and halves combo instead of ending the run.
- **Tactile Visuals & Procedural Audio** — Spring-mass deformable arena grid, hitstop freeze-frames, glass-shatter shard physics, fading floor scars, directional micro-screenshake, zoom punch, pentatonic combo-escalating plucks, and a reactive 124 BPM Fever synth pulse.
- **Persistence & Blade Unlocks** — `localStorage` tracks personal bests per mode, max chain, best single-dash slice, rank tiers (`DRIFTER` → `OVERLORD`), and 5 unlockable blade color palettes.

## Controls

| Action | Mouse / Touch | Keyboard |
| --- | --- | --- |
| Chrono-Aim | Hold Left Click / Touch | — |
| Slice / Dash | Release (or Quick Tap) | — |
| Drift / Strafe | — | `WASD` / `Arrow Keys` |
| Supernova Blast | Right Click or Nova button | `Space` / `Shift` / `E` |
| Select Upgrade | Click card | `1` / `2` / `3` |
| Pause / Resume | Pause icon | `Esc` / `P` |
| Quick Restart | Button | `R` (or `Space`/`Enter` on end screen) |
| Toggle Audio | Sound icon | `M` |

## How to Play

No build step or dependencies required — classic scripts work straight from disk:

- **Option 1**: Double-click `index.html` in your file explorer.
- **Option 2**: Serve the folder locally (e.g., `npx serve .` or `python -m http.server 8080`) and open `http://localhost:8080`.

## Project Structure

```text
index.html     # Shell, canvas host, HUD & overlay markup
styles.css     # Dark-mode glassmorphic UI, responsive layout & theme tokens
js/config.js   # Blade palettes, ranks, wave titles & 12 upgrade definitions
js/storage.js  # Safe localStorage persistence & unlock tracking
js/audio.js    # Procedural Web Audio synthesizer & Chrono low-pass engine
js/engine.js   # Fixed-safe simulation, raycast physics, AI & Canvas 2D renderer
```
