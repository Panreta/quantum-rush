// ---- rl_core.js (v5: AI LAB core: shared RL definitions, registry, classic/bandit/qlearn/sarsa/cem, lab + trainer) ----
// Sign conventions (verified against trackQuery / updateCar): lateral + = right of the driving direction;
// heading error + = car points LEFT of the track direction (the side input.left steers towards);
// curvature + = the track turns left; sideways velocity + = drifting to the left.

const RL_DT = 1 / 15;                 // one decision every 1/15 s
const RL_PHYS = 1 / 30;               // training / benchmark physics step
const RL_OBS_N = 14;
const RL_WARM_STEPS = 40000;
const RL_SECTORS = 16;
const RL_EP_STEPS = 300;              // 20 s of sim per training episode
const RL_ACTIONS = [];
(function () {
  const thr = [
    { up: true, down: false, nitro: false },   // 0 gas
    { up: false, down: false, nitro: false },  // 1 coast
    { up: false, down: true, nitro: false },   // 2 brake
    { up: true, down: false, nitro: true }     // 3 gas + nitro
  ];
  for (let s = 0; s < 3; s++) for (let t = 0; t < 4; t++) {
    RL_ACTIONS.push({ up: thr[t].up, down: thr[t].down, left: s === 0, right: s === 2, nitro: thr[t].nitro });
  }
})();

const RL_ALGOS = {};
function rlRegisterAlgo(def) { if (def && def.id) RL_ALGOS[def.id] = def; return def; }

