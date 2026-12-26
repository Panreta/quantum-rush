// audio.js: procedural synthwave music + cues (Web Audio). Public: createMusic, musicSetTheme, musicStart, musicSetMode,
// musicSetIntensity, musicSetVolume, musicToggleMute, musicCue. Everything else is aud_/AUD_ prefixed.
// v6.2 (user: "sometimes when I change the map, the music just disappears"): the scheduler runs on the main thread, so
// any stall longer than the look-ahead (shader compilation after a map switch, AI warm-up) used to leave the music with
// nothing queued. Queue 0.5 s ahead instead of 0.12 s; mode/scene changes still fade, cues are immediate.
const AUD_LOOK = 0.5;
const AUD_FADE_SCHED = 0.6;   // a fading-out style keeps scheduling for this long (was 1.6 s: two full styles overlapped)
const AUD_VOICE_CAP = 280;
// v6.2 mixer trims, measured offline in the band laptop speakers reproduce (>150 Hz): drone-heavy styles sounded almost
// silent (Hell / Deep Sea menus ~0.04 RMS vs 0.10-0.15 for the others). Active bus gain = 0.85 x trim.
const AUD_TRIM = { hel_menu: 2.3, deep_menu: 2.2, mars_menu: 1.7, mars_race: 1.8, deep_race: 1.5, hvn_race: 1.5 };    // safety valve: above this many live voices new notes are skipped (audio-thread overload)
const AUD_TICK = 25;
const AUD_MODES = ['menu', 'race', 'finish', 'cn_menu', 'cn_race', 'cn_finish',
  'ar_menu', 'ar_race', 'ar_finish', 'ru_menu', 'ru_race', 'ru_finish'];
// [orchestrator v5] scene -> music style prefix (synthwave = '')
const AUD_STYLE = { greatwall: 'cn_', desert: 'ar_', moscow_winter: 'ru_' };
// v6 style registry: parts/audio_<style>.js call audRegisterStyle(prefix, def) at load. def = { scenes: [sceneId..],
// bpm: { race, menu, finish }, race(m, t, step, bus, send), menu(m, t, step, bus, send), finish(m, t, step, bus, send),
// cue(m, name, t, bus) -> true if handled, send: { race:[wet,cut], menu:[..], finish:[..] } (optional) }. Each step
// function schedules one 16th-note step at time t and returns its duration in seconds. See CONTRACT.md v6.
const AUD_REG = {};
function audRegisterStyle(prefix, def) {
  if (!prefix || !def || typeof def.race !== 'function') { console.error('audRegisterStyle: bad def', prefix); return; }
  if (prefix[prefix.length - 1] !== '_') prefix += '_';
  AUD_REG[prefix] = def;
  for (const mode of ['menu', 'race', 'finish']) if (!AUD_MODES.includes(prefix + mode)) AUD_MODES.push(prefix + mode);
  for (const id of def.scenes || []) AUD_STYLE[id] = prefix;
}
// v6.6: extra cues for a map that keeps its existing music (e.g. the alien map's creature crunches): fn(m, name, t, bus) -> true
// if it handled the cue. Keyed by the map's music theme ('default' for the alien map).
const AUD_XCUE = {};
function audRegisterCues(sceneId, fn) { AUD_XCUE[AUD_STYLE[sceneId] ? sceneId : 'default'] = fn; }
function aud_regOf(key) { const i = key.indexOf('_'); return i > 0 ? AUD_REG[key.slice(0, i + 1)] : null; }
const AUD_RACE_STEP = 60 / 128 / 4;
const AUD_MENU_STEP = 60 / 96 / 4;
const AUD_FIN_STEP = 60 / 120 / 4;
// chords: bass root midi + triad midi
const AUD_CH = {
  Am: { r: 45, t: [57, 60, 64] }, F: { r: 41, t: [53, 57, 60] }, C: { r: 48, t: [55, 60, 64] },
  G: { r: 43, t: [55, 59, 62] }, Dm: { r: 50, t: [57, 62, 65] }, E: { r: 40, t: [56, 59, 64] },
};
const AUD_PROG1 = ['Am', 'F', 'C', 'G'];
const AUD_PROG2 = ['Am', 'F', 'Dm', 'E'];
const AUD_ARP_A = [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 2, 3];
const AUD_ARP_D = [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 2, 3, 1, 2, 0, 1];
const AUD_MENU_ARP = [0, 1, 2, 1, 3, 2, 1, 2];
const AUD_FIN_SEQ = [60, 64, 67, 72, 64, 67, 72, 76, 67, 72, 76, 79, 72, 76, 79, 84];

function aud_mtof(n) { return 440 * Math.pow(2, (n - 69) / 12); }
function aud_clamp01(x) { x = +x; return x > 1 ? 1 : (x > 0 ? x : 0); }

function createMusic() {
  return {
    ctx: null, master: null, comp: null, cueBus: null, buses: null, sends: null, noise: null, timer: 0,
    mode: 'menu', theme: 'default', cnPrev: 0, vol: 0.6, muted: false, intensity: 0, started: false, failed: false,
    fadeEnd: Object.fromEntries(AUD_MODES.map((k) => [k, 0])), sched: {}, voices: 0,
  };
}

