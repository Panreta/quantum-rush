// audio_alien.js (v6.6): creature sounds for the Alien Pass map (the map keeps its synthwave music).
// Cues (sent by scene_alien.js through fx.cue): 'alnCrush0'..'alnCrush3' = a nitro crush of creature type k
// (wet crunch + squelch + a type-specific death shriek), 'alnBlock0'..'alnBlock3' = a blocked creature recoiling and
// screeching. All private names use the aud_aln prefix; the public effect is the audRegisterCues call at the bottom.

function aud_alnCrunch(m, bus, t, v) { // bones and chitin cracking: a fast burst of sharp clicks over a body thud
  aud_tone(m, bus, { type: 'sine', f: 120, f2: 38, fd: 0.18, t, dur: 0.06, vol: v * 0.9, a: 0.002, r: 0.2 });
  aud_noise(m, bus, { t, dur: 0.09, type: 'lowpass', f: 900, q: 0.8, vol: v * 0.6 });
  for (let k = 0; k < 8; k++) {
    const dt = k * 0.016 + Math.random() * 0.012;
    aud_noise(m, bus, { t: t + dt, dur: 0.012 + Math.random() * 0.012, f: 1400 + Math.random() * 2600, q: 3 + Math.random() * 4, vol: v * (0.55 - k * 0.04) });
  }
}
function aud_alnSquelch(m, bus, t, v, len) { // wet tearing: a swept narrow band of noise + gurgling bubbles
  const L = len || 0.35;
  aud_noise(m, bus, { t, dur: L, f: 2600, f2: 260, q: 5, vol: v * 0.7, a: 0.01 });
  aud_noise(m, bus, { t: t + 0.03, dur: L * 0.8, type: 'lowpass', f: 700, f2: 180, q: 3, vol: v * 0.45 });
  for (let k = 0; k < 6; k++) {
    const tt = t + 0.04 + k * L / 7 + Math.random() * 0.02, f = 180 + Math.random() * 260;
    aud_tone(m, bus, { type: 'sine', f: f * 1.8, f2: f, fd: 0.04, t: tt, dur: 0.03, vol: v * 0.35, a: 0.003, r: 0.04 });
  }
}
function aud_alnShriek(m, bus, t, v, f0, f1, f2, dur, q) { // a throat shriek: buzzy source through a moving formant, vibrato
  aud_tone(m, bus, { type: 'sawtooth', f: f0, f2: f1, fd: dur * 0.3, t, dur: dur * 0.35, vol: v, a: 0.01, r: 0.05, cut: f1 * 2, cut2: f1 * 1.2, q: q || 4, vib: 60, vf: 23 });
  aud_tone(m, bus, { type: 'sawtooth', f: f1, f2: f2, fd: dur * 0.65, t: t + dur * 0.33, dur: dur * 0.62, vol: v * 0.9, a: 0.02, r: 0.12, cut: f1 * 1.8, cut2: f2 * 1.5, q: q || 4, vib: 90, vf: 17 });
  aud_tone(m, bus, { type: 'square', f: f1 * 1.02, f2: f2 * 1.03, fd: dur, t: t + 0.02, dur: dur * 0.9, vol: v * 0.18, a: 0.02, r: 0.1, cut: 3000, q: 1, vib: 70, vf: 29 });
  aud_noise(m, bus, { t, dur: dur * 0.8, type: 'highpass', f: 3500, q: 0.7, vol: v * 0.35, a: 0.02 });
}
function aud_alnPop(m, bus, t, v) { // a sac bursting
  aud_tone(m, bus, { type: 'sine', f: 700, f2: 70, fd: 0.07, t, dur: 0.05, vol: v, a: 0.001, r: 0.08 });
  aud_noise(m, bus, { t, dur: 0.05, f: 1200, q: 1, vol: v * 0.7 });
}
function aud_alnChitter(m, bus, t, v, n, f) { // rapid mandible clicks
  for (let k = 0; k < n; k++) aud_noise(m, bus, { t: t + k * 0.028, dur: 0.01, f: f * (0.85 + Math.random() * 0.3), q: 8, vol: v * (1 - k / n * 0.5) });
}
function aud_alnHiss(m, bus, t, v, dur) { aud_noise(m, bus, { t, dur, type: 'highpass', f: 2800, f2: 5000, q: 0.8, vol: v, a: dur * 0.3 }); }
function aud_alnGrowl(m, bus, t, v, f, dur) {
  aud_tone(m, bus, { type: 'sawtooth', f, f2: f * 0.7, fd: dur, t, dur, vol: v, a: 0.02, r: 0.1, cut: f * 5, cut2: f * 2, q: 5, vib: 120, vf: 31 });
  aud_tone(m, bus, { type: 'sawtooth', f: f * 1.5, f2: f * 1.1, fd: dur, t, dur: dur * 0.9, vol: v * 0.5, a: 0.02, r: 0.1, cut: f * 6, q: 3, vib: 80, vf: 27 });
}