const rl_now = (typeof performance !== 'undefined') ? performance.now.bind(performance) : () => Date.now();
function rl_wrap(a) { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; }
function rl_clip(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function rl_wrapT(d) { return d > 0.5 ? d - 1 : d < -0.5 ? d + 1 : d; }
function rl_rng(seed) {
  let a = (seed >>> 0) || 1;
  return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function rl_r4(v) { return Math.round(v * 10000) / 10000; }

// ---------------- observation ----------------
// Fills `info` (optional) as a side effect: { t, sector, dist, lateral }. Returns a fresh Float32Array(14).
function rl_obs(car, info) {
  const L = TRACK.length, hw = TRACK.halfWidth;
  const q = trackQuery(car.x, car.z);
  const s0 = trackSample(q.t);
  const tang = Math.atan2(s0.dx, s0.dz);
  const o = new Float32Array(RL_OBS_N);
  const ca = Math.cos(car.angle), sa = Math.sin(car.angle);
  o[0] = rl_clip(q.lateral / hw, -2, 2);
  o[1] = rl_clip(rl_wrap(car.angle - tang) / (Math.PI / 2), -2, 2);
  o[2] = car.speed / 50;
  o[3] = (car.vx * ca - car.vz * sa) / 20;                        // left-positive sideways velocity
  const d15 = trackSample(q.t + 15 / L), d35 = trackSample(q.t + 35 / L), d70 = trackSample(q.t + 70 / L);
  o[4] = rl_clip(rl_wrap(Math.atan2(d15.dx, d15.dz) - tang), -1.5, 1.5);
  o[5] = rl_clip(rl_wrap(Math.atan2(d35.dx, d35.dz) - tang), -1.5, 1.5);
  o[6] = rl_clip(rl_wrap(Math.atan2(d70.dx, d70.dz) - tang), -1.5, 1.5);
  const s30 = trackSample(q.t + 30 / L);
  o[7] = rl_clip((s30.y - q.y) / 30 * 4, -1, 1);
  const sf = car.surface;
  o[8] = sf === 'ice' ? 1 : (sf === 'snow' || sf === 'water') ? 0.5 : 0;
  const s20 = trackSample(q.t + 20 / L);
  const surf = surfaceAt(s20.x - s20.dz * q.lateral, s20.z + s20.dx * q.lateral);
  o[9] = (surf === 'nitro') ? -1 : (surf === 'ice' || surf === 'water' || surf === 'fire' || surf === 'grass' || surf === 'snow') ? 1 : 0;
  o[10] = car.nitro / 3;
  o[11] = car.nitroT > 0 ? 1 : 0;
  o[12] = car.airborne ? 1 : 0;
  o[13] = rl_clip(Math.max(0, q.dist - hw) / 5, 0, 1);
  if (info) { info.t = q.t; info.sector = Math.min(RL_SECTORS - 1, Math.floor(q.t * RL_SECTORS)); info.dist = q.dist; info.lateral = q.lateral; info.car = car; }
  return o;
}
function rlObserve(car) { return rl_obs(car, null); }

// lateral 5 x heading 5 x speed 4 x curve@35 5 x grip 2 = 1000
function rlStateIndex(obs) {
  if (obs._s !== undefined) return obs._s;
  const lat = obs[0] < -0.55 ? 0 : obs[0] < -0.15 ? 1 : obs[0] <= 0.15 ? 2 : obs[0] <= 0.55 ? 3 : 4;
  const he = obs[1] * 1.5708;
  const hd = he < -0.25 ? 0 : he < -0.05 ? 1 : he <= 0.05 ? 2 : he <= 0.25 ? 3 : 4;
  const sp = obs[2] * 50;
  const spd = sp < 12 ? 0 : sp < 28 ? 1 : sp < 42 ? 2 : 3;
  const c = obs[5];
  const cv = c < -0.5 ? 0 : c < -0.12 ? 1 : c <= 0.12 ? 2 : c <= 0.5 ? 3 : 4;
  const gp = obs[8] > 0.25 ? 1 : 0;
  const idx = (((lat * 5 + hd) * 4 + spd) * 5 + cv) * 2 + gp;
  obs._s = idx;
  return idx;
}

// ---------------- the classic baseline (updateAIInput), also usable with a virtual clock ----------------
// updateAIInput reads performance.now() for its timers. In fast training/benchmark sims we feed it sim time instead.
function rl_classicInput(car, info) {
  const cars = info.cars || [car], obs = info.obstacles || [], pl = info.player || car;
  if (info.simTime === undefined) return updateAIInput(car, cars, obs, pl);
  let shimmed = false;
  try { performance.now = () => info.simTime * 1000; shimmed = true; } catch (e) { /* fall back to wall time */ }
  try { return updateAIInput(car, cars, obs, pl); }
  finally { if (shimmed) { try { delete performance.now; } catch (e) { /* ignore */ } } }
}

// ---------------- bandit: a parametric pure-pursuit controller with 5 driving styles ----------------
const RL_ARMS = [
  { name: 'Careful',     look0: 10, lookK: 0.50, speedF: 0.80, cornerK: 1.6, line: 0.0, nitroAt: 0.08 },
  { name: 'Steady',      look0: 12, lookK: 0.60, speedF: 0.95, cornerK: 1.1, line: 0.3, nitroAt: 0.14 },
  { name: 'Flat-out',    look0: 14, lookK: 0.65, speedF: 1.10, cornerK: 0.30, line: 0.0, nitroAt: 0.35 },
  { name: 'Racing line', look0: 13, lookK: 0.60, speedF: 1.05, cornerK: 0.60, line: 1.0, nitroAt: 0.2 },
  { name: 'Late braker', look0: 12, lookK: 0.55, speedF: 1.10, cornerK: 0.95, line: 0.6, nitroAt: 0.25 }
];
const rl_obsLat = new WeakMap();
function rl_styleInput(car, obs, info, arm) {
  const L = TRACK.length, hw = TRACK.halfWidth;
  const sp = Math.max(car.speed, 0);
  const c35 = obs[5], c70 = obs[6];
  const sev = Math.max(Math.abs(c35), 0.7 * Math.abs(obs[6]), 1.4 * Math.abs(obs[4]) * (arm.name === 'Late braker' ? 1 : 0.6));
  // target line: cut towards the inside of the coming corner (turns left = inside is the left = negative lateral)
  let lat = -arm.line * rl_clip(c35 * 1.6, -1, 1) * 5.5;
  // dodge obstacles (only present in races)
  const obsts = info.obstacles;
  if (obsts && obsts.length) {
    const fx = Math.sin(car.angle), fz = Math.cos(car.angle);
    let best = 20 + sp * 0.9;
    for (let i = 0; i < obsts.length; i++) {
      const o = obsts[i];
      if (o.off) continue; // v6.7: smashed
      const ox = o.x - car.x, oz = o.z - car.z;
      const ahead = ox * fx + oz * fz;
      if (ahead < 0 || ahead >= best) continue;
      let oc = rl_obsLat.get(o);   // [orchestrator v6.16] keyed to the obstacle's current place: obstacles can move
      if (!oc || oc.x !== o.x || oc.z !== o.z) { oc = { x: o.x, z: o.z, lat: trackQuery(o.x, o.z).lateral }; rl_obsLat.set(o, oc); }
      const ol = oc.lat;
      const d = ol - lat;
      if (Math.abs(d) < o.radius + 3.0) {
        let t = ol - (d >= 0 ? 1 : -1) * (o.radius + 3.4);
        if (Math.abs(t) > hw - 2.5) t = ol + (d >= 0 ? 1 : -1) * (o.radius + 3.4);
        lat = rl_clip(t, -(hw - 2.5), hw - 2.5); best = ahead;
      }
    }
  }
  const look = (arm.look0 + arm.lookK * sp) / L;
  const s = trackSample(info.t + look);
  const tx = s.x - s.dz * lat, tz = s.z + s.dx * lat;
  const bearing = rl_wrap(Math.atan2(tx - car.x, tz - car.z) - car.angle); // + = target on the left
  const inp = { up: false, down: false, left: false, right: false, nitro: false };
  if (bearing > 0.05) inp.left = true; else if (bearing < -0.05) inp.right = true;
  let target = arm.speedF * 50 - arm.cornerK * Math.max(0, sev - 0.1) * 65;
  target *= 1 - 0.3 * Math.min(Math.abs(bearing), 1);
  if (obs[8] > 0.75) target *= 0.7; else if (obs[8] > 0.25) target *= 0.9;
  if (car.nitroT > 0 && sev < 0.1) target = 80;
  target = Math.max(16, target);
  if (car.speed < target) inp.up = true;
  else if (car.speed > target + 7) inp.down = true;
  if (car.nitro > 0 && car.nitroT <= 0 && sev < arm.nitroAt && car.speed > 15 && !car.airborne) inp.nitro = true;
  return inp;
}

function rl_makeBandit() {
  const NA = RL_ARMS.length, NSEC = RL_SECTORS;
  let cnt = new Float32Array(NSEC * NA), mean = new Float32Array(NSEC * NA);
  let cur = null, total = 0;
  const C = 0.04;
  function finalize(fail) {
    if (!cur) return;
    if (cur.n >= 4 || (fail && cur.n >= 1)) {
      const x = cur.sum / Math.max(cur.n, fail ? 10 : 1), k = cur.sec * NA + cur.arm;
      cnt[k] += 1; total += 1;
      const a = Math.max(1 / cnt[k], 0.06);
      mean[k] += (x - mean[k]) * a;
    }
    cur = null;
  }
  function pickUCB(sec) {
    let N = 0;
    for (let a = 0; a < NA; a++) N += cnt[sec * NA + a];
    let best = -1, bv = -Infinity;
    for (let a = 0; a < NA; a++) {
      const k = sec * NA + a;
      const v = cnt[k] < 1 ? 1e9 + Math.random() : mean[k] + C * Math.sqrt(2 * Math.log(N + 1) / cnt[k]);
      if (v > bv) { bv = v; best = a; }
    }
    return best;
  }
  function pickGreedy(sec) {
    let best = 1, bv = -Infinity;
    for (let a = 0; a < NA; a++) {
      const k = sec * NA + a;
      const v = cnt[k] < 1 ? -1e3 + (a === 1 ? 1 : 0) : mean[k];
      if (v > bv) { bv = v; best = a; }
    }
    return best;
  }
  return {
    act(obs, info, explore) {
      let arm;
      if (explore) {
        if (!cur || cur.sec !== info.sector) { finalize(false); cur = { sec: info.sector, arm: pickUCB(info.sector), sum: 0, n: 0 }; }
        arm = cur.arm;
      } else arm = pickGreedy(info.sector);
      return rl_styleInput(info.car, obs, info, RL_ARMS[arm]);
    },
    learn(tr) { if (cur) { cur.sum += tr.r; cur.n++; if (tr.done) finalize(!!tr.fail); } },
    endEpisode() { cur = null; },
    save() {
      const m = [], c = [];
      for (let i = 0; i < cnt.length; i++) { m.push(rl_r4(mean[i])); c.push(Math.round(cnt[i])); }
      return { mean: m, cnt: c, total };
    },
    load(j) {
      if (!j || !j.mean || j.mean.length !== mean.length) return;
      for (let i = 0; i < mean.length; i++) { mean[i] = j.mean[i] || 0; cnt[i] = j.cnt[i] || 0; }
      total = j.total || 0; cur = null;
    },
    params() { return NSEC * NA * 2; },
    // for the UI / debugging: best arm per sector
    bestArms() { const r = []; for (let s = 0; s < NSEC; s++) r.push(pickGreedy(s)); return r; }
  };
}

// ---------------- tabular Q-learning / SARSA ----------------
const RL_FIRE_PEN = 0.4; // reward penalty per decision while touching fire (learning rivals only; the player's score is unaffected)
const RL_TAB = { alpha: 0.5, aMin: 0.03, aDecay: 0.05, gamma: 0.95, eps0: 0.3, epsMin: 0.02, epsTau: 25000 };
function rl_makeTabular(onPolicy) {
  const NS = 1000, NA = 12, TP = RL_TAB;
  const Q = new Float32Array(NS * NA);
  const vis = new Uint32Array(NS), nsa = new Uint32Array(NS * NA);
  let steps = 0, pend = null;
  const eps = () => Math.max(TP.epsMin, TP.eps0 * Math.exp(-steps / TP.epsTau));
  function greedy(s, rnd) {
    const b = s * NA;
    let best = 4, bv = Q[b + 4], nt = 1;
    for (let a = 0; a < NA; a++) {
      if (a === 4) continue;
      const v = Q[b + a];
      if (v > bv + 1e-7) { bv = v; best = a; nt = 1; }
      else if (rnd && v > bv - 1e-7) { nt++; if (Math.random() * nt < 1) best = a; }
    }
    return best;
  }
  function epsGreedy(s) { return Math.random() < eps() ? (Math.random() * NA) | 0 : greedy(s, true); }
  return {
    act(obs, info, explore) {
      const s = rlStateIndex(obs);
      if (!explore) return greedy(s, false);
      if (pend && pend.s === s) { const a = pend.a; pend = null; return a; }
      pend = null;
      return epsGreedy(s);
    },
    learn(tr) {
      const s = rlStateIndex(tr.obs), s2 = rlStateIndex(tr.obs2);
      steps++; vis[s]++;
      let target = tr.r;
      if (!tr.fail) {
        if (onPolicy) {
          if (tr.done) pend = null;
          else { const a2 = epsGreedy(s2); pend = { s: s2, a: a2 }; target += TP.gamma * Q[s2 * NA + a2]; }
        } else {
          const b = s2 * NA; let m = Q[b];
          for (let a = 1; a < NA; a++) if (Q[b + a] > m) m = Q[b + a];
          target += TP.gamma * m;
        }
      } else pend = null;
      const k = s * NA + tr.a;
      const al = Math.max(TP.aMin, TP.alpha / (1 + nsa[k]++ * TP.aDecay));
      Q[k] += al * (target - Q[k]);
    },
    endEpisode() { pend = null; },
    save() {
      const rows = [];
      for (let s = 0; s < NS; s++) {
        if (!vis[s]) continue;
        const r = [s, vis[s]];
        for (let a = 0; a < NA; a++) r.push(rl_r4(Q[s * NA + a]));
        rows.push(r);
      }
      return { steps, rows };
    },
    load(j) {
      if (!j || !j.rows) return;
      Q.fill(0); vis.fill(0);
      steps = j.steps || 0;
      for (const r of j.rows) { vis[r[0]] = r[1]; for (let a = 0; a < NA; a++) Q[r[0] * NA + a] = r[2 + a]; }
      pend = null;
    },
    params() { return NS * NA; }
  };
}

// ---------------- cross-entropy method on a linear policy ----------------
function rl_gauss() { let u = 0, v = 0; while (u === 0) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const RL_CEMP = { mix: 0.6, floor: 0.2, meanCand: 0 };
function rl_makeCEM() {
  const CP = RL_CEMP;
  const IN = RL_OBS_N + 1, OUT = 7, P = IN * OUT;     // 3 steer scores + 4 throttle scores
  const POP = 16, ELITE = 4;
  let mu = new Float64Array(P), sig = new Float64Array(P).fill(0.9);
  let pop = [], idx = 0, fits = [], gen = 0, cand = null, bestFit = -Infinity;
  function sample() { const w = new Float64Array(P); for (let i = 0; i < P; i++) w[i] = mu[i] + sig[i] * rl_gauss(); return w; }
  function startGen() { pop = []; fits = []; for (let i = 0; i < POP; i++) pop.push(sample()); if (CP.meanCand) pop[0] = Float64Array.from(mu); idx = 0; cand = pop[0]; }
  function policy(w, obs) {
    let bs = -Infinity, sa = 1, bt = -Infinity, ta = 0;
    for (let o = 0; o < OUT; o++) {
      let v = w[o * IN + RL_OBS_N];
      for (let i = 0; i < RL_OBS_N; i++) v += w[o * IN + i] * obs[i];
      if (o < 3) { if (v > bs) { bs = v; sa = o; } } else if (v > bt) { bt = v; ta = o - 3; }
    }
    return sa * 4 + ta;
  }
  startGen();
  return {
    act(obs, info, explore) { return policy(explore ? cand : mu, obs); },
    learn() {},
    episodeSeed() { return gen * 7919 + 13; },       // all candidates of a generation start from the same situation
    endEpisode(ret) {
      fits.push(ret); idx++;
      if (idx < POP) { cand = pop[idx]; return; }
      const order = fits.map((f, i) => i).sort((a, b) => fits[b] - fits[a]);
      if (fits[order[0]] > bestFit) bestFit = fits[order[0]];
      const nm = new Float64Array(P), ns = new Float64Array(P);
      for (let j = 0; j < ELITE; j++) for (let i = 0; i < P; i++) nm[i] += pop[order[j]][i] / ELITE;
      for (let j = 0; j < ELITE; j++) for (let i = 0; i < P; i++) { const d = pop[order[j]][i] - nm[i]; ns[i] += d * d / ELITE; }
      for (let i = 0; i < P; i++) { mu[i] = CP.mix * mu[i] + (1 - CP.mix) * nm[i]; sig[i] = Math.max(CP.floor, 0.5 * sig[i] + 0.5 * Math.sqrt(ns[i]) + 0.03); }
      gen++; startGen();
    },
    save() { return { gen, bestFit: rl_r4(bestFit > -1e9 ? bestFit : 0), mu: Array.from(mu, rl_r4), sig: Array.from(sig, rl_r4) }; },
    load(j) {
      if (!j || !j.mu || j.mu.length !== P) return;
      for (let i = 0; i < P; i++) { mu[i] = j.mu[i]; sig[i] = j.sig[i]; }
      gen = j.gen || 0; bestFit = j.bestFit || -Infinity; startGen();
    },
    params() { return P; }
  };
}

// ---------------- register the five core algorithms (order matters) ----------------
rlRegisterAlgo({
  id: 'classic', name: 'Classic', short: 'CLASS', family: 'baseline', color: '#9aa7b4',
  desc: 'The hand-written rival driver: follows the road with fixed rules, nothing is learned.',
  how: 'Classic steers towards a point a little ahead on the road, slows for corners it can see coming, dodges obstacles and uses nitro on straights. All of that is written by hand, so it never gets better or worse with practice.',
  create() {
    return { act(obs, info) { return rl_classicInput(info.car, info); }, learn() {}, save() { return {}; }, load() {}, params() { return 0; } };
  }
});
rlRegisterAlgo({
  id: 'bandit', name: 'Bandit', short: 'BANDIT', family: 'bandit', color: '#ffb02e',
  desc: 'Picks one of five driving styles for each stretch of the track and learns which style pays off where.',
  how: 'The track is cut into 16 sectors, and every sector is its own slot machine with five arms (Careful, Steady, Flat-out, Racing line, Late braker) that all use the same pure-pursuit driver with different settings. While training it tries the arm with the best average reward plus a bonus for arms it has tried least (UCB1); in a race it just plays the best arm of each sector. An arm is scored by the reward it earned per decision while it drove that sector.',
  create: rl_makeBandit
});
rlRegisterAlgo({
  id: 'qlearn', name: 'Q-learning', short: 'Q-LRN', family: 'tabular', color: '#4dd2ff',
  desc: 'Fills in a lookup table of "how good is each move in each situation" from trial and error.',
  how: 'The situation (lane position, heading, speed, upcoming bend, grip) is squeezed into one of 1000 boxes, and each box keeps a score for the 12 possible moves. After every move the score is nudged towards the reward plus the best score of the next box (off-policy), while the car mostly picks the best move but sometimes tries a random one.',
  create() { return rl_makeTabular(false); }
});
rlRegisterAlgo({
  id: 'sarsa', name: 'SARSA', short: 'SARSA', family: 'tabular', color: '#7dff6a',
  desc: 'Like Q-learning, but it learns the value of the moves it actually makes, mistakes included.',
  how: 'It uses the same 1000-box table as Q-learning, but each score is nudged towards the reward plus the score of the move it really took next, including its random exploratory moves. That makes it a bit more careful near danger, because it learns how risky its own wobbly driving is.',
  create() { return rl_makeTabular(true); }
});
rlRegisterAlgo({
  id: 'cem', name: 'Cross-entropy', short: 'CEM', family: 'evolution', color: '#ff6ad5',
  desc: 'Evolves a tiny steering formula by keeping the best-scoring variants of it.',
  how: 'The driver is a small linear formula that turns the 14 sensor readings into scores for steering and throttle. Each generation tries 16 random variants of the formula (one per training run, all from the same start), keeps the best 4 and moves the average and the spread of the next batch towards them. Races use the average formula.',
  create: rl_makeCEM
});

// ---------------- persistence helpers ----------------
const RL_KEY_LAB = 'quantumRushLab', RL_KEY_STATS = 'quantumRushRLStats', RL_KEY_BRAIN = 'quantumRushRL:';
const RL_DEFAULT_SLOTS = ['classic', 'bandit', 'qlearn', 'ppo', 'dqn'];
const rl_labs = [];
function rl_lsGet(key) { try { return localStorage.getItem(key); } catch (e) { return null; } }
function rl_lsSet(key, val, keepPrefix) {
  try { localStorage.setItem(key, val); return true; } catch (e) { /* quota or disabled */ }
  try {
    // drop the oldest data: brains of other scenes first
    const victims = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf(RL_KEY_BRAIN) === 0 && k !== key && !(keepPrefix && k.indexOf(keepPrefix) === 0)) victims.push(k);
    }
    for (const k of victims) {
      localStorage.removeItem(k);
      try { localStorage.setItem(key, val); return true; } catch (e) { /* keep dropping */ }
    }
  } catch (e) { /* ignore */ }
  return false;
}
function rl_lsDel(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } }

