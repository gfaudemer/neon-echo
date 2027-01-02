/* NEON ECHO — noyau : utilitaires, entrées, stockage local, sauvegardes */
(function () {
  'use strict';
  const NE = (window.NE = window.NE || {});
  NE.TS = 16;
  NE.VW = 384;
  NE.VH = 216;
  NE.VERSION = '1.0';

  window.__errors = [];
  const showErr = (s) => {
    const d = document.getElementById('err');
    if (d) { d.style.display = 'block'; d.textContent += s + '\n'; }
  };
  NE.reportError = (e) => { const s = String((e && e.stack) || e); window.__errors.push(s); if (window.console) console.error(e); showErr(s); };
  window.addEventListener('error', (e) => { const s = String(e.message) + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno; window.__errors.push(s); showErr(s); });
  window.addEventListener('unhandledrejection', (e) => { const s = 'promise: ' + (e.reason && e.reason.stack || e.reason); window.__errors.push(s); showErr(s); });

  // ------------------------------------------------------------------ utilitaires
  const U = (NE.U = {});
  U.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.rnd = (a, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  U.rndi = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  U.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  U.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  U.sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
  U.hash = (x, y, s) => {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s | 0) + 1, 1274126177)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  U.rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  U.ang = (x1, y1, x2, y2) => Math.atan2(y2 - y1, x2 - x1);
  U.pad2 = (n) => (n < 10 ? '0' : '') + n;
  U.fmtTime = (sec) => {
    sec = Math.floor(sec);
    return Math.floor(sec / 3600) + ':' + U.pad2(Math.floor((sec % 3600) / 60)) + ':' + U.pad2(sec % 60);
  };
  U.approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
  U.clone = (o) => JSON.parse(JSON.stringify(o));

  // directions : 0 bas, 1 gauche, 2 droite, 3 haut
  NE.DX = [0, -1, 1, 0];
  NE.DY = [1, 0, 0, -1];
  NE.dirFromVec = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0);
  NE.OPP = [3, 2, 1, 0];

  // ------------------------------------------------------------------ stockage local
  NE.Store = (function () {
    const PREFIX = 'neonecho.v1.';
    const mem = {};
    let ok = true;
    try {
      localStorage.setItem('__ne_test', '1');
      localStorage.removeItem('__ne_test');
    } catch (e) {
      ok = false;
    }
    return {
      get available() { return ok; },
      get(k, def) {
        if (def === undefined) def = null;
        if (ok) {
          try {
            const s = localStorage.getItem(PREFIX + k);
            return s === null ? def : JSON.parse(s);
          } catch (e) { return def; }
        }
        return k in mem ? JSON.parse(mem[k]) : def;
      },
      set(k, v) {
        const s = JSON.stringify(v);
        if (ok) {
          try { localStorage.setItem(PREFIX + k, s); return true; } catch (e) { ok = false; }
        }
        mem[k] = s;
        return false;
      },
      del(k) {
        try { if (ok) localStorage.removeItem(PREFIX + k); } catch (e) { /* rien */ }
        delete mem[k];
      },
    };
  })();

  NE.Settings = Object.assign(
    { music: 0.6, sfx: 0.8, crt: true, bloom: true, rain: true, shake: true, intScale: false, autosave: true, hints: true },
    NE.Store.get('settings', {}) || {}
  );
  NE.saveSettings = () => NE.Store.set('settings', NE.Settings);

  // ------------------------------------------------------------------ sauvegardes
  NE.Saves = {
    SLOTS: ['slot1', 'slot2', 'slot3'],
    ALL: ['slot1', 'slot2', 'slot3', 'auto'],
    read(id) {
      const d = NE.Store.get('save.' + id);
      return d && d.v ? d : null;
    },
    write(id, data) {
      data.v = 1;
      data.t = Date.now();
      return NE.Store.set('save.' + id, data);
    },
    del(id) { NE.Store.del('save.' + id); },
    latest() {
      let best = null;
      for (const id of this.ALL) {
        const d = this.read(id);
        if (d && (!best || d.t > best.data.t)) best = { id, data: d };
      }
      return best;
    },
    exportText(id) {
      const d = this.read(id);
      return d ? btoa(unescape(encodeURIComponent(JSON.stringify(d)))) : null;
    },
    importText(id, text) {
      try {
        const d = JSON.parse(decodeURIComponent(escape(atob(text.trim()))));
        if (!d || !d.v || !d.player || !d.loc) return false;
        this.write(id, d);
        return true;
      } catch (e) { return false; }
    },
  };

  // ------------------------------------------------------------------ entrées
  const BIND = {
    up: ['ArrowUp', 'KeyW'],
    down: ['ArrowDown', 'KeyS'],
    left: ['ArrowLeft', 'KeyA'],
    right: ['ArrowRight', 'KeyD'],
    sword: ['Space', 'KeyJ'],
    item: ['KeyK', 'KeyX'],
    interact: ['KeyE', 'Enter', 'KeyL'],
    dash: ['ShiftLeft', 'ShiftRight'],
    cycle: ['KeyC', 'Tab'],
    pause: ['Escape', 'KeyP'],
    map: ['KeyM'],
    slot1: ['Digit1', 'Numpad1'],
    slot2: ['Digit2', 'Numpad2'],
    slot3: ['Digit3', 'Numpad3'],
    slot4: ['Digit4', 'Numpad4'],
  };
  const ACTIONS = Object.keys(BIND);
  const gameKeys = new Set();
  ACTIONS.forEach((a) => BIND[a].forEach((c) => gameKeys.add(c)));
  const kb = {};
  const edgeDown = {};
  const touchEdge = {};

  const H = {}, PR = {}, RE = {};
  const In = (NE.Input = {
    H, PR, RE, touch: {}, ax: 0, ay: 0, anyPressed: false, usingTouch: false, lastDevice: 'kb',
    held: (a) => !!H[a], pressed: (a) => !!PR[a], released: (a) => !!RE[a],
  });
  ACTIONS.forEach((a) => { H[a] = false; PR[a] = false; RE[a] = false; });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (gameKeys.has(e.code)) e.preventDefault();
    if (!e.repeat) { kb[e.code] = true; edgeDown[e.code] = true; }
    In.anyPressed = true;
    In.lastDevice = 'kb';
  });
  window.addEventListener('keyup', (e) => {
    kb[e.code] = false;
    if (gameKeys.has(e.code)) e.preventDefault();
  });
  window.addEventListener('blur', () => { for (const k in kb) kb[k] = false; });
  window.addEventListener('pointerdown', () => { In.anyPressed = true; }, true);

  function pollPad() {
    if (!navigator.getGamepads) { In.ax = 0; In.ay = 0; return null; }
    const pads = navigator.getGamepads();
    for (const p of pads) {
      if (!p || !p.connected) continue;
      const b = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
      const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      const r = {
        up: ay < -0.45 || b(12), down: ay > 0.45 || b(13), left: ax < -0.45 || b(14), right: ax > 0.45 || b(15),
        sword: b(2), item: b(1), interact: b(0), cycle: b(3), dash: b(5) || b(7) || b(4) || b(6),
        pause: b(9), map: b(8), slot1: false, slot2: false, slot3: false, slot4: false,
      };
      if (Math.hypot(ax, ay) > 0.3) { In.ax = ax; In.ay = ay; } else { In.ax = 0; In.ay = 0; }
      if (Object.values(r).some(Boolean) || Math.abs(ax) > 0.35 || Math.abs(ay) > 0.35) { In.lastDevice = 'pad'; In.anyPressed = true; }
      return r;
    }
    In.ax = 0; In.ay = 0;
    return null;
  }

  In.update = function () {
    const pad = pollPad();
    for (const a of ACTIONS) {
      let h = false, edge = false;
      for (const c of BIND[a]) { if (kb[c]) h = true; if (edgeDown[c]) edge = true; }
      if (pad && pad[a]) h = true;
      if (In.touch[a]) h = true;
      if (touchEdge[a]) edge = true;
      const was = H[a];
      PR[a] = (h && !was) || edge;
      RE[a] = !h && was;
      H[a] = h;
    }
    for (const k in edgeDown) delete edgeDown[k];
    for (const k in touchEdge) delete touchEdge[k];
  };
  In.endFrame = function () { In.anyPressed = false; };
  In.dir = function () {
    let x = (H.right ? 1 : 0) - (H.left ? 1 : 0);
    let y = (H.down ? 1 : 0) - (H.up ? 1 : 0);
    if (!x && !y && (In.ax || In.ay) && !In.usingTouch) { x = Math.abs(In.ax) > 0.35 ? Math.sign(In.ax) : 0; y = Math.abs(In.ay) > 0.35 ? Math.sign(In.ay) : 0; }
    return { x, y };
  };
  In.confirm = () => PR.interact || PR.sword;
  In.cancel = () => PR.item || PR.pause;
  In.clear = function () {
    for (const a of ACTIONS) { PR[a] = false; RE[a] = false; }
  };

  // contrôles tactiles
  NE.initTouch = function () {
    const root = document.getElementById('touch');
    if (!root) return;
    const show = () => { In.usingTouch = true; root.classList.add('show'); In.lastDevice = 'touch'; };
    window.addEventListener('touchstart', show, { passive: true, once: true });
    const stick = document.getElementById('stick');
    const knob = document.getElementById('knob');
    let sid = null, cx = 0, cy = 0;
    const setDir = (dx, dy) => {
      const t = In.touch;
      const th = 10;
      t.left = dx < -th; t.right = dx > th; t.up = dy < -th; t.down = dy > th;
      const m = Math.min(28, Math.hypot(dx, dy));
      const an = Math.atan2(dy, dx);
      knob.style.transform = 'translate(' + (Math.cos(an) * m).toFixed(1) + 'px,' + (Math.sin(an) * m).toFixed(1) + 'px)';
    };
    stick.addEventListener('pointerdown', (e) => {
      sid = e.pointerId; stick.setPointerCapture(sid);
      const r = stick.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      setDir(e.clientX - cx, e.clientY - cy); e.preventDefault();
    });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === sid) setDir(e.clientX - cx, e.clientY - cy); });
    const end = (e) => { if (e.pointerId === sid) { sid = null; setDir(0, 0); knob.style.transform = ''; } };
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    root.querySelectorAll('[data-a]').forEach((b) => {
      const a = b.getAttribute('data-a');
      b.addEventListener('pointerdown', (e) => { In.touch[a] = true; touchEdge[a] = true; b.classList.add('on'); b.setPointerCapture(e.pointerId); e.preventDefault(); });
      const up = () => { In.touch[a] = false; b.classList.remove('on'); };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
    });
  };
})();
