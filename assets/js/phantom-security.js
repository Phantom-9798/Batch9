
(() => {
  'use strict';

  let securityTriggered = false;
  window.__phantomAllowNavigation = false;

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

  function wipeSensitiveViewAndStorage() {
    clearConsoleSafe();

    try {
      localStorage.removeItem('phantom_session_token');
      localStorage.removeItem('phantom_uid');
    } catch (err) {}

    try {
      sessionStorage.clear();
    } catch (err) {}

    try {
      if (document.body) {
        document.body.innerHTML = '';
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

  function autoLogoutOnThreat(reason) {
    if (securityTriggered) return;

    securityTriggered = true;
    wipeSensitiveViewAndStorage();
    redirectToLoginPage();
  }

  const nativeOpen = window.open.bind(window);

  window.__phantomOpenExternalTab = function (url) {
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
    if (window.__phantomAllowNavigation && url) {
      return window.__phantomOpenExternalTab(url);
    }
    return null;
  };

  document.addEventListener(
    'click',
    function (e) {
      const linkEl = e.target && e.target.closest
        ? e.target.closest("a[href], [target='_blank']")
        : null;

      if (!linkEl) return;

      if (
        (linkEl.dataset &&
          linkEl.dataset.phantomAllowedExternal === '1') ||
        (linkEl.closest && linkEl.closest('#paidAuthModal'))
      ) {
        return;
      }

      e.preventDefault();
      e.stopPropagation();

      if (typeof e.stopImmediatePropagation === 'function') {
        e.stopImmediatePropagation();
      }

      return false;
    },
    true
  );

  document.addEventListener(
    'auxclick',
    function (e) {
      const linkEl = e.target && e.target.closest
        ? e.target.closest("a[href], [target='_blank']")
        : null;

      if (linkEl || e.button === 1) {
        e.preventDefault();
        e.stopPropagation();

        if (typeof e.stopImmediatePropagation === 'function') {
          e.stopImmediatePropagation();
        }

        return false;
      }
    },
    true
  );

  document.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });

  document.addEventListener('keydown', (event) => {
    const key = (event.key || '').toUpperCase();

    const isBlockedShortcut =
      event.key === 'F12' ||
      (event.ctrlKey &&
        event.shiftKey &&
        ['I', 'J', 'C'].includes(key)) ||
      (event.ctrlKey && ['U', 'S', 'P'].includes(key));

    if (isBlockedShortcut) {
      event.preventDefault();
      event.stopPropagation();
      autoLogoutOnThreat('DEVTOOLS SHORTCUT DETECTED');
      return false;
    }
  });

  // 1DM / Downloader DOM indicator check retained.
  // This is only a heuristic, not reliable proof of a downloader.
  setInterval(() => {
    if (securityTriggered) return;

    try {
      const idmInjected = document.querySelector(
        '[id*="idm" i], [class*="idm" i], [data-idm]'
      );

      if (idmInjected) {
        autoLogoutOnThreat('1DM / DOWNLOADER DETECTED');
      }
    } catch (err) {}
  }, 1500);

  // Removed debugger timing detection:
  // It caused false DevTools lockouts on mobile Desktop Mode.

  setInterval(() => {
    if (!securityTriggered) {
      clearConsoleSafe();
    }
  }, 2000);

})();
