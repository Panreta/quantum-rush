// audio_russian.js: ORIGINAL Russian-folk-style score for the Moscow winter scene (A minor, 2/4 dance feel).
// Instruments: balalaika, domra, bayan (accordion), contrabass balalaika, sleigh bells, spoons, church bell, choir pad.
// Public (called by audio.js): aud_ruRaceStep, aud_ruCalmStep, aud_ruFinishStep, aud_ruCue. Private: aud_ru* / AUD_RU*.
const AUD_RU_S = 60 / 136 / 4;     // race 16th
const AUD_RU_MS = 60 / 72 / 4;     // menu 16th
const AUD_RU_FS = 60 / 120 / 4;    // finish 16th
const AUD_RU_G = 1.4; // overall level trim to sit with the other styles
const AUD_RU_SEM = [0, 2, 3, 5, 7, 8, 10];
// chord: bass root, triad (mid register)
const AUD_RU_CH = {
  Am: { r: 45, t: [57, 60, 64] }, Dm: { r: 50, t: [57, 62, 65] }, E: { r: 40, t: [56, 59, 64], h: 1 },
  C: { r: 48, t: [55, 60, 64] }, G: { r: 43, t: [55, 59, 62] }, F: { r: 41, t: [53, 57, 60] },
};
// 8 bars per section; sections A (domra), B (relative major, bayan), C (tremolo breakdown), D (fast, accelerando)
const AUD_RU_PROG = [
  ['Am', 'Am', 'Dm', 'Am', 'Am', 'Dm', 'E', 'Am'],
  ['C', 'G', 'C', 'Am', 'Dm', 'Am', 'E', 'Am'],
  ['Am', 'Dm', 'Am', 'E', 'Am', 'Dm', 'E', 'Am'],
  ['Am', 'Dm', 'E', 'Am', 'Am', 'Dm', 'E', 'Am'],
];
// melody: one char per 16th step of a 2/4 bar; base-36 digit d => scale degree d-3 (3 = A4), '-' hold, '.' rest
const AUD_RU_MEL = [
  ['3-5-7-5-', '6-5-3-..', '6-8-a-8-', '7-5-4-3-', '3-5-7-a-', '9-8-6-8-', '7-6-4-2-', '3-4-3---'],
  ['5-7-a-7-', '6-7-6-4-', '57a-7-5-', '3-5-4-3-', '6-8-6-5-', '3-5-7-5-', '4-2-4-7-', '3-3-3---'],
  ['a---7---', '8---6---', '7---5---', '6---4-6-', 'a-b-c-b-', 'a-8-a-8-', '7-6-4-6-', 'a-------'],
  ['357a753-', '68a8a865', '7642467-', '54353---', '3573a357', '8a8686a8', '7642467b', 'a-a-3---'],
];
const AUD_RU_FMEL = ['5-7-a-7-', '6-8-b-8-', 'a-9-7-5-', '7-6-4-6-'];
const AUD_RU_FCH = ['C', 'G', 'Am', 'E'];
const AUD_RU_CMEL = ['7-------5---4---', '6-------8---6---', '7---5---3-------', '4---2---4-------',
  '5-------7---a---', '8---6---5---3---', '4-------6-7-6-4-', '3---------------'];
const AUD_RU_CPROG = ['Am', 'Dm', 'Am', 'E', 'Am', 'Dm', 'E', 'Am'];

function aud_ruSt(m) { return m.ru || (m.ru = { n: 0 }); }

function aud_ruPn(idx, harm) {
  const oct = Math.floor(idx / 7), d = idx - 7 * oct;
  return 69 + 12 * oct + ((harm && d === 6) ? 11 : AUD_RU_SEM[d]);
}
function aud_ruChar(c) { return parseInt(c, 36) - 3; }

