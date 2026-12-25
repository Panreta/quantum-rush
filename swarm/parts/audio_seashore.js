// audio_seashore.js (v6, Trial 09): "Seashore" surf / calypso score. Original melodies.
// Race: 152 BPM surf drive in A major (twangy tremolo surf guitar, steel pan, ukulele chop, surf drums, bongos, shaker).
// Menu: relaxed 92 BPM island strum in D major (ukulele + steel pan) over ocean waves and gull cries.
// Finish: steel-pan fanfare, then the island strum, brighter. Everything top-level is prefixed aud_sea / AUD_SEA.
const AUD_SEA_STEP = 60 / 152 / 4;
const AUD_SEA_MSTEP = 60 / 92 / 4;
// chords: bass root + ukulele voicing (re-entrant G-C-E-A strings) + steel-pan comp notes
const AUD_SEA_CH = {
  A: { r: 45, u: [69, 61, 64, 69], p: [73, 76] }, D: { r: 50, u: [69, 62, 66, 69], p: [74, 78] },
  E: { r: 40, u: [71, 64, 68, 71], p: [76, 80] }, Fm: { r: 42, u: [69, 61, 66, 69], p: [73, 78] },
  Bm: { r: 47, u: [71, 62, 66, 71], p: [74, 78] }, G: { r: 43, u: [67, 62, 67, 71], p: [71, 74] },
  Em: { r: 40, u: [67, 64, 67, 71], p: [71, 76] }
};
// race: 4 sections x 8 bars, each bar = [first-half chord, second-half chord]
const AUD_SEA_PROG = [
  [['A', 'A'], ['A', 'A'], ['D', 'D'], ['E', 'E'], ['A', 'A'], ['Fm', 'Fm'], ['D', 'E'], ['A', 'A']],   // A: surf guitar lead
  [['D', 'D'], ['D', 'D'], ['A', 'A'], ['A', 'A'], ['E', 'E'], ['D', 'D'], ['A', 'A'], ['E', 'E']],     // B: steel pan calypso
  [['Fm', 'Fm'], ['D', 'D'], ['A', 'A'], ['E', 'E'], ['Fm', 'Fm'], ['D', 'D'], ['A', 'A'], ['E', 'E']], // C: tremolo breakdown + build
  [['A', 'A'], ['A', 'A'], ['D', 'D'], ['E', 'E'], ['A', 'A'], ['Fm', 'Fm'], ['D', 'E'], ['A', 'A']]    // A': everything
];
// melodies: per bar [step, midi, lenSteps]
const AUD_SEA_MA = [
  [[0, 76, 2], [2, 76, 1], [3, 74, 1], [4, 73, 2], [6, 71, 2], [8, 69, 4], [12, 73, 2], [14, 76, 2]],
  [[0, 81, 6], [6, 79, 2], [8, 76, 4], [12, 74, 2], [14, 73, 2]],
  [[0, 74, 2], [2, 78, 2], [4, 81, 4], [8, 78, 2], [10, 76, 2], [12, 74, 4]],
  [[0, 76, 4], [4, 80, 2], [6, 83, 2], [8, 80, 4], [12, 78, 2], [14, 76, 2]],
  [[0, 73, 2], [2, 76, 2], [4, 81, 2], [6, 80, 2], [8, 81, 6], [14, 83, 2]],
  [[0, 85, 4], [4, 83, 2], [6, 81, 2], [8, 78, 4], [12, 81, 2], [14, 78, 2]],
  [[0, 78, 4], [4, 76, 2], [6, 74, 2], [8, 76, 2], [10, 80, 2], [12, 83, 4]],
  [[0, 81, 8], [12, 76, 1], [13, 78, 1], [14, 80, 1], [15, 81, 1]]
];
const AUD_SEA_MB = [
  [[0, 78, 1], [2, 81, 1], [3, 78, 1], [4, 81, 2], [6, 83, 2], [8, 81, 3], [11, 78, 1], [12, 74, 4]],
  [[0, 86, 2], [2, 85, 2], [4, 83, 2], [6, 81, 2], [8, 78, 2], [10, 81, 2], [12, 78, 2], [14, 74, 2]],
  [[0, 76, 1], [2, 81, 1], [3, 76, 1], [4, 81, 2], [6, 85, 2], [8, 83, 3], [11, 81, 1], [12, 76, 4]],
  [[0, 73, 2], [2, 76, 2], [4, 81, 2], [6, 76, 2], [8, 85, 4], [12, 83, 2], [14, 81, 2]],
  [[0, 80, 2], [2, 83, 2], [4, 88, 4], [8, 86, 2], [10, 83, 2], [12, 80, 4]],
  [[0, 81, 2], [2, 78, 2], [4, 74, 2], [6, 78, 2], [8, 81, 4], [12, 83, 2], [14, 85, 2]],
  [[0, 88, 3], [3, 85, 1], [4, 81, 4], [8, 85, 2], [10, 83, 2], [12, 81, 2], [14, 80, 2]],
  [[0, 83, 4], [4, 80, 2], [6, 76, 2], [8, 71, 6]]
];
const AUD_SEA_MC = [81, 78, 76, 80, 81, 86, 85, 83];   // breakdown: one tremolo note per bar
// low surf-guitar riff (semitones above the chord root, an octave up), sec B
const AUD_SEA_RIFF = { 0: 0, 3: 0, 6: 7, 8: 12, 11: 7, 14: 5 };
// menu: D major island strum
const AUD_SEA_MPROG = ['D', 'Bm', 'G', 'A', 'D', 'Bm', 'Em', 'A'];
const AUD_SEA_MM = [
  [[0, 78, 4], [4, 81, 2], [6, 78, 2], [8, 76, 4], [12, 74, 4]],
  [[0, 74, 2], [2, 76, 2], [4, 78, 4], [8, 83, 6], [14, 81, 2]],
  [[0, 79, 4], [4, 78, 2], [6, 76, 2], [8, 74, 4], [12, 71, 4]],
  [[0, 73, 2], [2, 74, 2], [4, 76, 8]],
  [[0, 78, 2], [2, 81, 2], [4, 86, 4], [8, 85, 2], [10, 83, 2], [12, 81, 4]],
  [[0, 83, 4], [4, 81, 2], [6, 78, 2], [8, 74, 6]],
  [[0, 76, 2], [2, 79, 2], [4, 83, 4], [8, 81, 2], [10, 79, 2], [12, 76, 4]],
  [[0, 73, 4], [4, 76, 2], [6, 74, 2], [8, 76, 8]]
];
const AUD_SEA_STRUM = { 0: 1, 4: 1, 6: -1, 10: -1, 12: 1, 14: -1 };   // island strum: D . D U . U D U

