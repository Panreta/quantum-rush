// scene_mars.js: "Mars" (v6 scene). A human colony on Mars: rust desert, craters, a Valles-Marineris-style canyon run,
// habitat domes, solar fields, a landed rocket, a roving rover, dust devils, CO2 frost and a vented methane flare.
// Everything top-level is scMars_-prefixed (except the worldRegisterScene call).

const scMars_PTS = [[-205, 6, 150], [-205, 8, 0], [-195, 12, -110], [-140, 22, -200], [-60, 34, -226], [20, 44, -226], [110, 32, -226], [196, 14, -170], [225, 4, -70], [205, 2, 40], [150, 6, 140], [50, 14, 200], [-60, 10, 230], [-175, 6, 228]];
const scMars_CRESTS = [[0.350, 0.013, 3]];
const scMars_CANYON = [0.486, 0.730];          // t-range of the canyon run (walls on both sides)
const scMars_DEVIL_T = 0.826;                   // the dust devil that wanders across the south flat
const scMars_SUN = [-240, 120, -380];

// ---------- small helpers ----------
function scMars_rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0; let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function scMars_hash(a, b) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
function scMars_ss(a, b, v) { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); }
const scMars_Q = new THREE.Quaternion(), scMars_E = new THREE.Euler(), scMars_V = new THREE.Vector3(), scMars_S = new THREE.Vector3();
function scMars_M(x, y, z, rx, ry, rz, sx, sy, sz) {
  scMars_E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); scMars_Q.setFromEuler(scMars_E);
  scMars_V.set(x, y, z); scMars_S.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz);
  return new THREE.Matrix4().compose(scMars_V, scMars_Q, scMars_S);
}
// merge {g, m, c} parts into one non-indexed geometry with vertex colours
function scMars_merge(parts) {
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
function scMars_dot(api, inner, outer) { return api.glowTex(inner, outer); }

// ---------- textures ----------
function scMars_roadTex() {
  const c = world_canvas(128, 256), g = c.getContext('2d');
  g.fillStyle = '#6a3b27'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 2200; i++) {
    const r = 70 + Math.random() * 60 | 0;
    g.fillStyle = 'rgba(' + r + ',' + (r * 0.55 | 0) + ',' + (r * 0.38 | 0) + ',0.55)';
    g.fillRect(Math.random() * 128, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }
  // compacted wheel lanes (darker, smoother)
  g.fillStyle = 'rgba(40,20,12,0.22)';
  for (const x of [22, 44, 78, 100]) g.fillRect(x, 0, 9, 256);
  g.fillStyle = 'rgba(30,14,8,0.18)';
  for (let y = 0; y < 256; y += 6) for (const x of [24, 46, 80, 102]) g.fillRect(x, y, 5, 2); // tread marks
  g.fillStyle = 'rgba(235,215,180,0.55)'; g.fillRect(62, 30, 4, 70); g.fillRect(62, 158, 4, 70);
  g.fillStyle = 'rgba(230,200,160,0.25)'; g.fillRect(5, 0, 2, 256); g.fillRect(121, 0, 2, 256);
  return world_tex(c);
}
function scMars_frostTex() {
  const c = world_canvas(512, 256), g = c.getContext('2d');
  g.clearRect(0, 0, 512, 256);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512, y = Math.random() * 256, edge = Math.min(x, 512 - x) / 70;
    const a = Math.min(1, edge) * (0.25 + Math.random() * 0.5);
    g.fillStyle = 'rgba(245,250,255,' + a.toFixed(2) + ')';
    g.beginPath(); g.arc(x, y, 0.6 + Math.random() * 2.4, 0, 6.3); g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1;
  for (let i = 0; i < 260; i++) { // crystal feathers
    const x = 30 + Math.random() * 452, y = Math.random() * 256, a = Math.random() * 6.28, l = 4 + Math.random() * 12;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.moveTo(x, y); g.lineTo(x + Math.cos(a + 2.1) * l * 0.6, y + Math.sin(a + 2.1) * l * 0.6); g.stroke();
  }
  return world_tex(c);
}
function scMars_padTex() {
  const c = world_canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#8b8178'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) { const v = 110 + Math.random() * 40 | 0; g.fillStyle = 'rgba(' + v + ',' + (v - 8) + ',' + (v - 14) + ',0.35)'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const sc = g.createRadialGradient(128, 128, 10, 128, 128, 80); sc.addColorStop(0, 'rgba(20,14,10,0.85)'); sc.addColorStop(1, 'rgba(20,14,10,0)');
  g.fillStyle = sc; g.fillRect(0, 0, 256, 256); // engine scorch
  g.strokeStyle = '#e8e2d6'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 108, 0, 6.3); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 96, 0, 6.3); g.stroke();
  g.strokeStyle = '#e07020'; g.lineWidth = 5;
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; g.beginPath(); g.moveTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); g.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118); g.stroke(); }
  const t = world_tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function scMars_panelTex() {
  const c = world_canvas(64, 32), g = c.getContext('2d');
  g.fillStyle = '#16244e'; g.fillRect(0, 0, 64, 32);
  g.strokeStyle = '#7f8fb0'; g.lineWidth = 1;
  for (let x = 0; x <= 64; x += 8) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, 32); g.stroke(); }
  for (let y = 0; y <= 32; y += 8) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(64, y + 0.5); g.stroke(); }
  return world_tex(c);
}

// ---------- canyon walls (Valles Marineris run) ----------
function scMars_canyon(root, api, col) {
  const hw = api.TRACK.halfWidth + 2.4, rows = 150, [C0, C1] = scMars_CANYON;
  // profile: [lateral offset from the wall foot, height fraction of H, lateral jitter]
  const PROF = [[0, -0.06, 0], [1.0, 0.16, 0.6], [2.6, 0.38, 1.2], [5.5, 0.46, 1.4], [8.0, 0.52, 1.2], [10.0, 0.78, 1.4], [12.5, 1.0, 1.0], [17, 1.04, 2], [30, 1.0, 3], [44, 0.9, 3], [62, -1, 0]];
  const NC = PROF.length, pos = [], colr = [], idx = [];
  const cBand = [new THREE.Color(0x8e4326), new THREE.Color(0xb0643a), new THREE.Color(0x6b2f1c), new THREE.Color(0xc27a48), new THREE.Color(0x7d3a22)];
  const cTop = new THREE.Color(0xb5693c), tmp = new THREE.Color();
  for (const sd of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= rows; i++) {
      const u = i / rows, t = C0 + (C1 - C0) * u, s = api.trackSample(t);
      const env = scMars_ss(0, 0.13, u) * scMars_ss(0, 0.13, 1 - u);
      const H = (40 + 12 * Math.sin(u * 17 + sd * 2) + 8 * Math.sin(u * 41 + sd)) * env;
      const rx = -s.dz, rz = s.dx;
      for (let j = 0; j < NC; j++) {
        const pr = PROF[j], jit = (scMars_hash(i * 1.7 + sd * 5, j * 3.1) - 0.5) * 2 * pr[2] * (0.4 + env);
        let lat = hw + pr[0] + jit;
        if (j === NC - 1) lat = hw + 44 + Math.max(8, H * 1.1);
        lat *= sd;
        const x = s.x + rx * lat, z = s.z + rz * lat, gy = api.groundHeight(x, z);
        let y;
        if (j === 0) y = s.y - 1.2;
        else if (j === NC - 1) y = gy - 1.5;
        else {
          const hv = H * pr[1] * (1 + (scMars_hash(i * 0.37 + sd, j * 7.7) - 0.5) * 0.08);
          y = (s.y + hv) * env + (gy - 1.2) * (1 - env);
          if (j >= 7) { // plateau: never cover another part of the track
            const q = api.trackQuery(x, z); let dt = Math.abs(q.t - t); dt = Math.min(dt, 1 - dt);
            if (dt > 0.04 && q.dist < api.TRACK.halfWidth + 34) y = gy - 1.5;
          }
        }
        pos.push(x, y, z);
        const hf = H > 1 ? (y - s.y) / H : 0;
        const band = ((hf * 9 + scMars_hash(j, sd) * 0.4) | 0) % cBand.length;
        tmp.copy(cBand[(band + 5) % cBand.length]).lerp(cTop, j >= 6 ? 0.7 : 0);
        tmp.multiplyScalar(0.85 + 0.25 * scMars_hash(i * 0.11 + sd, j));
        colr.push(tmp.r, tmp.g, tmp.b);
      }
      if (env > 0.25 && i % 2 === 0 && i < rows) { // wall collider along the foot
        const s2 = api.trackSample(C0 + (C1 - C0) * (i + 2) / rows), L = sd * (hw + 0.6);
        col.push({ kind: 'seg', ax: s.x + rx * L, az: s.z + rz * L, bx: s2.x - s2.dz * L, bz: s2.z + s2.dx * L, r: 0.8, top: s.y + H * 0.5 });
      }
    }
    for (let i = 0; i < rows; i++) for (let j = 0; j < NC - 1; j++) {
      const a = base + i * NC + j, b = a + NC, c = a + 1, d = b + 1;
      if (sd > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx);
  const ng = g.toNonIndexed(); g.dispose(); ng.computeVertexNormals();
  const m = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0, flatShading: true }));
  m.castShadow = true; m.receiveShadow = true;
  root.add(m);
}

