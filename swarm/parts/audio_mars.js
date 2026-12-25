// audio_mars.js: "Mars" score. Cinematic analog-synth space music in D minor with Lydian colour (Bbmaj7#11):
// deep drones, slow-attack brass pads, a gated arpeggio sequencer, metallic/industrial percussion and radio telemetry
// blips (incl. a Quindar-style beep). Original material. Registered via audRegisterStyle('mars_', ...).
const AUD_MARS_STEP = 60 / 104 / 4;   // race: 104 BPM, heavy and driving
const AUD_MARS_MSTEP = 60 / 64 / 4;   // menu: slow ambient
// chords: bass root, arp tones (ascending), brass pad voicing
const AUD_MARS_CH = {
  Dm: { r: 38, arp: [50, 57, 62, 65, 69, 76], pad: [57, 62, 65] },
  Bb: { r: 34, arp: [46, 53, 58, 62, 64, 69], pad: [58, 62, 69] },  // Bbmaj7#11 (Lydian)
  Gm: { r: 43, arp: [55, 62, 67, 70, 74, 77], pad: [58, 62, 67] },
  A: { r: 45, arp: [57, 64, 69, 71, 73, 76], pad: [57, 61, 64] },
  C: { r: 36, arp: [48, 55, 60, 64, 67, 74], pad: [55, 60, 64] },
  D: { r: 38, arp: [50, 57, 62, 66, 69, 74], pad: [62, 66, 69] }
};
const AUD_MARS_PROG = ['Dm', 'Dm', 'Bb', 'Bb', 'Gm', 'Gm', 'A', 'A'];
const AUD_MARS_PROG_BD = ['Dm', 'Dm', 'Bb', 'Bb', 'Dm', 'Dm', 'Bb', 'A'];
const AUD_MARS_ARP = [0, 2, 1, 3, 0, 2, 1, 4, 0, 2, 1, 3, 5, 4, 2, 1];
const AUD_MARS_GATE = [1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0];
// lead (section D): per bar [[step, midi, lenSteps]]
const AUD_MARS_LEAD = [
  [[0, 69, 10], [10, 74, 6]], [[0, 77, 8], [8, 76, 4], [12, 74, 4]],
  [[0, 74, 12], [12, 72, 4]], [[0, 70, 8], [8, 72, 4], [12, 74, 4]],
  [[0, 79, 10], [10, 77, 6]], [[0, 74, 8], [8, 77, 8]],
  [[0, 76, 12], [12, 73, 4]], [[0, 76, 16]]
];
function aud_marsSt(m) { return m.mars || (m.mars = { prev: 0 }); }
function aud_marsHash(a, b) { const s = Math.sin(a * 91.7 + b * 47.3) * 24634.6345; return s - Math.floor(s); }

