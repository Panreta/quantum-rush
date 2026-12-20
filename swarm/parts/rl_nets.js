// ===================== RL NETS (v5): tiny MLP + REINFORCE / PPO / Double-DQN =====================
// Dependency-free. Private names: rln_ / RLN_. Registers 'reinforce', 'ppo', 'dqn' via rlRegisterAlgo.

const RLN_VSCALE = 10;        // critic predicts (return / 10) so its numbers stay near 1
const RLN_TERM_R = -2.5;      // a step reward below this means a failure termination (-5 penalty); other dones are time limits

function rln_now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
function rln_dims() {
  return {
    n: (typeof RL_OBS_N !== 'undefined' && RL_OBS_N) ? RL_OBS_N : 14,
    k: (typeof RL_ACTIONS !== 'undefined' && RL_ACTIONS && RL_ACTIONS.length) ? RL_ACTIONS.length : 12,
  };
}
function rln_randn() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * v);
}
function rln_r4(x) { return Math.round(x * 10000) / 10000; }

// ---------- MLP: sizes e.g. [14,64,64,12]; hidden tanh|relu, linear output ----------
function rln_MLP(sizes, act, outGain) {
  const L = sizes.length - 1;
  const net = { sizes: sizes.slice(), act: act || 'tanh', L, W: [], b: [], gW: [], gb: [], mW: [], vW: [], mb: [], vb: [], t: 0 };
  for (let l = 0; l < L; l++) {
    const ni = sizes[l], no = sizes[l + 1];
    const W = new Float32Array(ni * no), b = new Float32Array(no);
    const gain = (l === L - 1) ? (outGain == null ? 1 : outGain) : (net.act === 'relu' ? Math.SQRT2 : 1);
    const sd = gain / Math.sqrt(ni);
    for (let i = 0; i < W.length; i++) W[i] = rln_randn() * sd;
    net.W.push(W); net.b.push(b);
    net.gW.push(new Float32Array(W.length)); net.gb.push(new Float32Array(no));
    net.mW.push(new Float32Array(W.length)); net.vW.push(new Float32Array(W.length));
    net.mb.push(new Float32Array(no)); net.vb.push(new Float32Array(no));
  }
  // forward cache (one reusable cache per net; forward+backward are done sample by sample)
  net.a = sizes.map(n => new Float32Array(n));
  net.d = sizes.map(n => new Float32Array(n));
  return net;
}
function rln_forward(net, x) {
  const a = net.a, L = net.L, relu = net.act === 'relu';
  a[0].set(x);
  for (let l = 0; l < L; l++) {
    const ni = net.sizes[l], no = net.sizes[l + 1], W = net.W[l], b = net.b[l], ain = a[l], aout = a[l + 1];
    for (let o = 0; o < no; o++) {
      let s = b[o]; const base = o * ni;
      for (let i = 0; i < ni; i++) s += W[base + i] * ain[i];
      if (l < L - 1) s = relu ? (s > 0 ? s : 0) : Math.tanh(s);
      aout[o] = s;
    }
  }
  return a[L];
}
// accumulates gradients (sum over samples) given dL/d(output); uses the activations of the last forward
function rln_backward(net, dout) {
  const L = net.L, a = net.a, d = net.d, relu = net.act === 'relu';
  d[L].set(dout);
  for (let l = L - 1; l >= 0; l--) {
    const ni = net.sizes[l], no = net.sizes[l + 1], W = net.W[l], gW = net.gW[l], gb = net.gb[l], ain = a[l], dl = d[l + 1], dprev = d[l];
    if (l > 0) dprev.fill(0);
    for (let o = 0; o < no; o++) {
      const g = dl[o]; if (g === 0) continue;
      gb[o] += g; const base = o * ni;
      for (let i = 0; i < ni; i++) {
        gW[base + i] += g * ain[i];
        if (l > 0) dprev[i] += g * W[base + i];
      }
    }
    if (l > 0) {
      for (let i = 0; i < ni; i++) dprev[i] *= relu ? (ain[i] > 0 ? 1 : 0) : (1 - ain[i] * ain[i]);
    }
  }
}
function rln_zeroGrad(net) { for (let l = 0; l < net.L; l++) { net.gW[l].fill(0); net.gb[l].fill(0); } }
// one Adam step on the accumulated gradients (multiplied by `scale`, e.g. 1/batch), global-norm clipping
function rln_adam(net, lr, scale, clip) {
  let sq = 0;
  for (let l = 0; l < net.L; l++) {
    const gW = net.gW[l], gb = net.gb[l];
    for (let i = 0; i < gW.length; i++) sq += gW[i] * gW[i];
    for (let i = 0; i < gb.length; i++) sq += gb[i] * gb[i];
  }
  const norm = Math.sqrt(sq) * scale;
  const k = scale * ((clip && norm > clip) ? clip / norm : 1);
  net.t++;
  const b1 = 0.9, b2 = 0.999, c1 = 1 - Math.pow(b1, net.t), c2 = 1 - Math.pow(b2, net.t);
  const step = (P, G, M, V) => {
    for (let i = 0; i < P.length; i++) {
      const g = G[i] * k;
      M[i] = b1 * M[i] + (1 - b1) * g; V[i] = b2 * V[i] + (1 - b2) * g * g;
      P[i] -= lr * (M[i] / c1) / (Math.sqrt(V[i] / c2) + 1e-8);
    }
  };
  for (let l = 0; l < net.L; l++) {
    step(net.W[l], net.gW[l], net.mW[l], net.vW[l]);
    step(net.b[l], net.gb[l], net.mb[l], net.vb[l]);
  }
  rln_zeroGrad(net);
  return norm;
}
function rln_nParams(net) { let n = 0; for (let l = 0; l < net.L; l++) n += net.W[l].length + net.b[l].length; return n; }
function rln_copyInto(dst, src) { for (let l = 0; l < dst.L; l++) { dst.W[l].set(src.W[l]); dst.b[l].set(src.b[l]); } }
function rln_dump(net) {
  const r = (A) => Array.from(A, rln_r4);
  return { sizes: net.sizes, act: net.act, W: net.W.map(r), b: net.b.map(r) };
}
function rln_restore(net, j) {
  if (!j || !j.sizes || j.sizes.join() !== net.sizes.join()) return false;
  for (let l = 0; l < net.L; l++) {
    if (!j.W[l] || j.W[l].length !== net.W[l].length || j.b[l].length !== net.b[l].length) return false;
  }
  for (let l = 0; l < net.L; l++) { net.W[l].set(j.W[l]); net.b[l].set(j.b[l]); }
  return true;
}

