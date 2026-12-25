// audio_heaven.js: "Heaven" score. Original music in bright major keys (D major, lifting to E major in the climax).
// Synthesised angelic choir (formant "ah/oh/oo" vowels), concert harp (arpeggios + glissandi), church organ,
// bells and celesta, timpani, a string ostinato and soft brass. Race 126 BPM in four 8-bar sections:
// A "ascent" (harp + bells), B "procession" (choir lead, strings, timpani), C "sanctuary" (organ + solo voice + harp
// glissandi), D "glory" (E major, everything + brass). Menu: ethereal harp + choir (70 BPM). Finish: a grand
// original plagal "A-men" cadence, then the calm harp/choir. All identifiers are prefixed aud_hvn / AUD_HVN_.

const AUD_HVN_RS = 60 / 126 / 4;
const AUD_HVN_MS = 60 / 70 / 4;
const AUD_HVN_FS = 60 / 120 / 4;
const AUD_HVN_MAJ = [0, 2, 4, 5, 7, 9, 11];
function aud_hvnN(i, key) { return key + 12 * Math.floor(i / 7) + AUD_HVN_MAJ[((i % 7) + 7) % 7]; }
function aud_hvnSt(m) { return m.hvn || (m.hvn = { prev: 0, walk: {} }); }
// chord degrees (0 = I) per bar for the race sections A, B, C, D
const AUD_HVN_PROG = [
  [0, 4, 5, 3, 0, 3, 1, 4],
  [3, 0, 4, 5, 3, 0, 1, 4],
  [5, 3, 0, 4, 5, 3, 1, 4],
  [3, 4, 2, 5, 3, 4, 0, 0]
];
// lead melody (sections B and D): per bar [step, scale index (0 = tonic of octave 4), length in steps]
const AUD_HVN_MEL = [
  [[0, 4, 6], [6, 5, 2], [8, 7, 8]],
  [[0, 8, 4], [4, 7, 4], [8, 6, 4], [12, 4, 4]],
  [[0, 8, 4], [4, 7, 2], [6, 5, 2], [8, 6, 8]],
  [[0, 5, 6], [6, 4, 2], [8, 2, 4], [12, 4, 4]],
  [[0, 7, 6], [6, 8, 2], [8, 9, 4], [12, 11, 4]],
  [[0, 10, 8], [8, 9, 4], [12, 7, 4]],
  [[0, 8, 6], [6, 7, 2], [8, 8, 4], [12, 10, 4]],
  [[0, 6, 6], [6, 8, 2], [8, 6, 8]]
];
// the climax ends on the tonic instead of the half cadence
const AUD_HVN_MEL_D7 = [[0, 9, 4], [4, 8, 4], [8, 7, 8]];
// section C solo voice ("oo"), slow
const AUD_HVN_HYMN = [
  [[0, 9, 12], [12, 8, 4]], [[0, 7, 8], [8, 5, 8]], [[0, 4, 12], [12, 5, 4]], [[0, 6, 8], [8, 8, 8]],
  [[0, 9, 8], [8, 11, 8]], [[0, 10, 12], [12, 9, 4]], [[0, 8, 8], [8, 10, 4], [12, 9, 4]], [[0, 8, 16]]
];
// string ostinato: index into [root, fifth, octave, third+octave] per 16th; accents on the beat
const AUD_HVN_OST = [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 1, 2, 3, 2, 1, 0];
const AUD_HVN_ARP = [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 3, 4, 5, 4, 2];

