/* TEAM PHANTOM visual-only effects.
   No auth, routing, database or player logic.
*/
(() => {
  'use strict';

  async function loadPhantomUIConfig() {
    try {
      const response = await fetch(
        'data/phantom-ui-config.json',
        { cache: 'no-cache' }
      );

      if (!response.ok) return;

      const config = await response.json();
      const root = document.documentElement;

      root.dataset.tpUiMode =
        config?.app?.mode || 'defence-command';

      root.dataset.tpGlow =
        config?.theme?.interactionGlow || 'red';

      root.dataset.tpPlayerLayout =
        config?.lecturePlayer?.layout ||
        'inline-above-lecture-list';

    } catch (error) {
      // Optional configuration.
    }
  }

  /* EXISTING CLICK GLOW EFFECT */

  function activate(target) {
    const el = target?.closest?.(
      'button,a,[role="button"],.subject-square-tile,' +
      '.lecture-rect-row,.armor-card,[data-clickable="true"]'
    );

    if (!el) return;

    el.classList.remove('tp-click-glow');
    void el.offsetWidth;
    el.classList.add('tp-click-glow');

    clearTimeout(el._tpGlowTimer);

    el._tpGlowTimer = setTimeout(
      () => el.classList.remove('tp-click-glow'),
      1250
    );
  }

  /* GOLDEN RISING STARS */

  function initializeGoldenStars() {

    if (document.getElementById('tp-golden-stars')) return;

    const style = document.createElement('style');

    style.id = 'tp-golden-stars-style';

    style.textContent = `
      #tp-golden-stars {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100%;
        overflow: hidden;
        pointer-events: none;
        z-index: 0;
        contain: strict;
      }

      #tp-golden-stars .tp-golden-star {
        position: absolute;
        bottom: -35px;
        display: block;
        color: #FFD700;
        line-height: 1;
        pointer-events: none;
        opacity: 0;

        text-shadow:
          0 0 5px #FFD700,
          0 0 12px #FFB700;

        will-change: transform, opacity;

        animation:
          tpStarRise linear forwards;
      }

      @keyframes tpStarRise {
        0% {
          transform: translate3d(0, 0, 0) rotate(0deg) scale(.55);
          opacity: 0;
        }

        15% {
          opacity: .9;
        }

        50% {
          opacity: 1;
          transform: translate3d(12px, -55vh, 0)
                     rotate(180deg) scale(1.1);
        }

        85% {
          opacity: .8;
        }

        100% {
          transform: translate3d(-10px, -110vh, 0)
                     rotate(360deg) scale(.55);
          opacity: 0;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        #tp-golden-stars {
          display: none;
        }
      }
    `;

    document.head.appendChild(style);

    const container = document.createElement('div');

    container.id = 'tp-golden-stars';
    container.setAttribute('aria-hidden', 'true');

    document.body.prepend(container);

    const maxStars = window.innerWidth < 640 ? 18 : 28;

    function createStar() {
      if (document.hidden) return;
      if (container.childElementCount >= maxStars) return;

      const star = document.createElement('span');

      star.className = 'tp-golden-star';
      star.textContent = '✦';

      const duration = 9.5 + Math.random() * 8.5;

      star.style.left = (Math.random() * 94) + '%';

      star.style.fontSize =
        (9 + Math.random() * 14) + 'px';

      star.style.animationDuration = duration + 's';

      container.appendChild(star);

      star.addEventListener('animationend', () => {
        star.remove();
      }, { once: true });
    }

    // Initial stars
    const initialCount = window.innerWidth < 640 ? 10 : 16;
    for (let i = 0; i < initialCount; i++) {
      setTimeout(createStar, i * 180);
    }

    // Continuous stars (paused automatically when tab is hidden)
    setInterval(createStar, 650);
  }

  /* INITIALIZATION */

  document.addEventListener('DOMContentLoaded', () => {

    document.body.classList.add('tp-page-ready');

    loadPhantomUIConfig();

    initializeGoldenStars();

    document.addEventListener(
      'pointerdown',
      e => activate(e.target),
      { capture: true, passive: true }
    );

    document.addEventListener('keydown', e => {
      if (
        (e.key === 'Enter' || e.key === ' ') &&
        e.target?.matches('button,a,[role="button"]')
      ) {
        activate(e.target);
      }
    }, { capture: true });

    document.addEventListener('keydown', e => {
      if (e.key === 'Tab') {
        document.body.classList.add('tp-keyboard-nav');
      }
    }, { passive: true });

  }, { once: true });

})();