// ---------- craters (merged, vertex coloured) ----------
function scMars_craters(root, api, rnd) {
  const hw = api.TRACK.halfWidth;
  // [x, z, R, rim crater?]: the first one's rim carries the road over the crest (its rim rises to the road there)
  const cs = api.trackSample(scMars_CRESTS[0][0]), cn = [cs.dz, -cs.dx]; // left normal of the crest (outside the lap)
  const list = [[cs.x + cn[0] * 86, cs.z + cn[1] * 86, 80, true], [30, -20, 46], [-345, -110, 42], [320, 260, 52], [-90, 345, 36], [390, -310, 62], [-310, 330, 46],
    [110, 60, 18], [-20, 120, 14], [90, -150, 20], [-430, 120, 55], [460, 60, 40], [150, -400, 34], [-200, -420, 48], [-40, -170, 16], [60, 150, 22]];
  const PR = [[0, 0.42], [0.14, 0.08], [0.55, 0], [0.78, 0.42], [0.93, 1], [1.04, 0.88], [1.3, 0.34], [1.7, 0]];
  const PC = [0x6e3622, 0x5a2a1a, 0x5e2c1c, 0x8a4428, 0xd89462, 0xc47a48, 0xb06438, 0xaa5a32];
  const SEG = 48, pos = [], colr = [], idx = [], c = new THREE.Color(), out = [], vd = [];
  let base = 0;
  for (const [cx, cz, R, rim] of list) {
    const hR = R * (rim ? 0.17 : 0.15), peak = R > 40;
    for (let j = 0; j < PR.length; j++) for (let k = 0; k <= SEG; k++) {
      const a = k / SEG * Math.PI * 2, r = PR[j][0] * R * (1 + 0.05 * Math.sin(a * 5 + cx)), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
      const q = api.trackQuery(x, z), att = scMars_ss(hw + 5, hw + 23, q.dist), gh = api.groundHeight(x, z);
      let h = PR[j][1] * hR * (j === 0 ? 1 : 0.85 + 0.3 * scMars_hash(k, cx)); if (j === 0 && !peak) h = 0;
      let y = gh + 0.25 * att + h * att;
      const rs = rim ? api.trackSample(q.t) : null;
      if (rim && j >= 3 && j <= 6 && q.dist > hw + 3 && r < Math.hypot(rs.x - cx, rs.z - cz)) { // rim ridge climbs to the road crest
        const lift = q.y - 1.2 - 0.32 * Math.max(0, q.dist - hw - 5);
        y = Math.max(y, gh + (lift - gh) * PR[j][1] * 1.0);
      }
      pos.push(x, y, z); vd.push(q.dist);
      c.set(PC[j]).multiplyScalar(0.9 + 0.2 * scMars_hash(k * 0.3, j + cz)); colr.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < PR.length - 1; j++) for (let k = 0; k < SEG; k++) {
      const a = base + j * (SEG + 1) + k, b = a + SEG + 1;
      for (const tri of [[a, a + 1, b], [a + 1, b + 1, b]]) { // never cover the road
        if (Math.min(vd[tri[0]], vd[tri[1]], vd[tri[2]]) < hw + 1.5) continue;
        const mx = (pos[tri[0] * 3] + pos[tri[1] * 3] + pos[tri[2] * 3]) / 3, mz = (pos[tri[0] * 3 + 2] + pos[tri[1] * 3 + 2] + pos[tri[2] * 3 + 2]) / 3;
        if (api.trackQuery(mx, mz).dist < hw + 2) continue;
        idx.push(tri[0], tri[1], tri[2]);
      }
    }
    base += PR.length * (SEG + 1);
    out.push({ x: cx, z: cz, R });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, api.polyOff(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.98, metalness: 0 }), 1));
  m.receiveShadow = true; root.add(m);
  return out;
}

// ---------- mesas and buttes on the horizon (merged, stratified) ----------
function scMars_mesas(root, api, rnd, avoid) {
  const parts = [], bands = [0x9a4a2a, 0xb8693c, 0x7a3620, 0xc98250, 0x8a4228, 0xa65a34];
  let n = 0, tries = 0;
  const placed = [];
  while (n < 16 && tries++ < 400) {
    const a = rnd() * 6.283, d = 330 + rnd() * 260, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const R = 22 + rnd() * 45, H = 24 + rnd() * 40;
    const q = api.trackQuery(x, z);
    if (q.dist < R + 90) continue;
    if (placed.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + R + 30)) continue;
    if (avoid.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2] + R)) continue;
    placed.push([x, z, R]); n++;
    let gy = 1e9; for (let k = 0; k < 8; k++) gy = Math.min(gy, api.groundHeight(x + Math.cos(k * 0.785) * R, z + Math.sin(k * 0.785) * R));
    const tiers = rnd() < 0.4 ? 2 : 1;
    for (let tr = 0; tr < tiers; tr++) {
      const rr = tr ? R * (0.45 + rnd() * 0.15) : R, hh = tr ? H * 0.45 : H, y0 = gy - 4 + (tr ? H - 1 : 0);
      const g = new THREE.CylinderGeometry(rr * 0.82, rr * 1.12, hh + 4, 18, 6), p = g.attributes.position;
      const cols = new Float32Array(p.count * 3), c = new THREE.Color(), seed = x * 0.1 + tr;
      for (let i = 0; i < p.count; i++) {
        const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i), ang = Math.atan2(vz, vx), rad = Math.hypot(vx, vz);
        const k = rad > 0.01 ? 1 + 0.16 * Math.sin(ang * 3 + seed) + 0.09 * Math.sin(ang * 7 + seed * 2) + 0.06 * (scMars_hash(Math.round(ang * 30), Math.round(vy)) - 0.5) : 1;
        p.setXYZ(i, vx * k, vy, vz * k);
        const hf = (vy + (hh + 4) / 2) / (hh + 4);
        c.set(bands[((hf * 7 + seed) | 0) % bands.length]);
        if (vy > (hh + 4) / 2 - 0.01) c.set(0xb06a40);
        cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      }
      g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      parts.push({ g, m: scMars_M(x, y0 + (hh + 4) / 2, z, 0, rnd() * 6.28, 0) });
    }
  }
  // merge keeping each part's own vertex colours
  let cnt = 0; const gs = parts.map(p => { const g = p.g.toNonIndexed(); p.g.dispose(); g.applyMatrix4(p.m); cnt += g.attributes.position.count; return g; });
  const P = new Float32Array(cnt * 3), C = new Float32Array(cnt * 3); let o = 0;
  for (const g of gs) { P.set(g.attributes.position.array, o); C.set(g.attributes.color.array, o); o += g.attributes.position.array.length; g.dispose(); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(P, 3)); mg.setAttribute('color', new THREE.BufferAttribute(C, 3)); mg.computeVertexNormals();
  const m = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, flatShading: true }));
  m.receiveShadow = true; root.add(m);
}