function aud_build(m) {
  const ctx = m.ctx;
  m.comp = ctx.createDynamicsCompressor();
  m.comp.threshold.value = -10; m.comp.knee.value = 8; m.comp.ratio.value = 14;
  m.comp.attack.value = 0.003; m.comp.release.value = 0.15;
  m.comp.connect(ctx.destination);
  m.master = ctx.createGain();
  m.master.gain.value = m.muted ? 0 : m.vol;
  m.master.connect(m.comp);
  m.cueBus = ctx.createGain();
  m.cueBus.gain.value = 0.9;
  m.cueBus.connect(m.comp);
  m.buses = {}; m.sends = {};
  for (const k of AUD_MODES) {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(m.master);
    m.buses[k] = g;
  }
  m.sends.race = aud_makeSend(ctx, m.buses.race, 0.75 * 60 / 128, 0.38, 3200);
  m.sends.menu = aud_makeSend(ctx, m.buses.menu, 0.75 * 60 / 96, 0.4, 2500);
  m.sends.finish = aud_makeSend(ctx, m.buses.finish, 0.75 * 60 / 96, 0.4, 3500);
  m.sends.cn_race = aud_makeSend(ctx, m.buses.cn_race, 0.75 * 60 / 112, 0.3, 4000);
  m.sends.cn_menu = aud_makeSend(ctx, m.buses.cn_menu, 0.75 * 60 / 80, 0.35, 3500);
  m.sends.cn_finish = aud_makeSend(ctx, m.buses.cn_finish, 0.75 * 60 / 112, 0.35, 4000);
  // [orchestrator v5] Arabic (desert) and Russian (Moscow) styles: parts/audio_arabic.js, parts/audio_russian.js
  m.sends.ar_race = aud_makeSend(ctx, m.buses.ar_race, 0.75 * 60 / 108, 0.3, 3800);
  m.sends.ar_menu = aud_makeSend(ctx, m.buses.ar_menu, 0.75 * 60 / 76, 0.38, 3200);
  m.sends.ar_finish = aud_makeSend(ctx, m.buses.ar_finish, 0.75 * 60 / 108, 0.35, 3800);
  m.sends.ru_race = aud_makeSend(ctx, m.buses.ru_race, 0.75 * 60 / 136, 0.28, 3600);
  m.sends.ru_menu = aud_makeSend(ctx, m.buses.ru_menu, 0.75 * 60 / 72, 0.42, 3000);
  m.sends.ru_finish = aud_makeSend(ctx, m.buses.ru_finish, 0.75 * 60 / 120, 0.35, 3800);
  for (const p in AUD_REG) { // v6 registered styles
    const d = AUD_REG[p], b = d.bpm || {}, sd = d.send || {};
    const mk = (mode, bpm, dw, dc) => { const o = sd[mode] || [dw, dc]; m.sends[p + mode] = aud_makeSend(ctx, m.buses[p + mode], 0.75 * 60 / (bpm || 110), o[0], o[1]); };
    mk('race', b.race, 0.3, 3800); mk('menu', b.menu, 0.38, 3200); mk('finish', b.finish || b.race, 0.35, 3800);
  }
  // shared noise buffer (2 s)
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  m.noise = buf;
}

// dry + feedback-delay input node feeding `bus`
function aud_makeSend(ctx, bus, time, fb, cut) {
  const inp = ctx.createGain();
  const delay = ctx.createDelay(1.5); delay.delayTime.value = time;
  const fbg = ctx.createGain(); fbg.gain.value = fb;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut;
  const wet = ctx.createGain(); wet.gain.value = 0.5;
  inp.connect(bus);
  inp.connect(delay); delay.connect(lp); lp.connect(fbg); fbg.connect(delay);
  lp.connect(wet); wet.connect(bus);
  return inp;
}

function aud_release(m, nodes) {
  m.voices++;
  const last = nodes[0];
  last.onended = () => {
    m.voices--;
    for (const n of nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } }
  };
}

// o: type, f, f2, t, dur, vol, a, r, cut, cut2, det, q
function aud_tone(m, dest, o) {
  if (m.voices > AUD_VOICE_CAP) return;
  const ctx = m.ctx, t = o.t, a = o.a || 0.005, r = o.r || 0.05, vol = o.vol;
  const osc = ctx.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.fd || o.dur));
  if (o.det) osc.detune.value = o.det;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + a);
  g.gain.setValueAtTime(vol, Math.max(t + a, t + o.dur));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur + r);
  let out = g;
  const nodes = [osc, g];
  osc.connect(g);
  if (o.cut) {
    const f = ctx.createBiquadFilter();
    f.type = o.ft || 'lowpass'; f.Q.value = o.q || 0.7;
    f.frequency.setValueAtTime(o.cut, t);
    if (o.cut2) f.frequency.exponentialRampToValueAtTime(o.cut2, t + o.dur);
    g.connect(f); out = f; nodes.push(f);
  }
  out.connect(dest);
  osc.start(t);
  osc.stop(t + o.dur + r + 0.05);
  if (o.vib) {
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = o.vf || 5.5; lg.gain.setValueAtTime(0, t);
    lg.gain.linearRampToValueAtTime(o.vib, t + Math.min(0.25, o.dur * 0.6));
    lfo.connect(lg); lg.connect(osc.detune);
    lfo.start(t); lfo.stop(t + o.dur + r + 0.05);
    nodes.push(lfo, lg);
  }
  aud_release(m, nodes);
}

// o: t, dur, vol, a, type(filter), f, f2, q
function aud_noise(m, dest, o) {
  if (m.voices > AUD_VOICE_CAP) return;
  const ctx = m.ctx, t = o.t, a = o.a || 0.002;
  const src = ctx.createBufferSource();
  src.buffer = m.noise;
  const f = ctx.createBiquadFilter();
  f.type = o.type || 'bandpass'; f.Q.value = o.q || 0.8;
  f.frequency.setValueAtTime(o.f, t);
  if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(o.vol, t + a);
  if (o.rise) g.gain.linearRampToValueAtTime(o.vol, t + o.dur);
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur + 0.03);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(t, Math.random() * 1.2, o.dur + 0.1);
  src.stop(t + o.dur + 0.08);
  aud_release(m, [src, f, g]);
}

