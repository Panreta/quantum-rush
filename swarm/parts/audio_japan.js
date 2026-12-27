// audio_japan.js: "Sakura Japan" score (style prefix jp_, private prefix aud_jp / AUD_JP). Original melodies.
// Miyako-bushi (in) scale on D: D Eb G A Bb. Synthesised koto, shamisen, shinobue (festival flute), shakuhachi, wind
// chimes and a taiko ensemble (odaiko, shime-daiko, atarigane bell, chappa). Race = matsuri at 138 BPM: koto/shime
// opening, shamisen drive, an odaiko + shakuhachi break, then the full festival; m.intensity adds taiko layers,
// shamisen drive and kakegoe calls. Menu = calm koto + shakuhachi + furin chimes. Finish = taiko flourish, then a
// bright yo-scale koto coda.
// Round 3: in the night Tokyo district (scene cue 'jpCity' / 'jpCountry') the race adds a neon layer (four-on-the-floor
// kick, hats, claps, synth bass, square arp). Scene cues: 'erupt' (volcano rumble), 'samurai' (whoosh + kiai + steel),
// 'smashWood' / 'smashSoft' / 'smashDrum' / 'smashCans' / 'smashMetal' (crashables).
// Round 4: the kaiju: 'kaijuRoar', 'kaijuStomp', 'kaijuSmash', 'kaijuCrumble', 'kaijuDebris', 'rubbleSmash' (nitro through rubble).
// Round 5: earthquake cues ('quakeWarn' = foreshock swell, 'quake' = the shock itself, 'rockFall', 'rockSmash') and
// 'eruptBig' (a louder volcano rumble). Rain in the night city: a soft hiss bed plus the odd heavier patter, faded in/out over ~4 s with the city cues and
// mixed well under the score.
const AUD_JP_STEP = 60 / 138 / 4;
const AUD_JP_MSTEP = 60 / 66 / 4;
const AUD_JP_IN = [0, 1, 5, 7, 8];   // miyako-bushi: D Eb G A Bb
const AUD_JP_YO = [0, 2, 5, 7, 9];   // yo scale (bright, used for the finish coda)
function aud_jpN(i, base, sc) { const s = sc || AUD_JP_IN; return base + 12 * Math.floor(i / 5) + s[((i % 5) + 5) % 5]; }
const AUD_JP_TRIM = new WeakMap(); // per-bus trim gain (keeps the festival at the loudness of the other styles)
function aud_jpTrim(m, node, g) {
  let n = AUD_JP_TRIM.get(node);
  if (!n) { n = m.ctx.createGain(); n.gain.value = g; n.connect(node); AUD_JP_TRIM.set(node, n); }
  return n;
}
function aud_jpSt(m) { return m.jp || (m.jp = { prev: 0, walk: {}, chime: 0 }); }

// melody motifs: [step, scale idx (0 = D5), lenSteps]
const AUD_JP_M = [
  [[0, 2, 2], [2, 3, 2], [4, 4, 4], [8, 3, 2], [10, 2, 1], [11, 1, 1], [12, 0, 4]],
  [[0, 0, 2], [2, 1, 2], [4, 2, 3], [7, 1, 1], [8, 0, 2], [10, -1, 2], [12, -2, 4]],
  [[0, 3, 3], [3, 4, 1], [4, 5, 4], [8, 6, 2], [10, 5, 2], [12, 4, 2], [14, 3, 2]],
  [[0, 4, 2], [2, 3, 1], [3, 2, 1], [4, 1, 4], [8, 0, 8]],
];
const AUD_JP_PHRASE = [0, 1, 0, 2, 2, 3, 1, 3];
const AUD_JP_ROOT = [0, 0, 5, 0, 7, 5, 1, 0];          // bar roots (semitones over D)
const AUD_JP_KOTO_ARP = [0, 2, 3, 5, 3, 2, 4, 2];      // koto ostinato (scale idx over the bar root), 8ths
const AUD_JP_SHAM = { 0: 0, 2: 5, 3: 0, 4: 12, 6: 7, 7: 0, 8: 0, 10: 5, 11: 7, 12: 12, 14: 7, 15: 5 }; // semitone offsets, 16ths
// taiko patterns over 16 steps (value = velocity)
const AUD_JP_ODA = [
  { 0: 1, 8: 0.9, 11: 0.5, 12: 0.7 },
  { 0: 1, 3: 0.6, 6: 0.8, 8: 1, 11: 0.6, 14: 0.7 },
  { 0: 1, 10: 0.6 },
  { 0: 1, 2: 0.5, 4: 0.8, 6: 0.6, 8: 1, 10: 0.6, 11: 0.5, 12: 0.9, 14: 0.7 },
];
const AUD_JP_KANE = { 0: 2, 3: 1, 4: 1, 6: 2, 8: 2, 11: 1, 12: 1, 14: 2 }; // 2 = open "chan", 1 = damped "chiki"

