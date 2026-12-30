/* NEON ECHO — cartes : données, construction, cuisson graphique, collisions */
(function () {
  'use strict';
  const NE = window.NE, TS = 16;
  const T = NE.T, TILES = NE.TILES, U = NE.U, G = NE.Gfx;

  class GameMap {
    constructor(id, w, h, o) {
      o = o || {};
      this.id = id; this.w = w; this.h = h;
      this.name = o.name || id;
      this.music = o.music || 'city';
      this.ambient = o.ambient || [96, 90, 150];
      this.weather = o.weather === undefined ? null : o.weather;
      this.indoor = !!o.indoor;
      this.dungeon = o.dungeon || null;
      this.floor = new Uint8Array(w * h);
      this.obj = new Uint8Array(w * h);
      this.decals = [];
      this.fgDecals = [];
      this.spawns = [];
      this.lights = [];
      this.regions = [];
      this.anim = [];
      this.fixedLights = [];
      this.seed = U.hash(w, h, id.length * 7 + id.charCodeAt(0));
      this.darkZones = [];
      this.chunkW = Math.ceil(w / 8);
      this.chunkH = Math.ceil(h / 8);
      this.entries = {};
      this.groups = {};
      this.bosses = {};
      this.doorVariants = {};
    }

    // ----------------------------------------------------------- entrées nommées, groupes de barrières, arènes de boss
    entry(name, x, y, dir) { this.entries[name] = { x: (x + 0.5) * TS, y: (y + 0.5) * TS, dir: dir === undefined ? 0 : dir }; return this; }
    // barrière : tuiles BARRIER pilotées par un groupe ; closed = fermée au départ
    barrier(x, y, w, h, group, closed, tile) {
      const g = this.groups[group] || (this.groups[group] = { tiles: [], closed: closed !== false, tile: tile || 'BARRIER' });
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { g.tiles.push([x + i, y + j]); this.setO(x + i, y + j, g.closed ? g.tile : 0); }
      return this;
    }
    setBoss(id, x, y, ax, ay, aw, ah) {
      this.bosses[id] = { x: (x + 0.5) * TS, y: (y + 0.5) * TS, arena: { x0: ax * TS, y0: ay * TS, x1: (ax + aw) * TS, y1: (ay + ah) * TS } };
      return this;
    }

    // ----------------------------------------------------------- accès
    inb(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
    fAt(x, y) { return this.inb(x, y) ? TILES[this.floor[y * this.w + x]] : TILES[T.VOID]; }
    oAt(x, y) { return this.inb(x, y) ? TILES[this.obj[y * this.w + x]] : null; }
    oId(x, y) { return this.inb(x, y) ? this.obj[y * this.w + x] : 0; }
    fId(x, y) { return this.inb(x, y) ? this.floor[y * this.w + x] : T.VOID; }
    solidAt(tx, ty) {
      if (!this.inb(tx, ty)) return true;
      const i = ty * this.w + tx;
      const o = this.obj[i];
      if (o && TILES[o].solid) return true;
      return !!TILES[this.floor[i]].solid;
    }
    isWall(x, y) {
      if (!this.inb(x, y)) return true;
      const o = this.obj[y * this.w + x];
      return !!(o && TILES[o].wall);
    }
    boxBlocked(cx, cy, hw, hh) {
      const x0 = Math.floor((cx - hw) / TS), x1 = Math.floor((cx + hw - 0.001) / TS);
      const y0 = Math.floor((cy - hh) / TS), y1 = Math.floor((cy + hh - 0.001) / TS);
      for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (this.solidAt(tx, ty)) return true;
      return false;
    }
    hazardAt(tx, ty, t) {
      if (!this.inb(tx, ty)) return null;
      const o = TILES[this.obj[ty * this.w + tx]];
      if (o && o.solid) return null;
      const f = TILES[this.floor[ty * this.w + tx]];
      if (!f.hazard) return null;
      if (f.hazard === 'shock') return NE.tileFrame(f, t) === 2 ? 'shock' : null;
      return f.hazard;
    }
    pushAt(tx, ty) {
      if (!this.inb(tx, ty)) return null;
      const f = TILES[this.floor[ty * this.w + tx]];
      return f.push || null;
    }

    // ----------------------------------------------------------- construction
    nid(n) { const v = T[n]; if (v === undefined) throw new Error('tuile inconnue ' + n); return v; }
    setF(x, y, n) { if (this.inb(x, y)) this.floor[y * this.w + x] = typeof n === 'number' ? n : this.nid(n); }
    setO(x, y, n) { if (this.inb(x, y)) this.obj[y * this.w + x] = n === 0 || n === null ? 0 : typeof n === 'number' ? n : this.nid(n); }
    rectF(x, y, w, h, n) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.setF(x + i, y + j, n); }
    rectO(x, y, w, h, n) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.setO(x + i, y + j, n); }
    borderO(x, y, w, h, n, th) {
      th = th || 1;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (i < th || j < th || i >= w - th || j >= h - th) this.setO(x + i, y + j, n);
    }
    fillAll(n) { this.rectF(0, 0, this.w, this.h, n); }
    mixF(x, y, w, h, names, weights, seed) {
      seed = seed || 1;
      const ids = names.map((n) => this.nid(n));
      const tot = (weights || ids.map(() => 1)).reduce((a, b) => a + b, 0);
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          let r = U.hash(x + i, y + j, seed) * tot, k = 0;
          const ws = weights || ids.map(() => 1);
          while (k < ids.length - 1 && r >= ws[k]) { r -= ws[k]; k++; }
          this.setF(x + i, y + j, ids[k]);
        }
      }
    }
    // ascii : rows de caractères, legend : char -> [sol, objet] (noms ou null)
    ascii(x0, y0, rows, legend) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          const ch = row[i];
          if (ch === ' ') continue;
          const l = legend[ch];
          if (!l) throw new Error('legende inconnue "' + ch + '" (' + this.id + ')');
          if (l[0]) this.setF(x0 + i, y0 + j, l[0]);
          if (l[1] !== undefined) this.setO(x0 + i, y0 + j, l[1]);
        }
      });
    }
    // remplit une zone sol/objets d'une pièce : murs épais autour
    room(x, y, w, h, floorName, wallName, th) {
      th = th || 2;
      this.rectF(x, y, w, h, floorName);
      this.borderO(x, y, w, h, wallName, th);
    }
    hline(x, y, len, n, layer) { for (let i = 0; i < len; i++) (layer === 'o' ? this.setO : this.setF).call(this, x + i, y, n); }
    vline(x, y, len, n, layer) { for (let i = 0; i < len; i++) (layer === 'o' ? this.setO : this.setF).call(this, x, y + i, n); }
    sprinkle(x, y, w, h, objName, count, seed, floorFilter) {
      let n = 0, tries = 0; const s = seed || 7;
      while (n < count && tries < count * 40) {
        tries++;
        const tx = x + Math.floor(U.hash(tries, n, s) * w), ty = y + Math.floor(U.hash(n, tries, s + 3) * h);
        if (!this.inb(tx, ty) || this.obj[ty * this.w + tx]) continue;
        const f = this.fAt(tx, ty);
        if (f.solid || f.hazard) continue;
        if (floorFilter && !floorFilter.includes(f.name)) continue;
        this.setO(tx, ty, objName); n++;
      }
    }
    decal(kind, x, y, w, h, o, fg) {
      const d = { k: kind, x: x * TS, y: y * TS, w: w * TS, h: h * TS, o: o || {}, anim: !!(o && o.anim) };
      (fg ? this.fgDecals : this.decals).push(d);
      if (d.o.light) this.fixedLights.push({ x: d.x + d.w / 2, y: d.y + d.h / 2 + (d.o.light.oy || 0), r: d.o.light.r, c: d.o.light.c, a: d.o.light.a, flick: d.o.light.flick });
      return d;
    }
    light(x, y, r, c, a, flick) { this.fixedLights.push({ x: (x + 0.5) * TS, y: (y + 0.5) * TS, r, c, a: a === undefined ? 0.6 : a, flick: !!flick }); }
    region(x, y, w, h, name, extra) { this.regions.push(Object.assign({ x, y, w, h, name }, extra || {})); }
    spawn(type, x, y, props) { const s = Object.assign({ type, x, y }, props || {}); this.spawns.push(s); return s; }
    // bâtiment : murs, façade, porte, enseigne ; renvoie la position de la porte
    building(x, y, w, h, o) {
      o = o || {};
      const wall = 'WALL_' + (o.style || 'A');
      this.rectO(x, y, w, h, wall);
      const info = { x, y, w, h };
      if (o.door) {
        const dx = x + (o.door.dx === undefined ? Math.floor(w / 2) : o.door.dx);
        const dy = y + h - 1;
        this.setO(dx, dy, 'DOOR_A');
        // variante de couleur de la porte
        this.doorVariants[dy * this.w + dx] = o.door.color === undefined ? Math.floor(U.hash(dx, dy, 5) * 4) : o.door.color;
        if (o.door.to) this.spawn('warp', dx, dy, { to: o.door.to, at: o.door.at, tx: o.door.tx, ty: o.door.ty, dir: o.door.dir === undefined ? 0 : o.door.dir, req: o.door.req, msg: o.door.msg, sound: 'door' });
        info.door = { x: dx, y: dy };
      }
      if (o.sign) {
        const sw = o.sign.w || Math.min(w - 1, Math.max(3, Math.ceil(G.microW(o.sign.text || 'XXX') / 16) + 1));
        const sx = x + (o.sign.dx === undefined ? Math.floor((w - sw) / 2) : o.sign.dx);
        const sy = y + h - 2 + (o.sign.dy || 0);
        this.decal('sign', sx, sy, sw, 1, { text: o.sign.text, color: o.sign.color || G.NEON[Math.floor(U.hash(x, y, 9) * 8)], light: { r: 34, c: o.sign.color || P_CYAN, a: 0.55, flick: !!o.sign.flick } });
      }
      return info;
    }
    // grand décor solide : décalcomanie + tuiles invisibles
    prop(kind, x, y, w, h, o, solid) {
      this.decal(kind, x, y, w, h, o);
      if (solid !== false) this.rectO(x, y, w, h, 'INVIS');
    }
    lamp(x, y) { this.setO(x, y, 'LAMP'); this.decal('lamphead', x, y - 1, 1, 1, {}, true); this.light(x, y - 0.8, 64, '#ffd9a0', 0.5); }

    // ----------------------------------------------------------- cuisson
    wallStyleAround(x, y) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const o = this.oAt(x + dx, y + dy);
        if (o && o.wall && o.wall !== '*') return o.wall;
      }
      return 'F';
    }
    paintCell(x, y, t) {
      const g = this.bg, i = y * this.w + x, px0 = x * TS, py0 = y * TS;
      const f = TILES[this.floor[i]];
      const v0 = Math.floor(U.hash(x, y, this.seed) * 4);
      g.clearRect(px0, py0, TS, TS);
      if (f.imgs) {
        const fr = f.nf > 1 ? NE.tileFrame(f, t) : 0;
        g.drawImage(f.imgs[fr][v0 % f.nv], px0, py0);
      } else {
        g.fillStyle = '#05030c'; g.fillRect(px0, py0, TS, TS);
      }
      const oid = this.obj[i];
      if (!oid) return;
      const o = TILES[oid];
      if (o.wall) {
        const style = o.wall === '*' ? this.wallStyleAround(x, y) : o.wall;
        const south = this.isWall(x, y + 1);
        let kind = 'top';
        if (!south) kind = 'face';
        else if (!this.isWall(x, y + 2)) kind = 'upper';
        const mask = (this.isWall(x, y - 1) ? 0 : 1) | (this.isWall(x - 1, y) ? 0 : 2) | (this.isWall(x + 1, y) ? 0 : 4);
        g.drawImage(NE.wallImage(style, kind, mask, v0), px0, py0);
        if (o.crack) {
          g.fillStyle = '#05030c';
          const r = U.rng(x * 77 + y * 13);
          let cx = px0 + 8, cy = py0 + 1;
          for (let k = 0; k < 7; k++) { g.fillRect(cx, cy, 2, 2); cx += Math.floor(r() * 3) - 1; cy += 2; }
          g.fillStyle = 'rgba(0,240,255,.6)'; g.fillRect(px0 + 8, py0 + 1, 1, 1); g.fillRect(cx, cy - 2, 1, 1);
        }
        return;
      }
      if (o.imgs) {
        const fr = o.nf > 1 ? NE.tileFrame(o, t) : 0;
        const vv = o.name === 'DOOR_A' ? (this.doorVariants && this.doorVariants[i]) || 0 : v0 % o.nv;
        g.drawImage(o.imgs[fr][vv % o.nv], px0, py0);
      }
    }
    // repeint une cellule puis les décalcomanies statiques qui la recouvrent
    repaintCell(x, y, t) {
      this.paintCell(x, y, t);
      const list = this.decalIndex && this.decalIndex[y * this.w + x];
      if (!list) return;
      const g = this.bg;
      g.save(); g.beginPath(); g.rect(x * TS, y * TS, TS, TS); g.clip();
      for (const d of list) NE.Decals[d.k](g, d, 0);
      g.restore();
    }
    bake() {
      const { c, g } = G.mk(this.w * TS, this.h * TS);
      this.canvas = c; this.bg = g;
      this.anim = [];
      this.animFrames = {};
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          this.paintCell(x, y, 0);
          const i = y * this.w + x;
          const f = TILES[this.floor[i]], o = TILES[this.obj[i]];
          if ((f.nf > 1 && f.imgs) || (o && o.nf > 1 && o.imgs)) this.anim.push({ x, y, last: 0 });
        }
      }
      for (const d of this.decals) if (!d.anim) NE.Decals[d.k](this.bg, d, 0);
      this.decalIndex = {};
      for (const d of this.decals) {
        if (d.anim) continue;
        const x0 = Math.floor(d.x / TS), y0 = Math.floor(d.y / TS), x1 = Math.ceil((d.x + d.w) / TS) - 1, y1 = Math.ceil((d.y + d.h) / TS) - 1;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.inb(x, y)) (this.decalIndex[y * this.w + x] = this.decalIndex[y * this.w + x] || []).push(d);
      }
      this.collectLights();
      this.animDecals = this.decals.filter((d) => d.anim);
      this.fgCanvas = null;
      if (this.fgDecals.length) {
        const fc = G.mk(this.w * TS, this.h * TS);
        this.fgCanvas = fc.c;
        for (const d of this.fgDecals) NE.Decals[d.k](fc.g, d, 0);
      }
    }
    collectLights() {
      this.lights = this.fixedLights.slice();
      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          const i = y * this.w + x;
          for (const d of [TILES[this.floor[i]], TILES[this.obj[i]]]) {
            if (!d || (!d.light && !d.lightFn)) continue;
            let l = d.light;
            if (d.lightFn) l = d.lightFn(d.name === 'DOOR_A' ? (this.doorVariants && this.doorVariants[i]) || 0 : Math.floor(U.hash(x, y, this.seed) * 4) % d.nv);
            const grid = d.lightGrid || 1;
            if (grid > 1 && (x % grid || y % grid)) continue;
            this.lights.push({ x: (x + 0.5) * TS, y: (y + 0.5) * TS + (l.oy || 0), r: l.r, c: l.c, a: l.a, flick: !!l.flick, tile: i });
          }
        }
      }
    }
    // met à jour les cellules animées ; renvoie quand le cadre change
    animate(t) {
      for (const a of this.anim) {
        const i = a.y * this.w + a.x;
        const f = TILES[this.floor[i]], o = TILES[this.obj[i]];
        let k = 0;
        if (f.nf > 1) k += NE.tileFrame(f, t);
        if (o && o.nf > 1) k += 16 * NE.tileFrame(o, t);
        if (k !== a.last) { a.last = k; this.repaintCell(a.x, a.y, t); }
      }
    }
    changeObj(x, y, n) {
      this.setO(x, y, n);
      for (let j = -2; j <= 1; j++) for (let i = -1; i <= 1; i++) if (this.inb(x + i, y + j)) this.repaintCell(x + i, y + j, 0);
      const id = y * this.w + x;
      this.anim = this.anim.filter((a) => a.y * this.w + a.x !== id);
      const o = TILES[this.obj[id]];
      if (o && o.nf > 1 && o.imgs) this.anim.push({ x, y, last: -1 });
      this.lights = this.lights.filter((l) => l.tile !== id);
      if (o && (o.light || o.lightFn)) {
        const l = o.light || o.lightFn(0);
        this.lights.push({ x: (x + 0.5) * TS, y: (y + 0.5) * TS + (l.oy || 0), r: l.r, c: l.c, a: l.a, tile: id });
      }
    }
    regionAt(tx, ty) {
      for (let i = this.regions.length - 1; i >= 0; i--) {
        const r = this.regions[i];
        if (tx >= r.x && ty >= r.y && tx < r.x + r.w && ty < r.y + r.h) return r;
      }
      return null;
    }
    // couleur pour la mini-carte
    tileColor(x, y) {
      const o = this.oAt(x, y);
      if (o && o.wall) return '#5a4fb0';
      if (o && o.solid) return '#3a3370';
      if (o && o.name === 'DOOR_A') return '#ffe94d';
      const f = this.fAt(x, y);
      if (f.solid) return '#05030c';
      if (f.hazard === 'acid') return '#4aa51a';
      if (f.hazard === 'pit') return '#05030c';
      if (f.name === 'LADDER' || f.name === 'ELEV') return '#00f0ff';
      if (f.name.startsWith('ASPH') || f.name.startsWith('LANE') || f.name === 'PUDDLE') return '#241f4c';
      if (f.name === 'PAVE') return '#2f2a66';
      return '#2a2457';
    }
  }
  const P_CYAN = '#00f0ff';
  NE.GameMap = GameMap;
  NE.MapDefs = {};
  NE.defMap = (id, fn) => { NE.MapDefs[id] = fn; };
  NE.buildMap = function (id, pre) {
    const fn = NE.MapDefs[id];
    if (!fn) throw new Error('carte inconnue ' + id);
    const m = fn();
    if (pre) pre(m);
    m.bake();
    return m;
  };
})();
