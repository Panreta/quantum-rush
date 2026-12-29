// audio_hell.js: "Hell" score (v6 style 'hel_'). Original heavy-metal music, all synthesised: distorted power-chord
// guitars through a cached WaveShaper amp, sub bass, double-bass kick, blast beats in the breakdown, a dark formant choir,
// E Phrygian / diminished harmony. Menu: an ominous drone with tolling bells and a low chant. Finish: crushing final chords.
// Every top-level name uses the private prefix aud_hel / AUD_HEL.
const AUD_HEL_STEP = 60 / 164 / 4;   // race 164 BPM
const AUD_HEL_MSTEP = 60 / 54 / 4;   // menu
const AUD_HEL_FSTEP = 60 / 140 / 4;  // finish
const AUD_HEL_E = 40;                // E2, the low string

// ---------- amp (created once per destination node and cached on m) ----------
function aud_helSt(m) { return m.aud_hel || (m.aud_hel = { amps: new Map(), curve: null, curve2: null }); }
function aud_helCurve(drive) {
  const n = 2048, c = new Float32Array(n), k = Math.tanh(drive);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(drive * x) / k; }
  return c;
}
function aud_helAmp(m, dest) {
  const S = aud_helSt(m);
  let a = S.amps.get(dest);
  if (a) return a;
  const ctx = m.ctx;
  if (!S.curve) { S.curve = aud_helCurve(7); S.curve2 = aud_helCurve(4); }
  const mk = (pre, curve, hp, lp, scoop, out) => {
    const inp = ctx.createGain(); inp.gain.value = 1;
    const h = ctx.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = hp; h.Q.value = 0.7;
    const g = ctx.createGain(); g.gain.value = pre;
    const ws = ctx.createWaveShaper(); ws.curve = curve; ws.oversample = '2x';
    const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = lp; l.Q.value = 0.8;
    const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 750; pk.Q.value = 0.9; pk.gain.value = scoop;
    const o = ctx.createGain(); o.gain.value = out;
    inp.connect(h); h.connect(g); g.connect(ws); ws.connect(l); l.connect(pk); pk.connect(o); o.connect(dest);
    return inp;
  };
  a = {
    rhythm: mk(9, S.curve, 85, 4200, -6, 0.045),   // tight, scooped rhythm tone
    lead: mk(5, S.curve2, 220, 3600, 3, 0.03)       // singing lead tone (mid boost)
  };
  S.amps.set(dest, a);
  return a;
}