// ---------- instruments ----------
const AUD_HVN_VOW = [[760, 1180, 3.2, 5], [480, 860, 3.2, 5], [330, 820, 2.6, 4]]; // ah, oh, oo: F1, F2, Q1, Q2
function aud_hvnVoice(m, dest, t, midi, dur, vol, vowel, a, det, glide, body) {
  const f = aud_mtof(midi), F = AUD_HVN_VOW[vowel || 0], d = det || 0, a0 = a || 0.25;
  const f0 = glide ? aud_mtof(glide) : 0;
  aud_tone(m, dest, { type: 'sawtooth', f: f0 || f, f2: f0 ? f : 0, fd: 0.07, t, dur, vol, a: a0, r: 0.55, cut: F[0], ft: 'bandpass', q: F[2], vib: 10, vf: 4.8, det: d });
  aud_tone(m, dest, { type: 'sawtooth', f: f0 || f, f2: f0 ? f : 0, fd: 0.07, t, dur, vol: vol * 0.55, a: a0 * 1.2, r: 0.5, cut: F[1], ft: 'bandpass', q: F[3], vib: 12, vf: 5.3, det: -d });
  if (body) aud_tone(m, dest, { type: 'sine', f: f0 || f, f2: f0 ? f : 0, fd: 0.07, t, dur, vol: vol * 0.3, a: a0, r: 0.45 });
}
// per-destination make-up gain (cached), so the style matches the loudness of the others
function aud_hvnAmp(m, dest, k) {
  const c = m.hvnAmp || (m.hvnAmp = new Map());
  let g = c.get(dest);
  if (!g) { g = m.ctx.createGain(); g.gain.value = k; g.connect(dest); c.set(dest, g); }
  return g;
}
function aud_hvnChoir(m, dest, t, notes, dur, vol, vowel, a) {
  for (let k = 0; k < notes.length; k++) aud_hvnVoice(m, dest, t + k * 0.012, notes[k], dur, vol, vowel, a, (k % 2 ? 7 : -6));
}
function aud_hvnHarp(m, dest, t, midi, vol) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'triangle', f, t, dur: 0.01, vol, a: 0.002, r: 0.85 });
  aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur: 0.01, vol: vol * 0.28, a: 0.002, r: 0.35 });
}
function aud_hvnGliss(m, dest, t, from, n, dir, gap, vol, key) { // diatonic harp glissando
  for (let k = 0; k < n; k++) aud_hvnHarp(m, dest, t + k * gap, aud_hvnN(from + dir * k, key), vol * (0.55 + 0.45 * k / n));
}
function aud_hvnOrgan(m, dest, t, midi, dur, vol, full) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'triangle', f, t, dur, vol, a: 0.04, r: 0.3 });
  aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur, vol: vol * 0.5, a: 0.03, r: 0.25 });
  if (full) aud_tone(m, dest, { type: 'sine', f: f * 4, t, dur, vol: vol * 0.22, a: 0.03, r: 0.2 });
}
function aud_hvnBell(m, dest, t, midi, vol) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sine', f, t, dur: 0.01, vol, a: 0.002, r: 2.0 });
  aud_tone(m, dest, { type: 'sine', f: f * 2.76, t, dur: 0.01, vol: vol * 0.3, a: 0.002, r: 0.8 });
}
function aud_hvnCeleste(m, dest, t, midi, vol) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sine', f, t, dur: 0.01, vol, a: 0.002, r: 0.75 });
  aud_tone(m, dest, { type: 'sine', f: f * 4, t, dur: 0.01, vol: vol * 0.15, a: 0.002, r: 0.12 });
}
function aud_hvnTimp(m, dest, t, midi, vol) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sine', f: f * 1.02, f2: f, fd: 0.08, t, dur: 0.04, vol, a: 0.003, r: 0.9 });
  aud_tone(m, dest, { type: 'sine', f: f * 1.5, t, dur: 0.02, vol: vol * 0.28, a: 0.003, r: 0.35 });
  aud_noise(m, dest, { t, dur: 0.05, type: 'lowpass', f: 420, q: 0.7, vol: vol * 0.3 });
}
function aud_hvnRoll(m, dest, t, midi, n, gap, v0, v1) {
  for (let k = 0; k < n; k++) aud_hvnTimp(m, dest, t + k * gap, midi, v0 + (v1 - v0) * k / Math.max(1, n - 1));
}
function aud_hvnBoom(m, dest, t, vol) {
  aud_tone(m, dest, { type: 'sine', f: 95, f2: 42, fd: 0.18, t, dur: 0.06, vol, a: 0.003, r: 0.5 });
  aud_noise(m, dest, { t, dur: 0.08, type: 'lowpass', f: 220, q: 0.6, vol: vol * 0.35 });
}
function aud_hvnStr(m, dest, t, midi, dur, vol, cut) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: 0.008, r: 0.07, cut, q: 0.8, det: 7 });
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol: vol * 0.8, a: 0.012, r: 0.07, cut, q: 0.8, det: -8 });
}
function aud_hvnBass(m, dest, t, midi, dur, vol) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: 0.01, r: 0.08, cut: 650, q: 0.9 });
  aud_tone(m, dest, { type: 'sine', f, t, dur, vol: vol * 0.8, a: 0.01, r: 0.1 });
}
function aud_hvnBrass(m, dest, t, midi, dur, vol) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: 0.05, r: 0.18, cut: 500, cut2: 2600, q: 1.1, det: 5 });
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol: vol * 0.7, a: 0.06, r: 0.18, cut: 450, cut2: 2200, q: 1.1, det: -6 });
}
function aud_hvnCym(m, dest, t, vol, dur) {
  aud_noise(m, dest, { t, dur: dur || 1.4, type: 'highpass', f: 5200, q: 0.5, vol });
  aud_noise(m, dest, { t, dur: (dur || 1.4) * 0.6, f: 9000, q: 1.5, vol: vol * 0.5 });
}
function aud_hvnSwell(m, dest, t, dur, vol) {
  aud_noise(m, dest, { t, dur, f: 700, f2: 9000, q: 1.6, vol, a: dur * 0.9, rise: true });
}
function aud_hvnTri(deg, key) { return [aud_hvnN(deg, key), aud_hvnN(deg + 2, key), aud_hvnN(deg + 4, key)]; }