// ---------- boulders (instanced) ----------
function scMars_boulders(root, api, rnd, col, craters) {
  const geo = new THREE.IcosahedronGeometry(1, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const k = 0.75 + 0.5 * scMars_hash(p.getX(i) * 3 + p.getZ(i), p.getY(i) * 5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.75, p.getZ(i) * k); }
  const ng = geo.toNonIndexed(); geo.dispose(); ng.computeVertexNormals();
  const N = 900, mesh = new THREE.InstancedMesh(ng, new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: true }), N);
  const c = new THREE.Color(), cols = [0x5a2a1a, 0x6e3420, 0x7d4026, 0x4a2418, 0x8a4a2c];
  let n = 0, tries = 0;
  while (n < N && tries++ < 6000) {
    let x, z, s;
    const r = rnd();
    if (r < 0.45) { // near the road edges: speed sensation
      const t = rnd(), sd = rnd() < 0.5 ? -1 : 1, lat = sd * (api.TRACK.halfWidth + 6 + rnd() * 30), tr = api.trackSample(t);
      x = tr.x - tr.dz * lat; z = tr.z + tr.dx * lat; s = 0.3 + Math.pow(rnd(), 2.5) * 2.6;
    } else if (r < 0.6) { // around crater rims
      const cr = craters[(rnd() * craters.length) | 0], a = rnd() * 6.28, d = cr.R * (0.9 + rnd() * 0.8);
      x = cr.x + Math.cos(a) * d; z = cr.z + Math.sin(a) * d; s = 0.4 + Math.pow(rnd(), 2) * 3;
    } else { x = (rnd() - 0.5) * 1100; z = (rnd() - 0.5) * 1100; s = 0.5 + Math.pow(rnd(), 3) * 6; }
    const q = api.trackQuery(x, z);
    if (q.dist < api.TRACK.halfWidth + 5 + s) continue;
    let tt = q.t; if (tt > scMars_CANYON[0] - 0.01 && tt < scMars_CANYON[1] + 0.01 && q.dist < api.TRACK.halfWidth + 50) continue; // inside the canyon walls
    const y = api.groundHeight(x, z) - s * 0.42;
    mesh.setMatrixAt(n, scMars_M(x, y, z, rnd() * 0.4, rnd() * 6.28, rnd() * 0.4, s * (0.8 + rnd() * 0.5), s, s * (0.8 + rnd() * 0.5)));
    mesh.setColorAt(n, c.set(cols[(rnd() * cols.length) | 0]));
    if (s > 1.3 && q.dist < api.TRACK.halfWidth + 34) col.push({ kind: 'circle', x, z, r: s * 0.95, top: y + s * 1.4 });
    n++;
  }
  mesh.count = n; mesh.castShadow = true; mesh.receiveShadow = true;
  root.add(mesh);
}

