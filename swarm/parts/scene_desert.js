// scene_desert.js (v6.7): crashables for the built-in Arabian Desert map (the map keeps its track, theme and music).
// Cacti, amphora stacks, spice-market stalls and sandstone statues stand on one side of the road; smash them with nitro for
// +50 (they burst into pulp and spines, terracotta, spice clouds or sandstone and dust). Without nitro they still break but the
// car keeps only ~60% of its speed. Private names use the scDes_ prefix; the public effect is worldExtendScene('desert').

function scDes_rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0; let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function scDes_hash(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
function scDes_ss(a, b, v) { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); }
const scDes_Q = new THREE.Quaternion(), scDes_E = new THREE.Euler(), scDes_V = new THREE.Vector3(), scDes_S = new THREE.Vector3();
function scDes_M(x, y, z, rx, ry, rz, sx, sy, sz) {
  scDes_E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); scDes_Q.setFromEuler(scDes_E);
  scDes_V.set(x, y, z); scDes_S.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz);
  return new THREE.Matrix4().compose(scDes_V, scDes_Q, scDes_S);
}
// merge {g, m, c} parts into one non-indexed geometry with vertex colours
function scDes_merge(parts) {
  let n = 0;
  const gs = parts.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g; n += g.attributes.position.count; return g; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3);
  const nm = new THREE.Matrix3(), v = new THREE.Vector3(), c = new THREE.Color();
  let o = 0;
  parts.forEach((p, k) => {
    const g = gs[k], m = p.m || new THREE.Matrix4(); nm.getNormalMatrix(m); c.set(p.c == null ? 0xffffff : p.c);
    const pa = g.attributes.position, na = g.attributes.normal;
    for (let i = 0; i < pa.count; i++, o += 3) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); P[o] = v.x; P[o + 1] = v.y; P[o + 2] = v.z;
      v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N[o] = v.x; N[o + 1] = v.y; N[o + 2] = v.z;
      C[o] = c.r; C[o + 1] = c.g; C[o + 2] = c.b;
    }
    if (g !== p.g) g.dispose();
    p.g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return out;
}

