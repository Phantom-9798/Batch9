/* TEAM PHANTOM visual-only effects. No auth, routing, database or player logic. */
(() => {
  'use strict';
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
  function activate(target){
    const el=target?.closest?.('button,a,[role="button"],.subject-square-tile,.lecture-rect-row,.armor-card,[data-clickable="true"]');
    if(!el) return;
    if(el.tagName==='A'&&/^https?:\/\//i.test(el.getAttribute('href')||'')) return;
    el.classList.remove('tp-click-glow'); void el.offsetWidth; el.classList.add('tp-click-glow');
    clearTimeout(el._tpGlowTimer); el._tpGlowTimer=setTimeout(()=>el.classList.remove('tp-click-glow'),1250);
  }
  document.addEventListener('DOMContentLoaded',()=>{
    document.body.classList.add('tp-page-ready'); loadPhantomUIConfig();
    document.addEventListener('pointerdown',e=>activate(e.target),{capture:true,passive:true});
    document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target?.matches?.('button,a,[role="button"]'))activate(e.target)},{capture:true});
    document.addEventListener('keydown',e=>{if(e.key==='Tab')document.body.classList.add('tp-keyboard-nav')},{passive:true});
  },{once:true});
})();
