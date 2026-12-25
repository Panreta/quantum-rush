// ---- audio_undersea.js (v6, Trial 09): "Deep Sea" score ----
// Original abyssal music: D Phrygian/Aeolian with chromatic-mediant chord shifts (Dm -> Bbm, Dm -> Eb) for dread,
// synthesised heavy toms, pulsing sub-bass, bubbly blip arpeggios, low brass + drawbar organ, whale-song glides and
// sonar pings. Race 104 BPM (A drive / B brass theme / C breakdown with whale song / D full), menu = abyssal ambient,
// finish = Bb -> D major (ominous but triumphant). Everything private (aud_deep prefix); registers style 'deep_'.

const AUD_DEEP_STEP = 60 / 104 / 4;
const AUD_DEEP_MSTEP = 60 / 66 / 4;
const AUD_DEEP_FSTEP = 60 / 96 / 4;
const AUD_DEEP_SC = [0, 1, 3, 5, 7, 8, 10];               // D Phrygian (b2 = the abyss)
// chords: bass root midi + voicing
const AUD_DEEP_CH = {
  Dm: { r: 38, v: [50, 53, 57, 64] },    // D F A E (add9)
  Bbm: { r: 34, v: [49, 53, 58, 60] },   // Db F Bb C : chromatic mediant, the floor drops away
  Gm: { r: 43, v: [50, 55, 58, 62] },
  A7: { r: 33, v: [49, 52, 55, 58] },    // C# E G Bb (A7b9 without root)
  Eb: { r: 39, v: [51, 55, 58, 62] },    // Eb G Bb D (Neapolitan maj7)
  Bb: { r: 34, v: [50, 53, 58, 62] },
  D: { r: 38, v: [50, 54, 57, 62] },     // the Picardy D major of the finish
};
const AUD_DEEP_PA = ['Dm', 'Dm', 'Bbm', 'Bbm', 'Gm', 'Gm', 'A7', 'A7'];
const AUD_DEEP_PB = ['Dm', 'Dm', 'Eb', 'Eb', 'Gm', 'Bbm', 'A7', 'A7'];
// brass theme: per bar [step, scale index (0 = D3), len steps]; original
const AUD_DEEP_MOT = [
  [[0, 4, 6], [6, 5, 2], [8, 4, 4], [12, 1, 4]],
  [[0, 0, 8], [8, 2, 2], [10, 1, 2], [12, 0, 4]],
  [[0, 7, 6], [6, 8, 2], [8, 7, 3], [11, 5, 1], [12, 4, 4]],
  [[0, 3, 4], [4, 2, 4], [8, 1, 6], [14, -1, 2]],
];
const AUD_DEEP_PHR = [0, 1, 2, 3, 0, 1, 2, 3];
const AUD_DEEP_ARP = [0, 2, 1, 3, 2, 4, 3, 1, 0, 3, 2, 4, 1, 3, 2, 0];
function aud_deepN(i, base) { return (base || 50) + 12 * Math.floor(i / 7) + AUD_DEEP_SC[((i % 7) + 7) % 7]; }