// ---------- instruments ----------
function aud_jpKoto(m, dest, t, midi, vol, bend) {
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'triangle', f: bend ? f * 1.06 : f, f2: bend ? f : 0, fd: 0.08, t, dur: 0.01, vol, a: 0.002, r: 1.1 });
  aud_tone(m, dest, { type: 'square', f, t, dur: 0.01, vol: vol * 0.22, a: 0.002, r: 0.35, cut: 5200, cut2: 700, q: 1.2 });
  aud_tone(m, dest, { type: 'sine', f: f * 3, t, dur: 0.01, vol: vol * 0.12, a: 0.001, r: 0.25 });
  aud_noise(m, dest, { t, dur: 0.012, type: 'highpass', f: 4500, q: 0.7, vol: vol * 0.25 });
}
function aud_jpKotoGliss(m, dest, t, from, n, dir, gap, vol, base, sc) {
  for (let k = 0; k < n; k++) aud_jpKoto(m, dest, t + k * gap, aud_jpN(from + dir * k, base, sc), vol * (0.6 + 0.4 * k / n), false);
}
function aud_jpSham(m, dest, t, midi, vol, slide) { // shamisen: bachi slap + buzzing (sawari) twang
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sawtooth', f: slide ? f * 0.94 : f * 1.01, f2: f, fd: 0.03, t, dur: 0.01, vol, a: 0.001, r: 0.24, cut: 3800, cut2: 900, q: 6 });
  aud_tone(m, dest, { type: 'square', f: f * 2, t, dur: 0.01, vol: vol * 0.18, a: 0.001, r: 0.12, cut: 6000, cut2: 1800, q: 2 });
  aud_noise(m, dest, { t, dur: 0.02, f: 2400, q: 1.5, vol: vol * 0.55 });
}
function aud_jpFlute(m, dest, t, midi, dur, vol, orn) { // shinobue: bright, thin, with a quick grace flick
  const S = aud_jpSt(m), f = aud_mtof(midi);
  if (orn) aud_tone(m, dest, { type: 'sine', f: f * 1.122, t, dur: 0.035, vol: vol * 0.7, a: 0.004, r: 0.02 });
  const t0 = orn ? t + 0.03 : t;
  aud_tone(m, dest, { type: 'sine', f: f * 0.985, f2: f, fd: 0.04, t: t0, dur, vol, a: 0.02, r: 0.08, vib: 9, vf: 6.5 });
  aud_tone(m, dest, { type: 'triangle', f: f * 2, t: t0, dur, vol: vol * 0.1, a: 0.03, r: 0.06 });
  aud_noise(m, dest, { t: t0, dur: Math.min(dur, 0.4), f: f * 2.2, q: 6, vol: vol * 0.35, a: 0.02 });
  S.prev = midi;
}
function aud_jpShaku(m, dest, t, midi, dur, vol) { // shakuhachi: breathy, scoops up from below (meri-kari), muraiki burst
  const f = aud_mtof(midi);
  aud_tone(m, dest, { type: 'sine', f: f * 0.94, f2: f, fd: Math.min(0.25, dur * 0.4), t, dur, vol, a: 0.12, r: 0.35, vib: 14, vf: 4.5 });
  aud_tone(m, dest, { type: 'triangle', f: f * 2, t, dur, vol: vol * 0.08, a: 0.2, r: 0.3, cut: 2500 });
  aud_noise(m, dest, { t, dur: dur * 0.9, f: f * 1.5, q: 2.5, vol: vol * 0.55, a: 0.08 });
  aud_noise(m, dest, { t, dur: 0.18, type: 'highpass', f: 2500, q: 0.6, vol: vol * 0.35, a: 0.03 });
}
function aud_jpOdaiko(m, dest, t, vol) {
  aud_tone(m, dest, { type: 'sine', f: 105, f2: 46, t, dur: 0.05, vol, a: 0.003, r: 0.55, fd: 0.3 });
  aud_tone(m, dest, { type: 'sine', f: 180, f2: 90, t, dur: 0.02, vol: vol * 0.35, a: 0.002, r: 0.15, fd: 0.1 });
  aud_noise(m, dest, { t, dur: 0.12, type: 'lowpass', f: 700, q: 0.7, vol: vol * 0.4 });
}
function aud_jpShime(m, dest, t, vol) { // tight high-tuned drum
  aud_tone(m, dest, { type: 'sine', f: 420, f2: 300, t, dur: 0.01, vol, a: 0.001, r: 0.07, fd: 0.05 });
  aud_noise(m, dest, { t, dur: 0.03, f: 1600, q: 1.6, vol: vol * 0.6 });
}
function aud_jpKa(m, dest, t, vol) { aud_noise(m, dest, { t, dur: 0.018, f: 3200, q: 3, vol }); } // stick on the rim
function aud_jpKane(m, dest, t, vol, open) { // atarigane hand gong
  const d = open ? 0.22 : 0.05;
  for (const [fr, k] of [[1180, 1], [2730, 0.5], [3960, 0.3]]) aud_tone(m, dest, { type: 'sine', f: fr, t, dur: 0.005, vol: vol * k, a: 0.001, r: d });
  aud_noise(m, dest, { t, dur: open ? 0.06 : 0.02, type: 'highpass', f: 5000, q: 0.6, vol: vol * 0.4 });
}
function aud_jpChappa(m, dest, t, vol) { aud_noise(m, dest, { t, dur: 0.1, type: 'highpass', f: 6500, q: 0.5, vol }); aud_noise(m, dest, { t, dur: 0.05, f: 9000, q: 3, vol: vol * 0.5 }); }
function aud_jpChime(m, dest, t, vol) { // furin wind bell
  const f = 2200 + Math.random() * 1400;
  aud_tone(m, dest, { type: 'sine', f, t, dur: 0.01, vol, a: 0.002, r: 1.6 });
  aud_tone(m, dest, { type: 'sine', f: f * 2.76, t, dur: 0.01, vol: vol * 0.3, a: 0.002, r: 0.7 });
}
function aud_jpCall(m, dest, t, vol, hi) { // kakegoe shout ("Sore!" / "Ha!"): formant-filtered voice-like burst
  const f = hi ? 260 : 200;
  aud_tone(m, dest, { type: 'sawtooth', f, f2: f * 0.78, fd: 0.16, t, dur: 0.1, vol, a: 0.01, r: 0.08, cut: 780, ft: 'bandpass', q: 5 });
  aud_tone(m, dest, { type: 'sawtooth', f, f2: f * 0.78, fd: 0.16, t, dur: 0.1, vol: vol * 0.6, a: 0.01, r: 0.08, cut: 1250, ft: 'bandpass', q: 6 });
  aud_noise(m, dest, { t, dur: 0.05, f: 1800, q: 1, vol: vol * 0.3 });
}
function aud_jpDrone(m, dest, t, dur, vol, root) {
  aud_tone(m, dest, { type: 'sine', f: aud_mtof(root), t, dur, vol, a: 0.8, r: 1.2 });
  aud_tone(m, dest, { type: 'sine', f: aud_mtof(root + 7), t, dur, vol: vol * 0.35, a: 1.2, r: 1.2 });
}

