(() => {
  'use strict';

  const THREAT_MESSAGE = 'Developer tools detected. Baap se hosiyari nhi bete';

  let securityTriggered = false;
  let networkBlocked = false;
  let lastInnerWidth = 0;
  let lastInnerHeight = 0;
  let lastObservedScriptCount = 0;
  window.__phantomAllowNavigation = false;

  const NativeXHR = typeof window.XMLHttpRequest === 'function' ? window.XMLHttpRequest : null;
  const nativeAlert = typeof window.alert === 'function' ? window.alert.bind(window) : null;

  window.phantomNavigate = function (url) {
    window.__phantomAllowNavigation = true;
    window.location.href = url;
  };

  function clearConsoleSafe() {
    try {
      console.clear();
    } catch (err) {}
  }

  function isAuthEntryPage() {
    try {
      const path = String(window.location.pathname || '').toLowerCase();
      return (
        path.endsWith('/login.html') ||
        path.endsWith('/intro.html') ||
        path === 'login.html' ||
        path === 'intro.html'
      );
    } catch (err) {
      return false;
    }
  }

  function isAppleMobileDevice() {
    try {
      const ua = String(navigator.userAgent || '');
      const isIosUa = /iPhone|iPad|iPod/i.test(ua);
      const isMacTouch =
        navigator.platform === 'MacIntel' &&
        typeof navigator.maxTouchPoints === 'number' &&
        navigator.maxTouchPoints > 1;
      return isIosUa || isMacTouch;
    } catch (err) {
      return false;
    }
  }

  function isLikelyDesktopBrowser() {
    try {
      const ua = String(navigator.userAgent || '');
      const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
      const isCoarsePointer =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(hover: none) and (pointer: coarse)').matches;
      const hasTouchPoints = typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;
      return !isMobileUa && !isCoarsePointer && !hasTouchPoints;
    } catch (err) {
      return true;
    }
  }

  function hasDockedDevToolsSizeDelta() {
    if (!isLikelyDesktopBrowser()) return false;
    try {
      const outerW = window.outerWidth || 0;
      const outerH = window.outerHeight || 0;
      const innerW = window.innerWidth || 0;
      const innerH = window.innerHeight || 0;

      if (outerW <= 0 || outerH <= 0 || innerW <= 0 || innerH <= 0) {
        return false;
      }

      const widthDelta = outerW - innerW;
      const heightDelta = outerH - innerH;

      // Typical desktop browser chrome (address bar + bookmarks/tabs) is usually < 180px vertically
      // and near 0-30px horizontally; docked DevTools creates a larger gap.
      const dockedRightOrLeft = widthDelta > 210 && widthDelta < outerW * 0.75;
      const dockedBottomOrTop = heightDelta > 240 && heightDelta < outerH * 0.75;

      return dockedRightOrLeft || dockedBottomOrTop;
    } catch (err) {
      return false;
    }
  }

  function killAllMediaAndFramesNow() {
    try {
      const mediaEls = document.querySelectorAll('video, audio');
      mediaEls.forEach((el) => {
        try {
          if (typeof el.pause === 'function') el.pause();
          el.muted = true;
          el.currentTime = 0;
          el.src = '';
          el.removeAttribute('src');
          if (typeof el.load === 'function') el.load();
          el.remove();
        } catch (err) {}
      });
    } catch (err) {}

    try {
      const frames = document.querySelectorAll('iframe');
      frames.forEach((frame) => {
        try {
          if (frame.contentWindow && typeof frame.contentWindow.postMessage === 'function') {
            frame.contentWindow.postMessage(
              JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
              '*'
            );
            frame.contentWindow.postMessage(
              JSON.stringify({ event: 'command', func: 'stopVideo', args: [] }),
              '*'
            );
          }
          frame.src = 'about:blank';
          frame.removeAttribute('src');
          frame.remove();
        } catch (err) {}
      });
    } catch (err) {}

    try {
      const playerRoots = document.querySelectorAll(
        '#playerRoot, #ytPlayerFrame, #archiveVideo, #phantomConsoleScreen, #phantomInPagePlayerStage'
      );
      playerRoots.forEach((node) => {
        try {
          if (node.id === 'playerRoot' || node.id === 'ytPlayerFrame') {
            node.innerHTML = '';
          } else {
            node.remove();
          }
        } catch (err) {}
      });
    } catch (err) {}
  }

  function lockDownNetworkAndStorage() {
    networkBlocked = true;

    try {
      window.fetch = function () {
        return Promise.reject(new Error('Blocked by security protocol'));
      };
    } catch (err) {}

    if (NativeXHR) {
      try {
        window.XMLHttpRequest = function () {
          const xhr = new NativeXHR();
          const noop = function () {};
          xhr.open = noop;
          xhr.send = noop;
          try {
            xhr.abort();
          } catch (e) {}
          return xhr;
        };
      } catch (err) {}
    }

    try {
      if (navigator && typeof navigator.sendBeacon === 'function') {
        navigator.sendBeacon = function () {
          return false;
        };
      }
    } catch (err) {}

    try {
      if (typeof window.EventSource === 'function') {
        window.EventSource = function () {
          throw new Error('Blocked by security protocol');
        };
      }
    } catch (err) {}

    killAllMediaAndFramesNow();

    try {
      if (typeof window.stop === 'function') {
        window.stop();
      }
    } catch (err) {}

    try {
      localStorage.removeItem('phantom_session_token');
      localStorage.removeItem('phantom_uid');
      localStorage.removeItem('phantom_user_email');
      localStorage.clear();
      sessionStorage.clear();
    } catch (err) {}

    try {
      if (document.body) {
        document.body.innerHTML = '';
        document.body.style.background = '#000000';
      }
    } catch (err) {}
  }

  function redirectToLoginPage() {
    window.__phantomAllowNavigation = true;

    if (isAuthEntryPage()) {
      try {
        window.location.reload();
      } catch (err) {}
      return;
    }

    try {
      window.location.replace('login.html');
    } catch (err) {
      try {
        window.location.href = 'login.html';
      } catch (err2) {
        window.location.reload();
      }
    }
  }

  function autoLogoutOnThreat(reasonText) {
    if (securityTriggered) return;
    securityTriggered = true;

    const msg = reasonText || THREAT_MESSAGE;

    killAllMediaAndFramesNow();
    lockDownNetworkAndStorage();

    try {
      if (nativeAlert) {
        nativeAlert(msg);
      }
    } catch (err) {}

    redirectToLoginPage();
  }

  function runConsoleGetterProbe() {
    if (securityTriggered) return;
    try {
      const probe = {};
      Object.defineProperty(probe, 'id', {
        get() {
          autoLogoutOnThreat(THREAT_MESSAGE);
          return '';
        }
      });
      console.debug(probe);
    } catch (err) {}
  }

  function isDevToolsOrBlockedShortcut(event) {
    if (!event) return false;
    const key = String(event.key || '').toUpperCase();
    const code = String(event.code || '').toUpperCase();

    if (event.key === 'F12' || code === 'F12') {
      return true;
    }

    const ctrl = !!event.ctrlKey;
    const meta = !!event.metaKey;
    const alt = !!event.altKey;
    const shift = !!event.shiftKey;

    // Windows / Linux: Ctrl+Shift+I / J / C / K
    if (ctrl && shift && !alt && ['I', 'J', 'C', 'K'].includes(key)) {
      return true;
    }

    // Windows / Linux: Ctrl+U / S / P
    if (ctrl && !shift && !alt && ['U', 'S', 'P'].includes(key)) {
      return true;
    }

    // macOS (Chrome, Edge, Brave, Firefox, Safari): Cmd+Option+I / J / C / U / B
    if (meta && alt && !ctrl && ['I', 'J', 'C', 'U', 'B'].includes(key)) {
      return true;
    }

    // macOS: Cmd+Shift+I / J / C
    if (meta && shift && !ctrl && !alt && ['I', 'J', 'C'].includes(key)) {
      return true;
    }

    // macOS: Cmd+S / P
    if (meta && !ctrl && !alt && !shift && ['S', 'P'].includes(key)) {
      return true;
    }

    return false;
  }

  function isAllowedCommunityUrl(rawUrl) {
    if (!rawUrl) return false;
    try {
      const parsed = new URL(String(rawUrl).trim(), window.location.href);
      const host = parsed.hostname.toLowerCase();
      return (
        host === 'whatsapp.com' ||
        host.endsWith('.whatsapp.com') ||
        host === 'wa.me' ||
        host === 't.me' ||
        host.endsWith('.t.me') ||
        host === 'telegram.me' ||
        host.endsWith('.telegram.me') ||
        host === 'telegram.dog'
      );
    } catch (e) {
      return false;
    }
  }

  const nativeOpen = window.open.bind(window);
  window.__phantomOpenExternalTab = function (url) {
    if (networkBlocked || securityTriggered) return null;
    window.__phantomAllowNavigation = true;
    try {
      const win = nativeOpen(url, '_blank', 'noopener,noreferrer');
      if (win) return win;
    } catch (e) {}
    try {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.dataset.phantomAllowedExternal = '1';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return true;
    } catch (e) {
      window.location.href = url;
      return true;
    }
  };

  window.open = function (url) {
    if (networkBlocked || securityTriggered) return null;
    if ((window.__phantomAllowNavigation || isAllowedCommunityUrl(url)) && url) {
      return window.__phantomOpenExternalTab(url);
    }
    return null;
  };

  document.addEventListener(
    'click',
    function (e) {
      const linkEl = e.target && e.target.closest ? e.target.closest("a[href], [target='_blank']") : null;
      if (!linkEl) return;
      if (linkEl.dataset && linkEl.dataset.phantomAllowedExternal === '1') return;
      if (linkEl.closest && linkEl.closest('#paidAuthModal')) return;
      const hrefVal = linkEl.getAttribute('href') || linkEl.href || '';
      if (isAllowedCommunityUrl(hrefVal)) {
        window.__phantomAllowNavigation = true;
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      return false;
    },
    true
  );

  document.addEventListener(
    'auxclick',
    function (e) {
      const linkEl = e.target && e.target.closest ? e.target.closest("a[href], [target='_blank']") : null;
      if (linkEl) {
        const hrefVal = linkEl.getAttribute('href') || linkEl.href || '';
        if (isAllowedCommunityUrl(hrefVal)) {
          window.__phantomAllowNavigation = true;
          return;
        }
      }
      if (linkEl || e.button === 1) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
        return false;
      }
    },
    true
  );

  document.addEventListener('contextmenu', (event) => event.preventDefault());

  document.addEventListener(
    'keydown',
    (event) => {
      if (isDevToolsOrBlockedShortcut(event)) {
        event.preventDefault();
        event.stopPropagation();
        if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
        autoLogoutOnThreat(THREAT_MESSAGE);
        return false;
      }
    },
    true
  );

  lastInnerWidth = window.innerWidth || 0;
  lastInnerHeight = window.innerHeight || 0;
  try {
    lastObservedScriptCount = document.querySelectorAll('script').length;
  } catch (err) {}

  // Strict iOS/iPadOS guard against unauthorized script/DOM inspection or tampering
  if (isAppleMobileDevice()) {
    try {
      const iosObserver = new MutationObserver((mutations) => {
        if (securityTriggered || window.__phantomAllowNavigation) return;
        const curScripts = document.querySelectorAll('script').length;
        if (curScripts > lastObservedScriptCount) {
          autoLogoutOnThreat(THREAT_MESSAGE);
          return;
        }
        lastObservedScriptCount = curScripts;

        for (let i = 0; i < mutations.length; i++) {
          const m = mutations[i];
          if (m.type === 'childList') {
            for (let j = 0; j < m.addedNodes.length; j++) {
              const node = m.addedNodes[j];
              if (
                node &&
                node.nodeType === 1 &&
                (node.tagName === 'SCRIPT' ||
                  node.hasAttribute('data-eruda') ||
                  node.hasAttribute('data-vconsole') ||
                  /eruda|vconsole|inspector|devtools/i.test(String(node.id || '') + ' ' + String(node.className || '')))
              ) {
                autoLogoutOnThreat(THREAT_MESSAGE);
                return;
              }
            }
          }
        }
      });
      iosObserver.observe(document.documentElement, { childList: true, subtree: true });
    } catch (err) {}
  }

  window.addEventListener('resize', () => {
    if (securityTriggered) return;
    const curW = window.innerWidth || 0;
    const curH = window.innerHeight || 0;
    const sharpDesktopShrink =
      isLikelyDesktopBrowser() &&
      ((lastInnerWidth > 0 && lastInnerWidth - curW > 200) ||
        (lastInnerHeight > 0 && lastInnerHeight - curH > 230));
    lastInnerWidth = curW;
    lastInnerHeight = curH;

    if (hasDockedDevToolsSizeDelta() || sharpDesktopShrink) {
      autoLogoutOnThreat(THREAT_MESSAGE);
    }
  });

  function detectDownloaderInjection() {
    try {
      return Boolean(
        document.querySelector(
          '[id*="idm" i], [class*="idm" i], [data-idm], [id*="1dm" i], [class*="1dm" i], [id*="downloadhelper" i], [class*="video-downloader" i]'
        )
      );
    } catch (e) {
      return false;
    }
  }

  function runDebuggerTrap() {
    if (securityTriggered) return;
    if (isAppleMobileDevice() && document.hidden) return;
    const thresholdMs = isAppleMobileDevice() ? 120 : 35;
    const start = performance.now();
    debugger;
    const elapsed = performance.now() - start;
    if (elapsed > thresholdMs) {
      autoLogoutOnThreat(THREAT_MESSAGE);
    }
  }

  setInterval(() => {
    if (securityTriggered) return;

    if (detectDownloaderInjection()) {
      autoLogoutOnThreat(THREAT_MESSAGE);
      return;
    }

    if (hasDockedDevToolsSizeDelta()) {
      autoLogoutOnThreat(THREAT_MESSAGE);
      return;
    }

    if (!isAppleMobileDevice()) {
      runConsoleGetterProbe();
    }
    runDebuggerTrap();
  }, 200);

  setInterval(() => {
    if (!securityTriggered && !isAppleMobileDevice()) {
      clearConsoleSafe();
    }
  }, 1000);
})();