// single plucked string hit (balalaika = triangular, domra = brighter / nasal)
function aud_ruPluck(m, dest, t, midi, vol, domra) {
  vol *= AUD_RU_G;
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'triangle', f, t, dur: 0.03, vol, a: 0.002, r: domra ? 0.2 : 0.26, cut: domra ? 4200 : 3400, cut2: 1400 });
  aud_tone(m, dest, { type: domra ? 'square' : 'sawtooth', f, t, dur: 0.02, vol: vol * (domra ? 0.14 : 0.2), a: 0.002, r: 0.1, cut: 3000, cut2: 1200 });
  aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur: 0.01, vol: vol * 0.2, a: 0.001, r: 0.06 });
}
// sustained plucked note: fast tremolo strumming
function aud_ruBala(m, dest, t, midi, dur, vol, domra) {
  if (dur < 0.14) { aud_ruPluck(m, dest, t, midi, vol, domra); return; }
  const n = Math.min(10, Math.floor(dur / 0.07) + 1), dt = dur / n;
  for (let k = 0; k < n; k++) aud_ruPluck(m, dest, t + k * dt, midi, vol * (k ? 0.62 : 1) * (1 - 0.25 * k / n), domra);
}
function aud_ruStrum(m, dest, t, notes, vol, dir) {
  const n = notes.length;
  for (let k = 0; k < n; k++) aud_ruPluck(m, dest, t + (dir > 0 ? k : n - 1 - k) * 0.011, notes[k], vol, false);
}
// bayan: detuned saw+square reed pairs, bellows swell
function aud_ruBayan(m, dest, t, notes, dur, vol, swell) {
  vol *= AUD_RU_G;
  for (const n of notes) {
    const f = aud_mtof(n), a = swell ? Math.min(0.25, dur * 0.4) : 0.012;
    aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a, r: 0.08, cut: swell ? 900 : 2200, cut2: swell ? 2600 : 1600, det: 7, vib: swell ? 8 : 0, vf: 5.5 });
    aud_tone(m, dest, { type: 'square', f, t, dur, vol: vol * 0.45, a, r: 0.08, cut: 2000, det: -7 });
  }
}
function aud_ruBass(m, dest, t, midi, vol, dur) {
  vol *= AUD_RU_G;
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'triangle', f, t, dur: dur || 0.13, vol, a: 0.004, r: 0.12, cut: 800 });
  aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur: 0.05, vol: vol * 0.25, a: 0.002, r: 0.08 });
}
function aud_ruSleigh(m, dest, t, vol, n) {
  vol *= AUD_RU_G;
  if (m.voices > 64) return;
  for (let k = 0; k < n; k++) {
    aud_noise(m, dest, { t: t + k * 0.017, dur: 0.045, f: 7000 + k * 1300, q: 5, vol: vol * (1 - 0.18 * k) });
  }
  aud_tone(m, dest, { type: 'sine', f: 5200, t, dur: 0.01, vol: vol * 0.12, a: 0.001, r: 0.12 });
}
function aud_ruSpoon(m, dest, t, vol, roll) {
  vol *= AUD_RU_G;
  const hits = roll ? 2 : 1;
  for (let k = 0; k < hits; k++) {
    const tt = t + k * 0.028, v = vol * (k ? 0.6 : 1);
    aud_tone(m, dest, { type: 'triangle', f: 1900, f2: 1250, t: tt, dur: 0.008, vol: v * 0.8, a: 0.001, r: 0.04 });
    if (m.voices < 64) aud_noise(m, dest, { t: tt, dur: 0.012, f: 3200, q: 3, vol: v * 0.4 });
  }
}
// church-bell: inharmonic partials, long decay
function aud_ruBell(m, dest, t, midi, vol) {
  vol *= AUD_RU_G;
  const f0 = aud_mtof(midi), ratios = [0.5, 1, 1.19, 1.56, 2, 2.51, 3.2];
  for (let k = 0; k < ratios.length; k++) {
    aud_tone(m, dest, { type: 'sine', f: f0 * ratios[k], f2: f0 * ratios[k] * 0.996, fd: 3, t, dur: 0.01, vol: vol * (0.7 / (k + 1) + 0.08), a: 0.003, r: 3.6 - k * 0.4 });
  }
  if (m.voices < 64) aud_noise(m, dest, { t, dur: 0.08, f: 2600, q: 1.5, vol: vol * 0.25 });
}
// male-choir-like "ah" pad: saws through vowel-formant band-passes
function aud_ruChoir(m, dest, t, notes, dur, vol) {
  vol *= AUD_RU_G;
  for (let k = 0; k < notes.length; k++) {
    const f = aud_mtof(notes[k]);
    aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: Math.min(1.1, dur * 0.4), r: 1.0, ft: 'bandpass', cut: k % 2 ? 1050 : 700, q: 2.2, vib: 9, vf: 4.5, det: k * 3 - 4 });
  }
}