// ---------- crashables (v6.7): things to smash with nitro ----------
// Generic engine: opts = { seed, gravity, cue, color, types: [{ name, R, H, n, body, glow, burst(fxs, x, y, z, gy) }], avoid(t) }
// body / glow = merged vertex-coloured geometries (base at y = 0). Each crashable sits on ONE side of the road, alone (>= 55 m
// apart), never near a crest landing, a zone or an obstacle. A car that touches it always breaks it (never blocked): with
// nitro +50 for the player, otherwise the car keeps ~60% of its speed. Broken ones re-form >= 12 s later, > 120 m from the player.
function scDes_crashEngine(root, api, opts) {
  const { trackSample, trackQuery, TRACK } = api, HW = TRACK.halfWidth, LEN = TRACK.length, rnd = scDes_rng(opts.seed || 7);
  const G = opts.gravity || 9.8, types = opts.types, col = [];
  for (const ty of types) if (ty.S && ty.S !== 1) { ty.body.scale(ty.S, ty.S, ty.S); ty.glow.scale(ty.S, ty.S, ty.S); ty.R *= ty.S; ty.H *= ty.S; ty.S = 1; }
  // ---- where they may stand ----
  const crests = ((api.layout && api.layout.crests) || []).map((c) => ({ t: c[0], hl: c[1], land: ((opts.land || [50, 12])[0] + (opts.land || [50, 12])[1] * c[2]) / LEN })); // landing zone after a crest (m)
  const why = { crest: 0, zone: 0, obst: 0, blind: 0, avoid: 0, ends: 0 };
  const obstQ = api.obstacles.map((o) => { const q = trackQuery(o.x, o.z); return { t: q.t, lat: q.lateral }; });
  const dT = (a, b) => Math.abs(((a - b + 1.5) % 1) - 0.5) * LEN; // metres between two t
  const blindAt = (t) => { // is the spot hidden behind a crest from 35 / 55 / 80 m back?
    const ty = trackSample(t).y + 1.6;
    for (const d of [35, 55, 80]) {
      const t0 = t - d / LEN, ey = trackSample(t0).y + 2.4;
      for (let k = 1; k < d / 3; k++) { const u = k * 3 / d, ry = trackSample(t0 + u * d / LEN).y; if (ry > ey + (ty - ey) * u) return true; }
    }
    return false;
  };
  const NS = Math.round(LEN / 2), valid = [];
  for (let i = 0; i < NS; i++) {
    const t = i / NS;
    let ok = t > 0.07 && t < 0.955; if (!ok) why.ends++;
    if (ok) { // not in or right after a tight bend (R < 60 m)
      const a = trackSample(t - 15 / LEN), b = trackSample(t + 15 / LEN), d = Math.acos(Math.max(-1, Math.min(1, a.dx * b.dx + a.dz * b.dz)));
      if (30 / Math.max(d, 1e-6) < 60) { ok = false; why.bend = (why.bend || 0) + 1; }
    }
    for (const c of crests) if (t > c.t - c.hl - 0.006 && t < c.t + c.land) { ok = false; why.crest++; } // take-off, flight, landing
    for (const z of api.zones) {
      if (z.type === 'nitro' ? (t > z.t0 - 12 / LEN && t < z.t1 + 8 / LEN) : (t > z.t0 - 14 / LEN && t < z.t1 + 8 / LEN)) { ok = false; why.zone++; }
    }
    for (const o of obstQ) if (dT(o.t, t) < (opts.obstGap || 14)) { ok = false; why.obst++; } // (near an obstacle: same side only, see below)
    if (ok && opts.avoid && opts.avoid(t)) { ok = false; why.avoid++; }
    if (ok && blindAt(t)) { ok = false; why.blind++; }
    if (ok) valid.push(t);
  }
  // ---- choose the spots: spread round the lap, >= 55 m apart, sides alternate ----
  const kinds = []; types.forEach((ty, k) => { for (let i = 0; i < ty.n; i++) kinds.push(k); });
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const items = [], perType = types.map(() => 0);
  let side = 1;
  kinds.forEach((k, n) => {
    const want = 0.06 + 0.9 * (n + 0.5) / kinds.length;
    let best = null, bd = 1e9;
    for (const t of valid) { const d = dT(t, want); if (d < bd && items.every((o) => dT(o.t, t) >= (opts.spacing || 50))) { bd = d; best = t; } }
    if (best == null) { // fallback: the free spot farthest from all the others
      let far = 0;
      for (const t of valid) { let m = 1e9; for (const o of items) m = Math.min(m, dT(o.t, t)); if (m >= (opts.spacing || 50) && m > far) { far = m; best = t; } }
    }
    if (best == null) return;
    const ty = types[k], s = trackSample(best);
    const ob = obstQ.find((o) => dT(o.t, best) < 45); // an obstacle nearby: stand on ITS side, so the other side stays free
    const sd = ob ? (ob.lat < 0 ? -1 : 1) : side; side = -side;
    const lat = sd * (2.6 + ty.R + rnd() * Math.max(0.2, HW - 7 - ty.R));
    const x = s.x - s.dz * lat, z = s.z + s.dx * lat, y = s.y;
    const it = { k, idx: perType[k]++, t: best, lat, x, y, z, yaw: Math.atan2(s.dx, s.dz) + (rnd() - 0.5) * 1.2, alive: true, grow: 1, respawn: 0, dirty: true };
    it.col = { kind: 'circle', x, z, r: ty.R * 0.8, top: y + ty.H, smash: (car, impact) => smash(it, car, impact) };
    col.push(it.col); items.push(it);
  });
  // ---- meshes: one lit + one glowing InstancedMesh per type ----
  const litMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15, flatShading: true });
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const ims = types.map((ty, k) => {
    const n = Math.max(1, perType[k]);
    const a = new THREE.InstancedMesh(ty.body, litMat, n), b = new THREE.InstancedMesh(ty.glow, glowMat, n);
    a.castShadow = true; a.receiveShadow = true; a.frustumCulled = false; b.frustumCulled = false;
    for (let i = 0; i < n; i++) { a.setMatrixAt(i, scDes_M(0, -999, 0, 0, 0, 0, 0, 0, 0)); b.setMatrixAt(i, scDes_M(0, -999, 0, 0, 0, 0, 0, 0, 0)); }
    root.add(a, b); return [a, b];
  });
  const place = (it) => {
    const g = it.alive ? it.grow : 0, e = g < 1 ? g * g * (3 - 2 * g) : 1;
    const m = scDes_M(it.x, it.y, it.z, 0, it.yaw, 0, e, e, e);
    ims[it.k][0].setMatrixAt(it.idx, m); ims[it.k][1].setMatrixAt(it.idx, m);
    ims[it.k][0].instanceMatrix.needsUpdate = true; ims[it.k][1].instanceMatrix.needsUpdate = true;
    it.dirty = false;
  };
  // ---- debris pools ----
  const M4 = new THREE.Matrix4(), cc = new THREE.Color();
  const pool = (geo, mat, n) => {
    const im = new THREE.InstancedMesh(geo, mat, n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false;
    for (let i = 0; i < n; i++) { im.setMatrixAt(i, M4.makeScale(0, 0, 0)); im.setColorAt(i, cc.set(0xffffff)); }
    root.add(im); const P = []; for (let i = 0; i < n; i++) P.push({ life: 0 }); return { im, P, next: 0, n };
  };
  const chunkG = (() => { const g = new THREE.IcosahedronGeometry(0.4, 0), p = g.attributes.position, r = scDes_rng(11); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.6 + r() * 0.8), p.getY(i) * (0.6 + r() * 0.8), p.getZ(i) * (0.6 + r() * 0.8)); g.computeVertexNormals(); return g; })();
  const shardG = new THREE.OctahedronGeometry(0.3, 0); shardG.scale(0.5, 1.6, 0.5);
  const puffG = new THREE.IcosahedronGeometry(1, 1);
  const CH = pool(chunkG, new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.1, flatShading: true }), 150);
  const SH = pool(shardG, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95 }), 120);
  const PF = pool(puffG, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false }), 40);
  const SPN = 360, spPos = new Float32Array(SPN * 3), spCol = new Float32Array(SPN * 3), spBase = new Float32Array(SPN * 3), sparks = [];
  for (let i = 0; i < SPN; i++) { sparks.push({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, gy: 0 }); spPos[i * 3 + 1] = -9999; }
  const spG = new THREE.BufferGeometry(); spG.setAttribute('position', new THREE.BufferAttribute(spPos, 3)); spG.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
  const spPts = new THREE.Points(spG, new THREE.PointsMaterial({ map: api.glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), size: 0.7, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  spPts.frustumCulled = false; root.add(spPts);
  let spNext = 0;
  const throwP = (q, x, y, z, gy, spd, up) => { const a = rnd() * 6.283, v = spd * (0.35 + rnd() * 0.8); q.x = x; q.y = y; q.z = z; q.gy = gy; q.vx = Math.cos(a) * v; q.vz = Math.sin(a) * v; q.vy = up * (0.4 + rnd()); };
  const fxs = { // spawn helpers handed to each type's burst()
    chunk(x, y, z, gy, color, sx, sy, sz, spd, up) {
      const i = CH.next, q = CH.P[i]; CH.next = (i + 1) % CH.n; throwP(q, x, y, z, gy, spd, up);
      q.life = q.max = 2.4 + rnd() * 1.4; q.sx = sx; q.sy = sy; q.sz = sz; q.rx = rnd() * 6; q.ry = rnd() * 6; q.wx = (rnd() - 0.5) * 12; q.wz = (rnd() - 0.5) * 12;
      CH.im.setColorAt(i, cc.set(color)); CH.im.instanceColor.needsUpdate = true;
    },
    shard(x, y, z, gy, color, s, spd, up) {
      const i = SH.next, q = SH.P[i]; SH.next = (i + 1) % SH.n; throwP(q, x, y, z, gy, spd, up);
      q.life = q.max = 1.6 + rnd() * 1.2; q.sx = q.sy = q.sz = s; q.rx = rnd() * 6; q.ry = rnd() * 6; q.wx = (rnd() - 0.5) * 18; q.wz = (rnd() - 0.5) * 18;
      SH.im.setColorAt(i, cc.set(color)); SH.im.instanceColor.needsUpdate = true;
    },
    puff(x, y, z, n, color, size) {
      for (let k = 0; k < n; k++) {
        const i = PF.next, q = PF.P[i]; PF.next = (i + 1) % PF.n;
        q.x = x + (rnd() - 0.5) * 3; q.y = y + rnd() * 1.5; q.z = z + (rnd() - 0.5) * 3; q.vx = (rnd() - 0.5) * 3; q.vz = (rnd() - 0.5) * 3; q.vy = 0.6 + rnd() * 1.4;
        q.life = q.max = 1.4 + rnd() * 0.9; q.s = (size || 1.6) * (0.7 + rnd() * 0.6); q.puff = true;
        PF.im.setColorAt(i, cc.set(color)); PF.im.instanceColor.needsUpdate = true;
      }
    },
    sparks(x, y, z, gy, n, colors, spd, up) {
      for (let k = 0; k < n; k++) {
        const i = spNext, q = sparks[i]; spNext = (i + 1) % SPN;
        const a = rnd() * 6.283, v = spd * rnd(); q.life = q.max = 0.7 + rnd() * 0.9; q.vx = Math.cos(a) * v; q.vz = Math.sin(a) * v; q.vy = up * (0.3 + rnd()); q.gy = gy;
        spPos[i * 3] = x; spPos[i * 3 + 1] = y; spPos[i * 3 + 2] = z; cc.set(colors[k % colors.length]);
        spBase[i * 3] = cc.r; spBase[i * 3 + 1] = cc.g; spBase[i * 3 + 2] = cc.b;
      }
    },
    rnd
  };
  // ---- smash hook (inside updateCar): record only; slow a car without nitro to ~60% ----
  let raceCars = null; const queue = [];
  function smash(it, car, impact) {
    if (!it.alive) return true;
    if (!raceCars || raceCars.indexOf(car) < 0 || car.ghostT > 0 || car.penaltyT > 0) return true; // training / ghost cars pass through
    it.alive = false; it.col.top = -999; it.respawn = 12 + rnd() * 6; it.dirty = true;
    const nitro = car.nitroT > 0;
    if (!nitro) { car.vx *= 0.6; car.vz *= 0.6; car.speed *= 0.6; }
    queue.push({ it, car, nitro, impact });
    return true;
  }
  let toastT = 0;
  const stats = { smashed: 0, bumped: 0, items, valid: valid.length, of: NS, why };
  return {
    colliders: col, stats, items,
    step(dt, cars, fx) {
      raceCars = cars; toastT -= dt;
      const P = fx.player;
      while (queue.length) {
        const e = queue.shift(), it = e.it, ty = types[it.k];
        ty.burst(fxs, it.x, it.y, it.z, it.y, e.nitro ? 1 : 0.6);
        const near = e.car.isPlayer || (P && Math.hypot(P.x - it.x, P.z - it.z) < 60);
        if (e.nitro) { stats.smashed++; if (near) fx.cue(opts.cue + 'Smash' + it.k); if (e.car.isPlayer) fx.score(e.car, 50, 'SMASHED ' + ty.name, opts.color); }
        else {
          stats.bumped++; if (near) fx.cue(opts.cue + 'Bump' + it.k);
          if (e.car.isPlayer && toastT <= 0) { toastT = 3; fx.toast(e.car, 'HIT ' + ty.name + ': use nitro to smash it for +50', opts.color); }
        }
      }
    },
    update(dt, time, focus) {
      dt = Math.min(dt, 0.05);
      for (const it of items) {
        if (!it.alive) {
          it.respawn -= dt;
          if (it.respawn <= 0) {
            const far = !focus || Math.hypot(focus.x - it.x, focus.z - it.z) > 120;
            const clear = !raceCars || raceCars.every((c) => Math.hypot(c.x - it.x, c.z - it.z) > 30);
            if (far && clear) { it.alive = true; it.grow = 0; it.col.top = it.y + types[it.k].H; it.dirty = true; }
          }
        } else if (it.grow < 1) { it.grow = Math.min(1, it.grow + dt * 1.5); it.dirty = true; }
        if (it.dirty) place(it);
      }
      // debris physics 
      for (const D of [CH, SH, PF]) {
        let any = false;
        for (let i = 0; i < D.n; i++) {
          const q = D.P[i]; if (q.life <= 0) continue; any = true;
          q.life -= dt;
          if (q.life <= 0) { D.im.setMatrixAt(i, M4.makeScale(0, 0, 0)); continue; }
          if (q.puff) {
            q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vy *= 0.97;
            const u = 1 - q.life / q.max, s = q.s * (0.5 + 1.6 * u) * Math.min(1, q.life * 2);
            D.im.setMatrixAt(i, scDes_M(q.x, q.y, q.z, 0, 0, 0, s, s * 0.8, s));
            continue;
          }
          q.vy -= G * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
          if (q.y < q.gy + 0.15) { q.y = q.gy + 0.15; q.vy = Math.abs(q.vy) * 0.3; q.vx *= 0.6; q.vz *= 0.6; q.wx *= 0.6; q.wz *= 0.6; }
          q.rx += q.wx * dt; q.ry += q.wz * dt;
          const k = Math.min(1, q.life * 2);
          D.im.setMatrixAt(i, scDes_M(q.x, q.y, q.z, q.rx, q.ry, 0, q.sx * k, q.sy * k, q.sz * k));
        }
        if (any) D.im.instanceMatrix.needsUpdate = true;
      }
      let anyS = false;
      for (let i = 0; i < SPN; i++) {
        const q = sparks[i]; if (q.life <= 0) continue; anyS = true;
        q.life -= dt; const o = i * 3;
        if (q.life <= 0) { spPos[o + 1] = -9999; continue; }
        q.vy -= G * 0.6 * dt; spPos[o] += q.vx * dt; spPos[o + 1] += q.vy * dt; spPos[o + 2] += q.vz * dt;
        if (spPos[o + 1] < q.gy + 0.05) { spPos[o + 1] = q.gy + 0.05; q.vy *= -0.25; q.vx *= 0.5; q.vz *= 0.5; }
        const k = q.life / q.max; spCol[o] = spBase[o] * k; spCol[o + 1] = spBase[o + 1] * k; spCol[o + 2] = spBase[o + 2] * k;
      }
      if (anyS) { spG.attributes.position.needsUpdate = true; spG.attributes.color.needsUpdate = true; }
    },
    reset() {
      queue.length = 0; raceCars = null;
      for (const it of items) { it.alive = true; it.grow = 1; it.respawn = 0; it.col.top = it.y + types[it.k].H; place(it); }
      for (const D of [CH, SH, PF]) { for (let i = 0; i < D.n; i++) { D.P[i].life = 0; D.im.setMatrixAt(i, M4.makeScale(0, 0, 0)); } D.im.instanceMatrix.needsUpdate = true; }
      for (let i = 0; i < SPN; i++) { sparks[i].life = 0; spPos[i * 3 + 1] = -9999; } spG.attributes.position.needsUpdate = true;
    },
    // test hook: break item i as if a car hit it (burst only)
    _burst(i, nitro) { const it = items[i]; if (!it) return; types[it.k].burst(fxs, it.x, it.y, it.z, it.y, nitro ? 1 : 0.6); }
  };
}


// ---------- desert crashable types ----------
function scDes_crashTypes() {
  const M = scDes_M;
  // 0: saguaro-style cactus with flowers on top
  const GR = 0x3f7a3a, GR2 = 0x356b31;
  const c0b = [{ g: new THREE.CylinderGeometry(0.36, 0.44, 3.6, 9), m: M(0, 1.8, 0), c: GR }, { g: new THREE.SphereGeometry(0.36, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), m: M(0, 3.6, 0), c: GR },
    { g: new THREE.CylinderGeometry(0.22, 0.22, 0.8, 8), m: M(0.55, 1.6, 0, 0, 0, Math.PI / 2), c: GR2 }, { g: new THREE.CylinderGeometry(0.22, 0.24, 1.3, 8), m: M(0.92, 2.2, 0), c: GR2 },
    { g: new THREE.SphereGeometry(0.22, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), m: M(0.92, 2.85, 0), c: GR2 },
    { g: new THREE.CylinderGeometry(0.2, 0.2, 0.7, 8), m: M(-0.5, 2.2, 0, 0, 0, Math.PI / 2), c: GR2 }, { g: new THREE.CylinderGeometry(0.2, 0.22, 1.0, 8), m: M(-0.82, 2.65, 0), c: GR2 },
    { g: new THREE.SphereGeometry(0.2, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), m: M(-0.82, 3.15, 0), c: GR2 },
    { g: new THREE.CylinderGeometry(0.8, 1.0, 0.25, 10), m: M(0, 0.1, 0), c: 0xc9a46a }];
  const c0g = [];
  for (let k = 0; k < 5; k++) { const a = k * 1.26; c0g.push({ g: new THREE.SphereGeometry(0.12, 6, 4), m: M(Math.cos(a) * 0.2, 3.92, Math.sin(a) * 0.2), c: k % 2 ? 0xff7ab0 : 0xfff0c0 }); }
  for (let k = 0; k < 8; k++) { const a = k * 0.785; c0g.push({ g: new THREE.BoxGeometry(0.05, 3.3, 0.05), m: M(Math.cos(a) * 0.4, 1.8, Math.sin(a) * 0.4), c: 0x8fcf60 }); } // pale ribs
  // 1: amphora stack (three jars in a wooden cradle)
  const amph = () => { const P = []; for (let k = 0; k <= 12; k++) { const u = k / 12; P.push(new THREE.Vector2(0.08 + 0.5 * Math.sin(Math.min(1, u * 1.15) * Math.PI) * (u < 0.85 ? 1 : 0.4) + (u > 0.85 ? 0.1 : 0), u * 1.6)); } return new THREE.LatheGeometry(P, 12); };
  const c1b = [{ g: new THREE.BoxGeometry(2.6, 0.3, 1.4), m: M(0, 0.15, 0), c: 0x7a5230 }, { g: new THREE.BoxGeometry(0.15, 0.7, 1.4), m: M(-1.25, 0.5, 0), c: 0x6a4428 }, { g: new THREE.BoxGeometry(0.15, 0.7, 1.4), m: M(1.25, 0.5, 0), c: 0x6a4428 }];
  const c1g = [];
  for (const [x, y, z, rz, c] of [[-0.62, 0.3, 0, 0.08, 0xb5562e], [0.62, 0.3, 0, -0.08, 0xa84a26], [0, 1.75, 0, 0, 0xc0603a]]) {
    c1b.push({ g: amph(), m: M(x, y, z, 0, 0, rz), c });
    for (const by of [0.5, 0.95]) c1g.push({ g: new THREE.CylinderGeometry(0.5 * Math.sin(Math.min(1, by / 1.6 * 1.15) * Math.PI) + 0.1, 0.5 * Math.sin(Math.min(1, by / 1.6 * 1.15) * Math.PI) + 0.1, 0.07, 12, 1, true), m: M(x, y + by, z, 0, 0, rz), c: by < 0.7 ? 0xf2dcae : 0x2a1a12 });
  }
  // 2: spice-market stall (table, striped awning, sacks with bright spice heaps)
  const c2b = [{ g: new THREE.BoxGeometry(2.8, 0.15, 1.5), m: M(0, 0.85, 0), c: 0x8a5a30 }];
  for (const [x, z] of [[-1.3, -0.65], [1.3, -0.65], [-1.3, 0.65], [1.3, 0.65]]) c2b.push({ g: new THREE.BoxGeometry(0.12, z < 0 ? 2.9 : 2.5, 0.12), m: M(x, (z < 0 ? 2.9 : 2.5) / 2, z), c: 0x6a4428 });
  const c2g = [];
  for (let k = 0; k < 7; k++) c2g.push({ g: new THREE.BoxGeometry(0.44, 0.05, 1.9), m: M(-1.32 + k * 0.44, 2.72, 0, 0.21, 0, 0), c: k % 2 ? 0xf3e6c8 : 0xc8283c });
  const SP = [0xc8321a, 0xe8b020, 0xd8701c, 0x7a9a3a, 0x9a2a1a];
  for (let k = 0; k < 5; k++) {
    const x = -1.1 + k * 0.55; c2b.push({ g: new THREE.CylinderGeometry(0.27, 0.3, 0.5, 9), m: M(x, 1.17, 0.1), c: 0xd8c49a });
    c2g.push({ g: new THREE.ConeGeometry(0.26, 0.28, 9), m: M(x, 1.55, 0.1), c: SP[k] });
  }
  for (let k = 0; k < 2; k++) { c2b.push({ g: new THREE.SphereGeometry(0.42, 8, 6), m: M(-0.7 + k * 1.4, 0.36, 0.9, 0, 0, 0, 1, 0.85, 1), c: 0xcdb48a }); c2g.push({ g: new THREE.ConeGeometry(0.3, 0.25, 8), m: M(-0.7 + k * 1.4, 0.78, 0.9), c: SP[k + 2] }); }
  // 3: sandstone statue (a seated cat figure on a pedestal, gold collar)
  const SS = 0xcfa46a, SS2 = 0xb98e58;
  const c3b = [{ g: new THREE.BoxGeometry(1.5, 0.8, 1.9), m: M(0, 0.4, 0), c: SS2 }, { g: new THREE.BoxGeometry(1.7, 0.15, 2.1), m: M(0, 0.85, 0), c: SS },
    { g: new THREE.CylinderGeometry(0.42, 0.62, 1.5, 10), m: M(0, 1.68, -0.1, -0.12, 0, 0), c: SS }, { g: new THREE.SphereGeometry(0.62, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m: M(0, 0.93, 0.25, 0, 0, 0, 1, 0.6, 1.3), c: SS },
    { g: new THREE.SphereGeometry(0.4, 10, 8), m: M(0, 2.72, 0.05, 0, 0, 0, 1, 0.95, 1.05), c: SS }, { g: new THREE.ConeGeometry(0.13, 0.4, 4), m: M(-0.2, 3.15, 0.0, 0, 0, 0.2), c: SS2 },
    { g: new THREE.ConeGeometry(0.13, 0.4, 4), m: M(0.2, 3.15, 0.0, 0, 0, -0.2), c: SS2 }, { g: new THREE.CylinderGeometry(0.1, 0.1, 0.6, 6), m: M(-0.18, 1.2, 0.62, 0.1, 0, 0), c: SS2 },
    { g: new THREE.CylinderGeometry(0.1, 0.1, 0.6, 6), m: M(0.18, 1.2, 0.62, 0.1, 0, 0), c: SS2 }];
  const c3g = [{ g: new THREE.TorusGeometry(0.4, 0.06, 6, 16), m: M(0, 2.33, -0.02, Math.PI / 2 - 0.12, 0, 0), c: 0xffcf40 },
    { g: new THREE.SphereGeometry(0.06, 6, 4), m: M(-0.15, 2.8, 0.42), c: 0x40e0c0 }, { g: new THREE.SphereGeometry(0.06, 6, 4), m: M(0.15, 2.8, 0.42), c: 0x40e0c0 },
    { g: new THREE.BoxGeometry(1.52, 0.08, 1.92), m: M(0, 0.62, 0), c: 0x2f6fb0 }]; // lapis band
  return [
    { name: 'A CACTUS', R: 1.2, H: 4.0, n: 4, S: 1.1, body: scDes_merge(c0b), glow: scDes_merge(c0g), burst(F, x, y, z, gy, f) {
      for (let k = 0; k < 12 * f; k++) F.chunk(x, y + 1.5 + F.rnd() * 2, z, gy, k % 3 ? 0x3f7a3a : 0x9fd860, 0.7, 1.1, 0.7, 8 * f, 6);
      for (let k = 0; k < 26 * f; k++) F.shard(x, y + 2, z, gy, 0xf4e8a0, 0.45, 10, 6);
      F.sparks(x, y + 2, z, gy, 100 * f, [0xb8ff60, 0x7ad040, 0xff7ab0], 9, 7); F.puff(x, y + 0.5, z, 3, 0xe8c890, 1.6); } },
    { name: 'A STACK OF AMPHORAE', R: 1.5, H: 3.4, n: 4, S: 1.05, body: scDes_merge(c1b), glow: scDes_merge(c1g), burst(F, x, y, z, gy, f) {
      for (let k = 0; k < 18 * f; k++) F.chunk(x, y + 1.2, z, gy, k % 3 ? 0xb5562e : 0x8a3e20, 0.9, 0.18, 0.7, 9 * f, 7);
      for (let k = 0; k < 4; k++) F.chunk(x, y + 0.4, z, gy, 0x7a5230, 0.3, 0.2, 1.8, 6, 5);
      F.sparks(x, y + 1.2, z, gy, 90 * f, [0xffe090, 0xf2dcae, 0xd8a050], 8, 6); F.puff(x, y + 0.6, z, 5, 0xd8b480, 1.8); } },
    { name: 'A SPICE STALL', R: 1.9, H: 3.0, n: 3, S: 1.0, body: scDes_merge(c2b), glow: scDes_merge(c2g), burst(F, x, y, z, gy, f) {
      for (let k = 0; k < 8 * f; k++) F.chunk(x, y + 1.5, z, gy, 0x8a5a30, 0.35, 0.15, 2.2, 8 * f, 6);
      for (let k = 0; k < 12; k++) F.shard(x, y + 2.6, z, gy, k % 2 ? 0xc8283c : 0xf3e6c8, 1.3, 7, 6);
      for (let k = 0; k < 10; k++) F.puff(x, y + 1.2, z, 1, SP[k % 5], 2.0);
      F.sparks(x, y + 1.5, z, gy, 140 * f, SP, 9, 6); } },
    { name: 'A SANDSTONE STATUE', R: 1.3, H: 3.4, n: 3, S: 1.15, body: scDes_merge(c3b), glow: scDes_merge(c3g), burst(F, x, y, z, gy, f) {
      for (let k = 0; k < 14 * f; k++) F.chunk(x, y + 1.6, z, gy, k % 2 ? 0xcfa46a : 0xb98e58, 1.3, 1, 1.2, 8 * f, 6);
      F.chunk(x, y + 2.8, z, gy, 0xcfa46a, 1.8, 1.8, 1.8, 6, 8); // the head rolls away
      F.puff(x, y + 1, z, 8, 0xe6cc98, 2.4); F.sparks(x, y + 2, z, gy, 50 * f, [0xffcf40, 0x40e0c0, 0xffffff], 8, 6); } }
  ];
}

worldExtendScene('desert', { build(root, api) {
  const crash = scDes_crashEngine(root, api, { seed: 2512, gravity: 9.8, cue: 'des', color: '#ffd36b', land: [42, 8], spacing: 34, obstGap: 10, types: scDes_crashTypes() });
  crash.update(0, 0, null);
  return { colliders: crash.colliders, update: crash.update, step: crash.step, reset: crash.reset, crash };
} });
