// audio_savanna.js: "African Savanna" score. Original material in a West/East-African flavour: 12/8 djembe + dunun
// polyrhythms over an iron-bell timeline, talking drum, kalimba ostinatos, buzzing balafon, shekere, a formant "voice"
// choir in call-and-response, round bass. Each step is ONE EIGHTH NOTE of a 12/8 bar (12 steps per bar).
// Race: dotted quarter = 124 (8th = 0.161 s). Menu: kalimba + shaker + birds, dotted quarter = 72. Finish: 132.
// All top-level names use the aud_sav / AUD_SAV prefix.
const AUD_SAV_STEP = 60 / 124 / 3;
const AUD_SAV_MSTEP = 60 / 72 / 3;
const AUD_SAV_FSTEP = 60 / 132 / 3;
// G major hexatonic colour (G A B D E F#, with a flat-7 F for the "D" turnarounds)
const AUD_SAV_ROOT = 43;                                  // G2
const AUD_SAV_SC = [0, 2, 4, 7, 9, 11, 12];              // degrees used by the melodies (G A B D E F# G)
function aud_savN(i, base) { const n = AUD_SAV_SC.length - 1; return (base || 67) + 12 * Math.floor(i / n) + AUD_SAV_SC[((i % n) + n) % n]; }
// chords per bar (semitones above G): G, C, G, D | Em, C, D, G
const AUD_SAV_PROG = [[0, 5, 0, 7], [9, 5, 7, 0]];
// standard 12/8 bell timeline (x.x.xx.x.x.x) and the djembe accompaniment parts (B bass, T tone, S slap)
const AUD_SAV_BELL = [1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1];
const AUD_SAV_DJ1 = ['B', 0, 'T', 'T', 0, 'S', 'B', 0, 'T', 'T', 0, 'S'];
const AUD_SAV_DJ2 = ['S', 0, 'S', 'T', 'T', 0, 'S', 0, 'S', 'T', 'T', 0];
// dunun (low barrel drum) per bar: open strokes; 'm' = muted
const AUD_SAV_DUN = [1, 0, 0, 'm', 0, 0, 1, 0, 1, 0, 0, 'm'];
// kalimba ostinato in chord-relative semitones (two interlocking hands), one per step
const AUD_SAV_KAL = [12, 7, 16, 7, 19, 12, 14, 7, 16, 12, 19, 16];
// call (lead voice) and response (choir) phrases: [step, scale idx, len steps]
const AUD_SAV_CALL = [
  [[0, 4, 2], [3, 5, 1], [4, 4, 2], [6, 2, 3], [9, 3, 3]],
  [[0, 6, 3], [3, 5, 1], [4, 4, 2], [6, 5, 2], [8, 4, 4]],
  [[0, 2, 2], [2, 4, 2], [4, 5, 2], [6, 6, 4], [10, 5, 2]],
  [[0, 4, 3], [3, 2, 1], [4, 1, 2], [6, 0, 6]],
];
const AUD_SAV_RESP = [[[0, 2, 5], [6, 0, 6]], [[0, 3, 5], [6, 2, 6]], [[0, 4, 3], [3, 3, 3], [6, 2, 6]], [[0, 1, 5], [6, 0, 6]]];
// balafon lead (section D): fast 12/8 figures
const AUD_SAV_BAL = [
  [[0, 7], [1, 6], [2, 4], [3, 6], [4, 7], [6, 9], [7, 7], [8, 6], [9, 4], [10, 2], [11, 4]],
  [[0, 5], [2, 4], [3, 5], [4, 7], [6, 6], [7, 4], [8, 2], [9, 1], [10, 2], [11, 4]],
  [[0, 4], [1, 5], [2, 7], [4, 9], [5, 8], [6, 7], [8, 5], [9, 7], [10, 4]],
  [[0, 3], [1, 2], [2, 0], [3, 2], [4, 3], [6, 4], [8, 2], [9, 1], [10, 0]],
];
// talking drum phrases: [step, from Hz, to Hz, lenSteps]
const AUD_SAV_TALK = [
  [[0, 170, 240, 2], [3, 240, 240, 1], [4, 240, 180, 2], [7, 200, 200, 1], [8, 200, 150, 3]],
  [[0, 150, 150, 1], [2, 150, 220, 1], [3, 220, 220, 1], [5, 260, 200, 2], [8, 180, 260, 2], [10, 260, 160, 2]],
];
const AUD_SAV_VOW = { a: [800, 1200, 2700], o: [460, 820, 2700], e: [480, 1900, 2600], u: [330, 720, 2500], i: [320, 2300, 3000] };

