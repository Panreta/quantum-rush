// scene_hell.js: "Hell", an infernal volcanic underworld (v6 scene, Trial 09). Original track, scenery and hazards.
// Gate of hell over the start, a plunge from the crater rim into a caldera, switchbacks over lava fields, a rib-cage bone
// bridge with a jump over a lava chasm. Fire geysers erupt on the road (telegraphed by glowing cracks and a rumble).
// Every top-level name uses the private prefix scHel_ / SCHEL_.
const SCHEL_PTS = [[-180, 38, 110], [-165, 46, -80], [-84, 44, -176], [51, 20, -214], [206, 3, -174], [217, 4, -129], [187, 7, -97],
  [47, 13, -112], [17, 17, -83], [21, 21, -39], [161, 29, 48], [156, 34, 129], [17, 22, 160], [-124, 30, 170]];
const SCHEL_HW = 12.5; // v6.1: a slightly wider road (half-width in m)
const SCHEL_LAYOUT = {
  crests: [[0.190, 0.011, 3], [0.845, 0.012, 4]],
  zones: [
    { type: 'nitro', t0: 0.060, t1: 0.074, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.140, t1: 0.154, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.350, t1: 0.364, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.498, t1: 0.512, l0: -5, l1: 5 },     // round 4: leg 2 is normal road again
    { type: 'nitro', t0: 0.790, t1: 0.804, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.955, t1: 0.968, l0: -5, l1: 5 },
    { type: 'fire', t0: 0.282, t1: 0.305, l0: -12.5, l1: 0 },    // plunge into the caldera: left half burns
    { type: 'fire', t0: 0.405, t1: 0.440, l0: 4, l1: 12.5 },   // hairpin A: lava on the inside (outer 16 m clear)
    { type: 'fire', t0: 0.565, t1: 0.600, l0: -12.5, l1: -4 },   // hairpin B: lava on the inside
    { type: 'fire', t0: 0.848, t1: 0.862, l0: -12.5, l1: 6 },  // lava chasm after the jump (right 6.5 m stay clear)
    { type: 'fire', t0: 0.900, t1: 0.925, l0: 2, l1: 12.5 }
  ],
  obst: [[0.085, 6.5, 0], [0.110, -6.5, 1], [0.165, 6.5, 2], [0.215, -6.5, 0], [0.330, 6.5, 1], [0.378, -6.5, 2],
    [0.528, 6.5, 1], [0.546, -6.5, 0], [0.618, -6.5, 2], [0.696, 6.5, 0], [0.780, -6.5, 1], [0.815, 7, 2], [0.880, -6.5, 0], [0.940, 6.5, 1]],
  cans: [[0.190, 0], [0.845, 0], [0.100, -3], [0.320, -4], [0.390, -3], [0.490, 0], [0.538, 0], [0.555, 3], [0.610, 3], [0.705, 4],
    [0.920, -5], [0.985, 0]],
  peaks: null, hs: 1.0, baseK: 0.6, halfWidth: SCHEL_HW
};
const SCHEL_GEYSER_T = [0.245, 0.457, 0.745];
// round 3: lava seas crossed by a single narrow bridge (独木桥), and the stretches where a winged demon hunts the player
// round 4 (user: only one lava sea): the leg-3 crossing stays; it is the longest straight run-up after hairpin B
const SCHEL_BRIDGES = [[0.632, 0.680]];
const SCHEL_FUN_IN = 12, SCHEL_FUN_OUT = 7; // metres over which the lava closes in from the road edges to the bridge (fair entry)
const SCHEL_BR_HW = 3.0;       // bridge half-width (6 m deck); a car whose centre passes |lat| > 3.45 falls in
// round 6: three hunting grounds, each ending in a place where a leader must slow down: the caldera plunge into the
// hairpin-A braking zone, leg 2 (past its nitro pad) into hairpin B, and the run from the bone bridge to the bend before the line
const SCHEL_DEMON = [[0.250, 0.408], [0.482, 0.556], [0.865, 0.978]];
// round 6 (user: "make it much more extreme for the first car"): the demon is a pursuer. It starts behind the leader and
// flies along the road at vd (a little faster than a car's road top speed of 50 m/s, slower than nitro at 80); if it stays
// within grabD metres for hold seconds, it grabs. band: beyond this gap it flies faster, so it never drops out of sight.
// cornerK: it flies the short way across a bend (chord, not arc), so along the road it gains about (1 + cornerK / radius) there.
// fury: every hunt a car escapes makes the demon angrier at it (rageV m/s faster, rageO m more overrun); a grab calms it
// (rageAfter). A flat-out leader is caught now and then; a sloppy one much sooner.
const SCHEL_DT = { vd: 50, start: 24, band: 40, bandK: 0.5, cornerK: 15, grabD: 6, hold: 1.0, warnD: 14, overrun: 30,
  rageV: 1.5, rageO: 5, rageMax: 5, rageAfter: -3 };
// v6.12 (user: "every time I come out from the lava ... directly be able to run, not stuck there"):
// climbing out costs the sink and the lost speed, nothing more - no frozen seconds, and it rolls away at 18 m/s.
const SCHEL_BACK = { freeze: 0, roll: 18 };
const SCHEL_D_FILL = 3.75, SCHEL_D_DRAIN = 2.5, SCHEL_D_CARRY = 1.9, SCHEL_D_LIFT = 25;
// half-width of solid ground at track position t inside bridge bi (funnels at both ends, the bridge deck in between)
function scHel_brW(bi, t, L, hw) {
  const b = SCHEL_BRIDGES[bi], a = (t - b[0]) * L / SCHEL_FUN_IN, e = (b[1] - t) * L / SCHEL_FUN_OUT, k = Math.max(0, 1 - Math.min(a, e));
  return SCHEL_BR_HW + (hw - SCHEL_BR_HW) * Math.min(1, k);
}
function scHel_inBridge(t, pad) { for (let i = 0; i < SCHEL_BRIDGES.length; i++) { const b = SCHEL_BRIDGES[i]; if (t >= b[0] - (pad || 0) && t <= b[1]) return i; } return -1; }
const SCHEL_GEYSER_LANE = [-0.5, 0, 0.5]; // lanes as a fraction of the half-width
const SCHEL_GR = 4.8;          // geyser radius (m): covers ~10 of the 25 m road width
const SCHEL_WARN = 1.2, SCHEL_ERUPT = 1.5, SCHEL_HITWIN = 1.25;

// ---------- small helpers ----------
function scHel_rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function scHel_at(api, t, lat) {
  const s = api.trackSample(t);
  return { x: s.x - s.dz * lat, z: s.z + s.dx * lat, y: s.y, dx: s.dx, dz: s.dz, yaw: Math.atan2(s.dx, s.dz) };
}
// exact height of the rendered terrain mesh (same triangulation as THREE.PlaneGeometry)
function scHel_terrY(x, z) {
  const T = world_terrainData(), TN = T.TN, W = TN + 1, cs = T.TS / TN, h = T.TS / 2;
  let fx = (x + h) / cs, fz = (z + h) / cs;
  let ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix < 0) ix = 0; if (iz < 0) iz = 0; if (ix > TN - 1) ix = TN - 1; if (iz > TN - 1) iz = TN - 1;
  fx -= ix; fz -= iz; fx = Math.max(0, Math.min(1, fx)); fz = Math.max(0, Math.min(1, fz));
  const Y = T.Y, a = Y[iz * W + ix], d = Y[iz * W + ix + 1], b = Y[(iz + 1) * W + ix], c = Y[(iz + 1) * W + ix + 1];
  if (fx + fz <= 1) return a + (d - a) * fx + (b - a) * fz;
  return c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
}
// merge geometries into one non-indexed geometry with vertex colours. parts: [{g, m (Matrix4), c (hex)}]
function scHel_merge(parts) {
  const P = [], N = [], C = [];
  const nm = new THREE.Matrix3(), v = new THREE.Vector3(), col = new THREE.Color();
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g;
    const m = p.m || new THREE.Matrix4(); nm.getNormalMatrix(m);
    col.set(p.c == null ? 0xffffff : p.c);
    const pa = g.attributes.position, na = g.attributes.normal;
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
      C.push(col.r, col.g, col.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return out;
}
const SCHEL_E = new THREE.Euler(), SCHEL_Q = new THREE.Quaternion(), SCHEL_V = new THREE.Vector3(), SCHEL_S = new THREE.Vector3();
function scHel_m4(x, y, z, rx, ry, rz, sx, sy, sz, out) {
  SCHEL_Q.setFromEuler(SCHEL_E.set(rx || 0, ry || 0, rz || 0, 'YXZ'));
  return (out || new THREE.Matrix4()).compose(SCHEL_V.set(x, y, z), SCHEL_Q, SCHEL_S.set(sx || 1, sy == null ? (sx || 1) : sy, sz == null ? (sx || 1) : sz));
}
// matrix that orients a unit Y-axis segment from a to b (for bones, horns, rails)
function scHel_seg(ax, ay, az, bx, by, bz, r0) {
  const d = new THREE.Vector3(bx - ax, by - ay, bz - az), len = d.length() || 1;
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.multiplyScalar(1 / len));
  return new THREE.Matrix4().compose(new THREE.Vector3((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2), q, new THREE.Vector3(r0 || 1, len, r0 || 1));
}

// concatenate geometries (indexed or not) into one non-indexed geometry with position / normal / uv
function scHel_cat(geos) {
  const P = [], N = [], U = [];
  for (const g0 of geos) {
    const g = g0.index ? g0.toNonIndexed() : g0, pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
    for (let i = 0; i < pa.count; i++) { P.push(pa.getX(i), pa.getY(i), pa.getZ(i)); if (na) N.push(na.getX(i), na.getY(i), na.getZ(i)); else N.push(0, 1, 0); if (ua) U.push(ua.getX(i), ua.getY(i)); else U.push(0, 0); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return out;
}
// ---------- textures ----------
function scHel_roadTex(api) {
  const c = api.canvas(256, 512), g = c.getContext('2d');
  g.fillStyle = '#231a1a'; g.fillRect(0, 0, 256, 512);
  const R = scHel_rng(77);
  for (let i = 0; i < 2600; i++) { const v = 22 + R() * 34 | 0; g.fillStyle = 'rgba(' + (v + 10) + ',' + (v - 2) + ',' + (v - 6) + ',0.55)'; g.fillRect(R() * 256, R() * 512, 2 + R() * 3, 2 + R() * 2); }
  // basalt slab joints
  g.strokeStyle = 'rgba(8,4,4,0.9)'; g.lineWidth = 2;
  for (let r = 0; r < 6; r++) { const y = r * 85 + R() * 10; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + (R() - 0.5) * 12); g.stroke(); }
  // glowing magma cracks
  g.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    let x = 20 + R() * 216, y = R() * 512, a = R() * 6.28;
    const w = 1 + R() * 2.2;
    g.strokeStyle = 'rgba(255,' + (60 + R() * 90 | 0) + ',10,0.85)'; g.lineWidth = w; g.shadowColor = '#ff4000'; g.shadowBlur = 6;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { a += (R() - 0.5) * 1.6; x += Math.cos(a) * 13; y += Math.sin(a) * 13; g.lineTo(x, y); }
    g.stroke();
  }
  g.shadowBlur = 0;
  // centre dashes: dull ember red
  g.fillStyle = 'rgba(255,70,20,0.75)'; g.fillRect(124, 30, 8, 160); g.fillRect(124, 286, 8, 160);
  const t = api.tex(c); t.anisotropy = 8; return t;
}
function scHel_lavaTex(api) {
  // tileable cellular crust: dark plates, glowing seams, hotter pools (F2 - F1 Voronoi)
  const S = 256, GN = 8, CS = S / GN, c = api.canvas(S, S), g = c.getContext('2d'), R = scHel_rng(4242);
  const px = [], py = [], pv = [];
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) { px.push((i + 0.15 + R() * 0.7) * CS); py.push((j + 0.15 + R() * 0.7) * CS); pv.push(R()); }
  const img = g.createImageData(S, S), d = img.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ci = Math.floor(x / CS), cj = Math.floor(y / CS);
    let f1 = 1e9, f2 = 1e9, v1 = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = (ci + di + GN) % GN, jj = (cj + dj + GN) % GN, k = jj * GN + ii;
      const qx = px[k] + (ci + di - ii) * CS, qy = py[k] + (cj + dj - jj) * CS;
      const dd = Math.hypot(x - qx, y - qy);
      if (dd < f1) { f2 = f1; f1 = dd; v1 = pv[k]; } else if (dd < f2) f2 = dd;
    }
    const hot = 0.5 + 0.5 * Math.sin(x / S * 6.283 * 2 + 1) * Math.sin(y / S * 6.283 * 3);
    const seam = Math.exp(-(f2 - f1) / (2.2 + hot * 3.5));
    const pool = v1 < 0.18 ? 0.75 : 0;                      // a few plates are open, glowing pools
    const crust = 0.35 + 0.65 * Math.min(1, f1 / (CS * 0.6));  // plates darker toward their rims
    const k = Math.min(1, seam + pool + hot * 0.12);
    const o = (y * S + x) * 4;
    d[o] = (70 + 40 * v1) * crust * (1 - k) + 255 * k;
    d[o + 1] = (20 + 12 * v1) * crust * (1 - k) + (110 + 130 * seam * (1 - pool * 0.5)) * k;
    d[o + 2] = 12 * crust * (1 - k) + 30 * seam * k;
    d[o + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return api.tex(c);
}
function scHel_flameTex(api) {
  const c = api.canvas(64, 128), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 128, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,200,1)'); gr.addColorStop(0.25, 'rgba(255,190,60,0.95)'); gr.addColorStop(0.6, 'rgba(255,80,10,0.6)'); gr.addColorStop(1, 'rgba(120,10,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
  const R = scHel_rng(9);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(0,0,0,' + (0.2 + R() * 0.4) + ')'; g.beginPath(); g.ellipse(R() * 64, R() * 90, 3 + R() * 6, 8 + R() * 18, 0, 0, 6.3); g.fill(); }
  const t = api.tex(c); return t;
}
function scHel_crackDecalTex(api) {
  const S = 256, c = api.canvas(S, S), g = c.getContext('2d'), R = scHel_rng(31);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(255,200,80,0.9)'); gr.addColorStop(0.35, 'rgba(255,90,10,0.55)'); gr.addColorStop(0.8, 'rgba(160,20,0,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.lineCap = 'round'; g.shadowColor = '#ff6000'; g.shadowBlur = 8;
  for (let i = 0; i < 14; i++) {
    let x = 128, y = 128, a = i / 14 * 6.283 + R() * 0.3;
    g.strokeStyle = i % 2 ? 'rgba(255,230,120,1)' : 'rgba(255,120,20,1)'; g.lineWidth = 4 - i % 3;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 7; k++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * 15; y += Math.sin(a) * 15; g.lineTo(x, y); }
    g.stroke();
  }
  return api.tex(c);
}
function scHel_soft(api, inner, outer) { return api.glowTex(inner, outer); }

// ---------- lava geometry (conformed to the rendered terrain) ----------
// ribbon along a list of centre points [{x, z}] with half width hw. Quads too close to any road section are dropped.
function scHel_lavaRibbon(api, P, cs, hw, lift, minD, out, seed, keepEnds) {
  const n = P.length, across = 6, rows = [];
  let vacc = 0;
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)];
    let dx = b.x - a.x, dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    if (i > 0) vacc += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z);
    const u = i / (n - 1), sd = seed || 0;
    const taper = keepEnds ? 1 : Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0.02, u))), 0.45);
    const w = hw * taper * (0.82 + 0.13 * Math.sin(i * 0.45 + sd) + 0.07 * Math.sin(i * 1.27 + sd * 2.1));
    const shift = hw * 0.18 * Math.sin(i * 0.31 + sd * 1.3);
    const row = [];
    for (let k = 0; k <= across; k++) {
      const f = -1 + 2 * k / across, o = shift + w * f, x = P[i].x - dz * o, z = P[i].z + dx * o;
      const q = api.trackQuery(x, z);
      const e = Math.abs(f), br = 1 - 0.78 * Math.max(0, Math.min(1, (e - 0.45) / 0.55));
      row.push({ x, z, y: scHel_terrY(x, z) + lift, ok: q.dist >= minD, u: (o + hw) / cs, v: vacc / cs, c: br });
    }
    rows.push(row);
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < across; k++) scHel_quad(rows[i][k], rows[i][k + 1], rows[i + 1][k], rows[i + 1][k + 1], out);
}
function scHel_quad(A, B, C, D, out) {
  if (!(A.ok && B.ok && C.ok && D.ok)) return;
  for (const V of [A, B, C, B, D, C]) { out.p.push(V.x, V.y, V.z); out.uv.push(V.u, V.v); out.c.push(V.c, V.c * 0.92, V.c * 0.85); }
}
function scHel_lavaLake(api, cx, cz, r, lift, minD, cs, out) {
  const rings = 7, segs = 24, pts = [];
  for (let i = 0; i <= rings; i++) {
    const row = [], f = i / rings;
    for (let k = 0; k <= segs; k++) {
      const a = k / segs * 6.283, wob = 1 + 0.18 * Math.sin(a * 3 + cx) + 0.1 * Math.sin(a * 5 + cz);
      const rr = r * f * wob, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
      const q = api.trackQuery(x, z);
      row.push({ x, z, y: scHel_terrY(x, z) + lift, ok: q.dist >= minD, u: x / cs, v: z / cs, c: 1 - 0.8 * Math.max(0, Math.min(1, (f - 0.5) / 0.5)) });
    }
    pts.push(row);
  }
  for (let i = 0; i < rings; i++) for (let k = 0; k < segs; k++) scHel_quad(pts[i][k], pts[i][k + 1], pts[i + 1][k], pts[i + 1][k + 1], out);
}
function scHel_trackLine(api, t0, t1, lat, step) {
  const L = api.TRACK.length, n = Math.max(2, Math.ceil((t1 - t0) * L / (step || 5))), P = [];
  for (let i = 0; i <= n; i++) { const p = scHel_at(api, t0 + (t1 - t0) * i / n, lat); P.push({ x: p.x, z: p.z }); }
  return P;
}

