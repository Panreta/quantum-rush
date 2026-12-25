// audio_moscow_winter.js (v6.7 follow-up): crash sounds for the Moscow Winter crashables (the map keeps its Russian music).
// Cues sent by scene_moscow_winter.js through fx.cue: 'mosSmash0'..'mosSmash5' = smashed with nitro, 'mosBump0'..'mosBump5'
// = crashed without nitro (same sound, quieter). Kinds: 0 snowman, 1 matryoshka, 2 ice sculpture, 3 samovar stall,
// 4 firewood stack, 5 snowy crates. Private names use the aud_mos prefix; the public effect is the audRegisterCues call.

function aud_mosThud(m, bus, t, v) {
  aud_tone(m, bus, { type: 'sine', f: 125, f2: 40, fd: 0.16, t, dur: 0.05, vol: v * 0.9, a: 0.002, r: 0.18 });
  aud_noise(m, bus, { t, dur: 0.08, type: 'lowpass', f: 1000, q: 0.7, vol: v * 0.5 });
}
function aud_mosPowder(m, bus, t, v, len) {   // a soft burst of snow: muffled crunch + powdery hiss
  aud_noise(m, bus, { t, dur: len || 0.45, type: 'lowpass', f: 2200, f2: 400, q: 0.6, vol: v * 0.45, a: 0.008 });
  for (let k = 0; k < 6; k++) aud_noise(m, bus, { t: t + k * 0.03 + Math.random() * 0.02, dur: 0.025, f: 2500 + Math.random() * 2500, q: 2, vol: v * 0.16 });
  aud_noise(m, bus, { t: t + 0.06, dur: 0.5, f: 6000, f2: 3000, q: 0.7, vol: v * 0.1, a: 0.06 });
}
function aud_mosWood(m, bus, t, v, n) {      // splintering planks / logs: a run of dry knocks
  for (let k = 0; k < n; k++) {
    const tt = t + 0.01 + k * 0.03 + Math.random() * 0.03, f = 600 + Math.random() * 1600;
    aud_noise(m, bus, { t: tt, dur: 0.02 + Math.random() * 0.02, f, q: 5 + Math.random() * 4, vol: v * (0.5 - k * 0.03) });
    aud_tone(m, bus, { type: 'triangle', f: f * 0.22, f2: f * 0.15, fd: 0.05, t: tt, dur: 0.01, vol: v * 0.2, a: 0.001, r: 0.06 });
  }
}
function aud_mosChime(m, bus, t, v, freqs, gap) {   // glassy tinkles (ice) / brass ring (samovar)
  freqs.forEach((f, k) => {
    aud_tone(m, bus, { type: 'sine', f, t: t + k * gap, dur: 0.01, vol: v, a: 0.001, r: 0.35 });
    aud_tone(m, bus, { type: 'sine', f: f * 2.76, t: t + k * gap, dur: 0.005, vol: v * 0.3, a: 0.001, r: 0.12 });
  });
}
function aud_mosCue(m, name, t, bus) {
  const smash = name.indexOf('mosSmash') === 0;
  if (!smash && name.indexOf('mosBump') !== 0) return false;
  const k = +name.slice(smash ? 8 : 7), v = smash ? 1 : 0.6;
  aud_mosThud(m, bus, t, v * 0.8);
  if (k === 0) {        // snowman: powder burst + a comic falling "whee" of the hat
    aud_mosPowder(m, bus, t, v, 0.5);
    aud_tone(m, bus, { type: 'triangle', f: 900, f2: 300, fd: 0.35, t: t + 0.05, dur: 0.3, vol: v * 0.06, a: 0.01, r: 0.06 });
  } else if (k === 1) { // matryoshka: hollow wooden clonks of the dolls inside
    aud_mosWood(m, bus, t, v * 0.6, 3);
    for (let j = 0; j < 4; j++) aud_tone(m, bus, { type: 'sine', f: 420 + j * 90, f2: 300 + j * 70, fd: 0.06, t: t + 0.06 + j * 0.09, dur: 0.03, vol: v * 0.28, a: 0.002, r: 0.12 });
  } else if (k === 2) { // ice sculpture: crack + shattering tinkles
    aud_noise(m, bus, { t, dur: 0.05, type: 'highpass', f: 2500, q: 0.6, vol: v * 0.6 });
    const fs = []; for (let j = 0; j < 9; j++) fs.push(2200 + Math.random() * 3200);
    aud_mosChime(m, bus, t + 0.03, v * 0.09, fs, 0.035);
  } else if (k === 3) { // samovar stall: brass clang, cups clattering, a splash of tea
    aud_mosChime(m, bus, t, v * 0.16, [440, 663, 991], 0.004);
    aud_mosWood(m, bus, t + 0.02, v * 0.6, 4);
    aud_noise(m, bus, { t: t + 0.08, dur: 0.35, f: 1600, f2: 500, q: 0.7, vol: v * 0.22, a: 0.02 });
  } else if (k === 4) { // firewood: rolling, knocking logs
    aud_mosWood(m, bus, t, v, 10);
    for (let j = 0; j < 3; j++) aud_tone(m, bus, { type: 'sine', f: 160 - j * 15, f2: 90, fd: 0.07, t: t + 0.1 + j * 0.12, dur: 0.04, vol: v * 0.3, a: 0.002, r: 0.1 });
  } else {              // snowy crates: splintering wood under a powder burst
    aud_mosWood(m, bus, t, v, 8);
    aud_mosPowder(m, bus, t + 0.02, v * 0.7, 0.4);
  }
  return true;
}

audRegisterCues('moscow_winter', aud_mosCue);