// ---------- RACE ----------
function aud_hvnRace(m, t, s, bus, send) {
  bus = aud_hvnAmp(m, bus, 1.25); send = aud_hvnAmp(m, send, 1.25);
  const S = AUD_HVN_RS, bar = Math.floor(s / 16), p = s % 16, sec = Math.floor(bar / 8) % 4, bi = bar % 8;
  const I = m.intensity, busy = m.voices > 80;
  const key = sec === 3 ? 64 : 62;                 // D4 tonic, E4 in the climax
  const deg = AUD_HVN_PROG[sec][bi];
  const ch = aud_hvnTri(deg, key - 12);            // triad in octave 3
  const root = aud_hvnN(deg, key - 24);            // bass octave 2
  const timpN = (deg === 4 || deg === 2) ? key - 17 : key - 24, timpO = timpN === key - 24 ? key - 17 : key - 24; // tonic / dominant drums

  // choir pad, one chord per bar
  if (p === 0) {
    const vow = sec === 0 ? 2 : (sec === 2 ? 1 : 0), v = sec === 2 ? 0.07 : (sec === 0 ? 0.06 : 0.075);
    const notes = [ch[0] + 12, ch[1] + 12, ch[2] + 12];
    if (sec !== 0 && !busy) notes.push(ch[0]);
    aud_hvnChoir(m, send, t, notes, 16 * S - 0.1, v + I * 0.015, vow, sec === 0 ? 0.6 : 0.3);
  }
  // organ: sanctuary throughout, glory every 4 bars (with the pedal)
  if (sec === 2 && p === 0) { for (const n of [ch[0], ch[1], ch[2], ch[0] + 12]) aud_hvnOrgan(m, bus, t, n, 16 * S - 0.12, 0.045, false); aud_hvnOrgan(m, bus, t, root, 16 * S - 0.12, 0.07, false); }
  if (sec === 3 && p === 0 && bi % 4 === 0 && !busy) { for (const n of [ch[0] + 12, ch[1] + 12, ch[2] + 12]) aud_hvnOrgan(m, bus, t, n, 32 * S - 0.12, 0.034, false); aud_hvnOrgan(m, bus, t, root, 32 * S - 0.12, 0.06, false); }

  // harp: rippling 16ths in the ascent, glissandi in the sanctuary, 8ths elsewhere when it builds
  const tones = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[0] + 24, ch[1] + 24, ch[2] + 24, ch[0] + 36];
  if (sec === 0) aud_hvnHarp(m, send, t, tones[AUD_HVN_ARP[p]], (p % 4 === 0 ? 0.13 : 0.09));
  else if (sec === 2) {
    if (p % 2 === 0 && !busy) aud_hvnHarp(m, send, t, tones[AUD_HVN_ARP[p] % 6], 0.08);
    if (bi % 2 === 1 && p === 8) aud_hvnGliss(m, send, t, deg + 7, 10, 1, S * 0.45, 0.1, key - 12);
  } else if ((I > 0.25 || sec === 3) && p % 2 === 0 && !busy) aud_hvnHarp(m, send, t, tones[AUD_HVN_ARP[p] % 7], 0.07);
  if (bi === 7 && p === 8) aud_hvnGliss(m, send, t, sec === 2 ? 14 : 0, 16, sec === 2 ? -1 : 1, S * 0.5, 0.11, key - 12);

  // strings ostinato (from bar 4 of the ascent, through procession and glory)
  if ((sec === 1 || sec === 3 || (sec === 0 && bi >= 4)) && !busy) {
    const o = [ch[0], aud_hvnN(deg + 4, key - 12), ch[0] + 12, ch[1] + 12][AUD_HVN_OST[p]];
    const v = (sec === 0 ? 0.035 : 0.05) * (p % 4 === 0 ? 1.25 : 1) * (1 + I * 0.3), cut = 1300 + I * 1600 + (sec === 3 ? 600 : 0);
    aud_hvnStr(m, bus, t, o, S * 0.55, v, cut);
    if (I > 0.5 || sec === 3) aud_hvnStr(m, bus, t, o + 12, S * 0.5, v * 0.45, cut + 800);
  }
  // basses: octave pulse on 8ths
  if ((sec === 1 || sec === 3) && p % 2 === 0) aud_hvnBass(m, bus, t, root + (p % 4 === 2 ? 12 : 0), S * 1.6, p % 4 === 0 ? 0.13 : 0.08);
  if (sec === 2 && p === 0) aud_hvnBass(m, bus, t, root, 16 * S - 0.1, 0.06);
  if (sec === 0 && p === 0) aud_hvnBass(m, bus, t, root, 8 * S, 0.07);

  // percussion: timpani + orchestral bass drum
  if (sec === 0) {
    if (p === 0) aud_hvnTimp(m, bus, t, timpN, 0.32);
    if (p === 8 && (bi % 2 === 1 || I > 0.4)) aud_hvnTimp(m, bus, t, timpN, 0.2);
  } else if (sec === 1 || sec === 3) {
    const pat = sec === 3 ? { 0: 1, 6: 0.6, 8: 0.85, 12: 0.7, 14: 0.5 } : { 0: 1, 8: 0.8, 14: 0.45 };
    if (pat[p]) aud_hvnTimp(m, bus, t, p === 8 || p === 14 ? timpO : timpN, 0.36 * pat[p] * (1 + I * 0.25));
    if (I > 0.55 && (p === 4 || p === 10)) aud_hvnTimp(m, bus, t, timpN, 0.18 + I * 0.1);
    if (p === 0 || p === 8 || (sec === 3 && (p === 4 || p === 12) && I > 0.35)) aud_hvnBoom(m, bus, t, 0.5 + I * 0.2);
    if (I > 0.6 && p % 2 === 1) aud_noise(m, bus, { t, dur: 0.04, type: 'highpass', f: 8000, q: 0.6, vol: 0.025 + I * 0.02 });
  }
  if (bi === 7 && p >= 8 && sec !== 2) aud_hvnTimp(m, bus, t, timpN, 0.12 + (p - 8) * 0.035);
  if (sec === 2 && bi >= 6 && p % 2 === 0) aud_hvnTimp(m, bus, t, timpN, 0.05 + (bi - 6) * 0.08 + p * 0.006);
  if (bi === 0 && p === 0 && sec !== 2) aud_hvnCym(m, bus, t, sec === 3 ? 0.11 : 0.07, 1.8);
  if (bi === 7 && p === 0) aud_hvnSwell(m, bus, t, 16 * S, 0.09);

  // melodies
  if (sec === 0) { // bells on the downbeats, celesta answers
    if (p === 0) aud_hvnBell(m, send, t, tones[2] + 12, 0.11);
    if (p === 8) aud_hvnBell(m, send, t, tones[1] + 12, 0.08);
    if (p === 14 && bi % 2 === 1) aud_hvnCeleste(m, send, t, tones[3] + 12, 0.08);
  } else if (sec === 2) {
    const mo = AUD_HVN_HYMN[bi], St = aud_hvnSt(m);
    for (const n of mo) if (n[0] === p) { const md = aud_hvnN(n[1], key); aud_hvnVoice(m, send, t, md, n[2] * S * 0.95, 0.12, 2, 0.12, 4, St.prev, true); St.prev = md; if (n[2] >= 8) aud_hvnCeleste(m, send, t + S * 4, md + 12, 0.05); }
  } else {
    const mo = (sec === 3 && bi === 7) ? AUD_HVN_MEL_D7 : AUD_HVN_MEL[bi], St = aud_hvnSt(m);
    for (const n of mo) if (n[0] === p) {
      const md = aud_hvnN(n[1], key), len = n[2] * S;
      aud_hvnVoice(m, send, t, md, len * 0.95, sec === 3 ? 0.13 : 0.12, 0, 0.06, 5, St.prev, true);
      St.prev = md;
      if (I > 0.3 || sec === 3) aud_hvnCeleste(m, send, t, md + 12, 0.06 + I * 0.03);
      if (sec === 3) aud_hvnBell(m, send, t, md + 12, n[2] >= 6 ? 0.07 : 0.04);
    }
    // soft brass answers in the climax (and in the procession when it builds)
    if ((sec === 3 || I > 0.6) && p === 12 && bi % 2 === 1 && !busy) for (const n of [ch[0] + 12, ch[1] + 12, ch[2] + 12]) aud_hvnBrass(m, bus, t, n, S * 3.5, 0.045);
  }
  return S;
}

