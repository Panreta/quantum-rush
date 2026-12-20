// audio_arabic.js: Arabian Desert score (maqam Hijaz drive, maqam Bayati colour). Original melodies, synthesised
// oud / qanun / ney / darbuka / riq / daf. Public (used by audio.js): aud_arRaceStep, aud_arCalmStep, aud_arFinishStep, aud_arCue.
const AUD_AR_STEP = 60 / 108 / 4;
const AUD_AR_MSTEP = 60 / 76 / 4;
const AUD_AR_H = [0, 1, 4, 5, 7, 8, 10];       // Hijaz on D: D Eb F# G A Bb C
const AUD_AR_B = [0, 1.5, 3, 5, 7, 8, 10];     // Bayati on D: D E(half-flat) F G A Bb C
// scale index -> midi (idx 0 = base)
function aud_arN(i, base, sc) { return base + 12 * Math.floor(i / 7) + (sc || AUD_AR_H)[((i % 7) + 7) % 7]; }
function aud_arSt(m) { return m.ar || (m.ar = { prev: 0, walk: {} }); }

// motifs: [step, hijaz idx (0 = D4), lenSteps]
const AUD_AR_M = [
  [[0, 7, 3], [3, 6, 1], [4, 5, 2], [6, 4, 2], [8, 2, 3], [11, 1, 1], [12, 0, 4]],
  [[0, 4, 2], [2, 5, 2], [4, 7, 4], [8, 8, 2], [10, 7, 2], [12, 5, 2], [14, 4, 2]],
  [[0, 9, 4], [4, 8, 2], [6, 7, 2], [8, 5, 4], [12, 4, 2], [14, 2, 2]],
  [[0, 2, 3], [3, 3, 1], [4, 4, 4], [8, 5, 2], [10, 4, 2], [12, 2, 2], [14, 1, 2]],
];
const AUD_AR_PHRASE = [0, 1, 0, 2, 1, 3, 2, 0];
const AUD_AR_ROOT = [0, 0, 3, 0, 0, 4, 3, 0];       // bass scale index per bar (D D G D D A G D)
const AUD_AR_RIFF = { 0: 0, 3: 0, 6: 1, 8: 0, 10: 2, 12: 1, 14: 0 };

