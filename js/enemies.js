/* NEON ECHO — ennemis et boss (rendu procédural) */
(function () {
  'use strict';
  const NE = window.NE, G0 = NE.Gfx, P = G0.P, U = NE.U, S = NE.Spr, TS = 16, E = NE.E, Ent = E.Ent;
  const DX = NE.DX, DY = NE.DY;
  const GM = () => NE.Game;
  const EN = (NE.Enemies = {});
  const TAU = Math.PI * 2;

  class Enemy extends Ent {
    constructor(s, o) {
      super(s.x * TS + 8, s.y * TS + 8);
      o = o || {};
      this.enemy = true; this.s = s; this.room = s.room || null;
      this.maxHp = this.hp = o.hp || 2; this.dmg = o.dmg === undefined ? 1 : o.dmg; this.speed = o.speed || 0.6;
      this.hw = o.hw || 5; this.hh = o.hh || 4; this.flying = !!o.flying; this.robot = !!o.robot; this.kbRes = o.kbRes || 0;
      this.drop = o.drop || 'common'; this.contact = o.contact !== false; this.shadowW = o.shadow || 6; this.hover = o.hover || 0;
      this.stunT = 0; this.flash = 0; this.face = 1; this.mode = 'idle'; this.mt = 0; this.kx = 0; this.ky = 0; this.invuln = 0;
      this.alpha = 1; this.nm = o.name || ''; this.fl = false; this.stunKind = '';
    }
    R(x, y, w, h, c) { this.g.fillStyle = this.fl ? '#ffffff' : c; this.g.fillRect(x, y, w, h); }
    C(c) { return this.fl ? '#ffffff' : c; }
    setMode(m) { this.mode = m; this.mt = 0; }
    move(vx, vy) {
      const o = { avoid: !this.flying };
      const a = NE.moveEnt(this, vx, 0, o), b = NE.moveEnt(this, 0, vy, o);
      return { x: a.x, y: b.y, any: a.x || b.y };
    }
    los(p) {
      const m = GM().map, dx = p.x - this.x, dy = p.y - this.y, n = Math.ceil(Math.hypot(dx, dy) / 8);
      for (let i = 1; i < n; i++) if (m.solidAt(Math.floor((this.x + dx * i / n) / TS), Math.floor((this.y + dy * i / n) / TS))) return false;
      return true;
    }
    angTo(p) { return Math.atan2(p.y - this.y, p.x - this.x); }
    update() {
      const G = GM();
      this.t++; this.mt++;
      if (this.flash > 0) this.flash--;
      if (this.invuln > 0) this.invuln--;
      if (this.kx || this.ky) {
        NE.moveEnt(this, this.kx, 0, { avoid: !this.flying }); NE.moveEnt(this, 0, this.ky, { avoid: !this.flying });
        this.kx *= 0.82; this.ky *= 0.82;
        if (Math.abs(this.kx) < 0.06) this.kx = 0;
        if (Math.abs(this.ky) < 0.06) this.ky = 0;
      }
      if (!G.canAct()) return;
      if (this.stunT > 0) {
        this.stunT--;
        if (this.stunKind === 'emp' && this.t % 5 === 0) G.spark(this.x + U.rnd(-6, 6), this.y - 8 + U.rnd(-4, 4), '#9d4dff', 1, 0.8, 10);
        return;
      }
      this.ai(G, G.player);
      if (this.contact) this.touch(G.player);
    }
    touch(p) {
      if (p.state === 'dead' || this.dmg <= 0) return;
      if (Math.abs(p.x - this.x) < this.hw + p.hw - 1 && Math.abs(p.y - this.y) < this.hh + p.hh) p.hurt(this.dmg, this.x, this.y);
    }
    stun(f, kind) { this.stunT = Math.max(this.stunT, f); this.stunKind = kind || ''; }
    modDamage(d) { return d; }
    hurt(dmg, ang, src, kbMul, kind) {
      const G = GM();
      if (this.dead || this.invuln > 0) return;
      dmg = this.modDamage(dmg, ang, src, kind);
      if (dmg <= 0) return;
      this.hp -= dmg; this.flash = 8;
      NE.Audio.sfx(this.hp <= 0 ? 'kill' : 'hit');
      G.spark(this.x, this.y - 6, '#ffffff', 5, 1.4, 12);
      if (kind === 'sword' || kind === 'spin') G.hitstop = Math.max(G.hitstop, kind === 'spin' ? 3 : 2);
      if (this.kbRes < 1) { const k = 2.6 * (kbMul || 1) * (1 - this.kbRes); this.kx += Math.cos(ang) * k; this.ky += Math.sin(ang) * k; }
      if (this.hp <= 0) this.die(src); else this.onHurt(ang, src, kind);
    }
    onHurt() {}
    onDeath() {}
    die() {
      const G = GM();
      if (this.dead) return;
      this.dead = true;
      if (G.state) G.state.stats.kills++;
      G.spark(this.x, this.y - 6, this.robot ? '#ff8a1f' : '#ff2bd6', 14, 2, 26);
      G.spark(this.x, this.y - 6, '#ffffff', 6, 1.2, 16);
      NE.Audio.sfx('kill');
      if (this.drop) G.dropLoot(this.x, this.y, this.drop);
      if (this.s.once && this.s.id) G.setFlag('kill:' + G.map.id + ':' + this.s.id, true);
      this.onDeath();
    }
    draw(g) {
      const x = Math.round(this.x), y = Math.round(this.y + this.hh);
      S.shadow(g, x, y - 1, this.shadowW, this.shadowW * 0.4, this.flying ? 0.22 : 0.38);
      g.save();
      const hv = this.hover ? this.hover + Math.sin(this.t * 0.1) * 1.5 : 0;
      g.translate(x, Math.round(y - hv));
      this.g = g; this.fl = this.flash > 0 && this.flash % 2 === 0;
      if (this.alpha < 1) g.globalAlpha = this.alpha;
      this.render(g);
      g.restore();
      if (this.stunT > 0) {
        g.strokeStyle = this.stunKind === 'emp' ? '#9d4dff' : '#ffe94d'; g.lineWidth = 1;
        for (let i = 0; i < 3; i++) { const a = this.t * 0.15 + i * 2.1; g.strokeRect(Math.round(x + Math.cos(a) * 6) - 1, Math.round(y - this.hh * 2 - 10 - hv + Math.sin(a) * 2) - 1, 2, 2); }
      }
    }
  }
  E.Enemy = Enemy;

  // ------------------------------------------------------------------ rat cybernétique
  EN.rat = class Rat extends Enemy {
    constructor(s) { super(s, { hp: 2, speed: 0.5, dmg: 1, hw: 5, hh: 3, shadow: 6 }); this.mode = 'wander'; this.va = Math.random() * TAU; this.wt = 60; this.pause = false; this.ca = 0; }
    ai(G, p) {
      const d = this.dist(p);
      if (this.mode === 'wander') {
        if (this.mt > this.wt) { this.va = Math.random() * TAU; this.wt = 50 + Math.random() * 80; this.mt = 0; this.pause = Math.random() < 0.3; }
        if (!this.pause) {
          const r = this.move(Math.cos(this.va) * 0.45, Math.sin(this.va) * 0.45);
          if (r.any) { this.va = Math.random() * TAU; }
          if (Math.cos(this.va) !== 0) this.face = Math.cos(this.va) < 0 ? -1 : 1;
        }
        if (d < 76 && this.los(p)) { this.setMode('alert'); NE.Audio.sfx('beep'); }
      } else if (this.mode === 'alert') {
        this.face = p.x < this.x ? -1 : 1;
        if (this.mt > 14) { this.setMode('charge'); this.ca = this.angTo(p); }
      } else if (this.mode === 'charge') {
        const r = this.move(Math.cos(this.ca) * 1.55, Math.sin(this.ca) * 1.55);
        this.face = Math.cos(this.ca) < 0 ? -1 : 1;
        if (r.any || this.mt > 34) this.setMode('rest');
      } else if (this.mode === 'rest') { if (this.mt > 26) { this.setMode('wander'); this.wt = 0; } }
    }
    render(g) {
      const w = Math.floor(this.t / 5) % 2, sh = this.mode === 'alert' ? (this.t % 2 ? 1 : -1) : 0;
      g.scale(this.face, 1); g.translate(sh, 0);
      this.R(-10, -4, 4, 1, '#7a72b8'); this.R(-12, -5, 2, 1, '#7a72b8');
      this.R(-6, -7, 11, 5, '#4a4268'); this.R(-6, -7, 11, 1, '#5d5480'); this.R(-2, -8, 5, 2, '#3a3370'); this.R(-1, -8, 3, 1, '#00f0ff');
      this.R(4, -7, 5, 4, '#5d5480'); this.R(8, -5, 2, 2, '#7a72b8'); this.R(6, -6, 1, 1, '#ff2a4d'); this.R(4, -9, 2, 2, '#4a4268');
      this.R(-5 + w, -2, 2, 2, '#2a2457'); this.R(-1 - w, -2, 2, 2, '#2a2457'); this.R(3 + w, -2, 2, 2, '#2a2457');
    }
  };

  // ------------------------------------------------------------------ drone
  EN.drone = class Drone extends Enemy {
    constructor(s) { super(s, { hp: 2, speed: 0.6, dmg: 1, hw: 6, hh: 4, flying: true, robot: true, hover: 10, shadow: 6 }); this.mode = 'idle'; this.home = { x: this.x, y: this.y }; this.va = Math.random() * TAU; this.fire = 60 + Math.random() * 60; }
    ai(G, p) {
      const d = this.dist(p);
      if (d < 130 && this.los(p)) {
        this.face = p.x < this.x ? -1 : 1;
        const a = this.angTo(p);
        if (d > 78) this.move(Math.cos(a) * 0.6, Math.sin(a) * 0.6);
        else if (d < 50) this.move(-Math.cos(a) * 0.5, -Math.sin(a) * 0.5);
        else this.move(Math.cos(a + 1.57) * 0.35, Math.sin(a + 1.57) * 0.35);
        this.fire--;
        if (this.fire === 20) NE.Audio.sfx('telegraph');
        if (this.fire <= 0) { this.fire = 110; G.add(new E.Shot(this.x, this.y - 8, Math.cos(a), Math.sin(a), { speed: 1.7, color: '#ff2bd6' })); NE.Audio.sfx('eshoot'); }
      } else {
        if (this.mt % 90 === 0) this.va = Math.random() * TAU;
        const hx = this.home.x - this.x, hy = this.home.y - this.y;
        if (Math.hypot(hx, hy) > 40) this.va = Math.atan2(hy, hx);
        this.move(Math.cos(this.va) * 0.3, Math.sin(this.va) * 0.3);
      }
    }
    render(g) {
      const warn = this.fire < 20 && this.fire > 0 && this.t % 4 < 2;
      this.R(-6, -5, 12, 5, '#2a2457'); this.R(-6, -5, 12, 1, '#524a8f'); this.R(-4, -1, 8, 2, '#161233');
      this.R(-2, -4, 4, 3, warn ? '#ffffff' : '#ff2a4d'); this.R(-1, -3, 2, 1, '#ffd0d8');
      const f = Math.floor(this.t / 2) % 2;
      this.R(-9, -7 + f, 5, 1, '#7a72b8'); this.R(4, -7 + (1 - f), 5, 1, '#7a72b8'); this.R(-7, -6, 1, 1, '#524a8f'); this.R(6, -6, 1, 1, '#524a8f');
      this.R(-5, 0, 1, 1, P.cyan); this.R(4, 0, 1, 1, P.cyan);
    }
  };

  // ------------------------------------------------------------------ garde de sécurité (bouclier frontal)
  EN.guard = class Guard extends Enemy {
    constructor(s) { super(s, { hp: 4, speed: 0.7, dmg: 2, hw: 5, hh: 4, kbRes: 0.35, shadow: 6, drop: 'rich' }); this.sheet = S.sheet('guard'); this.dir = s.dir === undefined ? 0 : s.dir; this.mode = 'patrol'; this.wt = 90; this.hitDone = false; }
    modDamage(dmg, ang, src, kind) {
      if (kind === 'spin' || kind === 'bomb' || this.mode === 'recover') return dmg;
      const fx = DX[this.dir], fy = DY[this.dir];
      const dot = -(Math.cos(ang) * fx + Math.sin(ang) * fy);
      if (dot > 0.45) {
        NE.Audio.sfx('clang'); GM().spark(this.x + fx * 8, this.y - 4 + fy * 6, '#00f0ff', 6, 1.4, 12);
        if (src && src.kx !== undefined) { src.kx += Math.cos(ang) * 1.8; src.ky += Math.sin(ang) * 1.8; }
        this.flashShield = 8;
        return 0;
      }
      return dmg;
    }
    ai(G, p) {
      const d = this.dist(p);
      if (this.flashShield > 0) this.flashShield--;
      if (this.mode === 'patrol') {
        const sp = 0.45, r = this.move(DX[this.dir] * sp, DY[this.dir] * sp);
        if (r.any || this.mt > this.wt) { this.dir = [3, 2, 0, 1][this.dir]; if (Math.random() < 0.5) this.dir = Math.floor(Math.random() * 4); this.mt = 0; this.wt = 70 + Math.random() * 90; }
        if (d < 100 && this.los(p)) { this.setMode('chase'); NE.Audio.sfx('beep'); }
      } else if (this.mode === 'chase') {
        const dx = p.x - this.x, dy = p.y - this.y;
        this.dir = Math.abs(dx) > Math.abs(dy) + 2 ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
        const a = Math.atan2(dy, dx);
        this.move(Math.cos(a) * 0.72, Math.sin(a) * 0.72);
        if (d < 24) this.setMode('windup');
        if (d > 150 || !this.los(p) && this.mt > 120) this.setMode('patrol');
      } else if (this.mode === 'windup') {
        if (this.mt > 16) { this.setMode('slash'); this.hitDone = false; NE.Audio.sfx('swing'); }
      } else if (this.mode === 'slash') {
        if (!this.hitDone) {
          const fx = this.x + DX[this.dir] * 14, fy = this.y + DY[this.dir] * 14;
          if (Math.abs(p.x - fx) < 14 && Math.abs(p.y - fy) < 12) { if (p.hurt(this.dmg, this.x, this.y)) this.hitDone = true; }
        }
        if (this.mt > 9) this.setMode('recover');
      } else if (this.mode === 'recover') { if (this.mt > 30) this.setMode('chase'); }
    }
    render(g) {
      const walk = (this.mode === 'patrol' || this.mode === 'chase') ? [0, 1, 0, 3][Math.floor(this.t / 8) % 4] : 0;
      const pose = this.mode === 'slash' ? 'swing' : '';
      let img = this.sheet.get(this.dir, walk, pose);
      if (this.fl) img = G0.tinted(img, '#ffffff', 'guard|' + this.dir + '|' + walk + '|' + pose);
      g.drawImage(img, -8, -22 + this.hh);
      if (this.mode !== 'recover') {
        const f = this.flashShield > 0;
        g.globalAlpha = f ? 0.95 : 0.55; g.fillStyle = f ? '#ffffff' : '#00f0ff';
        const d = this.dir;
        if (d === 0) g.fillRect(-6, -4, 12, 2); else if (d === 3) g.fillRect(-6, -13, 12, 2);
        else if (d === 1) g.fillRect(-9, -13, 2, 12); else g.fillRect(7, -13, 2, 12);
        g.globalAlpha = 1;
      }
      if (this.mode === 'windup') { g.fillStyle = '#ffe94d'; g.fillRect(-1, -28, 2, 4); g.fillRect(-1, -23, 2, 2); }
    }
  };

  // ------------------------------------------------------------------ tourelle
  EN.turret = class Turret extends Enemy {
    constructor(s) { super(s, { hp: 3, speed: 0, dmg: 0, hw: 7, hh: 6, robot: true, kbRes: 1, contact: false, shadow: 8, drop: 'common' }); this.aim = Math.PI / 2; this.cyc = 40 + Math.random() * 40; this.burst = s.burst || 1; }
    ai(G, p) {
      const d = this.dist(p);
      if (d < 150 && this.los(p)) {
        const a = this.angTo(p); let da = a - this.aim; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        this.aim += U.clamp(da, -0.05, 0.05);
        this.cyc--;
        if (this.cyc === 24) NE.Audio.sfx('telegraph');
        if (this.cyc <= 0) {
          this.cyc = 100;
          for (let i = 0; i < this.burst; i++) {
            const aa = this.aim + (this.burst > 1 ? (i - (this.burst - 1) / 2) * 0.28 : 0);
            G.add(new E.Shot(this.x + Math.cos(this.aim) * 8, this.y - 6 + Math.sin(this.aim) * 8, Math.cos(aa), Math.sin(aa), { speed: 1.8, color: '#ff2a4d' }));
          }
          NE.Audio.sfx('eshoot');
        }
      } else if (this.cyc < 30) this.cyc = 30;
    }
    render(g) {
      this.R(-8, -8, 16, 8, '#2a2457'); this.R(-8, -8, 16, 2, '#524a8f'); this.R(-8, -1, 16, 1, '#120f2c'); this.R(-6, -4, 2, 2, '#ff2a4d'); this.R(4, -4, 2, 2, '#ff2a4d');
      const chg = this.cyc < 24 && this.cyc > 0 && this.t % 4 < 2;
      g.save(); g.translate(0, -8); g.rotate(this.aim);
      g.fillStyle = this.C('#3a3370'); g.fillRect(0, -2, 10, 4); g.fillStyle = this.C('#7a72b8'); g.fillRect(0, -2, 10, 1); g.fillStyle = chg ? '#ffffff' : '#ff2a4d'; g.fillRect(9, -1, 2, 2);
      g.restore();
      g.fillStyle = this.C('#524a8f'); g.beginPath(); g.arc(0, -8, 4, 0, TAU); g.fill();
      g.fillStyle = chg ? '#ffffff' : '#ff2a4d'; g.fillRect(-1, -9, 2, 2);
    }
  };

  // ------------------------------------------------------------------ gelée toxique
  EN.slime = class Slime extends Enemy {
    constructor(s) {
      const big = s.size !== 0;
      super(s, { hp: big ? 3 : 1, speed: 0.8, dmg: 1, hw: big ? 6 : 4, hh: big ? 4 : 3, shadow: big ? 7 : 5 });
      this.big = big; this.mode = 'rest'; this.hopA = 0; this.mt = Math.floor(Math.random() * 40);
    }
    ai(G, p) {
      const d = this.dist(p);
      if (this.mode === 'rest') {
        if (this.mt > 44 && d < 130) { this.setMode('hop'); this.hopA = this.angTo(p) + U.rnd(-0.5, 0.5); NE.Audio.sfx('drop'); }
        else if (this.mt > 120) { this.setMode('hop'); this.hopA = Math.random() * TAU; }
      } else if (this.mode === 'hop') {
        const k = this.mt / 26, sp = 1.2 * Math.sin(k * Math.PI);
        const r = this.move(Math.cos(this.hopA) * sp, Math.sin(this.hopA) * sp);
        this.face = Math.cos(this.hopA) < 0 ? -1 : 1;
        if (this.mt >= 26 || r.any) this.setMode('rest');
      }
    }
    onDeath() {
      if (!this.big) return;
      const G = GM();
      for (let i = 0; i < 2; i++) {
        const sl = new EN.slime({ x: 0, y: 0, size: 0, room: this.room });
        sl.x = this.x + (i ? 8 : -8); sl.y = this.y; sl.kx = i ? 1.6 : -1.6; sl.setMode('rest');
        if (!G.map.boxBlocked(sl.x, sl.y, sl.hw, sl.hh)) G.add(sl);
      }
    }
    render(g) {
      const hop = this.mode === 'hop' ? Math.sin(this.mt / 26 * Math.PI) : 0;
      const sq = this.mode === 'rest' ? Math.sin(this.t * 0.1) * 0.6 : 0;
      const w = (this.big ? 13 : 8) + sq, h = (this.big ? 9 : 6) - sq - hop * 2, y = -hop * 6;
      g.fillStyle = this.C('#5fa31a'); g.beginPath(); g.ellipse(0, y - h / 2, w / 2, h / 2, 0, 0, TAU); g.fill();
      g.fillStyle = this.C('#b6ff3c'); g.beginPath(); g.ellipse(0, y - h / 2 - 1, w / 2 - 1, h / 2 - 1, 0, Math.PI, TAU); g.fill();
      this.R(-2, y - h / 2 - 1, 1, 2, '#05030c'); this.R(2, y - h / 2 - 1, 1, 2, '#05030c');
      this.R(-w / 2 + 2, y - h + 1, 2, 1, '#eaffb0');
    }
  };

  // ------------------------------------------------------------------ chauve-souris cyber
  EN.bat = class Bat extends Enemy {
    constructor(s) { super(s, { hp: 1, speed: 1, dmg: 1, hw: 4, hh: 3, flying: true, hover: 8, shadow: 4 }); this.home = { x: this.x, y: this.y }; this.mode = 'rest'; this.va = 0; this.ph = Math.random() * 6; }
    ai(G, p) {
      const d = this.dist(p);
      if (this.mode === 'rest') {
        this.y += Math.sin(this.t * 0.08 + this.ph) * 0.1;
        if (d < 80 && this.mt > 20) { this.setMode('swoop'); NE.Audio.sfx('beep'); }
      } else if (this.mode === 'swoop') {
        const a = this.angTo(p) + Math.sin(this.t * 0.2 + this.ph) * 0.9;
        const r = this.move(Math.cos(a) * 1.05, Math.sin(a) * 1.05);
        this.face = Math.cos(a) < 0 ? -1 : 1;
        if (this.mt > 150 || (d < 8 && this.mt > 40)) this.setMode('fly');
      } else if (this.mode === 'fly') {
        const a = Math.atan2(this.home.y - this.y, this.home.x - this.x);
        this.move(Math.cos(a) * 0.9, Math.sin(a) * 0.9);
        if (Math.hypot(this.home.x - this.x, this.home.y - this.y) < 6 || this.mt > 120) this.setMode('rest');
      }
    }
    render(g) {
      const f = this.mode === 'rest' ? 0 : Math.floor(this.t / 3) % 3;
      const wy = [-6, -3, -1][f];
      this.R(-2, -6, 4, 4, '#3a3370'); this.R(-1, -5, 2, 1, '#ff2a4d');
      g.fillStyle = this.C('#5b2bb0');
      g.beginPath(); g.moveTo(-2, -5); g.lineTo(-9, wy - 2); g.lineTo(-7, wy + 3); g.lineTo(-4, -2); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(2, -5); g.lineTo(9, wy - 2); g.lineTo(7, wy + 3); g.lineTo(4, -2); g.closePath(); g.fill();
      this.R(-2, -8, 1, 2, '#3a3370'); this.R(1, -8, 1, 2, '#3a3370');
    }
  };

  // ------------------------------------------------------------------ glitch (téléporteur)
  EN.glitch = class Glitch extends Enemy {
    constructor(s) { super(s, { hp: 4, speed: 0.6, dmg: 2, hw: 5, hh: 4, shadow: 6, drop: 'rich' }); this.mode = 'stalk'; this.ca = 0; }
    ai(G, p) {
      const d = this.dist(p);
      if (this.mode === 'stalk') {
        const a = this.angTo(p);
        if (d < 150) this.move(Math.cos(a) * 0.55, Math.sin(a) * 0.55);
        this.face = p.x < this.x ? -1 : 1;
        if (this.mt > 110 && d < 130) { this.setMode('fade'); NE.Audio.sfx('glitch'); }
      } else if (this.mode === 'fade') {
        this.alpha = Math.max(0, 1 - this.mt / 14);
        if (this.mt >= 14) {
          // réapparition près du joueur
          for (let k = 0; k < 14; k++) {
            const a = Math.random() * TAU, r = 34 + Math.random() * 14, nx = p.x + Math.cos(a) * r, ny = p.y + Math.sin(a) * r;
            if (!G.map.boxBlocked(nx, ny, this.hw, this.hh) && !G.map.hazardAt(Math.floor(nx / TS), Math.floor(ny / TS), 0)) { this.x = nx; this.y = ny; break; }
          }
          this.setMode('appear');
        }
      } else if (this.mode === 'appear') {
        this.alpha = Math.min(1, this.mt / 16);
        this.face = p.x < this.x ? -1 : 1;
        if (this.mt === 16) { this.ca = this.angTo(p); NE.Audio.sfx('telegraph'); }
        if (this.mt > 24) this.setMode('lunge');
      } else if (this.mode === 'lunge') {
        this.alpha = 1;
        const r = this.move(Math.cos(this.ca) * 2.2, Math.sin(this.ca) * 2.2);
        if (this.mt > 18 || r.any) this.setMode('rest');
      } else if (this.mode === 'rest') { if (this.mt > 40) this.setMode('stalk'); }
    }
    touch(p) { if (this.mode === 'fade' || (this.mode === 'appear' && this.mt < 16)) return; super.touch(p); }
    render(g) {
      const seed = Math.floor(this.t / 3);
      const cols = ['#ff2bd6', '#00f0ff', '#9d4dff'];
      for (let i = 0; i < 9; i++) {
        const off = Math.floor(U.hash(i, seed, 3) * 5) - 2 + (this.mode === 'appear' ? Math.floor(U.hash(i, seed, 9) * 8) - 4 : 0);
        g.fillStyle = this.C(cols[(i + (seed >> 1)) % 3]);
        const w = i < 2 ? 6 : i < 6 ? 8 : 7;
        g.fillRect(-w / 2 + off, -20 + i * 2, w, 2);
      }
      this.R(-2, -17, 1, 1, '#ffffff'); this.R(1, -17, 1, 1, '#ffffff');
    }
  };

  // ------------------------------------------------------------------ mine
  EN.mine = class Mine extends Enemy {
    constructor(s) { super(s, { hp: 1, speed: 0, dmg: 0, hw: 5, hh: 4, robot: true, kbRes: 1, contact: false, shadow: 5, drop: 'common' }); this.armed = 0; }
    ai(G, p) {
      const d = this.dist(p);
      if (!this.armed && d < 38) { this.armed = 1; this.at = 0; NE.Audio.sfx('beep'); }
      if (this.armed) {
        this.at++;
        if (this.at % 10 === 0) NE.Audio.sfx('beep');
        if (this.at > 46) this.boom();
      }
    }
    boom() { this.dead = true; GM().explode(this.x, this.y, 26, { dmg: 0, player: 2, enemy: 2 }); }
    die() { this.dead = true; GM().explode(this.x, this.y, 26, { dmg: 0, player: 2, enemy: 2 }); if (this.s.once && this.s.id) GM().setFlag('kill:' + GM().map.id + ':' + this.s.id, true); }
    render(g) {
      g.fillStyle = this.C('#2a2457'); g.beginPath(); g.arc(0, -5, 5, 0, TAU); g.fill();
      this.R(-1, -12, 2, 2, '#524a8f'); this.R(-8, -6, 2, 2, '#524a8f'); this.R(6, -6, 2, 2, '#524a8f');
      const on = this.armed ? this.t % 4 < 2 : this.t % 40 < 6;
      this.R(-1, -6, 2, 2, on ? '#ffffff' : '#ff2a4d');
      if (this.armed) { g.globalAlpha = 0.3; g.strokeStyle = '#ff2a4d'; g.beginPath(); g.arc(0, -5, 26, 0, TAU); g.stroke(); g.globalAlpha = 1; }
    }
  };

  // ------------------------------------------------------------------ brute lourde
  EN.heavy = class Heavy extends Enemy {
    constructor(s) { super(s, { hp: 12, speed: 0.5, dmg: 3, hw: 8, hh: 5, robot: true, kbRes: 0.75, shadow: 10, drop: 'rich', name: 'BRUTE MK-II' }); this.mode = 'walk'; this.ca = 0; this.slams = 0; }
    ai(G, p) {
      const d = this.dist(p);
      if (this.mode === 'walk') {
        const a = this.angTo(p);
        this.face = p.x < this.x ? -1 : 1;
        if (d < 190) this.move(Math.cos(a) * 0.5, Math.sin(a) * 0.5);
        if (this.mt > 70 && d < 150) {
          if (d < 46 || Math.random() < 0.5) { this.setMode('slam'); G.add(new E.Zone(p.x, p.y, 20, 42, 6, 3, '#ff8a1f')); NE.Audio.sfx('telegraph'); }
          else { this.setMode('wind'); this.ca = a; NE.Audio.sfx('telegraph'); }
        }
      } else if (this.mode === 'slam') { if (this.mt > 70) this.setMode('walk'); }
      else if (this.mode === 'wind') {
        if (this.mt > 32) this.setMode('charge');
      } else if (this.mode === 'charge') {
        const r = this.move(Math.cos(this.ca) * 2.3, Math.sin(this.ca) * 2.3);
        if (this.t % 3 === 0) G.spark(this.x, this.y, '#ff8a1f', 1, 0.8, 12);
        if (r.any) { this.setMode('dizzy'); this.stun(80, 'wall'); G.shake(3, 12); NE.Audio.sfx('thud'); }
        else if (this.mt > 44) this.setMode('walk');
      } else if (this.mode === 'dizzy') { if (this.mt > 70) this.setMode('walk'); }
    }
    touch(p) { if (this.mode === 'dizzy') return; super.touch(p); }
    render(g) {
      const bob = this.mode === 'walk' ? Math.floor(this.t / 10) % 2 : 0;
      const arm = this.mode === 'slam' ? (this.mt < 42 ? -8 : 4) : 0;
      this.R(-8, -4, 5, 4, '#161233'); this.R(3, -4, 5, 4, '#161233'); this.R(-7, -9, 4, 6 + bob, '#2a2f48'); this.R(3, -9, 4, 6 - bob, '#2a2f48');
      this.R(-10, -22, 20, 14, '#3a3a58'); this.R(-10, -22, 20, 2, '#6a6a90'); this.R(-10, -9, 20, 1, '#1a1a30');
      this.R(-5, -20, 10, 5, '#0a0816'); this.R(-4, -19, 8, 2, this.mode === 'wind' && this.t % 4 < 2 ? '#ffffff' : '#ff2a4d');
      this.R(-13, -22 + arm, 4, 12, '#2a2f48'); this.R(9, -22 + arm, 4, 12, '#2a2f48');
      this.R(-14, -11 + arm, 6, 6, '#5a5a7c'); this.R(8, -11 + arm, 6, 6, '#5a5a7c');
      this.R(-6, -13, 12, 1, '#ffe94d'); this.R(-6, -11, 12, 1, '#05030c');
    }
  };

  // ================================================================== BOSS
  class Boss extends Enemy {
    constructor(s, o) {
      super(s, Object.assign({ kbRes: 1, drop: null, contact: true }, o));
      this.boss = true; this.id = o.id; this.intro = 70; this.phase = 1; this.arena = s.arena || null; this.z = 0;
    }
    vulnerable() { return this.stunT > 0; }
    modDamage(dmg, ang, src, kind) {
      if (this.intro > 0) return 0;
      if (kind === 'shot' || kind === 'bomb' || this.vulnerable()) { this.invuln = 6; return dmg; }
      NE.Audio.sfx('clang'); GM().spark(this.x, this.y - 8, '#ffffff', 5, 1.4, 10);
      return 0;
    }
    update() {
      const G = GM();
      if (this.intro > 0) { if (G.canAct()) { this.intro--; this.t++; if (this.intro === 60) NE.Audio.sfx('glitch'); } return; }
      super.update();
      if (!this.dead && this.phase === 1 && this.hp <= this.maxHp / 2) { this.phase = 2; this.onPhase2(); }
    }
    onPhase2() { GM().shake(4, 20); GM().flash('#ff2bd6', 0.4); NE.Audio.sfx('bossdie'); }
    die() {
      const G = GM();
      this.dead = true;
      G.bossDefeated(this);
    }
    drawBar() {}
    summon(kind, px, py) {
      const G = GM();
      const e = new EN[kind]({ x: 0, y: 0, room: 'bossadds' });
      e.x = px; e.y = py;
      if (G.map.boxBlocked(px, py, e.hw, e.hh)) return null;
      e.drop = null; G.add(e); G.spark(px, py - 6, '#ff2bd6', 8, 1.6, 18); NE.Audio.sfx('glitch');
      return e;
    }
    addCount() { return GM().ents.filter((e) => e.enemy && e.room === 'bossadds' && !e.dead).length; }
    arenaClamp() {
      if (!this.arena) return;
      this.x = U.clamp(this.x, this.arena.x0 + this.hw, this.arena.x1 - this.hw); this.y = U.clamp(this.y, this.arena.y0 + this.hh, this.arena.y1 - this.hh);
    }
  }
  E.Boss = Boss;

  // ------------------------------------------------------------------ CRAWLER-09 (égouts)
  EN.crawler = class Crawler extends Boss {
    constructor(s) { super(s, { id: 'crawler', hp: 26, speed: 0.7, dmg: 2, hw: 15, hh: 8, shadow: 18, name: 'CRAWLER-09', robot: true }); this.mode = 'walk'; this.tx = 0; this.ty = 0; this.z = 0; this.fx0 = 0; this.fy0 = 0; this.orb = 1; }
    vulnerable() { return this.mode === 'stuck'; }
    ai(G, p) {
      const d = this.dist(p);
      const ph2 = this.phase === 2;
      if (this.mode === 'walk') {
        const a = this.angTo(p) + Math.sin(this.t * 0.02) * 1.0;
        const want = d > 70 ? 1 : d < 44 ? -0.6 : 0.15;
        this.move(Math.cos(a) * 0.7 * want + Math.cos(a + 1.57) * 0.4 * this.orb, Math.sin(a) * 0.7 * want + Math.sin(a + 1.57) * 0.4 * this.orb);
        if (this.mt % 160 === 0) this.orb = -this.orb;
        this.arenaClamp();
        if (this.mt > (ph2 ? 80 : 120)) { Math.random() < (ph2 ? 0.45 : 0.15) ? this.setMode('spit') : this.setMode('crouch'); }
      } else if (this.mode === 'crouch') {
        if (this.mt === 1) NE.Audio.sfx('telegraph');
        if (this.mt > 22) {
          this.tx = U.clamp(p.x, this.arena ? this.arena.x0 + 20 : 0, this.arena ? this.arena.x1 - 20 : 9999);
          this.ty = U.clamp(p.y, this.arena ? this.arena.y0 + 14 : 0, this.arena ? this.arena.y1 - 14 : 9999);
          this.fx0 = this.x; this.fy0 = this.y; G.add(new E.Zone(this.tx, this.ty, 30, 34, 8, 3, '#ff2a4d'));
          this.setMode('jump');
        }
      } else if (this.mode === 'jump') {
        const k = Math.min(1, this.mt / 34);
        this.x = this.fx0 + (this.tx - this.fx0) * k; this.y = this.fy0 + (this.ty - this.fy0) * k; this.z = Math.sin(k * Math.PI) * 42;
        if (this.mt >= 34) { this.z = 0; this.setMode('stuck'); G.shake(5, 14); NE.Audio.sfx('thud'); G.spark(this.x, this.y, '#b6ff3c', 12, 2, 24); }
      } else if (this.mode === 'stuck') {
        if (this.mt > (ph2 ? 80 : 100)) this.setMode('walk');
      } else if (this.mode === 'spit') {
        if (this.mt === 1) NE.Audio.sfx('telegraph');
        if (this.mt === 34) {
          const a = this.angTo(p), n = ph2 ? 5 : 3;
          for (let i = 0; i < n; i++) { const aa = a + (i - (n - 1) / 2) * 0.3; G.add(new E.Shot(this.x, this.y - 10, Math.cos(aa), Math.sin(aa), { speed: 1.7, color: '#b6ff3c', big: true, noReflect: false })); }
          NE.Audio.sfx('eshoot');
        }
        if (this.mt > 56) this.setMode('walk');
      }
    }
    touch(p) { if (this.z > 8) return; super.touch(p); }
    render(g) {
      const z = this.z, st = this.mode === 'stuck', t = this.t;
      const bob = this.mode === 'crouch' ? 3 : 0;
      g.save(); g.translate(0, -z + bob);
      const leg = (side, i) => {
        const ph = t * 0.18 + i * 2 + (side > 0 ? 1.5 : 0), sw = Math.sin(ph) * (this.mode === 'walk' ? 4 : 1);
        const x0 = side * 10, y0 = -10, kx = side * (18 + i * 2), ky = -16 + i * 6 - 3, fx = side * (22 + i * 3) + sw * side, fy = -1;
        g.strokeStyle = this.C('#524a8f'); g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(kx, ky); g.lineTo(fx, fy); g.stroke();
        g.strokeStyle = this.C('#2a2457'); g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0 + 1); g.lineTo(kx, ky + 1); g.lineTo(fx, fy); g.stroke();
        g.fillStyle = '#ff2bd6'; g.fillRect(kx - 1, ky - 1, 2, 2);
      };
      for (let i = 0; i < 3; i++) { leg(-1, i); leg(1, i); }
      g.fillStyle = this.C('#1d1038'); g.beginPath(); g.ellipse(0, -12, 17, 10, 0, 0, TAU); g.fill();
      g.fillStyle = this.C('#33206a'); g.beginPath(); g.ellipse(0, -14, 15, 7, 0, Math.PI, TAU); g.fill();
      g.fillStyle = this.C('#524a8f'); g.fillRect(-12, -17, 24, 1);
      for (let i = -2; i <= 2; i++) { g.fillStyle = this.C('#3a2d7a'); g.fillRect(i * 6 - 2, -19, 4, 3); }
      // noyau
      g.fillStyle = st ? '#00f0ff' : '#1a2a4a'; g.beginPath(); g.arc(0, -19, 5, 0, TAU); g.fill();
      if (st) { g.fillStyle = '#ffffff'; g.fillRect(-1, -21, 2, 2); S.glow(g, 0, -19, 22, '#00f0ff', 0.7); }
      const ex = Math.sign(GM().player.x - this.x) * 2;
      g.fillStyle = this.fl ? '#fff' : '#ff2a4d'; g.fillRect(-7 + ex, -9, 3, 3); g.fillRect(4 + ex, -9, 3, 3);
      g.restore();
    }
  };

  // ------------------------------------------------------------------ ORACLE (centre de données)
  EN.oracle = class Oracle extends Boss {
    constructor(s) { super(s, { id: 'oracle', hp: 30, speed: 0.7, dmg: 2, hw: 13, hh: 10, flying: true, hover: 14, robot: true, shadow: 16, name: 'ORACLE-ŒIL' }); this.mode = 'drift'; this.open = 0; this.ang = 0; this.cx = this.x; this.cy = this.y; this.eyeA = 0; }
    vulnerable() { return this.mode === 'tired' || this.stunT > 0; }
    ai(G, p) {
      const ph2 = this.phase === 2;
      this.eyeA = this.angTo(p);
      this.open += ((this.vulnerable() ? 1 : 0) - this.open) * 0.15;
      if (this.mode === 'drift') {
        this.ang += 0.012;
        const rx = this.arena ? (this.arena.x1 - this.arena.x0) / 2 - 36 : 60, ry = this.arena ? (this.arena.y1 - this.arena.y0) / 2 - 30 : 30;
        const ax = this.arena ? (this.arena.x0 + this.arena.x1) / 2 : this.cx, ay = this.arena ? (this.arena.y0 + this.arena.y1) / 2 : this.cy;
        this.x += (ax + Math.cos(this.ang) * rx - this.x) * 0.03; this.y += (ay + Math.sin(this.ang * 1.3) * ry - this.y) * 0.03;
        if (this.mt > (ph2 ? 70 : 100)) {
          const r = Math.random();
          if (this.addCount() < 2 && r < 0.3) this.setMode('summon');
          else if (ph2 && r < 0.55) this.setMode('burst'); else this.setMode('beam');
        }
      } else if (this.mode === 'beam') {
        if (this.mt === 1) { const b = new E.Beam(this.x, this.y - 8, this.eyeA, 300, 46, 16, 3, '#ff2a4d', this); b.aim = true; G.add(b); NE.Audio.sfx('telegraph'); if (ph2) { const b2 = new E.Beam(this.x, this.y - 8, this.eyeA + 0.5, 300, 52, 16, 3, '#ff2a4d', this); G.add(b2); const b3 = new E.Beam(this.x, this.y - 8, this.eyeA - 0.5, 300, 52, 16, 3, '#ff2a4d', this); G.add(b3); } }
        if (this.mt > 72) this.setMode('tired');
      } else if (this.mode === 'burst') {
        if (this.mt === 20 || this.mt === 40) {
          const n = 10, off = this.mt === 40 ? 0.31 : 0;
          for (let i = 0; i < n; i++) { const a = off + i * TAU / n; G.add(new E.Shot(this.x, this.y - 8, Math.cos(a), Math.sin(a), { speed: 1.4, color: '#ff2bd6' })); }
          NE.Audio.sfx('eshoot');
        }
        if (this.mt > 60) this.setMode('drift');
      } else if (this.mode === 'summon') {
        if (this.mt === 24) { this.summon('drone', this.x - 22, this.y + 12); this.summon('drone', this.x + 22, this.y + 12); }
        if (this.mt > 50) this.setMode('drift');
      } else if (this.mode === 'tired') {
        if (this.mt > 110) this.setMode('drift');
      }
      this.arenaClamp();
    }
    render(g) {
      const t = this.t, o = this.open, ex = Math.cos(this.eyeA) * 4, ey = Math.sin(this.eyeA) * 3;
      // satellites
      for (let i = 0; i < 4; i++) { const a = t * 0.04 + i * 1.57; this.R(Math.round(Math.cos(a) * 21) - 2, Math.round(-12 + Math.sin(a) * 7) - 2, 4, 4, '#524a8f'); this.R(Math.round(Math.cos(a) * 21) - 1, Math.round(-12 + Math.sin(a) * 7) - 1, 2, 2, '#00f0ff'); }
      g.fillStyle = this.C('#1a1636'); g.beginPath(); g.arc(0, -12, 14, 0, TAU); g.fill();
      g.strokeStyle = this.C('#524a8f'); g.lineWidth = 2; g.beginPath(); g.arc(0, -12, 14, 0, TAU); g.stroke();
      g.fillStyle = this.C('#e8e4ff'); g.beginPath(); g.ellipse(0, -12, 11, 4 + 6 * o, 0, 0, TAU); g.fill();
      const col = this.mode === 'beam' ? '#ff2a4d' : '#00f0ff';
      g.fillStyle = this.fl ? '#fff' : col; g.beginPath(); g.arc(ex, -12 + ey * (0.4 + o * 0.4), 3 + o * 2, 0, TAU); g.fill();
      g.fillStyle = '#05030c'; g.beginPath(); g.arc(ex, -12 + ey * (0.4 + o * 0.4), 1.5 + o, 0, TAU); g.fill();
      g.fillStyle = this.C('#2a2457'); g.beginPath(); g.ellipse(0, -12 - 6 - (1 - o) * 0, 12, 3 * (1 - o) + 0.5, 0, 0, TAU); g.fill();
      g.fillRect(-10, -4, 20, 3); this.R(-8, 1, 3, 4, '#3a3370'); this.R(5, 1, 3, 4, '#3a3370');
      if (this.mode === 'beam') S.glow(g, ex, -12, 18, '#ff2a4d', 0.6);
      if (this.vulnerable()) S.glow(g, 0, -12, 24, '#00f0ff', 0.4);
    }
  };

  // ------------------------------------------------------------------ KESTREL-X (hélicoptère de combat, toits)
  EN.kestrel = class Kestrel extends Boss {
    constructor(s) { super(s, { id: 'kestrel', hp: 32, speed: 1, dmg: 2, hw: 16, hh: 8, flying: true, hover: 18, robot: true, shadow: 18, name: 'KESTREL-X' }); this.mode = 'strafe'; this.dirx = 1; this.volley = 40; this.runY = 0; this.zT = 0; }
    vulnerable() { return this.mode === 'tired' || this.stunT > 0; }
    ai(G, p) {
      const a = this.arena || { x0: 0, x1: 400, y0: 0, y1: 300 };
      const ph2 = this.phase === 2;
      if (this.mode === 'strafe') {
        const ty = a.y0 + 34;
        this.y += (ty - this.y) * 0.05;
        this.x += this.dirx * (ph2 ? 1.2 : 0.9);
        if (this.x > a.x1 - 30) this.dirx = -1; if (this.x < a.x0 + 30) this.dirx = 1;
        this.volley--;
        if (this.volley === 18) NE.Audio.sfx('telegraph');
        if (this.volley <= 0) {
          this.volley = ph2 ? 62 : 80;
          const ang = this.angTo(p), n = ph2 ? 5 : 3;
          for (let i = 0; i < n; i++) { const aa = ang + (i - (n - 1) / 2) * 0.22; G.add(new E.Shot(this.x, this.y + 6, Math.cos(aa), Math.sin(aa), { speed: 1.8, color: '#ff8a1f' })); }
          NE.Audio.sfx('eshoot');
        }
        if (this.mt > (ph2 ? 170 : 230)) { this.setMode('windup'); NE.Audio.sfx('telegraph'); }
      } else if (this.mode === 'windup') {
        this.x += (a.x0 + 24 - this.x) * 0.08; this.y += (a.y0 + 24 - this.y) * 0.08;
        if (this.mt > 40) { this.setMode('run'); this.runY = a.y0 + 40; this.zT = 0; }
      } else if (this.mode === 'run') {
        this.x += 2.8; this.y += (this.runY - this.y) * 0.1;
        this.zT++;
        if (this.zT % 9 === 0) G.add(new E.Zone(this.x, this.y + 18, 14, 26, 6, 2, '#ff8a1f'));
        if (this.x > a.x1 - 26) { this.setMode(ph2 ? 'windup2' : 'tired'); }
      } else if (this.mode === 'windup2') {
        this.x -= 2.8; this.runY += 0.0; this.y += ((a.y0 + 100) - this.y) * 0.1;
        this.zT++;
        if (this.zT % 9 === 0) G.add(new E.Zone(this.x, this.y + 18, 14, 26, 6, 2, '#ff8a1f'));
        if (this.x < a.x0 + 26) this.setMode('tired');
      } else if (this.mode === 'tired') {
        this.hover = Math.max(4, this.hover - 0.5);
        if (this.mt > 130) { this.setMode('strafe'); }
      }
      if (this.mode !== 'tired') this.hover = Math.min(18, this.hover + 0.5);
      this.arenaClamp();
    }
    render(g) {
      const t = this.t;
      this.R(-16, -10, 32, 10, '#2a2f48'); this.R(-16, -10, 32, 2, '#6a6a90'); this.R(-12, -14, 24, 5, '#3a3a58'); this.R(-6, -13, 12, 3, this.vulnerable() ? '#00f0ff' : '#ff2a4d');
      this.R(-22, -6, 8, 3, '#2a2f48'); this.R(-26, -9, 5, 6, '#3a3a58'); this.R(14, -4, 8, 2, '#161a2c');
      const rot = Math.floor(t / 2) % 2;
      this.R(-26, -18, 52, 1, rot ? '#b9b4e8' : '#7a72b8'); this.R(-1, -17, 2, 4, '#161a2c');
      g.globalAlpha = 0.35; this.R(-26 + rot * 3, -19, 46, 3, '#b9b4e8'); g.globalAlpha = 1;
      this.R(-14, -2, 3, 3, '#161a2c'); this.R(11, -2, 3, 3, '#161a2c'); this.R(-12, 0, 24, 1, '#05030c');
      if (this.mode === 'windup') S.glow(g, 0, -8, 26, '#ff8a1f', 0.5);
      if (this.vulnerable()) { S.glow(g, 0, -8, 30, '#00f0ff', 0.4); if (t % 6 < 3) this.R(-16, -12, 6, 2, '#ffe94d'); }
    }
  };

  // ------------------------------------------------------------------ HELIX (directeur, humanoïde en armure)
  EN.helix = class Helix extends Boss {
    constructor(s) { super(s, { id: 'helix', hp: 46, speed: 0.9, dmg: 2, hw: 7, hh: 5, shadow: 9, name: 'DIRECTEUR HELIX' }); this.mode = 'walk'; this.ca = 0; this.dir = 0; this.sheet = S.sheet('helix'); this.chain = 0; }
    vulnerable() { return true; }
    modDamage(dmg, ang, src, kind) {
      if (this.intro > 0 || this.mode === 'fade') return 0;
      if (kind === 'sword' && this.mode !== 'tired' && this.mode !== 'dash') { NE.Audio.sfx('clang'); GM().spark(this.x, this.y - 8, '#ffffff', 4, 1.2, 10); this.invuln = 4; return Math.max(1, Math.floor(dmg / 2)); }
      this.invuln = 8;
      return dmg;
    }
    ai(G, p) {
      const d = this.dist(p), ph2 = this.phase === 2;
      this.dir = Math.abs(p.x - this.x) > Math.abs(p.y - this.y) ? (p.x < this.x ? 1 : 2) : (p.y < this.y ? 3 : 0);
      if (this.mode === 'walk') {
        const a = this.angTo(p), want = d > 86 ? 1 : d < 56 ? -0.8 : 0;
        this.move(Math.cos(a) * 0.9 * want + Math.cos(a + 1.57) * 0.5, Math.sin(a) * 0.9 * want + Math.sin(a + 1.57) * 0.5);
        this.arenaClamp();
        if (this.mt > (ph2 ? 55 : 80)) {
          const r = Math.random();
          if (r < 0.4) this.setMode('orb'); else if (r < 0.7) this.setMode('dashwind'); else this.setMode('fade');
        }
      } else if (this.mode === 'orb') {
        if (this.mt === 1) NE.Audio.sfx('telegraph');
        if (this.mt === 26) {
          const a = this.angTo(p), n = ph2 ? 2 : 1;
          for (let i = 0; i < n; i++) {
            const aa = a + (n > 1 ? (i - 0.5) * 0.5 : 0);
            const sh = new E.Shot(this.x, this.y - 8, Math.cos(aa), Math.sin(aa), { speed: 1.5, color: '#ff2bd6', big: true, homing: 0.015, life: 220, r: 4 });
            sh.reflectDmg = 8; G.add(sh);
          }
          NE.Audio.sfx('eshoot');
        }
        if (this.mt > 60) this.setMode('walk');
      } else if (this.mode === 'dashwind') {
        if (this.mt === 1) { NE.Audio.sfx('telegraph'); this.ca = this.angTo(p); G.add(new E.Beam(this.x, this.y - 4, this.ca, 120, 30, 3, 0, '#ff2bd6')); }
        if (this.mt > 30) { this.setMode('dash'); this.ca = this.angTo(p); NE.Audio.sfx('dash'); }
      } else if (this.mode === 'dash') {
        const r = this.move(Math.cos(this.ca) * 3.6, Math.sin(this.ca) * 3.6);
        if (this.t % 2 === 0) G.spark(this.x, this.y - 6, '#ff2bd6', 1, 0.6, 12);
        if (this.mt > 22 || r.any) { this.setMode('tired'); }
      } else if (this.mode === 'tired') {
        if (this.mt > (ph2 ? 36 : 56)) this.setMode('walk');
      } else if (this.mode === 'fade') {
        this.alpha = Math.max(0, 1 - this.mt / 12);
        if (this.mt >= 12) {
          for (let k = 0; k < 16; k++) {
            const a = p.dir !== undefined ? [1.57, 3.14, 0, -1.57][p.dir] + 3.14 + U.rnd(-0.6, 0.6) : Math.random() * TAU;
            const nx = p.x + Math.cos(a) * 30, ny = p.y + Math.sin(a) * 30;
            if (!G.map.boxBlocked(nx, ny, this.hw, this.hh) && (!this.arena || (nx > this.arena.x0 + 10 && nx < this.arena.x1 - 10 && ny > this.arena.y0 + 10 && ny < this.arena.y1 - 10))) { this.x = nx; this.y = ny; break; }
          }
          this.setMode('slash');
        }
      } else if (this.mode === 'slash') {
        this.alpha = Math.min(1, this.mt / 8);
        if (this.mt === 14) { G.add(new E.Zone(this.x, this.y, 22, 18, 6, 3, '#ff2bd6')); NE.Audio.sfx('swing'); }
        if (this.mt > 46) this.setMode('walk');
      }
    }
    touch(p) { if (this.mode === 'dash') { if (Math.abs(p.x - this.x) < this.hw + p.hw && Math.abs(p.y - this.y) < this.hh + p.hh + 2) p.hurt(3, this.x, this.y); } else if (this.mode !== 'fade') super.touch(p); }
    render(g) {
      const walk = this.mode === 'walk' ? [0, 1, 0, 3][Math.floor(this.t / 8) % 4] : 0;
      const pose = this.mode === 'orb' || this.mode === 'dashwind' ? 'cast' : (this.mode === 'slash' ? 'swing' : '');
      let img = this.sheet.get(this.dir, walk, pose);
      if (this.fl) img = G0.tinted(img, '#ffffff', 'helix|' + this.dir + '|' + walk + '|' + pose);
      // aura
      S.glow(g, 0, -10, 22, '#ff2bd6', 0.3 + 0.1 * Math.sin(this.t * 0.1));
      g.drawImage(img, -8, -22 + this.hh);
      // cape lumineuse
      g.globalAlpha = 0.6; g.fillStyle = '#ff2bd6';
      for (let i = 0; i < 3; i++) g.fillRect(-5 + i * 4, -4 + Math.sin(this.t * 0.2 + i) * 1.5, 2, 5);
      g.globalAlpha = 1;
      if (this.mode === 'tired' && this.t % 8 < 4) { g.fillStyle = '#ffe94d'; g.fillRect(-1, -29, 2, 4); }
    }
  };

  // ------------------------------------------------------------------ ZÉRO (cœur de l'IA)
  EN.zero = class Zero extends Boss {
    constructor(s) { super(s, { id: 'zero', hp: 44, speed: 0, dmg: 2, hw: 12, hh: 10, flying: true, hover: 12, robot: true, shadow: 14, name: 'ZÉRO' }); this.mode = 'idle'; this.spiral = 0; this.rest = 0; this.ring = 1; this.cx = this.x; this.cy = this.y; }
    vulnerable() { return this.mode === 'rest' || this.stunT > 0; }
    modDamage(dmg, ang, src, kind) {
      if (this.intro > 0) return 0;
      if (kind === 'shot' || kind === 'bomb' || this.vulnerable()) { this.invuln = 6; return kind === 'shot' ? Math.max(1, dmg) : dmg; }
      NE.Audio.sfx('clang'); GM().spark(this.x + Math.cos(ang + 3.14) * 14, this.y - 8 + Math.sin(ang + 3.14) * 14, '#9d4dff', 5, 1.4, 10);
      return 0;
    }
    ai(G, p) {
      const ph2 = this.phase === 2;
      this.y = this.cy + Math.sin(this.t * 0.03) * 4;
      this.ring += ((this.vulnerable() ? 0 : 1) - this.ring) * 0.1;
      if (this.mode === 'idle') {
        if (this.mt > 50) {
          const r = Math.random();
          if (this.addCount() < 2 && r < 0.25) this.setMode('summon');
          else if (r < 0.6) this.setMode('spiral'); else this.setMode('grid');
        }
      } else if (this.mode === 'spiral') {
        const arms = ph2 ? 3 : 2;
        if (this.mt % 5 === 0 && this.mt < 150) {
          this.spiral += 0.45;
          for (let i = 0; i < arms; i++) { const a = this.spiral + i * TAU / arms; G.add(new E.Shot(this.x, this.y - 8, Math.cos(a), Math.sin(a), { speed: 1.3, color: i % 2 ? '#00f0ff' : '#ff2bd6' })); }
          if (this.mt % 15 === 0) NE.Audio.sfx('eshoot');
        }
        if (this.mt > 160) this.setMode('rest');
      } else if (this.mode === 'grid') {
        if (this.mt === 1) {
          NE.Audio.sfx('telegraph');
          const n = ph2 ? 6 : 4, base = Math.random() * TAU;
          for (let i = 0; i < n; i++) G.add(new E.Beam(this.x, this.y - 8, base + i * TAU / n, 260, 50 + i * 4, 18, 3, '#9d4dff'));
        }
        if (this.mt === 62 && ph2) { const base = Math.random() * TAU; for (let i = 0; i < 6; i++) G.add(new E.Beam(this.x, this.y - 8, base + i * TAU / 6, 260, 44, 18, 3, '#ff2bd6')); }
        if (this.mt > 120) this.setMode('rest');
      } else if (this.mode === 'summon') {
        if (this.mt === 26) { this.summon('glitch', this.x - 36, this.y + 20); this.summon('glitch', this.x + 36, this.y + 20); }
        if (this.mt > 60) this.setMode('idle');
      } else if (this.mode === 'rest') {
        if (this.mt > (ph2 ? 100 : 130)) this.setMode('idle');
      }
    }
    render(g) {
      const t = this.t, v = this.ring;
      g.fillStyle = '#05030c'; g.beginPath(); g.arc(0, -12, 11, 0, TAU); g.fill();
      for (let i = 0; i < 12; i++) {
        const w = 6 + Math.floor(U.hash(i, Math.floor(t / 4), 1) * 14), off = Math.floor(U.hash(i, Math.floor(t / 4), 2) * 6) - 3;
        g.fillStyle = this.C(i % 2 ? '#ff2bd6' : '#00f0ff'); const y = -22 + i * 2, hw = Math.sqrt(Math.max(0, 121 - (y + 12) * (y + 12)));
        g.fillRect(-Math.min(hw, w / 2) + off, y, Math.min(hw, w / 2) * 2, 2);
      }
      g.fillStyle = this.fl ? '#fff' : '#ffffff'; g.fillRect(-1, -13, 2, 2);
      g.lineWidth = 2;
      for (let r = 0; r < 2; r++) {
        const rad = 17 + r * 6;
        g.strokeStyle = r ? 'rgba(255,43,214,' + (0.9 * v) + ')' : 'rgba(0,240,255,' + (0.9 * v) + ')';
        g.beginPath(); g.ellipse(0, -12, rad, rad * 0.45, t * 0.03 * (r ? -1 : 1), 0, TAU); g.stroke();
      }
      S.glow(g, 0, -12, 30, this.vulnerable() ? '#00f0ff' : '#9d4dff', 0.45);
      if (this.mode === 'rest' && t % 8 < 4) { g.fillStyle = '#ffe94d'; g.fillRect(-1, -32, 2, 4); }
    }
  };

  // ------------------------------------------------------------------ fabrique
  NE.Spawn.enemy = function (s) {
    const G = GM();
    if (s.id && s.once && G.flag('kill:' + G.map.id + ':' + s.id)) return null;
    if (s.room && G.flag('clr:' + G.map.id + ':' + s.room)) return null;
    const C = EN[s.kind];
    if (!C) throw new Error('ennemi inconnu ' + s.kind);
    return new C(s);
  };
})();