function aud_kick(m, bus, t, vol) {
  aud_tone(m, bus, { type: 'sine', f: 150, f2: 42, t, dur: 0.14, vol, a: 0.002, r: 0.12 });
}

// ---------- RACE ----------
function aud_raceChord(sec, bi) {
  const second = bi >= 4;
  const p2 = sec === 2 || (second && (sec === 1 || sec === 3));
  return AUD_CH[(p2 ? AUD_PROG2 : AUD_PROG1)[bi % 4]];
}

function aud_raceStep(m, t, s) {
  const bus = m.buses.race, send = m.sends.race;
  const bar = Math.floor(s / 16), p = s % 16;
  const sec = Math.floor(bar / 8) % 4, bi = bar % 8;
  const ch = aud_raceChord(sec, bi);
  const I = m.intensity;
  const barDur = 16 * AUD_RACE_STEP;

  // drums
  if (sec !== 2) {
    if (p % 4 === 0) aud_kick(m, bus, t, 0.95);
    if (p === 4 || p === 12) aud_noise(m, bus, { t, dur: 0.14, f: 1800, q: 0.9, vol: 0.32 });
    if (p === 12) aud_noise(m, bus, { t: t + 0.012, dur: 0.06, f: 2400, q: 0.9, vol: 0.12 });
  } else {
    if (p % 8 === 0) aud_kick(m, bus, t, 0.55);
    if (bi === 7 && p >= 8 && p % 2 === 0) aud_noise(m, bus, { t, dur: 0.07, f: 1800, q: 0.9, vol: 0.1 + (p - 8) * 0.03 });
  }
  if (p % 4 === 2 && (sec !== 2 || bi >= 4)) aud_noise(m, bus, { t, dur: 0.04, type: 'highpass', f: 7500, q: 0.5, vol: 0.13 });
  if (I > 0.5 && p % 2 === 1 && sec !== 2) aud_noise(m, bus, { t, dur: 0.025, type: 'highpass', f: 9000, q: 0.5, vol: 0.05 * I });
  if (bi === 0 && p === 0 && sec !== 2) aud_noise(m, bus, { t, dur: 0.7, type: 'highpass', f: 5000, q: 0.5, vol: 0.08, a: 0.005 });

  // bass
  const cut = 350 + I * 1500;
  if (sec === 2) {
    if (p === 0) aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(ch.r), t, dur: barDur * 0.9, vol: 0.2, a: 0.02, r: 0.1, cut: 260, q: 1 });
  } else if (sec === 1) {
    if ([0, 3, 6, 8, 11, 14].indexOf(p) >= 0) {
      const up = (p === 6 || p === 14) ? 12 : 0;
      aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(ch.r + up), t, dur: 0.1, vol: 0.2, a: 0.004, r: 0.05, cut: cut * 2.4, cut2: cut, q: 2 });
    }
  } else if (p % 2 === 0) {
    const up = (p === 14 && bi % 2 === 1) ? 12 : 0;
    aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(ch.r + up), t, dur: 0.12, vol: 0.21, a: 0.004, r: 0.05, cut: cut * 2.4, cut2: cut, q: 2 });
  }

  // pad
  if (p === 0) {
    const pv = (sec === 1 || sec === 2) ? 0.05 : 0.03;
    for (const n of ch.t) {
      const f = aud_mtof(n);
      aud_tone(m, bus, { type: 'sawtooth', f, t, dur: barDur - 0.1, vol: pv, a: 0.35, r: 0.5, det: -8, cut: 800 + I * 600 });
      aud_tone(m, bus, { type: 'sawtooth', f, t, dur: barDur - 0.1, vol: pv, a: 0.35, r: 0.5, det: 8, cut: 800 + I * 600 });
    }
  }

  // lead arp (sections A and D)
  if (sec === 0 || sec === 3) {
    const pat = sec === 3 ? AUD_ARP_D : AUD_ARP_A;
    const k = pat[p];
    const midi = ch.t[k % 3] + 12 + (k >= 3 ? 12 : 0);
    const lc = 1500 + I * 4500;
    aud_tone(m, send, { type: sec === 3 ? 'sawtooth' : 'square', f: aud_mtof(midi), t, dur: 0.1, vol: 0.055, a: 0.004, r: 0.05, cut: lc * 1.6, cut2: lc, q: 1.5 });
    if (I > 0.6) aud_tone(m, send, { type: 'square', f: aud_mtof(midi + 12), t, dur: 0.08, vol: 0.025 * I, a: 0.004, r: 0.04, cut: lc });
  }
  // counter melody (section D)
  if (sec === 3 && p % 4 === 0) {
    const idx = [2, 1, 2, 0][p / 4];
    aud_tone(m, send, { type: 'triangle', f: aud_mtof(ch.t[idx] + 12), t, dur: 0.38, vol: 0.1, a: 0.01, r: 0.15 });
  }
  // riser (last bar of breakdown)
  if (sec === 2 && bi === 7 && p === 0) {
    aud_noise(m, bus, { t, dur: barDur, f: 300, f2: 7000, q: 3, vol: 0.28, a: barDur * 0.9, rise: true });
  }
  return AUD_RACE_STEP;
}

