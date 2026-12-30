/* NEON ECHO — démarrage : mise à l'échelle de l'écran, audio, boucle principale */
(function () {
  'use strict';
  const NE = window.NE;
  const stage = document.getElementById('stage');
  const gameCv = document.getElementById('game');
  const uiCv = document.getElementById('ui');
  const crt = document.getElementById('crt');

  NE.applyCrt = function () { if (crt) crt.classList.toggle('on', !!NE.Settings.crt); };

  // l'écran de jeu garde toujours le format 16:9 ; « pixels entiers » force un facteur d'échelle entier
  NE.applyLayout = function () {
    const vw = window.innerWidth, vh = window.innerHeight;
    let w = Math.min(vw, (vh * 16) / 9), h = (w * 9) / 16;
    if (NE.Settings.intScale) {
      const k = Math.floor(Math.min(vw / NE.VW, vh / NE.VH));
      if (k >= 1) { w = NE.VW * k; h = NE.VH * k; }
    }
    stage.style.width = Math.floor(w) + 'px';
    stage.style.height = Math.floor(h) + 'px';
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    NE.UI.layout(Math.floor(w) * dpr, Math.floor(h) * dpr);
  };

  function wakeAudio() {
    try { NE.Audio.init(); NE.Audio.resume(); } catch (e) { NE.reportError(e); }
  }

  function boot() {
    try {
      NE.buildTiles();
      NE.UI.init(uiCv);
      NE.applyLayout();
      NE.applyCrt();
      NE.initTouch();
      window.addEventListener('resize', NE.applyLayout);
      window.addEventListener('orientationchange', () => setTimeout(NE.applyLayout, 120));
      ['keydown', 'pointerdown', 'touchstart'].forEach((ev) => window.addEventListener(ev, wakeAudio, { passive: true }));
      NE.Game.start(gameCv);
      NE.Game.toTitle();
      const boot = document.getElementById('boot');
      if (boot) boot.remove();
    } catch (e) {
      NE.reportError(e);
    }
  }

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot, boot); else boot();
})();