function rl_newRec() {
  return { episodes: 0, steps: 0, computeMs: 0, curve: [], every: 1000, next: 0, recent: [], fails: [], bestPace: 0, bench: null,
    race: { races: 0, wins: 0, placeSum: 0, bestLap: null } };
}
function rl_loadStats() {
  const out = {};
  const raw = rl_lsGet(RL_KEY_STATS);
  if (!raw) return out;
  try {
    const j = JSON.parse(raw);
    for (const th in (j.themes || {})) {
      out[th] = {};
      for (const id in j.themes[th]) {
        const s = j.themes[th][id], r = rl_newRec();
        r.episodes = s.episodes | 0; r.steps = s.steps | 0; r.computeMs = s.computeMs || 0;
        r.curve = (s.curve || []).map((p) => ({ steps: p[0], ms: p[1], pace: p[2] }));
        r.every = s.every || 1000; r.next = s.next || 0;
        r.recent = s.recent || []; r.fails = s.fails || []; r.bestPace = s.bestPace || 0;
        r.bench = s.bench || null;
        if (s.race) r.race = { races: s.race.races | 0, wins: s.race.wins | 0, placeSum: s.race.placeSum || 0, bestLap: s.race.bestLap == null ? null : s.race.bestLap };
        out[th][id] = r;
      }
    }
  } catch (e) { return {}; }
  return out;
}
function rl_saveStats(lab) {
  const themes = {};
  for (const th in lab.stats) {
    themes[th] = {};
    for (const id in lab.stats[th]) {
      const r = lab.stats[th][id];
      themes[th][id] = { episodes: r.episodes, steps: r.steps, computeMs: Math.round(r.computeMs), every: r.every, next: r.next,
        curve: r.curve.map((p) => [p.steps, Math.round(p.ms), Math.round(p.pace * 100) / 100]),
        recent: r.recent.map((v) => Math.round(v * 100) / 100), fails: r.fails, bestPace: Math.round(r.bestPace * 100) / 100, bench: r.bench, race: r.race };
    }
  }
  let ok = rl_lsSet(RL_KEY_STATS, JSON.stringify({ v: 1, themes }), null);
  if (!ok) { // quota: drop the curves of the other scenes, then of everything but the newest points
    for (const th in themes) if (th !== lab.theme) for (const id in themes[th]) themes[th][id].curve = themes[th][id].curve.filter((p, i) => i % 3 === 0);
    ok = rl_lsSet(RL_KEY_STATS, JSON.stringify({ v: 1, themes }), null);
  }
  return ok;
}
function rl_rec(lab, id, theme) {
  const th = theme || lab.theme || 'alien';
  const T = lab.stats[th] || (lab.stats[th] = {});
  return T[id] || (T[id] = rl_newRec());
}

