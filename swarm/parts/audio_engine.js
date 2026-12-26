// audio_engine.js (v6.10): an F1-style power-unit note for the player's car.
// One fixed graph, built once when the audio context exists (audRegisterEngine). Nothing is created per frame.
//
//  saw f0 ──┐                                   (f0 = firing frequency of a V6: rpm / 60 * 3; 4200 rpm idle → 210 Hz,
//  square 2f0 ┼─► AM (crank-order rasp) ─► drive ─► tanh shaper ─► resonant low-pass ─► 3 kHz "scream" peak
//  saw f0/2 ─┘          ▲ sine f0/3                                                     ─► high-pass 140 Hz
//  triangle 4f0 (MGU/turbo whine) ──────────────────────────────────────────────────────┘          │
//  noise ─► band-pass ~5·f0 (exhaust rasp) ──────────────────────────────────────────► shift gain (gear-change cut)
//                                                                                                   │
//  noise ─► band-pass 2–6 kHz (turbo whoosh, nitro) ─────────────────────────────────────► level gain
//  noise ─► band-pass 1.6 kHz (overrun pops) ─┐                                                     │
//  noise ─► band-pass (surface spray / crunch) ┴───────────────────────────────────────────► out ─► dest (master gain)
//
// 6 sources (5 oscillators + 1 looping noise buffer). Seven gears over 0..maxSpeed: inside a gear rpm ∝ speed, at an upshift the
// note is cut for ~45 ms while the pitch snaps down; downshifts on braking blip the revs. Private names: aud_eng / AUD_ENG_.

const AUD_ENG_IDLE = 4200, AUD_ENG_RED = 15000, AUD_ENG_LAUNCH = 9500;
const AUD_ENG_GEARS = [0.15, 0.25, 0.36, 0.48, 0.62, 0.79, 1.0];   // top speed of each gear as a fraction of maxSpeed
const AUD_ENG_VOL = 0.075;                                          // overall level (sits under the music; see report)

function aud_engCurve(k) {
  const n = 1024, c = new Float32Array(n), d = Math.tanh(k);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(k * x) / d; }
  return c;
}

