// scene_savanna.js: "African Savanna" (v6 scene). Golden-hour grassland, acacias, baobabs, granite kopjes, Kilimanjaro on
// the horizon, a watering hole, and animated herds (elephants, giraffes, zebras, lions, wildebeest migration, vultures,
// a hot-air balloon). Hazard: at two marked crossings a small herd stampedes across the road (telegraphed ~2 s ahead).
// Everything top-level is scSav_/SCSAV_ prefixed.

const SCSAV_PTS = [[-195, 4, 85], [-200, 6, -25], [-165, 12, -135], [-70, 18, -190], [30, 10, -170], [110, 20, -215],
  [190, 30, -150], [215, 22, -40], [150, 12, 30], [175, 8, 130], [100, 14, 210], [-20, 6, 195], [-150, 8, 195]];
const SCSAV_SITE_A = 0.115;   // zebra crossing (literally)
const SCSAV_SITE_B = 0.785;   // wildebeest crossing, on the way to the watering hole
const SCSAV_POND_T = 0.836;
const SCSAV_KOPJE = [0.355, 0.47];
const SCSAV_DEPTH = 9.6;      // crossing herd: distance from the leader to the last animal

function scSav_rng(seed) { let s = seed % 2147483647; if (s <= 0) s += 2147483646; return () => (s = s * 16807 % 2147483647) / 2147483647; }
function scSav_smooth(k) { k = k < 0 ? 0 : k > 1 ? 1 : k; return k * k * (3 - 2 * k); }