function aud_ruMelNote(str, p) {
  const c = str[p];
  if (c === '-' || c === '.' || c === undefined) return null;
  let len = 1;
  while (p + len < str.length && str[p + len] === '-') len++;
  return { idx: aud_ruChar(c), len };
}

function aud_ruRaceStep(m, t, s) {
  aud_ruSt(m);
  const bus = m.buses.ru_race, send = m.sends.ru_race;
  const bar = Math.floor(s / 8), p = s % 8;
  const sec = Math.floor(bar / 8) % 4, bi = bar % 8;
  const I = m.intensity;
  // folk-dance accelerando inside section D, then it resets
  const S = sec === 3 ? AUD_RU_S * (1 - 0.026 * (bi + p / 8)) : AUD_RU_S;
  const cn = AUD_RU_PROG[sec][bi], ch = AUD_RU_CH[cn], harm = !!ch.h;
  const calm = sec === 2;

  if (p === 0 && bi === 0) aud_ruBell(m, bus, t, 57, calm ? 0.13 : 0.2);
  if (p === 0 && bi === 4 && sec !== 2) aud_ruBell(m, bus, t, 69, 0.06);

  // contrabass "oom" on the beats
  if (!calm) {
    if (p === 0) aud_ruBass(m, bus, t, ch.r, 0.34, 0.14);
    if (p === 4) aud_ruBass(m, bus, t, ch.r + 7, 0.26, 0.12);
  } else if (p === 0) {
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(ch.r), t, dur: 8 * S - 0.1, vol: 0.28, a: 0.05, r: 0.3 });
    aud_tone(m, bus, { type: 'triangle', f: aud_mtof(ch.r + 19), t, dur: 8 * S - 0.1, vol: 0.04, a: 0.3, r: 0.4, vib: 8, vf: 4 });
  }

  // off-beat "pah": balalaika strum (A), bayan stab (B, D), none in the breakdown (tremolo bayan pad)
  if (p === 2 || p === 6) {
    if (sec === 0) aud_ruStrum(m, send, t, ch.t, 0.085, p === 2 ? -1 : 1);
    else if (sec === 1 || sec === 3) aud_ruBayan(m, bus, t, ch.t, S * 1.6, 0.05 + I * 0.012, false);
    if (sec === 0 && I > 0.5 && p === 6) aud_ruBayan(m, bus, t, ch.t, S * 1.2, 0.03, false);
  }
  if (calm && p === 0 && bi % 2 === 0) aud_ruBayan(m, bus, t, ch.t.map((n) => n - 12), 16 * S - 0.1, 0.03, true);

  // sleigh bells + spoons
  if (p % 4 === 0 && !calm) aud_ruSleigh(m, bus, t, 0.045 + 0.04 * I, 2);
  else if (p % 4 === 2 && !calm) aud_ruSleigh(m, bus, t, 0.03 + 0.03 * I, 1);
  if (calm && p % 4 === 0) aud_ruSleigh(m, bus, t, 0.03, 3);
  if (!calm) {
    if (p % 2 === 0) aud_ruSpoon(m, bus, t, p % 4 === 0 ? 0.09 : 0.06, p === 6 && bi % 2);
    if ((I > 0.45 || sec === 3) && p % 2 === 1) aud_ruSpoon(m, bus, t, 0.035 + 0.03 * I, false);
  } else if (p % 4 === 2) aud_ruSpoon(m, bus, t, 0.05, false);
  if (bi === 7 && p >= 4) aud_ruSpoon(m, bus, t, 0.07 + p * 0.01, true);

  // melody
  const note = aud_ruMelNote(AUD_RU_MEL[sec][bi], p);
  if (note) {
    const midi = aud_ruPn(note.idx, harm), len = note.len * S;
    if (sec === 0) {
      aud_ruBala(m, send, t, midi, len, 0.17, true);
      if (I > 0.5) aud_ruBala(m, send, t, aud_ruPn(note.idx + 7, harm), len, 0.05 * I, false);
    } else if (sec === 1) {
      aud_ruBayan(m, send, t, [midi], len * 0.95, 0.075, len > 3 * S);
      aud_ruBala(m, send, t, aud_ruPn(note.idx + 7, harm), len, 0.06 + 0.04 * I, true);
    } else if (sec === 2) {
      aud_ruBala(m, send, t, midi, len * 1.1, 0.15, false);
      if (note.len >= 4) aud_ruBell(m, send, t, midi + 12, 0.025);
    } else {
      aud_ruBala(m, send, t, midi, len, 0.15, true);
      aud_ruBayan(m, send, t, [midi - 12], len * 0.9, 0.05, false);
      if (I > 0.5) aud_ruBala(m, send, t, aud_ruPn(note.idx + 7, harm), len, 0.05 * I, true);
    }
  }
  return S;
}