// ---------- MENU / OUTRO ----------
function aud_calmStep(m, t, s, bright, bus, send) {
  const bar = Math.floor(s / 16), p = s % 16;
  const ch = AUD_CH[AUD_PROG1[Math.floor(bar / 2) % 4]];
  const barDur = 16 * AUD_MENU_STEP;
  if (p === 0 && bar % 2 === 0) {
    const pv = bright ? 0.04 : 0.032;
    for (const n of ch.t) {
      const f = aud_mtof(n + (bright ? 12 : 0));
      aud_tone(m, bus, { type: 'sawtooth', f, t, dur: barDur * 2 - 0.2, vol: pv, a: 0.8, r: 1.0, det: -9, cut: bright ? 1600 : 700 });
      aud_tone(m, bus, { type: 'sawtooth', f, t, dur: barDur * 2 - 0.2, vol: pv, a: 0.8, r: 1.0, det: 9, cut: bright ? 1600 : 700 });
    }
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(ch.r - 12), t, dur: barDur * 2 - 0.2, vol: 0.2, a: 0.3, r: 0.8 });
  }
  if (p === 0) aud_kick(m, bus, t, bright ? 0.18 : 0.22);
  if (p % 2 === 0) {
    const k = AUD_MENU_ARP[(p / 2) % 8];
    const midi = ch.t[k % 3] + (k >= 3 ? 24 : 12) + (bright ? 12 : 0);
    aud_tone(m, send, { type: bright ? 'sawtooth' : 'triangle', f: aud_mtof(midi), t, dur: 0.12, vol: bright ? 0.05 : 0.1, a: 0.004, r: 0.35, cut: bright ? 3500 : 1800, cut2: 500 });
  }
  return AUD_MENU_STEP;
}

// ---------- FINISH ----------
function aud_finishStep(m, t, s) {
  const bus = m.buses.finish, send = m.sends.finish;
  if (s >= 32) return aud_calmStep(m, t, s - 32, true, bus, send);
  const bar = AUD_FIN_STEP * 16;
  if (s < 16) {
    aud_tone(m, send, { type: 'sawtooth', f: aud_mtof(AUD_FIN_SEQ[s]), t, dur: 0.11, vol: 0.07, a: 0.004, r: 0.08, cut: 2500 + s * 250, q: 1.2 });
    if (s % 4 === 0) aud_kick(m, bus, t, 0.8);
    if (s % 2 === 0) aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(36), t, dur: 0.1, vol: 0.2, a: 0.004, r: 0.05, cut: 700 });
    if (s === 0) {
      for (const n of AUD_CH.C.t) aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(n), t, dur: bar - 0.05, vol: 0.04, a: 0.1, r: 0.3, det: 6, cut: 1800 });
    }
    if (s >= 8 && s % 2 === 0) aud_noise(m, bus, { t, dur: 0.06, f: 1800, q: 0.9, vol: 0.08 + (s - 8) * 0.015 });
  } else if (s === 16) {
    aud_kick(m, bus, t, 1);
    aud_noise(m, bus, { t, dur: 1.0, type: 'highpass', f: 5000, q: 0.5, vol: 0.12, a: 0.005 });
    for (const n of [57, 60, 64, 69]) {
      aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(n), t, dur: 1.4, vol: 0.06, a: 0.01, r: 1.2, det: -7, cut: 3000, cut2: 900 });
      aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(n), t, dur: 1.4, vol: 0.06, a: 0.01, r: 1.2, det: 7, cut: 3000, cut2: 900 });
    }
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(33), t, dur: 1.6, vol: 0.3, a: 0.01, r: 0.6 });
    aud_tone(m, send, { type: 'square', f: aud_mtof(81), t, dur: 0.3, vol: 0.05, a: 0.005, r: 0.3, cut: 4000 });
  } else if (s === 20 || s === 24) {
    aud_tone(m, send, { type: 'square', f: aud_mtof(s === 20 ? 88 : 81), t, dur: 0.25, vol: 0.04, a: 0.005, r: 0.4, cut: 4000 });
  }
  return AUD_FIN_STEP;
}

// ---------- scheduler ----------
function aud_activeKey(m) { return (AUD_STYLE[m.theme] || '') + m.mode; }
function aud_alive(m, key, now) { return aud_activeKey(m) === key || m.fadeEnd[key] > now; }

function aud_tick(m) {
  const ctx = m.ctx;
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  for (const key of AUD_MODES) {
    let sc = m.sched[key];
    if (!aud_alive(m, key, now)) { m.sched[key] = null; continue; }
    if (!sc) sc = m.sched[key] = { next: now + 0.06, step: 0 };
    if (sc.next < now - 0.2) sc.next = now + 0.03;
    let guard = 0;
    while (sc.next < now + AUD_LOOK && guard++ < 48) {
      let d;
      try {
        const rg = aud_regOf(key);
        if (rg) { const mode = key.slice(key.indexOf('_') + 1), fn = rg[mode] || rg.race; d = fn(m, sc.next, sc.step, m.buses[key], m.sends[key]); if (!(d > 0.005)) d = 0.1; }
        else if (key === 'race') d = aud_raceStep(m, sc.next, sc.step);
        else if (key === 'menu') d = aud_calmStep(m, sc.next, sc.step, false, m.buses.menu, m.sends.menu);
        else if (key === 'finish') d = aud_finishStep(m, sc.next, sc.step);
        else if (key === 'cn_race') d = aud_cnRaceStep(m, sc.next, sc.step);
        else if (key === 'cn_menu') d = aud_cnCalmStep(m, sc.next, sc.step, false, m.buses.cn_menu, m.sends.cn_menu);
        else if (key === 'cn_finish') d = aud_cnFinishStep(m, sc.next, sc.step);
        else if (key === 'ar_race') d = aud_arRaceStep(m, sc.next, sc.step);
        else if (key === 'ar_menu') d = aud_arCalmStep(m, sc.next, sc.step, false, m.buses.ar_menu, m.sends.ar_menu);
        else if (key === 'ar_finish') d = aud_arFinishStep(m, sc.next, sc.step);
        else if (key === 'ru_race') d = aud_ruRaceStep(m, sc.next, sc.step);
        else if (key === 'ru_menu') d = aud_ruCalmStep(m, sc.next, sc.step, false, m.buses.ru_menu, m.sends.ru_menu);
        else d = aud_ruFinishStep(m, sc.next, sc.step);
      } catch (e) { d = 0.1; }
      sc.step++;
      sc.next += d;
    }
  }
}