// ---------- helpers ----------
function rln_softmax(z, p, K) {
  let m = -1e30; for (let j = 0; j < K; j++) if (z[j] > m) m = z[j];
  let s = 0; for (let j = 0; j < K; j++) { p[j] = Math.exp(z[j] - m); s += p[j]; }
  for (let j = 0; j < K; j++) p[j] /= s;
}
function rln_argmax(z, K) { let b = 0; for (let j = 1; j < K; j++) if (z[j] > z[b]) b = j; return b; }
function rln_sample(p, K) { let u = Math.random(), s = 0; for (let j = 0; j < K; j++) { s += p[j]; if (u < s) return j; } return K - 1; }
function rln_shuffle(n) { const a = new Int32Array(n); for (let i = 0; i < n; i++) a[i] = i; for (let i = n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
function rln_isTerm(tr) { return !!tr.done && tr.r < RLN_TERM_R; }

// Policy-gradient minibatch (shared by REINFORCE and PPO). Gradient of the loss wrt logits for one sample.
// kind 'pg': -A*logp ; kind 'ppo': clipped surrogate. Plus entropy bonus. Returns [ratio-info] via out.
function rln_policyGrad(logits, K, a, adv, oldLogp, clipEps, entCoef, ws, dz) {
  const p = ws.p; rln_softmax(logits, p, K);
  let H = 0; for (let j = 0; j < K; j++) H -= p[j] * Math.log(p[j] + 1e-12);
  const lp = Math.log(p[a] + 1e-12);
  let coef = -adv;                               // dL/dlogp
  ws.ratio = 1;
  if (clipEps > 0) {
    const ratio = Math.exp(lp - oldLogp); ws.ratio = ratio;
    const active = (adv >= 0) ? (ratio < 1 + clipEps) : (ratio > 1 - clipEps);
    coef = active ? -adv * ratio : 0;
  }
  for (let j = 0; j < K; j++) {
    dz[j] = coef * ((j === a ? 1 : 0) - p[j]) + entCoef * p[j] * (Math.log(p[j] + 1e-12) + H);
  }
  ws.ent = H; ws.lp = lp;
}

// ---------- shared agent skeleton for actor-critic style (REINFORCE / PPO) ----------
function rln_makeAC(cfg) {
  const { n: D, k: K } = rln_dims();
  const H = cfg.hidden;
  const actor = rln_MLP([D, H, H, K], 'tanh', 0.01);
  const critic = rln_MLP([D, H, H, 1], 'tanh', 1);
  const CAP = cfg.rollout + 8;
  const B = {
    obs: new Float32Array(CAP * D), a: new Int32Array(CAP), logp: new Float32Array(CAP), v: new Float32Array(CAP),
    r: new Float32Array(CAP), term: new Uint8Array(CAP), cut: new Uint8Array(CAP), nv: new Float32Array(CAP),
    adv: new Float32Array(CAP), ret: new Float32Array(CAP), n: 0,
  };
  const ws = { p: new Float32Array(K), ratio: 1, ent: 0, lp: 0 };
  const dz = new Float32Array(K), dv = new Float32Array(1);
  const probs = new Float32Array(K);
  const ag = {
    id: cfg.id, steps: 0, updates: 0, pend: null, job: null, epRet: 0, lastKL: 0, lastEnt: 0,
    act(obs, info, explore) {
      const z = rln_forward(actor, obs);
      if (!explore) return rln_argmax(z, K);
      rln_softmax(z, probs, K);
      const a = rln_sample(probs, K);
      const v = rln_forward(critic, obs)[0] * RLN_VSCALE;
      this.pend = { a, logp: Math.log(probs[a] + 1e-12), v };
      return a;
    },
    value(obs) { return rln_forward(critic, obs)[0] * RLN_VSCALE; },
    learn(tr) {
      const t0 = rln_now();
      this.steps++;
      let pend = this.pend; this.pend = null;
      if (!pend) { // act() was not called with explore=true: reconstruct
        const z = rln_forward(actor, tr.obs); rln_softmax(z, probs, K);
        pend = { a: tr.a, logp: Math.log(probs[tr.a] + 1e-12), v: this.value(tr.obs) };
      }
      this.epRet += tr.r;
      if (this.job) { this.runJob(t0); if (tr.done) this.epLenReset = true; return; }  // steps during an update are skipped
      const i = B.n++;
      B.obs.set(tr.obs, i * D); B.a[i] = pend.a; B.logp[i] = pend.logp; B.v[i] = pend.v; B.r[i] = tr.r;
      const term = rln_isTerm(tr);
      B.term[i] = term ? 1 : 0;
      B.cut[i] = tr.done ? 1 : 0;
      B.nv[i] = (term || !tr.done) ? 0 : this.value(tr.obs2);   // truncated episode: bootstrap
      const full = B.n >= cfg.rollout;
      const epEnd = !!tr.done;
      if (!epEnd && full && cfg.episodic !== true) {           // rollout boundary inside an episode
        B.cut[i] = 2; B.nv[i] = this.value(tr.obs2);
      }
      if (cfg.episodic === true) {
        if (epEnd && B.n >= cfg.rollout) this.startUpdate();
        else if (B.n >= CAP - 2) { B.cut[i] = 2; B.nv[i] = this.value(tr.obs2); this.startUpdate(); }
      } else if (full) this.startUpdate();
    },
    endEpisode(ret) { this.epRet = 0; },
    startUpdate() {
      const n = B.n, gamma = cfg.gamma, lam = cfg.lambda;
      // advantages (GAE for ppo; lambda=1 -> Monte-Carlo return minus baseline for reinforce)
      let gae = 0;
      for (let i = n - 1; i >= 0; i--) {
        let nextV, nextGae;
        if (B.cut[i]) { nextV = B.nv[i]; nextGae = 0; }
        else { nextV = B.v[i + 1]; nextGae = gae; }
        const delta = B.r[i] + gamma * nextV - B.v[i];
        gae = delta + gamma * lam * nextGae;
        B.adv[i] = gae; B.ret[i] = gae + B.v[i];
      }
      let m = 0, s = 0;
      for (let i = 0; i < n; i++) m += B.adv[i]; m /= n;
      for (let i = 0; i < n; i++) s += (B.adv[i] - m) * (B.adv[i] - m);
      s = Math.sqrt(s / n) + 1e-6;
      for (let i = 0; i < n; i++) B.adv[i] = (B.adv[i] - m) / s;
      this.job = { n, epoch: 0, pos: 0, perm: rln_shuffle(n), klSum: 0, klN: 0 };
    },
    runJob(t0) {
      const J = this.job, D_ = D;
      while (this.job) {
        const lo = J.pos, hi = Math.min(J.n, lo + cfg.mb);
        const mbn = hi - lo;
        let kl = 0;
        for (let q = lo; q < hi; q++) {
          const i = J.perm[q];
          const x = B.obs.subarray(i * D_, i * D_ + D_);
          const z = rln_forward(actor, x);
          rln_policyGrad(z, K, B.a[i], B.adv[i], B.logp[i], cfg.clip, cfg.ent, ws, dz);
          kl += B.logp[i] - ws.lp; this.lastEnt = ws.ent;
          rln_backward(actor, dz);
          const v = rln_forward(critic, x)[0];
          let e = v - B.ret[i] / RLN_VSCALE; if (e > 1) e = 1; else if (e < -1) e = -1;
          dv[0] = e; rln_backward(critic, dv);
        }
        rln_adam(actor, cfg.lr, 1 / mbn, cfg.gclip);
        rln_adam(critic, cfg.vlr, 1 / mbn, cfg.gclip);
        J.klSum += kl / mbn; J.klN++;
        J.pos = hi;
        let stop = false;
        if (J.pos >= J.n) {
          J.epoch++; J.pos = 0; J.perm = rln_shuffle(J.n);
          this.lastKL = J.klSum / Math.max(1, J.klN);
          if (J.epoch >= cfg.epochs || (cfg.klStop && this.lastKL > cfg.klStop)) stop = true;
        }
        if (stop) { this.job = null; B.n = 0; this.updates++; }
        if (rln_now() - t0 > cfg.budgetMs) break;
      }
    },
    save() { return { v: 1, algo: cfg.id, steps: this.steps, updates: this.updates, actor: rln_dump(actor), critic: rln_dump(critic) }; },
    load(j) {
      if (!j || j.algo !== cfg.id) return false;
      if (!rln_restore(actor, j.actor) || !rln_restore(critic, j.critic)) return false;
      this.steps = j.steps | 0; this.updates = j.updates | 0; B.n = 0; this.job = null; this.pend = null;
      return true;
    },
    params() { return rln_nParams(actor) + rln_nParams(critic); },
    _actor: actor, _critic: critic,
  };
  return ag;
}

// ---------- DQN ----------
function rln_makeDQN(cfg) {
  const { n: D, k: K } = rln_dims();
  const H = cfg.hidden;
  const q = rln_MLP([D, H, H, K], 'relu', 0.1), tq = rln_MLP([D, H, H, K], 'relu', 0.1);
  rln_copyInto(tq, q);
  const CAP = cfg.buffer;
  const R = { o: new Float32Array(CAP * D), o2: new Float32Array(CAP * D), a: new Int32Array(CAP), r: new Float32Array(CAP), t: new Uint8Array(CAP), n: 0, head: 0 };
  const dq = new Float32Array(K);
  const bo2 = new Float32Array(D);
  const ag = {
    id: 'dqn', steps: 0, trains: 0, lastLoss: 0,
    eps() { return Math.max(cfg.epsEnd, 1 - (1 - cfg.epsEnd) * this.steps / cfg.epsSteps); },
    act(obs, info, explore) {
      if (explore && Math.random() < this.eps()) {
        // biased random action: mostly keep gas on (thr index 0 / 3) so exploration reaches far down the track
        const steer = (Math.random() * 3) | 0, u = Math.random();
        const thr = u < 0.55 ? 0 : u < 0.75 ? 3 : u < 0.9 ? 1 : 2;
        return steer * 4 + thr;
      }
      return rln_argmax(rln_forward(q, obs), K);
    },
    learn(tr) {
      this.steps++;
      const i = R.head; R.head = (R.head + 1) % CAP; if (R.n < CAP) R.n++;
      R.o.set(tr.obs, i * D); R.o2.set(tr.obs2, i * D); R.a[i] = tr.a; R.r[i] = tr.r * cfg.rscale; R.t[i] = rln_isTerm(tr) ? 1 : 0;
      if (R.n >= cfg.warm && this.steps % cfg.every === 0) {
        for (let g = 0; g < cfg.grads; g++) this.trainBatch();
      }
    },
    trainBatch() {
      const B = cfg.batch; let loss = 0;
      for (let s = 0; s < B; s++) {
        const i = (Math.random() * R.n) | 0;
        const o2 = R.o2.subarray(i * D, i * D + D);
        let y = R.r[i];
        if (!R.t[i]) {
          const a2 = rln_argmax(rln_forward(q, o2), K);          // double DQN: online net picks,
          y += cfg.gamma * rln_forward(tq, o2)[a2];              // target net evaluates
        }
        const z = rln_forward(q, R.o.subarray(i * D, i * D + D));
        dq.fill(0);
        let e = z[R.a[i]] - y, ae = Math.abs(e);
        loss += ae <= 1 ? 0.5 * e * e : ae - 0.5;
        dq[R.a[i]] = ae <= 1 ? e : (e > 0 ? 1 : -1);             // Huber
        rln_backward(q, dq);
      }
      rln_adam(q, cfg.lr, 1 / B, cfg.gclip);
      this.lastLoss = loss / B;
      this.trains++;
      if (this.trains % cfg.sync === 0) rln_copyInto(tq, q);
    },
    endEpisode(ret) {},
    save() { return { v: 1, algo: 'dqn', steps: this.steps, trains: this.trains, q: rln_dump(q) }; },
    load(j) {
      if (!j || j.algo !== 'dqn' || !rln_restore(q, j.q)) return false;
      rln_copyInto(tq, q); this.steps = j.steps | 0; this.trains = j.trains | 0;
      // a reloaded brain starts with a gentler exploration rate and an empty replay buffer
      this.steps = Math.max(this.steps, cfg.epsSteps * 0.5);
      R.n = 0; R.head = 0; return true;
    },
    params() { return rln_nParams(q); },
    _q: q,
  };
  return ag;
}

// ---------- hyper-parameters ----------
const RLN_CFG = {
  reinforce: { id: 'reinforce', hidden: 48, rollout: 768, episodic: true, gamma: 0.99, lambda: 1.0, clip: 0, ent: 0.01, lr: 1.5e-3, vlr: 2e-3, gclip: 1.0, epochs: 1, mb: 128, klStop: 0, budgetMs: 12 },
  ppo: { id: 'ppo', hidden: 64, rollout: 1024, episodic: false, gamma: 0.99, lambda: 0.95, clip: 0.2, ent: 0.01, lr: 5e-4, vlr: 1e-3, gclip: 0.5, epochs: 4, mb: 128, klStop: 0.03, budgetMs: 12 },
  dqn: { hidden: 48, buffer: 30000, warm: 1000, every: 2, grads: 1, batch: 64, gamma: 0.99, lr: 5e-4, gclip: 5, sync: 400, rscale: 0.3, epsEnd: 0.05, epsSteps: 20000 },
};

rlRegisterAlgo({
  id: 'reinforce', name: 'REINFORCE', short: 'REINF', family: 'policy gradient', color: '#ff9f43',
  desc: 'A small neural network learns to drive by replaying whole laps and making the moves that led to good results more likely.',
  how: 'The car drives with a neural network that outputs how likely each of the 12 moves is. After a batch of runs it looks at how much total reward followed each move, compared with what a second network expected, and nudges the probabilities up for better-than-expected moves and down for worse ones. It is simple, but noisy, so it needs a lot of driving to improve.',
  create() { return rln_makeAC(RLN_CFG.reinforce); },
});
rlRegisterAlgo({
  id: 'ppo', name: 'PPO', short: 'PPO', family: 'policy gradient', color: '#2ecc71',
  desc: 'A neural-network driver that improves in small, safe steps, the same method behind many modern game-playing AIs.',
  how: 'Two small neural networks work together: an actor picks the move and a critic guesses how well things are going. After every 1,024 steps PPO re-checks each move against the critic, then updates the actor a few times, but clips the change so one lucky run cannot wreck what it already knows.',
  create() { return rln_makeAC(RLN_CFG.ppo); },
});
rlRegisterAlgo({
  id: 'dqn', name: 'Double DQN', short: 'DQN', family: 'value network', color: '#3498db',
  desc: 'A neural network that scores each of the 12 moves by how much reward it expects, trained from a memory of past driving.',
  how: 'Every step is stored in a replay memory. Regularly, the network trains on a random handful of old memories, learning to predict reward now plus the best future reward, using a slow-moving copy of itself as a stable target. Early on it tries random moves a lot (epsilon-greedy) and gradually trusts its own scores; it is the most compute-hungry of the three.',
  create() { return rln_makeDQN(RLN_CFG.dqn); },
});