// ---------- prefab geometries ----------
function scHel_hornParts(parts, sx, bx, by, bz, size, col) {
  // a curved, tapering horn: out to the side, up, then forward at the tip
  let px = bx, py = by, pz = bz, r = 0.55 * size;
  for (let k = 0; k < 7; k++) {
    const a = k / 6;
    const nx = px + sx * size * (0.9 - a * 0.55), ny = py + size * (0.35 + a * 0.75), nz = pz + size * (-0.15 + a * 0.5);
    const r1 = r * 0.78;
    const g = new THREE.CylinderGeometry(r1, r, 1, 6, 1);
    parts.push({ g, m: scHel_seg(px, py, pz, nx, ny, nz, 1), c: col });
    px = nx; py = ny; pz = nz; r = r1;
  }
  parts.push({ g: new THREE.ConeGeometry(r, 1, 6), m: scHel_seg(px, py, pz, px + sx * size * 0.1, py + size * 0.6, pz + size * 0.6, 1), c: col });
}
function scHel_skullParts(parts, S, boneC, darkC) {
  // horned skull, centred at origin, facing +z. S = scale (1 = ~3 m wide cranium)
  parts.push({ g: new THREE.SphereGeometry(1.5 * S, 12, 9), m: scHel_m4(0, 0.2 * S, -0.1 * S, 0, 0, 0, 1, 0.92, 1.08), c: boneC });
  parts.push({ g: new THREE.BoxGeometry(2.0 * S, 1.1 * S, 1.4 * S), m: scHel_m4(0, -0.75 * S, 0.55 * S), c: boneC });          // maxilla
  parts.push({ g: new THREE.BoxGeometry(1.7 * S, 0.5 * S, 1.3 * S), m: scHel_m4(0, -1.55 * S, 0.5 * S, 0.12, 0, 0), c: boneC }); // jaw
  for (const sx of [-1, 1]) {
    parts.push({ g: new THREE.SphereGeometry(0.42 * S, 8, 6), m: scHel_m4(sx * 0.55 * S, 0.0, 1.28 * S, 0, 0, 0, 1, 0.85, 0.5), c: darkC }); // eye socket
    parts.push({ g: new THREE.BoxGeometry(0.5 * S, 0.9 * S, 1.6 * S), m: scHel_m4(sx * 1.15 * S, -0.55 * S, 0.2 * S, 0, sx * 0.25, 0), c: boneC });  // cheek
    scHel_hornParts(parts, sx, sx * 1.05 * S, 0.75 * S, -0.1 * S, 1.25 * S, 0x2a1c18);
  }
  parts.push({ g: new THREE.ConeGeometry(0.26 * S, 0.5 * S, 3), m: scHel_m4(0, -0.5 * S, 1.3 * S, Math.PI, 0, 0), c: darkC });       // nose
  for (let k = 0; k < 6; k++) parts.push({ g: new THREE.ConeGeometry(0.12 * S, 0.45 * S, 4), m: scHel_m4((k - 2.5) * 0.28 * S, -1.25 * S, 1.2 * S, Math.PI, 0, 0), c: 0xe8dcc0 });
}
function scHel_statueGeo() {
  // an original crouching horned sentinel (~10 m tall), facing +z
  const parts = [], st = 0x342826, dk = 0x1d1513, hn = 0x2a1a14;
  parts.push({ g: new THREE.BoxGeometry(4.4, 1.2, 4.4), m: scHel_m4(0, 0.6, 0), c: 0x231b1a });
  parts.push({ g: new THREE.BoxGeometry(3.5, 0.6, 3.5), m: scHel_m4(0, 1.5, 0), c: 0x2b2120 });
  parts.push({ g: new THREE.BoxGeometry(2.8, 1.6, 2.2), m: scHel_m4(0, 2.6, -0.2), c: st });                           // haunches
  for (const sx of [-1, 1]) {
    parts.push({ g: new THREE.BoxGeometry(0.9, 1.0, 2.2), m: scHel_m4(sx * 0.95, 2.9, 0.7, -0.35, 0, 0), c: st });     // thighs
    parts.push({ g: new THREE.BoxGeometry(0.8, 1.9, 0.8), m: scHel_m4(sx * 0.95, 2.6, 1.6, 0.1, 0, 0), c: st });       // shins
    parts.push({ g: new THREE.BoxGeometry(1.0, 0.4, 1.3), m: scHel_m4(sx * 0.95, 1.95, 1.9), c: dk });                // feet
    for (let k = 0; k < 3; k++) parts.push({ g: new THREE.ConeGeometry(0.12, 0.5, 4), m: scHel_m4(sx * 0.95 + (k - 1) * 0.3, 1.95, 2.65, Math.PI / 2, 0, 0), c: 0x110b0a });
    parts.push({ g: new THREE.BoxGeometry(0.7, 2.9, 0.7), m: scHel_m4(sx * 1.75, 4.6, 0.9, 0.45, 0, sx * 0.12), c: st }); // arms
    parts.push({ g: new THREE.BoxGeometry(0.95, 0.5, 1.1), m: scHel_m4(sx * 1.6, 3.3, 1.75), c: dk });                // hands on knees
    for (let k = 0; k < 3; k++) parts.push({ g: new THREE.ConeGeometry(0.1, 0.55, 4), m: scHel_m4(sx * 1.6 + (k - 1) * 0.28, 3.15, 2.4, Math.PI / 2 + 0.5, 0, 0), c: 0x110b0a });
    // wings: bone + membrane fan
    const sh = [sx * 1.4, 6.4, -0.6], tip = [sx * 5.2, 10.4, -1.8], lo = [[sx * 5.0, 6.0, -1.6], [sx * 4.2, 3.6, -1.3], [sx * 2.8, 2.6, -1.0]];
    parts.push({ g: new THREE.CylinderGeometry(0.12, 0.22, 1, 5), m: scHel_seg(sh[0], sh[1], sh[2], tip[0], tip[1], tip[2], 1), c: dk });
    const wp = [];
    let prev = tip;
    for (const p of lo) { wp.push(...sh, ...prev, ...p); prev = p; }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.computeVertexNormals();
    parts.push({ g: wg, m: new THREE.Matrix4(), c: 0x241615 });
    for (const p of lo) parts.push({ g: new THREE.CylinderGeometry(0.06, 0.1, 1, 4), m: scHel_seg(tip[0], tip[1], tip[2], p[0], p[1], p[2], 1), c: dk });
  }
  parts.push({ g: new THREE.CylinderGeometry(1.25, 0.95, 3.0, 7), m: scHel_m4(0, 4.7, 0.1, 0.2, 0, 0), c: st });       // torso
  parts.push({ g: new THREE.BoxGeometry(3.6, 0.95, 1.5), m: scHel_m4(0, 6.25, 0.2), c: st });                           // shoulders
  parts.push({ g: new THREE.DodecahedronGeometry(0.95, 0), m: scHel_m4(0, 7.25, 0.5, 0, 0, 0, 1, 1.05, 1), c: st });    // head
  parts.push({ g: new THREE.BoxGeometry(0.85, 0.5, 0.9), m: scHel_m4(0, 6.85, 1.15), c: st });                          // snout
  for (let k = 0; k < 4; k++) parts.push({ g: new THREE.ConeGeometry(0.07, 0.3, 3), m: scHel_m4((k - 1.5) * 0.2, 6.5, 1.5, Math.PI, 0, 0), c: 0xd8c8a8 });
  for (const sx of [-1, 1]) scHel_hornParts(parts, sx, sx * 0.55, 7.9, 0.3, 0.75, hn);
  // spine ridge
  for (let k = 0; k < 5; k++) parts.push({ g: new THREE.ConeGeometry(0.22, 0.8, 4), m: scHel_m4(0, 6.6 - k * 0.8, -0.6 - k * 0.06, -0.9, 0, 0), c: dk });
  return scHel_merge(parts);
}
function scHel_gallowsGeo() {
  // crooked obsidian gibbet: post at local x=0, arm reaching toward -x (the road), spikes on top
  const parts = [], c = 0x1a1216;
  parts.push({ g: new THREE.CylinderGeometry(0.5, 0.8, 13, 6), m: scHel_m4(0, 6.5, 0), c });
  parts.push({ g: new THREE.BoxGeometry(5.6, 0.6, 0.6), m: scHel_m4(-2.5, 12.3, 0), c });
  parts.push({ g: new THREE.BoxGeometry(0.4, 3.2, 0.4), m: scHel_m4(-1.3, 11.0, 0, 0, 0, -0.75), c });
  parts.push({ g: new THREE.ConeGeometry(0.5, 2.4, 5), m: scHel_m4(0, 14.2, 0), c });
  parts.push({ g: new THREE.ConeGeometry(0.25, 1.2, 4), m: scHel_m4(-5.3, 12.6, 0, 0, 0, 0.4), c });
  parts.push({ g: new THREE.CylinderGeometry(1.3, 1.5, 0.8, 6), m: scHel_m4(0, 0.2, 0), c: 0x2a1e1c });
  return scHel_merge(parts);
}
function scHel_brazierGeo() {
  const parts = [], c = 0x2a1e1c;
  parts.push({ g: new THREE.CylinderGeometry(1.5, 2.0, 0.8, 7), m: scHel_m4(0, 0.4, 0), c });
  parts.push({ g: new THREE.CylinderGeometry(0.7, 1.0, 3.2, 7), m: scHel_m4(0, 2.4, 0), c: 0x1a1214 });
  parts.push({ g: new THREE.CylinderGeometry(1.9, 0.9, 1.2, 8, 1, true), m: scHel_m4(0, 4.4, 0), c: 0x3a2a22 });
  parts.push({ g: new THREE.CylinderGeometry(1.7, 1.7, 0.2, 8), m: scHel_m4(0, 4.4, 0), c: 0xff6a20 });
  for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283 + 0.4; parts.push({ g: new THREE.ConeGeometry(0.2, 1.2, 4), m: scHel_m4(Math.cos(a) * 1.9, 5.2, Math.sin(a) * 1.9, 0, 0, 0), c: 0x110a0a }); }
  return scHel_merge(parts);
}

// ---------- round 3: horror prefabs (low-poly, stylised) ----------
const SCHEL_SKIN = 0x9a9078, SCHEL_ROT = 0x6e6450, SCHEL_BLOOD = 0x7a0606, SCHEL_RAG = 0x2a2018, SCHEL_IRON = 0x2e2829,
  SCHEL_WOOD = 0x3a2616, SCHEL_BONE = 0xb8a888;
