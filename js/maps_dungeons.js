/* NEON ECHO — donjons : égouts, datacenter, toits, Tour Helix (grilles de salles 15×9) */
(function () {
  'use strict';
  const NE = window.NE;
  const C = { cyan: '#00f0ff', mag: '#ff2bd6', lime: '#b6ff3c', yellow: '#ffe94d', violet: '#9d4dff', orange: '#ff8a1f', teal: '#3cffb5', red: '#ff2a4d' };
  const RW = 15, RH = 9, PX = 17, PY = 11;

  const LEGEND = {
    '.': [null], 'P': ['PIT', 0], 'A': ['ACID', 0], 'x': ['SHOCKA', 0], 'y': ['SHOCKB', 0],
    '>': ['CONVR', 0], '<': ['CONVL', 0], '^': ['CONVU', 0], 'v': ['CONVD', 0],
    'S': [null, 'SERVER'], 'T': [null, 'TANK'], 'L': [null, 'PILLAR'], 'C': [null, 'CRATE'], 'B': [null, 'BARREL'], '2': [null, 'CRATE2'],
    'N': [null, 'CONSOLE'], 'K': [null, 'STATUE'], 'p': [null, 'PIPEH'], 'q': [null, 'PIPEV'], 'R': [null, 'ANCHOR'],
    'g': ['GRATE', 0], 'm': ['MOSS', 0], 'f': [null, 'FENCEH'], 'F': [null, 'FENCEV'],
  };

  // grille de salles : intérieur 15×9, murs de 2, pas de 17×11 ; couloirs de 2 cases entre les salles
  function build(id, cols, rows, o) {
    const w = cols * PX + 2, h = rows * PY + 2;
    const m = new NE.GameMap(id, w, h, { name: NE.MapInfo[id], music: o.music, ambient: o.ambient, weather: o.weather || null, indoor: !o.weather, dungeon: { key: id, cols, rows, boss: o.boss } });
    m.fillAll('VOID');
    m.rectO(0, 0, w, h, o.wall);
    const legend = Object.assign({ '#': [null, o.wall] }, LEGEND);
    const org = (i, j) => ({ x: 2 + PX * i, y: 2 + PY * j });
    const D = {
      m,
      r(i, j) {
        const { x, y } = org(i, j);
        return {
          x, y,
          spawn: (type, lx, ly, p) => m.spawn(type, x + lx, y + ly, p),
          mob: (list, p) => list.forEach((e) => m.spawn('enemy', x + e[1], y + e[2], Object.assign({ kind: e[0] }, p || {}, e[3] || {}))),
          chest: (lx, ly, cid, item, p) => m.spawn('chest', x + lx, y + ly, Object.assign({ id: cid, item }, p || {})),
          pick: (pid, kind, lx, ly, val) => m.spawn('pickup', x + lx, y + ly, { id: pid, kind, val }),
          pad: (lx, ly) => m.spawn('savepad', x + lx, y + ly),
          light: (lx, ly, rad, col, a, f) => m.light(x + lx, y + ly, rad, col, a, f),
          lock: (p) => m.spawn('roomlock', x, y, Object.assign({ w: RW, h: RH }, p)),
        };
      },
      room(i, j, art, extra) {
        const { x, y } = org(i, j);
        if (art.length !== RH || art.some((s) => s.length !== RW)) throw new Error(id + ' salle ' + i + ',' + j + ' : dessin invalide');
        m.rectO(x, y, RW, RH, 0);
        m.mixF(x, y, RW, RH, o.mix, o.weights, 3 + i * 17 + j * 29);
        m.ascii(x, y, art, extra ? Object.assign({}, legend, extra) : legend);
        m.light(x + 7, y + 4, 130, o.light, 0.3);
        return D.r(i, j);
      },
      // couloir entre (i,j) et (i+1,j) [dir 'e'] ou (i,j+1) [dir 's']
      door(i, j, dir, kind, group) {
        const { x, y } = org(i, j);
        const dx = dir === 'e' ? x + 15 : x + 7, dy = dir === 'e' ? y + 4 : y + 9;
        m.rectO(dx, dy, 2, 2, 0);
        m.rectF(dx, dy, 2, 2, o.mix[0]);
        if (kind === 'lock') m.rectO(dx, dy, 2, 2, 'LOCK');
        else if (kind === 'boss') { m.barrier(dx, dy, 2, 2, group || 'bossdoor', false); m.rectO(dx, dy, 2, 2, 'BOSSLOCK'); }
        else if (kind === 'barrier') m.barrier(dx, dy, 2, 2, group, true);
        else if (kind === 'gate') m.barrier(dx, dy, 2, 2, group, false);
        else if (kind === 'crack') m.rectO(dx, dy, 2, 2, 'CRACK');
        return D;
      },
      exit(i, j, floor, to, at) {
        const { x, y } = org(i, j);
        m.rectF(x + 7, y + 8, 2, 1, floor);
        m.spawn('warp', x + 7, y + 8, { w: 2, h: 1, auto: true, to, at, sound: 'door' });
        m.entry('enter', x + 7, y + 6, 3).entry('start', x + 7, y + 6, 3);
        return D;
      },
      // portalCol null : pas de portail de sortie ; group : porte refermée pendant le combat
      boss(i, j, bid, sub, portalCol, to, at, group) {
        const { x, y } = org(i, j);
        m.setBoss(bid, x + 7, y + 4, x, y, RW, RH);
        m.bosses[bid].sub = sub;
        m.spawn('roomlock', x, y, { w: RW, h: RH, boss: bid, room: 'boss_' + bid, group: group || 'bossdoor' });
        if (portalCol) m.spawn('portal', x + 7, y + 6, { portal: portalCol, to, at, showIf: 'boss:' + bid, sound: 'door' });
        return D;
      },
    };
    return D;
  }

  const PLAIN = ['...............', '...............', '...............', '...............', '...............', '...............', '...............', '...............', '...............'];
  const PILLARS = ['...............', '.L...........L.', '...............', '...............', '...............', '...............', '...............', '.L...........L.', '...............'];

  // ====================================================================== D1 — ÉGOUTS DU CANAL
  NE.defMap('d1', () => {
    const D = build('d1', 3, 3, { wall: 'WALL_C', mix: ['CONC', 'GRATE', 'MOSS'], weights: [6, 2, 2], music: 'sewer', ambient: [58, 92, 98], light: C.lime, boss: [2, 0] });
    const m = D.m;
    D.door(0, 2, 'e', 'gate', 'enter1').door(1, 1, 's', 'lock').door(0, 1, 'e', 'open').door(0, 0, 's', 'gate', 'dis')
      .door(1, 1, 'e', 'barrier', 'relay1').door(2, 0, 's', 'boss', 'bossdoor').door(1, 0, 's', 'crack');
    let r;

    // (0,2) entrée
    r = D.room(0, 2, ['ppp.........ppp', '.B.............', '...............', '...............', '...............', '...............', '...............', '.............B.', 'C.............C']);
    D.exit(0, 2, 'LADDER', 'meridian', 'from_d1');
    r.mob([['rat', 4, 3], ['rat', 10, 5]]);
    r.pad(11, 6);
    r.light(7, 7, 70, C.cyan, 0.5);

    // (1,2) salle de combat : la clé apparaît quand tout est détruit
    r = D.room(1, 2, ['...............', '..L.........L..', '...............', '...............', '...............', '...............', '...............', '..L.........L..', '...............']);
    r.mob([['rat', 3, 3], ['rat', 11, 3], ['rat', 7, 6], ['slime', 4, 5], ['slime', 10, 5]], { room: 'fight' });
    r.lock({ room: 'fight', group: 'enter1', reward: { key: 'd1' } });

    // (1,1) carrefour
    r = D.room(1, 1, PILLARS);
    r.mob([['rat', 3, 3], ['rat', 11, 5], ['slime', 5, 6], ['bat', 10, 2]]);
    r.pad(2, 6);
    r.spawn('hot', 7, 0, { w: 2, name: 'ECHO', text: ['Ce mur est fissuré : une bombe EMP devrait le faire sauter. Brask en vend dans les Bas-Fonds.'] });

    // (0,1) bassin d'acide : relais sur un îlot, hors de portée de la lame
    r = D.room(0, 1, ['...............', '...............', '..AAAAAAAAAAA..', '..AAAAiiiAAAA..', '..AAAAiiiAAAA..', '..AAAAiiiAAAA..', '..AAAAAAAAAAA..', '...............', '...............'], { i: ['CONC', 0] });
    r.spawn('relay', 7, 4, { group: 'relay1', id: 'r1' });
    r.mob([['bat', 4, 4], ['bat', 10, 4]]);
    r.light(7, 4, 90, C.lime, 0.5, true);
    r.spawn('trigger', 11, 3, { w: 3, h: 3, script: 'tr_relay' });

    // (0,0) disrupteur : le coffre apparaît après le combat
    r = D.room(0, 0, PILLARS);
    r.mob([['bat', 3, 2], ['bat', 11, 2], ['bat', 7, 6], ['rat', 4, 5]], { room: 'dis' });
    r.lock({ room: 'dis', group: 'dis', reward: { chest: 'disruptor' } });
    r.chest(7, 3, 'disruptor', 'disruptor', { big: true, hidden: true });

    // (1,0) cache aux bombes
    r = D.room(1, 0, ['BBB.........BBB', 'B.............B', '...............', '...............', '...............', '...............', '...............', 'B.............B', 'BBB.........BBB']);
    r.chest(7, 3, 'tr1', 'frag');
    r.pick('t1', 'heart', 4, 4); r.pick('t2', 'credit', 10, 4, 20);

    // (2,1) salle de la clé du maître
    r = D.room(2, 1, PILLARS);
    r.chest(7, 3, 'bk', 'bkey:d1');
    r.mob([['turret', 3, 2], ['turret', 11, 2], ['slime', 5, 6], ['slime', 9, 6]]);

    // (2,0) CRAWLER-09
    r = D.room(2, 0, ['...............', '..m.........m..', '...............', '...............', '...............', '...............', '...............', '..m.........m..', '...............']);
    D.boss(2, 0, 'crawler', 'Maintenance des égouts', C.lime, 'meridian', 'from_d1');
    return m;
  });

  // ====================================================================== D2 — DATACENTER ORION
  NE.defMap('d2', () => {
    const D = build('d2', 3, 3, { wall: 'WALL_D', mix: ['METALD', 'METAL', 'GRATE'], weights: [5, 3, 1], music: 'data', ambient: [58, 82, 128], light: C.cyan, boss: [2, 0] });
    const m = D.m;
    D.door(0, 2, 'e', 'open').door(1, 1, 's', 'lock').door(0, 1, 'e', 'open').door(0, 0, 's', 'barrier', 'termA')
      .door(1, 0, 's', 'barrier', 'emp1').door(1, 1, 'e', 'open').door(2, 0, 's', 'boss', 'bossdoor');
    let r;

    // (0,2) entrée
    r = D.room(0, 2, ['SSS.........SSS', '...............', '...............', '...............', '...............', '...............', '...............', '...............', 'S.............S']);
    D.exit(0, 2, 'ELEV', 'meridian', 'from_d2');
    r.mob([['drone', 5, 3], ['drone', 10, 5]]);
    r.pad(11, 6);
    r.spawn('hot', 2, 0, { name: 'ECHO', text: ['Orion — Datacenter du Consortium. Il gère les portes biométriques des Quartiers Hauts.', 'Pour atteindre son noyau, il faudra traverser ses défenses, une à une.'], prompt: 'Lire' });

    // (1,2) couloir à décharges : deux bandes qui s'activent à tour de rôle
    r = D.room(1, 2, ['.........xx.yy.', '...L..L..xx.yy.', '.........xx.yy.', '.........xx.yy.', '.........xx.yy.', '.........xx.yy.', '.........xx.yy.', '...L..L..xx.yy.', '.........xx.yy.']);
    r.chest(14, 2, 'key', 'key:d2');
    r.mob([['drone', 3, 2], ['drone', 5, 6], ['turret', 2, 7]]);
    r.light(10, 4, 80, C.yellow, 0.45, true);

    // (1,1) carrefour : relais EMP au nord-est
    r = D.room(1, 1, ['...............', '...S.......S...', '...............', '...............', '...............', '...............', '...............', '...S.......S...', '...............']);
    r.spawn('relay', 11, 2, { emp: true, group: 'emp1', id: 'e1' });
    r.mob([['guard', 4, 3, { dir: 2 }], ['guard', 10, 6, { dir: 1 }], ['glitch', 7, 2]]);
    r.spawn('trigger', 7, 3, { w: 3, h: 2, script: 'tr_emp' });
    r.pad(2, 6);

    // (0,1) tapis roulants + terminal de piratage
    r = D.room(0, 1, ['...N...........', '...............', '..>>>>>>>>>>>..', '...............', '...............', '...............', '...............', '..<<<<<<<<<<<..', '...............']);
    r.spawn('hot', 3, 0, { script: 'hs_term_a', prompt: 'Pirater' });
    r.mob([['guard', 5, 4, { dir: 2 }], ['guard', 10, 5, { dir: 1 }], ['drone', 7, 1], ['turret', 13, 1]]);
    r.light(3, 1, 50, C.cyan, 0.6, true);

    // (0,0) module d'élan
    r = D.room(0, 0, ['SSSS.......SSSS', '...............', '...............', '...............', '...............', '...............', '...............', '...............', '...............']);
    r.chest(7, 3, 'dash', 'dash', { big: true });
    r.pick('p1', 'heart', 2, 6); r.pick('p2', 'energy', 12, 6, 4);

    // (1,0) cache EMP
    r = D.room(1, 0, ['SSS.........SSS', '...............', '...............', '...............', '...............', '...............', '...............', '...............', 'SSS.........SSS']);
    r.chest(7, 3, 'tr2', 'frag');
    r.mob([['glitch', 4, 5], ['glitch', 10, 5]]);

    // (2,1) fosse de 2 cases : il faut l'élan
    r = D.room(2, 1, ['.....PP........', '.....PP........', '.....PP........', '.....PP........', '.....PP........', '.....PP........', '.....PP........', '.....PP........', '.....PP........']);
    r.chest(11, 4, 'bk', 'bkey:d2');
    r.mob([['turret', 13, 1], ['turret', 13, 7], ['drone', 10, 4]]);
    r.spawn('hot', 3, 3, { name: 'ECHO', text: ['Un vide de deux cases. Ton module d’élan peut le franchir : élance-toi depuis la dernière dalle du bord.'], prompt: 'Examiner' });

    // (2,0) ORACLE-ŒIL
    D.room(2, 0, ['...............', '...............', '...............', '...............', '...............', '...............', '...............', '...............', '...............']);
    D.boss(2, 0, 'oracle', 'Gardien du Datacenter', C.cyan, 'meridian', 'from_d2');
    return m;
  });

  // ====================================================================== D3 — SKYLINE
  NE.defMap('d3', () => {
    const D = build('d3', 3, 3, { wall: 'WALL_A', mix: ['CONC', 'METAL'], weights: [3, 2], music: 'sky', ambient: [84, 76, 150], light: C.violet, weather: 'rain', boss: [2, 0] });
    const m = D.m;
    D.door(0, 2, 'e', 'gate', 'enter3').door(1, 1, 's', 'lock').door(0, 1, 'e', 'open').door(1, 1, 'e', 'open')
      .door(1, 0, 's', 'barrier', 'term3').door(2, 0, 's', 'boss', 'bossdoor');
    let r;

    // (0,2) entrée
    r = D.room(0, 2, ['T.T.........T.T', '...............', '...............', '...............', '...............', '...............', '...............', '...............', '...............']);
    D.exit(0, 2, 'ELEV', 'meridian', 'from_d3');
    r.mob([['drone', 6, 3]]);
    r.pad(11, 6);

    // (1,2) salle de combat
    r = D.room(1, 2, ['...............', '..L.........L..', '...............', '...............', '...............', '...............', '...............', '..L.........L..', '...............']);
    r.mob([['guard', 4, 3, { dir: 0 }], ['guard', 10, 5, { dir: 0 }], ['drone', 7, 2], ['drone', 7, 6], ['glitch', 11, 3]], { room: 'fight' });
    r.lock({ room: 'fight', group: 'enter3', reward: { key: 'd3' } });

    // (1,1) carrefour + terminal
    r = D.room(1, 1, ['...........N...', '...............', '...............', '...............', '...............', '...............', '...............', '...............', '...............']);
    r.spawn('hot', 11, 0, { script: 'hs_term_d3', prompt: 'Pirater' });
    r.mob([['guard', 4, 3, { dir: 2 }], ['guard', 10, 6, { dir: 1 }], ['drone', 7, 2], ['turret', 2, 7]]);
    r.pad(2, 6);
    r.light(11, 1, 50, C.cyan, 0.6, true);

    // (0,1) fosse de 2 cases à l'ouest : l'élan donne accès au grappin
    r = D.room(0, 1, ['.......PP......', '.......PP......', '.......PP......', '.......PP......', '.......PP......', '.......PP......', '.......PP......', '.......PP......', '.......PP......']);
    r.chest(3, 4, 'hook', 'hook', { big: true });
    r.mob([['turret', 13, 1], ['turret', 13, 7]]);
    r.spawn('hot', 12, 4, { name: 'ECHO', text: ['Un coffre de l’autre côté. Le vide fait deux cases : élance-toi depuis la dernière dalle du bord.'], prompt: 'Examiner' });

    // (2,1) fosse de 3 cases : ancres pour le grappin
    r = D.room(2, 1, ['...PPP.........', '...PPP.........', '...PPP.........', '...PPP.........', '.R.PPP.R.......', '...PPP.........', '...PPP.........', '...PPP.........', '...PPP.........']);
    r.chest(11, 4, 'bk', 'bkey:d3');
    r.mob([['turret', 13, 1], ['turret', 13, 7], ['glitch', 10, 6]]);
    r.spawn('hot', 1, 6, { name: 'ECHO', text: ['Trois cases de vide, mais une ancre magnétique de l’autre côté. Équipe le grappin et tire vers elle, face au vide.'], prompt: 'Examiner' });

    // (1,0) cache
    r = D.room(1, 0, ['T.T.........T.T', '...............', '...............', '...............', '...............', '...............', '...............', '...............', '...............']);
    r.chest(7, 3, 'tr3', 'frag');
    r.pick('t1', 'heart', 3, 5); r.pick('t2', 'credit', 11, 5, 30);

    // (2,0) KESTREL-X
    D.room(2, 0, PLAIN);
    D.boss(2, 0, 'kestrel', 'Chasseur des toits', C.violet, 'meridian', 'from_d3');
    return m;
  });

  // ====================================================================== TOUR HELIX
  NE.defMap('tower', () => {
    const D = build('tower', 2, 3, { wall: 'WALL_E', mix: ['LAB', 'METALD'], weights: [3, 2], music: 'final', ambient: [96, 62, 132], light: C.mag, boss: [1, 0] });
    const m = D.m;
    D.door(0, 1, 's', 'gate', 'g1').door(0, 0, 's', 'gate', 'g1').door(0, 0, 'e', 'gate', 'bossdoor').door(1, 0, 's', 'barrier', 'zerodoor');
    let r;

    // (0,2) hall d'entrée
    r = D.room(0, 2, ['K.............K', '...............', '...............', '...............', '...............', '...............', '...............', '...............', 'K.............K']);
    D.exit(0, 2, 'ELEV', 'meridian', 'from_tower');
    r.pad(3, 6);
    r.spawn('hot', 7, 1, { w: 2, name: 'ECHO', text: ['La Tour Helix. Ici commence le noyau du Consortium : ZÉRO, l’IA qui dirige tout, et son créateur.', 'Plus rien ne nous sépare d’eux, Vex. Sauvegarde, et avançons.'], prompt: 'Lire' });
    r.light(7, 4, 110, C.mag, 0.5, true);

    // (0,1) épreuve des gardes
    r = D.room(0, 1, ['...............', '..L.........L..', '...............', '...............', '...............', '...............', '...............', '..L.........L..', '...............']);
    r.mob([['guard', 3, 3, { dir: 0 }], ['guard', 11, 3, { dir: 0 }], ['guard', 7, 5, { dir: 3 }], ['drone', 5, 2], ['drone', 9, 2], ['glitch', 4, 6], ['glitch', 10, 6], ['heavy', 7, 3]], { room: 'g1' });
    r.lock({ room: 'g1', group: 'g1' });

    // (0,0) abîme au grappin : ancres de chaque côté
    r = D.room(0, 0, ['.........PPP...', '.........PPP...', '.........PPP...', '.........PPP...', '.......R.PPP.R.', '.........PPP...', '.........PPP...', '.........PPP...', '.........PPP...']);
    r.mob([['turret', 3, 1], ['turret', 3, 7], ['turret', 13, 1], ['turret', 13, 7], ['mine', 6, 4]]);
    r.pad(2, 4);

    // (1,0) HELIX
    D.room(1, 0, PLAIN);
    D.boss(1, 0, 'helix', 'Directeur du Consortium', null, null, null, 'bossdoor');
    m.spawn('savepad', 2 + PX + 7, 2 + 7, { showIf: 'boss:helix' });

    // (1,1) ZÉRO
    D.room(1, 1, PLAIN);
    D.boss(1, 1, 'zero', 'Intelligence centrale', null, null, null, 'zerodoor');
    return m;
  });
})();