// merge parts {g, m (Matrix4), c (hex | fn(cx, cy, cz) -> hex on the triangle centroid)} into one flat-shaded,
// vertex-coloured, non-indexed geometry
function scSav_merge(parts) {
  let total = 0;
  const gs = parts.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g; total += g.attributes.position.count; return g; });
  const P = new Float32Array(total * 3), N = new Float32Array(total * 3), C = new Float32Array(total * 3);
  const v = new THREE.Vector3(), col = new THREE.Color();
  let o = 0;
  for (let k = 0; k < parts.length; k++) {
    const p = parts[k], pa = gs[k].attributes.position, cnt = pa.count - pa.count % 3, base = o;
    for (let i = 0; i < cnt; i++) {
      v.fromBufferAttribute(pa, i); if (p.m) v.applyMatrix4(p.m);
      P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z; o++;
    }
    const fn = typeof p.c === 'function' ? p.c : null;
    if (!fn) col.set(p.c == null ? 0xffffff : p.c);
    for (let i = base; i < o; i += 3) {
      const a = i * 3, b = a + 3, c = a + 6;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
      const wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (fn) col.set(fn((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3));
      for (let j = 0; j < 9; j += 3) { N[a + j] = nx; N[a + j + 1] = ny; N[a + j + 2] = nz; C[a + j] = col.r; C[a + j + 1] = col.g; C[a + j + 2] = col.b; }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.computeBoundingSphere();
  return out;
}
// matrix helper: translate (x,y,z) * rotate (euler YXZ: ry, rx, rz) * scale (sx,sy,sz)
const scSav_E = new THREE.Euler(), scSav_Q = new THREE.Quaternion(), scSav_V = new THREE.Vector3(), scSav_S = new THREE.Vector3();
function scSav_mat(x, y, z, rx, ry, rz, sx, sy, sz) {
  scSav_E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); scSav_Q.setFromEuler(scSav_E);
  return new THREE.Matrix4().compose(scSav_V.set(x, y, z), scSav_Q, scSav_S.set(sx || 1, sy == null ? (sx || 1) : sy, sz == null ? (sx || 1) : sz));
}
// shape shorthands for part lists
let scSav_lod = 1; // segment multiplier (the distant migration herd is built at low detail)
function scSav_ell(L, rx, ry, rz, x, y, z, c, seg, pitch) { const sg = Math.max(5, ((seg || 10) * scSav_lod) | 0); L.push({ g: new THREE.SphereGeometry(1, sg, Math.max(4, (sg * 0.7) | 0)), m: scSav_mat(x, y, z, pitch || 0, 0, 0, rx, ry, rz), c }); }
function scSav_cyl(L, r0, r1, h, x, y, z, rx, ry, rz, c, seg) { // cylinder from (x,y,z) extending along its rotated -y axis by h
  const g = new THREE.CylinderGeometry(r0, r1, h, Math.max(3, ((seg || 7) * scSav_lod) | 0)); g.translate(0, -h / 2, 0);
  L.push({ g, m: scSav_mat(x, y, z, rx, ry, rz), c });
}
function scSav_box(L, w, h, d, x, y, z, rx, ry, rz, c) { L.push({ g: new THREE.BoxGeometry(w, h, d), m: scSav_mat(x, y, z, rx, ry, rz), c }); }

// ---------- animal & plant geometry (z = forward, y = up, origin on the ground or at the part pivot) ----------
function scSav_hash3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function scSav_giraffePat(x, y, z) { // Voronoi-like reticulated patches: tan lines between brown polygons
  const k = 3.2, X = x * k, Y = y * k, Z = z * k, fx = Math.floor(X), fy = Math.floor(Y), fz = Math.floor(Z);
  let d1 = 9, d2 = 9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const cx = fx + a + scSav_hash3(fx + a, fy + b, fz + c), cy = fy + b + scSav_hash3(fy + b, fz + c, fx + a), cz = fz + c + scSav_hash3(fz + c, fx + a, fy + b);
    const d = Math.hypot(X - cx, Y - cy, Z - cz);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return d2 - d1 < 0.2 ? 0xe6c892 : (scSav_hash3(fx, fy, fz) > 0.5 ? 0x9a5426 : 0x8a4520);
}
function scSav_elephantGeos() {
  const G = 0x8f8781, D = 0x7d766f;
  const B = [];
  scSav_ell(B, 1.35, 1.35, 2.05, 0, 2.45, 0, G, 12);
  scSav_ell(B, 1.25, 1.25, 1.05, 0, 2.5, -1.25, D, 10);
  scSav_ell(B, 1.3, 1.45, 1.15, 0, 2.7, 1.05, G, 10);
  scSav_ell(B, 0.95, 1.0, 0.95, 0, 3.05, 2.4, G, 10);
  scSav_ell(B, 0.75, 0.6, 0.65, 0, 3.6, 2.45, D, 8);
  for (const s of [-1, 1]) scSav_cyl(B, 0.11, 0.03, 1.15, s * 0.38, 2.5, 2.95, -2.0, 0, s * 0.12, 0xf0e6d0, 6);
  scSav_cyl(B, 0.06, 0.04, 1.2, 0, 2.7, -2.25, 0.35, 0, 0, D, 5);
  const ear = []; scSav_ell(ear, 0.1, 1.0, 0.82, 0, -0.25, -0.72, 0x958c85, 10);
  const trunk = [];
  scSav_cyl(trunk, 0.34, 0.15, 2.3, 0, 0, 0, 0, 0, 0, G, 8);
  scSav_cyl(trunk, 0.15, 0.1, 0.45, 0, -2.25, 0, -1.0, 0, 0, D, 6);
  const leg = [];
  scSav_cyl(leg, 0.44, 0.42, 2.0, 0, 0.05, 0, 0, 0, 0, D, 8);
  scSav_cyl(leg, 0.47, 0.47, 0.12, 0, -1.9, 0, 0, 0, 0, 0x5e5852, 8);
  return { body: scSav_merge(B), ear: scSav_merge(ear), trunk: scSav_merge(trunk), leg: scSav_merge(leg) };
}
function scSav_giraffeGeos() {
  const pat = scSav_giraffePat, B = [];
  scSav_ell(B, 0.6, 0.72, 1.25, 0, 2.75, 0, pat, 14, -0.18);
  for (const [x, z] of [[0.3, 0.85], [-0.3, 0.85], [0.28, -0.8], [-0.28, -0.8]]) {
    scSav_cyl(B, 0.13, 0.08, 2.45, x, 2.55, z, 0, 0, x > 0 ? -0.04 : 0.04, (cx, cy, cz) => cy < 1.0 ? 0xeadcbc : pat(cx, cy, cz), 6);
    scSav_cyl(B, 0.1, 0.1, 0.12, x * 1.1, 0.12, z, 0, 0, 0, 0x2c2420, 6);
  }
  scSav_cyl(B, 0.04, 0.03, 1.2, 0, 2.9, -1.2, 0.25, 0, 0, 0x9a5426, 5);
  scSav_ell(B, 0.07, 0.18, 0.07, 0, 1.75, -1.5, 0x2c2420, 5);
  const N = [];
  // neck rises from the pivot, tilted forward; head at the top
  const nk = new THREE.CylinderGeometry(0.15, 0.3, 2.5, 8); nk.translate(0, 1.25, 0);
  N.push({ g: nk, m: scSav_mat(0, 0, 0, 0.38, 0, 0), c: pat });
  N.push({ g: new THREE.BoxGeometry(0.06, 2.3, 0.12).translate(0, 1.2, -0.2), m: scSav_mat(0, 0, 0, 0.38, 0, 0), c: 0x5a3018 });
  const hx = 0, hy = 2.5 * Math.cos(0.38), hz = 2.5 * Math.sin(0.38);
  scSav_ell(N, 0.17, 0.2, 0.42, hx, hy + 0.05, hz + 0.25, (cx, cy, cz) => cz > hz + 0.5 ? 0x4a3020 : 0xc89a5a, 9, 0.5);
  for (const s of [-1, 1]) {
    scSav_cyl(N, 0.03, 0.035, 0.28, s * 0.08, hy + 0.4, hz + 0.05, Math.PI, 0, s * 0.2, 0x3a2418, 5);
    scSav_ell(N, 0.04, 0.04, 0.04, s * 0.1, hy + 0.42, hz + 0.05, 0x2a1a10, 5);
    scSav_ell(N, 0.12, 0.04, 0.06, s * 0.22, hy + 0.22, hz + 0.0, 0xc89a5a, 5);
  }
  return { body: scSav_merge(B), neck: scSav_merge(N) };
}
function scSav_zebraStripe(x, y, z) {
  if (y < 0.82 && Math.abs(x) < 0.25) return 0xebe4d2; // pale belly
  const s = Math.sin(z * 12 + (z < -0.35 ? (y - 1.1) * 7 : 0));
  return s > 0.15 ? 0x1a1a1a : 0xebe4d2;
}
function scSav_grazerGeos(kind) { // kind 'zebra' | 'gnu'
  const Z = kind === 'zebra', body = [];
  const bodyC = Z ? scSav_zebraStripe : (x, y, z) => (z > 0 && Math.sin(z * 22) > 0.35 ? 0x3c3835 : (y < 0.85 ? 0x6a625a : 0x575049));
  if (Z) {
    scSav_ell(body, 0.36, 0.42, 0.85, 0, 1.12, 0, bodyC, 22);
    scSav_ell(body, 0.37, 0.42, 0.42, 0, 1.15, -0.5, bodyC, 14);
    scSav_ell(body, 0.34, 0.42, 0.38, 0, 1.1, 0.55, bodyC, 14);
  } else {
    scSav_ell(body, 0.36, 0.42, 0.85, 0, 1.12, 0, bodyC, 12);
    scSav_ell(body, 0.36, 0.38, 0.42, 0, 1.06, -0.5, bodyC, 10);
    scSav_ell(body, 0.4, 0.52, 0.45, 0, 1.25, 0.45, bodyC, 10);
  }
  scSav_cyl(body, 0.035, 0.025, 0.75, 0, 1.2, -0.92, 0.3, 0, 0, Z ? 0xebe4d2 : 0x2a2624, 5);
  scSav_ell(body, 0.07, 0.16, 0.07, 0, 0.5, -1.15, 0x161616, 5);
  // head part: pivot at the withers-front; neck rises forward, head hangs at the end
  const H = [], nl = 0.85, na = 0.6;
  const nk = new THREE.CylinderGeometry(Z ? 0.12 : 0.13, Z ? 0.2 : 0.24, nl, 8); nk.translate(0, nl / 2, 0);
  const neckC = Z ? (x, y, z) => (Math.sin((y * 0.8 + z * 0.6) * 18) > 0.1 ? 0x161616 : 0xebe4d2) : 0x4e4844;
  H.push({ g: nk, m: scSav_mat(0, 0, 0, na, 0, 0), c: neckC });
  H.push({ g: new THREE.BoxGeometry(0.06, nl * 0.95, 0.12).translate(0, nl / 2, -0.12), m: scSav_mat(0, 0, 0, na, 0, 0), c: Z ? (x, y, z) => (Math.sin(y * 30) > 0 ? 0x161616 : 0xebe4d2) : 0x161412 });
  const hy = nl * Math.cos(na), hz = nl * Math.sin(na);
  const headC = Z ? (x, y, z) => (z > hz + 0.4 ? 0x1e1e1e : (Math.sin(z * 30) > 0.2 ? 0x161616 : 0xebe4d2)) : (x, y, z) => (z > hz + 0.3 ? 0x1c1a18 : 0x2e2a27);
  const hd = new THREE.CylinderGeometry(Z ? 0.075 : 0.085, Z ? 0.13 : 0.14, 0.58, 8); hd.translate(0, -0.29, 0);
  H.push({ g: hd, m: scSav_mat(0, hy + 0.04, hz, -1.05, 0, 0), c: headC });
  for (const s of [-1, 1]) {
    if (Z) scSav_cyl(H, 0.02, 0.05, 0.2, s * 0.08, hy + 0.2, hz - 0.05, Math.PI + 0.2, 0, s * 0.35, 0x161616, 5);
    else {
      const hornG = new THREE.TorusGeometry(0.13, 0.03, 4, 8, Math.PI * 0.9);
      H.push({ g: hornG, m: scSav_mat(s * 0.13, hy + 0.1, hz + 0.02, 0, Math.PI / 2, s > 0 ? 0 : Math.PI), c: 0x8a8070 });
    }
  }
  if (!Z) scSav_box(H, 0.06, 0.32, 0.1, 0, hy * 0.45, hz * 0.45 + 0.13, 0.25, 0, 0, 0x14110f); // beard
  const leg = [], ll = 0.84;
  scSav_cyl(leg, 0.075, 0.045, ll, 0, 0.02, 0, 0, 0, 0, Z ? (x, y, z) => (Math.sin(y * 28) > 0 ? 0x161616 : 0xebe4d2) : (x, y, z) => (y < -0.45 ? 0x2a2624 : 0x4e4844), 6);
  scSav_cyl(leg, 0.055, 0.065, 0.08, 0, -ll + 0.07, 0, 0, 0, 0, 0x121212, 6);
  return { body: scSav_merge(body), head: scSav_merge(H), leg: scSav_merge(leg), hy, hz };
}
function scSav_gnuRunnerGeo() { // ~100-triangle mid-gallop wildebeest for the distant migration
  const D = 0x4e4844, K = 0x2a2624, P = [];
  P.push({ g: new THREE.IcosahedronGeometry(1, 0), m: scSav_mat(0, 1.12, -0.1, 0, 0, 0, 0.36, 0.4, 0.85), c: D });
  P.push({ g: new THREE.IcosahedronGeometry(1, 0), m: scSav_mat(0, 1.28, 0.45, 0, 0, 0, 0.38, 0.5, 0.45), c: 0x3c3835 });
  P.push({ g: new THREE.ConeGeometry(0.14, 0.7, 4), m: scSav_mat(0, 1.25, 1.0, 2.2, 0, 0), c: K });
  P.push({ g: new THREE.BoxGeometry(0.4, 0.06, 0.08), m: scSav_mat(0, 1.5, 0.85, 0, 0, 0), c: 0x8a8070 });
  [[0.15, 0.5, 0.55], [-0.15, 0.5, -0.25], [0.15, -0.5, -0.6], [-0.15, -0.5, 0.35]].forEach(([x, z, a]) => {
    const g = new THREE.BoxGeometry(0.09, 0.85, 0.09); g.translate(0, -0.42, 0);
    P.push({ g, m: scSav_mat(x, 0.86, z, a, 0, 0), c: K });
  });
  return scSav_merge(P);
}
function scSav_mergeKeep(parts) { // merge already-coloured non-indexed geometries with matrices
  let total = 0; for (const p of parts) total += p.g.attributes.position.count;
  const P = new Float32Array(total * 3), N = new Float32Array(total * 3), C = new Float32Array(total * 3);
  const v = new THREE.Vector3(), nm = new THREE.Matrix3(); let o = 0;
  for (const p of parts) {
    const pa = p.g.attributes.position, na = p.g.attributes.normal, ca = p.g.attributes.color, m = p.m || new THREE.Matrix4();
    nm.getNormalMatrix(m);
    for (let i = 0; i < pa.count; i++, o++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z;
      v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N[o * 3] = v.x; N[o * 3 + 1] = v.y; N[o * 3 + 2] = v.z;
      C[o * 3] = ca.getX(i); C[o * 3 + 1] = ca.getY(i); C[o * 3 + 2] = ca.getZ(i);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.computeBoundingSphere();
  return out;
}
function scSav_lionGeos() {
  const C = 0xc89a5c, L = 0xdcb67e, B = [];
  scSav_ell(B, 0.42, 0.36, 0.95, 0, 0.38, 0, (x, y, z) => (y < 0.22 ? L : C), 12);
  scSav_ell(B, 0.42, 0.36, 0.42, 0.12, 0.42, -0.6, C, 10);
  scSav_ell(B, 0.36, 0.38, 0.38, 0, 0.48, 0.6, C, 10);
  for (const s of [-1, 1]) { scSav_box(B, 0.15, 0.13, 0.55, s * 0.17, 0.07, 0.95, 0, 0, 0, C); scSav_ell(B, 0.1, 0.07, 0.12, s * 0.17, 0.07, 1.22, L, 6); }
  scSav_ell(B, 0.18, 0.1, 0.35, 0.36, 0.1, -0.45, C, 6);
  scSav_cyl(B, 0.035, 0.03, 0.9, 0.32, 0.08, -0.95, Math.PI / 2 + 0.05, 0.5, 0, C, 5);
  scSav_ell(B, 0.06, 0.06, 0.1, 0.65, 0.07, -1.7, 0x3a2414, 5);
  const head = male => {
    const H = [];
    if (male) scSav_ell(H, 0.42, 0.44, 0.34, 0, 0.02, -0.08, (x, y, z) => (y > 0.25 ? 0x4a2a14 : 0x6e4020), 10);
    scSav_ell(H, 0.21, 0.22, 0.24, 0, 0.05, 0.08, C, 9);
    scSav_ell(H, 0.12, 0.1, 0.14, 0, -0.03, 0.28, L, 7);
    scSav_ell(H, 0.04, 0.03, 0.03, 0, 0.01, 0.42, 0x2a1a12, 5);
    for (const s of [-1, 1]) scSav_ell(H, 0.06, 0.06, 0.03, s * 0.15, 0.24, 0.0, C, 5);
    return scSav_merge(H);
  };
  return { body: scSav_merge(B), male: head(true), female: head(false) };
}
function scSav_vultureGeo() {
  const D = 0x3a2e26, P = [];
  scSav_ell(P, 0.24, 0.2, 0.6, 0, 0, 0, D, 8);
  scSav_ell(P, 0.16, 0.12, 0.12, 0, 0.06, 0.48, 0xd8cdbc, 6);
  scSav_ell(P, 0.08, 0.08, 0.14, 0, 0.1, 0.66, 0x8a7a70, 6);
  for (const s of [-1, 1]) {
    scSav_box(P, 1.3, 0.05, 0.62, s * 0.75, 0.02, 0.02, 0, 0, s * -0.06, D);
    scSav_box(P, 0.5, 0.04, 0.5, s * 1.58, 0.07, 0.0, 0, s * 0.1, s * -0.1, 0x241c16);
    for (let f = 0; f < 4; f++) scSav_box(P, 0.35, 0.03, 0.07, s * 1.95, 0.1, -0.18 + f * 0.12, 0, s * (f - 1.5) * 0.15, 0, 0x1c1612);
  }
  scSav_box(P, 0.36, 0.04, 0.38, 0, 0, -0.68, 0, 0, 0, 0x2c241e);
  return scSav_merge(P);
}
function scSav_acaciaGeo(v) {
  const W = 0x4a3a2c, P = [], r = scSav_rng(11 + v * 7);
  const h = v ? 4.6 : 3.8, lean = v ? 0.12 : -0.08;
  scSav_cyl(P, 0.22, 0.34, h, 0, h, 0, 0, 0, lean, W, 5);
  const tx = 0, top = h;
  const nb = v ? 4 : 3;
  for (let i = 0; i < nb; i++) {
    const a = i / nb * 6.28 + r(), len = 2.2 + r() * 1.4, tilt = 0.75 + r() * 0.35;
    // branch from the trunk top going up and outward (cylinder hangs along -y, so rotate by PI - tilt)
    scSav_cyl(P, 0.15, 0.07, len, 0, top - 0.2, 0, Math.PI - tilt, a, 0, W, 4);
  }
  const cv = v ? [[0, 0, 0, 4.8], [2.2, 0.35, 1.0, 3.0], [-2.0, 0.25, -1.2, 3.2]] : [[0, 0, 0, 4.0], [-1.8, 0.3, 1.2, 2.6], [1.6, 0.4, -1.4, 2.8], [0.4, 0.5, 2.2, 2.2]];
  const ct = top + 1.6;
  for (const [x, y, z, s] of cv) {
    P.push({ g: new THREE.IcosahedronGeometry(1, 0), m: scSav_mat(x + tx * 0.5, ct + y, z, 0, r() * 3, 0, s, 0.5 + 0.1 * r(), s * 0.9), c: (cx, cy, cz) => (cy > ct + y + 0.1 ? 0x6e7a34 : 0x4e5a24) });
  }
  return scSav_merge(P);
}
function scSav_baobabGeo() {
  const W = 0x9c8676, P = [], r = scSav_rng(29);
  const prof = [[2.3, 0], [2.6, 1.5], [2.7, 3.5], [2.4, 6], [1.8, 8], [1.3, 9.2], [0.9, 9.8], [0.01, 10]].map(p => new THREE.Vector2(p[0], p[1]));
  P.push({ g: new THREE.LatheGeometry(prof, 12), c: (x, y, z) => (Math.sin(Math.atan2(x, z) * 9 + y * 0.3) > 0.6 ? 0x8a7464 : W) });
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * 6.28 + r() * 0.5, len = 2.2 + r() * 1.8, tilt = 0.6 + r() * 0.6;
    const bx = Math.sin(a) * 0.7, bz = Math.cos(a) * 0.7;
    scSav_cyl(P, 0.4, 0.15, len, bx, 9.4, bz, Math.PI - tilt, a + Math.PI, 0, W, 5);
    const ex = bx + Math.sin(a) * Math.sin(tilt) * len, ey = 9.4 + Math.cos(tilt) * len, ez = bz + Math.cos(a) * Math.sin(tilt) * len;
    P.push({ g: new THREE.IcosahedronGeometry(1, 0), m: scSav_mat(ex, ey + 0.3, ez, 0, r() * 3, 0, 1.1 + r() * 0.6, 0.6, 1.1), c: 0x5e6a2a });
  }
  return scSav_merge(P);
}
function scSav_tuftGeo() { // five leaning blades, one triangle each (drawn double-sided)
  const P = [], C = [], c1 = new THREE.Color(0xb8963e), c2 = new THREE.Color(0xeed27e);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + 0.3, ca = Math.cos(a), sa = Math.sin(a), w = 0.12, lean = 0.35 + (i % 2) * 0.2, h = 0.8 + (i % 3) * 0.2;
    P.push(-ca * w, 0, sa * w, ca * w, 0, -sa * w, sa * lean, h, ca * lean);
    C.push(c1.r, c1.g, c1.b, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); // lit like the ground
  return g;
}
function scSav_rockGeo(seed) {
  const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, r = scSav_rng(seed), v = new THREE.Vector3();
  const key = (x, y, z) => Math.round(x * 100) + '_' + Math.round(y * 100) + '_' + Math.round(z * 100), J = {};
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const k = key(v.x, v.y, v.z);
    if (J[k] == null) J[k] = 0.86 + r() * 0.22;
    v.multiplyScalar(J[k]); if (v.y < -0.3) v.y = -0.3 - (v.y + 0.3) * 0.3; p.setXYZ(i, v.x, v.y, v.z);
  }
  return scSav_merge([{ g, c: (x, y, z) => (y > 0.55 ? 0xb3a08c : (y > 0 ? 0x9c8a78 : 0x857464)) }]);
}
function scSav_balloonGeo() {
  const prof = [[1.3, 0], [3.2, 1.2], [6.2, 4.4], [8.0, 8.5], [8.4, 11.5], [7.8, 14.8], [6.0, 17.6], [3.2, 19.3], [0.01, 19.9]].map(p => new THREE.Vector2(p[0], p[1]));
  const cols = [0xd8342a, 0xf2b830, 0x2b8a46, 0xf2b830, 0xd8342a, 0x1c1c1c, 0xf2b830, 0x2b8a46];
  const P = [{ g: new THREE.LatheGeometry(prof, 32), c: (x, y, z) => { const a = (Math.atan2(x, z) + Math.PI) / (Math.PI * 2); return y > 18.6 ? 0xf2b830 : cols[Math.floor(a * 16) % 8]; } }];
  scSav_box(P, 1.5, 1.1, 1.5, 0, -4.4, 0, 0, 0, 0, 0x7a4a24);
  scSav_box(P, 1.6, 0.15, 1.6, 0, -3.85, 0, 0, 0, 0, 0x4a2a14);
  for (const [x, z] of [[0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
    const dx = x * 1.4 - x, dz = z * 1.4 - z, len = Math.hypot(4.0, dx, dz);
    scSav_cyl(P, 0.03, 0.03, len, x * 1.4, 0.1, z * 1.4, Math.atan2(Math.hypot(dx, dz), 4.0) * (z > 0 ? -1 : 1) * 0.7, 0, 0, 0x2a1a10, 3);
  }
  return scSav_merge(P);
}
function scSav_kiliGeo() { // Kibo's flat, snow-capped dome + jagged Mawenzi, colours baked (unlit, fog-free backdrop)
  const haze = new THREE.Color(0xf0a868), rock = new THREE.Color(0x6e5f84), snow = new THREE.Color(0xfff0ea), pink = new THREE.Color(0xffc8b0), tmp = new THREE.Color();
  const L = new THREE.Vector3(-0.6, 0.45, 0.3).normalize();
  const mk = (prof, seg, ox, oz, sc, jag, seed) => {
    const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), seg), p = g.attributes.position, r = scSav_rng(seed);
    const noise = []; for (let i = 0; i <= seg; i++) noise.push(r());
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), ai = Math.round(((a + Math.PI) / (2 * Math.PI)) * seg) % seg;
      const k = 1 + jag * (noise[ai] - 0.5) * (y > 5 ? 1 : 0) + 0.04 * Math.sin(a * 7 + y * 0.05);
      p.setXYZ(i, x * k * sc + ox, y * sc * (1 + (jag > 0.2 ? 0.25 * (noise[ai] - 0.5) * (y / 130) : 0)), z * k * sc + oz);
    }
    return g;
  };
  const kibo = mk([[460, -20], [360, 18], [250, 58], [165, 102], [108, 145], [80, 168], [66, 176], [44, 179], [0.01, 177]], 48, 0, 0, 1, 0.06, 5);
  const maw = mk([[200, -20], [150, 20], [95, 62], [55, 96], [30, 116], [10, 126], [0.01, 122]], 14, -330, 60, 1, 0.45, 9);
  const out = scSav_merge([{ g: kibo, c: 0xffffff }, { g: maw, c: 0xffffff }]);
  const pa = out.attributes.position, na = out.attributes.normal, ca = out.attributes.color, n = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), a = Math.atan2(x, z);
    n.fromBufferAttribute(na, i);
    const snowLine = 128 + 14 * Math.sin(a * 5 + 1) + 9 * Math.sin(a * 13) + (x < -200 ? -18 : 0);
    tmp.copy(rock);
    if (y > snowLine) tmp.copy(snow).lerp(pink, 0.35 + 0.3 * Math.max(0, n.dot(L)));
    else if (y > snowLine - 14 && Math.sin(a * 31 + y) > 0.2) tmp.copy(rock).lerp(snow, 0.6);
    const lit = 0.72 + 0.4 * Math.max(0, n.dot(L));
    tmp.multiplyScalar(lit);
    const hz = Math.pow(1 - Math.max(0, Math.min(1, y / 175)), 1.6) * 0.85;
    tmp.lerp(haze, hz);
    ca.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  return out;
}

