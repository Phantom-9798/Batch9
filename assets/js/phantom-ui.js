/* TEAM PHANTOM visual-only effects. No auth, routing, database or player logic. */
(() => {
  'use strict';
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function isPlayerPageWithoutStars() {
    try {
      const path = String(window.location.pathname || '').toLowerCase();
      const href = String(window.location.href || '').toLowerCase();
      const fileName = path.split('/').pop() || '';
      return (
        fileName === 'player.html' ||
        fileName === 'downloaded-player.html' ||
        fileName === 'downloaded_player.html' ||
        fileName === 'downloadedplayer.html' ||
        path.includes('/player.html') ||
        path.includes('/downloadedplayer') ||
        path.includes('/downloaded_player') ||
        href.includes('downloaded-player') ||
        href.includes('downloaded_player')
      );
    } catch (e) {
      return false;
    }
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
  function mountGoldStars() {
    if (isPlayerPageWithoutStars()) {
      document.getElementById('tpStarfield')?.remove();
      return;
    }
    if (reduced || document.getElementById('tpStarfield')) return;
    const canvas = document.createElement('canvas');
    canvas.id = 'tpStarfield'; canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    let w=0,h=0,dpr=1,stars=[];
    const rand=(a,b)=>a+Math.random()*(b-a);
    function resize(){
      w=innerWidth; h=innerHeight; dpr=Math.min(devicePixelRatio||1,1.5);
      canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
      canvas.style.width=w+'px'; canvas.style.height=h+'px';
      ctx.setTransform(dpr,0,0,dpr,0,0);
      const n=Math.max(22,Math.min(48,Math.round(w/28)));
      stars=Array.from({length:n},()=>({x:rand(0,w),y:rand(0,h),r:rand(2.1,3.5),v:rand(.28,.78),a:rand(.42,.9),phase:rand(0,6.28),tw:rand(.012,.03)}));
    }
    function drawStar(s){
      const pulse=.72+.28*Math.sin(s.phase); ctx.save(); ctx.translate(s.x,s.y);
      ctx.globalAlpha=s.a*pulse; ctx.shadowColor='#ffd36b'; ctx.shadowBlur=13;
      ctx.fillStyle='#ffe5a0'; ctx.beginPath();
      ctx.moveTo(0,-s.r*2.6);ctx.quadraticCurveTo(s.r*.25,-s.r*.25,s.r*2.6,0);
      ctx.quadraticCurveTo(s.r*.25,s.r*.25,0,s.r*2.6);
      ctx.quadraticCurveTo(-s.r*.25,s.r*.25,-s.r*2.6,0);
      ctx.quadraticCurveTo(-s.r*.25,-s.r*.25,0,-s.r*2.6);ctx.fill();
      ctx.globalAlpha*=.55;ctx.fillStyle='#fff8dc';ctx.beginPath();ctx.arc(0,0,s.r*.52,0,Math.PI*2);ctx.fill();ctx.restore();
    }
    function frame(){ctx.clearRect(0,0,w,h);for(const s of stars){s.y-=s.v;s.phase+=s.tw;if(s.y < -12){s.y=h+rand(10,60);s.x=rand(0,w)}drawStar(s)}requestAnimationFrame(frame)}
    resize(); addEventListener('resize',resize,{passive:true}); requestAnimationFrame(frame);
  }
  function activate(target){
    const el=target?.closest?.('button,a,[role="button"],.subject-square-tile,.lecture-rect-row,.armor-card,[data-clickable="true"]');
    if(!el || el.closest('#tpStarfield')) return;
    el.classList.remove('tp-click-glow'); void el.offsetWidth; el.classList.add('tp-click-glow');
    clearTimeout(el._tpGlowTimer); el._tpGlowTimer=setTimeout(()=>el.classList.remove('tp-click-glow'),1250);
  }
  document.addEventListener('DOMContentLoaded',()=>{
    document.body.classList.add('tp-page-ready'); mountGoldStars(); loadPhantomUIConfig();
    document.addEventListener('pointerdown',e=>activate(e.target),{capture:true,passive:true});
    document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target?.matches?.('button,a,[role="button"]'))activate(e.target)},{capture:true});
    document.addEventListener('keydown',e=>{if(e.key==='Tab')document.body.classList.add('tp-keyboard-nav')},{passive:true});
  },{once:true});
})();
