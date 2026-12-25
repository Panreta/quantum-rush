// audio_greatwall.js (v6.7): smash sounds for the Great Wall crashables (the map keeps its Chinese-style score).
// Cues sent by scene_greatwall.js through fx.cue: 'gwSmash0' terracotta warriors, 'gwSmash1' lantern rack,
// 'gwSmash2' porcelain vases, 'gwSmash3' firework crates. Private names use the aud_gw prefix.

function aud_gwCrack(m, bus, t, v, n, f0, f1, gap) {
  for (let k = 0; k < n; k++) aud_noise(m, bus, { t: t + k * (gap || 0.014) + Math.random() * 0.01, dur: 0.01 + Math.random() * 0.016, f: f0 + Math.random() * (f1 - f0), q: 3 + Math.random() * 5, vol: v * (1 - k / n * 0.6) });
}
function aud_gwPing(m, bus, t, f, v, r) { // a ceramic / glassy ring: inharmonic partials
  aud_tone(m, bus, { type: 'sine', f, t, dur: 0.006, vol: v, a: 0.001, r: r || 0.18 });
  aud_tone(m, bus, { type: 'sine', f: f * 2.32, t, dur: 0.004, vol: v * 0.45, a: 0.001, r: (r || 0.18) * 0.6 });
  aud_tone(m, bus, { type: 'sine', f: f * 3.9, t, dur: 0.003, vol: v * 0.2, a: 0.001, r: (r || 0.18) * 0.35 });
}
function aud_gwBang(m, bus, t, v) { // a firework shell: low boom + crackle tail
  aud_tone(m, bus, { type: 'sine', f: 90, f2: 35, fd: 0.3, t, dur: 0.08, vol: v, a: 0.002, r: 0.35 });
  aud_noise(m, bus, { t, dur: 0.35, type: 'lowpass', f: 1200, f2: 200, q: 0.7, vol: v * 0.8 });
  for (let k = 0; k < 14; k++) aud_noise(m, bus, { t: t + 0.15 + k * 0.045 + Math.random() * 0.03, dur: 0.008, f: 2500 + Math.random() * 4000, q: 2, vol: v * 0.3 * (1 - k / 16) });
}
function aud_gwCues(m, name, t, bus) {
  if (typeof name !== 'string' || name.indexOf('gwSmash') !== 0) return false;
  const k = +name.slice(-1) || 0;
  aud_tone(m, bus, { type: 'sine', f: 105, f2: 40, fd: 0.15, t, dur: 0.05, vol: 0.5, a: 0.002, r: 0.16 }); // impact thump
  if (k === 0) { // terracotta: fired clay cracking apart, heavy pieces thudding down
    aud_noise(m, bus, { t, dur: 0.28, f: 1100, f2: 400, q: 1.2, vol: 0.45 });
    aud_gwCrack(m, bus, t + 0.01, 0.4, 12, 900, 2800);
    for (let j = 0; j < 4; j++) aud_gwPing(m, bus, t + 0.05 + j * 0.05, 900 + Math.random() * 700, 0.06, 0.1);
    for (let j = 0; j < 3; j++) aud_tone(m, bus, { type: 'sine', f: 140, f2: 60, fd: 0.08, t: t + 0.35 + j * 0.12, dur: 0.03, vol: 0.2, a: 0.002, r: 0.1 });
  } else if (k === 1) { // lanterns: lacquered wood snapping, paper tearing, a fizz of sparks
    aud_gwCrack(m, bus, t, 0.42, 7, 700, 2200, 0.02);
    aud_noise(m, bus, { t: t + 0.02, dur: 0.4, type: 'highpass', f: 2200, f2: 4500, q: 0.8, vol: 0.25, a: 0.03 });
    for (let j = 0; j < 10; j++) aud_noise(m, bus, { t: t + 0.1 + j * 0.04 + Math.random() * 0.02, dur: 0.006, f: 4000 + Math.random() * 3000, q: 3, vol: 0.12 });
  } else if (k === 2) { // porcelain: a bright shatter and a rain of tinkling shards
    aud_noise(m, bus, { t, dur: 0.12, type: 'highpass', f: 3500, q: 0.7, vol: 0.4 });
    aud_gwCrack(m, bus, t, 0.35, 14, 3000, 8000, 0.01);
    for (let j = 0; j < 12; j++) aud_gwPing(m, bus, t + 0.03 + j * 0.03 + Math.random() * 0.03, 2200 + Math.random() * 3800, 0.07, 0.22);
  } else { // firework crates: splintering crate, rockets whistling up, shells bursting
    aud_gwCrack(m, bus, t, 0.4, 8, 800, 2600, 0.018);
    for (let j = 0; j < 4; j++) {
      const tt = t + 0.05 + j * 0.09;
      aud_tone(m, bus, { type: 'sine', f: 900 + j * 80, f2: 2600 + j * 200, fd: 0.7, t: tt, dur: 0.7, vol: 0.06, a: 0.02, r: 0.05 });
      aud_noise(m, bus, { t: tt, dur: 0.6, f: 3000, q: 1, vol: 0.05, a: 0.05 });
      aud_gwBang(m, bus, tt + 0.85 + Math.random() * 0.15, 0.38);
    }
  }
  return true;
}

audRegisterCues('greatwall', aud_gwCues);