// ---------- canvas textures ----------
function scSav_roadTex(api) {
  const c = api.canvas(128, 256), g = c.getContext('2d');
  g.fillStyle = '#5b5148'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 2200; i++) {
    const v = 70 + Math.random() * 40 | 0;
    g.fillStyle = 'rgba(' + (v + 14) + ',' + (v + 2) + ',' + (v - 10) + ',0.45)';
    g.fillRect(Math.random() * 128, Math.random() * 256, 2, 2);
  }
  g.fillStyle = 'rgba(160,96,58,0.16)'; // red dust drifting in from the shoulders
  g.fillRect(0, 0, 18, 256); g.fillRect(110, 0, 18, 256);
  g.fillStyle = 'rgba(40,32,26,0.18)'; g.fillRect(30, 0, 12, 256); g.fillRect(86, 0, 12, 256);
  g.fillStyle = 'rgba(245,205,110,0.8)'; g.fillRect(62, 24, 4, 80); g.fillRect(62, 152, 4, 80);
  g.fillStyle = 'rgba(240,232,214,0.6)'; g.fillRect(7, 0, 3, 256); g.fillRect(118, 0, 3, 256);
  return api.tex(c);
}
function scSav_sandTex(api) {
  const c = api.canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#c99a62'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1400; i++) { const v = Math.random(); g.fillStyle = v > 0.5 ? 'rgba(230,190,130,0.5)' : 'rgba(150,105,60,0.45)'; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 1); }
  g.strokeStyle = 'rgba(120,80,45,0.35)'; g.lineWidth = 2;
  for (let y = 6; y < 128; y += 12) { g.beginPath(); for (let x = 0; x <= 128; x += 8) g.lineTo(x, y + Math.sin(x * 0.1 + y) * 3); g.stroke(); }
  return api.tex(c);
}
function scSav_hoofTex(api) { // dusty band with hoof prints, alpha fades towards both ends of the strip (v)
  const c = api.canvas(128, 128), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, 'rgba(176,120,70,0)'); gr.addColorStop(0.25, 'rgba(176,120,70,0.75)'); gr.addColorStop(0.75, 'rgba(176,120,70,0.75)'); gr.addColorStop(1, 'rgba(176,120,70,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(70,44,26,0.7)';
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 128, y = 24 + Math.random() * 80;
    g.beginPath(); g.ellipse(x - 1.6, y, 1.3, 2.2, 0, 0, 6.3); g.ellipse(x + 1.6, y, 1.3, 2.2, 0, 0, 6.3); g.fill();
  }
  const t = api.tex(c); t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function scSav_signTex(api, gnu) {
  const c = api.canvas(128, 128), g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  g.save(); g.translate(64, 64); g.rotate(Math.PI / 4);
  g.fillStyle = '#1a1a1a'; g.fillRect(-44, -44, 88, 88);
  g.fillStyle = '#f6c22c'; g.fillRect(-39, -39, 78, 78);
  g.restore();
  g.fillStyle = '#111';
  // leaping animal silhouette
  g.save(); g.translate(64, 66);
  g.beginPath(); g.ellipse(0, 0, 22, 10, -0.1, 0, 6.3); g.fill();
  g.beginPath(); g.moveTo(16, -6); g.lineTo(30, -22); g.lineTo(36, -18); g.lineTo(24, -1); g.fill();
  g.beginPath(); g.ellipse(34, -20, 8, 4.5, 0.6, 0, 6.3); g.fill();
  g.lineWidth = 4; g.strokeStyle = '#111';
  g.beginPath(); g.moveTo(14, 5); g.lineTo(26, 20); g.moveTo(8, 6); g.lineTo(14, 22); g.moveTo(-14, 5); g.lineTo(-28, 14); g.moveTo(-18, 3); g.lineTo(-26, 22); g.moveTo(-20, -2); g.lineTo(-30, 6); g.stroke();
  if (gnu) { g.lineWidth = 2.5; g.beginPath(); g.arc(32, -27, 5, Math.PI, Math.PI * 1.9); g.stroke(); g.beginPath(); g.arc(38, -24, 5, Math.PI * 1.1, Math.PI * 2); g.stroke(); }
  else { g.fillStyle = '#f6c22c'; for (let k = -16; k <= 12; k += 7) g.fillRect(k, -9, 2.5, 18); }
  g.restore();
  const t = api.tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function scSav_bannerTex(api) {
  const c = api.canvas(512, 96), g = c.getContext('2d');
  g.fillStyle = '#2b2018'; g.fillRect(0, 0, 512, 96);
  const cols = ['#d8342a', '#f2b830', '#2b8a46', '#f2ead8'];
  for (let i = 0; i < 32; i++) { g.fillStyle = cols[i % 4]; g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 8, 12); g.lineTo(i * 16 + 16, 0); g.fill(); g.beginPath(); g.moveTo(i * 16, 96); g.lineTo(i * 16 + 8, 84); g.lineTo(i * 16 + 16, 96); g.fill(); }
  g.fillStyle = '#f6d58a'; g.font = 'bold 50px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('KARIBU  SAFARI', 256, 50);
  const t = api.tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
function scSav_softTex(api, w, h) {
  const c = api.canvas(w, h), g = c.getContext('2d'), gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.save(); g.scale(1, h / w); g.fillRect(0, 0, w, w); g.restore();
  return new THREE.CanvasTexture(c);
}

// ---------- instanced rig: one InstancedMesh per body part, posed every frame ----------
function scSav_rig(root, n, defs, mat, shadow) {
  const R = { n, parts: [], B: new THREE.Matrix4(), L: new THREE.Matrix4(), M: new THREE.Matrix4(), Z: new THREE.Matrix4().makeScale(0, 0, 0) };
  for (const d of defs) {
    const im = new THREE.InstancedMesh(d.g, mat, n * d.per);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = !!shadow;
    root.add(im); R.parts.push({ im, per: d.per });
  }
  return R;
}
function scSav_rigBase(R, x, y, z, yaw, s, pitch) {
  scSav_E.set(pitch || 0, yaw, 0, 'YXZ'); scSav_Q.setFromEuler(scSav_E);
  R.B.compose(scSav_V.set(x, y, z), scSav_Q, scSav_S.set(s, s, s));
}
function scSav_rigPart(R, p, idx, x, y, z, rx, ry, rz) {
  scSav_E.set(rx, ry, rz, 'YXZ'); R.L.makeRotationFromEuler(scSav_E); R.L.setPosition(x, y, z);
  R.M.multiplyMatrices(R.B, R.L); R.parts[p].im.setMatrixAt(idx, R.M);
}
function scSav_rigDone(R) { for (const p of R.parts) p.im.instanceMatrix.needsUpdate = true; }

// four-legged poses. a = animal state {legPh, head (0 up .. 1 grazing)}; i = index in the rig
const SCSAV_GZ_LEGS = [[0.19, 0.86, 0.55, 0], [-0.19, 0.86, 0.55, 0.45], [0.18, 0.86, -0.55, Math.PI], [-0.18, 0.86, -0.55, Math.PI + 0.45]];
function scSav_poseGrazer(R, i, a) {
  const run = a.run || 0;
  scSav_rigPart(R, 0, i, 0, 0.04 * run * Math.abs(Math.sin(a.legPh)), 0, 0, 0, 0);
  const headUp = -0.25 * run + a.head * 1.45 + 0.08 * Math.sin(a.legPh * 0.5);
  scSav_rigPart(R, 1, i, 0, 1.32, 0.7, headUp, a.look || 0, 0);
  for (let k = 0; k < 4; k++) {
    const L = SCSAV_GZ_LEGS[k], sw = run * 0.75 * Math.sin(a.legPh + L[3]) + (1 - run) * 0.05 * Math.sin(a.legPh * 0.3 + k);
    scSav_rigPart(R, 2, i * 4 + k, L[0], L[1], L[2], sw, 0, 0);
  }
}

// ---------- the scene builder ----------
function scSav_build(root, api) {
  const { trackSample, trackQuery, groundHeight, TRACK } = api;
  const hw = TRACK.halfWidth, LEN = TRACK.length, rnd = scSav_rng(20261221);
  const colliders = [], updates = [];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const frame = (t, lat) => { const s = trackSample(t); return { x: s.x - s.dz * lat, z: s.z + s.dx * lat, y: s.y, s }; };
  const reserved = [];
  const free = (x, z, r, road) => {
    if (Math.abs(x) > 680 || Math.abs(z) > 680) return false;
    if (trackQuery(x, z).dist < (road == null ? 18 : road) + r) return false;
    for (const c of reserved) if (Math.hypot(c.x - x, c.z - z) < c.r + r) return false;
    return true;
  };
  const reserve = (x, z, r) => reserved.push({ x, z, r });
  const im4 = new THREE.Matrix4(), icol = new THREE.Color();

  // ===== hazard sites: reserve their approaches and trails first =====
  const siteDefs = [{ t: SCSAV_SITE_A, kind: 'zebra' }, { t: SCSAV_SITE_B, kind: 'gnu' }];
  for (const d of siteDefs) for (let l = -60; l <= 60; l += 10) { const f = frame(d.t, l); reserve(f.x, f.z, 9); }
  // pond (infield side of the road at the water zone)
  const pondC = frame(SCSAV_POND_T, 34), pondS = pondC.s, pondR = 19;
  reserve(pondC.x, pondC.z, pondR + 8);
  const eleC = { x: pondC.x + (pondC.x - pondS.x) / 34 * 48, z: pondC.z + (pondC.z - pondS.z) / 34 * 48 }; // elephant loop centre
  reserve(eleC.x, eleC.z, 52);
  const kopjeT = SCSAV_KOPJE;

  // ===== Kilimanjaro + sky decorations (follow the camera like the sky dome) =====
  const skyG = new THREE.Group(); root.add(skyG);
  const kili = new THREE.Mesh(scSav_kiliGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  const kdir = new THREE.Vector3(0.38, 0, -1).normalize();
  kili.position.set(kdir.x * 900, -30, kdir.z * 900); kili.rotation.y = Math.atan2(kdir.x, kdir.z) + Math.PI / 2;
  kili.scale.set(1, 1.05, 1); skyG.add(kili);
  { // streaky golden-hour clouds: one merged mesh of quads facing the camera group origin
    const cl = [], ct = scSav_softTex(api, 128, 64);
    const cr = scSav_rng(77);
    for (let i = 0; i < 14; i++) {
      const a = -2.6 + cr() * 2.6 + (i > 9 ? 3.2 : 0), el = 60 + cr() * 140, d = 860;
      const x = Math.sin(a) * d, z = -Math.cos(a) * d, w = 160 + cr() * 260, h = 14 + cr() * 18;
      const g = new THREE.PlaneGeometry(w, h);
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(x, el, z), new THREE.Vector3(0, el, 0), new THREE.Vector3(0, 1, 0)).setPosition(x, el, z);
      cl.push({ g, m, c: el > 150 ? 0xffd2c0 : (el > 100 ? 0xffb890 : 0xffcf8a) });
    }
    const cg = scSav_merge(cl);
    // merge drops uv; rebuild uv per quad (4 -> 6 verts non-indexed: 0,2,1 / 2,3,1 order from PlaneGeometry)
    const uv = new Float32Array(cg.attributes.position.count * 2), base = [0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 1];
    for (let i = 0; i < uv.length; i++) uv[i] = base[i % 12];
    cg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const cm = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: ct, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    cm.renderOrder = -8; skyG.add(cm);
  }
  { // low sun disc in the sun direction (the shared sun glow sits behind it)
    const sd = new THREE.Vector3(...api.theme.sun[2]).normalize();
    const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: scSav_softTex(api, 64, 64), color: 0xfff0c0, fog: false, depthWrite: false, transparent: true }));
    sun.position.copy(sd.multiplyScalar(880)); sun.scale.set(70, 70, 1); sun.renderOrder = -9; skyG.add(sun);
  }
  updates.push((dt, time, f) => { if (f) skyG.position.set(f.x, 0, f.z); });

  // ===== start gate: two carved posts + a kanga-pattern banner =====
  {
    const s0 = trackSample(0.006), yaw = Math.atan2(s0.dx, s0.dz), P = [];
    for (const sd of [-1, 1]) {
      const lat = sd * 14.2;
      scSav_cyl(P, 0.55, 0.65, 9.5, lat, 9.5, 0, 0, 0, 0, 0x6a4a2c, 8);
      for (let k = 0; k < 4; k++) scSav_cyl(P, 0.7, 0.7, 0.35, lat, 2 + k * 2, 0, 0, 0, 0, [0xd8342a, 0xf2b830, 0x2b8a46, 0x1c1c1c][k], 8);
      scSav_ell(P, 0.8, 0.6, 0.8, lat, 9.8, 0, 0xc8a050, 8);
      const cx = s0.x - s0.dz * lat, cz = s0.z + s0.dx * lat;
      colliders.push({ kind: 'circle', x: cx, z: cz, r: 0.9, top: s0.y + 10 });
    }
    scSav_box(P, 29, 0.4, 0.4, 0, 9.3, 0, 0, 0, 0, 0x4a3420);
    const gate = new THREE.Mesh(scSav_merge(P), mat);
    gate.position.set(s0.x, s0.y, s0.z); gate.rotation.y = yaw; gate.castShadow = true; root.add(gate);
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(18, 3.4), new THREE.MeshLambertMaterial({ map: scSav_bannerTex(api), side: THREE.DoubleSide }));
    ban.position.set(s0.x, s0.y + 7.2, s0.z); ban.rotation.y = yaw + Math.PI; root.add(ban);
    reserve(s0.x, s0.z, 30);
  }

  // ===== kopjes: granite boulder piles (one InstancedMesh) =====
  const rockG = scSav_rockGeo(3);
  const rocks = []; // [x, y, z, sx, sy, sz, ry]
  const pile = (x, z, size, n, seed) => {
    const r = scSav_rng(seed);
    const out = [];
    for (let i = 0; i < n; i++) {
      const big = i < Math.max(1, n / 4), a = r() * 6.28, d = big ? r() * size * 0.25 : size * (0.3 + r() * 0.7);
      const sc = big ? size * (0.42 + r() * 0.2) : size * (0.12 + r() * 0.2), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (trackQuery(px, pz).dist < 13.5 + sc * 1.3) continue;
      const gy = groundHeight(px, pz);
      out.push([px, gy - sc * 0.05, pz, sc * (1 + r() * 0.3), sc * (0.6 + r() * 0.25), sc * (0.9 + r() * 0.3), r() * 6.28]);
    }
    for (const o of out) rocks.push(o);
    reserve(x, z, size);
    return out;
  };
  // the kopje section: piles on both sides of the climbing road
  const kr = scSav_rng(5);
  for (let t = kopjeT[0]; t < kopjeT[1]; t += 0.011) {
    for (const sd of [-1, 1]) {
      if (kr() < 0.25) continue;
      const lat = sd * (19 + kr() * 16), f = frame(t, lat);
      pile(f.x, f.z, 5 + kr() * 5, 5 + (kr() * 5 | 0), (t * 1000 | 0) + (sd > 0 ? 3 : 7));
    }
  }
  // the gate rocks at the start of the kopje climb
  for (const sd of [-1, 1]) { const f = frame(kopjeT[0] + 0.004, sd * 16.5); const gy = groundHeight(f.x, f.z); rocks.push([f.x, gy - 0.5, f.z, 3.0, 4.6, 3.2, kr() * 6]); }
  // lion kopje: a big flat-topped rock with lions lounging on top (outside of the kopje section)
  let lionRock = null;
  for (let tries = 0; tries < 40 && !lionRock; tries++) {
    const t = 0.405 + tries * 0.003 * (tries % 2 ? 1 : -1), f = frame(t, -40 - (tries % 3) * 6);
    if (!free(f.x, f.z, 12)) continue;
    const gy = groundHeight(f.x, f.z);
    lionRock = { x: f.x, z: f.z, y: gy - 0.4, sx: 9, sy: 4.4, sz: 7, ry: Math.atan2(f.s.dx, f.s.dz) };
    rocks.push([lionRock.x, lionRock.y, lionRock.z, lionRock.sx, lionRock.sy, lionRock.sz, lionRock.ry]);
    pile(f.x - f.s.dz * -9, f.z + f.s.dx * -9, 7, 7, 91);
    reserve(f.x, f.z, 12);
  }
  // distant kopjes on the plain
  const dk = scSav_rng(8);
  for (let i = 0, made = 0; i < 80 && made < 9; i++) {
    const a = dk() * 6.28, d = 120 + dk() * 380, x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (!free(x, z, 14, 30)) continue;
    pile(x, z, 9 + dk() * 8, 8 + (dk() * 6 | 0), 300 + i); made++;
  }
  {
    const im = new THREE.InstancedMesh(rockG, mat, rocks.length);
    rocks.forEach((o, i) => {
      im.setMatrixAt(i, scSav_mat(o[0], o[1], o[2], 0, o[6], 0, o[3], o[4], o[5]));
      const k = 0.85 + kr() * 0.25; im.setColorAt(i, icol.setRGB(k, k * (0.96 + kr() * 0.04), k * (0.92 + kr() * 0.06)));
      const q = trackQuery(o[0], o[2]), rr = Math.min(o[3], o[5]) * 0.88;
      if (q.dist < 70 && rr > 1.2) colliders.push({ kind: 'circle', x: o[0], z: o[2], r: rr, top: o[1] + o[4] });
    });
    im.castShadow = true; im.receiveShadow = true; root.add(im);
  }

  // ===== trees: two acacia shapes + baobabs (instanced, colour-jittered) =====
  {
    const trees = [[], [], []]; // acacia A, acacia B, baobab
    const tr = scSav_rng(42);
    // groves near the road + scattered across the plain; flat-top silhouettes on the horizon
    for (let i = 0; i < 2600 && trees[0].length + trees[1].length < 230; i++) {
      const near = i % 3 !== 2;
      let x, z;
      if (near) { const f = frame(tr(), (tr() < 0.5 ? -1 : 1) * (22 + Math.pow(tr(), 1.6) * 120)); x = f.x; z = f.z; }
      else { const a = tr() * 6.28, d = 200 + tr() * 470; x = Math.cos(a) * d; z = Math.sin(a) * d; }
      if (!free(x, z, 4, 18)) continue;
      const v = tr() < 0.55 ? 0 : 1, s = 0.8 + tr() * 0.7;
      trees[v].push([x, groundHeight(x, z) - 0.1, z, s, tr() * 6.28]);
      reserve(x, z, 4.5 * s);
    }
    for (let i = 0; i < 600 && trees[2].length < 16; i++) {
      const f = frame(tr(), (tr() < 0.5 ? -1 : 1) * (30 + tr() * 140));
      if (!free(f.x, f.z, 7, 22)) continue;
      const s = 0.85 + tr() * 0.4;
      trees[2].push([f.x, groundHeight(f.x, f.z) - 0.3, f.z, s, tr() * 6.28]);
      reserve(f.x, f.z, 8 * s);
    }
    const geos = [scSav_acaciaGeo(0), scSav_acaciaGeo(1), scSav_baobabGeo()];
    const split = [];
    trees.forEach((list, k) => {
      const near = [], far = [];
      for (const o of list) (trackQuery(o[0], o[2]).dist < 110 || k === 2 ? near : far).push(o);
      split.push([k, near, true], [k, far, false]);
    });
    split.forEach(([k, list, shadow]) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geos[k], mat, list.length);
      list.forEach((o, i) => {
        im.setMatrixAt(i, scSav_mat(o[0], o[1], o[2], 0, o[4], 0, o[3], o[3] * (k === 2 ? 1 : 0.9 + tr() * 0.25), o[3]));
        const c = 0.85 + tr() * 0.3; im.setColorAt(i, icol.setRGB(c, c * (0.95 + tr() * 0.08), c * 0.9));
        if (trackQuery(o[0], o[2]).dist < 80) colliders.push({ kind: 'circle', x: o[0], z: o[2], r: k === 2 ? 2.6 * o[3] : 0.6 * o[3], top: o[1] + (k === 2 ? 10 : 6) * o[3] });
      });
      im.castShadow = shadow; root.add(im);
    });
  }

  // ===== grass tufts + termite mounds =====
  {
    const tg = scSav_tuftGeo(), N = 2800, im = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), N), gr = scSav_rng(13);
    let n = 0;
    for (let i = 0; i < N * 3 && n < N; i++) {
      const f = frame(gr(), (gr() < 0.5 ? -1 : 1) * (14.5 + Math.pow(gr(), 1.8) * 90));
      const q = trackQuery(f.x, f.z); if (q.dist < 14.5) continue;
      if (Math.hypot(f.x - pondC.x, f.z - pondC.z) < pondR + 2) continue;
      const s = 0.6 + gr() * 0.9;
      im.setMatrixAt(n, scSav_mat(f.x, groundHeight(f.x, f.z) - 0.05, f.z, 0, gr() * 6.28, 0, s, s * (0.7 + gr() * 0.6), s));
      const c = 0.8 + gr() * 0.35; im.setColorAt(n, icol.setRGB(c, c * (0.92 + gr() * 0.1), c * (0.75 + gr() * 0.2)));
      n++;
    }
    im.count = n; root.add(im);
    // termite mounds: tall reddish spires
    const prof = [[1.3, 0], [1.1, 0.6], [0.75, 1.6], [0.5, 2.6], [0.25, 3.4], [0.01, 3.7]].map(p => new THREE.Vector2(p[0], p[1]));
    const mg = scSav_merge([{ g: new THREE.LatheGeometry(prof, 7), c: (x, y, z) => (y > 2 ? 0xb0663a : 0x9a5530) }]);
    const mm = new THREE.InstancedMesh(mg, mat, 30); let m = 0;
    for (let i = 0; i < 400 && m < 30; i++) {
      const f = frame(gr(), (gr() < 0.5 ? -1 : 1) * (18 + gr() * 60));
      if (!free(f.x, f.z, 2, 17)) continue;
      const s = 0.6 + gr() * 0.8; mm.setMatrixAt(m++, scSav_mat(f.x, groundHeight(f.x, f.z) - 0.1, f.z, 0, gr() * 6, 0, s, s * (0.8 + gr() * 0.6), s));
      reserve(f.x, f.z, 2.5);
      if (trackQuery(f.x, f.z).dist < 40) colliders.push({ kind: 'circle', x: f.x, z: f.z, r: 1.1 * s, top: f.y + 3.5 * s });
    }
    mm.count = m; mm.castShadow = true; root.add(mm);
  }

  // ===== watering hole: draped water + mud rim + reeds + muddy spill to the road =====
  {
    const drape = (fnR, r0, r1, rings, segs, y) => { // polar grid draped on the ground, ellipse along the road tangent
      const P = [], ax = pondS.dx, az = pondS.dz;
      for (let i = 0; i <= rings; i++) for (let j = 0; j <= segs; j++) {
        const a = j / segs * Math.PI * 2, rr = (r0 + (r1 - r0) * i / rings) * fnR(a) * pondR;
        const u = Math.cos(a) * rr * 1.35, w = Math.sin(a) * rr; // u along the road, w across
        const x = pondC.x + ax * u - az * w, z = pondC.z + az * u + ax * w;
        P.push(x, groundHeight(x, z) + y, z);
      }
      const idx = [];
      for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) { const a = i * (segs + 1) + j, b = a + segs + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    const shape = a => 1 + 0.12 * Math.sin(3 * a + 1) + 0.07 * Math.sin(5 * a + 2);
    const wg = scSav_faceUp(drape(shape, 0, 1, 6, 40, 0.16));
    const water = new THREE.Mesh(wg, new THREE.MeshPhongMaterial({ color: 0x4f6f7a, emissive: 0x3a2a1a, specular: 0xffc890, shininess: 80, transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    water.receiveShadow = true; root.add(water);
    const rimG = scSav_faceUp(drape(shape, 0.9, 1.32, 2, 40, 0.1));
    const rim = new THREE.Mesh(rimG, new THREE.MeshLambertMaterial({ color: 0x6e4e30, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    rim.receiveShadow = true; root.add(rim);
    // muddy spill between the pond and the road water zone (both shoulders)
    const spill = [];
    for (const [l0, l1] of [[11.5, 17], [-17, -11.5]]) {
      const g = api.strip(SCSAV_POND_T - 0.011, SCSAV_POND_T + 0.011, l0, l1, 0.07, 12, 10);
      spill.push({ g, c: 0x5e4630 });
    }
    root.add(new THREE.Mesh(scSav_merge(spill), api.polyOff(new THREE.MeshLambertMaterial({ vertexColors: true }), 2)));
    // reeds
    const rg = new THREE.ConeGeometry(0.12, 2.2, 4); rg.translate(0, 1.1, 0);
    const reeds = new THREE.InstancedMesh(scSav_merge([{ g: rg, c: (x, y, z) => (y > 1.4 ? 0x9a9a44 : 0x5a6a2a) }]), mat, 160), rr = scSav_rng(61);
    let n = 0;
    for (let i = 0; i < 160; i++) {
      const a = rr() * 6.28, k = (0.92 + rr() * 0.25) * shape(a) * pondR, u = Math.cos(a) * k * 1.35, w = Math.sin(a) * k;
      const x = pondC.x + pondS.dx * u - pondS.dz * w, z = pondC.z + pondS.dz * u + pondS.dx * w;
      if (trackQuery(x, z).dist < 14) continue;
      reeds.setMatrixAt(n++, scSav_mat(x, groundHeight(x, z), z, (rr() - 0.5) * 0.3, 0, (rr() - 0.5) * 0.3, 1, 0.6 + rr() * 0.8, 1));
    }
    reeds.count = n; root.add(reeds);
    updates.push((dt, time) => { water.material.emissiveIntensity = 0.8 + 0.2 * Math.sin(time * 0.7); });
  }

  // ===== the sandy lugga overlay (hides the shared snow texture of the soft-sand zone) =====
  {
    const zs = api.zones.filter(z => z.type === 'snow');
    if (zs.length) {
      const sandMat = api.polyOff(new THREE.MeshLambertMaterial({ map: scSav_sandTex(api) }), 3);
      for (const z of zs) {
        const segs = Math.max(8, Math.ceil((z.t1 - z.t0) * LEN / 2));
        const m = new THREE.Mesh(api.strip(z.t0, z.t1, z.l0 - 0.2, z.l1 + 0.2, 0.08, segs, 14), sandMat); m.receiveShadow = true; root.add(m);
        // dry riverbed continuing off-road
        const bank = [];
        for (const [l0, l1] of [[11.5, 15.5], [-15.5, -11.5]]) bank.push({ g: api.strip(z.t0, z.t1, l0, l1, 0.06, segs, 10), c: 0xb88a58 });
        root.add(new THREE.Mesh(scSav_merge(bank), api.polyOff(new THREE.MeshLambertMaterial({ vertexColors: true }), 2)));
      }
    }
  }

  // ===== animals =====
  const ele = scSav_elephantGeos(), gir = scSav_giraffeGeos(), zeb = scSav_grazerGeos('zebra'), gnu = scSav_grazerGeos('gnu'), lio = scSav_lionGeos();

  // --- elephants: a family walking a loop past the watering hole (moving colliders) ---
  {
    const path = [];
    const cx = eleC.x, cz = eleC.z; // further into the infield
    const A = 46, Bv = 22, ax = pondS.dx, az = pondS.dz;
    for (let i = 0; i < 90; i++) {
      const a = i / 90 * Math.PI * 2, u = Math.cos(a) * A, w = Math.sin(a) * Bv;
      let x = cx + ax * u - az * w, z = cz + az * u + ax * w;
      const q = trackQuery(x, z); if (q.dist < 32) { const s = trackSample(q.t); const push = 32 - q.dist; const sg = Math.sign(q.lateral) || 1; x += -s.dz * sg * push; z += s.dx * sg * push; }
      path.push({ x, z, y: groundHeight(x, z) });
    }
    const cum = [0]; for (let i = 1; i <= path.length; i++) cum.push(cum[i - 1] + Math.hypot(path[i % path.length].x - path[i - 1].x, path[i % path.length].z - path[i - 1].z));
    const total = cum[path.length];
    const fam = [1.1, 1.0, 0.58, 1.05, 0.95, 0.5, 1.0];
    const R = scSav_rig(root, fam.length, [{ g: ele.body, per: 1 }, { g: ele.ear, per: 2 }, { g: ele.trunk, per: 1 }, { g: ele.leg, per: 4 }], mat, true);
    const cols = fam.map((s) => { const c = { kind: 'circle', x: 1e7, z: 1e7, r: 2.4 * s, top: 4 * s, moving: true }; colliders.push(c); return c; });
    let off = 0; const offs = fam.map((s, i) => (i ? (off -= (s < 0.7 ? 5 : 10)) : 0));
    const at = d => {
      d = ((d % total) + total) % total; let k = 1; while (k < path.length && cum[k] < d) k++;
      const a = path[k - 1], b = path[k % path.length], u = (d - cum[k - 1]) / Math.max(0.01, cum[k] - cum[k - 1]);
      return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, y: a.y + (b.y - a.y) * u, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
    };
    const legOff = [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5], LP = [[0.72, 2.0, 1.25], [-0.72, 2.0, 1.25], [0.68, 2.0, -1.2], [-0.68, 2.0, -1.2]];
    updates.push((dt, time) => {
      const d0 = time * 1.5;
      for (let i = 0; i < fam.length; i++) {
        const s = fam[i], p = at(d0 + offs[i]), ph = (d0 + offs[i]) * 1.6 / s;
        scSav_rigBase(R, p.x, p.y + 0.06 * Math.abs(Math.sin(ph)) * s, p.z, p.yaw, s, 0);
        scSav_rigPart(R, 0, i, 0, 0, 0, 0, 0.04 * Math.sin(ph * 0.5), 0.02 * Math.sin(ph));
        const flap = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(time * 2.1 + i * 1.7));
        scSav_rigPart(R, 1, i * 2, 0.78, 3.15, 2.15, 0, -flap, 0);
        scSav_rigPart(R, 1, i * 2 + 1, -0.78, 3.15, 2.15, 0, flap, 0);
        scSav_rigPart(R, 2, i, 0, 2.75, 3.15, -(0.12 + 0.28 * (0.5 + 0.5 * Math.sin(time * 1.5 + i))), 0, 0.3 * Math.sin(time * 1.1 + i * 2));
        for (let k = 0; k < 4; k++) scSav_rigPart(R, 3, i * 4 + k, LP[k][0], LP[k][1], LP[k][2], 0.3 * Math.sin(ph + legOff[k]), 0, 0);
        cols[i].x = p.x; cols[i].z = p.z; cols[i].top = p.y + 4 * s;
      }
      scSav_rigDone(R);
    });
  }

  // --- giraffes browsing among acacias (static colliders) ---
  {
    const G = [], gr = scSav_rng(71);
    const spots = [[0.035, -36], [0.06, -48], [0.045, -62], [0.52, 40], [0.555, 52], [0.66, -45], [0.95, 38]];
    for (const [t, lat] of spots) {
      let f = frame(t, lat), ok = false;
      for (let k = 0; k < 8 && !ok; k++) { f = frame(t + k * 0.004, lat * (1 + k * 0.08)); ok = free(f.x, f.z, 3, 22); }
      if (!ok) continue;
      G.push({ x: f.x, z: f.z, y: groundHeight(f.x, f.z) - 0.05, yaw: gr() * 6.28, s: 0.85 + gr() * 0.3, ph: gr() * 6 });
      reserve(f.x, f.z, 4);
      colliders.push({ kind: 'circle', x: f.x, z: f.z, r: 1.2, top: f.y + 5 });
    }
    const R = scSav_rig(root, Math.max(1, G.length), [{ g: gir.body, per: 1 }, { g: gir.neck, per: 1 }], mat, true);
    updates.push((dt, time) => {
      for (let i = 0; i < G.length; i++) {
        const g = G[i];
        scSav_rigBase(R, g.x, g.y, g.z, g.yaw + 0.15 * Math.sin(time * 0.13 + g.ph), g.s, 0);
        scSav_rigPart(R, 0, i, 0, 0, 0, 0, 0, 0);
        const bob = Math.sin(time * 0.9 + g.ph), reach = Math.max(0, Math.sin(time * 0.31 + g.ph * 2));
        scSav_rigPart(R, 1, i, 0, 3.1, 0.95, 0.05 + 0.16 * bob - 0.2 * reach, 0.3 * Math.sin(time * 0.4 + g.ph), 0.05 * bob);
      }
      scSav_rigDone(R);
    });
  }

  // --- zebras (grazing herd near the pond + the crossing herd) and wildebeest (crossing herd) ---
  const herdN = 6;
  const zGraze = [];
  {
    const zr = scSav_rng(33);
    for (let k = 0; k < 40 && zGraze.length < 9; k++) {
      const a = zr() * 6.28, d = pondR * 1.45 + 6 + zr() * 18, u = Math.cos(a) * d * 1.2, w = Math.sin(a) * d;
      const x = pondC.x + pondS.dx * u - pondS.dz * w, z = pondC.z + pondS.dz * u + pondS.dx * w;
      if (trackQuery(x, z).dist < 22) continue;
      zGraze.push({ x, z, y: groundHeight(x, z), yaw: zr() * 6.28, ph: zr() * 6, legPh: 0, head: 1, run: 0 });
    }
  }
  const RZ = scSav_rig(root, zGraze.length + herdN, [{ g: zeb.body, per: 1 }, { g: zeb.head, per: 1 }, { g: zeb.leg, per: 4 }], mat, true);
  const RG = scSav_rig(root, herdN, [{ g: gnu.body, per: 1 }, { g: gnu.head, per: 1 }, { g: gnu.leg, per: 4 }], mat, true);

  // --- lions on the kopje ---
  if (lionRock) {
    const L = lionRock, list = [];
    const spots = [[0, 0.3, 0, 0, true], [-2.6, 0.1, 1.2, 0.9, false], [2.4, 0.2, -1.4, -2.2, false], [1.2, 0.3, 2.2, 2.6, false], [-1.6, 0.1, -2.4, -1.0, false], [3.2, 0.1, 1.6, 1.6, false]];
    const c = Math.cos(L.ry), s = Math.sin(L.ry);
    spots.forEach(([dx, dy, dz, yaw, male], i) => {
      const lx = dx * c + dz * s, lz = -dx * s + dz * c;
      const hy = scSav_topAt(rockG, scSav_mat(L.x, L.y, L.z, 0, L.ry, 0, L.sx, L.sy, L.sz), L.x + lx, L.z + lz);
      list.push({ x: L.x + lx, z: L.z + lz, y: (hy == null ? L.y + L.sy * 0.8 : hy) - 0.06, yaw: yaw + L.ry, male, s: (i >= 4 ? 0.62 : (male ? 1.12 : 0.95)) * 1.35, ph: i * 1.9 });
    });
    const males = list.filter(l => l.male), fem = list.filter(l => !l.male);
    const RB = scSav_rig(root, list.length, [{ g: lio.body, per: 1 }], mat, true);
    const RM = scSav_rig(root, males.length, [{ g: lio.male, per: 1 }], mat, true);
    const RF = scSav_rig(root, fem.length, [{ g: lio.female, per: 1 }], mat, true);
    updates.push((dt, time) => {
      let mi = 0, fi = 0;
      list.forEach((l, i) => {
        scSav_rigBase(RB, l.x, l.y, l.z, l.yaw, l.s, 0); scSav_rigPart(RB, 0, i, 0, 0.012 * Math.sin(time * 1.3 + l.ph), 0, 0, 0, 0);
        const H = l.male ? RM : RF, hi = l.male ? mi++ : fi++;
        scSav_rigBase(H, l.x, l.y, l.z, l.yaw, l.s, 0);
        const look = 0.6 * Math.sin(time * 0.23 + l.ph) * Math.max(0, Math.sin(time * 0.11 + l.ph * 3)) + 0.2 * Math.sin(time * 0.05 + l.ph);
        scSav_rigPart(H, 0, hi, 0, 0.66, 0.88, -0.1 + 0.1 * Math.sin(time * 0.4 + l.ph), look, 0);
      });
      scSav_rigDone(RB); scSav_rigDone(RM); scSav_rigDone(RF);
    });
  }

  // --- the great migration: a long column of wildebeest streaming across the far plain ---
  {
    const N = 300, runG = scSav_gnuRunnerGeo(), im = new THREE.InstancedMesh(runG, mat, N);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; root.add(im);
    // path: a gentle arc north of the circuit, sampled with a small height grid
    const P0 = [], NP = 70;
    for (let i = 0; i <= NP; i++) { const u = i / NP, x = -650 + 1300 * u, z = -360 - 60 * Math.sin(u * Math.PI) + 30 * Math.sin(u * 7); P0.push({ x, z }); }
    const cum = [0]; for (let i = 1; i <= NP; i++) cum.push(cum[i - 1] + Math.hypot(P0[i].x - P0[i - 1].x, P0[i].z - P0[i - 1].z));
    const total = cum[NP], W = 5, lanes = [-24, -12, 0, 12, 24], HG = [];
    for (let i = 0; i <= NP; i++) {
      const a = P0[Math.min(NP, i + 1)], b = P0[Math.max(0, i - 1)], dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz);
      P0[i].rx = -dz / l; P0[i].rz = dx / l; P0[i].yaw = Math.atan2(dx, dz);
      HG.push(lanes.map(w => groundHeight(P0[i].x + P0[i].rx * w, P0[i].z + P0[i].rz * w)));
    }
    const mr = scSav_rng(55), A = [];
    for (let i = 0; i < N; i++) {
      const clump = Math.floor(i / 40);
      A.push({ d: clump * 150 + mr() * 95, w: (mr() * 2 - 1) * 20 * (0.5 + 0.5 * mr()), v: 6.5 + mr() * 1.5, ph: mr() * 6, s: 0.9 + mr() * 0.25 });
    }
    const span = total + 200;
    updates.push((dt, time) => {
      for (let i = 0; i < N; i++) {
        const a = A[i], d = ((a.d + time * a.v) % span) - 100;
        if (d < 0 || d > total) { im.setMatrixAt(i, im4.makeScale(0, 0, 0)); continue; }
        let k = 1; while (k < NP && cum[k] < d) k++;
        const p = P0[k - 1], q = P0[k], u = (d - cum[k - 1]) / (cum[k] - cum[k - 1]);
        const wl = (a.w + 24) / 12, wi = Math.max(0, Math.min(3, Math.floor(wl))), wf = Math.max(0, Math.min(1, wl - wi));
        const h0 = HG[k - 1][wi] + (HG[k - 1][wi + 1] - HG[k - 1][wi]) * wf, h1 = HG[k][wi] + (HG[k][wi + 1] - HG[k][wi]) * wf;
        const x = p.x + (q.x - p.x) * u + p.rx * a.w, z = p.z + (q.z - p.z) * u + p.rz * a.w;
        const hop = Math.abs(Math.sin(time * 6.5 + a.ph)) * 0.25;
        im.setMatrixAt(i, scSav_matQ(im4, x, h0 + (h1 - h0) * u + hop, z, p.yaw, 0.12 * Math.sin(time * 6.5 + a.ph), a.s));
      }
      im.instanceMatrix.needsUpdate = true;
    });
    // dust drifting over the herd
    const DN = 60, dpos = new Float32Array(DN * 3), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
    const dust = new THREE.Points(dg, new THREE.PointsMaterial({ map: scSav_softTex(api, 64, 64), color: 0xd8a870, size: 46, transparent: true, opacity: 0.22, depthWrite: false, sizeAttenuation: true }));
    dust.frustumCulled = false; root.add(dust);
    const dA = []; for (let i = 0; i < DN; i++) dA.push({ d: Math.floor(i / 8) * 150 + mr() * 110, w: (mr() * 2 - 1) * 22, v: 7 });
    updates.push((dt, time) => {
      for (let i = 0; i < DN; i++) {
        const a = dA[i], d = Math.max(0, Math.min(total, ((a.d + time * a.v) % span) - 100)); let k = 1; while (k < NP && cum[k] < d) k++;
        const p = P0[k - 1]; dpos[i * 3] = p.x + p.rx * a.w; dpos[i * 3 + 1] = HG[k - 1][2] + 4 + 2 * Math.sin(time * 0.5 + i); dpos[i * 3 + 2] = p.z + p.rz * a.w;
      }
      dg.attributes.position.needsUpdate = true;
    });
  }

  // --- vultures circling above the kopje section + a drifting hot-air balloon ---
  {
    const vg = scSav_vultureGeo(), NV = 9, im = new THREE.InstancedMesh(vg, mat, NV);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; root.add(im);
    const vc = frame(0.30, 70), vy = vc.y + 58, V = [];
    for (let i = 0; i < NV; i++) V.push({ r: 18 + (i % 3) * 9, h: vy + (i % 4) * 6, w: 0.32 + (i % 3) * 0.05, ph: i * 0.7 + (i % 2) * 3, dir: i % 3 === 2 ? -1 : 1 });
    updates.push((dt, time) => {
      V.forEach((v, i) => {
        const a = time * v.w * v.dir + v.ph, x = vc.x + Math.cos(a) * v.r, z = vc.z + Math.sin(a) * v.r;
        const yaw = Math.atan2(-Math.sin(a) * v.dir, Math.cos(a) * v.dir);
        scSav_E.set(0, yaw, 0.38 * v.dir, 'YXZ'); scSav_Q.setFromEuler(scSav_E);
        im4.compose(scSav_V.set(x, v.h + 2 * Math.sin(time * 0.4 + i), z), scSav_Q, scSav_S.set(1.3, 1.3, 1.3)); im.setMatrixAt(i, im4);
      });
      im.instanceMatrix.needsUpdate = true;
    });
    const bal = new THREE.Mesh(scSav_balloonGeo(), mat); bal.castShadow = true; root.add(bal);
    const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: scSav_softTex(api, 64, 64), color: 0xffa030, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    flame.scale.set(2.4, 3.2, 1); root.add(flame);
    updates.push((dt, time) => {
      const a = time * 0.012 + 0.6, x = Math.cos(a) * 150 + 10, z = Math.sin(a) * 110 - 10, y = 95 + 12 * Math.sin(time * 0.05);
      bal.position.set(x, y, z); bal.rotation.y = time * 0.03;
      const burn = Math.sin(time * 0.7) > 0.55 ? 1 : 0;
      flame.position.set(x, y + 0.4, z); flame.material.opacity = burn * (0.7 + 0.3 * Math.sin(time * 30));
    });
  }

  // ===== hazard: herd crossings =====
  const sites = [];
  {
    const signMat = [], lampMat = [];
    siteDefs.forEach((d, si) => {
      const s = trackSample(d.t), L = LEN;
      const site = { t: d.t, kind: d.kind, s, rx: -s.dz, rz: s.dx, dir: 1, phase: 'idle', clock: 0, pt: 0, next: 0, animals: [], dust: null, R: d.kind === 'zebra' ? RZ : RG, base: d.kind === 'zebra' ? zGraze.length : 0, seed: 900 + si * 77, firstAt: si ? 21 : 12, period: si ? 22 : 18 };
      // formation: depth (behind the leader along the crossing), along-track offset
      const F = [[0, 0.3], [-3.0, -2.6], [-3.4, 2.4], [-6.4, -0.6], [-7.0, 3.6], [-9.6, 0.9]];
      for (let k = 0; k < herdN; k++) site.animals.push({ depth: F[k][0], along: F[k][1], legPh: k * 1.3, head: 1, run: 0, x: 0, y: 0, z: 0, yaw: 0, look: 0, gph: k * 2.1 });
      // signs: one 85 m before on the right, one 40 m before on the left, both facing oncoming cars
      const panels = [], lamps = [];
      const tex = scSav_signTex(api, d.kind === 'gnu');
      const sm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.4, emissive: 0xffa020, emissiveMap: tex, emissiveIntensity: 0, roughness: 0.6, side: THREE.DoubleSide });
      const lm = new THREE.MeshBasicMaterial({ color: 0x5a3a10 });
      signMat.push(sm); lampMat.push(lm);
      const posts = [];
      for (const [dist, lat] of [[85, 13.6], [40, -13.6]]) {
        const p = trackSample(d.t - dist / L), x = p.x - p.dz * lat, z = p.z + p.dx * lat, gy = groundHeight(x, z), yaw = Math.atan2(p.dx, p.dz) + Math.PI;
        posts.push({ g: new THREE.CylinderGeometry(0.1, 0.12, 3.6, 6).translate(0, 1.8, 0), m: scSav_mat(x, gy, z, 0, 0, 0), c: 0x8a8a8a });
        const pg = new THREE.PlaneGeometry(2.6, 2.6); pg.applyMatrix4(scSav_mat(x, gy + 3.9, z, 0, yaw, 0)); panels.push(pg);
        for (const o of [-0.7, 0.7]) { const lg = new THREE.SphereGeometry(0.22, 8, 6); lg.applyMatrix4(scSav_mat(x + Math.cos(yaw) * o, gy + 5.5, z - Math.sin(yaw) * o)); lamps.push({ g: lg, c: 0xffffff }); }
      }
      const pm = new THREE.Mesh(scSav_merge(posts), mat); root.add(pm);
      // panels keep their UVs: merge manually
      const pgs = panels.map(g => g.toNonIndexed()), cnt = pgs.reduce((a, g) => a + g.attributes.position.count, 0);
      const PP = new Float32Array(cnt * 3), UV = new Float32Array(cnt * 2), NN = new Float32Array(cnt * 3); let o = 0;
      for (const g of pgs) { PP.set(g.attributes.position.array, o * 3); UV.set(g.attributes.uv.array, o * 2); NN.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
      const panG = new THREE.BufferGeometry(); panG.setAttribute('position', new THREE.BufferAttribute(PP, 3)); panG.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); panG.setAttribute('normal', new THREE.BufferAttribute(NN, 3));
      root.add(new THREE.Mesh(panG, sm));
      const lampMesh = new THREE.Mesh(scSav_merge(lamps), lm); root.add(lampMesh);
      // road marking: a literal zebra crossing / a hoof-printed dust band
      if (d.kind === 'zebra') {
        const bars = [], dt0 = 3.2 / L;
        for (let k = -4; k <= 4; k++) bars.push({ g: api.strip(d.t - dt0, d.t + dt0, k * 2.4 - 0.75, k * 2.4 + 0.75, 0.085, 3, 10), c: 0xf2efe6 });
        root.add(new THREE.Mesh(scSav_merge(bars), api.polyOff(new THREE.MeshLambertMaterial({ vertexColors: true }), 3)));
      } else {
        root.add(new THREE.Mesh(api.strip(d.t - 6 / L, d.t + 6 / L, -hw, hw, 0.085, 6, 12), api.polyOff(new THREE.MeshLambertMaterial({ map: scSav_hoofTex(api), transparent: true, depthWrite: false }), 3)));
      }
      // dusty game trails off both shoulders
      const trail = [];
      for (const sd of [-1, 1]) {
        const g = new THREE.PlaneGeometry(1, 1, 8, 4), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const u = p.getX(i) + 0.5, w = p.getY(i); // u: lateral 0..1, w: along -0.5..0.5
          const lat = sd * (15.6 + u * 36), al = w * (10 + 2 * Math.sin(u * 6 + si)) * (1 - 0.35 * u) + 1.5 * Math.sin(u * 4 + sd);
          const x = s.x + s.dx * al - s.dz * lat, z = s.z + s.dz * al + s.dx * lat;
          p.setXYZ(i, x, groundHeight(x, z) + 0.12, z);
        }
        trail.push({ g, c: 0xb68a52 });
      }
      const tg = scSav_merge(trail), tn = tg.attributes.normal; for (let i = 0; i < tn.count; i++) if (tn.getY(i) < 0) { tn.setXYZ(i, -tn.getX(i), -tn.getY(i), -tn.getZ(i)); }
      root.add(new THREE.Mesh(tg, api.polyOff(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 2)));
      // dust cloud around the herd
      const DN = 44, dpos = new Float32Array(DN * 3), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
      const dm = new THREE.PointsMaterial({ map: scSav_softTex(api, 64, 64), color: 0xd2a26a, size: 7, transparent: true, opacity: 0, depthWrite: false, sizeAttenuation: true });
      const dust = new THREE.Points(dg, dm); dust.frustumCulled = false; root.add(dust);
      site.dust = { dpos, dg, dm, seeds: Array.from({ length: DN }, (_, i) => [scSav_hash3(i, si, 1), scSav_hash3(si, i, 2), scSav_hash3(i, 3, si)]) };
      site.signMat = sm; site.lampMat = lm;
      sites.push(site);
    });
  }
  const WAIT = 40, EDGE = 14.5, WARN = 2.2, RUN_V = 12;
  const siteReset = (S) => {
    S.rng = scSav_rng(S.seed); S.dir = 1; S.phase = 'idle'; S.clock = 0; S.pt = 0; S.next = S.firstAt; S.lead = -WAIT; S.count = 0;
  };
  const siteAdvance = (S, dt) => {
    S.clock += dt; S.pt += dt;
    const d = S.dir, depthMax = SCSAV_DEPTH + 2;
    if (S.phase === 'idle') { if (S.clock >= S.next) { S.phase = 'warn'; S.pt = 0; } S.lead = -d * WAIT; }
    else if (S.phase === 'warn') { // trot in from the waiting spot, accelerating, to the road edge
      const k = Math.min(1, S.pt / WARN); S.lead = -d * (WAIT - (WAIT - EDGE) * k * k);
      if (S.pt >= WARN) { S.phase = 'cross'; S.pt = 0; }
    } else if (S.phase === 'cross') {
      S.lead = d * (-EDGE + RUN_V * S.pt);
      if (S.lead * d > EDGE + depthMax) { S.phase = 'exit'; S.pt = 0; S.exit0 = S.lead * d; }
    } else if (S.phase === 'exit') { // slow down to a stop at the far waiting spot
      const k = Math.min(1, S.pt / 2.6), e0 = S.exit0, tgt = WAIT + SCSAV_DEPTH;
      S.lead = d * (e0 + (tgt - e0) * (1 - (1 - k) * (1 - k)));
      if (k >= 1) { S.phase = 'idle'; S.pt = 0; S.dir = -d; S.lead = -S.dir * WAIT; S.count++; S.next = S.clock + S.period * (0.7 + 0.6 * S.rng()); }
    }
  };
  const sitePose = (S, dt, time) => {
    const d = S.dir, moving = S.phase === 'warn' || S.phase === 'cross' || S.phase === 'exit';
    const v = S.phase === 'cross' ? 1 : (S.phase === 'warn' ? Math.min(1, S.pt / WARN) * 0.9 + 0.1 : (S.phase === 'exit' ? 1 - Math.min(1, S.pt / 2.6) : 0));
    const yawRun = Math.atan2(S.rx * d, S.rz * d);
    let lo = 1e9, hi = -1e9;
    S.animals.forEach((a, k) => {
      // when idle the herd waits on the side it will run from; the formation trails behind the leader
      // formation depth flips every crossing so the animal nearest the road always leads (no swapping places)
      const m = S.count % 2 ? -SCSAV_DEPTH - a.depth : a.depth;
      let lat;
      if (S.phase === 'idle') lat = -d * (WAIT - m);
      else lat = S.lead + d * m;
      const wob = moving ? 0.5 * Math.sin(time * 3 + a.gph) : 0;
      const al = a.along + wob;
      a.x = S.s.x + S.s.dx * al + S.rx * lat; a.z = S.s.z + S.s.dz * al + S.rz * lat;
      a.lat = lat;
      a.y = Math.abs(lat) < 15 ? S.s.y + 0.05 : groundHeight(a.x, a.z);
      a.run += ((moving ? v : 0) - a.run) * Math.min(1, dt * 4);
      a.legPh += dt * (2 + 13 * a.run);
      const graze = !moving ? (Math.sin(time * 0.35 + a.gph) > -0.3 ? 1 : 0.1) : 0;
      a.head += (graze - a.head) * Math.min(1, dt * 1.5);
      const want = moving ? yawRun : yawRun + 1.2 * Math.sin(a.gph * 2.3 + S.count * 1.7);
      let dy = want - a.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); a.yaw += dy * Math.min(1, dt * (moving ? 8 : 0.8));
      lo = Math.min(lo, lat); hi = Math.max(hi, lat);
      const R = S.R, i = S.base + k;
      scSav_rigBase(R, a.x, a.y, a.z, a.yaw, S.kind === 'zebra' ? 1.0 : 1.05, -0.06 * a.run * Math.sin(a.legPh));
      scSav_poseGrazer(R, i, a);
    });
    // sign flashing + dust
    const alert = S.phase === 'warn' || S.phase === 'cross';
    const blink = alert ? (Math.sin(time * 14) > 0 ? 1 : 0) : 0;
    S.signMat.emissiveIntensity = alert ? 0.35 + 0.45 * blink : 0;
    S.lampMat.color.setHex(alert ? (blink ? 0xffb020 : 0x7a4a10) : 0x4a3410);
    const D = S.dust, dTarget = moving ? 0.55 * v + 0.15 : 0;
    D.dm.opacity += (dTarget - D.dm.opacity) * Math.min(1, dt * 2);
    const n = D.seeds.length;
    for (let i = 0; i < n; i++) {
      const sd = D.seeds[i], lat = lo - 3 + (hi - lo + 6) * sd[0] - d * 3 * sd[2], al = (sd[1] - 0.5) * 12;
      const x = S.s.x + S.s.dx * al + S.rx * lat, z = S.s.z + S.s.dz * al + S.rz * lat;
      D.dpos[i * 3] = x; D.dpos[i * 3 + 1] = S.s.y + 0.8 + 2.2 * sd[2] + 0.6 * Math.sin(time * 2 + i); D.dpos[i * 3 + 2] = z;
    }
    D.dg.attributes.position.needsUpdate = true;
  };
  sites.forEach(siteReset);
  sites.forEach(S => S.animals.forEach(a => { a.yaw = Math.atan2(S.rx, S.rz); }));
  let stepAge = 9;
  updates.push((dt, time) => {
    stepAge += dt;
    if (stepAge > 0.6) for (const S of sites) siteAdvance(S, dt); // menu preview / paused: the herds keep living
    for (const S of sites) sitePose(S, dt, time);
    // grazing zebras by the pond
    zGraze.forEach((a, i) => {
      a.legPh += dt * 2; const g = Math.sin(time * 0.3 + a.ph) > -0.4 ? 1 : 0;
      a.head += (g - a.head) * Math.min(1, dt * 1.2); a.look = 0.3 * Math.sin(time * 0.2 + a.ph);
      scSav_rigBase(RZ, a.x, a.y, a.z, a.yaw + 0.2 * Math.sin(time * 0.05 + a.ph), 1, 0);
      scSav_poseGrazer(RZ, i, a);
    });
    scSav_rigDone(RZ); scSav_rigDone(RG);
  });

  const crash = scSav_crash(root, api, { sites: [SCSAV_SITE_A, SCSAV_SITE_B] }); // v6.7 crashables
  for (const c of crash.colliders) colliders.push(c);
  updates.push(crash.update);
  return {
    colliders,
    update(dt, time, f) { for (const u of updates) u(dt, time, f); },
    step(dt, cars, fx) {
      crash.step(dt, cars, fx);
      stepAge = 0;
      for (const S of sites) siteAdvance(S, dt);
      for (const S of sites) {
        if (S.phase !== 'cross' && S.phase !== 'warn' && S.phase !== 'exit') continue;
        for (const car of cars) {
          if (car.finished) continue;
          for (const a of S.animals) {
            if (Math.abs(a.lat) > 16) continue;
            const hx = Math.sin(a.yaw) * 0.6, hz = Math.cos(a.yaw) * 0.6;
            const d1 = Math.hypot(car.x - a.x - hx, car.z - a.z - hz), d2 = Math.hypot(car.x - a.x + hx, car.z - a.z + hz);
            if (Math.min(d1, d2) < 2.35 && Math.abs((car.y || 0) - a.y) < 3) {
              fx.hit(car, { stun: 0.8, push: 4, nx: S.rx * S.dir, nz: S.rz * S.dir, keep: 0.4, vy: 2, label: 'STAMPEDE!', color: '#ffb347' });
              break;
            }
          }
        }
      }
    },
    reset() { sites.forEach(siteReset); stepAge = 9; crash.reset(); },
    sites, crash
  };
}
function scSav_topAt(geo, m, x, z) { // highest point of a transformed mesh straight below (x, z)
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.matrixAutoUpdate = false; mesh.matrix.copy(m); mesh.matrixWorld.copy(m);
  const rc = new THREE.Raycaster(new THREE.Vector3(x, 2000, z), new THREE.Vector3(0, -1, 0));
  const hit = rc.intersectObject(mesh, false); mesh.material.dispose();
  return hit.length ? hit[0].point.y : null;
}
function scSav_faceUp(g) { // flip triangles of an indexed geometry so every face points up
  const ix = g.index.array, p = g.attributes.position;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i], b = ix[i + 1], c = ix[i + 2];
    const ux = p.getX(b) - p.getX(a), uz = p.getZ(b) - p.getZ(a), wx = p.getX(c) - p.getX(a), wz = p.getZ(c) - p.getZ(a);
    if (uz * wx - ux * wz < 0) { ix[i + 1] = c; ix[i + 2] = b; }
  }
  g.computeVertexNormals(); return g;
}
function scSav_matQ(m, x, y, z, yaw, pitch, s) {
  scSav_E.set(pitch, yaw, 0, 'YXZ'); scSav_Q.setFromEuler(scSav_E);
  return m.compose(scSav_V.set(x, y, z), scSav_Q, scSav_S.set(s, s, s));
}