// ---------- instruments ----------
function aud_marsDrone(m, dest, t, dur, root, vol) {
  const f = aud_mtof(root);
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol: vol * 0.55, a: 1.2, r: 1.4, det: -7, cut: 220, cut2: 380, q: 1.5 });
  aud_tone(m, dest, { type: 'sawtooth', f: f * 1.5, t, dur, vol: vol * 0.3, a: 1.6, r: 1.4, det: 6, cut: 300, q: 1 });
  aud_tone(m, dest, { type: 'sine', f: f / 2, t, dur, vol, a: 0.8, r: 1.2 });
}
function aud_marsBrass(m, dest, t, midi, dur, vol, bright) { // slow-attack brass-like pad voice
  const f = aud_mtof(midi), c = 500 + (bright || 0) * 1400;
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: Math.min(0.6, dur * 0.4), r: 0.7, det: -9, cut: c, cut2: c * 2.2, q: 1.2 });
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: Math.min(0.7, dur * 0.45), r: 0.7, det: 9, cut: c, cut2: c * 2.2, q: 1.2 });
}
function aud_marsLead(m, dest, t, midi, dur, vol) { // brassy lead with portamento + slow vibrato
  const S = aud_marsSt(m), f = aud_mtof(midi), prev = S.prev ? aud_mtof(S.prev) : f, I = m.intensity;
  aud_tone(m, dest, { type: 'sawtooth', f: prev, f2: f, fd: 0.09, t, dur, vol, a: 0.12, r: 0.35, cut: 900 + I * 900, cut2: 2400 + I * 1200, q: 2, vib: 9, vf: 4.8 });
  aud_tone(m, dest, { type: 'square', f: prev / 2, f2: f / 2, fd: 0.09, t, dur, vol: vol * 0.35, a: 0.15, r: 0.3, cut: 1200 });
  S.prev = midi;
}
function aud_marsSeq(m, dest, t, midi, vol, cut) { // gated analog sequencer pulse
  aud_tone(m, dest, { type: 'sawtooth', f: aud_mtof(midi), t, dur: 0.05, vol, a: 0.003, r: 0.07, cut: cut * 2.2, cut2: cut * 0.5, q: 7 });
}
function aud_marsBass(m, dest, t, midi, dur, vol, cut) {
  aud_tone(m, dest, { type: 'sawtooth', f: aud_mtof(midi), t, dur, vol, a: 0.005, r: 0.06, cut: cut * 2, cut2: cut, q: 3 });
  aud_tone(m, dest, { type: 'sine', f: aud_mtof(midi), t, dur, vol: vol * 0.55, a: 0.005, r: 0.08 });
}
function aud_marsKick(m, dest, t, vol) {
  aud_tone(m, dest, { type: 'sine', f: 125, f2: 38, fd: 0.14, t, dur: 0.05, vol, a: 0.002, r: 0.26 });
  aud_noise(m, dest, { t, dur: 0.02, f: 2500, q: 1, vol: vol * 0.12 });
}
function aud_marsSnare(m, dest, t, vol) { // heavy industrial snare: low body + gritty noise
  aud_tone(m, dest, { type: 'triangle', f: 190, f2: 120, t, dur: 0.06, vol: vol * 0.6, a: 0.002, r: 0.1 });
  aud_noise(m, dest, { t, dur: 0.2, f: 1400, q: 0.7, vol });
  aud_noise(m, dest, { t: t + 0.01, dur: 0.12, type: 'highpass', f: 5000, q: 0.5, vol: vol * 0.35 });
}
function aud_marsMetal(m, dest, t, vol, base) { // metallic clank: inharmonic partials + noise burst
  const f = base || 420;
  for (const [k, g] of [[1, 1], [2.76, 0.6], [5.4, 0.4], [8.93, 0.25]]) aud_tone(m, dest, { type: 'sine', f: f * k, t, dur: 0.01, vol: vol * g, a: 0.001, r: 0.18 / Math.sqrt(k) + 0.05 });
  aud_noise(m, dest, { t, dur: 0.05, f: f * 6, q: 3, vol: vol * 0.5 });
}
function aud_marsHat(m, dest, t, vol, open) {
  aud_noise(m, dest, { t, dur: open ? 0.16 : 0.03, type: 'highpass', f: 8000, q: 0.6, vol });
}
function aud_marsTom(m, dest, t, vol, f) { // taiko-like low drum
  aud_tone(m, dest, { type: 'sine', f: (f || 95) * 1.4, f2: f || 95, fd: 0.08, t, dur: 0.25, vol, a: 0.002, r: 0.3 });
  aud_noise(m, dest, { t, dur: 0.08, type: 'lowpass', f: 600, q: 0.6, vol: vol * 0.35 });
}
function aud_marsBlip(m, dest, t, f, vol, two) { // radio telemetry
  aud_tone(m, dest, { type: 'sine', f, t, dur: 0.03, vol, a: 0.002, r: 0.03 });
  if (two) aud_tone(m, dest, { type: 'sine', f: f * 1.5, t: t + 0.06, dur: 0.03, vol: vol * 0.8, a: 0.002, r: 0.03 });
}
function aud_marsQuindar(m, dest, t, vol) { // NASA-radio-style tone burst
  aud_tone(m, dest, { type: 'sine', f: 2525, t, dur: 0.22, vol, a: 0.005, r: 0.02 });
}
function aud_marsWind(m, dest, t, dur, vol) {
  aud_noise(m, dest, { t, dur, type: 'bandpass', f: 300, f2: 900, q: 1.5, vol, a: dur * 0.5 });
}
function aud_marsRiser(m, dest, t, dur, vol) {
  aud_noise(m, dest, { t, dur, f: 200, f2: 6000, q: 4, vol, a: dur * 0.9, rise: true });
  aud_tone(m, dest, { type: 'sawtooth', f: 60, f2: 240, t, dur, vol: vol * 0.25, a: dur * 0.8, r: 0.05, cut: 400, cut2: 3000 });
}

