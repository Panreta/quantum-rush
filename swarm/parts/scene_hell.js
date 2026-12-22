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
    { type: 'nitro', t0: 0.500, t1: 0.514, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.660, t1: 0.674, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.790, t1: 0.804, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.955, t1: 0.968, l0: -5, l1: 5 },
    { type: 'fire', t0: 0.282, t1: 0.305, l0: -12.5, l1: 0 },    // plunge into the caldera: left half burns
    { type: 'fire', t0: 0.405, t1: 0.440, l0: 4, l1: 12.5 },   // hairpin A: lava on the inside (outer 16 m clear)
    { type: 'fire', t0: 0.565, t1: 0.600, l0: -12.5, l1: -4 },   // hairpin B: lava on the inside
    { type: 'fire', t0: 0.848, t1: 0.862, l0: -12.5, l1: 6 },  // lava chasm after the jump (right 6.5 m stay clear)
    { type: 'fire', t0: 0.900, t1: 0.925, l0: 2, l1: 12.5 }
  ],
  obst: [[0.085, 6.5, 0], [0.110, -6.5, 1], [0.165, 6.5, 2], [0.215, -6.5, 0], [0.330, 6.5, 1], [0.378, -6.5, 2], [0.462, 7, 0],
    [0.530, 6.5, 1], [0.546, -6.5, 0], [0.645, -6.5, 2], [0.692, 6.5, 0], [0.780, -6.5, 1], [0.815, 7, 2], [0.880, -6.5, 0], [0.940, 6.5, 1]],
  cans: [[0.190, 0], [0.845, 0], [0.100, -3], [0.320, -4], [0.390, -3], [0.520, 0], [0.550, 3], [0.610, 3], [0.700, 4],
    [0.920, -5], [0.985, 0]],
  peaks: null, hs: 1.0, baseK: 0.6, halfWidth: SCHEL_HW
};
const SCHEL_GEYSER_T = [0.245, 0.475, 0.625, 0.760];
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

// ---------- build ----------
function scHel_build(root, api) {
  const R = scHel_rng(666), TR = api.TRACK, L = TR.length, hw = TR.halfWidth;
  const upd = [], colliders = [];
  let gateChains = [];
  const reserve = []; // [x, z, r] spots already used by big scenery
  const free = (x, z, r) => { for (const q of reserve) if (Math.hypot(q[0] - x, q[1] - z) < q[2] + r) return false; return true; };
  const clearOfRoad = (x, z, d) => api.trackQuery(x, z).dist >= d;

  // shared materials
  const vcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05, side: THREE.DoubleSide });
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
        if (inRange(u, RAIL_T0, RAIL_T1)) continue;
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
      chains.push({ x: tip.x, z: tip.z, y: y + 12.0, n: 7 + (R() * 3 | 0) });
      reserve.push([p.x, p.z, 3]);
    }
    const inst = new THREE.InstancedMesh(scHel_gallowsGeo(), vcMat, M.length);
    M.forEach((m, i) => inst.setMatrixAt(i, m)); inst.castShadow = true; root.add(inst);
  }
  {
    let total = 0; for (const c of chains) total += c.n;
    const link = new THREE.TorusGeometry(0.34, 0.09, 4, 8);
    const inst = new THREE.InstancedMesh(link, ironMat, total + 8);
    const hook = new THREE.InstancedMesh(new THREE.TorusGeometry(0.5, 0.13, 4, 8, Math.PI * 1.5), ironMat, chains.length);
    const m4 = new THREE.Matrix4();
    chains.forEach((c, i) => { c.ph = R() * 6; });
    const pose = (time) => {
      let k = 0;
      chains.forEach((c, ci) => {
        const sw = 0.09 * Math.sin(time * 1.3 + c.ph), sw2 = 0.06 * Math.sin(time * 0.9 + c.ph * 1.7);
        for (let j = 0; j < c.n; j++) {
          const d = j * 0.58;
          inst.setMatrixAt(k++, scHel_m4(c.x + Math.sin(sw) * d, c.y - d, c.z + Math.sin(sw2) * d, 0, j % 2 ? Math.PI / 2 : 0, sw, 1, 1, 1, m4));
        }
        const d = c.n * 0.58 + 0.2;
        hook.setMatrixAt(ci, scHel_m4(c.x + Math.sin(sw) * d, c.y - d, c.z + Math.sin(sw2) * d, 0, 0, Math.PI, 1, 1, 1, m4));
      });
      inst.count = k; inst.instanceMatrix.needsUpdate = true; hook.instanceMatrix.needsUpdate = true;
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

  const reset = scHel_build.reset, step = scHel_build.step;
  return {
    colliders,
    update(dt, time, focus) { for (const u of upd) u(dt, time, focus); },
    step, reset,
    geysers // exposed for tests
  };
}

worldRegisterScene({
  id: 'hell', name: 'Hell', desc: 'Through the gate of hell: lava rivers, fire geysers and a leap over the chasm',
  sw: ['#1a0504', '#ff5a10', '#ffb030', '#3a1210', '#c9b790'],
  pts: SCHEL_PTS,
  layout: SCHEL_LAYOUT,
  theme: {
    sky: 0x1a0504, fog: [0x4a1208, 50, 520], road: 'stone', edge: 'custom', edgeColors: [0xfff0c0, 0xfff0c0], // white-hot edge lines read against the orange lava
    skyDome: [0x0a0203, 0x6a1a08], sunGlow: [0xff4a18, 0.9],
    hemi: [0xff8a60, 0x3a0a04, 0.95], amb: [0x6a2418, 0.55], sun: [0xff7040, 1.35, [-300, 150, -210]],
    ramp: { grass: 0x2a1512, grass2: 0x3d1a10, rock: 0x1b1312, rock2: 0x2e1c18, snow: 0x5a4844, rockH: [30, 70], rockHK: 1, rockSlope: [0.4, 0.8], snowH: [95, 130], snowKill: 0.5 },
    roadTex: () => scHel_roadTex({ canvas: world_canvas, tex: world_tex }), roadVS: 4 * SCHEL_HW,
    roadEmissive: 0xffffff, roadEmissiveK: 0.55,
    roadRough: 0.75, roadMetal: 0.1,
    skin: { body: 0x1a1216, metal: 0.4, tip: 0xff5a18, ring: 0xc9b790, crate: 0x3a1c14, band: 0x8a2a10, beam: 0xff3a10, post: 0x2a1a1a, cap: null }
  },
  build: scHel_build
});