function aud_ruCalmStep(m, t, s, bright, bus, send) {
  aud_ruSt(m);
  const S = AUD_RU_MS, bar = Math.floor(s / 16), p = s % 16, bi = bar % 8;
  const cn = AUD_RU_CPROG[bi], ch = AUD_RU_CH[cn], harm = !!ch.h;
  if (p === 0) {
    aud_ruChoir(m, bus, t, [ch.r, ch.t[0] - 12, ch.t[1] - 12, ch.t[2] - 12], 16 * S - 0.1, bright ? 0.05 : 0.04);
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(ch.r), t, dur: 16 * S - 0.2, vol: 0.12, a: 0.6, r: 0.8 });
    if (bi === 0) aud_ruBell(m, send, t, 57, bright ? 0.15 : 0.11);
    else if (bi === 4) aud_ruBell(m, send, t, 64, 0.06);
    if (bright) aud_ruBayan(m, bus, t, ch.t, 16 * S - 0.3, 0.035, true);
  }
  if (p === 0) aud_ruBass(m, bus, t, ch.r, 0.14, 0.2);
  if (p === 8) aud_ruBass(m, bus, t, ch.r + 7, 0.1, 0.2);
  if (p === 8 && bi % 2) aud_ruBell(m, send, t, 81, 0.035);
  if (p % 8 === 0) aud_ruSleigh(m, send, t, bright ? 0.035 : 0.02, 3);
  if (bright && p % 4 === 2) aud_ruSpoon(m, bus, t, 0.05, false);
  const note = aud_ruMelNote(AUD_RU_CMEL[bi], p);
  if (note) {
    const midi = aud_ruPn(note.idx, harm), len = note.len * S;
    aud_ruBala(m, send, t, midi, len, bright ? 0.12 : 0.1, false);
    if (bright && note.len >= 4) aud_ruBayan(m, send, t, [midi - 12], len * 0.9, 0.04, true);
  }
  return S;
}