function rl_agent(lab, id) {
  let a = lab.agents[id];
  if (a) return a;
  const def = RL_ALGOS[id];
  if (!def) return null;
  a = lab.agents[id] = def.create();
  const raw = rl_lsGet(RL_KEY_BRAIN + (lab.theme || 'alien') + ':' + id);
  if (raw && a.load) { try { a.load(JSON.parse(raw)); } catch (e) { /* corrupt brain: start fresh */ } }
  return a;
}
function rl_saveBrain(lab, id) {
  const a = lab.agents[id];
  if (!a || !a.save || id === 'classic') return;
  try {
    const s = JSON.stringify(a.save());
    rl_lsSet(RL_KEY_BRAIN + (lab.theme || 'alien') + ':' + id, s, RL_KEY_BRAIN + (lab.theme || 'alien') + ':');
  } catch (e) { /* ignore */ }
}
function rl_saveAll(lab) {
  for (const id in lab.agents) if (lab.dirty[id]) { rl_saveBrain(lab, id); lab.dirty[id] = false; }
  rl_saveStats(lab);
}

// ---------------- training environment ----------------
function rl_newEnv(lab, id) {
  const car = createCar(new THREE.Group(), { color: 0x888888, name: 'RL', isPlayer: false });
  car.aiSkill = 0.97; car.aiLane = 0;
  return { id, car, rng: rl_rng((Math.random() * 4e9) | 0), obs: null, info: {}, step: 0, simTime: 0, lastT: 0, prog: 0,
    offT: 0, stuckT: 0, wrongT: 0, ret: 0, startT: 0, active: false };
}
function rl_envReset(env, agent) {
  const seed = agent && agent.episodeSeed ? agent.episodeSeed() : null;
  const rnd = seed !== null ? rl_rng(seed) : Math.random;
  const L = TRACK.length, hw = TRACK.halfWidth, car = env.car;
  const t = rnd();
  const s = trackSample(t);
  const lat = (rnd() * 2 - 1) * (hw - 3);
  const ang = Math.atan2(s.dx, s.dz) + (rnd() * 2 - 1) * 0.25;
  placeCar(car, s.x - s.dz * lat, s.z + s.dx * lat, ang);
  const v = rnd() * 35;
  car.speed = v; car.vx = Math.sin(ang) * v; car.vz = Math.cos(ang) * v;
  car.nitro = Math.floor(rnd() * 4);
  car.aiLane = 0; car.stun = 0; car._wallT = 0;
  env.info = { obstacles: [], cars: [car], player: car, simTime: 0 };
  env.obs = rl_obs(car, env.info);
  env.lastT = env.info.t; env.prog = 0; env.step = 0; env.simTime = 0;
  env.offT = 0; env.stuckT = 0; env.wrongT = 0; env.ret = 0; env.active = true;
}
// one decision; returns { r, done, fail, timeout, obs2, info2 }
function rl_envStep(env, action) {
  const car = env.car, L = TRACK.length, hw = TRACK.halfWidth;
  const input = typeof action === 'number' ? RL_ACTIONS[action] : action;
  let wall = false, fire = false;
  for (let k = 0; k < 2; k++) {
    updateCar(car, input, RL_PHYS, null);
    if (car._wallT > 0.19) wall = true;
    if (car.surface === 'fire' && !car.airborne) fire = true; // [orchestrator] user: RL drivers are penalised for fire
  }
  env.simTime += RL_DT; env.step++;
  const info2 = { obstacles: env.info.obstacles, cars: env.info.cars, player: car, simTime: env.simTime };
  const obs2 = rl_obs(car, info2);
  const dp = rl_wrapT(info2.t - env.lastT) * L;
  env.lastT = info2.t; env.prog += dp;
  let r = 0.1 * dp;
  const off = info2.dist > hw;
  if (off) r -= 0.05;
  if (wall) r -= 0.3;
  if (fire) r -= RL_FIRE_PEN;
  if (info2.dist > hw + 2) env.offT += RL_DT; else env.offT = 0;
  if (env.step * RL_DT > 2 && car.speed < 2) env.stuckT += RL_DT; else env.stuckT = 0;
  if (Math.abs(obs2[1]) * 1.5708 > 1.745) env.wrongT += RL_DT; else env.wrongT = 0;
  const fail = env.offT > 1.0 || env.stuckT > 3.0 || env.wrongT > 1.5;
  if (fail) r -= 5;
  const timeout = !fail && env.step >= RL_EP_STEPS;
  env.ret += r;
  env.obs = obs2; env.info = info2;
  return { r, done: fail || timeout, fail, timeout, obs2, info2 };
}