// ---------- instruments ----------
function aud_savDjB(m, d, t, v) {
  aud_tone(m, d, { type: 'sine', f: 118, f2: 56, fd: 0.09, t, dur: 0.03, vol: v, a: 0.002, r: 0.2 });
  aud_noise(m, d, { t, dur: 0.035, type: 'lowpass', f: 420, q: 0.7, vol: v * 0.35 });
}
function aud_savDjT(m, d, t, v) {
  aud_tone(m, d, { type: 'sine', f: 360, f2: 300, fd: 0.05, t, dur: 0.02, vol: v * 0.7, a: 0.001, r: 0.11 });
  aud_noise(m, d, { t, dur: 0.03, f: 950, q: 1.6, vol: v * 0.35 });
}
function aud_savDjS(m, d, t, v) {
  aud_noise(m, d, { t, dur: 0.045, f: 3300, q: 0.9, vol: v });
  aud_tone(m, d, { type: 'triangle', f: 640, f2: 470, t, dur: 0.01, vol: v * 0.3, a: 0.001, r: 0.06 });
}
function aud_savDj(m, d, t, ch, v) {
  if (ch === 'B') aud_savDjB(m, d, t, 0.8 * v); else if (ch === 'T') aud_savDjT(m, d, t, 0.38 * v); else if (ch === 'S') aud_savDjS(m, d, t, 0.26 * v);
}
function aud_savDun(m, d, t, v, f, muted) {
  f = f || 68;
  aud_tone(m, d, { type: 'sine', f: f * 1.7, f2: f, fd: 0.05, t, dur: 0.03, vol: v, a: 0.002, r: muted ? 0.07 : 0.3 });
  aud_noise(m, d, { t, dur: 0.018, f: 1900, q: 1.2, vol: v * 0.14 });
}
function aud_savBell(m, d, t, v, hi) { // two-tone iron bell
  const f = hi ? 1240 : 930;
  aud_tone(m, d, { type: 'sine', f, t, dur: 0.008, vol: v, a: 0.001, r: 0.15 });
  aud_tone(m, d, { type: 'sine', f: f * 2.43, t, dur: 0.004, vol: v * 0.35, a: 0.001, r: 0.06 });
  aud_tone(m, d, { type: 'square', f: f * 1.51, t, dur: 0.003, vol: v * 0.05, a: 0.001, r: 0.03, cut: 6000 });
}
function aud_savShek(m, d, t, v, len) { // gourd shaker: a soft "shh" with the bead rattle
  const L = len || 0.07;
  aud_noise(m, d, { t, dur: L, type: 'highpass', f: 6000, q: 0.6, vol: v, a: L * 0.45 });
  aud_noise(m, d, { t: t + L * 0.3, dur: 0.02, f: 9000, q: 3, vol: v * 0.5 });
}
function aud_savTalk(m, d, t, f1, f2, dur, v) { // talking drum: pitch glides under the armpit squeeze
  aud_tone(m, d, { type: 'sine', f: f1, f2: f2 !== f1 ? f2 : 0, fd: dur * 0.85, t, dur, vol: v, a: 0.004, r: 0.12 });
  aud_tone(m, d, { type: 'triangle', f: f1 * 2.02, f2: f2 !== f1 ? f2 * 2.02 : 0, fd: dur * 0.85, t, dur: dur * 0.4, vol: v * 0.14, a: 0.004, r: 0.07 });
  aud_noise(m, d, { t, dur: 0.02, f: 1300, q: 1.2, vol: v * 0.22 });
}
function aud_savKal(m, d, t, midi, v) { // kalimba tine: sine + inharmonic ping + a little buzz
  const f = aud_mtof(midi);
  aud_tone(m, d, { type: 'sine', f, t, dur: 0.01, vol: v, a: 0.002, r: 0.65 });
  aud_tone(m, d, { type: 'sine', f: f * 5.93, t, dur: 0.003, vol: v * 0.16, a: 0.001, r: 0.07 });
  aud_tone(m, d, { type: 'triangle', f: f * 2.01, t, dur: 0.004, vol: v * 0.1, a: 0.001, r: 0.18 });
}
function aud_savBala(m, d, t, midi, v) { // balafon key: wood + 4th partial + gourd buzz
  const f = aud_mtof(midi);
  aud_tone(m, d, { type: 'sine', f, t, dur: 0.008, vol: v, a: 0.001, r: 0.3 });
  aud_tone(m, d, { type: 'sine', f: f * 3.98, t, dur: 0.003, vol: v * 0.28, a: 0.001, r: 0.05 });
  aud_tone(m, d, { type: 'sawtooth', f: f * 1.006, t, dur: 0.01, vol: v * 0.14, a: 0.002, r: 0.16, cut: f * 3, cut2: f * 1.5, q: 5 });
  aud_noise(m, d, { t, dur: 0.012, f: 2600, q: 2, vol: v * 0.18 });
}
function aud_savBass(m, d, t, midi, dur, v) {
  const f = aud_mtof(midi);
  aud_tone(m, d, { type: 'triangle', f, t, dur, vol: v, a: 0.006, r: 0.12 });
  aud_tone(m, d, { type: 'sawtooth', f, t, dur: dur * 0.6, vol: v * 0.22, a: 0.004, r: 0.08, cut: 700, cut2: 220 });
}
// formant "voice": sawtooth -> three vowel band-passes, scoop into the note, vibrato; optional vowel morph v1 -> v2
function aud_savVox(m, dest, t, midi, dur, vol, v1, v2) {
  const ctx = m.ctx, f = aud_mtof(midi), A = AUD_SAV_VOW[v1] || AUD_SAV_VOW.a, B = AUD_SAV_VOW[v2 || v1] || A;
  const osc = ctx.createOscillator(); osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f * 0.94, t); osc.frequency.exponentialRampToValueAtTime(f, t + 0.07);
  const lfo = ctx.createOscillator(), lg = ctx.createGain();
  lfo.frequency.value = 5.3; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(22, t + Math.min(0.45, dur));
  lfo.connect(lg); lg.connect(osc.detune);
  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(vol, t + 0.05);
  env.gain.setValueAtTime(vol, t + Math.max(0.05, dur)); env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.22);
  const nodes = [osc, lfo, lg, env];
  const G = [3.2, 1.7, 0.7], Q = [7, 10, 12];
  for (let k = 0; k < 3; k++) {
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = Q[k];
    bp.frequency.setValueAtTime(A[k], t); if (B !== A) bp.frequency.linearRampToValueAtTime(B[k], t + dur);
    const g = ctx.createGain(); g.gain.value = G[k];
    osc.connect(bp); bp.connect(g); g.connect(env); nodes.push(bp, g);
  }
  env.connect(dest);
  osc.start(t); osc.stop(t + dur + 0.3); lfo.start(t); lfo.stop(t + dur + 0.3);
  aud_release(m, nodes);
}
function aud_savBird(m, d, t, kind, v) { // savanna bird calls
  if (kind === 0) { // bright chirp trill
    for (let k = 0; k < 5; k++) aud_tone(m, d, { type: 'sine', f: 3400 + k * 120, f2: 4600 + k * 150, fd: 0.04, t: t + k * 0.075, dur: 0.035, vol: v, a: 0.004, r: 0.03 });
  } else if (kind === 1) { // dove "coo-cooo"
    aud_tone(m, d, { type: 'sine', f: 520, f2: 470, fd: 0.2, t, dur: 0.18, vol: v * 1.4, a: 0.03, r: 0.08 });
    aud_tone(m, d, { type: 'sine', f: 560, f2: 440, fd: 0.4, t: t + 0.32, dur: 0.38, vol: v * 1.5, a: 0.04, r: 0.12 });
  } else { // descending whistle
    aud_tone(m, d, { type: 'sine', f: 2900, f2: 1700, fd: 0.35, t, dur: 0.35, vol: v, a: 0.02, r: 0.06, vib: 30, vf: 18 });
  }
}
// chord-relative tone -> semitones, keeping minor chords (Em = 9) diatonic: major 3rd -> minor 3rd, 6th -> 5th
function aud_savCT(ch, n) { if (ch === 9) { const r = ((n % 12) + 12) % 12; if (r === 4) return n - 1; if (r === 9) return n - 2; } return n; }
function aud_savChord(bar, sec) { return AUD_SAV_PROG[sec === 1 || sec === 3 ? (bar >> 2) & 1 : 0][bar & 3]; }