// ---------- instruments ----------
function aud_deepTom(m, dest, t, f, vol) {
  aud_tone(m, dest, { type: 'sine', f, f2: f * 0.45, fd: 0.4, t, dur: 0.04, vol, a: 0.002, r: 0.5 });
  aud_tone(m, dest, { type: 'triangle', f: f * 1.5, f2: f * 0.6, fd: 0.12, t, dur: 0.01, vol: vol * 0.3, a: 0.001, r: 0.12 });
  aud_noise(m, dest, { t, dur: 0.05, type: 'lowpass', f: 700, q: 0.7, vol: vol * 0.35 });
}
function aud_deepKick(m, dest, t, vol) {
  aud_tone(m, dest, { type: 'sine', f: 120, f2: 36, fd: 0.16, t, dur: 0.1, vol, a: 0.002, r: 0.22 });
}
function aud_deepSplash(m, dest, t, vol) { // muffled underwater snare: band noise + a low "bloop"
  aud_noise(m, dest, { t, dur: 0.16, f: 900, f2: 500, q: 0.7, vol });
  aud_noise(m, dest, { t, dur: 0.05, type: 'highpass', f: 2600, q: 0.5, vol: vol * 0.4 });
  aud_tone(m, dest, { type: 'sine', f: 180, f2: 340, fd: 0.06, t, dur: 0.03, vol: vol * 0.5, a: 0.002, r: 0.08 });
}
function aud_deepDrip(m, dest, t, vol) { // droplet "hat"
  aud_tone(m, dest, { type: 'sine', f: 2200, f2: 3900, fd: 0.025, t, dur: 0.012, vol, a: 0.001, r: 0.03 });
}
function aud_deepSub(m, dest, t, midi, dur, vol) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sine', f, t, dur, vol, a: 0.008, r: 0.08 });
  aud_tone(m, dest, { type: 'triangle', f: f * 2, t, dur: dur * 0.6, vol: vol * 0.25, a: 0.006, r: 0.06, cut: 500 });
}
function aud_deepBubble(m, dest, t, midi, vol) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sine', f: f * 0.62, f2: f, fd: 0.035, t, dur: 0.04, vol, a: 0.002, r: 0.12 });
}
function aud_deepPad(m, dest, t, notes, dur, vol, cut) {
  for (const n of notes) {
    const f = aud_mtof(n);
    aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: dur * 0.3, r: 1.2, det: -11, cut });
    aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: dur * 0.3, r: 1.2, det: 11, cut });
  }
}
function aud_deepBrass(m, dest, t, midi, dur, vol) { // low brass swell
  const f = aud_mtof(midi), I = m.intensity;
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: Math.min(0.12, dur * 0.3), r: 0.25, cut: 260, cut2: 900 + I * 900, q: 1.4, vib: 7, vf: 5 });
  aud_tone(m, dest, { type: 'square', f: f * 0.5, t, dur, vol: vol * 0.35, a: 0.05, r: 0.2, cut: 400 });
}
function aud_deepOrgan(m, dest, t, midi, dur, vol) { // drawbar organ: 16' 8' 4' 2 2/3'
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sine', f: f * 0.5, t, dur, vol: vol * 0.7, a: 0.03, r: 0.3 });
  aud_tone(m, dest, { type: 'sine', f, t, dur, vol, a: 0.03, r: 0.3, vib: 5, vf: 6.5 });
  aud_tone(m, dest, { type: 'sine', f: f * 2, t, dur, vol: vol * 0.45, a: 0.03, r: 0.25 });
  aud_tone(m, dest, { type: 'sine', f: f * 3, t, dur, vol: vol * 0.2, a: 0.03, r: 0.2 });
}
function aud_deepWhale(m, dest, t, m1, m2, dur, vol) { // a moan: glide up, hold, sag down
  const f1 = aud_mtof(m1), f2 = aud_mtof(m2);
  aud_tone(m, dest, { type: 'sine', f: f1, f2, fd: dur * 0.45, t, dur: dur * 0.55, vol, a: dur * 0.25, r: 0.15, vib: 22, vf: 3.6 });
  aud_tone(m, dest, { type: 'sine', f: f2, f2: f1 * 0.84, fd: dur * 0.45, t: t + dur * 0.55, dur: dur * 0.45, vol: vol * 0.9, a: 0.08, r: 0.5, vib: 30, vf: 4.2 });
  aud_tone(m, dest, { type: 'triangle', f: f1 * 2, f2: f2 * 2, fd: dur * 0.45, t, dur: dur * 0.55, vol: vol * 0.12, a: dur * 0.3, r: 0.3, cut: 1800 });
}
function aud_deepPing(m, dest, t, f, vol) { // sonar
  aud_tone(m, dest, { type: 'sine', f, t, dur: 0.02, vol, a: 0.002, r: 1.5 });
  aud_tone(m, dest, { type: 'sine', f: f * 2.01, t, dur: 0.01, vol: vol * 0.18, a: 0.002, r: 0.5 });
}
function aud_deepDread(m, dest, t, dur, vol) { // minor-second cluster in the depths, slowly beating
  aud_tone(m, dest, { type: 'sawtooth', f: aud_mtof(38), t, dur, vol, a: dur * 0.4, r: 1.0, cut: 380, vib: 9, vf: 0.3 });
  aud_tone(m, dest, { type: 'sawtooth', f: aud_mtof(39), t, dur, vol: vol * 0.8, a: dur * 0.5, r: 1.0, cut: 380, vib: 9, vf: 0.23 });
  aud_tone(m, dest, { type: 'sine', f: aud_mtof(26), t, dur, vol: vol * 1.6, a: dur * 0.3, r: 1.0 });
}
function aud_deepRush(m, dest, t, dur, vol) { // rushing water riser
  aud_noise(m, dest, { t, dur, f: 220, f2: 4200, q: 2.2, vol, a: dur * 0.85, rise: true });
}

// r3: a drowned murmur choir: formant-filtered voices (vowel = two band-pass formants), an original chant cell
const AUD_DEEP_VOW = { u: [330, 820], o: [480, 900], a: [720, 1150], e: [430, 1700] };
function aud_deepVoice(m, dest, t, midi, dur, vol, v) {
  const f = aud_mtof(midi), F = AUD_DEEP_VOW[v] || AUD_DEEP_VOW.o;
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: Math.min(0.12, dur * 0.3), r: 0.25, ft: 'bandpass', cut: F[0], q: 4, det: -6, vib: 14, vf: 4.7 });
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol: vol * 0.6, a: Math.min(0.12, dur * 0.3), r: 0.25, ft: 'bandpass', cut: F[1], q: 6, det: 7 });
}
const AUD_DEEP_CHANT = [[0, 'u', 0, 0.3], [0.32, 'a', 1, 0.3], [0.64, 'o', 0, 0.45], [1.12, 'a', -2, 0.3], [1.44, 'u', 0, 0.3], [1.76, 'e', 1, 0.25], [2.04, 'o', -1, 0.7]];
function aud_deepChant(m, dest, t, root, vol, speed) { // several murmuring voices in octaves, slightly out of step
  const k = speed || 1;
  for (const [dt, v, st, d] of AUD_DEEP_CHANT) {
    aud_deepVoice(m, dest, t + dt * k, root + st, d * k, vol, v);
    aud_deepVoice(m, dest, t + dt * k + 0.025, root + st - 12, d * k, vol * 0.8, v);
    aud_noise(m, dest, { t: t + dt * k, dur: d * k * 0.7, f: 1800, q: 1.2, vol: vol * 0.25, a: 0.04 }); // breath
  }
}