// ---------- RACE ----------
function aud_marsRace(m, t, s, bus, send) {
  const S = AUD_MARS_STEP, bar = Math.floor(s / 16), p = s % 16;
  const sec = Math.floor(bar / 8) % 4, bi = bar % 8, I = m.intensity, busy = m.voices > 80;
  const ch = AUD_MARS_CH[(sec === 2 ? AUD_MARS_PROG_BD : AUD_MARS_PROG)[bi]];
  const barDur = 16 * S;

  // ---- drums ----
  const fill = bi === 7 && p >= 12 && sec !== 2;
  if (sec === 0) {
    if (p === 0 || p === 10) aud_marsKick(m, bus, t, 0.75);
    if (p === 8 && bi % 2 === 1) aud_marsMetal(m, send, t, 0.08, 380);
    if (I > 0.3 && p % 2 === 0) aud_marsHat(m, bus, t, 0.03 + 0.03 * I, false);
  } else if (sec === 1) {
    if (!fill && (p === 0 || p === 6 || p === 8 || (p === 11 && bi % 2))) aud_marsKick(m, bus, t, 0.8);
    if (p === 4 || p === 12) aud_marsSnare(m, bus, t, 0.28);
    if (p === 14 && bi % 2 === 1) aud_marsMetal(m, send, t, 0.1, 460);
    if (p % 2 === 0) aud_marsHat(m, bus, t, p % 4 === 2 ? 0.07 : 0.04, false);
    if (I > 0.5 && p % 2 === 1) aud_marsHat(m, bus, t, 0.03 * I, false);
  } else if (sec === 2) {
    if (p === 0) aud_marsTom(m, bus, t, 0.7, 70);
    if (p === 10 && bi % 2 === 1) aud_marsTom(m, bus, t, 0.45, 95);
    if (bi === 7 && p === 0) aud_marsRiser(m, bus, t, barDur, 0.22);
    if (bi >= 4 && p % 4 === 2) aud_marsHat(m, bus, t, 0.03, false);
  } else {
    if (!fill && p % 4 === 0) aud_marsKick(m, bus, t, 0.82);
    if (p === 4 || p === 12) aud_marsSnare(m, bus, t, 0.3);
    if (p % 4 === 2) aud_marsHat(m, bus, t, 0.09, p === 14);
    if (p % 2 === 1 && I > 0.2) aud_marsHat(m, bus, t, 0.025 + 0.03 * I, false);
    if ((p === 3 || p === 11) && !busy) aud_marsMetal(m, send, t, 0.06 + 0.04 * I, 520);
  }
  if (fill) aud_marsTom(m, bus, t, 0.45 + (p - 12) * 0.1, [110, 95, 82, 70][p - 12]);
  if (bi === 0 && p === 0 && sec !== 2) aud_noise(m, bus, { t, dur: 1.4, type: 'highpass', f: 4000, q: 0.5, vol: 0.07, a: 0.01 });

  // ---- drone + bass ----
  if (p === 0 && bi % 2 === 0) aud_marsDrone(m, bus, t, barDur * 2 - 0.2, ch.r, sec === 2 ? 0.13 : 0.09);
  const bc = 280 + I * 900;
  if (sec === 1 || sec === 3) {
    if (p % 2 === 0 && !(fill && p > 12)) aud_marsBass(m, bus, t, ch.r + ((p === 6 || p === 14) ? 12 : 0), S * 1.3, 0.1, bc);
  } else if (sec === 0) {
    if (p === 0 || p === 10) aud_marsBass(m, bus, t, ch.r, S * (p ? 5 : 9), 0.1, 200 + I * 300);
  }

  // ---- brass pads ----
  if (p === 0 && (sec === 1 || sec === 3 || (sec === 2 && bi % 2 === 0))) {
    const dur = sec === 2 ? barDur * 2 - 0.15 : barDur - 0.08, v = sec === 2 ? 0.035 : 0.028 + 0.012 * I;
    for (const n of ch.pad) aud_marsBrass(m, bus, t, n, dur, v, sec === 3 ? 0.6 + 0.4 * I : 0.25 * I);
  }
  if (sec === 0 && p === 0 && bi % 4 === 0) for (const n of ch.pad) aud_marsBrass(m, bus, t, n - 12, barDur * 4 - 0.3, 0.03, 0);

  // ---- sequencer arp ----
  if (sec !== 2 || bi >= 4) {
    const k = AUD_MARS_ARP[p];
    if (AUD_MARS_GATE[p] || sec === 3) {
      const lc = (sec === 2 ? 500 : 700) + I * 2600 + (sec === 3 ? 600 : 0);
      const midi = ch.arp[k] + (sec === 3 ? 12 : 0);
      aud_marsSeq(m, send, t, midi, sec === 2 ? 0.05 : 0.065, lc);
      if (I > 0.55 && !busy && p % 2 === 0) aud_marsSeq(m, send, t, midi + 12, 0.03 * I, lc);
    }
  }

  // ---- lead (section D) ----
  if (sec === 3) {
    for (const [st, midi, len] of AUD_MARS_LEAD[bi]) if (st === p) aud_marsLead(m, send, t, midi, len * S * 0.95, 0.08 + 0.03 * I);
  }
  // breakdown: lonely Lydian horn call
  if (sec === 2 && p === 0 && (bi === 2 || bi === 6)) { aud_marsSt(m).prev = 0; aud_marsLead(m, send, t, 76, barDur * 0.9, 0.07); }
  if (sec === 2 && p === 8 && (bi === 3 || bi === 7)) aud_marsLead(m, send, t, bi === 7 ? 73 : 69, barDur * 0.45, 0.06);

  // ---- telemetry ----
  if (bi === 0 && p === 2) aud_marsQuindar(m, send, t, 0.035);
  const h = aud_marsHash(bar, p);
  if (!busy && h > (sec === 2 ? 0.82 : 0.9)) aud_marsBlip(m, send, t + S * 0.5, 1600 + Math.floor(h * 9) * 220, 0.03, h > 0.96);
  return S;
}