// diatonic step in D major (also fine for A-major melodies that avoid G#)
const AUD_SEA_DMAJ = [1, 2, 4, 6, 7, 9, 11];
function aud_seaDia(midi, steps) {
  let n = midi, k = 0; const dir = steps < 0 ? -1 : 1;
  while (k < Math.abs(steps)) { n += dir; if (AUD_SEA_DMAJ.includes(((n % 12) + 12) % 12)) k++; }
  return n;
}

// ---------- instruments ----------
// twangy surf guitar: bright pluck that settles in pitch, resonant filter sweep (the "spring" comes from the send)
function aud_seaGtr(m, dest, t, midi, vol, len) {
  const f = aud_mtof(midi), d = Math.max(0.04, len || 0.12);
  aud_tone(m, dest, { type: 'square', f: f * 1.012, f2: f, fd: 0.03, t, dur: d * 0.5, vol: vol * 0.55, a: 0.002, r: 0.12 + d * 0.3, cut: 5200, cut2: 1300, q: 3 });
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur: d * 0.45, vol: vol * 0.4, a: 0.002, r: 0.1 + d * 0.25, cut: 4200, cut2: 900, q: 2, det: -7 });
  aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur: 0.02, vol: vol * 0.35, a: 0.001, r: 0.06 });
}
// tremolo picking: fast repeated 32nd-note picks
function aud_seaTrem(m, dest, t, midi, dur, vol, swell) {
  const gap = AUD_SEA_STEP / 2, n = Math.max(2, Math.round(dur / gap));
  for (let k = 0; k < n; k++) {
    const v = vol * (k % 2 ? 0.7 : 1) * (swell ? 0.45 + 0.55 * k / n : 1);
    aud_seaGtr(m, dest, t + k * gap, midi, v, gap * 0.8);
  }
}
// the classic "drip": a quick falling chirp into the reverb send
function aud_seaDrip(m, dest, t, vol) {
  aud_tone(m, dest, { type: 'sine', f: 2600, f2: 520, fd: 0.09, t, dur: 0.09, vol, a: 0.002, r: 0.05 });
  aud_tone(m, dest, { type: 'triangle', f: 1300, f2: 330, fd: 0.12, t: t + 0.03, dur: 0.1, vol: vol * 0.5, a: 0.002, r: 0.05 });
}
function aud_seaBass(m, dest, t, midi, vol, dur) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'triangle', f, t, dur, vol, a: 0.004, r: 0.08 });
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur: dur * 0.7, vol: vol * 0.3, a: 0.004, r: 0.06, cut: 1100, cut2: 300 });
}
// steel pan: sine body with a pitch "kiss" at the attack, 2nd/3rd partials and a metallic ping
function aud_seaPan(m, dest, t, midi, vol, dur) {
  const f = aud_mtof(midi), d = dur || 0.3;
  aud_tone(m, dest, { type: 'sine', f: f * 1.015, f2: f, fd: 0.035, t, dur: 0.02, vol, a: 0.003, r: 0.35 + d * 0.8 });
  aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur: 0.015, vol: vol * 0.42, a: 0.002, r: 0.28 + d * 0.3 });
  aud_tone(m, dest, { type: 'sine', f: f * 3.01, t, dur: 0.01, vol: vol * 0.14, a: 0.002, r: 0.16 });
  aud_tone(m, dest, { type: 'triangle', f: f * 4.22, t, dur: 0.005, vol: vol * 0.07, a: 0.001, r: 0.05 });
}
function aud_seaPanRoll(m, dest, t, midi, dur, vol) {   // steel-pan roll on long notes
  const gap = 0.062, n = Math.max(2, Math.floor(dur / gap));
  for (let k = 0; k < n; k++) aud_seaPan(m, dest, t + k * gap, midi, vol * (k ? 0.5 + 0.2 * (k % 2) : 1), 0.05);
}
// ukulele strum: 4 strings, 11 ms apart, down (G C E A) or up (A E C G); mute = short chop
function aud_seaUke(m, dest, t, ch, vol, dir, mute) {
  const u = AUD_SEA_CH[ch].u;
  for (let k = 0; k < 4; k++) {
    const n = u[dir > 0 ? k : 3 - k], f = aud_mtof(n), tt = t + k * 0.011, v = vol * (dir > 0 ? 1 : 0.75);
    aud_tone(m, dest, { type: 'triangle', f, t: tt, dur: 0.01, vol: v, a: 0.002, r: mute ? 0.07 : 0.4 });
    aud_tone(m, dest, { type: 'sawtooth', f, t: tt, dur: 0.008, vol: v * 0.22, a: 0.002, r: mute ? 0.04 : 0.15, cut: 3400, cut2: 900 });
  }
}
function aud_seaKick(m, dest, t, vol) { aud_kick(m, dest, t, vol); }
function aud_seaSnare(m, dest, t, vol) {
  aud_noise(m, dest, { t, dur: 0.11, f: 1900, q: 0.7, vol });
  aud_tone(m, dest, { type: 'triangle', f: 200, f2: 160, t, dur: 0.02, vol: vol * 0.6, a: 0.001, r: 0.07 });
}
function aud_seaHat(m, dest, t, vol, open) { aud_noise(m, dest, { t, dur: open ? 0.14 : 0.03, type: 'highpass', f: 7800, q: 0.6, vol }); }
function aud_seaTom(m, dest, t, f, vol) {
  aud_tone(m, dest, { type: 'sine', f, f2: f * 0.62, fd: 0.18, t, dur: 0.02, vol, a: 0.002, r: 0.22 });
  aud_noise(m, dest, { t, dur: 0.03, type: 'lowpass', f: 900, q: 0.6, vol: vol * 0.25 });
}
function aud_seaBongo(m, dest, t, hi, vol) {
  const f = hi ? 430 : 300;
  aud_tone(m, dest, { type: 'sine', f: f * 1.15, f2: f, fd: 0.03, t, dur: 0.01, vol, a: 0.001, r: hi ? 0.09 : 0.14 });
  aud_noise(m, dest, { t, dur: 0.012, f: 2600, q: 1.2, vol: vol * 0.25 });
}
function aud_seaShaker(m, dest, t, vol) { aud_noise(m, dest, { t, dur: 0.045, type: 'highpass', f: 6200, q: 0.5, vol, a: 0.012 }); }
function aud_seaCrash(m, dest, t, vol) {
  aud_noise(m, dest, { t, dur: 0.6, type: 'highpass', f: 5000, q: 0.4, vol });
  aud_noise(m, dest, { t, dur: 0.3, f: 9000, q: 2, vol: vol * 0.5 });
}
// ocean wave: a swell of overlapping noise bursts (rise, then wash out)
function aud_seaSurf(m, dest, t, vol) {
  for (let k = 0; k < 7; k++) {
    const e = Math.sin(Math.PI * Math.min(1, (k + 0.5) / 6.2)), v = vol * (0.25 + 0.75 * e);
    aud_noise(m, dest, { t: t + k * 0.42, dur: 0.7, a: 0.3, type: 'lowpass', f: 380 + 700 * e, q: 0.5, vol: v });
    if (k >= 2 && k <= 4) aud_noise(m, dest, { t: t + k * 0.42 + 0.1, dur: 0.5, a: 0.2, f: 2800, q: 0.6, vol: v * 0.22 });
  }
}
// seagull: "kee-ah" cries
function aud_seaGull(m, dest, t, vol, n) {
  for (let k = 0; k < (n || 2); k++) {
    const tt = t + k * 0.34, f = 1500 + (k % 2) * 120;
    aud_tone(m, dest, { type: 'sine', f: f * 0.85, f2: f * 1.3, fd: 0.06, t: tt, dur: 0.06, vol, a: 0.01, r: 0.02 });
    aud_tone(m, dest, { type: 'sine', f: f * 1.3, f2: f * 0.8, fd: 0.22, t: tt + 0.06, dur: 0.2, vol: vol * 0.9, a: 0.01, r: 0.06, vib: 40, vf: 28 });
    aud_tone(m, dest, { type: 'triangle', f: f * 2.6, f2: f * 1.6, fd: 0.22, t: tt + 0.06, dur: 0.18, vol: vol * 0.12, a: 0.01, r: 0.05, cut: 5000 });
  }
}