function aud_applyMode(m, instant) {
  const ctx = m.ctx, now = ctx.currentTime, act = aud_activeKey(m);
  for (const k of AUD_MODES) {
    const on = k === act;
    const g = m.buses[k].gain;
    g.cancelScheduledValues(now);
    const lv = on ? 0.85 * (AUD_TRIM[k] || 1) : 0;
    if (instant) g.setValueAtTime(lv, now);
    else g.setTargetAtTime(lv, now, 0.25);
    if (!on) m.fadeEnd[k] = Math.max(m.fadeEnd[k], now + (instant ? 0 : AUD_FADE_SCHED));
  }
}

// ---------- public API ----------
function musicStart(m) {
  if (!m || m.failed) return;
  try {
    if (!m.ctx) {
      const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
      if (!AC) { m.failed = true; return; }
      m.ctx = new AC();
      aud_build(m);
      m.started = true;
      aud_applyMode(m, true);
      m.timer = setInterval(() => aud_tick(m), AUD_TICK);
    }
    if (m.ctx.state !== 'running') {
      const pr = m.ctx.resume();
      if (pr && pr.catch) pr.catch(() => {});
    }
  } catch (e) { m.failed = true; }
}

function musicSetMode(m, mode) {
  if (!m || AUD_MODES.indexOf(mode) < 0) return;
  if (m.mode === mode) return;
  m.mode = mode;
  m.sched[aud_activeKey(m)] = null; // restart the section/phrase from its beginning
  if (m.started) { try { aud_applyMode(m, false); } catch (e) { /* ignore */ } }
}

function musicSetTheme(m, themeId) {
  if (!m) return;
  const th = AUD_STYLE[themeId] ? themeId : 'default';
  if (m.theme === th) return;
  m.theme = th;
  m.sched[aud_activeKey(m)] = null;
  if (m.started) { try { aud_applyMode(m, false); } catch (e) { /* ignore */ } }
}

// ---- [orchestrator v6.10] engine sound: parts/audio_engine.js registers one maker; main.js calls musicEngine each frame.
// make(ctx, dest) -> { update(dt, info), stop() }. `dest` is the master gain, so M (mute) and the volume slider apply.
// info = { speed, maxSpeed, throttle, brake, nitro, airborne, surface, racing, menu }.
const AUD_ENG = { make: null, inst: null };
function audRegisterEngine(fn) { if (typeof fn === 'function') AUD_ENG.make = fn; }
function musicEngine(m, dt, info) {
  if (!m || !m.started || !m.ctx || !AUD_ENG.make) return;
  if (!AUD_ENG.inst) {
    try { AUD_ENG.inst = AUD_ENG.make(m.ctx, m.master); } catch (e) { console.error('engine sound failed', e); AUD_ENG.make = null; return; }
    if (!AUD_ENG.inst || typeof AUD_ENG.inst.update !== 'function') { AUD_ENG.make = null; return; }
  }
  try { AUD_ENG.inst.update(dt, info || {}); } catch (e) { /* never break the race loop */ }
}

function musicSetIntensity(m, x) {
  if (m) m.intensity = aud_clamp01(x);
}

function aud_applyVolume(m) {
  if (!m.started) return;
  m.master.gain.cancelScheduledValues(m.ctx.currentTime);
  m.master.gain.setTargetAtTime(m.muted ? 0 : m.vol, m.ctx.currentTime, 0.08);
}

function musicSetVolume(m, v) {
  if (!m) return;
  m.vol = aud_clamp01(v);
  aud_applyVolume(m);
}

function musicToggleMute(m) {
  if (!m) return false;
  m.muted = !m.muted;
  aud_applyVolume(m);
  return m.muted;
}

function musicCue(m, name) {
  if (!m || !m.started || m.failed || m.ctx.state !== 'running') return;
  const t = m.ctx.currentTime + 0.01, bus = m.cueBus;
  try {
    if (m.theme === 'greatwall' && aud_cnCue(m, name, t, bus)) return;
    if (m.theme === 'desert' && aud_arCue(m, name, t, bus)) return;
    if (m.theme === 'moscow_winter' && aud_ruCue(m, name, t, bus)) return;
    { const rg = AUD_REG[AUD_STYLE[m.theme]]; if (rg && rg.cue && rg.cue(m, name, t, bus)) return; } // v6
    { const xc = AUD_XCUE[m.theme]; if (xc && xc(m, name, t, bus)) return; } // v6.6
    if (name === 'count') {
      aud_tone(m, bus, { type: 'sine', f: 660, t, dur: 0.14, vol: 0.4, a: 0.005, r: 0.06 });
      aud_tone(m, bus, { type: 'square', f: 660, t, dur: 0.1, vol: 0.05, a: 0.005, r: 0.05, cut: 2500 });
    } else if (name === 'go') {
      aud_tone(m, bus, { type: 'sine', f: 880, f2: 1320, t, dur: 0.4, vol: 0.42, a: 0.005, r: 0.15 });
      aud_tone(m, bus, { type: 'sawtooth', f: 880, f2: 1320, t, dur: 0.35, vol: 0.06, a: 0.005, r: 0.12, cut: 4000 });
    } else if (name === 'lap') {
      aud_tone(m, bus, { type: 'sine', f: 784, t, dur: 0.14, vol: 0.32, a: 0.004, r: 0.25 });
      aud_tone(m, bus, { type: 'sine', f: 1568, t, dur: 0.1, vol: 0.08, a: 0.004, r: 0.2 });
      aud_tone(m, bus, { type: 'sine', f: 1047, t: t + 0.13, dur: 0.2, vol: 0.34, a: 0.004, r: 0.4 });
      aud_tone(m, bus, { type: 'sine', f: 2094, t: t + 0.13, dur: 0.15, vol: 0.08, a: 0.004, r: 0.3 });
    } else if (name === 'fail') { // v6.4: race failed (scene rule): a falling minor sting
      for (const [n, d] of [[67, 0], [63, 0.22], [60, 0.44], [55, 0.7]]) aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(n), f2: aud_mtof(n - 1), fd: 0.5, t: t + d, dur: 0.6, vol: 0.12, a: 0.01, r: 0.5, cut: 2200, cut2: 700 });
      aud_tone(m, bus, { type: 'sine', f: aud_mtof(36), f2: aud_mtof(31), fd: 1.4, t: t + 0.7, dur: 1.4, vol: 0.32, a: 0.02, r: 0.8 });
    } else if (name === 'finish') {
      for (const n of [72, 76, 79, 84]) aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(n), t, dur: 0.5, vol: 0.1, a: 0.008, r: 0.6, cut: 3500, cut2: 1200, det: 5 });
      aud_tone(m, bus, { type: 'sine', f: aud_mtof(48), t, dur: 0.6, vol: 0.3, a: 0.01, r: 0.4 });
    } else if (name === 'nitro') {
      aud_noise(m, bus, { t, dur: 0.6, f: 400, f2: 3500, q: 2, vol: 0.5, a: 0.08 });
      aud_noise(m, bus, { t, dur: 0.5, type: 'highpass', f: 2500, q: 0.5, vol: 0.12, a: 0.1 });
      aud_tone(m, bus, { type: 'sine', f: 120, f2: 420, t, dur: 0.5, vol: 0.2, a: 0.05, r: 0.1 });
    }
  } catch (e) { /* ignore */ }
}