// r4: leviathan howls rising through the music. A handful of long nodes each: pitch glides through band-pass formants
// (200-900 Hz, audible on laptop speakers) + noise texture, mostly into the echo send so they sound huge and far away.
function aud_deepHowlSt(m, t) {
  let h = m.deepH;
  if (!h || h.next > t + 400 || h.next < t - 400) h = m.deepH = { next: t + 16 + Math.random() * 14, prev: -1, lastBig: -99, duck: 0 };
  return h;
}
function aud_deepHowl(m, bus, send, t, kind, far) { // returns its length (s)
  const g = (far ? 0.7 : 1.6) * (kind === 2 ? 1.2 : 1), c = far ? 0.6 : 1; // the menu hears it further away: quieter, darker
  if (kind === 0) { // long whale-like moan sliding down
    const d = 4.6;
    aud_tone(m, send, { type: 'sawtooth', f: 233, f2: 104, fd: d, t, dur: d, vol: 0.34 * g, a: 1.1, r: 1.4, ft: 'bandpass', cut: 640 * c, cut2: 330 * c, q: 3.5, vib: 28, vf: 2.6 });
    aud_tone(m, send, { type: 'sawtooth', f: 236, f2: 106, fd: d, t: t + 0.05, dur: d, vol: 0.22 * g, a: 1.2, r: 1.4, ft: 'bandpass', cut: 1150 * c, cut2: 720 * c, q: 5, vib: 34, vf: 3.1 });
    aud_tone(m, bus, { type: 'triangle', f: 117, f2: 52, fd: d, t, dur: d, vol: 0.16 * g, a: 1.0, r: 1.2 });
    aud_noise(m, send, { t: t + 0.3, dur: d - 0.6, f: 420 * c, f2: 260 * c, q: 2.5, vol: 0.12 * g, a: 1.2 });
    return d + 1.4;
  }
  if (kind === 1) { // guttural roar: growling saws (fast vibrato = throat rattle) + roaring band noise
    const d = 3.0;
    aud_tone(m, send, { type: 'sawtooth', f: 82, f2: 66, fd: d, t, dur: d, vol: 0.32 * g, a: 0.45, r: 1.0, ft: 'bandpass', cut: 520 * c, cut2: 380 * c, q: 2.2, vib: 55, vf: 23 });
    aud_tone(m, send, { type: 'sawtooth', f: 123, f2: 98, fd: d, t: t + 0.03, dur: d, vol: 0.2 * g, a: 0.5, r: 1.0, ft: 'bandpass', cut: 880 * c, cut2: 600 * c, q: 3, vib: 60, vf: 19 });
    aud_noise(m, send, { t, dur: d, f: 380 * c, f2: 240 * c, q: 1.6, vol: 0.28 * g, a: 0.6 });
    aud_noise(m, bus, { t: t + 0.2, dur: d * 0.7, type: 'lowpass', f: 700 * c, f2: 300 * c, q: 0.7, vol: 0.14 * g, a: 0.4 });
    return d + 1.0;
  }
  // distant echoing call ... answered by another, further off
  aud_tone(m, send, { type: 'sawtooth', f: 330, f2: 262, fd: 1.3, t, dur: 1.4, vol: 0.26 * g, a: 0.35, r: 0.9, ft: 'bandpass', cut: 760 * c, cut2: 520 * c, q: 4, vib: 22, vf: 4.4 });
  aud_tone(m, send, { type: 'triangle', f: 660, f2: 524, fd: 1.3, t, dur: 1.4, vol: 0.06 * g, a: 0.4, r: 0.9 });
  const t2 = t + 2.1;
  aud_tone(m, send, { type: 'sawtooth', f: 247, f2: 185, fd: 1.6, t: t2, dur: 1.8, vol: 0.18 * g, a: 0.5, r: 1.2, ft: 'bandpass', cut: 560 * c, cut2: 380 * c, q: 4, vib: 26, vf: 3.6 });
  aud_noise(m, send, { t: t2, dur: 1.6, f: 340 * c, q: 3, vol: 0.06 * g, a: 0.5 });
  return 2.1 + 1.8 + 1.2;
}
// on a phrase boundary: maybe howl (race every ~20-45 s, menu every ~45-80 s), never right after the Cthulhu/Dagon cues
function aud_deepMaybeHowl(m, bus, send, t, far) {
  const h = aud_deepHowlSt(m, t);
  if (t < h.next) return;
  if (t - h.lastBig < 8) { h.next = t + 6; return; }
  let k = Math.floor(Math.random() * 3); if (k === h.prev) k = (k + 1) % 3; h.prev = k;
  const d = aud_deepHowl(m, bus, send, t + 0.05, k, far);
  h.duck = t + d; h.next = t + d + (far ? 45 + Math.random() * 35 : 20 + Math.random() * 25);
}

// r5: whispers (breathy sibilant formant noise) and a wet meat squelch
function aud_deepWhisper(m, dest, t, vol) {
  for (let k = 0; k < 5; k++) {
    const tt = t + k * 0.13 + Math.random() * 0.05;
    aud_noise(m, dest, { t: tt, dur: 0.1 + Math.random() * 0.08, type: 'highpass', f: 3800 + Math.random() * 1500, q: 0.8, vol: vol * 0.6, a: 0.02 });
    aud_noise(m, dest, { t: tt + 0.04, dur: 0.12, f: [700, 1100, 450][k % 3], q: 6, vol: vol * 0.5, a: 0.03 });
  }
}
function aud_deepSquish(m, dest, t, vol) {
  aud_noise(m, dest, { t, dur: 0.09, f: 1900, f2: 380, q: 2.5, vol, a: 0.003 });
  aud_noise(m, dest, { t: t + 0.02, dur: 0.14, type: 'lowpass', f: 900, f2: 250, q: 1.2, vol: vol * 0.8, a: 0.004 });
  aud_tone(m, dest, { type: 'sine', f: 240, f2: 110, fd: 0.08, t, dur: 0.05, vol: vol * 0.5, a: 0.002, r: 0.08 });
}

