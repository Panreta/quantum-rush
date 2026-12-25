// scene_moscow_winter.js (v6.7 follow-up): crashables for the built-in "Moscow Winter" map (it keeps its track, theme and
// music). Six kinds of roadside props: snowmen, giant matryoshka dolls, ice sculptures, samovar tea stalls, firewood stacks
// and snow-covered crates. With nitro a car smashes through at full speed (+50 for the player, a type-specific burst and a
// smash cue); without nitro the prop still breaks but the car keeps only 60% of its speed. Broken props re-form out of the
// player's sight. Everything here is private (scMos_ prefix); public effect: worldExtendScene('moscow_winter').

function scMos_rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function scMos_sm(a, b, v) { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); }
function scMos_dt(a, b) { let d = Math.abs(a - b) % 1; return d > 0.5 ? 1 - d : d; }
function scMos_at(t, lat) { const s = trackSample(t); return { x: s.x - s.dz * lat, z: s.z + s.dx * lat, y: s.y, s }; }
function scMos_merge(parts) {
  let n = 0; const gs = [];
  for (const [g0, col, m] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    if (m) g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    gs.push([g, typeof col === 'function' ? col : new THREE.Color(col)]); n += g.attributes.position.count;
  }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), colr = new Float32Array(n * 3);
  let o = 0; const tc = new THREE.Color();
  for (const [g, cf] of gs) {
    const p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++, o++) {
      let c = cf;
      if (typeof cf === 'function') { const r = cf(i); c = r && r.isColor ? r : tc.set(r || 0); }
      pos[o * 3] = p.getX(i); pos[o * 3 + 1] = p.getY(i); pos[o * 3 + 2] = p.getZ(i);
      nor[o * 3] = q.getX(i); nor[o * 3 + 1] = q.getY(i); nor[o * 3 + 2] = q.getZ(i);
      colr[o * 3] = c.r; colr[o * 3 + 1] = c.g; colr[o * 3 + 2] = c.b;
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  return out;
}
function scMos_m4(x, y, z, ry, s, rx, rz) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : (s || new THREE.Vector3(1, 1, 1));
  return m.compose(new THREE.Vector3(x, y, z), q, sc);
}
function scMos_triCF(g, fn) {
  const p = g.attributes.position;
  return (i) => { const b = Math.floor(i / 3) * 3; return fn((p.getX(b) + p.getX(b + 1) + p.getX(b + 2)) / 3, (p.getY(b) + p.getY(b + 1) + p.getY(b + 2)) / 3, (p.getZ(b) + p.getZ(b + 1) + p.getZ(b + 2)) / 3); };
}