// ================= GREAT WALL: Chinese-style score (D pentatonic) =================
const AUD_CN_STEP = 60 / 112 / 4;
const AUD_CN_MSTEP = 60 / 80 / 4;
const AUD_PENT = [0, 2, 4, 7, 9];
// scale index -> midi (idx 0 = D4)
function aud_pn(i) { return 62 + 12 * Math.floor(i / 5) + AUD_PENT[((i % 5) + 5) % 5]; }
const AUD_CN_ROOTS = [38, 38, 45, 40, 38, 47, 45, 40];
// motifs: [step, scaleIdx, lenSteps]
const AUD_CN_M = [
  [[0, 5, 4], [4, 4, 2], [6, 3, 2], [8, 2, 6], [14, 3, 2]],
  [[0, 3, 3], [3, 4, 1], [4, 5, 4], [8, 6, 4], [12, 5, 2], [14, 4, 2]],
  [[0, 6, 6], [6, 5, 2], [8, 4, 4], [12, 3, 2], [14, 2, 2]],
  [[0, 2, 4], [4, 3, 2], [6, 4, 2], [8, 5, 8]],
];
const AUD_CN_PHRASE = [0, 1, 0, 2, 1, 2, 0, 3];

// guzheng-like pluck: bright, fast decay; optional upward bend into the note
function aud_zheng(m, dest, t, midi, vol, bend) {
  const I = m.intensity, f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sawtooth', f: bend ? f * 0.94 : f, f2: bend ? f : 0, fd: 0.07, t, dur: 0.015, vol, a: 0.002, r: 0.55, cut: 5200 + I * 2500, cut2: 500, q: 1.2 });
  aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur: 0.01, vol: vol * 0.35, a: 0.002, r: 0.25 });
}
// ascending/descending gliss run of plucks (scale indices)
function aud_zhengRun(m, dest, t, from, n, dir, stepT, vol) {
  for (let k = 0; k < n; k++) aud_zheng(m, dest, t + k * stepT, aud_pn(from + dir * k), vol * (0.7 + 0.3 * k / n), false);
}
// erhu-like bowed lead with vibrato and portamento from the previous note
function aud_erhu(m, dest, t, midi, dur, vol) {
  const f = aud_mtof(midi), prev = m.cnPrev ? aud_mtof(m.cnPrev) : f;
  const I = m.intensity;
  aud_tone(m, dest, { type: 'sawtooth', f: prev, f2: f, fd: 0.08, t, dur, vol, a: 0.05, r: 0.15, cut: 1700 + I * 900, cut2: 1500, ft: 'bandpass', q: 1.1, vib: 22, vf: 5.5 });
  aud_tone(m, dest, { type: 'triangle', f: prev, f2: f, fd: 0.08, t, dur, vol: vol * 0.5, a: 0.05, r: 0.15, vib: 20, vf: 5.5 });
  m.cnPrev = midi;
}
// dizi-like flute: sine + breath noise, optional grace note
function aud_dizi(m, dest, t, midi, dur, vol, grace) {
  if (grace) aud_dizi(m, dest, t - 0.07, midi + (grace > 0 ? 2 : -2), 0.06, vol * 0.8, 0);
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sine', f, t, dur, vol, a: 0.03, r: 0.15, vib: 12, vf: 5 });
  aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur, vol: vol * 0.15, a: 0.03, r: 0.1 });
  aud_noise(m, dest, { t, dur: Math.min(dur, 0.5), f: f * 2, q: 7, vol: vol * 0.35, a: 0.03 });
}
function aud_tanggu(m, dest, t, vol) {
  aud_tone(m, dest, { type: 'sine', f: 130, f2: 55, t, dur: 0.2, vol, a: 0.002, r: 0.2 });
  aud_noise(m, dest, { t, dur: 0.06, type: 'lowpass', f: 700, q: 0.6, vol: vol * 0.35 });
}
function aud_wood(m, dest, t, vol, f) {
  aud_tone(m, dest, { type: 'triangle', f: f || 1100, f2: (f || 1100) * 0.7, t, dur: 0.015, vol, a: 0.001, r: 0.05 });
  aud_noise(m, dest, { t, dur: 0.01, f: 2500, q: 2, vol: vol * 0.25 });
}
function aud_cymbal(m, dest, t, vol, dur) {
  aud_noise(m, dest, { t, dur: dur || 0.22, type: 'highpass', f: 6500, q: 0.6, vol });
  aud_noise(m, dest, { t, dur: (dur || 0.22) * 0.6, f: 9500, q: 3, vol: vol * 0.6 });
}
function aud_gong(m, dest, t, vol) {
  const ratios = [1, 1.47, 2.09, 2.56, 3.83];
  for (let k = 0; k < ratios.length; k++) {
    aud_tone(m, dest, { type: 'sine', f: 98 * ratios[k], f2: 98 * ratios[k] * 0.985, fd: 3, t, dur: 0.02, vol: vol * (0.6 / (k + 1) + 0.08), a: 0.004, r: 3.2 - k * 0.4 });
  }
  aud_noise(m, dest, { t, dur: 1.4, type: 'lowpass', f: 3000, f2: 400, q: 0.5, vol: vol * 0.2, a: 0.15 });
}