// per-mode level trim (sub-gain in front of the shared bus / send), cached on the music object
function aud_seaG(m, node, k) {
  const c = m.seaG || (m.seaG = new Map());
  let g = c.get(node);
  if (!g) { g = m.ctx.createGain(); g.gain.value = k; g.connect(node); c.set(node, g); }
  return g;
}

// ---------- RACE ----------
function aud_seaRace(m, t, s, bus, send) {
  bus = aud_seaG(m, bus, 0.8); send = aud_seaG(m, send, 0.8);
  const S = AUD_SEA_STEP, bar = Math.floor(s / 16), p = s % 16;
  const sec = Math.floor(bar / 8) % 4, bi = bar % 8, I = m.intensity, busy = m.voices > 90;
  const ch = AUD_SEA_PROG[sec][bi][p < 8 ? 0 : 1], C = AUD_SEA_CH[ch];
  const fill = bi === 7 && p >= 8 && sec !== 2;

  // --- drums ---
  if (sec === 2) {
    // breakdown: bongos + shaker carry it; kick on the downbeat, a snare build over the last two bars
    if (p === 0) aud_seaKick(m, bus, t, 0.7);
    if (p === 8 && bi >= 4) aud_seaKick(m, bus, t, 0.55);
    if (bi === 6 && p % 4 === 0) aud_seaSnare(m, bus, t, 0.12 + p * 0.008);
    if (bi === 7 && p % 2 === 0) aud_seaSnare(m, bus, t, 0.14 + p * 0.012);
    if (bi === 7 && p >= 12) aud_seaSnare(m, bus, t + S / 2, 0.2 + p * 0.01);
  } else if (!fill) {
    if (p === 0 || p === 8 || p === 7 || (p === 10 && I > 0.5)) aud_seaKick(m, bus, t, p === 7 ? 0.5 : 0.8);
    if (p === 4 || p === 12) aud_seaSnare(m, bus, t, 0.32);
    if (p === 15 && bi % 2 === 1) aud_seaSnare(m, bus, t, 0.1);
    if (p % 2 === 0) aud_seaHat(m, bus, t, p % 4 === 2 ? 0.09 : 0.06, p === 14 && sec === 3);
    else if (I > 0.5 || sec === 3) aud_seaHat(m, bus, t, 0.035, false);
  } else {
    // tom roll down into the next section
    const tf = [240, 240, 200, 200, 165, 165, 130, 110][p - 8];
    aud_seaTom(m, bus, t, tf, 0.42);
    if (p >= 12) aud_seaTom(m, bus, t + S / 2, tf * 0.92, 0.3);
    if (p === 8) aud_seaKick(m, bus, t, 0.8);
  }
  if (p === 0 && bi === 0) { aud_seaCrash(m, bus, t, 0.16); aud_seaDrip(m, send, t, 0.07); }
  if (p === 0 && bi === 4 && sec === 3) aud_seaCrash(m, bus, t, 0.12);
  // shaker + bongos (calypso colour)
  if (sec >= 1 || I > 0.3) aud_seaShaker(m, bus, t, (p % 4 === 2 ? 0.07 : 0.04) * (sec === 2 ? 1.3 : 1));
  if (sec === 1 || sec === 2 || (sec === 3 && I > 0.4)) {
    if (p === 3 || p === 11) aud_seaBongo(m, bus, t, false, 0.3);
    else if (p === 6 || p === 14 || p === 1 || p === 9) aud_seaBongo(m, bus, t, true, p % 8 === 6 ? 0.26 : 0.16);
    else if (sec === 2 && (p === 12 || p === 13)) aud_seaBongo(m, bus, t, true, 0.14);
  }

  // --- bass: driving surf eighths (root, root, fifth, octave...) ---
  if (sec === 2 && bi < 4) { if (p === 0 || p === 8) aud_seaBass(m, bus, t, C.r, 0.3, S * 7); }
  else if (p % 2 === 0 && !(fill && p >= 12)) {
    const pat = [0, 0, 7, 0, 12, 0, 7, 10], iv = pat[p / 2];
    aud_seaBass(m, bus, t, C.r + (iv === 10 && ch === 'D' ? 7 : iv), p === 0 ? 0.3 : 0.22, S * 1.6);
  }

  // --- ukulele: offbeat chops (A sections) / island strum (B, C) ---
  if (sec === 0 || sec === 3) { if (p === 2 || p === 6 || p === 10 || p === 14) aud_seaUke(m, bus, t, ch, 0.055, 1, true); }
  else if (AUD_SEA_STRUM[p] && !busy) aud_seaUke(m, bus, t, ch, 0.05, AUD_SEA_STRUM[p], false);

  // --- lead ---
  if (sec === 0 || sec === 3) {
    const mo = AUD_SEA_MA[bi];
    for (const [st, midi, len] of mo) {
      if (st !== p) continue;
      const d = len * S;
      if (len >= 4 && (sec === 3 || I > 0.6) && !busy) aud_seaTrem(m, send, t, midi, d * 0.95, 0.15, false);
      else aud_seaGtr(m, send, t, midi, 0.17, d);
      if (sec === 3) {
        if (len >= 2) aud_seaPan(m, send, t, midi + 12, 0.08, d);
        if (I > 0.7 && !busy) aud_seaGtr(m, send, t, midi - 12, 0.07, d);
      }
    }
    if (sec === 0 && I > 0.35 && (p === 6 || p === 14) && !busy) for (const n of C.p) aud_seaPan(m, send, t, n, 0.06, 0.1);
  } else if (sec === 1) {
    const mo = AUD_SEA_MB[bi];
    for (const [st, midi, len] of mo) {
      if (st !== p) continue;
      if (len >= 4 && !busy) aud_seaPanRoll(m, send, t, midi, len * S * 0.9, 0.17);
      else aud_seaPan(m, send, t, midi, 0.2, len * S);
    }
    // low surf riff answers in the guitar
    if (AUD_SEA_RIFF[p] !== undefined && bi % 2 === 1) aud_seaGtr(m, bus, t, C.r + 12 + AUD_SEA_RIFF[p], 0.11, S * 0.8);
  } else {
    // breakdown: a tremolo note per bar swelling up, pan echoes on the off-beats
    if (p === 0) aud_seaTrem(m, send, t, AUD_SEA_MC[bi], 16 * S * 0.95, 0.12 + bi * 0.008, true);
    if ((p === 6 || p === 14) && bi < 6) aud_seaPan(m, send, t, C.p[1] + 12, 0.07, 0.1);
    if (bi === 7 && p === 8) aud_seaDrip(m, send, t, 0.08);
  }
  return S;
}

