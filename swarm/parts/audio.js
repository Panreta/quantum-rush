// audio.js: procedural synthwave music + cues (Web Audio). Public: createMusic, musicStart, musicSetMode,
// musicSetIntensity, musicSetVolume, musicToggleMute, musicCue. Everything else is aud_/AUD_ prefixed.
const AUD_LOOK = 0.12;
const AUD_TICK = 25;
const AUD_MODES = ['menu', 'race', 'finish'];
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
    mode: 'menu', vol: 0.6, muted: false, intensity: 0, started: false, failed: false,
    fadeEnd: { menu: 0, race: 0, finish: 0 }, sched: {}, voices: 0,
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
  const ctx = m.ctx, t = o.t, a = o.a || 0.005, r = o.r || 0.05, vol = o.vol;
  const osc = ctx.createOscillator();
  osc.type = o.type || 'sine';
  osc.frequency.setValueAtTime(o.f, t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + o.dur);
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
    f.type = 'lowpass'; f.Q.value = o.q || 0.7;
    f.frequency.setValueAtTime(o.cut, t);
    if (o.cut2) f.frequency.exponentialRampToValueAtTime(o.cut2, t + o.dur);
    g.connect(f); out = f; nodes.push(f);
  }
  out.connect(dest);
  osc.start(t);
  osc.stop(t + o.dur + r + 0.05);
  aud_release(m, nodes);
}

// o: t, dur, vol, a, type(filter), f, f2, q
function aud_noise(m, dest, o) {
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
function aud_alive(m, mode, now) { return m.mode === mode || m.fadeEnd[mode] > now; }

function aud_tick(m) {
  const ctx = m.ctx;
  if (!ctx || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  for (const mode of AUD_MODES) {
    let sc = m.sched[mode];
    if (!aud_alive(m, mode, now)) { m.sched[mode] = null; continue; }
    if (!sc) sc = m.sched[mode] = { next: now + 0.06, step: 0 };
    if (sc.next < now - 0.2) sc.next = now + 0.03;
    let guard = 0;
    while (sc.next < now + AUD_LOOK && guard++ < 16) {
      let d;
      try {
        if (mode === 'race') d = aud_raceStep(m, sc.next, sc.step);
        else if (mode === 'menu') d = aud_calmStep(m, sc.next, sc.step, false, m.buses.menu, m.sends.menu);
        else d = aud_finishStep(m, sc.next, sc.step);
      } catch (e) { d = 0.1; }
      sc.step++;
      sc.next += d;
    }
  }
}

function aud_applyMode(m, instant) {
  const ctx = m.ctx, now = ctx.currentTime;
  for (const k of AUD_MODES) {
    const on = k === m.mode;
    const g = m.buses[k].gain;
    g.cancelScheduledValues(now);
    if (instant) {
      g.setValueAtTime(on ? 0.85 : 0, now);
    } else {
      g.setTargetAtTime(on ? 0.85 : 0, now, 0.25);
    }
    if (!on) m.fadeEnd[k] = Math.max(m.fadeEnd[k], now + (instant ? 0 : 1.6));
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
  m.sched[mode] = null; // restart the section/phrase from its beginning
  if (m.started) { try { aud_applyMode(m, false); } catch (e) { /* ignore */ } }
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