// ---------- MENU / OUTRO (ethereal harp + choir) ----------
const AUD_HVN_MPROG = [0, 3, 5, 4, 0, 3, 1, 4];
function aud_hvnCalm(m, t, s, bright, bus, send) {
  const S = AUD_HVN_MS, bar = Math.floor(s / 16), p = s % 16, bi = bar % 8, St = aud_hvnSt(m);
  const key = 62, deg = AUD_HVN_MPROG[bi], ch = aud_hvnTri(deg, key - 12);
  if (p === 0) {
    aud_hvnChoir(m, send, t, [ch[0] + 12, ch[1] + 12, ch[2] + 12], 16 * S - 0.2, bright ? 0.065 : 0.06, 2, 1.0);
    aud_hvnVoice(m, bus, t, aud_hvnN(deg, key - 24), 16 * S - 0.2, 0.05, 1, 1.2, 0);
  }
  // harp: rising arpeggio with the 7th / 9th for colour, falling glissando at phrase ends
  const ext = [ch[0] + 12, ch[1] + 12, ch[2] + 12, aud_hvnN(deg + 6, key), ch[0] + 24, aud_hvnN(deg + 8, key), ch[2] + 24, ch[0] + 36];
  if (p % 2 === 0) aud_hvnHarp(m, send, t, ext[(p / 2) % 8], p === 0 ? 0.13 : 0.085);
  if ((bi === 3 || bi === 7) && p === 12) aud_hvnGliss(m, send, t, deg + 14, 9, -1, S * 0.3, 0.08, key - 12);
  // bells and celesta sparkle
  if (p === 0 && bi % 2 === 0) aud_hvnBell(m, send, t, ch[2] + 24, 0.06);
  if (p === 6 && Math.random() < 0.5) aud_hvnCeleste(m, send, t, ext[4 + (Math.random() * 3 | 0)] + 12, 0.05);
  // a slow floating soprano line in the second half of the cycle
  if (bar % 16 >= 8 && (p === 0 || p === 8)) {
    const w = St.walk.m || (St.walk.m = { i: 9 });
    const ct = [deg + 7, deg + 9, deg + 11];
    let best = ct[0]; for (const c of ct) if (Math.abs(c - w.i) < Math.abs(best - w.i) || (Math.abs(c - w.i) === Math.abs(best - w.i) && Math.random() < 0.5)) best = c;
    if (best === w.i) best = ct[(ct.indexOf(best) + 1) % 3];
    const md = aud_hvnN(best, key);
    aud_hvnVoice(m, send, t, md, 8 * S * 0.95, bright ? 0.09 : 0.08, 2, 0.3, 4, St.prev);
    St.prev = md; w.i = best;
  }
  if (bright && p % 4 === 2) aud_hvnCeleste(m, send, t, ext[(bar + p) % 8] + 12, 0.035);
  if (p === 0 && bi === 0) aud_hvnTimp(m, bus, t, 38, bright ? 0.14 : 0.1);
  return S;
}