// ---------- the colony ----------
function scMars_colony(root, api, rnd, col, S) {
  const P = [], G = [], M = []; // opaque (vertex colour), glow (unlit), metal (rocket)
  const gy = (x, z, r) => { // flat foundation: highest ground under the footprint
    let h = -1e9; for (let k = 0; k < 7; k++) { const a = k * 0.9; h = Math.max(h, api.groundHeight(x + Math.cos(a) * r * (k ? 1 : 0), z + Math.sin(a) * r * (k ? 1 : 0))); } return h;
  };
  const WHITE = 0xe9e4da, GREY = 0x8d8a86, DARK = 0x3a3634, ORANGE = 0xe0701c, GLOW = 0xffc678;
  const beacons = [];
  // --- habitat domes ---
  const domes = [];
  const C = S.colony; // centre
  const DS = [[0, 0, 13, 0], [29, -10, 9, 0], [24, 22, 10, 1], [-25, 14, 8, 0], [-20, -22, 9, 0], [2, 30, 7, 0]];
  for (const [ox, oz, R, green] of DS) {
    const x = C[0] + ox, z = C[1] + oz, y = gy(x, z, R);
    domes.push({ x, z, y, R });
    P.push({ g: new THREE.CylinderGeometry(R + 0.4, R + 4.5, 9, 28), m: scMars_M(x, y - 3.6, z), c: 0x9a5434 }); // regolith shielding berm
    P.push({ g: new THREE.CylinderGeometry(R + 0.2, R + 0.4, 1.2, 28), m: scMars_M(x, y + 1.0, z), c: GREY });
    if (!green) P.push({ g: new THREE.SphereGeometry(R, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), m: scMars_M(x, y + 0.8, z, 0, 0, 0, 1, 0.82, 1), c: WHITE });
    for (let k = 0; k < 6; k++) { // structural ribs
      const a = k * Math.PI / 3;
      P.push({ g: new THREE.TorusGeometry(R + 0.05, 0.16, 4, 20, Math.PI), m: scMars_M(x, y + 0.8, z, 0, a, 0, 1, 0.82, 1), c: 0xc9c2b4 });
    }
    G.push({ g: new THREE.CylinderGeometry(R * 0.985, R * 0.995, 0.9, 28, 1, true), m: scMars_M(x, y + 2.2, z), c: GLOW }); // window band
    P.push({ g: new THREE.BoxGeometry(3, 3.4, 4), m: scMars_M(x + R, y + 2.4, z, 0, 0, 0), c: 0xd8d2c6 }); // airlock
    G.push({ g: new THREE.BoxGeometry(0.2, 2.2, 1.6), m: scMars_M(x + R + 1.55, y + 2.2, z), c: 0xffe0a0 });
    if (green) S.green = { x, y: y + 0.8, z, R };
    beacons.push([x, y + 0.8 + R * 0.82 + 0.8, z, 0xff3a2a]);
    col.push({ kind: 'circle', x, z, r: R + 1.4, top: y + R });
  }
  // connecting tubes
  for (let k = 1; k < domes.length; k++) {
    const a = domes[0], b = domes[k], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), L = d - a.R - b.R;
    if (L < 1) continue;
    const mx = a.x + dx / d * (a.R + L / 2), mz = a.z + dz / d * (a.R + L / 2), yy = Math.max(a.y, b.y) + 1.8;
    P.push({ g: new THREE.CylinderGeometry(1.6, 1.6, L + 2, 12), m: scMars_M(mx, yy, mz, Math.PI / 2, Math.atan2(dx, dz), 0), c: 0xd6d0c4 });
    for (let q = 0; q < 3; q++) G.push({ g: new THREE.BoxGeometry(0.3, 0.5, 0.9), m: scMars_M(mx + dz / d * 1.6, yy + 0.3, mz - dx / d * 1.6, 0, Math.atan2(dx, dz), 0).multiply(new THREE.Matrix4().makeTranslation(0, 0, (q - 1) * L / 3.5)), c: GLOW });
  }
  // greenhouse dome: glass + glowing plant rows inside
  if (S.green) {
    const g = S.green;
    for (let r = -3; r <= 3; r++) G.push({ g: new THREE.BoxGeometry(1.2, 1.1, Math.sqrt(Math.max(1, g.R * g.R - (r * 2.4) * (r * 2.4))) * 1.6), m: scMars_M(g.x + r * 2.4, g.y + 0.6, g.z), c: 0x58d870 });
    const glass = new THREE.Mesh(new THREE.SphereGeometry(g.R, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xbfe8d8, emissive: 0x2a6a40, emissiveIntensity: 0.6, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.38, depthWrite: false }));
    glass.position.set(g.x, g.y, g.z); glass.scale.set(1, 0.82, 1); root.add(glass);
  }
  // --- solar panel fields (instanced) ---
  const fields = S.solar, sunYaw = Math.atan2(scMars_SUN[0], scMars_SUN[2]);
  const nPan = fields.length * 48;
  const pan = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 0.1, 2.2), new THREE.MeshStandardMaterial({ map: scMars_panelTex(), color: 0xffffff, roughness: 0.25, metalness: 0.7, emissive: 0x0a1430, emissiveIntensity: 0.6 }), nPan);
  let np = 0;
  for (const [fx, fz] of fields) for (let r = 0; r < 6; r++) for (let k = 0; k < 8; k++) {
    const lx = (k - 3.5) * 4.8, lz = (r - 2.5) * 4.6, cs = Math.cos(sunYaw), sn = Math.sin(sunYaw);
    const x = fx + lx * cs + lz * sn, z = fz - lx * sn + lz * cs, y = api.groundHeight(x, z);
    if (api.trackQuery(x, z).dist < api.TRACK.halfWidth + 7) continue;
    pan.setMatrixAt(np++, scMars_M(x, y + 1.7, z, -0.55, sunYaw + Math.PI, 0));
    P.push({ g: new THREE.CylinderGeometry(0.1, 0.12, 1.8, 5), m: scMars_M(x, y + 0.8, z), c: GREY });
  }
  pan.count = np; pan.castShadow = true; root.add(pan);
  // --- antennas + radio dishes ---
  for (const [ax, az, h] of S.masts) {
    const y = api.groundHeight(ax, az);
    for (let k = 0; k < 3; k++) { const a = k * 2.094; P.push({ g: new THREE.CylinderGeometry(0.12, 0.2, h, 4), m: scMars_M(ax + Math.cos(a) * 0.7, y + h / 2, az + Math.sin(a) * 0.7), c: 0xcac4ba }); }
    for (let q = 2; q < h; q += 3) P.push({ g: new THREE.TorusGeometry(0.75, 0.06, 3, 6), m: scMars_M(ax, y + q, az, Math.PI / 2, 0, 0), c: 0xcac4ba });
    P.push({ g: new THREE.CylinderGeometry(0.05, 0.05, 5, 4), m: scMars_M(ax, y + h + 2.5, az), c: 0xe6e0d6 });
    beacons.push([ax, y + h + 5.2, az, 0xff2a20]);
    col.push({ kind: 'circle', x: ax, z: az, r: 1.4, top: y + h });
  }
  const dish = new THREE.SphereGeometry(7, 20, 6, 0, Math.PI * 2, 0, 0.75);
  for (const [dx, dz] of S.dishes) {
    const y = api.groundHeight(dx, dz);
    P.push({ g: new THREE.CylinderGeometry(0.8, 1.4, 8, 8), m: scMars_M(dx, y + 4, dz), c: GREY });
    P.push({ g: new THREE.BoxGeometry(3, 1.6, 3), m: scMars_M(dx, y + 8.4, dz), c: 0xb9b2a6 });
    const dm = scMars_M(dx, y + 15.5, dz, -0.7, sunYaw + 0.5, 0, 1, 1, 1).multiply(new THREE.Matrix4().makeRotationX(Math.PI)); // bowl opens toward the sky
    P.push({ g: dish.clone(), m: dm, c: 0xe4ded2 });
    P.push({ g: new THREE.CylinderGeometry(0.15, 0.15, 7, 4), m: scMars_M(dx, y + 12.5, dz, -0.7, sunYaw + 0.5, 0), c: 0xb9b2a6 });
    col.push({ kind: 'circle', x: dx, z: dz, r: 2, top: y + 9 });
  }
  dish.dispose();
  // --- landing pad + landed rocket + service tower ---
  {
    const [px, pz] = S.pad, y = gy(px, pz, 26), R = 26;
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 4, 20, 48), [
      new THREE.MeshStandardMaterial({ color: 0x8e5e44, roughness: 0.95 }),
      new THREE.MeshStandardMaterial({ map: scMars_padTex(), roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x8b8178, roughness: 0.9 })]);
    pad.position.set(px, y - 9.8, pz); pad.receiveShadow = true; root.add(pad);
    for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; beacons.push([px + Math.cos(a) * (R - 0.6), y + 0.45, pz + Math.sin(a) * (R - 0.6), k % 2 ? 0x8ad4ff : 0xffffff]); }
    // rocket: stainless body, dark heat-shield half, ogive nose, fins and legs
    const rx = px, rz = pz, yb = y + 0.2, RR = 4.6, BH = 40;
    M.push({ g: new THREE.CylinderGeometry(RR, RR, BH, 28, 6), m: scMars_M(rx, yb + 3.2 + BH / 2, rz), c: 0xd9dcdf });
    M.push({ g: new THREE.CylinderGeometry(RR + 0.05, RR + 0.05, BH - 0.5, 28, 1, true, 0, Math.PI), m: scMars_M(rx, yb + 3.2 + BH / 2, rz, 0, 0, 0), c: 0x2a2826 });
    const nose = []; for (let k = 0; k <= 10; k++) { const u = k / 10; nose.push(new THREE.Vector2(RR * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.06 * u), u * 14)); }
    M.push({ g: new THREE.LatheGeometry(nose, 28), m: scMars_M(rx, yb + 3.2 + BH, rz), c: 0xdfe2e5 });
    M.push({ g: new THREE.CylinderGeometry(RR + 0.1, RR + 0.1, 1.2, 28), m: scMars_M(rx, yb + 3.2 + BH * 0.62, rz), c: 0x2a2a2a });
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + 0.4, cx = Math.cos(a), cz = Math.sin(a);
      M.push({ g: new THREE.BoxGeometry(0.4, 9, 4.5), m: scMars_M(rx + cx * (RR + 1.6), yb + 9, rz + cz * (RR + 1.6), 0, Math.PI / 2 - a, 0), c: 0x6a6d70 });
      M.push({ g: new THREE.BoxGeometry(0.3, 5, 3), m: scMars_M(rx + cx * (RR + 1.2), yb + 3.2 + BH - 2, rz + cz * (RR + 1.2), 0, Math.PI / 2 - a, 0), c: 0x6a6d70 });
      M.push({ g: new THREE.CylinderGeometry(0.35, 0.35, 8, 6), m: scMars_M(rx + cx * (RR + 1.8), yb + 3.4, rz + cz * (RR + 1.8), 0, -a, 0.55), c: 0x9a9da0 });
      M.push({ g: new THREE.CylinderGeometry(1.4, 1.6, 0.4, 10), m: scMars_M(rx + cx * (RR + 3.6), yb + 0.2, rz + cz * (RR + 3.6)), c: 0x6a6c6e });
    }
    for (let k = 0; k < 3; k++) { const a = k * 2.09; M.push({ g: new THREE.CylinderGeometry(0.9, 1.4, 2.6, 12, 1, true), m: scMars_M(rx + Math.cos(a) * 1.8, yb + 2.4, rz + Math.sin(a) * 1.8), c: 0x3a3836 }); }
    col.push({ kind: 'circle', x: rx, z: rz, r: RR + 2, top: yb + BH + 17 });
    // service tower
    const tx = px + 18, tz = pz - 12, TH = 50;
    for (const [ox, oz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) P.push({ g: new THREE.BoxGeometry(0.5, TH, 0.5), m: scMars_M(tx + ox, y + TH / 2, tz + oz), c: 0x58534e });
    for (let q = 3; q < TH; q += 4) {
      P.push({ g: new THREE.BoxGeometry(4.5, 0.3, 0.3), m: scMars_M(tx, y + q, tz - 2), c: 0x58534e }); P.push({ g: new THREE.BoxGeometry(4.5, 0.3, 0.3), m: scMars_M(tx, y + q, tz + 2), c: 0x58534e });
      P.push({ g: new THREE.BoxGeometry(0.3, 0.3, 4.5), m: scMars_M(tx - 2, y + q, tz), c: 0x58534e }); P.push({ g: new THREE.BoxGeometry(0.3, 0.3, 4.5), m: scMars_M(tx + 2, y + q, tz), c: 0x58534e });
      P.push({ g: new THREE.BoxGeometry(0.2, 5.6, 0.2), m: scMars_M(tx, y + q + 2, tz - 2, 0, 0, 0.73), c: 0x6a645e });
    }
    const arm = Math.hypot(tx - rx, tz - rz) - RR - 2.5, aa = Math.atan2(rx - tx, rz - tz);
    P.push({ g: new THREE.BoxGeometry(1.4, 1.4, arm), m: scMars_M(tx + Math.sin(aa) * (arm / 2 + 2), y + 38, tz + Math.cos(aa) * (arm / 2 + 2), 0, aa, 0), c: ORANGE });
    beacons.push([tx, y + TH + 1, tz, 0xff2a20]);
    col.push({ kind: 'circle', x: tx, z: tz, r: 3.4, top: y + TH });
  }
  // --- start gantry over the grid ---
  {
    const s = api.trackSample(0.004), ang = Math.atan2(s.dx, s.dz), rx = -s.dz, rz = s.dx, H = 10, GW = api.TRACK.halfWidth + 4;
    for (const sd of [-1, 1]) {
      const x = s.x + rx * GW * sd, z = s.z + rz * GW * sd;
      P.push({ g: new THREE.BoxGeometry(1.4, H, 1.4), m: scMars_M(x, s.y + H / 2, z, 0, ang, 0), c: WHITE });
      P.push({ g: new THREE.BoxGeometry(2.4, 1.2, 2.4), m: scMars_M(x, s.y + 0.6, z, 0, ang, 0), c: DARK });
      col.push({ kind: 'circle', x, z, r: 1.2, top: s.y + H });
    }
    P.push({ g: new THREE.BoxGeometry(GW * 2 + 2, 1.6, 1.6), m: scMars_M(s.x, s.y + H, s.z, 0, ang, 0), c: WHITE });
    P.push({ g: new THREE.BoxGeometry(GW * 2 + 2.2, 0.35, 1.7), m: scMars_M(s.x, s.y + H - 0.4, s.z, 0, ang, 0), c: ORANGE });
    for (let k = 0; k < 5; k++) G.push({ g: new THREE.BoxGeometry(1.6, 0.8, 0.2), m: scMars_M(s.x + rx * (k - 2) * 3.2, s.y + H + 0.2, s.z + rz * (k - 2) * 3.2, 0, ang, 0).multiply(new THREE.Matrix4().makeTranslation(0, 0, -0.85)), c: k === 2 ? 0x8ad4ff : 0xffb050 });
  }
  // --- colony lamp posts along the access road ---
  for (let k = 0; k < 8; k++) {
    const s = api.trackSample(0.03 + k * 0.012), lat = api.TRACK.halfWidth + 5, x = s.x - s.dz * lat, z = s.z + s.dx * lat, y = api.groundHeight(x, z);
    P.push({ g: new THREE.CylinderGeometry(0.15, 0.2, 6, 5), m: scMars_M(x, y + 3, z), c: GREY });
    beacons.push([x, y + 6.2, z, 0xffd090]);
  }
  // build the merged meshes
  const op = new THREE.Mesh(scMars_merge(P), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }));
  op.castShadow = true; op.receiveShadow = true; root.add(op);
  const gl = new THREE.Mesh(scMars_merge(G), new THREE.MeshBasicMaterial({ vertexColors: true }));
  root.add(gl);
  const mt = new THREE.Mesh(scMars_merge(M), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.35 }));
  mt.castShadow = true; root.add(mt);
  // beacon lights (one Points object)
  const bp = new Float32Array(beacons.length * 3), bc = new Float32Array(beacons.length * 3), cc = new THREE.Color();
  beacons.forEach((b, i) => { bp[i * 3] = b[0]; bp[i * 3 + 1] = b[1]; bp[i * 3 + 2] = b[2]; cc.set(b[3]); bc[i * 3] = cc.r; bc[i * 3 + 1] = cc.g; bc[i * 3 + 2] = cc.b; });
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  const bm = new THREE.PointsMaterial({ size: 3.2, map: scMars_dot(api, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)'), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  root.add(new THREE.Points(bg, bm));
  return bm;
}

// ---------- the rover (drives a loop around the colony) ----------
function scMars_rover(root, api, S, col) {
  const P = [];
  P.push({ g: new THREE.BoxGeometry(2.6, 0.9, 3.8), m: scMars_M(0, 1.45, 0), c: 0xe8e3d8 });
  P.push({ g: new THREE.BoxGeometry(3.0, 0.12, 3.4), m: scMars_M(0, 2.0, -0.3), c: 0x1c2a52 });
  P.push({ g: new THREE.CylinderGeometry(0.1, 0.12, 1.9, 6), m: scMars_M(0.8, 2.9, 1.4), c: 0xcac4ba });
  P.push({ g: new THREE.BoxGeometry(0.7, 0.45, 0.4), m: scMars_M(0.8, 3.9, 1.5), c: 0xd8d2c6 });
  P.push({ g: new THREE.BoxGeometry(2.8, 0.25, 0.25), m: scMars_M(0, 1.0, 1.25), c: 0x6a6662 });
  P.push({ g: new THREE.BoxGeometry(2.8, 0.25, 0.25), m: scMars_M(0, 1.0, -1.25), c: 0x6a6662 });
  P.push({ g: new THREE.CylinderGeometry(0.05, 0.05, 1.6, 4), m: scMars_M(-0.9, 2.8, -1.4), c: 0xcac4ba });
  P.push({ g: new THREE.CircleGeometry(0.45, 10), m: scMars_M(-0.9, 3.6, -1.4, -1.2, 0.4, 0), c: 0xe0dcd2 });
  P.push({ g: new THREE.BoxGeometry(2.2, 0.6, 0.8), m: scMars_M(0, 1.9, 1.7), c: 0xe0701c });
  const body = new THREE.Mesh(scMars_merge(P), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }));
  body.castShadow = true;
  const grp = new THREE.Group(); grp.add(body); grp.scale.setScalar(1.3); root.add(grp);
  const wg = new THREE.CylinderGeometry(0.55, 0.55, 0.45, 12); wg.rotateZ(Math.PI / 2);
  const wheels = new THREE.InstancedMesh(wg, new THREE.MeshStandardMaterial({ color: 0x3a3836, roughness: 0.9 }), 6);
  wheels.frustumCulled = false; root.add(wheels);
  const WP = [[-1.55, -1.4], [1.55, -1.4], [-1.55, 0], [1.55, 0], [-1.55, 1.4], [1.55, 1.4]];
  const c = { kind: 'circle', x: 0, z: 0, r: 3, top: 0, moving: true }; col.push(c);
  const [cx, cz] = S.colony, ra = S.roverR[0], rb = S.roverR[1], L = Math.PI * (ra + rb);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1.3, 1.3, 1.3);
  let d = 0, spin = 0, yawS = 0;
  return function (dt) {
    d += dt * 4.2; spin += dt * 4.2 / 0.7;
    const a = d / L * Math.PI * 2, x = cx + Math.cos(a) * ra, z = cz + Math.sin(a) * rb;
    const x2 = cx + Math.cos(a + 0.03) * ra, z2 = cz + Math.sin(a + 0.03) * rb;
    const yaw = Math.atan2(x2 - x, z2 - z), y = api.groundHeight(x, z);
    const yf = api.groundHeight(x + Math.sin(yaw) * 2.5, z + Math.cos(yaw) * 2.5), yr = api.groundHeight(x - Math.sin(yaw) * 2.5, z - Math.cos(yaw) * 2.5);
    yawS = yaw;
    grp.position.set(x, y, z); grp.rotation.set(0, 0, 0); e.set(Math.atan2(yr - yf, 5), yawS, 0, 'YXZ'); grp.quaternion.setFromEuler(e);
    for (let k = 0; k < 6; k++) {
      v.set(WP[k][0], 0.55, WP[k][1]).multiplyScalar(1.3).applyQuaternion(grp.quaternion).add(grp.position);
      e.set(spin, yawS, 0, 'YXZ'); q.setFromEuler(e); m4.compose(v, q, one); wheels.setMatrixAt(k, m4);
    }
    wheels.instanceMatrix.needsUpdate = true;
    c.x = x; c.z = z; c.top = y + 4.5;
  };
}