worldRegisterScene({
  id: 'savanna', name: 'African Savanna', desc: 'Golden-hour plains, herds, kopjes and Kilimanjaro',
  sw: ['#f0a050', '#d8b060', '#6e7a34', '#8f8781', '#2b2018'],
  pts: SCSAV_PTS,
  layout: {
    crests: [[0.20, 0.012, 2.5], [0.70, 0.012, 2.5]],
    zones: [
      { type: 'nitro', t0: 0.050, t1: 0.064, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.250, t1: 0.264, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.530, t1: 0.544, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.890, t1: 0.904, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.600, t1: 0.612, l0: -5, l1: 5 },
      { type: 'water', t0: 0.826, t1: 0.846, l0: -11, l1: 11 },
      { type: 'snow',  t0: 0.645, t1: 0.668, l0: -11, l1: 11 }
    ],
    obst: [[0.078, 6, 0], [0.16, -6, 1], [0.225, 5, 2], [0.29, -6, 0], [0.33, 6, 1], [0.40, -5.5, 2], [0.435, 6, 0],
      [0.49, -6, 1], [0.57, 5, 0], [0.625, -6, 2], [0.71, 6, 1], [0.74, -6, 0], [0.865, 5, 2], [0.93, -6, 1], [0.965, 6, 0]],
    cans: [[0.20, 0], [0.70, 0], [0.14, -4], [0.31, 4], [0.45, 0], [0.55, -4], [0.62, 3], [0.76, -3], [0.91, 4], [0.98, 0]],
    peaks: null, hs: 0.28, baseK: 0.6
  },
  theme: {
    sky: 0xf2a65a, fog: [0xeeaa6a, 90, 560], road: 'desert', edge: 'stone', shoulder: 0x9a5a38,
    skyDome: [0x5a70a8, 0xffae62], sunGlow: [0xffa040, 1.25],
    hemi: [0xffd6a0, 0x7a5a30, 0.95], amb: [0xffc888, 0.32], sun: [0xffb468, 2.1, [-380, 120, -300]],
    ramp: { grass: 0xd2aa58, grass2: 0xb08a3c, rock: 0x8e7058, rock2: 0x6e5644, snow: 0xffffff, rockH: [45, 90], rockHK: 1, rockSlope: [0.5, 0.95], snowH: [999, 1000], snowKill: 0 },
    roadRough: 0.85, roadMetal: 0.02,
    roadTex: () => scSav_roadTex({ canvas: world_canvas, tex: world_tex }), roadVS: 44,
    skin: { body: 0x9a6a3c, metal: 0, tip: 0xc8904c, ring: 0x5a3a1c, crate: 0x8a5a2a, band: 0x3a2a1a, beam: 0xd8a040, post: 0x6b4a2a, cap: null }
  },
  build: scSav_build
});

