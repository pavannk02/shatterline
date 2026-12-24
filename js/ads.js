/* SHATTERLINE — Pluggable Ad Monetization Adapter (Poki / CrazyGames / AdSense H5 / Demo)
 *
 * Usage:
 * - Default ('auto'): auto-detects PokiSDK, CrazyGames SDK, or Google AdSense H5 adBreak().
 * - Local test mode: open index.html?ads=demo to preview rewarded & interstitial flows.
 * - Zero fake popups or broken buttons when no ad network is configured.
 *
 * To configure manually, set before loading js/ads.js:
 *   window.SL_AD_CONFIG = { provider: 'adsense_h5', interstitialCooldownMs: 120000, minRunsBeforeInterstitial: 2 };
 */
(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    provider: 'auto', // 'auto' | 'none' | 'poki' | 'crazygames' | 'adsense_h5' | 'demo'
    interstitialCooldownMs: 120000, // 2 minutes minimum between interstitials
    minRunsBeforeInterstitial: 2, // Never interrupt a new player's first runs
  };

  class AdManager {
    constructor(callbacks = {}) {
      this.config = { ...DEFAULT_CONFIG, ...(global.SL_AD_CONFIG || {}) };
      this.onPause = callbacks.onPause || (() => {});
      this.onResume = callbacks.onResume || (() => {});
      this.provider = this._detectProvider();
      this.initialized = false;
      this.adInProgress = false;
      this.lastInterstitialAt = 0;
      this.runsSinceBoot = 0;
      this.gameplayActive = false;

      this._initProvider();
    }

    _detectProvider() {
      const cfg = this.config.provider;
      if (cfg && cfg !== 'auto') return cfg;

      try {
        const params = new URLSearchParams(global.location.search);
        const host = global.location?.hostname || '';
        const proto = global.location?.protocol || '';
        const isLocal =
          host === 'localhost' ||
          host === '127.0.0.1' ||
          host === '[::1]' ||
          proto === 'file:';
        if (isLocal && params.get('ads') === 'demo') return 'demo';
      } catch (_) {
        // ignore URL parsing errors
      }

      if (global.PokiSDK) return 'poki';
      if (global.CrazyGames && global.CrazyGames.SDK) return 'crazygames';
      if (typeof global.adBreak === 'function') return 'adsense_h5';
      return 'none';
    }

    async _initProvider() {
      if (this.initialized) return;
      this.initialized = true;

      try {
        if (this.provider === 'poki' && global.PokiSDK?.init) {
          await global.PokiSDK.init();
          global.PokiSDK.gameLoadingFinished?.();
        } else if (this.provider === 'crazygames' && global.CrazyGames?.SDK?.init) {
          await global.CrazyGames.SDK.init();
        } else if (this.provider === 'adsense_h5' && typeof global.adConfig === 'function') {
          global.adConfig({
            preloadAdBreaks: 'on',
            sound: 'on',
          });
        }
      } catch (_) {
        // Fail gracefully if ad blocker prevents SDK init
        if (this.provider !== 'demo') {
          this.provider = 'none';
        }
      }
    }

    isMonetized() {
      return this.provider !== 'none';
    }

    isRewardedAvailable() {
      return this.isMonetized() && !this.adInProgress;
    }

    getProviderLabel() {
      if (this.provider === 'demo') return 'DEMO AD';
      return 'AD';
    }

    notifyGameplayStart() {
      if (this.gameplayActive) return;
      this.gameplayActive = true;
      try {
        if (this.provider === 'poki') global.PokiSDK?.gameplayStart?.();
        else if (this.provider === 'crazygames') global.CrazyGames?.SDK?.game?.gameplayStart?.();
      } catch (_) {
        // ignore
      }
    }

    notifyGameplayStop() {
      if (!this.gameplayActive) return;
      this.gameplayActive = false;
      try {
        if (this.provider === 'poki') global.PokiSDK?.gameplayStop?.();
        else if (this.provider === 'crazygames') global.CrazyGames?.SDK?.game?.gameplayStop?.();
      } catch (_) {
        // ignore
      }
    }

    notifyHappyTime() {
      try {
        if (this.provider === 'crazygames') global.CrazyGames?.SDK?.game?.happytime?.();
      } catch (_) {
        // ignore
      }
    }

    markRunFinished(totalRuns) {
      this.runsSinceBoot += 1;
      this._lastKnownTotalRuns = Math.max(totalRuns || 0, this.runsSinceBoot);
    }

    revertRunFinished(totalRuns) {
      this.runsSinceBoot = Math.max(0, this.runsSinceBoot - 1);
      this._lastKnownTotalRuns = Math.max(totalRuns || 0, this.runsSinceBoot);
    }

    canShowInterstitial() {
      if (!this.isMonetized() || this.adInProgress) return false;
      const total = Math.max(this._lastKnownTotalRuns || 0, this.runsSinceBoot);
      if (total < this.config.minRunsBeforeInterstitial) return false;
      const elapsed = Date.now() - this.lastInterstitialAt;
      return elapsed >= this.config.interstitialCooldownMs;
    }

    /**
     * Shows an interstitial break only during natural transitions (retry / menu).
     * Resolves safely whether shown, skipped, or blocked.
     */
    async maybeShowInterstitial(placement = 'next') {
      if (!this.canShowInterstitial()) return false;

      this.adInProgress = true;
      this.onPause();
      let shown = false;

      try {
        if (this.provider === 'poki' && global.PokiSDK?.commercialBreak) {
          await global.PokiSDK.commercialBreak();
          shown = true;
        } else if (this.provider === 'crazygames' && global.CrazyGames?.SDK?.ad?.requestAd) {
          await new Promise((resolve) => {
            global.CrazyGames.SDK.ad.requestAd('midgame', {
              adStarted: () => { shown = true; },
              adFinished: () => resolve(),
              adError: () => resolve(),
            });
          });
        } else if (this.provider === 'adsense_h5' && typeof global.adBreak === 'function') {
          await new Promise((resolve) => {
            global.adBreak({
              type: placement === 'restart' ? 'start' : 'next',
              name: placement,
              beforeAd: () => { shown = true; },
              afterAd: () => {},
              adBreakDone: () => resolve(),
            });
          });
        } else if (this.provider === 'demo') {
          shown = await this._runDemoOverlay('SPONSORED BREAK', 'Resuming in a moment…', 2.2, false);
        }
      } catch (_) {
        // Ignore ad network errors so game flow is never trapped
      } finally {
        if (shown) this.lastInterstitialAt = Date.now();
        this.adInProgress = false;
        this.onResume();
      }
      return shown;
    }

    /**
     * Shows an opt-in rewarded ad. Returns true ONLY when reward is earned.
     */
    async showRewarded(rewardLabel = 'REWARD') {
      if (!this.isRewardedAvailable()) return false;

      this.adInProgress = true;
      this.onPause();
      let rewarded = false;

      try {
        if (this.provider === 'poki' && global.PokiSDK?.rewardedBreak) {
          rewarded = Boolean(await global.PokiSDK.rewardedBreak());
        } else if (this.provider === 'crazygames' && global.CrazyGames?.SDK?.ad?.requestAd) {
          rewarded = await new Promise((resolve) => {
            global.CrazyGames.SDK.ad.requestAd('rewarded', {
              adFinished: () => resolve(true),
              adError: () => resolve(false),
            });
          });
        } else if (this.provider === 'adsense_h5' && typeof global.adBreak === 'function') {
          rewarded = await new Promise((resolve) => {
            let granted = false;
            global.adBreak({
              type: 'reward',
              name: rewardLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
              beforeReward: (showAdFn) => showAdFn(),
              adViewed: () => { granted = true; },
              adDismissed: () => { granted = false; },
              adBreakDone: () => resolve(granted),
            });
          });
        } else if (this.provider === 'demo') {
          rewarded = await this._runDemoOverlay(
            'DEMO REWARDED AD',
            `Previewing reward: ${rewardLabel}`,
            2.6,
            true
          );
        }
      } catch (_) {
        rewarded = false;
      } finally {
        this.adInProgress = false;
        this.onResume();
      }

      return rewarded;
    }

    _runDemoOverlay(kicker, desc, seconds, cancellable) {
      return new Promise((resolve) => {
        const el = document.createElement('div');
        el.className = 'ad-demo-overlay';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.innerHTML = `
          <div class="ad-demo-card">
            <span class="modal-kicker mono">${kicker}</span>
            <p class="ad-demo-desc">${desc}</p>
            <div class="ad-demo-bar"><div class="ad-demo-fill"></div></div>
            <div class="ad-demo-meta mono">
              <span class="ad-demo-time">${seconds.toFixed(1)}s</span>
              ${cancellable ? '<button type="button" class="ad-demo-skip">SKIP (NO REWARD)</button>' : ''}
            </div>
          </div>
        `;
        document.body.appendChild(el);

        const fill = el.querySelector('.ad-demo-fill');
        const timeEl = el.querySelector('.ad-demo-time');
        const skipBtn = el.querySelector('.ad-demo-skip');

        const start = performance.now();
        let done = false;
        let raf = 0;

        const finish = (result) => {
          if (done) return;
          done = true;
          cancelAnimationFrame(raf);
          el.remove();
          resolve(result);
        };

        if (skipBtn) {
          skipBtn.addEventListener('click', () => finish(false));
        }

        const tick = (now) => {
          const elapsed = (now - start) / 1000;
          const pct = Math.min(1, elapsed / seconds);
          fill.style.width = `${pct * 100}%`;
          timeEl.textContent = `${Math.max(0, seconds - elapsed).toFixed(1)}s`;
          if (pct >= 1) finish(true);
          else raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      });
    }
  }

  global.SLAds = AdManager;
})(window);
