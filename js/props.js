/* NEON ECHO — éléments de décor interactifs : PNJ, coffres, terminaux, portails, verrous de salle */
(function () {
  'use strict';
  const NE = window.NE, G0 = NE.Gfx, P = G0.P, F = G0.F, U = NE.U, S = NE.Spr, TS = 16, E = NE.E, Ent = E.Ent;
  const DX = NE.DX, DY = NE.DY;
  const GM = () => NE.Game;
  const ctr = (s) => ({ x: (s.x + (s.w || 1) / 2) * TS, y: (s.y + (s.h || 1) / 2) * TS });

  // ------------------------------------------------------------------ PNJ
  class NPC extends Ent {
    constructor(s) {
      const c = ctr(s);
      super(c.x, c.y);
      this.hw = 5; this.hh = 4; this.solid = true;
      this.sheet = S.sheet(s.sprite || 'civA'); this.dir = s.dir || 0; this.script = s.script; this.nm = s.name || '';
      this.prompt = s.prompt || 'Parler'; this.look = s.look !== false; this.wander = s.wander || 0; this.home = { x: c.x, y: c.y };
      this.marker = s.marker || null; this.step = 0; this.walkT = 0; this.waitT = 60 + Math.floor(Math.random() * 120); this.tx = c.x; this.ty = c.y;
      this.s = s;
    }
    update() {
      const G = GM(), p = G.player;
      this.t++;
      if (G.talking === this) return;
      const near = Math.hypot(p.x - this.x, p.y - this.y);
      if (this.wander && G.canAct()) {
        if (this.walkT > 0) {
          this.walkT--;
          const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
          if (d < 1) this.walkT = 0;
          else {
            const r = NE.moveEnt(this, dx / d * 0.4, 0, { avoid: true }), r2 = NE.moveEnt(this, 0, dy / d * 0.4, { avoid: true });
            if (r.x || r2.y) this.walkT = 0;
            this.step = [0, 1, 0, 3][Math.floor(this.t / 8) % 4];
            this.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
          }
        } else {
          this.step = 0;
          if (--this.waitT <= 0) {
            this.waitT = 90 + Math.floor(Math.random() * 160);
            const a = Math.random() * 6.28, r = Math.random() * this.wander;
            this.tx = this.home.x + Math.cos(a) * r; this.ty = this.home.y + Math.sin(a) * r; this.walkT = 140;
          }
          if (this.look && near < 44) this.dir = NE.dirFromVec(p.x - this.x, p.y - this.y);
        }
      } else if (this.look && near < 44 && G.canAct()) this.dir = NE.dirFromVec(p.x - this.x, p.y - this.y);
    }
    async interact(p) {
      const G = GM();
      this.dir = NE.dirFromVec(p.x - this.x, p.y - this.y);
      const fn = NE.Scripts[this.script];
      G.talking = this;
      try { if (fn) await fn(this); } finally { G.talking = null; }
    }
    draw(g) {
      const x = Math.round(this.x), y = Math.round(this.y);
      S.shadow(g, x, y + this.hh, 6, 2.5);
      g.drawImage(this.sheet.get(this.dir, this.step, ''), x - 8, y + this.hh - 22);
      const mk = typeof this.marker === 'function' ? this.marker() : this.marker;
      if (mk) {
        const by = y - 28 + Math.sin(this.t * 0.1) * 1.5;
        g.fillStyle = '#ffe94d'; g.fillRect(x - 1, by, 2, 5); g.fillRect(x - 1, by + 7, 2, 2);
        S.glow(g, x, by + 4, 10, '#ffe94d', 0.4);
      }
    }
  }
  E.NPC = NPC;

  // ------------------------------------------------------------------ coffre
  class Chest extends Ent {
    constructor(s) {
      super(s.x * TS + 8, s.y * TS + 8);
      this.hw = 7; this.hh = 5; this.solid = true; this.id = s.id; this.content = s.item;
      this.fk = 'chest:' + GM().map.id + ':' + s.id;
      this.opened = !!GM().flag(this.fk); this.openT = this.opened ? 20 : 0; this.opening = false;
      this.prompt = 'Ouvrir'; this.big = !!s.big; this.hidden = !!s.hidden;
      this.light = { r: 22, c: this.opened ? '#524a8f' : (this.big ? '#ff2bd6' : '#00f0ff'), a: this.opened ? 0.1 : 0.4 };
    }
    async interact() {
      const G = GM();
      if (this.opened) { await G.say('', ['Le coffre est vide.']); return; }
      this.opened = true; this.opening = true; G.setFlag(this.fk, true);
      NE.Audio.sfx('chest');
      await G.wait(26);
      this.light.a = 0.1; this.light.c = '#524a8f';
      await G.give(this.content);
    }
    update() { this.t++; if (this.opening) { this.openT = Math.min(20, this.openT + 1); if (this.openT >= 20) this.opening = false; } this.noInteract = false; }
    draw(g) {
      const x = Math.round(this.x), y = Math.round(this.y), o = this.openT / 20;
      S.shadow(g, x, y + 6, 9, 3);
      const col = this.big ? P.mag : P.cyan;
      F(g, x - 7, y - 3, 14, 9, '#2a2457'); F(g, x - 7, y - 3, 14, 1, '#524a8f'); F(g, x - 7, y + 5, 14, 1, '#120f2c'); F(g, x - 7, y - 3, 1, 9, '#3a3370');
      F(g, x - 6, y, 12, 1, '#161233');
      if (o < 0.5) {
        F(g, x - 7, y - 8, 14, 5, '#3a3370'); F(g, x - 7, y - 8, 14, 1, '#7a72b8'); F(g, x - 7, y - 4, 14, 1, '#161233');
        F(g, x - 2, y - 5, 4, 4, '#05030c'); F(g, x - 1, y - 4, 2, 2, col);
        if (!this.opened && Math.floor(this.t / 20) % 2) { F(g, x - 6, y - 7, 1, 1, col); F(g, x + 5, y - 7, 1, 1, col); }
      } else {
        F(g, x - 7, y - 11 - o * 3, 14, 3, '#3a3370'); F(g, x - 7, y - 11 - o * 3, 14, 1, '#7a72b8');
        F(g, x - 6, y - 3, 12, 1, col);
        if (this.opening) { g.globalAlpha = 0.5 * (1 - o); F(g, x - 5, y - 30, 10, 28, col); g.globalAlpha = 1; }
      }
    }
  }
  E.Chest = Chest;

  // ------------------------------------------------------------------ zone interactive invisible (panneaux, terminaux…)
  class Hotspot extends Ent {
    constructor(s) {
      const c = ctr(s);
      super(c.x, c.y);
      this.hw = (s.w || 1) * 8; this.hh = (s.h || 1) * 8; this.s = s;
      this.prompt = s.prompt || 'Lire'; this.text = s.text; this.who = s.name || ''; this.script = s.script;
    }
    async interact(p) {
      const G = GM();
      if (this.script) { await NE.Scripts[this.script](this, p); return; }
      await G.say(this.who, this.text);
    }
  }
  E.Hotspot = Hotspot;

  // ------------------------------------------------------------------ terminal de sauvegarde
  class SavePad extends Ent {
    constructor(s) {
      super(s.x * TS + 8, s.y * TS + 8);
      this.hw = 8; this.hh = 7; this.prompt = 'Se connecter'; this.light = { r: 40, c: '#00f0ff', a: 0.55 };
      this.s = s;
    }
    async interact(p) { await GM().savePrompt(this); }
    draw(g) {
      const x = Math.round(this.x), y = Math.round(this.y + 2), t = this.t++;
      g.fillStyle = '#0a0816'; g.beginPath(); g.ellipse(x, y, 11, 5.5, 0, 0, 6.3); g.fill();
      g.strokeStyle = '#00f0ff'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 10, 4.7, 0, 0, 6.3); g.stroke();
      g.strokeStyle = 'rgba(0,240,255,.5)'; g.beginPath(); g.ellipse(x, y, 6.5, 3, 0, 0, 6.3); g.stroke();
      for (let i = 0; i < 4; i++) {
        const a = t * 0.04 + i * 1.57, h = 6 + Math.sin(t * 0.08 + i) * 3;
        g.globalAlpha = 0.7; g.fillStyle = '#00f0ff'; g.fillRect(Math.round(x + Math.cos(a) * 8), Math.round(y + Math.sin(a) * 3.5 - h), 1, Math.round(h));
      }
      g.globalAlpha = 0.18; g.fillStyle = '#00f0ff'; g.fillRect(x - 6, y - 16, 12, 16); g.globalAlpha = 1;
    }
  }
  E.SavePad = SavePad;

  // ------------------------------------------------------------------ portail / porte
  class Warp extends Ent {
    constructor(s) {
      const c = ctr(s);
      super(c.x, c.y);
      this.hw = (s.w || 1) * 8; this.hh = (s.h || 1) * 8; this.s = s; this.auto = !!s.auto; this.cool = 0;
      if (s.portal) this.light = { r: 40, c: s.portal === true ? '#00f0ff' : s.portal, a: 0.55 };
    }
    update() {
      const G = GM(), p = G.player, s = this.s;
      this.t++;
      if (this.cool > 0) this.cool--;
      if (!G.canAct() || G.transition || G.warpCool > 0 || p.state === 'dead' || p.state === 'fall') return;
      const inside = Math.abs(p.x - this.x) < this.hw - 1 && Math.abs(p.y - this.y) < this.hh;
      if (!inside) return;
      if (!this.auto && !(NE.Input.held('up') && p.dir === 3)) return;
      if (s.req) {
        const reqs = Array.isArray(s.req) ? s.req : [s.req];
        if (!reqs.every((r) => G.flag(r))) {
          if (this.cool === 0) { this.cool = 150; G.toast(s.msg || 'Accès refusé'); NE.Audio.sfx('error'); }
          return;
        }
      }
      G.warp(s.to, s.at !== undefined ? s.at : { tx: s.tx, ty: s.ty, dir: s.dir }, { sound: s.sound, fx: s.fx });
    }
    draw(g) {
      const s = this.s;
      if (!s.portal) return;
      const x = Math.round(this.x), y = Math.round(this.y), t = this.t, col = s.portal === true ? '#00f0ff' : s.portal;
      g.fillStyle = '#05030c'; g.beginPath(); g.ellipse(x, y + 2, 11, 5.5, 0, 0, 6.3); g.fill();
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = col; g.globalAlpha = 0.9 - i * 0.25; g.lineWidth = 1;
        g.beginPath(); g.ellipse(x, y + 2, 10 - i * 3, 4.6 - i * 1.4, 0, 0, 6.3); g.stroke();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < 6; i++) {
        const a = t * 0.05 + i * 1.047, h = 8 + Math.sin(t * 0.1 + i * 2) * 5;
        g.globalAlpha = 0.6; g.fillStyle = col; g.fillRect(Math.round(x + Math.cos(a) * 7), Math.round(y + 2 + Math.sin(a) * 3 - h), 1, Math.round(h));
      }
      g.globalAlpha = 0.14; g.fillStyle = col; g.fillRect(x - 8, y - 22, 16, 24); g.globalAlpha = 1;
    }
  }
  E.Warp = Warp;

  // ------------------------------------------------------------------ verrou de salle (combat) / arène de boss
  class RoomLock extends Ent {
    constructor(s) {
      super((s.x + s.w / 2) * TS, (s.y + s.h / 2) * TS);
      this.s = s; this.group = s.group; this.room = s.room; this.state = 'idle';
      this.rect = { x0: s.x * TS + 14, y0: s.y * TS + 14, x1: (s.x + s.w) * TS - 14, y1: (s.y + s.h) * TS - 14 };
      this.fk = 'clr:' + GM().map.id + ':' + s.room;
      this.hw = 0; this.hh = 0;
    }
    update() {
      const G = GM(), p = G.player;
      this.t++;
      if (this.state === 'idle') {
        if (G.canAct() && p.x > this.rect.x0 && p.x < this.rect.x1 && p.y > this.rect.y0 && p.y < this.rect.y1) {
          this.state = 'locked'; this.lockT = 0;
          if (this.group) { G.closeGroup(this.group); NE.Audio.sfx('door'); G.shake(2, 10); }
          if (this.s.boss) G.startBoss(this.s.boss, this);
          else G.toast('Verrouillage de la zone', '#ff2bd6');
        }
      } else if (this.state === 'locked') {
        this.lockT++;
        if (this.s.boss) return;
        const alive = G.ents.some((e) => e.enemy && e.room === this.room && !e.dead);
        if (!alive && this.lockT > 20) this.clear();
      }
    }
    clear() {
      const G = GM();
      this.dead = true; G.setFlag(this.fk, true);
      if (this.group) { G.openGroup(this.group); NE.Audio.sfx('unlock'); }
      const r = this.s.reward;
      if (r) {
        const x = (this.s.x + this.s.w / 2) * TS, y = (this.s.y + this.s.h / 2) * TS;
        if (r.key) G.add(new E.Pickup(x, y, 'key', 1, { life: 0, flagKey: 'rk:' + G.map.id + ':' + this.room, pop: true })).onCollectKey = r.key;
        if (r.chest) { G.revealChest(r.chest); }
      }
    }
  }
  E.RoomLock = RoomLock;

  // ------------------------------------------------------------------ relais (interrupteur frappable)
  class Relay extends Ent {
    constructor(s) {
      super(s.x * TS + 8, s.y * TS + 8);
      this.hw = 6; this.hh = 6; this.solid = true; this.group = s.group; this.fk = 'sw:' + GM().map.id + ':' + (s.id || s.group);
      this.on = !!GM().flag(this.fk); this.emp = !!s.emp; this.s = s;
      this.light = { r: 24, c: this.on ? '#00f0ff' : '#ff2bd6', a: 0.5 };
    }
    onHit(kind) {
      const G = GM();
      if (this.on) return;
      if (this.emp && kind !== 'emp') return;
      this.on = true; G.setFlag(this.fk, true); this.light.c = '#00f0ff';
      NE.Audio.sfx('switch'); G.spark(this.x, this.y - 6, '#00f0ff', 10, 1.6, 20);
      if (this.group) G.openGroup(this.group);
      if (this.s.script && NE.Scripts[this.s.script]) G.run(async () => { await NE.Scripts[this.s.script](this); });
    }
    draw(g) {
      const x = Math.round(this.x), y = Math.round(this.y), col = this.on ? P.cyan : P.mag;
      S.shadow(g, x, y + 6, 7, 2.5);
      F(g, x - 5, y + 1, 10, 5, '#2a2457'); F(g, x - 5, y + 1, 10, 1, '#524a8f'); F(g, x - 3, y - 2, 6, 3, '#3a3370');
      const pulse = this.on ? 1 : 0.6 + 0.4 * Math.sin(this.t * 0.12);
      g.fillStyle = col; g.globalAlpha = pulse; g.beginPath(); g.arc(x, y - 6, 4.5, 0, 6.3); g.fill(); g.globalAlpha = 1;
      g.fillStyle = '#fff'; g.fillRect(x - 2, y - 8, 2, 2);
      this.t++;
    }
  }
  E.Relay = Relay;

  // ------------------------------------------------------------------ déclencheur de scène
  class Trigger extends Ent {
    constructor(s) {
      super((s.x + s.w / 2) * TS, (s.y + s.h / 2) * TS);
      this.hw = s.w * 8; this.hh = s.h * 8; this.s = s; this.once = s.once !== false;
      this.fk = s.flag || ('trg:' + GM().map.id + ':' + s.script);
    }
    update() {
      const G = GM(), p = G.player;
      if (this.once && G.flag(this.fk)) { this.dead = true; return; }
      if (G.canAct() && !G.transition && Math.abs(p.x - this.x) < this.hw && Math.abs(p.y - this.y) < this.hh) {
        if (this.s.req && !G.flag(this.s.req)) return;
        if (this.s.not && G.flag(this.s.not)) return;
        if (this.once) G.setFlag(this.fk, true);
        this.dead = this.once;
        G.run(async () => { await NE.Scripts[this.s.script](this); });
      }
    }
  }
  E.Trigger = Trigger;

  // ------------------------------------------------------------------ fabrique
  NE.Spawn = {
    npc: (s) => {
      if (s.hideIf && GM().flag(s.hideIf)) return null;
      if (s.showIf && !GM().flag(s.showIf)) return null;
      return new NPC(s);
    },
    chest: (s) => (s.hidden && !GM().flag('rev:' + GM().map.id + ':' + s.id) ? null : new Chest(s)),
    sign: (s) => new Hotspot(s),
    hot: (s) => new Hotspot(s),
    savepad: (s) => new SavePad(s),
    warp: (s) => new Warp(s),
    portal: (s) => new Warp(Object.assign({ auto: true, portal: true }, s)),
    roomlock: (s) => {
      const G = GM(), rk = 'rk:' + G.map.id + ':' + s.room;
      if (!G.flag('clr:' + G.map.id + ':' + s.room)) return new RoomLock(s);
      // salle déjà nettoyée : la clé non ramassée réapparaît au centre
      if (s.reward && s.reward.key && !G.flag(rk)) {
        const pk = new E.Pickup((s.x + s.w / 2) * TS, (s.y + s.h / 2) * TS, 'key', 1, { life: 0, flagKey: rk, pop: false });
        pk.onCollectKey = s.reward.key;
        return pk;
      }
      return null;
    },
    relay: (s) => new Relay(s),
    trigger: (s) => new Trigger(s),
    pickup: (s) => {
      const G = GM(), fk = 'pk:' + G.map.id + ':' + s.id;
      if (G.flag(fk)) return null;
      return new E.Pickup(s.x * TS + 8, s.y * TS + 8, s.kind, s.val || 1, { life: 0, pop: false, flagKey: fk });
    },
  };
})();
