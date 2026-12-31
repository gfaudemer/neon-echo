/* NEON ECHO — intégration PWA (enregistrement du service worker et cycle de vie) */
(function () {
  'use strict';
  const NE = (window.NE = window.NE || {});

  const isStandalone = () =>
    (window.matchMedia && (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.matchMedia('(display-mode: fullscreen)').matches
    )) || window.navigator.standalone === true;

  const pwa = (NE.PWA = {
    supported: 'serviceWorker' in navigator && /^https?:$/.test(location.protocol),
    registration: null,
    get isStandalone() { return isStandalone(); },
  });

  if (!pwa.supported) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then((reg) => {
        pwa.registration = reg;
        const hadController = !!navigator.serviceWorker.controller;
        let notified = false;
        reg.addEventListener('updatefound', () => {
          const next = reg.installing;
          if (!next) return;
          next.addEventListener('statechange', () => {
            if (!notified && (next.state === 'installed' || next.state === 'activated') && hadController) {
              notified = true;
              window.dispatchEvent(new CustomEvent('ne:pwa-update', { detail: { registration: reg } }));
              if (NE.UI && typeof NE.UI.toast === 'function') {
                NE.UI.toast('Mise à jour disponible — rechargez pour l’appliquer');
              }
            }
          });
        });
      })
      .catch(() => { /* mode dégradé sans bloquer le jeu */ });
  });
})();
