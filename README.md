# SHATTER//LINE

A zero-dependency HTML5 kinetic dash-slash arcade game built with Canvas 2D and a procedural Web Audio synthesizer.

Hold to dilate time, aim a laser vector with wall-bank ricochet previews, and release to shatter chains of enemies in a single dash. Slicing any enemy or parrying a plasma orb **immediately refunds your dash**, fueling endless flow-state chains.

## Features

- **Chrono-Aim & Instant Flow** — Hold pointer/touch to slow time to `0.18×` with a dynamic low-pass audio swoop; release to warp-dash along the exact predicted path with smart lock-on diamond reticles, Shielder front-block warnings (`FLANK!` vs golden `PIERCE!`), and Volatile blast radius previews.
- **Risk-Reward Chain Combat**
  - **Combo Tiers**: `CHAIN` → `FEVER` (`x10`, `1.5×`) → `OVERDRIVE` (`x25`, `2.5×`, reactive arpeggio) → `GODSLAYER` (`x45`, `4.0×`).
  - **Close-Call Grazes**, **Trickshot multi-bank bonuses** (ascending bounce pitch), **orb parrying** into homing seeker shards, **counter-slicing** charging Lancers, **Volatile Cells** (chain-reaction explosions!), and **Golden Prism** bonus drones (`+3.0s` in Frenzy 60!).
- **Three Game Modes**
  - **Arcade** — Escalating waves, **15-module Upgrade Draft** with free/ad rerolls + repeatable **Overclock Cache**, and rotating boss encounters every 5th wave (`PRISM WARDEN`, `AEGIS SERAPH`, `CHRONO ARCHITECT`, `SOLAR SOVEREIGN`).
  - **Frenzy 60** — 60-second nonstop score rush with countdown ticks in the final 10 seconds.
  - **Daily Challenge** — Deterministic date-seeded run shared worldwide, daily streak counter, and one-click shareable score card.
- **Armory, Contracts & Progression** — Earn **Plasma Shards** every run and clear rotating **Contracts** to unlock **6 Blade Palettes** and **4 Dash Trail Styles** (`PLASMA`, `VOLTAGE`, `STARLIGHT`, `AFTERIMAGE`). Track your Top-5 local leaderboard per mode.
- **Accessibility & Mobile Ready** — Multi-touch safe pointer tracking, zero-text first-dash onboarding guide, `prefers-reduced-motion` support, Settings modal (**Reduced Screen Shake**, **Low Flash Mode**, **Aim Hints**), and PWA `manifest.webmanifest`.
- **Revenue-Ready Ad Adapter (`js/ads.js`)** — Auto-detects **Poki**, **CrazyGames**, and **Google AdSense H5 Games Ads**, with opt-in rewarded flows (Revive, 2× Shards, Upgrade Reroll) and respectful interstitial cooldowns. Zero popups or dead buttons when unconfigured; preview locally with `?ads=demo`.

## Controls

| Action | Mouse / Touch | Keyboard |
| --- | --- | --- |
| Chrono-Aim | Hold Left Click / Touch | — |
| Slice / Dash | Release (or Quick Tap) | — |
| Cancel Aim | Right Click (when Nova not ready) | — |
| Drift / Strafe | — | `WASD` / `Arrow Keys` |
| Supernova Blast | Right Click or Nova button | `Space` / `Shift` / `E` |
| Select / Reroll Upgrade | Click card / button | `1` / `2` / `3` · `R` to reroll |
| Pause / Resume | Pause icon | `Esc` / `P` |
| Quick Restart | Button | `R` (or `Space`/`Enter` on end screen) |
| Toggle Audio | Sound icon | `M` |

## How to Play

No build step or dependencies required — classic scripts work straight from disk:

- **Option 1**: Double-click `index.html` in your file explorer.
- **Option 2**: Serve locally (`python3 -m http.server 8080`) and open `http://localhost:8080`.
- **Preview Ad Flows**: Open `http://localhost:8080/index.html?ads=demo`.

See [DEPLOY_AND_MONETIZE.md](DEPLOY_AND_MONETIZE.md) for free hosting platforms and ad-network setup instructions.

## Project Structure

```text
index.html             # Shell, SEO/OG metadata, HUD & modal overlays
styles.css             # Dark glassmorphic UI, Overdrive themes, responsive & a11y styles
manifest.webmanifest   # PWA-lite installable manifest with inline SVG icon
js/config.js           # Palettes, trails, combo tiers, 15 upgrades, contracts & daily RNG
js/storage.js          # Safe localStorage persistence, shards, streaks & top-5 boards
js/ads.js              # Pluggable Poki / CrazyGames / AdSense H5 / ?ads=demo adapter
js/audio.js            # Procedural Web Audio synth, Overdrive arpeggio & SFX
js/engine.js           # Fixed-safe simulation, raycast physics, AI, FX & Canvas 2D renderer
```