// ---------- MENU / OUTRO (ambient drone, sparse blips) ----------
const AUD_MARS_CALM = ['Dm', 'Bb', 'Gm', 'A'];
function aud_marsCalm(m, t, s, bus, send, bright) {
  const S = AUD_MARS_MSTEP, bar = Math.floor(s / 16), p = s % 16;
  const ch = AUD_MARS_CH[(bright ? ['D', 'Bb', 'C', 'D'] : AUD_MARS_CALM)[Math.floor(bar / 4) % 4]];
  const barDur = 16 * S;
  if (p === 0 && bar % 4 === 0) {
    aud_marsDrone(m, bus, t, barDur * 4 - 0.3, ch.r - (bright ? 0 : 12) + 12, bright ? 0.16 : 0.24);
    for (const n of ch.pad) aud_marsBrass(m, bus, t, n + (bright ? 12 : 0), barDur * 4 - 0.4, bright ? 0.03 : 0.028, bright ? 0.4 : 0);
  }
  if (p === 0 && bar % 4 === 2) aud_marsWind(m, bus, t, barDur * 1.5, 0.05);
  // slow, far-away sequencer phrase
  if ((bar % 4 === 1 || (bright && bar % 2 === 1)) && p % 2 === 0 && p < 12) {
    const k = [0, 2, 4, 3, 5, 2][p / 2];
    aud_marsSeq(m, send, t, ch.arp[k] + 12, bright ? 0.05 : 0.04, bright ? 1600 : 900);
  }
  // deep metallic ping
  if (bar % 8 === 4 && p === 8) aud_marsMetal(m, send, t, 0.07, 210);
  if (bright && p === 0) aud_marsTom(m, bus, t, 0.2, 70);
  // telemetry
  if (bar % 8 === 0 && p === 4) aud_marsQuindar(m, send, t, 0.03);
  const h = aud_marsHash(bar * 3 + 1, p);
  if (h > 0.93) aud_marsBlip(m, send, t, 1400 + Math.floor(h * 13) * 160, 0.03, h > 0.975);
  return S;
}