// ---------- MENU (and the finish loop): relaxed island strum ----------
function aud_seaCalm(m, t, s, bus, send, bright) {
  const S = AUD_SEA_MSTEP, bar = Math.floor(s / 16), p = s % 16, bi = bar % 8, pass = Math.floor(bar / 8) % 2;
  const ch = AUD_SEA_MPROG[bi], C = AUD_SEA_CH[ch];
  // ocean: a wave every two bars, gulls now and then
  if (p === 0 && bar % 2 === 0) aud_seaSurf(m, bus, t + S * (bar % 4 === 0 ? 0 : 3), bright ? 0.09 : 0.14);
  if (p === 10 && bar % 6 === 3) aud_seaGull(m, send, t, bright ? 0.035 : 0.05, 2 + (bar % 2));
  if (p === 4 && bar % 10 === 7) aud_seaGull(m, send, t, 0.03, 1);
  // ukulele island strum
  if (AUD_SEA_STRUM[p]) aud_seaUke(m, bus, t, ch, bright ? 0.06 : 0.055, AUD_SEA_STRUM[p], false);
  // bass: root on 1, fifth on the "and" of 2
  if (p === 0) aud_seaBass(m, bus, t, C.r, 0.24, S * 5);
  if (p === 6) aud_seaBass(m, bus, t, C.r + 7, 0.16, S * 3);
  if (p === 12 && bi % 2 === 1) aud_seaBass(m, bus, t, C.r + 12, 0.13, S * 2);
  // light percussion
  if (p % 2 === 0) aud_seaShaker(m, bus, t, (p % 4 === 2 ? 0.045 : 0.025) * (bright ? 1.4 : 1));
  if (p === 6 || p === 14) aud_seaBongo(m, bus, t, p === 14, bright ? 0.2 : 0.13);
  if (bright && (p === 3 || p === 11)) aud_seaBongo(m, bus, t, false, 0.16);
  if (bright && (p === 0 || p === 8)) aud_seaKick(m, bus, t, 0.45);
  // steel-pan melody (second pass an octave up and rolled on the long notes)
  for (const [st, midi, len] of AUD_SEA_MM[bi]) {
    if (st !== p) continue;
    if (len >= 6 && (pass === 1 || bright)) aud_seaPanRoll(m, send, t, midi, len * S * 0.8, 0.12);
    else aud_seaPan(m, send, t, midi, 0.17, len * S);
    if ((pass === 1 || bright) && len >= 4) aud_seaPan(m, send, t + 0.004, aud_seaDia(midi, -2), 0.06, len * S);   // a third below
  }
  return S;
}
function aud_seaMenu(m, t, s, bus, send) { return aud_seaCalm(m, t, s, aud_seaG(m, bus, 1.5), aud_seaG(m, send, 1.5), false); }