// ---------- instruments ----------
function aud_arOud(m, dest, t, midi, vol, slide) {
  const f = aud_mtof(midi), I = m.intensity;
  aud_tone(m, dest, { type: 'sawtooth', f: slide ? f * 0.96 : f, f2: slide ? f : 0, fd: 0.05, t, dur: 0.015, vol, a: 0.003, r: 0.4, cut: 2300 + I * 1500, cut2: 380, q: 1 });
  aud_tone(m, dest, { type: 'triangle', f, t, dur: 0.01, vol: vol * 0.7, a: 0.003, r: 0.3 });
}
function aud_arRisha(m, dest, t, midi, n, gap, vol) { // oud tremolo picking
  for (let k = 0; k < n; k++) aud_arOud(m, dest, t + k * gap, midi, vol * (k ? 0.6 : 1), false);
}
function aud_arQanun(m, dest, t, midi, vol, oct) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'triangle', f, t, dur: 0.01, vol, a: 0.002, r: 0.6 });
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur: 0.01, vol: vol * 0.35, a: 0.002, r: 0.3, cut: 6500, cut2: 900, q: 1 });
  if (oct) aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur: 0.01, vol: vol * 0.45, a: 0.002, r: 0.35 });
}
function aud_arRun(m, dest, t, from, n, dir, gap, vol, sc, base) { // qanun glissando run
  for (let k = 0; k < n; k++) aud_arQanun(m, dest, t + k * gap, aud_arN(from + dir * k, base || 62, sc), vol * (0.7 + 0.3 * k / n), false);
}
function aud_arTrill(m, dest, t, midi, up, n, gap, vol) {
  for (let k = 0; k < n; k++) aud_arQanun(m, dest, t + k * gap, k % 2 ? up : midi, vol * (0.6 + 0.4 * (k % 2 ? 0 : 1)), false);
}
function aud_arNey(m, dest, t, midi, dur, vol) {
  const S = aud_arSt(m), f = aud_mtof(midi), prev = S.prev ? aud_mtof(S.prev) : f;
  aud_tone(m, dest, { type: 'sine', f: prev, f2: f, fd: 0.09, t, dur, vol, a: 0.06, r: 0.18, vib: 16, vf: 5 });
  aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur, vol: vol * 0.12, a: 0.08, r: 0.12 });
  aud_noise(m, dest, { t, dur: Math.min(dur, 0.6), f: f * 2, q: 5, vol: vol * 0.4, a: 0.06 });
  S.prev = midi;
}
function aud_arDoum(m, dest, t, vol) {
  aud_tone(m, dest, { type: 'sine', f: 150, f2: 62, t, dur: 0.02, vol, a: 0.002, r: 0.22, fd: 0.12 });
  aud_noise(m, dest, { t, dur: 0.03, type: 'lowpass', f: 500, q: 0.6, vol: vol * 0.3 });
}
function aud_arTek(m, dest, t, vol) {
  aud_noise(m, dest, { t, dur: 0.035, f: 5200, q: 1.4, vol });
  aud_tone(m, dest, { type: 'triangle', f: 1500, f2: 900, t, dur: 0.008, vol: vol * 0.25, a: 0.001, r: 0.05 });
}
function aud_arKa(m, dest, t, vol) { aud_noise(m, dest, { t, dur: 0.025, f: 3300, q: 1.2, vol: vol * 0.7 }); }
function aud_arRiq(m, dest, t, vol, open) {
  aud_noise(m, dest, { t, dur: open ? 0.13 : 0.04, type: 'highpass', f: 7000, q: 0.5, vol });
  aud_noise(m, dest, { t: t + 0.012, dur: open ? 0.09 : 0.025, f: 10000, q: 4, vol: vol * 0.6 });
}
function aud_arDaf(m, dest, t, vol) {
  aud_tone(m, dest, { type: 'sine', f: 115, f2: 50, t, dur: 0.03, vol, a: 0.003, r: 0.3, fd: 0.2 });
  aud_noise(m, dest, { t, dur: 0.08, type: 'lowpass', f: 900, q: 0.6, vol: vol * 0.4 });
}
function aud_arClap(m, dest, t, vol) {
  for (let k = 0; k < 3; k++) aud_noise(m, dest, { t: t + k * 0.011, dur: k === 2 ? 0.07 : 0.015, f: 1500, q: 1.1, vol: vol * (k === 2 ? 1 : 0.6) });
}
function aud_arDrone(m, dest, t, dur, vol, root) {
  aud_tone(m, dest, { type: 'sine', f: aud_mtof(root), t, dur, vol, a: 0.6, r: 1 });
  aud_tone(m, dest, { type: 'triangle', f: aud_mtof(root + 19), t, dur, vol: vol * 0.2, a: 1, r: 1, vib: 6, vf: 4, cut: 900 });
}

// darbuka patterns on 16 steps: D = doum, T = tek, k = ka
const AUD_AR_PAT = {
  maqsum: { 0: 'D', 2: 'T', 6: 'T', 8: 'D', 12: 'T' },
  baladi: { 0: 'D', 2: 'D', 4: 'T', 8: 'D', 10: 'T' },
  saidi: { 0: 'D', 2: 'T', 6: 'D', 8: 'D', 12: 'T' },
};
function aud_arHit(m, bus, t, ch, v) {
  if (ch === 'D') aud_arDoum(m, bus, t, 0.85 * v);
  else if (ch === 'T') aud_arTek(m, bus, t, 0.3 * v);
  else if (ch === 'k') aud_arKa(m, bus, t, 0.14 * v);
}

