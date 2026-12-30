/* NEON ECHO — Meridian-7 : monde ouvert (4 districts) et intérieurs */
(function () {
  'use strict';
  const NE = window.NE;
  const C = { cyan: '#00f0ff', mag: '#ff2bd6', lime: '#b6ff3c', yellow: '#ffe94d', violet: '#9d4dff', orange: '#ff8a1f', teal: '#3cffb5', red: '#ff2a4d', blue: '#2a8cff' };

  NE.MapInfo = {
    meridian: 'Meridian-7', loft: 'Loft 7B', clinic: 'Clinique de Mira', shop: 'Chez Brask', bar: 'Le Court-Circuit',
    d1: 'Égouts du Canal', d2: 'Datacenter Orion', d3: 'Skyline — Toits', tower: 'Tour Helix',
  };

  // ====================================================================== MONDE OUVERT
  NE.defMap('meridian', () => {
    const m = new NE.GameMap('meridian', 96, 64, { name: 'Meridian-7', music: 'hub', ambient: [92, 84, 156], weather: 'rain' });
    const carve = (x, y, w, h, floor) => { m.rectO(x, y, w, h, 0); m.rectF(x, y, w, h, floor); };
    const enemy = (kind, x, y, o) => m.spawn('enemy', x, y, Object.assign({ kind }, o || {}));
    const pick = (id, kind, x, y, val) => m.spawn('pickup', x, y, { id, kind, val });
    const npc = (sprite, x, y, script, wander, dir, o) => m.spawn('npc', x, y, Object.assign({ sprite, script, wander: wander || 0, dir: dir || 0 }, o || {}));
    const trig = (x, y, w, h, script, o) => m.spawn('trigger', x, y, Object.assign({ w, h, script }, o || {}));
    const sign = (x, y, w, h, text, col, lines, vertical) => {
      m.prop('sign', x, y, w, h, { text, color: col, vertical: !!vertical });
      m.spawn('sign', x, y, { w, h, text: lines, name: '' });
    };

    m.fillAll('ASPH');
    m.rectO(0, 32, 48, 32, 'WALL_A');
    m.rectO(48, 32, 48, 32, 'WALL_C');
    m.rectO(0, 0, 48, 32, 'WALL_B');
    m.rectO(48, 0, 48, 32, 'WALL_F');

    // ================================================================ BAS-FONDS (x3..43, y46..59)
    carve(3, 46, 41, 14, 'PAVE');
    m.mixF(3, 48, 41, 10, ['ASPH', 'ASPHW', 'PUDDLE'], [10, 3, 1], 11);
    m.hline(3, 52, 41, 'LANE_H');

    m.building(4, 38, 8, 8, { style: 'A', door: { dx: 4, to: 'loft', at: 'door', color: 1 }, sign: { text: 'LOFTS 7B', color: C.mag } });
    m.building(14, 38, 7, 8, { style: 'F', door: { dx: 3, to: 'clinic', at: 'door', color: 2 }, sign: { text: 'CLINIQUE', color: C.teal } });
    m.building(26, 38, 8, 8, { style: 'B', door: { dx: 4, to: 'shop', at: 'door', color: 3 }, sign: { text: 'BRASK', color: C.yellow } });
    m.building(35, 37, 9, 9, { style: 'E', door: { dx: 4, to: 'bar', at: 'door', color: 0 }, sign: { text: 'COURT-CIRCUIT', color: C.mag, flick: true } });
    m.decal('billboard', 4, 33, 7, 3, { color: C.mag, color2: C.cyan, text: 'NEON', anim: true });
    m.decal('billboard', 26, 33, 7, 3, { color: C.cyan, color2: C.violet, text: 'HELIX', anim: true });

    // ruelle de Glitch (verrouillée au nord tant que le Crawler règne)
    carve(22, 31, 3, 15, 'PAVE');
    m.barrier(22, 34, 3, 2, 'gate1');
    m.prop('dumpster', 22, 42, 2, 1);
    m.setO(22, 39, 'CONSOLE');
    m.light(23, 38, 64, C.mag, 0.55, true);
    m.light(23, 44, 60, C.cyan, 0.45);

    // mobilier de rue
    for (const x of [6, 13, 20, 27, 36, 42]) m.lamp(x, 47);
    for (const x of [10, 22, 34]) m.lamp(x, 58);
    m.prop('car', 12, 55, 2, 1, { color: C.mag });
    m.prop('car', 29, 49, 2, 1, { color: C.cyan });
    m.prop('car', 6, 49, 2, 1, { color: C.orange });
    m.setO(37, 58, 'VENDING');
    m.setO(16, 58, 'VENDING');
    m.rectO(24, 57, 1, 1, 'COUNTER'); m.rectO(26, 57, 1, 1, 'COUNTER');
    m.decal('canopy', 24, 56, 3, 1, { a: C.mag, b: '#2a2457' }, true);
    m.light(25, 57, 70, C.mag, 0.5);
    m.light(8, 48, 80, C.cyan, 0.35);
    m.light(40, 48, 80, C.mag, 0.4, true);

    // cache secrète : mur fissuré au sud de la place
    carve(18, 61, 5, 2, 'CONC');
    m.setF(20, 60, 'PAVE'); m.setF(21, 60, 'PAVE');
    m.setO(20, 60, 'CRACK'); m.setO(21, 60, 'CRACK');
    m.light(20, 61, 50, C.cyan, 0.5);
    m.spawn('chest', 20, 62, { id: 'sec_a', item: 'frag' });

    m.spawn('savepad', 11, 49);
    m.spawn('npc', 24, 39, { sprite: 'glitch', dir: 0, script: 'glitch', name: 'Glitch', marker: () => !!(NE.Game.flag('boss:crawler') && !NE.Game.flag('hackmod')) });
    m.spawn('hot', 22, 39, { script: 'hs_console', prompt: 'Examiner' });
    npc('civA', 15, 50, 'c_runner', 36);
    npc('civC', 33, 54, 'c_kid', 28);
    npc('civD', 42, 49, 'c_drunk', 14, 1);
    npc('civB', 25, 57, 'c_vendor', 0, 3);
    for (const [x, y] of [[30, 55], [8, 56], [41, 54], [23, 43]]) enemy('rat', x, y);
    pick('a1', 'credit', 5, 55, 5);
    pick('a2', 'credit', 36, 56, 10);
    pick('a3', 'heart', 14, 57);
    trig(22, 37, 3, 1, 'tr_gate1', { not: 'grp:meridian:gate1' });

    // ================================================================ CANAUX TOXIQUES (x44..92, y34..59)
    carve(44, 46, 49, 6, 'ASPH');
    m.hline(44, 46, 49, 'PAVE'); m.hline(44, 51, 49, 'PAVE');
    carve(50, 34, 16, 12, 'CONC');
    carve(71, 34, 22, 12, 'CONC');
    carve(50, 52, 16, 8, 'CONC');
    carve(71, 52, 22, 8, 'CONC');
    carve(66, 34, 5, 26, 'ACID');
    m.rectF(66, 46, 5, 6, 'BRIDGEH');
    m.rectF(67, 55, 2, 2, 'PAVE');
    for (let y = 34; y < 60; y++) {
      if (y >= 46 && y <= 51) continue;
      m.setO(65, y, 'FENCEV');
      if (y !== 55 && y !== 56) m.setO(71, y, 'FENCEV');
    }
    m.setO(65, 55, 0); m.setO(65, 56, 0);
    for (const y of [38, 44, 49, 54, 58]) m.light(68, y, 82, C.lime, 0.5, true);
    for (const [x, y] of [[64, 46], [72, 46], [64, 51], [72, 51], [52, 46], [58, 51], [78, 46], [88, 51]]) m.lamp(x, y);

    m.building(80, 36, 11, 10, { style: 'C', door: { dx: 5, to: 'd1', at: 'enter', color: 3 }, sign: { text: 'EGOUTS', color: C.lime, flick: true } });
    m.light(85, 47, 70, C.lime, 0.55);
    sign(76, 46, 4, 1, 'EGOUTS DANGER', C.yellow, ['PANNEAU : « ACCÈS ÉGOUTS — SECTEUR CONDAMNÉ. Un système de maintenance rampant, le CRAWLER-09, patrouille les galeries. NE PAS ENTRER. »']);
    m.spawn('savepad', 88, 48);

    // station de pompage (nord-ouest)
    m.rectO(52, 36, 2, 2, 'TANK');
    m.hline(56, 34, 8, 'PIPEH', 'o');
    m.setO(55, 34, 'VALVE');
    m.rectO(58, 40, 2, 2, 'CRATE'); m.setO(60, 38, 'BARREL'); m.setO(61, 38, 'BARREL'); m.setO(51, 43, 'BARREL');
    m.decal('stain', 54, 41, 2, 1); m.decal('stain', 62, 42, 2, 1);
    pick('b1', 'heart', 60, 40);
    pick('b2', 'credit', 52, 44, 10);
    enemy('rat', 56, 42); enemy('rat', 60, 36); enemy('slime', 54, 40);
    // yard nord-est
    m.rectO(73, 36, 2, 1, 'CRATE'); m.setO(76, 41, 'BARREL'); m.setO(73, 43, 'CRATE');
    enemy('slime', 75, 40); enemy('rat', 77, 44); enemy('drone', 74, 38);
    // rives sud
    m.rectO(52, 55, 2, 2, 'CRATE'); m.setO(58, 57, 'BARREL'); m.setO(60, 54, 'CRATE');
    enemy('rat', 57, 55); enemy('slime', 61, 57);
    m.setO(75, 55, 'BARREL'); m.rectO(80, 54, 2, 1, 'CRATE');
    enemy('slime', 78, 57); enemy('slime', 86, 55); enemy('rat', 74, 53); enemy('drone', 84, 53);
    m.spawn('chest', 90, 58, { id: 'b_s1', item: 'cr:50' });
    pick('b3', 'energy', 72, 58, 4);
    // îlot (nécessite l'élan)
    sign(63, 54, 1, 2, 'ILOT', C.yellow, [], true);
    m.spawn('hot', 63, 54, { h: 2, script: 'hs_island', prompt: 'Examiner' });
    m.spawn('chest', 68, 55, { id: 'island', item: 'frag' });
    // cache credit : mur fissuré au sud
    carve(56, 61, 5, 2, 'CONC');
    m.setF(58, 60, 'PAVE'); m.setF(59, 60, 'PAVE');
    m.setO(58, 60, 'CRACK'); m.setO(59, 60, 'CRACK');
    m.spawn('chest', 58, 62, { id: 'sec_b', item: 'cr:80' });
    npc('civB', 54, 48, 'c_tech', 24, 2);
    trig(45, 46, 2, 6, 'tr_canaux');

    // ================================================================ ZONE INDUSTRIELLE (x3..44, y14..30)
    carve(3, 14, 42, 17, 'METAL');
    m.mixF(3, 14, 42, 17, ['METAL', 'CONC', 'METALD'], [5, 4, 2], 21);
    m.sprinkle(4, 15, 40, 15, 'CRATE', 9, 3, ['METAL', 'CONC', 'METALD']);
    m.sprinkle(4, 15, 40, 15, 'BARREL', 7, 8, ['METAL', 'CONC', 'METALD']);
    m.building(15, 3, 19, 11, { style: 'D', door: { dx: 9, to: 'd2', at: 'enter', color: 2 }, sign: { text: 'DATACENTER ORION', color: C.cyan } });
    m.rectO(20, 14, 9, 4, 0);
    m.hline(10, 14, 5, 'PIPEH', 'o'); m.hline(34, 14, 8, 'PIPEH', 'o');
    m.prop('container', 12, 18, 4, 2, { color: '#a33a2a', text: 'HLX-114' });
    m.prop('container', 12, 21, 4, 2, { color: '#2a5a9a', text: 'HLX-212' });
    m.prop('container', 30, 18, 4, 2, { color: '#2a8a5a', text: 'HLX-077' });
    m.prop('container', 36, 25, 4, 2, { color: '#9a7a1a', text: 'HLX-301' });
    m.prop('container', 5, 25, 4, 2, { color: '#a33a2a', text: 'HLX-058' });
    m.rectF(18, 24, 8, 1, 'CONVR'); m.rectF(18, 26, 8, 1, 'CONVL');
    m.light(24, 15, 90, C.cyan, 0.5);
    m.light(10, 17, 80, C.orange, 0.4, true);
    m.light(38, 22, 80, C.orange, 0.4, true);
    m.light(24, 28, 90, C.orange, 0.3);
    m.spawn('savepad', 24, 19);

    // couloir à décharges (dock ouest) : rangées B puis A, à franchir quand elles sont éteintes
    carve(7, 4, 3, 10, 'METAL');
    m.rectF(7, 10, 3, 3, 'SHOCKB');
    m.rectF(7, 6, 3, 3, 'SHOCKA');
    m.light(8, 9, 56, C.yellow, 0.45, true);
    m.spawn('chest', 8, 4, { id: 'frag_c', item: 'frag' });
    m.prop('sign', 4, 15, 4, 1, { text: 'HAUTE TENSION', color: C.yellow });
    m.spawn('hot', 4, 15, { w: 4, script: 'hs_shock', prompt: 'Lire' });

    // passage vers les Quartiers Hauts, scellé par Oracle
    carve(45, 14, 5, 4, 'METAL');
    m.barrier(47, 14, 2, 4, 'gate2');
    trig(44, 14, 2, 4, 'tr_gate2', { not: 'grp:meridian:gate2' });

    for (const [k, x, y, d] of [['guard', 12, 27, 2], ['guard', 28, 22, 1], ['guard', 38, 29, 3], ['guard', 6, 19, 3]]) enemy(k, x, y, { dir: d });
    enemy('turret', 20, 21); enemy('turret', 33, 27); enemy('turret', 9, 29, { burst: 3 });
    enemy('drone', 18, 17); enemy('drone', 36, 20); enemy('drone', 8, 22);
    enemy('mine', 10, 29); enemy('mine', 27, 29);
    enemy('heavy', 41, 20);
    pick('c1', 'credit', 5, 29, 10); pick('c2', 'credit', 43, 29, 10); pick('c3', 'heart', 9, 22);
    pick('c4', 'bomb', 41, 16, 3);
    npc('civA', 22, 22, 'c_worker', 30, 2);

    // ================================================================ QUARTIERS HAUTS (x50..92, y14..30)
    carve(50, 14, 43, 17, 'PAVE');
    m.rectF(69, 14, 5, 6, 'CARPET');
    m.rectF(52, 21, 8, 2, 'CARPET'); m.rectF(80, 24, 8, 2, 'CARPET');
    m.building(64, 3, 15, 11, { style: 'E', door: { dx: 7, to: 'tower', at: 'enter', color: 1, req: ['qk1', 'qk2', 'qk3'], msg: 'Accès refusé : 3 clés-quantum requises' }, sign: { text: 'TOUR HELIX', color: C.mag, flick: true } });
    m.building(84, 14, 8, 8, { style: 'A', door: { dx: 3, to: 'd3', at: 'enter', color: 2 }, sign: { text: 'SKYLINE', color: C.violet } });
    m.light(71, 15, 100, C.mag, 0.5, true);
    m.light(87, 22, 80, C.violet, 0.55);
    m.setO(68, 17, 'STATUE'); m.setO(74, 17, 'STATUE');
    for (const [x, y] of [[67, 15], [75, 15], [56, 16], [56, 26], [62, 20], [80, 20], [80, 28], [68, 28]]) m.lamp(x, y);
    for (const [x, y] of [[52, 16], [53, 16], [58, 28], [59, 28], [76, 24], [77, 24]]) m.setO(x, y, 'PLANTER');
    m.prop('billboard', 51, 25, 6, 3, { color: C.mag, color2: C.cyan, text: 'HELIX', anim: true });
    m.prop('billboard', 62, 24, 6, 3, { color: C.violet, color2: C.mag, text: 'SKYLINE', anim: true });
    m.prop('car', 72, 25, 2, 1, { color: C.cyan });
    m.spawn('savepad', 78, 27);

    // terrasse suspendue : fosse de 3 cases, ancres de part et d'autre (grappin)
    carve(50, 9, 13, 5, 'PAVE');
    m.rectF(54, 9, 3, 5, 'PIT');
    m.rectF(57, 9, 6, 5, 'CARPET');
    m.setO(58, 11, 'ANCHOR'); m.setO(52, 11, 'ANCHOR');
    m.setO(62, 9, 'STATUE'); m.setO(62, 13, 'STATUE');
    for (let x = 54; x <= 62; x++) m.setO(x, 14, 'FENCEH');
    m.light(59, 11, 70, C.violet, 0.5, true);
    m.spawn('chest', 61, 11, { id: 'frag_d', item: 'frag' });
    sign(50, 12, 2, 1, 'TERRASSE', C.violet, ['PANNEAU : « TERRASSE SUSPENDUE — ACCÈS PRIVÉ. Les invités accèdent à la plate-forme par grappin magnétique. »']);

    for (const [k, x, y, d] of [['guard', 60, 18, 2], ['guard', 84, 26, 1], ['guard', 68, 23, 3], ['guard', 52, 28, 0]]) enemy(k, x, y, { dir: d });
    enemy('drone', 58, 20); enemy('drone', 76, 18); enemy('drone', 70, 27); enemy('drone', 88, 28);
    enemy('turret', 66, 20); enemy('turret', 82, 17, { burst: 3 }); enemy('turret', 54, 20);
    enemy('glitch', 64, 28); enemy('glitch', 86, 24);
    enemy('heavy', 76, 22);
    pick('d1', 'credit', 60, 28, 20); pick('d2', 'heart', 90, 28); pick('d3', 'energy', 50, 26, 6); pick('d4', 'bomb', 90, 25, 3);
    npc('civC', 60, 24, 'c_noble', 26, 2);
    npc('civB', 77, 19, 'c_noble2', 20, 1);
    npc('guard', 73, 14, 'g_tower', 0, 0, { name: 'Garde' });
    trig(69, 15, 5, 2, 'tr_tower');

    // ================================================================ ZONES, ENTRÉES
    m.region(0, 32, 48, 32, 'Bas-Fonds', { sub: 'Secteur 7 — là où tout commence', music: 'hub' });
    m.region(48, 32, 48, 32, 'Canaux Toxiques', { sub: 'Les égouts du Consortium', music: 'sewer' });
    m.region(0, 0, 48, 32, 'Zone Industrielle', { sub: 'Sous l’œil du Datacenter Orion', music: 'city' });
    m.region(48, 0, 48, 32, 'Quartiers Hauts', { sub: 'Au-dessus du smog', music: 'sky' });

    m.entry('start', 8, 47, 0);
    m.entry('from_loft', 8, 47, 0).entry('from_clinic', 17, 47, 0).entry('from_shop', 30, 47, 0).entry('from_bar', 39, 47, 0);
    m.entry('from_d1', 85, 47, 0).entry('from_d2', 24, 16, 0).entry('from_d3', 87, 23, 0).entry('from_tower', 71, 16, 0);
    return m;
  });

  // ====================================================================== INTÉRIEURS
  function interior(id, w, h, floor, wall, o) {
    o = o || {};
    const m = new NE.GameMap(id, w, h, { name: NE.MapInfo[id], music: o.music || 'hub', ambient: o.ambient || [136, 120, 190], indoor: true });
    m.fillAll('VOID');
    m.room(0, 0, w, h, floor, wall, 2);
    const ex = Math.floor(w / 2) - 1;
    m.rectO(ex, h - 2, 2, 1, 0); m.rectF(ex, h - 2, 2, 1, 'MAT');
    m.spawn('warp', ex, h - 2, { w: 2, h: 1, auto: true, to: 'meridian', at: 'from_' + id, sound: 'door' });
    m.entry('door', ex, h - 4, 3).entry('start', ex, h - 4, 3);
    return m;
  }
  const neon = (m, x, w, text, col) => m.decal('sign', x, 1, w, 1, { text, color: col, light: { r: 46, c: col, a: 0.55, flick: true } });

  NE.defMap('loft', () => {
    const m = interior('loft', 16, 11, 'METALD', 'WALL_E');
    m.prop('bed', 3, 2, 1, 2, { color: C.mag });
    m.rectO(6, 2, 4, 1, 'SHELF');
    m.rectO(11, 2, 2, 1, 'CONSOLE');
    m.decal('rug', 5, 4, 6, 3, { color: C.violet });
    m.rectO(12, 6, 2, 1, 'TABLE'); m.setO(12, 7, 'STOOL'); m.setO(13, 7, 'STOOL');
    neon(m, 6, 4, '7B  VEX', C.mag);
    m.light(8, 5, 110, C.mag, 0.4);
    m.light(12, 3, 60, C.cyan, 0.5, true);
    m.spawn('hot', 3, 2, { h: 2, text: ['Ton lit. Un matelas à mémoire de forme, volé à un entrepôt Helix. Pas le temps de dormir.'] });
    m.spawn('hot', 6, 2, { w: 4, text: ['Des cassettes de jeux rétro, un casque de réalité brisée et quelques pièces de rechange. Rien d’utile pour l’instant.'] });
    m.spawn('hot', 11, 2, { w: 2, name: 'ECHO', text: ['Ton terminal personnel. 14 messages non lus, tous de clients qui te réclament des livraisons.', 'Aucun ne sait que tu es sur le point de faire tomber le Consortium.'] });
    m.spawn('savepad', 9, 7);
    m.entry('start', 4, 4, 0);
    return m;
  });

  NE.defMap('clinic', () => {
    const m = interior('clinic', 20, 12, 'LAB', 'WALL_F', { ambient: [150, 140, 200] });
    m.prop('bed', 3, 2, 1, 2, { color: C.teal }); m.prop('bed', 5, 2, 1, 2, { color: C.teal });
    m.rectO(8, 2, 5, 1, 'SHELF');
    m.rectO(6, 5, 3, 1, 'COUNTER'); m.rectO(10, 5, 4, 1, 'COUNTER');
    m.rectO(16, 2, 2, 1, 'TANK');
    m.decal('rug', 3, 6, 4, 3, { color: C.teal });
    neon(m, 7, 6, 'CLINIQUE MIRA', C.teal);
    m.light(10, 4, 110, C.teal, 0.4);
    m.light(16, 3, 60, C.cyan, 0.5, true);
    m.spawn('hot', 3, 2, { w: 3, h: 2, text: ['Des lits de soins. Les draps sentent l’antiseptique et le néon.'] });
    m.spawn('hot', 16, 2, { w: 2, name: 'ECHO', text: ['Un scanner de régénération. Doc Mira l’a bricolé à partir de trois machines hors d’âge.'] });
    m.spawn('npc', 9, 4, { sprite: 'mira', dir: 0, script: 'mira', name: 'Doc Mira', marker: () => !NE.Game.flag('met_mira') });
    m.spawn('npc', 15, 7, { sprite: 'civD', dir: 1, script: 'p_clinic' });
    m.spawn('savepad', 4, 7);
    return m;
  });

  NE.defMap('shop', () => {
    const m = interior('shop', 18, 12, 'METAL', 'WALL_B');
    m.rectO(3, 2, 4, 1, 'SHELF'); m.rectO(10, 2, 4, 1, 'SHELF');
    m.rectO(5, 4, 3, 1, 'COUNTER'); m.rectO(9, 4, 4, 1, 'COUNTER');
    m.setO(14, 2, 'VENDING'); m.setO(15, 2, 'VENDING');
    m.rectO(3, 7, 2, 1, 'CRATE2'); m.setO(3, 8, 'CRATE2'); m.setO(14, 8, 'BARREL'); m.setO(15, 8, 'BARREL');
    m.decal('rug', 6, 6, 5, 3, { color: C.yellow });
    neon(m, 5, 7, 'TECH-SHOP BRASK', C.yellow);
    m.light(8, 4, 110, C.yellow, 0.4);
    m.light(14, 3, 50, C.cyan, 0.45, true);
    m.spawn('hot', 3, 2, { w: 4, text: ['Des rangées de pièces détachées : condensateurs, câbles, puces gravées à la main.'] });
    m.spawn('hot', 10, 2, { w: 4, text: ['Des armes de contrebande sous verre. « NE TOUCHEZ PAS » est écrit au marqueur rouge.'] });
    m.spawn('npc', 8, 3, { sprite: 'brask', dir: 0, script: 'brask', name: 'Brask', prompt: 'Acheter' });
    m.spawn('npc', 11, 7, { sprite: 'civA', dir: 2, script: 'p_shop', wander: 14 });
    return m;
  });

  NE.defMap('bar', () => {
    const m = interior('bar', 22, 13, 'METALD', 'WALL_E', { music: 'city', ambient: [118, 102, 176] });
    m.rectO(5, 2, 10, 1, 'SHELF');
    m.rectO(5, 4, 10, 1, 'COUNTER');
    for (const x of [6, 7, 12, 13]) m.setO(x, 5, 'STOOL');
    m.rectO(4, 8, 2, 1, 'TABLE'); m.rectO(15, 8, 2, 1, 'TABLE');
    for (const [x, y] of [[4, 9], [5, 9], [15, 9], [16, 9]]) m.setO(x, y, 'STOOL');
    m.rectO(18, 2, 2, 1, 'CONSOLE');
    m.decal('rug', 8, 7, 6, 3, { color: C.mag });
    neon(m, 7, 8, 'COURT-CIRCUIT', C.mag);
    m.light(10, 4, 120, C.mag, 0.45, true);
    m.light(5, 9, 80, C.cyan, 0.4, true);
    m.light(17, 9, 80, C.violet, 0.4, true);
    m.spawn('hot', 18, 2, { w: 2, script: 'hs_jukebox', prompt: 'Utiliser' });
    m.spawn('hot', 5, 2, { w: 10, text: ['Des bouteilles aux étiquettes phosphorescentes. La moitié n’est pas légale, l’autre moitié non plus.'] });
    m.spawn('npc', 9, 5, { sprite: 'tomo', dir: 0, script: 'tomo', name: 'Vieux Tomo', marker: () => !NE.Game.flag('tomo_done') });
    m.spawn('npc', 6, 10, { sprite: 'civB', dir: 0, script: 'p_bar1' });
    m.spawn('npc', 17, 6, { sprite: 'civC', dir: 1, script: 'p_bar2', wander: 14 });
    m.spawn('npc', 12, 10, { sprite: 'civA', dir: 3, script: 'p_bar3', wander: 12 });
    return m;
  });
})();