// ---------- RACE ----------
// a persistent trim gain in front of a bus (created once per audio context and bus)
function aud_savTrim(m, bus, k) {
  const st = m.sav || (m.sav = { bird: 0 });
  if (!st.trim || st.trimCtx !== m.ctx || st.trimBus !== bus) { st.trim = m.ctx.createGain(); st.trim.gain.value = k; st.trim.connect(bus); st.trimCtx = m.ctx; st.trimBus = bus; }
  return st.trim;
}
function aud_savRace(m, t, s, bus0, send) {
  const bus = aud_savTrim(m, bus0, 0.8);
  const S = AUD_SAV_STEP, bar = Math.floor(s / 12), p = s % 12;
  const sec = Math.floor(bar / 8) % 4, bi = bar % 8, I = m.intensity, busy = m.voices > 80;
  const ch = aud_savChord(bar, sec), root = AUD_SAV_ROOT + ch;
  const fill = bi === 7 && p >= 6;
  // bell timeline (always: it is the clock everyone listens to)
  if (AUD_SAV_BELL[p]) aud_savBell(m, bus, t, (p === 0 ? 0.11 : 0.075) * (sec === 2 ? 0.8 : 1), p === 0 || p === 7);
  // shekere: every 8th, accent on the dotted beats; 16ths when intense
  aud_savShek(m, bus, t, (p % 3 === 0 ? 0.07 : 0.04) + I * 0.02, p % 3 === 0 ? 0.09 : 0.05);
  if (I > 0.55 && !busy) aud_savShek(m, bus, t + S * 0.5, 0.025 + I * 0.015, 0.04);
  // dunun + bass
  if (!fill) {
    const dv = AUD_SAV_DUN[p];
    if (dv && sec !== 2) aud_savDun(m, bus, t, dv === 'm' ? 0.45 : 0.7, dv === 'm' ? 92 : 66, dv === 'm');
    if (sec === 2 && (p === 0 || p === 6)) aud_savDun(m, bus, t, 0.6, 66, false);
  }
  // djembe accompaniment parts interlock; the second part enters with intensity / later sections
  if (!fill) {
    const a = AUD_SAV_DJ1[p]; if (a) aud_savDj(m, bus, t, a, sec === 2 ? 0.75 : 1);
    if ((sec >= 1 || I > 0.3) && sec !== 2) { const b = AUD_SAV_DJ2[p]; if (b) aud_savDj(m, bus, t, b, 0.6 + I * 0.3); }
    if (I > 0.7 && p % 3 === 2 && !busy) aud_savDjS(m, bus, t + S * 0.5, 0.12);
  } else {
    // djembe roll into the next section: flams speeding up
    aud_savDjS(m, bus, t, 0.16 + (p - 6) * 0.03);
    if (p >= 8) aud_savDjS(m, bus, t + S * 0.5, 0.12 + (p - 8) * 0.03);
    if (p === 6 || p === 9) aud_savDun(m, bus, t, 0.75, 62, false);
    if (p === 11) { aud_savDjB(m, bus, t, 0.85); aud_savDun(m, bus, t, 0.8, 58, false); }
  }
  // bass: dotted pulse with a pickup (root - fifth - octave)
  if (p === 0) aud_savBass(m, bus, t, root, S * 2.6, 0.3);
  else if (p === 3) aud_savBass(m, bus, t, root + 7, S * 1.5, 0.2);
  else if (p === 6) aud_savBass(m, bus, t, root + (sec === 3 ? 12 : 0), S * 2.2, 0.26);
  else if (p === 9 && !fill) aud_savBass(m, bus, t, root + 7, S * 0.9, 0.18);
  else if (p === 10 && !fill) aud_savBass(m, bus, t, root + aud_savCT(ch, 9), S * 0.9, 0.16);
  // kalimba ostinato (sections A, C, D), octave up with intensity
  if (sec !== 1 || I > 0.5) {
    const n = AUD_SAV_KAL[(p + (bi & 1) * 3) % 12], up = I > 0.6 && p % 2 === 0 ? 12 : 0;
    aud_savKal(m, send, t, 55 + ch + aud_savCT(ch, n) + up, (sec === 1 ? 0.07 : 0.11) * (p % 3 === 0 ? 1.15 : 1));
  }
  // section B: call and response (lead voice calls 2 bars, choir answers)
  if (sec === 1 || (sec === 3 && bi >= 4)) {
    const call = bi % 4 < 2, ci = ((bi >> 2) * 2 + (bi & 1)) % 4, cell = call ? AUD_SAV_CALL[ci] : AUD_SAV_RESP[ci];
    for (const [st, idx, len] of cell) {
      if (st !== p) continue;
      const midi = aud_savN(idx, 67);
      if (call) aud_savVox(m, send, t, midi, len * S * 0.95, 0.12, 'a', len >= 3 ? 'o' : null);
      else if (!busy) {
        aud_savVox(m, send, t, midi - 12, len * S, 0.08, 'o', 'u');
        aud_savVox(m, send, t + 0.012, aud_savN(idx + 2, 67) - 12, len * S, 0.06, 'o', 'u');
        aud_savVox(m, send, t + 0.02, midi - 5, len * S, 0.05, 'u');
      }
    }
  }
  // section C: talking drum leads over a lighter groove
  if (sec === 2) {
    const ph = AUD_SAV_TALK[bi & 1];
    for (const [st, f1, f2, len] of ph) if (st === p) aud_savTalk(m, bus, t, f1, f2, len * S * 0.9, 0.36);
    if (bi === 7 && p === 0) aud_noise(m, bus, { t, dur: 12 * S, type: 'highpass', f: 2500, f2: 9000, q: 1, vol: 0.06, a: 12 * S * 0.9, rise: true });
  } else if (bi === 3 && (p === 9 || p === 10 || p === 11)) aud_savTalk(m, bus, t, 160 + (p - 9) * 40, 240 + (p - 9) * 30, S * 0.8, 0.26);
  // section D: balafon lead (doubled at the octave as intensity rises)
  if (sec === 3 && bi < 4 || (sec === 0 && I > 0.45)) {
    const fig = AUD_SAV_BAL[(bi + (sec === 0 ? 2 : 0)) % 4];
    for (const [st, idx] of fig) if (st === p) {
      aud_savBala(m, send, t, aud_savN(idx, 67) + (ch === 7 && idx % 3 === 0 ? 2 : 0), sec === 0 ? 0.1 : 0.16);
      if (I > 0.5 && !busy) aud_savBala(m, send, t + 0.01, aud_savN(idx, 67) + 12, 0.06 + I * 0.04);
    }
  }
  // balafon answers in A / B at the phrase ends
  if ((sec === 0 || sec === 1) && bi % 2 === 1 && p >= 7 && p % 2 === 1) aud_savBala(m, send, t, aud_savN(9 - (p - 7), 67), 0.1);
  // final-lap lift: high voice "hey!" shouts on the 4th dotted beat
  if (I > 0.75 && p === 9 && bi % 2 === 1 && !busy) aud_savVox(m, send, t, 74, S * 1.2, 0.08, 'e', 'a');
  return S;
}

