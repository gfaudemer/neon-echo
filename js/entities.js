/* NEON ECHO — entités : base, collisions, joueur, projectiles, bombes, grappin, loot */
(function () {
  'use strict';
  const NE = window.NE, G0 = NE.Gfx, P = G0.P, U = NE.U, S = NE.Spr, TS = 16;
  const DX = NE.DX, DY = NE.DY;
  const E = (NE.E = {});
  const GM = () => NE.Game;

  class Ent {
    constructor(x, y) { this.x = x; this.y = y; this.hw = 5; this.hh = 4; this.dead = false; this.t = 0; this.solid = false; }
    update() {}
    draw() {}
    overlaps(o, pad) { pad = pad || 0; return Math.abs(this.x - o.x) < this.hw + o.hw + pad && Math.abs(this.y - o.y) < this.hh + o.hh + pad; }
    dist(o) { return Math.hypot(this.x - o.x, this.y - o.y); }
  }
  E.Ent = Ent;

  // ------------------------------------------------------------------ déplacement avec collisions (par axe, pas de 1 px)
  NE.moveEnt = function (e, dx, dy, o) {
    o = o || {};
    const G = GM(), m = G.map, res = { x: false, y: false };
    const solids = G.solids;
    const hazardAtPoint = (nx, ny) => m.hazardAt(Math.floor(nx / TS), Math.floor(ny / TS), G.t);
    const blocked = (nx, ny) => {
      if (!o.ghost && m.boxBlocked(nx, ny, e.hw, e.hh)) return true;
      if (o.avoid) { const h = hazardAtPoint(nx, ny); if (h && !hazardAtPoint(e.x, e.y)) return true; }
      if (!o.ghost && !e.noSolids) {
        for (let i = 0; i < solids.length; i++) {
          const s = solids[i];
          if (s === e || s.dead) continue;
          if (Math.abs(nx - s.x) < e.hw + s.hw && Math.abs(ny - s.y) < e.hh + s.hh) {
            if (Math.abs(e.x - s.x) < e.hw + s.hw && Math.abs(e.y - s.y) < e.hh + s.hh) continue;
            return true;
          }
        }
      }
      return false;
    };
    const stepAxis = (ax, d) => {
      const n = Math.ceil(Math.abs(d));
      if (!n) return;
      const sd = d / n;
      for (let i = 0; i < n; i++) {
        const nx = ax === 'x' ? e.x + sd : e.x, ny = ax === 'y' ? e.y + sd : e.y;
        if (blocked(nx, ny)) { res[ax] = true; return; }
        e.x = nx; e.y = ny;
      }
    };
    stepAxis('x', dx); stepAxis('y', dy);
    return res;
  };
  NE.canStand = function (x, y, hw, hh) {
    const m = GM().map;
    return !m.boxBlocked(x, y, hw, hh);
  };

  // ------------------------------------------------------------------ joueur
  class Player extends Ent {
    constructor(x, y) {
      super(x, y);
      this.hw = 5; this.hh = 4;
      this.dir = 0; this.state = 'free'; this.sheet = S.sheet('vex');
      this.inv = 0; this.kx = 0; this.ky = 0; this.swingT = -1; this.chg = 0; this.spinT = -1;
      this.dashT = 0; this.dashCd = 0; this.itemCd = 0; this.anim = 0; this.moving = false;
      this.safe = { x, y }; this.safeT = 0; this.fallT = 0; this.fallKind = 'pit'; this.hitSet = new Set();
      this.hook = null; this.pull = null; this.castT = 0; this.hurtT = 0; this.forcePose = null; this.liftIcon = null;
      this.enT = 0; this.dashDir = [0, 1]; this.pitT = 0; this.lowT = 0; this.chargeReady = false; this.trail = [];
      this.light = { r: 46, c: '#00f0ff', a: 0.3 };
      this.name = 'player';
    }
    get st() { return GM().state.player; }

    update() {
      const G = GM(), In = NE.Input, st = this.st, m = G.map;
      this.t++;
      if (this.inv > 0) this.inv--;
      if (this.hurtT > 0) this.hurtT--;
      if (this.dashCd > 0) this.dashCd--;
      if (this.itemCd > 0) this.itemCd--;
      if (this.castT > 0) this.castT--;
      if (this.state === 'dead') return;
      // énergie
      if (st.en < st.maxEn) { this.enT++; if (this.enT > 50) { st.en++; this.enT = 0; } } else this.enT = 0;
      if (st.hp <= 2 && st.hp > 0 && G.canAct()) { this.lowT++; if (this.lowT > 100) { this.lowT = 0; NE.Audio.sfx('lowhp'); } }
      // aimant des chaînes de rail & tapis
      let ax = 0, ay = 0;
      const tx = Math.floor(this.x / TS), ty = Math.floor(this.y / TS);
      if (this.state !== 'dash' && this.state !== 'pull' && this.state !== 'fall') {
        const pu = m.pushAt(tx, ty);
        if (pu) { ax += pu[0] * 0.7; ay += pu[1] * 0.7; }
      }
      // recul
      if (Math.abs(this.kx) > 0.05 || Math.abs(this.ky) > 0.05) {
        ax += this.kx; ay += this.ky; this.kx *= 0.84; this.ky *= 0.84;
      } else { this.kx = 0; this.ky = 0; }

      if (this.state === 'fall') { this.updateFall(); return; }
      if (this.state === 'pull') { this.updatePull(); return; }

      const can = G.canAct() && !this.forcePose;
      const d = can ? In.dir() : { x: 0, y: 0 };
      let mx = 0, my = 0;

      if (this.state === 'dash') {
        this.updateDash(); this.finishFrame();
        return;
      }

      if (can) {
        // actions
        const target = (this.state === 'free' && this.castT === 0) ? this.findTarget() : null;
        G.hint = target && target.prompt ? { e: target, text: target.prompt } : null;
        if (this.state === 'free' && this.castT === 0) {
          if (In.pressed('interact') || (In.pressed('sword') && target)) {
            if (target) { this.startInteract(target); }
            else if (In.pressed('sword')) this.startSwing();
          } else if (In.pressed('sword')) this.startSwing();
          if (In.pressed('item')) this.useItem();
          if (In.pressed('cycle')) G.cycleItem();
          if (In.pressed('dash') && st.items.dash && this.dashCd === 0) this.startDash(d);
        }
      } else G.hint = null;

      // charge
      if (this.state === 'free' && can) {
        if (In.held('sword') && this.chg >= 0 && this.chgArmed) {
          this.chg++;
          if (this.chg === 40) { NE.Audio.sfx('charge'); this.chargeReady = true; }
        } else {
          if (this.chargeReady && !In.held('sword')) { this.startSpin(); }
          this.chg = 0; this.chargeReady = false; this.chgArmed = false;
        }
      }

      // vitesse
      let speed = 1.15;
      if (this.state === 'swing') speed = 0.3;
      else if (this.state === 'spin') speed = 0.25;
      else if (this.chg > 8) speed = 0.75;
      if (this.castT > 0) speed = 0;
      if (d.x || d.y) {
        const n = d.x && d.y ? 0.7071 : 1;
        mx = d.x * speed * n; my = d.y * speed * n;
        if (this.state === 'free' && this.castT === 0) {
          if (d.x && d.y) { if (!(this.dir === 1 && d.x < 0) && !(this.dir === 2 && d.x > 0) && !(this.dir === 0 && d.y > 0) && !(this.dir === 3 && d.y < 0)) this.dir = d.x < 0 ? 1 : 2; }
          else this.dir = NE.dirFromVec(d.x, d.y);
        }
        this.anim++;
      } else this.anim = 0;
      this.moving = !!(d.x || d.y);

      // mouvement + glissade dans les coins
      const rx = NE.moveEnt(this, mx + ax, 0);
      if (rx.x && mx) this.nudge('x', Math.sign(mx));
      const ry = NE.moveEnt(this, 0, my + ay);
      if (ry.y && my) this.nudge('y', Math.sign(my));
      if ((rx.x && mx) || (ry.y && my)) this.bump(mx, my);

      // armes
      if (this.state === 'swing') this.updateSwing();
      else if (this.state === 'spin') this.updateSpin();
      this.finishFrame();
    }

    finishFrame() {
      const G = GM(), m = G.map;
      if (this.state === 'dash' || this.state === 'pull') return;
      const tx = Math.floor(this.x / TS), ty = Math.floor(this.y / TS);
      const hz = m.hazardAt(tx, ty, G.t);
      if (hz === 'pit') { this.pitT++; if (this.pitT > 2) this.startFall('pit'); } else this.pitT = 0;
      if (hz === 'acid' && this.state !== 'fall') this.startFall('acid');
      if (hz === 'shock' && this.inv === 0 && this.state !== 'fall') {
        this.hurt(2, this.x - (this.dir === 3 ? 0 : DX[this.dir]) * 8, this.y - DY[this.dir] * 8, { kb: 3.2 });
      }
      // dernière position sûre
      if (this.state === 'free' || this.state === 'swing') {
        this.safeT++;
        if (this.safeT > 8) {
          this.safeT = 0;
          let ok = true;
          for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) { if (m.hazardAt(tx + i, ty + j, 0) || m.solidAt(tx + i, ty + j) && false) { ok = false; break; } }
          if (ok && !m.hazardAt(tx, ty, 0)) { this.safe.x = this.x; this.safe.y = this.y; }
        }
      }
    }

    nudge(axis, s) {
      const m = GM().map;
      for (let k = 1; k <= 5; k++) {
        for (const sg of [-1, 1]) {
          const nx = axis === 'x' ? this.x + s : this.x + sg * k, ny = axis === 'x' ? this.y + sg * k : this.y + s;
          if (!m.boxBlocked(nx, ny, this.hw, this.hh)) {
            const px = axis === 'x' ? this.x : this.x + sg * 0.8, py = axis === 'x' ? this.y + sg * 0.8 : this.y;
            if (!m.boxBlocked(px, py, this.hw, this.hh)) { this.x = px; this.y = py; }
            return;
          }
        }
      }
    }
    bump(mx, my) {
      const G = GM(), m = G.map;
      const fx = this.x + DX[this.dir] * (this.hw + 1.5), fy = this.y + DY[this.dir] * (this.hh + 1.5);
      const tx = Math.floor(fx / TS), ty = Math.floor(fy / TS);
      const o = m.oAt(tx, ty);
      if (o && (o.name === 'LOCK' || o.name === 'BOSSLOCK')) {
        this.bumpT = (this.bumpT || 0) + 1;
        if (this.bumpT > 8) { this.bumpT = 0; G.tryUnlock(tx, ty); }
      } else this.bumpT = 0;
    }

    // ---------------------------------------------------------- interactions
    findTarget() {
      const G = GM();
      const px = this.x + DX[this.dir] * 9, py = this.y + DY[this.dir] * 9;
      let best = null, bd = 1e9;
      for (const e of G.ents) {
        if (e === this || !e.interact || e.dead || e.noInteract) continue;
        const dx = Math.abs(e.x - px) - (e.hw + 5), dy = Math.abs(e.y - py) - (e.hh + 5);
        if (dx < 0 && dy < 0) { const d = Math.hypot(e.x - this.x, e.y - this.y); if (d < bd) { bd = d; best = e; } }
      }
      return best;
    }
    startInteract(e) {
      const G = GM();
      NE.Audio.sfx('select');
      G.run(async () => { await e.interact(this); });
    }

    // ---------------------------------------------------------- lame
    get swordDmg() { return this.st.sword >= 2 ? 2 : 1; }
    startSwing() {
      if (this.state !== 'free') return;
      this.state = 'swing'; this.swingT = 0; this.hitSet = new Set(); this.chg = 0; this.chargeReady = false; this.chgArmed = true;
      NE.Audio.sfx('swing');
    }
    swingRect() {
      const d = this.dir, x = this.x, y = this.y;
      if (d === 0) return { x0: x - 13, x1: x + 13, y0: y - 3, y1: y + 19 };
      if (d === 3) return { x0: x - 13, x1: x + 13, y0: y - 21, y1: y + 3 };
      if (d === 1) return { x0: x - 21, x1: x + 3, y0: y - 13, y1: y + 9 };
      return { x0: x - 3, x1: x + 21, y0: y - 13, y1: y + 9 };
    }
    updateSwing() {
      const G = GM();
      this.swingT++;
      if (this.swingT >= 3 && this.swingT <= 9) this.applySwordHit(this.swingRect(), this.swordDmg, 1);
      if (this.swingT >= 14) {
        this.state = 'free'; this.swingT = -1;
      }
    }
    startSpin() {
      this.state = 'spin'; this.spinT = 0; this.hitSet = new Set(); this.chg = 0; this.chargeReady = false;
      NE.Audio.sfx('spin');
    }
    updateSpin() {
      this.spinT++;
      if (this.spinT >= 2 && this.spinT <= 14) this.applySwordHit({ x0: this.x - 27, x1: this.x + 27, y0: this.y - 27, y1: this.y + 22, round: true }, this.swordDmg * 2, 1.6);
      if (this.spinT >= 18) { this.state = 'free'; this.spinT = -1; }
    }
    applySwordHit(r, dmg, kbMul) {
      const G = GM(), m = G.map;
      for (const e of G.ents) {
        if (e.dead || this.hitSet.has(e)) continue;
        if (e.enemy) {
          const inX = e.x + e.hw > r.x0 && e.x - e.hw < r.x1, inY = e.y + e.hh > r.y0 && e.y - e.hh < r.y1;
          if (!inX || !inY) continue;
          if (r.round && Math.hypot(e.x - this.x, e.y - this.y) > 30 + Math.max(e.hw, e.hh)) continue;
          this.hitSet.add(e);
          const ang = Math.atan2(e.y - this.y, e.x - this.x);
          e.hurt(dmg, ang, this, kbMul, r.round ? 'spin' : 'sword');
        } else if (e.shot && !e.friendly) {
          if (e.x > r.x0 && e.x < r.x1 && e.y > r.y0 && e.y < r.y1) { this.hitSet.add(e); e.reflect(this); }
        } else if (e.onHit) {
          if (e.x + e.hw > r.x0 && e.x - e.hw < r.x1 && e.y + e.hh > r.y0 && e.y - e.hh < r.y1) { this.hitSet.add(e); e.onHit('sword', this); }
        }
      }
      // tuiles cassables
      const x0 = Math.floor(r.x0 / TS), x1 = Math.floor(r.x1 / TS), y0 = Math.floor(r.y0 / TS), y1 = Math.floor(r.y1 / TS);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        const o = m.oAt(tx, ty);
        if (o && o.breakable && !o.crack) {
          const key = tx + ',' + ty;
          if (this.hitSet.has(key)) continue;
          if (r.round && Math.hypot((tx + 0.5) * TS - this.x, (ty + 0.5) * TS - this.y) > 34) continue;
          this.hitSet.add(key);
          G.breakTile(tx, ty, false);
        } else if (o && o.solid && !o.breakable && !this.hitSet.has('c' + tx + ',' + ty) && this.swingT === 4) {
          this.hitSet.add('c' + tx + ',' + ty);
          if (o.wall || o.name === 'INVIS') {
            if (Math.abs((tx + 0.5) * TS - this.x) < 20 && Math.abs((ty + 0.5) * TS - this.y) < 20) { NE.Audio.sfx('clang'); G.spark((tx + 0.5) * TS - DX[this.dir] * 2, (ty + 0.5) * TS - DY[this.dir] * 2 + (this.dir === 0 ? 0 : 0), '#ffffff', 4, 1.2, 12); }
          }
        }
      }
    }

    // ---------------------------------------------------------- objets
    useItem() {
      const G = GM(), st = this.st;
      const sel = st.sel;
      if (!sel || this.itemCd > 0) return;
      const fx = this.x + DX[this.dir] * 10, fy = this.y + DY[this.dir] * 10 - 3;
      switch (sel) {
        case 'disruptor':
          if (st.en < 1) { NE.Audio.sfx('error'); G.toast('Énergie insuffisante'); this.itemCd = 20; return; }
          st.en -= 1; this.itemCd = 15; this.castT = 7; this.enT = 0;
          G.add(new Shot(this.x + DX[this.dir] * 8, this.y - 4 + DY[this.dir] * 8, DX[this.dir], DY[this.dir], { friendly: true, dmg: 1 }));
          NE.Audio.sfx('shoot');
          break;
        case 'bombs':
          if (st.bombs < 1) { NE.Audio.sfx('error'); G.toast('Plus de bombes EMP'); this.itemCd = 20; return; }
          {
            let bx = this.x + DX[this.dir] * 12, by = this.y + DY[this.dir] * 12;
            if (GM().map.boxBlocked(bx, by, 4, 4)) { bx = this.x; by = this.y; }
            st.bombs--; this.itemCd = 22; this.castT = 6;
            G.add(new Bomb(bx, by));
            NE.Audio.sfx('bombset');
          }
          break;
        case 'hook':
          if (this.hook && !this.hook.dead) return;
          this.hook = new Hook(this, this.dir); G.add(this.hook);
          this.itemCd = 26; this.castT = 6;
          NE.Audio.sfx('grapple');
          break;
        case 'emp':
          if (st.en < 4) { NE.Audio.sfx('error'); G.toast('Énergie insuffisante'); this.itemCd = 20; return; }
          st.en -= 4; this.itemCd = 40; this.castT = 12; this.enT = 0;
          G.add(new Pulse(this.x, this.y));
          NE.Audio.sfx('pulse');
          break;
      }
    }

    startDash(d) {
      let dx = d.x, dy = d.y;
      if (!dx && !dy) { dx = DX[this.dir]; dy = DY[this.dir]; }
      const n = Math.hypot(dx, dy);
      this.dashDir = [dx / n, dy / n]; this.dashT = 10; this.state = 'dash'; this.inv = Math.max(this.inv, 14);
      this.swingT = -1; this.chg = 0; this.chargeReady = false; this.trail = [];
      NE.Audio.sfx('dash');
    }
    updateDash() {
      const G = GM();
      this.dashT--;
      const sp = 4.8;
      const r1 = NE.moveEnt(this, this.dashDir[0] * sp, 0);
      const r2 = NE.moveEnt(this, 0, this.dashDir[1] * sp);
      if (Math.abs(this.dashDir[0]) > Math.abs(this.dashDir[1])) this.dir = this.dashDir[0] < 0 ? 1 : 2; else this.dir = this.dashDir[1] < 0 ? 3 : 0;
      this.trail.push({ x: this.x, y: this.y, dir: this.dir, a: 1 });
      if (this.trail.length > 6) this.trail.shift();
      if (this.t % 2 === 0) G.spark(this.x, this.y - 2, '#00f0ff', 1, 0.5, 14);
      if (this.dashT <= 0 || (r1.x && r2.y) || ((r1.x || r2.y) && this.dashT < 6)) {
        this.state = 'free'; this.dashCd = 22; this.dashT = 0;
      }
    }

    // ---------------------------------------------------------- dégâts / chute
    hurt(n, sx, sy, o) {
      o = o || {};
      const G = GM(), st = this.st;
      if (this.state === 'dead' || this.state === 'dash' || this.state === 'pull') return false;
      if (this.inv > 0 && !o.force) return false;
      if (G.cheat && G.cheat.god) return false;
      st.hp = Math.max(0, st.hp - n);
      this.inv = o.inv || 70; this.hurtT = 12;
      if (sx !== undefined) {
        const a = Math.atan2(this.y - sy, this.x - sx), kb = o.kb || 2.6;
        this.kx = Math.cos(a) * kb; this.ky = Math.sin(a) * kb;
      }
      if (this.state === 'swing' || this.state === 'spin') { this.state = 'free'; this.swingT = -1; this.spinT = -1; }
      this.chg = 0; this.chargeReady = false; this.castT = 0;
      NE.Audio.sfx(st.hp <= 0 ? 'bosshit' : 'hurt');
      G.shake(3, 10); G.flash('#ff2a4d', 0.25);
      G.hitstop = 4;
      G.spark(this.x, this.y - 6, '#ff2a4d', 8, 1.6, 22);
      if (st.hp <= 0) G.playerDie();
      return true;
    }
    heal(n) { const st = this.st; st.hp = Math.min(st.maxHp, st.hp + n); }

    startFall(kind) {
      this.state = 'fall'; this.fallT = 0; this.fallKind = kind;
      this.swingT = -1; this.chg = 0; this.chargeReady = false;
      NE.Audio.sfx(kind === 'acid' ? 'hurt' : 'fall');
    }
    updateFall() {
      const G = GM();
      this.fallT++;
      if (this.fallKind === 'acid' && this.fallT % 4 === 0) G.spark(this.x, this.y, '#b6ff3c', 1, 1.2, 18);
      if (this.fallT === 34) {
        this.x = this.safe.x; this.y = this.safe.y; this.kx = this.ky = 0;
        this.state = 'free'; this.pitT = 0; this.inv = 0;
        this.hurt(2, undefined, undefined, { force: true, inv: 80 });
        if (this.state !== 'dead') this.inv = 80;
      }
    }
    updatePull() {
      const G = GM();
      const p = this.pull;
      if (!p) { this.state = 'free'; return; }
      const dx = p.x - this.x, dy = p.y - this.y, dist = Math.hypot(dx, dy);
      this.inv = Math.max(this.inv, 4);
      if (dist < 4.5) { this.x = p.x; this.y = p.y; this.state = 'free'; this.pull = null; this.inv = 12; return; }
      const sp = 4.2, vx = dx / dist * sp, vy = dy / dist * sp;
      const px = this.x, py = this.y;
      NE.moveEnt(this, vx, 0, { ghost: false }); NE.moveEnt(this, 0, vy, { ghost: false });
      if (Math.abs(this.x - px) < 0.01 && Math.abs(this.y - py) < 0.01) { this.state = 'free'; this.pull = null; }
      if (this.t % 2 === 0) G.spark(this.x, this.y - 4, '#b6ff3c', 1, 0.4, 10);
    }

    // ---------------------------------------------------------- rendu
    draw(g) {
      const G = GM();
      const x = Math.round(this.x), y = Math.round(this.y);
      const a0 = Math.atan2(DY[this.dir], DX[this.dir]);
      if (this.state === 'dead') return;
      S.shadow(g, x, y + this.hh, this.state === 'fall' ? 6 * (1 - this.fallT / 40) : 6, 2.5);
      // rémanence du dash
      if (this.state === 'dash') {
        this.trail.forEach((tr, i) => {
          g.globalAlpha = 0.12 + i * 0.05;
          const im = G0.tinted(this.sheet.get(tr.dir, 0, ''), '#00f0ff', 'vex|' + tr.dir + '|0|');
          g.drawImage(im, Math.round(tr.x) - 8, Math.round(tr.y) + this.hh - 22);
        });
        g.globalAlpha = 1;
      }
      let pose = '';
      if (this.forcePose) pose = this.forcePose;
      else if (this.state === 'swing' || this.state === 'spin') pose = 'swing';
      else if (this.castT > 0 || this.state === 'pull') pose = 'cast';
      const walkF = this.moving && this.state === 'free' ? [0, 1, 0, 3][Math.floor(this.anim / 6) % 4] : 0;
      const dirDraw = this.state === 'spin' ? [0, 2, 3, 1][Math.floor(this.spinT / 4) % 4] : this.dir;
      const key = dirDraw + '|' + walkF + '|' + pose;
      const img = this.sheet.get(dirDraw, walkF, pose);
      let alpha = 1;
      if (this.inv > 0 && this.state !== 'dash' && this.state !== 'fall' && Math.floor(this.t / 3) % 2 === 0) alpha = 0.35;
      g.save();
      if (this.state === 'fall') {
        const k = 1 - this.fallT / 34;
        g.translate(x, y + this.hh);
        g.scale(Math.max(0.05, k), Math.max(0.05, k));
        g.globalAlpha = Math.max(0, k);
        if (this.fallKind === 'acid') g.drawImage(G0.tinted(img, '#b6ff3c', 'vex|' + key), -8, -22 + (1 - k) * 18);
        else g.drawImage(img, -8, -22);
        g.restore();
        return;
      }
      g.globalAlpha = alpha;
      g.drawImage(img, x - 8, y + this.hh - 22);
      if (this.hurtT > 6) { g.globalAlpha = 0.7; g.drawImage(G0.tinted(img, '#ffffff', 'vex|' + key), x - 8, y + this.hh - 22); }
      g.globalAlpha = 1;
      // lame
      const hx = x + (this.dir === 1 ? -5 : this.dir === 2 ? 5 : 6), hy = y - 5 + (this.dir === 3 ? -2 : 0);
      if (this.state === 'swing') {
        const k = Math.min(1, this.swingT / 12);
        const s0 = a0 - 1.45, ang = s0 + k * 2.9;
        const al = this.swingT > 11 ? 1 - (this.swingT - 11) / 3 : 1;
        if (this.swingT >= 1) {
          S.arc(g, hx, hy, 14, s0 + Math.max(0, k - 0.45) * 2.9, ang, '#00f0ff', 4, 0.5 * al);
          S.blade(g, hx, hy, ang, 17, '#00f0ff', al);
        }
      } else if (this.state === 'spin') {
        const k = this.spinT / 18, ang = a0 + k * Math.PI * 2 * 1.2;
        S.arc(g, x, y - 4, 19, ang - 2.2, ang, '#ffffff', 4, 0.5);
        S.arc(g, x, y - 4, 19, ang - 1.3, ang, '#00f0ff', 5, 0.7);
        S.blade(g, x, y - 5, ang, 21, '#00f0ff', 1);
      } else if (this.chg > 6) {
        const rdy = this.chg >= 40;
        const bang = a0 - 1.9 + Math.sin(this.t * 0.4) * 0.05;
        S.blade(g, hx, hy, bang, rdy ? 13 : 10, rdy ? '#ffffff' : '#00f0ff', 0.9);
        if (rdy) { S.glow(g, x, y - 4, 22 + Math.sin(this.t * 0.5) * 3, '#ffffff', 0.5); }
        else S.arc(g, x, y - 4, 10 + (40 - this.chg) * 0.3, 0, (this.chg / 40) * 6.28, '#00f0ff', 1, 0.6);
      }
      if (this.liftIcon) g.drawImage(S.icon(this.liftIcon), x - 8, y - 38 + Math.sin(this.t * 0.1) * 1.5);
    }
  }
  E.Player = Player;

  // ------------------------------------------------------------------ projectiles
  class Shot extends Ent {
    constructor(x, y, dx, dy, o) {
      super(x, y);
      o = o || {};
      this.shot = true; this.friendly = !!o.friendly; this.dmg = o.dmg || 1; this.hw = o.r || 3; this.hh = o.r || 3;
      const sp = o.speed || (this.friendly ? 3.6 : 1.7);
      this.vx = dx * sp; this.vy = dy * sp; this.life = o.life || 80; this.color = o.color || (this.friendly ? '#00f0ff' : '#ff2bd6');
      this.big = !!o.big; this.pierce = !!o.pierce; this.noReflect = !!o.noReflect; this.hit = new Set();
      this.light = { r: this.big ? 30 : 20, c: this.color, a: 0.6 };
      this.homing = o.homing || 0;
    }
    reflect(by) {
      if (this.noReflect) return;
      this.friendly = true; this.vx = -this.vx * 1.4; this.vy = -this.vy * 1.4; this.color = '#00f0ff'; this.light.c = this.color; this.hit.clear();
      this.dmg = this.reflectDmg || 2; NE.Audio.sfx('clang'); GM().spark(this.x, this.y, '#ffffff', 6, 1.4, 14);
      GM().hitstop = 2;
    }
    update() {
      const G = GM(), m = G.map;
      this.t++;
      if (this.homing && !this.friendly) {
        const p = G.player, a = Math.atan2(p.y - 6 - this.y, p.x - this.x), cur = Math.atan2(this.vy, this.vx);
        let da = a - cur; while (da > Math.PI) da -= 6.2832; while (da < -Math.PI) da += 6.2832;
        const na = cur + U.clamp(da, -this.homing, this.homing), sp = Math.hypot(this.vx, this.vy);
        this.vx = Math.cos(na) * sp; this.vy = Math.sin(na) * sp;
      }
      const n = Math.ceil(Math.hypot(this.vx, this.vy) / 2);
      for (let i = 0; i < n; i++) {
        this.x += this.vx / n; this.y += this.vy / n;
        const tx = Math.floor(this.x / TS), ty = Math.floor(this.y / TS);
        const o = m.oAt(tx, ty);
        if ((o && o.solid && !o.low) || (m.inb(tx, ty) && m.fAt(tx, ty).solid) || !m.inb(tx, ty)) {
          if (o && o.breakable && this.friendly && !o.crack) G.breakTile(tx, ty, false);
          this.die(true); return;
        }
      }
      if (--this.life <= 0) { this.die(false); return; }
      const hitbox = { x: this.x, y: this.y, hw: this.hw, hh: this.hh };
      if (this.friendly) {
        for (const e of G.ents) {
          if (e.dead || this.hit.has(e)) continue;
          if (e.enemy) {
            if (Math.abs(e.x - this.x) < e.hw + this.hw + 1 && Math.abs(e.y - 5 - this.y) < e.hh + 8 + this.hh) {
              this.hit.add(e); e.hurt(this.dmg, Math.atan2(this.vy, this.vx), this, 0.8, 'shot');
              if (!this.pierce) { this.die(true); return; }
            }
          } else if (e.onHit && Math.abs(e.x - this.x) < e.hw + this.hw && Math.abs(e.y - this.y) < e.hh + this.hh) {
            this.hit.add(e); e.onHit('shot', this); this.die(true); return;
          }
        }
      } else {
        const p = G.player;
        if (Math.abs(p.x - this.x) < p.hw + this.hw && Math.abs(p.y - 5 - this.y) < p.hh + 5 + this.hh) {
          if (p.hurt(this.dmg, this.x, this.y)) { this.die(true); }
        }
      }
    }
    die(spark) {
      this.dead = true;
      if (spark) GM().spark(this.x, this.y, this.color, 5, 1.2, 14);
    }
    draw(g) {
      const x = Math.round(this.x), y = Math.round(this.y);
      const r = this.big ? 4 : 2.5;
      g.fillStyle = this.color; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r * 0.5, 0, 6.3); g.fill();
      g.globalAlpha = 0.4; g.fillStyle = this.color; g.beginPath(); g.arc(x - this.vx * 1.5, y - this.vy * 1.5, r * 0.8, 0, 6.3); g.fill(); g.globalAlpha = 1;
    }
  }
  E.Shot = Shot;

  class Bomb extends Ent {
    constructor(x, y) { super(x, y); this.hw = 4; this.hh = 4; this.fuse = 80; this.light = { r: 24, c: '#ff8a1f', a: 0.5 }; }
    update() {
      this.t++;
      if (--this.fuse <= 0) { this.dead = true; GM().explode(this.x, this.y, 30, { dmg: 4, player: 2, bomb: true }); }
    }
    draw(g) {
      const x = Math.round(this.x), y = Math.round(this.y);
      S.shadow(g, x, y + 3, 5, 2);
      const blink = this.fuse < 30 ? Math.floor(this.t / 3) % 2 : Math.floor(this.t / 8) % 2;
      g.drawImage(S.icon('bomb'), x - 8, y - 12);
      if (blink) { g.fillStyle = '#fff'; g.fillRect(x - 3, y - 6, 6, 6); g.globalAlpha = 0.5; g.fillStyle = '#ff2a4d'; g.fillRect(x - 5, y - 8, 10, 10); g.globalAlpha = 1; }
      if (this.t % 4 === 0) GM().spark(x + 2, y - 11, '#ffe94d', 1, 0.5, 8);
    }
  }
  E.Bomb = Bomb;

  class Blast extends Ent {
    constructor(x, y, r, col) { super(x, y); this.r = r; this.col = col || '#ff8a1f'; this.life = 22; this.light = { r: r * 2.2, c: col || '#ff8a1f', a: 0.9 }; }
    update() { this.t++; this.light.a = 0.9 * (1 - this.t / this.life); if (this.t >= this.life) this.dead = true; }
    draw(g) {
      const k = this.t / this.life;
      g.globalAlpha = 1 - k;
      g.fillStyle = k < 0.3 ? '#ffffff' : this.col;
      g.beginPath(); g.arc(this.x, this.y - 2, this.r * (0.35 + k * 0.75), 0, 6.3); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(this.x, this.y - 2, this.r * (0.5 + k * 0.7), 0, 6.3); g.stroke();
      g.globalAlpha = 1;
    }
  }
  E.Blast = Blast;

  class Pulse extends Ent {
    constructor(x, y) { super(x, y); this.r = 0; this.max = 70; this.hit = new Set(); this.light = { r: 50, c: '#9d4dff', a: 0.5 }; }
    update() {
      const G = GM();
      this.t++; this.r += 3.5;
      if (this.r >= this.max) { this.dead = true; return; }
      for (const e of G.ents) {
        if (e.dead || this.hit.has(e)) continue;
        if (Math.hypot(e.x - this.x, e.y - this.y) < this.r + e.hw) {
          this.hit.add(e);
          if (e.enemy && e.robot) e.stun(200, 'emp');
          if (e.onHit) e.onHit('emp', this);
        }
      }
    }
    draw(g) {
      g.globalAlpha = 1 - this.r / this.max;
      S.arc(g, this.x, this.y - 4, this.r, 0, 6.3, '#9d4dff', 3);
      S.arc(g, this.x, this.y - 4, Math.max(1, this.r - 4), 0, 6.3, '#ffffff', 1);
      g.globalAlpha = 1;
    }
  }
  E.Pulse = Pulse;

  class Hook extends Ent {
    constructor(owner, dir) {
      super(owner.x, owner.y);
      this.owner = owner; this.dir = dir; this.len = 8; this.max = 92; this.mode = 'out'; this.hw = 3; this.hh = 3;
      this.light = { r: 18, c: '#b6ff3c', a: 0.5 }; this.carry = null;
    }
    tip() { return { x: this.owner.x + DX[this.dir] * this.len, y: this.owner.y - 4 + DY[this.dir] * this.len }; }
    update() {
      const G = GM(), m = G.map, o = this.owner;
      this.t++;
      const tp = this.tip(); this.x = tp.x; this.y = tp.y;
      if (o.state === 'dead') { this.dead = true; return; }
      if (this.mode === 'out') {
        for (let i = 0; i < 6 && this.mode === 'out'; i++) {
          this.len += 1;
          const t2 = this.tip(); this.x = t2.x; this.y = t2.y;
          const tx = Math.floor(this.x / TS), ty = Math.floor(this.y / TS);
          const to = m.oAt(tx, ty);
          if (!m.inb(tx, ty)) { this.mode = 'back'; break; }
          if (to && to.anchor) {
            this.mode = 'pull'; NE.Audio.sfx('hook');
            // point d'arrivée : devant l'ancre
            const px = this.dir === 1 ? (tx + 1) * TS + o.hw + 0.5 : this.dir === 2 ? tx * TS - o.hw - 0.5 : o.x;
            const py = this.dir === 3 ? (ty + 1) * TS + o.hh + 0.5 : this.dir === 0 ? ty * TS - o.hh - 0.5 : o.y;
            o.pull = { x: px, y: py }; o.state = 'pull'; o.swingT = -1;
            break;
          }
          if ((to && to.solid) || m.fAt(tx, ty).solid && m.fAt(tx, ty).name !== 'VOID') { this.mode = 'back'; NE.Audio.sfx('clang'); G.spark(this.x, this.y, '#ffffff', 4, 1, 10); break; }
          for (const e of G.ents) {
            if (e.dead) continue;
            if (e.enemy && Math.abs(e.x - this.x) < e.hw + 4 && Math.abs(e.y - 5 - this.y) < e.hh + 8) { e.stun(70, 'hook'); this.mode = 'back'; NE.Audio.sfx('hit'); break; }
            if (e.kind === 'pickup' && Math.abs(e.x - this.x) < 8 && Math.abs(e.y - this.y) < 8) { this.carry = e; this.mode = 'back'; break; }
            if (e.onHit && e.hookable && Math.abs(e.x - this.x) < e.hw + 3 && Math.abs(e.y - this.y) < e.hh + 3) { e.onHit('hook', this); this.mode = 'back'; break; }
          }
          if (this.len >= this.max) this.mode = 'back';
        }
      } else if (this.mode === 'back') {
        this.len -= 8;
        if (this.carry) { this.carry.x = this.x; this.carry.y = this.y; }
        if (this.len <= 6) { this.dead = true; }
      } else if (this.mode === 'pull') {
        if (o.state !== 'pull') this.dead = true;
      }
    }
    draw(g) {
      const o = this.owner;
      const x0 = Math.round(o.x + DX[this.dir] * 5), y0 = Math.round(o.y - 4 + DY[this.dir] * 5);
      const tp = this.tip();
      g.strokeStyle = '#b6ff3c'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(Math.round(tp.x), Math.round(tp.y)); g.stroke();
      g.strokeStyle = 'rgba(182,255,60,.3)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(Math.round(tp.x), Math.round(tp.y)); g.stroke();
      g.fillStyle = '#e8ffb0'; g.fillRect(Math.round(tp.x) - 2, Math.round(tp.y) - 2, 4, 4);
      g.fillStyle = '#b6ff3c'; g.fillRect(Math.round(tp.x) - 1, Math.round(tp.y) - 1, 2, 2);
    }
  }
  E.Hook = Hook;

  // ------------------------------------------------------------------ ramassables
  class Pickup extends Ent {
    constructor(x, y, kind, val, o) {
      super(x, y);
      o = o || {};
      this.kind2 = kind; this.kind = 'pickup'; this.val = val || 1; this.hw = 5; this.hh = 5;
      this.life = o.life === undefined ? 900 : o.life; this.flagKey = o.flagKey || null;
      this.vz = o.pop === false ? 0 : 2.2; this.z = 0; this.a = Math.random() * 6; this.magnet = kind === 'credit';
      this.light = { r: 14, c: kind === 'heart' ? '#ff2bd6' : kind === 'credit' ? '#ffe94d' : '#00f0ff', a: 0.4 };
      this.icon = { heart: 'cell2', credit: 'credit', energy: 'energy', bomb: 'bomb', key: 'key', frag: 'frag' }[kind] || 'star';
    }
    update() {
      const G = GM(), p = G.player;
      this.t++;
      if (this.vz !== 0 || this.z > 0) { this.z += this.vz; this.vz -= 0.18; if (this.z <= 0) { this.z = 0; this.vz = this.vz < -0.8 ? -this.vz * 0.4 : 0; } }
      if (this.life > 0 && this.t > this.life) { this.dead = true; return; }
      if (p.state === 'dead') return;
      const d = Math.hypot(p.x - this.x, p.y - this.y);
      if (this.magnet && d < 42 && this.t > 20) { this.x += (p.x - this.x) / d * 1.6; this.y += (p.y - this.y) / d * 1.6; }
      if (d < 11 && this.t > 10 && G.canAct()) this.collect(p);
    }
    collect(p) {
      const G = GM(), st = G.state.player;
      this.dead = true;
      switch (this.kind2) {
        case 'heart': p.heal(2 * this.val); NE.Audio.sfx('heart'); G.floatText(p.x, p.y - 18, '+PV', '#ff6ab0'); break;
        case 'credit': st.cr = Math.min(9999, st.cr + this.val); NE.Audio.sfx('credit'); G.floatText(p.x, p.y - 18, '+' + this.val, '#ffe94d'); break;
        case 'energy': st.en = Math.min(st.maxEn, st.en + 4 * this.val); NE.Audio.sfx('pickup'); G.floatText(p.x, p.y - 18, '+ÉNERGIE', '#00f0ff'); break;
        case 'bomb': st.bombs = Math.min(st.maxBombs, st.bombs + this.val); NE.Audio.sfx('pickup'); G.floatText(p.x, p.y - 18, '+' + this.val + ' EMP', '#ff8a1f'); break;
        case 'key': {
          const id = this.onCollectKey || (G.map.dungeon && G.map.dungeon.key) || 'd1';
          if (this.flagKey) G.setFlag(this.flagKey, true);
          G.run(async () => { await G.give('key:' + id); });
          return;
        }
        case 'frag': if (this.flagKey) G.setFlag(this.flagKey, true); G.run(async () => { await G.give('frag'); }); return;
        default: NE.Audio.sfx('pickup');
      }
      if (this.flagKey) G.setFlag(this.flagKey, true);
    }
    draw(g) {
      if (this.life > 0 && this.t > this.life - 150 && Math.floor(this.t / 4) % 2) return;
      const x = Math.round(this.x), y = Math.round(this.y);
      S.shadow(g, x, y + 3, 4, 1.5, 0.3);
      const bob = Math.sin((this.t + this.a * 10) * 0.08) * 1.5;
      g.drawImage(S.icon(this.icon), x - 8, Math.round(y - 12 - this.z - 2 + bob));
    }
  }
  E.Pickup = Pickup;

  // ------------------------------------------------------------------ zones d'attaque (ennemis / boss)
  class Zone extends Ent {
    constructor(x, y, r, delay, dur, dmg, col) { super(x, y); this.r = r; this.delay = delay; this.dur = dur; this.dmg = dmg; this.col = col || '#ff2a4d'; this.did = false; this.enemyZone = true; }
    update() {
      const G = GM(), p = G.player;
      this.t++;
      if (this.t === this.delay) { G.shake(2, 8); NE.Audio.sfx('thud'); }
      if (this.t >= this.delay && this.t < this.delay + this.dur && !this.did) {
        if (Math.hypot(p.x - this.x, p.y - this.y) < this.r + 3) { if (p.hurt(this.dmg, this.x, this.y)) this.did = true; }
      }
      if (this.t >= this.delay + this.dur) this.dead = true;
    }
    draw(g) {
      const k = this.t < this.delay ? this.t / this.delay : 1;
      if (this.t < this.delay) {
        g.globalAlpha = 0.25 + 0.2 * Math.sin(this.t * 0.5);
        g.fillStyle = this.col; g.beginPath(); g.arc(this.x, this.y, this.r, 0, 6.3); g.fill();
        g.globalAlpha = 0.9; g.strokeStyle = this.col; g.lineWidth = 1; g.beginPath(); g.arc(this.x, this.y, this.r * k, 0, 6.3); g.stroke();
        g.beginPath(); g.arc(this.x, this.y, this.r, 0, 6.3); g.stroke(); g.globalAlpha = 1;
      } else {
        const j = (this.t - this.delay) / this.dur;
        g.globalAlpha = 1 - j; g.fillStyle = '#fff'; g.beginPath(); g.arc(this.x, this.y, this.r * (0.6 + j * 0.4), 0, 6.3); g.fill();
        g.fillStyle = this.col; g.beginPath(); g.arc(this.x, this.y, this.r, 0, 6.3); g.globalAlpha = 0.5 * (1 - j); g.fill(); g.globalAlpha = 1;
      }
    }
  }
  E.Zone = Zone;

  class Beam extends Ent {
    constructor(x, y, ang, len, delay, dur, dmg, col, follow) {
      super(x, y); this.ang = ang; this.len = len; this.delay = delay; this.dur = dur; this.dmg = dmg; this.col = col || '#ff2a4d'; this.follow = follow || null; this.enemyZone = true; this.did = false;
      this.light = { r: 26, c: this.col, a: 0.4 };
    }
    update() {
      const G = GM(), p = G.player;
      this.t++;
      if (this.follow) { this.x = this.follow.x; this.y = this.follow.y - 4; if (this.t < this.delay * 0.7 && this.aim) this.ang = Math.atan2(p.y - 6 - this.y, p.x - this.x); }
      if (this.t === this.delay) NE.Audio.sfx('laser');
      if (this.t >= this.delay && this.t < this.delay + this.dur) {
        const ex = this.x + Math.cos(this.ang) * this.len, ey = this.y + Math.sin(this.ang) * this.len;
        const dx = ex - this.x, dy = ey - this.y, l2 = dx * dx + dy * dy;
        let u = ((p.x - this.x) * dx + (p.y - 6 - this.y) * dy) / l2; u = U.clamp(u, 0, 1);
        const d = Math.hypot(p.x - (this.x + dx * u), p.y - 6 - (this.y + dy * u));
        if (d < 6 && !this.did && p.hurt(this.dmg, this.x, this.y)) this.did = true;
      }
      if (this.t >= this.delay + this.dur) this.dead = true;
    }
    draw(g) {
      const ex = this.x + Math.cos(this.ang) * this.len, ey = this.y + Math.sin(this.ang) * this.len;
      if (this.t < this.delay) {
        g.globalAlpha = 0.35 + 0.3 * Math.sin(this.t * 0.6); g.strokeStyle = this.col; g.lineWidth = 1;
        g.beginPath(); g.moveTo(this.x, this.y); g.lineTo(ex, ey); g.stroke(); g.globalAlpha = 1;
      } else {
        const j = (this.t - this.delay) / this.dur, w = 7 * (1 - j * 0.6);
        g.globalAlpha = 0.55; g.strokeStyle = this.col; g.lineWidth = w + 4; g.beginPath(); g.moveTo(this.x, this.y); g.lineTo(ex, ey); g.stroke();
        g.globalAlpha = 1; g.strokeStyle = '#fff'; g.lineWidth = w * 0.5; g.beginPath(); g.moveTo(this.x, this.y); g.lineTo(ex, ey); g.stroke();
      }
    }
  }
  E.Beam = Beam;
})();