// ---------- FINISH (majestic synth fanfare, then a brighter calm) ----------
const AUD_MARS_FAN = [[0, 69, 3], [3, 74, 1], [4, 77, 4], [8, 76, 2], [10, 77, 2], [12, 79, 4], [16, 81, 14]];
function aud_marsFinish(m, t, s, bus, send) {
  if (s >= 40) return aud_marsCalm(m, t, s - 40, bus, send, true);
  const S = AUD_MARS_STEP;
  if (s === 0) aud_marsSt(m).prev = 0;
  for (const [st, midi, len] of AUD_MARS_FAN) {
    if (st !== s) continue;
    aud_marsLead(m, send, t, midi, len * S * 0.97, 0.12);
    aud_marsBrass(m, bus, t, midi - 12, len * S, 0.05, 0.8);
  }
  if (s === 0) { for (const n of AUD_MARS_CH.Dm.pad) aud_marsBrass(m, bus, t, n, 8 * S, 0.05, 0.5); aud_marsDrone(m, bus, t, 16 * S, 38, 0.18); aud_marsKick(m, bus, t, 0.9); }
  if (s === 8) { for (const n of AUD_MARS_CH.C.pad) aud_marsBrass(m, bus, t, n, 8 * S, 0.05, 0.6); aud_marsKick(m, bus, t, 0.8); aud_marsBass(m, bus, t, 36, 8 * S, 0.15, 400); }
  if (s < 16 && s % 4 === 0) aud_marsTom(m, bus, t, 0.4, 82);
  if (s >= 12 && s < 16) for (let k = 0; k < 3; k++) aud_marsTom(m, bus, t + k * S / 3, 0.25 + (s - 12) * 0.08, 74); // timpani roll
  if (s === 12) aud_noise(m, bus, { t, dur: 4 * S, type: 'highpass', f: 3000, f2: 9000, q: 0.6, vol: 0.12, a: 4 * S * 0.9, rise: true });
  if (s === 16) {
    aud_marsKick(m, bus, t, 1.1); aud_marsMetal(m, send, t, 0.12, 300);
    aud_noise(m, bus, { t, dur: 1.6, type: 'highpass', f: 4500, q: 0.5, vol: 0.13, a: 0.01 });
    for (const n of AUD_MARS_CH.D.pad.concat([74])) aud_marsBrass(m, bus, t, n, 16 * S, 0.055, 1);
    aud_marsDrone(m, bus, t, 24 * S, 38, 0.24);
    aud_marsBass(m, bus, t, 26, 14 * S, 0.18, 300);
  }
  if (s >= 16 && s < 32 && s % 2 === 0) aud_marsSeq(m, send, t, AUD_MARS_CH.D.arp[(s / 2) % 6] + 12, 0.05, 2400);
  if (s === 24 || s === 28) aud_marsTom(m, bus, t, 0.5, 70);
  if (s === 30) aud_marsQuindar(m, send, t, 0.035);
  return S;
}

// ---------- crashable smash sounds (v6.7): 'marsSmash0..3' with nitro, 'marsBump0..3' without ----------
function aud_marsShatter(m, bus, t, v, f0, n) { // glassy/crystal shatter: a shower of high inharmonic pings over a hiss
  aud_noise(m, bus, { t, dur: 0.35, type: 'highpass', f: 3500, f2: 7000, q: 0.7, vol: v * 0.5 });
  for (let k = 0; k < n; k++) {
    const tt = t + k * 0.022 + Math.random() * 0.03, f = f0 * (1 + Math.random() * 2.2);
    aud_tone(m, bus, { type: 'sine', f, t: tt, dur: 0.01, vol: v * (0.32 - k * 0.012), a: 0.001, r: 0.12 + Math.random() * 0.2 });
  }
}
function aud_marsCrunch(m, bus, t, v, low) { // impact thud + gritty crunch
  aud_tone(m, bus, { type: 'sine', f: low * 2.6, f2: low, fd: 0.12, t, dur: 0.05, vol: v, a: 0.002, r: 0.22 });
  aud_noise(m, bus, { t, dur: 0.16, type: 'lowpass', f: 1400, f2: 300, q: 0.8, vol: v * 0.7 });
  for (let k = 0; k < 6; k++) aud_noise(m, bus, { t: t + k * 0.02 + Math.random() * 0.01, dur: 0.015, f: 900 + Math.random() * 2500, q: 3, vol: v * 0.35 });
}
function aud_marsSmashCue(m, name, t, bus) {
  const sm = name.indexOf('marsSmash') === 0, bp = name.indexOf('marsBump') === 0;
  if (!sm && !bp) return false;
  const k = +name.slice(sm ? 9 : 8) || 0, v = sm ? 1 : 0.55;
  if (k === 0) { aud_marsCrunch(m, bus, t, 0.35 * v, 70); aud_marsShatter(m, bus, t + 0.01, 0.6 * v, 2200, sm ? 16 : 8); aud_tone(m, bus, { type: 'sine', f: 1318, t: t + 0.05, dur: 0.02, vol: 0.12 * v, a: 0.002, r: 0.9 }); }
  else if (k === 1) { aud_marsCrunch(m, bus, t, 0.6 * v, 55); aud_marsMetal(m, bus, t + 0.01, 0.22 * v, 330); aud_marsMetal(m, bus, t + 0.09, 0.12 * v, 520); }
  else if (k === 2) { aud_marsCrunch(m, bus, t, 0.35 * v, 80); aud_marsShatter(m, bus, t, 0.5 * v, 1700, sm ? 14 : 7); aud_noise(m, bus, { t: t + 0.03, dur: 0.25, f: 4000, f2: 900, q: 9, vol: 0.2 * v }); } // + electric zap
  else { aud_marsCrunch(m, bus, t, 0.6 * v, 48); aud_noise(m, bus, { t: t + 0.02, dur: 0.7, type: 'highpass', f: 2500, f2: 5000, q: 0.6, vol: 0.22 * v, a: 0.05 }); } // rock + frost hiss
  if (sm) aud_noise(m, bus, { t, dur: 0.5, type: 'lowpass', f: 600, f2: 2400, q: 1, vol: 0.18, a: 0.02 }); // nitro whoosh through it
  return true;
}