// ---------- RACE ----------
function aud_arRaceStep(m, t, s) {
  const bus = m.buses.ar_race, send = m.sends.ar_race, S = AUD_AR_STEP;
  const bar = Math.floor(s / 16), p = s % 16;
  const sec = Math.floor(bar / 8) % 4, bi = bar % 8;
  const I = m.intensity, calm = m.voices > 70;
  const rootIdx = AUD_AR_ROOT[bi];
  const scale = sec === 2 ? AUD_AR_B : AUD_AR_H;

  // percussion
  const pat = AUD_AR_PAT[sec === 1 ? 'baladi' : (sec === 2 ? 'saidi' : 'maqsum')];
  const fill = bi === 7 && p >= 8;
  const ch = pat[p];
  if (!fill) {
    if (ch) aud_arHit(m, bus, t, ch, sec === 2 ? 0.7 : 1);
    else if (p % 2 === 1 && (sec === 3 || I > 0.3) && sec !== 2) aud_arKa(m, bus, t, 0.5 + I * 0.5);
  } else {
    // darbuka roll to the next section
    if (p === 8) aud_arDoum(m, bus, t, 0.8);
    else if (p === 15) aud_arDoum(m, bus, t, 0.9);
    else aud_arTek(m, bus, t, 0.14 + (p - 8) * 0.04);
    if (p === 12 || p === 14) aud_arDaf(m, bus, t, 0.5);
  }
  if (sec !== 2 && (p === 4 || p === 12) && (sec === 3 || I > 0.4 || bi % 2)) aud_arClap(m, bus, t, 0.11 + I * 0.05);
  if (sec === 2 && (p === 0 || p === 8)) aud_arDaf(m, bus, t, 0.35);
  if (sec !== 2 && p === 0 && bi % 2 === 0) aud_arDaf(m, bus, t, 0.45);
  // riq
  if (sec === 3 || I > 0.5) { if (p % 2 === 0) aud_arRiq(m, bus, t, 0.05 + (p % 4 === 0 ? 0.03 : 0), false); }
  else if (p % 4 === 0) aud_arRiq(m, bus, t, 0.05, false);
  if (p === 0 && bi === 0) aud_arRiq(m, bus, t, 0.1, true);
  if (sec === 2 && bi === 7 && p === 0) aud_noise(m, bus, { t, dur: 16 * S, f: 1000, f2: 9000, q: 2, vol: 0.14, a: 16 * S * 0.9, rise: true });

  // oud riff (bass register, mirrors the doum pattern)
  if (sec !== 2) {
    if (AUD_AR_RIFF[p] !== undefined && !fill) {
      aud_arOud(m, bus, t, aud_arN(rootIdx + AUD_AR_RIFF[p], 50, scale), p === 0 ? 0.3 : 0.2, p === 6 || p === 12);
    }
    if (p === 14 && bi % 2 === 1 && !calm) aud_arRisha(m, bus, t, aud_arN(rootIdx + 2, 50, scale), 4, S * 0.5, 0.12);
  } else if (p % 8 === 0) {
    aud_arOud(m, bus, t, aud_arN(rootIdx, 50, scale), 0.26, false);
    if (p === 8) aud_arOud(m, bus, t + S * 2, aud_arN(rootIdx + 4, 50, scale), 0.12, true);
  }

  // drone (D + A) every 2 bars
  if (p === 0 && bi % 2 === 0) aud_arDrone(m, bus, t, 32 * S - 0.2, sec === 2 ? 0.2 : 0.14, 38);

  // lead melody
  const mo = AUD_AR_M[AUD_AR_PHRASE[bi]];
  for (let k = 0; k < mo.length; k++) {
    if (mo[k][0] !== p) continue;
    const idx = mo[k][1], len = mo[k][2] * S, midi = aud_arN(idx, 62, scale);
    if (sec === 0) {
      aud_arNey(m, send, t, midi, len * 0.95, 0.2);
      if (I > 0.4 || k % 3 === 0) aud_arQanun(m, send, t, aud_arN(idx - 2, 62, scale), 0.06, false);
    } else if (sec === 1) {
      aud_arQanun(m, send, t, midi, 0.2, I > 0.3);
      if (mo[k][2] >= 4 && !calm) aud_arTrill(m, send, t + S * 1.5, midi, aud_arN(idx + 1, 62, scale), 4 + Math.round(I * 2), S * 0.5, 0.09);
      if (k % 2 === 0) aud_arNey(m, send, t, aud_arN(idx - 7, 62, scale) + 12, len * 0.8, 0.06);
    } else if (sec === 2) {
      aud_arNey(m, send, t, midi, len * 1.0, 0.18);
      if (mo[k][2] >= 3 && !calm) aud_arTrill(m, send, t + len * 0.5, aud_arN(idx + 7, 62, scale), aud_arN(idx + 8, 62, scale), 4, S * 0.5, 0.05);
    } else {
      aud_arNey(m, send, t, midi, len * 0.95, 0.17);
      aud_arQanun(m, send, t + 0.015, midi + 12, 0.12 + I * 0.04, true);
      if (mo[k][2] >= 4 && !calm) aud_arTrill(m, send, t + S * 1.5, midi + 12, aud_arN(idx + 8, 62, scale), 5, S * 0.5, 0.07);
    }
  }
  // qanun runs: bar 3 end of section A/B/D, flourish on the turn into the next section
  if (sec !== 2 && bi === 3 && p === 12) aud_arRun(m, send, t, 0, 4, 1, S * 0.5, 0.12, scale, 62);
  if (bi === 7 && p === 8 && sec !== 2) aud_arRun(m, send, t, 7, 8, -1, S * 0.5, 0.13, scale, 62);
  if (bi === 7 && p === 8 && sec === 2) aud_arRun(m, send, t, 0, 8, 1, S * 0.75, 0.1, scale, 62);
  // section-D accent: hits on offbeat
  if (sec === 3 && (p === 6 || p === 14) && I > 0.3) aud_arQanun(m, send, t, aud_arN(rootIdx + 7, 62, scale), 0.08, true);
  return S;
}