function rl_recordEpisode(lab, id, env, fail, nSteps) {
  const rec = rl_rec(lab, id);
  const pace = env.prog / Math.max(0.5, env.step * RL_DT);
  rec.episodes++; rec.steps += nSteps;
  rec.recent.push(pace); if (rec.recent.length > 20) rec.recent.shift();
  rec.fails.push(fail ? 1 : 0); if (rec.fails.length > 50) rec.fails.shift();
  const avg = rec.recent.reduce((a, b) => a + b, 0) / rec.recent.length;
  if (rec.recent.length >= 5 && avg > rec.bestPace) rec.bestPace = avg;
  if (rec.curve.length === 0 || rec.steps >= rec.next) {
    rec.curve.push({ steps: rec.steps, ms: rec.computeMs, pace: avg });
    rec.next = rec.steps + rec.every;
    if (rec.curve.length > 300) { rec.curve = rec.curve.filter((p, i) => i % 2 === 0 || i === rec.curve.length - 1); rec.every *= 2; }
  }
}

// run one algorithm's env until `until` (ms timestamp)
function rl_runSlice(lab, id, until) {
  const agent = rl_agent(lab, id);
  if (!agent) return;
  let env = lab.envs[id] || (lab.envs[id] = rl_newEnv(lab, id));
  const rec = rl_rec(lab, id);
  const t0 = rl_now();
  let nStepsEp = env.epSteps || 0;
  do {
    if (!env.active) { rl_envReset(env, agent); nStepsEp = 0; }
    const obs = env.obs, info = env.info;
    info.t = info.t;
    const a = agent.act(obs, info, true);
    const res = rl_envStep(env, a);
    nStepsEp++;
    if (agent.learn) agent.learn({ obs, a, r: res.r, obs2: res.obs2, done: res.done, fail: res.fail, timeout: res.timeout, info });
    if (res.done) {
      env.active = false;
      if (agent.endEpisode) agent.endEpisode(env.ret);
      rl_recordEpisode(lab, id, env, res.fail, nStepsEp);
      nStepsEp = 0;
    }
  } while (rl_now() < until);
  env.epSteps = nStepsEp;
  const dt = rl_now() - t0;
  rec.computeMs += dt;
  lab.dirty[id] = true;
  return dt;
}

