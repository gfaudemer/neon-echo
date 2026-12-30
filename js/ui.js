/* NEON ECHO — interface : texte, panneaux, HUD, dialogues et pile de fenêtres modales */
(function () {
  'use strict';
  const NE = window.NE, U = NE.U, G0 = NE.Gfx, P = G0.P, S = NE.Spr;
  const GM = () => NE.Game;
  const UW = 768, UH = 432;
  const FONT = '"Share Tech Mono", Consolas, "Lucida Console", monospace';
  const UI = (NE.UI = {
    UW, UH, FONT, c: null, g: null, k: 1, t: 0, modals: [], toasts: [], ban: null, bossBan: null, rep: { a: null, t: 0 },
    hits: [], cur: null, ptr: { x: -1, y: -1, moved: false, click: false },
  });

  UI.init = function (canvas) {
    this.c = canvas; this.g = canvas.getContext('2d');
    // souris / toucher : les lignes de menu dessinées avec { id } deviennent cliquables
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * UW, y: (e.clientY - r.top) / r.height * UH }; };
    canvas.addEventListener('pointermove', (e) => { const p = pos(e), q = UI.ptr; q.x = p.x; q.y = p.y; if (e.pointerType === 'mouse') q.moved = true; });
    canvas.addEventListener('pointerdown', (e) => { const p = pos(e), q = UI.ptr; q.x = p.x; q.y = p.y; q.click = true; q.moved = true; });
  };
  // ligne cliquable sous le pointeur pour la fenêtre m : { id, click } ou null
  UI.pointerRow = function (m) {
    const q = this.ptr;
    if (!q.moved && !q.click) return null;
    let hit = null;
    for (const h of this.hits) if (h.m === m && q.x >= h.x && q.x < h.x + h.w && q.y >= h.y && q.y < h.y + h.h) hit = h;
    return hit ? { id: hit.id, click: q.click } : null;
  };
  UI.tap = function () { return this.ptr.click; };
  UI.layout = function (w, h) {
    this.c.width = Math.max(2, Math.round(w)); this.c.height = Math.max(2, Math.round(h));
    this.k = this.c.width / UW;
  };

  // ------------------------------------------------------------------ primitives de dessin
  UI.font = function (size, bold) { this.g.font = (bold ? 'bold ' : '') + size + 'px ' + FONT; };
  UI.measure = function (s, size, bold) { this.font(size, bold); return this.g.measureText(s).width; };
  UI.txt = function (s, x, y, o) {
    const g = this.g; o = o || {};
    g.font = (o.bold ? 'bold ' : '') + (o.size || 14) + 'px ' + FONT;
    g.textAlign = o.align || 'left'; g.textBaseline = o.base || 'top';
    if ('letterSpacing' in g) g.letterSpacing = (o.ls || 0) + 'px';
    if (o.alpha !== undefined) g.globalAlpha = o.alpha;
    if (o.shadow) { g.fillStyle = 'rgba(0,0,0,.8)'; g.fillText(s, x + 1, y + 1); }
    if (o.glow) { g.shadowColor = o.glowCol || o.col || '#fff'; g.shadowBlur = o.glow * this.k; }
    g.fillStyle = o.col || '#fff';
    g.fillText(s, x, y);
    if (o.glow) { g.shadowBlur = 0; g.shadowColor = 'transparent'; }
    if (o.alpha !== undefined) g.globalAlpha = 1;
    if ('letterSpacing' in g && o.ls) g.letterSpacing = '0px';
  };
  UI.wrap = function (text, maxW, size) {
    const g = this.g, out = [];
    g.font = size + 'px ' + FONT;
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    for (const para of String(text).split('\n')) {
      let line = '';
      for (const w of para.split(' ')) {
        const t = line ? line + ' ' + w : w;
        if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
      }
      out.push(line);
    }
    return out;
  };
  function chamfer(g, x, y, w, h, c) {
    g.beginPath();
    g.moveTo(x + c, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x, y + h); g.lineTo(x, y + c);
    g.closePath();
  }
  UI.chamfer = chamfer;
  UI.panel = function (x, y, w, h, o) {
    o = o || {};
    const g = this.g, c = o.cut === undefined ? 8 : o.cut, col = o.col || P.cyan;
    chamfer(g, x, y, w, h, c);
    g.fillStyle = o.fill || 'rgba(8,6,24,0.92)'; g.fill();
    g.save();
    if (o.glow !== false) { g.shadowColor = col; g.shadowBlur = 10 * this.k; }
    g.strokeStyle = col; g.lineWidth = 2; g.stroke();
    g.restore();
    g.globalAlpha = 0.22; g.strokeStyle = col; g.lineWidth = 1;
    chamfer(g, x + 4, y + 4, w - 8, h - 8, Math.max(2, c - 3)); g.stroke();
    g.globalAlpha = 1;
  };
  UI.bar = function (x, y, w, h, f, col, bg) {
    const g = this.g;
    g.fillStyle = bg || 'rgba(10,6,30,.85)'; g.fillRect(x, y, w, h);
    g.fillStyle = col; g.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * U.clamp(f, 0, 1)), h - 2);
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  };
  // ligne de menu sélectionnable
  UI.row = function (x, y, w, h, label, sel, o) {
    o = o || {};
    const g = this.g;
    if (o.id !== undefined) this.hits.push({ m: this.cur, id: o.id, x, y, w, h });
    if (sel) {
      chamfer(g, x, y, w, h, 6); g.fillStyle = 'rgba(0,240,255,.13)'; g.fill();
      g.strokeStyle = P.cyan; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = P.cyan; g.fillRect(x + 7, y + h / 2 - 5, 3, 10);
    }
    const col = o.dis ? '#5a5290' : (sel ? '#ffffff' : P.frost);
    this.txt(label, x + 18, y + (h - 16) / 2, { size: o.size || 16, col, bold: sel });
    if (o.right !== undefined) this.txt(String(o.right), x + w - 14, y + (h - 16) / 2, { size: o.size || 16, col: o.rcol || (sel ? P.cyan : P.ash), align: 'right' });
  };
  UI.scan = function (x, y, w, h, a) {
    const g = this.g;
    g.fillStyle = 'rgba(0,0,0,' + (a || 0.12) + ')';
    for (let j = y; j < y + h; j += 3) g.fillRect(x, j, w, 1);
  };

  UI.nav = function () {
    const In = NE.Input, r = this.rep;
    const D = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
    for (const a in D) if (In.pressed(a)) { r.a = a; r.t = 0; return { x: D[a][0], y: D[a][1] }; }
    if (r.a && In.held(r.a)) {
      r.t++;
      if (r.t > 20 && (r.t - 20) % 5 === 0) return { x: D[r.a][0], y: D[r.a][1] };
    } else r.a = null;
    return { x: 0, y: 0 };
  };
  UI.keyName = function (act) {
    const d = NE.Input.lastDevice;
    const KB = { interact: 'E', sword: 'ESPACE', item: 'K', dash: 'MAJ', cycle: 'C', pause: 'ÉCHAP', map: 'M' };
    const PAD = { interact: 'A', sword: 'X', item: 'B', dash: 'RB', cycle: 'Y', pause: 'START', map: 'SELECT' };
    const TOUCH = { interact: 'ACTION', sword: 'LAME', item: 'OBJET', dash: 'DASH', cycle: '⇄', pause: 'MENU', map: 'CARTE' };
    return (d === 'pad' ? PAD : d === 'touch' ? TOUCH : KB)[act] || '?';
  };
  UI.fmtTime = function (frames) {
    const s = Math.floor(frames / 60), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return h + ':' + U.pad2(m) + ':' + U.pad2(s % 60);
  };

  // ------------------------------------------------------------------ pile de fenêtres
  UI.push = function (m) { m.age = 0; this.modals.push(m); this.rep.a = null; return m; };
  UI.pop = function (m) { const i = this.modals.indexOf(m); if (i >= 0) this.modals.splice(i, 1); this.rep.a = null; };
  UI.blocking = function () { return this.modals.length > 0; };
  UI.closeAll = function () { this.modals.length = 0; this.toasts.length = 0; this.ban = null; this.bossBan = null; this.rep.a = null; };

  UI.update = function () {
    this.t++;
    for (let i = this.toasts.length - 1; i >= 0; i--) { const q = this.toasts[i]; q.t++; if (q.t > q.life) this.toasts.splice(i, 1); }
    if (this.ban && ++this.ban.t > this.ban.life) this.ban = null;
    if (this.bossBan && ++this.bossBan.t > this.bossBan.life) this.bossBan = null;
    const top = this.modals[this.modals.length - 1];
    if (top) { top.age++; if (top.update) top.update(top); }
    this.ptr.click = false; this.ptr.moved = false;
    return !!top;
  };

  UI.draw = function () {
    const g = this.g, c = this.c;
    if (!g) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.setTransform(this.k, 0, 0, this.k, 0, 0);
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    this.hits.length = 0; this.cur = null;
    const G = GM();
    const hideHud = this.modals.some((m) => m.full);
    if (G.mode === 'play' && G.state && G.map && !hideHud) {
      try { this.drawHud(); } catch (e) { NE.reportError(e); }
    }
    for (const m of this.modals) {
      if (!m.draw) continue;
      g.save(); this.cur = m;
      try { m.draw(m); } catch (e) { NE.reportError(e); m.draw = null; }
      g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  };

  // ------------------------------------------------------------------ toasts, bannières
  UI.toast = function (text, col) {
    const ex = this.toasts.find((t) => t.text === text);
    if (ex) { ex.t = Math.min(ex.t, 26); return; }
    this.toasts.push({ text, col: col || P.cyan, t: 0, life: 170 });
    if (this.toasts.length > 4) this.toasts.shift();
  };
  UI.banner = function (title, sub) {
    if (!title) return;
    this.ban = { title, sub: sub || '', t: 0, life: 190 };
  };
  UI.bossIntro = function (name, sub) { this.bossBan = { name, sub: sub || '', t: 0, life: 170 }; };

  // ------------------------------------------------------------------ HUD
  function drawCell(x, y, f, low) {
    const g = UI.g, w = 22, h = 15;
    g.fillStyle = 'rgba(10,6,30,.82)'; g.fillRect(x, y, w, h);
    if (f > 0) {
      const gr = g.createLinearGradient(x, y, x, y + h);
      gr.addColorStop(0, '#ff7ac0'); gr.addColorStop(1, '#ff2bd6');
      g.fillStyle = gr; g.fillRect(x + 2, y + 2, (w - 4) * f, h - 4);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x + 2, y + 2, (w - 4) * f, 2);
    }
    const col = low && f > 0 ? '#ff2a4d' : (f > 0 ? '#ff2bd6' : '#5b2bb0');
    g.strokeStyle = col; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle = col; g.fillRect(x + w, y + 4, 3, h - 8);
  }

  UI.drawHud = function () {
    const G = GM(), st = G.state.player, g = this.g, t = this.t, m = G.map;
    const cam = G.camPx || G.cam;
    // vignette de danger
    if (st.hp > 0 && st.hp <= 2) {
      const a = 0.2 + 0.12 * Math.sin(t * 0.12);
      const gr = g.createRadialGradient(UW / 2, UH / 2, UH * 0.36, UW / 2, UH / 2, UH * 0.9);
      gr.addColorStop(0, 'rgba(255,0,60,0)'); gr.addColorStop(1, 'rgba(255,0,60,' + a.toFixed(3) + ')');
      g.fillStyle = gr; g.fillRect(0, 0, UW, UH);
    }
    // cellules vitales
    const n = st.maxHp / 2, perRow = 10;
    for (let i = 0; i < n; i++) drawCell(20 + (i % perRow) * 27, 16 + Math.floor(i / perRow) * 22, U.clamp(st.hp - i * 2, 0, 2) / 2, st.hp <= 2 && Math.floor(t / 14) % 2 === 0);
    let y = 16 + Math.ceil(n / perRow) * 22 + 3;
    if (st.items.disruptor) {
      this.txt('NRJ', 20, y, { size: 10, col: P.lime, bold: true });
      for (let i = 0; i < st.maxEn; i++) {
        g.fillStyle = i < st.en ? P.lime : 'rgba(80,120,40,.35)';
        g.fillRect(48 + i * 10, y + 1, 8, 8);
        if (i < st.en) { g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(48 + i * 10, y + 1, 8, 2); }
      }
    }
    // emplacement d'objet
    const sx = UW - 76;
    this.panel(sx, 14, 56, 56, { col: st.sel ? P.cyan : '#3a3370', cut: 6 });
    if (st.sel) {
      const key = st.sel === 'bombs' ? 'bomb' : (st.sel === 'emp' ? 'emp' : st.sel);
      g.drawImage(S.icon(key), sx + 4, 18, 48, 48);
      let extra = '';
      if (st.sel === 'bombs') extra = '' + st.bombs; else if (st.sel === 'disruptor') extra = '1'; else if (st.sel === 'emp') extra = '4';
      if (extra) this.txt(extra, sx + 50, 54, { size: 12, bold: true, col: st.sel === 'bombs' && !st.bombs ? P.red : P.lime, align: 'right', shadow: true });
      this.txt(this.keyName('item'), sx + 5, 18, { size: 9, col: P.ash });
    } else this.txt('—', sx + 28, 32, { size: 18, col: '#3a3370', align: 'center' });
    // compteurs
    const rows = [['credit', String(st.cr), P.yellow]];
    if (st.items.bombs) rows.push(['bomb', st.bombs + '/' + st.maxBombs, st.bombs ? '#ffffff' : P.red]);
    const dk = m.dungeon && m.dungeon.key;
    if (dk) {
      rows.push(['key', '×' + (st.keys[dk] || 0), (st.keys[dk] || 0) ? P.yellow : P.ash]);
      if (st.bkeys[dk]) rows.push(['bkey', '✓', P.mag]);
    }
    let ry = 16;
    for (const [ic, s, col] of rows) {
      this.txt(s, sx - 10, ry + 2, { size: 14, bold: true, col, align: 'right', shadow: true });
      g.drawImage(S.icon(ic), sx - 10 - Math.max(24, this.measure(s, 14, true)) - 22, ry - 1, 20, 20);
      ry += 21;
    }
    // mini-carte de donjon
    if (m.dungeon && m.dungeon.cols && NE.Settings.minimap !== false && !this.modals.length) this.drawMinimap();
    // texte flottant
    for (const f of G.floats) {
      this.txt(f.text, (f.x - cam.x) * 2, (f.y - cam.y) * 2, { size: 14, bold: true, col: f.col, align: 'center', shadow: true, alpha: Math.min(1, (1 - f.t / 55) * 2) });
    }
    // indice d'interaction
    if (G.hint && NE.Settings.hints !== false && G.canAct()) {
      const e = G.hint.e;
      let hx = (e.x - cam.x) * 2, hy = (e.y - 30 - cam.y) * 2;
      hx = U.clamp(hx, 70, UW - 70); hy = U.clamp(hy, 50, UH - 70);
      const kn = this.keyName('interact'), kw = Math.max(22, this.measure(kn, 12, true) + 12), tw = this.measure(G.hint.text, 14, true);
      const w = kw + tw + 24, bob = Math.sin(t * 0.12) * 2;
      this.panel(hx - w / 2, hy - 15 + bob, w, 30, { col: P.cyan, cut: 6, fill: 'rgba(4,3,16,.88)' });
      chamfer(g, hx - w / 2 + 8, hy - 9 + bob, kw, 18, 4); g.fillStyle = P.cyan; g.fill();
      this.txt(kn, hx - w / 2 + 8 + kw / 2, hy - 7 + bob, { size: 12, bold: true, col: '#05030c', align: 'center' });
      this.txt(G.hint.text, hx - w / 2 + 16 + kw, hy - 8 + bob, { size: 14, bold: true, col: '#ffffff' });
    }
    // barre du boss
    const b = G.boss;
    if (b && !b.dead) {
      const W = 440, x = (UW - W) / 2, yy = UH - 40;
      const intro = b.intro > 0 ? 1 - b.intro / 70 : 1;
      this.txt('⚠ ' + (b.nm || 'BOSS'), UW / 2, yy - 20, { size: 15, bold: true, col: P.red, align: 'center', glow: 8, shadow: true });
      g.fillStyle = 'rgba(10,3,16,.9)'; g.fillRect(x - 3, yy - 3, W + 6, 18);
      const f = U.clamp(b.hp / b.maxHp, 0, 1) * intro;
      const gr = g.createLinearGradient(x, yy, x + W, yy);
      gr.addColorStop(0, b.phase > 1 ? '#ff8a1f' : '#ff2a4d'); gr.addColorStop(1, '#ff2bd6');
      g.fillStyle = gr; g.fillRect(x, yy, W * f, 12);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, yy, W * f, 3);
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x + W / 2 - 1, yy, 2, 12);
      g.strokeStyle = P.red; g.lineWidth = 2; g.strokeRect(x - 2, yy - 2, W + 4, 16);
    }
    // toasts
    let ty = 18;
    for (const q of this.toasts) {
      const a = Math.min(1, q.t / 8, (q.life - q.t) / 20), w = this.measure(q.text, 15, true) + 36;
      const off = (1 - Math.min(1, q.t / 8)) * -12;
      g.globalAlpha = Math.max(0, a);
      this.panel((UW - w) / 2, ty + off, w, 28, { col: q.col, cut: 6, fill: 'rgba(6,4,20,.9)' });
      this.txt(q.text, UW / 2, ty + off + 6, { size: 15, bold: true, col: '#ffffff', align: 'center' });
      g.globalAlpha = 1;
      ty += 32;
    }
    // bannières
    if (this.ban) this.drawBanner(this.ban);
    if (this.bossBan) this.drawBossBanner(this.bossBan);
  };

  const GL = '#%&@$*/\\<>01ABCDEFXZ';
  UI.drawBanner = function (b) {
    const g = this.g, a = Math.min(1, b.t / 18, (b.life - b.t) / 36);
    if (a <= 0) return;
    const y = 104, cx = UW / 2;
    g.globalAlpha = a;
    let title = b.title.toUpperCase();
    if (b.t < 16) {
      const seed = Math.floor(b.t / 2);
      title = title.split('').map((ch, i) => (ch === ' ' || U.hash(i, seed, 7) < 0.35 + b.t / 40 ? ch : GL[Math.floor(U.hash(i, seed, 3) * GL.length)])).join('');
    }
    const w = Math.min(UW - 80, this.measure(title, 30, true) + title.length * 6 + 60) * Math.min(1, b.t / 14);
    g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(cx - w / 2 - 20, y - 12, w + 40, b.sub ? 78 : 56);
    g.fillStyle = P.cyan; g.fillRect(cx - w / 2, y - 14, w, 2);
    g.fillStyle = P.mag; g.fillRect(cx - w / 2, y + (b.sub ? 62 : 40), w, 2);
    const off = b.t < 14 ? (14 - b.t) * 0.5 : 0;
    this.txt(title, cx - off, y, { size: 30, bold: true, col: P.mag, align: 'center', ls: 6, alpha: 0.75 * a });
    this.txt(title, cx + off, y, { size: 30, bold: true, col: P.cyan, align: 'center', ls: 6, alpha: 0.75 * a });
    this.txt(title, cx, y, { size: 30, bold: true, col: '#ffffff', align: 'center', ls: 6, glow: 10, glowCol: P.cyan });
    if (b.sub) this.txt(b.sub.toUpperCase(), cx, y + 42, { size: 13, col: P.frost, align: 'center', ls: 4 });
    g.globalAlpha = 1;
  };
  UI.drawBossBanner = function (b) {
    const g = this.g, a = Math.min(1, b.t / 10, (b.life - b.t) / 30);
    if (a <= 0) return;
    const cx = UW / 2, y = 128;
    g.globalAlpha = a;
    const h = 96 * Math.min(1, b.t / 12);
    g.fillStyle = 'rgba(30,0,10,.72)'; g.fillRect(0, y + 48 - h / 2, UW, h);
    g.fillStyle = P.red; g.fillRect(0, y + 48 - h / 2, UW, 2); g.fillRect(0, y + 48 + h / 2 - 2, UW, 2);
    if (b.t > 8) {
      this.txt('⚠ ALERTE — SIGNATURE HOSTILE ⚠', cx, y + 20, { size: 12, col: P.red, align: 'center', ls: 4 });
      const off = Math.sin(b.t * 0.9) * (b.t < 40 ? 2 : 0);
      this.txt(b.name, cx + off, y + 40, { size: 34, bold: true, col: '#ffffff', align: 'center', ls: 5, glow: 12, glowCol: P.red });
      if (b.sub) this.txt(b.sub.toUpperCase(), cx, y + 82, { size: 13, col: '#ffb0c0', align: 'center', ls: 4 });
    }
    g.globalAlpha = 1;
  };

  UI.drawMinimap = function () {
    const G = GM(), m = G.map, g = this.g, d = m.dungeon, vis = G.state.visited[m.id] || {};
    const cw = 14, ch = 9, w = d.cols * (cw + 2) + 6, h = d.rows * (ch + 2) + 6, x = UW - 18 - w, y = UH - 18 - h;
    g.globalAlpha = 0.86;
    g.fillStyle = 'rgba(6,4,20,.85)'; g.fillRect(x, y, w, h);
    g.strokeStyle = P.cyanD; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    const p = G.player;
    const pcx = Math.floor(p.x / 16 / 17), pcy = Math.floor(p.y / 16 / 11);
    for (let j = 0; j < d.rows; j++) {
      for (let i = 0; i < d.cols; i++) {
        const rx = x + 3 + i * (cw + 2), ry = y + 3 + j * (ch + 2);
        const seen = vis[i + ',' + j], here = i === pcx && j === pcy;
        if (!seen && !here) continue;
        g.fillStyle = here ? (Math.floor(this.t / 20) % 2 ? P.cyan : '#0a7f8c') : '#3a3370';
        g.fillRect(rx, ry, cw, ch);
        if (d.boss && d.boss[0] === i && d.boss[1] === j) { g.fillStyle = P.red; g.fillRect(rx + cw / 2 - 2, ry + ch / 2 - 2, 4, 4); }
      }
    }
    g.globalAlpha = 1;
  };

  // ------------------------------------------------------------------ dialogues
  const BOX = { x: 20, y: 308, w: 728, h: 106 };
  const SPK = {
    'ECHO': { col: P.cyan, face: 'echo' },
    'VEX': { col: P.mag, sheet: 'vex' },
    'DOC MIRA': { col: P.lime, sheet: 'mira' }, 'MIRA': { col: P.lime, sheet: 'mira' },
    'GLITCH': { col: P.violet, sheet: 'glitch' },
    'BRASK': { col: P.orange, sheet: 'brask' },
    'VIEUX TOMO': { col: P.yellow, sheet: 'tomo' }, 'TOMO': { col: P.yellow, sheet: 'tomo' },
    'DIRECTEUR HELIX': { col: P.red, sheet: 'helix' }, 'HELIX': { col: P.red, sheet: 'helix' },
    'ZÉRO': { col: P.red, face: 'zero' }, 'ZERO': { col: P.red, face: 'zero' },
    'GARDE': { col: P.orange, sheet: 'guard' },
    'SYSTÈME': { col: P.cyan, face: 'sys' },
  };
  function speakerInfo(name, opts) {
    const b = SPK[String(name || '').trim().toUpperCase()] || {};
    return { col: opts.col || b.col || P.cyan, sheet: opts.sheet || b.sheet, face: opts.face || b.face };
  }
  function hasFace(sp) { return !!(sp.sheet || sp.face); }

  function drawFace(sp, x, y, t) {
    const g = UI.g, W = 84, H = 76;
    g.save();
    chamfer(g, x, y, W, H, 8); g.fillStyle = 'rgba(0,0,0,.6)'; g.fill();
    chamfer(g, x, y, W, H, 8); g.clip();
    const gr = g.createLinearGradient(x, y, x, y + H);
    gr.addColorStop(0, G0.alpha(sp.col, 0.28)); gr.addColorStop(1, 'rgba(0,0,0,.35)');
    g.fillStyle = gr; g.fillRect(x, y, W, H);
    const cx = x + W / 2, cy = y + H / 2;
    if (sp.sheet) {
      g.imageSmoothingEnabled = false;
      try { g.drawImage(S.sheet(sp.sheet).get(0, 0, ''), 0, 0, 16, 15, x + 2, y + 2, 80, 75); } catch (e) { /* palette inconnue */ }
    } else if (sp.face === 'echo') {
      g.strokeStyle = P.cyan; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { g.globalAlpha = 0.95 - i * 0.28; g.beginPath(); g.arc(cx, cy, 9 + i * 9 + Math.sin(t * 0.08 + i) * 1.5, 0, 6.2832); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 4, 0, 6.2832); g.fill();
      g.fillStyle = 'rgba(0,240,255,.3)'; g.fillRect(x, y + ((t * 1.3) % H), W, 2);
    } else if (sp.face === 'zero') {
      g.fillStyle = P.red; g.beginPath(); g.moveTo(cx - 32, cy); g.lineTo(cx, cy - 18); g.lineTo(cx + 32, cy); g.lineTo(cx, cy + 18); g.closePath(); g.fill();
      g.fillStyle = '#0a0004'; g.beginPath(); g.moveTo(cx - 22, cy); g.lineTo(cx, cy - 11); g.lineTo(cx + 22, cy); g.lineTo(cx, cy + 11); g.closePath(); g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(cx - 3 + Math.sin(t * 0.05) * 8, cy - 7, 6, 14);
      if (Math.floor(t / 7) % 5 === 0) { g.fillStyle = P.mag; g.fillRect(x, y + ((t * 7) % H), W, 4); }
    } else {
      this_txt('>_', cx, cy - 10, 24, P.cyan);
    }
    g.restore();
    chamfer(g, x, y, W, H, 8); g.strokeStyle = sp.col; g.lineWidth = 2; g.stroke();
  }
  function this_txt(s, x, y, size, col) { UI.txt(s, x, y, { size, bold: true, col, align: 'center', glow: 6 }); }

  function drawItemGet(m) {
    const g = UI.g, o = m.opts, a = Math.min(1, m.age / 12), W = 392, H = 88, x = (UW - W) / 2, y = BOX.y - H - 20 - (1 - a) * 14;
    g.globalAlpha = a;
    UI.panel(x, y, W, H, { col: P.yellow });
    const hg = g.createRadialGradient(x + 50, y + H / 2, 4, x + 50, y + H / 2, 48);
    hg.addColorStop(0, 'rgba(255,233,77,.5)'); hg.addColorStop(1, 'rgba(255,233,77,0)');
    g.fillStyle = hg; g.fillRect(x, y, 104, H);
    g.imageSmoothingEnabled = false;
    g.drawImage(S.icon(o.icon), x + 18, y + 12 + Math.sin(m.age * 0.1) * 2, 64, 64);
    UI.txt('OBJET OBTENU', x + 102, y + 14, { size: 11, col: P.ash, ls: 3 });
    UI.txt(o.title || '', x + 102, y + 34, { size: 21, bold: true, col: P.yellow, glow: 8 });
    g.globalAlpha = 1;
  }

  function textLeft(sp) { return BOX.x + 22 + (hasFace(sp) ? 102 : 0); }
  function textWidth(sp) { return BOX.w - 44 - (hasFace(sp) ? 102 : 0); }

  function drawBox(m, lines, n, focus) {
    const g = UI.g, sp = m.sp;
    UI.panel(BOX.x, BOX.y, BOX.w, BOX.h, { col: sp.col });
    if (m.speaker) {
      const w = UI.measure(m.speaker.toUpperCase(), 14, true) + 28;
      UI.panel(BOX.x + 18, BOX.y - 15, w, 26, { col: sp.col, fill: '#0a0816', cut: 6 });
      UI.txt(m.speaker.toUpperCase(), BOX.x + 32, BOX.y - 10, { size: 14, bold: true, col: sp.col, ls: 1 });
    }
    if (hasFace(sp)) drawFace(sp, BOX.x + 16, BOX.y + 14, m.age);
    let left = n;
    const tx = textLeft(sp), ty = BOX.y + (m.speaker ? 22 : 18);
    for (let j = 0; j < lines.length; j++) {
      const s = lines[j];
      UI.txt(s.slice(0, Math.max(0, Math.floor(left))), tx, ty + j * 24, { size: 17, col: '#e8f4ff' });
      left -= s.length;
      if (left <= 0) break;
    }
    if (focus && Math.floor(m.age / 18) % 2 === 0) {
      g.fillStyle = sp.col;
      g.beginPath(); g.moveTo(BOX.x + BOX.w - 34, BOX.y + BOX.h - 26); g.lineTo(BOX.x + BOX.w - 22, BOX.y + BOX.h - 26); g.lineTo(BOX.x + BOX.w - 28, BOX.y + BOX.h - 17); g.closePath(); g.fill();
    }
  }

  UI.say = function (speaker, lines, opts) {
    opts = opts || {};
    if (typeof lines === 'string') lines = [lines];
    return new Promise((resolve) => {
      const m = { type: 'say', speaker: speaker || '', opts, pages: [], i: 0, n: 0, resolve };
      m.sp = speakerInfo(speaker, opts);
      const maxW = textWidth(m.sp);
      for (const ln of lines) {
        const wl = UI.wrap(ln, maxW, 17);
        for (let j = 0; j < wl.length; j += 3) m.pages.push(wl.slice(j, j + 3));
      }
      if (!m.pages.length) m.pages.push(['']);
      m.update = updateSay; m.draw = drawSay;
      UI.push(m);
    });
  };
  function updateSay(m) {
    const In = NE.Input, page = m.pages[m.i], full = page.reduce((a, l) => a + l.length, 0);
    const ok = m.age > 6 && (In.confirm() || UI.tap());
    if (m.n < full) {
      const prev = m.n;
      m.n = Math.min(full, m.n + (In.held('interact') || In.held('sword') ? 2.6 : 1.15));
      if (Math.floor(m.n / 4) !== Math.floor(prev / 4)) NE.Audio.sfx('text');
      if (ok) m.n = full;
    } else if (ok) {
      NE.Audio.sfx('select');
      if (m.i < m.pages.length - 1) { m.i++; m.n = 0; }
      else { UI.pop(m); m.resolve(); }
    }
  }
  function drawSay(m) {
    const page = m.pages[m.i], full = page.reduce((a, l) => a + l.length, 0);
    if (m.opts.item && m.opts.icon) drawItemGet(m);
    drawBox(m, page, m.n, m.n >= full);
  }

  UI.choose = function (prompt, options, opts) {
    opts = opts || {};
    return new Promise((resolve) => {
      const m = { type: 'choose', speaker: opts.speaker || '', prompt: prompt || '', options, sel: opts.sel || 0, resolve };
      m.cancel = opts.cancel === undefined ? options.length - 1 : opts.cancel;
      m.sp = speakerInfo(m.speaker, opts);
      m.lines = prompt ? UI.wrap(prompt, textWidth(m.sp), 17).slice(0, 3) : [];
      m.update = updateChoose; m.draw = drawChoose;
      UI.push(m);
    });
  };
  function updateChoose(m) {
    const In = NE.Input, nv = UI.nav();
    if (nv.y) { m.sel = (m.sel + nv.y + m.options.length) % m.options.length; NE.Audio.sfx('select'); }
    if (m.age > 6 && In.confirm()) { NE.Audio.sfx('confirm'); UI.pop(m); m.resolve(m.sel); }
    else if (m.age > 6 && In.cancel() && m.cancel >= 0) { NE.Audio.sfx('cancel'); UI.pop(m); m.resolve(m.cancel); }
  }
  function drawChoose(m) {
    if (m.lines.length) drawBox(m, m.lines, 9999, false);
    let w = 160;
    for (const o of m.options) w = Math.max(w, UI.measure(o, 16, true) + 56);
    const h = m.options.length * 30 + 16, x = BOX.x + BOX.w - w - 8, y = (m.lines.length ? BOX.y - h - 10 : (UH - h) / 2);
    UI.panel(x, y, w, h, { col: P.mag });
    m.options.forEach((o, i) => UI.row(x + 8, y + 8 + i * 30, w - 16, 28, o, i === m.sel));
  }
})();
