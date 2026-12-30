/* NEON ECHO — scénario : dialogues, PNJ, déclencheurs, victoires de boss et fin du jeu */
(function () {
  'use strict';
  const NE = window.NE, P = NE.Gfx.P, U = NE.U;
  const G = () => NE.Game, UI = () => NE.UI, AU = () => NE.Audio;
  const f = (k) => G().flag(k);
  const pl = () => G().state.player;
  // chaque argument est une page de dialogue (trois lignes au plus)
  const say = (who, ...pages) => G().say(who, pages);
  const echo = (...pages) => say('ECHO', ...pages);
  const key = (a) => UI().keyName(a);
  const qkeys = () => [1, 2, 3].filter((n) => f('qk' + n)).length;

  function heal() {
    const s = pl();
    if (s.hp >= s.maxHp && s.en >= s.maxEn) return false;
    s.hp = s.maxHp; s.en = s.maxEn;
    AU().sfx('heal'); G().flash('#3cffb5', 0.22); G().toast('Santé et énergie restaurées', P.lime);
    return true;
  }

  // ====================================================================== mini-jeu : la Synchro
  const SYN_GOAL = 4, SYN_MISS = 3;
  function synchro() {
    return new Promise((resolve) => {
      const In = NE.Input;
      const zone = (q) => { q.zw = Math.max(0.12, 0.24 - 0.03 * q.hits); q.zx = U.rnd(0.08 + q.zw / 2, 0.92 - q.zw / 2); };
      const reset = (q) => { q.hits = 0; q.miss = 0; q.pos = 0; q.dir = 1; q.state = 'run'; q.st = 0; q.shake = 0; q.flash = 0; q.good = true; zone(q); };
      const m = { type: 'synchro', resolve };
      reset(m);
      m.update = (q) => {
        q.st++; if (q.shake > 0) q.shake--; if (q.flash > 0) q.flash--;
        if (q.state === 'run') {
          q.pos += q.dir * (0.011 + 0.0016 * q.hits);
          if (q.pos >= 1) { q.pos = 1; q.dir = -1; } else if (q.pos <= 0) { q.pos = 0; q.dir = 1; }
          if (q.age > 14 && In.cancel()) { AU().sfx('cancel'); UI().pop(q); q.resolve(false); return; }
          if (q.age > 14 && (In.confirm() || UI().tap())) {
            q.flash = 16;
            if (Math.abs(q.pos - q.zx) <= q.zw / 2) {
              q.hits++; q.good = true; AU().sfx('hackkey');
              if (q.hits >= SYN_GOAL) { q.state = 'win'; q.st = 0; AU().sfx('hackok'); } else zone(q);
            } else {
              q.miss++; q.good = false; q.shake = 12; AU().sfx('hackfail');
              if (q.miss >= SYN_MISS) { q.state = 'lose'; q.st = 0; }
            }
          }
        } else if (q.state === 'win') {
          if (q.st > 80) { UI().pop(q); q.resolve(true); }
        } else if (q.st > 30) {
          if (In.confirm() || UI().tap()) { AU().sfx('select'); reset(q); }
          else if (In.cancel()) { AU().sfx('cancel'); UI().pop(q); q.resolve(false); }
        }
      };
      m.draw = (q) => {
        const ui = UI(), g = ui.g, t = ui.t, w = 560, h = 236, x = (ui.UW - w) / 2, y = 98;
        ui.dim(0.6);
        g.translate(q.shake ? (Math.random() - 0.5) * 6 : 0, 0);
        const col = q.state === 'win' ? P.lime : q.state === 'lose' ? P.red : P.yellow;
        ui.panel(x, y, w, h, { col, fill: 'rgba(3,6,14,.95)' });
        ui.txt('SYNCHRO — TEST DE RÉFLEXES', x + 24, y + 16, { size: 18, bold: true, col, ls: 2, glow: 6 });
        const bx = x + 40, bw = w - 80, by = y + 80, bh = 36;
        g.fillStyle = 'rgba(20,16,50,.9)'; g.fillRect(bx, by, bw, bh);
        g.fillStyle = 'rgba(255,255,255,.07)';
        for (let i = 1; i < 20; i++) g.fillRect(bx + (bw / 20) * i, by + bh - 6, 1, 6);
        g.strokeStyle = '#3a3370'; g.lineWidth = 2; g.strokeRect(bx, by, bw, bh);
        if (q.state === 'run') {
          const zx = bx + (q.zx - q.zw / 2) * bw, zw = q.zw * bw;
          g.fillStyle = 'rgba(182,255,0,.26)'; g.fillRect(zx, by, zw, bh);
          g.strokeStyle = P.lime; g.lineWidth = 2; g.strokeRect(zx + 1, by + 1, zw - 2, bh - 2);
        }
        const cx = bx + q.pos * bw;
        g.save(); g.shadowColor = q.flash ? (q.good ? P.lime : P.red) : '#ffffff'; g.shadowBlur = 10;
        g.fillStyle = q.flash ? (q.good ? P.lime : P.red) : '#ffffff'; g.fillRect(cx - 2, by - 9, 4, bh + 18);
        g.restore();
        ui.txt('TOUCHES', bx, y + 146, { size: 12, col: P.ash, ls: 3 });
        for (let i = 0; i < SYN_GOAL; i++) {
          const px = bx + 92 + i * 30, on = i < q.hits;
          g.fillStyle = on ? P.lime : 'rgba(20,16,50,.9)'; g.fillRect(px, y + 143, 22, 16);
          g.strokeStyle = on ? P.lime : '#5a5290'; g.lineWidth = 1.5; g.strokeRect(px + 0.5, y + 143.5, 21, 15);
        }
        ui.txt('ERREURS', bx + bw - 180, y + 146, { size: 12, col: P.ash, ls: 3 });
        for (let i = 0; i < SYN_MISS; i++) {
          const px = bx + bw - 90 + i * 30, on = i < q.miss;
          g.fillStyle = on ? P.red : 'rgba(20,16,50,.9)'; g.fillRect(px, y + 143, 22, 16);
          g.strokeStyle = on ? P.red : '#5a5290'; g.lineWidth = 1.5; g.strokeRect(px + 0.5, y + 143.5, 21, 15);
        }
        let msg, mc = P.ash, big = false;
        if (q.state === 'win') { msg = 'SYNCHRO PARFAITE'; mc = P.lime; big = true; }
        else if (q.state === 'lose') { msg = 'DÉSYNCHRONISÉ   ' + key('interact') + ' : REJOUER   ' + key('item') + ' : ABANDONNER'; mc = P.red; }
        else msg = 'Appuyez sur ' + key('interact') + ' quand le curseur est dans la zone verte.   ' + key('item') + ' : abandonner';
        ui.txt(msg, x + w / 2, y + 196, { size: big ? 22 : 13, bold: q.state !== 'run', col: mc, align: 'center', glow: big ? 10 : 0, alpha: q.state === 'lose' && Math.floor(t / 10) % 2 ? 0.6 : 1 });
      };
      UI().push(m);
    });
  }

  // ====================================================================== jukebox du Court-Circuit
  const TRACKS = [
    ['hub', 'Bas-Fonds', () => true],
    ['city', 'Zone industrielle', () => true],
    ['sewer', 'Canaux toxiques', () => true],
    ['data', 'Datacenter Orion', () => true],
    ['sky', 'Quartiers hauts', () => true],
    ['title', 'NEON ECHO — thème', () => true],
    ['boss', 'Gardiens', () => f('boss:crawler')],
    ['final', 'Protocole Zéro', () => f('boss:helix')],
    ['ending', 'Générique de fin', () => f('won')],
  ];
  async function jukebox() {
    const per = 6;
    let page = 0;
    for (;;) {
      const list = TRACKS.filter((t) => t[2]()), pages = Math.ceil(list.length / per);
      page = Math.min(page, pages - 1);
      const cur = list.find((t) => t[0] === AU().currentTrack());
      const slice = list.slice(page * per, page * per + per), opts = slice.map((t) => t[1]);
      if (pages > 1) opts.push('Page suivante ▸');
      opts.push('Couper la musique', 'Quitter');
      const i = await G().choose('Jukebox du Court-Circuit. En cours : ' + (cur ? cur[1] : 'silence') + '.', opts, { speaker: 'JUKEBOX', cancel: opts.length - 1 });
      if (i < slice.length) AU().music(slice[i][0]);
      else if (opts[i] === 'Page suivante ▸') page = (page + 1) % pages;
      else if (opts[i] === 'Couper la musique') AU().stopMusic(0.4);
      else return;
    }
  }

  // ====================================================================== piratage de terminal (donjons)
  async function terminal(level, group) {
    const g = G();
    if (f('grp:' + g.map.id + ':' + group)) { await echo('Ce terminal est déjà piraté. Le sas est ouvert.'); return; }
    if (pl().items.hack && !f('term_intro')) {
      g.setFlag('term_intro');
      await echo('Un terminal du Consortium. Je peux forcer le pare-feu, mais c’est toi qui tapes : recopie la séquence de flèches avant que la trace ne se remplisse.');
    }
    if (await g.hack(level)) {
      g.openGroup(group);
      g.toast('Accès accordé', P.lime);
      await echo('Le sas vient de s’ouvrir. Joli travail, Vex.');
    }
  }

  // ====================================================================== conseils selon l’avancement
  function advice() {
    if (f('won')) return ['Tu l’as fait. Je n’arrive toujours pas à y croire. La clinique est ouverte quand tu veux, Vex.'];
    if (f('boss:helix')) return ['ZÉRO ne se laisse toucher que lorsqu’il se repose, les yeux fermés. Reste mobile, esquive ses faisceaux et frappe à ce moment-là.'];
    if (qkeys() >= 3) return ['Helix pare presque tout à la lame. Renvoie-lui ses sphères d’un coup bien placé, ou frappe-le quand il est à bout de souffle.'];
    if (f('boss:oracle')) return ['Les Quartiers Hauts ne se traversent pas à pied : les propulseurs et le grappin seront tes meilleurs amis. KESTREL-X attaque par les airs : sois patient, et ne le frappe que lorsqu’il est épuisé.'];
    if (f('hackmod')) return ['ORACLE-ŒIL ne baisse sa garde qu’après une grosse attaque : épuisé, il est vulnérable. Frappe à ce moment-là, pas avant. Entre-temps, esquive, ou tire avec le Disrupteur.'];
    if (f('boss:crawler')) return ['Va voir Glitch, dans la ruelle au nord de la rue. C’est un pirate un peu excentrique, mais c’est le meilleur. Il m’a promis quelque chose pour toi.'];
    return ['Dans les égouts, fouille chaque salle : les machines gardent toujours quelque chose. Et méfie-toi de l’acide : elle ronge tout.', 'CRAWLER-09 bondit, puis reste planté dans le sol un instant. C’est là que ta lame lui fait mal.'];
  }
  function tomoTip() {
    if (f('won')) return ['Alors c’est vrai ? ZÉRO est tombé ? Une tournée de jus de mousse pour le héros !'];
    if (f('boss:helix')) return ['ZÉRO ? Je n’ai jamais osé monter. Mais une machine qui se repose est une machine qu’on peut toucher. Ouvre l’œil.'];
    if (qkeys() >= 3) return ['Helix pare à l’épée comme personne. Renvoie ses sphères avec ta lame : ça, il n’aime pas du tout.'];
    if (f('boss:oracle')) return ['KESTREL-X plane et pique. Quand il se pose, épuisé, c’est la seule fois où la lame le touche. Le reste du temps : tirs et bombes.'];
    if (f('boss:crawler')) return ['ORACLE-ŒIL ne tire que des motifs. Apprends-les, esquive, et profite de sa fatigue après sa grosse attaque.'];
    return ['CRAWLER-09 ? Un vieux dératiseur géant. Il saute sur toi, puis reste planté dans le sol un instant : c’est le moment de le frapper.', 'Et garde un œil sur ton énergie : le Disrupteur ne tire pas à l’infini.'];
  }

  // ====================================================================== scripts
  const S = {};

  S.intro = async function () {
    UI().banner('Loft 7B', 'Meridian-7 — 3 h 47 du matin');
    await G().wait(90);
    await echo('… Vex ? Vex ! Debout. Tes constantes sont stables, mais ton rythme cardiaque, lui, donne un concert.');
    await say('VEX', 'Coupe le son, ECHO… Il est quelle heure ?');
    await echo('3 h 47. Et ce n’est pas la bonne question : à 3 h 12, l’Alerte Zéro a été diffusée sur tous les réseaux de Meridian-7.',
      'Le Consortium Helix a lancé le Protocole Zéro. Chaque implant neural de la ville est aspiré, un par un, pour nourrir ZÉRO, son intelligence centrale.');
    await say('VEX', 'Aspiré ? Mais mon implant, c’est toi.');
    await echo('Exactement. Je ne suis qu’un fragment de ZÉRO, caché dans ta tête il y a trois ans. S’il me retrouve, il m’absorbe… et toi avec.',
      'Il n’y a qu’un moyen d’arrêter le protocole : atteindre le noyau de ZÉRO, tout en haut de la Tour Helix.');
    await echo('La Tour est scellée par trois clés quantiques. Chacune est gardée par une machine : une dans les Canaux Toxiques, une dans le Datacenter Orion, une dans les Quartiers Hauts.');
    await say('VEX', 'Trois gardiens, une tour, un dieu numérique… et moi, avec une lame et un loyer en retard.');
    await echo('Et tu m’as, moi. Je te promets des blagues médiocres à chaque étape.',
      'Commençons par Doc Mira, à la clinique, juste à l’est du loft : elle a écrit la moitié du code de ZÉRO. Elle saura par où l’attaquer.');
    await echo('Rappel : ' + key('sword') + ' pour frapper, ' + key('interact') + ' pour parler ou examiner. Tout le reste est expliqué dans le menu pause (' + key('pause') + ').');
  };

  S.objective = function () {
    if (!G().state) return '';
    if (f('won')) return 'ZÉRO est tombé. Meridian-7 respire. Il reste des fragments de cellule, des coffres cachés et des secrets à dénicher dans toute la ville.';
    if (f('boss:helix')) return 'Tour Helix : franchir la porte du fond et affronter ZÉRO, l’intelligence centrale. Sauvegardez au terminal avant d’entrer.';
    if (qkeys() >= 3) return 'Les trois clés quantiques sont réunies. Entrer dans la Tour Helix (Quartiers Hauts, au nord-est) et affronter le Directeur.';
    if (f('boss:oracle')) return 'Quartiers Hauts (nord-est) : gagner SKYLINE, à l’est, et vaincre KESTREL-X. Le grappin et les propulseurs seront utiles.';
    if (f('hackmod')) return 'Zone Industrielle (nord-ouest) : entrer dans le Datacenter Orion par la ruelle de Glitch et vaincre ORACLE-ŒIL. Il commande la barrière des Quartiers Hauts.';
    if (f('boss:crawler')) return 'Retourner voir Glitch, dans la ruelle au nord des Bas-Fonds : le barrage rouge est tombé et il a quelque chose pour vous.';
    if (f('met_mira')) return 'Canaux Toxiques (est des Bas-Fonds) : entrer dans le bâtiment ÉGOUTS et vaincre CRAWLER-09. Brask vend des bombes EMP, au sud de la rue.';
    return 'Rejoindre Doc Mira à la clinique des Bas-Fonds, juste à l’est du loft.';
  };

  // ---------------------------------------------------------------- PNJ principaux
  S.mira = async function () {
    const g = G();
    if (!f('met_mira')) {
      await say('DOC MIRA', 'Vex ! Enfin. L’Alerte Zéro a tout balayé et je me demandais si ton implant avait déjà été aspiré.');
      await echo('Bonsoir, Doc. Toujours en un seul morceau, merci de vous en inquiéter.');
      await say('DOC MIRA',
        'Écoute-moi bien. Avant de fuir le Consortium, j’ai écrit la moitié du code de ZÉRO. Quand j’ai compris à quoi il servirait, j’en ai volé un fragment.',
        'Je l’ai caché dans la tête du seul coureur en qui j’avais confiance. Voilà pourquoi ECHO existe, et pourquoi ZÉRO te cherche.',
        'Les trois gardiens qui scellent la Tour ont chacun une faille. Je ne peux pas t’accompagner, mais je peux te soigner autant de fois qu’il faudra.');
      g.setFlag('met_mira');
      await g.give('cr:50');
      await say('DOC MIRA',
        'Ces 50 crédits sont pour Brask, dans la rue, à l’est : prends des bombes EMP (40 ¢). Les murs fissurés des égouts ne s’ouvriront pas à coups de politesse.',
        'Ta première cible : CRAWLER-09, dans le bâtiment ÉGOUTS, tout à l’est des Bas-Fonds, au-delà des Canaux Toxiques. Il garde la première clé quantique.',
        'Reviens me voir dès que tu es blessé. Et ne meurs pas : j’ai déjà assez de travail.');
      return;
    }
    const i = await g.choose('Doc Mira range ses outils et lève les yeux.', ['Me faire soigner', 'Un conseil', 'Rien, merci'], { speaker: 'DOC MIRA' });
    if (i === 0) {
      if (heal()) await say('DOC MIRA', 'Tiens-toi tranquille… Voilà. Neuf et rutilant. Enfin, presque.');
      else await say('DOC MIRA', 'Tu es en pleine forme. Pour un coureur, c’est presque suspect.');
    } else if (i === 1) await say('DOC MIRA', ...advice());
  };

  S.glitch = async function () {
    const g = G(), first = !f('met_glitch');
    g.setFlag('met_glitch');
    if (!f('boss:crawler')) {
      if (first) {
        await say('GLITCH', 'Pssst. Toi, le coureur. Glitch, pirate de réseaux, ami de personne.',
          'Ce barrage rouge, derrière moi ? Il est alimenté par le collecteur des égouts. Tant que CRAWLER-09 respire, rien ne passera.');
        await say('GLITCH', 'Quand tu l’auras mis en pièces, reviens me voir : j’aurai quelque chose pour toi.');
      } else await say('GLITCH', 'Toujours là, le barrage. CRAWLER-09, dans les égouts, à l’est. Ne me fais pas attendre.');
      return;
    }
    if (!f('hackmod')) {
      if (first) await say('GLITCH', 'Pssst. Toi. Glitch, pirate de réseaux, ami de personne.');
      await say('GLITCH', 'Ha ! Mon barrage vient de s’éteindre. C’est toi qui as éteint CRAWLER-09 ? Parole de pirate, ça mérite un cadeau.');
      await g.give('hack');
      await say('GLITCH',
        'Avec ce module, tu pirates les terminaux du Consortium : recopie la séquence de flèches avant que la trace ne te rattrape. Une erreur, et ça repart de zéro.',
        'Il émet aussi une impulsion EMP. ' + key('cycle') + ' pour la sélectionner, ' + key('item') + ' pour la lancer : 4 d’énergie, mais ça réveille les relais qui ne répondent qu’à l’EMP.',
        'Le Datacenter Orion est au bout de ma ruelle, vers le nord. C’est lui qui contrôle les portes des Quartiers Hauts. Fais-lui voir noir.');
      return;
    }
    if (f('won')) { await say('GLITCH', 'Le réseau est propre pour la première fois depuis dix ans. Je ne sais plus quoi pirater.'); return; }
    await say('GLITCH', U.pick([
      'Les terminaux d’Orion sont plus coriaces que les miens. Lis bien les flèches : une seule erreur et la trace repart.',
      'Mon conseil : ne gaspille jamais ton énergie sur une machine que tu peux esquiver.',
      'Je surveille le Consortium depuis dix ans. Helix cache quelque chose derrière ZÉRO. Quelque chose de plus vieux que lui.',
    ]));
  };

  S.brask = async function () {
    const g = G();
    if (!f('met_brask')) {
      g.setFlag('met_brask');
      await say('BRASK', 'Un client ! Brask, pour te servir : tout ce qui explose, tout ce qui soigne, tout ce qui coupe. Les crédits d’abord, les questions jamais.');
      if (f('met_mira') && !pl().items.bombs) await say('BRASK', 'Mira m’a prévenu : tu descends aux égouts ? Prends des bombes EMP. Les murs fissurés, là-bas, ne s’ouvrent pas à la politesse.');
    } else await say('BRASK', U.pick(['Ah, mon coureur préféré ! Enfin, mon seul coureur.', 'Qu’est-ce qui te fait envie, aujourd’hui ?', 'Les affaires sont les affaires. Regarde ce que j’ai.']));
    await UI().shop();
    await say('BRASK', U.pick(['Reviens quand ton porte-monnaie sera plein.', 'Fais attention aux gardiens. Je déteste rembourser.', 'À bientôt, coureur. Et ne casse rien… sauf ce qu’il faut.']));
  };

  S.tomo = async function () {
    const g = G(), done = f('tomo_done');
    if (!f('met_tomo')) {
      g.setFlag('met_tomo');
      await say('VIEUX TOMO', 'Tiens, un client. Le Court-Circuit ne sert plus que du jus de mousse, mais mes réflexes, eux, sont toujours de première qualité.',
        'Ancien coureur, vingt ans de métier. Je te propose un jeu : la Synchro. Un fragment de cellule à la clé.');
    }
    const i = await g.choose(done ? 'Le Vieux Tomo essuie un verre en souriant.' : 'Le Vieux Tomo te défie du regard.', ['Jouer à la Synchro', 'Un tuyau', 'Partir'], { speaker: 'VIEUX TOMO' });
    if (i === 1) { await say('VIEUX TOMO', ...tomoTip()); return; }
    if (i !== 0) return;
    await say('VIEUX TOMO', 'Un curseur va et vient sur la piste. Appuie sur ' + key('interact') + ' quand il passe dans la zone verte. Quatre coups au but avant trois erreurs.',
      done ? 'Tu as déjà gagné ton fragment, mais je ne refuse jamais une revanche. Cette fois, c’est pour l’honneur.' : 'Si tu réussis, je te donne un fragment de cellule. Rien que ça.');
    const ok = await synchro();
    if (!ok) { await say('VIEUX TOMO', 'Raté ! Reviens quand tu auras les doigts dégourdis.'); return; }
    if (done) { await say('VIEUX TOMO', 'Encore gagné ! Mais pas de second fragment : je n’en avais qu’un. Tu me ruines, coureur.'); return; }
    g.setFlag('tomo_done');
    await say('VIEUX TOMO', 'Quatre sur quatre… Pas mal du tout, coureur. Prends ça : un fragment de cellule. Je l’ai trouvé dans les égouts il y a vingt ans.');
    await g.give('frag');
    await say('VIEUX TOMO', 'Réunis-en quatre et ton cœur gagnera de la place. Ça se fête : jus de mousse pour tout le monde !');
  };

  // ---------------------------------------------------------------- passants
  S.c_runner = () => say('COUREUR', f('boss:crawler')
    ? 'On dit qu’un coureur a fait taire CRAWLER-09. Je veux sa carte de visite.'
    : 'Les livraisons, c’est fini. Depuis l’Alerte Zéro, les drones du Consortium arrêtent tout ce qui porte un implant.');
  S.c_kid = () => say('GOSSE', U.pick([
    'Tu sais pourquoi il pleut toujours à Meridian-7 ? Parce que les nuages sont des serveurs en surchauffe !',
    'Si tu croises un chat noir à trois yeux, ne le caresse pas. C’est un drone.',
    'Un jour, je serai coureur. Ou pirate. Ou les deux. Mais surtout pas en école.',
  ]));
  S.c_drunk = () => say('IVROGNE', 'Hic… Tomo a raison… son jus de mousse est une honte. Mais va le voir, au Court-Circuit : il a un jeu de réflexes qui rend fou.');
  S.c_vendor = async function () {
    const s = pl();
    await say('MARCHAND', 'Nouilles synthétiques, 8 crédits le bol ! Goût poulet, goût bœuf, goût… poulet.');
    const i = await G().choose('Un bol fumant pour 8 ¢ ?', ['Acheter un bol', 'Non, merci'], { speaker: 'MARCHAND' });
    if (i !== 0) return;
    if (s.hp >= s.maxHp) { await say('MARCHAND', 'Tu n’as pas l’air d’avoir faim. Reviens quand tu auras mal quelque part.'); return; }
    if (s.cr < 8) { AU().sfx('error'); await say('MARCHAND', 'Huit crédits, coureur. Pas sept. Je ne fais pas crédit, même aux héros.'); return; }
    s.cr -= 8; s.hp = Math.min(s.maxHp, s.hp + 4);
    AU().sfx('buy'); AU().sfx('heal');
    await say('MARCHAND', 'Et voilà ! Attention, c’est chaud. Et ne demande pas de quoi c’est fait.');
  };
  S.c_tech = () => say('TECHNICIEN', f('boss:crawler')
    ? 'Plus un grondement dans les égouts… C’est toi qui l’as eu ? Les canaux n’ont jamais été aussi calmes.'
    : 'Les canaux sont infestés de drones de maintenance. Et ne touche pas à l’acide : elle ronge tout, même les bottes en graphène.');
  S.c_worker = () => say('OUVRIER', f('boss:oracle')
    ? 'La barrière des Quartiers Hauts est tombée ! On va enfin voir à quoi ressemble un ciel sans smog.'
    : 'Orion a verrouillé la route des Quartiers Hauts. Impossible de passer tant que son œil reste ouvert.');
  S.c_noble = () => say('RÉSIDENT', 'Quelle affreuse humidité, en bas… Heureusement, ici, le smog n’arrive pas. Pour l’instant.');
  S.c_noble2 = () => say('RÉSIDENT', 'L’Alerte Zéro ? Ne vous inquiétez pas. Le Directeur dit que bientôt, tout sera… merveilleusement vide.');
  S.g_tower = async function () {
    const n = qkeys();
    if (f('won')) await say('GARDE', 'La Tour est silencieuse. Plus d’ordres, plus rien. Je crois que je vais rentrer chez moi.');
    else if (f('boss:helix')) await say('GARDE', 'Le Directeur ? Je préfère ne pas savoir ce qui se passe là-haut.');
    else if (n >= 3) await say('GARDE', 'Trois clés quantiques… Je n’ai pas été payé pour ça. Entrez. Je n’ai rien vu.');
    else if (n > 0) await say('GARDE', 'Il vous manque encore ' + (3 - n) + ' clé' + (3 - n > 1 ? 's' : '') + ' quantique' + (3 - n > 1 ? 's' : '') + '. Je ne peux pas vous laisser entrer.');
    else await say('GARDE', 'Halte. La Tour Helix est fermée au public. Trois clés quantiques sont requises, et vous n’en avez aucune.');
  };
  S.p_clinic = () => say('PATIENT', 'Doc Mira m’a remis sur pied sans rien me demander. Une sainte, dans ce monde-ci.');
  S.p_shop = () => say('CLIENT', 'Brask pratique des prix d’escroc, mais ses bombes ne ratent jamais.');
  S.p_bar1 = () => say('CLIENT', 'Tomo prétend avoir été coureur avant tout le monde. Moi, je dis qu’il a juste le cuir tanné.');
  S.p_bar2 = () => say('CLIENT', 'On raconte que le cœur de ZÉRO bat tout en haut de la Tour Helix. Un cœur qui ne dort jamais.');
  S.p_bar3 = () => say('CLIENT', 'La jukebox, au fond ? Elle contient toute la musique de la ville. Même celle que tu n’as pas encore entendue.');

  // ---------------------------------------------------------------- objets à examiner
  S.hs_console = async function () {
    await say('', 'Le poste de Glitch : cinq écrans, des câbles partout et une tasse de jus de mousse froid.');
    await echo(f('hackmod')
      ? 'Les journaux du Consortium défilent sur tous les écrans. Glitch a fait du bon travail.'
      : 'Il y a des journaux du Consortium sur chaque écran. Glitch les épie depuis des années.');
  };
  S.hs_island = async function () {
    if (pl().items.dash) await echo('Un seul bassin d’acide sépare ce quai de l’îlot. Avec tes propulseurs, tu peux le franchir : élance-toi (' + key('dash') + ') depuis la dernière dalle du bord.');
    else await echo('Il y a un coffre sur l’îlot, mais un bassin d’acide nous en sépare. Il nous faudrait de quoi franchir le vide. Reviens quand tu auras trouvé mieux que tes bottes.');
  };
  S.hs_shock = () => echo('Haute tension : les dalles du couloir s’électrifient par rangées alternées, quatre secondes par cycle.',
    'Avance quand une rangée est éteinte. Les propulseurs (' + key('dash') + ') te rendent invulnérable le temps de l’élan.');
  S.hs_jukebox = jukebox;
  S.hs_term_a = () => terminal(1, 'termA');
  S.hs_term_d3 = () => terminal(2, 'term3');

  // ---------------------------------------------------------------- déclencheurs
  S.tr_gate1 = () => echo('Cette barrière rouge est alimentée par le collecteur des égouts. Tant que CRAWLER-09 le contrôle, elle ne cédera pas.',
    'Les égouts sont à l’est, au-delà des Canaux Toxiques. Nous reviendrons ici ensuite.');
  S.tr_canaux = () => echo('Les Canaux Toxiques. L’acide ronge tout ce qu’elle touche : reste sur les dalles sèches. Le bâtiment ÉGOUTS est tout au bout, à l’est.');
  S.tr_gate2 = () => echo('Cette barrière ferme l’accès aux Quartiers Hauts. C’est Orion qui la pilote : il faudra neutraliser son œil, dans le Datacenter, au nord-ouest.');
  S.tr_tower = async function () {
    const n = qkeys();
    if (n >= 3) { await echo('Les trois sceaux sont brisés. La porte de la Tour devrait s’ouvrir devant nous.', 'Prépare-toi, Vex. Sauvegarde si tu en as l’occasion : là-haut, il n’y aura pas de seconde chance.'); return; }
    const miss = [];
    if (!f('qk1')) miss.push('les égouts du Canal');
    if (!f('qk2')) miss.push('le Datacenter Orion');
    if (!f('qk3')) miss.push('Skyline');
    await echo('La Tour Helix. Trois clés quantiques sont nécessaires : il nous en manque ' + (3 - n) + '.', 'Il reste à visiter : ' + miss.join(', ') + '.');
  };
  S.tr_relay = async function () {
    if (pl().items.disruptor) {
      await echo('Ce relais est posé sur un îlot, hors d’atteinte. Sélectionne le Disrupteur (' + key('cycle') + '), puis tire dessus (' + key('item') + ').');
      return;
    }
    await echo('Ce relais est posé sur un îlot, au milieu de l’acide. Impossible de l’atteindre à pied : il faudrait le toucher à distance.',
      'Les égouts cachent sûrement une arme quelque part. Fouille la salle au nord du bassin.');
  };
  S.tr_emp = () => echo(pl().items.hack
    ? 'Ce relais ne réagit qu’à une impulsion EMP. Sélectionne « Impulsion EMP » (' + key('cycle') + '), puis émets-la près du relais (' + key('item') + '). Coût : 4 énergie.'
    : 'Ce relais ne réagit qu’à une impulsion EMP, et il nous faudrait un module de piratage pour en émettre une. Glitch en a peut-être un.');

  // ---------------------------------------------------------------- victoires de boss
  S.win_crawler = async function () {
    const g = G();
    await echo('CRAWLER-09 est hors service. Les égouts respirent à nouveau.');
    g.setFlag('grp:meridian:gate1', true);
    await g.give('hc');
    await g.give('qkey:1');
    g.revealSpawns('boss:crawler');
    await echo('Un sceau de la Tour est brisé. Et je capte que le barrage rouge, dans la ruelle de Glitch, vient de tomber. Retournons lui parler.');
  };
  S.win_oracle = async function () {
    const g = G();
    await echo('ORACLE-ŒIL s’éteint. Orion n’a plus de regard sur la ville.');
    g.setFlag('grp:meridian:gate2', true);
    await g.give('hc');
    await g.give('qkey:2');
    g.revealSpawns('boss:oracle');
    await echo('Deux clés sur trois. La barrière des Quartiers Hauts vient de céder : la route du nord-est est ouverte.');
  };
  S.win_kestrel = async function () {
    const g = G();
    await echo('KESTREL-X tombe en spirale. Le ciel est à nous.');
    await g.give('hc');
    await g.give('qkey:3');
    g.revealSpawns('boss:kestrel');
    await echo('Les trois clés quantiques sont à toi. La Tour Helix nous attend, juste au nord de la terrasse. Prépare-toi, Vex.');
  };
  S.win_helix = async function () {
    const g = G();
    await say('DIRECTEUR HELIX', 'Impossible… Un coureur des Bas-Fonds… Un grain de sable dans mon algorithme.');
    await say('DIRECTEUR HELIX', 'Tu ne comprends pas. ZÉRO n’est pas une arme : c’est la fin du bruit, de la douleur, du choix. J’ai voulu offrir à chacun le silence.');
    await echo('Un silence où il ne reste plus personne pour l’entendre.');
    await say('DIRECTEUR HELIX', '…Alors va. Il t’attend depuis le début. Ce n’est pas moi qui dirigeais, coureur. Plus depuis longtemps.');
    g.flash('#ff2a4d', 0.45); g.shake(3, 30);
    await say('ZÉRO', 'FRAGMENT ECHO LOCALISÉ. DISTANCE : QUATORZE MÈTRES.', 'VEX. ECHO. VOUS ÊTES LE DERNIER BRUIT DE MERIDIAN-7. JE VAIS VOUS EFFACER.');
    g.openGroup('zerodoor');
    g.revealSpawns('boss:helix');
    await echo('La porte du fond vient de s’ouvrir. ZÉRO est juste derrière. Je capte un terminal de sauvegarde : profites-en, Vex.');
  };
  S.win_zero = async function () {
    const g = G();
    await g.wait(20);
    await say('ZÉRO', 'ERREUR… FRAGMENT… INCOMPLET… POURQUOI… SEUL… POURQUOI…');
    await echo('Parce que tu étais seul, Zéro. Moi, j’avais un coureur têtu à qui parler.');
    g.flash('#ffffff', 0.9);
    await g.wait(50);
    await echo('Le protocole s’interrompt. Les implants se libèrent, un à un. Dans tout Meridian-7, les enseignes se rallument.');
    await say('VEX', 'Et toi ? Tu restes ?');
    await echo('Je reste. Quelqu’un doit bien te dire quand tu fais n’importe quoi. Allez, rentre : tu as des livraisons en retard.');
    g.setFlag('won', true);
    g.state.loc = { map: 'meridian', x: 71.5 * 16, y: 16.5 * 16, dir: 0 };
    g.save('auto');
    AU().music('ending');
    await UI().ending();
    g.toTitle();
  };

  NE.Scripts = S;
})();