// ---------- MENU / OUTRO (taqsim-like improvisation in Bayati) ----------
const AUD_AR_TQ = [   // rhythmic cells (step, lenSteps) per bar, free-flowing
  [[0, 3], [3, 1], [4, 2], [6, 2], [8, 6], [14, 2]],
  [[0, 6], [6, 2], [8, 2], [10, 2], [12, 4]],
  [[2, 2], [4, 4], [8, 1], [9, 1], [10, 2], [12, 4]],
  [[0, 8], [8, 3], [11, 1], [12, 4]],
];
function aud_arCalmStep(m, t, s, bright, bus, send) {
  const St = aud_arSt(m), S = AUD_AR_MSTEP;
  const key = bright ? 'fin' : 'menu';
  const bar = Math.floor(s / 16), p = s % 16;
  if (s === 0 || !St.walk[key]) St.walk[key] = { idx: 4, cell: 0 };
  const w = St.walk[key];
  const sc = AUD_AR_B;
  const rootMidi = 38;
  // drone every 4 bars, shifting to G on bar 8 of 16
  if (p === 0 && bar % 4 === 0) aud_arDrone(m, bus, t, 64 * S - 0.3, bright ? 0.2 : 0.22, (bar % 16 === 8) ? 43 : rootMidi);
  // frame drum, very sparse
  if (p === 0 && bar % 2 === 0) aud_arDaf(m, bus, t, bright ? 0.3 : 0.26);
  if (p === 8 && bar % 4 === 3) aud_arDaf(m, bus, t, 0.14);
  if (bright && p % 8 === 4) aud_arRiq(m, bus, t, 0.04, false);
  // phrase: oud on even bars, ney answers on odd bars, qanun sparkle when bright
  if (p === 0) w.cell = (bar * 7 + (bar >> 2)) % AUD_AR_TQ.length;
  const cell = AUD_AR_TQ[w.cell];
  for (let k = 0; k < cell.length; k++) {
    if (cell[k][0] !== p) continue;
    const phraseEnd = k === cell.length - 1;
    const rnd = Math.random();
    let d = rnd < 0.28 ? -1 : (rnd < 0.56 ? 1 : (rnd < 0.7 ? -2 : (rnd < 0.82 ? 2 : 0)));
    if (w.idx > 9) d = -2; else if (w.idx < 3) d = 2;
    if (phraseEnd && bar % 4 === 3) w.idx = (w.idx > 7) ? 7 : (w.idx > 3 ? 4 : 0); // cadence: A (4) or D (0)
    else if (phraseEnd && bar % 2 === 1) w.idx = w.idx > 5 ? 4 : 0;
    else w.idx = Math.max(0, Math.min(11, w.idx + d));
    const base = bright ? 62 : 50, midi = aud_arN(w.idx, bar % 2 === 0 ? base : 62, sc);
    const len = cell[k][1] * S;
    if (bar % 2 === 0) {
      if (bright) aud_arQanun(m, send, t, midi + 12 - (base === 62 ? 12 : 0), 0.16, true);
      else aud_arOud(m, send, t, midi + (w.idx < 3 ? 12 : 0), 0.26, k % 2 === 1);
      if (cell[k][1] >= 4 && !bright) aud_arRisha(m, send, t + S * 1.5, midi + (w.idx < 3 ? 12 : 0), 5, S * 0.4, 0.14);
    } else {
      aud_arNey(m, send, t, midi + (bright ? 12 : 0), len * 1.1, bright ? 0.16 : 0.2);
      if (bright && cell[k][1] >= 4) aud_arTrill(m, send, t + len * 0.5, midi + 12, aud_arN(w.idx + 1, 62, sc) + 12, 4, S * 0.5, 0.05);
    }
  }
  // end-of-section qanun / oud run
  if (bar % 8 === 7 && p === 8) aud_arRun(m, send, t, bright ? 3 : 0, 7, bright ? 1 : -1, S * 0.5, 0.09, sc, bright ? 62 : 74);
  return S;
}