// ---------- instruments ----------
// power chord into the amp: root + fifth (+ octave when open). Double-tracked with a small detune.
function aud_helPower(m, amp, t, root, dur, mute, vol) {
  const iv = mute ? [0, 7] : [0, 7, 12];
  for (const n of iv) for (const det of [-7, 7]) {
    aud_tone(m, amp, { type: 'sawtooth', f: aud_mtof(root + n), t, dur, vol: vol * (n === 12 ? 0.6 : 1), a: 0.003, r: mute ? 0.035 : 0.16,
      det, cut: mute ? 620 : 3200, cut2: mute ? 380 : 1800, q: mute ? 1.4 : 0.8 });
  }
}
function aud_helBass(m, bus, t, root, dur, vol) {
  vol *= 0.6;
  aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(root - 12), t, dur, vol: vol * 0.7, a: 0.004, r: 0.06, cut: 420, cut2: 220, q: 1.2 });
  aud_tone(m, bus, { type: 'sine', f: aud_mtof(root - 12), t, dur, vol, a: 0.004, r: 0.08 });
}
function aud_helLead(m, amp, t, midi, dur, vol, bendFrom) {
  const f = aud_mtof(midi);
  aud_tone(m, amp, { type: 'sawtooth', f: bendFrom ? aud_mtof(bendFrom) : f, f2: bendFrom ? f : 0, fd: 0.08, t, dur, vol, a: 0.01, r: 0.25, vib: dur > 0.25 ? 28 : 0, vf: 6.2, cut: 3800 });
  aud_tone(m, amp, { type: 'square', f: f * 0.5, t, dur, vol: vol * 0.35, a: 0.01, r: 0.2, cut: 1400 });
}
function aud_helKick(m, bus, t, vol) {
  vol *= 0.6;
  aud_tone(m, bus, { type: 'sine', f: 175, f2: 46, fd: 0.06, t, dur: 0.06, vol, a: 0.001, r: 0.09 });
  aud_noise(m, bus, { t, dur: 0.012, type: 'highpass', f: 2800, q: 0.7, vol: vol * 0.22 });
}
function aud_helSnare(m, bus, t, vol) {
  vol *= 0.7;
  aud_noise(m, bus, { t, dur: 0.11, f: 2100, q: 0.6, vol });
  aud_tone(m, bus, { type: 'triangle', f: 210, f2: 150, t, dur: 0.035, vol: vol * 0.6, a: 0.001, r: 0.06 });
}
function aud_helHat(m, bus, t, vol, open) { vol *= 0.7; aud_noise(m, bus, { t, dur: open ? 0.16 : 0.03, type: 'highpass', f: 8200, q: 0.6, vol }); }
function aud_helRide(m, bus, t, vol) {
  vol *= 0.7;
  aud_noise(m, bus, { t, dur: 0.22, f: 6200, q: 2.2, vol });
  aud_tone(m, bus, { type: 'square', f: 3150, t, dur: 0.01, vol: vol * 0.08, a: 0.001, r: 0.25, cut: 6000 });
}
function aud_helCrash(m, bus, t, vol) { vol *= 0.7; aud_noise(m, bus, { t, dur: 1.3, type: 'highpass', f: 4200, q: 0.5, vol }); }
function aud_helChina(m, bus, t, vol) {
  vol *= 0.7;
  aud_noise(m, bus, { t, dur: 0.5, f: 3300, q: 1.6, vol });
  aud_noise(m, bus, { t, dur: 0.35, type: 'highpass', f: 6500, q: 0.6, vol: vol * 0.6 });
}
function aud_helTom(m, bus, t, f, vol) { vol *= 0.6; aud_tone(m, bus, { type: 'sine', f, f2: f * 0.62, fd: 0.18, t, dur: 0.1, vol, a: 0.002, r: 0.18 }); }
// formant choir voice: two band-passed saws per voice ('a' bright, 'o' dark, 'u' hollow)
const AUD_HEL_VOW = { a: [730, 1150], o: [480, 820], u: [330, 700] };
function aud_helChoir(m, dest, t, midi, dur, vol, vow) {
  const F = AUD_HEL_VOW[vow || 'a'], f = aud_mtof(midi);
  vol *= 0.8;
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol, a: Math.min(0.5, dur * 0.3), r: 0.6, ft: 'bandpass', cut: F[0], q: 5, vib: 14, vf: 4.6, det: -6 });
  aud_tone(m, dest, { type: 'sawtooth', f, t, dur, vol: vol * 0.7, a: Math.min(0.5, dur * 0.3), r: 0.6, ft: 'bandpass', cut: F[1], q: 6, vib: 12, vf: 5.3, det: 6 });
}
// cast-iron bell: inharmonic partials with long decays
const AUD_HEL_BELL = [[0.5, 0.55, 5], [1, 1, 4], [1.19, 0.5, 3], [1.5, 0.35, 2.4], [2, 0.45, 2.6], [2.52, 0.25, 1.8], [3.01, 0.18, 1.3], [4.08, 0.1, 0.9]];
function aud_helBell(m, dest, t, midi, vol) {
  const f = aud_mtof(midi);
  for (const [k, v, d] of AUD_HEL_BELL) aud_tone(m, dest, { type: 'sine', f: f * k, t, dur: 0.01, vol: vol * v, a: 0.002, r: d });
  aud_noise(m, dest, { t, dur: 0.04, f: f * 6, q: 2, vol: vol * 0.3 });
}

// ---------- material ----------
// riff bars: [step, semitones above E2, length in steps, palm-muted?]
const AUD_HEL_GALLOP = [[0, 0, 1, 1], [2, 0, 1, 1], [3, 0, 1, 1], [4, 0, 1, 1], [6, 0, 1, 1], [7, 0, 1, 1], [8, 0, 1, 1], [10, 0, 1, 1], [11, 0, 1, 1]];
const AUD_HEL_RIFF = [
  AUD_HEL_GALLOP.concat([[12, 1, 2, 0], [14, 6, 2, 0]]),          // ... F5, Bb5 (the tritone)
  AUD_HEL_GALLOP.concat([[12, 3, 2, 0], [14, 1, 2, 0]]),          // ... G5, F5
  AUD_HEL_GALLOP.concat([[12, 8, 2, 0], [14, 7, 2, 0]]),          // ... C5, B5
  [[0, 0, 1, 1], [1, 0, 1, 1], [2, 0, 1, 1], [3, 0, 1, 1], [4, 1, 4, 0], [8, 0, 1, 1], [9, 0, 1, 1], [10, 6, 2, 0], [12, 0, 1, 1], [13, 0, 1, 1], [14, 0, 1, 1], [15, 0, 1, 1]]
];
const AUD_HEL_CHO = [0, 8, 10, 1, 0, 8, 6, 7];                       // chorus roots: E C D F | E C Bb B
const AUD_HEL_CHT = { 0: [59, 64, 67], 8: [60, 64, 67], 10: [62, 65, 69], 1: [60, 65, 69], 6: [58, 62, 65], 7: [59, 62, 65] };
const AUD_HEL_BREAK = [0, 3, 6, 10, 11, 14];                         // half-time breakdown hits
const AUD_HEL_TREM = [[0, 1, 0, 6], [0, 1, 3, 1], [0, 1, 0, 6], [8, 7, 6, 1]]; // blast-beat tremolo roots per beat
// lead melody (E Phrygian with a raised third, harmonic colour): [step, midi, len]
const AUD_HEL_MEL = [
  [[0, 64, 4], [4, 65, 2], [6, 67, 2], [8, 68, 3], [11, 67, 1], [12, 65, 4]],
  [[0, 64, 2], [2, 71, 2], [4, 72, 4], [8, 70, 2], [10, 69, 2], [12, 68, 2], [14, 65, 2]],
  [[0, 64, 6], [6, 76, 2], [8, 77, 4], [12, 76, 2], [14, 74, 2]],
  [[0, 72, 4], [4, 71, 4], [8, 70, 2], [10, 68, 2], [12, 64, 4]]
];

