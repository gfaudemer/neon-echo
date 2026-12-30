/* NEON ECHO — sprites procéduraux : humanoïdes, icônes, effets de lame */
(function () {
  'use strict';
  const NE = window.NE, G = NE.Gfx, P = G.P, F = G.F, px = G.px;
  const S = (NE.Spr = {});
  const lighten = (c, t) => G.mix(c, '#ffffff', t);
  const darken = (c, t) => G.mix(c, '#000000', t);

  // ------------------------------------------------------------------ palettes de personnages
  S.PAL = {
    vex:    { skin: '#e8b894', hair: '#ff2bd6', hairStyle: 'spike', jacket: '#2a2457', trim: '#00f0ff', pants: '#161233', boots: '#05030c', visor: '#00f0ff' },
    mira:   { skin: '#d9a07c', hair: '#ff6ab0', hairStyle: 'bob', jacket: '#e8e4ff', trim: '#ff2bd6', pants: '#3a3370', boots: '#161233', extra: 'coat' },
    glitch: { skin: '#e8b894', hair: '#b6ff3c', hairStyle: 'hood', jacket: '#5b2bb0', trim: '#b6ff3c', pants: '#161233', boots: '#05030c', visor: '#ffe94d', extra: 'pack' },
    brask:  { skin: '#b9805f', hair: '#2a2457', hairStyle: 'bald', jacket: '#7a3b1f', trim: '#ff8a1f', pants: '#2a2457', boots: '#05030c', big: true, extra: 'apron' },
    tomo:   { skin: '#d9a07c', hair: '#b9b4e8', hairStyle: 'bald', jacket: '#3a3370', trim: '#ffe94d', pants: '#161233', boots: '#05030c', extra: 'apron' },
    civA:   { skin: '#e8b894', hair: '#9d4dff', hairStyle: 'long', jacket: '#a31a8f', trim: '#ff2bd6', pants: '#161233', boots: '#05030c' },
    civB:   { skin: '#b9805f', hair: '#05030c', hairStyle: 'short', jacket: '#0a6e86', trim: '#00f0ff', pants: '#2a2457', boots: '#05030c' },
    civC:   { skin: '#e8b894', hair: '#ffe94d', hairStyle: 'cap', jacket: '#ff8a1f', trim: '#ffe94d', pants: '#161233', boots: '#05030c', hat: '#161233' },
    civD:   { skin: '#8a5a44', hair: '#ff2a4d', hairStyle: 'mohawk', jacket: '#161233', trim: '#ff2a4d', pants: '#3a3370', boots: '#05030c' },
    guard:  { skin: '#e8b894', hair: '#05030c', hairStyle: 'helmet', helmet: '#2a2457', jacket: '#2a2f48', trim: '#ff2a4d', pants: '#161a2c', boots: '#05030c', visor: '#ff2a4d' },
    elite:  { skin: '#e8b894', hair: '#05030c', hairStyle: 'helmet', helmet: '#e8e4ff', jacket: '#ece8ff', trim: '#b04dff', pants: '#3a3370', boots: '#161233', visor: '#b04dff' },
    helix:  { skin: '#d9d4ff', hair: '#f4f1ff', hairStyle: 'long', jacket: '#120a22', trim: '#ff2bd6', pants: '#120a22', boots: '#05030c', visor: '#ff2bd6' },
  };

  // ------------------------------------------------------------------ humanoïde procédural (16x22, pieds en bas)
  function headStyle(g, o, view) {
    const hair = o.hair, hD = darken(hair, 0.35), hs = o.hairStyle;
    if (view === 'front') {
      switch (hs) {
        case 'spike': F(g, 5, 2, 6, 2, hair); px(g, 6, 1, hair); px(g, 9, 1, hair); px(g, 5, 4, hair); px(g, 10, 4, hair); px(g, 7, 2, hD); break;
        case 'short': F(g, 5, 2, 6, 2, hair); px(g, 5, 4, hair); px(g, 10, 4, hair); break;
        case 'bob': F(g, 5, 2, 6, 2, hair); F(g, 4, 3, 1, 6, hair); F(g, 11, 3, 1, 6, hair); break;
        case 'long': F(g, 5, 2, 6, 2, hair); F(g, 4, 3, 1, 8, hair); F(g, 11, 3, 1, 8, hair); break;
        case 'bald': F(g, 5, 2, 6, 1, lighten(o.skin, 0.2)); break;
        case 'hood': F(g, 4, 1, 8, 3, o.jacket); F(g, 4, 4, 1, 5, o.jacket); F(g, 11, 4, 1, 5, o.jacket); F(g, 5, 3, 6, 1, darken(o.jacket, 0.5)); break;
        case 'cap': F(g, 5, 2, 6, 2, o.hat || o.jacket); F(g, 4, 4, 8, 1, darken(o.hat || o.jacket, 0.25)); break;
        case 'helmet': F(g, 4, 1, 8, 5, o.helmet); F(g, 4, 6, 1, 3, o.helmet); F(g, 11, 6, 1, 3, o.helmet); F(g, 5, 1, 6, 1, lighten(o.helmet, 0.3)); break;
        case 'mohawk': F(g, 7, 0, 2, 3, hair); F(g, 5, 2, 6, 1, hD); break;
      }
    } else {
      switch (hs) {
        case 'bald': F(g, 5, 2, 6, 7, o.skin); F(g, 5, 2, 6, 1, lighten(o.skin, 0.2)); break;
        case 'hood': F(g, 4, 1, 8, 8, o.jacket); F(g, 5, 2, 6, 1, lighten(o.jacket, 0.2)); break;
        case 'helmet': F(g, 4, 1, 8, 8, o.helmet); F(g, 5, 1, 6, 1, lighten(o.helmet, 0.3)); break;
        case 'cap': F(g, 5, 2, 6, 7, hair); F(g, 5, 2, 6, 2, o.hat || o.jacket); break;
        case 'bob': F(g, 4, 2, 8, 8, hair); break;
        case 'long': F(g, 4, 2, 8, 10, hair); F(g, 5, 2, 6, 1, lighten(hair, 0.25)); break;
        case 'mohawk': F(g, 5, 2, 6, 7, hD); F(g, 7, 0, 2, 4, hair); break;
        default: F(g, 5, 2, 6, 7, hair); F(g, 5, 2, 6, 1, lighten(hair, 0.25)); px(g, 6, 1, hair); px(g, 9, 1, hair);
      }
    }
  }

  function renderHuman(o, dir, step, pose) {
    if (dir === 2) {
      const img = renderHuman(o, 1, step, pose);
      const m = G.mk(16, 22);
      m.g.translate(16, 0); m.g.scale(-1, 1); m.g.drawImage(img, 0, 0);
      return m.c;
    }
    const { c, g } = G.mk(16, 22);
    const sk = o.skin, skD = darken(sk, 0.2), jk = o.jacket, jH = lighten(jk, 0.2), jD = darken(jk, 0.35);
    const lA = step === 1 ? 1 : 0, lB = step === 3 ? 1 : 0;
    const big = !!o.big;
    const swing = pose === 'swing', lifting = pose === 'lift', cast = pose === 'cast';
    if (dir === 0 || dir === 3) {
      const back = dir === 3;
      const tx = big ? 3 : 4, tw = big ? 10 : 8;
      const lx1 = big ? 4 : 5, lx2 = big ? 9 : 8;
      // jambes
      [[lx1, lA], [lx2, lB]].forEach(([x, l]) => {
        const h = 6 - l;
        F(g, x, 16, 3, h, o.pants); F(g, x, 16, 1, h, lighten(o.pants, 0.12));
        F(g, x - (big ? 0 : 0), 16 + h - 2, 3, 2, o.boots); px(g, x + 1, 16 + h - 2, o.trim);
      });
      // coat long
      if (o.extra === 'coat') { F(g, tx, 16, tw, 4, jk); F(g, tx, 16, tw, 1, jH); F(g, 7, 16, 2, 4, jD); }
      // pack dos
      if (back && o.extra === 'pack') { F(g, 4, 10, 8, 6, darken(jk, 0.45)); F(g, 5, 11, 6, 1, o.trim); px(g, 11, 9, P.yellow); px(g, 11, 8, P.yellow); }
      // torse
      F(g, tx, 9, tw, 7, jk); F(g, tx, 9, 1, 7, jH); F(g, tx + tw - 1, 9, 1, 7, jD); F(g, tx, 15, tw, 1, jD);
      if (back) {
        F(g, 7, 10, 2, 5, o.trim); px(g, 7, 10, '#fff');
        if (o.extra === 'pack') { F(g, 4, 10, 8, 6, darken(jk, 0.45)); F(g, 5, 11, 6, 1, o.trim); }
      } else {
        F(g, 6, 9, 4, 1, o.trim); F(g, 7, 10, 2, 5, jD); px(g, 7, 13, o.trim); px(g, tx, 14, o.trim); px(g, tx + tw - 1, 14, o.trim);
        if (o.extra === 'apron') { F(g, 5, 11, 6, 6, '#d9d4ff'); F(g, 5, 11, 6, 1, '#fff'); F(g, 6, 14, 4, 1, '#b9b4e8'); }
        if (o.extra === 'coat') { F(g, 7, 10, 2, 9, '#ffffff'); px(g, tx + 1, 12, o.trim); px(g, tx + 2, 12, o.trim); px(g, tx + 1, 11, o.trim); px(g, tx + 1, 13, o.trim); }
      }
      // bras
      const ax1 = tx - 2, ax2 = tx + tw;
      if (lifting) {
        F(g, ax1, 4, 2, 7, jH); F(g, ax2, 4, 2, 7, jH); F(g, ax1, 3, 2, 1, sk); F(g, ax2, 3, 2, 1, sk);
      } else {
        const rl = swing && !back ? 9 : (swing && back ? 4 : 6);
        F(g, ax1, 10, 2, 6, jH); F(g, ax1, 16, 2, 1, sk);
        if (swing && back) { F(g, ax2, 6, 2, 10, jH); F(g, ax2, 5, 2, 1, sk); } else { F(g, ax2, 10, 2, rl, jH); F(g, ax2, 10 + rl, 2, 1, sk); }
        if (cast) { F(g, ax2, 8, 2, 6, jH); F(g, ax2, 7, 2, 1, sk); }
      }
      // tête
      F(g, 5, 3, 6, 6, back ? (o.hairStyle === 'bald' ? sk : o.hair) : sk);
      if (!back) {
        F(g, 5, 8, 6, 1, skD);
        headStyle(g, o, 'front');
        if (o.visor) { F(g, 5, 5, 6, 2, o.visor); px(g, 6, 5, '#ffffff'); px(g, 5, 7, darken(o.visor, 0.4)); px(g, 10, 5, lighten(o.visor, 0.5)); }
        else { px(g, 6, 5, '#0a0816'); px(g, 9, 5, '#0a0816'); px(g, 6, 6, skD); px(g, 9, 6, skD); px(g, 7, 7, skD); px(g, 8, 7, skD); }
        if (lifting) { F(g, 7, 7, 2, 1, '#0a0816'); }
      } else headStyle(g, o, 'back');
    } else {
      // vue de profil, regard à gauche
      const lg = [[5 + (step === 1 ? -1 : step === 3 ? 1 : 0), lA], [7 + (step === 1 ? 1 : step === 3 ? -1 : 0), lB]];
      lg.forEach(([x, l], i) => {
        const h = 6 - l;
        F(g, x, 16, 3, h, i ? darken(o.pants, 0.25) : o.pants);
        F(g, x - (i ? 0 : 1), 16 + h - 2, 4, 2, o.boots);
      });
      if (o.extra === 'coat') { F(g, 5, 16, 6, 4, jk); F(g, 5, 16, 1, 4, o.trim); }
      if (o.extra === 'pack') { F(g, 9, 9, 4, 7, darken(jk, 0.45)); F(g, 10, 10, 2, 1, o.trim); px(g, 12, 8, P.yellow); px(g, 12, 7, P.yellow); }
      F(g, 5, 9, 6, 7, jk); F(g, 5, 9, 1, 7, o.trim); F(g, 5, 15, 6, 1, jD); F(g, 10, 9, 1, 7, jD);
      if (o.extra === 'apron') { F(g, 5, 11, 3, 6, '#d9d4ff'); }
      if (big) { F(g, 4, 10, 8, 5, jk); F(g, 4, 10, 1, 5, o.trim); }
      // bras avant
      if (swing) { F(g, 2, 11, 6, 2, jH); F(g, 1, 11, 1, 2, sk); }
      else if (cast) { F(g, 2, 10, 6, 2, jH); F(g, 1, 10, 1, 2, sk); }
      else { F(g, 6, 10, 3, 5, jH); F(g, 6, 15, 3, 1, sk); }
      // tête
      F(g, 5, 3, 6, 6, sk); F(g, 4, 6, 1, 1, sk); F(g, 5, 8, 6, 1, skD);
      F(g, 9, 3, 2, 6, o.hairStyle === 'bald' ? sk : (o.hairStyle === 'helmet' ? o.helmet : (o.hairStyle === 'hood' ? jk : o.hair)));
      headStyle(g, o, 'front');
      F(g, 9, 3, 3, 6, (o.hairStyle === 'bald') ? sk : (o.hairStyle === 'helmet' ? o.helmet : (o.hairStyle === 'hood' ? jk : o.hair)));
      F(g, 5, 4, 4, 5, sk);
      if (o.hairStyle === 'long' || o.hairStyle === 'bob') F(g, 9, 3, 3, o.hairStyle === 'long' ? 9 : 6, o.hair);
      if (o.visor) { F(g, 4, 5, 5, 2, o.visor); px(g, 5, 5, '#fff'); }
      else { px(g, 6, 5, '#0a0816'); px(g, 5, 7, skD); }
      if (o.hairStyle === 'helmet') { F(g, 5, 1, 7, 4, o.helmet); F(g, 5, 1, 6, 1, lighten(o.helmet, 0.3)); if (o.visor) F(g, 4, 5, 5, 2, o.visor); }
      if (o.hairStyle === 'hood') { F(g, 4, 1, 8, 4, jk); F(g, 5, 4, 4, 1, darken(jk, 0.5)); F(g, 9, 4, 3, 5, jk); if (o.visor) F(g, 4, 5, 5, 2, o.visor); }
    }
    return c;
  }

  S.human = function (name) {
    const o = typeof name === 'string' ? S.PAL[name] : name;
    const cache = {};
    return {
      o,
      get(dir, step, pose) {
        const k = dir + '|' + step + '|' + (pose || '');
        return cache[k] || (cache[k] = renderHuman(o, dir, step || 0, pose || ''));
      },
    };
  };
  const sheets = {};
  S.sheet = (name) => sheets[name] || (sheets[name] = S.human(name));

  // ------------------------------------------------------------------ icônes 16x16
  const IC = {};
  IC.cell2 = (g) => { F(g, 4, 3, 8, 1, P.mag); F(g, 3, 4, 10, 7, P.mag); F(g, 4, 11, 8, 1, P.mag); F(g, 4, 4, 3, 2, '#ffb3f0'); F(g, 11, 6, 1, 4, P.magD); F(g, 5, 11, 6, 1, P.magD); };
  IC.cell1 = (g) => { F(g, 4, 3, 8, 1, '#3a1a5a'); F(g, 3, 4, 10, 7, '#2a1244'); F(g, 4, 11, 8, 1, '#3a1a5a'); F(g, 4, 3, 4, 1, P.mag); F(g, 3, 4, 5, 7, P.mag); F(g, 4, 11, 4, 1, P.mag); F(g, 4, 4, 3, 2, '#ffb3f0'); };
  IC.cell0 = (g) => { F(g, 4, 3, 8, 1, '#5b2bb0'); F(g, 3, 4, 1, 7, '#5b2bb0'); F(g, 12, 4, 1, 7, '#5b2bb0'); F(g, 4, 11, 8, 1, '#5b2bb0'); F(g, 4, 4, 8, 7, '#1a0f33'); };
  IC.frag = (g) => { F(g, 4, 3, 8, 1, P.mag); F(g, 3, 4, 10, 7, '#2a1244'); F(g, 4, 11, 8, 1, P.mag); F(g, 3, 4, 5, 7, P.mag); F(g, 4, 3, 4, 1, P.mag); F(g, 4, 11, 4, 1, P.mag); px(g, 5, 5, '#fff'); F(g, 8, 4, 1, 7, '#fff'); };
  IC.cellfull = (g) => { F(g, 3, 1, 10, 1, P.mag); F(g, 1, 2, 14, 11, P.mag); F(g, 3, 13, 10, 1, P.mag); F(g, 3, 3, 5, 3, '#ffb3f0'); F(g, 11, 6, 2, 6, P.magD); F(g, 4, 12, 8, 1, P.magD); F(g, 6, 5, 4, 5, '#fff'); F(g, 7, 6, 2, 3, P.mag); };
  IC.credit = (g) => { G.disc(g, 8, 8, 5, P.yellow); G.disc(g, 8, 8, 3, '#b58a00'); F(g, 6, 6, 4, 1, P.yellow); F(g, 6, 6, 1, 4, P.yellow); F(g, 6, 9, 4, 1, P.yellow); px(g, 5, 5, '#fff'); };
  IC.energy = (g) => { g.fillStyle = P.cyan; g.beginPath(); g.moveTo(9, 1); g.lineTo(4, 9); g.lineTo(7, 9); g.lineTo(6, 15); g.lineTo(12, 6); g.lineTo(8, 6); g.closePath(); g.fill(); px(g, 8, 3, '#fff'); px(g, 7, 5, '#fff'); };
  IC.bomb = (g) => { G.disc(g, 8, 10, 5, '#1a1636'); G.disc(g, 8, 10, 4, '#2a2457'); px(g, 6, 8, '#7a72b8'); px(g, 7, 7, '#7a72b8'); F(g, 8, 4, 2, 2, '#524a8f'); px(g, 10, 3, P.orange); px(g, 11, 2, P.yellow); px(g, 9, 2, P.red); F(g, 5, 11, 6, 1, P.red); };
  IC.key = (g) => { G.disc(g, 8, 4, 3, P.yellow); G.disc(g, 8, 4, 1, '#05030c'); F(g, 7, 7, 2, 8, P.yellow); F(g, 9, 11, 3, 1, P.yellow); F(g, 9, 14, 2, 1, P.yellow); px(g, 6, 3, '#fff'); };
  IC.bkey = (g) => { G.disc(g, 8, 4, 4, P.mag); G.disc(g, 8, 4, 2, '#05030c'); F(g, 7, 8, 2, 7, P.mag); F(g, 9, 10, 4, 2, P.mag); F(g, 9, 13, 3, 2, P.mag); px(g, 5, 2, '#fff'); };
  IC.qkey = (g) => {
    g.fillStyle = P.cyan; g.beginPath(); g.moveTo(8, 0); g.lineTo(13, 6); g.lineTo(8, 15); g.lineTo(3, 6); g.closePath(); g.fill();
    g.fillStyle = P.mag; g.beginPath(); g.moveTo(8, 0); g.lineTo(13, 6); g.lineTo(8, 8); g.closePath(); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(8, 2); g.lineTo(6, 6); g.lineTo(8, 7); g.closePath(); g.fill();
  };
  IC.disruptor = (g) => { F(g, 2, 6, 10, 4, '#524a8f'); F(g, 11, 5, 3, 2, P.cyan); F(g, 3, 10, 3, 5, '#3a3370'); F(g, 3, 6, 10, 1, '#7a72b8'); px(g, 12, 5, '#fff'); F(g, 7, 7, 3, 2, P.cyan); };
  IC.hook = (g) => { F(g, 7, 6, 2, 9, '#7a72b8'); g.strokeStyle = P.lime; g.lineWidth = 2; g.beginPath(); g.arc(8, 5, 4, Math.PI * 0.1, Math.PI * 0.9, true); g.stroke(); F(g, 3, 2, 2, 3, P.lime); F(g, 11, 2, 2, 3, P.lime); F(g, 7, 13, 2, 2, P.orange); };
  IC.hack = (g) => { F(g, 2, 3, 12, 9, '#1a1636'); F(g, 3, 4, 10, 7, '#05030c'); F(g, 4, 5, 5, 1, P.lime); F(g, 4, 7, 7, 1, P.lime); F(g, 4, 9, 3, 1, P.lime); px(g, 11, 9, P.cyan); F(g, 6, 12, 4, 2, '#524a8f'); };
  IC.dash = (g) => { F(g, 3, 5, 6, 6, '#3a3370'); F(g, 3, 10, 9, 3, '#524a8f'); F(g, 3, 5, 6, 1, P.cyan); F(g, 10, 11, 4, 1, P.orange); F(g, 11, 13, 3, 1, P.yellow); px(g, 4, 6, '#fff'); };
  IC.sword = (g) => { g.strokeStyle = P.cyan; g.lineWidth = 3; g.beginPath(); g.moveTo(3, 13); g.lineTo(12, 3); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(3, 13); g.lineTo(12, 3); g.stroke(); F(g, 2, 11, 4, 2, '#7a72b8'); F(g, 1, 13, 3, 2, '#524a8f'); };
  IC.emp = (g) => { g.strokeStyle = P.violet; g.lineWidth = 1; [3, 5, 7].forEach((r) => { g.beginPath(); g.arc(8, 8, r, 0, 6.3); g.stroke(); }); G.disc(g, 8, 8, 1, '#fff'); };
  IC.card = (g) => { F(g, 2, 4, 12, 8, '#1a1636'); F(g, 2, 4, 12, 1, P.cyan); F(g, 3, 6, 4, 3, P.yellow); F(g, 8, 7, 5, 1, P.ash); F(g, 8, 9, 3, 1, P.ash); };
  IC.chip = (g) => { F(g, 4, 4, 8, 8, '#2a2457'); F(g, 5, 5, 6, 6, '#0a0816'); F(g, 6, 6, 4, 4, P.lime); for (let i = 0; i < 4; i++) { F(g, 5 + i * 2, 2, 1, 2, P.ash); F(g, 5 + i * 2, 12, 1, 2, P.ash); F(g, 2, 5 + i * 2, 2, 1, P.ash); F(g, 12, 5 + i * 2, 2, 1, P.ash); } };
  IC.battery = (g) => { F(g, 3, 4, 10, 10, '#2a2457'); F(g, 6, 2, 4, 2, P.ash); F(g, 4, 5, 8, 8, '#05030c'); F(g, 5, 6, 6, 6, P.cyan); F(g, 5, 6, 6, 2, '#aaf8ff'); };
  IC.medkit = (g) => { F(g, 2, 5, 12, 9, '#e8e4ff'); F(g, 5, 3, 6, 2, '#b9b4e8'); F(g, 7, 6, 2, 7, P.red); F(g, 5, 8, 6, 2, P.red); };
  IC.cog = (g) => { G.disc(g, 8, 8, 5, P.orange); G.disc(g, 8, 8, 2, '#05030c'); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; F(g, Math.round(8 + Math.cos(a) * 6) - 1, Math.round(8 + Math.sin(a) * 6) - 1, 2, 2, P.orange); } };
  IC.star = (g) => { g.fillStyle = P.yellow; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 3 : 7, a = -Math.PI / 2 + i * Math.PI / 5; g.lineTo(8 + Math.cos(a) * r, 8 + Math.sin(a) * r); } g.closePath(); g.fill(); };
  IC.lock = (g) => { F(g, 3, 7, 10, 8, P.slate); F(g, 4, 8, 8, 6, P.steel); F(g, 5, 3, 1, 5, P.ash); F(g, 10, 3, 1, 5, P.ash); F(g, 6, 2, 4, 1, P.ash); F(g, 7, 10, 2, 3, P.yellow); };
  S.icon = function (name) {
    return G.cached('icon|' + name, 16, 16, (g) => { (IC[name] || IC.star)(g); });
  };
  S.iconNames = Object.keys(IC);

  // ------------------------------------------------------------------ effets
  S.shadow = function (g, x, y, rw, rh, a) {
    g.fillStyle = 'rgba(0,0,0,' + (a === undefined ? 0.38 : a) + ')';
    g.beginPath(); g.ellipse(Math.round(x), Math.round(y), rw, rh, 0, 0, 6.2832); g.fill();
  };
  // lame de plasma : trait épais avec halo
  S.blade = function (g, x, y, ang, len, col, alpha) {
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    g.save();
    g.lineCap = 'round';
    g.globalAlpha = (alpha === undefined ? 1 : alpha) * 0.35; g.strokeStyle = col; g.lineWidth = 6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    g.globalAlpha = alpha === undefined ? 1 : alpha; g.lineWidth = 3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
    g.restore();
  };
  S.arc = function (g, x, y, r, a0, a1, col, w, alpha) {
    g.save();
    g.globalAlpha = alpha === undefined ? 1 : alpha;
    g.strokeStyle = col; g.lineWidth = w || 3; g.lineCap = 'round';
    g.beginPath(); g.arc(x, y, r, a0, a1); g.stroke();
    g.restore();
  };
  S.glow = function (g, x, y, r, col, a) {
    const img = G.lightSprite(col, r);
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a === undefined ? 0.6 : a;
    g.drawImage(img, Math.round(x - r), Math.round(y - r));
    g.restore();
  };
})();
