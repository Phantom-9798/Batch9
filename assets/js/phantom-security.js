(() => {
  'use strict';

  const THREAT_MESSAGE = 'Developer tools detected. Baap se hosiyari nhi bete';
  const FIREBASE_PROJECT_ID = 'team-phantom-enrollment';
  const FLAG_COOLDOWN_MS = 10 * 60 * 1000;
  const DEVICE_ID_KEY = 'tp_device_id_v1';
  const LAST_FLAG_KEY = 'tp_last_flag_ts_v1';

  let securityTriggered = false;
  let networkBlocked = false;
  let lastInnerWidth = 0;
  let lastInnerHeight = 0;
  window.__phantomAllowNavigation = false;

  const NativeXHR = typeof window.XMLHttpRequest === 'function' ? window.XMLHttpRequest : null;
  const nativeFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  const nativeBeacon =
    typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
      ? navigator.sendBeacon.bind(navigator)
      : null;
  const nativeAlert = typeof window.alert === 'function' ? window.alert.bind(window) : null;

  function isOuterLinkLockedPage() {
    try {
      const path = String(window.location.pathname || '').toLowerCase().replace(/\/+$/, '');
      return (
        path.endsWith('/batch-mode.html') ||
        path.endsWith('/subjects.html') ||
        path.endsWith('/subject-mode.html') ||
        path.endsWith('/lectures.html') ||
        path.endsWith('/player.html') ||
        path === 'batch-mode.html' ||
        path === 'subjects.html' ||
        path === 'subject-mode.html' ||
        path === 'lectures.html' ||
        path === 'player.html'
      );
    } catch (err) {
      return false;
    }
  }

  const OUTER_LINK_LOCK_ACTIVE = isOuterLinkLockedPage();

  function isSameOriginUrl(rawUrl) {
    if (!rawUrl) return false;
    try {
      const parsed = new URL(String(rawUrl).trim(), window.location.href);
      return parsed.origin === window.location.origin;
    } catch (e) {
      return false;
    }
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

  function isNavigationAllowedOnCurrentPage(rawUrl) {
    if (!OUTER_LINK_LOCK_ACTIVE) return true;
    if (!rawUrl || String(rawUrl).trim() === '' || String(rawUrl).trim().startsWith('#')) return true;
    if (isSameOriginUrl(rawUrl) || isAllowedCommunityUrl(rawUrl)) return true;
    return false;
  }

  window.phantomNavigate = function (url) {
    window.__phantomAllowNavigation = true;
    window.location.href = url;
  };

  function clearConsoleSafe() {
    try {
      console.clear();
    } catch (err) {}
  }

  function getOrCreateDeviceId() {
    try {
      let id = localStorage.getItem(DEVICE_ID_KEY);
      if (!id) {
        const raw = [
          navigator.platform || '',
          screen.width || 0,
          screen.height || 0,
          navigator.language || '',
          Math.random().toString(36).slice(2, 10)
        ].join('|');
        id = 'dev_' + btoa(unescape(encodeURIComponent(raw))).replace(/[^a-zA-Z0-9]/g, '').slice(0, 18);
        localStorage.setItem(DEVICE_ID_KEY, id);
      }
      return id;
    } catch (err) {
      return 'dev_unknown';
    }
  }

  function readSessionIdentity() {
    let uid = '';
    let email = '';
    try {
      uid = String(localStorage.getItem('phantom_uid') || '').trim();
      email = String(localStorage.getItem('phantom_user_email') || '').trim();
    } catch (err) {}

    try {
      const authUser = window.__phantomAuth && window.__phantomAuth.currentUser;
      if (authUser) {
        uid = uid || String(authUser.uid || '').trim();
        email = email || String(authUser.email || '').trim();
      }
    } catch (err) {}

    if (!uid) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || '';
          if (k.startsWith('firebase:authUser:')) {
            const parsed = JSON.parse(localStorage.getItem(k) || 'null');
            if (parsed && parsed.uid) {
              uid = String(parsed.uid).trim();
              email = email || String(parsed.email || '').trim();
              break;
            }
          }
        }
      } catch (err) {}
    }

    return { uid, email };
  }

  function canReportNow(reason) {
    try {
      const map = JSON.parse(localStorage.getItem(LAST_FLAG_KEY) || '{}');
      const prev = Number(map[reason] || 0);
      const now = Date.now();
      if (now - prev < FLAG_COOLDOWN_MS) return false;
      map[reason] = now;
      localStorage.setItem(LAST_FLAG_KEY, JSON.stringify(map));
      return true;
    } catch (err) {
      return true;
    }
  }

  function dispatchFlagReportToFirebase(reasonText) {
    try {
      const identity = readSessionIdentity();
      if (!identity.uid) return;
      const reason = String(reasonText || 'suspicious_activity').slice(0, 120);
      if (!canReportNow(reason)) return;

      const deviceId = getOrCreateDeviceId();
      const nowIso = new Date().toISOString();

      // 1. Add report into security_flags collection via Firestore REST API
      const flagUrl = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/security_flags`;
      const flagBody = JSON.stringify({
        fields: {
          uid: { stringValue: identity.uid },
          email: { stringValue: identity.email || 'N/A' },
          deviceId: { stringValue: deviceId },
          reason: { stringValue: reason },
          status: { stringValue: 'pending_review' },
          page: { stringValue: String(window.location.pathname || '') },
          createdAtIso: { stringValue: nowIso }
        }
      });

      // 2. Patch flag metadata on cadets/{uid} (NO auto-block: isBlocked stays untouched)
      const cadetUrl =
        `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/cadets/${encodeURIComponent(identity.uid)}` +
        `?updateMask.fieldPaths=email&updateMask.fieldPaths=deviceId&updateMask.fieldPaths=accountStatus&updateMask.fieldPaths=verificationStatus&updateMask.fieldPaths=suspiciousReason&updateMask.fieldPaths=flaggedAtIso`;

      const cadetBody = JSON.stringify({
        fields: {
          email: { stringValue: identity.email || 'N/A' },
          deviceId: { stringValue: deviceId },
          accountStatus: { stringValue: 'flagged' },
          verificationStatus: { stringValue: 'flagged' },
          suspiciousReason: { stringValue: reason },
          flaggedAtIso: { stringValue: nowIso }
        }
      });

      if (nativeFetch) {
        nativeFetch(flagUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: flagBody,
          keepalive: true
        }).catch(() => {});

        nativeFetch(cadetUrl, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: cadetBody,
          keepalive: true
        }).catch(() => {});
      } else if (nativeBeacon) {
        nativeBeacon(flagUrl, new Blob([flagBody], { type: 'application/json' }));
      }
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

    // Report flag BEFORE clearing localStorage or locking network
    dispatchFlagReportToFirebase(msg);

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

    if (ctrl && shift && !alt && ['I', 'J', 'C', 'K'].includes(key)) {
      return true;
    }
    if (ctrl && !shift && !alt && ['U', 'S', 'P'].includes(key)) {
      return true;
    }
    if (meta && alt && !ctrl && ['I', 'J', 'C', 'U', 'B'].includes(key)) {
      return true;
    }
    if (meta && shift && !ctrl && !alt && ['I', 'J', 'C'].includes(key)) {
      return true;
    }
    if (meta && !ctrl && !alt && !shift && ['S', 'P'].includes(key)) {
      return true;
    }

    return false;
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
    if (OUTER_LINK_LOCK_ACTIVE) {
      if ((window.__phantomAllowNavigation || isAllowedCommunityUrl(url)) && url) {
        return window.__phantomOpenExternalTab(url);
      }
      return null;
    }
    if ((window.__phantomAllowNavigation || isAllowedCommunityUrl(url)) && url) {
      return window.__phantomOpenExternalTab(url);
    }
    return null;
  };

  if (OUTER_LINK_LOCK_ACTIVE) {
    try {
      const origAssign = window.location.assign.bind(window.location);
      const origReplace = window.location.replace.bind(window.location);

      window.location.assign = function (url) {
        if (window.__phantomAllowNavigation || isNavigationAllowedOnCurrentPage(url)) {
          return origAssign(url);
        }
        return undefined;
      };

      window.location.replace = function (url) {
        if (window.__phantomAllowNavigation || isNavigationAllowedOnCurrentPage(url)) {
          return origReplace(url);
        }
        return undefined;
      };
    } catch (err) {}
  }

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
      if (OUTER_LINK_LOCK_ACTIVE && !isSameOriginUrl(hrefVal)) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
        return false;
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

  if (isAppleMobileDevice()) {
    try {
      const iosObserver = new MutationObserver((mutations) => {
        if (securityTriggered || window.__phantomAllowNavigation) return;
        for (let i = 0; i < mutations.length; i++) {
          const m = mutations[i];
          if (m.type === 'childList') {
            for (let j = 0; j < m.addedNodes.length; j++) {
              const node = m.addedNodes[j];
              if (node && node.nodeType === 1) {
                const tag = String(node.tagName || '').toUpperCase();
                const idAndClass = String(node.id || '') + ' ' + String(node.className || '');
                const srcVal = String(node.getAttribute && node.getAttribute('src') ? node.getAttribute('src') : '');
                if (
                  node.hasAttribute('data-eruda') ||
                  node.hasAttribute('data-vconsole') ||
                  /eruda|vconsole|__chobitsu__|inspector/i.test(idAndClass + ' ' + srcVal) ||
                  (tag === 'SCRIPT' && /eruda|vconsole|inspector/i.test(idAndClass + ' ' + srcVal))
                ) {
                  autoLogoutOnThreat(THREAT_MESSAGE);
                  return;
                }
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
    if (isAppleMobileDevice()) return;
    const start = performance.now();
    debugger;
    const elapsed = performance.now() - start;
    if (elapsed > 35) {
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