// ---------- RACE ----------
function aud_helRace(m, t, s, bus, send) {
  const S = AUD_HEL_STEP, bar = Math.floor(s / 16), p = s % 16, sec = Math.floor(bar / 8) % 4, bi = bar % 8;
  const I = m.intensity, busy = m.voices > 90;
  const A = aud_helAmp(m, bus), AL = aud_helAmp(m, send);
  const fill = bi === 7 && p >= 12;

  // ----- drums -----
  if (sec === 0 || sec === 3) {
    const dbl = sec === 3 || I > 0.45 || bi >= 4;
    if (dbl) aud_helKick(m, bus, t, p % 4 === 0 ? 0.85 : 0.5);
    else { const r = AUD_HEL_RIFF[bi % 4]; for (const h of r) if (h[0] === p) aud_helKick(m, bus, t, 0.75); }
    if ((p === 4 || p === 12) && !fill) aud_helSnare(m, bus, t, 0.36);
    if (sec === 0 && p % 2 === 0) aud_helHat(m, bus, t, p % 4 === 0 ? 0.07 : 0.045, false);
    if (sec === 3 && p % 2 === 0) aud_helRide(m, bus, t, 0.05);
    if (p === 0 && (bi === 0 || (sec === 3 && bi % 2 === 0) || I > 0.8)) aud_helCrash(m, bus, t, 0.12);
  } else if (sec === 1) {
    if (p === 0 || p === 3 || p === 8 || p === 10 || (I > 0.3 && bi >= 4 && p % 2 === 1)) aud_helKick(m, bus, t, 0.8);
    if (I > 0.6 && p % 2 === 1) aud_helKick(m, bus, t, 0.4);
    if ((p === 4 || p === 12) && !fill) aud_helSnare(m, bus, t, 0.38);
    if (p % 2 === 0) aud_helRide(m, bus, t, p % 4 === 0 ? 0.06 : 0.04);
    if (p === 0 && bi % 2 === 0) aud_helCrash(m, bus, t, 0.13);
  } else { // breakdown: half-time chugs (bars 0-3), then blast beats (bars 4-7)
    if (bi < 4) {
      if (AUD_HEL_BREAK.includes(p)) aud_helKick(m, bus, t, 0.85);
      if (p === 8) aud_helSnare(m, bus, t, 0.42);
      if (p === 0 || p === 8) aud_helChina(m, bus, t, 0.1);
      if (bi === 3 && p >= 12) aud_helTom(m, bus, t, 150 - (p - 12) * 20, 0.5);
    } else {
      if (p % 2 === 0) aud_helKick(m, bus, t, 0.7); else aud_helSnare(m, bus, t, 0.3);
      if (I > 0.5 && p % 2 === 1) aud_helKick(m, bus, t, 0.45);
      if (p % 2 === 0) aud_helRide(m, bus, t, 0.05);
      if (p === 0 && bi % 2 === 0) aud_helCrash(m, bus, t, 0.14);
    }
  }
  if (fill && sec !== 2) { // tom / snare fill into the next section
    if (sec === 3) aud_helSnare(m, bus, t, 0.2 + (p - 12) * 0.06);
    else aud_helTom(m, bus, t, 190 - (p - 12) * 30, 0.55);
    aud_helKick(m, bus, t, 0.6);
  }

  // ----- guitars + bass -----
  if (sec === 0 || sec === 3) {
    const r = AUD_HEL_RIFF[bi % 4];
    for (const h of r) if (h[0] === p && !(fill && sec === 3 && p > 12)) {
      const root = AUD_HEL_E + h[1];
      aud_helPower(m, A.rhythm, t, root, h[2] * S * (h[3] ? 0.6 : 0.92), !!h[3], h[3] ? 0.15 : 0.13);
      aud_helBass(m, bus, t, root, h[2] * S * 0.9, 0.2);
    }
  } else if (sec === 1) {
    const root = AUD_HEL_E + AUD_HEL_CHO[bi];
    if (p === 0) { aud_helPower(m, A.rhythm, t, root, 6 * S, false, 0.13); aud_helBass(m, bus, t, root, 6 * S, 0.22); }
    if (p === 6) { aud_helPower(m, A.rhythm, t, root, 2 * S * 0.9, false, 0.12); aud_helBass(m, bus, t, root, 2 * S, 0.2); }
    if (p === 8) { aud_helPower(m, A.rhythm, t, root, 4 * S, false, 0.13); aud_helBass(m, bus, t, root, 4 * S, 0.22); }
    if (p >= 12 && !fill) { aud_helPower(m, A.rhythm, t, AUD_HEL_E, S * 0.6, true, 0.15); aud_helBass(m, bus, t, AUD_HEL_E, S * 0.8, 0.2); }
  } else if (bi < 4) {
    if (AUD_HEL_BREAK.includes(p)) {
      const root = AUD_HEL_E + (p === 14 && bi % 2 ? 1 : 0);
      aud_helPower(m, A.rhythm, t, root, (p === 10 ? 1 : 2) * S * 0.7, true, 0.17);
      aud_helBass(m, bus, t, root, 2 * S * 0.8, 0.24);
    }
    if (bi === 3 && p === 15) aud_noise(m, bus, { t, dur: 0.25, f: 3000, f2: 500, q: 3, vol: 0.12 }); // pick slide
  } else {
    const root = AUD_HEL_E + AUD_HEL_TREM[bi - 4][p >> 2];
    aud_helPower(m, A.rhythm, t, root, S * 0.85, false, 0.11);
    if (p % 4 === 0) aud_helBass(m, bus, t, root, 4 * S * 0.95, 0.2);
  }

  // ----- choir -----
  if (!busy) {
    if (sec === 1 && p === 0) {
      const ch = AUD_HEL_CHT[AUD_HEL_CHO[bi]];
      for (const n of ch) aud_helChoir(m, send, t, n, 16 * S * 0.95, 0.045 + I * 0.015, 'a');
    }
    if (sec === 2 && p === 0 && bi % 4 === 0) for (const n of [52, 55, 58, 64]) aud_helChoir(m, send, t, n, 64 * S * 0.95, 0.04, 'o');
    if (sec === 0 && p === 0 && bi % 4 === 0 && (I > 0.25 || bar >= 32)) for (const n of [40, 47]) aud_helChoir(m, send, t, n + 12, 64 * S * 0.9, 0.04, 'u');
    if (sec === 3 && p === 0 && bi % 2 === 0 && I > 0.5) for (const n of [59, 64]) aud_helChoir(m, send, t, n, 32 * S * 0.9, 0.035, 'a');
  }

  // ----- lead guitar (section D, and over the chorus when the race heats up) -----
  if (sec === 3 || (sec === 1 && I > 0.6)) {
    const mel = AUD_HEL_MEL[bi % 4];
    for (const n of mel) if (n[0] === p) {
      const up = sec === 1 ? 12 : 0;
      aud_helLead(m, AL.lead, t, n[1] + up, n[2] * S * 0.95, 0.16, n[2] >= 4 && bi % 2 ? n[1] + up - 2 : 0);
      if (I > 0.7 && sec === 3) aud_helLead(m, AL.lead, t, n[1] - 4 + (n[1] % 12 === 4 ? 1 : 0), n[2] * S * 0.95, 0.08, 0); // harmony a third below
    }
  }
  return S;
}