// ================= crashables (v6.7): termite mounds, hay + gourd stacks, safari crates, clay water jars =================
// With nitro: smash through at full speed, +50 and a type-specific burst. Without nitro: it still breaks (never blocks),
// but the car keeps only 60% of its speed. Broken ones re-form >= 12 s later, > 120 m from the player.
const SCSAV_CR = [
  { name: 'TERMITE MOUND', label: 'SMASHED A TERMITE MOUND', color: '#ffb070', R: 1.6, n: 4, sc: 1.05 },
  { name: 'HAY STACK', label: 'SCATTERED THE HAY', color: '#ffe08a', R: 2.0, n: 4, sc: 1.25 },
  { name: 'SUPPLY CRATES', label: 'WRECKED THE SAFARI CRATES', color: '#e8c08a', R: 2.0, n: 3, sc: 1.35 },
  { name: 'WATER JARS', label: 'SHATTERED THE WATER JARS', color: '#9fd8ff', R: 1.9, n: 3, sc: 1.3 },
];
function scSav_crashGeos() {
  const out = [];
  { // termite mound: a tall cathedral spire with buttress lumps and vent holes
    const P = [], prof = [[1.45, 0], [1.3, 0.5], [1.0, 1.4], [0.75, 2.3], [0.55, 3.1], [0.3, 3.8], [0.12, 4.2], [0.01, 4.35]].map(p => new THREE.Vector2(p[0], p[1]));
    P.push({ g: new THREE.LatheGeometry(prof, 9), c: (x, y, z) => (Math.sin(y * 5 + Math.atan2(x, z) * 3) > 0.6 ? 0x9a4e2a : 0xc0703c) });
    [[0.9, 0, 0.4, 1.9], [-0.8, 0, -0.5, 1.5], [0.2, 0, -1.0, 2.4]].forEach(([x, y, z, h]) => { const g = new THREE.ConeGeometry(0.5, h, 6); g.translate(0, h / 2, 0); P.push({ g, m: scSav_mat(x, y, z, 0, 0, 0), c: 0xb5653a }); });
    for (let k = 0; k < 5; k++) { const a = k * 1.3, y = 0.6 + k * 0.55, r = 1.25 - k * 0.17; scSav_ell(P, 0.12, 0.16, 0.06, Math.sin(a) * r, y, Math.cos(a) * r, 0x2a140a, 6); }
    out.push(scSav_merge(P));
  }
  { // two round bales with one on top, calabash gourds tied on the side
    const P = [], straw = (x, y, z) => (Math.sin(Math.atan2(y - 1, x) * 14 + z * 2) > 0.7 ? 0xb08a3a : 0xdcb462);
    for (const [x, y] of [[-0.75, 0.82], [0.75, 0.82], [0, 2.25]]) { const g = new THREE.CylinderGeometry(0.85, 0.85, 1.5, 14); P.push({ g, m: scSav_mat(x, y, 0, Math.PI / 2, 0, 0), c: straw }); }
    for (const [x, z, s] of [[1.65, 0.3, 1], [1.55, -0.55, 0.8], [-1.6, 0.4, 0.9]]) {
      scSav_ell(P, 0.42 * s, 0.38 * s, 0.42 * s, x, 0.4 * s, z, 0xc07a30, 10); scSav_ell(P, 0.22 * s, 0.26 * s, 0.22 * s, x, 0.95 * s, z, 0xb06a28, 8);
      scSav_cyl(P, 0.05, 0.06, 0.25, x, 1.38 * s, z, 0, 0, 0, 0x6a4020, 5);
    }
    scSav_box(P, 3.2, 0.06, 0.08, 0, 1.55, 0.76, 0, 0, 0, 0x6a4a2a); // twine
    out.push(scSav_merge(P));
  }
  { // stacked safari supply crates, stencil panel, a red jerrycan
    const P = [], wood = (x, y, z) => (Math.abs(((y + 0.06) % 0.6) - 0.3) < 0.04 ? 0x5a3a1a : 0x9a6a34);
    for (const [x, y, z, s, a] of [[-0.7, 0.6, 0, 1.2, 0.05], [0.7, 0.6, 0.1, 1.2, -0.08], [0, 1.75, 0, 1.1, 0.3]]) {
      P.push({ g: new THREE.BoxGeometry(s, s, s), m: scSav_mat(x, y, z, 0, a, 0), c: wood });
      P.push({ g: new THREE.BoxGeometry(s * 0.6, s * 0.35, 0.02), m: scSav_mat(x + Math.sin(a) * s * 0.51, y, z + Math.cos(a) * s * 0.51, 0, a, 0), c: 0xe8d8a8 });
    }
    scSav_box(P, 0.5, 0.75, 0.25, 1.6, 0.38, 0.3, 0, 0.3, 0, 0xc0302a); scSav_box(P, 0.12, 0.12, 0.12, 1.62, 0.82, 0.3, 0, 0, 0, 0x2a2a2a);
    scSav_box(P, 2.6, 0.08, 1.4, 0, 2.33, 0, 0, 0.3, 0, 0x5e6a3a); // olive tarp
    out.push(scSav_merge(P));
  }
  { // clay water jars with painted bands on a low wooden stand
    const P = [], prof = [[0.01, 0], [0.32, 0.03], [0.55, 0.3], [0.62, 0.6], [0.5, 0.95], [0.26, 1.12], [0.24, 1.25], [0.3, 1.32]].map(p => new THREE.Vector2(p[0], p[1]));
    const clay = (x, y, z) => { const yy = y % 1.5; return (Math.abs(yy - 0.62) < 0.05 || Math.abs(yy - 0.82) < 0.03) ? 0xf0e6d0 : (yy < 0.4 ? 0x9a4a28 : 0xb8643a); };
    scSav_box(P, 2.8, 0.12, 1.2, 0, 0.42, 0, 0, 0, 0, 0x6a4626);
    for (const [x, z] of [[-1.15, 0.3], [1.15, 0.3], [-1.15, -0.3], [1.15, -0.3]]) scSav_box(P, 0.1, 0.42, 0.1, x, 0.21, z, 0, 0, 0, 0x4a2e16);
    for (const [x, y, z, s] of [[-0.75, 0.48, 0, 1], [0.0, 0.48, 0.05, 1.08], [0.78, 0.48, -0.05, 0.95], [-0.35, 1.9, 0, 0.8], [0.42, 1.95, 0.02, 0.75]]) P.push({ g: new THREE.LatheGeometry(prof, 12), m: scSav_mat(x, y, z, 0, 0, 0, s, s, s), c: clay });
    out.push(scSav_merge(P));
  }
  return out;
}
function scSav_crash(root, api, o) {
  const { trackSample, trackQuery, TRACK } = api;
  const HW = TRACK.halfWidth, LEN = TRACK.length, rnd = scSav_rng(777), colliders = [], items = [], pending = [];
  const F = (t, lat) => { const s = trackSample(t); return { x: s.x - s.dz * lat, z: s.z + s.dx * lat, y: s.y, a: Math.atan2(s.dx, s.dz) }; };
  // where they may stand: not near a jump crest (take-off / landing), a zone, the herd crossings, the grid; visible early
  const crests = (api.layout.crests || []).map(c => c[0]), obs = api.obstacles.map(ob => { const q = trackQuery(ob.x, ob.z); return { t: q.t, lat: q.lateral }; });
  const NS = Math.round(LEN / 2), valid = [];
  const blind = (t) => { const ty = trackSample(t).y + 1.6; for (const d of [35, 60, 85]) { const t0 = t - d / LEN, ey = trackSample(t0).y + 2.4; for (let k = 1; k < d / 3; k++) { const u = k * 3 / d; if (trackSample(t0 + u * d / LEN).y > ey + (ty - ey) * u) return true; } } return false; };
  for (let i = 0; i < NS; i++) {
    const t = i / NS; let ok = t > 0.05 && t < 0.965;
    for (const c of crests) if (t > c - 0.012 && t < c + 0.04) ok = false;
    for (const z of api.zones) if (t > z.t0 - (z.type === 'nitro' ? 0.004 : 0.012) && t < z.t1 + 0.004) ok = false;
    for (const s of o.sites) if (Math.abs(t - s) * LEN < 75) ok = false;
    for (const b of obs) if (Math.abs(((b.t - t + 1.5) % 1) - 0.5) * LEN < 14) ok = false;
    if (ok && blind(t)) ok = false;
    if (ok) valid.push(t);
  }
  const spaced = (it, t) => items.every(b => b === it || !b.active || Math.abs(((b.t - t + 1.5) % 1) - 0.5) * LEN >= 40);
  const geos = scSav_crashGeos(), ims = [];
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x1a0c04 });
  SCSAV_CR.forEach((k, ki) => {
    const im = new THREE.InstancedMesh(geos[ki], mat, k.n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = true; root.add(im); ims.push(im);
    for (let i = 0; i < k.n; i++) {
      const it = { kind: ki, idx: i, active: false, timer: 0, t: 0, lat: 0, x: 0, y: 0, z: 0, yaw: 0, pop: 1, ph: rnd() * 6 };
      it.col = { kind: 'circle', x: 1e7, z: 1e7, r: k.R, top: -999, moving: true, smash: (car) => {
        if (!it.active) return true;
        it.active = false; it.timer = 12 + rnd() * 6; it.col.top = -999; it.col.x = 1e7;
        const nitro = car.nitroT > 0;
        if (!nitro) { car.vx *= 0.6; car.vz *= 0.6; car.speed *= 0.6; } // breaks anyway, but costs 40% of the speed
        pending.push({ it, car, nitro }); if (pending.length > 48) pending.shift();
        return true;
      } };
      colliders.push(it.col); items.push(it);
    }
  });
  let focus = null;
  const place = (it, first) => {
    for (let k = 0; k < (first ? 300 : 60); k++) {
      const t = valid[Math.floor(rnd() * valid.length)]; if (t == null) break;
      if (!spaced(it, t)) continue;
      const p = trackSample(t);
      if (!first && focus && Math.hypot(p.x - focus.x, p.z - focus.z) < 120) continue;
      // one side only: next to a standard obstacle it takes the obstacle's side, otherwise a random side
      // (beside an obstacle it stands further out than the obstacle, so it shows past it and the other half stays open)
      const ob = obs.find(b => Math.abs(((b.t - t + 1.5) % 1) - 0.5) * LEN < 30), sd = ob ? Math.sign(ob.lat) || 1 : (rnd() < 0.5 ? -1 : 1);
      const R = SCSAV_CR[it.kind].R, lat = ob ? sd * (HW - R - 0.7) : sd * (3 + R + rnd() * (HW - 4.2 - 2 * R));
      const f = F(t, lat);
      Object.assign(it, { t, lat, x: f.x, y: f.y + 0.03, z: f.z, yaw: f.a + (rnd() - 0.5) * 1.2, active: true, pop: first ? 1 : 0 });
      it.col.x = f.x; it.col.z = f.z; it.col.top = f.y + 3.8;
      return;
    }
    it.timer = 2; // no free spot right now; try again shortly
  };
  // ---- debris: chunks (instanced), bits (points), dust puffs (sprites) ----
  const chG = (() => { const g = new THREE.IcosahedronGeometry(0.4, 0), p = g.attributes.position, r = scSav_rng(4); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.7 + r() * 0.6), p.getY(i) * (0.7 + r() * 0.6), p.getZ(i) * (0.7 + r() * 0.6)); return scSav_merge([{ g, c: 0xffffff }]); })();
  const CH = 110, chIM = new THREE.InstancedMesh(chG, new THREE.MeshLambertMaterial({ vertexColors: true }), CH), ch = [];
  chIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); chIM.frustumCulled = false; root.add(chIM);
  const col3 = new THREE.Color(), M4 = new THREE.Matrix4(), Z4 = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < CH; i++) { ch.push({ life: 0 }); chIM.setMatrixAt(i, Z4); chIM.setColorAt(i, col3.set(0xffffff)); }
  let chN = 0;
  const BN = 420, bPos = new Float32Array(BN * 3), bCol = new Float32Array(BN * 3), bits = [];
  for (let i = 0; i < BN; i++) { bits.push({ life: 0 }); bPos[i * 3 + 1] = -9999; }
  const bG = new THREE.BufferGeometry(); bG.setAttribute('position', new THREE.BufferAttribute(bPos, 3)); bG.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
  const bPts = new THREE.Points(bG, new THREE.PointsMaterial({ size: 0.22, vertexColors: true })); bPts.frustumCulled = false; root.add(bPts);
  let bN = 0;
  const puffTex = api.glowTex('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'), puffs = [];
  for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false })); sp.visible = false; root.add(sp); puffs.push({ sp, life: 0, max: 1, s0: 1, s1: 1 }); }
  let pN = 0;
  const chunk = (it, colr, sx, sy, sz, spd, up, dy) => {
    const c = ch[chN], i = chN; chN = (chN + 1) % CH; const a = rnd() * 6.283, v = spd * (0.35 + rnd() * 0.8);
    Object.assign(c, { life: 2 + rnd() * 1.5, x: it.x, y: it.y + (dy || 1), z: it.z, gy: it.y, vx: Math.cos(a) * v + it.px, vz: Math.sin(a) * v + it.pz, vy: up * (0.4 + rnd()), rx: rnd() * 6, ry: rnd() * 6, wx: (rnd() - 0.5) * 12, wz: (rnd() - 0.5) * 12, sx, sy, sz });
    chIM.setColorAt(i, col3.set(colr)); chIM.instanceColor.needsUpdate = true;
  };
  const bitsOut = (it, n, cols, spd, up, dy, crawl) => {
    for (let k = 0; k < n; k++) {
      const b = bits[bN], i = bN; bN = (bN + 1) % BN; const a = rnd() * 6.283, v = spd * rnd();
      Object.assign(b, { life: 1 + rnd() * (crawl ? 3 : 1.2), vx: Math.cos(a) * v + it.px * 0.5, vz: Math.sin(a) * v + it.pz * 0.5, vy: up * (0.2 + rnd()), gy: it.y, crawl: crawl || 0, drift: cols === 'straw' ? 1 : 0 });
      bPos[i * 3] = it.x + (rnd() - 0.5); bPos[i * 3 + 1] = it.y + (dy || 1) * rnd(); bPos[i * 3 + 2] = it.z + (rnd() - 0.5);
      col3.set(Array.isArray(cols) ? cols[k % cols.length] : 0xe8c870); bCol[i * 3] = col3.r; bCol[i * 3 + 1] = col3.g; bCol[i * 3 + 2] = col3.b;
    }
    bG.attributes.color.needsUpdate = true;
  };
  const puff = (it, colr, s0, s1, life, dy) => { const p = puffs[pN]; pN = (pN + 1) % puffs.length; p.sp.material.color.set(colr); p.sp.position.set(it.x, it.y + (dy || 1.2), it.z); Object.assign(p, { life, max: life, s0, s1 }); p.sp.visible = true; };
  const burst = (it, car, nitro) => {
    const sp = Math.hypot(car.vx, car.vz) || 1; it.px = car.vx / sp * Math.min(12, sp * 0.3); it.pz = car.vz / sp * Math.min(12, sp * 0.3); // debris thrown forward
    const k = nitro ? 1 : 0.7;
    if (it.kind === 0) { // termite mound: red dust, clods, the spire top, a scatter of termites
      for (let j = 0; j < 14 * k; j++) chunk(it, j % 3 ? 0xb5653a : 0x8a4424, 0.8 + rnd() * 0.8, 0.6 + rnd() * 0.6, 0.8 + rnd() * 0.8, 7, 6, 1.4);
      chunk(it, 0xc0703c, 0.9, 2.6, 0.9, 5, 8, 3);
      bitsOut(it, 110, [0x1a0c06, 0x2a160a, 0x3a2010], 5, 1.5, 1.2, 1); puff(it, 0xc8784a, 3, 11, 1.8, 1.5); puff(it, 0xa8603a, 2, 8, 1.4, 2.5);
    } else if (it.kind === 1) { // hay: flying straw, bale chunks, gourd shards
      for (let j = 0; j < 10 * k; j++) chunk(it, 0xdcb462, 1.2, 0.45, 1.0, 8, 7, 1.3);
      for (let j = 0; j < 8; j++) chunk(it, j % 2 ? 0xc07a30 : 0xe8c890, 0.45, 0.15, 0.4, 7, 6, 0.6);
      bitsOut(it, 170, 'straw', 9, 6, 2); puff(it, 0xf0dca0, 2.5, 9, 1.6, 1.6);
    } else if (it.kind === 2) { // crates: planks, splinters, tins, the jerrycan
      for (let j = 0; j < 12 * k; j++) chunk(it, j % 3 ? 0x9a6a34 : 0x5a3a1a, 0.25, 0.18, 1.8, 9, 7, 1.3);
      for (let j = 0; j < 6; j++) chunk(it, 0xc8ccd0, 0.3, 0.45, 0.3, 8, 6, 1);
      chunk(it, 0xc0302a, 0.6, 0.9, 0.35, 6, 8, 0.8); chunk(it, 0x5e6a3a, 2.0, 0.08, 1.2, 5, 9, 2.2);
      bitsOut(it, 90, [0x9a6a34, 0x5a3a1a, 0xe8d8a8], 7, 4, 1.4); puff(it, 0xd8c098, 2, 7, 1.2, 1.2);
    } else { // water jars: terracotta shards and a burst of water
      for (let j = 0; j < 18 * k; j++) chunk(it, j % 4 ? 0xb8643a : 0xf0e6d0, 0.55, 0.12, 0.45, 8, 6, 1.4);
      bitsOut(it, 160, [0xbfe6ff, 0x7ab8e8, 0xffffff], 7, 7, 1.5); puff(it, 0xd8f0ff, 2, 9, 1.0, 1.4);
    }
  };
  let toastT = 0, stepAge = 9;
  const drain = (fx) => {
    while (pending.length) {
      const e = pending.shift(), K = SCSAV_CR[e.it.kind];
      burst(e.it, e.car, e.nitro);
      if (!fx) continue;
      const P = fx.player, near = e.car.isPlayer || (P && Math.hypot(P.x - e.it.x, P.z - e.it.z) < 60);
      if (near) fx.cue('savSmash' + e.it.kind);
      if (e.car.isPlayer) {
        if (e.nitro) fx.score(e.car, 50, K.label, K.color);
        else if (toastT <= 0) { toastT = 4; fx.toast(e.car, 'CRASHED THROUGH THE ' + K.name + ' - hit it on nitro for +50', '#ffd27a'); }
      }
    }
  };
  const update = (dt, time, f) => {
    if (f) focus = f;
    stepAge += dt; if (stepAge > 0.5 && pending.length) drain(null); // (no race step running: show the debris only)
    for (const it of items) {
      const im = ims[it.kind];
      if (!it.active) { it.timer -= dt; if (it.timer <= 0) place(it, false); if (!it.active) { im.setMatrixAt(it.idx, Z4); continue; } }
      it.pop = Math.min(1, it.pop + dt * 1.5);
      const s = it.pop * SCSAV_CR[it.kind].sc * (1 + (it.kind === 3 ? 0 : 0.015 * Math.sin(time * 2 + it.ph)));
      scSav_E.set(0, it.yaw, 0, 'YXZ'); scSav_Q.setFromEuler(scSav_E);
      im.setMatrixAt(it.idx, M4.compose(scSav_V.set(it.x, it.y, it.z), scSav_Q, scSav_S.set(s, s, s)));
    }
    for (const im of ims) im.instanceMatrix.needsUpdate = true;
    let any = false;
    for (let i = 0; i < CH; i++) {
      const c = ch[i]; if (c.life <= 0) continue; any = true; c.life -= dt;
      if (c.y > c.gy + 0.1 || c.vy > 0) { c.vy -= 22 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.ry += c.wz * dt; }
      else { c.y = c.gy + 0.08; if (c.vy < -3) { c.vy = -c.vy * 0.3; c.vx *= 0.6; c.vz *= 0.6; } else { c.vy = 0; c.vx *= 0.88; c.vz *= 0.88; c.x += c.vx * dt; c.z += c.vz * dt; c.wx *= 0.8; c.wz *= 0.8; } }
      const k = Math.min(1, c.life / 0.5); scSav_E.set(c.rx, c.ry, 0, 'YXZ'); scSav_Q.setFromEuler(scSav_E);
      chIM.setMatrixAt(i, c.life > 0 ? M4.compose(scSav_V.set(c.x, c.y, c.z), scSav_Q, scSav_S.set(c.sx * k, c.sy * k, c.sz * k)) : Z4);
    }
    if (any) chIM.instanceMatrix.needsUpdate = true;
    let anyB = false;
    for (let i = 0; i < BN; i++) {
      const b = bits[i]; if (b.life <= 0) continue; anyB = true; b.life -= dt;
      if (b.drift) { b.vy -= 4 * dt; b.vx *= 0.98; b.vz *= 0.98; bPos[i * 3] += Math.sin(time * 3 + i) * dt * 0.8; } else b.vy -= 20 * dt;
      bPos[i * 3] += b.vx * dt; bPos[i * 3 + 1] += b.vy * dt; bPos[i * 3 + 2] += b.vz * dt;
      if (bPos[i * 3 + 1] < b.gy + 0.06) { bPos[i * 3 + 1] = b.gy + 0.06; b.vy = 0; if (b.crawl) { const a = time * 2 + i; b.vx = Math.cos(a) * 1.2; b.vz = Math.sin(a * 1.3) * 1.2; } else { b.vx *= 0.5; b.vz *= 0.5; } }
      if (b.life <= 0) bPos[i * 3 + 1] = -9999;
    }
    if (anyB) bG.attributes.position.needsUpdate = true;
    for (const p of puffs) { if (p.life <= 0) continue; p.life -= dt; const u = 1 - p.life / p.max, s = p.s0 + (p.s1 - p.s0) * Math.sqrt(u); p.sp.scale.set(s, s, 1); p.sp.position.y += dt * 0.8; p.sp.material.opacity = 0.75 * (1 - u); if (p.life <= 0) p.sp.visible = false; }
  };
  const step = (dt, cars, fx) => { stepAge = 0; toastT -= dt; drain(fx); };
  const reset = () => {
    pending.length = 0; toastT = 0;
    for (const it of items) { it.active = false; it.col.x = 1e7; it.col.top = -999; }
    for (const it of items) place(it, true);
    for (let i = 0; i < CH; i++) { ch[i].life = 0; chIM.setMatrixAt(i, Z4); } chIM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < BN; i++) { bits[i].life = 0; bPos[i * 3 + 1] = -9999; } bG.attributes.position.needsUpdate = true;
    for (const p of puffs) { p.life = 0; p.sp.visible = false; }
  };
  reset();
  return { colliders, update, step, reset, items, valid };
}