// ---------------- benchmark (one greedy lap from the start grid, with the race rules) ----------------
const RL_OFF_GRACE = 3.0, RL_OFF_MARGIN = 2, RL_PENALTY = 1.5, RL_BENCH_CAP = 240;
function rl_benchBegin(lab, id) {
  const L = TRACK.length;
  const car = lab.benchCar || (lab.benchCar = createCar(new THREE.Group(), { color: 0x888888, name: 'RLB', isPlayer: false }));
  car.aiSkill = 0.97; car.aiLane = 0;
  const s = trackSample(-8 / L), lat = -4.5;
  placeCar(car, s.x - s.dz * lat, s.z + s.dx * lat, Math.atan2(s.dx, s.dz));
  car.stun = 0; car._wallT = 0;
  const q = trackQuery(car.x, car.z);
  const obstacles = (lab.benchObstacles && lab.world && lab.world.obstacles) || [];
  const info = { obstacles, cars: [car], player: car, simTime: 0 };
  car._rl = null;
  return { raceLike: obstacles.length > 0, id, agent: rl_agent(lab, id), car, info, simT: 0, step: 0, prog: -8 / L, lastT: q.t, lastGoodT: q.t, offT: 0, stuckT: 0,
    penalty: 0, resets: 0, walls: 0, wallPrev: false, input: null };
}
function rl_benchRespawn(b) {
  const car = b.car, L = TRACK.length;
  const keep = car.nitro;
  const s = trackSample(b.lastGoodT - 6 / L);
  placeCar(car, s.x, s.z, Math.atan2(s.dx, s.dz));
  car.nitro = keep;
  const nt = trackQuery(car.x, car.z).t;
  b.prog += rl_wrapT(nt - b.lastT); b.lastT = nt;
  b.offT = 0; b.stuckT = 0; b.penalty = RL_PENALTY; b.resets++;
}
// advance the benchmark by n physics steps; returns true when finished
function rl_benchSteps(lab, b, n) {
  const L = TRACK.length, hw = TRACK.halfWidth, car = b.car;
  for (let i = 0; i < n; i++) {
    if (b.penalty > 0) { b.penalty -= RL_PHYS; b.simT += RL_PHYS; continue; }
    b.info.simTime = b.simT;
    if (b.raceLike) { car.rlAlgo = b.id; b.input = rlDrive(lab, car, RL_PHYS, { cars: b.info.cars, player: car, obstacles: b.info.obstacles }); }
    else if (b.id === 'classic') { rl_obs(car, b.info); b.input = rl_classicInput(car, b.info); }
    else if (b.step % 2 === 0 || !b.input) {
      const obs = rl_obs(car, b.info);
      const a = b.agent.act(obs, b.info, false);
      b.input = typeof a === 'number' ? RL_ACTIONS[a] : a;
    }
    b.step++;
    updateCar(car, b.input, RL_PHYS, b.info.obstacles.length ? b.info.obstacles : null);
    b.simT += RL_PHYS;
    const q = trackQuery(car.x, car.z);
    if (q.dist <= hw && !car.airborne) b.lastGoodT = q.t;
    b.offT = q.dist > hw + RL_OFF_MARGIN ? b.offT + RL_PHYS : 0;
    b.stuckT = car.speed < 2 ? b.stuckT + RL_PHYS : 0;
    const wallNow = car._wallT > 0.19;
    if (wallNow && !b.wallPrev) b.walls++;
    b.wallPrev = car._wallT > 0;
    b.prog += rl_wrapT(q.t - b.lastT); b.lastT = q.t;
    if (b.prog >= 1) return { lapTime: b.simT, done: true };
    if (b.simT >= RL_BENCH_CAP) return { lapTime: null, done: false, over: true };
    if ((b.offT >= RL_OFF_GRACE && !car.airborne) || b.stuckT >= 5) { rl_benchRespawn(b); }
  }
  return null;
}