// ---------- methane plant + flare stack next to the fire zone ----------
function scMars_flare(root, api, col) {
  const fz = api.zones.find(z => z.type === 'fire'); if (!fz) return null;
  const tm = (fz.t0 + fz.t1) / 2, s = api.trackSample(tm), rx = -s.dz, rz = s.dx, side = fz.l0 < 0 ? -1 : 1;
  const P = [], fl = [], hw = api.TRACK.halfWidth;
  const sx = s.x + rx * (hw + 15) * side, sz = s.z + rz * (hw + 15) * side, sy = api.groundHeight(sx, sz), H = 22;
  P.push({ g: new THREE.CylinderGeometry(0.7, 1.0, H, 10), m: scMars_M(sx, sy + H / 2, sz), c: 0x9a948c });
  for (let q = 4; q < H; q += 5) P.push({ g: new THREE.CylinderGeometry(1.15, 1.15, 0.6, 10), m: scMars_M(sx, sy + q, sz), c: 0xd06a20 });
  fl.push({ x: sx, y: sy + H, z: sz, k: 2.6 });
  for (let k = 0; k < 3; k++) { // spherical tanks
    const ox = s.x + rx * (hw + 29 + k * 11) * side + s.dx * (k - 1) * 9, oz = s.z + rz * (hw + 29 + k * 11) * side + s.dz * (k - 1) * 9, oy = api.groundHeight(ox, oz);
    P.push({ g: new THREE.SphereGeometry(5, 16, 10), m: scMars_M(ox, oy + 7, oz), c: 0xe6e1d6 });
    for (let j = 0; j < 4; j++) P.push({ g: new THREE.CylinderGeometry(0.25, 0.25, 5, 4), m: scMars_M(ox + Math.cos(j * 1.57) * 3.6, oy + 2.5, oz + Math.sin(j * 1.57) * 3.6), c: 0x7a746c });
    col.push({ kind: 'circle', x: ox, z: oz, r: 5.2, top: oy + 12 });
  }
  col.push({ kind: 'circle', x: sx, z: sz, r: 1.4, top: sy + H });
  for (let k = 0; k < 5; k++) { // small vent pipes along the road edge
    const t = fz.t0 + (fz.t1 - fz.t0) * (k + 0.5) / 5, v = api.trackSample(t), L = (hw + 2.8) * side;
    const x = v.x - v.dz * L, z = v.z + v.dx * L, y = api.groundHeight(x, z);
    P.push({ g: new THREE.CylinderGeometry(0.35, 0.45, 2.2, 8), m: scMars_M(x, y + 1.1, z), c: 0x6f6a64 });
    fl.push({ x, y: y + 2.2, z, k: 0.8 });
  }
  const m = new THREE.Mesh(scMars_merge(P), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.3 }));
  m.castShadow = true; root.add(m);
  const fgeo = new THREE.ConeGeometry(1, 3, 8, 1, true); fgeo.translate(0, 1.5, 0);
  const flames = new THREE.InstancedMesh(fgeo, new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), fl.length * 2);
  flames.frustumCulled = false; root.add(flames);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: api.glowTex('rgba(255,190,110,0.9)', 'rgba(255,120,40,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.set(sx, sy + H + 3, sz); glow.scale.set(16, 16, 1); root.add(glow);
  return function (time) {
    let i = 0;
    for (let k = 0; k < fl.length; k++) {
      const f = fl[k];
      for (let j = 0; j < 2; j++, i++) {
        const w = Math.sin(time * (9 + j * 4) + k * 2.3) * 0.5 + 0.5, h = f.k * (0.8 + 0.6 * w) * (j ? 0.6 : 1), r = f.k * (j ? 0.35 : 0.55);
        flames.setMatrixAt(i, scMars_M(f.x, f.y, f.z, 0.08 * Math.sin(time * 3 + k), time * (j ? -2 : 2), 0, r, h, r));
      }
    }
    flames.instanceMatrix.needsUpdate = true;
    glow.material.opacity = 0.6 + 0.3 * Math.sin(time * 11) * Math.sin(time * 7.3);
  };
}