// ---------- FINISH (grand original cadence, then the calm) ----------
// tutti chord hits: [step, chord degree, length in steps, soprano scale index (0 = D4)]
const AUD_HVN_FIN = [[16, 0, 3, 9], [19, 0, 1, 9], [20, 3, 4, 10], [24, 4, 4, 11], [28, 5, 4, 12], [32, 3, 6, 12], [38, 4, 2, 13], [40, 0, 8, 14], [48, 3, 8, 12], [56, 0, 16, 14]];
function aud_hvnFinish(m, t, s, bus, send) {
  const S = AUD_HVN_FS, key = 62;
  if (s >= 76) return aud_hvnCalm(m, t, s - 76, true, aud_hvnAmp(m, bus, 3.4), aud_hvnAmp(m, send, 3.4));
  bus = aud_hvnAmp(m, bus, 1.5); send = aud_hvnAmp(m, send, 1.5);
  if (s < 16) { // timpani roll + swell on the dominant, harp glissando up
    aud_hvnTimp(m, bus, t, 45, 0.1 + s * 0.016);
    if (s === 0) { aud_hvnChoir(m, send, t, aud_hvnTri(4, key - 12).map(n => n + 12), 16 * S, 0.06, 0, 1.2); aud_hvnSwell(m, bus, t, 16 * S, 0.1); aud_hvnBass(m, bus, t, 45 - 12, 16 * S, 0.08); }
    if (s === 8) aud_hvnGliss(m, send, t, 4, 14, 1, S * 0.55, 0.1, key - 12);
    return S;
  }
  for (const h of AUD_HVN_FIN) {
    if (h[0] !== s) continue;
    const ch = aud_hvnTri(h[1], key - 12), len = h[2] * S, last = s === 56, md = aud_hvnN(h[3], key);
    const dur = last ? 2.6 : len * 0.92;
    aud_hvnChoir(m, send, t, [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[0]], dur, 0.075, 0, 0.03);
    aud_hvnVoice(m, send, t, md, dur, 0.12, 0, 0.03, 5, 0, true);
    for (const n of [ch[0], ch[1], ch[2]]) aud_hvnOrgan(m, bus, t, n + 12, dur, 0.036, false);
    aud_hvnOrgan(m, bus, t, aud_hvnN(h[1], key - 24), dur, 0.06, false);
    if (h[2] >= 2) for (const n of [ch[0] + 12, ch[2] + 12]) aud_hvnBrass(m, bus, t, n, Math.min(dur, 1.2), 0.04);
    aud_hvnTimp(m, bus, t, (h[1] === 4) ? 45 : 38, last ? 0.5 : 0.32);
    aud_hvnBoom(m, bus, t, last ? 0.6 : 0.35);
    aud_hvnBell(m, send, t, md + 12, last ? 0.1 : 0.05);
    if (last) { aud_hvnCym(m, bus, t, 0.12, 2.6); aud_hvnGliss(m, send, t + 0.05, 0, 15, 1, 0.045, 0.11, key - 12); aud_hvnRoll(m, bus, t + 0.1, 38, 8, 0.07, 0.25, 0.06); }
    else if (h[0] === 40) aud_hvnCym(m, bus, t, 0.08, 1.4);
  }
  return S;
}