// ---------------- lab ----------------
function createRL() {
  const lab = { theme: null, world: null, slots: null, agents: {}, stats: rl_loadStats(), envs: {}, train: null, bench: null,
    dirty: {}, errors: {}, lastSave: rl_now(), benchCar: null };
  rl_labs.push(lab);
  if (typeof window !== 'undefined' && !rl_labs.hooked) {
    rl_labs.hooked = true;
    const flush = () => { for (const l of rl_labs) { try { rl_saveAll(l); } catch (e) { /* ignore */ } } };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
  }
  let slots = null;
  try { const j = JSON.parse(rl_lsGet(RL_KEY_LAB) || 'null'); if (j && Array.isArray(j.slots)) slots = j.slots.slice(0, 5); } catch (e) { /* ignore */ }
  lab.slots = slots && slots.length === 5 ? slots : RL_DEFAULT_SLOTS.slice();
  return lab;
}

function rlSetWorld(lab, world) {
  const th = (world && world.theme) || (typeof TRACK !== 'undefined' && TRACK.theme) || 'alien';
  if (lab.theme === th) { lab.world = world; return; }
  if (lab.theme) { rlTrainStop(lab); lab.bench = null; rl_saveAll(lab); }
  lab.world = world; lab.theme = th; lab.agents = {}; lab.envs = {}; lab.dirty = {}; lab.errors = {};
  for (const id in RL_ALGOS) rl_agent(lab, id);
}

// [orchestrator v6.8] forget everything the rivals learned on one map (its track was reshaped): brains, stats, lap records
function rlForgetTheme(lab, th) {
  const pre = RL_KEY_BRAIN + th + ':', ks = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(pre) === 0) ks.push(k); } } catch (e) { /* storage unavailable */ }
  for (const k of ks) rl_lsDel(k);
  if (lab.stats) delete lab.stats[th];
  if (lab.theme === th) { lab.agents = {}; lab.envs = {}; lab.dirty = {}; lab.bench = null; for (const id in RL_ALGOS) rl_agent(lab, id); }
  rl_saveStats(lab);
}

function rlGetSlots(lab) { return lab.slots.map((id) => (RL_ALGOS[id] ? id : 'classic')); }
function rlSetSlots(lab, ids) {
  lab.slots = ids.slice(0, 5);
  try {
    let j = {};
    try { j = JSON.parse(rl_lsGet(RL_KEY_LAB) || '{}') || {}; } catch (e) { j = {}; }
    j.slots = lab.slots;
    rl_lsSet(RL_KEY_LAB, JSON.stringify(j), null);
  } catch (e) { /* ignore */ }
}

function rlTrainStart(lab, ids, secondsEach) {
  if (!lab.theme) return;
  lab.bench = null;
  const list = [];
  for (const id of ids) if (RL_ALGOS[id] && list.indexOf(id) < 0) list.push(id);
  if (!list.length) { lab.train = null; return; }
  for (const id of list) { rl_agent(lab, id); lab.errors[id] = null; }
  const sess = {};
  for (const id of list) sess[id] = 0;
  lab.train = { ids: list, ms: (secondsEach === Infinity || secondsEach == null) ? Infinity : secondsEach * 1000, sess, current: list[0] };
  lab.lastSave = rl_now();
}
function rlTrainStop(lab) {
  if (lab.train) { lab.train = null; try { rl_saveAll(lab); } catch (e) { /* ignore */ } }
  for (const id in lab.envs) lab.envs[id].active = false;
}

function rlBenchStart(lab, ids) {
  if (!lab.theme) return;
  if (lab.train) rlTrainStop(lab);
  const list = [];
  for (const id of ids) if (RL_ALGOS[id] && list.indexOf(id) < 0) list.push(id);
  for (const id of list) rl_rec(lab, id).bench = null;
  lab.bench = { queue: list.slice(), total: list.length, cur: null, curId: null };
}

function rlIsBusy(lab) { return !!(lab.train || lab.bench); }

function rlResetBrain(lab, id) {
  const def = RL_ALGOS[id];
  if (!def) return;
  if (lab.train && lab.train.ids.indexOf(id) >= 0) lab.train.ids = lab.train.ids.filter((x) => x !== id);
  if (lab.train && !lab.train.ids.length) lab.train = null;
  lab.agents[id] = def.create();
  if (lab.envs[id]) lab.envs[id].active = false;
  rl_lsDel(RL_KEY_BRAIN + lab.theme + ':' + id);
  const old = rl_rec(lab, id), fresh = rl_newRec();
  fresh.race = old.race;
  lab.stats[lab.theme][id] = fresh;
  lab.dirty[id] = false;
  rl_saveStats(lab);
}

function rlNeedsWarmup(lab, ids) {
  const out = [];
  for (const id of ids) {
    const def = RL_ALGOS[id];
    if (!def || def.family === 'baseline') continue;
    if (rl_rec(lab, id).steps < RL_WARM_STEPS && out.indexOf(id) < 0) out.push(id);
  }
  return out;
}