// ---------- RACE (matsuri) ----------
function aud_jpRain(m, t, s, bus) { // rain on the night city: hiss bed (overlapping noise swells) + sparse patter
  const St = aud_jpSt(m); St.rain = Math.max(0, Math.min(1, (St.rain || 0) + (St.city ? 1 : -1) / 36)); const k = St.rain;
  if (k <= 0.01 || m.voices > 200) return; // the score always comes first
  if (s % 4 === 0) { aud_noise(m, bus, { t, dur: 0.95, type: 'highpass', f: 3600, q: 0.5, vol: 0.024 * k, a: 0.3, rise: true }); aud_noise(m, bus, { t: t + 0.05, dur: 0.9, f: 1500, q: 0.6, vol: 0.012 * k, a: 0.3, rise: true }); }
  if (Math.random() < 0.3 * k) aud_noise(m, bus, { t: t + Math.random() * AUD_JP_STEP, dur: 0.015 + Math.random() * 0.03, f: 1400 + Math.random() * 2800, q: 2.5, vol: (0.01 + Math.random() * 0.014) * k });
  if (s % 16 === 8 && Math.random() < 0.25 * k) for (let i = 0; i < 6; i++) aud_noise(m, bus, { t: t + i * 0.035 + Math.random() * 0.02, dur: 0.02, f: 900 + Math.random() * 1500, q: 2, vol: 0.016 * k }); // a heavier gust of drops
}
function aud_jpRace(m, t, s, bus0, send0) {
  aud_jpRain(m, t, s, bus0);
  const bus = aud_jpTrim(m, bus0, 0.86), send = aud_jpTrim(m, send0, 0.88);
  const S = AUD_JP_STEP, bar = Math.floor(s / 16), p = s % 16;
  const sec = Math.floor(bar / 8) % 4, bi = bar % 8, I = m.intensity, busy = m.voices > 230;
  const root = AUD_JP_ROOT[bi], fill = bi === 7 && p >= 12;

  // --- taiko ensemble ---
  if (!fill) {
    const oda = AUD_JP_ODA[(sec === 3 || (sec === 1 && I > 0.5)) ? 3 : sec], ov = oda[p];
    if (ov) aud_jpOdaiko(m, bus, t, 0.8 * ov);
    else if (I > 0.6 && sec !== 2 && (p === 5 || p === 13)) aud_jpOdaiko(m, bus, t, 0.35 * I);
    // shime: 8ths, 16ths ("tsuku tsuku") in the busy sections or when the race heats up
    if (sec !== 2) {
      if (p % 2 === 0) aud_jpShime(m, bus, t, p % 4 === 0 ? 0.26 : 0.17);
      else if (sec === 3 || I > 0.45 || (sec === 1 && p % 4 === 3)) aud_jpShime(m, bus, t, 0.1 + 0.06 * I);
    } else if (p === 4 || p === 12) aud_jpKa(m, bus, t, 0.22);
    if ((p === 7 || p === 15) && sec !== 2) aud_jpKa(m, bus, t, 0.16);
  } else { // drum roll into the next phrase
    aud_jpShime(m, bus, t, 0.16 + (p - 12) * 0.05); aud_jpShime(m, bus, t + S * 0.5, 0.12 + (p - 12) * 0.05);
    if (p === 12 || p === 14) aud_jpOdaiko(m, bus, t, 0.7);
    if (p === 15) aud_jpOdaiko(m, bus, t + S * 0.5, 0.9);
  }
  // atarigane "chan-chiki" bell pattern
  const kn = AUD_JP_KANE[p];
  if (kn && (sec === 1 || sec === 3 || I > 0.3) && !fill) aud_jpKane(m, bus, t, (kn === 2 ? 0.07 : 0.045) * (sec === 3 ? 1.15 : 1), kn === 2);
  if (sec === 3 && p === 0 && bi % 2 === 0) aud_jpChappa(m, bus, t, 0.07);
  if (I > 0.7 && p % 4 === 2 && sec !== 2) aud_jpChappa(m, bus, t, 0.035);
  // kakegoe calls on phrase turns as the race heats up
  if ((sec === 3 || I > 0.55) && bi % 4 === 3 && p === 14) aud_jpCall(m, bus, t, 0.09, bi === 7);
  if (sec === 3 && bi === 0 && p === 0) aud_jpCall(m, bus, t + S, 0.1, true);

  // --- round 3: neon Tokyo layer while the player is in the night city (four-on-the-floor, synth bass, square arp) ---
  if (aud_jpSt(m).city) {
    if (p % 4 === 0) aud_kick(m, bus, t, 0.28);
    if (p % 4 === 2) aud_jpHat(m, bus, t, 0.05, p % 8 === 6); else if (p % 2 === 1 && !busy) aud_jpHat(m, bus, t, 0.022, false);
    if (p === 4 || p === 12) aud_jpClap(m, bus, t, 0.07);
    if (p % 2 === 0 || p === 3 || p === 11) aud_jpSynthBass(m, bus, t, 38 + root + (p === 6 || p === 14 ? 12 : 0), 0.075);
    if (p % 2 === 0 && !busy) aud_jpArp(m, send, t, aud_jpN([0, 2, 3, 5, 7, 5, 3, 2][(p >> 1) % 8] + (bar % 2) * 2, 62), 0.026 + 0.016 * I);
  }
  // --- low drone (D + A), every 4 bars ---
  if (p === 0 && bi % 4 === 0) aud_jpDrone(m, bus, t, 64 * S - 0.3, sec === 2 ? 0.16 : 0.1, 38);

  // --- koto ostinato (A, C) / shamisen drive (B, D, and with intensity) ---
  const kotoBase = 50 + root;
  if ((sec === 0 || sec === 2) && p % 2 === 0 && !busy) {
    aud_jpKoto(m, send, t, aud_jpN(AUD_JP_KOTO_ARP[p / 2], kotoBase), p === 0 ? 0.17 : 0.11, p === 8);
  }
  const shamOn = sec === 1 || sec === 3 || I > 0.65;
  if (shamOn && !fill && AUD_JP_SHAM[p] !== undefined && sec !== 2) {
    const o = AUD_JP_SHAM[p], sv = (p % 4 === 0 ? 0.15 : 0.1) * (0.85 + 0.3 * I);
    aud_jpSham(m, bus, t, 50 + root + o, sv, p === 4 || p === 12);
  } else if (sec === 2 && (p === 0 || p === 6 || p === 10)) aud_jpSham(m, bus, t, 50 + root + (p === 6 ? 7 : 0), 0.12, p === 6);

  // --- melody ---
  const mo = AUD_JP_M[AUD_JP_PHRASE[bi]];
  for (let k = 0; k < mo.length; k++) {
    if (mo[k][0] !== p) continue;
    const idx = mo[k][1], len = mo[k][2] * S, midi = aud_jpN(idx, 74);
    if (sec === 0) {
      aud_jpFlute(m, send, t, midi, len * 0.92, 0.15, k === 0);
    } else if (sec === 1) {
      aud_jpFlute(m, send, t, midi, len * 0.9, 0.14, mo[k][2] >= 4);
      if (k % 2 === 0) aud_jpKoto(m, send, t, midi - 12, 0.1, false);
    } else if (sec === 2) {
      aud_jpShaku(m, send, t, midi - 12, len * 1.1, 0.2);
      if (mo[k][2] >= 4 && !busy) aud_jpKotoGliss(m, send, t + len * 0.5, idx + 5, 4, -1, S * 0.5, 0.07, 62);
    } else {
      aud_jpFlute(m, send, t, midi, len * 0.92, 0.14 + I * 0.03, mo[k][2] >= 3);
      aud_jpSham(m, send, t + 0.012, midi - 12, 0.08 + I * 0.03, false);
    }
  }
  // koto glissando on the phrase turn
  if (bi === 7 && p === 8 && !busy) aud_jpKotoGliss(m, send, t, sec === 2 ? 0 : 9, 8, sec === 2 ? 1 : -1, S * 0.4, 0.1, 62);
  if (sec === 2 && bi === 7 && p === 0) aud_noise(m, bus, { t, dur: 16 * S, f: 300, f2: 2400, q: 1.5, vol: 0.06, a: 16 * S * 0.9, rise: true });
  return S;
}