// ---------- cues ----------
function aud_marsCue(m, name, t, bus) {
  if (aud_marsSmashCue(m, name, t, bus)) return true;
  if (name === 'count') { aud_marsQuindar(m, bus, t, 0.12); aud_tone(m, bus, { type: 'sine', f: 440, t, dur: 0.12, vol: 0.18, a: 0.004, r: 0.08 }); return true; }
  if (name === 'go') {
    aud_marsKick(m, bus, t, 0.9); aud_marsMetal(m, bus, t, 0.12, 360);
    for (const n of [62, 69, 74, 78]) aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(n), t, dur: 0.5, vol: 0.07, a: 0.02, r: 0.5, cut: 1200, cut2: 4000, det: 6 });
    aud_noise(m, bus, { t, dur: 0.6, f: 300, f2: 3000, q: 1.5, vol: 0.25, a: 0.05 });
    return true;
  }
  if (name === 'lap') {
    aud_marsBlip(m, bus, t, 1760, 0.2, true);
    aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(69), t: t + 0.12, dur: 0.35, vol: 0.08, a: 0.03, r: 0.4, cut: 2500 });
    aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(76), t: t + 0.12, dur: 0.35, vol: 0.07, a: 0.03, r: 0.4, cut: 2500 });
    return true;
  }
  if (name === 'finish') {
    aud_marsKick(m, bus, t, 1); aud_marsMetal(m, bus, t, 0.14, 300);
    for (const n of [62, 66, 69, 74]) aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(n), t, dur: 0.8, vol: 0.08, a: 0.04, r: 0.8, cut: 2500, cut2: 1200, det: 7 });
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(38), t, dur: 0.9, vol: 0.3, a: 0.01, r: 0.6 });
    return true;
  }
  if (name === 'nitro') { // rocket burn: rumble + rising roar
    aud_noise(m, bus, { t, dur: 0.7, type: 'lowpass', f: 300, f2: 2400, q: 1, vol: 0.5, a: 0.06 });
    aud_tone(m, bus, { type: 'sawtooth', f: 45, f2: 110, t, dur: 0.6, vol: 0.15, a: 0.04, r: 0.15, cut: 300 });
    aud_tone(m, bus, { type: 'sine', f: 70, f2: 160, t, dur: 0.6, vol: 0.2, a: 0.04, r: 0.1 });
    return true;
  }
  return false;
}

audRegisterStyle('mars_', {
  scenes: ['mars'],
  bpm: { race: 104, menu: 64, finish: 104 },
  race: aud_marsRace,
  menu(m, t, s, bus, send) { return aud_marsCalm(m, t, s, bus, send, false); },
  finish: aud_marsFinish,
  cue: aud_marsCue,
  send: { race: [0.32, 3000], menu: [0.45, 2200], finish: [0.38, 3400] }
});