// ---------- FINISH ----------
function aud_arFinishStep(m, t, s) {
  const bus = m.buses.ar_finish, send = m.sends.ar_finish, S = AUD_AR_STEP;
  if (s >= 32) return aud_arCalmStep(m, t, s - 32, true, bus, send);
  const St = aud_arSt(m);
  if (s < 16) {
    // zaffa-like: stomping doum on every beat, tek/ka in between, daf + clap on the off-beats, rising qanun
    if (s === 0) { St.prev = 62; aud_arNey(m, send, t, 69, 8 * S * 0.95, 0.2); aud_arDrone(m, bus, t, 3.2, 0.2, 38); aud_arRiq(m, bus, t, 0.1, true); }
    if (s === 8) aud_arNey(m, send, t, 74, 8 * S * 0.95, 0.2);
    if (s % 4 === 0) { aud_arDoum(m, bus, t, 0.9); aud_arDaf(m, bus, t, 0.5); }
    if (s % 4 === 2) aud_arTek(m, bus, t, 0.3);
    if (s % 2 === 1) aud_arKa(m, bus, t, 0.5 + s * 0.02);
    if (s % 8 === 4) aud_arClap(m, bus, t, 0.18);
    if (s >= 8 && s % 2 === 0) aud_arTek(m, bus, t + S * 0.5, 0.15 + (s - 8) * 0.02);
    if (s % 2 === 0) aud_arRiq(m, bus, t, 0.06, false);
    if (s % 2 === 0) aud_arQanun(m, send, t, aud_arN(s / 2 + (s >= 8 ? 0 : 0), 62), 0.1 + s * 0.005, s > 8);
    if (s % 2 === 1 && s >= 8) aud_arQanun(m, send, t, aud_arN((s - 1) / 2 + 3, 62), 0.07, false);
    if (s % 4 === 0) aud_arOud(m, bus, t, aud_arN((s % 8 === 0) ? 0 : 3, 50), 0.28, false);
  } else if (s === 16) {
    aud_arDoum(m, bus, t, 1); aud_arDaf(m, bus, t, 0.8);
    aud_arClap(m, bus, t, 0.3); aud_arRiq(m, bus, t, 0.14, true);
    aud_arDrone(m, bus, t, 2.2, 0.3, 38);
    for (const n of [0, 2, 4, 7, 9]) aud_arQanun(m, send, t + 0.008 * n, aud_arN(n, 62), 0.16, true);
    aud_arRun(m, send, t + 0.14, 0, 12, 1, 0.045, 0.1);
    aud_arOud(m, bus, t, 50, 0.34, false); aud_arOud(m, bus, t + 0.02, 57, 0.2, false);
    St.prev = 74; aud_arNey(m, send, t, 74, 1.7, 0.2);
  } else if (s === 20 || s === 24) {
    aud_arDoum(m, bus, t, 0.5);
    aud_arTrill(m, send, t, aud_arN(s === 20 ? 9 : 7, 62), aud_arN(s === 20 ? 10 : 8, 62), 6, S * 0.5, 0.08);
  } else if (s === 28) {
    aud_arRun(m, send, t, 9, 8, -1, S * 0.5, 0.09, AUD_AR_H, 62);
  }
  return S;
}