// ---------- MENU / CODA (calm koto + shakuhachi + furin) ----------
const AUD_JP_CELLS = [ // [step, lenSteps] per bar; empty space is part of the phrase (ma)
  [[0, 6], [6, 2], [8, 8]],
  [[0, 3], [3, 1], [4, 4], [12, 4]],
  [[2, 2], [4, 6], [10, 6]],
  [[0, 12]],
];
function aud_jpCalm(m, t, s, bus, send, bright) {
  const St = aud_jpSt(m), S = AUD_JP_MSTEP, bar = Math.floor(s / 16), p = s % 16;
  const key = bright ? 'fin' : 'menu', sc = bright ? AUD_JP_YO : AUD_JP_IN;
  if (s === 0 || !St.walk[key]) St.walk[key] = { idx: 5, cell: 0 };
  const w = St.walk[key];
  if (p === 0 && bar % 4 === 0) aud_jpDrone(m, bus, t, 64 * S - 0.4, 0.13, bar % 8 === 4 ? 43 : 38);
  // koto: slow broken chord on every other bar (root, 4th, 5th, octave)
  if (bar % 2 === 0) {
    const ar = { 0: 0, 2: 2, 4: 3, 6: 5, 10: 3 }[p];
    if (ar !== undefined) aud_jpKoto(m, send, t, aud_jpN(ar, bar % 8 === 4 ? 55 : 50, sc), p === 0 ? 0.17 : 0.12, p === 6);
  }
  // melody: shakuhachi on odd bars (koto when bright), random walk with cadences on D / A
  if (p === 0) w.cell = (bar * 5 + (bar >> 2)) % AUD_JP_CELLS.length;
  const cell = AUD_JP_CELLS[w.cell];
  for (let k = 0; k < cell.length; k++) {
    if (cell[k][0] !== p) continue;
    const last = k === cell.length - 1, r = Math.random();
    let d = r < 0.3 ? -1 : r < 0.6 ? 1 : r < 0.72 ? -2 : r < 0.84 ? 2 : 0;
    if (w.idx > 9) d = -2; else if (w.idx < 2) d = 2;
    if (last && bar % 4 === 3) w.idx = w.idx > 6 ? 5 : 3; else if (last && bar % 2 === 1) w.idx = w.idx > 5 ? 5 : 0; else w.idx = Math.max(0, Math.min(10, w.idx + d));
    const midi = aud_jpN(w.idx, 62, sc), len = cell[k][1] * S;
    if (bar % 2 === 1) {
      if (bright) aud_jpFlute(m, send, t, midi + 12, len * 0.9, 0.12, k === 0);
      else aud_jpShaku(m, send, t, midi, len * 1.05, 0.2);
    } else if (bright || k > 0) aud_jpKoto(m, send, t, midi + 12, 0.12, cell[k][1] >= 4);
  }
  // furin chimes, a little random
  if (p % 4 === 2 && Math.random() < (bright ? 0.35 : 0.22)) aud_jpChime(m, send, t + Math.random() * S, 0.035);
  if (bar % 8 === 7 && p === 8) aud_jpKotoGliss(m, send, t, bright ? 3 : 9, 7, bright ? 1 : -1, S * 0.45, 0.09, 62, sc);
  if (bright && p === 0 && bar % 2 === 0) aud_jpOdaiko(m, bus, t, 0.3);
  if (!bright && p === 0 && bar % 4 === 2) aud_jpKa(m, bus, t, 0.08);
  return S;
}