function aud_cnRaceStep(m, t, s) {
  const bus = m.buses.cn_race, send = m.sends.cn_race;
  const bar = Math.floor(s / 16), p = s % 16;
  const sec = Math.floor(bar / 8) % 4, bi = bar % 8;
  const I = m.intensity, S = AUD_CN_STEP;
  const root = AUD_CN_ROOTS[bi];
  const full = sec === 0 || sec === 3;

  if (bi === 0 && p === 0) aud_gong(m, bus, t, sec === 2 ? 0.2 : 0.3);

  // percussion
  if (sec !== 2) {
    if (p === 0 || p === 8 || (p === 6 && bi % 2) || (p === 14 && bi % 4 === 3)) aud_tanggu(m, bus, t, p === 0 ? 0.9 : 0.7);
    if (p % 4 === 2) aud_wood(m, bus, t, 0.12, p === 2 ? 1100 : 900);
    if (p === 4 || p === 12) aud_cymbal(m, bus, t, 0.07, 0.18);
    if (I > 0.5 && p % 2 === 1) aud_wood(m, bus, t, 0.05 * I, 1600);
    if (bi === 7 && p >= 12) aud_tanggu(m, bus, t, 0.5);
  } else {
    if (p === 0 || p === 8) aud_tanggu(m, bus, t, 0.45);
    if (bi === 7 && p % 2 === 0) aud_tanggu(m, bus, t, 0.25 + p * 0.03);
    if (bi === 7 && p === 0) aud_noise(m, bus, { t, dur: 16 * S, f: 800, f2: 8000, q: 1.5, vol: 0.2, a: 16 * S * 0.9, rise: true });
  }

  // plucked bass (pipa-ish, low)
  if (sec !== 2 && p % 2 === 0) {
    const alt = (p === 6 || p === 14) ? 7 : 0;
    aud_tone(m, bus, { type: 'triangle', f: aud_mtof(root + alt), t, dur: 0.12, vol: 0.28, a: 0.004, r: 0.12, cut: 700 + I * 700 });
  } else if (sec === 2 && p === 0) {
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(root), t, dur: 16 * S - 0.1, vol: 0.3, a: 0.1, r: 0.4 });
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(root + 7), t, dur: 16 * S - 0.1, vol: 0.12, a: 0.3, r: 0.4 });
  }

  // guzheng arpeggio (8ths) or tremolo in breakdown
  const off = [0, 0, 3, 1, 0, 4, 3, 1][bi];
  const apat = [0, 2, 3, 2, 5, 3, 2, 3];
  if (sec !== 2) {
    if (p % 2 === 0 && !(sec === 0 && p >= 12 && bi % 4 === 3)) {
      aud_zheng(m, send, t, aud_pn(off + apat[p / 2]), sec === 1 ? 0.13 : 0.09, p === 0 && bi % 2 === 0);
    }
    if (sec !== 2 && p === 12 && bi % 4 === 3) aud_zhengRun(m, send, t, off, 4, 1, S, 0.12);
    if (sec === 1 && p % 2 === 1) aud_zheng(m, send, t, aud_pn(off + apat[(p - 1) / 2] + 2), 0.05, false);
  } else if (p % 2 === 0 && bi >= 4) {
    for (let k = 0; k < 2; k++) aud_zheng(m, send, t + k * S * 0.5, aud_pn(off + (bi % 2 ? 5 : 3)), 0.06, false); // tremolo
  } else if (p === 0 && bi < 4) {
    aud_zheng(m, send, t, aud_pn(off + 2), 0.12, true);
    aud_zhengRun(m, send, t + 4 * S, off + 5, 6, -1, S * 1.5, 0.08);
  }

  // melody
  const mo = AUD_CN_M[AUD_CN_PHRASE[bi]];
  for (let k = 0; k < mo.length; k++) {
    if (mo[k][0] !== p) continue;
    const idx = mo[k][1], len = mo[k][2] * S;
    if (full) aud_erhu(m, send, t, aud_pn(idx), len * 0.95, 0.2);
    if (sec === 1) aud_dizi(m, send, t, aud_pn(idx + 5), len * 0.9, 0.13, (k % 2) ? 1 : 0);
    if (sec === 3) aud_dizi(m, send, t + 0.02, aud_pn(idx + 5), len * 0.6, 0.07, 0);
    if (I > 0.6 && sec === 0) aud_zheng(m, send, t, aud_pn(idx + 5), 0.05 * I, false);
  }
  // drone pad on 2-bar boundaries (D + A)
  if (p === 0 && bi % 2 === 0) {
    const pv = (sec === 1 || sec === 2) ? 0.05 : 0.03;
    for (const n of [root + 12, root + 19]) aud_tone(m, bus, { type: 'triangle', f: aud_mtof(n), t, dur: 32 * S - 0.2, vol: pv, a: 0.6, r: 0.8, vib: 6, vf: 4 });
  }
  return S;
}