// ---------- RACE (104 BPM) ----------
function aud_deepRace(m, t, s, bus, send) {
  const S = AUD_DEEP_STEP, bar = Math.floor(s / 16), p = s % 16;
  const sec = Math.floor(bar / 8) % 4, bi = bar % 8, I = m.intensity, calm = m.voices > 75;
  const ch = AUD_DEEP_CH[(sec === 1 || sec === 3 ? AUD_DEEP_PB : AUD_DEEP_PA)[bi]];
  const fill = bi === 7 && p >= 8;
  if (p === 0 && bi % 4 === 0) aud_deepMaybeHowl(m, bus, send, t, 0);
  const howling = m.deepH && t < m.deepH.duck; // duck: thin the texture under a howl

  // --- drums ---
  if (sec !== 2) {
    if (!fill) {
      if (p === 0 || p === 8 || (p === 10 && sec === 3)) aud_deepKick(m, bus, t, p === 0 ? 0.85 : 0.7);
      if (p === 4 || p === 12) aud_deepSplash(m, bus, t, 0.3);
      if (p === 3) aud_deepTom(m, bus, t, 118, 0.42);
      if (p === 6) aud_deepTom(m, bus, t, 92, 0.5);
      if (p === 10 && sec !== 3) aud_deepTom(m, bus, t, 72, 0.6);
      if (p === 14) aud_deepTom(m, bus, t, 92, 0.45);
      if (p === 15 && (bi % 2 === 1 || I > 0.5)) aud_deepTom(m, bus, t, 68, 0.38);
    } else { // descending tom roll into the next section
      aud_deepTom(m, bus, t, 150 - (p - 8) * 11, 0.38 + (p - 8) * 0.04);
      if (p >= 12) aud_deepTom(m, bus, t + S * 0.5, 140 - (p - 8) * 11, 0.3);
      if (p === 8) aud_deepKick(m, bus, t, 0.9);
    }
    if (p % 4 === 2) aud_deepDrip(m, bus, t, 0.07);
    if ((sec === 3 || I > 0.45) && p % 2 === 1) aud_deepDrip(m, bus, t, 0.035 + 0.03 * I);
    if (p === 0 && bi === 0) aud_noise(m, bus, { t, dur: 0.9, type: 'lowpass', f: 1200, q: 0.6, vol: 0.12, a: 0.01 }); // section wash
  } else { // breakdown: slow heartbeat, toms gather at the end
    if (p === 0 || p === 3) aud_deepKick(m, bus, t, p === 0 ? 0.55 : 0.35);
    if (bi === 7 && p % 2 === 0) aud_deepTom(m, bus, t, 70 + p * 4, 0.2 + p * 0.025);
    if (bi === 7 && p === 0) aud_deepRush(m, bus, t, 16 * S, 0.2);
  }

  // --- pulsing sub-bass ---
  if (sec === 2) {
    if (p === 0 && bi % 2 === 0) aud_deepSub(m, bus, t, ch.r, 32 * S - 0.15, 0.24);
  } else if (p % 2 === 0) {
    const duck = (p === 0 || p === 8) ? 0.7 : 1;
    const up = (p === 14 && bi % 2 === 1) ? 12 : (p === 6 && sec === 3 ? 7 : 0);
    aud_deepSub(m, bus, t + 0.01, ch.r + up, S * 1.5, 0.2 * duck);
  }

  // --- pad (every chord change) ---
  if (p === 0 && bi % 2 === 0 && !calm) aud_deepPad(m, bus, t, ch.v, 32 * S - 0.2, sec === 2 ? 0.032 : 0.024, 520 + I * 900 + (sec === 2 ? 300 : 0));

  // --- bubbly arpeggio ---
  if ((sec === 0 || sec === 3 || (sec === 1 && I > 0.35)) && !calm && !howling) {
    const k = AUD_DEEP_ARP[p], n = ch.v[k % 4] + 12 + (k >= 4 ? 12 : 0);
    if (sec !== 0 || p % 2 === 0 || bi >= 4) aud_deepBubble(m, send, t, n, (sec === 3 ? 0.07 : 0.06) * (p % 4 === 0 ? 1.15 : 0.85));
    if (I > 0.6 && p % 2 === 1) aud_deepBubble(m, send, t, n + 12, 0.03 * I);
  }

  // --- brass theme (B, D); organ doubles it in D ---
  if (sec === 1 || sec === 3) {
    const mo = AUD_DEEP_MOT[AUD_DEEP_PHR[bi]];
    for (const nt of mo) {
      if (nt[0] !== p) continue;
      const midi = aud_deepN(nt[1], 50), len = nt[2] * S;
      aud_deepBrass(m, send, t, midi, len * 0.92, sec === 3 ? 0.085 : 0.1);
      if (sec === 3) aud_deepOrgan(m, send, t, midi + 12, len * 0.9, 0.035 + 0.02 * I);
    }
  }
  // A-section answer: organ stabs on the off-beat of bars 3 and 7
  if (sec === 0 && (bi === 3 || bi === 7) && (p === 6 || p === 10)) aud_deepOrgan(m, send, t, ch.v[p === 6 ? 2 : 1] + 12, S * 1.6, 0.05);

  // --- sonar pings + whale song ---
  if (p === 0 && ((sec === 0 && bi % 4 === 0) || sec === 2)) aud_deepPing(m, send, t, bi % 2 ? 1568 : 1760, 0.09);
  if (sec === 2 && p === 0 && (bi === 1 || bi === 5)) aud_deepWhale(m, send, t, bi === 1 ? 62 : 65, bi === 1 ? 69 : 74, 3.2, 0.11);
  if (sec === 3 && bi === 6 && p === 0 && I > 0.5) aud_deepWhale(m, send, t, 74, 81, 2.4, 0.07);

  // --- r3: the drowned choir: a low vowel pad every 4 bars (audible on laptops), murmur chants in the breakdown ---
  if (p === 0 && bi % 4 === 0 && !calm && !howling) { aud_deepVoice(m, bus, t, 50, 64 * S - 0.4, 0.03 + 0.02 * I, 'u'); aud_deepVoice(m, bus, t + 0.05, 51, 64 * S - 0.4, 0.018 + 0.02 * I, 'o'); }
  if (sec === 2 && p === 0 && (bi === 2 || bi === 6)) aud_deepChant(m, send, t, 50, 0.05, 1.1);
  if (sec === 3 && p === 8 && bi === 3 && I > 0.4) aud_deepChant(m, send, t, 62, 0.035, 0.8);
  // --- r5: chase layer (while the horror is on you): ticking, tremolo strings, a tense high choir, whispers ---
  if (m.deepChase && t - (m.deepChaseT || 0) > 40) m.deepChase = false; // a restart mid-chase must not leave it on
  if (m.deepChase) {
    aud_deepDrip(m, bus, t, p % 4 === 0 ? 0.08 : 0.04);
    if (p % 4 === 2) aud_deepTom(m, bus, t, 150, 0.22);
    if (p % 2 === 0) aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(ch.v[(p / 2) % 4] + 12), t, dur: S * 0.85, vol: 0.026, a: 0.005, r: 0.04, ft: 'bandpass', cut: 1300, q: 1.2 });
    if (p === 0 && bi % 2 === 0) aud_deepVoice(m, bus, t, 62, 32 * S - 0.2, 0.022, 'a');
    if (p === 8 && bi % 2 === 1) aud_deepWhisper(m, send, t, 0.05);
  }
  // --- dread: swells as the race intensifies ---
  if (I > 0.25 && p === 0 && bi % 4 === 0 && sec !== 2) aud_deepDread(m, bus, t, 64 * S - 0.3, 0.035 + 0.05 * I);
  if (I > 0.7 && p % 4 === 0 && sec === 3) aud_tone(m, send, { type: 'sawtooth', f: aud_mtof(ch.v[3] + 12), t, dur: S * 0.8, vol: 0.022, a: 0.01, r: 0.1, cut: 2400 }); // tremolo strings
  return S;
}

