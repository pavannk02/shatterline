# Deploying & Monetizing SHATTER//LINE

SHATTER//LINE has **zero build steps and zero npm dependencies** — you can upload the folder as-is to any static host or HTML5 game portal.

## 1. Best Free Places to Deploy

| Platform | Cost | Built-in Audience? | Ads Allowed? | Best For |
| --- | --- | --- | --- | --- |
| **CrazyGames** (developer.crazygames.com) | Free | Huge | Yes (built-in SDK, rev-share) | Best first choice for earning money fast without marketing |
| **Poki** (developers.poki.com) | Free | Massive | Yes (built-in SDK, rev-share) | Highest potential revenue (curated approval process) |
| **Itch.io** | Free | Good indie traffic | Optional / Tips & PWYW | Community feedback, jam visibility, quick zip upload |
| **Cloudflare Pages / Netlify / Vercel / GitHub Pages** | Free | None (you bring players) | Yes (AdSense H5 Games Ads) | Your own custom domain + sharing on Reddit / X / YouTube Shorts |

> **Tip**: Start with **Cloudflare Pages** or **GitHub Pages** (free custom link you can share instantly) **AND** submit a zip build to **CrazyGames** — CrazyGames already brings players AND handles ads, payouts, GDPR consent, and ad-block recovery for you.

---

## 2. How Ads Are Already Wired (`js/ads.js`)

The game includes a clean, policy-safe ad adapter (`js/ads.js`) designed to **protect player retention**:

- **Zero annoying popups during gameplay.**
- **Zero broken ad buttons** when unconfigured (running from GitHub Pages or disk shows no dead buttons).
- **Rewarded Ads (highest eCPM & player-friendly — zero ragebait):**
  Every rewarded button uses the standard `▶` video play icon (Poki guideline) while keeping the non-rewarded option primary:
  1. **Revive +2 Shields** (or **+12s Rush** in Frenzy 60) once per run.
  2. **2× Shards** on Game Over.
  3. **▶ REROLL** inside the Upgrade Draft after spending your 1 free reroll.
  4. **▶ TRY 1** inside the Armory for a 1-run trial of any locked Kinetic Frame (`PINBALL`, `PHANTOM`, `SOLARIS`).
- **Gentle Interstitials:** Only fire on natural breaks (Retry / Menu) **after at least 2 completed runs** AND with a **2-minute minimum cooldown**.

### Test the Ad Flow Locally

Open your game locally with `?ads=demo` appended to the URL (restricted to `localhost`, `127.0.0.1`, `[::1]`, and `file:` so players on live sites cannot trigger free demo revives):

```text
http://localhost:8080/index.html?ads=demo
```

This shows a clean test countdown overlay so you can verify mute/pause, reward granting, skip-without-reward, and resume behavior.

---

## 3. Turning On Real Ads

### Option A — CrazyGames (Best First Revenue Path)

1. **Basic Launch (No SDK needed):** Zip `index.html`, `styles.css`, `manifest.webmanifest`, `privacy.html`, and `js/` (keep core bundle `< 20 MB` — ours is `~330 KB` uncompressed!). Upload `marketing/cover-16x9.jpg` and `marketing/icon-1x1.jpg` plus a **15–20 second hover clip** of a bumper bank into a Volatile chain blast.
2. CrazyGames tests Basic Launch for ~7 days / 500 plays. Strong Day-1 retention & session time promote you to **Full Launch** rev-share — payouts work globally (**including India**) via **Tipalti**.
3. For Full Launch, add the CrazyGames v3 SDK script inside `<head>` of `index.html`:
   ```html
   <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
   ```
4. `js/ads.js` **auto-detects** `window.CrazyGames.SDK` and wires `gameplayStart()`, `gameplayStop()`, `happytime()`, `midgame` interstitials, and `rewarded` ads automatically.
5. Verify layout in an **`800×450 px`** iframe before submitting (all V3 responsive styles explicitly target `max-height: 540px` and keep key fonts `>= 11px`).

### Option B — Poki

1. Add the Poki SDK script inside `<head>` of `index.html`:
   ```html
   <script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>
   ```
2. `js/ads.js` **auto-detects** `window.PokiSDK` and wires `gameLoadingFinished()`, `gameplayStart()`, `gameplayStop()`, `commercialBreak()`, and `rewardedBreak()`.
3. Economy keeps **one currency (`Shards`)**, clear `▶` icons on rewarded buttons, and zero deceptive ad triggers.

### Option C — Your Own Website (Google AdSense H5 Games Ads)

1. Deploy to Cloudflare Pages / Netlify with a real domain.
2. Apply for **Google AdSense** (and enable **H5 Games Ads** Beta once approved).
3. Put your AdSense script + `ads.txt` file at the root of your site, and paste the AdSense snippet inside `<head>` of `index.html`.
4. `js/ads.js` **auto-detects** `window.adBreak` / `window.adConfig`! Or override explicitly before loading `js/ads.js`:
   ```html
   <script>
     window.SL_AD_CONFIG = {
       provider: 'adsense_h5',
       interstitialCooldownMs: 120000,
       minRunsBeforeInterstitial: 2
     };
   </script>
   ```

---

## 4. What Actually Makes Money With Web Games

- **Retention > Ragebait:** Players stay and voluntarily watch rewarded ads when runs feel *fair and exciting* — that's why V3 opens Wave 1 with an instant Volatile Chain explosion, evolves arenas into pinball **Crystal Bumpers**, adds **Synergy Evolutions** to discover (`+40 ◆` Codex bonus), and offers optional **1-run Kinetic Frame trials** instead of locking fun behind paywalls.
- **Cover Art & Short-Form Video:** Ready-to-upload art lives in `marketing/`:
  - `marketing/cover-16x9.jpg` — landscape thumbnail for CrazyGames / Poki / YouTube Shorts cover.
  - `marketing/icon-1x1.jpg` — high-contrast square icon for mobile shelves & Itch.io.
  - On Game Over, players can click **`CARD`** to download a crisp **1200×630 PNG Score Card** with rank, frame, synergies, and stats — great for Discord/Reddit/X virality!
- **Compliance Checklist (for AdSense / portals):**
  - Keep `privacy.html` linked from the title screen (already included).
  - Keep `ads.txt` at your site root when using AdSense.
  - If showing EU/UK users personalized AdSense ads, enable Google's built-in Privacy & Messaging CMP banner.
  - Never place clickable banner ads touching the canvas edges or Nova button (causes accidental clicks & account bans).
  - Always handle AdBlock gracefully (`js/ads.js` never traps or blocks gameplay if ads fail to load).

## 5. Realistic Revenue Expectations

Web game ad payouts (**eCPM** = earnings per 1,000 ad views) vary hugely by country:
- **US / UK / Canada / Australia**: roughly `$2–$8` interstitial, `$6–$18` rewarded video.
- **India / SEA / LATAM**: roughly `$0.30–$1.50` interstitial, `$1–$3` rewarded video.

Portals like CrazyGames/Poki take a share of ad revenue in exchange for bringing **global players** (including higher-eCPM Tier-1 traffic) you'd otherwise have to market yourself — and pay Indian developers cleanly via **Tipalti** (or PayPal/bank wire on Itch.io/AdSense).