// ---------- FINISH (taiko flourish, then a bright coda) ----------
function aud_jpFinish(m, t, s, bus, send) {
  const S = AUD_JP_STEP;
  if (s >= 40) return aud_jpCalm(m, t, s - 40, bus, send, true);
  if (s < 24) { // accelerating roll: odaiko on beats, shime doubling up, kane chanchiki, rising koto
    if (s % 4 === 0) aud_jpOdaiko(m, bus, t, 0.75 + s * 0.01);
    aud_jpShime(m, bus, t, 0.14 + s * 0.008);
    if (s >= 8) aud_jpShime(m, bus, t + S * 0.5, 0.1 + s * 0.008);
    if (s >= 16 && s % 2 === 1) aud_jpOdaiko(m, bus, t, 0.5);
    const kn = AUD_JP_KANE[s % 16]; if (kn) aud_jpKane(m, bus, t, kn === 2 ? 0.08 : 0.05, kn === 2);
    if (s % 2 === 0) aud_jpKoto(m, send, t, aud_jpN(s / 2, 62, AUD_JP_YO), 0.11 + s * 0.003, false);
    if (s === 0) aud_jpFlute(m, send, t, aud_jpN(5, 74, AUD_JP_YO), 8 * S, 0.15, true);
    if (s === 8) aud_jpFlute(m, send, t, aud_jpN(7, 74, AUD_JP_YO), 8 * S, 0.15, true);
    if (s === 16) aud_jpFlute(m, send, t, aud_jpN(8, 74, AUD_JP_YO), 8 * S, 0.15, true);
    if (s === 20) aud_jpCall(m, bus, t, 0.1, false);
  } else if (s === 24) { // the big hit
    aud_jpOdaiko(m, bus, t, 1); aud_jpOdaiko(m, bus, t + 0.02, 0.6);
    aud_jpChappa(m, bus, t, 0.12); aud_jpKane(m, bus, t, 0.1, true);
    aud_jpCall(m, bus, t + 0.05, 0.12, true);
    for (const n of [0, 2, 3, 5]) aud_jpKoto(m, send, t + n * 0.01, aud_jpN(n, 62, AUD_JP_YO), 0.16, false);
    aud_jpKotoGliss(m, send, t + 0.1, 0, 11, 1, 0.045, 0.11, 62, AUD_JP_YO);
    aud_jpFlute(m, send, t, aud_jpN(10, 74, AUD_JP_YO), 1.6, 0.16, true);
    aud_jpDrone(m, bus, t, 2.4, 0.2, 38);
  } else if (s === 30 || s === 33) {
    aud_jpOdaiko(m, bus, t, 0.6); aud_jpShime(m, bus, t, 0.2);
  } else if (s === 36) {
    aud_jpOdaiko(m, bus, t, 0.9); aud_jpKane(m, bus, t, 0.08, true);
    aud_jpKotoGliss(m, send, t, 10, 8, -1, S * 0.5, 0.09, 62, AUD_JP_YO);
  }
  return S;
}

