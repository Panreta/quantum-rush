// audio_desert.js (v6.7): smash sounds for the desert crashables (the map keeps its Arabic score).
// Cues sent by scene_desert.js through fx.cue: 'desSmash0'..'desSmash3' = smashed with nitro, 'desBump0'..'desBump3' = hit
// without nitro (softer). 0 cactus, 1 amphorae, 2 spice stall, 3 sandstone statue. Private names use the aud_des prefix.

function aud_desThud(m, bus, t, v, f) { // body of the impact
  aud_tone(m, bus, { type: 'sine', f: f * 2.4, f2: f, fd: 0.12, t, dur: 0.05, vol: v, a: 0.002, r: 0.2 });
  aud_noise(m, bus, { t, dur: 0.12, type: 'lowpass', f: 1200, f2: 300, q: 0.8, vol: v * 0.6 });
}
function aud_desSquish(m, bus, t, v) { // wet pulp tearing (cactus)
  aud_noise(m, bus, { t, dur: 0.28, f: 2200, f2: 300, q: 4, vol: v * 0.6, a: 0.01 });
  for (let k = 0; k < 5; k++) { const f = 220 + Math.random() * 300; aud_tone(m, bus, { type: 'sine', f: f * 1.7, f2: f, fd: 0.04, t: t + 0.03 + k * 0.04, dur: 0.03, vol: v * 0.3, a: 0.003, r: 0.04 }); }
}
function aud_desClay(m, bus, t, v, n) { // terracotta shattering: short resonant knocks
  for (let k = 0; k < n; k++) {
    const tt = t + k * 0.025 + Math.random() * 0.02, f = 500 + Math.random() * 1400;
    aud_tone(m, bus, { type: 'triangle', f, f2: f * 0.8, t: tt, dur: 0.01, vol: v * (0.4 - k * 0.02), a: 0.001, r: 0.08 });
    aud_noise(m, bus, { t: tt, dur: 0.02, f: f * 2, q: 5, vol: v * 0.25 });
  }
}
function aud_desWood(m, bus, t, v) { // planks snapping
  for (let k = 0; k < 4; k++) aud_noise(m, bus, { t: t + k * 0.035 + Math.random() * 0.015, dur: 0.03, f: 700 + Math.random() * 900, q: 2, vol: v * 0.5 });
}
function aud_desWhoosh(m, bus, t, v, dur) { aud_noise(m, bus, { t, dur, type: 'bandpass', f: 500, f2: 2500, q: 0.9, vol: v, a: dur * 0.2 }); }
function aud_desRumble(m, bus, t, v) { // stone breaking + sand sliding
  aud_noise(m, bus, { t, dur: 0.5, type: 'lowpass', f: 500, f2: 150, q: 0.7, vol: v * 0.7 });
  for (let k = 0; k < 6; k++) aud_noise(m, bus, { t: t + k * 0.05 + Math.random() * 0.03, dur: 0.04, f: 400 + Math.random() * 900, q: 2, vol: v * 0.35 });
  aud_noise(m, bus, { t: t + 0.1, dur: 0.6, type: 'highpass', f: 2500, q: 0.5, vol: v * 0.15, a: 0.1 });
}

function aud_desCues(m, name, t, bus) {
  const sm = name.indexOf('desSmash') === 0, bp = name.indexOf('desBump') === 0;
  if (!sm && !bp) return false;
  const k = +name.slice(sm ? 8 : 7) || 0, v = sm ? 1 : 0.55;
  if (k === 0) { aud_desThud(m, bus, t, 0.4 * v, 70); aud_desSquish(m, bus, t + 0.01, 0.5 * v); }
  else if (k === 1) { aud_desThud(m, bus, t, 0.35 * v, 90); aud_desClay(m, bus, t + 0.01, 0.8 * v, sm ? 12 : 6); }
  else if (k === 2) { aud_desThud(m, bus, t, 0.45 * v, 65); aud_desWood(m, bus, t + 0.01, 0.8 * v); aud_desWhoosh(m, bus, t + 0.04, 0.22 * v, 0.6); }
  else { aud_desThud(m, bus, t, 0.6 * v, 50); aud_desRumble(m, bus, t + 0.01, 0.7 * v); }
  if (sm) aud_noise(m, bus, { t, dur: 0.45, type: 'lowpass', f: 600, f2: 2600, q: 1, vol: 0.16, a: 0.02 }); // the nitro rushes through it
  return true;
}

audRegisterCues('desert', aud_desCues);