// ---------- crashables (v6.7 follow-up): roadside props every car can crash through ----------
// With nitro: smashed at full speed, +50 for the player, a type-specific burst and a smash cue. Without nitro: it still
// breaks (never blocks the road) but the car keeps only 60% of its speed and scores nothing. Rivals follow the same rules.
// A broken prop re-forms at its spot >= 12 s later, once the player is > 120 m away and not about to see it (next 260 m).
// kinds: [{ name, n, R, geo, col (label colour), burst(D, c, vx, vz) }]; D = debris API (chunk/ball/ring/board/puff)
function scMos_crashEngine(S, kinds, opt) {
  const api = S.api, L = TRACK.length, R = scMos_rng(opt.seed || 7);
  // --- where a crashable may stand ---
  const crestsT = ((api.layout && api.layout.crests) || []).map((c) => c[0]);
  const obstQ = api.obstacles.map((o) => trackQuery(o.x, o.z));
  // standard obstacles: never within 15 m; within 30 m only on the obstacle's own side (the other half stays clear)
  const sideAt = (t) => {
    let sd = 2;
    for (const o of obstQ) {
      const d = scMos_dt(o.t, t) * L; if (d < 15) return 0;
      if (d < 30) { const os = o.lateral < 0 ? -1 : 1; if (sd === 2) sd = os; else if (sd !== os) return 0; }
    }
    return sd;
  };
  const blind = (t) => { // can a driver (eye ~2.6 m up) see the top of a 2 m prop at t from 35, 55 and 80 m back?
    const ty = trackSample(t).y + 2.0;
    for (const d of [35, 55, 80]) {
      const t0 = t - d / L, ey = trackSample(t0).y + 2.6;
      for (let k = 1; k < d / 3; k++) { const u = k * 3 / d, ry = trackSample(t0 + u * d / L).y; if (ry > ey + (ty - ey) * u) return true; }
    }
    return false;
  };
  const valid = (t) => {
    t -= Math.floor(t);
    if (t < 0.06 || t > 0.955) return false;                                            // start grid / finish
    for (const c of crestsT) if (t > c - 0.02 && t < c + 0.045) return false;           // take-off, crest, landing
    for (const z of api.zones) if ((!opt.zoneTypes || opt.zoneTypes.includes(z.type)) && t > z.t0 - 0.012 && t < z.t1 + 0.006) return false; // pads, hazards
    if (opt.avoid) for (const a of opt.avoid) if (scMos_dt(a[0], t) * L < a[1]) return false;
    return !blind(t);
  };
  const total = kinds.reduce((a, k) => a + k.n, 0), order = [];
  kinds.forEach((k, ki) => { for (let i = 0; i < k.n; i++) order.push(ki); });
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
  // spread over the lap; >= 45 m apart, so there is only ever one crashable (on one side) in a stretch of road
  const NS = Math.round(L / 2), vt = [];
  for (let i = 0; i < NS; i++) if (sideAt(i / NS) && valid(i / NS)) vt.push(i / NS);
  const spots = [];
  for (let i = 0; i < total; i++) {
    const base = 0.065 + (i + 0.5) * (0.885 / total);
    let best = -1, bd = 1e9;
    for (const t of vt) {
      const d = scMos_dt(t, base); if (d >= bd) continue;
      if (spots.some((s) => scMos_dt(s, t) * L < 45)) continue;
      best = t; bd = d;
    }
    if (best >= 0) spots.push(best);
  }
  spots.sort((a, b) => a - b);
  const ims = kinds.map((k) => {
    const im = new THREE.InstancedMesh(k.geo, k.mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: opt.glow || 0.06 }), k.n);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = k.n;
    S.root.add(im); return im;
  });
  const crs = [], used = kinds.map(() => 0), HW = TRACK.halfWidth;
  const snowAt = (t) => api.zones.some((z) => z.type === 'snow' && t > z.t0 - 0.006 && t < z.t1 + 0.006);
  const pool = order.slice();
  spots.forEach((t) => {
    let j = pool.findIndex((ki) => !(kinds[ki].avoidSnow && snowAt(t))); if (j < 0) j = 0;   // e.g. no white snowman on white snow
    const ki = pool.splice(j, 1)[0]; if (ki == null || used[ki] >= kinds[ki].n) return;
    const k = kinds[ki], so = sideAt(t), sd = so === 2 ? (R() < 0.5 ? -1 : 1) : so, lat = sd * Math.min(HW - k.R - 2.5, 3.4 + R() * 3.2), p = scMos_at(t, lat);
    crs.push({ kind: ki, idx: used[ki]++, R: k.R, t, lat, x: p.x, y: p.y + 0.03, z: p.z, yaw: Math.atan2(p.s.dx, p.s.dz) + (R() - 0.5) * 0.6, active: true, timer: 0, grow: 1 });
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const draw = (c) => {
    const s = c.active ? (c.grow < 1 ? 0.2 + 0.8 * scMos_sm(0, 1, c.grow) : 1) : 0;
    Q.setFromAxisAngle(UP, c.yaw); M.compose(V.set(c.x, c.active ? c.y : -500, c.z), Q, SC.set(s, s, s));
    ims[c.kind].setMatrixAt(c.idx, M); ims[c.kind].instanceMatrix.needsUpdate = true;
  };
  kinds.forEach((k, ki) => { for (let i = used[ki]; i < k.n; i++) { ims[ki].setMatrixAt(i, M.makeScale(0, 0, 0)); } });
  crs.forEach(draw);

  // --- debris pools: chunks (boxes), balls, rings, boards (one InstancedMesh each) + coloured puff particles ---
  const pools = {};
  const mkPool = (name, geo, n, colorBaked) => {
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: !!colorBaked, roughness: 0.55 }), n);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = true;
    const ps = []; for (let i = 0; i < n; i++) { ps.push({ life: 0 }); im.setMatrixAt(i, M.makeScale(0, 0, 0)); im.setColorAt(i, new THREE.Color(0xffffff)); }
    S.root.add(im); pools[name] = { im, ps, next: 0, live: 0 };
  };
  mkPool('chunk', new THREE.BoxGeometry(1, 1, 1), 140, false);
  mkPool('ball', opt.ballGeo, 36, true);
  mkPool('ring', opt.ringGeo, 24, true);
  mkPool('board', opt.boardGeo, 24, false);
  const tc = new THREE.Color();
  const spawn = (pool, x, y, z, gy, vx, vz, col, sx, sy, sz, spd, up, bounce) => {
    const P = pools[pool], i = P.next, d = P.ps[i]; P.next = (i + 1) % P.ps.length;
    const a = R() * 6.283, v = spd * (0.35 + R() * 0.8);
    Object.assign(d, { life: 2.6 + R() * 1.4, x, y, z, gy, vx: vx + Math.cos(a) * v, vz: vz + Math.sin(a) * v, vy: up * (0.5 + R() * 0.8),
      rx: R() * 6, ry: R() * 6, rz: R() * 6, wx: (R() - 0.5) * 16, wy: (R() - 0.5) * 10, wz: (R() - 0.5) * 16, sx, sy, sz, h: Math.min(sx, sy, sz) * 0.5, bounce: bounce || 0.35 });
    P.im.setColorAt(i, tc.set(col == null ? 0xffffff : col)); P.im.instanceColor.needsUpdate = true;
  };
  const PN = 700, pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pv = [];
  for (let i = 0; i < PN; i++) { pPos[i * 3 + 1] = -500; pv.push({ life: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0 }); }
  const pG = new THREE.BufferGeometry(); pG.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pG.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pts = new THREE.Points(pG, new THREE.PointsMaterial({ size: opt.puffSize || 0.7, vertexColors: true, map: api.glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), transparent: true, depthWrite: false }));
  pts.frustumCulled = false; S.root.add(pts);
  let pNext = 0;
  const puff = (x, y, z, n, cols, spd, up, grav, drag, vx, vz) => {
    for (let k = 0; k < n; k++) {
      const i = pNext, d = pv[i]; pNext = (i + 1) % PN;
      const a = R() * 6.283, v = spd * R();
      d.life = 0.9 + R() * 1.1; d.vx = (vx || 0) * 0.4 + Math.cos(a) * v; d.vz = (vz || 0) * 0.4 + Math.sin(a) * v; d.vy = up * (0.3 + R()); d.g = grav; d.drag = drag || 0;
      pPos[i * 3] = x + (R() - 0.5) * 1.2; pPos[i * 3 + 1] = y + R() * 1.2; pPos[i * 3 + 2] = z + (R() - 0.5) * 1.2;
      tc.set(cols[k % cols.length]); pCol[i * 3] = tc.r; pCol[i * 3 + 1] = tc.g; pCol[i * 3 + 2] = tc.b;
    }
    pG.attributes.color.needsUpdate = true;
  };
  const D = { spawn, puff, R };
  const E = new THREE.Euler();
  const stepDebris = (dt) => {
    for (const name in pools) {
      const P = pools[name]; let any = false;
      for (let i = 0; i < P.ps.length; i++) {
        const d = P.ps[i]; if (d.life <= 0) continue;
        any = true; d.life -= dt; d.vy -= 17 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        if (d.y < d.gy + d.h) { d.y = d.gy + d.h; if (d.vy < 0) d.vy = -d.vy * d.bounce; d.vx *= 0.72; d.vz *= 0.72; d.wx *= 0.6; d.wy *= 0.6; d.wz *= 0.6; if (Math.abs(d.vy) < 1) d.vy = 0; }
        d.rx += d.wx * dt; d.ry += d.wy * dt; d.rz += d.wz * dt;
        const k = d.life < 0.5 ? Math.max(0, d.life / 0.5) : 1;
        E.set(d.rx, d.ry, d.rz); Q.setFromEuler(E);
        P.im.setMatrixAt(i, M.compose(V.set(d.x, d.y, d.z), Q, SC.set(d.sx * k, d.sy * k, d.sz * k)));
        if (d.life <= 0) P.im.setMatrixAt(i, M.makeScale(0, 0, 0));
      }
      if (any || P.live) P.im.instanceMatrix.needsUpdate = true;
      P.live = any;
    }
    let anyP = false;
    for (let i = 0; i < PN; i++) {
      const d = pv[i]; if (d.life <= 0) continue;
      anyP = true; d.life -= dt; const dr = Math.max(0, 1 - d.drag * dt);
      d.vx *= dr; d.vz *= dr; d.vy = d.vy * dr - d.g * dt;
      pPos[i * 3] += d.vx * dt; pPos[i * 3 + 1] += d.vy * dt; pPos[i * 3 + 2] += d.vz * dt;
      if (d.life <= 0) pPos[i * 3 + 1] = -500;
    }
    if (anyP || S.crPLive) pG.attributes.position.needsUpdate = true;
    S.crPLive = anyP;
  };

  // --- crash detection (race steps) ---
  let toastT = 0, player = null;
  const smash = (c, car, nitro) => {
    c.active = false; c.timer = 0; draw(c);
    kinds[c.kind].burst(D, c, car.vx * (nitro ? 0.75 : 0.45), car.vz * (nitro ? 0.75 : 0.45), nitro);
  };
  S.crStep = (dt, cars, fx) => {
    toastT -= dt; player = fx.player || player;
    for (const c of crs) {
      if (!c.active || c.grow < 1) continue;
      for (const car of cars) {
        if (!car || car.finished || car.ghostT > 0 || car.held) continue;
        const dx = car.x - c.x, dz = car.z - c.z, r = c.R + 1.3;
        if (dx * dx + dz * dz > r * r || Math.abs(car.y - c.y) > 3.5) continue;
        const nitro = car.nitroT > 0, k = kinds[c.kind];
        smash(c, car, nitro);
        const near = car.isPlayer || (player && Math.hypot(player.x - c.x, player.z - c.z) < 70);
        if (near) fx.cue(opt.cue + (nitro ? 'Smash' : 'Bump') + c.kind);
        if (nitro) { if (car.isPlayer) fx.score(car, 50, 'SMASHED ' + k.name, k.col); }
        else {
          car.vx *= 0.6; car.vz *= 0.6; car.speed = car.vx * Math.sin(car.angle) + car.vz * Math.cos(car.angle);
          if (car.isPlayer && toastT <= 0) { toastT = 5; fx.toast(car, 'CRASHED ' + k.name + ' - hit it with nitro for +50', k.col); }
        }
        break;
      }
    }
  };
  // --- re-forming + debris (every frame) ---
  S.upd.push((dt, time, focus) => {
    dt = Math.min(dt, 0.05);
    const P = player || focus; let pq = null;
    for (const c of crs) {
      if (c.active) { if (c.grow < 1) { c.grow = Math.min(1, c.grow + dt * 1.5); draw(c); } continue; }
      c.timer += dt;
      if (c.timer < 12) continue;
      if (P) {
        if (Math.hypot(P.x - c.x, P.z - c.z) < 120) continue;
        pq = pq || trackQuery(P.x, P.z);
        const ahead = ((c.t - pq.t) % 1 + 1) % 1 * L;
        if (ahead < 260) continue;
      }
      c.active = true; c.grow = 0; draw(c);
    }
    stepDebris(dt);
  });
  S.crReset = () => {
    for (const c of crs) { c.active = true; c.timer = 0; c.grow = 1; draw(c); }
    for (const name in pools) { const P = pools[name]; for (let i = 0; i < P.ps.length; i++) { P.ps[i].life = 0; P.im.setMatrixAt(i, M.makeScale(0, 0, 0)); } P.im.instanceMatrix.needsUpdate = true; }
    for (let i = 0; i < PN; i++) { pv[i].life = 0; pPos[i * 3 + 1] = -500; } pG.attributes.position.needsUpdate = true;
    toastT = 0;
  };
  S.crs = crs;
  return crs;
}