// ---------- round 3 instruments (neon city layer, crash and scene sounds) ----------
function aud_jpSynthBass(m, dest, t, midi, vol) { aud_tone(m, dest, { type: 'sawtooth', f: aud_mtof(midi), t, dur: 0.08, vol, a: 0.004, r: 0.08, cut: 1100, cut2: 240, q: 5 }); }
function aud_jpArp(m, dest, t, midi, vol) { aud_tone(m, dest, { type: 'square', f: aud_mtof(midi), t, dur: 0.05, vol, a: 0.002, r: 0.14, cut: 3400, cut2: 1100, q: 2 }); }
function aud_jpHat(m, dest, t, vol, open) { aud_noise(m, dest, { t, dur: open ? 0.09 : 0.025, type: 'highpass', f: 8000, q: 0.7, vol }); }
function aud_jpClap(m, dest, t, vol) { for (let k = 0; k < 3; k++) aud_noise(m, dest, { t: t + k * 0.011, dur: k === 2 ? 0.08 : 0.012, f: 1400, q: 1, vol: vol * (k === 2 ? 1 : 0.6) }); }
function aud_jpThump(m, dest, t, vol) { aud_tone(m, dest, { type: 'sine', f: 150, f2: 55, t, dur: 0.05, vol, a: 0.002, r: 0.2, fd: 0.15 }); }
function aud_jpClack(m, dest, t, f, vol) { aud_tone(m, dest, { type: 'triangle', f, f2: f * 0.7, t, dur: 0.01, vol, a: 0.001, r: 0.06, fd: 0.05 }); }
function aud_jpPing(m, dest, t, f, vol) { aud_tone(m, dest, { type: 'sine', f, t, dur: 0.005, vol, a: 0.001, r: 0.16 }); aud_tone(m, dest, { type: 'sine', f: f * 2.7, t, dur: 0.005, vol: vol * 0.4, a: 0.001, r: 0.07 }); }
function aud_jpRumble(m, dest, t, vol) { // volcano: low roar with mid-band body (audible on laptop speakers) + crackle
  aud_noise(m, dest, { t, dur: 3.4, type: 'lowpass', f: 320, f2: 140, q: 0.9, vol: vol * 0.9, a: 0.35 });
  aud_noise(m, dest, { t: t + 0.1, dur: 2.6, f: 210, q: 2.5, vol: vol * 0.6, a: 0.5 });
  aud_tone(m, dest, { type: 'sine', f: 52, f2: 36, t, dur: 2.6, vol: vol * 0.7, a: 0.3, r: 1.0, fd: 2.6 });
  aud_tone(m, dest, { type: 'triangle', f: 104, f2: 72, t, dur: 2.2, vol: vol * 0.25, a: 0.4, r: 0.8, fd: 2.2 });
  for (let k = 0; k < 3; k++) aud_jpOdaiko(m, dest, t + [0, 0.42, 1.05][k], vol * [1, 0.7, 0.85][k]);
  for (let k = 0; k < 12; k++) aud_noise(m, dest, { t: t + 0.4 + Math.random() * 2.4, dur: 0.03 + Math.random() * 0.05, f: 500 + Math.random() * 1500, q: 3, vol: vol * 0.25 });
}

// ---------- round 4: the kaiju (BASALTOR) ----------
function aud_jpRoar(m, dest, t, vol) { // a growling roar: two detuned saws through sweeping formants + breath, with a screech on top
  for (const [f, d] of [[62, 0], [64.5, 7]]) {
    aud_tone(m, dest, { type: 'sawtooth', f, f2: f * 0.72, fd: 2.2, t, dur: 2.0, vol: vol * 0.5, a: 0.25, r: 0.6, cut: 380, cut2: 900, q: 6, det: d });
    aud_tone(m, dest, { type: 'sawtooth', f: f * 2, f2: f * 1.35, fd: 2.2, t, dur: 1.9, vol: vol * 0.3, a: 0.3, r: 0.5, cut: 700, cut2: 1400, q: 7, det: d });
  }
  aud_tone(m, dest, { type: 'sawtooth', f: 300, f2: 190, fd: 1.6, t: t + 0.25, dur: 1.4, vol: vol * 0.16, a: 0.2, r: 0.4, cut: 1500, ft: 'bandpass', q: 5, vib: 30, vf: 9 });
  aud_noise(m, dest, { t, dur: 2.2, f: 520, f2: 260, q: 1.2, vol: vol * 0.5, a: 0.3 });
}
function aud_jpQuake(m, dest, t, vol) { // earth-shaking stomp
  aud_tone(m, dest, { type: 'sine', f: 70, f2: 26, t, dur: 0.12, vol, a: 0.004, r: 1.1, fd: 0.9 });
  aud_tone(m, dest, { type: 'triangle', f: 140, f2: 60, t, dur: 0.06, vol: vol * 0.4, a: 0.003, r: 0.5, fd: 0.4 });
  aud_noise(m, dest, { t, dur: 0.9, type: 'lowpass', f: 420, f2: 120, q: 0.8, vol: vol * 0.7 });
  aud_noise(m, dest, { t: t + 0.05, dur: 0.6, f: 240, q: 2, vol: vol * 0.4 });
}
function aud_jpCrumble(m, dest, t, vol) { // concrete giving way: grinding noise, cracks, a few glass tinkles
  aud_noise(m, dest, { t, dur: 2.4, f: 380, f2: 1600, q: 1.1, vol: vol * 0.5, a: 0.2 });
  aud_noise(m, dest, { t, dur: 2.6, type: 'lowpass', f: 300, q: 0.8, vol: vol * 0.45, a: 0.3 });
  for (let k = 0; k < 14; k++) aud_noise(m, dest, { t: t + Math.random() * 2.2, dur: 0.02 + Math.random() * 0.06, f: 700 + Math.random() * 2400, q: 3, vol: vol * (0.2 + Math.random() * 0.2) });
  for (let k = 0; k < 8; k++) aud_jpPing(m, dest, t + 0.3 + Math.random() * 1.8, 3000 + Math.random() * 2500, vol * 0.08);
}