// ---------- MENU / OUTRO: abyssal ambient ----------
function aud_deepCalm(m, t, s, bright, bus, send) {
  const S = bright ? AUD_DEEP_FSTEP : AUD_DEEP_MSTEP, bar = Math.floor(s / 16), p = s % 16;
  const prog = bright ? ['D', 'Bb', 'Gm', 'D'] : ['Dm', 'Bbm', 'Gm', 'Eb'];
  const ch = AUD_DEEP_CH[prog[Math.floor(bar / 2) % 4]];
  if (p === 0 && bar % 4 === 0) { // the deep drone
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(26), t, dur: 64 * S - 0.4, vol: 0.26, a: 3, r: 2 });
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(38), t, dur: 64 * S - 0.4, vol: 0.14, a: 3, r: 2, vib: 4, vf: 0.2 });
  }
  if (p === 0 && bar % 2 === 0) aud_deepPad(m, bus, t, ch.v.map((n) => n + (bright ? 12 : 0)), 32 * S - 0.3, bright ? 0.028 : 0.03, bright ? 1300 : 650);
  if (p === 0 && bar % 2 === 1) aud_deepPing(m, send, t, bright ? 2093 : 1568, 0.1);
  if (p === 0 || p === 3) aud_deepKick(m, bus, t, (p === 0 ? 0.24 : 0.14) * (bright ? 1.2 : 1)); // slow heartbeat
  if (bar % 8 === 3 && p === 0) aud_deepWhale(m, send, t, bright ? 69 : 62, bright ? 76 : 70, 4.2, 0.12);
  if (bar % 8 === 6 && p === 8) aud_deepWhale(m, send, t, 57, 64, 3.4, 0.09);
  if (!bright && bar % 8 === 1 && p === 0) aud_deepChant(m, send, t, 50, 0.045, 1.3);
  if (!bright && bar % 4 === 2 && p === 0) aud_deepMaybeHowl(m, bus, send, t, 1);
  // sparse bubble melody drifting upward
  if (p % 2 === 0 && Math.random() < (bright ? 0.35 : 0.18)) {
    const k = Math.floor(Math.random() * 4), oct = Math.random() < 0.4 ? 24 : 12;
    aud_deepBubble(m, send, t, ch.v[k] + oct, bright ? 0.06 : 0.05);
  }
  if (bright && p % 4 === 2) aud_deepDrip(m, bus, t, 0.04);
  if (bright && p === 8 && bar % 2 === 0) aud_deepOrgan(m, send, t, ch.v[2] + 12, 8 * S, 0.04);
  return S;
}

