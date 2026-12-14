/* TEAM PHANTOM visual-only effects. No auth, routing, database or player logic. */
(() => {
  'use strict';

  function mountUpwardGoldenStars() {
    if (!document.body || document.getElementById('tpGoldenStarsLayer')) return;

    const layer = document.createElement('div');
    layer.id = 'tpGoldenStarsLayer';
    layer.className = 'tp-golden-stars-layer';
    layer.setAttribute('aria-hidden', 'true');

    const isSmallScreen = window.innerWidth < 640;
    const starCount = isSmallScreen ? 10 : 16;
    const frag = document.createDocumentFragment();

    for (let i = 0; i < starCount; i++) {
      const star = document.createElement('span');
      star.className = 'tp-golden-star';
      const size = 2.5 + (i % 3) * 1.3; // 2.5px, 3.8px, 5.1px
      const leftPct = ((i * 6.3) + (i % 4) * 2.1) % 97;
      const duration = 11 + (i % 5) * 2.6; // 11s to 21.4s smooth upward motion
      const delay = -((i * 1.85) % duration);
      const drift = (i % 2 === 0 ? 1 : -1) * (6 + (i % 4) * 4) + 'px';

      star.style.width = size + 'px';
      star.style.height = size + 'px';
      star.style.left = leftPct + '%';
      star.style.animationDuration = duration + 's';
      star.style.animationDelay = delay + 's';
      star.style.setProperty('--tp-drift', drift);
      frag.appendChild(star);
    }

    layer.appendChild(frag);
    document.body.prepend(layer);
  }

  async function loadPhantomUIConfig() {
    try {
      const response = await fetch('data/phantom-ui-config.json', { cache: 'no-cache' });
      if (!response.ok) return;
      const config = await response.json();
      const root = document.documentElement;
      root.dataset.tpUiMode = config?.app?.mode || 'defence-command';
      root.dataset.tpGlow = config?.theme?.interactionGlow || 'red';
      root.dataset.tpPlayerLayout = config?.lecturePlayer?.layout || 'inline-above-lecture-list';
    } catch (error) {
      // The visual layer remains fully usable if the optional config is unavailable.
    }
  }

  function activate(target) {
    const el = target?.closest?.('button,a,[role="button"],.subject-square-tile,.lecture-rect-row,.armor-card,[data-clickable="true"]');
    if (!el) return;
    el.classList.remove('tp-click-glow');
    void el.offsetWidth;
    el.classList.add('tp-click-glow');
    clearTimeout(el._tpGlowTimer);
    el._tpGlowTimer = setTimeout(() => el.classList.remove('tp-click-glow'), 1250);
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add('tp-page-ready');
    mountUpwardGoldenStars();
    loadPhantomUIConfig();
    document.addEventListener('pointerdown', e => activate(e.target), { capture: true, passive: true });
    document.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target?.matches?.('button,a,[role="button"]')) {
        activate(e.target);
      }
    }, { capture: true });
    document.addEventListener('keydown', e => {
      if (e.key === 'Tab') document.body.classList.add('tp-keyboard-nav');
    }, { passive: true });
  }, { once: true });
})();