function aud_cnCalmStep(m, t, s, bright, bus, send) {
  const bar = Math.floor(s / 16), p = s % 16, S = AUD_CN_MSTEP;
  const roots = [38, 45, 40, 38], root = roots[Math.floor(bar / 2) % 4];
  const off = [0, 3, 1, 0][Math.floor(bar / 2) % 4] + (bright ? 5 : 0);
  if (bar % 8 === 0 && p === 0) aud_gong(m, bus, t, bright ? 0.2 : 0.15);
  if (p === 0 && bar % 2 === 0) {
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(root), t, dur: 32 * S - 0.2, vol: 0.2, a: 0.6, r: 1 });
    aud_tone(m, bus, { type: 'triangle', f: aud_mtof(root + 19), t, dur: 32 * S - 0.2, vol: 0.035, a: 1, r: 1, vib: 8, vf: 4 });
  }
  if (p % 2 === 0) {
    const pat = [0, 2, 3, 2, 4, 3, 2, 1];
    if (!(bar % 4 === 3 && p >= 8)) aud_zheng(m, send, t, aud_pn(off + pat[(p / 2) % 8] + (bright ? 0 : 0)), bright ? 0.1 : 0.09, p === 0);
  }
  if (bar % 4 === 3 && p === 8) aud_zhengRun(m, send, t, off, 8, 1, S * 0.5, 0.1);
  // dizi / erhu melody: long notes
  if (bar % 2 === 1 && p === 0) {
    const mo = AUD_CN_M[AUD_CN_PHRASE[(bar >> 1) % 8]];
    for (let k = 0; k < mo.length; k += 1) {
      if (k % 2 && !bright) continue;
      const tt = t + mo[k][0] * S, len = mo[k][2] * S;
      if (bright) aud_erhu(m, send, tt, aud_pn(mo[k][1]), len * 0.95, 0.16);
      else aud_dizi(m, send, tt, aud_pn(mo[k][1] + 5), len * 1.2, 0.12, k === 2 ? 1 : 0);
    }
  }
  if (bright && p % 8 === 4) aud_wood(m, bus, t, 0.05, 900);
  return S;
}

function aud_cnFinishStep(m, t, s) {
  const bus = m.buses.cn_finish, send = m.sends.cn_finish, S = AUD_CN_STEP;
  if (s >= 32) return aud_cnCalmStep(m, t, s - 32, true, bus, send);
  if (s < 16) {
    if (s === 0) { aud_gong(m, bus, t, 0.3); aud_erhu(m, send, t, aud_pn(0), 16 * S * 0.9, 0.2); m.cnPrev = aud_pn(2); }
    if (s === 8) aud_erhu(m, send, t, aud_pn(5), 8 * S * 0.95, 0.2);
    if (s % 2 === 0) aud_zheng(m, send, t, aud_pn(s / 2), 0.1 + s * 0.004, false);
    if (s % 2 === 1) aud_zheng(m, send, t, aud_pn((s - 1) / 2 + 4), 0.04, false);
    if (s % 4 === 0) aud_tanggu(m, bus, t, 0.8);
    if (s >= 8 && s % 2 === 0) aud_tanggu(m, bus, t, 0.35);
    if (s % 4 === 2) aud_wood(m, bus, t, 0.12);
    if (s === 12) aud_cymbal(m, bus, t, 0.1, 0.4);
  } else if (s === 16) {
    aud_gong(m, bus, t, 0.4);
    aud_tanggu(m, bus, t, 1);
    aud_cymbal(m, bus, t, 0.14, 1.0);
    for (const i of [0, 3, 5, 8]) aud_zheng(m, send, t + i * 0.012, aud_pn(i), 0.14, false);
    aud_zhengRun(m, send, t + 0.15, 0, 10, 1, 0.05, 0.1);
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(38), t, dur: 1.8, vol: 0.32, a: 0.02, r: 0.8 });
    aud_tone(m, bus, { type: 'triangle', f: aud_mtof(57), t, dur: 1.6, vol: 0.08, a: 0.05, r: 1, vib: 8 });
    m.cnPrev = aud_pn(8);
    aud_erhu(m, send, t, aud_pn(5), 1.7, 0.2);
    aud_dizi(m, send, t + 0.1, aud_pn(10), 1.4, 0.12, 1);
  }
  return S;
}

// cue timbres for the Great Wall theme; returns true when handled
function aud_cnCue(m, name, t, bus) {
  if (name === 'count') { aud_wood(m, bus, t, 0.5, 1000); return true; }
  if (name === 'go') { aud_gong(m, bus, t, 0.35); aud_wood(m, bus, t, 0.35, 1500); aud_zheng(m, bus, t, 81, 0.2, true); return true; }
  if (name === 'lap') { aud_zheng(m, bus, t, aud_pn(5), 0.3, false); aud_zheng(m, bus, t + 0.13, aud_pn(8), 0.3, false); return true; }
  if (name === 'finish') {
    aud_gong(m, bus, t, 0.45);
    for (const i of [0, 3, 5, 7]) aud_zheng(m, bus, t + i * 0.015, aud_pn(i + 5), 0.2, false);
    aud_tanggu(m, bus, t, 0.8);
    return true;
  }
  return false; // 'nitro' keeps the whoosh
}