function aud_alnPortalHum(m, bus, t, lvl) { // a throbbing alien drone (one ~1.1 s cell; louder when closer)
  const v = [0, 0.035, 0.06, 0.09][lvl] || 0.04;
  aud_tone(m, bus, { type: 'sawtooth', f: 55, t, dur: 1.0, vol: v, a: 0.25, r: 0.25, cut: 420, cut2: 260, q: 6, vib: 25, vf: 6 });
  aud_tone(m, bus, { type: 'sine', f: 110.5, t, dur: 1.0, vol: v * 0.8, a: 0.25, r: 0.25, vib: 12, vf: 3.1 });
  aud_tone(m, bus, { type: 'triangle', f: 331, f2: 349, fd: 1.0, t, dur: 0.9, vol: v * 0.35, a: 0.3, r: 0.25, vib: 30, vf: 7.3 });
}
function aud_alnPortalWhoosh(m, bus, t) { // through the event horizon: a rising suck-in, a bright snap, a falling exhale
  aud_noise(m, bus, { t, dur: 0.28, f: 300, f2: 4200, q: 3, vol: 0.4, a: 0.2, rise: true });
  aud_tone(m, bus, { type: 'sawtooth', f: 90, f2: 1400, fd: 0.28, t, dur: 0.28, vol: 0.12, a: 0.05, r: 0.05, cut: 2500, q: 4 });
  aud_tone(m, bus, { type: 'sine', f: 1760, f2: 880, fd: 0.12, t: t + 0.28, dur: 0.1, vol: 0.18, a: 0.002, r: 0.25 });
  aud_tone(m, bus, { type: 'sine', f: 2637, t: t + 0.28, dur: 0.05, vol: 0.08, a: 0.002, r: 0.3 });
  aud_noise(m, bus, { t: t + 0.3, dur: 0.6, f: 3500, f2: 250, q: 2, vol: 0.28, a: 0.01 });
  aud_tone(m, bus, { type: 'sine', f: 70, f2: 38, fd: 0.4, t: t + 0.28, dur: 0.12, vol: 0.4, a: 0.003, r: 0.3 });
}
function aud_alnCues(m, name, t, bus) {
  if (typeof name !== 'string' || name.indexOf('aln') !== 0) return false;
  const k = +name.slice(-1) || 0;
  if (name === 'alnPortal') { aud_alnPortalWhoosh(m, bus, t); return true; }
  if (name.indexOf('alnHum') === 0) { aud_alnPortalHum(m, bus, t, k); return true; }
  if (name.indexOf('alnCrush') === 0) {
    aud_alnCrunch(m, bus, t, 0.5);
    if (k === 0) { // bloater: the sac pops, then a gargled death bubble
      aud_alnPop(m, bus, t + 0.01, 0.55); aud_alnSquelch(m, bus, t + 0.05, 0.5, 0.45);
      aud_alnShriek(m, bus, t + 0.08, 0.16, 520, 760, 210, 0.6, 6);
    } else if (k === 1) { // slug: ribs snap, a long wet tear, a deep dying roar
      aud_alnCrunch(m, bus, t + 0.06, 0.4); aud_alnSquelch(m, bus, t + 0.04, 0.55, 0.6);
      aud_alnGrowl(m, bus, t + 0.05, 0.2, 110, 0.7); aud_alnShriek(m, bus, t + 0.1, 0.1, 300, 420, 120, 0.7, 5);
    } else if (k === 2) { // brood sac: bursts, larvae squeal
      aud_alnPop(m, bus, t, 0.6); aud_alnSquelch(m, bus, t + 0.03, 0.5, 0.4); aud_alnHiss(m, bus, t, 0.18, 0.5);
      for (let j = 0; j < 7; j++) aud_tone(m, bus, { type: 'square', f: 2200 + Math.random() * 1600, f2: 1400 + Math.random() * 800, fd: 0.12, t: t + 0.08 + j * 0.05 + Math.random() * 0.03, dur: 0.07, vol: 0.05, a: 0.004, r: 0.05, cut: 5000, q: 2, vib: 50, vf: 40 });
    } else { // eye spider: a piercing screech, legs snapping
      aud_alnChitter(m, bus, t, 0.35, 7, 3200); aud_alnSquelch(m, bus, t + 0.03, 0.4, 0.3);
      aud_alnShriek(m, bus, t + 0.02, 0.17, 1500, 2400, 700, 0.55, 7);
    }
    return true;
  }
  if (name.indexOf('alnBlock') === 0) { // recoil: a thud on the flesh and an angry screech
    aud_tone(m, bus, { type: 'sine', f: 90, f2: 45, fd: 0.12, t, dur: 0.05, vol: 0.45, a: 0.002, r: 0.12 });
    aud_noise(m, bus, { t, dur: 0.08, type: 'lowpass', f: 600, q: 1, vol: 0.3 });
    if (k === 0) { aud_alnShriek(m, bus, t + 0.03, 0.13, 640, 900, 520, 0.35, 6); aud_alnSquelch(m, bus, t, 0.25, 0.2); }
    else if (k === 1) { aud_alnGrowl(m, bus, t + 0.02, 0.18, 130, 0.45); aud_alnHiss(m, bus, t, 0.12, 0.3); }
    else if (k === 2) { aud_alnHiss(m, bus, t, 0.2, 0.4); aud_alnSquelch(m, bus, t, 0.3, 0.25); }
    else { aud_alnChitter(m, bus, t, 0.3, 9, 3600); aud_alnShriek(m, bus, t + 0.05, 0.12, 1800, 2600, 1500, 0.3, 7); }
    return true;
  }
  return false;
}

audRegisterCues('alien', aud_alnCues);