// ---------- FINISH: ominous but triumphant ----------
function aud_deepFinish(m, t, s, bus, send) {
  const S = AUD_DEEP_FSTEP;
  if (s >= 32) return aud_deepCalm(m, t, s - 32, true, bus, send);
  if (s < 16) { // tom roll + organ climbing over a Bb pedal
    aud_deepTom(m, bus, t, 70 + s * 5, 0.3 + s * 0.02);
    if (s % 4 === 0) aud_deepKick(m, bus, t, 0.85);
    if (s % 2 === 0) aud_deepOrgan(m, send, t, aud_deepN(s / 2 + 3, 50), S * 1.8, 0.05);
    if (s === 0) { aud_deepPad(m, bus, t, AUD_DEEP_CH.Bb.v, 16 * S, 0.03, 900); aud_deepSub(m, bus, t, 34, 16 * S, 0.28); }
    if (s >= 8) aud_deepBubble(m, send, t, 74 + (s - 8) * 2, 0.05);
  } else if (s === 16) { // the Picardy D major, brass + organ + gong
    aud_deepKick(m, bus, t, 1); aud_deepTom(m, bus, t, 60, 0.7);
    aud_noise(m, bus, { t, dur: 2.2, f: 420, q: 0.9, vol: 0.18, a: 0.01 });
    aud_noise(m, bus, { t, dur: 1.4, type: 'highpass', f: 3500, q: 0.5, vol: 0.06, a: 0.01 });
    for (const n of AUD_DEEP_CH.D.v) { aud_deepBrass(m, bus, t, n, 1.8, 0.06); aud_deepOrgan(m, send, t, n + 12, 1.9, 0.03); }
    aud_deepSub(m, bus, t, 26, 2.2, 0.34);
    aud_deepPing(m, send, t, 1760, 0.08);
  } else if (s === 22) {
    aud_deepWhale(m, send, t, 69, 78, 2.6, 0.1);
  } else if (s === 28) {
    aud_deepPing(m, send, t, 2349, 0.07);
  }
  return S;
}