// ---------- CO2 frost on the ice zones ----------
function scMars_frost(root, api) {
  root.traverse(o => { // whiten this world's (shared) ice material: dry-ice frost instead of blue water ice
    if (o.isMesh && o.material && o.material.isMeshPhysicalMaterial && o.material.clearcoat > 0.5) {
      o.material.color.set(0xf2f6ff); o.material.emissive.set(0x6a7888); o.material.opacity = 0.86;
    }
  });
  const tex = scMars_frostTex();
  const mat = api.polyOff(new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.5, color: 0xffffff, emissive: 0x8090a0, emissiveIntensity: 0.25 }), 5);
  for (const z of api.zones) {
    if (z.type !== 'ice') continue;
    const len = (z.t1 - z.t0) * api.TRACK.length, pad = 6 / api.TRACK.length;
    root.add(new THREE.Mesh(api.strip(z.t0 - pad, z.t1 + pad, -api.TRACK.halfWidth - 6, api.TRACK.halfWidth + 6, 0.09, Math.ceil(len / 2) + 6, 17), mat));
  }
}

// ---------- dust devils + blowing dust ----------
function scMars_dust(root, api, rnd) {
  const ND = 5, PER = 260, N = ND * PER;
  const pos = new Float32Array(N * 3), ph = new Float32Array(N), hh = new Float32Array(N);
  for (let i = 0; i < N; i++) { ph[i] = rnd() * 6.283; hh[i] = Math.pow(rnd(), 1.4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 2.6, map: api.glowTex('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'), color: 0xc88a60, transparent: true, opacity: 0.6, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; root.add(pts);
  // devil paths: [cx, cz, ax, az, speed, height, phase]; devil 0 wanders across the south flat (a hazard)
  const s = api.trackSample(scMars_DEVIL_T);
  const devils = [
    { cx: s.x, cz: s.z, ax: -s.dz * (api.TRACK.halfWidth + 31), az: s.dx * (api.TRACK.halfWidth + 31), bx: s.dx * 10, bz: s.dz * 10, sp: 0.21, H: 46, ph: 0.4, hz: true },
    { cx: 60, cz: 20, ax: 60, az: 30, bx: -20, bz: 40, sp: 0.07, H: 70, ph: 1 },
    { cx: -330, cz: 40, ax: 40, az: 90, bx: 30, bz: -20, sp: 0.06, H: 60, ph: 2 },
    { cx: 340, cz: -80, ax: 30, az: 80, bx: 40, bz: 10, sp: 0.05, H: 80, ph: 3 },
    { cx: 20, cz: 330, ax: 90, az: 20, bx: 10, bz: 30, sp: 0.06, H: 55, ph: 4 }
  ];
  for (const d of devils) { d.x = d.cx; d.z = d.cz; d.y = 0; }
  // blowing dust near the camera
  const NB = 900, BX = 260, BY = 36, BZ = 260;
  const bb = new Float32Array(NB * 3), bpos = new Float32Array(NB * 3);
  for (let i = 0; i < NB; i++) { bb[i * 3] = rnd() * BX; bb[i * 3 + 1] = Math.pow(rnd(), 2) * BY; bb[i * 3 + 2] = rnd() * BZ; }
  const bgeo = new THREE.BufferGeometry(); bgeo.setAttribute('position', new THREE.BufferAttribute(bpos, 3));
  const bpts = new THREE.Points(bgeo, new THREE.PointsMaterial({ size: 0.8, map: mat.map, color: 0xd9a07a, transparent: true, opacity: 0.45, depthWrite: false }));
  bpts.frustumCulled = false; root.add(bpts);
  const fc = { x: 0, y: 10, z: 0 }, wrap = (v, m) => ((v % m) + m) % m;
  return {
    devils,
    update(dt, clock, time, f) {
      let i = 0;
      for (const d of devils) {
        const a = clock * d.sp + d.ph;
        d.x = d.cx + d.ax * Math.sin(a) + d.bx * Math.sin(a * 2.3 + 1);
        d.z = d.cz + d.az * Math.sin(a) + d.bz * Math.sin(a * 2.3 + 1);
        d.y = api.groundHeight(d.x, d.z);
        const lean = 0.12 * Math.sin(time * 0.7 + d.ph);
        for (let k = 0; k < PER; k++, i++) {
          const h = hh[i] * d.H, r = 0.8 + h * 0.16 + 1.4 * Math.pow(hh[i], 4) * 6, ang = ph[i] + time * (5.5 - hh[i] * 3) + h * 0.12;
          const wob = Math.sin(time * 1.3 + h * 0.08 + d.ph) * h * 0.08;
          pos[i * 3] = d.x + Math.cos(ang) * r + h * lean + wob;
          pos[i * 3 + 1] = d.y + h + 0.3;
          pos[i * 3 + 2] = d.z + Math.sin(ang) * r + wob * 0.6;
        }
      }
      g.attributes.position.needsUpdate = true;
      if (f) { fc.x = f.x; fc.y = f.y; fc.z = f.z; }
      bpts.position.set(fc.x, fc.y - 4, fc.z);
      for (let j = 0; j < NB; j++) {
        const o = j * 3;
        bpos[o] = wrap(bb[o] + time * 18 + Math.sin(time * 2 + j) * 1.5 - fc.x, BX) - BX / 2;
        bpos[o + 1] = bb[o + 1] + Math.sin(time * 3 + j * 0.7) * 0.6;
        bpos[o + 2] = wrap(bb[o + 2] + time * 5 - fc.z, BZ) - BZ / 2;
      }
      bgeo.attributes.position.needsUpdate = true;
    }
  };
}

// ---------- sky: sun disc, Phobos, Deimos, Earth, first stars ----------
function scMars_sky(root, api, rnd) {
  const grp = new THREE.Group(); root.add(grp);
  const sd = new THREE.Vector3(scMars_SUN[0], scMars_SUN[1], scMars_SUN[2]).normalize();
  const spr = (map, col, sc, op, p) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: col, transparent: true, opacity: op, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(sc, sc, 1); s.position.copy(p); s.renderOrder = -8; grp.add(s); return s; };
  const soft = api.glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const core = api.glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const halo = spr(soft, 0x7fa6e8, 300, 0.75, sd.clone().multiplyScalar(880)); halo.material.blending = THREE.NormalBlending; // the blue Martian sunset halo
  spr(core, 0xf4f8ff, 46, 1.0, sd.clone().multiplyScalar(870));      // small, pale sun disc
  spr(core, 0xffffff, 22, 1.0, sd.clone().multiplyScalar(869));
  // Earth: a bright blue evening star above the sunset
  const ed = sd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.22); ed.y += 0.16; ed.normalize();
  spr(core, 0x7ab8ff, 16, 1.0, ed.clone().multiplyScalar(860)); spr(core, 0xdff0ff, 5, 1.0, ed.clone().multiplyScalar(859));
  // moons: lumpy, sunlit
  const moon = (r, seed) => {
    const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position, R = scMars_rng(seed), cr = [];
    for (let k = 0; k < 9; k++) cr.push([new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), 0.25 + R() * 0.35]);
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize(); let k = 1 + 0.12 * Math.sin(v.x * 5 + seed) * Math.cos(v.y * 4);
      for (const c of cr) { const d = v.distanceTo(c[0]); if (d < c[1]) k -= 0.08 * (1 - d / c[1]); }
      p.setXYZ(i, v.x * r * k * 1.25, v.y * r * k * 0.9, v.z * r * k);
    }
    g.computeVertexNormals(); return g;
  };
  const mm = new THREE.MeshLambertMaterial({ color: 0x8a7a6e, emissive: 0x8c766a, fog: false, transparent: true, opacity: 0.8 });
  const phobos = new THREE.Mesh(moon(15, 3), mm); phobos.position.set(300, 380, 720); phobos.rotation.set(0.4, 1, 0.2); grp.add(phobos);
  const deimos = new THREE.Mesh(moon(6, 9), mm); deimos.position.set(-160, 520, 640); grp.add(deimos);
  // faint first stars high up (dusk)
  const n = 260, sp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = rnd() * 6.283, e = 0.55 + rnd() * 1.0, r = 900; sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  grp.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfff2e6, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.55, fog: false, depthWrite: false })));
  return function (time, f) { if (f) grp.position.set(f.x, 0, f.z); phobos.rotation.y = time * 0.02; };
}

