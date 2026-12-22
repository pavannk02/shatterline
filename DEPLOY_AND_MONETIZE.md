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
- **Rewarded Ads (highest eCPM & player-friendly):**
  1. **Revive +2 Shields** (or **+12s Rush** in Frenzy 60) once per run.
  2. **2× Shards** on Game Over.
  3. **Upgrade Reroll (Ad)** inside the Upgrade Draft after spending your 1 free reroll.
- **Gentle Interstitials:** Only fire on natural breaks (Retry / Menu) **after at least 2 completed runs** AND with a **2-minute minimum cooldown**.

### Test the Ad Flow Locally

Open your game with `?ads=demo` appended to the URL:

```text
http://localhost:8080/index.html?ads=demo
```

This shows a clean test countdown overlay so you can verify mute/pause, reward granting, skip-without-reward, and resume behavior.

---

## 3. Turning On Real Ads

### Option A — CrazyGames (Recommended)

1. Zip the project folder (`index.html`, `styles.css`, `manifest.webmanifest`, `js/`).
2. Add the CrazyGames v3 SDK script inside `<head>` of `index.html`:
   ```html
   <script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>
   ```
3. `js/ads.js` **auto-detects** `window.CrazyGames.SDK` and wires `gameplayStart()`, `gameplayStop()`, `happytime()`, `midgame` interstitials, and `rewarded` ads automatically.

### Option B — Poki

1. Add the Poki SDK script inside `<head>` of `index.html`:
   ```html
   <script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>
   ```
2. `js/ads.js` **auto-detects** `window.PokiSDK` and wires `gameLoadingFinished()`, `gameplayStart()`, `gameplayStop()`, `commercialBreak()`, and `rewardedBreak()`.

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

- **Retention > Ad Volume**: Players only watch rewarded ads if they *care* about beating their score/chain. That's why we added **Daily Challenges + Streak**, **Rotating Contracts**, **Plasma Shards**, **Unlockable Blades & Dash Trails**, **Volatile Chain-Reaction Cells**, **Golden Prisms**, and **"So Close! 92% of your best"**.
- **Short-form Video Marketing**: Record a 12-second clip of a **Wall-Bank Shielder Pierce** or **Volatile Cell chain explosion into GODLIKE ×6**, and post on YouTube Shorts / Instagram Reels / TikTok / r/webgames with your game link.
- **Compliance Checklist (for AdSense / portals)**:
  - Add a short `privacy.html` page explaining `localStorage` saves and ad cookies.
  - Keep `ads.txt` at your site root when using AdSense.
  - If showing EU/UK users personalized AdSense ads, enable Google's built-in Privacy & Messaging CMP banner.
  - Never place clickable banner ads touching the canvas edges or Nova button (causes accidental clicks & account bans).

## 5. Realistic Revenue Expectations

Web game ad payouts (**eCPM** = earnings per 1,000 ad views) vary hugely by country:
- **US / UK / Canada / Australia**: roughly `$2–$8` interstitial, `$6–$18` rewarded video.
- **India / SEA / LATAM**: roughly `$0.30–$1.50` interstitial, `$1–$3` rewarded video.

Portals like CrazyGames/Poki take a share of ad revenue in exchange for bringing **thousands to millions of players** you'd otherwise have to market to yourself.