function aud_engMake(ctx, dest) {
  const now0 = ctx.currentTime;
  const G = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const F = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const O = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; };
  // ---- tonal core ----
  const f00 = AUD_ENG_IDLE / 20;
  const oMain = O('sawtooth', f00), o2 = O('square', f00 * 2.006), oSub = O('sawtooth', f00 / 2), oWhine = O('triangle', f00 * 4), oAM = O('sine', f00 / 3);
  const gMain = G(0.5), g2 = G(0.16), gSub = G(0.22), gWhine = G(0.0), gAMdepth = G(0.22);
  const am = G(0.78);                      // 0.78 ± 0.22 (crank-order amplitude ripple → buzzy sidebands)
  const drive = G(1.0), shaper = ctx.createWaveShaper(); shaper.curve = aud_engCurve(2.6); shaper.oversample = '2x';
  const lp = F('lowpass', 2500, 5), peak = F('peaking', 3200, 1.2); peak.gain.value = 6;
  const hp = F('highpass', 140, 0.7);
  const shiftG = G(1), level = G(0), out = G(AUD_ENG_VOL);
  oMain.connect(gMain); o2.connect(g2); oSub.connect(gSub);
  gMain.connect(am); g2.connect(am); gSub.connect(am);
  oAM.connect(gAMdepth); gAMdepth.connect(am.gain);
  am.connect(drive); drive.connect(shaper); shaper.connect(lp); lp.connect(peak);
  oWhine.connect(gWhine); gWhine.connect(peak);
  peak.connect(hp); hp.connect(shiftG); shiftG.connect(level); level.connect(out); out.connect(dest);
  // ---- noise layers (one looping buffer feeds four filters) ----
  const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource(); noise.buffer = nb; noise.loop = true;
  const bpRasp = F('bandpass', 1200, 1.4), gRasp = G(0);
  const bpTurbo = F('bandpass', 3000, 3), gTurbo = G(0);
  const bpCrack = F('bandpass', 1600, 0.9), gCrack = G(0);
  const bpSurf = F('bandpass', 900, 0.8), gSurf = G(0);
  noise.connect(bpRasp); bpRasp.connect(gRasp); gRasp.connect(shiftG);
  noise.connect(bpTurbo); bpTurbo.connect(gTurbo); gTurbo.connect(level);
  noise.connect(bpCrack); bpCrack.connect(gCrack); gCrack.connect(out);
  noise.connect(bpSurf); bpSurf.connect(gSurf); gSurf.connect(out);
  const srcs = [oMain, o2, oSub, oWhine, oAM, noise];
  for (const s of srcs) s.start(now0 + 0.01);
  const nodes = [oMain, o2, oSub, oWhine, oAM, gMain, g2, gSub, gWhine, gAMdepth, am, drive, shaper, lp, peak, hp, shiftG, level, out,
    noise, bpRasp, gRasp, bpTurbo, gTurbo, bpCrack, gCrack, bpSurf, gSurf];

  // ---- state ----
  const S = { rpm: AUD_ENG_IDLE, gear: 0, thr: 0, lump: 0, crackT: 0, lastThr: 0, lastT: now0, wasRacing: false, fade: 0, stopped: false, f0: f00, shifts: 0 };
  const set = (p, v, t, tc) => p.setTargetAtTime(v, t, tc);
  const gearTop = (g, max) => AUD_ENG_GEARS[g] * max;
  const shiftCut = (t, depth, len) => { // short cut in the note at a gear change (no click: ramps of ≥ 8 ms)
    const p = shiftG.gain;
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); }
    p.linearRampToValueAtTime(depth, t + 0.01); p.setValueAtTime(depth, t + 0.01 + len); p.linearRampToValueAtTime(1, t + 0.03 + len);
  };
  const pop = (t, a) => { // one overrun crackle (the crackle gain is driven only by these short envelopes)
    const p = gCrack.gain; p.setValueAtTime(0, t); p.linearRampToValueAtTime(a, t + 0.003); p.linearRampToValueAtTime(0, t + 0.02 + Math.random() * 0.04);
  };
  // watchdog: if the game stops calling update (tab hidden, page busy), fade out instead of droning on
  const wd = setInterval(() => { if (!S.stopped && ctx.currentTime - S.lastT > 0.4) set(out.gain, 0, ctx.currentTime, 0.1); }, 250);

  function update(dt, info) {
    if (S.stopped) return;
    const t = ctx.currentTime; S.lastT = t;
    dt = Math.max(0.001, Math.min(0.1, dt || 0.016));
    const max = info.maxSpeed || 80, spd = info.speed || 0, v = Math.abs(spd);
    const thrIn = info.throttle ? 1 : 0, nitro = !!info.nitro, air = !!info.airborne, racing = !!info.racing, menu = !!info.menu;
    // throttle smoothing (fast open, slower close)
    S.thr += (thrIn - S.thr) * (1 - Math.exp(-dt / (thrIn > S.thr ? 0.05 : 0.12)));
    // ---- overall presence: silent in the menu, idle on the grid, fades out after the race / when paused ----
    if (racing) S.wasRacing = true;
    if (menu) S.wasRacing = false;
    let presence = menu || info.paused ? 0 : (racing || !S.wasRacing ? 1 : 0); // (info.paused: if main.js ever passes it)
    // ---- gear + target rpm ----
    let target, gear = S.gear, rev = spd < -0.5;
    if (rev) { gear = 0; target = AUD_ENG_IDLE + v * 420; }
    else {
      while (gear < 6 && v > gearTop(gear, max) * 0.985) gear++;
      while (gear > 0 && v < gearTop(gear - 1, max) * 0.85) gear--;
      const ratio = AUD_ENG_RED / gearTop(gear, max);
      target = Math.max(AUD_ENG_IDLE, v * ratio);
      if (gear === 0 && thrIn) target = Math.max(target, AUD_ENG_LAUNCH + v * ratio * 0.4); // clutch slip off the line
      if (!thrIn) target *= 0.92;                                               // off-throttle: lower, darker
      if (air) target = thrIn ? AUD_ENG_RED * 0.98 : Math.max(AUD_ENG_IDLE * 1.3, S.rpm * 0.7); // unloaded in the air
      if (nitro) target *= 1.04;
      if (target > AUD_ENG_RED) target = AUD_ENG_RED * (0.975 + 0.025 * (Math.sin(t * 55) > 0 ? 1 : 0)); // limiter flutter
      if (!racing && !menu && v < 1) target = thrIn ? AUD_ENG_RED * 0.8 : AUD_ENG_IDLE; // revving on the grid
    }
    // idle lump: an uneven random walk in rpm and level when the car is (almost) stopped and off-throttle
    const idling = v < 3 && !thrIn;
    S.lump += (Math.random() * 2 - 1) * 0.6 - S.lump * 0.25;
    if (idling) target *= 1 + 0.045 * S.lump;
    // ---- shifts ----
    if (gear !== S.gear && !air && !rev) {
      const up = gear > S.gear; S.shifts++;
      if (up) { shiftCut(t, 0.12, 0.028); S.rpm = Math.max(AUD_ENG_IDLE, v * AUD_ENG_RED / gearTop(gear, max)); }
      else { shiftCut(t, 0.55, 0.012); S.rpm = Math.min(AUD_ENG_RED, S.rpm * 1.18); if (v > 15 && Math.random() < 0.7) { pop(t + 0.03, 0.5); pop(t + 0.09, 0.35); } }
      S.gear = gear;
    }
    // ---- rpm follows its target ----
    const tau = air ? 0.25 : target > S.rpm ? 0.06 : 0.11;
    S.rpm += (target - S.rpm) * (1 - Math.exp(-dt / tau));
    const f0 = S.rpm / 20; S.f0 = f0;              // rpm / 60 * 3 (V6 firing frequency)
    const fc = Math.min(0.03, dt * 0.6);
    set(oMain.frequency, f0, t, fc); set(o2.frequency, f0 * 2.006, t, fc); set(oSub.frequency, f0 / 2, t, fc);
    set(oWhine.frequency, f0 * 4, t, fc); set(oAM.frequency, f0 / 3, t, fc);
    // ---- brightness, drive, level ----
    const rn = (S.rpm - AUD_ENG_IDLE) / (AUD_ENG_RED - AUD_ENG_IDLE), k = S.thr, nk = nitro ? 1 : 0;
    set(lp.frequency, Math.min(16000, f0 * (2.2 + 8 * k + 5 * nk) + 300), t, 0.04);
    set(lp.Q, 3 + 5 * k, t, 0.05);
    set(peak.frequency, 2400 + 1600 * rn, t, 0.05);
    set(drive.gain, 0.55 + 1.5 * k + 0.6 * nk, t, 0.04);
    set(gWhine.gain, 0.012 + 0.03 * rn * k + 0.06 * nk, t, 0.06);
    set(bpRasp.frequency, Math.min(9000, f0 * 5), t, fc); set(gRasp.gain, 0.05 + 0.22 * k, t, 0.05);
    set(bpTurbo.frequency, 2200 + 3800 * rn, t, 0.08); set(gTurbo.gain, nitro ? 0.55 : 0.04 * k, t, nitro ? 0.08 : 0.2);
    let lv = (idling ? 0.42 * (1 + 0.12 * S.lump) : (0.6 + 0.4 * k) * (0.7 + 0.3 * rn)) + 0.15 * nk;
    if (air && thrIn) lv *= 1.05;
    set(level.gain, lv, t, idling ? 0.025 : 0.05);
    // ---- overrun crackle: throttle lifted at speed ----
    if (S.lastThr && !thrIn && v > 18 && !air) S.crackT = 0.9;
    S.lastThr = thrIn;
    if (S.crackT > 0) {
      S.crackT -= dt;
      const n = Math.random() < dt * 16 ? 1 : 0;
      if (n) pop(t + Math.random() * dt, 0.25 + Math.random() * 0.45);
    }
    // ---- surface: spray / crunch / crackle under the car ----
    const sf = info.surface, sv = Math.min(1, v / 40);
    let sg = 0, sfq = 900, sq = 0.8;
    if (sf === 'water') { sg = 0.5; sfq = 3200; sq = 0.6; } else if (sf === 'snow') { sg = 0.35; sfq = 700; sq = 1.2; }
    else if (sf === 'ice') { sg = 0.18; sfq = 5200; sq = 1.5; } else if (sf === 'fire') { sg = 0.3; sfq = 1300; sq = 2; }
    set(gSurf.gain, air ? 0 : sg * sv, t, 0.1); set(bpSurf.frequency, sfq, t, 0.1); set(bpSurf.Q, sq, t, 0.1);
    // ---- presence ----
    set(out.gain, AUD_ENG_VOL * presence, t, presence ? 0.15 : (menu ? 0.25 : 0.8));
  }

  function stop() {
    if (S.stopped) return; S.stopped = true; clearInterval(wd);
    const t = ctx.currentTime;
    try { out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(0, t, 0.02); } catch (e) { /* ignore */ }
    for (const s of srcs) { try { s.stop(t + 0.12); } catch (e) { /* ignore */ } }
    setTimeout(() => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } } }, 200);
  }
  return { update, stop, _state: S, _out: out, _nodes: nodes };
}

audRegisterEngine(aud_engMake);
