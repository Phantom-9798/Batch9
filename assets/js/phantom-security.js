(() => {
  'use strict';

  const THREAT_MESSAGE = 'Developer tools detected. Baap se hosiyari nhi bete';

  let securityTriggered = false;
  let networkBlocked = false;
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

  function showThreatNotification(reasonText) {
    const msg = reasonText || THREAT_MESSAGE;

    try {
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        new Notification('TEAM PHANTOM', {
          body: msg,
          silent: false
        });
      }
    } catch (err) {}

    try {
      const banner = document.createElement('div');
      banner.id = 'phantomSecurityAlertBanner';
      banner.textContent = msg;
      banner.style.cssText = [
        'position:fixed',
        'top:0',
        'left:0',
        'right:0',
        'z-index:2147483647',
        'background:#7f1d1d',
        'color:#ffffff',
        'font-family:monospace',
        'font-size:15px',
        'font-weight:900',
        'padding:14px 18px',
        'text-align:center',
        'border-bottom:2px solid #f87171',
        'box-shadow:0 8px 30px rgba(0,0,0,0.9)'
      ].join(';');
      if (document.body || document.documentElement) {
        (document.body || document.documentElement).appendChild(banner);
      }
    } catch (err) {}

    try {
      if (nativeAlert) {
        nativeAlert(msg);
      }
    } catch (err) {}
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

    clearConsoleSafe();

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

    clearConsoleSafe();
  }

  function redirectToLoginPage() {
    window.__phantomAllowNavigation = true;
    clearConsoleSafe();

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
    killAllMediaAndFramesNow();
    showThreatNotification(reasonText || THREAT_MESSAGE);
    lockDownNetworkAndStorage();
    redirectToLoginPage();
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
    if (window.__phantomAllowNavigation && url) {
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
      const key = (event.key || '').toUpperCase();
      const ctrlOrMeta = event.ctrlKey || event.metaKey;
      const isBlockedShortcut =
        event.key === 'F12' ||
        (ctrlOrMeta && event.shiftKey && ['I', 'J', 'C', 'K'].includes(key)) ||
        (ctrlOrMeta && ['U', 'S', 'P'].includes(key));

      if (isBlockedShortcut) {
        event.preventDefault();
        event.stopPropagation();
        if (typeof event.stopImmediatePropagation === 'function') event.stopImmediatePropagation();
        autoLogoutOnThreat(THREAT_MESSAGE);
        return false;
      }
    },
    true
  );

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
    const start = performance.now();
    debugger;
    const elapsed = performance.now() - start;
    if (elapsed > 45) {
      autoLogoutOnThreat(THREAT_MESSAGE);
    }
  }

  setInterval(() => {
    if (securityTriggered) return;

    if (detectDownloaderInjection()) {
      autoLogoutOnThreat(THREAT_MESSAGE);
      return;
    }

    runDebuggerTrap();
  }, 250);

  setInterval(() => {
    if (!securityTriggered) {
      clearConsoleSafe();
    }
  }, 1000);
})();