// ---------- safety barriers on the outside of fast bends and around the crest landing ----------
function scMars_safety(root, api, col) {
  const hw = api.TRACK.halfWidth, L = api.TRACK.length, ST = 3, N = Math.floor(L / ST), K = 4;
  const S = []; for (let i = 0; i < N; i++) S.push(api.trackSample(i / N));
  const mark = [new Uint8Array(N), new Uint8Array(N)]; // [left, right]
  const [C0, C1] = scMars_CANYON, cr = scMars_CRESTS[0];
  for (let i = 0; i < N; i++) {
    const a = S[(i - K + N) % N], c = S[(i + K) % N], cross = c.dz * a.dx - c.dx * a.dz;
    const ang = Math.asin(Math.max(-1, Math.min(1, cross))), R = (2 * K * ST) / Math.max(Math.abs(ang), 1e-6);
    const t = i / N;
    if (R < 150) for (let k = -5; k <= 5; k++) mark[cross > 0 ? 0 : 1][(i + k + N) % N] = 1;
    if (t > cr[0] - 0.015 && t < cr[0] + 0.08) { mark[0][i] = 1; mark[1][i] = 1; } // crest jump + landing
  }
  for (let i = 0; i < N; i++) { const t = i / N; if (t > C0 - 0.004 && t < C1 + 0.004) { mark[0][i] = 0; mark[1][i] = 0; } } // canyon walls already
  const PRO = [[0.4, -0.3], [0.7, 0.85], [1.9, 1.0], [2.3, -0.3]];
  const pos = [], colr = [], idx = [], cW = new THREE.Color(0xf2efe8), cO = new THREE.Color(0xe0661c);
  for (let sd = 0; sd < 2; sd++) {
    const sg = sd ? 1 : -1;
    let i = 0;
    while (i < N) {
      if (!mark[sd][i]) { i++; continue; }
      let j = i; while (j < N && mark[sd][j]) j++;
      const base = pos.length / 3;
      for (let k = i; k <= Math.min(j, N - 1); k++) {
        const s = S[k], rx = -s.dz, rz = s.dx, c = ((k >> 1) & 1) ? cO : cW;
        for (const [o, h] of PRO) { const l = sg * (hw + o); pos.push(s.x + rx * l, s.y + h, s.z + rz * l); colr.push(c.r, c.g, c.b); }
        if (k > i && (k - i) % 2 === 0) { // collider chain
          const p = S[k - 2], l = sg * (hw + 1.3);
          col.push({ kind: 'seg', ax: p.x - p.dz * l, az: p.z + p.dx * l, bx: s.x - s.dz * l, bz: s.z + s.dx * l, r: 0.6, top: Math.max(p.y, s.y) + 1.6 });
        }
      }
      const rows = Math.min(j, N - 1) - i;
      for (let r = 0; r < rows; r++) for (let q = 0; q < 3; q++) {
        const a = base + r * 4 + q, b = a + 4, c = a + 1, d = b + 1;
        if (sg > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      }
      i = j;
    }
  }
  if (!idx.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx); const ng = g.toNonIndexed(); g.dispose(); ng.computeVertexNormals();
  const m = new THREE.Mesh(ng, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true, emissive: 0x2a2420 }));
  m.receiveShadow = true; root.add(m);
}

