/* NEON ECHO — pause (équipement, carte, journal, options, système), boutique et minijeu de piratage */
(function () {
  'use strict';
  const NE = window.NE, U = NE.U, P = NE.Gfx.P, S = NE.Spr, UI = NE.UI;
  const UW = UI.UW, UH = UI.UH, TS = 16;
  const GM = () => NE.Game;
  const AU = () => NE.Audio;
  const mod = (a, n) => ((a % n) + n) % n;
  const fail = (e) => NE.reportError(e);
  const FILL = 'rgba(6,4,22,.88)';

  const TABS = [
    { id: 'items', label: 'ÉQUIPEMENT' }, { id: 'map', label: 'CARTE' }, { id: 'log', label: 'JOURNAL' },
    { id: 'opt', label: 'OPTIONS' }, { id: 'sys', label: 'SYSTÈME' },
  ];
  const GRID = [
    { id: 'disruptor', name: 'Disrupteur', icon: 'disruptor', own: (it) => it.disruptor, eq: true, desc: 'Tire des salves de plasma à distance. Chaque tir coûte 1 énergie ; elle se recharge toute seule.' },
    { id: 'bombs', name: 'Bombes EMP', icon: 'bomb', own: (it) => it.bombs, eq: true, desc: 'Une charge qui détruit caisses et murs fissurés, et blesse tout ce qui est proche.' },
    { id: 'hook', name: 'Grappin', icon: 'hook', own: (it) => it.hook, eq: true, desc: 'S’accroche aux balises jaunes pour franchir les gouffres. Étourdit aussi les ennemis.' },
    { id: 'emp', name: 'Impulsion EMP', icon: 'emp', own: (it) => it.hack, eq: true, desc: 'Coûte 4 énergie. Désactive pendant quelques secondes les machines qui vous entourent.' },
    { id: 'hack', name: 'Module Hack', icon: 'hack', own: (it) => it.hack, eq: false, desc: 'Passif : permet de pirater les terminaux chiffrés répartis dans la ville.' },
    { id: 'dash', name: 'Propulseurs', icon: 'dash', own: (it) => it.dash, eq: false, desc: 'Touche DASH : une esquive éclair, invulnérable, qui franchit les gouffres étroits.' },
  ];

  // ------------------------------------------------------------------ ouverture / fermeture
  UI.openPause = function (tab) {
    const st = GM().state.player;
    const m = { type: 'pause', full: true, tab: Math.max(0, TABS.findIndex((t) => t.id === tab)), isel: 0, osel: 0, sel: 0, msg: null };
    m.isel = Math.max(0, GRID.findIndex((it) => it.id === st.sel));
    m.update = updatePause; m.draw = drawPause;
    return UI.push(m);
  };
  function closePause(m) { AU().sfx('cancel'); UI.pop(m); }
  function setTab(m, i) { m.tab = mod(i, TABS.length); AU().sfx('select'); }
  function say(m, text, col) { m.msg = { text, col: col || P.cyan, t: 150 }; }

  function sysRows() {
    const G = GM();
    return [
      { id: 'resume', label: 'REPRENDRE LA PARTIE' },
      { id: 'save', label: 'SAUVEGARDER', dis: !!G.boss, right: G.boss ? 'indisponible en combat' : '' },
      { id: 'load', label: 'CHARGER UNE PARTIE' },
      { id: 'export', label: 'EXPORTER UN CODE' },
      { id: 'import', label: 'IMPORTER UN CODE' },
      { id: 'title', label: 'RETOUR AU TITRE' },
    ];
  }
  async function sysAct(m, id) {
    const G = GM();
    if (id === 'resume') { closePause(m); return; }
    AU().sfx('confirm');
    if (id === 'save') {
      if (G.boss) { AU().sfx('error'); return; }
      const r = await UI.saveMenu(null);
      if (r && r.saved) say(m, 'Partie sauvegardée — ' + (r.id === 'auto' ? 'AUTO' : 'SLOT ' + r.id.slice(4)), P.lime);
    } else if (id === 'load') await UI.loadMenu();
    else if (id === 'export') await UI.exportMenu();
    else if (id === 'import') await UI.importMenu();
    else if (id === 'title') {
      const auto = NE.Settings.autosave;
      const r = await UI.choose(auto ? 'Retourner au titre ? Votre progression sera enregistrée dans la sauvegarde automatique.' : 'Retourner au titre ? La progression non sauvegardée sera perdue.', ['Quitter la partie', 'Annuler'], { cancel: 1 });
      if (r !== 0) return;
      if (auto) G.save('auto', true);
      G.toTitle();
    }
  }

  // ------------------------------------------------------------------ mise à jour
  function updatePause(m) {
    const In = NE.Input, G = GM(), id = TABS[m.tab].id;
    if (m.msg && --m.msg.t <= 0) m.msg = null;
    if (m.age < 3) return;
    const nv = UI.nav(), pr = UI.pointerRow(m);
    if (pr && typeof pr.id === 'string' && pr.id.startsWith('tab') && pr.click) { setTab(m, +pr.id.slice(3)); return; }
    if (In.pressed('cycle')) { setTab(m, m.tab + 1); return; }
    if (In.pressed('map')) { if (id === 'map') closePause(m); else { m.tab = 1; AU().sfx('select'); } return; }
    if (m.age > 6 && In.cancel()) { closePause(m); return; }
    if (id === 'items') {
      const pl = G.state.player;
      if (nv.x) { m.isel = (Math.floor(m.isel / 3)) * 3 + mod((m.isel % 3) + nv.x, 3); AU().sfx('select'); }
      if (nv.y) { m.isel = mod(Math.floor(m.isel / 3) + nv.y, 2) * 3 + (m.isel % 3); AU().sfx('select'); }
      let ok = m.age > 6 && In.confirm();
      if (pr && typeof pr.id === 'string' && pr.id.startsWith('cell')) { m.isel = +pr.id.slice(4); if (pr.click) ok = true; }
      if (ok) {
        const it = GRID[m.isel];
        if (it.eq && it.own(pl.items)) { pl.sel = it.id; AU().sfx('confirm'); say(m, it.name + ' équipé', P.lime); } else AU().sfx('select');
      }
    } else if (id === 'map' || id === 'log') {
      if (nv.x) setTab(m, m.tab + nv.x);
    } else if (id === 'opt') {
      UI.optionsUpdate(m, nv);
    } else if (id === 'sys') {
      const rows = sysRows();
      if (nv.y) { m.sel = mod(m.sel + nv.y, rows.length); AU().sfx('select'); }
      let ok = m.age > 6 && In.confirm();
      if (pr && typeof pr.id === 'number') { m.sel = pr.id; if (pr.click) ok = true; }
      if (ok) {
        const r = rows[m.sel];
        if (r.dis) AU().sfx('error'); else sysAct(m, r.id).catch(fail);
      }
    }
  }

  // ------------------------------------------------------------------ dessin
  function drawTabs(m) {
    const g = UI.g, w = 124, gap = 6, y = 14, h = 34;
    TABS.forEach((tb, i) => {
      const x = 24 + i * (w + gap), sel = i === m.tab;
      UI.hits.push({ m, id: 'tab' + i, x, y, w, h });
      UI.chamfer(g, x, y, w, h, 8);
      g.fillStyle = sel ? 'rgba(0,240,255,.18)' : 'rgba(10,6,30,.8)'; g.fill();
      g.strokeStyle = sel ? P.cyan : '#3a3370'; g.lineWidth = sel ? 2 : 1; g.stroke();
      UI.txt(tb.label, x + w / 2, y + 9, { size: 14, bold: sel, col: sel ? '#ffffff' : P.ash, align: 'center', ls: 1 });
    });
    UI.txt(UI.keyName('cycle') + ' ▸ ONGLET', UW - 24, y + 10, { size: 12, bold: true, col: P.cyan, align: 'right' });
  }
  function drawPause(m) {
    UI.dim(0.82); UI.gridBg(UI.t);
    drawTabs(m);
    const id = TABS[m.tab].id;
    if (id === 'items') drawItems(m);
    else if (id === 'map') drawMapTab();
    else if (id === 'log') drawLog();
    else if (id === 'opt') {
      UI.panel(24, 60, 720, 334, { col: P.cyanD, fill: FILL });
      UI.optionsDraw(m, 80);
    } else drawSys(m);
    if (m.msg) UI.txt(m.msg.text, UW / 2, UH - 50, { size: 14, bold: true, col: m.msg.col, align: 'center', shadow: true, alpha: Math.min(1, m.msg.t / 30) });
    const hint = id === 'items' ? ['←↑↓→ CHOISIR', UI.keyName('interact') + ' ÉQUIPER'] : id === 'opt' ? ['↑↓ CHOISIR', '←→ RÉGLER'] : id === 'sys' ? ['↑↓ CHOISIR', UI.keyName('interact') + ' VALIDER'] : ['←→ ONGLET'];
    hint.push(UI.keyName('item') + ' REPRENDRE');
    UI.txt(hint.join('     '), UW / 2, UH - 26, { size: 12, col: P.ash, align: 'center', ls: 1 });
  }
  function statRow(label, y, fn) {
    UI.txt(label, 424, y + 2, { size: 12, col: P.ash, ls: 1 });
    if (fn) fn(y);
  }
  function drawItems(m) {
    const g = UI.g, G = GM(), st = G.state, pl = st.player;
    UI.panel(24, 60, 372, 226, { col: P.cyanD, fill: FILL });
    UI.txt('MATÉRIEL', 40, 68, { size: 12, col: P.ash, ls: 3 });
    const cw = 112, ch = 90, gap = 8;
    GRID.forEach((it, i) => {
      const cx = 36 + (i % 3) * (cw + gap), cy = 90 + Math.floor(i / 3) * (ch + gap);
      const own = !!it.own(pl.items), sel = i === m.isel, eq = pl.sel === it.id && it.eq;
      UI.hits.push({ m, id: 'cell' + i, x: cx, y: cy, w: cw, h: ch });
      UI.chamfer(g, cx, cy, cw, ch, 8);
      g.fillStyle = sel ? 'rgba(0,240,255,.14)' : 'rgba(10,6,30,.8)'; g.fill();
      g.strokeStyle = sel ? P.cyan : (eq ? P.lime : '#3a3370'); g.lineWidth = sel || eq ? 2 : 1; g.stroke();
      g.imageSmoothingEnabled = false;
      if (own) {
        g.drawImage(S.icon(it.icon), cx + (cw - 48) / 2, cy + 8, 48, 48);
        UI.txt(it.name, cx + cw / 2, cy + 62, { size: 12, bold: true, col: '#ffffff', align: 'center' });
        const sub = it.id === 'bombs' ? pl.bombs + '/' + pl.maxBombs : it.id === 'emp' ? '4 NRJ' : it.id === 'disruptor' ? '1 NRJ' : '';
        if (sub) UI.txt(sub, cx + cw / 2, cy + 76, { size: 11, col: P.lime, align: 'center' });
        if (eq) UI.txt('ÉQUIPÉ', cx + 6, cy + 5, { size: 9, bold: true, col: P.lime });
      } else {
        g.globalAlpha = 0.16; g.drawImage(S.icon(it.icon), cx + (cw - 48) / 2, cy + 8, 48, 48); g.globalAlpha = 1;
        UI.txt('???', cx + cw / 2, cy + 62, { size: 12, col: '#5a5290', align: 'center' });
      }
    });
    UI.panel(24, 296, 372, 98, { col: P.cyanD, fill: FILL });
    const it = GRID[m.isel], own = it.own(pl.items);
    UI.txt(own ? it.name.toUpperCase() : 'COMPARTIMENT VIDE', 40, 306, { size: 15, bold: true, col: own ? P.cyan : P.ash, ls: 1 });
    const txt = own ? it.desc : 'Explorez les secteurs de Meridian-7 pour trouver du nouveau matériel.';
    UI.wrap(txt, 340, 13).slice(0, 4).forEach((l, i) => UI.txt(l, 40, 330 + i * 17, { size: 13, col: '#d8e8ff' }));

    UI.panel(408, 60, 336, 334, { col: P.cyanD, fill: FILL });
    UI.txt('ÉTAT DU SYSTÈME', 424, 68, { size: 12, col: P.ash, ls: 3 });
    let y = 92;
    statRow('VIE', y, (yy) => {
      const n = pl.maxHp / 2;
      for (let i = 0; i < n; i++) {
        const ic = pl.hp >= 2 * (i + 1) ? 'cell2' : pl.hp === 2 * i + 1 ? 'cell1' : 'cell0';
        g.drawImage(S.icon(ic), 424 + (i % 10) * 17, yy + 16 + Math.floor(i / 10) * 17, 16, 16);
      }
    });
    y += 22 + Math.ceil(pl.maxHp / 20) * 17 + 6;
    statRow('FRAGMENTS DE CELLULE', y, (yy) => {
      for (let i = 0; i < 4; i++) {
        const x = 692 + i * 14, f = i < pl.frags % 4;
        g.fillStyle = f ? P.lime : 'rgba(80,120,40,.35)';
        g.beginPath(); g.moveTo(x, yy + 1); g.lineTo(x + 5, yy + 7); g.lineTo(x, yy + 13); g.lineTo(x - 5, yy + 7); g.closePath(); g.fill();
      }
    });
    y += 26;
    statRow('ÉNERGIE', y, (yy) => { if (pl.items.disruptor) { UI.bar(604, yy + 1, 100, 11, pl.en / pl.maxEn, P.lime); UI.txt(pl.en + '/' + pl.maxEn, 728, yy, { size: 12, col: '#fff', align: 'right' }); } else UI.txt('—', 728, yy, { size: 12, col: P.ash, align: 'right' }); });
    y += 26;
    statRow('LAME PLASMA', y, (yy) => UI.txt(pl.sword > 1 ? 'MK-II' : 'MK-I', 728, yy, { size: 13, bold: true, col: pl.sword > 1 ? P.mag : '#fff', align: 'right' }));
    y += 26;
    statRow('CRÉDITS', y, (yy) => UI.txt('¢ ' + pl.cr, 728, yy, { size: 13, bold: true, col: P.yellow, align: 'right' }));
    y += 26;
    if (pl.items.bombs) { statRow('BOMBES EMP', y, (yy) => UI.txt(pl.bombs + ' / ' + pl.maxBombs, 728, yy, { size: 13, bold: true, col: '#fff', align: 'right' })); y += 26; }
    statRow('CLÉS QUANTIQUES', y, (yy) => {
      for (let i = 1; i <= 3; i++) { g.globalAlpha = G.flag('qk' + i) ? 1 : 0.18; g.drawImage(S.icon('qkey'), 674 + (i - 1) * 22, yy - 3, 20, 20); }
      g.globalAlpha = 1;
    });
    y += 30;
    const m2 = G.map && G.map.dungeon && G.map.dungeon.key;
    if (m2) { statRow('CLÉS DU SECTEUR', y, (yy) => UI.txt('×' + (pl.keys[m2] || 0) + (pl.bkeys[m2] ? '   + CLÉ DU MAÎTRE' : ''), 728, yy, { size: 13, bold: true, col: P.yellow, align: 'right' })); y += 26; }
    g.fillStyle = 'rgba(0,240,255,.25)'; g.fillRect(424, 336, 304, 1);
    UI.txt('TEMPS ' + UI.fmtTime(st.play), 424, 346, { size: 12, col: P.frost });
    UI.txt('DÉFAITES ' + st.stats.deaths, 424, 366, { size: 12, col: P.frost });
    UI.txt('MACHINES ' + st.stats.kills, 600, 346, { size: 12, col: P.frost });
    UI.txt('SAUVEGARDES ' + st.stats.saves, 600, 366, { size: 12, col: P.frost });
  }

  function drawMapTab() {
    const G = GM(), map = G.map, g = UI.g;
    const fx = 24, fy = 60, fw = 720, fh = 334;
    UI.panel(fx, fy, fw, fh, { col: P.cyanD, fill: 'rgba(4,3,16,.92)' });
    if (!map || !map.canvas) { UI.txt('Aucune donnée cartographique.', UW / 2, 220, { size: 16, col: P.ash, align: 'center' }); return; }
    UI.txt(String(map.name || '').toUpperCase(), fx + 16, fy + 12, { size: 17, bold: true, col: '#ffffff', ls: 2 });
    if (map.sub) UI.txt(String(map.sub).toUpperCase(), fx + 16, fy + 34, { size: 11, col: P.ash, ls: 2 });
    const mw = map.w * TS, mh = map.h * TS, aw = fw - 40, ah = fh - 90;
    let s = Math.min(aw / mw, ah / mh);
    if (s > 1) s = Math.max(1, Math.floor(s * 2) / 2);
    const dw = mw * s, dh = mh * s, ox = Math.round(fx + (fw - dw) / 2), oy = Math.round(fy + 58 + (ah - dh) / 2);
    const cw = (map.dungeon ? 17 : 8) * TS, ch = (map.dungeon ? 11 : 8) * TS;
    const vis = G.state.visited[map.id] || {};
    g.fillStyle = '#05030f'; g.fillRect(ox, oy, dw, dh);
    g.imageSmoothingEnabled = false;
    for (const k in vis) {
      const ij = k.split(',').map(Number), sx = ij[0] * cw, sy = ij[1] * ch;
      if (sx < 0 || sy < 0 || sx >= mw || sy >= mh) continue;
      const sw = Math.min(cw, mw - sx), sh = Math.min(ch, mh - sy);
      g.drawImage(map.canvas, sx, sy, sw, sh, ox + sx * s, oy + sy * s, sw * s, sh * s);
    }
    g.fillStyle = 'rgba(0,70,110,.28)'; g.fillRect(ox, oy, dw, dh);
    g.strokeStyle = 'rgba(0,240,255,.16)'; g.lineWidth = 1; g.beginPath();
    for (let x = 0; x <= mw; x += cw) { const px = Math.floor(ox + x * s) + 0.5; g.moveTo(px, oy); g.lineTo(px, oy + dh); }
    for (let y = 0; y <= mh; y += ch) { const py = Math.floor(oy + y * s) + 0.5; g.moveTo(ox, py); g.lineTo(ox + dw, py); }
    g.stroke();
    g.strokeStyle = P.cyan; g.lineWidth = 2; g.strokeRect(ox - 1, oy - 1, dw + 2, dh + 2);
    for (const sp of map.spawns) {
      if (sp.type !== 'savepad') continue;
      const px = (sp.x + 0.5) * TS, py = (sp.y + 0.5) * TS;
      if (!vis[Math.floor(px / cw) + ',' + Math.floor(py / ch)]) continue;
      const x = ox + px * s, y = oy + py * s;
      g.fillStyle = P.cyan; g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + 4, y); g.lineTo(x, y + 5); g.lineTo(x - 4, y); g.closePath(); g.fill();
    }
    const p = G.player;
    if (p) {
      const x = ox + p.x * s, y = oy + p.y * s, a = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][p.dir || 0], k = Math.floor(UI.t / 18) % 2;
      g.strokeStyle = k ? P.mag : P.cyan; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, 7 + Math.sin(UI.t * 0.15) * 1.5, 0, 6.2832); g.stroke();
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(5, 0); g.lineTo(-3, -3.5); g.lineTo(-3, 3.5); g.closePath(); g.fill();
      g.restore();
    }
    g.fillStyle = P.cyan; g.beginPath(); g.moveTo(fx + fw - 196, fy + 24); g.lineTo(fx + fw - 191, fy + 29); g.lineTo(fx + fw - 196, fy + 34); g.lineTo(fx + fw - 201, fy + 29); g.closePath(); g.fill();
    UI.txt('POINT DE SAUVEGARDE', fx + fw - 184, fy + 22, { size: 11, col: P.ash });
    UI.txt('Les secteurs explorés se dévoilent au fil de vos déplacements.', fx + fw - 16, fy + fh - 20, { size: 10, col: '#6a63a0', align: 'right' });
  }

  function drawLog() {
    const G = GM(), pl = G.state.player, g = UI.g;
    UI.panel(24, 60, 424, 334, { col: P.cyanD, fill: FILL });
    UI.txt('OBJECTIF ACTUEL', 40, 70, { size: 12, col: P.ash, ls: 3 });
    const obj = NE.Scripts && NE.Scripts.objective ? NE.Scripts.objective() : '';
    UI.wrap(obj, 392, 15).slice(0, 6).forEach((l, i) => UI.txt(l, 40, 94 + i * 21, { size: 15, col: '#ffffff' }));
    g.fillStyle = 'rgba(0,240,255,.25)'; g.fillRect(40, 232, 392, 1);
    UI.txt('PROGRESSION', 40, 242, { size: 12, col: P.ash, ls: 3 });
    const qk = [1, 2, 3].filter((i) => G.flag('qk' + i)).length;
    const list = [
      ['Canaux toxiques — CRAWLER-09', G.flag('boss:crawler')], ['Zone industrielle — ORACLE-ŒIL', G.flag('boss:oracle')],
      ['Quartiers hauts — KESTREL-X', G.flag('boss:kestrel')], ['Clés quantiques : ' + qk + ' / 3', qk === 3],
      ['Tour Helix — DIRECTEUR HELIX', G.flag('boss:helix')], ['Cœur du réseau — ZÉRO', G.flag('boss:zero')],
    ];
    list.forEach(([label, done], i) => {
      const y = 266 + i * 20;
      g.strokeStyle = done ? P.lime : '#5a5290'; g.lineWidth = 1.5; g.strokeRect(41, y + 2, 11, 11);
      if (done) { g.fillStyle = P.lime; g.fillRect(44, y + 5, 5, 5); }
      UI.txt(label, 62, y, { size: 14, col: done ? '#9aa4c0' : '#ffffff' });
    });
    UI.panel(460, 60, 284, 334, { col: P.cyanD, fill: FILL });
    UI.txt('COMMANDES', 476, 70, { size: 12, col: P.ash, ls: 3 });
    const dev = NE.Input.lastDevice;
    const rows = dev === 'kb' ? [
      ['Déplacement', 'ZQSD / FLÈCHES'], ['Lame (maintenir)', 'ESPACE / J'], ['Objet équipé', 'K / X'], ['Changer d’objet', 'C / TAB / 1-4'],
      ['Interagir', 'E / ENTRÉE'], ['Propulseurs', 'MAJ'], ['Carte', 'M'], ['Pause', 'ÉCHAP / P'],
    ] : [
      ['Déplacement', dev === 'pad' ? 'STICK' : 'JOYSTICK'], ['Lame (maintenir)', UI.keyName('sword')], ['Objet équipé', UI.keyName('item')], ['Changer d’objet', UI.keyName('cycle')],
      ['Interagir', UI.keyName('interact')], ['Propulseurs', UI.keyName('dash')], ['Carte', UI.keyName('map')], ['Pause', UI.keyName('pause')],
    ];
    rows.forEach(([a, b], i) => {
      UI.txt(a, 476, 96 + i * 28, { size: 12, col: P.ash });
      UI.txt(b, 728, 96 + i * 28, { size: 13, bold: true, col: P.cyan, align: 'right' });
    });
    g.fillStyle = 'rgba(0,240,255,.25)'; g.fillRect(476, 318, 252, 1);
    UI.wrap('Maintenez la lame pour charger une attaque tourbillon. Les cœurs perdus se récupèrent en battant des machines ou aux bornes de sauvegarde.', 252, 11).slice(0, 4).forEach((l, i) => UI.txt(l, 476, 326 + i * 14, { size: 11, col: '#8d86c4' }));
  }

  function drawSys(m) {
    const rows = sysRows(), w = 440, x = (UW - w) / 2, y = 84;
    UI.panel(x - 12, y - 14, w + 24, rows.length * 44 + 28, { col: P.cyanD, fill: FILL });
    rows.forEach((r, i) => UI.row(x, y + i * 44, w, 40, r.label, i === m.sel, { id: i, dis: r.dis, right: r.right, rcol: P.orange, size: 17 }));
    const info = GM().slotInfo('auto');
    if (!info.empty) UI.txt('Dernière synchronisation automatique : ' + info.map, UW / 2, 372, { size: 12, col: '#6a63a0', align: 'center' });
  }

  // ------------------------------------------------------------------ boutique
  UI.shop = function (opts) {
    opts = opts || {};
    const G = GM();
    return new Promise((resolve) => {
      const m = { type: 'shop', sel: 0, items: [], msg: null, title: opts.title || 'BOUTIQUE DE BRASK', resolve };
      const refresh = () => { m.items = G.SHOP.filter((it) => !it.show || it.show()); m.sel = Math.min(m.sel, Math.max(0, m.items.length - 1)); };
      refresh();
      m.update = (q) => {
        if (q.msg && --q.msg.t <= 0) q.msg = null;
        const act = UI.listNav(q, Math.max(1, q.items.length));
        if (act === 'cancel') { AU().sfx('cancel'); UI.pop(q); q.resolve(); return; }
        if (act !== 'ok' || !q.items.length) return;
        const it = q.items[q.sel];
        if (G.state.player.cr < it.price) { AU().sfx('error'); q.msg = { text: 'Crédits insuffisants', col: P.red, t: 100 }; }
        else if (it.ok && !it.ok()) { AU().sfx('error'); q.msg = { text: 'Inutile pour le moment', col: P.orange, t: 100 }; }
        else G.buy(it.id).then(refresh).catch(fail);
      };
      m.draw = (q) => {
        const g = UI.g, pl = G.state.player, x = 84, y = 36, w = 600, h = 360;
        UI.dim(0.62);
        UI.panel(x, y, w, h, { col: P.orange, fill: 'rgba(10,5,20,.94)' });
        UI.txt(q.title, x + 24, y + 16, { size: 20, bold: true, col: P.orange, ls: 3, glow: 6 });
        UI.txt('¢ ' + pl.cr, x + w - 24, y + 16, { size: 20, bold: true, col: P.yellow, align: 'right' });
        g.fillStyle = 'rgba(255,138,31,.4)'; g.fillRect(x + 20, y + 46, w - 40, 1);
        if (!q.items.length) UI.txt('Plus rien à vendre pour le moment.', x + w / 2, y + 140, { size: 16, col: P.ash, align: 'center' });
        q.items.forEach((it, i) => {
          const ry = y + 58 + i * 40, sel = i === q.sel, can = pl.cr >= it.price;
          UI.row(x + 18, ry, w - 36, 38, '', sel, { id: i });
          g.imageSmoothingEnabled = false; g.drawImage(S.icon(it.icon), x + 34, ry + 5, 28, 28);
          UI.txt(it.name, x + 76, ry + 10, { size: 16, bold: sel, col: sel ? '#fff' : P.frost });
          UI.txt(it.price + ' ¢', x + w - 34, ry + 10, { size: 16, bold: true, col: can ? P.yellow : P.red, align: 'right' });
        });
        const cur = q.items[q.sel];
        if (cur) UI.wrap(cur.desc, w - 60, 14).slice(0, 2).forEach((l, i) => UI.txt(l, x + 30, y + h - 62 + i * 18, { size: 14, col: '#d8e8ff' }));
        if (q.msg) UI.txt(q.msg.text, x + w / 2, y + h - 24, { size: 14, bold: true, col: q.msg.col, align: 'center' });
        else UI.txt('↑↓ CHOISIR     ' + UI.keyName('interact') + ' ACHETER     ' + UI.keyName('item') + ' QUITTER', x + w / 2, y + h - 22, { size: 12, col: P.ash, align: 'center', ls: 1 });
      };
      UI.push(m);
    });
  };

  // ------------------------------------------------------------------ piratage de terminal
  const ARROW_ACT = ['down', 'left', 'right', 'up'];
  function newSeq(n) {
    const s = [];
    for (let i = 0; i < n; i++) {
      let d = Math.floor(Math.random() * 4);
      if (i && d === s[i - 1] && Math.random() < 0.6) d = (d + 1 + Math.floor(Math.random() * 3)) % 4;
      s.push(d);
    }
    return s;
  }
  function arrow(g, cx, cy, d, s, col) {
    g.save(); g.translate(cx, cy); g.rotate([Math.PI / 2, Math.PI, 0, -Math.PI / 2][d]);
    g.fillStyle = col; g.beginPath();
    g.moveTo(s * 0.5, 0); g.lineTo(0, -s * 0.42); g.lineTo(0, -s * 0.18); g.lineTo(-s * 0.5, -s * 0.18); g.lineTo(-s * 0.5, s * 0.18); g.lineTo(0, s * 0.18); g.lineTo(0, s * 0.42);
    g.closePath(); g.fill(); g.restore();
  }
  UI.hack = function (level) {
    level = U.clamp(level || 1, 1, 3);
    return new Promise((resolve) => {
      const N = 3 + level * 2;
      const m = { type: 'hack', level, N, seq: newSeq(N), pos: 0, time: 0, limit: Math.round(60 * (4 + 0.9 * N)), state: 'run', st: 0, shake: 0, bad: 0, resolve };
      m.update = (q) => {
        const In = NE.Input;
        q.st++; if (q.shake > 0) q.shake--; if (q.bad > 0) q.bad--;
        if (q.state === 'run') {
          q.time++;
          if (q.age > 6 && In.cancel()) { AU().sfx('cancel'); UI.pop(q); q.resolve(false); return; }
          for (let d = 0; d < 4; d++) {
            if (!In.pressed(ARROW_ACT[d])) continue;
            if (d === q.seq[q.pos]) {
              AU().sfx('hackkey'); q.pos++;
              if (q.pos >= q.N) { q.state = 'ok'; q.st = 0; AU().sfx('hackok'); }
            } else { AU().sfx('hackfail'); q.pos = 0; q.time += 45; q.shake = 14; q.bad = 14; }
            break;
          }
          if (q.state === 'run' && q.time >= q.limit) { q.state = 'fail'; q.st = 0; q.shake = 20; AU().sfx('hackfail'); }
        } else if (q.state === 'ok') {
          if (q.st > 70) { UI.pop(q); q.resolve(true); }
        } else if (q.st > 30) {
          if (In.confirm()) { q.seq = newSeq(q.N); q.pos = 0; q.time = 0; q.state = 'run'; q.st = 0; AU().sfx('select'); }
          else if (In.cancel()) { AU().sfx('cancel'); UI.pop(q); q.resolve(false); }
        }
      };
      m.draw = drawHack;
      UI.push(m);
    });
  }
  function drawHack(q) {
    const g = UI.g, t = UI.t, w = 600, h = 250, x = (UW - w) / 2, y = 90;
    UI.dim(0.6);
    const sh = q.shake ? (Math.random() - 0.5) * 6 : 0;
    g.save(); g.translate(sh, 0);
    const col = q.state === 'ok' ? P.lime : q.state === 'fail' || q.bad ? P.red : P.cyan;
    UI.panel(x, y, w, h, { col, fill: 'rgba(3,6,14,.95)' });
    g.save(); UI.chamfer(g, x, y, w, h, 8); g.clip();
    for (let i = 0; i < 12; i++) {
      let s = '';
      for (let j = 0; j < 34; j++) s += '0123456789ABCDEF'[Math.floor(U.hash(i * 40 + j, Math.floor(t / 6 + i), 5) * 16)];
      UI.txt(s, x + 14 - ((t * (0.3 + (i % 3) * 0.2)) % 20), y + 8 + i * 20, { size: 13, col: col, alpha: 0.09 });
    }
    g.restore();
    UI.txt('INTRUSION — PARE-FEU NIVEAU ' + q.level, x + 24, y + 16, { size: 18, bold: true, col, ls: 2, glow: 6 });
    const n = q.N, bs = Math.min(46, Math.floor((w - 48) / n) - 8), gap = 8, tw = n * (bs + gap) - gap, bx = x + (w - tw) / 2, by = y + 78;
    for (let i = 0; i < n; i++) {
      const cx = bx + i * (bs + gap), done = i < q.pos, cur = i === q.pos && q.state === 'run';
      UI.chamfer(g, cx, by, bs, bs, 6);
      g.fillStyle = done ? 'rgba(182,255,0,.18)' : cur ? 'rgba(0,240,255,.2)' : 'rgba(20,16,50,.8)'; g.fill();
      g.strokeStyle = done ? P.lime : cur ? '#ffffff' : '#3a3370'; g.lineWidth = cur ? 2.5 : 1.5; g.stroke();
      arrow(g, cx + bs / 2, by + bs / 2, q.seq[i], bs * 0.62, done ? P.lime : cur ? '#ffffff' : '#6a63a0');
      if (cur) { g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 0.3); g.fillStyle = P.cyan; g.fillRect(cx, by + bs + 5, bs, 3); g.globalAlpha = 1; }
    }
    const f = U.clamp(1 - q.time / q.limit, 0, 1);
    UI.txt('TRACE', x + 24, y + 170, { size: 12, col: P.ash, ls: 3 });
    UI.bar(x + 90, y + 170, w - 114, 14, f, f > 0.5 ? P.cyan : f > 0.25 ? P.orange : P.red);
    let msg, mc = P.ash;
    if (q.state === 'ok') { msg = 'ACCÈS ACCORDÉ'; mc = P.lime; }
    else if (q.state === 'fail') { msg = 'INTRUSION DÉTECTÉE   ' + UI.keyName('interact') + ' : RÉESSAYER   ' + UI.keyName('item') + ' : ABANDONNER'; mc = P.red; }
    else msg = 'Reproduisez la séquence avec les flèches. Une erreur la réinitialise.';
    UI.txt(msg, x + w / 2, y + 206, { size: q.state === 'ok' ? 20 : 13, bold: q.state !== 'run', col: mc, align: 'center', glow: q.state === 'ok' ? 10 : 0, alpha: q.state === 'fail' && Math.floor(t / 10) % 2 ? 0.6 : 1 });
    g.restore();
  }
})();