// ---------- MENU: kalimba, soft shaker, birds ----------
const AUD_SAV_MKAL = [[0, 12], [1, 7], [2, 16], [3, 9], [4, 19], [5, 12], [6, 14], [7, 7], [8, 16], [9, 12], [10, 21], [11, 16]];
function aud_savCalm(m, t, s, bus, send, bright) {
  const S = bright ? AUD_SAV_FSTEP * 1.6 : AUD_SAV_MSTEP, bar = Math.floor(s / 12), p = s % 12;
  const prog = [0, 5, 9, 7], ch = prog[(bar >> 1) & 3], st = m.sav || (m.sav = { bird: 0 });
  // low pad (hummed choir) every 2 bars
  if (p === 0 && bar % 2 === 0) {
    aud_savVox(m, bus, t, AUD_SAV_ROOT + 12 + ch, 24 * S * 0.9, 0.2, 'u', 'o');
    aud_savVox(m, bus, t + 0.03, AUD_SAV_ROOT + 19 + ch, 24 * S * 0.9, 0.14, 'u');
  }
  // kalimba: ostinato with gaps, a melody note on top every dotted beat
  const k = AUD_SAV_MKAL[(p + bar * 5) % 12];
  if ((p + bar) % 4 !== 3 || bright) aud_savKal(m, send, t, 55 + ch + aud_savCT(ch, k[1]), p % 3 === 0 ? 0.46 : 0.32);
  if (p % 6 === 0 && Math.random() < 0.7) aud_savKal(m, send, t + S * 0.5, aud_savN(3 + ((bar * 3 + p) % 5), 72), 0.2);
  // soft shaker on the dotted beats, ghost notes between
  aud_savShek(m, bus, t, p % 3 === 0 ? 0.08 : 0.035, p % 3 === 0 ? 0.11 : 0.05);
  if (p === 0) aud_savDun(m, bus, t, 0.45, 62, false);
  if (p === 0 || p === 6) aud_savKal(m, bus, t, AUD_SAV_ROOT + 12 + ch + (p ? 7 : 0), 0.4); // low mbira bass key
  if (bright && (p === 6 || p === 9)) aud_savDjT(m, bus, t, 0.3);
  // birds
  if (p === 0 && bar % 2 === 1) st.bird = (st.bird + 1) % 3;
  if (p === 4 && bar % 2 === 1) aud_savBird(m, send, t, st.bird, 0.07);
  if (p === 10 && bar % 4 === 2 && Math.random() < 0.6) aud_savBird(m, send, t, 0, 0.05);
  return S;
}

