/* NEON ECHO — catalogue des tuiles (dessinées par code) et décors */
(function () {
  'use strict';
  const NE = window.NE, G = NE.Gfx, P = G.P, F = G.F, px = G.px, R = NE.U.rng;
  const T = (NE.T = {});
  const TILES = (NE.TILES = []);

  function def(name, o) {
    o = o || {};
    o.id = TILES.length; o.name = name; o.nv = o.nv || 1; o.nf = o.nf || 1;
    TILES.push(o); T[name] = o.id;
    return o;
  }
  const hs = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const rgba = (c, a) => G.alpha(c, a);

  // ------------------------------------------------------------------ murs (auto-tuilage)
  const WP = {
    A: { top: '#1b1740', topHi: '#2a2460', topLo: '#120f2c', rim: '#5a4fb0', face: '#2c2656', faceHi: '#3b3470', faceLo: '#1a1636', accent: '#00f0ff' },
    B: { top: '#222a3a', topHi: '#33405a', topLo: '#171c28', rim: '#5f7aa0', face: '#2f3a50', faceHi: '#41506c', faceLo: '#1d2433', accent: '#ff8a1f' },
    C: { top: '#12202a', topHi: '#1d3340', topLo: '#0b141b', rim: '#2f6a78', face: '#1b3a42', faceHi: '#27545e', faceLo: '#0f242a', accent: '#b6ff3c' },
    D: { top: '#14182e', topHi: '#222a52', topLo: '#0b0e1c', rim: '#3d6bd0', face: '#1f2748', faceHi: '#2f3a6e', faceLo: '#10142a', accent: '#00f0ff' },
    E: { top: '#120a22', topHi: '#241447', topLo: '#0a0514', rim: '#b04dff', face: '#1d1038', faceHi: '#33206a', faceLo: '#0e0620', accent: '#ff2bd6' },
    F: { top: '#1f1a3d', topHi: '#2f2860', topLo: '#141029', rim: '#6a5fc0', face: '#35305f', faceHi: '#463f7c', faceLo: '#221e43', accent: '#ff6ab0' },
  };
  NE.WALLSTYLES = WP;
  const WINCOL = ['#ffe94d', '#00f0ff', '#ff2bd6', '#2a2460', '#2a2460', '#ff8a1f'];

  // kind : 'top' | 'face' | 'upper'  — mask : 1 bord nord exposé, 2 bord ouest, 4 bord est
  NE.wallImage = function (style, kind, mask, v) {
    const key = style + '|' + kind + '|' + mask + '|' + v;
    return G.cached('wall|' + key, 16, 16, (g) => {
      const p = WP[style] || WP.F;
      const r = R(hs(key));
      if (kind === 'top') {
        F(g, 0, 0, 16, 16, p.top);
        if (v & 1) F(g, 0, 7, 16, 1, p.topLo);
        if (v & 2) F(g, 7, 0, 1, 16, p.topLo);
        G.speckle(g, r, 7, [p.topHi, p.topLo], 0, 0, 16, 16);
        if (style === 'B' && v === 3) { F(g, 2, 2, 12, 12, p.topLo); F(g, 3, 3, 10, 10, p.topHi); px(g, 8, 8, p.accent); }
        if (style === 'E' && v === 1) { F(g, 0, 15, 16, 1, rgba(p.accent, 0.5)); }
        if (mask & 1) { F(g, 0, 0, 16, 1, p.rim); F(g, 0, 1, 16, 1, p.topHi); }
        if (mask & 2) F(g, 0, 0, 1, 16, p.rim);
        if (mask & 4) F(g, 15, 0, 1, 16, p.rim);
        return;
      }
      const upper = kind === 'upper';
      F(g, 0, 0, 16, 16, p.face);
      F(g, 0, 0, 16, 1, upper ? p.face : p.faceHi);
      if (!upper) { F(g, 0, 1, 16, 1, p.faceLo); }
      switch (style) {
        case 'A': {
          if (upper || v !== 3) {
            for (let k = 0; k < 2; k++) {
              const wx = 2 + k * 7, wy = upper ? 3 : 4;
              const col = WINCOL[Math.floor(r() * WINCOL.length)];
              F(g, wx - 1, wy - 1, 7, 8, p.faceLo);
              F(g, wx, wy, 5, 6, col);
              if (col !== '#2a2460') { px(g, wx, wy, 'rgba(255,255,255,.5)'); F(g, wx, wy + 3, 5, 1, 'rgba(0,0,0,.25)'); } else { F(g, wx, wy, 5, 1, '#3b3470'); }
            }
          } else {
            F(g, 2, 3, 12, 8, p.faceLo); F(g, 3, 4, 10, 6, '#0a0816');
            F(g, 3, 4, 10, 1, rgba(p.accent, 0.5));
          }
          if (!upper) { F(g, 0, 13, 16, 3, p.faceLo); F(g, 0, 13, 16, 1, p.faceHi); }
          break;
        }
        case 'B': {
          F(g, 0, 7, 16, 1, p.faceLo); F(g, 7, 0, 1, 16, p.faceLo);
          [[2, 2], [13, 2], [2, 13], [13, 13]].forEach((q) => px(g, q[0], q[1], p.faceHi));
          if (v === 1) { for (let i = 0; i < 4; i++) F(g, 3, 3 + i * 2, 10, 1, p.faceLo); }
          if (v === 3) { for (let i = 0; i < 8; i++) F(g, i * 2, 12, 1, 4, i % 2 ? p.accent : '#05030c'); }
          if (!upper) F(g, 0, 14, 16, 2, p.faceLo);
          break;
        }
        case 'C': {
          for (let row = 0; row < 4; row++) {
            F(g, 0, row * 4 + 3, 16, 1, p.faceLo);
            const off = row % 2 ? 4 : 0;
            F(g, off, row * 4, 1, 4, p.faceLo); F(g, off + 8, row * 4, 1, 4, p.faceLo);
          }
          G.speckle(g, r, 14, [p.faceHi, p.faceLo, '#2e6a50'], 0, 0, 16, 16);
          if (v === 1) { F(g, 3, 5, 2, 9, 'rgba(120,255,120,.25)'); px(g, 3, 14, p.accent); }
          if (v === 2) { F(g, 5, 4, 6, 6, '#06080a'); for (let i = 0; i < 3; i++) F(g, 5, 5 + i * 2, 6, 1, p.rim); }
          if (!upper) F(g, 0, 14, 16, 2, p.faceLo);
          break;
        }
        case 'D': {
          F(g, 0, 7, 16, 1, p.faceLo);
          for (let i = 0; i < 4; i++) {
            const col = ['#00f0ff', '#ff2bd6', '#b6ff3c', '#3d7bff'][Math.floor(r() * 4)];
            F(g, 2 + i * 4, 2, 1, 5, p.faceLo); px(g, 2 + i * 4, 2 + Math.floor(r() * 5), col);
            F(g, 2 + i * 4, 9, 1, 5, p.faceLo); px(g, 2 + i * 4, 9 + Math.floor(r() * 5), col);
          }
          if (v === 2) { F(g, 3, 3, 10, 9, '#06081a'); F(g, 3, 3, 10, 1, p.accent); }
          if (!upper) F(g, 0, 14, 16, 2, p.faceLo);
          break;
        }
        case 'E': {
          F(g, 0, 1, 16, 14, '#150a2c');
          for (let i = 0; i < 3; i++) G.line(g, 2 + i * 5, 14, 8 + i * 5, 2, 'rgba(176,77,255,.35)');
          F(g, 0, 0, 16, 1, p.rim);
          if (!upper) { F(g, 0, 14, 16, 2, p.faceLo); F(g, 0, 14, 16, 1, rgba(p.accent, 0.6)); }
          break;
        }
        default: {
          F(g, 0, 4, 16, 1, p.faceHi); F(g, 0, 12, 16, 1, p.faceLo);
          F(g, 1, 6, 14, 5, p.faceLo); F(g, 2, 7, 12, 3, p.face);
          if (!upper) { F(g, 0, 13, 16, 3, p.faceLo); F(g, 0, 14, 16, 1, rgba(p.accent, 0.55)); }
        }
      }
      if (mask & 2) F(g, 0, 0, 1, 16, p.rim);
      if (mask & 4) F(g, 15, 0, 1, 16, p.rim);
      F(g, 0, 15, 16, 1, 'rgba(0,0,0,.35)');
    });
  };

  // ------------------------------------------------------------------ sols
  // id 0 = cellule d’objet vide (jamais solide) ; VOID est le vide infranchissable de la couche des sols
  def('NONE', { layer: 'obj' });
  def('VOID', { layer: 'floor', solid: true });

  const asph = (g, seed) => {
    const r = R(seed);
    F(g, 0, 0, 16, 16, '#15122e');
    G.speckle(g, r, 28, ['#1c1840', '#100d26', '#221d4c', '#19153a'], 0, 0, 16, 16);
  };
  def('ASPH', { layer: 'floor', nv: 4, draw(g, v) { asph(g, 100 + v); if (v === 2) G.line(g, 2, 4, 8, 9, '#0c0a1e'); if (v === 3) { G.line(g, 10, 2, 13, 6, '#0c0a1e'); G.line(g, 13, 6, 12, 10, '#0c0a1e'); } } });
  def('ASPHW', {
    layer: 'floor', nv: 4,
    draw(g, v) {
      const r = R(200 + v);
      F(g, 0, 0, 16, 16, '#110f2b');
      G.speckle(g, r, 16, ['#19153a', '#0c0a20'], 0, 0, 16, 16);
      for (let i = 0; i < 3; i++) {
        const x = Math.floor(r() * 15), y = Math.floor(r() * 8), l = 3 + Math.floor(r() * 6);
        g.fillStyle = r() < 0.5 ? 'rgba(0,240,255,.14)' : 'rgba(255,43,214,.12)';
        g.fillRect(x, y, 1, l);
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x, y, 1, 1);
      }
      if (v === 1) { g.fillStyle = 'rgba(70,80,170,.22)'; g.fillRect(3, 9, 9, 3); g.fillRect(5, 8, 5, 1); g.fillRect(5, 12, 5, 1); }
    },
  });
  def('PAVE', {
    layer: 'floor', nv: 4,
    draw(g, v) {
      const r = R(300 + v);
      F(g, 0, 0, 16, 16, '#2b2658');
      F(g, 0, 0, 16, 1, '#1c1840'); F(g, 0, 8, 16, 1, '#1c1840');
      F(g, 0, 0, 1, 8, '#1c1840'); F(g, 8, 0, 1, 8, '#1c1840'); F(g, 4, 8, 1, 8, '#1c1840'); F(g, 12, 8, 1, 8, '#1c1840');
      F(g, 1, 1, 7, 1, '#38326c'); F(g, 9, 1, 7, 1, '#38326c'); F(g, 5, 9, 7, 1, '#38326c'); F(g, 13, 9, 3, 1, '#38326c'); F(g, 0, 9, 4, 1, '#38326c');
      G.speckle(g, r, 14, ['#241f4c', '#34305f'], 0, 0, 16, 16);
    },
  });
  def('LANE_H', { layer: 'floor', draw(g) { asph(g, 140); F(g, 2, 7, 5, 2, '#7a72b8'); F(g, 10, 7, 4, 2, '#7a72b8'); F(g, 2, 7, 5, 1, '#b9b4e8'); F(g, 10, 7, 4, 1, '#b9b4e8'); } });
  def('LANE_V', { layer: 'floor', draw(g) { asph(g, 141); F(g, 7, 2, 2, 5, '#7a72b8'); F(g, 7, 10, 2, 4, '#7a72b8'); F(g, 7, 2, 1, 5, '#b9b4e8'); F(g, 7, 10, 1, 4, '#b9b4e8'); } });
  def('PUDDLE', {
    layer: 'floor', nf: 4, fps: 4, nv: 2,
    draw(g, v, f) {
      asph(g, 150 + v);
      g.fillStyle = '#1a2a6a'; g.fillRect(3, 5, 10, 6); g.fillRect(2, 6, 12, 4); g.fillRect(5, 4, 6, 8);
      g.fillStyle = 'rgba(0,240,255,.35)'; g.fillRect(4, 6, 4, 1); g.fillStyle = 'rgba(255,43,214,.3)'; g.fillRect(9, 8, 3, 1);
      const rr = 1 + f;
      g.strokeStyle = 'rgba(190,200,255,' + (0.55 - f * 0.12) + ')'; g.lineWidth = 1;
      g.strokeRect(8 - rr - 0.5, 8 - rr / 2 - 0.5, rr * 2 + 1, rr + 1);
    },
  });
  def('GRATE', {
    layer: 'floor', nv: 2, light: { r: 20, c: '#0a9fb5', a: 0.35 },
    draw(g, v) {
      F(g, 0, 0, 16, 16, '#07050f');
      const glow = v ? 'rgba(255,43,214,.55)' : 'rgba(0,240,255,.5)';
      for (let i = 0; i < 4; i++) { F(g, 0, i * 4 + 2, 16, 2, glow); F(g, 0, i * 4, 16, 2, '#3a3370'); F(g, 0, i * 4, 16, 1, '#524a8f'); }
      F(g, 0, 0, 1, 16, '#2a2457'); F(g, 15, 0, 1, 16, '#2a2457'); F(g, 7, 0, 2, 16, '#2a2457');
    },
  });
  const metal = (g, seed, base, hi, lo) => {
    const r = R(seed);
    F(g, 0, 0, 16, 16, base);
    F(g, 0, 0, 16, 1, hi); F(g, 0, 0, 1, 16, hi); F(g, 0, 15, 16, 1, lo); F(g, 15, 0, 1, 16, lo);
    [[2, 2], [13, 2], [2, 13], [13, 13]].forEach((q) => px(g, q[0], q[1], hi));
    G.speckle(g, r, 8, [hi, lo], 1, 1, 14, 14);
  };
  def('METAL', { layer: 'floor', nv: 4, draw(g, v) { metal(g, 400 + v, '#2a2652', '#3a3470', '#1a1638'); if (v === 1) G.line(g, 3, 12, 11, 5, '#1f1b44'); } });
  def('METALD', { layer: 'floor', nv: 4, draw(g, v) { metal(g, 410 + v, '#1b1840', '#2a2557', '#0f0c28'); if (v === 2) { F(g, 5, 5, 6, 6, '#14112f'); } } });
  def('LAB', {
    layer: 'floor', nv: 4,
    draw(g, v) {
      const r = R(420 + v);
      F(g, 0, 0, 16, 16, '#5d6fa0');
      F(g, 0, 7, 16, 1, '#3f4d78'); F(g, 7, 0, 1, 16, '#3f4d78'); F(g, 0, 15, 16, 1, '#3f4d78'); F(g, 15, 0, 1, 16, '#3f4d78');
      F(g, 0, 0, 7, 1, '#7c8fc2'); F(g, 8, 8, 7, 1, '#7c8fc2');
      G.speckle(g, r, 10, ['#6a7cae', '#52628f'], 0, 0, 16, 16);
    },
  });
  def('CARPET', {
    layer: 'floor', nv: 2,
    draw(g, v) {
      F(g, 0, 0, 16, 16, '#3b1450');
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if ((i + j + v) % 2 === 0) F(g, i * 4, j * 4, 4, 4, '#4a1a62'); }
      for (let i = 0; i < 16; i += 4) { px(g, i + 1, 1 + ((i + v * 4) % 16), '#ff6ab0'); }
      F(g, 0, 15, 16, 1, '#2a0d3a');
    },
  });
  def('CONC', { layer: 'floor', nv: 4, draw(g, v) { const r = R(450 + v); F(g, 0, 0, 16, 16, '#34344f'); G.speckle(g, r, 24, ['#3f3f5e', '#2a2a42', '#46466a'], 0, 0, 16, 16); if (v === 3) F(g, 0, 8, 16, 1, '#26263c'); } });
  def('RUBBLE', {
    layer: 'floor', nv: 4,
    draw(g, v) {
      const r = R(460 + v);
      F(g, 0, 0, 16, 16, '#2e2e48'); G.speckle(g, r, 20, ['#3a3a58', '#24243a'], 0, 0, 16, 16);
      for (let i = 0; i < 5; i++) { const x = Math.floor(r() * 13), y = Math.floor(r() * 13); F(g, x, y + 1, 3, 2, '#1c1c2e'); F(g, x, y, 3, 2, i % 2 ? '#56567e' : '#44446a'); }
    },
  });
  def('MOSS', {
    layer: 'floor', nv: 3, light: { r: 14, c: '#2fff9a', a: 0.18 },
    draw(g, v) {
      const r = R(470 + v);
      F(g, 0, 0, 16, 16, '#101e26'); G.speckle(g, r, 14, ['#16303a', '#0c161c'], 0, 0, 16, 16);
      for (let i = 0; i < 4; i++) { const x = Math.floor(r() * 12), y = Math.floor(r() * 12); F(g, x, y, 4, 3, '#1b4a3a'); F(g, x + 1, y, 2, 1, '#2a7a58'); px(g, x + 1 + (i % 2), y + 1, '#2fff9a'); }
    },
  });
  def('ACID', {
    layer: 'floor', nf: 4, fps: 5, hazard: 'acid', light: { r: 30, c: '#7bff2a', a: 0.45 },
    draw(g, v, f) {
      F(g, 0, 0, 16, 16, '#0b3410');
      for (let y = 0; y < 16; y += 4) { for (let x = 0; x < 16; x++) { const yy = y + Math.round(Math.sin((x + f * 4) * 0.55 + y) * 1.2); F(g, x, yy, 1, 1, '#1d7a22'); } }
      for (let i = 0; i < 5; i++) { const x = (i * 7 + f * 3) % 16, y = (i * 5 + f * 2) % 16; px(g, x, y, '#b6ff3c'); }
      F(g, (f * 5) % 12, 5 + (f % 2) * 6, 3, 1, 'rgba(182,255,60,.55)');
      if (f === 1) { g.strokeStyle = 'rgba(182,255,60,.8)'; g.strokeRect(10.5, 10.5, 3, 3); }
      if (f === 3) { g.strokeStyle = 'rgba(182,255,60,.8)'; g.strokeRect(3.5, 4.5, 3, 3); }
    },
  });
  def('PIT', {
    layer: 'floor', hazard: 'pit',
    draw(g) {
      F(g, 0, 0, 16, 16, '#02010a');
      for (const y of [3, 7, 12]) F(g, 0, y, 16, 1, '#0d0a22');
      for (const x of [3, 7, 12]) F(g, x, 0, 1, 16, '#0d0a22');
      F(g, 5, 5, 6, 6, '#06041a');
    },
  });
  def('BRIDGEH', {
    layer: 'floor',
    draw(g) {
      F(g, 0, 0, 16, 16, '#02010a');
      F(g, 0, 2, 16, 12, '#3a3370');
      for (let i = 0; i < 16; i += 4) F(g, i, 3, 1, 10, '#241f4c');
      F(g, 0, 0, 16, 2, '#7a72b8'); F(g, 0, 0, 16, 1, '#00f0ff'); F(g, 0, 14, 16, 2, '#524a8f'); F(g, 0, 15, 16, 1, '#1a1638');
    },
  });
  def('BRIDGEV', {
    layer: 'floor',
    draw(g) {
      F(g, 0, 0, 16, 16, '#02010a');
      F(g, 2, 0, 12, 16, '#3a3370');
      for (let i = 0; i < 16; i += 4) F(g, 3, i, 10, 1, '#241f4c');
      F(g, 0, 0, 2, 16, '#7a72b8'); F(g, 0, 0, 1, 16, '#00f0ff'); F(g, 14, 0, 2, 16, '#524a8f'); F(g, 15, 0, 1, 16, '#1a1638');
    },
  });
  const conv = (name, dx, dy) => def(name, {
    layer: 'floor', nf: 4, fps: 10, push: [dx, dy],
    draw(g, v, f) {
      F(g, 0, 0, 16, 16, '#1d1a3a');
      F(g, 0, 0, 16, 2, '#3a3370'); F(g, 0, 14, 16, 2, '#3a3370'); F(g, 0, 0, 2, 16, '#2a2457'); F(g, 14, 0, 2, 16, '#2a2457');
      if (dx) { F(g, 0, 0, 16, 2, '#3a3370'); } else { F(g, 0, 0, 2, 16, '#3a3370'); F(g, 14, 0, 2, 16, '#3a3370'); F(g, 0, 0, 16, 2, '#1d1a3a'); F(g, 0, 14, 16, 2, '#1d1a3a'); }
      const col = '#ff8a1f';
      for (let k = -1; k < 3; k++) {
        const o = ((f * 4 + k * 8) % 16 + 16) % 16;
        for (let t = 0; t < 4; t++) {
          if (dx) {
            const x = dx > 0 ? o + t : o - t + 4;
            px(g, x, 4 + t, col); px(g, x, 11 - t, col);
            px(g, x - dx, 4 + t, 'rgba(255,138,31,.4)'); px(g, x - dx, 11 - t, 'rgba(255,138,31,.4)');
          } else {
            const y = dy > 0 ? o + t : o - t + 4;
            px(g, 4 + t, y, col); px(g, 11 - t, y, col);
          }
        }
      }
    },
  });
  conv('CONVL', -1, 0); conv('CONVR', 1, 0); conv('CONVU', 0, -1); conv('CONVD', 0, 1);

  // dalles électriques : A active quand phase >= 120, B quand phase < 120 (cycle de 240 images)
  const shock = (name, which) => def(name, {
    layer: 'floor', nf: 3, hazard: 'shock', shock: which,
    frameFn: (t) => {
      const ph = t % 240;
      const on = which === 'A' ? ph >= 120 : ph < 120;
      const warn = which === 'A' ? ph >= 90 && ph < 120 : ph >= 210;
      return on ? 2 : warn ? 1 : 0;
    },
    draw(g, v, f) {
      metal(g, 500, '#2a2652', '#3a3470', '#1a1638');
      F(g, 6, 6, 4, 4, '#0a0816');
      if (f === 1) { F(g, 2, 7, 12, 1, 'rgba(255,233,77,.5)'); F(g, 7, 2, 1, 12, 'rgba(255,233,77,.5)'); }
      if (f === 2) {
        F(g, 0, 0, 16, 16, 'rgba(255,233,77,.18)');
        G.line(g, 1, 3, 5, 6, P.yellow); G.line(g, 5, 6, 3, 10, P.yellow); G.line(g, 3, 10, 9, 13, P.yellow);
        G.line(g, 8, 2, 12, 5, P.white); G.line(g, 12, 5, 10, 9, P.white); G.line(g, 10, 9, 14, 12, P.cyan);
      }
    },
  });
  shock('SHOCKA', 'A'); shock('SHOCKB', 'B');
  def('MAT', {
    layer: 'floor', nf: 2, fps: 2, light: { r: 22, c: '#ff6ab0', a: 0.35 },
    draw(g, v, f) {
      F(g, 0, 0, 16, 16, '#1a1638'); F(g, 0, 0, 16, 1, '#2a2457'); F(g, 0, 15, 16, 1, '#0f0c28');
      const c = f ? P.pink : P.mag;
      for (let i = 0; i < 3; i++) { G.line(g, 3, 4 + i * 3, 8, 9 + i * 3 - 2, c); G.line(g, 13, 4 + i * 3, 8, 9 + i * 3 - 2, c); }
    },
  });
  def('LADDER', {
    layer: 'floor', light: { r: 18, c: '#00f0ff', a: 0.25 },
    draw(g) {
      F(g, 0, 0, 16, 16, '#3a3370'); F(g, 2, 2, 12, 12, '#02010a'); F(g, 2, 2, 12, 1, '#524a8f');
      F(g, 4, 2, 1, 12, '#7a72b8'); F(g, 11, 2, 1, 12, '#7a72b8');
      for (let y = 4; y < 14; y += 3) F(g, 4, y, 8, 1, '#b9b4e8');
    },
  });
  def('ELEV', {
    layer: 'floor', nf: 2, fps: 3, light: { r: 26, c: '#00f0ff', a: 0.5 },
    draw(g, v, f) {
      F(g, 0, 0, 16, 16, '#1a1638');
      g.strokeStyle = f ? '#00f0ff' : '#0a9fb5'; g.lineWidth = 1; g.strokeRect(1.5, 1.5, 13, 13); g.strokeRect(4.5, 4.5, 7, 7);
      F(g, 7, 7, 2, 2, P.white);
    },
  });

  // ------------------------------------------------------------------ objets : murs
  ['A', 'B', 'C', 'D', 'E', 'F'].forEach((s) => def('WALL_' + s, { layer: 'obj', solid: true, wall: s }));
  def('CRACK', { layer: 'obj', solid: true, wall: '*', crack: true });
  def('INVIS', { layer: 'obj', solid: true });

  def('LOCK', {
    layer: 'obj', solid: true, light: { r: 20, c: '#00f0ff', a: 0.3 },
    draw(g) {
      F(g, 0, 0, 16, 16, '#1a1636'); F(g, 0, 0, 16, 2, '#524a8f'); F(g, 0, 0, 1, 16, '#3a3370'); F(g, 15, 0, 1, 16, '#3a3370');
      F(g, 2, 3, 12, 13, '#2a2457'); F(g, 2, 3, 12, 1, '#524a8f');
      F(g, 5, 6, 6, 5, '#0a0816'); F(g, 6, 5, 4, 1, '#0a0816');
      F(g, 6, 7, 4, 3, P.cyan); F(g, 7, 10, 2, 2, P.cyan); px(g, 7, 8, '#0a0816'); px(g, 8, 8, '#0a0816');
      F(g, 0, 15, 16, 1, 'rgba(0,0,0,.4)');
    },
  });
  def('BOSSLOCK', {
    layer: 'obj', solid: true, light: { r: 24, c: '#ff2a4d', a: 0.5 },
    draw(g) {
      F(g, 0, 0, 16, 16, '#1c0a18'); F(g, 0, 0, 16, 2, '#a31a3d'); F(g, 0, 0, 1, 16, '#5a1030'); F(g, 15, 0, 1, 16, '#5a1030');
      F(g, 2, 3, 12, 13, '#33101f'); F(g, 2, 3, 12, 1, '#ff2a4d');
      F(g, 4, 5, 8, 8, '#0a0408');
      F(g, 5, 6, 2, 2, P.red); F(g, 9, 6, 2, 2, P.red); F(g, 7, 8, 2, 2, P.red); F(g, 5, 11, 6, 1, P.red); px(g, 6, 10, P.red); px(g, 9, 10, P.red);
      F(g, 0, 15, 16, 1, 'rgba(0,0,0,.4)');
    },
  });
  def('BARRIER', {
    layer: 'obj', solid: true, nf: 4, fps: 8, light: { r: 22, c: '#ff2bd6', a: 0.4 }, shield: true,
    draw(g, v, f) {
      F(g, 0, 0, 16, 2, '#3a3370'); F(g, 0, 14, 16, 2, '#3a3370'); F(g, 0, 0, 16, 1, '#7a72b8');
      for (let y = 2; y < 14; y++) {
        const w = 0.5 + 0.5 * Math.sin(y * 0.9 + f * 1.6);
        g.fillStyle = 'rgba(255,43,214,' + (0.22 + w * 0.3) + ')'; g.fillRect(0, y, 16, 1);
        g.fillStyle = 'rgba(0,240,255,' + (0.1 + (1 - w) * 0.25) + ')'; g.fillRect(((y * 3 + f * 5) % 12), y, 4, 1);
      }
      F(g, 1, 2, 1, 12, 'rgba(255,255,255,.35)'); F(g, 14, 2, 1, 12, 'rgba(255,255,255,.35)');
    },
  });

  // porte de bâtiment : non solide, déclenche un warp
  def('DOOR_A', {
    layer: 'obj', nv: 4,
    draw(g, v) {
      const col = [P.cyan, P.mag, P.lime, P.orange][v];
      F(g, 0, 0, 16, 16, WP.A.face); F(g, 0, 0, 16, 1, WP.A.faceHi);
      F(g, 1, 2, 14, 14, '#0a0816'); F(g, 1, 2, 14, 1, col); F(g, 1, 2, 1, 14, col); F(g, 14, 2, 1, 14, col);
      F(g, 3, 4, 10, 12, '#05030c'); F(g, 3, 4, 10, 1, rgba(col, 0.5));
      F(g, 5, 6, 6, 10, rgba(col, 0.1)); px(g, 11, 10, col);
      F(g, 0, 15, 16, 1, 'rgba(0,0,0,.35)');
    },
    lightFn: (v) => ({ r: 26, c: [P.cyan, P.mag, P.lime, P.orange][v], a: 0.55 }),
  });

  // ------------------------------------------------------------------ objets : mobilier et décors
  const shadow = (g, x, w) => { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x, 15, w, 1); };
  def('CRATE', {
    layer: 'obj', solid: true, breakable: true, nv: 2,
    draw(g, v) {
      F(g, 1, 2, 14, 13, v ? '#4a3f62' : '#3b4262'); F(g, 1, 2, 14, 1, '#5a6490'); F(g, 1, 14, 14, 1, '#232842');
      F(g, 1, 2, 1, 13, '#4b5478'); F(g, 14, 2, 1, 13, '#2a3050');
      G.line(g, 2, 3, 13, 13, '#2a3050'); G.line(g, 13, 3, 2, 13, '#2a3050');
      F(g, 6, 6, 4, 4, '#0a0816'); px(g, 7, 7, v ? P.mag : P.orange); px(g, 8, 8, v ? P.mag : P.orange);
      shadow(g, 2, 13);
    },
  });
  def('CRATE2', {
    layer: 'obj', solid: true,
    draw(g) {
      F(g, 0, 1, 16, 14, '#2b3452'); F(g, 0, 1, 16, 2, '#4c5a88'); F(g, 0, 14, 16, 1, '#161b2e');
      for (let i = 2; i < 16; i += 4) F(g, i, 3, 1, 11, '#1f2640');
      F(g, 0, 7, 16, 2, '#ff8a1f'); for (let i = 0; i < 16; i += 4) F(g, i, 7, 2, 2, '#05030c');
      shadow(g, 1, 14);
    },
  });
  def('BARREL', {
    layer: 'obj', solid: true, breakable: true, nv: 2,
    draw(g, v) {
      const band = v ? P.mag : P.cyan;
      F(g, 3, 3, 10, 12, '#2c4a5a'); F(g, 2, 5, 12, 8, '#2c4a5a'); F(g, 3, 1, 10, 3, '#3c6478'); F(g, 4, 0, 8, 1, '#4c7a90');
      F(g, 3, 3, 1, 11, '#3c6478'); F(g, 12, 3, 1, 11, '#1c3040');
      F(g, 2, 7, 12, 2, band); F(g, 2, 7, 12, 1, rgba('#ffffff', 0.3)); F(g, 3, 13, 10, 1, '#1c3040');
      shadow(g, 3, 11);
    },
  });
  def('VENDING', {
    layer: 'obj', solid: true, nv: 3, light: { r: 26, c: '#ff6ab0', a: 0.45 },
    lightFn: (v) => ({ r: 26, c: [P.pink, P.cyan, P.lime][v], a: 0.45 }),
    draw(g, v) {
      const col = [P.pink, P.cyan, P.lime][v];
      F(g, 1, 0, 14, 16, '#2a2457'); F(g, 1, 0, 14, 1, '#524a8f'); F(g, 1, 15, 14, 1, '#120f2c');
      F(g, 3, 2, 10, 8, '#05030c'); F(g, 4, 3, 8, 6, rgba(col, 0.75));
      for (let i = 0; i < 3; i++) { F(g, 4 + i * 3, 4, 2, 2, '#f4f1ff'); F(g, 4 + i * 3, 7, 2, 1, 'rgba(0,0,0,.35)'); }
      F(g, 4, 12, 6, 2, '#0a0816'); F(g, 11, 11, 2, 3, col); px(g, 11, 11, '#ffffff');
    },
  });
  def('LAMP', {
    layer: 'obj', solid: true, light: { r: 70, c: '#ffd9a0', a: 0.55, oy: -20 },
    draw(g) {
      F(g, 6, 12, 4, 3, '#3a3370'); F(g, 5, 14, 6, 1, '#241f4c');
      F(g, 7, 0, 2, 13, '#524a8f'); F(g, 7, 0, 1, 13, '#7a72b8');
      shadow(g, 5, 7);
    },
  });
  const pipe = (name, horiz) => def(name, {
    layer: 'obj', solid: true,
    draw(g) {
      if (horiz) {
        F(g, 0, 4, 16, 8, '#3a5a68'); F(g, 0, 4, 16, 2, '#5a8a9c'); F(g, 0, 10, 16, 2, '#22404c'); F(g, 0, 6, 16, 1, '#4a7686');
        F(g, 4, 3, 2, 10, '#7aa0b0'); F(g, 11, 3, 2, 10, '#7aa0b0'); F(g, 4, 3, 2, 1, '#b4d4e0');
        shadow(g, 0, 16);
      } else {
        F(g, 4, 0, 8, 16, '#3a5a68'); F(g, 4, 0, 2, 16, '#5a8a9c'); F(g, 10, 0, 2, 16, '#22404c'); F(g, 6, 0, 1, 16, '#4a7686');
        F(g, 3, 4, 10, 2, '#7aa0b0'); F(g, 3, 11, 10, 2, '#7aa0b0'); F(g, 3, 4, 10, 1, '#b4d4e0');
      }
    },
  });
  pipe('PIPEH', true); pipe('PIPEV', false);
  def('FENCEH', {
    layer: 'obj', solid: true, nv: 2,
    draw(g) {
      for (let i = 0; i < 16; i += 2) { G.line(g, i, 4, i + 6, 12, 'rgba(122,114,184,.55)'); G.line(g, i + 6, 4, i, 12, 'rgba(122,114,184,.55)'); }
      F(g, 0, 3, 16, 1, '#7a72b8'); F(g, 0, 13, 16, 1, '#524a8f'); F(g, 0, 7, 1, 7, '#b9b4e8'); F(g, 15, 7, 1, 7, '#b9b4e8'); F(g, 0, 2, 1, 12, '#b9b4e8'); F(g, 15, 2, 1, 12, '#b9b4e8');
    },
  });
  def('FENCEV', {
    layer: 'obj', solid: true,
    draw(g) {
      for (let i = 0; i < 16; i += 2) { G.line(g, 5, i, 11, i + 6, 'rgba(122,114,184,.55)'); G.line(g, 11, i, 5, i + 6, 'rgba(122,114,184,.55)'); }
      F(g, 4, 0, 1, 16, '#b9b4e8'); F(g, 11, 0, 1, 16, '#7a72b8'); F(g, 3, 0, 10, 1, '#524a8f');
    },
  });
  def('BARRIC', {
    layer: 'obj', solid: true, nf: 2, fps: 2, light: { r: 24, c: '#ff8a1f', a: 0.4 },
    draw(g, v, f) {
      F(g, 1, 6, 14, 6, '#05030c'); for (let i = 0; i < 16; i += 4) { F(g, i + 1, 6, 2, 6, '#ff8a1f'); }
      F(g, 1, 6, 14, 1, 'rgba(255,255,255,.3)'); F(g, 2, 12, 2, 3, '#524a8f'); F(g, 12, 12, 2, 3, '#524a8f');
      F(g, 7, 3, 2, 3, f ? '#ffe94d' : '#7a4a10'); shadow(g, 2, 12);
    },
  });
  def('PLANTER', {
    layer: 'obj', solid: true, nv: 2, light: { r: 20, c: '#2fff9a', a: 0.3 },
    draw(g, v) {
      F(g, 3, 9, 10, 6, '#3a3370'); F(g, 3, 9, 10, 1, '#524a8f'); F(g, 4, 14, 8, 1, '#1a1636');
      const c = v ? P.mag : P.lime;
      for (let i = 0; i < 5; i++) { G.line(g, 8, 9, 3 + i * 2, 2 + (i % 2) * 2, i % 2 ? c : '#2fff9a'); px(g, 3 + i * 2, 2 + (i % 2) * 2, P.white); }
      shadow(g, 3, 10);
    },
  });
  def('SERVER', {
    layer: 'obj', solid: true, nf: 2, fps: 3, light: { r: 22, c: '#00f0ff', a: 0.3 },
    draw(g, v, f) {
      F(g, 1, 0, 14, 16, '#1a1d3a'); F(g, 1, 0, 14, 1, '#3a4280'); F(g, 1, 15, 14, 1, '#080a18'); F(g, 1, 0, 1, 16, '#2a3060');
      const r = R(600);
      for (let i = 0; i < 5; i++) {
        F(g, 3, 2 + i * 3, 10, 2, '#0a0c1e');
        for (let k = 0; k < 4; k++) { const on = r() < 0.55; const col = [P.cyan, P.lime, P.mag, P.yellow][(i + k + (on && f ? 1 : 0)) % 4]; px(g, 4 + k * 2, 2 + i * 3, (on !== !!(f && k % 2)) ? col : '#1a2040'); }
        F(g, 11, 2 + i * 3, 1, 2, '#3a4280');
      }
    },
  });
  def('CONSOLE', {
    layer: 'obj', solid: true, nf: 2, fps: 2, light: { r: 22, c: '#00f0ff', a: 0.35 },
    draw(g, v, f) {
      F(g, 1, 7, 14, 8, '#2a2457'); F(g, 1, 7, 14, 1, '#524a8f'); F(g, 1, 14, 14, 1, '#120f2c');
      F(g, 2, 1, 12, 7, '#0a0816'); F(g, 3, 2, 10, 5, rgba(P.cyan, 0.7));
      for (let i = 0; i < 3; i++) F(g, 4, 3 + i * 2, 3 + ((i + f * 2) % 4) * 2, 1, '#ffffff');
      for (let i = 0; i < 5; i++) px(g, 3 + i * 2, 10, i % 2 ? P.mag : P.lime);
      F(g, 4, 12, 8, 1, '#120f2c');
    },
  });
  def('TABLE', {
    layer: 'obj', solid: true,
    draw(g) {
      F(g, 0, 4, 16, 8, '#5a4a8a'); F(g, 0, 4, 16, 1, '#7a6ab0'); F(g, 0, 12, 16, 3, '#2a2250'); F(g, 1, 13, 2, 2, '#1a1636'); F(g, 13, 13, 2, 2, '#1a1636');
      F(g, 6, 6, 4, 3, '#0a0816'); px(g, 7, 7, P.cyan); shadow(g, 1, 14);
    },
  });
  def('STOOL', {
    layer: 'obj', solid: true,
    draw(g) { F(g, 4, 6, 8, 4, '#ff2bd6'); F(g, 4, 6, 8, 1, '#ff9be8'); F(g, 5, 10, 6, 1, '#a31a8f'); F(g, 7, 11, 2, 4, '#524a8f'); shadow(g, 4, 8); },
  });
  def('SHELF', {
    layer: 'obj', solid: true, nv: 3,
    draw(g, v) {
      F(g, 0, 0, 16, 16, '#2a2250'); F(g, 0, 0, 16, 1, '#4a3f80'); F(g, 0, 15, 16, 1, '#120f2c');
      const r = R(700 + v);
      for (let row = 0; row < 3; row++) {
        F(g, 1, 4 + row * 5, 14, 1, '#4a3f80');
        let x = 2;
        while (x < 13) { const w = 2 + Math.floor(r() * 3); F(g, x, 1 + row * 5, w, 3, G.NEON[Math.floor(r() * G.NEON.length)]); x += w + 1; }
      }
    },
  });
  def('COUNTER', {
    layer: 'obj', solid: true, nv: 2, light: { r: 18, c: '#ff6ab0', a: 0.2 },
    draw(g, v) {
      F(g, 0, 3, 16, 7, '#6a58a8'); F(g, 0, 3, 16, 1, '#9a88d8'); F(g, 0, 10, 16, 5, '#2a2250'); F(g, 0, 14, 16, 1, '#120f2c');
      F(g, 0, 10, 16, 1, v ? P.cyan : P.pink);
    },
  });
  def('PILLAR', {
    layer: 'obj', solid: true, light: { r: 20, c: '#9d4dff', a: 0.25 },
    draw(g) {
      F(g, 3, 1, 10, 14, '#2a2457'); F(g, 3, 1, 3, 14, '#3a3370'); F(g, 11, 1, 2, 14, '#120f2c'); F(g, 2, 0, 12, 2, '#524a8f'); F(g, 2, 14, 12, 2, '#524a8f');
      F(g, 3, 7, 10, 1, P.violet); shadow(g, 3, 10);
    },
  });
  def('STATUE', {
    layer: 'obj', solid: true, light: { r: 26, c: '#00f0ff', a: 0.35 },
    draw(g) {
      F(g, 3, 12, 10, 3, '#3a3370'); F(g, 4, 5, 8, 8, '#2a2457'); F(g, 5, 2, 6, 4, '#2a2457'); F(g, 6, 3, 4, 2, '#0a0816');
      F(g, 6, 3, 1, 1, P.cyan); F(g, 9, 3, 1, 1, P.cyan); F(g, 7, 7, 2, 4, P.cyan); F(g, 4, 5, 8, 1, '#524a8f'); shadow(g, 3, 10);
    },
  });
  def('TANK', {
    layer: 'obj', solid: true, nf: 3, fps: 3, nv: 2, light: { r: 26, c: '#7bff2a', a: 0.4 },
    lightFn: (v) => ({ r: 26, c: v ? P.mag : P.lime, a: 0.4 }),
    draw(g, v, f) {
      const col = v ? P.mag : P.lime;
      F(g, 3, 0, 10, 16, '#1a1d3a'); F(g, 4, 1, 8, 13, rgba(col, 0.4)); F(g, 4, 1, 2, 13, rgba('#ffffff', 0.15));
      for (let i = 0; i < 3; i++) px(g, 6 + ((i * 3 + f) % 5), 12 - ((i * 4 + f * 3) % 11), col);
      F(g, 2, 0, 12, 2, '#524a8f'); F(g, 2, 14, 12, 2, '#524a8f');
    },
  });
  def('VALVE', {
    layer: 'obj', solid: true,
    draw(g) {
      F(g, 0, 7, 16, 5, '#3a5a68'); F(g, 0, 7, 16, 1, '#5a8a9c'); F(g, 7, 3, 2, 5, '#7aa0b0');
      g.strokeStyle = '#ff2a4d'; g.lineWidth = 1; g.strokeRect(4.5, 1.5, 7, 3); F(g, 7, 1, 2, 4, '#ff2a4d');
    },
  });
  def('ANCHOR', {
    layer: 'obj', solid: true, anchor: true, nf: 2, fps: 3, light: { r: 24, c: '#ffe94d', a: 0.5 },
    draw(g, v, f) {
      F(g, 6, 8, 4, 7, '#3a3370'); F(g, 5, 14, 6, 1, '#1a1636'); F(g, 6, 8, 1, 7, '#524a8f');
      g.strokeStyle = f ? '#ffffff' : '#ffe94d'; g.lineWidth = 1; g.strokeRect(4.5, 1.5, 7, 7);
      F(g, 7, 4, 2, 2, '#ffe94d'); shadow(g, 5, 7);
    },
  });

  // ------------------------------------------------------------------ construction de l'atlas
  NE.buildTiles = function () {
    for (const d of TILES) {
      if (!d.draw) continue;
      d.imgs = [];
      for (let f = 0; f < d.nf; f++) {
        d.imgs[f] = [];
        for (let v = 0; v < d.nv; v++) {
          const { c, g } = G.mk(16, 16);
          d.draw(g, v, f);
          d.imgs[f][v] = c;
        }
      }
    }
  };
  NE.tileFrame = function (d, t) {
    if (d.frameFn) return d.frameFn(t);
    return Math.floor((t * (d.fps || 6)) / 60) % d.nf;
  };

  // ------------------------------------------------------------------ décalcomanies (grands décors, enseignes…)
  const D = (NE.Decals = {});
  D.sign = function (g, d) {
    const o = d.o || {};
    const col = o.color || P.cyan;
    const w = d.w, h = d.h;
    if (o.vertical) {
      F(g, d.x + 1, d.y + 1, w - 2, h - 2, '#07050f'); g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(d.x + 1.5, d.y + 1.5, w - 3, h - 3);
      const txt = (o.text || '').toUpperCase();
      for (let i = 0; i < txt.length; i++) G.micro(g, txt[i], d.x + Math.floor(w / 2) - 1, d.y + 4 + i * 6, col);
      return;
    }
    F(g, d.x, d.y + 2, w, h - 4, '#07050f');
    g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(d.x + 0.5, d.y + 2.5, w - 1, h - 5);
    g.fillStyle = rgba(col, 0.12); g.fillRect(d.x + 1, d.y + 3, w - 2, h - 6);
    if (o.text) {
      const tw = G.microW(o.text);
      G.micro(g, o.text, d.x + Math.floor((w - tw) / 2), d.y + Math.floor((h - 5) / 2), col);
      G.micro(g, o.text, d.x + Math.floor((w - tw) / 2), d.y + Math.floor((h - 5) / 2) + 0, rgba('#ffffff', 0.25));
    } else {
      const r = R(hs(d.x + ',' + d.y));
      let x = d.x + 3;
      while (x < d.x + w - 4) { const bw = 1 + Math.floor(r() * 3); F(g, x, d.y + 4, bw, h - 8, col); x += bw + 1 + Math.floor(r() * 2); }
    }
    px(g, d.x + 1, d.y + h - 1, '#524a8f'); px(g, d.x + w - 2, d.y + h - 1, '#524a8f');
  };
  D.poster = function (g, d) {
    const o = d.o || {}; const col = o.color || P.mag;
    F(g, d.x + 2, d.y + 2, d.w - 4, d.h - 4, '#120f2c');
    F(g, d.x + 3, d.y + 3, d.w - 6, d.h - 6, rgba(col, 0.55));
    const r = R(hs(d.x + ',' + d.y + 'p'));
    for (let i = 0; i < 5; i++) F(g, d.x + 4 + Math.floor(r() * (d.w - 10)), d.y + 4 + Math.floor(r() * (d.h - 10)), 2 + Math.floor(r() * 3), 2, i % 2 ? '#f4f1ff' : col);
  };
  D.graffiti = function (g, d) {
    const r = R(hs(d.x + ',' + d.y + 'g'));
    const col = (d.o && d.o.color) || G.NEON[Math.floor(r() * G.NEON.length)];
    g.strokeStyle = rgba(col, 0.85); g.lineWidth = 1;
    g.beginPath(); let x = d.x + 2, y = d.y + 5 + r() * 5; g.moveTo(x, y);
    for (let i = 0; i < 6; i++) { x += 2 + r() * 3; y = d.y + 3 + r() * (d.h - 6); g.lineTo(x, y); }
    g.stroke();
  };
  D.glowline = function (g, d) {
    const col = (d.o && d.o.color) || P.cyan;
    F(g, d.x, d.y, d.w, d.h, col); F(g, d.x, d.y, d.w, 1, '#ffffff');
  };
  D.hazard = function (g, d) {
    for (let i = 0; i < d.w + d.h; i += 4) {
      g.save(); g.beginPath(); g.rect(d.x, d.y, d.w, d.h); g.clip();
      g.fillStyle = i % 8 === 0 ? '#ffe94d' : '#05030c';
      g.beginPath(); g.moveTo(d.x + i, d.y); g.lineTo(d.x + i + 4, d.y); g.lineTo(d.x + i - d.h + 4, d.y + d.h); g.lineTo(d.x + i - d.h, d.y + d.h); g.fill(); g.restore();
    }
  };
  D.car = function (g, d) {
    const o = d.o || {}; const col = o.color || P.mag;
    const x = d.x, y = d.y;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x + 2, y + 13, 28, 3);
    F(g, x + 1, y + 6, 30, 7, '#241f4c'); F(g, x + 1, y + 6, 30, 1, '#524a8f');
    F(g, x + 4, y + 8, 24, 4, col); F(g, x + 4, y + 8, 24, 1, '#ffffff'); F(g, x + 4, y + 11, 24, 1, 'rgba(0,0,0,.3)');
    F(g, x + 8, y + 2, 16, 6, '#1a1638'); F(g, x + 9, y + 3, 6, 4, '#0a2a44'); F(g, x + 16, y + 3, 7, 4, '#0a2a44');
    F(g, x + 9, y + 3, 6, 1, 'rgba(0,240,255,.6)'); F(g, x + 16, y + 3, 7, 1, 'rgba(0,240,255,.6)');
    F(g, x + 3, y + 13, 26, 2, P.cyan); F(g, x + 3, y + 13, 26, 1, '#ffffff');
    F(g, x + 1, y + 8, 2, 2, P.yellow); F(g, x + 29, y + 8, 2, 2, P.red);
  };
  D.dumpster = function (g, d) {
    const x = d.x, y = d.y;
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 1, y + 14, 30, 2);
    F(g, x + 1, y + 5, 30, 10, '#2a5a48'); F(g, x + 1, y + 5, 30, 2, '#3c8a68'); F(g, x + 1, y + 13, 30, 2, '#173a2e');
    F(g, x, y + 3, 32, 3, '#1f4638'); F(g, x, y + 3, 32, 1, '#4ca880');
    for (let i = 4; i < 30; i += 6) F(g, x + i, y + 7, 1, 6, '#1f4638');
    F(g, x + 14, y + 9, 4, 2, P.yellow);
  };
  D.container = function (g, d) {
    const o = d.o || {}; const col = o.color || '#a33a2a';
    const x = d.x, y = d.y, w = d.w, h = d.h;
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x + 1, y + h - 1, w - 2, 1);
    F(g, x, y + 2, w, h - 3, col); F(g, x, y + 2, w, 3, rgba('#ffffff', 0.25));
    for (let i = 3; i < w - 2; i += 4) F(g, x + i, y + 5, 1, h - 8, 'rgba(0,0,0,.3)');
    F(g, x, y + h - 4, w, 3, 'rgba(0,0,0,.35)');
    if (o.text) G.micro(g, o.text, x + 5, y + Math.floor(h / 2) - 2, '#f4f1ff');
    F(g, x, y + 2, 1, h - 3, 'rgba(255,255,255,.2)'); F(g, x + w - 1, y + 2, 1, h - 3, 'rgba(0,0,0,.4)');
  };
  D.bed = function (g, d) {
    const x = d.x, y = d.y;
    F(g, x + 1, y + 1, 14, 30, '#2a2250'); F(g, x + 1, y + 1, 14, 5, '#4a3f80');
    F(g, x + 2, y + 7, 12, 8, '#f4f1ff'); F(g, x + 2, y + 7, 12, 1, '#ffffff');
    F(g, x + 2, y + 16, 12, 14, (d.o && d.o.color) || '#a31a8f'); F(g, x + 2, y + 16, 12, 2, 'rgba(255,255,255,.3)');
  };
  D.rug = function (g, d) {
    const col = (d.o && d.o.color) || P.violet;
    F(g, d.x + 1, d.y + 1, d.w - 2, d.h - 2, '#241044'); g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(d.x + 2.5, d.y + 2.5, d.w - 5, d.h - 5);
    g.strokeRect(d.x + 5.5, d.y + 5.5, d.w - 11, d.h - 11);
  };
  D.lamphead = function (g, d) {
    F(g, d.x + 5, d.y + 8, 6, 3, '#524a8f'); F(g, d.x + 4, d.y + 11, 8, 2, '#ffe9b8'); F(g, d.x + 5, d.y + 13, 6, 3, 'rgba(255,233,184,.7)');
    F(g, d.x + 7, d.y + 14, 2, 2, '#ffffff');
  };
  D.canopy = function (g, d) {
    for (let i = 0; i < d.w; i += 4) F(g, d.x + i, d.y + 2, 4, d.h - 4, (i / 4) % 2 ? (d.o && d.o.a) || '#ff2bd6' : (d.o && d.o.b) || '#2a2457');
    F(g, d.x, d.y + d.h - 3, d.w, 1, 'rgba(0,0,0,.4)');
  };
  D.billboard = function (g, d, t) {
    const o = d.o || {}; const col = o.color || P.mag; const col2 = o.color2 || P.cyan;
    const x = d.x, y = d.y, w = d.w, h = d.h;
    F(g, x, y, w, h, '#07050f'); g.strokeStyle = '#524a8f'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const inner = { x: x + 3, y: y + 3, w: w - 6, h: h - 6 };
    const tt = t || 0;
    F(g, inner.x, inner.y, inner.w, inner.h, rgba(col, 0.18));
    for (let i = 0; i < inner.w; i += 3) {
      const hh = 4 + Math.floor((0.5 + 0.5 * Math.sin(i * 0.7 + tt * 0.08)) * (inner.h - 8));
      F(g, inner.x + i, inner.y + inner.h - hh - 2, 2, hh, i % 6 === 0 ? col2 : col);
    }
    const sy = inner.y + ((tt * 0.6) % inner.h);
    F(g, inner.x, Math.floor(sy), inner.w, 1, 'rgba(255,255,255,.35)');
    if (o.text) { const tw = G.microW(o.text); G.micro(g, o.text, x + Math.floor((w - tw) / 2), y + 5, '#ffffff'); }
  };
  D.cables = function (g, d) {
    const r = R(hs(d.x + ',' + d.y + 'c'));
    const col = (d.o && d.o.color) || '#3a3370';
    g.strokeStyle = col; g.lineWidth = 1;
    for (let k = 0; k < 2; k++) {
      g.beginPath(); let x = d.x, y = d.y + 3 + r() * (d.h - 6); g.moveTo(x, y);
      while (x < d.x + d.w) { x += 3 + r() * 4; y = d.y + 2 + r() * (d.h - 4); g.lineTo(x, y); }
      g.stroke();
    }
  };
  D.stain = function (g, d) {
    const col = (d.o && d.o.color) || '#0b3410';
    g.fillStyle = rgba(col, 0.7);
    const r = R(hs(d.x + ',' + d.y + 's'));
    for (let i = 0; i < 4; i++) g.fillRect(d.x + 2 + Math.floor(r() * (d.w - 6)), d.y + 2 + Math.floor(r() * (d.h - 6)), 3 + Math.floor(r() * 4), 2 + Math.floor(r() * 3));
  };
  D.logo = function (g, d, t) {
    const o = d.o || {}; const col = o.color || P.cyan;
    const x = d.x, y = d.y, w = d.w, h = d.h;
    F(g, x, y, w, h, '#07050f'); g.strokeStyle = col; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const cx = x + w / 2, cy = y + h / 2;
    g.strokeStyle = rgba(col, 0.9); g.beginPath(); g.arc(cx, cy, Math.min(w, h) / 2 - 4, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(cx - 6, cy + 4); g.lineTo(cx, cy - 6); g.lineTo(cx + 6, cy + 4); g.closePath(); g.stroke();
    F(g, Math.floor(cx) - 1, Math.floor(cy) - 1, 2, 2, '#ffffff');
  };
})();