// ---------- the six Moscow crashables (local frame: origin on the road, +z = driving direction) ----------
const scMos_SNOW = 0xf4f8ff, scMos_RED = 0xc8202a, scMos_GOLD = 0xe8b030;
function scMos_snowman() {
  const P = [];
  P.push([new THREE.SphereGeometry(0.9, 14, 10), scMos_SNOW, scMos_m4(0, 0.8, 0, 0, 1)]);
  P.push([new THREE.SphereGeometry(0.66, 14, 10), scMos_SNOW, scMos_m4(0, 1.95, 0, 0, 1)]);
  P.push([new THREE.SphereGeometry(0.46, 14, 10), scMos_SNOW, scMos_m4(0, 2.85, 0, 0, 1)]);
  P.push([new THREE.CylinderGeometry(0.34, 0.36, 0.5, 12), 0x1e1e24, scMos_m4(0, 3.43, 0, 0, 1, -0.1)]);      // bucket hat
  P.push([new THREE.CylinderGeometry(0.46, 0.46, 0.05, 12), 0x1e1e24, scMos_m4(0, 3.2, 0, 0, 1, -0.1)]);
  P.push([new THREE.ConeGeometry(0.08, 0.5, 8), 0xff7a1a, scMos_m4(0, 2.85, 0.65, 0, 1, Math.PI / 2)]);       // carrot
  for (const sx of [-1, 1]) {
    P.push([new THREE.SphereGeometry(0.06, 6, 4), 0x111111, scMos_m4(sx * 0.16, 3.0, 0.41, 0, 1)]);
    P.push([new THREE.CylinderGeometry(0.035, 0.025, 1.3, 4), 0x5a3a22, scMos_m4(sx * 1.05, 2.25, 0, 0, 1, 0, sx * -1.0)]);   // stick arms
  }
  for (let k = 0; k < 3; k++) P.push([new THREE.SphereGeometry(0.07, 6, 4), 0x111111, scMos_m4(0, 1.7 + k * 0.25, 0.64 - Math.abs(k - 1) * 0.04, 0, 1)]);
  P.push([new THREE.TorusGeometry(0.47, 0.11, 6, 16), scMos_RED, scMos_m4(0, 2.45, 0, 0, 1, Math.PI / 2)]);   // scarf
  P.push([new THREE.BoxGeometry(0.22, 0.75, 0.08), scMos_RED, scMos_m4(0.32, 2.05, 0.38, 0.3, 1, 0.15)]);
  return scMos_merge(P);
}
function scMos_matryoshka() {
  const prof = [[0, 0], [0.78, 0], [0.98, 0.35], [1.04, 0.85], [0.95, 1.35], [0.74, 1.72], [0.7, 1.9], [0.74, 2.15], [0.7, 2.45], [0.52, 2.72], [0.25, 2.86], [0, 2.9]];
  const g = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p[0], p[1])), 22).toNonIndexed();
  const P = [[g, scMos_triCF(g, (x, y, z) => {
    if (y > 1.88) return (z > 0.3 && Math.abs(x) < 0.42 && y < 2.55) ? 0xf8dcc4 : 0xd8283a;            // face / headscarf
    if (y > 1.66) return scMos_GOLD;                                                                   // neck band
    if (y < 0.16) return scMos_GOLD;
    if (z > 0.5 && Math.abs(x) < 0.55 && y > 0.25) return 0xfff0d2;                                    // apron
    return (Math.floor(Math.atan2(z, x) * 3) % 2) ? scMos_RED : 0xb01822;
  }), null]];
  for (const sx of [-1, 1]) {
    P.push([new THREE.SphereGeometry(0.07, 6, 4), 0x1a2a6a, scMos_m4(sx * 0.15, 2.3, 0.69, 0, 1)]);
    P.push([new THREE.SphereGeometry(1, 8, 5), 0xff8a9a, scMos_m4(sx * 0.25, 2.12, 0.66, 0, new THREE.Vector3(0.1, 0.07, 0.04))]);
  }
  P.push([new THREE.SphereGeometry(1, 8, 5), 0xd81c2a, scMos_m4(0, 2.0, 0.7, 0, new THREE.Vector3(0.08, 0.04, 0.03))]);
  // the apron flower
  P.push([new THREE.SphereGeometry(0.13, 8, 6), scMos_RED, scMos_m4(0, 1.0, 1.05, 0, 1)]);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; P.push([new THREE.SphereGeometry(1, 8, 5), 0xffc020, scMos_m4(Math.cos(a) * 0.24, 1.0 + Math.sin(a) * 0.24, 1.02, 0, new THREE.Vector3(0.13, 0.13, 0.05))]); }
  for (let k = 0; k < 3; k++) P.push([new THREE.SphereGeometry(1, 6, 4), 0x2f8a3a, scMos_m4(-0.2 + k * 0.2, 0.62, 1.03, 0, new THREE.Vector3(0.08, 0.16, 0.04))]);
  return scMos_merge(P);
}
function scMos_iceSculpture() {
  const I1 = 0xbfe8ff, I2 = 0x8fd0f8, P = [];
  P.push([new THREE.BoxGeometry(1.6, 0.5, 1.6), I2, scMos_m4(0, 0.25, 0, 0, 1)]);
  P.push([new THREE.CylinderGeometry(0.5, 0.6, 1.4, 8), I1, scMos_m4(0, 1.2, 0, Math.PI / 8, 1)]);
  P.push([new THREE.CylinderGeometry(0.62, 0.62, 0.18, 8), I2, scMos_m4(0, 1.95, 0, Math.PI / 8, 1)]);
  const dome = [[0, 0], [0.5, 0.05], [0.72, 0.35], [0.62, 0.7], [0.3, 1.0], [0.08, 1.25], [0, 1.4]];
  P.push([new THREE.LatheGeometry(dome.map((p) => new THREE.Vector2(p[0], p[1])), 12), I1, scMos_m4(0, 2.0, 0, 0, 1)]);
  P.push([new THREE.OctahedronGeometry(0.2, 0), 0xe8f8ff, scMos_m4(0, 3.6, 0, 0, new THREE.Vector3(1, 1.6, 0.4))]);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; P.push([new THREE.ConeGeometry(0.16, 0.9, 6), I2, scMos_m4(Math.cos(a) * 0.62, 0.95, Math.sin(a) * 0.62, 0, 1)]); }
  return scMos_merge(P);
}
function scMos_samovar() {
  const WD = 0x7a4a26, BR = 0xd89a30, P = [];
  P.push([new THREE.BoxGeometry(2.0, 0.08, 1.1), WD, scMos_m4(0, 0.95, 0, 0, 1)]);
  for (const [a, b] of [[-0.9, -0.45], [0.9, -0.45], [-0.9, 0.45], [0.9, 0.45]]) P.push([new THREE.BoxGeometry(0.08, 0.95, 0.08), WD, scMos_m4(a, 0.47, b, 0, 1)]);
  const cloth = new THREE.BoxGeometry(2.1, 0.32, 1.2).toNonIndexed();
  P.push([cloth, scMos_triCF(cloth, (x) => (Math.floor((x + 1.05) / 0.21) % 2 ? scMos_RED : 0xffffff)), scMos_m4(0, 0.86, 0, 0, 1)]);
  const body = [[0, 0], [0.22, 0], [0.18, 0.12], [0.32, 0.2], [0.42, 0.5], [0.4, 0.8], [0.3, 0.95], [0.12, 1.0], [0.1, 1.1], [0, 1.12]];
  P.push([new THREE.LatheGeometry(body.map((p) => new THREE.Vector2(p[0], p[1])), 14), BR, scMos_m4(-0.3, 1.0, 0, 0, 1)]);
  P.push([new THREE.SphereGeometry(0.22, 10, 8), 0xffffff, scMos_m4(-0.3, 2.3, 0, 0, new THREE.Vector3(1, 0.75, 1))]);    // teapot on top
  P.push([new THREE.CylinderGeometry(0.06, 0.06, 0.2, 6), BR, scMos_m4(-0.3, 2.12, 0, 0, 1)]);
  P.push([new THREE.TorusGeometry(0.1, 0.025, 5, 10), 0x2a2a2a, scMos_m4(0.14, 1.75, 0, 0, 1)]);
  P.push([new THREE.CylinderGeometry(0.03, 0.03, 0.24, 5), BR, scMos_m4(-0.3, 1.45, 0.42, 0, 1, Math.PI / 2)]);           // tap
  for (let k = 0; k < 3; k++) P.push([new THREE.CylinderGeometry(0.08, 0.06, 0.14, 8), 0xf0f0f0, scMos_m4(0.35 + k * 0.22, 1.06, 0.25, 0, 1)]);
  for (let k = 0; k < 4; k++) P.push([new THREE.TorusGeometry(0.11, 0.045, 5, 10), 0xc88a40, scMos_m4(0.6, 1.02 + k * 0.08, -0.2, 0, 1, Math.PI / 2)]);   // bubliki
  P.push([new THREE.BoxGeometry(1.0, 0.45, 0.05), scMos_RED, scMos_m4(0.0, 2.05, -0.55, 0, 1)]);                          // little sign board
  P.push([new THREE.BoxGeometry(0.06, 1.2, 0.06), WD, scMos_m4(-0.45, 1.5, -0.55, 0, 1)]);
  P.push([new THREE.BoxGeometry(0.06, 1.2, 0.06), WD, scMos_m4(0.45, 1.5, -0.55, 0, 1)]);
  P.push([new THREE.BoxGeometry(0.8, 0.12, 0.06), scMos_GOLD, scMos_m4(0.0, 2.05, -0.52, 0, 1)]);
  return scMos_merge(P);
}
function scMos_firewood() {
  const P = [], log = new THREE.CylinderGeometry(0.22, 0.22, 1.7, 9).rotateZ(Math.PI / 2).toNonIndexed();
  const lc = scMos_triCF(log, (x) => (Math.abs(x) > 0.84 ? 0xe0b880 : 0x6a4a30));
  for (let r = 0; r < 5; r++) for (let i = 0; i < 5 - r; i++) {
    const z = (i - (4 - r) / 2) * 0.44, y = 0.22 + r * 0.38;
    P.push([log, lc, scMos_m4((i % 2 ? 0.08 : -0.06), y, z, 0, 1)]);
  }
  P.push([new THREE.BoxGeometry(1.9, 0.16, 0.9), scMos_SNOW, scMos_m4(0, 2.0, 0, 0, 1)]);
  P.push([new THREE.SphereGeometry(1, 10, 6), scMos_SNOW, scMos_m4(0, 2.05, 0, 0, new THREE.Vector3(0.9, 0.18, 0.5))]);
  P.push([new THREE.CylinderGeometry(0.32, 0.36, 0.55, 10), 0x7a5232, scMos_m4(1.4, 0.27, 0.6, 0, 1)]);                   // chopping stump
  P.push([new THREE.CylinderGeometry(0.035, 0.035, 0.75, 5), 0x9a7040, scMos_m4(1.4, 0.85, 0.6, 0, 1, 0.5)]);
  P.push([new THREE.BoxGeometry(0.05, 0.16, 0.26), 0x9aa0a8, scMos_m4(1.4, 0.62, 0.45, 0, 1, 0.5)]);
  return scMos_merge(P);
}
function scMos_crates() {
  const P = [], W1 = 0x8a6038, W2 = 0x5e3e22;
  const crate = (x, y, z, ry) => {
    P.push([new THREE.BoxGeometry(1.0, 0.9, 1.0), W1, scMos_m4(x, y + 0.45, z, ry, 1)]);
    P.push([new THREE.BoxGeometry(1.04, 0.12, 1.04), W2, scMos_m4(x, y + 0.14, z, ry, 1)]);
    P.push([new THREE.BoxGeometry(1.04, 0.12, 1.04), W2, scMos_m4(x, y + 0.76, z, ry, 1)]);
    P.push([new THREE.BoxGeometry(0.4, 0.14, 0.02), scMos_RED, scMos_m4(x + Math.sin(ry) * 0.51, y + 0.45, z + Math.cos(ry) * 0.51, ry, 1)]);
    P.push([new THREE.BoxGeometry(1.1, 0.16, 1.1), scMos_SNOW, scMos_m4(x, y + 0.97, z, ry, 1)]);
  };
  crate(-0.55, 0, 0, 0.05); crate(0.55, 0, 0.05, -0.1); crate(0, 1.05, 0.02, 0.4); crate(-0.3, 0, -1.1, 0.25);
  P.push([new THREE.SphereGeometry(1, 10, 6), scMos_SNOW, scMos_m4(0.9, 0.15, 0.9, 0, new THREE.Vector3(0.7, 0.3, 0.6))]);
  return scMos_merge(P);
}

