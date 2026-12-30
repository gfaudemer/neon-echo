/* NEON ECHO — menus : titre, options, emplacements de sauvegarde, game over, générique */
(function () {
  'use strict';
  const NE = window.NE, U = NE.U, G0 = NE.Gfx, P = G0.P, UI = NE.UI;
  const UW = UI.UW, UH = UI.UH;
  const GM = () => NE.Game;
  const AU = () => NE.Audio;
  const mod = (a, n) => ((a % n) + n) % n;
  const topIs = (m) => UI.modals[UI.modals.length - 1] === m;
  const fail = (e) => NE.reportError(e);

  // ------------------------------------------------------------------ outils communs
  // navigation commune des listes : met à jour m.sel et renvoie 'ok' | 'cancel' | null
  UI.listNav = function (m, n) {
    const In = NE.Input, nv = this.nav();
    if (nv.y) { m.sel = mod(m.sel + nv.y, n); AU().sfx('select'); }
    const pr = this.pointerRow(m);
    if (pr && typeof pr.id === 'number' && pr.id < n) {
      if (m.sel !== pr.id) { m.sel = pr.id; AU().sfx('select'); }
      if (pr.click) return 'ok';
    }
    if (m.age > 6) {
      if (In.confirm()) return 'ok';
      if (In.cancel()) return 'cancel';
    }
    return null;
  };
  UI.hintBar = function (extra) {
    const parts = ['↑↓ CHOISIR', this.keyName('interact') + ' VALIDER', this.keyName('item') + ' RETOUR'];
    if (extra) parts.push(extra);
    this.txt(parts.join('     '), UW / 2, UH - 26, { size: 12, col: P.ash, align: 'center', ls: 1 });
  };
  UI.dim = function (a) { this.g.fillStyle = 'rgba(3,2,12,' + a + ')'; this.g.fillRect(0, 0, UW, UH); };
  UI.gridBg = function (t) {
    const g = this.g;
    g.strokeStyle = 'rgba(0,240,255,.05)'; g.lineWidth = 1; g.beginPath();
    for (let x = 0; x < UW; x += 32) { g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, UH); }
    for (let y = mod(t * 0.3, 32); y < UH; y += 32) { g.moveTo(0, Math.floor(y) + 0.5); g.lineTo(UW, Math.floor(y) + 0.5); }
    g.stroke();
  };
  UI.heading = function (title, sub) {
    this.txt(title, UW / 2, 26, { size: 26, bold: true, col: '#ffffff', align: 'center', ls: 5, glow: 10, glowCol: P.cyan });
    if (sub) this.txt(sub, UW / 2, 62, { size: 13, col: P.ash, align: 'center' });
  };
  UI.note = function (m, text, col) { m.note = { text, col: col || P.cyan, t: 0 }; };
  UI.tickNote = function (m) { if (m.note && ++m.note.t > 170) m.note = null; };
  UI.drawNote = function (m) {
    const n = m.note;
    if (n) this.txt(n.text, UW / 2, UH - 52, { size: 14, bold: true, col: n.col, align: 'center', shadow: true, alpha: Math.min(1, (170 - n.t) / 30) });
  };

  // ------------------------------------------------------------------ décor de la ville (titre, générique)
  let SKY = null;
  function buildSky() {
    const defs = [
      { h: 240, col: '#2b1060', hi: 'rgba(190,140,255,.35)', win: ['#8a5cff', '#c9a6ff'], wp: 0.07, min: 30, max: 60, hmin: 120, hmax: 235, cell: 6 },
      { h: 200, col: '#170742', hi: 'rgba(0,240,255,.32)', win: ['#00f0ff', '#ff2bd6'], wp: 0.12, min: 34, max: 70, hmin: 90, hmax: 195, cell: 7 },
      { h: 150, col: '#09031f', hi: 'rgba(255,43,214,.5)', win: ['#ff2bd6', '#ffe94d', '#00f0ff'], wp: 0.16, min: 40, max: 84, hmin: 70, hmax: 148, cell: 8 },
    ];
    const W = 1536;
    const layers = defs.map((d, li) => {
      const o = G0.mk(W, d.h), g = o.g, r = U.rng(911 + li * 131);
      let x = 0;
      while (x < W) {
        let bw = Math.floor(d.min + r() * (d.max - d.min));
        if (x + bw > W - 14) bw = W - x;
        const bh = Math.floor(d.hmin + r() * (d.hmax - d.hmin)), by = d.h - bh;
        g.fillStyle = d.col; g.fillRect(x, by, bw, bh);
        g.fillStyle = d.hi; g.fillRect(x, by, bw, 1);
        g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(x, by, 1, bh);
        if (r() < 0.4) {
          const aw = Math.max(6, Math.floor(bw * 0.35)), ax = x + ((bw - aw) >> 1);
          g.fillStyle = d.col; g.fillRect(ax, by - 7, aw, 7); g.fillStyle = d.hi; g.fillRect(ax, by - 7, aw, 1);
        }
        if (r() < 0.3) { const ax = x + (bw >> 1); g.fillStyle = d.col; g.fillRect(ax, by - 26, 1, 26); g.fillStyle = '#ff2a4d'; g.fillRect(ax - 1, by - 27, 3, 2); }
        for (let wy = by + 5; wy < d.h - 4; wy += d.cell) {
          for (let wx = x + 4; wx < x + bw - 4; wx += d.cell) {
            if (r() < d.wp) { g.globalAlpha = 0.35 + r() * 0.55; g.fillStyle = d.win[Math.floor(r() * d.win.length)]; g.fillRect(wx, wy, d.cell - 3, d.cell - 4); }
          }
        }
        g.globalAlpha = 1;
        if (li === 2 && r() < 0.2) {
          const c = ['#ff2bd6', '#00f0ff', '#b6ff00', '#ffe94d'][Math.floor(r() * 4)], sy = by + 10 + Math.floor(r() * 20), sh = 24 + Math.floor(r() * 40);
          g.shadowColor = c; g.shadowBlur = 10; g.fillStyle = c; g.fillRect(x + bw - 7, sy, 3, sh); g.shadowBlur = 0;
        }
        x += bw;
      }
      return o.c;
    });
    const R = 92, sun = G0.mk(R * 2, R * 2), sg = sun.g, gr = sg.createLinearGradient(0, 0, 0, R * 2);
    gr.addColorStop(0, '#fff27a'); gr.addColorStop(0.5, '#ff8a4d'); gr.addColorStop(1, '#ff2bd6');
    sg.fillStyle = gr; sg.beginPath(); sg.arc(R, R, R, 0, Math.PI * 2); sg.fill();
    sg.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 9; i++) sg.fillRect(0, R + 6 + i * 11 + i * i * 0.5, R * 2, 1 + i * 0.85);
    SKY = { layers, sun: sun.c, R, W };
  }
  function traffic(g, t, y0, n, seed) {
    for (let i = 0; i < n; i++) {
      const dn = i % 2 ? 1 : -1, sp = (0.9 + U.hash(i, seed, 3) * 1.6) * dn;
      const x = mod(U.hash(i, seed, 9) * (UW + 200) + t * sp, UW + 200) - 100, y = y0 + (i % 3) * 14 + U.hash(i, seed, 4) * 6;
      const col = dn > 0 ? '#ff2bd6' : '#00f0ff', tail = 26 + U.hash(i, seed, 7) * 30;
      const gr = g.createLinearGradient(x, 0, x - dn * tail, 0);
      gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(Math.min(x, x - dn * tail), y, tail, 2);
      g.fillStyle = '#ffffff'; g.fillRect(x - (dn > 0 ? 1 : 0), y - 1, 2, 3);
    }
  }
  UI.titleBg = function (t, dawn) {
    if (!SKY) buildSky();
    const g = this.g;
    const sg = g.createLinearGradient(0, 0, 0, UH);
    if (dawn) { sg.addColorStop(0, '#16083a'); sg.addColorStop(0.5, '#7a1f7e'); sg.addColorStop(0.8, '#ff6a8a'); sg.addColorStop(1, '#ffc46a'); }
    else { sg.addColorStop(0, '#03010a'); sg.addColorStop(0.42, '#14052e'); sg.addColorStop(0.72, '#5a0f6e'); sg.addColorStop(1, '#c21fa6'); }
    g.fillStyle = sg; g.fillRect(0, 0, UW, UH);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i++) {
      g.globalAlpha = (dawn ? 0.25 : 0.7) * (0.5 + 0.5 * Math.sin(t * 0.04 + i * 1.7));
      g.fillRect(Math.floor(U.hash(i, 1, 5) * UW), Math.floor(U.hash(i, 2, 5) * UH * 0.55), 1, 1);
    }
    g.globalAlpha = 1;
    const sy = dawn ? 215 : 238;
    const hg = g.createRadialGradient(UW / 2, sy, SKY.R * 0.8, UW / 2, sy, SKY.R * 2.3);
    hg.addColorStop(0, 'rgba(255,43,214,.3)'); hg.addColorStop(1, 'rgba(255,43,214,0)');
    g.fillStyle = hg; g.fillRect(0, 0, UW, UH);
    g.drawImage(SKY.sun, UW / 2 - SKY.R, sy - SKY.R);
    const sp = [4, 9, 17];
    for (let li = 0; li < 3; li++) {
      const img = SKY.layers[li], off = Math.floor(mod(t * sp[li] / 60, SKY.W));
      for (let x = -off; x < UW; x += SKY.W) g.drawImage(img, x, UH - img.height);
      if (li === 0) {
        const fg = g.createLinearGradient(0, 230, 0, UH);
        fg.addColorStop(0, 'rgba(255,43,214,0)'); fg.addColorStop(1, 'rgba(255,43,214,.22)');
        g.fillStyle = fg; g.fillRect(0, 230, UW, UH - 230);
        traffic(g, t, 214, 7, 1);
      } else if (li === 1) traffic(g, t, 268, 8, 2);
    }
    g.strokeStyle = dawn ? 'rgba(255,255,255,.12)' : 'rgba(160,190,255,.22)'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i < 90; i++) {
      const v = 6 + (i % 5), x = mod(U.hash(i, 5, 2) * (UW + 80) - t * 1.6, UW + 80) - 20, y = mod(U.hash(i, 6, 2) * UH + t * v, UH + 20) - 10;
      g.moveTo(x, y); g.lineTo(x - 2, y + 9);
    }
    g.stroke();
    const bg = g.createLinearGradient(0, 290, 0, UH);
    bg.addColorStop(0, 'rgba(3,1,12,0)'); bg.addColorStop(1, 'rgba(3,1,12,.88)');
    g.fillStyle = bg; g.fillRect(0, 290, UW, UH - 290);
  };

  function drawLogo(cx, y, t, a) {
    const g = UI.g, size = 76, ls = 10;
    const wN = UI.measure('NEON', size, true) + 4 * ls, wE = UI.measure('ECHO', size, true) + 4 * ls, gapW = UI.measure(' ', size, true) + ls;
    const x0 = cx - (wN + gapW + wE) / 2, xe = x0 + wN + gapW;
    const glitch = mod(t, 220) > 206, jit = glitch ? (U.hash(t, 1, 8) - 0.5) * 14 : 0;
    const flick = Math.floor(t / 2) % 61 === 0 ? 0.35 : 1;
    UI.txt('NEON', x0 - 3 + jit, y, { size, bold: true, col: P.mag, ls, alpha: 0.55 * a });
    UI.txt('ECHO', xe + 3 + jit, y, { size, bold: true, col: P.cyan, ls, alpha: 0.55 * a * flick });
    UI.txt('NEON', x0 + jit, y, { size, bold: true, col: '#e8ffff', ls, glow: 18, glowCol: P.cyan, alpha: a });
    UI.txt('ECHO', xe + jit, y, { size, bold: true, col: '#ffe8fb', ls, glow: 18, glowCol: P.mag, alpha: a * flick });
    if (glitch) {
      for (let i = 0; i < 3; i++) {
        const by = y + Math.floor(U.hash(t, i, 11) * size), bh = 4 + Math.floor(U.hash(t, i, 12) * 14), dx = (U.hash(t, i, 13) - 0.5) * 60;
        g.save(); g.beginPath(); g.rect(0, by, UW, bh); g.clip();
        UI.txt('NEON', x0 + dx, y, { size, bold: true, col: i % 2 ? P.cyan : P.mag, ls });
        UI.txt('ECHO', xe + dx, y, { size, bold: true, col: i % 2 ? P.mag : P.cyan, ls });
        g.restore();
      }
    }
    UI.txt('PROTOCOLE ZÉRO', cx, y + 96, { size: 20, col: '#ffb8f0', align: 'center', ls: 14, glow: 6, glowCol: P.mag, alpha: a });
    g.globalAlpha = a * 0.8;
    g.fillStyle = P.cyan; g.fillRect(cx - 300, y + 107, 90, 1); g.fillRect(cx + 210, y + 107, 90, 1);
    g.fillStyle = P.mag; g.fillRect(cx - 214, y + 105, 4, 5); g.fillRect(cx + 210, y + 105, 4, 5);
    g.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ titre
  function slotTag(id) { return id === 'auto' ? 'AUTO' : 'SLOT ' + id.slice(4); }
  function titleRows(m) {
    const G = GM(), last = NE.Saves.latest(), rows = [];
    m.last = last;
    if (last) rows.push({ id: 'continue', label: 'CONTINUER', right: slotTag(last.id) + ' · ' + U.fmtTime(G.slotInfo(last.id).play) });
    rows.push({ id: 'new', label: 'NOUVELLE PARTIE' });
    if (last) rows.push({ id: 'load', label: 'CHARGER UNE PARTIE' });
    rows.push({ id: 'options', label: 'OPTIONS' });
    rows.push({ id: 'import', label: 'IMPORTER UN CODE' });
    m.rows = rows;
    m.sel = Math.min(m.sel, rows.length - 1);
  }
  UI.openTitle = function () {
    const m = { type: 'title', full: true, phase: AU().isReady() ? 'menu' : 'press', sel: 0, rows: [], last: null };
    m.update = updateTitle; m.draw = drawTitle;
    titleRows(m);
    return UI.push(m);
  };
  async function titleAct(m, id) {
    const G = GM();
    AU().sfx('confirm');
    if (id === 'continue') {
      if (!G.loadGame(m.last.id)) { AU().sfx('error'); UI.note(m, 'Sauvegarde illisible', P.red); titleRows(m); }
    } else if (id === 'new') {
      if (m.last) {
        const r = await UI.choose('Une partie est déjà enregistrée. La sauvegarde automatique sera remplacée dès votre première synchronisation. Pour conserver votre progression, utilisez un slot manuel.', ['Nouvelle partie', 'Retour'], { cancel: 1 });
        if (r !== 0) return;
      }
      G.newGame();
    } else if (id === 'load') { await UI.loadMenu(); titleRows(m); }
    else if (id === 'options') await UI.openOptions();
    else if (id === 'import') { await UI.importMenu(); titleRows(m); }
  }
  function updateTitle(m) {
    const In = NE.Input;
    UI.tickNote(m);
    if (m.phase === 'press') {
      if (m.age > 12 && (In.anyPressed || UI.tap())) {
        AU().init(); AU().resume(); AU().music('title'); AU().sfx('confirm');
        m.phase = 'menu';
      }
      return;
    }
    if (UI.listNav(m, m.rows.length) === 'ok') titleAct(m, m.rows[m.sel].id).catch(fail);
  }
  function drawTitle(m) {
    const g = UI.g, t = UI.t;
    UI.titleBg(t);
    drawLogo(UW / 2, 30, t, Math.min(1, m.age / 40));
    if (!topIs(m)) return;
    if (m.phase === 'press') {
      const touch = NE.Input.lastDevice === 'touch';
      UI.txt(touch ? 'TOUCHEZ L’ÉCRAN' : 'APPUYEZ SUR UNE TOUCHE', UW / 2, 318, { size: 18, bold: true, col: '#ffffff', align: 'center', ls: 5, glow: 10, glowCol: P.cyan, alpha: 0.55 + 0.45 * Math.sin(t * 0.09) });
    } else {
      const n = m.rows.length, w = 330, h = n * 36 + 20, x = (UW - w) / 2, y = 190;
      UI.panel(x, y, w, h, { col: P.cyanD, fill: 'rgba(5,3,18,.8)' });
      m.rows.forEach((r, i) => UI.row(x + 12, y + 10 + i * 36, w - 24, 34, r.label, i === m.sel, { id: i, right: r.right, size: 17 }));
      UI.hintBar();
    }
    if (!NE.Store.available) UI.txt('⚠ STOCKAGE LOCAL INDISPONIBLE — la progression ne sera pas conservée', UW / 2, UH - 50, { size: 12, bold: true, col: P.red, align: 'center' });
    UI.drawNote(m);
    UI.txt('Jeu original · 100 % navigateur · sauvegardes dans le localStorage', 14, UH - 16, { size: 10, col: 'rgba(200,190,255,.45)' });
    UI.txt('v1.0', UW - 14, UH - 16, { size: 10, col: 'rgba(200,190,255,.45)', align: 'right' });
    g.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ options
  const OPT_ROWS = [
    { k: 'music', label: 'Musique', type: 'slider' },
    { k: 'sfx', label: 'Effets sonores', type: 'slider' },
    { k: 'crt', label: 'Filtre CRT (lignes de balayage)', type: 'toggle', fx: () => NE.applyCrt && NE.applyCrt() },
    { k: 'bloom', label: 'Halo lumineux (bloom)', type: 'toggle' },
    { k: 'rain', label: 'Pluie', type: 'toggle' },
    { k: 'shake', label: 'Secousses d’écran', type: 'toggle' },
    { k: 'intScale', label: 'Pixels entiers (image plus nette)', type: 'toggle', fx: () => NE.applyLayout && NE.applyLayout() },
    { k: 'autosave', label: 'Sauvegarde automatique', type: 'toggle' },
    { k: 'hints', label: 'Indices d’interaction', type: 'toggle' },
    { k: 'minimap', label: 'Mini-carte des donjons', type: 'toggle' },
  ];
  const OPT_X = 84, OPT_W = 600, OPT_Y = 92, OPT_H = 30, BAR_W = 170;
  function optVal(o) { const v = NE.Settings[o.k]; return v === undefined ? (o.type === 'slider' ? 1 : true) : v; }
  function optSet(o, v) {
    NE.Settings[o.k] = v;
    if (o.k === 'music' || o.k === 'sfx') AU().applyVolumes();
    if (o.fx) o.fx();
    NE.saveSettings();
    AU().sfx('select');
  }
  function optStep(o, dir) {
    if (o.type === 'slider') optSet(o, U.clamp(Math.round((optVal(o) + dir * 0.1) * 10) / 10, 0, 1));
    else optSet(o, dir === 0 ? !optVal(o) : dir > 0);
  }
  // met à jour le volet d'options d'une fenêtre m (m.osel = ligne choisie) ; nv = résultat de UI.nav()
  UI.optionsUpdate = function (m, nv) {
    const n = OPT_ROWS.length, In = NE.Input;
    if (nv.y) { m.osel = mod(m.osel + nv.y, n); AU().sfx('select'); }
    if (nv.x) optStep(OPT_ROWS[m.osel], nv.x);
    if (m.age > 6 && In.confirm()) { const o = OPT_ROWS[m.osel]; if (o.type === 'toggle') optStep(o, 0); }
    const pr = this.pointerRow(m);
    if (pr && typeof pr.id === 'number') {
      m.osel = pr.id;
      if (pr.click) {
        const o = OPT_ROWS[pr.id], bx = OPT_X + OPT_W - 18 - BAR_W;
        if (o.type === 'slider') { if (this.ptr.x >= bx - 6) optSet(o, U.clamp(Math.round((this.ptr.x - bx) / BAR_W * 10) / 10, 0, 1)); } else optStep(o, 0);
      }
    }
  };
  UI.optionsDraw = function (m, y0) {
    const g = this.g;
    OPT_ROWS.forEach((o, i) => {
      const y = y0 + i * OPT_H, sel = i === m.osel;
      this.row(OPT_X, y, OPT_W, OPT_H - 3, o.label, sel, { id: i, size: 15 });
      const rx = OPT_X + OPT_W - 18;
      if (o.type === 'slider') {
        const v = optVal(o), bx = rx - BAR_W;
        this.bar(bx, y + 8, BAR_W, 12, v, sel ? P.cyan : P.cyanD);
        this.txt(Math.round(v * 100) + '%', bx - 10, y + 6, { size: 14, col: sel ? '#fff' : P.ash, align: 'right' });
      } else {
        const on = !!optVal(o);
        this.txt(on ? '[ OUI ]' : '[ NON ]', rx, y + 6, { size: 14, bold: true, col: on ? P.lime : P.ash, align: 'right' });
      }
    });
    g.globalAlpha = 1;
  };
  UI.openOptions = function () {
    return new Promise((resolve) => {
      const m = { type: 'options', full: true, osel: 0, resolve };
      m.update = (q) => {
        const nv = UI.nav();
        UI.optionsUpdate(q, nv);
        if (q.age > 6 && NE.Input.cancel()) { AU().sfx('cancel'); UI.pop(q); q.resolve(); }
      };
      m.draw = (q) => {
        UI.dim(0.9); UI.gridBg(UI.t);
        UI.heading('OPTIONS', 'Les réglages sont enregistrés automatiquement.');
        UI.optionsDraw(q, OPT_Y);
        UI.hintBar('←→ RÉGLER');
      };
      UI.push(m);
    });
  };

  // ------------------------------------------------------------------ emplacements de sauvegarde
  function fmtDate(t) {
    if (!t) return '';
    const d = new Date(t), p = U.pad2;
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function drawSlotRow(m, i, x, y, w, h, id, info, sel, ro) {
    const g = UI.g;
    if (!ro) UI.hits.push({ m, id: i, x, y, w, h });
    UI.chamfer(g, x, y, w, h, 8);
    g.fillStyle = sel ? 'rgba(0,240,255,.12)' : 'rgba(10,6,30,.75)'; g.fill();
    g.strokeStyle = sel ? P.cyan : (ro ? '#2c2756' : '#3a3370'); g.lineWidth = sel ? 2 : 1; g.stroke();
    const name = id === 'auto' ? 'AUTO' : 'SLOT ' + id.slice(4);
    UI.txt(name, x + 18, y + 12, { size: 18, bold: true, col: sel ? P.cyan : (ro ? '#6a63a0' : P.frost) });
    if (info.empty) { UI.txt('— EMPLACEMENT VIDE —', x + 150, y + h / 2 - 8, { size: 15, col: '#5a5290' }); return; }
    UI.txt(info.map, x + 150, y + 11, { size: 16, bold: true, col: ro ? '#9a94d0' : '#ffffff' });
    const l2 = 'TEMPS ' + U.fmtTime(info.play) + '   VIE ' + info.maxHp / 2 + '   FRAGMENTS ' + (info.frags % 4) + '/4   ¢ ' + info.cr;
    UI.txt(l2, x + 150, y + h - 28, { size: 12, col: ro ? '#6a63a0' : P.ash });
    UI.txt(fmtDate(info.date), x + w - 16, y + 12, { size: 13, col: P.ash, align: 'right' });
    if (info.won) UI.txt('★ TERMINÉ', x + w - 16, y + h - 28, { size: 12, bold: true, col: P.yellow, align: 'right' });
    else if (ro) UI.txt('automatique', x + w - 16, y + h - 28, { size: 12, col: '#6a63a0', align: 'right' });
  }
  function refreshSlots(m) {
    const G = GM();
    m.infos = m.ids.map((id) => G.slotInfo(id));
    m.xinfos = m.extra.map((id) => G.slotInfo(id));
  }
  async function pickSlot(m) {
    const id = m.ids[m.sel], info = m.infos[m.sel];
    const r = await m.o.onPick(id, info, m);
    refreshSlots(m);
    if (r) { UI.pop(m); m.resolve(r); }
  }
  async function eraseSlot(m) {
    const id = m.ids[m.sel];
    if (m.infos[m.sel].empty) return;
    const r = await UI.choose('Effacer définitivement ' + slotTag(id) + ' ?', ['Effacer', 'Annuler'], { cancel: 1 });
    if (r !== 0) return;
    NE.Saves.del(id); AU().sfx('hackfail');
    refreshSlots(m); UI.note(m, slotTag(id) + ' effacé', P.orange);
  }
  function updateSlots(m) {
    UI.tickNote(m);
    const act = UI.listNav(m, m.ids.length);
    if (act === 'cancel') { AU().sfx('cancel'); UI.pop(m); m.resolve(undefined); }
    else if (act === 'ok') pickSlot(m).catch(fail);
    else if (m.o.del && m.age > 6 && NE.Input.pressed('cycle')) eraseSlot(m).catch(fail);
  }
  function drawSlots(m) {
    UI.dim(0.9); UI.gridBg(UI.t);
    UI.heading(m.o.title, m.o.sub);
    const rh = 70, gap = 8, w = 600, x = (UW - w) / 2;
    let y = 94;
    m.ids.forEach((id, i) => { drawSlotRow(m, i, x, y, w, rh, id, m.infos[i], i === m.sel, false); y += rh + gap; });
    m.extra.forEach((id, i) => { drawSlotRow(m, -1, x, y + 4, w, rh - 8, id, m.xinfos[i], false, true); y += rh; });
    UI.drawNote(m);
    UI.hintBar(m.o.del ? UI.keyName('cycle') + ' EFFACER' : '');
    if (!NE.Store.available) UI.txt('⚠ stockage local indisponible : rien ne survivra au rechargement de la page', UW / 2, UH - 46, { size: 12, bold: true, col: P.red, align: 'center' });
  }
  // o : { title, sub, slots, extra, del, onPick(id, info, m) → objet pour fermer / faux pour rester }
  UI.slotMenu = function (o) {
    return new Promise((resolve) => {
      const m = { type: 'slots', full: true, o, ids: o.slots, extra: o.extra || [], sel: 0, resolve, note: null };
      refreshSlots(m);
      m.update = updateSlots; m.draw = drawSlots;
      UI.push(m);
    });
  };
  async function confirmOverwrite(info) {
    if (info.empty) return true;
    return (await UI.choose('Écraser la sauvegarde existante ?', ['Écraser', 'Annuler'], { cancel: 1 })) === 0;
  }
  UI.saveMenu = function (pad) {
    const G = GM();
    return UI.slotMenu({
      title: pad ? 'TERMINAL DE SAUVEGARDE' : 'SAUVEGARDER LA PARTIE',
      sub: pad ? 'Santé et énergie restaurées. Choisissez un emplacement.' : 'Choisissez un emplacement. La sauvegarde automatique reste active.',
      slots: NE.Saves.SLOTS, extra: ['auto'],
      async onPick(id, info, m) {
        if (!(await confirmOverwrite(info))) return null;
        if (G.save(id, !pad)) { AU().sfx('save'); return { saved: true, id }; }
        AU().sfx('error'); UI.note(m, 'Échec : stockage local plein ou indisponible', P.red);
        return null;
      },
    });
  };
  UI.loadMenu = function () {
    const G = GM();
    return UI.slotMenu({
      title: 'CHARGER UNE PARTIE', sub: 'Choisissez la sauvegarde à restaurer.', slots: NE.Saves.ALL, del: true,
      async onPick(id, info, m) {
        if (info.empty) { AU().sfx('error'); UI.note(m, 'Emplacement vide', P.orange); return null; }
        if (G.mode === 'play') {
          const r = await UI.choose('Charger cette sauvegarde ? La progression non sauvegardée sera perdue.', ['Charger', 'Annuler'], { cancel: 1 });
          if (r !== 0) return null;
        }
        if (!G.loadGame(id)) { AU().sfx('error'); UI.note(m, 'Sauvegarde illisible', P.red); return null; }
        return { loaded: true, id };
      },
    });
  };
  UI.exportMenu = function () {
    const G = GM();
    return UI.slotMenu({
      title: 'EXPORTER UN CODE', sub: 'Le code (texte) permet de transférer une sauvegarde vers un autre navigateur.', slots: NE.Saves.ALL,
      async onPick(id, info, m) {
        if (info.empty) { AU().sfx('error'); UI.note(m, 'Emplacement vide', P.orange); return null; }
        AU().sfx('confirm');
        G.exportSave(id);
        UI.note(m, 'Code copié dans le presse-papiers (si autorisé)', P.cyan);
        return null;
      },
    });
  };
  UI.importMenu = function () {
    const G = GM();
    return UI.slotMenu({
      title: 'IMPORTER UN CODE', sub: 'Choisissez l’emplacement qui recevra la sauvegarde collée.', slots: NE.Saves.SLOTS,
      async onPick(id, info, m) {
        if (!(await confirmOverwrite(info))) return null;
        if (G.importSave(id)) { AU().sfx('save'); UI.note(m, 'Code importé dans ' + slotTag(id), P.lime); }
        else { AU().sfx('error'); UI.note(m, 'Code absent ou invalide', P.red); }
        return null;
      },
    });
  };

  // ------------------------------------------------------------------ game over
  UI.openGameOver = function () {
    const m = { type: 'gameover', full: true, sel: 0, rows: ['REPRENDRE AU DERNIER POINT', 'CHARGER UNE SAUVEGARDE', 'RETOUR AU TITRE'] };
    m.update = (q) => {
      if (q.age < 50) return;
      const act = UI.listNav(q, q.rows.length);
      if (act !== 'ok') return;
      AU().sfx('confirm');
      if (q.sel === 0) { UI.pop(q); GM().respawn(); }
      else if (q.sel === 1) UI.loadMenu().catch(fail);
      else GM().toTitle();
    };
    m.draw = (q) => {
      const g = UI.g, t = UI.t, a = Math.min(1, q.age / 45);
      g.fillStyle = 'rgba(14,0,8,' + (0.92 * a).toFixed(3) + ')'; g.fillRect(0, 0, UW, UH);
      g.fillStyle = 'rgba(255,42,77,.07)';
      for (let i = 0; i < 14; i++) g.fillRect(0, mod(U.hash(i, 3, 4) * UH + t * (0.4 + (i % 3) * 0.3), UH), UW, 2 + (i % 3));
      UI.scan(0, 0, UW, UH, 0.18);
      const off = q.age % 90 > 80 ? U.hash(q.age, 2, 3) * 12 - 6 : 0;
      UI.txt('SIGNAL PERDU', UW / 2 - 3 + off, 70, { size: 60, bold: true, col: P.cyan, align: 'center', ls: 8, alpha: 0.5 * a });
      UI.txt('SIGNAL PERDU', UW / 2 + 3 - off, 70, { size: 60, bold: true, col: P.mag, align: 'center', ls: 8, alpha: 0.5 * a });
      UI.txt('SIGNAL PERDU', UW / 2, 70, { size: 60, bold: true, col: '#ff5a74', align: 'center', ls: 8, glow: 16, glowCol: P.red, alpha: a });
      UI.txt('La connexion avec votre implant a été interrompue.', UW / 2, 146, { size: 15, col: '#ffb0c0', align: 'center', alpha: a });
      const st = GM().state;
      if (st) UI.txt('DÉFAITES : ' + st.stats.deaths, UW / 2, 172, { size: 13, col: P.ash, align: 'center', ls: 3, alpha: a });
      if (q.age >= 50) {
        const w = 360, x = (UW - w) / 2, y = 214;
        UI.panel(x, y, w, q.rows.length * 40 + 20, { col: P.red, fill: 'rgba(20,0,10,.85)' });
        q.rows.forEach((r, i) => UI.row(x + 12, y + 10 + i * 40, w - 24, 38, r, i === q.sel, { id: i }));
        UI.hintBar();
      }
    };
    return UI.push(m);
  };

  // ------------------------------------------------------------------ générique de fin
  UI.ending = function () {
    return new Promise((resolve) => {
      const G = GM(), st = G.state, s = st.stats, pl = st.player;
      const L = [
        ['T', 'NEON ECHO'], ['H', 'PROTOCOLE ZÉRO'], ['', ''],
        ['P', 'Zéro est tombé. Les réseaux de Meridian-7 respirent à nouveau.'],
        ['P', 'Le Consortium Helix n’est plus qu’un nom dans les archives.'],
        ['P', 'Dans les Bas-Fonds, les enseignes se rallument une à une.'],
        ['', ''], ['H', 'BILAN DE MISSION'],
        ['S', 'Temps de jeu|' + UI.fmtTime(st.play)],
        ['S', 'Défaites|' + s.deaths],
        ['S', 'Machines neutralisées|' + s.kills],
        ['S', 'Synchronisations|' + s.saves],
        ['S', 'Cellules vitales|' + pl.maxHp / 2],
        ['S', 'Crédits|' + pl.cr],
        ['', ''], ['H', 'DISTRIBUTION'],
        ['S', 'Vex|coureur des Bas-Fonds'], ['S', 'ECHO|implant IA'], ['S', 'Doc Mira|clinique des Bas-Fonds'],
        ['S', 'Glitch|pirate des réseaux'], ['S', 'Brask|marchand'], ['S', 'Vieux Tomo|barman'],
        ['S', 'Directeur Helix|Consortium Helix'], ['S', 'ZÉRO|intelligence centrale'],
        ['', ''], ['H', 'FABRICATION'],
        ['P', 'Graphismes : dessinés en code, pixel par pixel'],
        ['P', 'Musique et sons : synthétisés en direct (WebAudio)'],
        ['P', 'Moteur : JavaScript + Canvas, sans aucune dépendance'],
        ['P', 'Sauvegardes : localStorage de votre navigateur'],
        ['', ''], ['H', 'MERCI D’AVOIR JOUÉ'], ['', ''],
      ];
      const hh = { T: 70, H: 44, P: 26, S: 26, '': 20 };
      let total = 0;
      for (const l of L) total += hh[l[0]];
      const m = { type: 'ending', full: true, y: UH + 10, L, hh, total, done: false };
      m.update = (q) => {
        if (!q.done) {
          q.y -= NE.Input.held('interact') || NE.Input.held('sword') ? 2.4 : 0.6;
          if (q.y + q.total < UH * 0.62) q.done = true;
        } else if (q.age > 30 && (NE.Input.confirm() || UI.tap())) { AU().sfx('confirm'); UI.pop(q); resolve(); }
      };
      m.draw = (q) => {
        const t = UI.t;
        UI.titleBg(t, true); UI.dim(0.62);
        let y = q.y;
        for (const [k, s2] of q.L) {
          const h = q.hh[k];
          if (y > -h && y < UH) {
            if (k === 'T') UI.txt(s2, UW / 2, y, { size: 56, bold: true, col: '#ffffff', align: 'center', ls: 10, glow: 16, glowCol: P.cyan });
            else if (k === 'H') UI.txt(s2, UW / 2, y + 6, { size: 22, bold: true, col: P.mag, align: 'center', ls: 6, glow: 8 });
            else if (k === 'P') UI.txt(s2, UW / 2, y, { size: 16, col: '#e8f4ff', align: 'center', shadow: true });
            else if (k === 'S') {
              const [a, b] = s2.split('|');
              UI.txt(a, UW / 2 - 14, y, { size: 16, col: P.cyan, align: 'right', shadow: true });
              UI.txt(b, UW / 2 + 14, y, { size: 16, bold: true, col: '#ffffff', shadow: true });
            }
          }
          y += h;
        }
        if (q.done && Math.floor(t / 30) % 2 === 0) UI.txt(UI.keyName('interact') + ' — RETOUR AU TITRE', UW / 2, UH - 40, { size: 16, bold: true, col: '#ffffff', align: 'center', ls: 3, glow: 8, glowCol: P.cyan });
        else if (!q.done) UI.txt('MAINTENIR ' + UI.keyName('interact') + ' : ACCÉLÉRER', UW - 14, UH - 20, { size: 10, col: 'rgba(255,255,255,.4)', align: 'right' });
      };
      UI.push(m);
    });
  };
})();