// ---------- registration ----------
worldRegisterScene({
  id: 'mars', name: 'Mars', desc: 'Rust canyons, craters and a domed colony at dusk', sw: ['#b5603a', '#e3b27e', '#6f9cff', '#ece6da', '#5a2a1a'],
  pts: scMars_PTS,
  layout: {
    crests: scMars_CRESTS,
    zones: [
      { type: 'nitro', t0: 0.050, t1: 0.064, l0: -6, l1: 6 },
      { type: 'nitro', t0: 0.205, t1: 0.219, l0: -6, l1: 6 },
      { type: 'nitro', t0: 0.320, t1: 0.332, l0: -6, l1: 6 },
      { type: 'nitro', t0: 0.545, t1: 0.559, l0: -6, l1: 6 },
      { type: 'nitro', t0: 0.690, t1: 0.704, l0: -6, l1: 6 },
      { type: 'nitro', t0: 0.790, t1: 0.804, l0: -6, l1: 6 },
      { type: 'nitro', t0: 0.900, t1: 0.912, l0: -6, l1: 6 },
      { type: 'ice', t0: 0.286, t1: 0.308, l0: -3, l1: 12.5 },
      { type: 'ice', t0: 0.612, t1: 0.642, l0: -12.5, l1: 4 },
      { type: 'fire', t0: 0.850, t1: 0.875, l0: -12.5, l1: 2 }
    ],
    obst: [[0.085, 7, 0], [0.130, -7, 1], [0.175, 6, 2], [0.250, -7, 0], [0.296, -7.5, 1], [0.440, 7, 0], [0.470, -6, 1],
      [0.530, 7, 2], [0.590, -7, 0], [0.665, 7, 1], [0.750, -7, 2], [0.890, 7, 0], [0.960, -7, 1]],
    cans: [[0.100, -5], [0.100, 5], [0.240, 0], [0.350, 0], [0.400, 0], [0.500, 0], [0.580, -5], [0.580, 5], [0.680, 0],
      [0.770, 0], [0.862, 6], [0.925, 0], [0.980, -4]],
    halfWidth: 12.5,
    peaks: null, hs: 0.3, baseK: 0.55
  },
  theme: {
    sky: 0xc79a78, fog: [0xc48c66, 70, 620],
    hemi: [0xffd6b4, 0x5a2a18, 0.95], amb: [0xb47a5a, 0.32], sun: [0xffe2c2, 1.9, scMars_SUN],
    ramp: { grass: 0xa4532e, grass2: 0xbb6c3d, rock: 0x7a3a22, rock2: 0x5c2b1a, snow: 0xeae2da, rockH: [30, 70], rockHK: 0.8, rockSlope: [0.4, 0.85], snowH: [999, 1000], snowKill: 0 },
    road: 'mars', roadTex: scMars_roadTex, roadVS: 22, edge: 'custom', edgeColors: [0xffffff, 0xffffff],
    skyDome: [0x4a3640, 0xdca878], sunGlow: [0xfff0e0, 0.22],
    roadRough: 0.92, roadMetal: 0.02,
    skin: { body: 0xe6e2d8, metal: 0.25, tip: 0xff6a1a, ring: 0x2a2a2a, crate: 0xcac2b2, band: 0xff7a20, beam: 0xff8a30, post: 0xb0b0b0, cap: 0xe8e8e8 }
  },
  build(root, api) {
    const rnd = scMars_rng(20261221), col = [];
    // site plan (all in the big infield, well away from the road)
    const S = { colony: [-86, 160], pad: [-146, 116], solar: [[165, 214], [-28, 178]], masts: [[-118, 108, 24], [-55, 202, 30], [-178, 178, 20]], dishes: [[-85, 98], [-55, 104]], roverR: [50, 32] };
    scMars_canyon(root, api, col);
    const craters = scMars_craters(root, api, rnd);
    scMars_mesas(root, api, rnd, [[S.colony[0], S.colony[1], 120], [S.pad[0], S.pad[1], 60]]);
    scMars_boulders(root, api, rnd, col, craters);
    const beaconMat = scMars_colony(root, api, rnd, col, S);
    const roverStep = scMars_rover(root, api, S, col);
    const flareStep = scMars_flare(root, api, col);
    scMars_frost(root, api);
    scMars_safety(root, api, col);
    const dust = scMars_dust(root, api, rnd);
    const skyStep = scMars_sky(root, api, rnd);
    let clock = 0;
    const hz = dust.devils[0];
    return {
      colliders: col,
      update(dt, time, f) {
        clock += dt;
        roverStep(dt);
        if (flareStep) flareStep(time);
        dust.update(dt, clock, time, f);
        skyStep(time, f);
        beaconMat.opacity = 0.65 + 0.35 * (Math.sin(time * 3.2) > 0 ? 1 : 0.3);
      },
      step(dt, cars, fx) {
        for (const c of cars) {
          const dx = c.x - hz.x, dz = c.z - hz.z, d = Math.hypot(dx, dz);
          if (d > 5.5 || c.y > hz.y + 12) continue;
          const nx = d > 0.01 ? dx / d : 1, nz = d > 0.01 ? dz / d : 0;
          // swirl: push sideways (tangential) and a little outward, small hop
          fx.hit(c, { stun: 0.45, push: 9, nx: nx * 0.5 - nz * 0.85, nz: nz * 0.5 + nx * 0.85, keep: 0.6, vy: 3, label: 'DUST DEVIL!', color: '#ffb070', cooldown: 2.5 });
        }
      },
      reset() { clock = 0; }
    };
  }
});