// ---------- cues ----------
function aud_deepCue(m, name, t, bus) {
  if (name === 'count') { aud_deepPing(m, bus, t, 1046, 0.32); aud_deepTom(m, bus, t, 90, 0.35); return true; }
  if (name === 'go') {
    aud_deepPing(m, bus, t, 2093, 0.3); aud_deepKick(m, bus, t, 0.9); aud_deepTom(m, bus, t, 70, 0.6);
    for (let k = 0; k < 8; k++) aud_deepBubble(m, bus, t + 0.03 + k * 0.035, 72 + k * 3, 0.14);
    return true;
  }
  if (name === 'lap') {
    aud_deepBrass(m, bus, t, 62, 0.16, 0.2); aud_deepBrass(m, bus, t + 0.17, 65, 0.16, 0.2); aud_deepBrass(m, bus, t + 0.34, 69, 0.4, 0.22);
    aud_deepPing(m, bus, t + 0.34, 1760, 0.15);
    return true;
  }
  if (name === 'finish') {
    aud_deepKick(m, bus, t, 1); aud_deepTom(m, bus, t, 60, 0.6);
    for (const n of AUD_DEEP_CH.D.v) aud_deepBrass(m, bus, t, n + 12, 0.9, 0.1);
    aud_noise(m, bus, { t, dur: 1.5, f: 420, q: 0.9, vol: 0.18, a: 0.01 });
    return true;
  }
  if (name === 'nitro') {
    aud_deepRush(m, bus, t, 0.45, 0.22);
    for (let k = 0; k < 10; k++) aud_deepBubble(m, bus, t + k * 0.03, 64 + k * 2.5, 0.12);
    return true;
  }
  if (name === 'crunch') { // a shell cracking: fast high-pass click + splintering noise + a short pitched crack
    aud_noise(m, bus, { t, dur: 0.018, type: 'highpass', f: 5200, q: 0.7, vol: 0.55, a: 0.001 });
    aud_noise(m, bus, { t: t + 0.006, dur: 0.09, f: 2600, f2: 900, q: 1.6, vol: 0.42, a: 0.001 });
    aud_noise(m, bus, { t: t + 0.035, dur: 0.05, f: 4200, q: 2.5, vol: 0.22, a: 0.001 });
    aud_tone(m, bus, { type: 'square', f: 1250, f2: 380, fd: 0.05, t, dur: 0.03, vol: 0.12, a: 0.001, r: 0.05, cut: 3800 });
    aud_tone(m, bus, { type: 'sine', f: 190, f2: 70, fd: 0.09, t, dur: 0.04, vol: 0.32, a: 0.002, r: 0.1 });
    return true;
  }
  if (name === 'cthulhu') { aud_deepHowlSt(m, t).lastBig = t; // the warning: a deep rumbling horn-groan, rising, with a dissonant minor second
    aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(26), f2: aud_mtof(29), fd: 2.2, t, dur: 2.4, vol: 0.2, a: 0.35, r: 0.9, cut: 260, cut2: 700, q: 2, vib: 18, vf: 5.5 });
    aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(27), f2: aud_mtof(30), fd: 2.2, t, dur: 2.4, vol: 0.14, a: 0.45, r: 0.9, cut: 240, cut2: 600, q: 2, vib: 22, vf: 4.3 });
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(14), t, dur: 2.6, vol: 0.4, a: 0.3, r: 1.0 });
    aud_noise(m, bus, { t, dur: 2.4, type: 'lowpass', f: 180, f2: 420, q: 0.8, vol: 0.22, a: 0.4, rise: true });
    aud_deepPing(m, bus, t + 0.05, 880, 0.12);
    aud_deepChant(m, bus, t + 0.15, 50, 0.07, 1.0); // the murmur rises with it
    return true;
  }
  if (name === 'dagon') { aud_deepHowlSt(m, t).lastBig = t; // a vast drowned groan: low horn through a throat formant, gurgling, bubbles
    aud_tone(m, bus, { type: 'sawtooth', f: 62, f2: 49, fd: 2.4, t, dur: 2.6, vol: 0.26, a: 0.5, r: 1.0, ft: 'bandpass', cut: 300, cut2: 520, q: 3, vib: 25, vf: 3.1 });
    aud_tone(m, bus, { type: 'sawtooth', f: 93, f2: 74, fd: 2.4, t, dur: 2.6, vol: 0.12, a: 0.6, r: 1.0, ft: 'bandpass', cut: 640, q: 4, vib: 30, vf: 2.7 });
    aud_tone(m, bus, { type: 'sine', f: 31, t, dur: 2.6, vol: 0.32, a: 0.4, r: 1.0 });
    for (let k = 0; k < 9; k++) aud_deepBubble(m, bus, t + 0.4 + k * 0.17 + Math.random() * 0.05, 52 + Math.floor(Math.random() * 12), 0.08);
    aud_noise(m, bus, { t, dur: 2.2, type: 'lowpass', f: 300, f2: 700, q: 0.8, vol: 0.18, a: 0.6, rise: true });
    return true;
  }
  if (name === 'croak') { // a Deep One: a wet, pulsing croak
    for (let k = 0; k < 7; k++) aud_tone(m, bus, { type: 'square', f: 105 - k * 4, t: t + k * 0.028, dur: 0.014, vol: 0.4, a: 0.001, r: 0.025, ft: 'bandpass', cut: 900, q: 2 });
    aud_tone(m, bus, { type: 'sawtooth', f: 180, f2: 120, fd: 0.25, t, dur: 0.22, vol: 0.28, a: 0.01, r: 0.1, ft: 'bandpass', cut: 700, q: 3 });
    return true;
  }
  if (name === 'burst') { // bursting through flesh: wet squelches, a crunch, a low thud, then a gore stinger chord and drips
    for (let k = 0; k < 6; k++) aud_deepSquish(m, bus, t + k * 0.035 + Math.random() * 0.02, 0.4 - k * 0.04);
    aud_noise(m, bus, { t, dur: 0.02, type: 'highpass', f: 4200, q: 0.7, vol: 0.4, a: 0.001 });
    aud_noise(m, bus, { t: t + 0.01, dur: 0.12, f: 2300, f2: 700, q: 1.8, vol: 0.32, a: 0.002 });
    aud_tone(m, bus, { type: 'sine', f: 85, f2: 28, fd: 0.5, t, dur: 0.18, vol: 0.75, a: 0.002, r: 0.5 });
    for (const n of [50, 51, 56]) aud_deepBrass(m, bus, t + 0.12, n, 1.1, 0.11); // dissonant brass cluster: D, Eb, Ab
    aud_deepVoice(m, bus, t + 0.14, 74, 0.9, 0.06, 'a'); aud_deepVoice(m, bus, t + 0.16, 75, 0.9, 0.05, 'e');
    aud_tone(m, bus, { type: 'sawtooth', f: 160, f2: 60, fd: 0.9, t: t + 0.1, dur: 0.9, vol: 0.12, a: 0.01, r: 0.3, ft: 'bandpass', cut: 500, q: 3 });
    for (let k = 0; k < 7; k++) aud_deepBubble(m, bus, t + 0.5 + k * 0.12 + Math.random() * 0.05, 66 - k * 2, 0.07); // dripping
    return true;
  }
  if (name === 'smash') { // r7: smashing a Cthulhu-weird obstacle: stone cracking + a wet ichor squelch + a short gory sting
    aud_noise(m, bus, { t, dur: 0.02, type: 'highpass', f: 3600, q: 0.7, vol: 0.45, a: 0.001 });
    aud_noise(m, bus, { t: t + 0.008, dur: 0.16, f: 1500, f2: 420, q: 1.4, vol: 0.34, a: 0.002 });
    for (let k = 0; k < 3; k++) aud_noise(m, bus, { t: t + 0.05 + k * 0.045, dur: 0.04, f: 2400 - k * 500, q: 2, vol: 0.14, a: 0.001 });
    aud_tone(m, bus, { type: 'sine', f: 110, f2: 40, fd: 0.25, t, dur: 0.1, vol: 0.5, a: 0.002, r: 0.25 });
    aud_deepSquish(m, bus, t + 0.03, 0.3); aud_deepSquish(m, bus, t + 0.09, 0.2);
    aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(62), t: t + 0.05, dur: 0.3, vol: 0.05, a: 0.005, r: 0.25, ft: 'bandpass', cut: 900, q: 2 });
    aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(63), t: t + 0.05, dur: 0.3, vol: 0.04, a: 0.005, r: 0.25, ft: 'bandpass', cut: 1200, q: 2 });
    return true;
  }
  if (name === 'squelch') { // slammed into rubbery flesh
    aud_tone(m, bus, { type: 'sine', f: 120, f2: 55, fd: 0.3, t, dur: 0.12, vol: 0.6, a: 0.002, r: 0.3 });
    aud_tone(m, bus, { type: 'triangle', f: 190, t, dur: 0.25, vol: 0.18, a: 0.005, r: 0.15, vib: 70, vf: 11 });
    aud_deepSquish(m, bus, t + 0.01, 0.3);
    return true;
  }
  if (name === 'wallrise') { aud_deepHowlSt(m, t).lastBig = t; // the body heaves up: a slow groan, creaking flesh, heartbeat
    aud_tone(m, bus, { type: 'sawtooth', f: 52, f2: 70, fd: 2.6, t, dur: 2.8, vol: 0.24, a: 0.6, r: 0.8, ft: 'bandpass', cut: 260, cut2: 480, q: 3, vib: 22, vf: 2.4 });
    aud_tone(m, bus, { type: 'sawtooth', f: 78, f2: 104, fd: 2.6, t, dur: 2.8, vol: 0.12, a: 0.7, r: 0.8, ft: 'bandpass', cut: 620, q: 4 });
    aud_noise(m, bus, { t, dur: 2.6, f: 300, f2: 900, q: 4, vol: 0.16, a: 1.2, rise: true });
    for (let k = 0; k < 4; k++) { aud_deepKick(m, bus, t + 0.3 + k * 0.62, 0.55); aud_deepKick(m, bus, t + 0.5 + k * 0.62, 0.35); }
    return true;
  }
  if (name === 'chase' || name === 'growl') { // the horror: a looming roar (the full one starts the chase layer)
    const big = name === 'chase'; m.deepChaseT = t; if (big) { m.deepChase = true; aud_deepHowlSt(m, t).lastBig = t; }
    const d = big ? 2.4 : 1.4, g = big ? 2.4 : 1.7;
    aud_tone(m, bus, { type: 'sawtooth', f: 74, f2: 58, fd: d, t, dur: d, vol: 0.3 * g, a: 0.25, r: 0.6, ft: 'bandpass', cut: 480, cut2: 320, q: 2.4, vib: 60, vf: 21 });
    aud_tone(m, bus, { type: 'sawtooth', f: 111, f2: 87, fd: d, t: t + 0.03, dur: d, vol: 0.2 * g, a: 0.3, r: 0.6, ft: 'bandpass', cut: 900, cut2: 600, q: 3, vib: 55, vf: 17 });
    aud_noise(m, bus, { t, dur: d, f: 420, f2: 260, q: 1.5, vol: 0.3 * g, a: 0.3 });
    aud_tone(m, bus, { type: 'sawtooth', f: 620, f2: 380, fd: d * 0.6, t: t + 0.1, dur: d * 0.6, vol: 0.06 * g, a: 0.1, r: 0.3, ft: 'bandpass', cut: 1400, q: 5 }); // shriek on top
    if (big) aud_deepWhisper(m, bus, t + d, 0.08);
    return true;
  }
  if (name === 'chaseoff') { m.deepChase = false; aud_deepPing(m, bus, t, 1046, 0.08); return true; }
  if (name === 'collapse') { // the temple gives way: deep rumble, stone grinding, sharp cracks
    aud_noise(m, bus, { t, dur: 2.0, type: 'lowpass', f: 160, f2: 520, q: 0.8, vol: 0.4, a: 0.5, rise: true });
    aud_noise(m, bus, { t: t + 0.2, dur: 1.6, f: 320, q: 3, vol: 0.18, a: 0.4 });
    for (let k = 0; k < 4; k++) { const tt = t + 0.3 + k * 0.35 + Math.random() * 0.1; aud_noise(m, bus, { t: tt, dur: 0.03, type: 'highpass', f: 3000, q: 0.7, vol: 0.32, a: 0.001 }); aud_noise(m, bus, { t: tt + 0.01, dur: 0.12, f: 1300, f2: 500, q: 1.4, vol: 0.2, a: 0.002 }); }
    aud_tone(m, bus, { type: 'sine', f: 55, f2: 38, fd: 1.6, t, dur: 1.6, vol: 0.3, a: 0.4, r: 0.6 });
    return true;
  }
  if (name === 'scare') { // a face out of the murk: a shriek, whispers, a hit
    aud_tone(m, bus, { type: 'sawtooth', f: 880, f2: 1480, fd: 0.35, t, dur: 0.5, vol: 0.12, a: 0.01, r: 0.3, ft: 'bandpass', cut: 1700, q: 3, vib: 60, vf: 9 });
    aud_tone(m, bus, { type: 'sawtooth', f: 932, f2: 1400, fd: 0.35, t, dur: 0.5, vol: 0.08, a: 0.01, r: 0.3, ft: 'bandpass', cut: 2600, q: 4 });
    aud_tone(m, bus, { type: 'sine', f: 90, f2: 40, fd: 0.3, t, dur: 0.12, vol: 0.5, a: 0.002, r: 0.3 });
    aud_deepWhisper(m, bus, t + 0.05, 0.12);
    return true;
  }
  if (name === 'impact') { // a heavy underwater thud + muffled debris
    aud_tone(m, bus, { type: 'sine', f: 95, f2: 24, fd: 0.7, t, dur: 0.25, vol: 0.9, a: 0.002, r: 0.8 });
    aud_tone(m, bus, { type: 'triangle', f: 160, f2: 45, fd: 0.25, t, dur: 0.06, vol: 0.3, a: 0.002, r: 0.3 });
    aud_noise(m, bus, { t, dur: 0.9, type: 'lowpass', f: 1400, f2: 160, q: 0.7, vol: 0.45, a: 0.003 });
    for (let k = 0; k < 5; k++) aud_noise(m, bus, { t: t + 0.12 + k * 0.07 + Math.random() * 0.04, dur: 0.05, f: 700 + Math.random() * 500, q: 1.2, vol: 0.12 });
    return true;
  }
  if (name === 'tentacle') { // the slam: a deep thud, a growl, a splash of silt
    aud_tone(m, bus, { type: 'sine', f: 70, f2: 26, fd: 0.5, t, dur: 0.2, vol: 0.75, a: 0.003, r: 0.6 });
    aud_tone(m, bus, { type: 'sawtooth', f: 46, f2: 38, fd: 0.8, t, dur: 0.5, vol: 0.16, a: 0.02, r: 0.6, cut: 240, vib: 40, vf: 9 });
    aud_noise(m, bus, { t, dur: 0.5, type: 'lowpass', f: 900, f2: 200, q: 0.7, vol: 0.3 });
    return true;
  }
  return false;
}

audRegisterStyle('deep_', {
  scenes: ['undersea'],
  bpm: { race: 104, menu: 66, finish: 96 },
  race: aud_deepRace,
  menu(m, t, s, bus, send) { return aud_deepCalm(m, t, s, false, bus, send); },
  finish: aud_deepFinish,
  cue: aud_deepCue,
  send: { race: [0.34, 2600], menu: [0.5, 1800], finish: [0.4, 3000] }
});