function rlTrainTick(lab, budgetMs) {
  const t0 = rl_now(), end = t0 + budgetMs;
  if (lab.bench) {
    const B = lab.bench;
    while (rl_now() < end) {
      if (!B.cur) {
        if (!B.queue.length) { lab.bench = null; try { rl_saveStats(lab); } catch (e) { /* ignore */ } return { active: false, progress: 1, current: null }; }
        B.curId = B.queue.shift();
        B.cur = rl_benchBegin(lab, B.curId);
        if (!B.cur.agent) { B.cur = null; continue; }
      }
      let res = null;
      try { res = rl_benchSteps(lab, B.cur, 30); } catch (e) { lab.errors[B.curId] = String(e && e.message || e); res = { lapTime: null, done: false, over: true }; }
      if (res) {
        rl_rec(lab, B.curId).bench = { lapTime: res.done ? Math.round(res.lapTime * 100) / 100 : null, resets: B.cur.resets, walls: B.cur.walls, done: !!res.done };
        B.cur = null;
      }
    }
    const frac = B.cur ? Math.min(1, Math.max(0, B.cur.prog)) : 0;
    return { active: true, progress: Math.min(1, (B.total - B.queue.length - (B.cur ? 1 : 0) + frac) / B.total), current: B.curId };
  }
  const T = lab.train;
  if (!T) return { active: false, progress: 0, current: null };
  while (rl_now() < end) {
    // equal compute time: always feed the algorithm with the least time so far (that still has budget)
    let pick = null;
    for (const id of T.ids) {
      if (lab.errors[id]) continue;
      if (T.sess[id] >= T.ms) continue;
      if (pick === null || T.sess[id] < T.sess[pick]) pick = id;
    }
    if (pick === null) { rlTrainStop(lab); return { active: false, progress: 1, current: null }; }
    T.current = pick;
    const sliceEnd = Math.min(end, rl_now() + 6);
    try {
      const dt = rl_runSlice(lab, pick, sliceEnd);
      T.sess[pick] += dt;
    } catch (e) {
      lab.errors[pick] = String(e && e.stack || e);
      if (typeof console !== 'undefined') console.warn('rl: algorithm ' + pick + ' failed: ' + lab.errors[pick]);
    }
  }
  if (rl_now() - lab.lastSave > 10000) { lab.lastSave = rl_now(); try { rl_saveAll(lab); } catch (e) { /* ignore */ } }
  let prog = 0;
  if (T.ms !== Infinity) {
    prog = 1;
    for (const id of T.ids) prog = Math.min(prog, lab.errors[id] ? 1 : Math.min(1, T.sess[id] / T.ms));
  }
  return { active: true, progress: prog, current: T.current };
}


// Obstacle reflex for the learned drivers (they have no obstacle sensor): swerve away from a blocker right ahead.
// Only used in races (rlDrive); training and the benchmark are pure. OFF by default (it did not help in tests); set lab.reflex = true to enable.
function rl_reflex(car, info, input) {
  const obsts = info.obstacles;
  if (!obsts || !obsts.length || car.airborne) return input;
  const fx = Math.sin(car.angle), fz = Math.cos(car.angle), sp = Math.max(car.speed, 0);
  const reach = 12 + sp * 0.7;
  let best = reach, side = 0, hit = false;
  for (let i = 0; i < obsts.length; i++) {
    const o = obsts[i];
    if (o.off) continue; // v6.7: smashed
    const ox = o.x - car.x, oz = o.z - car.z;
    const ahead = ox * fx + oz * fz;
    if (ahead < 0 || ahead >= best) continue;
    const sd = -ox * fz + oz * fx;                   // + = obstacle is to the right of the car
    if (Math.abs(sd) < o.radius + 2.4) { best = ahead; side = sd; hit = true; }
  }
  if (!hit) return input;
  const hw = TRACK.halfWidth;
  let goLeft = side > 0 || (Math.abs(side) < 0.4 && info.lateral > 0);   // away from the obstacle
  if (goLeft && info.lateral < -(hw - 3) && side <= 0) goLeft = false;
  return { up: input.up, down: input.down, left: goLeft, right: !goLeft, nitro: input.nitro };
}

// race driving: per-car decision clock, greedy / mean policy, input held between decisions
function rlDrive(lab, car, dt, ctx) {
  const id = car.rlAlgo && RL_ALGOS[car.rlAlgo] ? car.rlAlgo : 'classic';
  ctx = ctx || {};
  if (id === 'classic') return updateAIInput(car, ctx.cars || [car], ctx.obstacles || [], ctx.player || car);
  const agent = rl_agent(lab, id);
  if (!agent) return updateAIInput(car, ctx.cars || [car], ctx.obstacles || [], ctx.player || car);
  let st = car._rl;
  if (!st || st.id !== id) st = car._rl = { id, clock: Math.random() * RL_DT, input: null };
  st.clock += Math.min(dt, 0.1);
  if (st.clock >= RL_DT || !st.input) {
    st.clock = st.input ? st.clock - RL_DT : 0;
    if (st.clock > RL_DT) st.clock = 0;
    const info = { obstacles: ctx.obstacles || [], cars: ctx.cars || [car], player: ctx.player || car };
    const obs = rl_obs(car, info);
    let a;
    try { a = agent.act(obs, info, false); } catch (e) { a = 4; }
    st.input = typeof a === 'number' ? RL_ACTIONS[a] || RL_ACTIONS[4] : a;
    if (lab.reflex === true && id !== 'bandit') st.input = rl_reflex(car, info, st.input);
  }
  // stall guard: a car that has sat still for over 1.2 s gets the throttle (steering stays the policy's)
  st.stillT = Math.abs(car.speed) < 1.5 ? (st.stillT || 0) + dt : 0;
  if (st.stillT > 1.2 && !car.stun) return { up: true, down: false, left: st.input.left, right: st.input.right, nitro: false };
  return st.input;
}

function rlRecordRace(lab, rows) {
  if (!lab.theme) return;
  for (const row of rows) {
    if (!row || !RL_ALGOS[row.algo]) continue;
    const r = rl_rec(lab, row.algo).race;
    r.races++;
    if (row.place === 1) r.wins++;
    r.placeSum += row.place || 0;
    if (row.bestLap != null && row.bestLap > 0 && (r.bestLap == null || row.bestLap < r.bestLap)) r.bestLap = row.bestLap;
  }
  try { rl_saveStats(lab); } catch (e) { /* ignore */ }
}

function rlGetStats(lab) {
  const algos = {};
  for (const id in RL_ALGOS) {
    const rec = rl_rec(lab, id), a = lab.agents[id];
    const recent = rec.recent.length ? rec.recent.reduce((x, y) => x + y, 0) / rec.recent.length : 0;
    const fr = rec.fails.length ? rec.fails.reduce((x, y) => x + y, 0) / rec.fails.length : 0;
    algos[id] = {
      def: RL_ALGOS[id], episodes: rec.episodes, steps: rec.steps, computeMs: rec.computeMs, curve: rec.curve,
      recentPace: recent, bestPace: rec.bestPace, failRate: fr, bench: rec.bench,
      race: { races: rec.race.races, wins: rec.race.wins, avgPlace: rec.race.races ? rec.race.placeSum / rec.race.races : 0, bestLap: rec.race.bestLap },
      params: a && a.params ? a.params() : 0, error: lab.errors[id] || null
    };
  }
  return { theme: lab.theme, algos };
}