// ---------- FINISH: steel-pan fanfare ----------
function aud_seaFinish(m, t, s, bus, send) {
  const S = AUD_SEA_STEP;
  if (s >= 40) return aud_seaCalm(m, t, s - 40, bus, send, true);
  if (s < 16) {
    // rising A-major arpeggio on the pans over a surf beat
    const arp = [69, 73, 76, 81, 73, 76, 81, 85, 76, 81, 85, 88, 81, 85, 88, 93];
    aud_seaPan(m, send, t, arp[s], 0.15 + s * 0.004, 0.1);
    if (s % 4 === 0) aud_seaKick(m, bus, t, 0.8);
    if (s % 8 === 4) aud_seaSnare(m, bus, t, 0.3);
    if (s % 2 === 1) aud_seaShaker(m, bus, t, 0.06);
    if (s === 0) { aud_seaCrash(m, bus, t, 0.18); aud_seaDrip(m, send, t, 0.08); aud_seaBass(m, bus, t, 45, 0.3, S * 7); }
    if (s === 8) aud_seaBass(m, bus, t, 52, 0.28, S * 7);
    if (s >= 12) aud_seaTom(m, bus, t, [220, 190, 160, 130][s - 12], 0.38);
  } else if (s === 16 || s === 20) {
    // calypso cadence hits: D ... E ...
    const c = s === 16 ? 'D' : 'E';
    aud_seaUke(m, bus, t, c, 0.08, 1, false);
    for (const n of AUD_SEA_CH[c].p) aud_seaPanRoll(m, send, t, n + 12, S * 3.5, 0.11);
    aud_seaKick(m, bus, t, 0.8); aud_seaBass(m, bus, t, AUD_SEA_CH[c].r, 0.3, S * 3);
    aud_seaBongo(m, bus, t + S * 2, true, 0.25);
  } else if (s === 24) {
    // big A major: pan chord roll, guitar tremolo, crash
    aud_seaCrash(m, bus, t, 0.2); aud_seaKick(m, bus, t, 0.9);
    aud_seaUke(m, bus, t, 'A', 0.09, 1, false);
    for (const n of [81, 85, 88]) aud_seaPanRoll(m, send, t, n, S * 12, 0.1);
    aud_seaTrem(m, send, t, 69, S * 12, 0.1, false);
    aud_seaBass(m, bus, t, 45, 0.32, S * 12);
  } else if (s === 36) {
    aud_seaPan(m, send, t, 93, 0.14, 0.4); aud_seaDrip(m, send, t + S, 0.06);
  }
  return S;
}