// ---------- FINISH: joyous drums + marimba ----------
function aud_savFinish(m, t, s, bus, send) {
  const S = AUD_SAV_FSTEP, bar = Math.floor(s / 12), p = s % 12;
  if (bar >= 12) return aud_savCalm(m, t, s - 144, bus, send, true);
  const ch = [0, 5, 7, 0][bar & 3], root = AUD_SAV_ROOT + ch;
  if (bar === 0) { // celebration roll + rising marimba
    aud_savDjS(m, bus, t, 0.12 + p * 0.015); aud_savDjS(m, bus, t + S * 0.5, 0.1 + p * 0.015);
    if (p % 3 === 0) aud_savDun(m, bus, t, 0.75, 64, false);
    aud_savBala(m, send, t, aud_savN(p, 67), 0.12 + p * 0.006);
    if (p === 0) { aud_savVox(m, send, t, 79, 12 * S, 0.08, 'a', 'i'); aud_savBass(m, bus, t, AUD_SAV_ROOT, S * 6, 0.3); }
    return S;
  }
  if (p === 0 && bar === 1) { aud_savDjB(m, bus, t, 1); aud_savDun(m, bus, t, 0.9, 58, false); for (const n of [0, 4, 7, 12]) aud_savBala(m, send, t + n * 0.004, 67 + n, 0.13); }
  if (AUD_SAV_BELL[p]) aud_savBell(m, bus, t, 0.09, p === 0 || p === 7);
  const a = AUD_SAV_DJ1[p], b = AUD_SAV_DJ2[p]; if (a) aud_savDj(m, bus, t, a, 1); if (b) aud_savDj(m, bus, t, b, 0.8);
  const dv = AUD_SAV_DUN[p]; if (dv) aud_savDun(m, bus, t, dv === 'm' ? 0.45 : 0.72, dv === 'm' ? 92 : 64, dv === 'm');
  aud_savShek(m, bus, t, p % 3 === 0 ? 0.08 : 0.045, 0.06);
  if (p === 0 || p === 6) aud_savBass(m, bus, t, root + (p === 6 ? 7 : 0), S * 2.5, 0.28);
  if (p === 9) aud_savBass(m, bus, t, root + 12, S, 0.2);
  // marimba melody: bright, leaping
  const fig = AUD_SAV_BAL[bar & 3];
  for (const [st2, idx] of fig) if (st2 === p) { aud_savBala(m, send, t, aud_savN(idx + 2, 67), 0.15); aud_savBala(m, send, t + 0.008, aud_savN(idx + 2, 67) - 12, 0.08); }
  // choir answers every other bar
  if (bar % 2 === 1 && (p === 0 || p === 6)) aud_savVox(m, send, t, aud_savN(p ? 4 : 2, 67), S * 5, 0.08, 'a', 'o');
  return S;
}

