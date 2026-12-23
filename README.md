# SHATTER//LINE

A zero-dependency HTML5 kinetic dash-slash arcade game built with Canvas 2D and a procedural Web Audio synthesizer.

Hold to dilate time, aim a laser vector with wall-bank ricochet previews, and release to shatter chains of enemies in a single dash. Slicing any enemy or parrying a plasma orb **immediately refunds your dash**, fueling endless flow-state chains.

## Features

- **Chrono-Aim & Instant Flow** — Hold pointer/touch to slow time to `0.18×` with a dynamic low-pass audio swoop; release to warp-dash along the exact predicted path (single-source-of-truth raycaster) with wall & **Crystal Bumper** ricochet previews, lock-on reticles, Shielder flank warnings, and Volatile blast previews.
- **Kinetic Frames (Playstyles)** — Unlock permanently with Shards or preview via an optional 1-run rewarded trial (`▶ TRY 1` when ads are enabled): `VANGUARD`, `PINBALL` (`+1` bounce & bumper synergy), `PHANTOM` (long range, agile glass cannon), and `SOLARIS` (fast Nova & wider explosions).
- **Evolving Arena Sectors & Crystal Bumpers** — Arenas evolve from `OBSIDIAN CORE` → `TWIN PYLONS` → `PRISM VAULT` → `SOLAR SANCTUM`, adding pinball-style reflective Crystal Bumpers that refund Focus, charge Nova, and play ascending harmonic pings.
- **Synergy Evolutions (Codex)** — Pair matching augments in Arcade or Daily to evolve **5 Apex Synergies** (`THUNDER BANK`, `ECHO NOVA`, `GRAVITY PRISM`, `PHANTOM REAPER`, `SOLAR OVERLOAD`). First discovery grants `+40 ◆` bonus Shards.
- **Choreographed Opening (No Ragebait)** — Wave 1 greets players with 3 drifters aligned into a Volatile Cell so your very first slice triggers an effortless chain explosion.
- **Risk-Reward Chain Combat**
  - **Combo Tiers**: `CHAIN` → `FEVER` (`x10`, `1.5×`) → `OVERDRIVE` (`x25`, `2.5×`, reactive arpeggio) → `GODSLAYER` (`x45`, `4.0×`).
  - **Close-Call Grazes**, **Trickshot multi-bank bonuses**, **orb parrying** into homing seeker shards, **counter-slicing** charging Lancers, **Volatile Cells**, and **Golden Prism** bonus drones (`+3.0s` in Frenzy 60!).
- **Three Game Modes**
  - **Arcade** — Escalating waves, **15-module Upgrade Draft** with `EVOLVES ->` synergy badges, free/ad rerolls + repeatable **Overclock Cache**, and rotating bosses every 5th wave.
  - **Frenzy 60** — 60-second nonstop score rush with live Sector transitions and countdown ticks.
  - **Daily Challenge** — Deterministic date-seeded run shared worldwide, daily streak counter, clipboard share text, and **1200×630 PNG Score Card** download (`CARD`).
- **Armory, Contracts & Progression** — Earn **Plasma Shards** (single fair currency) and clear rotating **Contracts** to unlock **4 Kinetic Frames**, **6 Blade Palettes**, and **4 Dash Trail Styles**. Track your Top-5 local leaderboard per mode.
- **Portal & Mobile Ready** — `~330 KB` uncompressed core payload (well under CrazyGames' `20 MB` mobile homepage cap), tuned for **`800×450`** embedded iframes, `prefers-reduced-motion`, Settings modal, `privacy.html`, PWA `manifest.webmanifest`, and ready-to-upload **`marketing/`** cover art (`cover-16x9.jpg` & `icon-1x1.jpg`).
- **Revenue-Ready Ad Adapter (`js/ads.js`)** — Auto-detects **Poki**, **CrazyGames**, and **Google AdSense H5 Games Ads**, with standard `▶` video icons on opt-in rewarded offers (Revive, 2× Shards, Upgrade Reroll, Frame Trial) and respectful interstitial cooldowns. Zero popups or dead buttons when unconfigured; preview locally with `?ads=demo`.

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

See [DEPLOY_AND_MONETIZE.md](DEPLOY_AND_MONETIZE.md) for free hosting platforms, CrazyGames/Poki submission checklists, and India payout notes.

## Project Structure

```text
index.html             # Shell, SEO/OG metadata, HUD & modal overlays
styles.css             # Dark glassmorphic UI, Overdrive themes, 800x450 responsive & a11y
manifest.webmanifest   # PWA-lite installable manifest with inline SVG icon
privacy.html           # Privacy policy page for AdSense & portal submissions
marketing/             # Ready-to-upload cover art (cover-16x9.jpg, icon-1x1.jpg)
js/config.js           # Frames, synergies, sectors, palettes, trails, upgrades & daily RNG
js/storage.js          # Safe localStorage persistence, shards, codex, streaks & top-5 boards
js/ads.js              # Pluggable Poki / CrazyGames / AdSense H5 / ?ads=demo adapter
js/audio.js            # Procedural Web Audio synth, harmonic bumper pings & synergy fanfare
js/engine.js           # Raycast physics (walls + bumpers), AI, PNG card exporter & Canvas 2D
```