// ---------- crash sounds for the roadside crashables (cues 'seaSmash0..5' with nitro, 'seaBump0..5' without) ----------
function aud_seaThud(m, bus, t, v) {
  aud_tone(m, bus, { type: 'sine', f: 130, f2: 42, fd: 0.16, t, dur: 0.05, vol: v * 0.9, a: 0.002, r: 0.18 });
  aud_noise(m, bus, { t, dur: 0.08, type: 'lowpass', f: 1100, q: 0.7, vol: v * 0.5 });
}
function aud_seaClatter(m, bus, t, v, n, f0, f1) {   // a burst of knocks (wood / fibreglass / plastic)
  for (let k = 0; k < n; k++) {
    const tt = t + 0.01 + k * 0.035 + Math.random() * 0.03, f = f0 + Math.random() * (f1 - f0);
    aud_noise(m, bus, { t: tt, dur: 0.02 + Math.random() * 0.02, f, q: 4 + Math.random() * 4, vol: v * (0.5 - k * 0.03) });
    aud_tone(m, bus, { type: 'triangle', f: f * 0.25, f2: f * 0.18, fd: 0.05, t: tt, dur: 0.01, vol: v * 0.18, a: 0.001, r: 0.05 });
  }
}
function aud_seaSmashCue(m, name, t, bus) {
  const smash = name.indexOf('seaSmash') === 0, k = +name.slice(smash ? 8 : 7), v = smash ? 1 : 0.6;
  aud_seaThud(m, bus, t, v * 0.8);
  if (k === 0) {        // sandcastle: a soft collapse + sand hiss
    aud_noise(m, bus, { t, dur: 0.5, type: 'lowpass', f: 1600, f2: 300, q: 0.6, vol: v * 0.45, a: 0.01 });
    aud_noise(m, bus, { t: t + 0.05, dur: 0.6, f: 4200, f2: 1800, q: 0.8, vol: v * 0.18, a: 0.05 });
  } else if (k === 1) { // inflatable: bang + squeaky deflating whistle
    aud_noise(m, bus, { t, dur: 0.06, type: 'highpass', f: 1500, q: 0.5, vol: v * 0.6 });
    aud_tone(m, bus, { type: 'sine', f: 700, f2: 70, fd: 0.06, t, dur: 0.04, vol: v * 0.5, a: 0.001, r: 0.06 });
    aud_tone(m, bus, { type: 'sawtooth', f: 950, f2: 260, fd: 0.7, t: t + 0.06, dur: 0.65, vol: v * 0.05, a: 0.02, r: 0.1, cut: 2400, vib: 80, vf: 21 });
  } else if (k === 2) { // beach balls: boing-boing-boing
    for (let j = 0; j < 4; j++) aud_tone(m, bus, { type: 'sine', f: 330 - j * 25, f2: 190 - j * 15, fd: 0.09, t: t + 0.05 + j * 0.13 + Math.random() * 0.03, dur: 0.06, vol: v * (0.3 - j * 0.05), a: 0.003, r: 0.1 });
    aud_noise(m, bus, { t, dur: 0.05, f: 2400, q: 1, vol: v * 0.25 });
  } else if (k === 3) { // buoys: rubbery thumps + a plastic clack
    for (let j = 0; j < 3; j++) aud_tone(m, bus, { type: 'sine', f: 200 - j * 20, f2: 95, fd: 0.08, t: t + j * 0.09, dur: 0.04, vol: v * 0.35, a: 0.002, r: 0.1 });
    aud_seaClatter(m, bus, t, v * 0.6, 3, 1800, 3200);
  } else if (k === 4) { // fishing crates: splintering wood + a splash of melt-water
    aud_seaClatter(m, bus, t, v, 9, 700, 2400);
    aud_noise(m, bus, { t: t + 0.08, dur: 0.4, f: 1800, f2: 600, q: 0.7, vol: v * 0.25, a: 0.02 });
  } else {              // surfboards: fibreglass cracks, clatter, and a surf-guitar drip
    aud_noise(m, bus, { t, dur: 0.03, type: 'highpass', f: 3000, q: 0.6, vol: v * 0.55 });
    aud_seaClatter(m, bus, t + 0.02, v * 0.8, 6, 1200, 3600);
    aud_seaDrip(m, bus, t + 0.12, v * 0.12);
  }
  return true;
}