// ---------- crashable smash sounds (scene_savanna.js sends 'savSmash0'..'savSmash3') ----------
function aud_savCrack(m, bus, t, v, n, f0, f1) { for (let k = 0; k < n; k++) aud_noise(m, bus, { t: t + k * 0.014 + Math.random() * 0.01, dur: 0.012 + Math.random() * 0.015, f: f0 + Math.random() * (f1 - f0), q: 3 + Math.random() * 4, vol: v * (1 - k / n * 0.6) }); }
function aud_savSmash(m, k, t, bus) {
  aud_tone(m, bus, { type: 'sine', f: 110, f2: 40, fd: 0.16, t, dur: 0.05, vol: 0.55, a: 0.002, r: 0.18 }); // body thump
  if (k === 0) { // termite mound: dry earth bursting, crumbling clods
    aud_noise(m, bus, { t, dur: 0.35, type: 'lowpass', f: 1400, f2: 300, q: 0.8, vol: 0.5 });
    aud_savCrack(m, bus, t + 0.02, 0.32, 10, 500, 1800);
    for (let j = 0; j < 6; j++) aud_noise(m, bus, { t: t + 0.12 + j * 0.06 + Math.random() * 0.04, dur: 0.03, type: 'lowpass', f: 700, q: 1, vol: 0.16 });
  } else if (k === 1) { // hay: a soft whump and rustle, hollow gourd knocks
    aud_noise(m, bus, { t, dur: 0.45, type: 'highpass', f: 2500, f2: 5500, q: 0.6, vol: 0.28, a: 0.02 });
    aud_noise(m, bus, { t, dur: 0.2, type: 'lowpass', f: 600, q: 0.8, vol: 0.35 });
    [330, 260, 410].forEach((f, j) => aud_tone(m, bus, { type: 'sine', f, f2: f * 0.8, fd: 0.06, t: t + 0.05 + j * 0.07, dur: 0.02, vol: 0.22, a: 0.001, r: 0.09 }));
  } else if (k === 2) { // crates: splintering wood, tins clattering
    aud_savCrack(m, bus, t, 0.45, 9, 900, 3200);
    aud_noise(m, bus, { t, dur: 0.12, f: 380, q: 1.5, vol: 0.4 });
    for (let j = 0; j < 5; j++) { const tt = t + 0.12 + j * 0.07 + Math.random() * 0.03, f = 1800 + Math.random() * 1500; aud_tone(m, bus, { type: 'sine', f, t: tt, dur: 0.01, vol: 0.09, a: 0.001, r: 0.12 }); aud_tone(m, bus, { type: 'sine', f: f * 2.76, t: tt, dur: 0.005, vol: 0.04, a: 0.001, r: 0.06 }); }
  } else { // water jars: pottery shattering and a splash
    aud_savCrack(m, bus, t, 0.4, 12, 2200, 6000);
    for (let j = 0; j < 6; j++) aud_tone(m, bus, { type: 'sine', f: 2600 + Math.random() * 2400, t: t + 0.02 + j * 0.035, dur: 0.008, vol: 0.07, a: 0.001, r: 0.1 });
    aud_noise(m, bus, { t: t + 0.02, dur: 0.5, f: 1800, f2: 500, q: 1.2, vol: 0.35, a: 0.02 });
  }
}
// ---------- cues ----------
function aud_savCue(m, name, t, bus) {
  if (typeof name === 'string' && name.indexOf('savSmash') === 0) { aud_savSmash(m, +name.slice(-1) || 0, t, bus); return true; }
  if (name === 'count') { aud_savTalk(m, bus, t, 190, 150, 0.14, 0.5); aud_savBell(m, bus, t, 0.12, false); return true; }
  if (name === 'go') {
    aud_savDjB(m, bus, t, 0.9); aud_savDun(m, bus, t, 0.8, 58, false);
    aud_savTalk(m, bus, t, 150, 300, 0.32, 0.5); aud_savBell(m, bus, t, 0.16, true);
    for (let k = 0; k < 4; k++) aud_savDjS(m, bus, t + 0.05 + k * 0.045, 0.2 + k * 0.04);
    return true;
  }
  if (name === 'lap') {
    [0, 2, 4, 6].forEach((i, k) => aud_savBala(m, bus, t + k * 0.075, aud_savN(i + 2, 67), 0.3));
    aud_savBell(m, bus, t + 0.3, 0.14, true);
    return true;
  }
  if (name === 'finish') {
    aud_savDjB(m, bus, t, 1); aud_savDun(m, bus, t, 0.9, 56, false);
    for (let k = 0; k < 8; k++) aud_savDjS(m, bus, t + k * 0.035, 0.12 + k * 0.02);
    for (const n of [0, 4, 7, 12]) aud_savBala(m, bus, t + 0.3 + n * 0.006, 67 + n, 0.22);
    aud_savBell(m, bus, t + 0.3, 0.16, true);
    return true;
  }
  if (name === 'nitro') {
    aud_noise(m, bus, { t, dur: 0.45, type: 'highpass', f: 3000, f2: 9000, q: 1, vol: 0.18, a: 0.05, rise: true });
    aud_savTalk(m, bus, t, 140, 320, 0.4, 0.42);
    for (let k = 0; k < 6; k++) aud_savShek(m, bus, t + k * 0.06, 0.08, 0.05);
    return true;
  }
  return false;
}

// bpm here only sets the echo of the delay send (0.75 * 60 / bpm): a dotted-quarter (3 eighths) echo in each mode
audRegisterStyle('sav_', {
  scenes: ['savanna'],
  bpm: { race: 0.75 * 60 / (3 * AUD_SAV_STEP), menu: 0.75 * 60 / (3 * AUD_SAV_MSTEP), finish: 0.75 * 60 / (3 * AUD_SAV_FSTEP) },
  race(m, t, step, bus, send) { return aud_savRace(m, t, step, bus, send); },
  menu(m, t, step, bus, send) { return aud_savCalm(m, t, step, bus, send, false); },
  finish(m, t, step, bus, send) { return aud_savFinish(m, t, step, bus, send); },
  cue: aud_savCue,
  send: { race: [0.22, 3600], menu: [0.36, 3000], finish: [0.28, 3800] }
});