// a hanging body: origin at the bound wrists, the body hangs along -y and faces +z (about 2.3 m)
function scHel_corpseParts(parts, base, lying) {
  const B = base || new THREE.Matrix4(), P = (g, m, c) => parts.push({ g, m: B.clone().multiply(m), c });
  for (const sx of [-1, 1]) {
    P(new THREE.BoxGeometry(0.09, 0.64, 0.09), scHel_m4(sx * 0.22, -0.31, 0, 0, 0, sx * 0.08), SCHEL_SKIN);
    P(new THREE.BoxGeometry(0.12, 0.8, 0.13), scHel_m4(sx * 0.1, -1.82, sx * 0.03, sx * 0.06, 0, -sx * 0.03), sx < 0 ? SCHEL_ROT : SCHEL_SKIN);
    P(new THREE.BoxGeometry(0.1, 0.06, 0.2), scHel_m4(sx * 0.1, -2.24, 0.05), SCHEL_ROT);
  }
  P(new THREE.SphereGeometry(0.135, 7, 5), scHel_m4(0, lying ? -0.7 : -0.66, 0.08, 0.5, 0, 0.15, 1, 1.12, 1), SCHEL_ROT);
  P(new THREE.BoxGeometry(0.42, 0.6, 0.22), scHel_m4(0, -0.98, 0), SCHEL_SKIN);
  for (let k = 0; k < 4; k++) P(new THREE.BoxGeometry(0.34, 0.025, 0.03), scHel_m4(0, -0.8 - k * 0.07, 0.115), 0x2a1a14);
  P(new THREE.BoxGeometry(0.22, 0.28, 0.03), scHel_m4(0.05, -1.14, 0.12), SCHEL_BLOOD);
  P(new THREE.BoxGeometry(0.08, 0.5, 0.03), scHel_m4(0.12, -1.5, 0.11), SCHEL_BLOOD); // blood running down a leg
  P(new THREE.BoxGeometry(0.38, 0.2, 0.22), scHel_m4(0, -1.36, 0), SCHEL_RAG);
}
function scHel_corpseGeo() { const p = []; scHel_corpseParts(p); return scHel_merge(p); }
// gibbet cage with remains: origin at the hook on top, cage hangs down to about -2.5
function scHel_cageGeo() {
  const parts = [];
  for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; parts.push({ g: new THREE.CylinderGeometry(0.035, 0.035, 2.0, 4), m: scHel_m4(Math.cos(a) * 0.55, -1.45, Math.sin(a) * 0.55), c: SCHEL_IRON }); }
  for (const y of [-0.45, -1.45, -2.45]) parts.push({ g: new THREE.TorusGeometry(0.55, 0.045, 4, 14), m: scHel_m4(0, y, 0, Math.PI / 2, 0, 0), c: SCHEL_IRON });
  parts.push({ g: new THREE.ConeGeometry(0.6, 0.45, 9, 1, true), m: scHel_m4(0, -0.22, 0), c: SCHEL_IRON });
  parts.push({ g: new THREE.CylinderGeometry(0.58, 0.58, 0.06, 10), m: scHel_m4(0, -2.47, 0), c: SCHEL_IRON });
  // a slumped skeleton
  parts.push({ g: new THREE.SphereGeometry(0.13, 7, 5), m: scHel_m4(0.1, -1.05, 0.12, 0.6, 0, 0.3), c: SCHEL_BONE });
  for (let k = 0; k < 5; k++) parts.push({ g: new THREE.TorusGeometry(0.15 - k * 0.012, 0.018, 3, 10, Math.PI * 1.4), m: scHel_m4(0.05, -1.3 - k * 0.08, 0.05, Math.PI / 2, 0, 0.4), c: SCHEL_BONE });
  parts.push({ g: new THREE.CylinderGeometry(0.03, 0.03, 0.6, 4), m: scHel_m4(0.05, -1.5, -0.02), c: SCHEL_BONE });
  for (const sx of [-1, 1]) {
    parts.push({ g: new THREE.CylinderGeometry(0.03, 0.025, 0.8, 4), m: scHel_m4(sx * 0.18, -2.1, 0.18, 1.2, 0, sx * 0.2), c: SCHEL_BONE });
    parts.push({ g: new THREE.CylinderGeometry(0.025, 0.02, 0.6, 4), m: scHel_m4(sx * 0.28, -1.5, 0.12, 0.3, 0, sx * 0.9), c: SCHEL_BONE });
  }
  parts.push({ g: new THREE.CircleGeometry(0.45, 9), m: scHel_m4(0, -2.43, 0, -Math.PI / 2, 0, 0), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
// overhead arch across the road (posts at local x = ±px), chains hang from the beam
function scHel_gantryGeo(px) {
  const parts = [], c = 0x160f13;
  for (const sx of [-1, 1]) {
    parts.push({ g: new THREE.CylinderGeometry(0.7, 1.1, 18, 6), m: scHel_m4(sx * px, 8, 0), c });
    parts.push({ g: new THREE.ConeGeometry(0.8, 3.2, 5), m: scHel_m4(sx * px, 18.6, 0), c });
    parts.push({ g: new THREE.BoxGeometry(2.6, 1.4, 2.6), m: scHel_m4(sx * px, -0.3, 0), c: 0x2a1e1c });
    parts.push({ g: new THREE.BoxGeometry(0.4, 4.5, 0.4), m: scHel_m4(sx * (px - 1.6), 14.2, 0, 0, 0, sx * 0.75), c }); // brace
  }
  parts.push({ g: new THREE.BoxGeometry(2 * px + 1.4, 1.2, 1.2), m: scHel_m4(0, 16, 0), c });
  for (let k = -Math.floor(px / 2); k <= Math.floor(px / 2); k++) parts.push({ g: new THREE.ConeGeometry(0.3, 1.6, 4), m: scHel_m4(k * 2, 17.3, 0), c });
  const sk = []; scHel_skullParts(sk, 0.75, 0xc8b690, 0x0a0505);
  for (const q of sk) { q.m = new THREE.Matrix4().makeTranslation(0, 17.4, 0.6).multiply(q.m); parts.push(q); }
  return scHel_merge(parts);
}
// the torture devices (all face +z, stand on y = 0)
function scHel_maidenGeo() {
  const parts = [], H = 2.9;
  parts.push({ g: new THREE.BoxGeometry(1.8, 0.3, 1.6), m: scHel_m4(0, 0.15, 0), c: 0x2a1e1c });
  parts.push({ g: new THREE.CylinderGeometry(0.62, 0.78, H, 10, 1, true, Math.PI / 2, Math.PI), m: scHel_m4(0, 0.3 + H / 2, 0), c: SCHEL_IRON });  // back shell
  parts.push({ g: new THREE.CylinderGeometry(0.62, 0.78, H, 10, 1, true, -Math.PI / 2, Math.PI), m: scHel_m4(0.7, 0.3 + H / 2, 0.75, 0, -1.9, 0), c: 0x3a2622 }); // open door
  parts.push({ g: new THREE.SphereGeometry(0.5, 9, 6, 0, Math.PI * 2, 0, Math.PI / 2), m: scHel_m4(0, 0.3 + H, 0, 0, 0, 0, 1.25, 0.8, 1.25), c: SCHEL_IRON });
  parts.push({ g: new THREE.SphereGeometry(0.28, 8, 6), m: scHel_m4(0, 0.3 + H + 0.25, 0.38, 0, 0, 0, 1, 1.2, 0.6), c: 0x5a4a40 }); // stern face
  for (let r = 0; r < 6; r++) for (let k = 0; k < 4; k++) {
    const y = 0.7 + r * 0.42, a = -0.9 + k * 0.6;
    parts.push({ g: new THREE.ConeGeometry(0.05, 0.42, 4), m: scHel_m4(Math.sin(a) * 0.55, y, -Math.cos(a) * 0.55 + 0.2, Math.PI / 2, 0, 0), c: 0xa0a0a0 });
    const dx = 0.7 + Math.cos(-1.9) * 0, dz = 0.75;
    parts.push({ g: new THREE.ConeGeometry(0.05, 0.42, 4), m: scHel_m4(dx - 0.3 + k * 0.14, y, dz + 0.25, 0, 0, Math.PI / 2), c: 0xa0a0a0 });
  }
  parts.push({ g: new THREE.CircleGeometry(0.9, 10), m: scHel_m4(0.1, 0.31, 0.2, -Math.PI / 2, 0, 0, 1, 1.3, 1), c: SCHEL_BLOOD });
  parts.push({ g: new THREE.BoxGeometry(0.5, 1.2, 0.03), m: scHel_m4(0, 1.2, -0.3), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_rackGeo() {
  const parts = [], w = SCHEL_WOOD;
  for (const sx of [-1, 1]) {
    parts.push({ g: new THREE.BoxGeometry(0.18, 0.2, 3.6), m: scHel_m4(sx * 0.55, 0.95, 0), c: w });
    for (const sz of [-1, 1]) parts.push({ g: new THREE.BoxGeometry(0.18, 1.0, 0.18), m: scHel_m4(sx * 0.55, 0.45, sz * 1.6), c: w });
  }
  for (let k = 0; k < 7; k++) parts.push({ g: new THREE.BoxGeometry(1.1, 0.06, 0.32), m: scHel_m4(0, 1.05, -1.3 + k * 0.43), c: 0x2e1e12 });
  for (const sz of [-1, 1]) {
    parts.push({ g: new THREE.CylinderGeometry(0.14, 0.14, 1.4, 8), m: scHel_m4(0, 1.15, sz * 1.75, 0, 0, Math.PI / 2), c: w });
    for (let k = 0; k < 4; k++) parts.push({ g: new THREE.BoxGeometry(0.06, 0.9, 0.06), m: scHel_m4(0.78, 1.15, sz * 1.75, k * 0.785, 0, 0), c: w }); // capstan handles
    for (const sx of [-1, 1]) parts.push({ g: new THREE.CylinderGeometry(0.02, 0.02, 0.6, 3), m: scHel_m4(sx * 0.15, 1.2, sz * 1.45, Math.PI / 2, 0, 0), c: 0x8a7a5a }); // ropes
  }
  // a victim stretched on it
  scHel_corpseParts(parts, scHel_m4(0, 1.22, -1.25, Math.PI / 2, 0, 0, 1, 1.12, 1), true);
  parts.push({ g: new THREE.CircleGeometry(0.8, 9), m: scHel_m4(0.2, 0.03, 0.3, -Math.PI / 2, 0, 0, 1, 1.6, 1), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_wheelGeo() {
  const parts = [], H = 4.2;
  parts.push({ g: new THREE.CylinderGeometry(0.16, 0.22, H, 6), m: scHel_m4(0, H / 2, 0), c: SCHEL_WOOD });
  parts.push({ g: new THREE.TorusGeometry(1.25, 0.1, 5, 18), m: scHel_m4(0, H, 0, Math.PI / 2, 0, 0), c: SCHEL_WOOD });
  for (let k = 0; k < 8; k++) parts.push({ g: new THREE.BoxGeometry(0.07, 0.07, 2.4), m: scHel_m4(0, H, 0, 0, k * Math.PI / 8, 0), c: SCHEL_WOOD });
  parts.push({ g: new THREE.CylinderGeometry(0.22, 0.22, 0.3, 8), m: scHel_m4(0, H, 0), c: SCHEL_IRON });
  // a broken body woven over the rim
  scHel_corpseParts(parts, scHel_m4(-0.2, H + 0.2, 1.0, Math.PI / 2 - 0.25, 0.4, 0, 1, 1, 1), true);
  for (let k = 0; k < 3; k++) parts.push({ g: new THREE.BoxGeometry(0.05, 1.4 + k * 0.6, 0.05), m: scHel_m4(-0.4 + k * 0.3, H - 0.7 - k * 0.3, 1.0), c: SCHEL_BLOOD }); // blood streaks down the pole
  parts.push({ g: new THREE.CircleGeometry(0.9, 9), m: scHel_m4(0, 0.03, 0.4, -Math.PI / 2, 0, 0), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_pilloryGeo() {
  const parts = [];
  parts.push({ g: new THREE.BoxGeometry(1.4, 0.3, 1.4), m: scHel_m4(0, 0.15, 0), c: 0x2a1e1c });
  parts.push({ g: new THREE.BoxGeometry(0.22, 2.4, 0.22), m: scHel_m4(0, 1.4, 0), c: SCHEL_WOOD });
  parts.push({ g: new THREE.BoxGeometry(1.9, 0.5, 0.16), m: scHel_m4(0, 2.0, 0.12), c: SCHEL_WOOD });
  for (const x of [-0.6, 0, 0.6]) parts.push({ g: new THREE.CircleGeometry(x ? 0.09 : 0.14, 8), m: scHel_m4(x, 2.0, 0.21), c: 0x050303 });
  // a victim locked in: head and hands through the holes, slumped body behind
  parts.push({ g: new THREE.SphereGeometry(0.15, 7, 5), m: scHel_m4(0, 2.0, 0.32, 0.4, 0, 0), c: SCHEL_ROT });
  for (const x of [-0.6, 0.6]) parts.push({ g: new THREE.BoxGeometry(0.1, 0.08, 0.16), m: scHel_m4(x, 2.0, 0.3), c: SCHEL_SKIN });
  parts.push({ g: new THREE.BoxGeometry(0.42, 0.6, 0.24), m: scHel_m4(0, 1.6, -0.2, -0.7, 0, 0), c: SCHEL_SKIN });
  for (const x of [-0.1, 0.1]) parts.push({ g: new THREE.BoxGeometry(0.12, 0.7, 0.13), m: scHel_m4(x, 0.8, -0.45, 0.4, 0, 0), c: SCHEL_ROT });
  parts.push({ g: new THREE.BoxGeometry(0.06, 0.6, 0.02), m: scHel_m4(0, 1.6, 0.21), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_chairGeo() {
  const parts = [], ir = SCHEL_IRON, sp = 0x9a9a9a;
  parts.push({ g: new THREE.BoxGeometry(1.0, 0.14, 1.0), m: scHel_m4(0, 0.9, 0), c: ir });
  parts.push({ g: new THREE.BoxGeometry(1.0, 1.6, 0.12), m: scHel_m4(0, 1.75, -0.45), c: ir });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push({ g: new THREE.BoxGeometry(0.1, 0.9, 0.1), m: scHel_m4(sx * 0.42, 0.45, sz * 0.42), c: ir });
  for (const sx of [-1, 1]) parts.push({ g: new THREE.BoxGeometry(0.12, 0.12, 0.9), m: scHel_m4(sx * 0.5, 1.3, 0), c: ir });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    parts.push({ g: new THREE.ConeGeometry(0.035, 0.16, 4), m: scHel_m4(-0.4 + i * 0.2, 1.05, -0.4 + j * 0.2), c: sp });
    parts.push({ g: new THREE.ConeGeometry(0.035, 0.16, 4), m: scHel_m4(-0.4 + i * 0.2, 1.1 + j * 0.3, -0.37, Math.PI / 2, 0, 0), c: sp });
  }
  for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) parts.push({ g: new THREE.ConeGeometry(0.035, 0.16, 4), m: scHel_m4(sx * 0.5, 1.42, -0.35 + k * 0.23), c: sp });
  parts.push({ g: new THREE.BoxGeometry(1.04, 0.08, 1.04), m: scHel_m4(0, 1.6, -0.0), c: 0x3a2a1a }); // straps
  parts.push({ g: new THREE.BoxGeometry(0.9, 0.5, 0.02), m: scHel_m4(0, 1.3, -0.38), c: SCHEL_BLOOD });
  parts.push({ g: new THREE.CircleGeometry(0.8, 9), m: scHel_m4(0, 0.03, 0.2, -Math.PI / 2, 0, 0), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_blockGeo() { // bloody chopping block with a basket of skulls
  const parts = [];
  parts.push({ g: new THREE.CylinderGeometry(0.55, 0.62, 0.9, 9), m: scHel_m4(0, 0.45, 0), c: 0x3a2414 });
  parts.push({ g: new THREE.CylinderGeometry(0.56, 0.56, 0.04, 9), m: scHel_m4(0, 0.91, 0), c: 0x4a0404 });
  parts.push({ g: new THREE.BoxGeometry(0.06, 0.7, 0.02), m: scHel_m4(0.3, 0.5, 0.55), c: SCHEL_BLOOD });
  parts.push({ g: new THREE.CylinderGeometry(0.5, 0.38, 0.55, 9, 1, true), m: scHel_m4(1.2, 0.28, 0.3), c: 0x5a4022 });
  for (let k = 0; k < 4; k++) parts.push({ g: new THREE.SphereGeometry(0.15, 7, 5), m: scHel_m4(1.1 + (k % 2) * 0.22, 0.5 + (k >> 1) * 0.12, 0.2 + (k % 3) * 0.12), c: SCHEL_BONE });
  parts.push({ g: new THREE.CircleGeometry(1.1, 10), m: scHel_m4(0.2, 0.03, 0.2, -Math.PI / 2, 0, 0, 1.3, 1, 1), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_hooksGeo() { // a butcher's frame with meat hooks and remains
  const parts = [], w = SCHEL_WOOD;
  for (const sx of [-1, 1]) parts.push({ g: new THREE.BoxGeometry(0.22, 4.2, 0.22), m: scHel_m4(sx * 1.8, 2.1, 0), c: w });
  parts.push({ g: new THREE.BoxGeometry(4.0, 0.25, 0.25), m: scHel_m4(0, 4.1, 0), c: w });
  for (let k = 0; k < 4; k++) {
    const x = -1.35 + k * 0.9;
    parts.push({ g: new THREE.CylinderGeometry(0.02, 0.02, 0.5, 3), m: scHel_m4(x, 3.75, 0), c: SCHEL_IRON });
    parts.push({ g: new THREE.TorusGeometry(0.12, 0.025, 3, 8, Math.PI * 1.4), m: scHel_m4(x, 3.42, 0, 0, Math.PI / 2, Math.PI), c: SCHEL_IRON });
    if (k === 1) scHel_corpseParts(parts, scHel_m4(x, 3.35, 0, 0, 0.3, 0, 1, 0.95, 1));
    else parts.push({ g: new THREE.BoxGeometry(0.35, 0.8 + (k % 2) * 0.3, 0.25), m: scHel_m4(x, 2.85 - (k % 2) * 0.15, 0, 0, k, 0.1), c: k % 2 ? 0x6a1010 : 0x7a2a20 });
  }
  parts.push({ g: new THREE.CircleGeometry(1.4, 10), m: scHel_m4(0, 0.03, 0, -Math.PI / 2, 0, 0, 1.5, 1, 1), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_pikeGeo() { // a spike with a skull on top
  const parts = [];
  parts.push({ g: new THREE.CylinderGeometry(0.05, 0.09, 3.2, 5), m: scHel_m4(0, 1.6, 0), c: 0x241a16 });
  parts.push({ g: new THREE.ConeGeometry(0.06, 0.5, 4), m: scHel_m4(0, 3.55, 0), c: 0x8a8a8a });
  parts.push({ g: new THREE.SphereGeometry(0.2, 8, 6), m: scHel_m4(0, 3.3, 0, 0, 0, 0, 0.9, 1, 1.1), c: SCHEL_BONE });
  parts.push({ g: new THREE.BoxGeometry(0.2, 0.12, 0.16), m: scHel_m4(0, 3.12, 0.06), c: SCHEL_BONE });
  for (const sx of [-1, 1]) parts.push({ g: new THREE.SphereGeometry(0.055, 5, 4), m: scHel_m4(sx * 0.07, 3.33, 0.17), c: 0x080404 });
  parts.push({ g: new THREE.BoxGeometry(0.04, 0.9, 0.02), m: scHel_m4(0.03, 2.75, 0.07), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_bloodTex(api) {
  const S = 256, c = api.canvas(S, S), g = c.getContext('2d'), R = scHel_rng(1313);
  g.clearRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) {
    const x = R() * S, y = R() * S, r = 4 + R() * 26, a = 0.55 + R() * 0.4;
    g.fillStyle = 'rgba(' + (70 + R() * 50 | 0) + ',0,0,' + a + ')';
    g.beginPath(); g.ellipse(x, y, r, r * (0.5 + R() * 0.7), R() * 3, 0, 6.3); g.fill();
    for (let k = 0; k < 6; k++) { const aa = R() * 6.28, d = r * (1 + R()); g.beginPath(); g.arc(x + Math.cos(aa) * d, y + Math.sin(aa) * d, 1 + R() * 3, 0, 6.3); g.fill(); }
  }
  g.lineCap = 'round';
  for (let i = 0; i < 10; i++) { // drag smears along v
    const x = R() * S, y = R() * S; g.strokeStyle = 'rgba(80,0,0,' + (0.35 + R() * 0.3) + ')'; g.lineWidth = 3 + R() * 8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 20, y + 40 + R() * 80); g.stroke();
  }
  return api.tex(c);
}
// the winged demon: body + legs (pivot at the hips) + one wing (mirrored for the other side). Faces +z, origin at the chest.
function scHel_demonGeos() {
  const sk = 0x2a0e0c, sk2 = 0x3c1410, hn = 0x8a7a60, cl = 0xd8ccb0;
  const body = [], legs = [], wing = [];
  body.push({ g: new THREE.CylinderGeometry(0.8, 0.5, 2.3, 8), m: scHel_m4(0, 0.2, 0), c: sk });
  body.push({ g: new THREE.BoxGeometry(1.9, 0.7, 0.9), m: scHel_m4(0, 1.15, -0.05), c: sk2 });
  body.push({ g: new THREE.BoxGeometry(0.9, 0.55, 0.65), m: scHel_m4(0, -1.05, 0), c: sk });
  for (let k = 0; k < 4; k++) body.push({ g: new THREE.BoxGeometry(1.1 - k * 0.12, 0.06, 0.05), m: scHel_m4(0, 0.75 - k * 0.28, 0.66), c: 0x120606 });
  body.push({ g: new THREE.DodecahedronGeometry(0.5, 0), m: scHel_m4(0, 1.95, 0.35, 0, 0, 0, 1, 1.1, 1.15), c: sk2 });
  body.push({ g: new THREE.BoxGeometry(0.55, 0.3, 0.55), m: scHel_m4(0, 1.6, 0.75, 0.3, 0, 0), c: sk });
  for (let k = 0; k < 5; k++) body.push({ g: new THREE.ConeGeometry(0.05, 0.25, 3), m: scHel_m4(-0.2 + k * 0.1, 1.42, 0.98, Math.PI, 0, 0), c: cl });
  for (const sx of [-1, 1]) {
    scHel_hornParts(body, sx, sx * 0.35, 2.25, 0.25, 0.55, hn);
    const sh = [sx * 0.95, 1.25, 0], el = [sx * 1.6, 0.2, 0.55], hd = [sx * 1.15, -0.65, 1.25];
    body.push({ g: new THREE.CylinderGeometry(0.2, 0.26, 1, 6), m: scHel_seg(...sh, ...el, 1), c: sk });
    body.push({ g: new THREE.CylinderGeometry(0.14, 0.2, 1, 6), m: scHel_seg(...el, ...hd, 1), c: sk });
    for (let k = 0; k < 3; k++) body.push({ g: new THREE.ConeGeometry(0.05, 0.55, 4), m: scHel_seg(hd[0], hd[1], hd[2], hd[0] + (k - 1) * 0.15, hd[1] - 0.35, hd[2] + 0.4, 1), c: cl });
    // legs (separate mesh, pivot at the hips = local origin of the legs group placed at y -1.05)
    const hip = [sx * 0.38, 0, 0], kn = [sx * 0.62, -0.95, 0.75], an = [sx * 0.5, -2.0, 0.15];
    legs.push({ g: new THREE.CylinderGeometry(0.22, 0.3, 1, 6), m: scHel_seg(...hip, ...kn, 1), c: sk });
    legs.push({ g: new THREE.CylinderGeometry(0.13, 0.2, 1, 6), m: scHel_seg(...kn, ...an, 1), c: sk });
    for (let k = 0; k < 4; k++) { const a = (k - 1.5) * 0.5; legs.push({ g: new THREE.ConeGeometry(0.07, 0.7, 4), m: scHel_seg(an[0], an[1], an[2], an[0] + Math.sin(a) * 0.45, an[1] - 0.45, an[2] + Math.cos(a) * 0.45, 1), c: cl }); }
  }
  // spine spikes + tail
  for (let k = 0; k < 5; k++) body.push({ g: new THREE.ConeGeometry(0.12, 0.5, 4), m: scHel_m4(0, 1.3 - k * 0.5, -0.55, -0.9, 0, 0), c: 0x120606 });
  let p = [0, -1.1, -0.35], r = 0.22;
  for (let k = 0; k < 7; k++) {
    const n = [0, p[1] - 0.35 + k * 0.03, p[2] - 0.55];
    body.push({ g: new THREE.CylinderGeometry(r * 0.8, r, 1, 5), m: scHel_seg(...p, ...n, 1), c: sk }); p = n; r *= 0.82;
  }
  body.push({ g: new THREE.ConeGeometry(0.3, 0.7, 3), m: scHel_seg(...p, p[0], p[1] + 0.1, p[2] - 0.6, 1), c: 0x120606 });
  // right wing (local +x), pivot at the shoulder
  const root = [0, 0, 0], arm = [2.6, 0.8, -0.3], wr = [4.8, 1.6, -0.8];
  const tips = [[8.2, 0.6, -1.3], [7.6, -1.2, -1.6], [6.2, -2.7, -1.4], [4.0, -3.2, -1.0], [1.8, -2.4, -0.6]];
  wing.push({ g: new THREE.CylinderGeometry(0.12, 0.2, 1, 5), m: scHel_seg(...root, ...arm, 1), c: sk });
  wing.push({ g: new THREE.CylinderGeometry(0.08, 0.12, 1, 5), m: scHel_seg(...arm, ...wr, 1), c: sk });
  wing.push({ g: new THREE.ConeGeometry(0.12, 0.6, 4), m: scHel_seg(...wr, wr[0] + 0.2, wr[1] + 0.6, wr[2], 1), c: cl });
  for (const t of tips.slice(0, 4)) wing.push({ g: new THREE.CylinderGeometry(0.03, 0.07, 1, 4), m: scHel_seg(...wr, ...t, 1), c: sk });
  const mp = [];
  for (let i = 0; i < tips.length - 1; i++) { // scalloped membrane between the finger bones
    const a = tips[i], b = tips[i + 1], m = [(a[0] + b[0]) / 2 * 0.72 + wr[0] * 0.28, (a[1] + b[1]) / 2 * 0.72 + wr[1] * 0.28, (a[2] + b[2]) / 2 * 0.72 + wr[2] * 0.28];
    mp.push(...wr, ...a, ...m, ...wr, ...m, ...b);
  }
  mp.push(...root, ...wr, ...tips[4], ...root, ...arm, ...wr);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.computeVertexNormals();
  wing.push({ g: mg, m: new THREE.Matrix4(), c: 0x240504 });
  return { body: scHel_merge(body), legs: scHel_merge(legs), wing: scHel_merge(wing) };
}

// ---------- round 4: crashables (gory, low-poly) ----------
function scHel_skullPileGeo() {
  const parts = [];
  parts.push({ g: new THREE.CircleGeometry(1.5, 10), m: scHel_m4(0, 0.03, 0, -Math.PI / 2, 0, 0), c: SCHEL_BLOOD });
  const at = [[0, 0.22, 0], [0.42, 0.2, 0.1], [-0.4, 0.2, 0.15], [0.1, 0.2, 0.45], [-0.15, 0.2, -0.42], [0.38, 0.2, -0.35], [0.05, 0.55, 0.05], [0.25, 0.52, 0.25], [-0.25, 0.52, -0.1], [0.02, 0.86, 0.02]];
  at.forEach((p, i) => {
    parts.push({ g: new THREE.SphereGeometry(0.22, 7, 5), m: scHel_m4(p[0], p[1], p[2], 0, i * 1.3, 0, 0.9, 1, 1.1), c: i % 3 ? SCHEL_BONE : 0xcfc0a0 });
    parts.push({ g: new THREE.BoxGeometry(0.2, 0.1, 0.12), m: scHel_m4(p[0] + Math.sin(i * 1.3) * 0.16, p[1] - 0.14, p[2] + Math.cos(i * 1.3) * 0.16, 0, i * 1.3, 0), c: SCHEL_BONE });
    for (const sx of [-1, 1]) parts.push({ g: new THREE.SphereGeometry(0.06, 5, 4), m: scHel_m4(p[0] + Math.sin(i * 1.3 + sx * 0.45) * 0.2, p[1] + 0.02, p[2] + Math.cos(i * 1.3 + sx * 0.45) * 0.2), c: 0x080404 });
  });
  for (let k = 0; k < 4; k++) parts.push({ g: new THREE.CylinderGeometry(0.04, 0.05, 0.9, 4), m: scHel_m4(Math.cos(k * 1.7) * 0.7, 0.12, Math.sin(k * 1.7) * 0.7, Math.PI / 2, k * 1.7, 0), c: SCHEL_BONE });
  return scHel_merge(parts);
}
function scHel_groundCageGeo() { // a standing bone-and-iron cage with a corpse inside
  const parts = [];
  for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; parts.push({ g: new THREE.CylinderGeometry(0.04, 0.04, 2.6, 4), m: scHel_m4(Math.cos(a) * 0.75, 1.3, Math.sin(a) * 0.75), c: k % 2 ? SCHEL_IRON : SCHEL_BONE }); }
  for (const y of [0.05, 1.3, 2.6]) parts.push({ g: new THREE.TorusGeometry(0.75, 0.05, 4, 14), m: scHel_m4(0, y, 0, Math.PI / 2, 0, 0), c: SCHEL_IRON });
  parts.push({ g: new THREE.ConeGeometry(0.85, 0.6, 10, 1, true), m: scHel_m4(0, 2.9, 0), c: SCHEL_IRON });
  parts.push({ g: new THREE.SphereGeometry(0.16, 6, 5), m: scHel_m4(0, 3.25, 0), c: SCHEL_BONE });
  scHel_corpseParts(parts, scHel_m4(0, 2.45, 0, 0, 0.6, 0, 1, 1.02, 1));
  parts.push({ g: new THREE.CircleGeometry(0.8, 10), m: scHel_m4(0, 0.04, 0, -Math.PI / 2, 0, 0), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_impGeo() { // a small horned imp (about 1.4 m), crouched, grinning
  const parts = [], sk = 0x8a1a10, dk = 0x3a0a06;
  parts.push({ g: new THREE.SphereGeometry(0.38, 8, 6), m: scHel_m4(0, 0.7, 0, 0, 0, 0, 1, 1.15, 0.9), c: sk });
  parts.push({ g: new THREE.SphereGeometry(0.3, 8, 6), m: scHel_m4(0, 1.2, 0.1, 0, 0, 0, 1, 0.95, 1), c: sk });
  parts.push({ g: new THREE.BoxGeometry(0.3, 0.08, 0.05), m: scHel_m4(0, 1.08, 0.38), c: 0xf0e0c0 }); // teeth
  for (const sx of [-1, 1]) {
    parts.push({ g: new THREE.SphereGeometry(0.07, 5, 4), m: scHel_m4(sx * 0.12, 1.26, 0.36), c: 0xffd040 });
    parts.push({ g: new THREE.ConeGeometry(0.06, 0.35, 4), m: scHel_m4(sx * 0.17, 1.5, 0.05, -0.3, 0, -sx * 0.5), c: 0xd8ccb0 });
    parts.push({ g: new THREE.CylinderGeometry(0.06, 0.08, 0.6, 5), m: scHel_m4(sx * 0.42, 0.75, 0.15, 0.6, 0, sx * 0.4), c: sk });
    parts.push({ g: new THREE.CylinderGeometry(0.08, 0.1, 0.55, 5), m: scHel_m4(sx * 0.18, 0.28, 0.05, 0.2, 0, 0), c: dk });
    const wp = [sx * 0.2, 1.0, -0.25, sx * 1.0, 1.45, -0.5, sx * 0.85, 0.75, -0.45, sx * 0.2, 1.0, -0.25, sx * 0.85, 0.75, -0.45, sx * 0.35, 0.65, -0.3];
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.computeVertexNormals();
    parts.push({ g: wg, m: new THREE.Matrix4(), c: dk });
  }
  parts.push({ g: new THREE.CylinderGeometry(0.03, 0.06, 0.8, 4), m: scHel_seg(0, 0.5, -0.3, 0, 0.3, -1.0, 1), c: dk });
  parts.push({ g: new THREE.ConeGeometry(0.1, 0.2, 3), m: scHel_seg(0, 0.3, -1.0, 0, 0.25, -1.2, 1), c: dk });
  return scHel_merge(parts);
}
function scHel_barrelGeo() { // a burning tar barrel
  const parts = [];
  parts.push({ g: new THREE.CylinderGeometry(0.55, 0.5, 1.3, 10), m: scHel_m4(0, 0.65, 0), c: 0x2a1a10 });
  for (const y of [0.2, 0.65, 1.1]) parts.push({ g: new THREE.CylinderGeometry(0.57, 0.57, 0.08, 10), m: scHel_m4(0, y, 0), c: SCHEL_IRON });
  parts.push({ g: new THREE.CylinderGeometry(0.5, 0.5, 0.04, 10), m: scHel_m4(0, 1.27, 0), c: 0x080404 });
  parts.push({ g: new THREE.CircleGeometry(0.9, 9), m: scHel_m4(0.3, 0.03, 0.2, -Math.PI / 2, 0, 0), c: 0x0a0505 }); // spilt tar
  return scHel_merge(parts);
}
function scHel_stakeGeo() { // a body impaled on a stake
  const parts = [];
  parts.push({ g: new THREE.CylinderGeometry(0.06, 0.14, 4.2, 6), m: scHel_m4(0, 2.1, 0), c: SCHEL_WOOD });
  parts.push({ g: new THREE.ConeGeometry(0.06, 0.4, 5), m: scHel_m4(0, 4.4, 0), c: 0x6a1010 });
  scHel_corpseParts(parts, scHel_m4(0, 4.1, 0.05, 0, 0.3, 0.1, 1, 1.05, 1));
  for (let k = 0; k < 3; k++) parts.push({ g: new THREE.BoxGeometry(0.05, 1.2 + k * 0.4, 0.02), m: scHel_m4(0.05 - k * 0.04, 2.3 - k * 0.2, 0.1 + k * 0.02), c: SCHEL_BLOOD });
  parts.push({ g: new THREE.CircleGeometry(0.9, 9), m: scHel_m4(0, 0.03, 0, -Math.PI / 2, 0, 0), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}

// ---------- build ----------
function scHel_build(root, api) {
  const R = scHel_rng(666), TR = api.TRACK, L = TR.length, hw = TR.halfWidth;
  const upd = [], colliders = [];
  let gateChains = [], hangers = [];
  const mistSpots = [], props = [];
  const reserve = []; // [x, z, r] spots already used by big scenery
  const free = (x, z, r) => { for (const q of reserve) if (Math.hypot(q[0] - x, q[1] - z) < q[2] + r) return false; return true; };
  const clearOfRoad = (x, z, d) => api.trackQuery(x, z).dist >= d;

  // shared materials
  const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05, side: THREE.DoubleSide });
  // bodies and torture devices: a dull ember underglow keeps them readable in the dark
  const gMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1, side: THREE.DoubleSide, emissive: 0x2c120c, emissiveIntensity: 1 });
  const obsMat = new THREE.MeshStandardMaterial({ color: 0x1a1220, roughness: 0.16, metalness: 0.55, emissive: 0x1a0305, emissiveIntensity: 1 });
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xc9b790, roughness: 0.68, metalness: 0 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x4a4042, roughness: 0.4, metalness: 0.85 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3a10 });
  const flameTex = scHel_flameTex(api);
  const flameMat = new THREE.MeshBasicMaterial({ map: flameTex, color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const flameMat2 = new THREE.MeshBasicMaterial({ map: flameTex, color: 0xff4a10, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const glowTex = scHel_soft(api, 'rgba(255,170,80,1)', 'rgba(255,40,0,0)');
  const glowPts = []; // [x, y, z, size] -> one Points cloud of soft glows

  // ===== lava: rivers beside the road, fields between the switchbacks, lakes, the chasm =====
  const lavaTex = scHel_lavaTex(api);
  const lavaMat = new THREE.MeshBasicMaterial({ map: lavaTex, color: 0xffffff, vertexColors: true });
  world_polyOff(lavaMat, 2);
  {
    const out = { p: [], uv: [], c: [] }, CS = 16;
    let seed = 1;
    const LD = hw + 2.5; // lava keeps clear of the road edge + safety wall
    // side +1/-1, from hw+a to hw+b
    const rib = (t0, t1, sd, a, b) => scHel_lavaRibbon(api, scHel_trackLine(api, t0, t1, sd * (hw + (a + b) / 2), 5), CS, (b - a) / 2, 0.35, LD, out, seed++ * 2.7);
    rib(0.015, 0.165, -1, 7, 21);
    rib(0.065, 0.130, 1, 8, 17);
    rib(0.215, 0.340, -1, 6, 21);
    rib(0.235, 0.330, 1, 6, 17);
    rib(0.340, 0.405, 1, 6, 29);
    rib(0.455, 0.555, 1, 7, 35);     // between switchback legs 1 and 2
    rib(0.465, 0.550, -1, 7, 31);    // between legs 2 and 3
    rib(0.615, 0.700, 1, 6, 19);
    rib(0.705, 0.790, -1, 6, 18);
    rib(0.868, 0.935, -1, 6, 19);
    rib(0.935, 0.995, 1, 6, 17);
    // the lava chasm: a river crossing under the bone bridge, only as far as the ground stays low
    for (const sd of [-1, 1]) {
      const P = [], y0 = api.trackSample(0.8475).y;
      for (let k = 0; k <= 16; k++) {
        const lat = sd * (hw + 0.5 + k * 5), p = scHel_at(api, 0.8475 + 0.0012 * Math.sin(k * 0.7) * sd, lat);
        if (k > 6 && Math.abs(scHel_terrY(p.x, p.z) - y0) > 9) break;
        P.push({ x: p.x, z: p.z });
      }
      if (P.length > 2) {
        P.push({ x: P[P.length - 1].x + (P[P.length - 1].x - P[P.length - 2].x) * 0.5, z: P[P.length - 1].z + (P[P.length - 1].z - P[P.length - 2].z) * 0.5 });
        scHel_lavaRibbon(api, P, CS, 8, 0.35, hw + 0.6, out, sd * 3, false);
      }
    }
    // lakes inside the hairpins + a few far lakes in low ground
    scHel_lavaLake(api, 186, -135, 26, 0.35, LD, CS, out);
    scHel_lavaLake(api, 50, -73, 26, 0.35, LD, CS, out);
    const far = [];
    for (let i = 0; i < 400 && far.length < 7; i++) {
      const x = (R() * 2 - 1) * 560, z = (R() * 2 - 1) * 560, q = api.trackQuery(x, z);
      if (q.dist < 70 || q.dist > 300) continue;
      const h0 = scHel_terrY(x, z); let ok = true;
      for (let k = 0; k < 8 && ok; k++) { const a = k * 0.785; if (Math.abs(scHel_terrY(x + Math.cos(a) * 30, z + Math.sin(a) * 30) - h0) > 7) ok = false; }
      if (!ok || far.some(f => Math.hypot(f[0] - x, f[1] - z) < 140)) continue;
      far.push([x, z]);
    }
    for (const f of far) { const r = 26 + R() * 22; scHel_lavaLake(api, f[0], f[1], r, 0.45, LD, CS, out); reserve.push([f[0], f[1], r]); glowPts.push([f[0], scHel_terrY(f[0], f[1]) + 6, f[1], 90]); }
    reserve.push([186, -135, 24], [50, -73, 22]);
    // lava seas: the whole road width turns to lava, only the narrow bridge (|lat| < SCHEL_BR_HW) crosses it
    {
      const half = [SCHEL_BR_HW, 3.6, 4.6, 6.2, 8.5, hw - 1, hw + 1.2, hw + 3, hw + 6, hw + 10, hw + 16, hw + 24, hw + 34];
      const sm = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
      for (const br of SCHEL_BRIDGES) {
        const n = Math.ceil((br[1] - br[0]) * L / 2.5), rows = [];
        for (let i = 0; i <= n; i++) {
          const t = br[0] + (br[1] - br[0]) * i / n, s0 = api.trackSample(t), endD = Math.min(t - br[0], br[1] - t) * L;
          const row = [], w = scHel_brW(SCHEL_BRIDGES.indexOf(br), t, L, hw), far = hw + 34, sc = (far - w) / (far - SCHEL_BR_HW);
          const halfT = half.map(v => w + (v - SCHEL_BR_HW) * sc);
          for (const sd of [-1, 1]) {
            const lats = sd < 0 ? halfT.slice().reverse().map(v => -v) : halfT;
            const seg = [];
            for (const lat of lats) {
              const a2 = Math.abs(lat), x = s0.x - s0.dz * lat, z = s0.z + s0.dx * lat, q = api.trackQuery(x, z);
              let dt = Math.abs(q.t - t); if (dt > 0.5) dt = 1 - dt;
              const y = a2 <= hw + 1.2 ? s0.y + 0.11 : scHel_terrY(x, z) + 0.45;
              const c = (0.3 + 0.7 * sm(w, w + 2.8, a2)) * (0.35 + 0.65 * Math.min(1, endD / 5)) * (a2 > hw + 20 ? 1 - 0.7 * sm(hw + 20, hw + 34, a2) : 1);
              seg.push({ x, z, y, ok: dt < 0.06 || q.dist >= hw + 2.5, u: x / CS, v: z / CS, c });
            }
            row.push(seg);
          }
          rows.push(row);
        }
        for (let i = 0; i < n; i++) for (let h = 0; h < 2; h++) for (let k = 0; k < half.length - 1; k++)
          scHel_quad(rows[i][h][k], rows[i][h][k + 1], rows[i + 1][h][k], rows[i + 1][h][k + 1], out);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(out.p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(out.c, 3));
    const lava = new THREE.Mesh(g, lavaMat); root.add(lava);
    upd.push((dt, time) => {
      lavaTex.offset.set(time * 0.012, -time * 0.03);
      const k = 0.88 + 0.12 * Math.sin(time * 1.7) * Math.sin(time * 0.63 + 1);
      lavaMat.color.setRGB(k, k * (0.9 + 0.1 * Math.sin(time * 2.3)), k * 0.85);
    });
  }

  // ===== gate of hell over the start (faces the grid) =====
  {
    const s = scHel_at(api, 0.004, 0), parts = [], gx = hw + 5.5;
    const wpos = (lx) => ({ x: s.x + s.dz * lx, z: s.z - s.dx * lx }); // local x (rotation yaw) -> world
    for (const sd of [-1, 1]) {
      const x = sd * gx;
      parts.push({ g: new THREE.CylinderGeometry(1.7, 2.7, 24, 6), m: scHel_m4(x, 11, 0), c: 0x17101a });
      parts.push({ g: new THREE.BoxGeometry(6.5, 2.4, 6.5), m: scHel_m4(x, 0.6, 0), c: 0x2a1e1c });
      for (let k = 0; k < 5; k++) { // jagged buttress spikes
        const a = k / 5 * 6.283 + 0.3;
        parts.push({ g: new THREE.ConeGeometry(0.8, 7 + (k % 3) * 2, 5), m: scHel_m4(x + Math.cos(a) * 2.6, 4 + (k % 2) * 2, Math.sin(a) * 2.6, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35), c: 0x120c12 });
      }
      parts.push({ g: new THREE.CylinderGeometry(2.6, 1.4, 1.8, 8, 1, true), m: scHel_m4(x, 24.5, 0), c: 0x3a2a22 }); // brazier
      parts.push({ g: new THREE.CylinderGeometry(2.4, 2.4, 0.2, 8), m: scHel_m4(x, 24.6, 0), c: 0xff6a20 });
      const w = wpos(x);
      glowPts.push([w.x, s.y + 28, w.z, 26]);
      colliders.push({ kind: 'circle', x: w.x, z: w.z, r: 3.2, top: s.y + 24 });
      reserve.push([w.x, w.z, 6]);
    }
    // crossbeam with downward teeth
    parts.push({ g: new THREE.BoxGeometry(2 * gx + 4, 2.6, 3), m: scHel_m4(0, 20, 0), c: 0x1e1418 });
    parts.push({ g: new THREE.BoxGeometry(2 * gx - 4, 1.2, 2.2), m: scHel_m4(0, 18.3, 0), c: 0x2a1e1c });
    const nT = Math.floor((gx - 2.5) / 2.8);
    for (let k = -nT; k <= nT; k++) { const x = k * 2.8; parts.push({ g: new THREE.ConeGeometry(0.55, 2.8 + (Math.abs(k) % 2) * 1.5, 5), m: scHel_m4(x, 16.4 - (Math.abs(k) % 2) * 0.75, 0, Math.PI, 0, 0), c: 0xcab890 }); }
    const sk = [];
    scHel_skullParts(sk, 2.1, 0xcdbb94, 0x0a0505);
    const up = new THREE.Matrix4().makeTranslation(0, 24.6, 0.4);
    for (const q of sk) { q.m = up.clone().multiply(q.m); parts.push(q); }
    const gate = new THREE.Mesh(scHel_merge(parts), vcMat); gate.castShadow = true;
    gate.position.set(s.x, s.y - 0.2, s.z); gate.rotation.y = s.yaw + Math.PI; root.add(gate);
    // glowing eyes + brazier fire
    const fx = new THREE.Group(); fx.position.copy(gate.position); fx.rotation.y = gate.rotation.y; root.add(fx);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), eyeMat); e.position.set(sx * 0.55 * 2.1, 24.6, 0.4 + 1.25 * 2.1); fx.add(e); }
    const ff = [];
    for (const sd of [-1, 1]) for (const [mat, r, h] of [[flameMat2, 2.2, 9], [flameMat, 1.4, 6]]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10, 1, true), mat); f.position.set(sd * gx, 25 + h / 2, 0); fx.add(f); ff.push([f, h, R() * 10]);
    }
    glowPts.push([s.x, s.y + 24.6, s.z, 18]);
    upd.push((dt, time) => {
      for (const [f, h, ph] of ff) { const k = 0.85 + 0.25 * Math.sin(time * 9 + ph) * Math.sin(time * 5.3 + ph * 2); f.scale.set(1 + 0.1 * Math.sin(time * 13 + ph), k, 1); f.position.y = 25 + h * k / 2; }
      eyeMat.color.setRGB(1, 0.2 + 0.1 * Math.sin(time * 4), 0.05);
    });
    // chains hanging from the beam (posed with the other chains below)
    gateChains = [-(gx - 4), -(gx - 10), gx - 10, gx - 4].map(lx => { const w = wpos(lx); return { x: w.x, z: w.z, y: s.y + 17.6, n: 9 }; });
  }

  // ===== obsidian spikes (instanced) =====
  {
    const geo = new THREE.ConeGeometry(1, 1, 5); geo.translate(0, 0.5, 0);
    const N = 520, inst = new THREE.InstancedMesh(geo, obsMat, N);
    let n = 0;
    const place = (x, z, r, h, tilt) => {
      if (n >= N) return;
      const y = scHel_terrY(x, z) - 0.6;
      inst.setMatrixAt(n++, scHel_m4(x, y, z, (R() - 0.5) * tilt, R() * 6.28, (R() - 0.5) * tilt, r, h, r));
    };
    // clusters near the road (15-40 m) and a wide scatter
    for (let i = 0; i < 2600 && n < 300; i++) {
      const t = R(), sd = R() < 0.5 ? -1 : 1, lat = sd * (hw + 5 + R() * 30), p = scHel_at(api, t, lat);
      if (!clearOfRoad(p.x, p.z, hw + 4.5) || !free(p.x, p.z, 3)) continue;
      const r = 0.6 + R() * 1.6, h = 4 + R() * 12;
      place(p.x, p.z, r, h, 0.5);
      for (let k = 0; k < 2; k++) { const ax = p.x + (R() - 0.5) * 5, az = p.z + (R() - 0.5) * 5; if (clearOfRoad(ax, az, hw + 4)) place(ax, az, r * 0.5, h * (0.3 + R() * 0.4), 0.9); }
      const q = api.trackQuery(p.x, p.z); if (q.dist < hw + 11) colliders.push({ kind: 'circle', x: p.x, z: p.z, r: r * 0.9, top: p.y + h });
    }
    for (let i = 0; i < 3000 && n < N; i++) {
      const x = (R() * 2 - 1) * 650, z = (R() * 2 - 1) * 650;
      if (!clearOfRoad(x, z, hw + 34) || !free(x, z, 4)) continue;
      place(x, z, 2 + R() * 5, 12 + R() * 34, 0.35);
    }
    inst.count = n; inst.castShadow = true; inst.receiveShadow = true; root.add(inst);
  }

  // ===== demon statues (instanced merged prefab) + glowing eyes =====
  {
    const geo = scHel_statueGeo();
    const spots = [[0.030, -1, 1.0], [0.120, 1, 1.1], [0.205, -1, 1.4], [0.270, 1, 1.0], [0.385, -1, 1.2], [0.520, -1, 0.9], [0.665, 1, 1.1],
      [0.775, 1, 1.2], [0.880, -1, 1.0], [0.955, 1, 1.15], [0.835, -1, 1.5], [0.835, 1, 1.5]];
    const M = [];
    for (const [t, sd, sc] of spots) {
      const lat = sd * (hw + 10 + sc * 2), p = scHel_at(api, t, lat);
      if (!clearOfRoad(p.x, p.z, hw + 7) || !free(p.x, p.z, 4)) continue;
      const y = Math.min(scHel_terrY(p.x, p.z), p.y + 0.5) - 0.3;
      M.push(scHel_m4(p.x, y, p.z, 0, p.yaw + (sd > 0 ? Math.PI / 2 : -Math.PI / 2), 0, sc));
      colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 2.6 * sc, top: y + 10 * sc });
      reserve.push([p.x, p.z, 4 * sc]);
    }
    // giant sentinel rising from the hairpin-A lava lake
    M.push(scHel_m4(186, scHel_terrY(186, -135) - 3, -135, 0, Math.atan2(206 - 186, -174 + 135) + Math.PI, 0, 2.6));
    const inst = new THREE.InstancedMesh(geo, vcMat, M.length);
    const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 6, 5), eyeMat, M.length * 2);
    M.forEach((m, i) => {
      inst.setMatrixAt(i, m);
      for (const sx of [-1, 1]) eyes.setMatrixAt(i * 2 + (sx > 0 ? 1 : 0), m.clone().multiply(new THREE.Matrix4().makeTranslation(sx * 0.32, 7.38, 1.32)));
      const e = new THREE.Vector3(0, 7.4, 1.4).applyMatrix4(m); glowPts.push([e.x, e.y, e.z, 5 * Math.cbrt(m.determinant())]);
    });
    inst.castShadow = true; inst.receiveShadow = true; root.add(inst, eyes);
  }

  // ===== fire pillars on braziers (instanced) =====
  const flames = [];
  {
    const spots = [];
    for (let i = 0; i < 26; i++) {
      const t = 0.02 + i / 26 + (R() - 0.5) * 0.008, sd = i % 2 ? 1 : -1, lat = sd * (hw + 5.5), p = scHel_at(api, t, lat);
      if (!clearOfRoad(p.x, p.z, hw + 4.5) || !free(p.x, p.z, 2.5)) continue;
      spots.push([p.x, Math.min(scHel_terrY(p.x, p.z), p.y + 0.3) - 0.2, p.z]); reserve.push([p.x, p.z, 2.5]);
      colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 1.7, top: p.y + 5 });
    }
    // fire braziers mark both ends of each narrow bridge
    for (const br of SCHEL_BRIDGES) for (const t of [br[0] - 0.005, br[1] + 0.005]) for (const sd of [-1, 1]) {
      const p = scHel_at(api, t, sd * (hw + 2.4));
      spots.push([p.x, p.y - 0.4, p.z]); reserve.push([p.x, p.z, 2.5]);
      colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 1.7, top: p.y + 5 });
    }
    const base = new THREE.InstancedMesh(scHel_brazierGeo(), vcMat, spots.length);
    const f1 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 1, 9, 1, true).translate(0, 0.5, 0), flameMat2, spots.length);
    const f2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.0, 1, 9, 1, true).translate(0, 0.5, 0), flameMat, spots.length);
    spots.forEach((s, i) => {
      base.setMatrixAt(i, scHel_m4(s[0], s[1], s[2]));
      flames.push({ x: s[0], y: s[1] + 4.4, z: s[2], h: 7 + R() * 5, ph: R() * 10, sp: 7 + R() * 5 });
      glowPts.push([s[0], s[1] + 8, s[2], 22]);
    });
    base.castShadow = true; root.add(base, f1, f2);
    const m4 = new THREE.Matrix4();
    upd.push((dt, time) => {
      flames.forEach((f, i) => {
        const w = Math.sin(time * f.sp + f.ph), w2 = Math.sin(time * f.sp * 1.7 + f.ph * 2);
        const h = f.h * (0.8 + 0.25 * w * w2 + 0.1 * w);
        f1.setMatrixAt(i, scHel_m4(f.x, f.y, f.z, 0, time * 0.7 + f.ph, 0, 1 + 0.12 * w2, h, 1 + 0.12 * w, m4));
        f2.setMatrixAt(i, scHel_m4(f.x, f.y, f.z, 0, -time + f.ph, 0, 1, h * 0.7, 1, m4));
      });
      f1.instanceMatrix.needsUpdate = true; f2.instanceMatrix.needsUpdate = true;
    });
  }

  // ===== rib-cage bone bridge over the lava chasm + bone railings =====
  {
    const RR = hw + 4.2, ribG = new THREE.TorusGeometry(RR, 0.62, 5, 22, Math.PI);
    const spots = [];
    for (let k = 0; k < 8; k++) spots.push(0.8305 + k * 0.0042);
    const ribs = new THREE.InstancedMesh(ribG, boneMat, spots.length);
    const vg = new THREE.CylinderGeometry(1.0, 1.0, 3.2, 8); vg.rotateX(Math.PI / 2);
    const vert = new THREE.InstancedMesh(vg, boneMat, spots.length * 2);
    const spike = new THREE.InstancedMesh(new THREE.ConeGeometry(0.55, 2.6, 5), boneMat, spots.length);
    spots.forEach((t, i) => {
      const p = scHel_at(api, t, 0);
      const m = scHel_m4(p.x, p.y - 0.8, p.z, 0, p.yaw, 0, 1, 1.18 - 0.04 * Math.abs(i - 3.5), 1);
      ribs.setMatrixAt(i, m);
      const top = (RR * (1.18 - 0.04 * Math.abs(i - 3.5))) + p.y - 0.8;
      vert.setMatrixAt(i * 2, scHel_m4(p.x, top + 0.9, p.z, 0, p.yaw, 0));
      const p2 = scHel_at(api, t + 0.0021, 0);
      vert.setMatrixAt(i * 2 + 1, scHel_m4(p2.x, top + 0.7, p2.z, 0, p2.yaw, 0, 0.7));
      spike.setMatrixAt(i, scHel_m4(p.x, top + 2.4, p.z, -0.5, p.yaw, 0));
      for (const sd of [-1, 1]) { const f = scHel_at(api, t, sd * RR); colliders.push({ kind: 'circle', x: f.x, z: f.z, r: 1.0, top: p.y + 6 }); }
    });
    ribs.castShadow = true; root.add(ribs, vert, spike);
    // a horned skull crowning the entrance of the rib cage
    const sp = [];
    scHel_skullParts(sp, 1.6, 0xd6c49c, 0x0a0505);
    const p0 = scHel_at(api, 0.8285, 0), topY = p0.y - 0.8 + RR * 1.04;
    const sk = new THREE.Mesh(scHel_merge(sp), vcMat); sk.position.set(p0.x, topY + 2.2, p0.z); sk.rotation.y = p0.yaw + Math.PI; sk.castShadow = true; root.add(sk);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), eyeMat); e.position.set(sx * 0.55 * 1.6, 0, 1.25 * 1.6); sk.add(e); }
    glowPts.push([p0.x, topY + 2.2, p0.z, 14]);
    // bone balustrade on both edges of the bridge
    const posts = [], rails = [];
    for (let t = 0.8285; t <= 0.8625; t += 2.4 / L) for (const sd of [-1, 1]) {
      const p = scHel_at(api, t, sd * (hw + 1.2)), n = scHel_at(api, t + 2.4 / L, sd * (hw + 1.2));
      posts.push(scHel_m4(p.x, p.y + 0.75, p.z, 0, 0, 0, 1));
      if (t + 2.4 / L <= 0.8626) rails.push(scHel_seg(p.x, p.y + 1.45, p.z, n.x, n.y + 1.45, n.z, 1));
    }
    const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 1.5, 6), boneMat, posts.length);
    posts.forEach((m, i) => pm.setMatrixAt(i, m));
    const knob = new THREE.InstancedMesh(new THREE.SphereGeometry(0.36, 7, 5), boneMat, posts.length);
    posts.forEach((m, i) => knob.setMatrixAt(i, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.8, 0))));
    const rm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.18, 1, 5), boneMat, rails.length);
    rails.forEach((m, i) => rm.setMatrixAt(i, m));
    root.add(pm, knob, rm);
    for (const sd of [-1, 1]) for (let t = 0.8285; t < 0.862; t += 0.006) {
      const a = scHel_at(api, t, sd * (hw + 1.3)), b = scHel_at(api, Math.min(0.8625, t + 0.006), sd * (hw + 1.3));
      colliders.push({ kind: 'seg', ax: a.x, az: a.z, bx: b.x, bz: b.z, r: 0.55, top: Math.max(a.y, b.y) + 8 }); // tall: holds jumping cars too
    }
  }

  // ===== safety walls at the road edges (|lateral| = hw + 1.3): low obsidian kerbs with a glowing cap, chained
  // barriers along the caldera plunge; the bone bridge has its own railing. Everything is instanced (4 draw calls).
  {
    const WL = hw + 1.3, step = 5 / L, RAIL_T0 = 0.8285, RAIL_T1 = 0.8625, CH_T0 = 0.195, CH_T1 = 0.405;
    const OPEN_T0 = 0.950, OPEN_T1 = 1.190; // walls only on the dangerous part: rim, plunge, hairpins, switchbacks, jump
    const kerb = [], cap = [], posts = [], links = [];
    const inRange = (t, a, b) => t >= a - 1e-9 && t < b - 1e-9;
    for (const sd of [-1, 1]) {
      for (let t = OPEN_T1; t < OPEN_T0 + 1 - 1e-9; t += step) {
        const u = t % 1, t2 = Math.min(t + step, OPEN_T0 + 1), u2 = t2 % 1;
        if (inRange(u, RAIL_T0, RAIL_T1) || scHel_inBridge(u, 0.004) >= 0 || scHel_inBridge(u - 0.003) >= 0) continue; // no walls on the narrow bridges
        const a = scHel_at(api, u, sd * WL), b = scHel_at(api, u2, sd * WL);
        const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y, h = Math.hypot(dx, dz) || 1;
        colliders.push({ kind: 'seg', ax: a.x, az: a.z, bx: b.x, bz: b.z, r: 0.55, top: Math.max(a.y, b.y) + 3.5 });
        const yaw = Math.atan2(dx, dz), pitch = -Math.atan2(dy, h), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, mz = (a.z + b.z) / 2;
        if (inRange(u, CH_T0, CH_T1)) { // chained barrier: iron posts with two sagging chains
          posts.push(scHel_m4(a.x, a.y - 0.2, a.z, 0, yaw, 0));
          for (const hy of [1.25, 0.6]) {
            const sag = 0.45;
            links.push(scHel_seg(a.x, a.y + hy, a.z, mx, my + hy - sag, mz, 1), scHel_seg(mx, my + hy - sag, mz, b.x, b.y + hy, b.z, 1));
          }
        } else {
          kerb.push(scHel_m4(mx, my - 0.35, mz, pitch, yaw, 0, 1, 1, h + 0.12));
          cap.push(scHel_m4(mx, my + 0.86, mz, pitch, yaw, 0, 1, 1, h + 0.12));
        }
      }
    }
    const kg = new THREE.BoxGeometry(1.1, 2.4, 1), cg = new THREE.BoxGeometry(0.5, 0.12, 1);
    const km = new THREE.InstancedMesh(kg, obsMat, kerb.length); kerb.forEach((m, i) => km.setMatrixAt(i, m));
    const capMat = new THREE.MeshBasicMaterial({ color: 0xffb040 });
    const cm = new THREE.InstancedMesh(cg, capMat, cap.length); cap.forEach((m, i) => cm.setMatrixAt(i, m));
    km.receiveShadow = true; root.add(km, cm);
    const pg = new THREE.CylinderGeometry(0.22, 0.3, 3.4, 6);
    const pm = new THREE.InstancedMesh(pg, ironMat, posts.length); posts.forEach((m, i) => pm.setMatrixAt(i, m));
    const lg = new THREE.CylinderGeometry(0.09, 0.09, 1, 4);
    const lm = new THREE.InstancedMesh(lg, ironMat, links.length); links.forEach((m, i) => lm.setMatrixAt(i, m));
    const tipM = new THREE.InstancedMesh(new THREE.ConeGeometry(0.28, 0.7, 5), capMat, posts.length);
    posts.forEach((m, i) => tipM.setMatrixAt(i, m.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.95, 0))));
    root.add(pm, lm, tipM);
    upd.push((dt, time) => { const k = 0.85 + 0.15 * Math.sin(time * 3.3); capMat.color.setRGB(1, 0.62 * k + 0.1, 0.2 * k); });
  }

  // ===== gallows with hanging chains =====
  const chains = gateChains;
  {
    const spots = [[0.050, 1], [0.160, -1], [0.232, 1], [0.315, -1], [0.480, -1], [0.615, 1], [0.690, -1], [0.785, 1], [0.905, -1], [0.975, -1]];
    const M = [];
    for (const [t, sd] of spots) {
      const p = scHel_at(api, t, sd * (hw + 6.5));
      if (!clearOfRoad(p.x, p.z, hw + 5) || !free(p.x, p.z, 2)) continue;
      const y = Math.min(scHel_terrY(p.x, p.z), p.y + 0.3) - 0.3;
      // local -x must point at the road: lateral direction toward the road is -sd
      const yaw = p.yaw + (sd > 0 ? Math.PI : 0);
      M.push(scHel_m4(p.x, y, p.z, 0, yaw, 0));
      colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 1.4, top: y + 13 });
      const tip = scHel_at(api, t, sd * (hw + 1.4));
      chains.push({ x: tip.x, z: tip.z, y: y + 12.0, n: 6 + (R() * 3 | 0), hang: M.length % 2 ? 'cage' : 'body', yaw: p.yaw + R() * 3 });
      reserve.push([p.x, p.z, 3]);
    }
    const inst = new THREE.InstancedMesh(scHel_gallowsGeo(), vcMat, M.length);
    M.forEach((m, i) => inst.setMatrixAt(i, m)); inst.castShadow = true; root.add(inst);
  }
  // ===== overhead arches across the road with bodies hanging on chains =====
  const gantryT = [0.120, 0.322, 0.725, 0.932];
  {
    const px = hw + 3.5, M = [];
    for (const t of gantryT) {
      const p = scHel_at(api, t, 0);
      M.push(scHel_m4(p.x, p.y - 0.4, p.z, 0, p.yaw, 0));
      for (const sd of [-1, 1]) { const w = scHel_at(api, t, sd * px); colliders.push({ kind: 'circle', x: w.x, z: w.z, r: 1.3, top: p.y + 18 }); reserve.push([w.x, w.z, 3]); }
      for (const lat of [-6.5, 0.5, 6.2]) {
        const a = scHel_at(api, t, lat);
        chains.push({ x: a.x, z: a.z, y: p.y + 15.4, n: 4 + (R() * 3 | 0), hang: 'body', yaw: p.yaw + Math.PI + (R() - 0.5) * 1.2 });
      }
    }
    const inst = new THREE.InstancedMesh(scHel_gantryGeo(px), vcMat, M.length);
    M.forEach((m, i) => inst.setMatrixAt(i, m)); inst.castShadow = true; root.add(inst);
  }
  {
    let total = 0; for (const c of chains) total += c.n;
    const link = new THREE.TorusGeometry(0.34, 0.09, 4, 8);
    const inst = new THREE.InstancedMesh(link, ironMat, total + 8);
    const hook = new THREE.InstancedMesh(new THREE.TorusGeometry(0.5, 0.13, 4, 8, Math.PI * 1.5), ironMat, chains.length);
    const m4 = new THREE.Matrix4();
    let nB = 0, nC = 0;
    chains.forEach((c, i) => { c.ph = R() * 6; if (c.hang === 'body') c.hi = nB++; else if (c.hang === 'cage') c.hi = nC++; });
    const bodies = new THREE.InstancedMesh(scHel_corpseGeo(), gMat, Math.max(1, nB)), cages = new THREE.InstancedMesh(scHel_cageGeo(), gMat, Math.max(1, nC));
    bodies.count = nB; cages.count = nC; root.add(bodies, cages);
    const tint = new THREE.Color();
    chains.forEach((c) => { if (c.hang === 'body') bodies.setColorAt(c.hi, tint.setHSL(0.08 + R() * 0.05, 0.2 + R() * 0.2, 0.55 + R() * 0.45)); });
    hangers = chains.filter(c => c.hang === 'body');
    const pose = (time) => {
      let k = 0;
      chains.forEach((c, ci) => {
        const sw = 0.09 * Math.sin(time * 1.3 + c.ph), sw2 = 0.06 * Math.sin(time * 0.9 + c.ph * 1.7);
        for (let j = 0; j < c.n; j++) {
          const d = j * 0.58;
          inst.setMatrixAt(k++, scHel_m4(c.x + Math.sin(sw) * d, c.y - d, c.z + Math.sin(sw2) * d, 0, j % 2 ? Math.PI / 2 : 0, sw, 1, 1, 1, m4));
        }
        const d = c.n * 0.58 + 0.2;
        const ex = c.x + Math.sin(sw) * d, ey = c.y - d, ez = c.z + Math.sin(sw2) * d;
        hook.setMatrixAt(ci, scHel_m4(ex, ey, ez, 0, 0, Math.PI, 1, 1, 1, m4));
        if (c.hang) {
          const yaw = c.yaw + 0.35 * Math.sin(time * 0.37 + c.ph);
          (c.hang === 'body' ? bodies : cages).setMatrixAt(c.hi, scHel_m4(ex, ey - 0.25, ez, sw2, yaw, sw, c.hang === 'body' ? 1.8 : 1.4, undefined, undefined, m4));
          c.fx = ex + Math.sin(sw) * 4; c.fy = ey - 4.3; c.fz = ez + Math.sin(sw2) * 4; // feet (blood drips)
        }
      });
      inst.count = k; inst.instanceMatrix.needsUpdate = true; hook.instanceMatrix.needsUpdate = true;
      bodies.instanceMatrix.needsUpdate = true; cages.instanceMatrix.needsUpdate = true;
    };
    pose(0); root.add(inst, hook);
    let acc = 0;
    upd.push((dt, time) => { acc += dt; if (acc > 1 / 30) { acc = 0; pose(time); } });
  }

  // ===== brimstone: sulphur rocks around steaming vents =====
  const vents = [];
  {
    const geo = new THREE.DodecahedronGeometry(1, 0);
    const N = 160, inst = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0 }), N);
    const col = new THREE.Color();
    let n = 0;
    for (let i = 0; i < 400 && vents.length < 16; i++) {
      const t = R(), sd = R() < 0.5 ? -1 : 1, p = scHel_at(api, t, sd * (hw + 8 + R() * 28));
      if (!clearOfRoad(p.x, p.z, hw + 6) || !free(p.x, p.z, 5)) continue;
      const y0 = scHel_terrY(p.x, p.z);
      vents.push([p.x, y0 + 0.5, p.z]); reserve.push([p.x, p.z, 5]);
      for (let k = 0; k < 10 && n < N; k++) {
        const a = R() * 6.28, d = 1.5 + R() * 4, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, s = 0.5 + R() * 1.3;
        inst.setMatrixAt(n, scHel_m4(x, scHel_terrY(x, z) + s * 0.2, z, R() * 3, R() * 3, R() * 3, s, s * (0.6 + R() * 0.5), s));
        inst.setColorAt(n, col.setHSL(0.13 + R() * 0.03, 0.85, 0.35 + R() * 0.25)); n++;
      }
    }
    inst.count = n; inst.receiveShadow = true; root.add(inst);
  }

  // ===== round 3: torture grounds beside the road, skull pikes, blood =====
  const bloodPools = []; // [x, y, z, r]
  {
    const types = { maiden: scHel_maidenGeo(), rack: scHel_rackGeo(), wheel: scHel_wheelGeo(), pillory: scHel_pilloryGeo(), chair: scHel_chairGeo(), block: scHel_blockGeo(), hooks: scHel_hooksGeo() };
    const spots = [[0.035, 1, 'maiden'], [0.042, -1, 'pillory'], [0.098, 1, 'wheel'], [0.135, -1, 'rack'], [0.205, 1, 'chair'], [0.222, -1, 'block'],
      [0.300, -1, 'rack'], [0.312, 1, 'hooks'], [0.345, -1, 'maiden'], [0.372, 1, 'wheel'], [0.622, -1, 'pillory'], [0.712, 1, 'rack'], [0.738, -1, 'chair'],
      [0.770, 1, 'maiden'], [0.790, -1, 'hooks'], [0.886, 1, 'hooks'], [0.902, -1, 'wheel'], [0.946, -1, 'block'], [0.966, 1, 'chair']];
    const M = {}; for (const k in types) M[k] = [];
    for (const [t0, sd, type] of spots) {
      for (const dtt of [0, 0.006, -0.006, 0.012, -0.012]) {
        const t = t0 + dtt, lat = sd * (hw + 6.5 + R() * 2.5), p = scHel_at(api, t, lat);
        if (!clearOfRoad(p.x, p.z, hw + 5) || !free(p.x, p.z, 3.2)) continue;
        const y = Math.min(scHel_terrY(p.x, p.z), p.y + 0.3) - 0.05;
        props.push([type, +p.x.toFixed(1), +p.z.toFixed(1), +t.toFixed(3), sd]);
        M[type].push(scHel_m4(p.x, y, p.z, 0, p.yaw + (sd > 0 ? Math.PI / 2 : -Math.PI / 2) + (R() - 0.5) * 0.5, 0, 1.6));
        colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 2.0, top: y + 5 });
        reserve.push([p.x, p.z, 3.4]);
        bloodPools.push([p.x + (R() - 0.5) * 3, p.z + (R() - 0.5) * 3, 1.0 + R() * 1.4]);
        mistSpots.push([p.x, y, p.z]);
        break;
      }
    }
    for (const k in types) { if (!M[k].length) continue; const im = new THREE.InstancedMesh(types[k], gMat, M[k].length); M[k].forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; root.add(im); }
    // rows of skull pikes along the road
    const pikes = [];
    for (const [t0, t1, sides] of [[0.022, 0.058, [-1, 1]], [0.196, 0.238, [-1, 1]], [0.865, 0.905, [-1]], [0.705, 0.73, [1]], [0.33, 0.36, [1]]]) for (const sd of sides) for (let t = t0; t < t1; t += 4.5 / L) {
      const p = scHel_at(api, t, sd * (hw + 4.6 + R() * 0.8));
      if (!clearOfRoad(p.x, p.z, hw + 3.5) || !free(p.x, p.z, 1)) continue;
      pikes.push(scHel_m4(p.x, Math.min(scHel_terrY(p.x, p.z), p.y + 0.3) - 0.2, p.z, (R() - 0.5) * 0.25, R() * 6.28, (R() - 0.5) * 0.25, 1.1 + R() * 0.3));
    }
    const pm = new THREE.InstancedMesh(scHel_pikeGeo(), gMat, Math.max(1, pikes.length)); pm.count = pikes.length; pikes.forEach((m, i) => pm.setMatrixAt(i, m)); root.add(pm);
    // glossy blood pools on the ground (devices, under the gallows bodies)
    for (const c of hangers) if (api.trackQuery(c.x, c.z).dist > hw) bloodPools.push([c.x + (R() - 0.5), c.z + (R() - 0.5), 1.2 + R()]);
    const pg = new THREE.CircleGeometry(1, 12), pa = pg.attributes.position;
    for (let i = 1; i < pa.count; i++) { const k = 0.7 + 0.5 * Math.sin(i * 2.7) * Math.sin(i * 1.3); pa.setX(i, pa.getX(i) * k); pa.setY(i, pa.getY(i) * k); }
    pg.rotateX(-Math.PI / 2);
    const poolMat = world_polyOff(new THREE.MeshStandardMaterial({ color: 0x2e0202, roughness: 0.12, metalness: 0.35, emissive: 0x120000 }), 2);
    const pools = new THREE.InstancedMesh(pg, poolMat, bloodPools.length);
    bloodPools.forEach((b, i) => pools.setMatrixAt(i, scHel_m4(b[0], scHel_terrY(b[0], b[1]) + 0.07, b[1], 0, R() * 6, 0, b[2], 1, b[2] * (0.6 + R() * 0.5))));
    root.add(pools);
    // blood on the road: under the hanging bodies, smeared along the edges, drag marks
    const bt = scHel_bloodTex(api), geos = [];
    for (const t of gantryT) geos.push(api.strip(t - 7 / L, t + 7 / L, -9, 9, 0.1, 6, 18));
    for (const [t0, t1] of [[0.02, 0.06], [0.205, 0.235], [0.30, 0.335], [0.70, 0.74], [0.875, 0.90], [0.925, 0.955]]) {
      geos.push(api.strip(t0, t1, -hw, -hw + 3, 0.1, Math.ceil((t1 - t0) * L / 3), 12));
      geos.push(api.strip(t0 + 0.004, t1 - 0.002, hw - 3, hw, 0.1, Math.ceil((t1 - t0) * L / 3), 12));
    }
    const bm = world_polyOff(new THREE.MeshStandardMaterial({ map: bt, transparent: true, depthWrite: false, roughness: 0.25, metalness: 0.2, color: 0xffffff }), 3);
    root.add(new THREE.Mesh(scHel_cat(geos), bm));
  }
  // ===== round 3: the narrow bridges over the lava seas (stone spine, white-hot edges, bone knobs) =====
  {
    const deckTex = scHel_roadTex(api);
    const deckMat = new THREE.MeshStandardMaterial({ map: deckTex, color: 0xb8a8a0, roughness: 0.85, metalness: 0.05 });
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0 });
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xff7a30, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
    const deck = [], edge = [], halo = [], knobs = [];
    for (const br of SCHEL_BRIDGES) {
      const segs = Math.ceil((br[1] - br[0]) * L / 2), t0 = br[0] - 0.0015, t1 = br[1] + 0.0015;
      deck.push(api.strip(t0, t1, -SCHEL_BR_HW, SCHEL_BR_HW, 0.17, segs, 4 * SCHEL_BR_HW));
      for (const sd of [-1, 1]) {
        const a = sd * SCHEL_BR_HW, b = sd * (SCHEL_BR_HW - 0.38);
        edge.push(api.strip(t0, t1, Math.min(a, b), Math.max(a, b), 0.2, segs, 10));
        halo.push(api.strip(t0, t1, Math.min(a, a + sd * 1.1), Math.max(a, a + sd * 1.1), 0.16, segs, 10));
        for (let t = br[0]; t <= br[1]; t += 5 / L) { const p = scHel_at(api, t, sd * (SCHEL_BR_HW + 0.2)); knobs.push(scHel_m4(p.x, p.y + 0.15, p.z, 0, p.yaw, 0)); }
      }
    }
    const dm = new THREE.Mesh(scHel_cat(deck), world_polyOff(deckMat, 6)); dm.receiveShadow = true;
    root.add(dm, new THREE.Mesh(scHel_cat(edge), world_polyOff(edgeMat, 7)), new THREE.Mesh(scHel_cat(halo), world_polyOff(haloMat, 6)));
    const kg = new THREE.SphereGeometry(0.32, 7, 5); kg.scale(1, 0.8, 1.6);
    const km = new THREE.InstancedMesh(kg, boneMat, knobs.length); knobs.forEach((m, i) => km.setMatrixAt(i, m)); root.add(km);
    upd.push((dt, time) => { haloMat.opacity = 0.35 + 0.15 * Math.sin(time * 4); });
    for (const br of SCHEL_BRIDGES) { const p = scHel_at(api, (br[0] + br[1]) / 2, 0); glowPts.push([p.x, p.y + 6, p.z, 95]); }
  }
  // ===== round 3: blood dripping from the hanging bodies + red mist =====
  {
    const ND = 160, pos = new Float32Array(ND * 3), vy = new Float32Array(ND), own = new Int16Array(ND);
    const body = hangers.filter(c => c.hang === 'body');
    for (const c of body) c.gy = api.groundHeight(c.x, c.z);
    for (let i = 0; i < ND; i++) { own[i] = i % Math.max(1, body.length); pos[i * 3 + 1] = -999; vy[i] = -R() * 8; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const drips = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x8a0606, size: 0.32, transparent: true, opacity: 0.9, depthWrite: false }));
    drips.frustumCulled = false; root.add(drips);
    upd.push((dt) => {
      if (!body.length) return;
      const d = Math.min(dt, 0.05);
      for (let i = 0; i < ND; i++) {
        const c = body[own[i]], j = i * 3;
        if (c.fy == null) continue;
        if (pos[j + 1] < c.gy || pos[j + 1] < -900) { if (R() < 0.04) { pos[j] = c.fx + (R() - 0.5) * 0.5; pos[j + 1] = c.fy + R() * 1.5; pos[j + 2] = c.fz + (R() - 0.5) * 0.5; vy[i] = 0; } else { pos[j + 1] = -999; continue; } }
        vy[i] -= 18 * d; pos[j + 1] += vy[i] * d;
      }
      g.attributes.position.needsUpdate = true;
    });
    // red mist drifting low around the torture grounds and under the arches
    for (const t of gantryT) { const p = scHel_at(api, t, 0); mistSpots.push([p.x, p.y, p.z]); }
    const NM = Math.min(240, mistSpots.length * 12), mp = new Float32Array(NM * 3), base = new Float32Array(NM * 3), ph = new Float32Array(NM);
    for (let i = 0; i < NM; i++) { const s0 = mistSpots[i % mistSpots.length]; base[i * 3] = s0[0] + (R() - 0.5) * 22; base[i * 3 + 1] = s0[1] + 0.8 + R() * 3; base[i * 3 + 2] = s0[2] + (R() - 0.5) * 22; ph[i] = R() * 6.28; }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    const mist = new THREE.Points(mg, new THREE.PointsMaterial({ color: 0x7a0806, size: 16, map: scHel_soft(api, 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)'), transparent: true, opacity: 0.32, depthWrite: false }));
    mist.frustumCulled = false; root.add(mist);
    upd.push((dt, time) => {
      for (let i = 0; i < NM; i++) { const j = i * 3; mp[j] = base[j] + Math.sin(time * 0.2 + ph[i]) * 4; mp[j + 1] = base[j + 1] + Math.sin(time * 0.5 + ph[i] * 2) * 0.6; mp[j + 2] = base[j + 2] + Math.cos(time * 0.17 + ph[i]) * 4; }
      mg.attributes.position.needsUpdate = true;
    });
  }
  // ===== soft glows (one Points cloud) =====
  {
    const gp = glowPts, small = [], big = [];
    gp.forEach(p => (p[3] > 40 ? big : small).push(p));
    for (const [arr, size, op] of [[small, 16, 0.55], [big, 110, 0.35]]) {
      if (!arr.length) continue;
      const pp = new Float32Array(arr.length * 3); arr.forEach((p, i) => { pp[i * 3] = p[0]; pp[i * 3 + 1] = p[1]; pp[i * 3 + 2] = p[2]; });
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
      const pts = new THREE.Points(gg, new THREE.PointsMaterial({ map: glowTex, size, sizeAttenuation: true, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xff7a30 }));
      root.add(pts);
      upd.push((dt, time) => { pts.material.opacity = op * (0.85 + 0.15 * Math.sin(time * 6.3) * Math.sin(time * 3.1)); });
    }
  }

  // ===== the erupting volcano on the horizon =====
  {
    const vx = -610, vz = -430, by = scHel_terrY(vx, vz) - 20, H = 300;
    const cone = new THREE.CylinderGeometry(46, 330, H, 40, 8, true);
    const pa = cone.attributes.position, col = new Float32Array(pa.count * 3), c = new THREE.Color(), dark = new THREE.Color(0x1a0a08), hot = new THREE.Color(0x7a1606);
    for (let i = 0; i < pa.count; i++) {
      const y = pa.getY(i) / H + 0.5, a = Math.atan2(pa.getZ(i), pa.getX(i));
      const r = Math.hypot(pa.getX(i), pa.getZ(i)); const j = 1 + 0.06 * Math.sin(a * 7) + 0.04 * Math.sin(a * 13 + y * 9);
      pa.setX(i, pa.getX(i) * j); pa.setZ(i, pa.getZ(i) * j); void r;
      const streak = Math.pow(Math.max(0, Math.sin(a * 6 + y * 2)), 12) * y * y;
      c.copy(dark).lerp(hot, Math.min(1, y * y * 0.8 + streak * 2.5));
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    cone.setAttribute('color', new THREE.BufferAttribute(col, 3)); cone.computeVertexNormals();
    const vol = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
    vol.position.set(vx, by + H / 2, vz); root.add(vol);
    const crater = new THREE.Mesh(new THREE.CircleGeometry(48, 24), new THREE.MeshBasicMaterial({ color: 0xffa040, fog: false }));
    crater.rotation.x = -Math.PI / 2; crater.position.set(vx, by + H - 6, vz); root.add(crater);
    const cg = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff6020, transparent: true, opacity: 0.85, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    cg.position.set(vx, by + H + 30, vz); cg.scale.set(340, 260, 1); root.add(cg);
    // smoke plume
    const smokeTex = scHel_soft(api, 'rgba(70,40,36,0.9)', 'rgba(40,20,18,0)');
    const smoke = [];
    for (let i = 0; i < 7; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.8, fog: false, depthWrite: false }));
      root.add(sp); smoke.push({ sp, ph: i / 7 });
    }
    // eruption: ballistic lava bombs
    const NB = 260, bp = new Float32Array(NB * 3), bv = new Float32Array(NB * 3), bl = new Float32Array(NB);
    const spawn = (i) => {
      const a = R() * 6.28, s = 25 + R() * 60;
      bp[i * 3] = vx; bp[i * 3 + 1] = by + H; bp[i * 3 + 2] = vz;
      bv[i * 3] = Math.cos(a) * s * 0.45; bv[i * 3 + 1] = 70 + R() * 90; bv[i * 3 + 2] = Math.sin(a) * s * 0.45; bl[i] = 2 + R() * 3;
    };
    for (let i = 0; i < NB; i++) { spawn(i); bl[i] = R() * 5; }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3));
    const bombs = new THREE.Points(bg, new THREE.PointsMaterial({ color: 0xff8a30, size: 7, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    bombs.frustumCulled = false; root.add(bombs);
    upd.push((dt, time) => {
      const d = Math.min(dt, 0.05), burst = 0.6 + 0.4 * Math.max(0, Math.sin(time * 0.45));
      for (let i = 0; i < NB; i++) {
        bl[i] -= d;
        if (bl[i] <= 0 || bp[i * 3 + 1] < by + H * 0.3) { if (R() < burst) spawn(i); else { bl[i] = 0.3; bp[i * 3 + 1] = -999; } continue; }
        bv[i * 3 + 1] -= 40 * d;
        bp[i * 3] += bv[i * 3] * d; bp[i * 3 + 1] += bv[i * 3 + 1] * d; bp[i * 3 + 2] += bv[i * 3 + 2] * d;
      }
      bg.attributes.position.needsUpdate = true;
      for (const s of smoke) {
        const k = (time * 0.025 + s.ph) % 1;
        s.sp.position.set(vx + 60 * k + Math.sin(s.ph * 9) * 20, by + H + 40 + k * 330, vz + 30 * k);
        const sc = 140 + k * 320; s.sp.scale.set(sc, sc * 0.8, 1); s.sp.material.opacity = 0.75 * Math.sin(Math.PI * k);
      }
      cg.material.opacity = 0.65 + 0.25 * burst + 0.08 * Math.sin(time * 7);
    });
  }

  // ===== falling ash + rising embers (follow the camera focus) =====
  {
    const mk = (N, color, size, opacity, add) => {
      const base = new Float32Array(N * 3), pos = new Float32Array(N * 3), ph = new Float32Array(N);
      for (let i = 0; i < N; i++) { base[i * 3] = R() * 260; base[i * 3 + 1] = R() * 90; base[i * 3 + 2] = R() * 260; ph[i] = R() * 6.28; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const tex = scHel_soft(api, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
      const p = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: tex, transparent: true, opacity, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
      p.frustumCulled = false; root.add(p);
      return { N, base, pos, ph, g, p };
    };
    const ash = mk(1300, 0x8a7c78, 0.7, 0.75, false), emb = mk(700, 0xff6a1a, 0.6, 1, true);
    const fc = { x: 0, y: 30, z: 0 }, wrap = (v, m) => ((v % m) + m) % m;
    upd.push((dt, time, f) => {
      if (f) { fc.x = f.x; fc.y = f.y; fc.z = f.z; }
      for (const [S, fall, drift] of [[ash, -2.2, 1.5], [emb, 4.5, 3]]) {
        S.p.position.set(fc.x, fc.y, fc.z);
        const b = S.base, P = S.pos;
        for (let i = 0; i < S.N; i++) {
          const j = i * 3, ph = S.ph[i];
          P[j] = wrap(b[j] + Math.sin(time * 0.7 + ph) * drift + time * 2.5 - fc.x, 260) - 130;
          P[j + 1] = wrap(b[j + 1] + time * fall * (0.7 + (ph % 1)) - fc.y, 90) - 30;
          P[j + 2] = wrap(b[j + 2] + Math.cos(time * 0.6 + ph) * drift - fc.z, 260) - 130;
        }
        S.g.attributes.position.needsUpdate = true;
      }
      emb.p.material.opacity = 0.75 + 0.25 * Math.sin(time * 5);
    });
    // sulphur steam from the brimstone vents
    if (vents.length) {
      const NV = vents.length * 10, pos = new Float32Array(NV * 3), life = new Float32Array(NV);
      for (let i = 0; i < NV; i++) life[i] = R();
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const steam = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfc070, size: 5, map: scHel_soft(api, 'rgba(255,255,255,0.7)', 'rgba(255,255,255,0)'), transparent: true, opacity: 0.35, depthWrite: false }));
      steam.frustumCulled = false; root.add(steam);
      upd.push((dt, time) => {
        for (let i = 0; i < NV; i++) {
          const v = vents[i % vents.length], k = (time * 0.18 + life[i]) % 1;
          pos[i * 3] = v[0] + Math.sin(i * 1.7 + time * 0.5) * (1 + k * 4); pos[i * 3 + 1] = v[1] + k * 14; pos[i * 3 + 2] = v[2] + Math.cos(i * 2.3 + time * 0.4) * (1 + k * 4);
        }
        g.attributes.position.needsUpdate = true;
      });
    }
  }

  // ===== fire geysers (the gameplay hazard) =====
  const geysers = [];
  {
    const decalTex = scHel_crackDecalTex(api);
    const colTex = scHel_flameTex(api); colTex.wrapS = colTex.wrapT = THREE.RepeatWrapping;
    const colGeo = new THREE.CylinderGeometry(SCHEL_GR * 0.75, SCHEL_GR * 0.95, 1, 14, 1, true); colGeo.translate(0, 0.5, 0);
    const coreGeo = new THREE.CylinderGeometry(SCHEL_GR * 0.35, SCHEL_GR * 0.55, 1, 10, 1, true); coreGeo.translate(0, 0.5, 0);
    const NS = 240, sp = new Float32Array(NS * 3), sv = new Float32Array(NS * 3), sl = new Float32Array(NS);
    for (let i = 0; i < NS; i++) sp[i * 3 + 1] = -999;
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const sparks = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffa040, size: 1.1, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sparks.frustumCulled = false; root.add(sparks);
    let sNext = 0;
    SCHEL_GEYSER_T.forEach((t, gi) => {
      const lanes = SCHEL_GEYSER_LANE.map(k => k * hw);
      const geos = lanes.map(lat => api.strip(t - (SCHEL_GR + 1.5) / L, t + (SCHEL_GR + 1.5) / L, lat - SCHEL_GR - 1.5, lat + SCHEL_GR + 1.5, 0.1, 6, 2 * (SCHEL_GR + 1.5)));
      const dm = world_polyOff(new THREE.MeshBasicMaterial({ map: decalTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 5);
      const decal = new THREE.Mesh(geos[1], dm); root.add(decal);
      const cm = new THREE.MeshBasicMaterial({ map: colTex, color: 0xff7020, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const km = new THREE.MeshBasicMaterial({ map: colTex, color: 0xffe0a0, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const col = new THREE.Mesh(colGeo, cm), core = new THREE.Mesh(coreGeo, km);
      col.visible = core.visible = false; root.add(col, core);
      geysers.push({ t, geos, decal, dm, col, core, cm, km, li: 1, x: 0, y: 0, z: 0, st: 'idle', timer: 0, hit: new Set(), gi });
    });
    const place = (G) => {
      G.li = (R() * 3) | 0;
      const p = scHel_at(api, G.t, SCHEL_GEYSER_LANE[G.li] * hw);
      G.x = p.x; G.y = p.y; G.z = p.z;
      G.decal.geometry = G.geos[G.li];
      G.col.position.set(p.x, p.y, p.z); G.core.position.set(p.x, p.y, p.z);
    };
    const resetAll = () => {
      geysers.forEach((G, i) => { G.st = 'idle'; G.timer = 2.5 + i * 1.4 + R() * 1.5; G.hit.clear(); G.dm.opacity = 0; G.col.visible = G.core.visible = false; place(G); });
    };
    resetAll();
    scHel_build.reset = resetAll;
    // advance every geyser by dt. cars/fx only in a race step
    const advance = (dt, cars, fx) => {
      const pl = fx ? fx.player : null;
      for (const G of geysers) {
        G.timer -= dt;
        if (G.st === 'idle' && G.timer <= 0) {
          G.st = 'warn'; G.timer = SCHEL_WARN; place(G);
          if (fx && pl && Math.hypot(pl.x - G.x, pl.z - G.z) < 160) fx.cue('hel_rumble');
        } else if (G.st === 'warn' && G.timer <= 0) {
          G.st = 'erupt'; G.timer = SCHEL_ERUPT; G.hit.clear();
          if (fx && pl && Math.hypot(pl.x - G.x, pl.z - G.z) < 160) fx.cue('hel_erupt');
        } else if (G.st === 'erupt' && G.timer <= 0) {
          G.st = 'idle'; G.timer = 3 + R() * 3.5;
        }
        if (G.st === 'erupt' && cars && fx && G.timer > SCHEL_ERUPT - SCHEL_HITWIN) {
          for (const car of cars) {
            if (G.hit.has(car)) continue;
            const dx = car.x - G.x, dz = car.z - G.z, d = Math.hypot(dx, dz);
            if (d > SCHEL_GR + 1.0 || Math.abs((car.y || 0) - G.y) > 10) continue;
            G.hit.add(car);
            car.burn = 1.5;
            fx.hit(car, { stun: 0.7, vy: 6, push: 3, nx: d > 0.01 ? dx / d : 0, nz: d > 0.01 ? dz / d : 0, label: 'ERUPTION!', color: '#ff6a2a' });
          }
        }
      }
    };
    let lastStep = -1;
    scHel_build.step = (dt, cars, fx) => { lastStep = performance.now(); advance(dt, cars, fx); };
    upd.push((dt, time) => {
      if (performance.now() - lastStep > 400) advance(Math.min(dt, 0.1), null, null); // menu preview / paused race: keep cycling visually
      colTex.offset.y = -time * 1.6;
      for (const G of geysers) {
        if (G.st === 'warn') {
          const k = 1 - G.timer / SCHEL_WARN;
          G.dm.opacity = Math.min(1, 0.25 + k * 0.9) * (0.75 + 0.25 * Math.sin(time * 30));
          G.col.visible = G.core.visible = false;
          if (R() < 0.5) { const i = sNext++ % NS; sp[i * 3] = G.x + (R() - 0.5) * SCHEL_GR * 1.6; sp[i * 3 + 1] = G.y + 0.3; sp[i * 3 + 2] = G.z + (R() - 0.5) * SCHEL_GR * 1.6; sv[i * 3] = 0; sv[i * 3 + 1] = 3 + R() * 4; sv[i * 3 + 2] = 0; sl[i] = 0.5; }
        } else if (G.st === 'erupt') {
          const e = SCHEL_ERUPT - G.timer, grow = Math.min(1, e / 0.18), fade = Math.min(1, G.timer / 0.4);
          const h = 22 * grow * (0.9 + 0.1 * Math.sin(time * 25));
          G.col.visible = G.core.visible = true;
          G.col.scale.set(1 + 0.08 * Math.sin(time * 31), h, 1 + 0.08 * Math.cos(time * 27)); G.core.scale.set(1, h * 1.12, 1);
          G.col.rotation.y = time * 2; G.core.rotation.y = -time * 3;
          G.cm.opacity = 0.9 * fade; G.km.opacity = 0.95 * fade; G.dm.opacity = fade;
          for (let n = 0; n < 4; n++) { const i = sNext++ % NS, a = R() * 6.28, r = R() * SCHEL_GR * 0.8; sp[i * 3] = G.x + Math.cos(a) * r; sp[i * 3 + 1] = G.y + R() * 3; sp[i * 3 + 2] = G.z + Math.sin(a) * r; sv[i * 3] = Math.cos(a) * (2 + R() * 5); sv[i * 3 + 1] = 14 + R() * 18; sv[i * 3 + 2] = Math.sin(a) * (2 + R() * 5); sl[i] = 1.4; }
        } else {
          G.dm.opacity = Math.max(0, G.dm.opacity - dt * 1.5);
          G.col.visible = G.core.visible = false;
        }
      }
      const d = Math.min(dt, 0.05);
      for (let i = 0; i < NS; i++) {
        if (sl[i] <= 0) continue;
        sl[i] -= d; if (sl[i] <= 0) { sp[i * 3 + 1] = -999; continue; }
        sv[i * 3 + 1] -= 18 * d; sp[i * 3] += sv[i * 3] * d; sp[i * 3 + 1] += sv[i * 3 + 1] * d; sp[i * 3 + 2] += sv[i * 3 + 2] * d;
      }
      sg.attributes.position.needsUpdate = true;
    });
  }

  // ===== round 3: the winged demon hunt, lava-bridge falls, crush effects, ambient horror =====
  const stats = { grabs: 0, crushes: 0, lavaFalls: 0, smashes: 0, demon: 'off', meter: 0, target: null, hunts: 0, rivalCrushes: 0, grabsBy: {}, crushBy: {} };
  const smokeSoft = scHel_soft(api, 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0)');
  const mkPool = (N, add, size) => {
    const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
    for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: add ? glowTex : smokeSoft, vertexColors: true, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: add ? 1 : 0.85 }));
    p.frustumCulled = false; root.add(p);
    let next = 0, live = 0;
    return {
      emit(x, y, z, vx, vy, vz, l, r, gg, b) { const i = next++ % N, j = i * 3; pos[j] = x; pos[j + 1] = y; pos[j + 2] = z; vel[j] = vx; vel[j + 1] = vy; vel[j + 2] = vz; life[i] = l; col[j] = r; col[j + 1] = gg; col[j + 2] = b; live = 1; },
      update(dt, grav) {
        if (!live) return; let any = 0;
        for (let i = 0; i < N; i++) {
          if (life[i] <= 0) continue; life[i] -= dt; const j = i * 3;
          if (life[i] <= 0) { pos[j + 1] = -999; continue; } any = 1;
          vel[j + 1] -= grav * dt; pos[j] += vel[j] * dt; pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
        }
        live = any; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
      },
      clear() { life.fill(0); for (let i = 0; i < N; i++) pos[i * 3 + 1] = -999; g.attributes.position.needsUpdate = true; live = 0; }
    };
  };
  const sparkP = mkPool(260, true, 0.9), smokeP = mkPool(200, false, 3.2);
  // --- the demon (body, legs with talons, two bat wings, burning eyes, a red halo so it reads through the fog) ---
  const DG = scHel_demonGeos();
  const dMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.1, emissive: 0x1c0402, emissiveIntensity: 1, side: THREE.DoubleSide });
  const demon = new THREE.Group(), dIn = new THREE.Group(); demon.rotation.order = 'YXZ'; demon.visible = false;
  const dBody = new THREE.Mesh(DG.body, dMat), dLegs = new THREE.Mesh(DG.legs, dMat); dLegs.position.y = -1.05;
  const wingR = new THREE.Mesh(DG.wing, dMat), wingL = new THREE.Mesh(DG.wing, dMat);
  wingR.position.set(0.75, 1.3, -0.35); wingL.position.set(-0.75, 1.3, -0.35); wingL.scale.x = -1;
  dBody.castShadow = wingR.castShadow = wingL.castShadow = true;
  const dEyeMat = new THREE.MeshBasicMaterial({ color: 0xffd040 });
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), dEyeMat); e.position.set(sx * 0.2, 2.02, 0.8); dIn.add(e); }
  dIn.add(dBody, dLegs, wingR, wingL); dIn.scale.setScalar(1.15);
  const dHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff2a10, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  dHalo.scale.set(16, 12, 1); dHalo.position.set(0, 1, -1.5);
  demon.add(dIn, dHalo); root.add(demon);
  const D = { st: 'off', timer: 0, meter: 0, idx: -1, done: new Map(), T: null, cd: 0, crush: 0, carry: null, wingT: 0, bar: -1, dropT: 0, leaveT: 0, P: null,
    pos: new THREE.Vector3(), from: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, lastStep: -1 };
  let squash = null;
  const sink = new Map();
  const thrOf = (c) => 0.75 * 50 * (c.capScale || 1);
  // round 5 (user: "implement the demon chasing on the first car"): the demon hunts whoever LEADS the race.
  // Re-targeting rule: the demon locks on to whoever leads when the hunt starts (at the entry of a demon stretch) and
  // stays on that car until it grabs it or the stretch ends; at the next stretch it picks the current leader again.
  // (Switching mid-chase meant a slowing leader was overtaken at once and the demon never caught anybody but the player.)
  // A car it has already hunted in the current stretch is not hunted again in the same pass.
  const crushBy = new Map();                                            // rivals' crush counts (the player's is D.crush)
  const rage = new Map();                                               // escaped hunts in a row, per car (fury)
  const nameOf = (c) => c.isPlayer ? 'PLAYER' : (c.name || 'RIVAL');
  const leaderOf = (cars) => {
    let L = null;
    for (const c of cars) if (c.place === 1) { L = c; break; }
    if (!L) for (const c of cars) if (!L || (c.prog || 0) > (L.prog || 0)) L = c;
    return L;
  };
  const stretchOf = (c, fx) => {
    const q = api.trackQuery(c.x, c.z);
    let si = -1; for (let i = 0; i < SCHEL_DEMON.length; i++) if (q.t >= SCHEL_DEMON[i][0] && q.t <= SCHEL_DEMON[i][1]) si = i;
    if (si === 0 && fx.raceTime < 8) si = -1;                          // never right off the starting grid
    return { q, si };
  };
  const isBlocked = (c) => !!(c.held || c.stun > 0 || c.penaltyT > 0 || c.ghostT > 0 || c.finished || c.failed || sink.has(c));
  const nearP = (fx, c) => { const P = fx.player; return !!P && (c === P || Math.hypot(P.x - c.x, P.z - c.z) < 160); };
  const leave = (fx) => { if ((D.st === 'chase' || D.st === 'swoop') && D.T) rage.set(D.T, Math.min(SCHEL_DT.rageMax, (rage.get(D.T) || 0) + 1)); if (D.st !== 'off') { D.leaveT = 2.5; D.vel.set(Math.sin(D.yaw) * 18, 16, Math.cos(D.yaw) * 18); } D.st = 'off'; D.meter = 0; D.bar = -1; fx.status('demon', null); };
  const showMeter = (fx) => {
    const b = Math.round(D.meter * 10), m = Math.max(0, Math.round(D.gap || 0)), key = b + ':' + m + (D.T ? nameOf(D.T) : '');
    if (key === D.bar) return; D.bar = key;
    const bars = '■'.repeat(b) + '□'.repeat(10 - b), col = b >= 8 ? '#ff3020' : b >= 5 ? '#ff9a30' : '#ffd060';
    fx.status('demon', D.T && D.T.isPlayer ? 'DEMON ' + m + ' m BEHIND ' + bars : 'DEMON ▸ ' + nameOf(D.T) + ' ' + m + ' m ' + bars, col);
  };
  const burst = (x, y, z, n, fire) => {
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, v = 3 + R() * 9;
      sparkP.emit(x, y + 0.4, z, Math.cos(a) * v, 3 + R() * 9, Math.sin(a) * v, 0.5 + R() * 0.7, 1, fire ? 0.45 : 0.75, fire ? 0.1 : 0.3);
      if (i % 2 === 0) smokeP.emit(x + (R() - 0.5) * 2, y + 0.5, z + (R() - 0.5) * 2, Math.cos(a) * v * 0.5, 2 + R() * 6, Math.sin(a) * v * 0.5, 0.8 + R() * 0.8, 0.12 + R() * 0.1, 0.04, 0.03);
    }
  };
  const crush = (T, fx) => {
    const P = fx.player, nm = nameOf(T);
    D.cd = 6; D.st = 'off';
    stats.crushBy[nm] = (stats.crushBy[nm] || 0) + 1;
    if (T === P) {
      D.crush++; stats.crushes = D.crush;
      const label = 'CRUSHED ' + D.crush + '/3';
      if (!fx.hit(T, { stun: 1.3, keep: 0, label, color: '#ff2a2a', cooldown: 1.0 })) fx.toast(T, label, '#ff2a2a');
      fx.status('crush', '☠ ' + D.crush + '/3', '#ff4d4d');
      if (D.crush >= 3) fx.fail(T, 'Crushed by a demon three times');   // only the player can lose the race to the demon
    } else {
      crushBy.set(T, (crushBy.get(T) || 0) + 1); stats.rivalCrushes++;
      fx.hit(T, { stun: 1.3, keep: 0, cooldown: 1.0 });                  // it loses its speed and places, then races on
      calmAI(T, 3.0);
      if (nearP(fx, T)) fx.toast(P, nm + ' CRUSHED BY THE DEMON!', '#ff7a3a');
    }
    if (nearP(fx, T)) fx.cue('hel_crush');
    burst(T.x, T.y, T.z, 60, false);
    if (T.mesh) { if (squash && squash.car !== T && squash.car.mesh) squash.car.mesh.scale.y = squash.base; squash = { car: T, k: 0, base: squash && squash.car === T ? squash.base : T.mesh.scale.y }; }
  };
  const hunt = (T, si, fx, swoopT) => { // start (or switch) the hunt on car T in stretch si
    const P = fx.player, first = D.st === 'off';
    D.T = T; D.idx = si; D.done.set(T, si); D.st = 'swoop'; D.timer = swoopT; D.meter = 0; D.bar = -1; D.wingT = 0.3;
    { const q0 = api.trackQuery(T.x, T.z); D.endS = null; D.tPrev = q0.t; D.sT = q0.t * L; D.sd = D.sT - SCHEL_DT.start; D.gap = SCHEL_DT.start; D.close = 0; D.latT = q0.lateral; D.warned = false; D.airT = 9; }
    if (first) { const fx0 = Math.sin(T.angle), fz0 = Math.cos(T.angle); D.from.set(T.x - fx0 * 50, T.y + 42, T.z - fz0 * 50); D.pos.copy(D.from); }
    else D.from.copy(D.pos);
    if (nearP(fx, T)) fx.cue('hel_shriek');
    const fury = Math.max(0, rage.get(T) || 0); stats.fury = fury;
    if (T === P) fx.toast(P, fury >= 2 ? 'THE DEMON IS ENRAGED (FURY ' + fury + '): NITRO!' : 'A DEMON HUNTS YOU: GO FAST!', '#ff3a2a');
    else fx.toast(P, 'A DEMON HUNTS THE LEADER: ' + nameOf(T) + '!', '#ff9a30');
    stats.hunts++;
  };
  // a rival's AI must not think it is stuck while the demon holds it (or while it is stunned after the drop),
  // otherwise it starts reversing when it lands: clear its stuck counter until it is driving again
  const calm = new Map();
  const calmAI = (c, s) => { if (!c.isPlayer) calm.set(c, Math.max(calm.get(c) || 0, s)); };
  const demonStep = (dt, cars, fx) => {
    const P = fx.player; if (!P) return;
    D.P = P; D.lastStep = performance.now();
    for (const [c, s] of calm) { if (c._ai) { c._ai.stuck = 0; c._ai.rev = 0; } if (s - dt <= 0) calm.delete(c); else calm.set(c, s - dt); }
    if (D.cd > 0) D.cd -= dt;
    for (const [c, si] of D.done) if (stretchOf(c, fx).si !== si) D.done.delete(c); // left that stretch: it can be hunted next time
    const lead = leaderOf(cars);
    switch (D.st) {
      case 'off': {
        if (!lead || D.cd > 0 || isBlocked(lead)) break;
        const { q, si } = stretchOf(lead, fx);
        if (si >= 0 && D.done.get(lead) !== si && q.t - SCHEL_DEMON[si][0] < 0.4 * (SCHEL_DEMON[si][1] - SCHEL_DEMON[si][0])) hunt(lead, si, fx, 1.2);
        break;
      }
      case 'swoop': case 'chase': {
        const T = D.T, st0 = stretchOf(T, fx), si = st0.si, blocked = isBlocked(T), K = SCHEL_DT;
        // past the end of its stretch the demon gives up, unless it is already on the car's tail: then it may follow
        // it up to overrun metres further (into the corner the stretch leads to) to finish the job
        if (si === D.idx) D.endS = D.sT;
        const over = si !== D.idx && D.gap <= K.warnD && D.endS != null && D.sT - D.endS < K.overrun + K.rageO * Math.max(0, rage.get(T) || 0) && scHel_inBridge(st0.q.t, 20 / L) < 0;
        if ((si !== D.idx && !over) || T.finished || T.failed) { leave(fx); break; }
        // the pursuit: the leader's distance along the road vs the demon's
        let dtt = st0.q.t - D.tPrev; if (dtt < -0.5) dtt += 1; if (dtt > 0.5) dtt -= 1;
        D.tPrev = st0.q.t; D.sT += dtt * L; D.latT += (st0.q.lateral - D.latT) * Math.min(1, 4 * dt);
        D.airT = T.airborne ? 0 : D.airT + dt;
        if (D.st === 'swoop') { D.timer -= dt; if (D.timer <= 0) D.st = 'chase'; }
        else {
          const g0 = D.sT - D.sd, a = api.trackSample(D.sd / L - 6 / L), b = api.trackSample(D.sd / L + 6 / L);
          let dh = Math.abs(Math.atan2(b.dx, b.dz) - Math.atan2(a.dx, a.dz)); if (dh > Math.PI) dh = 2 * Math.PI - dh;
          const rad = 12 / Math.max(dh, 1e-4), corner = 1 + Math.min(1.2, K.cornerK / rad);   // cuts across bends
          const fury = Math.max(0, rage.get(T) || 0), vd = ((K.vd + K.rageV * fury) * corner + Math.max(0, g0 - K.band) * K.bandK) * (T.capScale || 1);
          D.sd = Math.min(D.sd + vd * dt, D.sT - 0.5);
        }
        D.gap = D.sT - D.sd;
        // never grab a car that can't react: just respawned (ghost / penalty), stunned, in the air or just landed, stuck
        const fair = !blocked && D.airT > 0.6 && T.speed > 8;
        D.close = D.gap <= K.grabD && fair && D.st === 'chase' ? D.close + dt : Math.max(0, D.close - 2 * dt);
        D.meter = Math.max(0, Math.min(1, 1 - (D.gap - K.grabD) / (K.band - K.grabD)));
        if (D.gap < K.warnD && !D.warned) { D.warned = true; if (nearP(fx, T)) fx.cue('hel_shriek'); if (T === P) fx.toast(P, 'THE DEMON IS ON YOU: NITRO!', '#ff3020'); }
        if (D.gap > K.warnD + 8) D.warned = false;
        showMeter(fx);
        D.wingT -= dt; if (D.wingT <= 0) { D.wingT = 0.25 + Math.min(0.6, D.gap / 60); if (nearP(fx, T)) fx.cue('hel_wing'); }
        if (D.close >= K.hold) { D.st = 'dive'; D.timer = 0.35; fx.status('demon', null); if (nearP(fx, T)) fx.cue('hel_shriek'); }
        break;
      }
      case 'dive': {
        const T = D.T;
        if (isBlocked(T) || T.airborne) { D.st = 'chase'; D.close = 0; break; } // it can't grab now: back to the pursuit
        D.timer -= dt;
        if (D.timer <= 0) {
          const q = api.trackQuery(T.x, T.z);
          D.carry = { t0: q.t, lat0: q.lateral, k: 0, x: T.x, y: T.y, z: T.z, yaw: T.angle }; D.st = 'carry';
          stats.grabs++; stats.grabsBy[nameOf(T)] = (stats.grabsBy[nameOf(T)] || 0) + 1; rage.set(T, SCHEL_DT.rageAfter);
          if (T === P) fx.toast(P, 'THE DEMON HAS YOU!', '#ff3a2a'); else fx.toast(P, 'THE DEMON SEIZES ' + nameOf(T) + '!', '#ff9a30');
        }
        break;
      }
      case 'carry': {
        const T = D.T, C = D.carry; C.k += dt / SCHEL_D_CARRY;
        const k = Math.min(1, C.k), e = k * k * (3 - 2 * k), lift = 1 - Math.pow(1 - Math.min(1, k * 1.25), 2);
        const p = scHel_at(api, C.t0 + 36 * e / L, C.lat0 * (1 - e));   // fly along the road, drift to the centre line
        C.x = p.x; C.z = p.z; C.y = p.y + 0.6 + SCHEL_D_LIFT * lift; C.yaw = p.yaw;
        fx.hold(T, { x: C.x, y: C.y, z: C.z, angle: p.yaw + 0.3 * Math.sin(fx.raceTime * 5) }); calmAI(T, 0.5);
        D.wingT -= dt; if (D.wingT <= 0) { D.wingT = 0.42; if (nearP(fx, T)) fx.cue('hel_wing'); }
        if (C.k >= 1 || T.finished) { fx.release(T, -10); D.st = 'drop'; D.dropT = 0; D.leaveT = 2.5; D.vel.set(Math.sin(C.yaw) * 14, 18, Math.cos(C.yaw) * 14); if (nearP(fx, T)) fx.cue('hel_shriek'); }
        break;
      }
      case 'drop': {
        const T = D.T; D.dropT += dt; calmAI(T, 0.5);
        if ((!T.airborne && !T.held && D.dropT > 0.1) || D.dropT > 4) { if (T.held) fx.release(T, 0); crush(T, fx); }
        break;
      }
    }
    stats.demon = D.st; stats.meter = D.meter; stats.target = D.T && D.st !== 'off' ? nameOf(D.T) : null;
  };
  // --- lava-bridge falls (every car) + gentle steering help for the rivals on the bridges ---
  const nudge = (car, q, dt) => {
    if (car._ai) { car.aiLane = 0; car._ai.laneT = Math.max(car._ai.laneT || 0, 1.5); }
    const s = api.trackSample(q.t), rx = -s.dz, rz = s.dx, vl = car.vx * rx + car.vz * rz;
    const dv = (Math.max(-5, Math.min(5, -q.lateral * 1.8)) - vl) * Math.min(1, 4 * dt);
    car.vx += rx * dv; car.vz += rz * dv;
    const k = Math.max(-0.5, Math.min(0.5, q.lateral * 0.12)), dx = s.dx - rx * k, dz = s.dz - rz * k;
    let da = Math.atan2(dx, dz) - car.angle; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) < 1.2) car.angle += da * Math.min(1, 3 * dt);
  };
  const lavaStep = (dt, cars, fx) => {
    for (const car of cars) {
      const S = sink.get(car);
      if (S) {
        S.k += dt; const k = Math.min(1, S.k / 0.6);
        fx.hold(car, { x: S.x, y: S.y - 2.4 * k, z: S.z, angle: S.a + 0.5 * k });
        if (R() < 0.8) { sparkP.emit(S.x + (R() - 0.5) * 3, S.y + 0.2, S.z + (R() - 0.5) * 3, (R() - 0.5) * 3, 4 + R() * 6, (R() - 0.5) * 3, 0.6, 1, 0.5, 0.1); smokeP.emit(S.x + (R() - 0.5) * 2, S.y + 0.6, S.z + (R() - 0.5) * 2, 0, 3 + R() * 2, 0, 1.2, 0.1, 0.06, 0.05); }
        if (S.k >= 0.6) { sink.delete(car); stats.lavaFalls++; if (!fx.respawn(car, 'FELL INTO THE LAVA', SCHEL_BACK)) fx.release(car, 0); car.burn = 0; }
        continue;
      }
      if (car.held || car.airborne || car.finished || car.penaltyT > 0) continue;
      const q = api.trackQuery(car.x, car.z);
      if (!car.isPlayer && scHel_inBridge(q.t, 70 / L) >= 0) nudge(car, q, dt);
      const bi = scHel_inBridge(q.t);
      if (bi < 0 || Math.abs(q.lateral) <= scHel_brW(bi, q.t, L, hw) + 0.45) continue;
      sink.set(car, { k: 0, x: car.x, y: car.y, z: car.z, a: car.angle });
      car.burn = 1.5; burst(car.x, car.y, car.z, 24, true);
      if (car.isPlayer) { fx.cue('hel_sizzle'); fx.toast(car, 'INTO THE LAVA!', '#ff6a2a'); }
    }
  };
  // --- ambient: distant screams, chains clanking under the arches ---
  const amb = { scream: 6, arch: -1 };
  const ambientStep = (dt, cars, fx) => {
    const P = fx.player; if (!P) return;
    amb.scream -= dt; if (amb.scream <= 0) { amb.scream = 9 + R() * 8; fx.cue('hel_scream'); }
    let near = -1; for (let i = 0; i < gantryT.length; i++) { const g = scHel_at(api, gantryT[i], 0); if (Math.hypot(g.x - P.x, g.z - P.z) < 28) near = i; }
    if (near >= 0 && near !== amb.arch) fx.cue('hel_chain');
    amb.arch = near;
  };
  // --- visuals: demon flight, effects, crush squash ---
  const dTmp = new THREE.Vector3();
  upd.push((dt, time) => {
    const d = Math.min(dt, 0.05);
    sparkP.update(d, 14); smokeP.update(d, -1.5);
    if (squash) {
      squash.k += d; const k = squash.k, s = k < 0.12 ? 1 - 0.5 * k / 0.12 : k < 1.3 ? 0.5 + 0.5 * (k - 0.12) / 1.18 : 1;
      if (squash.car.mesh) squash.car.mesh.scale.y = squash.base * s;
      if (k >= 1.3) squash = null;
    }
    const P = D.T || D.P, menu = D.st === 'off' && D.leaveT <= 0 && (D.lastStep < 0 || performance.now() - D.lastStep > 600); // the menu (or a pause between hunts)
    let flap = 7, reach = 0;
    if (menu) { // the menu: the demon circles high over the gate of hell
      const g = scHel_at(api, 0.0, 0), a = time * 0.25;
      demon.visible = true; D.pos.set(g.x + Math.cos(a) * 55, g.y + 42 + 4 * Math.sin(time * 0.9), g.z + Math.sin(a) * 55);
      D.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); D.pitch = 0.2; flap = 5;
    } else if (D.st === 'off' || D.st === 'drop') {
      if (D.leaveT > 0) { D.leaveT -= d; D.pos.addScaledVector(D.vel, d); D.vel.y += 6 * d; D.pitch = -0.3; demon.visible = true; flap = 10; }
      else demon.visible = false;
    } else if (P) {
      demon.visible = true;
      const fx0 = Math.sin(P.angle), fz0 = Math.cos(P.angle), side = Math.sin(time * 0.8) * 3;
      if (D.st === 'carry') {
        const C = D.carry; D.pos.set(C.x + Math.sin(C.yaw) * 3.0, C.y + 4.0, C.z + Math.cos(C.yaw) * 3.0); D.yaw = C.yaw; D.pitch = 0.25; flap = 10; reach = 0.35;
      } else {
        // the pursuer: at its own distance along the road behind the leader, sinking lower as it closes in
        const g = Math.max(0, D.gap || 0), dp = scHel_at(api, (D.sd || 0) / L, (D.latT || 0) + side * (1.6 - 0.6 * Math.min(1, g / 20))); // close in, it hangs off to one side so the car stays in view
        dTmp.set(dp.x, P.y + 4.4 + Math.min(g, 40) * 0.2 + 0.8 * Math.sin(time * 2.1), dp.z);
        if (D.st === 'dive') { dTmp.set(P.x, P.y + 4.6, P.z); D.pos.lerp(dTmp, 1 - Math.exp(-12 * d)); reach = -0.5; flap = 12; D.yaw = P.angle; }
        else if (D.st === 'swoop') { // the lock-on: it sweeps in over the leader from ahead, then turns to give chase
          const k = 1 - Math.max(0, D.timer) / 1.2, e = k * k * (3 - 2 * k), a = scHel_at(api, (D.sT || 0) / L + 40 / L, D.latT || 0);
          D.from.set(a.x, P.y + 16, a.z); D.pos.copy(D.from).lerp(dTmp, e); flap = 9; D.yaw = dp.yaw + (k < 0.5 ? Math.PI : 0);
        } else { D.pos.lerp(dTmp, 1 - Math.exp(-6 * d)); D.yaw = dp.yaw; flap = 7 + Math.max(0, 6 - g / 6); }
        D.pitch = D.st === 'dive' ? 0.6 : 0.25 + 0.25 * Math.max(0, 1 - g / 30);
      }
    }
    if (demon.visible) {
      demon.position.copy(D.pos); demon.rotation.set(D.pitch, D.yaw, 0.12 * Math.sin(time * 1.7));
      const f = 0.15 + 0.7 * Math.sin(time * flap);
      wingR.rotation.set(0, 0.25 * Math.cos(time * flap), f); wingL.rotation.set(0, -0.25 * Math.cos(time * flap), -f);
      dLegs.rotation.x = reach + 0.1 * Math.sin(time * 3);
      dEyeMat.color.setRGB(1, 0.7 + 0.3 * Math.sin(time * 9), 0.2);
      dHalo.material.opacity = 0.35 + 0.15 * Math.sin(time * 5);
    }
  });
  const steps0 = [], resets0 = [];
  // ===== round 4: crashables. With nitro: smash through, +50. Without: it still breaks, but the car keeps ~60% speed.
  // One side of the road at a time; none on crests, landings, nitro pads, the bridges or in the demon stretches. =====
  const crash = [], crashQ = [];
  const debrisP = mkPool(280, false, 0.7);
  {
    const kinds = {
      skulls: { geo: scHel_skullPileGeo(), r: 1.3, label: 'SKULL PILE', col: '#efe2c4', cue: 'hel_smash_bone', s: 1.2 },
      cage: { geo: scHel_groundCageGeo(), r: 1.1, label: 'BONE CAGE', col: '#d8c8a0', cue: 'hel_smash_bone', s: 1.15 },
      imp: { geo: scHel_impGeo(), r: 1.0, label: 'IMP SPLATTED', col: '#ff3a2a', cue: 'hel_splat', s: 1.35 },
      barrel: { geo: scHel_barrelGeo(), r: 0.95, label: 'TAR BARREL', col: '#ff8a30', cue: 'hel_smash_fire', s: 1.2 },
      stake: { geo: scHel_stakeGeo(), r: 0.9, label: 'IMPALED STAKE', col: '#d04030', cue: 'hel_smash_wood', s: 1.1 }
    };
    const spots = [[0.035, 5, 'skulls'], [0.047, -5.5, 'imp'], [0.397, 5.5, 'barrel'], [0.410, -6, 'stake'], [0.428, -7, 'imp'], [0.442, -6, 'skulls'],
      [0.478, 5, 'cage'], [0.522, -5, 'barrel'], [0.566, 6, 'skulls'], [0.586, 6, 'stake'], [0.690, -5, 'imp'], [0.712, -5.5, 'cage'], [0.766, 5, 'barrel']];
    const inst = {}, cnt = {};
    for (const k in kinds) { cnt[k] = 0; const n = spots.filter(s => s[2] === k).length; inst[k] = new THREE.InstancedMesh(kinds[k].geo, gMat, Math.max(1, n)); inst[k].count = n; inst[k].castShadow = true; root.add(inst[k]); }
    // blood splats left on the road by squashed imps
    const sg = new THREE.CircleGeometry(1, 14), sa = sg.attributes.position;
    for (let i = 1; i < sa.count; i++) { const k = 0.6 + 0.6 * Math.abs(Math.sin(i * 2.1) * Math.sin(i * 0.7)); sa.setX(i, sa.getX(i) * k); sa.setY(i, sa.getY(i) * k); }
    sg.rotateX(-Math.PI / 2);
    const nImp = spots.filter(s => s[2] === 'imp').length;
    const splats = new THREE.InstancedMesh(sg, world_polyOff(new THREE.MeshStandardMaterial({ color: 0x5a0303, roughness: 0.15, metalness: 0.3, emissive: 0x1a0000 }), 4), Math.max(1, nImp));
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < nImp; i++) splats.setMatrixAt(i, zero);
    root.add(splats);
    // an ember glow over each crashable keeps it readable at speed
    const gp = new Float32Array(spots.length * 3), gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(gp, 3));
    const glow = new THREE.Points(gg, new THREE.PointsMaterial({ map: glowTex, color: 0xff4a20, size: 5, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.frustumCulled = false; root.add(glow);
    let iImp = 0;
    spots.forEach(([t, lat, k], i) => {
      const p = scHel_at(api, t, lat);
      const o = { k, i, idx: cnt[k]++, x: p.x, y: p.y, z: p.z, yaw: p.yaw + Math.PI + (R() - 0.5) * 0.8, broken: false, timer: 0, ph: R() * 6, splat: k === 'imp' ? iImp++ : -1 };
      o.m = scHel_m4(p.x, p.y, p.z, 0, o.yaw, 0, kinds[k].s);
      inst[k].setMatrixAt(o.idx, o.m);
      o.col = { kind: 'circle', x: p.x, z: p.z, r: kinds[k].r, top: p.y + 3.5, smash: (car, impact) => {
        if (o.broken) return true;
        o.broken = true; o.timer = 0; o.col.top = -999;
        const nit = car.nitroT > 0;
        if (!nit) { car.vx *= 0.6; car.vz *= 0.6; car.speed *= 0.6; }
        crashQ.push({ o, car, nit, vx: car.vx, vz: car.vz });
        return true;
      } };
      colliders.push(o.col); crash.push(o);
      gp[i * 3] = p.x; gp[i * 3 + 1] = p.y + (k === 'stake' ? 2.2 : 1.6); gp[i * 3 + 2] = p.z;
    });
    const show = (o, on) => {
      inst[o.k].setMatrixAt(o.idx, on ? o.m : zero); inst[o.k].instanceMatrix.needsUpdate = true;
      gp[o.i * 3 + 1] = on ? o.y + (o.k === 'stake' ? 2.2 : 1.6) : -999; gg.attributes.position.needsUpdate = true;
      if (on) { o.broken = false; o.timer = 0; o.col.top = o.y + 3.5; if (o.splat >= 0) { splats.setMatrixAt(o.splat, zero); splats.instanceMatrix.needsUpdate = true; } }
    };
    const smashFx = (e) => {
      const o = e.o, n = e.nit ? 46 : 30, vx = e.vx * 0.35, vz = e.vz * 0.35;
      const C = { skulls: [0.85, 0.8, 0.68], cage: [0.5, 0.48, 0.46], imp: [0.55, 0.03, 0.02], barrel: [0.05, 0.04, 0.04], stake: [0.35, 0.22, 0.12] }[o.k];
      for (let j = 0; j < n; j++) {
        const a = R() * 6.28, v = 2 + R() * 8, red = j % 3 === 0;
        debrisP.emit(o.x + (R() - 0.5), o.y + 0.5 + R() * 1.5, o.z + (R() - 0.5), vx + Math.cos(a) * v, 3 + R() * 8, vz + Math.sin(a) * v, 0.8 + R() * 0.8,
          red && o.k !== 'barrel' ? 0.5 : C[0], red && o.k !== 'barrel' ? 0.02 : C[1], red && o.k !== 'barrel' ? 0.02 : C[2]);
      }
      if (o.k === 'barrel') for (let j = 0; j < 40; j++) { const a = R() * 6.28, v = 2 + R() * 7; sparkP.emit(o.x, o.y + 1, o.z, vx + Math.cos(a) * v, 2 + R() * 9, vz + Math.sin(a) * v, 0.5 + R() * 0.6, 1, 0.45, 0.1); if (j % 2) smokeP.emit(o.x, o.y + 1, o.z, Math.cos(a) * 2, 2 + R() * 3, Math.sin(a) * 2, 1.5, 0.05, 0.04, 0.04); }
      else for (let j = 0; j < 10; j++) smokeP.emit(o.x + (R() - 0.5) * 2, o.y + 0.6, o.z + (R() - 0.5) * 2, vx * 0.3, 1 + R() * 2, vz * 0.3, 0.9, 0.35, 0.03, 0.03); // red mist puff
      if (o.splat >= 0) { splats.setMatrixAt(o.splat, scHel_m4(o.x, o.y + 0.12, o.z, 0, R() * 6, 0, 2.4, 1, 1.8)); splats.instanceMatrix.needsUpdate = true; }
    };
    const crashStep = (dt, cars, fx) => {
      for (const e of crashQ) {
        show(e.o, false); smashFx(e); stats.smashes++;
        if (e.car.isPlayer) {
          fx.cue(kinds[e.o.k].cue);
          if (e.nit) fx.score(e.car, 50, kinds[e.o.k].label, kinds[e.o.k].col);
        }
      }
      crashQ.length = 0;
      const P = fx.player;
      for (const o of crash) if (o.broken) { o.timer += dt; if (o.timer >= 12 && (!P || Math.hypot(P.x - o.x, P.z - o.z) > 120)) show(o, true); }
    };
    steps0.push(crashStep);
    resets0.push(() => { crashQ.length = 0; debrisP.clear(); for (const o of crash) show(o, true); stats.smashes = 0; });
    // little life: imps hop and leer, tar barrels burn
    const m4 = new THREE.Matrix4();
    upd.push((dt, time) => {
      debrisP.update(Math.min(dt, 0.05), 16);
      let dirty = false;
      for (const o of crash) {
        if (o.broken) continue;
        if (o.k === 'imp') { inst.imp.setMatrixAt(o.idx, scHel_m4(o.x, o.y + Math.abs(Math.sin(time * 4 + o.ph)) * 0.3, o.z, 0, o.yaw + 0.4 * Math.sin(time * 1.3 + o.ph), 0, kinds.imp.s, undefined, undefined, m4)); dirty = true; }
        else if (o.k === 'barrel' && R() < 0.5) { sparkP.emit(o.x + (R() - 0.5) * 0.6, o.y + 1.6, o.z + (R() - 0.5) * 0.6, (R() - 0.5), 2 + R() * 3, (R() - 0.5), 0.45, 1, 0.5, 0.12); if (R() < 0.15) smokeP.emit(o.x, o.y + 2, o.z, 0, 2, 0, 1.6, 0.06, 0.05, 0.05); }
      }
      if (dirty) inst.imp.instanceMatrix.needsUpdate = true;
    });
  }
  const steps = [scHel_build.step, demonStep, lavaStep, ambientStep, ...steps0];
  const resetGeysers = scHel_build.reset;
  const resetAllRound3 = () => {
    resetGeysers();
    D.st = 'off'; D.meter = 0; D.done.clear(); D.T = null; rage.clear(); D.cd = 0; D.crush = 0; D.carry = null; D.leaveT = 0; D.bar = -1; demon.visible = false; crushBy.clear();
    stats.hunts = stats.rivalCrushes = 0; stats.grabsBy = {}; stats.crushBy = {}; stats.target = null;
    for (const car of sink.keys()) if (car.held) car.held = null;
    sink.clear(); sparkP.clear(); smokeP.clear(); calm.clear();
    if (squash && squash.car.mesh) squash.car.mesh.scale.y = squash.base; squash = null;
    stats.grabs = stats.crushes = stats.lavaFalls = 0; stats.demon = 'off'; stats.meter = 0; amb.scream = 6; amb.arch = -1;
    for (const f of resets0) f();
  };
  return {
    colliders,
    update(dt, time, focus) { for (const u of upd) u(dt, time, focus); },
    step(dt, cars, fx) { for (const f of steps) f(dt, cars, fx); },
    reset: resetAllRound3,
    geysers, stats, demon: D, props, crash, tune: SCHEL_DT // exposed for tests
  };
}

worldRegisterScene({
  id: 'hell', name: 'Hell', desc: 'Through the gate of hell: lava seas, narrow bridges, fire geysers and a demon that hunts the slow',
  sw: ['#1a0504', '#ff5a10', '#ffb030', '#3a1210', '#c9b790'],
  pts: SCHEL_PTS,
  layout: SCHEL_LAYOUT,
  theme: {
    sky: 0x0e0302, fog: [0x2a0805, 40, 470], road: 'stone', edge: 'custom', edgeColors: [0xfff0c0, 0xfff0c0], // white-hot edge lines read against the orange lava
    skyDome: [0x040101, 0x3e0d06], sunGlow: [0xff3a10, 0.7],
    hemi: [0xff6a40, 0x240604, 0.55], amb: [0x4a1410, 0.3], sun: [0xff5a30, 0.9, [-300, 150, -210]],
    ramp: { grass: 0x22100e, grass2: 0x33140c, rock: 0x150f0e, rock2: 0x261614, snow: 0x463834, rockH: [30, 70], rockHK: 1, rockSlope: [0.4, 0.8], snowH: [95, 130], snowKill: 0.5 },
    roadTex: () => scHel_roadTex({ canvas: world_canvas, tex: world_tex }), roadVS: 4 * SCHEL_HW,
    roadEmissive: 0xffffff, roadEmissiveK: 0.5,
    roadRough: 0.75, roadMetal: 0.1,
    skin: { body: 0x1a1216, metal: 0.4, tip: 0xff5a18, ring: 0xc9b790, crate: 0x3a1c14, band: 0x8a2a10, beam: 0xff3a10, post: 0x2a1a1a, cap: null }
  },
  build: scHel_build
});