function aud_ruFinishStep(m, t, s) {
  aud_ruSt(m);
  const bus = m.buses.ru_finish, send = m.sends.ru_finish, S = AUD_RU_FS;
  if (s >= 56) return aud_ruCalmStep(m, t, s - 56, true, bus, send);
  if (s < 16) {
    // rising intro with accelerando
    const d = S * (1 - 0.3 * s / 16);
    if (s === 0) aud_ruBell(m, bus, t, 57, 0.22);
    if (s % 4 === 0) aud_ruBass(m, bus, t, s % 8 ? 52 : 45, 0.3, 0.12);
    if (s % 2 === 0) aud_ruBayan(m, send, t, [aud_ruPn(s / 2 - 3, false)], d * 1.8, 0.08 + s * 0.004, false);
    aud_ruSpoon(m, bus, t, 0.05 + s * 0.006, s > 8);
    if (s % 2 === 1) aud_ruBala(m, send, t, aud_ruPn(s - 3, false), d, 0.07, true);
    if (s % 4 === 2) aud_ruSleigh(m, bus, t, 0.03 + s * 0.003, 2);
    return d;
  }
  if (s < 48) {
    const q = s - 16, bar = Math.floor(q / 8), p = q % 8, cn = AUD_RU_FCH[bar], ch = AUD_RU_CH[cn], harm = !!ch.h;
    if (q === 0) {
      aud_ruBell(m, bus, t, 60, 0.3);
      aud_ruSleigh(m, bus, t, 0.09, 4);
      aud_ruStrum(m, send, t, [48, 55, 60, 64, 67, 72], 0.12, 1);
    }
    if (p === 0) aud_ruBass(m, bus, t, ch.r, 0.34, 0.14);
    if (p === 4) aud_ruBass(m, bus, t, ch.r + 7, 0.26, 0.12);
    if (p === 2 || p === 6) {
      aud_ruBayan(m, bus, t, ch.t, S * 1.6, 0.055, false);
      aud_ruStrum(m, send, t, ch.t, 0.06, p === 2 ? -1 : 1);
    }
    if (p % 4 === 0) aud_ruSleigh(m, bus, t, 0.06, 2);
    if (p % 2 === 0) aud_ruSpoon(m, bus, t, 0.07, false);
    const note = aud_ruMelNote(AUD_RU_FMEL[bar], p);
    if (note) {
      const midi = aud_ruPn(note.idx, harm), len = note.len * S;
      aud_ruBayan(m, send, t, [midi, midi - 12], len * 0.95, 0.075, false);
      aud_ruBala(m, send, t, midi + 12, len, 0.1, true);
    }
    return S;
  }
  if (s === 48) {
    // final A-major arrival
    aud_ruBell(m, bus, t, 57, 0.34);
    aud_ruBayan(m, send, t, [57, 61, 64, 69, 73], 2.2, 0.08, false);
    aud_ruStrum(m, send, t, [57, 61, 64, 69, 73, 76], 0.14, 1);
    aud_ruBass(m, bus, t, 45, 0.4, 0.6);
    aud_ruSleigh(m, bus, t, 0.1, 5);
    aud_ruSpoon(m, bus, t, 0.12, true);
  } else if (s === 52) {
    aud_ruSleigh(m, bus, t, 0.05, 3);
    aud_ruBala(m, send, t, 81, 1.0, 0.1, true);
  }
  return S;
}

function aud_ruCue(m, name, t, bus) {
  aud_ruSt(m);
  if (name === 'count') {
    aud_ruSpoon(m, bus, t, 0.5, true);
    aud_ruBell(m, bus, t, 81, 0.08);
    return true;
  }
  if (name === 'go') {
    aud_ruBell(m, bus, t, 57, 0.3);
    aud_ruStrum(m, bus, t, [57, 64, 69, 72, 76], 0.2, 1);
    aud_ruSleigh(m, bus, t, 0.14, 5);
    aud_ruSpoon(m, bus, t, 0.35, true);
    return true;
  }
  if (name === 'lap') {
    const run = [69, 72, 76, 81, 84];
    for (let k = 0; k < run.length; k++) aud_ruPluck(m, bus, t + k * 0.055, run[k], 0.22, true);
    aud_ruBala(m, bus, t + 0.28, 88, 0.3, 0.2, true);
    aud_ruSleigh(m, bus, t + 0.28, 0.1, 3);
    return true;
  }
  if (name === 'finish') {
    aud_ruBell(m, bus, t, 57, 0.4);
    aud_ruBayan(m, bus, t, [57, 61, 64, 69, 73], 1.4, 0.09, false);
    aud_ruStrum(m, bus, t, [57, 61, 64, 69, 73, 76], 0.2, 1);
    aud_ruSleigh(m, bus, t, 0.14, 5);
    aud_ruSpoon(m, bus, t, 0.3, true);
    return true;
  }
  if (name === 'nitro') {
    aud_ruSleigh(m, bus, t, 0.18, 5);
    aud_ruSleigh(m, bus, t + 0.12, 0.14, 5);
    return false; // keep the shared whoosh underneath
  }
  return false;
}