// ---------- cues ----------
function aud_jpCue(m, name, t, bus) {
  if (name === 'count') { aud_jpShime(m, bus, t, 0.5); aud_jpKane(m, bus, t, 0.14, false); return true; }
  if (name === 'go') {
    { const St = aud_jpSt(m); St.city = false; St.rain = 0; } // a new race starts in the countryside: no rain bed carried over
    aud_jpOdaiko(m, bus, t, 1); aud_jpKane(m, bus, t, 0.16, true); aud_jpCall(m, bus, t + 0.03, 0.14, true);
    aud_jpKotoGliss(m, bus, t + 0.04, 0, 8, 1, 0.035, 0.18, 62);
    return true;
  }
  if (name === 'lap') {
    aud_jpKane(m, bus, t, 0.14, true); aud_jpKane(m, bus, t + 0.12, 0.1, false); aud_jpKane(m, bus, t + 0.18, 0.1, false);
    aud_jpKoto(m, bus, t, aud_jpN(3, 74), 0.26, false); aud_jpKoto(m, bus, t + 0.12, aud_jpN(4, 74), 0.26, false);
    aud_jpKoto(m, bus, t + 0.24, aud_jpN(5, 74), 0.3, true);
    return true;
  }
  if (name === 'finish') {
    aud_jpOdaiko(m, bus, t, 1); aud_jpOdaiko(m, bus, t + 0.16, 0.8); aud_jpChappa(m, bus, t, 0.14); aud_jpKane(m, bus, t, 0.16, true);
    aud_jpKotoGliss(m, bus, t + 0.05, 0, 10, 1, 0.035, 0.16, 62, AUD_JP_YO);
    return true;
  }
  if (name === 'jpCity') { // entering the night city: neon swell
    aud_jpSt(m).city = true;
    aud_tone(m, bus, { type: 'sawtooth', f: aud_mtof(50), f2: aud_mtof(62), t, dur: 0.9, vol: 0.06, a: 0.4, r: 0.4, cut: 400, cut2: 4000, q: 4 });
    for (let k = 0; k < 5; k++) aud_jpArp(m, bus, t + 0.5 + k * 0.07, aud_jpN(5 + k, 62), 0.06);
    return true;
  }
  if (name === 'jpCountry') { // back out at dawn: koto rises, a wind chime
    aud_jpSt(m).city = false;
    aud_jpKotoGliss(m, bus, t, 0, 7, 1, 0.06, 0.12, 62); aud_jpChime(m, bus, t + 0.5, 0.06);
    return true;
  }
  if (name === 'erupt') { aud_jpRumble(m, bus, t, 0.38); return true; }
  if (name === 'eruptBig') { aud_jpRumble(m, bus, t, 0.6); aud_jpOdaiko(m, bus, t + 1.6, 0.8); return true; }
  if (name === 'quakeWarn') { // foreshock: a low grinding swell that tells you to look ahead
    aud_noise(m, bus, { t, dur: 2.3, type: 'lowpass', f: 150, f2: 300, q: 0.9, vol: 0.3, a: 0.9, rise: true });
    aud_tone(m, bus, { type: 'sine', f: 33, f2: 44, t, dur: 2.2, vol: 0.4, a: 1.0, r: 0.5, fd: 2.0 });
    aud_tone(m, bus, { type: 'triangle', f: 88, f2: 116, t, dur: 2.1, vol: 0.12, a: 1.1, r: 0.5, fd: 2.0 });
    for (let k = 0; k < 7; k++) aud_jpClack(m, bus, t + 0.6 + Math.random() * 1.5, 160 + Math.random() * 260, 0.07);
    return true;
  }
  if (name === 'quake') { // the shock itself: a long earth roar with the big drum under it
    aud_jpQuake(m, bus, t, 0.75);
    aud_noise(m, bus, { t, dur: 4.2, type: 'lowpass', f: 300, f2: 110, q: 1.0, vol: 0.42, a: 0.25 });
    aud_tone(m, bus, { type: 'sine', f: 46, f2: 28, t, dur: 3.6, vol: 0.5, a: 0.1, r: 1.4, fd: 3.4 });
    aud_tone(m, bus, { type: 'triangle', f: 92, f2: 60, t, dur: 3.0, vol: 0.17, a: 0.15, r: 1.2, fd: 3.0 });
    for (const [d, v] of [[0, 1], [0.5, 0.75], [1.15, 0.85], [1.9, 0.6]]) aud_jpOdaiko(m, bus, t + d, v * 0.9);
    for (let k = 0; k < 16; k++) aud_jpClack(m, bus, t + Math.random() * 3.2, 150 + Math.random() * 500, 0.09);
    return true;
  }
  if (name === 'rockFall') { // the rocks landing on the road
    aud_jpThump(m, bus, t, 0.55); aud_jpQuake(m, bus, t, 0.28);
    for (let k = 0; k < 7; k++) aud_jpClack(m, bus, t + 0.02 + k * 0.06 + Math.random() * 0.04, 220 + Math.random() * 420, 0.13);
    aud_noise(m, bus, { t, dur: 0.5, type: 'lowpass', f: 900, f2: 300, q: 0.8, vol: 0.22 });
    return true;
  }
  if (name === 'rockSmash') { // nitro straight through the rockfall
    aud_jpThump(m, bus, t, 0.5); aud_noise(m, bus, { t, dur: 0.26, f: 700, q: 0.7, vol: 0.34 });
    aud_noise(m, bus, { t: t + 0.02, dur: 0.3, type: 'highpass', f: 2600, q: 0.7, vol: 0.16 });
    for (let k = 0; k < 8; k++) aud_jpClack(m, bus, t + k * 0.035 + Math.random() * 0.03, 260 + Math.random() * 600, 0.12);
    return true;
  }
  if (name === 'kaijuRoar') { aud_jpRoar(m, bus, t, 0.42); return true; }
  if (name === 'kaijuStomp') { aud_jpQuake(m, bus, t, 0.6); return true; }
  if (name === 'kaijuSmash') { aud_jpQuake(m, bus, t, 0.55); aud_noise(m, bus, { t, dur: 0.25, f: 1100, q: 0.8, vol: 0.32 }); return true; }
  if (name === 'kaijuCrumble') { aud_jpCrumble(m, bus, t + 0.05, 0.5); return true; }
  if (name === 'kaijuDebris') { aud_jpThump(m, bus, t, 0.6); aud_jpQuake(m, bus, t, 0.3); for (let k = 0; k < 6; k++) aud_jpClack(m, bus, t + 0.02 + k * 0.05, 300 + Math.random() * 500, 0.12); return true; }
  if (name === 'rubbleSmash') { // nitro through the rubble: crunch, glass, sparks
    aud_jpThump(m, bus, t, 0.5); aud_noise(m, bus, { t, dur: 0.22, f: 900, q: 0.7, vol: 0.36 }); aud_noise(m, bus, { t: t + 0.02, dur: 0.35, type: 'highpass', f: 3500, q: 0.7, vol: 0.2 });
    for (let k = 0; k < 10; k++) aud_jpPing(m, bus, t + 0.03 + Math.random() * 0.4, 2600 + Math.random() * 3200, 0.06);
    for (let k = 0; k < 5; k++) aud_jpClack(m, bus, t + k * 0.04, 400 + Math.random() * 700, 0.12);
    return true;
  }
  if (name === 'samurai') { // whoosh + kiai + steel ring
    aud_noise(m, bus, { t, dur: 0.3, f: 500, f2: 3800, q: 2.2, vol: 0.26, a: 0.12 });
    aud_jpCall(m, bus, t, 0.15, true);
    aud_jpPing(m, bus, t + 0.2, 2350, 0.07); aud_jpPing(m, bus, t + 0.21, 3720, 0.04);
    return true;
  }
  if (name === 'smashWood' || name === 'smash') {
    aud_noise(m, bus, { t, dur: 0.14, f: 900, q: 0.9, vol: 0.32 }); aud_jpThump(m, bus, t, 0.45);
    for (let k = 0; k < 6; k++) aud_jpClack(m, bus, t + 0.02 + k * 0.035 + Math.random() * 0.03, 600 + Math.random() * 900, 0.1);
    return true;
  }
  if (name === 'smashSoft') { aud_noise(m, bus, { t, dur: 0.32, type: 'lowpass', f: 1800, f2: 600, q: 0.7, vol: 0.34 }); aud_jpThump(m, bus, t, 0.4); return true; }
  if (name === 'smashDrum') { aud_jpOdaiko(m, bus, t, 1); aud_jpOdaiko(m, bus, t + 0.09, 0.7); aud_noise(m, bus, { t: t + 0.02, dur: 0.18, f: 700, q: 1.2, vol: 0.25 }); return true; }
  if (name === 'smashCans') {
    aud_noise(m, bus, { t, dur: 0.16, f: 1600, q: 0.8, vol: 0.28 }); aud_jpThump(m, bus, t, 0.35);
    for (let k = 0; k < 14; k++) aud_jpPing(m, bus, t + 0.03 + Math.random() * 0.7, 1800 + Math.random() * 2600, 0.05 + Math.random() * 0.04);
    return true;
  }
  if (name === 'smashMetal') {
    aud_noise(m, bus, { t, dur: 0.3, type: 'highpass', f: 2000, q: 0.8, vol: 0.3 }); aud_jpThump(m, bus, t, 0.35);
    for (const f of [430, 690, 1130]) aud_tone(m, bus, { type: 'square', f, t, dur: 0.01, vol: 0.05, a: 0.001, r: 0.28, cut: 3000 });
    return true;
  }
  if (name === 'nitro') {
    aud_noise(m, bus, { t, dur: 0.45, type: 'highpass', f: 2500, f2: 8000, q: 1, vol: 0.18, a: 0.05, rise: true });
    for (let k = 0; k < 8; k++) aud_jpShime(m, bus, t + k * 0.045, 0.14 + k * 0.03);
    aud_jpOdaiko(m, bus, t + 0.36, 0.7);
    return true;
  }
  return false;
}

audRegisterStyle('jp_', {
  scenes: ['japan'],
  bpm: { race: 138, menu: 66, finish: 138 },
  race: aud_jpRace,
  menu(m, t, s, bus, send) { return aud_jpCalm(m, t, s, aud_jpTrim(m, bus, 1.25), aud_jpTrim(m, send, 1.25), false); },
  finish: aud_jpFinish,
  cue: aud_jpCue,
  send: { race: [0.26, 3600], menu: [0.42, 3000], finish: [0.34, 3800] }
});
