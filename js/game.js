/* NEON ECHO — moteur : état, sauvegarde, cartes, boucle, rendu */
(function () {
  'use strict';
  const NE = window.NE, U = NE.U, G0 = NE.Gfx, E = NE.E, TS = 16, VW = NE.VW, VH = NE.VH;
  const UI = () => NE.UI;
  const STEP = 1000 / 60;

  // couches de dessin : 0 au sol, 1 trié par profondeur (défaut), 2 au-dessus
  E.Zone.prototype.layer = 0; E.Warp.prototype.layer = 0; E.SavePad.prototype.layer = 0;
  E.Shot.prototype.layer = 2; E.Blast.prototype.layer = 2; E.Pulse.prototype.layer = 2; E.Hook.prototype.layer = 2; E.Beam.prototype.layer = 2;

  const ITEM_ORDER = ['disruptor', 'bombs', 'hook', 'emp'];
  const ITEM_NAME = { disruptor: 'Disrupteur', bombs: 'Bombes EMP', hook: 'Grappin', emp: 'Impulsion EMP' };
  NE.ITEM_ORDER = ITEM_ORDER; NE.ITEM_NAME = ITEM_NAME;

  const ITEMS = {
    disruptor: { icon: 'disruptor', title: 'DISRUPTEUR', desc: 'Tire des salves de plasma à distance. Chaque tir coûte 1 énergie ; elle se recharge toute seule. Touche OBJET.', big: true },
    bombs: { icon: 'bomb', title: 'BOMBES EMP', desc: 'Pose une charge qui détruit caisses et murs fissurés, et blesse tout ce qui est proche. Touche OBJET.', big: true },
    hook: { icon: 'hook', title: 'GRAPPIN MAGNÉTIQUE', desc: 'Accroche les balises jaunes pour traverser les gouffres. Étourdit aussi les ennemis. Touche OBJET.', big: true },
    hack: { icon: 'hack', title: 'MODULE HACK', desc: 'Permet de pirater les terminaux et d’émettre une impulsion EMP (4 énergie) qui désactive les machines.', big: true },
    dash: { icon: 'dash', title: 'PROPULSEURS', desc: 'Touche DASH : une esquive éclair, invulnérable, qui franchit les gouffres étroits et les sols électrifiés.', big: true },
    hc: { icon: 'cellfull', title: 'CELLULE VITALE', desc: 'Vos points de vie maximum augmentent d’un cœur. Santé restaurée.', big: true },
    cell: { icon: 'battery', title: 'ACCUMULATEUR', desc: 'Énergie maximale +4.' },
    sword2: { icon: 'sword', title: 'LAME PLASMA MK-II', desc: 'Vos coups infligent deux fois plus de dégâts.', big: true },
    bombbag: { icon: 'bomb', title: 'SAC EXTENSIBLE', desc: 'Capacité maximale de bombes EMP +5.' },
    medkit: { icon: 'medkit', title: 'KIT DE SOINS', desc: 'Santé et énergie restaurées.' },
  };

  const LOOT = {
    common: [['credit', 0.32, 1], ['heart', 0.1, 1], ['energy', 0.1, 1], ['bomb', 0.06, 1]],
    rich: [['credit', 0.6, 5], ['heart', 0.25, 1], ['energy', 0.2, 1], ['bomb', 0.12, 2]],
    pot: [['credit', 0.26, 1], ['heart', 0.1, 1], ['energy', 0.08, 1], ['bomb', 0.05, 1]],
  };

  const G = (NE.Game = {
    mode: 'boot', state: null, map: null, ents: [], solids: [], player: null, t: 0, hitstop: 0, hint: null,
    cheat: {}, talking: null, transition: null, warpCool: 0, busy: false, boss: null, bossLock: null, camLock: null,
    parts: [], floats: [], cam: { x: 0, y: 0 }, shakeA: 0, shakeT: 0, shakeMax: 1, flashC: '#ffffff', flashA: 0, waits: [],
    deathT: 0, slot: null, regionName: '', mapT: 0, rain: [], acc: 0, last: 0, ready: false, saveFlash: 0,
  });

  // ================================================================== état
  G.newState = function () {
    return {
      v: 1, play: 0,
      player: { hp: 6, maxHp: 6, frags: 0, en: 10, maxEn: 10, cr: 0, bombs: 0, maxBombs: 10, sword: 1, items: {}, sel: null, keys: {}, bkeys: {} },
      loc: { map: 'loft', x: 0, y: 0, dir: 0 },
      flags: {}, tiles: {}, visited: {}, stats: { deaths: 0, kills: 0, saves: 0 },
    };
  };
  G.restore = function (data) {
    const s = G.newState(), d = U.clone(data);
    Object.assign(s, d);
    s.player = Object.assign(G.newState().player, d.player);
    s.player.items = d.player.items || {}; s.player.keys = d.player.keys || {}; s.player.bkeys = d.player.bkeys || {};
    s.flags = d.flags || {}; s.tiles = d.tiles || {}; s.visited = d.visited || {}; s.stats = Object.assign({ deaths: 0, kills: 0, saves: 0 }, d.stats || {});
    s.play = d.play || 0;
    return s;
  };
  G.flag = function (k) { return !!(this.state && this.state.flags[k]); };
  G.setFlag = function (k, v) {
    if (!this.state) return;
    if (v === false) delete this.state.flags[k]; else this.state.flags[k] = v === undefined ? true : v;
  };
  G.mapName = (id) => (NE.MapInfo && NE.MapInfo[id]) || id;
  G.slotInfo = function (id) {
    const d = NE.Saves.read(id);
    if (!d) return { id, empty: true };
    return {
      id, empty: false, map: G.mapName(d.loc.map), play: Math.floor((d.play || 0) / 60), hp: d.player.hp, maxHp: d.player.maxHp,
      frags: d.player.frags || 0, date: d.t, won: !!(d.flags && d.flags.won), cr: d.player.cr,
    };
  };

  // ================================================================== sauvegarde
  G.save = function (id, here) {
    const st = this.state;
    if (!st || !this.player) return false;
    const data = U.clone(st);
    if (here && this.player.state === 'free') data.loc = { map: this.map.id, x: this.player.x, y: this.player.y, dir: this.player.dir };
    if (data.player.hp <= 0) data.player.hp = data.player.maxHp;
    const ok = NE.Saves.write(id, data);
    st.stats.saves++;
    return ok;
  };
  G.autosave = function () { if (NE.Settings.autosave && this.state) this.save('auto'); };

  // ================================================================== pause / attentes / scripts
  G.canAct = function () {
    return this.mode === 'play' && !this.busy && !this.transition && !UI().blocking() && !!this.player && this.player.state !== 'dead';
  };
  G.run = function (fn) {
    if (this.busy) return Promise.resolve();
    this.busy = true;
    return Promise.resolve().then(fn).catch((e) => NE.reportError(e)).then(() => {
      this.busy = false;
      if (this.player) { this.player.forcePose = null; this.player.liftIcon = null; }
    });
  };
  G.wait = function (n) { return new Promise((res) => { this.waits.push({ n, res }); }); };
  G.say = (speaker, lines, opts) => UI().say(speaker, lines, opts);
  G.choose = (prompt, options, opts) => UI().choose(prompt, options, opts);
  G.toast = (text, col) => UI().toast(text, col);
  G.sfx = (n, v) => NE.Audio.sfx(n, v);

  // ================================================================== effets
  G.spark = function (x, y, col, n, spd, life) {
    if (this.parts.length > 420) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random()) * (spd || 1);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.2, life: life || 20, max: life || 20, col, g: 0.02 });
    }
  };
  G.shake = function (a, frames) {
    if (!NE.Settings.shake) return;
    if (a >= this.shakeA * (this.shakeT / (this.shakeMax || 1))) { this.shakeA = a; this.shakeT = frames; this.shakeMax = frames; }
  };
  G.flash = function (col, a) { this.flashC = col; this.flashA = Math.max(this.flashA, a); };
  G.floatText = function (x, y, text, col) { this.floats.push({ x, y, text, col: col || '#fff', t: 0 }); };
  G.add = function (e) { this.ents.push(e); if (e.solid) this.solids.push(e); return e; };

  // ================================================================== butin, explosions, tuiles
  G.dropLoot = function (x, y, table) {
    const tab = LOOT[table];
    if (!tab) return;
    const st = this.state.player;
    let r = Math.random(), acc = 0;
    for (const [kind, p, val] of tab) {
      if (kind === 'bomb' && !st.items.bombs) continue;
      if (kind === 'energy' && !st.items.disruptor) continue;
      acc += p;
      if (r < acc) { this.add(new E.Pickup(x, y, kind, val)); return; }
    }
  };
  G.recordTile = function (tx, ty, id) {
    const t = this.state.tiles;
    (t[this.map.id] = t[this.map.id] || {})[tx + ',' + ty] = id;
  };
  G.breakTile = function (tx, ty, byBomb) {
    const m = this.map, o = m.oAt(tx, ty);
    if (!o || !o.solid) return false;
    if (o.crack && !byBomb) return false;
    if (!o.breakable && !o.crack) return false;
    m.changeObj(tx, ty, 0);
    this.recordTile(tx, ty, 0);
    const cx = (tx + 0.5) * TS, cy = (ty + 0.5) * TS;
    NE.Audio.sfx(o.crack ? 'explode' : 'hit');
    this.spark(cx, cy, o.crack ? '#7a72b8' : '#a0a8d0', o.crack ? 14 : 8, 1.6, 22);
    if (o.breakable && !o.crack) this.dropLoot(cx, cy, 'pot');
    if (o.crack) this.shake(3, 10);
    return true;
  };
  G.explode = function (x, y, r, o) {
    o = o || {};
    const m = this.map, p = this.player;
    this.add(new E.Blast(x, y, r));
    NE.Audio.sfx('explode'); this.shake(5, 16);
    this.spark(x, y, '#ffb347', 16, 2.2, 24);
    for (const e of this.ents.slice()) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d > r + (e.hw || 0)) continue;
      const ang = Math.atan2(e.y - y, e.x - x);
      if (e.enemy) { const dm = o.dmg || o.enemy || 0; if (dm) e.hurt(dm, ang, null, 1.6, 'bomb'); }
      else if (e.onHit) e.onHit('bomb');
    }
    if (o.player && p && Math.hypot(p.x - x, p.y - y) < r) p.hurt(o.player, x, y, { kb: 3.5 });
    const t0x = Math.floor((x - r) / TS), t1x = Math.floor((x + r) / TS), t0y = Math.floor((y - r) / TS), t1y = Math.floor((y + r) / TS);
    for (let ty = t0y; ty <= t1y; ty++) for (let tx = t0x; tx <= t1x; tx++) {
      const ob = m.oAt(tx, ty);
      if (!ob || !(ob.breakable || ob.crack)) continue;
      if (Math.hypot((tx + 0.5) * TS - x, (ty + 0.5) * TS - y) <= r + 6) {
        if (ob.crack) this.breakCrackGroup(tx, ty); else this.breakTile(tx, ty, true);
      }
    }
  };
  // un mur fissuré s’effondre en entier dès qu’une de ses cases est touchée par l’explosion
  G.breakCrackGroup = function (tx, ty) {
    const m = this.map, id = m.oId(tx, ty), seen = new Set(), q = [[tx, ty]];
    while (q.length) {
      const [x, y] = q.pop(), k = x + ',' + y;
      if (seen.has(k) || m.oId(x, y) !== id) continue;
      seen.add(k);
      q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    for (const k of seen) { const [x, y] = k.split(',').map(Number); this.breakTile(x, y, true); }
  };
  // ouvre un verrou (clé de donjon ou clé du boss) : toutes les tuiles contiguës du même type disparaissent
  G.tryUnlock = function (tx, ty) {
    const m = this.map, id = m.oId(tx, ty), o = m.oAt(tx, ty), st = this.state.player;
    if (!o || (o.name !== 'LOCK' && o.name !== 'BOSSLOCK')) return false;
    const dk = (m.dungeon && m.dungeon.key) || 'd1';
    if (o.name === 'LOCK') {
      if (!(st.keys[dk] > 0)) { if (!this.lockMsgT || this.t - this.lockMsgT > 90) { this.lockMsgT = this.t; this.toast('Verrouillé — il faut une clé magnétique', '#ff8a1f'); NE.Audio.sfx('error'); } return false; }
      st.keys[dk]--;
    } else if (!st.bkeys[dk]) {
      if (!this.lockMsgT || this.t - this.lockMsgT > 90) { this.lockMsgT = this.t; this.toast('Sas de sécurité — clé du maître requise', '#ff2a4d'); NE.Audio.sfx('error'); }
      return false;
    }
    const seen = new Set(), q = [[tx, ty]];
    while (q.length) {
      const [x, y] = q.pop(), k = x + ',' + y;
      if (seen.has(k) || m.oId(x, y) !== id) continue;
      seen.add(k);
      q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    for (const k of seen) { const [x, y] = k.split(',').map(Number); m.changeObj(x, y, 0); this.recordTile(x, y, 0); this.spark((x + 0.5) * TS, (y + 0.5) * TS, '#00f0ff', 6, 1.4, 20); }
    NE.Audio.sfx('unlock'); this.shake(2, 8);
    return true;
  };
  G.openGroup = function (name) {
    const gr = this.map.groups[name];
    if (!gr) return;
    this.setFlag('grp:' + this.map.id + ':' + name, true);
    for (const [x, y] of gr.tiles) if (this.map.oId(x, y)) { this.map.changeObj(x, y, 0); this.spark((x + 0.5) * TS, (y + 0.5) * TS, '#ff2bd6', 4, 1.2, 18); }
  };
  G.closeGroup = function (name) {
    const gr = this.map.groups[name], p = this.player;
    if (!gr) return;
    for (const [x, y] of gr.tiles) {
      if (this.map.oId(x, y)) continue;
      if (p && Math.abs(p.x - (x + 0.5) * TS) < 14 && Math.abs(p.y - (y + 0.5) * TS) < 14) continue;
      this.map.changeObj(x, y, gr.tile);
      this.spark((x + 0.5) * TS, (y + 0.5) * TS, '#ff2bd6', 4, 1.2, 18);
    }
  };
  // fait apparaître les éléments de la carte conditionnés (showIf) par un drapeau qui vient d'être activé
  G.revealSpawns = function (flagName) {
    for (const s of this.map.spawns) {
      if (s.showIf !== flagName) continue;
      const f = NE.Spawn[s.type], e = f && f(s);
      if (e) { this.add(e); this.spark(e.x, e.y - 6, '#00f0ff', 14, 1.6, 26); }
    }
  };
  G.revealChest = function (id) {
    const s = this.map.spawns.find((q) => q.type === 'chest' && q.id === id);
    if (!s) return;
    this.setFlag('rev:' + this.map.id + ':' + id, true);
    const c = new E.Chest(Object.assign({}, s, { big: true }));
    this.add(c);
    this.spark(c.x, c.y - 6, '#ff2bd6', 18, 1.8, 28);
    NE.Audio.sfx('unlock'); this.flash('#ff2bd6', 0.18);
    this.toast('Un coffre est apparu', '#ff2bd6');
  };

  // ================================================================== objets
  G.availableItems = function () {
    const it = this.state.player.items;
    return ITEM_ORDER.filter((k) => (k === 'emp' ? it.hack : it[k]));
  };
  G.cycleItem = function () {
    const st = this.state.player, av = this.availableItems();
    if (!av.length) return;
    const i = av.indexOf(st.sel);
    st.sel = av[(i + 1) % av.length];
    NE.Audio.sfx('select');
    this.toast(ITEM_NAME[st.sel], '#00f0ff');
  };
  G.selectItemSlot = function (n) {
    const av = this.availableItems(), st = this.state.player;
    if (av[n]) { st.sel = av[n]; NE.Audio.sfx('select'); this.toast(ITEM_NAME[st.sel], '#00f0ff'); }
  };
  // spec : 'disruptor' | 'key:d1' | 'cr:50' | 'bomb:10' | 'frag' ...
  G.give = async function (spec) {
    const p = this.player, st = this.state.player, m = this.map;
    const [kind, arg] = String(spec).split(':');
    let info = ITEMS[kind], text = '', icon = info ? info.icon : 'star', title = info ? info.title : '', big = info ? !!info.big : false, quiet = false;
    switch (kind) {
      case 'disruptor': st.items.disruptor = true; if (!st.sel) st.sel = 'disruptor'; break;
      case 'bombs': st.items.bombs = true; st.bombs = Math.max(st.bombs, 5); if (!st.sel) st.sel = 'bombs'; break;
      case 'hook': st.items.hook = true; if (!st.sel) st.sel = 'hook'; break;
      case 'hack': st.items.hack = true; this.setFlag('hackmod', true); if (!st.sel) st.sel = 'emp'; break;
      case 'dash': st.items.dash = true; break;
      case 'hc': st.maxHp += 2; st.hp = st.maxHp; break;
      case 'cell': st.maxEn += 4; st.en = st.maxEn; break;
      case 'sword2': st.sword = 2; break;
      case 'bombbag': st.maxBombs += 5; st.bombs = Math.min(st.maxBombs, st.bombs + 5); break;
      case 'medkit': st.hp = st.maxHp; st.en = st.maxEn; break;
      case 'frag': {
        st.frags++;
        icon = 'frag'; title = 'FRAGMENT DE CELLULE';
        if (st.frags % 4 === 0) { st.maxHp += 2; st.hp = st.maxHp; text = 'Quatre fragments fusionnent : vos points de vie maximum augmentent d’un cœur !'; big = true; icon = 'cellfull'; }
        else text = 'Fragments de cellule : ' + (st.frags % 4) + ' / 4. Réunissez-en quatre pour gagner un cœur.';
        break;
      }
      case 'key': st.keys[arg] = (st.keys[arg] || 0) + 1; icon = 'key'; title = 'CLÉ MAGNÉTIQUE'; text = 'Elle ouvre une porte verrouillée de ce secteur. Poussez contre la porte pour l’utiliser.'; break;
      case 'bkey': st.bkeys[arg] = 1; icon = 'bkey'; title = 'CLÉ DU MAÎTRE'; text = 'Elle ouvre le sas qui mène au gardien de ce secteur.'; big = true; break;
      case 'qkey': this.setFlag('qk' + arg, true); icon = 'qkey'; title = 'CLÉ QUANTIQUE ' + arg + '/3'; text = 'Un des trois sceaux qui verrouillent la Tour Helix.'; big = true; break;
      case 'cr': { const n = Number(arg) || 1; st.cr = Math.min(9999, st.cr + n); icon = 'credit'; title = n + ' CRÉDITS'; text = 'La monnaie des Bas-Fonds. Brask en sera ravi.'; quiet = true; break; }
      case 'bomb': { const n = Number(arg) || 1; st.bombs = Math.min(st.maxBombs, st.bombs + n); icon = 'bomb'; title = n + ' BOMBES EMP'; text = 'Munitions récupérées.'; quiet = true; break; }
      case 'card': this.setFlag('card:' + arg, true); icon = 'card'; title = 'CARTE D’ACCÈS'; text = 'Une carte d’accès à un secteur protégé.'; break;
      default: throw new Error('objet inconnu : ' + spec);
    }
    if (info && !text) text = info.desc;
    NE.Audio.sfx(big ? 'chest' : 'pickup');
    if (p) { p.forcePose = 'lift'; p.liftIcon = icon; }
    if (big) { NE.Audio.duck(0.2, 0.2); NE.Audio.music('jingle'); }
    this.flash(big ? '#00f0ff' : '#ffffff', big ? 0.3 : 0.12);
    await UI().say('', [text], { icon, title, item: true });
    if (p) { p.forcePose = null; p.liftIcon = null; }
    if (big) { NE.Audio.unduck(); if (!this.boss) NE.Audio.music(m.music); }
  };

  // boutique de Brask
  G.SHOP = [
    { id: 'bombs', name: 'Bombes EMP (x5)', price: 40, icon: 'bomb', desc: 'Détruisent murs fissurés et caisses.', show: () => !G.state.player.items.bombs, buy: () => G.give('bombs') },
    { id: 'refill', name: 'Recharge EMP (+5)', price: 15, icon: 'bomb', desc: 'Cinq bombes EMP supplémentaires.', show: () => G.state.player.items.bombs, ok: () => G.state.player.bombs < G.state.player.maxBombs, buy: () => { const s = G.state.player; s.bombs = Math.min(s.maxBombs, s.bombs + 5); NE.Audio.sfx('pickup'); } },
    { id: 'medkit', name: 'Kit de réparation', price: 20, icon: 'medkit', desc: 'Restaure santé et énergie.', ok: () => G.state.player.hp < G.state.player.maxHp || G.state.player.en < G.state.player.maxEn, buy: () => { const s = G.state.player; s.hp = s.maxHp; s.en = s.maxEn; NE.Audio.sfx('heal'); } },
    { id: 'bag', name: 'Sac extensible', price: 60, icon: 'bomb', desc: 'Capacité de bombes +5.', show: () => G.state.player.items.bombs && !G.flag('shop:bag'), buy: () => { G.setFlag('shop:bag', true); return G.give('bombbag'); } },
    { id: 'cell', name: 'Accumulateur', price: 80, icon: 'battery', desc: 'Énergie maximale +4.', show: () => !G.flag('shop:cell'), buy: () => { G.setFlag('shop:cell', true); return G.give('cell'); } },
    { id: 'sword2', name: 'Lame plasma MK-II', price: 120, icon: 'sword', desc: 'Dégâts de la lame doublés.', show: () => G.state.player.sword < 2, buy: () => G.give('sword2') },
  ];
  G.buy = async function (id) {
    const it = this.SHOP.find((s) => s.id === id), st = this.state.player;
    if (!it) return false;
    if (st.cr < it.price) { NE.Audio.sfx('error'); return false; }
    if (it.ok && !it.ok()) { NE.Audio.sfx('error'); this.toast('Inutile pour le moment', '#ff8a1f'); return false; }
    st.cr -= it.price; NE.Audio.sfx('buy');
    await it.buy();
    return true;
  };
  G.hack = async function (level) {
    if (!this.state.player.items.hack) { await this.say('ECHO', ['Ce terminal est chiffré. Il me faudrait un module de piratage.']); return false; }
    return UI().hack(level || 1);
  };

  // ================================================================== sauvegarde au terminal
  G.savePrompt = async function (pad) {
    const st = this.state, p = this.player, sp = st.player;
    NE.Audio.sfx('save'); this.flash('#00f0ff', 0.2);
    sp.hp = sp.maxHp; sp.en = sp.maxEn;
    st.loc = { map: this.map.id, x: pad.x, y: pad.y + 14, dir: 0 };
    this.spark(pad.x, pad.y, '#00f0ff', 16, 1.8, 30);
    this.save('auto');
    const r = await UI().saveMenu(pad);
    if (r && r.saved) { this.toast('Données synchronisées', '#00f0ff'); }
  };

  // ================================================================== mort / reprise
  G.playerDie = function () {
    const p = this.player;
    if (p.state === 'dead') return;
    p.state = 'dead'; p.inv = 0;
    this.state.stats.deaths++;
    this.deathT = 0; this.hitstop = 0;
    NE.Audio.stopMusic(0.1); NE.Audio.sfx('bosshit');
    this.spark(p.x, p.y - 8, '#00f0ff', 28, 2.6, 46); this.spark(p.x, p.y - 8, '#ff2bd6', 18, 2, 40);
    this.flash('#ff2a4d', 0.5); this.shake(6, 20);
  };
  G.respawn = function () {
    const st = this.state, loc = st.loc, sp = st.player;
    sp.hp = sp.maxHp; sp.en = sp.maxEn;
    this.deathT = 0; this.busy = false; this.talking = null; this.waits = [];
    UI().closeAll();
    this.transition = { phase: 'out', t: 0, dur: 22, color: '#000', fn: () => this.loadMap(loc.map, { x: loc.x, y: loc.y, dir: loc.dir }, { noSave: true }) };
  };
  G.toTitle = function () {
    this.mode = 'title'; this.map = null; this.player = null; this.ents = []; this.solids = []; this.busy = false; this.transition = null;
    this.boss = null; this.waits = []; this.parts = []; this.floats = [];
    UI().closeAll(); UI().openTitle();
    NE.Audio.music('title');
  };

  // ================================================================== nouvelle partie / chargement
  G.newGame = function (slot) {
    this.state = this.newState(); this.slot = slot || null;
    this.mode = 'play'; this.busy = false; this.transition = null; this.waits = [];
    UI().closeAll();
    this.loadMap('loft', 'start', { noSave: true, banner: false });
    this.run(async () => { await NE.Scripts.intro(); });
  };
  G.loadGame = function (id) {
    const d = NE.Saves.read(id);
    if (!d) return false;
    this.state = this.restore(d); this.slot = id.startsWith('slot') ? id : null;
    this.mode = 'play'; this.busy = false; this.transition = null; this.waits = [];
    UI().closeAll();
    const loc = this.state.loc;
    this.loadMap(loc.map, { x: loc.x, y: loc.y, dir: loc.dir }, { noSave: true });
    return true;
  };
  G.exportSave = function (id) {
    const t = NE.Saves.exportText(id);
    if (!t) return false;
    try { if (navigator.clipboard) navigator.clipboard.writeText(t); } catch (e) { /* tant pis */ }
    window.prompt('Code de sauvegarde (copiez-le pour le conserver) :', t);
    return true;
  };
  G.importSave = function (id) {
    const t = window.prompt('Collez ici un code de sauvegarde NEON ECHO :');
    if (!t) return false;
    return NE.Saves.importText(id, t);
  };

  // ================================================================== cartes
  G.applyPersistent = function (map) {
    const ov = this.state.tiles[map.id];
    if (ov) for (const k in ov) { const [x, y] = k.split(',').map(Number); map.setO(x, y, ov[k]); }
    for (const name in map.groups) {
      const gr = map.groups[name];
      if (gr.closed && this.flag('grp:' + map.id + ':' + name)) for (const [x, y] of gr.tiles) map.setO(x, y, 0);
    }
  };
  G.loadMap = function (id, at, o) {
    o = o || {};
    const st = this.state;
    const prevId = this.map && this.map.id;
    const m = NE.buildMap(id, (map) => this.applyPersistent(map));
    this.map = m;
    this.ents = []; this.solids = []; this.parts = []; this.floats = []; this.boss = null; this.camLock = null; this.talking = null;
    this.hint = null; this.bossLock = null; this.hitstop = 0; this.regionName = ''; this.rain = [];
    let px, py, dir = 0;
    if (typeof at === 'string') {
      const e = m.entries[at];
      if (!e) throw new Error('entrée inconnue « ' + at + ' » dans ' + id);
      px = e.x; py = e.y; dir = e.dir;
    } else if (at && at.tx !== undefined) { px = (at.tx + 0.5) * TS; py = (at.ty + 0.5) * TS; dir = at.dir || 0; }
    else if (at && at.x !== undefined) { px = at.x; py = at.y; dir = at.dir || 0; }
    else { const e = m.entries.start || m.entries.default; if (!e) throw new Error('pas d’entrée par défaut dans ' + id); px = e.x; py = e.y; dir = e.dir; }
    const p = new E.Player(px, py);
    p.dir = dir; p.safe = { x: px, y: py };
    this.player = p; this.add(p);
    for (const s of m.spawns) {
      if ((s.showIf && !this.flag(s.showIf)) || (s.hideIf && this.flag(s.hideIf))) continue;
      const f = NE.Spawn[s.type];
      if (!f) { NE.reportError(new Error('type de spawn inconnu : ' + s.type + ' (' + id + ')')); continue; }
      try { const e = f(s); if (e) this.add(e); } catch (err) { NE.reportError(err); }
    }
    st.loc = { map: id, x: px, y: py, dir };
    this.mapT = 0; this.warpCool = 45; this.mode = 'play';
    this.markVisited();
    this.updateCamera(true);
    const rg = m.regions.length ? m.regionAt(Math.floor(px / TS), Math.floor(py / TS)) : null;
    this.regionName = rg ? rg.name : '';
    if (!(this.boss)) NE.Audio.music((rg && rg.music) || m.music);
    if (o.banner !== false && prevId !== id) {
      if (rg && rg.banner !== false) UI().banner(rg.name, rg.sub); else UI().banner(m.name, m.sub);
    }
    if (!o.noSave) this.autosave();
  };
  G.warp = function (to, at, o) {
    o = o || {};
    if (this.transition) return;
    NE.Audio.sfx(o.sound || 'warp');
    this.transition = { phase: 'out', t: 0, dur: o.dur || 16, color: o.color || '#000', fn: () => this.loadMap(to, at) };
  };
  G.warpAsync = function (to, at, o) {
    return new Promise((res) => {
      o = o || {};
      NE.Audio.sfx(o.sound || 'warp');
      this.transition = { phase: 'out', t: 0, dur: o.dur || 16, color: o.color || '#000', fn: () => this.loadMap(to, at, o), done: res };
    });
  };
  G.markVisited = function () {
    const m = this.map, st = this.state, p = this.player;
    if (!m || !p) return;
    const cw = m.dungeon ? 17 : 8, ch = m.dungeon ? 11 : 8, rad = m.dungeon ? 0 : 1;
    const v = st.visited[m.id] || (st.visited[m.id] = {});
    const cx = Math.floor(p.x / TS / cw), cy = Math.floor(p.y / TS / ch);
    for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) v[(cx + i) + ',' + (cy + j)] = 1;
  };

  // ================================================================== combats de boss
  G.startBoss = function (id, lock) {
    const m = this.map, b = m.bosses[id];
    if (!b || this.boss) return;
    const C = NE.Enemies[id];
    const boss = new C({ x: 0, y: 0, arena: b.arena });
    boss.x = b.x; boss.y = b.y; boss.arena = b.arena;
    boss.cx = b.x; boss.cy = b.y;
    this.add(boss);
    this.boss = boss; this.bossLock = lock || null; this.camLock = b.arena;
    NE.Audio.music(id === 'zero' ? 'final' : 'boss');
    UI().bossIntro(boss.nm, b.sub || '');
    this.shake(3, 20);
  };
  G.bossDefeated = function (boss) {
    this.run(async () => {
      const m = this.map;
      NE.Audio.stopMusic(0.1); NE.Audio.sfx('bossdie');
      for (const e of this.ents) if (e.enemy && e !== boss && !e.dead) { e.dead = true; this.spark(e.x, e.y - 6, '#ff2bd6', 8, 1.6, 20); }
      for (let i = 0; i < 14; i++) {
        const x = boss.x + U.rnd(-18, 18), y = boss.y - 8 + U.rnd(-14, 10);
        this.add(new E.Blast(x, y, U.rnd(10, 18), i % 2 ? '#ff2bd6' : '#00f0ff'));
        this.spark(x, y, '#ffffff', 6, 2, 22); this.shake(4, 8); NE.Audio.sfx(i % 3 ? 'explode' : 'bosshit');
        await this.wait(7);
      }
      this.flash('#ffffff', 0.95);
      await this.wait(30);
      this.boss = null; this.camLock = null;
      this.setFlag('boss:' + boss.id, true);
      if (this.bossLock) { this.bossLock.dead = true; this.setFlag(this.bossLock.fk, true); if (this.bossLock.group) { this.openGroup(this.bossLock.group); NE.Audio.sfx('unlock'); } }
      this.bossLock = null;
      NE.Audio.music(m.music);
      const sc = NE.Scripts['win_' + boss.id];
      if (sc) await sc(boss);
      this.autosave();
    });
  };

  // ================================================================== mise à jour
  G.update = function () {
    const In = NE.Input;
    In.update();
    try {
      if (this.mode === 'play') this.updatePlay(); else UI().update();
    } catch (e) { NE.reportError(e); }
    In.endFrame();
  };
  G.updateFx = function () {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const q = this.parts[i];
      q.x += q.vx; q.y += q.vy; q.vy += q.g; q.vx *= 0.96; q.vy *= 0.97;
      if (--q.life <= 0) this.parts.splice(i, 1);
    }
    for (let i = this.floats.length - 1; i >= 0; i--) { const f = this.floats[i]; f.t++; f.y -= 0.35; if (f.t > 55) this.floats.splice(i, 1); }
    if (this.shakeT > 0) { this.shakeT--; if (this.shakeT === 0) this.shakeA = 0; }
    if (this.flashA > 0) this.flashA = Math.max(0, this.flashA - 0.02);
    const m = this.map;
    if (m && m.weather === 'rain') {
      if (!this.rain.length) for (let i = 0; i < 80; i++) this.rain.push({ x: U.rnd(VW + 40), y: U.rnd(VH), v: U.rnd(3.4, 5.4) });
      for (const d of this.rain) { d.y += d.v; d.x -= d.v * 0.28; if (d.y > VH + 4) { d.y = -6; d.x = U.rnd(VW + 40); } }
    }
  };
  G.updatePlay = function () {
    this.t++;
    if (this.waits.length) {
      const done = [];
      this.waits = this.waits.filter((w) => { w.n--; if (w.n <= 0) { done.push(w); return false; } return true; });
      done.forEach((w) => w.res());
    }
    const ui = UI(), In = NE.Input;
    if (ui.update()) { if (this.player && this.player.state === 'dead') this.updateFx(); return; }
    if (this.canAct()) {
      if (In.pressed('pause')) { NE.Audio.sfx('select'); ui.openPause('items'); return; }
      if (In.pressed('map')) { NE.Audio.sfx('select'); ui.openPause('map'); return; }
      for (let i = 0; i < 4; i++) if (In.pressed('slot' + (i + 1))) this.selectItemSlot(i);
    }
    if (this.transition) {
      const tr = this.transition;
      tr.t++;
      if (tr.phase === 'out' && tr.t >= tr.dur) { tr.fn(); tr.phase = 'in'; tr.t = 0; }
      else if (tr.phase === 'in' && tr.t >= tr.dur) { this.transition = null; if (tr.done) tr.done(); }
      if (this.mode !== 'play') return;
    }
    const p = this.player;
    if (p.state === 'dead') {
      this.deathT++;
      if (this.deathT === 70 && !this.transition) { NE.Audio.music('gameover'); ui.openGameOver(); }
    }
    if (this.hitstop > 0) { this.hitstop--; this.updateFx(); this.updateCamera(); return; }
    this.state.play++;
    this.mapT++;
    if (this.warpCool > 0) this.warpCool--;
    for (const e of this.ents.slice()) {
      if (e.dead) continue;
      try { e.update(); } catch (err) { NE.reportError(err); if (e !== this.player) e.dead = true; }
    }
    this.ents = this.ents.filter((e) => !e.dead);
    this.solids = this.ents.filter((e) => e.solid);
    this.updateFx();
    this.updateCamera();
    if (this.mapT % 20 === 0) { this.markVisited(); this.updateRegion(); }
  };
  G.updateRegion = function () {
    const m = this.map, p = this.player;
    if (!m || !m.regions.length) return;
    const r = m.regionAt(Math.floor(p.x / TS), Math.floor(p.y / TS));
    const name = r ? r.name : '';
    if (name !== this.regionName) {
      this.regionName = name;
      if (r && r.banner !== false) UI().banner(r.name, r.sub);
      if (r && r.music && NE.Audio.currentTrack() !== r.music && !this.boss) NE.Audio.music(r.music);
      else if (!r && !this.boss && NE.Audio.currentTrack() !== m.music) NE.Audio.music(m.music);
    }
  };
  G.updateCamera = function (snap) {
    const m = this.map, p = this.player;
    if (!m || !p) return;
    const b = this.camLock ? this.camLock : { x0: 0, y0: 0, x1: m.w * TS, y1: m.h * TS };
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    let cx = p.x - VW / 2, cy = p.y - 6 - VH / 2;
    if (this.camLock) { cx = (p.x + (b.x0 + b.x1) / 2) / 2 - VW / 2; cy = (p.y + (b.y0 + b.y1) / 2) / 2 - VH / 2; }
    cx = bw <= VW ? b.x0 + (bw - VW) / 2 : U.clamp(cx, b.x0, b.x1 - VW);
    cy = bh <= VH ? b.y0 + (bh - VH) / 2 : U.clamp(cy, b.y0, b.y1 - VH);
    if (snap) { this.cam.x = cx; this.cam.y = cy; } else { this.cam.x += (cx - this.cam.x) * 0.14; this.cam.y += (cy - this.cam.y) * 0.14; }
  };

  // ================================================================== rendu
  G.initRender = function (canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.g.imageSmoothingEnabled = false;
    const lc = G0.mk(VW, VH); this.lc = lc.c; this.lg = lc.g;
    const b1 = G0.mk(96, 54), b2 = G0.mk(48, 27);
    this.b1 = b1; this.b2 = b2;
    b1.g.imageSmoothingEnabled = true; b2.g.imageSmoothingEnabled = true;
    try { b1.g.filter = 'brightness(0.9) contrast(1.7)'; } catch (e) { /* non géré */ }
  };
  G.drawLights = function (cx, cy) {
    const g = this.g, lg = this.lg, m = this.map, a = m.ambient, t = this.t;
    lg.globalCompositeOperation = 'source-over';
    lg.fillStyle = 'rgb(' + a[0] + ',' + a[1] + ',' + a[2] + ')';
    lg.fillRect(0, 0, VW, VH);
    lg.globalCompositeOperation = 'lighter';
    const glow = [];
    const put = (x, y, r, c, al, fl) => {
      const rr = Math.max(8, Math.round(r / 4) * 4);
      if (x + rr < cx || x - rr > cx + VW || y + rr < cy || y - rr > cy + VH) return;
      al = al === undefined ? 0.6 : al;
      if (fl) al *= 0.72 + 0.28 * Math.sin(t * 0.37 + x * 0.13) * Math.sin(t * 0.11 + y * 0.07 + 1);
      al = Math.max(0, Math.min(1, al));
      const sx = Math.round(x - rr - cx), sy = Math.round(y - rr - cy);
      lg.globalAlpha = al; lg.drawImage(G0.lightSprite(c, rr), sx, sy);
      if (al >= 0.3) glow.push(sx, sy, rr, c, al);
    };
    for (const l of m.lights) put(l.x, l.y, l.r, l.c, l.a, l.flick);
    for (const e of this.ents) if (e.light && !e.dead) put(e.x, e.y - 6, e.light.r, e.light.c, e.light.a, e.light.flick);
    lg.globalAlpha = 1;
    g.globalCompositeOperation = 'multiply';
    g.drawImage(this.lc, 0, 0);
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < glow.length; i += 5) {
      const rr = Math.max(8, Math.round(glow[i + 2] * 0.5 / 4) * 4), off = glow[i + 2] - rr;
      g.globalAlpha = glow[i + 4] * 0.3;
      g.drawImage(G0.lightSprite(glow[i + 3], rr), glow[i] + off, glow[i + 1] + off);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  };
  G.drawBloom = function () {
    const g = this.g, b1 = this.b1, b2 = this.b2;
    b1.g.clearRect(0, 0, 96, 54);
    b1.g.drawImage(this.canvas, 0, 0, 96, 54);
    b2.g.clearRect(0, 0, 48, 27);
    b2.g.drawImage(b1.c, 0, 0, 48, 27);
    g.save();
    g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = true;
    g.globalAlpha = 0.34; g.drawImage(b1.c, 0, 0, VW, VH);
    g.globalAlpha = 0.34; g.drawImage(b2.c, 0, 0, VW, VH);
    g.restore();
    g.imageSmoothingEnabled = false;
  };
  G.renderWorld = function () {
    const g = this.g, m = this.map;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.fillStyle = '#05030c'; g.fillRect(0, 0, VW, VH);
    let sx = 0, sy = 0;
    if (this.shakeT > 0) { const k = this.shakeA * (this.shakeT / (this.shakeMax || 1)); sx = (Math.random() * 2 - 1) * k; sy = (Math.random() * 2 - 1) * k; }
    const cx = Math.round(this.cam.x + sx), cy = Math.round(this.cam.y + sy);
    m.animate(this.t);
    const x0 = Math.max(0, cx), y0 = Math.max(0, cy), x1 = Math.min(m.w * TS, cx + VW), y1 = Math.min(m.h * TS, cy + VH);
    if (x1 > x0 && y1 > y0) g.drawImage(m.canvas, x0, y0, x1 - x0, y1 - y0, x0 - cx, y0 - cy, x1 - x0, y1 - y0);
    g.setTransform(1, 0, 0, 1, -cx, -cy);
    for (const d of m.animDecals) if (d.x + d.w > cx && d.x < cx + VW && d.y + d.h > cy && d.y < cy + VH) NE.Decals[d.k](g, d, this.t);
    // entités triées par couche puis profondeur
    const vis = [];
    for (const e of this.ents) {
      if (e.dead) continue;
      if (e.x < cx - 48 || e.x > cx + VW + 48 || e.y < cy - 64 || e.y > cy + VH + 64) { if (!e.always) continue; }
      vis.push(e);
    }
    vis.sort((a, b) => ((a.layer === undefined ? 1 : a.layer) - (b.layer === undefined ? 1 : b.layer)) || (a.y - b.y));
    for (const e of vis) {
      try { e.draw(g); } catch (err) { NE.reportError(err); e.draw = () => {}; }
    }
    for (const q of this.parts) {
      g.globalAlpha = Math.min(1, q.life / q.max * 1.4);
      g.fillStyle = q.col; g.fillRect(Math.round(q.x), Math.round(q.y), 2, 2);
    }
    g.globalAlpha = 1;
    if (m.fgCanvas && x1 > x0 && y1 > y0) g.drawImage(m.fgCanvas, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.drawLights(cx, cy);
    if (m.weather === 'rain' && NE.Settings.rain) {
      g.strokeStyle = 'rgba(170,200,255,.38)'; g.lineWidth = 1; g.beginPath();
      for (const d of this.rain) { const x = Math.round(d.x), y = Math.round(d.y); g.moveTo(x, y); g.lineTo(x - 1, y + 5); }
      g.stroke();
    }
    if (NE.Settings.bloom) this.drawBloom();
    this.camPx = { x: cx, y: cy };
    if (this.flashA > 0) { g.globalAlpha = Math.min(1, this.flashA); g.fillStyle = this.flashC; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; }
    const tr = this.transition;
    if (tr) {
      const k = U.clamp(tr.t / tr.dur, 0, 1), a = tr.phase === 'out' ? k : 1 - k;
      g.globalAlpha = a; g.fillStyle = tr.color; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1;
    }
  };
  G.draw = function () {
    try {
      if (this.mode === 'play' && this.map) this.renderWorld();
      else { const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#05030c'; g.fillRect(0, 0, VW, VH); }
      UI().draw();
    } catch (e) { NE.reportError(e); }
  };

  // ================================================================== démarrage
  G.loop = function (ts) {
    requestAnimationFrame(G.loop);
    if (!G.last) G.last = ts;
    const dt = Math.min(120, ts - G.last);
    G.last = ts; G.acc += dt;
    let n = 0;
    while (G.acc >= STEP && n < 4) { G.update(); G.acc -= STEP; n++; }
    if (G.acc > STEP * 4) G.acc = 0;
    G.draw();
  };
  G.start = function (canvas) {
    this.initRender(canvas);
    this.ready = true;
    window.addEventListener('pagehide', () => { if (G.mode === 'play' && G.player && G.player.state === 'free' && G.canAct()) G.save('auto', true); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && G.player && G.player.state === 'free' && G.canAct()) G.save('auto', true); });
    requestAnimationFrame(G.loop);
  };

  // ================================================================== outils de test
  NE.debug = {
    G,
    warp(map, at) { G.warp(map, at); },
    go(map, at) { if (!G.state) { G.state = G.newState(); G.mode = 'play'; } G.loadMap(map, at, { noSave: true, banner: false }); },
    give(spec) { return G.give(spec); },
    flag(k, v) { G.setFlag(k, v); },
    god(on) { G.cheat.god = on !== false; },
    tp(tx, ty) { G.player.x = (tx + 0.5) * TS; G.player.y = (ty + 0.5) * TS; G.updateCamera(true); },
    heal() { const s = G.state.player; s.hp = s.maxHp; s.en = s.maxEn; },
    all() { ['disruptor', 'bombs', 'hook', 'hack', 'dash'].forEach((k) => { const s = G.state.player; s.items[k] = true; }); const s = G.state.player; s.bombs = 10; s.sel = 'disruptor'; s.sword = 2; s.cr = 500; },
    // accessibilité : tuiles atteignables à partir d'un point (portes, barrières, gouffres franchissables)
    reach(id, opt) {
      opt = opt || {};
      const m = NE.buildMap(id);
      const free = (x, y) => {
        if (!m.inb(x, y)) return false;
        const o = m.oAt(x, y), f = m.fAt(x, y);
        if (f.solid) return false;
        if (o && o.solid) { if (!opt.gates) return false; if (o.wall && !o.crack) return false; if (o.name === 'INVIS' || o.name === 'LAMP' || o.name === 'ANCHOR') return false; }
        if (!opt.hazards && (f.hazard === 'acid' || f.hazard === 'pit')) return false;
        return true;
      };
      const seen = new Uint8Array(m.w * m.h), q = [];
      const starts = opt.from ? [opt.from] : Object.values(m.entries).map((e) => [Math.floor(e.x / TS), Math.floor(e.y / TS)]);
      for (const s of starts) { q.push(s); seen[s[1] * m.w + s[0]] = 1; }
      while (q.length) {
        const [x, y] = q.pop();
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (!m.inb(nx, ny) || seen[ny * m.w + nx] || !free(nx, ny)) continue;
          seen[ny * m.w + nx] = 1; q.push([nx, ny]);
        }
      }
      const bad = [];
      const touchable = (s) => {
        const w = s.w || 1, h = s.h || 1;
        for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) { const x = s.x + i, y = s.y + j; if (m.inb(x, y) && seen[y * m.w + x]) return true; }
        return false;
      };
      for (const s of m.spawns) {
        if (!['chest', 'npc', 'pickup', 'savepad', 'warp', 'portal', 'relay', 'sign', 'hot', 'trigger', 'roomlock'].includes(s.type)) continue;
        if (!touchable(s)) bad.push(s.type + ' ' + (s.id || s.script || s.to || '') + ' @' + s.x + ',' + s.y);
      }
      return { map: id, w: m.w, h: m.h, unreachable: bad };
    },
    validate() {
      const out = [];
      for (const id of Object.keys(NE.MapDefs)) {
        let m;
        try { m = NE.buildMap(id); } catch (e) { out.push(id + ': ERREUR ' + e.message); continue; }
        for (const s of m.spawns) {
          if (!NE.Spawn[s.type]) out.push(id + ': spawn inconnu ' + s.type);
          if (s.type === 'enemy' && !NE.Enemies[s.kind]) out.push(id + ': ennemi inconnu ' + s.kind);
          if (m.solidAt(s.x, s.y) && ['enemy', 'pickup', 'savepad'].includes(s.type)) out.push(id + ': ' + s.type + ' dans un mur @' + s.x + ',' + s.y);
          if (s.type === 'warp' || s.type === 'portal') {
            if (!NE.MapDefs[s.to]) out.push(id + ': warp vers carte inconnue ' + s.to);
            else if (typeof s.at === 'string') { const t = NE.buildMap(s.to); if (!t.entries[s.at]) out.push(id + ': entrée inconnue ' + s.to + '#' + s.at); }
          }
          if (s.type === 'chest' || s.type === 'npc') {
            const sc = s.type === 'npc' ? s.script : null;
            if (sc && !NE.Scripts[sc]) out.push(id + ': script inconnu ' + sc);
          }
          if ((s.type === 'trigger' || s.type === 'hot') && s.script && !NE.Scripts[s.script]) out.push(id + ': script inconnu ' + s.script);
        }
        for (const k in m.bosses) if (!NE.Enemies[k]) out.push(id + ': boss inconnu ' + k);
      }
      return out;
    },
  };
})();