// ---------- MENU / calm (drone, tolling bells, low chant) ----------
const AUD_HEL_CHANT = [[40, 8], [41, 8], [40, 4], [43, 4], [41, 8], [40, 8], [38, 8], [40, 8]];   // pairs [midi, steps], 64 steps
function aud_helCalm(m, t, s, bright, bus, send) {
  const S = AUD_HEL_MSTEP, bar = Math.floor(s / 16), p = s % 16;
  const busy = m.voices > 70;
  if (p === 0 && bar % 4 === 0) { // drone: low E + B, slow filtered saw, sub rumble
    const D = 64 * S;
    aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(28), t, dur: D - 0.4, vol: 0.12, a: 2.5, r: 2, cut: 160, cut2: 320, q: 2, det: -5 });
    aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(40), t, dur: D - 0.4, vol: 0.07, a: 3, r: 2, cut: 260, q: 1.5, det: 5 });
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(28), t, dur: D - 0.4, vol: 0.2, a: 2, r: 2 });
    aud_tone(m, bus, { type: 'triangle', f: aud_mtof(bar % 8 === 4 ? 46 : 47), t: t + 8 * S, dur: D * 0.6, vol: 0.05, a: 3, r: 2, cut: 500 }); // the fifth, or the tritone
    aud_noise(m, bus, { t, dur: D * 0.9, type: 'lowpass', f: 140, q: 0.7, vol: 0.12, a: 3, rise: true });
  }
  // tolling bells: a low toll every two bars, a high tritone answer now and then
  if (p === 0 && bar % 2 === 0) aud_helBell(m, send, t, bright ? 64 : 52, bright ? 0.13 : 0.15);
  if (p === 8 && bar % 8 === 5) aud_helBell(m, send, t, 58, 0.08);
  if (bright && p === 8 && bar % 2 === 1) aud_helBell(m, send, t, 71, 0.06);
  // low chant ('o' / 'u'), one phrase per 4 bars
  if (!busy) {
    let acc = 0; const pos = s % 64;
    for (const [n, len] of AUD_HEL_CHANT) {
      if (acc === pos) {
        aud_helChoir(m, send, t, n + (bright ? 12 : 0), len * S * 0.95, bright ? 0.05 : 0.06, bar % 8 < 4 ? 'o' : 'u');
        if (bar % 8 >= 4) aud_helChoir(m, send, t, n + 7, len * S * 0.95, 0.035, 'o');   // open fifth on the repeat
      }
      acc += len;
    }
  }
  // a distant distorted swell every 8 bars
  if (p === 0 && bar % 8 === 4 && !busy) {
    const A = aud_helAmp(m, send);
    aud_tone(m, A.rhythm, { type: 'sawtooth', f: aud_mtof(40), t, dur: 16 * S, vol: 0.05, a: 16 * S * 0.8, r: 1.2, cut: 900, det: -6 });
    aud_tone(m, A.rhythm, { type: 'sawtooth', f: aud_mtof(41), t, dur: 16 * S, vol: 0.04, a: 16 * S * 0.8, r: 1.2, cut: 900, det: 6 });
  }
  if (p === 4 && bar % 4 === 2) aud_helTom(m, bus, t, 70, 0.3); // a slow heartbeat
  if (p === 6 && bar % 4 === 2) aud_helTom(m, bus, t, 62, 0.22);
  return S;
}

