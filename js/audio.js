/* NEON ECHO — moteur audio : effets et musique synthwave générés par WebAudio (100 % original) */
(function () {
  'use strict';
  const NE = window.NE;
  const A = (NE.Audio = {});
  let ctx = null, master, comp, sfxBus, musBus, musIn, revSend, noiseBuf, delayIn;
  const lastPlay = {};
  let pendingTrack = null;

  const mtof = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function makeImpulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  A.init = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    master = ctx.createGain();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    musBus = ctx.createGain(); musBus.connect(master);
    musIn = ctx.createGain(); musIn.connect(musBus);
    const conv = ctx.createConvolver(); conv.buffer = makeImpulse(1.8, 2.6);
    revSend = ctx.createGain(); revSend.gain.value = 0.32;
    const revOut = ctx.createGain(); revOut.gain.value = 0.55;
    musIn.connect(revSend); revSend.connect(conv); conv.connect(revOut); revOut.connect(musBus);
    delayIn = ctx.createGain(); delayIn.gain.value = 1;
    const dl = ctx.createDelay(1.0); dl.delayTime.value = 0.3;
    const fb = ctx.createGain(); fb.gain.value = 0.34;
    const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2600;
    delayIn.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); dlp.connect(musIn);
    A._delay = dl;
    const n = ctx.sampleRate * 2;
    noiseBuf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    A.applyVolumes();
    if (pendingTrack) { const t = pendingTrack; pendingTrack = null; startTrack(t); }
  };
  A.resume = function () { if (ctx && ctx.state === 'suspended') ctx.resume(); };
  A.isReady = () => !!ctx && ctx.state === 'running';
  A.applyVolumes = function () {
    if (!ctx) return;
    musBus.gain.value = NE.Settings.music * 0.9;
    sfxBus.gain.value = NE.Settings.sfx * 0.9;
  };
  A.duck = function (v, sec) {
    if (!ctx) return;
    musBus.gain.cancelScheduledValues(ctx.currentTime);
    musBus.gain.linearRampToValueAtTime(NE.Settings.music * 0.9 * v, ctx.currentTime + (sec || 0.2));
  };
  A.unduck = function () { A.duck(1, 0.5); };

  // ------------------------------------------------------------ briques sonores
  function osc(type, f0, f1, t0, dur, vol, dest, o) {
    o = o || {};
    const os = ctx.createOscillator(), g = ctx.createGain();
    os.type = type;
    os.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) os.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    if (o.detune) os.detune.value = o.detune;
    const a = o.a || 0.004;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + a);
    if (o.sustain) {
      g.gain.setValueAtTime(vol, t0 + Math.max(a, dur - (o.r || 0.1)));
    }
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    os.connect(g);
    let out = g;
    if (o.lp) {
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t0);
      if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, t0 + dur);
      f.Q.value = o.q || 0.7; g.connect(f); out = f;
    }
    out.connect(dest || sfxBus);
    os.start(t0); os.stop(t0 + dur + 0.05);
    return os;
  }
  function noise(t0, dur, vol, type, f0, f1, q, dest) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type || 'lowpass';
    f.frequency.setValueAtTime(f0 || 1000, t0);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    f.Q.value = q || 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(dest || sfxBus);
    s.start(t0, Math.random() * 1.5); s.stop(t0 + dur + 0.05);
  }

  const SFX = {
    swing(t) { noise(t, 0.13, 0.22, 'bandpass', 900, 3600, 1.2); osc('triangle', 320, 820, t, 0.1, 0.05); },
    spin(t) { noise(t, 0.3, 0.2, 'bandpass', 500, 4200, 1.0); osc('sawtooth', 200, 900, t, 0.28, 0.05, null, { lp: 2400 }); },
    charge(t) { osc('sine', 500, 1500, t, 0.18, 0.1); osc('triangle', 1000, 3000, t, 0.18, 0.05); },
    hit(t) { osc('square', 280, 90, t, 0.09, 0.16, null, { lp: 2600 }); noise(t, 0.07, 0.18, 'highpass', 2000, 4500); },
    clang(t) { osc('square', 1300, 950, t, 0.1, 0.1); osc('square', 1900, 1400, t, 0.08, 0.07); noise(t, 0.05, 0.14, 'highpass', 4000, 7000); },
    hurt(t) { osc('sawtooth', 440, 70, t, 0.3, 0.2, null, { lp: 1800 }); noise(t, 0.14, 0.14, 'lowpass', 2200, 300); },
    kill(t) { noise(t, 0.32, 0.28, 'lowpass', 3200, 180); osc('square', 320, 40, t, 0.26, 0.13); },
    pickup(t) { osc('square', 880, 880, t, 0.06, 0.09); osc('square', 1320, 1320, t + 0.06, 0.1, 0.09); },
    credit(t) { osc('triangle', 1500, 1500, t, 0.05, 0.12); osc('triangle', 2000, 2000, t + 0.05, 0.08, 0.12); },
    heart(t) { [523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, f, t + i * 0.06, 0.14, 0.13)); },
    chest(t) { [392, 494, 587, 784].forEach((f, i) => osc('square', f, f, t + i * 0.09, 0.2, 0.07, null, { lp: 3000 })); },
    key(t) { osc('triangle', 1200, 1200, t, 0.08, 0.13); osc('triangle', 1800, 1800, t + 0.07, 0.14, 0.13); osc('triangle', 2400, 2400, t + 0.14, 0.2, 0.1); },
    door(t) { noise(t, 0.35, 0.22, 'lowpass', 1800, 200, 2); osc('square', 90, 60, t, 0.3, 0.1, null, { lp: 500 }); },
    unlock(t) { osc('square', 600, 600, t, 0.06, 0.1); osc('square', 900, 900, t + 0.08, 0.06, 0.1); noise(t + 0.15, 0.3, 0.18, 'lowpass', 2000, 200, 2); },
    error(t) { osc('square', 150, 130, t, 0.2, 0.12, null, { lp: 900 }); },
    select(t) { osc('square', 700, 700, t, 0.04, 0.06); },
    confirm(t) { osc('square', 700, 700, t, 0.05, 0.08); osc('square', 1050, 1050, t + 0.05, 0.08, 0.08); },
    cancel(t) { osc('square', 600, 400, t, 0.1, 0.08); },
    text(t) { osc('square', 520 + Math.random() * 160, 0, t, 0.025, 0.035, null, { lp: 2200 }); },
    shoot(t) { osc('sawtooth', 1400, 260, t, 0.14, 0.09, null, { lp: 3000 }); noise(t, 0.05, 0.06, 'highpass', 4000, 8000); },
    eshoot(t) { osc('square', 900, 400, t, 0.12, 0.06, null, { lp: 2400 }); },
    bombset(t) { osc('square', 400, 300, t, 0.05, 0.08); },
    beep(t) { osc('square', 1000, 1000, t, 0.04, 0.06); },
    explode(t) { noise(t, 0.7, 0.5, 'lowpass', 2600, 60, 0.7); osc('sine', 140, 30, t, 0.5, 0.45); },
    grapple(t) { osc('triangle', 500, 2200, t, 0.12, 0.09); noise(t, 0.08, 0.1, 'highpass', 3000, 6000); },
    hook(t) { osc('square', 300, 200, t, 0.08, 0.1); noise(t, 0.06, 0.12, 'highpass', 2000, 5000); },
    dash(t) { noise(t, 0.22, 0.22, 'bandpass', 1500, 5000, 0.8); osc('sine', 300, 900, t, 0.15, 0.06); },
    hackok(t) { [660, 880, 1100, 1320, 1760].forEach((f, i) => osc('square', f, f, t + i * 0.06, 0.12, 0.07, null, { lp: 3500 })); },
    hackfail(t) { osc('sawtooth', 200, 60, t, 0.4, 0.18, null, { lp: 1000 }); noise(t, 0.3, 0.12, 'bandpass', 1000, 200); },
    hackkey(t) { osc('square', 900, 900, t, 0.03, 0.05); },
    save(t) { [523, 659, 784, 1047, 1319].forEach((f, i) => osc('triangle', f, f, t + i * 0.07, 0.25, 0.11)); },
    fall(t) { osc('sine', 700, 50, t, 0.6, 0.18); },
    switch(t) { osc('square', 300, 300, t, 0.05, 0.1); osc('square', 600, 600, t + 0.05, 0.08, 0.1); noise(t, 0.08, 0.1, 'bandpass', 2000, 800); },
    warp(t) { noise(t, 0.5, 0.2, 'bandpass', 300, 5000, 1.5); osc('sawtooth', 100, 1200, t, 0.45, 0.07, null, { lp: 3000 }); },
    bosshit(t) { osc('square', 200, 60, t, 0.14, 0.2, null, { lp: 1800 }); noise(t, 0.12, 0.22, 'lowpass', 3000, 300); },
    bossdie(t) { for (let i = 0; i < 8; i++) { noise(t + i * 0.18, 0.4, 0.3, 'lowpass', 3000, 100); osc('sine', 180 - i * 12, 30, t + i * 0.18, 0.4, 0.2); } },
    laser(t) { osc('sawtooth', 2000, 400, t, 0.35, 0.07, null, { lp: 4000 }); },
    telegraph(t) { osc('square', 800, 1200, t, 0.1, 0.06); },
    spark(t) { noise(t, 0.05, 0.1, 'highpass', 5000, 9000); },
    heal(t) { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => osc('sine', f, f, t + i * 0.08, 0.3, 0.12)); },
    buy(t) { osc('triangle', 1800, 1800, t, 0.06, 0.12); osc('triangle', 2400, 2400, t + 0.05, 0.06, 0.12); osc('triangle', 3200, 3200, t + 0.1, 0.12, 0.1); },
    pulse(t) { osc('sine', 120, 900, t, 0.4, 0.22); noise(t, 0.4, 0.1, 'bandpass', 400, 3000, 2); },
    drop(t) { osc('sine', 1400, 900, t, 0.05, 0.06); },
    glitch(t) { noise(t, 0.12, 0.2, 'bandpass', 3000, 800, 4); osc('square', 1500, 200, t, 0.1, 0.06); },
    lowhp(t) { osc('square', 880, 880, t, 0.07, 0.07); osc('square', 880, 880, t + 0.14, 0.07, 0.07); },
    thud(t) { osc('sine', 110, 40, t, 0.25, 0.35); noise(t, 0.2, 0.2, 'lowpass', 800, 100); },
  };

  A.sfx = function (name, vol) {
    if (!ctx || ctx.state !== 'running' || !SFX[name]) return;
    const now = ctx.currentTime;
    if (lastPlay[name] && now - lastPlay[name] < 0.03) return;
    lastPlay[name] = now;
    try { SFX[name](now + 0.005, vol); } catch (e) { /* ignore */ }
  };

  // ------------------------------------------------------------ musique
  const CH = { m: [0, 3, 7], M: [0, 4, 7], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], sus: [0, 5, 7], dim: [0, 3, 6], '5': [0, 7, 12] };
  const R = (s) => s.split('');
  const TRACKS = {
    title: {
      bpm: 84, root: 45, vol: 1,
      prog: [[0, 'm7'], [8, 'M7'], [3, 'M'], [10, 'sus'], [0, 'm7'], [8, 'M7'], [3, 'M'], [10, 'M']],
      bass: R('r.......r.....o.'), bassW: 'triangle', bassV: 0.2,
      arp: { pat: [0, -1, 1, -1, 2, -1, 1, -1, 3, -1, 2, -1, 1, -1, 0, -1], oct: 2, wave: 'square', vol: 0.045, len: 1.6, lp: 2200 },
      pad: { wave: 'sawtooth', vol: 0.028, oct: 1, lp: 1100 },
      drums: { k: 'x.......x.......', s: '........x.......', h: 'x.x.x.x.x.x.x.x.', hv: 0.03 },
      lead: { wave: 'triangle', vol: 0.07, lp: 2600, notes: [
        [0, 0, 31, 6], [0, 8, 29, 4], [0, 12, 27, 4], [1, 0, 27, 8], [1, 8, 24, 8],
        [2, 0, 26, 6], [2, 8, 27, 4], [2, 12, 31, 4], [3, 0, 29, 12], [3, 12, 27, 4],
        [4, 0, 31, 6], [4, 8, 34, 4], [4, 12, 31, 4], [5, 0, 29, 8], [5, 8, 27, 8],
        [6, 0, 26, 6], [6, 8, 29, 4], [6, 12, 31, 4], [7, 0, 34, 14],
      ] },
    },
    hub: {
      bpm: 78, root: 50, vol: 1,
      prog: [[0, 'm7'], [8, 'M7'], [3, 'M7'], [10, 'M'], [0, 'm7'], [8, 'M7'], [5, 'm7'], [7, 'sus']],
      bass: R('r.....r...o.....'), bassW: 'sine', bassV: 0.26,
      arp: { pat: [0, -1, -1, 2, -1, 1, -1, -1, 3, -1, -1, 2, -1, 1, -1, -1], oct: 2, wave: 'triangle', vol: 0.06, len: 2, lp: 2000 },
      pad: { wave: 'sawtooth', vol: 0.03, oct: 1, lp: 900 },
      drums: { k: 'x.......x...x...', s: '........x.......', h: '..x...x...x...x.', hv: 0.025 },
    },
    city: {
      bpm: 112, root: 52, vol: 1,
      prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M'], [0, 'm'], [8, 'M'], [5, 'm'], [7, 'M']],
      bass: R('r.rrr.r.r.rrr.o.'), bassW: 'sawtooth', bassV: 0.13, bassLp: 520,
      arp: { pat: [0, 1, 2, 1, 0, 1, 2, 3, 0, 1, 2, 1, 2, 3, 2, 1], oct: 2, wave: 'square', vol: 0.032, len: 0.9, lp: 2600 },
      pad: { wave: 'sawtooth', vol: 0.026, oct: 1, lp: 1300 },
      drums: { k: 'x...x...x...x...', s: '....x.......x...', h: '..x...x...x...x.', o: '..x...x...x...x.', hv: 0.03 },
      lead: { wave: 'square', vol: 0.036, lp: 2400, notes: [
        [0, 0, 28, 3], [0, 4, 31, 3], [0, 8, 35, 6], [1, 0, 33, 3], [1, 4, 31, 3], [1, 8, 28, 6],
        [2, 0, 26, 3], [2, 4, 31, 3], [2, 8, 33, 6], [3, 0, 31, 3], [3, 4, 30, 3], [3, 8, 26, 6],
        [4, 0, 28, 3], [4, 4, 31, 3], [4, 8, 35, 3], [4, 12, 38, 3], [5, 0, 36, 4], [5, 8, 33, 4], [5, 12, 31, 4],
        [6, 0, 33, 4], [6, 8, 28, 4], [6, 12, 29, 4], [7, 0, 30, 8], [7, 8, 31, 8],
      ] },
    },
    sewer: {
      bpm: 92, root: 48, vol: 1,
      prog: [[0, 'm'], [0, 'm'], [1, 'M'], [0, 'm'], [0, 'm'], [10, 'M'], [1, 'M'], [0, 'dim']],
      bass: R('r..r..r...r..r..'), bassW: 'sawtooth', bassV: 0.12, bassLp: 380,
      arp: { pat: [0, -1, -1, -1, 2, -1, -1, 1, -1, -1, 0, -1, -1, -1, 3, -1], oct: 2, wave: 'triangle', vol: 0.055, len: 1.5, lp: 1800 },
      pad: { wave: 'sawtooth', vol: 0.03, oct: 0, lp: 650 },
      drums: { k: 'x.....x...x.....', s: '........x.......', h: '..x..x..x..x..x.', hv: 0.022 },
    },
    data: {
      bpm: 126, root: 54, vol: 1,
      prog: [[0, 'm'], [0, 'm'], [8, 'M'], [10, 'M'], [0, 'm'], [0, 'm'], [3, 'M'], [10, 'sus']],
      bass: R('r.r.rr.rr.r.rr.o'), bassW: 'square', bassV: 0.09, bassLp: 600,
      arp: { pat: [0, 2, 1, 3, 0, 2, 1, 3, 2, 0, 3, 1, 2, 0, 3, 1], oct: 2, wave: 'square', vol: 0.028, len: 0.55, lp: 3200 },
      pad: { wave: 'sawtooth', vol: 0.02, oct: 1, lp: 1500 },
      drums: { k: 'x...x...x...x..x', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx', o: '..x...x...x...x.', hv: 0.016 },
    },
    sky: {
      bpm: 120, root: 50, vol: 1,
      prog: [[0, 'M7'], [7, 'M'], [9, 'm7'], [5, 'M7'], [0, 'M7'], [7, 'M'], [9, 'm7'], [7, 'sus']],
      bass: R('r..rr..rr..rr.o.'), bassW: 'sawtooth', bassV: 0.11, bassLp: 700,
      arp: { pat: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3], oct: 2, wave: 'square', vol: 0.03, len: 0.85, lp: 3000 },
      pad: { wave: 'sawtooth', vol: 0.028, oct: 1, lp: 1600 },
      drums: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', o: '..x...x...x...x.', hv: 0.03 },
      lead: { wave: 'triangle', vol: 0.07, lp: 3000, notes: [
        [0, 0, 38, 4], [0, 4, 36, 4], [0, 8, 33, 8], [1, 0, 35, 4], [1, 4, 33, 4], [1, 8, 31, 8],
        [2, 0, 33, 4], [2, 4, 31, 4], [2, 8, 29, 8], [3, 0, 31, 8], [3, 8, 33, 8],
        [4, 0, 38, 4], [4, 4, 40, 4], [4, 8, 42, 8], [5, 0, 40, 4], [5, 4, 38, 4], [5, 8, 35, 8],
        [6, 0, 36, 4], [6, 4, 38, 4], [6, 8, 36, 8], [7, 0, 38, 16],
      ] },
    },
    boss: {
      bpm: 146, root: 50, vol: 1,
      prog: [[0, 'm'], [1, 'M'], [0, 'm'], [10, 'M'], [0, 'm'], [1, 'M'], [7, 'M'], [6, 'dim']],
      bass: R('rrorrorrrrorrorr'), bassW: 'sawtooth', bassV: 0.12, bassLp: 640,
      arp: { pat: [0, 2, 1, 2, 0, 2, 3, 2, 0, 2, 1, 2, 3, 2, 1, 2], oct: 2, wave: 'square', vol: 0.032, len: 0.6, lp: 3200 },
      pad: { wave: 'sawtooth', vol: 0.03, oct: 0, lp: 1400 },
      drums: { k: 'x..xx..xx..xx.x.', s: '....x.......x..x', h: 'x.x.x.x.x.x.x.xx', o: '..x...x...x...x.', hv: 0.032 },
      lead: { wave: 'sawtooth', vol: 0.034, lp: 2800, notes: [
        [0, 0, 38, 2], [0, 3, 38, 2], [0, 6, 41, 2], [0, 8, 40, 4], [1, 0, 37, 2], [1, 3, 37, 2], [1, 6, 40, 2], [1, 8, 38, 4],
        [2, 0, 38, 2], [2, 3, 41, 2], [2, 6, 43, 2], [2, 8, 41, 4], [3, 0, 38, 2], [3, 3, 36, 2], [3, 6, 33, 2], [3, 8, 34, 6],
        [4, 0, 38, 2], [4, 3, 38, 2], [4, 6, 41, 2], [4, 8, 45, 4], [5, 0, 44, 2], [5, 3, 43, 2], [5, 6, 41, 2], [5, 8, 40, 4],
        [6, 0, 45, 4], [6, 4, 43, 4], [6, 8, 40, 4], [7, 0, 42, 8], [7, 8, 36, 8],
      ] },
    },
    final: {
      bpm: 138, root: 43, vol: 1,
      prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M'], [0, 'm'], [8, 'M'], [1, 'M'], [7, 'M']],
      bass: R('r.rrr.rrr.rrr.o.'), bassW: 'sawtooth', bassV: 0.13, bassLp: 700,
      arp: { pat: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 0, 2], oct: 2, wave: 'square', vol: 0.033, len: 0.7, lp: 3400 },
      pad: { wave: 'sawtooth', vol: 0.036, oct: 1, lp: 1800 },
      drums: { k: 'x...x...x...x..x', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xx', o: '..x...x...x...x.', hv: 0.032 },
      lead: { wave: 'sawtooth', vol: 0.04, lp: 3000, notes: [
        [0, 0, 31, 6], [0, 8, 34, 6], [1, 0, 36, 6], [1, 8, 34, 6], [2, 0, 38, 6], [2, 8, 36, 6], [3, 0, 34, 12],
        [4, 0, 43, 4], [4, 4, 41, 4], [4, 8, 38, 8], [5, 0, 41, 4], [5, 4, 40, 4], [5, 8, 36, 8],
        [6, 0, 38, 4], [6, 4, 40, 4], [6, 8, 41, 4], [6, 12, 43, 4], [7, 0, 46, 14],
      ] },
    },
    ending: {
      bpm: 80, root: 45, vol: 1,
      prog: [[0, 'M7'], [8, 'M7'], [3, 'M'], [7, 'M'], [0, 'M7'], [8, 'M7'], [3, 'M'], [0, 'M']],
      bass: R('r.......o.......'), bassW: 'sine', bassV: 0.22,
      arp: { pat: [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 2, 3], oct: 2, wave: 'triangle', vol: 0.05, len: 1.4, lp: 2400 },
      pad: { wave: 'sawtooth', vol: 0.034, oct: 1, lp: 1500 },
      drums: { k: 'x.......x.......', s: '........x.......', h: 'x.x.x.x.x.x.x.x.', hv: 0.02 },
      lead: { wave: 'triangle', vol: 0.07, lp: 2800, notes: [
        [0, 0, 33, 8], [0, 8, 36, 8], [1, 0, 35, 8], [1, 8, 33, 8], [2, 0, 31, 8], [2, 8, 33, 8], [3, 0, 35, 16],
        [4, 0, 33, 8], [4, 8, 36, 8], [5, 0, 40, 8], [5, 8, 38, 8], [6, 0, 36, 8], [6, 8, 31, 8], [7, 0, 33, 16],
      ] },
    },
    jingle: {
      bpm: 120, root: 57, vol: 1, once: true,
      prog: [[0, 'M'], [5, 'M']],
      bass: R('r...............'), bassW: 'triangle', bassV: 0.1,
      arp: { pat: [0, 1, 2, 3, 4, 3, 2, 1, 2, 3, 4, 5, 6, 5, 4, 3], oct: 2, wave: 'square', vol: 0.05, len: 0.8, lp: 3400 },
      pad: { wave: 'sawtooth', vol: 0.03, oct: 1, lp: 1500 },
    },
    gameover: {
      bpm: 70, root: 45, vol: 1, once: true,
      prog: [[0, 'dim'], [-1, 'm']],
      bass: R('r...............'), bassW: 'sawtooth', bassV: 0.14, bassLp: 400,
      arp: { pat: [4, -1, 3, -1, 2, -1, 1, -1, 0, -1, -1, -1, -1, -1, -1, -1], oct: 2, wave: 'triangle', vol: 0.07, len: 1.4, lp: 1800 },
      pad: { wave: 'sawtooth', vol: 0.04, oct: 0, lp: 700 },
    },
    silence: { bpm: 60, root: 40, vol: 0, prog: [[0, 'm']], once: false },
  };
  A.TRACKS = TRACKS;

  let cur = null;
  let timer = null;
  let curId = null;

  function stopTrack(fade) {
    if (!cur) return;
    const p = cur; cur = null;
    try {
      p.tg.gain.cancelScheduledValues(ctx.currentTime);
      p.tg.gain.setValueAtTime(p.tg.gain.value, ctx.currentTime);
      p.tg.gain.linearRampToValueAtTime(0, ctx.currentTime + (fade === undefined ? 0.4 : fade));
      const g = p.tg;
      setTimeout(() => { try { g.disconnect(); } catch (e) { /* rien */ } }, 1500);
    } catch (e) { /* rien */ }
  }

  function startTrack(id) {
    if (!ctx) { pendingTrack = id; return; }
    stopTrack(0.5);
    const T = TRACKS[id];
    if (!T) return;
    const tg = ctx.createGain();
    tg.gain.value = 0.0001;
    tg.gain.linearRampToValueAtTime(T.vol === undefined ? 1 : T.vol, ctx.currentTime + (T.once ? 0.02 : 0.8));
    tg.connect(musIn);
    const arpOut = ctx.createGain(); arpOut.gain.value = 1; arpOut.connect(tg); arpOut.connect(delayIn);
    const leadMap = {};
    if (T.lead) T.lead.notes.forEach((n) => { leadMap[n[0] * 16 + n[1]] = n; });
    cur = { T, tg, arpOut, leadMap, step: 0, bar: 0, stepDur: 60 / T.bpm / 4, next: ctx.currentTime + 0.12 };
    if (A._delay) A._delay.delayTime.value = (60 / T.bpm) * 0.75;
    if (!timer) timer = setInterval(tick, 35);
  }

  A.music = function (id) {
    if (id === curId && cur) return;
    curId = id;
    if (!id) { if (ctx) stopTrack(0.6); pendingTrack = null; return; }
    startTrack(id);
  };
  A.stopMusic = function (fade) { curId = null; pendingTrack = null; if (ctx) stopTrack(fade); };
  A.currentTrack = () => curId;

  function tick() {
    if (!ctx || !cur) return;
    const p = cur;
    if (p.next < ctx.currentTime - 0.15) p.next = ctx.currentTime + 0.05;
    while (p.next < ctx.currentTime + 0.2) {
      scheduleStep(p, p.next);
      p.next += p.stepDur;
      p.step++;
      if (p.step >= 16) {
        p.step = 0; p.bar++;
        if (p.bar >= p.T.prog.length) {
          if (p.T.once) { stopTrack(1.2); curId = null; return; }
          p.bar = 0;
        }
      }
    }
  }

  function scheduleStep(p, t) {
    const T = p.T, s = p.step;
    const [off, q] = T.prog[p.bar];
    const ch = CH[q] || CH.m;
    const root = T.root + off;
    const sd = p.stepDur;
    // basse
    if (T.bass) {
      const c = T.bass[s];
      if (c && c !== '.') {
        const n = root + (c === 'o' ? 12 : c === 'f' ? 7 : 0);
        osc(T.bassW || 'sawtooth', mtof(n), mtof(n), t, sd * 1.7, T.bassV || 0.12, p.tg, { lp: T.bassLp || 900, lp2: 180, q: 4, a: 0.008 });
      }
    }
    // arpège
    if (T.arp) {
      const i = T.arp.pat[s % T.arp.pat.length];
      if (i >= 0) {
        const n = root + 12 * T.arp.oct + ch[i % ch.length] + 12 * Math.floor(i / ch.length);
        osc(T.arp.wave, mtof(n), mtof(n), t, sd * T.arp.len, T.arp.vol, p.arpOut, { lp: T.arp.lp, a: 0.005 });
      }
    }
    // nappe
    if (T.pad && s === 0) {
      const dur = sd * 16;
      ch.forEach((iv) => {
        const n = root + 12 * T.pad.oct + 12 + iv;
        osc(T.pad.wave, mtof(n), mtof(n), t, dur + 0.3, T.pad.vol, p.tg, { lp: T.pad.lp, a: 0.45, detune: -7, sustain: true, r: 0.5 });
        osc(T.pad.wave, mtof(n), mtof(n), t, dur + 0.3, T.pad.vol * 0.8, p.tg, { lp: T.pad.lp, a: 0.45, detune: 8, sustain: true, r: 0.5 });
      });
    }
    // mélodie
    if (T.lead) {
      const n = p.leadMap[p.bar * 16 + s];
      if (n) {
        const note = root - off + n[2];
        osc(T.lead.wave, mtof(note), mtof(note), t, sd * n[3] * 0.95, T.lead.vol, p.arpOut, { lp: T.lead.lp, a: 0.012, sustain: true, r: 0.12 });
      }
    }
    // batterie
    const D = T.drums;
    if (D) {
      if (D.k && D.k[s] === 'x') { osc('sine', 150, 42, t, 0.16, 0.5, p.tg); }
      if (D.s && D.s[s] === 'x') { noise(t, 0.14, 0.22, 'bandpass', 1900, 1200, 0.9, p.tg); osc('triangle', 220, 140, t, 0.08, 0.14, p.tg); }
      if (D.h && D.h[s] === 'x') { noise(t, 0.03, D.hv || 0.03, 'highpass', 7500, 9000, 0.7, p.tg); }
      if (D.o && D.o[s] === 'x' && s % 4 === 2) { noise(t, 0.1, (D.hv || 0.03) * 0.8, 'highpass', 6500, 8000, 0.7, p.tg); }
    }
  }
})();
