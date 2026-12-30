/* NEON ECHO — outils graphiques : palette, primitives, micro-police, sprites de lumière */
(function () {
  'use strict';
  const NE = window.NE;
  const G = (NE.Gfx = {});

  G.mk = function (w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    return { c, g };
  };
  G.F = (g, x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  G.px = (g, x, y, col) => { g.fillStyle = col; g.fillRect(x | 0, y | 0, 1, 1); };
  G.line = function (g, x1, y1, x2, y2, col) {
    x1 |= 0; y1 |= 0; x2 |= 0; y2 |= 0;
    const dx = Math.abs(x2 - x1), dy = -Math.abs(y2 - y1);
    const sx = x1 < x2 ? 1 : -1, sy = y1 < y2 ? 1 : -1;
    let err = dx + dy;
    g.fillStyle = col;
    for (let i = 0; i < 400; i++) {
      g.fillRect(x1, y1, 1, 1);
      if (x1 === x2 && y1 === y2) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x1 += sx; }
      if (e2 <= dx) { err += dx; y1 += sy; }
    }
  };
  G.disc = function (g, cx, cy, r, col) {
    g.fillStyle = col;
    for (let y = -r; y <= r; y++) {
      const w = Math.floor(Math.sqrt(r * r - y * y) + 0.3);
      g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
    }
  };
  G.speckle = function (g, rng, n, cols, x0, y0, w, h) {
    x0 = x0 || 0; y0 = y0 || 0; w = w || 16; h = h || 16;
    for (let i = 0; i < n; i++) {
      g.fillStyle = cols[Math.floor(rng() * cols.length)];
      g.fillRect(x0 + Math.floor(rng() * w), y0 + Math.floor(rng() * h), 1, 1);
    }
  };

  const P = (G.P = {
    ink: '#05030c', night: '#0a0816', deep: '#100c24', navy: '#161233', plum: '#1f1944', steel: '#2a2457',
    slate: '#3a3370', haze: '#524a8f', ash: '#7a72b8', frost: '#b9b4e8', white: '#f4f1ff',
    cyan: '#00f0ff', cyanD: '#0a9fb5', teal: '#0b6e86', mag: '#ff2bd6', magD: '#a31a8f', pink: '#ff6ab0',
    violet: '#9d4dff', violetD: '#5b2bb0', lime: '#b6ff3c', limeD: '#5fa31a', yellow: '#ffe94d', orange: '#ff8a1f',
    red: '#ff2a4d', redD: '#9c1230', blue: '#3d7bff', skin: '#e8b894', skinD: '#b9805f',
  });
  G.NEON = [P.cyan, P.mag, P.lime, P.yellow, P.orange, P.violet, P.pink, P.blue];

  // ---------------------------------------------------------------- micro-police 3x5 (majuscules)
  const MF = {
    A: [2, 5, 7, 5, 5], B: [6, 5, 6, 5, 6], C: [3, 4, 4, 4, 3], D: [6, 5, 5, 5, 6], E: [7, 4, 6, 4, 7], F: [7, 4, 6, 4, 4],
    G: [3, 4, 5, 5, 3], H: [5, 5, 7, 5, 5], I: [7, 2, 2, 2, 7], J: [1, 1, 1, 5, 2], K: [5, 5, 6, 5, 5], L: [4, 4, 4, 4, 7],
    M: [5, 7, 7, 5, 5], N: [6, 5, 5, 5, 5], O: [2, 5, 5, 5, 2], P: [6, 5, 6, 4, 4], Q: [2, 5, 5, 6, 3], R: [6, 5, 6, 5, 5],
    S: [3, 4, 2, 1, 6], T: [7, 2, 2, 2, 2], U: [5, 5, 5, 5, 7], V: [5, 5, 5, 5, 2], W: [5, 5, 7, 7, 5], X: [5, 5, 2, 5, 5],
    Y: [5, 5, 2, 2, 2], Z: [7, 1, 2, 4, 7],
    0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [6, 1, 2, 4, 7], 3: [6, 1, 2, 1, 6], 4: [5, 5, 7, 1, 1],
    5: [7, 4, 6, 1, 6], 6: [3, 4, 7, 5, 7], 7: [7, 1, 2, 2, 2], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 6],
    '-': [0, 0, 7, 0, 0], '.': [0, 0, 0, 0, 2], '!': [2, 2, 2, 0, 2], '/': [1, 1, 2, 4, 4], ':': [0, 2, 0, 2, 0],
    '+': [0, 2, 7, 2, 0], '$': [3, 6, 2, 3, 6], '#': [5, 7, 5, 7, 5], '*': [5, 2, 7, 2, 5], '?': [6, 1, 2, 0, 2],
    "'": [2, 2, 0, 0, 0], ' ': [0, 0, 0, 0, 0],
  };
  const ACC = { 'É': 'E', 'È': 'E', 'Ê': 'E', 'À': 'A', 'Â': 'A', 'Ô': 'O', 'Ç': 'C', 'Ù': 'U', 'Î': 'I' };
  G.microW = (s) => s.length * 4 - 1;
  G.micro = function (g, text, x, y, col, scale) {
    scale = scale || 1;
    g.fillStyle = col;
    let cx = x;
    for (let ch of text.toUpperCase()) {
      ch = ACC[ch] || ch;
      const gl = MF[ch] || MF['?'];
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 3; c++) {
          if (gl[r] & (4 >> c)) g.fillRect(cx + c * scale, y + r * scale, scale, scale);
        }
      }
      cx += 4 * scale;
    }
  };

  // ---------------------------------------------------------------- sprites de lumière
  const lightCache = {};
  G.lightSprite = function (color, r) {
    const key = color + '|' + r;
    if (lightCache[key]) return lightCache[key];
    const s = Math.ceil(r * 2);
    const { c, g } = G.mk(s, s);
    const grd = g.createRadialGradient(r, r, 0, r, r, r);
    grd.addColorStop(0, color);
    grd.addColorStop(0.35, G.alpha(color, 0.55));
    grd.addColorStop(1, G.alpha(color, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, s, s);
    lightCache[key] = c;
    return c;
  };
  G.alpha = function (hex, a) {
    if (hex[0] === 'r') return hex;
    let h = hex.slice(1);
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  };
  G.rgb = function (hex) {
    let h = hex.slice(1);
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  G.mix = function (a, b, t) {
    const x = G.rgb(a), y = G.rgb(b);
    const m = (i) => Math.round(x[i] + (y[i] - x[i]) * t);
    return 'rgb(' + m(0) + ',' + m(1) + ',' + m(2) + ')';
  };

  // ---------------------------------------------------------------- cache d'images générique
  const imgCache = {};
  G.cached = function (key, w, h, fn) {
    let e = imgCache[key];
    if (!e) {
      e = G.mk(w, h);
      fn(e.g, e.c);
      imgCache[key] = e;
    }
    return e.c;
  };

  // version teintée (flash de dégâts, etc.)
  G.tinted = function (img, color, key) {
    return G.cached('tint|' + key + '|' + color, img.width, img.height, (g) => {
      g.drawImage(img, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = color;
      g.fillRect(0, 0, img.width, img.height);
    });
  };
  G.flipped = function (img, key) {
    return G.cached('flip|' + key, img.width, img.height, (g) => {
      g.translate(img.width, 0); g.scale(-1, 1); g.drawImage(img, 0, 0);
    });
  };
})();