// ---------- FINISH (crushing final chords, then the calm outro) ----------
const AUD_HEL_FIN = [ // [step, root (semis above E2), len steps, mute]
  [0, 0, 6, 0], [6, 0, 2, 0], [8, 0, 1, 1], [9, 0, 1, 1], [10, 0, 1, 1], [11, 0, 1, 1], [12, 1, 4, 0],
  [16, 0, 3, 0], [19, 0, 3, 0], [22, 6, 2, 0], [24, 1, 8, 0], [32, 0, 24, 0]
];
function aud_helFinish(m, t, s, bus, send) {
  const S = AUD_HEL_FSTEP;
  if (s >= 64) return aud_helCalm(m, t, s - 64, true, bus, send);
  const A = aud_helAmp(m, bus);
  for (const h of AUD_HEL_FIN) if (h[0] === s) {
    const root = AUD_HEL_E + h[1], final = s === 32;
    aud_helPower(m, A.rhythm, t, root, h[2] * S * (h[3] ? 0.6 : 0.95), !!h[3], final ? 0.15 : (h[3] ? 0.15 : 0.13));
    aud_helBass(m, bus, t, root, h[2] * S, 0.24);
    aud_helKick(m, bus, t, 0.9);
    if (!h[3]) aud_helCrash(m, bus, t, final ? 0.2 : 0.12);
    if (final) {
      aud_helChina(m, bus, t, 0.14);
      aud_tone(m, bus, { type: 'sine', f: aud_mtof(28), t, dur: 2.5, vol: 0.3, a: 0.01, r: 1.5 });
      for (const n of [52, 59, 64, 65, 71]) aud_helChoir(m, send, t, n, 3.2, 0.05, 'a');
      aud_helBell(m, send, t + 0.02, 52, 0.12);
    }
  }
  if (s === 0) for (const n of [59, 64, 67]) aud_helChoir(m, send, t, n, 12 * S, 0.045, 'a');
  if (s >= 24 && s < 32) { aud_helSnare(m, bus, t, 0.14 + (s - 24) * 0.035); if (s % 2 === 0) aud_helKick(m, bus, t, 0.6); }
  if (s >= 8 && s < 12) aud_helKick(m, bus, t, 0.6);
  if (s === 14 || s === 15) aud_helTom(m, bus, t, s === 14 ? 160 : 120, 0.5);
  return S;
}