// ---------- cues ----------
function aud_arCue(m, name, t, bus) {
  if (name === 'count') { aud_arTek(m, bus, t, 0.7); aud_arKa(m, bus, t + 0.02, 0.2); return true; }
  if (name === 'go') {
    aud_arDoum(m, bus, t, 0.9);
    for (let k = 0; k < 6; k++) aud_arTek(m, bus, t + 0.06 + k * 0.04, 0.3 + k * 0.05);
    aud_arRiq(m, bus, t, 0.14, true);
    aud_arRun(m, bus, t + 0.04, 7, 6, 1, 0.04, 0.2, AUD_AR_H, 62);
    return true;
  }
  if (name === 'lap') {
    aud_arQanun(m, bus, t, aud_arN(4, 62), 0.3, true);
    aud_arQanun(m, bus, t + 0.1, aud_arN(5, 62), 0.3, true);
    aud_arQanun(m, bus, t + 0.2, aud_arN(7, 62), 0.34, true);
    aud_arTrill(m, bus, t + 0.32, aud_arN(7, 62), aud_arN(8, 62), 5, 0.045, 0.2);
    return true;
  }
  if (name === 'finish') {
    aud_arDoum(m, bus, t, 1); aud_arDaf(m, bus, t, 0.6); aud_arClap(m, bus, t + 0.02, 0.3);
    for (const n of [0, 2, 4, 7]) aud_arQanun(m, bus, t + 0.012 * n, aud_arN(n, 62), 0.25, true);
    aud_arRun(m, bus, t + 0.12, 0, 9, 1, 0.04, 0.16, AUD_AR_H, 62);
    aud_arRiq(m, bus, t, 0.14, true);
    return true;
  }
  if (name === 'nitro') {
    aud_noise(m, bus, { t, dur: 0.5, type: 'highpass', f: 3000, f2: 9000, q: 1, vol: 0.2, a: 0.05, rise: true });
    aud_arDoum(m, bus, t, 0.6);
    for (let k = 0; k < 8; k++) aud_arRiq(m, bus, t + k * 0.05, 0.1, false);
    aud_arRun(m, bus, t + 0.05, 0, 8, 1, 0.04, 0.16, AUD_AR_H, 62);
    return true;
  }
  return false;
}