// ---------- cues ----------
function aud_hvnCue(m, name, t, bus) {
  if (name === 'count') { aud_hvnBell(m, bus, t, 81, 0.22); aud_hvnCeleste(m, bus, t, 93, 0.06); return true; }
  if (name === 'go') {
    for (const n of [74, 78, 81, 86]) aud_hvnBell(m, bus, t + (n - 74) * 0.004, n, 0.13);
    aud_hvnGliss(m, bus, t + 0.02, 7, 12, 1, 0.03, 0.14, 50);
    aud_hvnTimp(m, bus, t, 38, 0.45);
    return true;
  }
  if (name === 'lap') {
    [74, 78, 81, 86].forEach((n, k) => aud_hvnCeleste(m, bus, t + k * 0.09, n, 0.22));
    aud_hvnBell(m, bus, t + 0.36, 90, 0.12);
    return true;
  }
  if (name === 'finish') {
    for (const n of [62, 66, 69, 74]) aud_hvnBell(m, bus, t, n + 12, 0.1);
    aud_hvnGliss(m, bus, t + 0.04, 0, 15, 1, 0.03, 0.14, 62);
    aud_hvnTimp(m, bus, t, 38, 0.5); aud_hvnCym(m, bus, t, 0.1, 1.6);
    return true;
  }
  if (name.startsWith('hvn_smash')) { // round 3 crashables: a soft thump + a type-specific heavenly shatter / chime
    const k = +name.slice(9) || 0;
    aud_noise(m, bus, { t, dur: 0.12, type: 'lowpass', f: 600, q: 0.7, vol: 0.32 });
    aud_tone(m, bus, { type: 'sine', f: 120, f2: 55, fd: 0.12, t, dur: 0.04, vol: 0.3, a: 0.002, r: 0.2 });
    if (k === 0 || k === 4) { // crystal urns / stained glass: shatter + tinkling shards
      aud_noise(m, bus, { t, dur: k === 4 ? 0.5 : 0.3, type: 'highpass', f: 4500, q: 0.6, vol: 0.2 });
      for (let j = 0; j < 7; j++) aud_tone(m, bus, { type: 'sine', f: aud_mtof(88 + ((j * 5) % 12) + (k === 4 ? -5 : 0)), t: t + 0.03 + j * 0.035 + Math.random() * 0.02, dur: 0.01, vol: 0.07, a: 0.001, r: 0.35 });
      aud_hvnBell(m, bus, t + 0.02, k === 4 ? 81 : 86, 0.1);
    } else if (k === 1) { // golden harp: a falling glissando and a low string twang
      aud_hvnGliss(m, bus, t, 16, 12, -1, 0.025, 0.14, 62);
      aud_tone(m, bus, { type: 'triangle', f: 98, f2: 92, fd: 0.4, t, dur: 0.02, vol: 0.2, a: 0.002, r: 0.8 });
    } else if (k === 2) { // holy cloud: a soft whoosh, a celesta sparkle and a breath of choir
      aud_noise(m, bus, { t, dur: 0.5, f: 800, f2: 5000, q: 1.2, vol: 0.14, a: 0.05 });
      [86, 90, 93, 98].forEach((n, j) => aud_hvnCeleste(m, bus, t + 0.05 + j * 0.05, n, 0.12));
      aud_hvnVoice(m, bus, t, 81, 0.35, 0.09, 0, 0.04, 0, 0, true);
    } else { // offering chest: a jingle of gold coins
      for (let j = 0; j < 10; j++) aud_tone(m, bus, { type: 'triangle', f: 2600 + Math.random() * 2400, t: t + 0.02 + j * 0.03 + Math.random() * 0.02, dur: 0.01, vol: 0.06, a: 0.001, r: 0.12 });
      aud_hvnBell(m, bus, t + 0.04, 79, 0.08);
    }
    return true;
  }
  if (name === 'hvn_splash') { // a car slips into the holy water: soft splash, a falling harp glissando, a bright bell
    aud_noise(m, bus, { t, dur: 0.35, type: 'lowpass', f: 1800, f2: 400, q: 0.7, vol: 0.32 });
    aud_noise(m, bus, { t: t + 0.03, dur: 0.6, f: 3500, f2: 1200, q: 1.4, vol: 0.12 });
    aud_hvnGliss(m, bus, t + 0.05, 14, 10, -1, 0.04, 0.13, 62);
    aud_hvnBell(m, bus, t + 0.02, 86, 0.12); aud_hvnBell(m, bus, t + 0.45, 74, 0.08);
    return true;
  }
  if (name === 'nitro') {
    aud_noise(m, bus, { t, dur: 0.5, type: 'highpass', f: 2500, f2: 9000, q: 0.8, vol: 0.16, a: 0.08, rise: true });
    aud_hvnGliss(m, bus, t, 0, 10, 1, 0.035, 0.14, 74);
    aud_hvnVoice(m, bus, t, 81, 0.45, 0.14, 0, 0.05, 0, 74);
    return true;
  }
  return false;
}

audRegisterStyle('hvn_', {
  scenes: ['heaven'],
  bpm: { race: 126, menu: 70, finish: 120 },
  race: aud_hvnRace,
  menu: (m, t, s, bus, send) => aud_hvnCalm(m, t, s, false, aud_hvnAmp(m, bus, 3.6), aud_hvnAmp(m, send, 3.6)),
  finish: aud_hvnFinish,
  cue: aud_hvnCue,
  send: { race: [0.36, 3800], menu: [0.48, 3000], finish: [0.42, 3800] }
});