// ---------- cues ----------
function aud_helCue(m, name, t, bus) {
  if (name === 'hel_rumble') { // geyser telegraph: deep ground rumble
    aud_noise(m, bus, { t, dur: 1.2, type: 'lowpass', f: 90, f2: 240, q: 1.2, vol: 0.42, a: 0.5, rise: true });
    aud_tone(m, bus, { type: 'sine', f: 34, f2: 48, t, dur: 1.15, vol: 0.32, a: 0.6, r: 0.15, vib: 60, vf: 7 });
    return true;
  }
  if (name === 'hel_erupt') { // geyser eruption: blast + roaring hiss
    aud_tone(m, bus, { type: 'sine', f: 90, f2: 30, t, dur: 0.35, vol: 0.45, a: 0.003, r: 0.3 });
    aud_noise(m, bus, { t, dur: 1.1, f: 260, f2: 2600, q: 0.8, vol: 0.35, a: 0.01 });
    aud_noise(m, bus, { t: t + 0.05, dur: 1.0, type: 'highpass', f: 3000, q: 0.5, vol: 0.12, a: 0.1 });
    return true;
  }
  if (name === 'hel_shriek') { // demon shriek: two screeching formant voices sliding down, with a rasp
    for (const [f0, f1, d, v] of [[1900, 720, 0.95, 0.09], [1350, 520, 1.05, 0.08], [2600, 1100, 0.7, 0.04]]) {
      aud_tone(m, bus, { type: 'sawtooth', f: f0, f2: f1, fd: d, t, dur: d, vol: v, a: 0.03, r: 0.2, vib: 70, vf: 23, ft: 'bandpass', cut: f0 * 0.9, cut2: f1, q: 3 });
    }
    aud_noise(m, bus, { t, dur: 0.9, f: 3200, f2: 1200, q: 2.5, vol: 0.16, a: 0.04 });
    return true;
  }
  if (name === 'hel_wing') { // one heavy wingbeat: leathery whoosh + a dull flap
    aud_noise(m, bus, { t, dur: 0.28, f: 520, f2: 260, q: 1.1, vol: 0.3, a: 0.06 });
    aud_noise(m, bus, { t: t + 0.03, dur: 0.12, f: 1500, q: 1.5, vol: 0.07 });
    aud_tone(m, bus, { type: 'triangle', f: 210, f2: 150, t, dur: 0.09, vol: 0.14, a: 0.01, r: 0.08 });
    return true;
  }
  if (name === 'hel_crush') { // the car slams down: metal crunch, glass, a deep thud
    aud_tone(m, bus, { type: 'sine', f: 190, f2: 60, t, dur: 0.25, vol: 0.5, a: 0.002, r: 0.25 });
    aud_noise(m, bus, { t, dur: 0.45, f: 900, f2: 400, q: 1.3, vol: 0.55, a: 0.002 });
    for (let k = 0; k < 7; k++) aud_tone(m, bus, { type: 'square', f: 300 + Math.random() * 900, t: t + k * 0.025, dur: 0.02, vol: 0.06, a: 0.001, r: 0.06, cut: 3000 });
    aud_noise(m, bus, { t: t + 0.05, dur: 0.6, type: 'highpass', f: 5500, q: 0.7, vol: 0.12, a: 0.005 });
    aud_helChina(m, bus, t, 0.3);
    return true;
  }
  if (name === 'hel_gore') { // round 7: the wet half of the demon's bite - bone snapping, meat tearing, blood hitting the road
    aud_noise(m, bus, { t, dur: 0.1, type: 'lowpass', f: 1500, f2: 260, q: 2.8, vol: 0.5, a: 0.002 });               // the body gives
    for (let k = 0; k < 5; k++) aud_tone(m, bus, { type: 'square', f: 420 + Math.random() * 700, t: t + 0.01 + k * 0.022, dur: 0.012, vol: 0.1, a: 0.001, r: 0.045, cut: 2600 }); // bones
    aud_noise(m, bus, { t: t + 0.05, dur: 0.34, type: 'lowpass', f: 900, f2: 180, q: 3.2, vol: 0.34, a: 0.004 });     // the tear
    aud_tone(m, bus, { type: 'sine', f: 150, f2: 52, t: t + 0.04, dur: 0.18, vol: 0.3, a: 0.002, r: 0.2 });
    for (let k = 0; k < 7; k++) aud_noise(m, bus, { t: t + 0.18 + k * 0.045 + Math.random() * 0.03, dur: 0.03, type: 'bandpass', f: 500 + Math.random() * 900, q: 4, vol: 0.09 }); // spatter
    return true;
  }
  if (name === 'hel_doom') { // the damnation ladder steps up: a cast-iron toll under a rising choir and a far-off chorus of screams
    aud_helBell(m, bus, t, 46, 0.2);
    aud_helBell(m, bus, t + 0.06, 52, 0.11);
    for (const n of [40, 46, 53]) aud_helChoir(m, bus, t + 0.1, n, 2.4, 0.055, 'o');
    aud_tone(m, bus, { type: 'sine', f: aud_mtof(28), t, dur: 1.8, vol: 0.22, a: 0.02, r: 1.2 });
    for (let k = 0; k < 3; k++) {
      const f0 = 480 + Math.random() * 260;
      aud_tone(m, bus, { type: 'sawtooth', f: f0, f2: f0 * 1.5, fd: 0.4, t: t + 0.2 + k * 0.22, dur: 1.0, vol: 0.028, a: 0.12, r: 0.5, vib: 45, vf: 6.5, ft: 'bandpass', cut: 1300, q: 4.5 });
    }
    return true;
  }
  if (name === 'hel_wail') { // round 7: a nearer scream than hel_scream - someone being worked on just off the road
    const f0 = 380 + Math.random() * 160;
    aud_tone(m, bus, { type: 'sawtooth', f: f0, f2: f0 * 2.1, fd: 0.25, t, dur: 1.5, vol: 0.055, a: 0.06, r: 0.7, vib: 55, vf: 5.2, ft: 'bandpass', cut: 900, q: 3.5 });
    aud_tone(m, bus, { type: 'sawtooth', f: f0 * 1.49, t: t + 0.18, dur: 1.1, vol: 0.03, a: 0.08, r: 0.6, vib: 70, vf: 7.5, ft: 'bandpass', cut: 1700, q: 5 });
    aud_noise(m, bus, { t: t + 0.05, dur: 0.6, type: 'bandpass', f: 2200, q: 2.5, vol: 0.03, a: 0.1 });
    return true;
  }
  if (name === 'hel_chain') { // chains clanking overhead
    for (let k = 0; k < 5; k++) {
      const tt = t + k * 0.09 + Math.random() * 0.04, f = 1700 + Math.random() * 900;
      aud_tone(m, bus, { type: 'triangle', f, t: tt, dur: 0.01, vol: 0.07, a: 0.001, r: 0.18 });
      aud_tone(m, bus, { type: 'sine', f: f * 1.47, t: tt, dur: 0.01, vol: 0.04, a: 0.001, r: 0.12 });
      aud_noise(m, bus, { t: tt, dur: 0.02, f: 4200, q: 2, vol: 0.05 });
    }
    return true;
  }
  if (name === 'hel_scream') { // a scream far away in the dark
    const f0 = 520 + Math.random() * 180;
    aud_tone(m, bus, { type: 'sawtooth', f: f0, f2: f0 * 1.6, fd: 0.35, t, dur: 1.1, vol: 0.035, a: 0.15, r: 0.6, vib: 40, vf: 6, ft: 'bandpass', cut: 1100, q: 4 });
    aud_tone(m, bus, { type: 'sawtooth', f: f0 * 1.01, t: t + 0.4, dur: 0.7, vol: 0.02, a: 0.1, r: 0.5, vib: 60, vf: 7, ft: 'bandpass', cut: 1800, q: 5 });
    return true;
  }
  if (name === 'hel_smash_bone') { // skulls and bones crunching under the wheels
    aud_noise(m, bus, { t, dur: 0.18, f: 1800, f2: 700, q: 1.2, vol: 0.4, a: 0.002 });
    for (let k = 0; k < 9; k++) aud_tone(m, bus, { type: 'triangle', f: 900 + Math.random() * 1800, t: t + k * 0.018 + Math.random() * 0.01, dur: 0.008, vol: 0.09, a: 0.001, r: 0.05 });
    aud_tone(m, bus, { type: 'sine', f: 240, f2: 110, t, dur: 0.08, vol: 0.3, a: 0.002, r: 0.1 });
    return true;
  }
  if (name === 'hel_splat') { // a wet, squelching splat
    aud_noise(m, bus, { t, dur: 0.22, type: 'lowpass', f: 1400, f2: 300, q: 2.5, vol: 0.55, a: 0.003 });
    aud_tone(m, bus, { type: 'sine', f: 320, f2: 120, t, dur: 0.12, vol: 0.35, a: 0.002, r: 0.12 });
    aud_noise(m, bus, { t: t + 0.06, dur: 0.25, f: 700, f2: 1600, q: 3, vol: 0.18, a: 0.01 });
    aud_tone(m, bus, { type: 'sawtooth', f: 900, f2: 1500, t: t + 0.02, dur: 0.18, vol: 0.03, a: 0.01, r: 0.1, ft: 'bandpass', cut: 1200, q: 4 }); // a tiny shriek
    return true;
  }
  if (name === 'hel_smash_fire') { // a burning barrel bursts: whoomp + crackle
    aud_noise(m, bus, { t, dur: 0.5, f: 300, f2: 1800, q: 0.8, vol: 0.45, a: 0.01 });
    aud_tone(m, bus, { type: 'sine', f: 200, f2: 70, t, dur: 0.2, vol: 0.35, a: 0.003, r: 0.2 });
    for (let k = 0; k < 8; k++) aud_noise(m, bus, { t: t + 0.1 + k * 0.06 + Math.random() * 0.03, dur: 0.015, type: 'highpass', f: 3500, q: 0.8, vol: 0.12 });
    return true;
  }
  if (name === 'hel_smash_wood') { // a stake snaps
    aud_noise(m, bus, { t, dur: 0.12, f: 1200, q: 1.5, vol: 0.45, a: 0.001 });
    aud_tone(m, bus, { type: 'square', f: 420, f2: 260, t, dur: 0.05, vol: 0.08, a: 0.001, r: 0.08, cut: 2400 });
    aud_noise(m, bus, { t: t + 0.04, dur: 0.3, type: 'lowpass', f: 900, f2: 300, q: 2, vol: 0.3, a: 0.004 }); // the wet thud of the body
    return true;
  }
  if (name === 'hel_sizzle') { // falling into the lava: hiss, bubbling pops
    aud_noise(m, bus, { t, dur: 1.1, type: 'highpass', f: 2600, f2: 5200, q: 0.6, vol: 0.22, a: 0.02 });
    aud_noise(m, bus, { t, dur: 0.6, f: 700, f2: 250, q: 0.9, vol: 0.25, a: 0.01 });
    for (let k = 0; k < 6; k++) aud_tone(m, bus, { type: 'sine', f: 260 + Math.random() * 300, f2: 500 + Math.random() * 400, t: t + 0.1 + k * 0.12, dur: 0.04, vol: 0.12, a: 0.003, r: 0.05 });
    return true;
  }
  if (name === 'fail') { // RACE FAILED: a tolling bell over a sinking tritone and a dark choir
    aud_helBell(m, bus, t, 52, 0.2); aud_helBell(m, bus, t + 1.1, 46, 0.15);
    const A0 = aud_helAmp(m, bus);
    aud_helPower(m, A0.rhythm, t, AUD_HEL_E + 6, 0.5, false, 0.18);
    aud_helPower(m, A0.rhythm, t + 0.55, AUD_HEL_E, 1.6, false, 0.2);
    for (const n of [52, 55, 58]) aud_helChoir(m, bus, t + 0.5, n, 2.2, 0.06, 'o');
    aud_helCrash(m, bus, t + 0.55, 0.18);
    return true;
  }
  const A = aud_helAmp(m, bus);
  if (name === 'count') { aud_helTom(m, bus, t, 120, 0.6); aud_helPower(m, A.rhythm, t, AUD_HEL_E, 0.08, true, 0.2); return true; }
  if (name === 'go') {
    aud_helKick(m, bus, t, 1); aud_helCrash(m, bus, t, 0.2);
    aud_helPower(m, A.rhythm, t, AUD_HEL_E, 0.7, false, 0.2);
    return true;
  }
  if (name === 'lap') {
    aud_helBell(m, bus, t, 64, 0.2);
    aud_helPower(m, A.rhythm, t, AUD_HEL_E + 1, 0.16, false, 0.16);
    aud_helPower(m, A.rhythm, t + 0.18, AUD_HEL_E, 0.4, false, 0.18);
    return true;
  }
  if (name === 'finish') {
    aud_helKick(m, bus, t, 1); aud_helCrash(m, bus, t, 0.22); aud_helChina(m, bus, t, 0.12);
    aud_helPower(m, A.rhythm, t, AUD_HEL_E, 1.2, false, 0.2);
    aud_helBell(m, bus, t, 52, 0.18);
    return true;
  }
  if (name === 'nitro') { // pick slide + dive
    aud_noise(m, bus, { t, dur: 0.45, f: 4000, f2: 400, q: 4, vol: 0.22 });
    aud_tone(m, A.lead, { type: 'sawtooth', f: aud_mtof(64), f2: aud_mtof(40), t, dur: 0.45, vol: 0.2, a: 0.005, r: 0.1 });
    return true;
  }
  return false;
}

audRegisterStyle('hel_', {
  scenes: ['hell'],
  bpm: { race: 164, menu: 54, finish: 140 },
  race(m, t, step, bus, send) { return aud_helRace(m, t, step, bus, send); },
  menu(m, t, step, bus, send) { return aud_helCalm(m, t, step, false, bus, send); },
  finish(m, t, step, bus, send) { return aud_helFinish(m, t, step, bus, send); },
  cue(m, name, t, bus) { return aud_helCue(m, name, t, bus); },
  send: { race: [0.22, 3000], menu: [0.45, 2200], finish: [0.3, 3000] }
});
