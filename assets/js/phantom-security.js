(() => {
  'use strict';

  let securityTriggered = false;
  let networkBlocked = false;
  window.__phantomAllowNavigation = false;

  const nativeFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  const NativeXHR = typeof window.XMLHttpRequest === 'function' ? window.XMLHttpRequest : null;

  window.phantomNavigate = function (url) {
    window.__phantomAllowNavigation = true;
    window.location.href = url;
  };

  function clearConsoleSafe() {
    try {
      console.clear();
    } catch (err) {
      // Ignore console clear restrictions
    }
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

  function pauseAllMediaImmediately() {
    try {
      const videos = document.querySelectorAll('video, audio');
      videos.forEach((mediaEl) => {
        try {
          if (typeof mediaEl.pause === 'function') {
            mediaEl.pause();
          }
          mediaEl.muted = true;
          mediaEl.src = '';
          mediaEl.removeAttribute('src');
          if (typeof mediaEl.load === 'function') {
            mediaEl.load();
          }
        } catch (err) {}
      });
    } catch (err) {}

    try {
      const iframes = document.querySelectorAll('iframe');
      iframes.forEach((frameEl) => {
        try {
          if (frameEl.contentWindow && typeof frameEl.contentWindow.postMessage === 'function') {
            frameEl.contentWindow.postMessage(
              JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
              '*'
            );
            frameEl.contentWindow.postMessage(
              JSON.stringify({ event: 'command', func: 'stopVideo', args: [] }),
              '*'
            );
          }
          frameEl.src = 'about:blank';
          frameEl.removeAttribute('src');
        } catch (err) {}
      });
    } catch (err) {}
  }

  function blockNetworkAndClearView() {
    networkBlocked = true;

    try {
      window.fetch = function () {
        return Promise.reject(new Error('Network blocked by security protocol'));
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

    pauseAllMediaImmediately();

    try {
      if (typeof window.stop === 'function') {
        window.stop();
      }
    } catch (err) {}

    clearConsoleSafe();
    try {
      localStorage.removeItem('phantom_session_token');
      localStorage.removeItem('phantom_uid');
      localStorage.clear();
      sessionStorage.clear();
    } catch (err) {
      // Ignore storage access errors
    }
    try {
      if (document.body) {
        document.body.innerHTML = '';
      }
    } catch (err) {
      // Ignore DOM clear errors
    }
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

  function autoLogoutOnThreat() {
    if (securityTriggered) return;
    securityTriggered = true;
    pauseAllMediaImmediately();
    blockNetworkAndClearView();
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
        autoLogoutOnThreat();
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
    if (elapsed > 50) {
      autoLogoutOnThreat();
    }
  }

  setInterval(() => {
    if (securityTriggered) return;

    if (detectDownloaderInjection()) {
      autoLogoutOnThreat();
      return;
    }

    runDebuggerTrap();
  }, 350);

  setInterval(() => {
    if (!securityTriggered) {
      clearConsoleSafe();
    }
  }, 1200);
})();