function scMos_build(root, api) {
  const S = { root, api, upd: [], col: [], rnd: scMos_rng(1226) };
  const SN = [0xffffff, 0xeef4ff, 0xdde8f8], kinds = [
    { name: 'A SNOWMAN', n: 3, R: 1.4, avoidSnow: true, geo: scMos_snowman(), col: '#e8f4ff', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 5; i++) D.spawn('ball', c.x, c.y + 0.8 + i * 0.5, c.z, c.y, vx, vz, 0xffffff, 0.5 + D.R() * 0.5, 0.5 + D.R() * 0.4, 0.5 + D.R() * 0.5, 7, 8, 0.25);
      for (let i = 0; i < 8; i++) D.spawn('chunk', c.x, c.y + 1 + D.R() * 2, c.z, c.y, vx, vz, SN[i % 3], 0.3 + D.R() * 0.3, 0.25, 0.3 + D.R() * 0.3, 7, 7, 0.1);
      D.spawn('chunk', c.x, c.y + 3.4, c.z, c.y, vx, vz, 0x1e1e24, 0.6, 0.45, 0.6, 4, 11, 0.4);           // hat
      D.spawn('chunk', c.x, c.y + 2.8, c.z, c.y, vx, vz, 0xff7a1a, 0.12, 0.12, 0.5, 5, 10, 0.4);           // carrot
      D.spawn('chunk', c.x, c.y + 2.4, c.z, c.y, vx, vz, 0xc8202a, 0.22, 0.06, 1.2, 5, 9, 0.2);            // scarf
      for (let i = 0; i < 2; i++) D.spawn('board', c.x, c.y + 2.2, c.z, c.y, vx, vz, 0x5a3a22, 0.07, 0.07, 1.3, 6, 8, 0.3);
      D.puff(c.x, c.y + 1.4, c.z, 130, SN, 9, 6, 4, 1.5, vx, vz);
    } },
    { name: 'A MATRYOSHKA', n: 3, R: 1.4, geo: scMos_matryoshka(), col: '#ff6a6a', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 10; i++) D.spawn('chunk', c.x, c.y + 0.5 + D.R() * 2.2, c.z, c.y, vx, vz, i % 3 ? 0xc8202a : 0xe8b030, 0.5 + D.R() * 0.5, 0.08, 0.5 + D.R() * 0.4, 8, 8, 0.3);
      D.spawn('chunk', c.x, c.y + 2.3, c.z, c.y, vx, vz, 0xf8dcc4, 0.6, 0.6, 0.12, 5, 11, 0.4);
      // the smaller dolls inside tumble out
      for (let i = 0; i < 3; i++) { const s = 0.55 - i * 0.12; D.spawn('ball', c.x, c.y + 1, c.z, c.y, vx * 0.6, vz * 0.6, [0xff4040, 0xffc020, 0x3a8ad8][i], s, s * 1.6, s, 6, 6, 0.45); }
      D.puff(c.x, c.y + 1.2, c.z, 90, [0xc8202a, 0xe8b030, 0xffffff, 0x2f8a3a], 9, 6, 7, 0.8, vx, vz);
    } },
    { name: 'AN ICE SCULPTURE', n: 2, R: 1.3, geo: scMos_iceSculpture(), col: '#9fe0ff',
      mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.15, emissive: 0x5ab8f0, emissiveIntensity: 0.35, transparent: true, opacity: 0.86 }),
      burst: (D, c, vx, vz) => {
        for (let i = 0; i < 18; i++) D.spawn('chunk', c.x, c.y + 0.5 + D.R() * 3, c.z, c.y, vx, vz, i % 2 ? 0xbfe8ff : 0x8fd0f8, 0.15 + D.R() * 0.3, 0.3 + D.R() * 0.6, 0.12 + D.R() * 0.2, 9, 9, 0.3);
        D.puff(c.x, c.y + 1.5, c.z, 140, [0xe8f8ff, 0xbfe8ff, 0xffffff], 11, 7, 6, 0.9, vx, vz);
      } },
    { name: 'A SAMOVAR STALL', n: 2, R: 1.6, geo: scMos_samovar().scale(1.25, 1.25, 1.25), col: '#ffc860', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 8; i++) D.spawn('chunk', c.x, c.y + 0.8, c.z, c.y, vx, vz, 0x7a4a26, 0.9 + D.R() * 0.6, 0.08, 0.15, 7, 7, 0.3);
      D.spawn('ball', c.x, c.y + 1.6, c.z, c.y, vx, vz, 0xd89a30, 0.8, 1.0, 0.8, 5, 10, 0.4);             // the samovar flies
      for (let i = 0; i < 5; i++) D.spawn('ring', c.x, c.y + 1.2, c.z, c.y, vx, vz, null, 0.5, 0.5, 0.5, 7, 8, 0.5);   // bubliki
      D.spawn('chunk', c.x, c.y + 1, c.z, c.y, vx, vz, 0xc8202a, 1.8, 0.04, 1.0, 4, 6, 0.1);
      D.puff(c.x, c.y + 1.2, c.z, 70, [0x8a4a1a, 0xb86a2a], 7, 5, 9, 0.5, vx, vz);                          // tea
      D.puff(c.x, c.y + 1.8, c.z, 50, [0xffffff, 0xf0f0f0], 3, 4, -0.5, 1.5, 0, 0);                         // steam
    } },
    { name: 'A FIREWOOD STACK', n: 2, R: 1.6, geo: scMos_firewood().scale(1.15, 1.15, 1.15), col: '#e0b070', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 12; i++) D.spawn('board', c.x, c.y + 0.4 + D.R() * 1.5, c.z, c.y, vx, vz, 0x6a4a30, 0.44, 0.44, 1.7, 8, 8, 0.35);
      for (let i = 0; i < 6; i++) D.spawn('chunk', c.x, c.y + 2, c.z, c.y, vx, vz, SN[i % 3], 0.4, 0.2, 0.4, 6, 7, 0.1);
      D.puff(c.x, c.y + 1, c.z, 80, [0xe0b880, 0xffffff, 0x8a6a48], 8, 6, 7, 0.9, vx, vz);
    } },
    { name: 'SNOWY CRATES', n: 2, R: 1.5, geo: scMos_crates(), col: '#d8b080', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 16; i++) D.spawn('chunk', c.x, c.y + 0.4 + D.R() * 1.5, c.z, c.y, vx, vz, i % 2 ? 0x8a6038 : 0x5e3e22, 1.0, 0.1, 0.2, 8, 8, 0.3);
      for (let i = 0; i < 6; i++) D.spawn('chunk', c.x, c.y + 1.8, c.z, c.y, vx, vz, SN[i % 3], 0.5, 0.18, 0.5, 6, 7, 0.1);
      D.puff(c.x, c.y + 1, c.z, 110, SN, 9, 6, 4, 1.5, vx, vz);
    } }
  ];
  const ballGeo = scMos_merge([[new THREE.SphereGeometry(0.5, 12, 8), 0xffffff, null]]);
  const ringGeo = scMos_merge([[new THREE.TorusGeometry(0.5, 0.2, 6, 12), 0xc88a40, null]]);
  const logGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 8).rotateX(Math.PI / 2);
  scMos_crashEngine(S, kinds, { seed: 1226, cue: 'mos', zoneTypes: ['nitro', 'ice', 'water', 'fire'], avoid: [[0.492, 35]],   // the tight bend at t 0.49 (a known off-road spot)
    ballGeo, ringGeo, boardGeo: logGeo, glow: 0.1, puffSize: 0.75 });
  return {
    colliders: S.col, crashables: S.crs,
    update(dt, time, focus) { for (const f of S.upd) f(dt, time, focus); },
    step(dt, cars, fx) { if (S.crStep) S.crStep(dt, cars, fx); },
    reset() { if (S.crReset) S.crReset(); }
  };
}

worldExtendScene('moscow_winter', { build: scMos_build });