// ---------- cues ----------
function aud_seaCue(m, name, t, bus) {
  if (name.indexOf('seaSmash') === 0 || name.indexOf('seaBump') === 0) return aud_seaSmashCue(m, name, t, bus);
  if (name === 'count') { aud_seaPan(m, bus, t, 81, 0.32, 0.12); aud_seaBongo(m, bus, t, true, 0.25); return true; }
  if (name === 'go') {
    [81, 85, 88, 93].forEach((n, k) => aud_seaPan(m, bus, t + k * 0.05, n, 0.28, 0.15));
    aud_seaKick(m, bus, t, 0.8); aud_seaCrash(m, bus, t, 0.15); aud_seaDrip(m, bus, t + 0.2, 0.12);
    return true;
  }
  if (name === 'lap') {
    aud_seaPan(m, bus, t, 81, 0.3, 0.1); aud_seaPan(m, bus, t + 0.11, 85, 0.3, 0.1);
    aud_seaPanRoll(m, bus, t + 0.22, 88, 0.4, 0.22);
    return true;
  }
  if (name === 'finish') {
    aud_seaCrash(m, bus, t, 0.2); aud_seaKick(m, bus, t, 0.9);
    for (const n of [81, 85, 88]) aud_seaPanRoll(m, bus, t, n, 0.6, 0.14);
    aud_seaUke(m, bus, t, 'A', 0.1, 1, false);
    return true;
  }
  if (name === 'nitro') {
    // surf glissando down the strings + whoosh
    aud_tone(m, bus, { type: 'sawtooth', f: 1100, f2: 140, fd: 0.45, t, dur: 0.45, vol: 0.08, a: 0.005, r: 0.1, cut: 3500, cut2: 600, q: 4 });
    aud_noise(m, bus, { t, dur: 0.55, f: 3500, f2: 400, q: 1.5, vol: 0.35, a: 0.05 });
    aud_seaDrip(m, bus, t + 0.4, 0.1);
    return true;
  }
  return false;
}

audRegisterStyle('sea_', {
  scenes: ['seashore'],
  bpm: { race: 152, menu: 92, finish: 152 },
  race: aud_seaRace,
  menu: aud_seaMenu,
  finish: aud_seaFinish,
  cue: aud_seaCue,
  send: { race: [0.42, 2800], menu: [0.4, 2600], finish: [0.4, 3200] }
});
