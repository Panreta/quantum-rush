// scene_alien.js (v6.6): grotesque crushable creatures + background horrors for the built-in "Alien Pass" map.
// Road creatures (bloated many-eyed crawlers, skinless ribbed slugs, pustule brood sacs, eyeball spiders): with nitro you
// burst them (chunks, eyeballs, slime decals, wet crunch + shriek, +50), without nitro they block you like a rock, recoil
// and screech. Background: a colossal rotting carcass whose ribs arch over the road, a hive wall of glowing eggs, and
// writhing eye-stalks on the horizon. Everything here is private (scAln_ prefix); public effect: worldExtendScene('alien').

const scAln_U = { value: 0 };                                    // shared shader clock
const scAln_E = new THREE.Euler(), scAln_Q = new THREE.Quaternion(), scAln_P = new THREE.Vector3(), scAln_S = new THREE.Vector3();
const scAln_M4 = new THREE.Matrix4(), scAln_V = new THREE.Vector3();
const scAln_RIBS = [0.866, 0.912];                               // carcass ribcage over the road (t range)
const scAln_HIVE = [0.012, 0.085];                               // hive wall beside the start straight (t range)
const scAln_dbg = { blind: 0 };
const scAln_KIND = ['BLOATER', 'FLESH SLUG', 'BROOD SAC', 'EYE SPIDER'];

function scAln_rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function scAln_h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function scAln_noise(x, y, z) { // cheap smooth-ish value noise
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = x - ix, fy = y - iy, fz = z - iz;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const L = (a, b, k) => a + (b - a) * k, h = scAln_h3;
  return L(L(L(h(ix, iy, iz), h(ix + 1, iy, iz), u), L(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), u), v),
    L(L(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), u), L(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), u), v), w);
}
function scAln_mat(x, y, z, rx, ry, rz, sx, sy, sz) {
  scAln_E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); scAln_Q.setFromEuler(scAln_E);
  return new THREE.Matrix4().compose(scAln_P.set(x, y, z), scAln_Q, scAln_S.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz));
}

// merge parts into one non-indexed geometry with: colour (c), glow (gl), and a motion attribute (w) evaluated per vertex on
// the transformed position: w(x, y, z, nx, ny, nz) -> [dx, dy, dz, phase] (displacement amplitude), f = motion frequency.
// Optional per-part 'bump' = radial noise amplitude (applied along the normal before colouring).
function scAln_merge(parts) {
  let cnt = 0;
  const gs = parts.map((p) => { const g = p.g.index ? p.g.toNonIndexed() : p.g; if (!g.attributes.normal) g.computeVertexNormals(); cnt += g.attributes.position.count; return g; });
  const P = new Float32Array(cnt * 3), N = new Float32Array(cnt * 3), C = new Float32Array(cnt * 3), W = new Float32Array(cnt * 4), FG = new Float32Array(cnt * 2);
  const v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3(), col = new THREE.Color(), I4 = new THREE.Matrix4();
  let o = 0;
  parts.forEach((p, k) => {
    const g = gs[k], m = p.m || I4, pa = g.attributes.position, na = g.attributes.normal; nm.getNormalMatrix(m);
    if (typeof p.c !== 'function') col.set(p.c == null ? 0xffffff : p.c);
    for (let i = 0; i < pa.count; i++, o++) {
      v.fromBufferAttribute(pa, i); n.fromBufferAttribute(na, i);
      if (p.bump) { const b = (scAln_noise(v.x * p.bf + 7, v.y * p.bf, v.z * p.bf) - 0.5) * 2 * p.bump; v.addScaledVector(n, b); }
      v.applyMatrix4(m); n.applyMatrix3(nm).normalize();
      P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z; N[o * 3] = n.x; N[o * 3 + 1] = n.y; N[o * 3 + 2] = n.z;
      if (typeof p.c === 'function') col.set(p.c(v.x, v.y, v.z));
      C[o * 3] = col.r; C[o * 3 + 1] = col.g; C[o * 3 + 2] = col.b;
      const w = p.w ? p.w(v.x, v.y, v.z, n.x, n.y, n.z) : null;
      if (w) { W[o * 4] = w[0]; W[o * 4 + 1] = w[1]; W[o * 4 + 2] = w[2]; W[o * 4 + 3] = w[3]; }
      FG[o * 2] = p.f || 0; FG[o * 2 + 1] = typeof p.gl === 'function' ? p.gl(v.x, v.y, v.z) : (p.gl || 0);
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3)); out.setAttribute('aW', new THREE.BufferAttribute(W, 4)); out.setAttribute('aFG', new THREE.BufferAttribute(FG, 2));
  out.computeBoundingSphere();
  return out;
}
// tapered tube along a polyline/curve: pts [[x,y,z]..], r(u) radius, rad = radial segments, n = length segments
function scAln_tube(pts, r, n, rad, flat) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const fr = curve.computeFrenetFrames(n, false), P = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, c = curve.getPointAt(u), N = fr.normals[i], B = fr.binormals[i], rr = r(u);
    for (let j = 0; j <= rad; j++) {
      const a = j / rad * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a) * (flat || 1);
      P.push(c.x + (N.x * ca + B.x * sa) * rr, c.y + (N.y * ca + B.y * sa) * rr, c.z + (N.z * ca + B.z * sa) * rr);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// the shared flesh shader hook: per-vertex motion (aW/aFG) + vertex-colour glow; per-instance aI = (agitation, extra)
// mode 'creature': aI.x agitation speeds + enlarges the motion and glow; 'chunk': aI.y = glow; 'decal': aI.x = fade, aI.y = glow
function scAln_hook(mat, key, mode) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = scAln_U;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;\nattribute vec4 aW;\nattribute vec2 aFG;\nattribute vec2 aI;\nvarying float vGlow;\nvarying float vFade;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float iph = 0.0;
        #ifdef USE_INSTANCING
          iph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
        #endif
        float ag = ${mode === 'creature' ? 'aI.x' : '0.0'};
        transformed += aW.xyz * (1.0 + ag * 1.6) * sin(uT * aFG.x * (1.0 + ag * 1.4) + aW.w + iph);
        vGlow = aFG.y * (0.72 + 0.28 * sin(uT * 2.6 + iph * 3.0 + aW.w * 0.5)) * (1.0 + ag * 1.5) ${mode === 'chunk' ? '+ aI.y' : ''}${mode === 'decal' ? '+ aI.y' : ''};
        vFade = ${mode === 'decal' ? 'aI.x' : '1.0'};`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;\nvarying float vFade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vFade;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;');
  };
  mat.customProgramCacheKey = () => 'scAln_' + key;
  return mat;
}
function scAln_inst(g, n) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', a); return a; }

// ---------- creature geometry (z forward, y up, origin on the road) ----------
const scAln_VEIN = 0x9dff3a;
function scAln_veinC(base, vein, k) { // colour fn: glowing vein network on flesh
  return (x, y, z) => { const n = scAln_noise(x * k, y * k, z * k), m = Math.abs(n - 0.5); return m < 0.045 ? vein : base(x, y, z, n); };
}
function scAln_veinG(k, g) { return (x, y, z) => (Math.abs(scAln_noise(x * k, y * k, z * k) - 0.5) < 0.045 ? g : 0); }
function scAln_eye(L, x, y, z, r, yaw, pitch, iris, f, ph) { // eyeball looking along (yaw, pitch)
  const tw = (a) => (vx, vy, vz) => [Math.sin(a) * 0.04 * r * 5, Math.cos(a * 1.7) * 0.03 * r * 5, 0, ph];
  const dx = Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch), dz = Math.cos(yaw) * Math.cos(pitch);
  L.push({ g: new THREE.SphereGeometry(r, 10, 8), m: scAln_mat(x, y, z), c: (vx, vy, vz) => (scAln_noise(vx * 9, vy * 9, vz * 9) > 0.72 ? 0xb01828 : 0xf2ead8), gl: 0.12, f, w: tw(ph) });
  L.push({ g: new THREE.SphereGeometry(r * 0.55, 10, 6), m: scAln_mat(x + dx * r * 0.62, y + dy * r * 0.62, z + dz * r * 0.62, -pitch, yaw, 0, 1, 1, 0.5), c: iris, gl: 1.3, f, w: tw(ph) });
  L.push({ g: new THREE.SphereGeometry(r * 0.26, 8, 5), m: scAln_mat(x + dx * r * 0.86, y + dy * r * 0.86, z + dz * r * 0.86, -pitch, yaw, 0, 0.55, 1, 0.45), c: 0x050003, f, w: tw(ph) });
}
function scAln_leg(L, hip, knee, foot, r0, ph, amp, f, col) { // spindly jointed leg; the foot end swings (skitter)
  const sw = (x, y, z) => { const d = Math.hypot(x - hip[0], y - hip[1], z - hip[2]), u = Math.min(1, d / 3.2); return [0, amp * 0.5 * u, amp * u, ph]; };
  L.push({ g: scAln_tube([hip, [(hip[0] + knee[0]) / 2, knee[1] + 0.15, (hip[2] + knee[2]) / 2], knee], (u) => r0 * (1 - 0.3 * u), 5, 5), c: col, f, w: sw });
  L.push({ g: scAln_tube([knee, [(knee[0] * 0.4 + foot[0] * 0.6), (knee[1] + foot[1]) * 0.55, (knee[2] * 0.4 + foot[2] * 0.6)], foot], (u) => r0 * 0.7 * (1 - 0.8 * u) + 0.012, 6, 5), c: col, f, w: sw });
  L.push({ g: new THREE.SphereGeometry(r0 * 1.35, 6, 4), m: scAln_mat(knee[0], knee[1], knee[2]), c: 0xd8b0a8, gl: 0.05, f, w: sw });
}
function scAln_slimePool(L, r, col) { // glowing wet puddle under a creature (moves with it)
  L.push({ g: new THREE.CircleGeometry(r, 18).rotateX(-Math.PI / 2), m: scAln_mat(0, 0.07, 0), c: col, gl: 0.55, bump: 0, f: 1.5, w: (x, y, z) => [x * 0.04, 0, z * 0.04, 0] });
}
function scAln_bloaterGeo() {
  const L = [], flesh = (x, y, z, n) => (n > 0.6 ? 0x7a2f58 : (y < 1.3 ? 0xd8a0a0 : 0xc77d8c));
  // bloated sac body (pulses), a sagging belly with slime drips
  L.push({ g: new THREE.SphereGeometry(1, 26, 18), m: scAln_mat(0, 2.0, -0.1, 0, 0, 0, 1.55, 1.25, 1.75), c: scAln_veinC(flesh, scAln_VEIN, 2.2), gl: scAln_veinG(2.2, 1.6), bump: 0.12, bf: 2.5, f: 2.1, w: (x, y, z, nx, ny, nz) => [nx * 0.12, ny * 0.1, nz * 0.12, 0] });
  L.push({ g: new THREE.SphereGeometry(1, 16, 10), m: scAln_mat(0, 1.15, -0.6, 0, 0, 0, 1.05, 0.7, 1.0), c: scAln_veinC(() => 0xc89090, 0xc6ff4a, 3), gl: scAln_veinG(3, 1.2), bump: 0.08, bf: 3, f: 2.1, w: (x, y, z, nx, ny, nz) => [nx * 0.16, ny * 0.16 - 0.05, nz * 0.1, 0.6] });
  for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28, x = Math.cos(a) * 0.7, z = -0.6 + Math.sin(a) * 0.6; L.push({ g: new THREE.ConeGeometry(0.09, 0.6 + (k % 3) * 0.25, 5).rotateX(Math.PI), m: scAln_mat(x, 0.55 - (k % 3) * 0.1, z), c: 0xaaff55, gl: 1.0, f: 3 + k * 0.3, w: (vx, vy) => [0, -0.12 * Math.max(0, 0.7 - vy), 0, k] }); }
  // cluster of mismatched eyes on the front-top
  const er = scAln_rng(3);
  for (let k = 0; k < 9; k++) {
    const a = (er() - 0.5) * 2.2, e = 0.15 + er() * 0.8, r = 0.16 + er() * 0.3;
    const x = Math.sin(a) * 1.35 * Math.cos(e), y = 2.0 + Math.sin(e) * 1.15, z = -0.1 + Math.cos(a) * 1.55 * Math.cos(e);
    scAln_eye(L, x, y, z, r, a * 0.8, e * 0.5, k % 3 ? 0xff3a1a : 0xffd21a, 5 + er() * 5, er() * 6);
  }
  // vertical toothed slit mouth under the eyes
  L.push({ g: new THREE.SphereGeometry(1, 10, 8), m: scAln_mat(0, 1.45, 1.42, 0, 0, 0, 0.18, 0.5, 0.2), c: 0x200008, gl: 0.6, f: 4, w: () => [0.05, 0, 0, 0] });
  for (let k = 0; k < 8; k++) { const y = 1.1 + k * 0.1, sd = k % 2 ? 1 : -1; L.push({ g: new THREE.ConeGeometry(0.035, 0.18, 4), m: scAln_mat(sd * 0.12, y, 1.55, 0, 0, sd * Math.PI / 2), c: 0xf0e8c0, f: 4, w: () => [sd * 0.04, 0, 0, 0] }); }
  // six spindly insect legs
  for (let k = 0; k < 3; k++) for (const sd of [-1, 1]) {
    const z = 0.8 - k * 0.85, ph = k * 2.1 + (sd > 0 ? Math.PI : 0);
    scAln_leg(L, [sd * 1.2, 1.9, z], [sd * 2.4, 3.3, z * 1.2], [sd * 2.75, 0.02, z * 1.45], 0.14, ph, 0.35, 9, 0x3a1a2a);
  }
  scAln_slimePool(L, 1.9, 0x7aff3a);
  return scAln_merge(L);
}
function scAln_slugGeo() {
  const L = [], meat = (x, y, z) => { const s = Math.sin(z * 9 + Math.sin(x * 6) * 1.5); return s > 0.55 ? 0xd04858 : (y < 0.5 ? 0x7a1420 : 0x9a1c28); };
  const und = (x, y, z) => [0.28 * Math.min(1, Math.abs(z + 2.8) / 2.5), 0.06, 0, z * 1.3];
  // skinless muscle body (flattened tube), undulating
  L.push({ g: scAln_tube([[0, 0.5, -3.0], [0, 0.85, -1.6], [0, 1.0, 0], [0, 0.95, 1.6], [0, 0.85, 2.5]], (u) => 0.25 + 0.9 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (u > 0.85 ? 0.85 : 1), 22, 14, 0.8), c: meat, gl: (x, y, z) => (Math.sin(z * 9 + Math.sin(x * 6) * 1.5) > 0.9 ? 0.35 : 0), f: 3, w: und });
  // exposed ribs over the back
  for (let k = 0; k < 7; k++) {
    const z = -1.9 + k * 0.6, r = 0.95 - Math.abs(k - 3) * 0.06;
    L.push({ g: new THREE.TorusGeometry(r, 0.07, 5, 12, Math.PI), m: scAln_mat(0, 0.75, z, 0, 0, 0, 1.08, 1, 1), c: (x, y) => (y > 1.5 ? 0xf0e6cc : 0xc8b898), gl: 0.04, f: 3, w: und });
  }
  // pulsing organs visible between the ribs (heartbeat)
  [[0, 1.55, -0.9, 0.42, 0xffc030], [0.25, 1.5, 0.3, 0.34, 0x60ff90], [-0.2, 1.45, 1.1, 0.3, 0xff5030]].forEach(([x, y, z, r, c], k) => {
    L.push({ g: new THREE.SphereGeometry(r, 12, 8), m: scAln_mat(x, y, z, 0, 0, 0, 1, 0.8, 1.25), c: scAln_veinC(() => c, 0x400010, 6), gl: 1.4, f: 6.5, w: (vx, vy, vz, nx, ny, nz) => [nx * 0.09 + und(vx, vy, vz)[0] * 0.3, ny * 0.09, nz * 0.09, k * 1.4] });
  });
  // toothed maw: lip ring, throat glow, two rings of inward teeth
  L.push({ g: new THREE.TorusGeometry(0.62, 0.17, 6, 14), m: scAln_mat(0, 0.85, 2.6, 0, 0, 0, 1, 0.82, 1), c: 0x5a0a14, f: 4, w: (x, y, z, nx, ny) => [nx * 0.08, ny * 0.08, 0, 0] });
  L.push({ g: new THREE.CircleGeometry(0.55, 14), m: scAln_mat(0, 0.85, 2.45, 0, 0, 0, 1, 0.82, 1), c: 0xff4a20, gl: 1.6, f: 4, w: () => [0, 0, -0.08, 0] });
  for (let ring = 0; ring < 2; ring++) for (let k = 0; k < 12; k++) {
    const a = k / 12 * Math.PI * 2 + ring * 0.26, rr = 0.55 - ring * 0.18, x = Math.cos(a) * rr, y = 0.85 + Math.sin(a) * rr * 0.82;
    const t = new THREE.ConeGeometry(0.05, 0.32 - ring * 0.08, 4); t.rotateX(Math.PI / 2);
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(x, y, 2.62 - ring * 0.12), new THREE.Vector3(0, 0.85, 2.3), new THREE.Vector3(0, 1, 0)).setPosition(x, y, 2.62 - ring * 0.12);
    L.push({ g: t, m, c: 0xf2ecd0, gl: 0.08, f: 4, w: () => [Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0, 0] });
  }
  // feelers dripping from the maw
  for (const sd of [-1, 1]) L.push({ g: scAln_tube([[sd * 0.5, 1.2, 2.5], [sd * 0.9, 1.6, 3.1], [sd * 1.2, 1.2, 3.6]], (u) => 0.08 * (1 - u) + 0.015, 8, 5), c: 0x9a1c28, gl: (x, y, z) => (z > 3.4 ? 1.2 : 0), f: 5, w: (x, y, z) => [sd * 0.2 * Math.max(0, z - 2.5), 0.15 * Math.max(0, z - 2.5), 0, sd] });
  scAln_slimePool(L, 2.1, 0x9a1830);
  return scAln_merge(L);
}
function scAln_broodGeo() {
  const L = [], sacC = (x, y, z, n) => (n > 0.62 ? 0x8a7a3a : 0xc8c078);
  L.push({ g: new THREE.SphereGeometry(1, 24, 16), m: scAln_mat(0, 1.45, 0, 0, 0, 0, 1.45, 1.35, 1.35), c: scAln_veinC(sacC, 0xd02040, 2.6), gl: scAln_veinG(2.6, 0.9), bump: 0.2, bf: 2, f: 1.4, w: (x, y, z, nx, ny, nz) => [nx * 0.13, ny * 0.13, nz * 0.13, 0] });
  L.push({ g: new THREE.SphereGeometry(1, 14, 10), m: scAln_mat(0.6, 0.75, 0.5, 0, 0, 0, 0.9, 0.7, 0.85), c: scAln_veinC(sacC, 0xd02040, 3), gl: scAln_veinG(3, 0.9), bump: 0.12, bf: 3, f: 1.7, w: (x, y, z, nx, ny, nz) => [nx * 0.1, ny * 0.1, nz * 0.1, 2] });
  // pustules: ripe glowing ones and burst craters
  const pr = scAln_rng(17);
  for (let k = 0; k < 26; k++) {
    const a = pr() * 6.28, e = -0.2 + pr() * 1.5, x = Math.cos(a) * Math.cos(e) * 1.45, y = 1.45 + Math.sin(e) * 1.3, z = Math.sin(a) * Math.cos(e) * 1.35, r = 0.1 + pr() * 0.24, burst = pr() < 0.25;
    L.push({ g: new THREE.SphereGeometry(r, 8, 6), m: scAln_mat(x, y, z), c: burst ? 0x300c0c : (pr() < 0.5 ? 0xe8e050 : 0xd0ff60), gl: burst ? 0.3 : 1.1, f: 2 + pr() * 4, w: (vx, vy, vz, nx, ny, nz) => [nx * 0.05, ny * 0.05, nz * 0.05, k] });
  }
  // sprouting tentacles with glowing tips (travelling wave)
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * 6.28 + 0.4, x0 = Math.cos(a) * 0.9, z0 = Math.sin(a) * 0.9, len = 1.8 + (k % 3) * 0.6;
    const pts = [[x0, 2.3, z0], [x0 * 1.7, 2.9 + len * 0.2, z0 * 1.7], [x0 * 2.3, 3.0 + len * 0.45, z0 * 2.3], [x0 * 2.6, 2.6 + len * 0.6, z0 * 2.6]];
    L.push({ g: scAln_tube(pts, (u) => 0.17 * (1 - u) + 0.025, 12, 6), c: (x, y, z) => (Math.hypot(x, z) > 2.1 ? 0xff50c0 : 0x6a1a3a), gl: (x, y, z) => (Math.hypot(x, z) > 2.1 ? 1.4 : 0.05), f: 3.2, w: (x, y, z) => { const u = Math.max(0, (y - 2.2) / 2.5); return [-z0 * 0.4 * u * u, 0.1 * u, x0 * 0.4 * u * u, y * 1.8 + k]; } });
  }
  // fleshy roots spreading over the road
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.28; L.push({ g: new THREE.SphereGeometry(1, 8, 5), m: scAln_mat(Math.cos(a) * 1.5, 0.12, Math.sin(a) * 1.5, 0, -a, 0, 0.9, 0.18, 0.28), c: 0x5a1a2a, gl: 0.1, f: 1.4, w: () => [0, 0.03, 0, k] }); }
  scAln_slimePool(L, 2.0, 0xc8ff30);
  return scAln_merge(L);
}
function scAln_spiderGeo() {
  const L = [];
  // one huge veined eyeball with a glowing slit pupil, staring forward
  L.push({ g: new THREE.SphereGeometry(1.05, 24, 16), m: scAln_mat(0, 1.75, 0), c: scAln_veinC(() => 0xf0e8da, 0xc01020, 3.4), gl: scAln_veinG(3.4, 0.6), f: 1.8, w: (x, y, z, nx, ny, nz) => [nx * 0.03, ny * 0.03, nz * 0.03, 0] });
  L.push({ g: new THREE.SphereGeometry(0.6, 18, 10), m: scAln_mat(0, 1.75, 0.78, 0, 0, 0, 1, 1, 0.42), c: (x, y) => (Math.abs(y - 1.75) < 0.08 ? 0x081008 : 0x30ff90), gl: (x, y) => (Math.abs(y - 1.75) < 0.08 ? 0 : 1.5), f: 1.8 });
  L.push({ g: new THREE.SphereGeometry(0.3, 10, 6), m: scAln_mat(0, 1.75, 0.93, 0, 0, 0, 0.32, 1.25, 0.4), c: 0x020202, f: 1.8 });
  // optic nerve trailing behind, dripping
  L.push({ g: scAln_tube([[0, 1.7, -0.9], [0, 1.5, -1.6], [0.1, 1.0, -2.1], [0.2, 0.3, -2.3]], (u) => 0.28 * (1 - u * 0.7), 12, 7), c: scAln_veinC(() => 0xc06070, 0xff3040, 4), gl: scAln_veinG(4, 0.8), f: 4, w: (x, y, z) => [0.15 * Math.max(0, -z - 0.9), 0, 0, z * 2] });
  for (let k = 0; k < 4; k++) L.push({ g: new THREE.ConeGeometry(0.06, 0.45, 5).rotateX(Math.PI), m: scAln_mat((k - 1.5) * 0.3, 0.85, -0.3 + (k % 2) * 0.4), c: 0x9aff60, gl: 1, f: 3, w: () => [0, -0.1, 0, k] });
  // eight spindly legs radiating from under the eye
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 6.28 + 0.39, ca = Math.sin(a), sa = Math.cos(a);
    scAln_leg(L, [ca * 0.6, 1.2, sa * 0.6], [ca * 1.7, 2.55, sa * 1.7], [ca * 2.5, 0.02, sa * 2.5], 0.075, k * 1.7, 0.4, 14, 0x301018);
  }
  scAln_slimePool(L, 1.5, 0x30ff90);
  return scAln_merge(L);
}

// ---------- background horror geometry ----------
function scAln_stalkGeo() { // tall segmented eye-stalk (sways more towards the top), eye at the tip
  const L = [], H = 100;
  const pts = []; for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push([Math.sin(u * 3) * 6 * u, u * H, Math.cos(u * 2.3) * 4 * u - 2 * u]); }
  const sway = (x, y) => { const u = Math.max(0, y / H); return [u * u * 9, 0, u * u * 6, u * 2.2]; };
  L.push({ g: scAln_tube(pts, (u) => 8.5 * (1 - u * 0.75) * (1 + 0.14 * Math.sin(u * 60)), 36, 9), c: (x, y) => (Math.sin(y * 0.55) > 0.7 ? 0x3a1a50 : 0x22123a), gl: (x, y) => (Math.sin(y * 0.55) > 0.93 ? 0.6 : 0), f: 0.45, w: sway });
  const top = pts[6];
  L.push({ g: new THREE.SphereGeometry(7.5, 16, 12), m: scAln_mat(top[0], top[1] + 3, top[2]), c: scAln_veinC(() => 0xd8d0c0, 0xa01020, 0.7), gl: 0.25, f: 0.45, w: sway });
  L.push({ g: new THREE.SphereGeometry(4.6, 14, 8), m: scAln_mat(top[0], top[1] + 3, top[2] + 5.4, 0, 0, 0, 1, 1, 0.45), c: 0xff2a1a, gl: 2.6, f: 0.45, w: sway });
  L.push({ g: new THREE.SphereGeometry(2.1, 10, 6), m: scAln_mat(top[0], top[1] + 3, top[2] + 7.3, 0, 0, 0, 0.5, 1.3, 0.4), c: 0x050000, f: 0.45, w: sway });
  return scAln_merge(L);
}
function scAln_eggGeo() { // translucent shell around a curled embryo (single mesh, the embryo glows through)
  const L = [];
  L.push({ g: new THREE.SphereGeometry(1, 9, 7), m: scAln_mat(0, 0, 0, 0, 0, 0, 0.9, 1.25, 0.9), c: (x, y, z) => (scAln_noise(x * 3, y * 3, z * 3) > 0.62 ? 0xff8a30 : 0xc8a040), gl: 0.55, f: 1.3, w: (x, y, z, nx, ny, nz) => [nx * 0.06, ny * 0.06, nz * 0.06, 0] });
  return scAln_merge(L);
}
function scAln_embryoGeo() {
  const L = [];
  L.push({ g: scAln_tube([[0, -0.7, 0.2], [0.35, -0.2, 0.3], [0.3, 0.4, 0], [-0.1, 0.6, -0.2], [-0.35, 0.2, -0.1]], (u) => 0.12 + 0.28 * Math.sin(Math.PI * u), 7, 5), c: 0x2a0818, gl: 0, f: 2.5, w: (x, y, z) => [0.06, 0, 0.05, y * 2] });
  L.push({ g: new THREE.SphereGeometry(0.09, 6, 4), m: scAln_mat(-0.3, 0.32, 0.15), c: 0xff2010, gl: 2, f: 2.5 });
  return scAln_merge(L);
}

// ---------- canvas texture: slime splat ----------
function scAln_splatTex(api) {
  const c = api.canvas(128, 128), g = c.getContext('2d'), r = scAln_rng(91);
  g.clearRect(0, 0, 128, 128); g.fillStyle = '#fff';
  g.beginPath(); for (let k = 0; k <= 24; k++) { const a = k / 24 * 6.283, rr = 26 + r() * 16; g.lineTo(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr); } g.fill();
  for (let k = 0; k < 14; k++) { const a = r() * 6.283, d = 40 + r() * 20, rr = 2 + r() * 6; g.beginPath(); g.ellipse(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, rr * 1.6, rr, a, 0, 6.3); g.fill(); g.lineWidth = rr * 0.8; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(64 + Math.cos(a) * 30, 64 + Math.sin(a) * 30); g.lineTo(64 + Math.cos(a) * d, 64 + Math.sin(a) * d); g.stroke(); }
  const t = new THREE.CanvasTexture(c); return t;
}

// ================= build =================
function scAln_build(root, api) {
  const { trackSample, trackQuery, groundHeight, TRACK } = api;
  const HW = TRACK.halfWidth, LEN = TRACK.length, colliders = [], updates = [];
  const rnd = scAln_rng(20261224);
  const F = (t, lat) => { const s = trackSample(t); return { x: s.x - s.dz * lat, z: s.z + s.dx * lat, y: s.y, a: Math.atan2(s.dx, s.dz), s }; };
  let focus = null;

  // ===== where creatures may live: not after a jump, not behind a blind crest, not on a zone / obstacle / the grid =====
  const crestsT = ((api.layout && api.layout.crests) || []).map((c) => c[0]);
  const obstQ = api.obstacles.map((o) => { const q = trackQuery(o.x, o.z); return { t: q.t, lat: q.lateral }; });
  const obstNear = (t) => { for (const o of obstQ) if (Math.abs(((o.t - t + 1.5) % 1) - 0.5) * LEN < 22) return o; return null; };
  const NS = Math.round(LEN / 2), valid = new Uint8Array(NS);
  const blindAt = (t) => { // can a driver (eye ~2 m up) see the upper half of a creature at t from 35, 55 and 80 m back?
    const ty = trackSample(t).y + 2.2;
    for (const d of [35, 55, 80]) {
      const t0 = t - d / LEN, ey = trackSample(t0).y + 2.6;
      for (let k = 1; k < d / 3; k++) { const u = k * 3 / d, ry = trackSample(t0 + u * d / LEN).y; if (ry > ey + (ty - ey) * u) return true; }
    }
    return false;
  };
  for (let i = 0; i < NS; i++) {
    const t = i / NS;
    let ok = t > 0.05 && t < 0.965;
    for (const c of crestsT) if (t > c - 0.012 && t < c + 0.037) ok = false;                 // jump take-off + landing
    for (const z of api.zones) { // never on or just before ice / fire; on a nitro pad no (right after one yes); water is
      // fine (cars are slow there, swamp horrors), a half-width pool keeps its creature inside the wet half (see place)
      if (z.type === 'water') continue;
      if (z.type === 'nitro' ? (t > z.t0 - 0.003 && t < z.t1 + 0.002) : (t > z.t0 - 0.01 && t < z.t1 + 0.004)) ok = false;
    }
    for (const o of obstQ) if (Math.abs(o.t - t) * LEN < 7) ok = false;
    if (ok && blindAt(t)) { ok = false; scAln_dbg.blind++; }
    valid[i] = ok ? 1 : 0;
  }
  const validList = []; for (let i = 0; i < NS; i++) if (valid[i]) validList.push(i / NS);

  // ===== road creatures =====
  const KN = 4, PER = [4, 4, 3, 3], RAD = [1.9, 1.5, 1.8, 1.35];
  const geos = [scAln_bloaterGeo(), scAln_slugGeo(), scAln_broodGeo(), scAln_spiderGeo()];
  const ims = [], agi = [];
  geos.forEach((g, k) => {
    const a = scAln_inst(g, PER[k]); agi.push(a);
    const mat = scAln_hook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.26, metalness: 0.08 }), 'cr' + k, 'creature');
    const im = new THREE.InstancedMesh(g, mat, PER[k]); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = true;
    root.add(im); ims.push(im);
  });
  const crit = [];
  for (let k = 0; k < KN; k++) for (let i = 0; i < PER[k]; i++) crit.push({ kind: k, idx: i, R: RAD[k], ph: rnd() * 6, active: false, respawn: 0, agit: 0, recoil: 0, rise: 1, x: 0, y: -999, z: 0, yaw: 0, t: 0, lat: 0, dir: 1, pause: 0, twitch: 0 });
  const portalTs = []; // t of every live portal gate (filled by the portal system below)
  const spacingOK = (c, t) => { for (const o of crit) if (o !== c && o.active && Math.abs(((o.t - t + 1.5) % 1) - 0.5) * LEN < 20) return false; return true; };
  const place = (c, first, cars) => {
    let t = -1;
    for (let k = 0; k < 60 && t < 0; k++) {
      const tt = validList[Math.floor(rnd() * validList.length)]; if (tt == null) break;
      if (!spacingOK(c, tt)) continue;
      const p = trackSample(tt);
      if (!first && focus && Math.hypot(p.x - focus.x, p.z - focus.z) < 120) continue;
      if (cars && cars.some((car) => Math.hypot(p.x - car.x, p.z - car.z) < 40)) continue;
      if (portalTs.some((g, gi) => { const d = ((tt - g) % 1 + 1) % 1 * LEN; return gi % 2 ? (d < 30 || d > LEN - 5) : (d < 8 || d > LEN - 35); })) continue; // not in a gate's run-up / run-out
      t = tt;
    }
    if (t < 0) { c.active = false; c.respawn = 2; return; }
    const wz = api.zones.find((z) => z.type === 'water' && t >= z.t0 - 0.012 && t <= z.t1 + 0.012 && (z.l1 - z.l0) < 2 * HW - 1);
    const ob = obstNear(t), sd = wz ? ((wz.l0 + wz.l1) < 0 ? -1 : 1) : ob ? (ob.lat < 0 ? -1 : 1) : (rnd() < 0.5 ? -1 : 1), lo = 1.6 + c.R * 0.4, hi = HW - c.R - 0.4;
    c.t = t; c.side = sd; c.lat0 = sd * lo; c.lat1 = sd * hi; c.lat = sd * (lo + (hi - lo) * rnd()); c.dir = rnd() < 0.5 ? -1 : 1;
    c.active = true; c.respawn = 0; c.agit = 0; c.recoil = 0; c.rise = first ? 1 : 0; c.pause = rnd() * 2; c.yaw = F(t, 0).a - c.dir * Math.PI / 2;
    c.blockT = 0;
  };
  const critReset = () => { for (const c of crit) c.active = false; for (const c of crit) place(c, true, null); };

  // ===== burst effects: chunk pool, eyeball pool, ichor droplets, gas puffs, slime decals =====
  const chunkG = (() => { const g = new THREE.IcosahedronGeometry(0.42, 0), p = g.attributes.position, r = scAln_rng(5); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.7 + r() * 0.6), p.getY(i) * (0.7 + r() * 0.6), p.getZ(i) * (0.7 + r() * 0.6)); return scAln_merge([{ g, c: 0xffffff }]); })();
  const CH_N = 160, chA = scAln_inst(chunkG, CH_N);
  const chIM = new THREE.InstancedMesh(chunkG, scAln_hook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.05 }), 'chunk', 'chunk'), CH_N);
  chIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); chIM.frustumCulled = false; root.add(chIM);
  const chunks = []; for (let i = 0; i < CH_N; i++) { chunks.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gy: 0, rx: 0, ry: 0, rz: 0, wx: 0, wz: 0, sx: 1, sy: 1, sz: 1, glow: 0, worm: 0 }); chIM.setColorAt(i, new THREE.Color(0xffffff)); chIM.setMatrixAt(i, scAln_M4.makeScale(0, 0, 0)); }
  let chNext = 0;
  const eyeG = (() => { const L = []; scAln_eye(L, 0, 0, 0, 0.32, 0, 0, 0xff3a1a, 0, 0); return scAln_merge(L); })();
  const EY_N = 48, eyA = scAln_inst(eyeG, EY_N);
  const eyIM = new THREE.InstancedMesh(eyeG, scAln_hook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.05 }), 'eyeb', 'chunk'), EY_N);
  eyIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); eyIM.frustumCulled = false; root.add(eyIM);
  const eyes = []; for (let i = 0; i < EY_N; i++) { eyes.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gy: 0, s: 1, spin: 0, ax: 0, az: 0 }); eyIM.setMatrixAt(i, scAln_M4.makeScale(0, 0, 0)); }
  let eyNext = 0;
  const DR_N = 420, drPos = new Float32Array(DR_N * 3), drCol = new Float32Array(DR_N * 3), drops = [];
  for (let i = 0; i < DR_N; i++) { drops.push({ life: 0, vx: 0, vy: 0, vz: 0, gy: 0 }); drPos[i * 3 + 1] = -9999; }
  const drG = new THREE.BufferGeometry(); drG.setAttribute('position', new THREE.BufferAttribute(drPos, 3)); drG.setAttribute('color', new THREE.BufferAttribute(drCol, 3));
  const dotTex = api.glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const drPts = new THREE.Points(drG, new THREE.PointsMaterial({ map: dotTex, size: 0.75, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  drPts.frustumCulled = false; root.add(drPts);
  let drNext = 0;
  const GS_N = 24, gsPos = new Float32Array(GS_N * 3), gsCol = new Float32Array(GS_N * 3), gas = [];
  for (let i = 0; i < GS_N; i++) { gas.push({ life: 0, vy: 0 }); gsPos[i * 3 + 1] = -9999; }
  const gsG = new THREE.BufferGeometry(); gsG.setAttribute('position', new THREE.BufferAttribute(gsPos, 3)); gsG.setAttribute('color', new THREE.BufferAttribute(gsCol, 3));
  const gsMat = new THREE.PointsMaterial({ map: dotTex, size: 9, vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const gsPts = new THREE.Points(gsG, gsMat); gsPts.frustumCulled = false; root.add(gsPts);
  let gsNext = 0;
  const decalG = scAln_merge([{ g: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), c: 0xffffff, gl: 0 }]);
  { const uv = new Float32Array(decalG.attributes.position.count * 2), b = [0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 1, 1]; for (let i = 0; i < uv.length; i++) uv[i] = b[i % 12]; decalG.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  const DC_N = 36, dcA = scAln_inst(decalG, DC_N);
  const dcMat = scAln_hook(api.polyOff(new THREE.MeshStandardMaterial({ map: scAln_splatTex(api), vertexColors: true, transparent: true, depthWrite: false, roughness: 0.12, metalness: 0.1 }), 4), 'decal', 'decal');
  const dcIM = new THREE.InstancedMesh(decalG, dcMat, DC_N); dcIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dcIM.frustumCulled = false; root.add(dcIM);
  const decals = []; for (let i = 0; i < DC_N; i++) { decals.push({ life: 0, max: 1 }); dcIM.setMatrixAt(i, scAln_M4.makeScale(0, 0, 0)); dcIM.setColorAt(i, new THREE.Color(0xffffff)); }
  let dcNext = 0;

  const col3 = new THREE.Color();
  const spawnChunk = (x, y, z, gy, col, sx, sy, sz, glow, spd, up, worm) => {
    const ci = chNext, c = chunks[ci]; chNext = (chNext + 1) % CH_N;
    const a = rnd() * 6.283, v = spd * (0.4 + rnd() * 0.8);
    c.life = 2.2 + rnd() * 1.6; c.x = x; c.y = y; c.z = z; c.gy = gy; c.vx = Math.cos(a) * v; c.vz = Math.sin(a) * v; c.vy = up * (0.5 + rnd());
    c.rx = rnd() * 6; c.ry = rnd() * 6; c.rz = rnd() * 6; c.wx = (rnd() - 0.5) * 14; c.wz = (rnd() - 0.5) * 14; c.sx = sx; c.sy = sy; c.sz = sz; c.glow = glow; c.worm = worm || 0;
    chIM.setColorAt(ci, col3.set(col)); chIM.instanceColor.needsUpdate = true;
  };
  const spawnEye = (x, y, z, gy, s, spd, up) => {
    const e = eyes[eyNext]; eyNext = (eyNext + 1) % EY_N;
    const a = rnd() * 6.283, v = spd * (0.4 + rnd() * 0.8);
    e.life = 3.5 + rnd() * 2; e.x = x; e.y = y; e.z = z; e.gy = gy; e.vx = Math.cos(a) * v; e.vz = Math.sin(a) * v; e.vy = up * (0.6 + rnd() * 0.8); e.s = s; e.spin = 0; e.ax = rnd() * 6; e.az = rnd() * 6;
  };
  const spawnDrops = (x, y, z, gy, n, cols, spd, up) => {
    for (let k = 0; k < n; k++) {
      const d = drops[drNext], i = drNext; drNext = (drNext + 1) % DR_N;
      const a = rnd() * 6.283, v = spd * rnd(); d.life = 0.8 + rnd() * 0.9; d.vx = Math.cos(a) * v; d.vz = Math.sin(a) * v; d.vy = up * (0.3 + rnd()); d.gy = gy;
      drPos[i * 3] = x; drPos[i * 3 + 1] = y; drPos[i * 3 + 2] = z; col3.set(cols[k % cols.length]); drCol[i * 3] = col3.r; drCol[i * 3 + 1] = col3.g; drCol[i * 3 + 2] = col3.b;
    }
    drG.attributes.color.needsUpdate = true;
  };
  const spawnGas = (x, y, z, n, col) => {
    for (let k = 0; k < n; k++) {
      const g = gas[gsNext], i = gsNext; gsNext = (gsNext + 1) % GS_N; g.life = 1.6 + rnd() * 0.8; g.vy = 1 + rnd() * 2;
      gsPos[i * 3] = x + (rnd() - 0.5) * 3; gsPos[i * 3 + 1] = y + rnd() * 1.5; gsPos[i * 3 + 2] = z + (rnd() - 0.5) * 3; col3.set(col); gsCol[i * 3] = col3.r; gsCol[i * 3 + 1] = col3.g; gsCol[i * 3 + 2] = col3.b;
    }
    gsG.attributes.color.needsUpdate = true;
  };
  const spawnDecal = (x, y, z, s, col, glow) => {
    const i = dcNext, d = decals[i]; dcNext = (dcNext + 1) % DC_N;
    d.life = d.max = 9; d.glow = glow;
    scAln_E.set(0, rnd() * 6.283, 0); scAln_Q.setFromEuler(scAln_E);
    dcIM.setMatrixAt(i, scAln_M4.compose(scAln_P.set(x, y + 0.075, z), scAln_Q, scAln_S.set(s, 1, s * (0.8 + rnd() * 0.4)))); dcIM.instanceMatrix.needsUpdate = true;
    dcIM.setColorAt(i, col3.set(col)); dcIM.instanceColor.needsUpdate = true;
  };
  // each creature type bursts differently
  const burst = (c) => {
    const x = c.x, y = c.y, z = c.z;
    if (c.kind === 0) { // bloater: pops like a sac, eyeballs everywhere, green ichor
      for (let k = 0; k < 14; k++) spawnChunk(x, y + 2, z, y, k % 3 ? 0xc77d8c : 0x7a2f58, 1, 0.7, 1, 0, 9, 8);
      for (let k = 0; k < 9; k++) spawnEye(x, y + 2.2, z, y, 0.8 + rnd() * 0.7, 10, 9);
      spawnDrops(x, y + 2, z, y, 120, [0x9dff3a, 0xc6ff4a, 0xffe040], 13, 9); spawnGas(x, y + 1, z, 6, 0x60ff30);
      spawnDecal(x, y, z, 9, 0x8aff30, 0.5);
    } else if (c.kind === 1) { // slug: meat, snapped ribs, glowing organs, dark red gore
      for (let k = 0; k < 12; k++) spawnChunk(x, y + 1, z, y, k % 2 ? 0x9a1c28 : 0xd04858, 1.1, 0.8, 1.3, 0, 8, 6);
      for (let k = 0; k < 7; k++) spawnChunk(x, y + 1.3, z, y, 0xf0e6cc, 0.22, 0.22, 2.2, 0.05, 9, 7);
      spawnChunk(x, y + 1.5, z, y, 0xffc030, 1.1, 1, 1.2, 1.4, 6, 9); spawnChunk(x, y + 1.5, z, y, 0x60ff90, 0.9, 0.9, 1, 1.4, 6, 9);
      spawnDrops(x, y + 1, z, y, 110, [0xa01020, 0xff4a20, 0x600010], 11, 7); spawnGas(x, y + 1, z, 4, 0xff3020);
      spawnDecal(x, y, z, 10, 0x8a1020, 0.25);
    } else if (c.kind === 2) { // brood sac: bursts in pus and squirming larvae
      for (let k = 0; k < 8; k++) spawnChunk(x, y + 1.5, z, y, 0xc8c078, 1.2, 0.5, 1.2, 0.1, 8, 6);
      for (let k = 0; k < 16; k++) spawnChunk(x, y + 1.5, z, y, 0xf0ead0, 0.25, 0.25, 0.75, 0.3, 7, 7, 1);
      spawnDrops(x, y + 1.5, z, y, 150, [0xe8e050, 0xd0ff60, 0xffffff], 12, 10); spawnGas(x, y + 1, z, 7, 0xd8ff40);
      spawnDecal(x, y, z, 10, 0xd8e040, 0.45);
    } else { // eye spider: the giant eye flies off and rolls down the road, legs snap off
      spawnEye(x, y + 1.8, z, y, 3.2, 7, 11);
      for (let k = 0; k < 8; k++) spawnChunk(x, y + 1.2, z, y, 0x301018, 0.18, 0.18, 1.9, 0, 10, 7);
      for (let k = 0; k < 5; k++) spawnChunk(x, y + 1.5, z, y, 0xf0e8da, 0.7, 0.5, 0.7, 0.05, 7, 6);
      spawnDrops(x, y + 1.6, z, y, 90, [0x30ff90, 0x102010, 0xc01020], 10, 8); spawnGas(x, y + 1, z, 4, 0x30ff90);
      spawnDecal(x, y, z, 8, 0x1a4a2a, 0.35);
    }
  };

  // ===== crush / block (race steps) =====
  const blk = new Map(); let toastT = 0, clock = 0;
  const critStep = (dt, cars, fx) => {
    toastT -= dt;
    const P = fx.player;
    for (const c of crit) {
      if (!c.active || c.rise < 0.6) continue;
      for (const car of cars) {
        if (!car || car.finished || car.ghostT > 0 || car.penaltyT > 0 || car.held) continue;
        const dx = car.x - c.x, dz = car.z - c.z, R = c.R + 1.5;
        if (dx * dx + dz * dz > R * R || Math.abs(car.y - c.y) > 3) continue;
        const near = car.isPlayer || (P && Math.hypot(P.x - c.x, P.z - c.z) < 45);
        if (car.nitroT > 0) { // CRUSH
          c.active = false; c.respawn = 8 + rnd() * 4; burst(c);
          if (near) fx.cue('alnCrush' + c.kind);
          if (car.isPlayer) fx.score(car, 50, 'SQUASHED ' + scAln_KIND[c.kind], '#b8ff5a');
          break;
        }
        // BLOCKED: solid like a rock; strong slow-down at most every 0.6 s, glance sideways, the creature recoils aside
        const d = Math.sqrt(dx * dx + dz * dz) || 0.01, nx = dx / d, nz = dz / d;
        car.x = c.x + nx * R; car.z = c.z + nz * R;
        const vn = car.vx * nx + car.vz * nz;
        if (vn < 0) { car.vx -= vn * nx; car.vz -= vn * nz; }
        const last = blk.get(car) || -9;
        if (clock - last > 0.6) {
          blk.set(car, clock);
          let px = Math.cos(car.angle), pz = -Math.sin(car.angle); if (px * nx + pz * nz < 0) { px = -px; pz = -pz; }
          car.vx = car.vx * 0.4 + nx * 2.5 + px * 4; car.vz = car.vz * 0.4 + nz * 2.5 + pz * 4;
          c.recoil = 1; c.agit = 1;
          // shuffle away from the car's side so nobody stays pinned (a car blocked again and again pushes it further)
          const q = trackQuery(car.x, car.z), away = q.lateral > c.lat ? -1 : 1;
          c.blockT += 1; c.lat = Math.max(-HW + c.R, Math.min(HW - c.R, c.lat + away * (1.2 + c.blockT * 0.8)));
          { const sd = Math.sign(c.lat) || away, lo = 1.6 + c.R * 0.4, hi = HW - c.R - 0.4; c.lat0 = sd * lo; c.lat1 = sd * hi; c.lat = sd * Math.max(lo, Math.min(hi, Math.abs(c.lat))); c.dir = away; c.pause = 1.2; }
          spawnDrops(c.x, c.y + 1.5, c.z, c.y, 40, [[0x9dff3a, 0xffe040], [0xa01020, 0xff4a20], [0xe8e050, 0xd0ff60], [0x30ff90, 0xc01020]][c.kind], 6, 5);
          spawnGas(c.x, c.y + 1.2, c.z, 2, [0x60ff30, 0xff3020, 0xd8ff40, 0x30ff90][c.kind]);
          if (near) fx.cue('alnBlock' + c.kind);
        }
        car.speed = car.vx * Math.sin(car.angle) + car.vz * Math.cos(car.angle);
        if (car.isPlayer && toastT <= 0) { toastT = 2.5; fx.toast(car, 'BLOCKED BY ' + (c.kind === 3 ? 'AN ' : 'A ') + scAln_KIND[c.kind] + ' - use nitro to crush it!', '#b8ff5a'); }
      }
    }
  };

  // ===== creature animation (every frame) =====
  const critDraw = (dt, time) => {
    for (const c of crit) {
      const im = ims[c.kind], a = agi[c.kind];
      if (!c.active) {
        c.respawn -= dt;
        if (c.respawn <= 0 && c.respawn > -100) place(c, false, null);
        if (!c.active) { im.setMatrixAt(c.idx, scAln_M4.makeScale(0, 0, 0)); continue; }
      }
      c.agit = Math.max(0, c.agit - dt * 0.7); c.recoil = Math.max(0, c.recoil - dt * 1.4); c.rise = Math.min(1, c.rise + dt * 0.8);
      c.blockT = Math.max(0, c.blockT - dt * 0.25);
      const lo = Math.min(c.lat0, c.lat1), hi = Math.max(c.lat0, c.lat1);
      let speed = 0;
      if (c.kind === 0) speed = 0.9;       // bloater crawls across its half of the road
      else if (c.kind === 1) speed = 0.55; // slug creeps
      else if (c.kind === 3) speed = 4.5;  // spider darts
      if (c.pause > 0) c.pause -= dt;
      else if (speed > 0) {
        c.lat += c.dir * speed * dt * (c.kind === 3 ? (Math.sin(time * 5 + c.ph) > -0.2 ? 1 : 0.1) : 1);
        if (c.lat < lo || c.lat > hi) { c.lat = Math.max(lo, Math.min(hi, c.lat)); c.dir = -c.dir; c.pause = c.kind === 3 ? 0.4 + rnd() * 0.8 : 1 + rnd() * 2; }
      }
      if (c.lat < -HW + c.R || c.lat > HW - c.R) c.lat = Math.max(-HW + c.R, Math.min(HW - c.R, c.lat));
      const p = F(c.t, c.lat);
      let yawT = p.a - c.dir * Math.PI / 2 * (c.kind === 1 ? 0.65 : 1); // facing the way it crawls (lateral + = right)
      if (c.kind === 2) yawT = p.a + Math.PI + c.ph;
      if (c.kind === 3 && focus) { const dfx = focus.x - p.x, dfz = focus.z - p.z; if (dfx * dfx + dfz * dfz < 70 * 70 && (c.pause > 0 || Math.sin(time * 5 + c.ph) <= -0.2)) yawT = Math.atan2(dfx, dfz); } // it stares at you
      let dy = yawT - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); c.yaw += dy * Math.min(1, dt * (c.kind === 3 ? 10 : 2.5));
      // twitches (brood sac jerks, everything jerks when agitated)
      c.twitch -= dt; if (c.twitch < 0) c.twitch = (c.kind === 2 ? 0.6 : 2) + rnd() * 2.5;
      const jerk = c.twitch < 0.12 ? Math.sin(c.twitch * 80) * (c.kind === 2 ? 0.12 : 0.05) : 0;
      const rec = Math.sin(c.recoil * Math.PI) * c.recoil;
      c.x = p.x; c.z = p.z; c.y = p.y + 0.03;
      const s = 1 + 0.04 * Math.sin(time * 2 + c.ph) + jerk + rec * 0.12, rise = c.rise < 1 ? (1 - c.rise) * -2.6 : 0;
      scAln_E.set(-rec * 0.6 + (c.kind === 0 ? 0.04 * Math.sin(time * 9 + c.ph) * (speed && c.pause <= 0 ? 1 : 0) : 0), c.yaw + jerk * 2, jerk * 1.5 + (c.kind === 3 && c.pause <= 0 ? 0.06 * Math.sin(time * 18) : 0), 'YXZ'); scAln_Q.setFromEuler(scAln_E);
      im.setMatrixAt(c.idx, scAln_M4.compose(scAln_P.set(p.x, c.y + rise + (c.kind === 3 ? 0.08 * Math.abs(Math.sin(time * 12 + c.ph)) : 0), p.z), scAln_Q, scAln_S.set(s * (1 - rec * 0.2), s * (1 + rec * 0.35), s * (1 - rec * 0.1))));
      a.setX(c.idx, Math.min(1.5, c.agit + (c.kind === 3 && c.pause <= 0 ? 0.4 : 0)));
    }
    for (let k = 0; k < KN; k++) { ims[k].instanceMatrix.needsUpdate = true; agi[k].needsUpdate = true; }
  };
  const fxDraw = (dt) => {
    let any = false;
    for (let i = 0; i < CH_N; i++) {
      const c = chunks[i]; if (c.life <= 0) continue; any = true;
      c.life -= dt;
      if (c.y > c.gy + 0.15 * c.sy || c.vy > 0) { c.vy -= 22 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.rz += c.wz * dt; }
      else { c.y = c.gy + 0.12 * c.sy; if (c.vy < -3) { c.vy = -c.vy * 0.25; c.vx *= 0.5; c.vz *= 0.5; } else { c.vy = 0; c.vx *= 0.9; c.vz *= 0.9; c.x += c.vx * dt; c.z += c.vz * dt; c.wx *= 0.85; c.wz *= 0.85; } }
      const k = Math.min(1, c.life / 0.6), wig = c.worm ? Math.sin(clock * 14 + i) * 0.35 : 0;
      scAln_E.set(c.rx, c.ry + wig, c.rz, 'YXZ'); scAln_Q.setFromEuler(scAln_E);
      chIM.setMatrixAt(i, scAln_M4.compose(scAln_P.set(c.x, c.y, c.z), scAln_Q, scAln_S.set(c.sx * k, c.sy * k, c.sz * k * (1 + wig * 0.3))));
      chA.setY(i, c.glow);
      if (c.life <= 0) chIM.setMatrixAt(i, scAln_M4.makeScale(0, 0, 0));
    }
    if (any) { chIM.instanceMatrix.needsUpdate = true; chA.needsUpdate = true; }
    let anyE = false;
    for (let i = 0; i < EY_N; i++) {
      const e = eyes[i]; if (e.life <= 0) continue; anyE = true;
      e.life -= dt;
      e.vy -= 22 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
      const r = 0.32 * e.s;
      if (e.y < e.gy + r) { e.y = e.gy + r; if (e.vy < -2) e.vy = -e.vy * 0.45; else e.vy = 0; e.vx *= 0.985; e.vz *= 0.985; }
      const sp = Math.hypot(e.vx, e.vz); e.spin += sp / Math.max(0.1, r) * dt; // rolls
      const k = Math.min(1, e.life / 0.5);
      scAln_E.set(e.spin, Math.atan2(e.vx, e.vz) + e.ax, 0, 'YXZ'); scAln_Q.setFromEuler(scAln_E);
      eyIM.setMatrixAt(i, scAln_M4.compose(scAln_P.set(e.x, e.y, e.z), scAln_Q, scAln_S.set(e.s * k, e.s * k, e.s * k)));
      if (e.life <= 0) eyIM.setMatrixAt(i, scAln_M4.makeScale(0, 0, 0));
    }
    if (anyE) eyIM.instanceMatrix.needsUpdate = true;
    let anyD = false;
    for (let i = 0; i < DR_N; i++) {
      const d = drops[i]; if (d.life <= 0) continue; anyD = true;
      d.life -= dt; d.vy -= 20 * dt;
      drPos[i * 3] += d.vx * dt; drPos[i * 3 + 1] += d.vy * dt; drPos[i * 3 + 2] += d.vz * dt;
      if (drPos[i * 3 + 1] < d.gy + 0.08) { drPos[i * 3 + 1] = d.gy + 0.08; d.vx *= 0.6; d.vz *= 0.6; d.vy = 0; }
      if (d.life <= 0) drPos[i * 3 + 1] = -9999;
    }
    if (anyD) drG.attributes.position.needsUpdate = true;
    let anyG = false;
    for (let i = 0; i < GS_N; i++) { const g = gas[i]; if (g.life <= 0) continue; anyG = true; g.life -= dt; gsPos[i * 3 + 1] += g.vy * dt; if (g.life <= 0) gsPos[i * 3 + 1] = -9999; }
    if (anyG) gsG.attributes.position.needsUpdate = true;
    let anyC = false;
    for (let i = 0; i < DC_N; i++) { const d = decals[i]; if (d.life <= 0) continue; anyC = true; d.life -= dt; dcA.setXY(i, Math.max(0, Math.min(1, d.life / 3)) * 0.92, d.glow * Math.min(1, d.life / 3)); if (d.life <= 0) dcIM.setMatrixAt(i, scAln_M4.makeScale(0, 0, 0)), dcIM.instanceMatrix.needsUpdate = true; }
    if (anyC) dcA.needsUpdate = true;
  };
  const fxReset = () => {
    for (let i = 0; i < CH_N; i++) { chunks[i].life = 0; chIM.setMatrixAt(i, scAln_M4.makeScale(0, 0, 0)); }
    for (let i = 0; i < EY_N; i++) { eyes[i].life = 0; eyIM.setMatrixAt(i, scAln_M4.makeScale(0, 0, 0)); }
    for (let i = 0; i < DR_N; i++) { drops[i].life = 0; drPos[i * 3 + 1] = -9999; }
    for (let i = 0; i < GS_N; i++) { gas[i].life = 0; gsPos[i * 3 + 1] = -9999; }
    for (let i = 0; i < DC_N; i++) { decals[i].life = 0; dcIM.setMatrixAt(i, scAln_M4.makeScale(0, 0, 0)); }
    chIM.instanceMatrix.needsUpdate = eyIM.instanceMatrix.needsUpdate = dcIM.instanceMatrix.needsUpdate = true; drG.attributes.position.needsUpdate = gsG.attributes.position.needsUpdate = true;
  };

  // ===== background horrors =====
  const bgMat = (key, opts) => scAln_hook(new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.35, metalness: 0.05 }, opts || {})), key, 'static');
  // --- the colossal rotting carcass: spine + skull off-road, ribs arching over the road ---
  {
    const t0 = scAln_RIBS[0], t1 = scAln_RIBS[1], tm = (t0 + t1) / 2;
    let side = -1, best = 1e9;
    for (const sd of [-1, 1]) { let s = 0; for (let k = 0; k <= 6; k++) { const t = t0 + (t1 - t0) * k / 6, f = F(t, sd * 46); s += Math.abs(groundHeight(f.x, f.z) - f.y); } if (s < best) { best = s; side = sd; } }
    const L = [], boneC = (x, y, z) => { const n = scAln_noise(x * 0.35, y * 0.35, z * 0.35); return n > 0.66 ? 0x4a5a2a : (n < 0.3 ? 0x6a3a4a : 0xd8cbb0); };
    const NR = 8;
    for (let k = 0; k < NR; k++) {
      const t = t0 + (t1 - t0) * k / (NR - 1), s = trackSample(t), ry = s.y;
      const sp = F(t, side * 44), fo = F(t, -side * 17.5);
      const gs = groundHeight(sp.x, sp.z), gf = groundHeight(fo.x, fo.z);
      const lift = 17 + 4 * Math.sin(k / (NR - 1) * Math.PI);
      const pt = (lat, y) => { const f = F(t, lat); return [f.x, y, f.z]; };
      const pts = [pt(side * 44, gs + 9), pt(side * 30, ry + lift + 4), pt(side * 10, ry + lift + 3), pt(-side * 6, ry + lift - 2), pt(-side * 14, ry + 9), pt(-side * 17.5, gf - 1.5)];
      L.push({ g: scAln_tube(pts, (u) => 1.35 - u * 0.75, 30, 8), c: boneC, gl: 0, f: 0.5 });
      // rotting flesh strands dangling from the ribs, swaying (kept high above the road: > 9 m clearance)
      for (let j = 0; j < 5; j++) {
        const u = 0.25 + j * 0.12, lat = side * 30 + (-side * 14 - side * 30) * ((u - 0.17) / 0.66), f = F(t, lat);
        const ytop = ry + lift + 1 - Math.abs(lat) * 0.05, len = Math.abs(lat) < HW + 2 ? 4 + (j % 2) * 2 : 8 + (j % 3) * 3;
        L.push({ g: scAln_tube([[f.x, ytop, f.z], [f.x + 0.4, ytop - len * 0.5, f.z], [f.x, ytop - len, f.z + 0.3]], (uu) => 0.35 * (1 - uu) + 0.06, 6, 5), c: (x, y) => (y < ytop - len * 0.8 ? 0x9dff3a : 0x5a1a2a), gl: (x, y) => (y < ytop - len * 0.8 ? 1.2 : 0.05), f: 0.9 + j * 0.13, w: (x, y) => { const d = Math.max(0, ytop - y) / len; return [d * 1.4, 0, d * 1.0, j + k]; } });
      }
      // pustule clusters clinging to the ribs
      for (let j = 0; j < 3; j++) { const p = pts[1 + j]; L.push({ g: new THREE.SphereGeometry(1, 8, 6), m: scAln_mat(p[0], p[1] + 1.1, p[2], 0, 0, 0, 1.2, 0.8, 1.2), c: 0xd8e050, gl: 0.9, f: 1.6, w: (x, y, z, nx, ny, nz) => [nx * 0.25, ny * 0.25, nz * 0.25, k + j] }); }
      colliders.push({ kind: 'circle', x: fo.x, z: fo.z, r: 1.2, top: gf + 12 });
    }
    // spine along the off-road side + rotting flesh mass + skull at the front with a gaping jaw
    const spine = []; for (let k = -2; k <= NR + 3; k++) { const t = t0 + (t1 - t0) * k / (NR - 1), f = F(t, side * 45); spine.push([f.x, groundHeight(f.x, f.z) + 8.5, f.z]); }
    L.push({ g: scAln_tube(spine, () => 2.4, 60, 10), c: boneC, f: 0.5 });
    for (let k = 0; k < 14; k++) {
      const t = t0 + (t1 - t0) * (k / 13), f = F(t, side * (42 + (k % 3) * 4)), gy = groundHeight(f.x, f.z);
      L.push({ g: new THREE.SphereGeometry(1, 12, 9), m: scAln_mat(f.x, gy + 3, f.z, 0, k, 0, 7 + (k % 4), 5 + (k % 3), 6), c: scAln_veinC((x, y, z, n) => (n > 0.55 ? 0x3a1a30 : 0x6a2a3a), 0xff4a8a, 0.45), gl: scAln_veinG(0.45, 0.9), bump: 0.25, bf: 1.5, f: 0.8, w: (x, y, z, nx, ny, nz) => [nx * 0.35, ny * 0.35, nz * 0.35, k] });
    }
    { // skull
      const f = F(t1 + 0.022, side * 40), gy = groundHeight(f.x, f.z), a = f.a;
      L.push({ g: new THREE.SphereGeometry(1, 16, 12), m: scAln_mat(f.x, gy + 9, f.z, 0.15, a, 0, 9, 7, 13), c: boneC, bump: 0.08, bf: 0.6, f: 0.4 });
      for (const sd of [-1, 1]) {
        const ex = f.x + Math.cos(a) * sd * 5.5 + Math.sin(a) * 7, ez = f.z - Math.sin(a) * sd * 5.5 + Math.cos(a) * 7;
        L.push({ g: new THREE.SphereGeometry(2.4, 12, 8), m: scAln_mat(ex, gy + 11, ez), c: 0x050208, gl: 0, f: 0.4 });
        L.push({ g: new THREE.SphereGeometry(0.9, 8, 6), m: scAln_mat(ex + Math.sin(a) * 1.2, gy + 11, ez + Math.cos(a) * 1.2), c: 0xff2a10, gl: 2.4, f: 0.4 }); // something still glows inside
      }
      const jaw = new THREE.SphereGeometry(1, 12, 8); L.push({ g: jaw, m: scAln_mat(f.x + Math.sin(a) * 6, gy + 2.2, f.z + Math.cos(a) * 6, 0.5, a, 0, 6, 2, 10), c: boneC, f: 0.4 });
      for (let k = 0; k < 10; k++) { const zz = 4 + k * 1.2, sd = k % 2 ? 1 : -1, tx = f.x + Math.sin(a) * zz + Math.cos(a) * sd * 4, tz = f.z + Math.cos(a) * zz - Math.sin(a) * sd * 4; L.push({ g: new THREE.ConeGeometry(0.7, 4.5, 5), m: scAln_mat(tx, gy + 5.5, tz, Math.PI, 0, 0), c: 0xe8dcc0, f: 0.4 }); }
      colliders.push({ kind: 'circle', x: f.x, z: f.z, r: 10, top: gy + 16 });
    }
    const carc = new THREE.Mesh(scAln_merge(L), bgMat('carcass')); carc.castShadow = true; carc.receiveShadow = true; root.add(carc);
    // maggot swarm crawling over the flesh (points)
    const MN = 160, mp = new Float32Array(MN * 3), base = [];
    for (let i = 0; i < MN; i++) { const t = t0 + (t1 - t0) * rnd(), f = F(t, side * (38 + rnd() * 12)); base.push([f.x, groundHeight(f.x, f.z) + 3 + rnd() * 7, f.z, rnd() * 6]); }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    const mpt = new THREE.Points(mg, new THREE.PointsMaterial({ map: dotTex, color: 0xe8ff9a, size: 0.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); mpt.frustumCulled = false; root.add(mpt);
    updates.push((dt, time) => { for (let i = 0; i < MN; i++) { const b = base[i]; mp[i * 3] = b[0] + Math.sin(time * 0.7 + b[3]) * 1.5; mp[i * 3 + 1] = b[1] + Math.sin(time * 1.3 + b[3] * 2) * 0.6; mp[i * 3 + 2] = b[2] + Math.cos(time * 0.6 + b[3]) * 1.5; } mg.attributes.position.needsUpdate = true; });
  }
  // --- hive wall of eggs beside the start straight ---
  {
    const t0 = scAln_HIVE[0], t1 = scAln_HIVE[1];
    let side = -1, best = 1e9;
    for (const sd of [-1, 1]) { let s = 0; for (let k = 0; k <= 6; k++) { const t = t0 + (t1 - t0) * k / 6, f = F(t, sd * 52); s += Math.abs(groundHeight(f.x, f.z) - f.y); } if (s < best) { best = s; side = sd; } }
    const L = [], eggs = [];
    const NB = 26;
    for (let k = 0; k < NB; k++) {
      const u = k / (NB - 1), t = t0 + (t1 - t0) * u, lat = side * (50 + 6 * Math.sin(u * 9)), f = F(t, lat), gy = groundHeight(f.x, f.z);
      const h = 14 + 9 * Math.sin(u * Math.PI) + 4 * Math.sin(u * 17);
      L.push({ g: new THREE.SphereGeometry(1, 12, 9), m: scAln_mat(f.x, gy + h * 0.35, f.z, 0, f.a + k, 0, 9, h * 0.75, 7), c: scAln_veinC((x, y, z, n) => (n > 0.55 ? 0x2a0e2e : 0x461a44), 0xc040ff, 0.35), gl: scAln_veinG(0.35, 1.0), bump: 0.3, bf: 0.5, f: 0.6, w: (x, y, z, nx, ny, nz) => [nx * 0.2, ny * 0.1, nz * 0.2, k] });
      // eggs studding the road-facing side
      for (let j = 0; j < 7; j++) {
        const lat2 = lat - side * (5 + rnd() * 3), along = (rnd() - 0.5) * 9, f2 = F(t + along / LEN, lat2), yy = gy + 1 + rnd() * h * 1.05;
        eggs.push([f2.x, yy, f2.z, 0.9 + rnd() * 0.9, f2.a + side * Math.PI / 2 + (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.5]);
      }
      if (k % 2 === 0) colliders.push({ kind: 'circle', x: f.x, z: f.z, r: 7, top: gy + h });
    }
    // resin strands hanging across the wall
    for (let k = 0; k < 18; k++) { const t = t0 + (t1 - t0) * rnd(), f = F(t, side * 45), gy = groundHeight(f.x, f.z), ytop = gy + 18 + rnd() * 6; L.push({ g: scAln_tube([[f.x, ytop, f.z], [f.x + 0.5, ytop - 6, f.z], [f.x, ytop - 13, f.z]], (u) => 0.4 * (1 - u) + 0.08, 6, 5), c: 0x7a3a8a, gl: 0.3, f: 0.8, w: (x, y) => [Math.max(0, ytop - y) * 0.06, 0, 0, k] }); }
    const wall = new THREE.Mesh(scAln_merge(L), bgMat('hive')); wall.receiveShadow = true; root.add(wall);
    const eggG = scAln_eggGeo(), embG = scAln_embryoGeo();
    const eggIM = new THREE.InstancedMesh(eggG, bgMat('egg', { transparent: true, opacity: 0.62, depthWrite: false, roughness: 0.15 }), eggs.length);
    const embIM = new THREE.InstancedMesh(embG, bgMat('emb'), eggs.length);
    eggs.forEach((e, i) => { const m = scAln_mat(e[0], e[1], e[2], e[5], e[4], 0, e[3], e[3], e[3]); eggIM.setMatrixAt(i, m); embIM.setMatrixAt(i, m); });
    eggIM.renderOrder = 2; root.add(embIM, eggIM);
  }
  // --- writhing eye-stalks on the horizon (fog-free silhouettes with glowing eyes) ---
  {
    const sg = scAln_stalkGeo(), S = [];
    for (let k = 0; k < 400 && S.length < 9; k++) {
      const a = rnd() * 6.283, d = 300 + rnd() * 90, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (trackQuery(x, z).dist < 140) continue;
      if (S.some((o) => Math.hypot(o[0] - x, o[2] - z) < 110)) continue;
      S.push([x, groundHeight(x, z) - 6, z, 0.7 + rnd() * 0.7, rnd() * 6.283]);
    }
    const mat = bgMat('stalk', { fog: false, roughness: 0.6 });
    const im = new THREE.InstancedMesh(sg, mat, S.length);
    S.forEach((o, i) => im.setMatrixAt(i, scAln_mat(o[0], o[1], o[2], 0, Math.atan2(-o[0], -o[2]), 0, o[3], o[3], o[3]))); // eyes face the circuit
    root.add(im);
  }

  const portal = scAln_portals(root, api, { crit, portalTs, F, burst: { spawnDrops, spawnGas }, getFocus: () => focus, obstQ, crestsT });
  critReset();
  updates.push((dt, time, f) => { if (f) focus = f; clock += dt; scAln_U.value = time; critDraw(dt, time); fxDraw(dt); portal.update(dt, time); });

  return {
    colliders,
    update(dt, time, f) { for (const u of updates) u(dt, time, f); },
    step(dt, cars, fx) { critStep(dt, cars, fx); portal.step(dt, cars, fx); },
    reset() { portal.reset(); critReset(); fxReset(); blk.clear(); toastT = 0; },
    crit, validList, dbg: scAln_dbg, portal, // (tests)
  };
}

worldExtendScene('alien', { build: scAln_build });

// ================= portal gates (trial on Alien Pass) =================
// Matched coloured pairs appear at random spots: drive through the ENTRY arch and you come out of the EXIT arch of the same
// colour 100–140 m further along the track, with the same speed and the same heading relative to the road. Gates fade in
// (rising out of the road), live 20–30 s, fade out, and re-appear elsewhere. Every car can use them.
const SCALN_PORTAL = {
  // [orchestrator v6.14, user: "set the portal in alien map more random and set more"] five pairs instead of three,
  // and every number that was narrow is now wide: the jump length, how long a pair lives and how long it waits.
  colors: [0x3af6ff, 0xff3ad8, 0xffb21a, 0x7bff2a, 0xa05cff], names: ['CYAN', 'MAGENTA', 'AMBER', 'LIME', 'VIOLET'],
  css: ['#3af6ff', '#ff3ad8', '#ffb21a', '#7bff2a', '#a05cff'],
  gain: [70, 210],       // metres of track gained by one jump (1.5-4 s at racing speed; was a flat 100-140)
  life: [10, 34],        // seconds a pair stays open (was 20-30)
  gap: [1, 7],           // seconds before a closed pair re-opens elsewhere (was 2-5)
  fade: 1.5,             // fade in / fade out (s)
  R: 4.2, CY: 2.6,       // arch ring radius and centre height (the ring is partly sunk into the road)
  open: 3.0,             // half-width of the drivable opening at car height (the trigger)
  cooldown: 2.5,         // s before a car that just came out can enter another gate
  score: 25,
  aimP: 0.6,             // chance that a rival goes for a gate near its path (within aimReach m of its line)
  aimReach: 8,
};
function scAln_gateGeo() { // the arch: a ring of dark alien flesh with glowing veins, bone spikes and roots where it meets the road
  const P = SCALN_PORTAL, L = [];
  const ring = new THREE.TorusGeometry(P.R, 0.48, 10, 48);
  L.push({ g: ring, m: scAln_mat(0, P.CY, 0), c: (x, y, z) => { const a = Math.atan2(y - P.CY, x); return Math.sin(a * 9 + z * 6) > 0.55 ? 0xffffff : 0x3a2a48; },
    gl: (x, y, z) => { const a = Math.atan2(y - P.CY, x); return Math.sin(a * 9 + z * 6) > 0.55 ? 1.6 : 0.05; }, f: 2.4, w: (x, y, z, nx, ny, nz) => [nx * 0.07, ny * 0.07, nz * 0.07, Math.atan2(y - P.CY, x) * 3] });
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * Math.PI * 2, x = Math.cos(a) * (P.R + 0.35), y = P.CY + Math.sin(a) * (P.R + 0.35); if (y < 0.3) continue;
    const g = new THREE.ConeGeometry(0.2, 1.1 + (k % 3) * 0.4, 5); g.translate(0, 0.5, 0);
    L.push({ g, m: scAln_mat(x, y, 0, 0, 0, a - Math.PI / 2), c: 0xd8cfc0, gl: 0.02, f: 2.4 });
  }
  const yb = 0, xb = Math.sqrt(P.R * P.R - P.CY * P.CY);
  for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) L.push({ g: new THREE.SphereGeometry(1, 8, 6), m: scAln_mat(sd * (xb + 0.2 + k * 0.5), yb + 0.05, (k - 1) * 0.6, 0, k, 0, 0.9 - k * 0.2, 0.35, 0.6), c: 0x4a2a50, gl: 0.3, f: 1.5, w: () => [0, 0.04, 0, k] });
  return scAln_merge(L);
}
function scAln_portals(root, api, ctx) {
  const P = SCALN_PORTAL, { trackSample, trackQuery, TRACK } = api, LEN = TRACK.length, HW = TRACK.halfWidth;
  const NP = P.colors.length, NG = NP * 2;
  let rnd = scAln_rng((Math.random() * 4e9) >>> 0); // a fresh layout every race (reset reseeds)
  const dT = (a, b) => Math.abs(((a - b + 1.5) % 1) - 0.5) * LEN;
  // ---- where gates may stand (entries and exits): no zone, jump, obstacle, holo ring, blind crest; inside the lap ----
  // (an ENTRY may stand in water, where cars are slow anyway; an EXIT keeps 20 m clear of every zone so nobody lands in one)
  const NS = Math.round(LEN / 2), okE = new Uint8Array(NS), okX = new Uint8Array(NS), m20 = 20 / LEN;
  const blind = (t) => { const ty = trackSample(t).y + 5; for (const d of [40, 70]) { const t0 = t - d / LEN, ey = trackSample(t0).y + 2.6; for (let k = 1; k < d / 3; k++) { const u = k * 3 / d; if (trackSample(t0 + u * d / LEN).y > ey + (ty - ey) * u) return true; } } return false; };
  for (let i = 0; i < NS; i++) {
    const t = i / NS; let e = t > 0.06 && t < 0.95, x = e;
    for (const c of ctx.crestsT) if (t > c - 0.014 && t < c + 0.04) e = x = false;               // jump take-off + landing
    for (const z of api.zones) {
      if (t > z.t0 - m20 && t < z.t1 + 0.004) x = false;
      if (z.type !== 'water' && t > z.t0 - 0.008 && t < z.t1 + 0.004) e = false;
    }
    for (const h of [0.22, 0.47, 0.67, 0.84]) if (dT(h, t) < 12) e = x = false;                  // the map's floating holo rings
    if (e && blind(t)) e = false;
    okE[i] = e ? 1 : 0; okX[i] = x ? 1 : 0;
  }
  const entryList = []; for (let i = 0; i < NS; i++) if (okE[i] && i / NS <= 0.84) entryList.push(i / NS);
  const okAt = (t, exit) => t > 0 && t < 1 && (exit ? okX : okE)[Math.min(NS - 1, Math.round(t * NS))] === 1;
  // beside a standard obstacle the arch stands on the other half, its frame clear of the obstacle
  // an obstacle "concerns" a gate if it stands in the entry's 35 m run-up (or 14 m past it), or 14 m before / 30 m after an exit
  const after = (t, o) => ((t - o.t) % 1 + 1) % 1 * LEN; // metres the gate stands after the obstacle
  const concerns = (t, o, exit) => { const a = after(t, o); return exit ? (a < 14 || LEN - a < 30) : (a < 35 || LEN - a < 14); };
  const latFor = (t, want, exit) => { for (const o of ctx.obstQ) if (concerns(t, o, exit)) return (o.lat > 0 ? -1 : 1) * Math.min(4, 1.6 + Math.abs(want) * 0.6); return want; };
  const latOK = (t, lat, exit) => ctx.obstQ.every((o) => !concerns(t, o, exit) || Math.abs(o.lat - lat) >= P.R + 0.6 + 2.6);
  // ---- visuals: arches (instanced, flesh shader), event horizons (instanced shimmer shader), road glow, sky beams, particles ----
  const ringIM = new THREE.InstancedMesh(scAln_gateGeo(), scAln_hook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1 }), 'gate', 'static'), NG);
  ringIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); ringIM.frustumCulled = false; ringIM.castShadow = true; root.add(ringIM);
  const horG = new THREE.CircleGeometry(P.R - 0.3, 40), iP = new THREE.InstancedBufferAttribute(new Float32Array(NG * 3), 3); iP.setUsage(THREE.DynamicDrawUsage); horG.setAttribute('iP', iP);
  const horMat = new THREE.ShaderMaterial({
    uniforms: { uT: scAln_U, uR: { value: P.R - 0.3 }, uCut: { value: -P.CY + 0.05 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 iP; varying vec2 vXY; varying vec3 vP; varying vec3 vCol;
      void main() { vXY = position.xy; vP = iP;
        #ifdef USE_INSTANCING_COLOR
          vCol = instanceColor;
        #else
          vCol = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uT; uniform float uR; uniform float uCut; varying vec2 vXY; varying vec3 vP; varying vec3 vCol;
      void main() {
        if (vXY.y < uCut) discard;                                   // the part under the road
        float r = length(vXY) / uR, a = atan(vXY.y, vXY.x), dir = vP.y > 0.5 ? -1.0 : 1.0;
        float sw = 0.5 + 0.5 * sin(a * 5.0 + r * 13.0 * dir - uT * 4.5 * dir + vP.z);
        float sw2 = 0.5 + 0.5 * sin(a * 8.0 - r * 21.0 * dir + uT * 6.5 + vP.z * 2.0);
        float core = 1.0 - smoothstep(0.0, 1.0, r), rim = smoothstep(0.78, 0.97, r);
        vec3 c = vCol * (0.3 + 1.1 * sw * sw2) * (0.45 + 0.75 * core) + vec3(1.0) * pow(core, 5.0) * 0.7 + vCol * rim * 1.4;
        float alpha = (0.5 + 0.4 * sw) * vP.x * (1.0 - smoothstep(0.96, 1.0, r));
        gl_FragColor = vec4(c, alpha);
      }`,
  });
  const horIM = new THREE.InstancedMesh(horG, horMat, NG); horIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); horIM.frustumCulled = false; root.add(horIM);
  const glowIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), api.polyOff(new THREE.MeshBasicMaterial({ map: api.glowTex('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 5), NG);
  glowIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); glowIM.frustumCulled = false; root.add(glowIM);
  const beamG = new THREE.CylinderGeometry(0.35, 0.9, 40, 10, 1, true); beamG.translate(0, 20, 0);
  { const pa = beamG.attributes.position, cc = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) { const k = 1 - pa.getY(i) / 40; cc[i * 3] = cc[i * 3 + 1] = cc[i * 3 + 2] = k * k; } beamG.setAttribute('color', new THREE.BufferAttribute(cc, 3)); }
  const beamIM = new THREE.InstancedMesh(beamG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }), NG);
  beamIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); beamIM.frustumCulled = false; root.add(beamIM);
  const PPG = 36, ptPos = new Float32Array(NG * PPG * 3), ptCol = new Float32Array(NG * PPG * 3), ptG = new THREE.BufferGeometry();
  ptG.setAttribute('position', new THREE.BufferAttribute(ptPos, 3)); ptG.setAttribute('color', new THREE.BufferAttribute(ptCol, 3));
  const pts = new THREE.Points(ptG, new THREE.PointsMaterial({ map: api.glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), size: 0.7, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false; root.add(pts);
  const black = new THREE.Color(0), tmpC = new THREE.Color(), M4 = new THREE.Matrix4(), Z4 = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < NG; i++) { ringIM.setMatrixAt(i, Z4); horIM.setMatrixAt(i, Z4); glowIM.setMatrixAt(i, Z4); beamIM.setMatrixAt(i, Z4); ringIM.setColorAt(i, tmpC.set(P.colors[i >> 1])); horIM.setColorAt(i, tmpC); glowIM.setColorAt(i, black); beamIM.setColorAt(i, black); iP.setXYZ(i, 0, i & 1, i * 1.7); }

  // ---- pairs ----
  const gateAt = (t, lat) => { const s = trackSample(t); return { t, lat, x: s.x - s.dz * lat, y: s.y, z: s.z + s.dx * lat, dx: s.dx, dz: s.dz, rx: -s.dz, rz: s.dx, yaw: Math.atan2(s.dx, s.dz) }; };
  let spawnId = 0;
  const pairs = []; for (let k = 0; k < NP; k++) pairs.push({ k, state: 'off', timer: 0, fade: 0, life: 0, extra: 0, en: null, ex: null, gain: 0 });
  let enabled = true, cars = [];
  const stats = { n: 0, log: [], miss: { open: 0, high: 0, slow: 0, noExit: 0 }, aim: { seen: 0, go: 0, hit: 0 } }; // (tests) teleports / refused crossings this race
  const why = { zone: 0, other: 0, ahead: 0, lat: 0, cars: 0, crit: 0, spawns: 0 }; // (tests) why spawn attempts were rejected
  const liveTs = () => { const a = []; for (const p of pairs) if (p.state !== 'off') a.push(p.en.t, p.ex.t); return a; };
  const syncTs = () => { ctx.portalTs.length = 0; for (const t of liveTs()) ctx.portalTs.push(t); };
  const spawn = (p) => {
    const focus = ctx.getFocus(), others = liveTs();
    const fq = focus ? trackQuery(focus.x, focus.z) : null;
    const inRunUp = (c, t) => { const d = ((t - c.t) % 1 + 1) % 1 * LEN; return c.active && (d < 35 || d > LEN - 8); }; // entry: 35 m run-up + the arch
    // exit: clear road ahead. A creature there may make way (burrow and re-appear elsewhere) if nobody is near enough to see it.
    const inRun = (c, t) => { const d = ((c.t - t) % 1 + 1) % 1 * LEN; return c.active && (d < 30 || d > LEN - 5); };
    const canYield = (c) => (!focus || Math.hypot(c.x - focus.x, c.z - focus.z) > 120) && cars.every((car) => Math.hypot(c.x - car.x, c.z - car.z) > 60);
    const critAhead = (t) => ctx.crit.some((c) => inRun(c, t) && !canYield(c));
    for (let k = 0; k < 60; k++) {
      const te = entryList[Math.floor(rnd() * entryList.length)]; if (te == null || te > 0.84) { why.zone++; continue; }
      if (ctx.crit.some((c) => inRunUp(c, te) && !canYield(c))) { why.crit++; continue; }
      const xs = []; for (let gm = P.gain[0]; gm <= P.gain[1]; gm += 2) { const tt = te + gm / LEN; if (tt < 0.95 && okAt(tt, true) && !critAhead(tt)) xs.push(tt); }
      if (!xs.length) { why.zone++; continue; }
      const tx = xs[Math.floor(rnd() * xs.length)];
      if (others.some((o) => dT(o, te) < 45 || dT(o, tx) < 45)) { why.other++; continue; }
      if (fq) { const ahead = ((te - fq.t) % 1 + 1) % 1 * LEN; if (ahead < 110 || ahead > LEN - 40) { why.ahead++; continue; } } // never pops up right in front of the player
      const le = latFor(te, (rnd() * 2 - 1) * 4, false), lx = latFor(tx, (rnd() * 2 - 1) * 3, true);
      if (!latOK(te, le, false) || !latOK(tx, lx, true) || Math.abs(le) > 5 || Math.abs(lx) > 5) { why.lat++; continue; }
      const en = gateAt(te, le), ex = gateAt(tx, lx);
      if (cars.some((c) => Math.hypot(c.x - en.x, c.z - en.z) < 30 || Math.hypot(c.x - ex.x, c.z - ex.z) < 30)) { why.cars++; continue; }
      p.id = ++spawnId;
      Object.assign(p, { state: 'in', fade: 0, life: P.life[0] + rnd() * (P.life[1] - P.life[0]), extra: 0, en, ex, gain: Math.round((tx - te) * LEN) });
      for (const c of ctx.crit) if (inRun(c, tx) || inRunUp(c, te)) { c.active = false; c.respawn = 0.5; } // burrow away (out of sight)
      why.spawns++; syncTs(); return true;
    }
    p.state = 'off'; p.timer = 1; return false; // no good spot right now: retry in a second
  };
  const reset = () => {
    rnd = scAln_rng((Math.random() * 4e9) >>> 0);
    pairs.forEach((p) => { p.state = 'off'; p.timer = rnd() * 9; p.fade = 0; p.en = p.ex = null; }); // v6.14: a random start for each pair, not a fixed ladder
    cd.clear(); prevA.clear(); aim.clear(); syncTs(); humT = 0; stats.n = 0; stats.log.length = 0; for (const k in stats.miss) stats.miss[k] = 0; stats.aim.seen = stats.aim.go = stats.aim.hit = 0;
  };
  // ---- per-car crossing detection + teleport ----
  const cd = new Map(), prevA = new Map(); let clock = 0, humT = 0;
  let fwx = 0, fwz = 0; // road direction at the exit being tested (clearAt looks 10 m ahead for obstacles)
  const clearAt = (x, z, car) => {
    for (const c of cars) if (c !== car && Math.hypot(c.x - x, c.z - z) < 5) return false;
    for (const c of ctx.crit) if (c.active && Math.hypot(c.x - x, c.z - z) < c.R + 3) return false;
    for (const o of api.obstacles) if (!o.off && (Math.hypot(o.x - x, o.z - z) < o.radius + 2.5 || Math.hypot(o.x - (x + fwx * 10), o.z - (z + fwz * 10)) < o.radius + 2)) return false;
    return true;
  };
  const teleport = (car, p, latOff, fx) => {
    const en = p.en, ex = p.ex;
    // exit candidates: same lateral offset just past the exit arch, then shifted sideways / further on if someone is there
    const cands = [[2, latOff], [2, -latOff], [2, latOff > 0 ? latOff - 3 : latOff + 3], [8, latOff], [8, -latOff], [14, 0]];
    let s = null, lat = 0;
    for (const [fw, lo] of cands) {
      const ss = trackSample(ex.t + fw / LEN), l = Math.max(-HW + 2, Math.min(HW - 2, ex.lat + Math.max(-2.6, Math.min(2.6, lo)))), x = ss.x - ss.dz * l, z = ss.z + ss.dx * l;
      fwx = ss.dx; fwz = ss.dz;
      if (clearAt(x, z, car)) { s = ss; lat = l; break; }
    }
    if (!s) return false; // every exit spot is taken this instant: the car simply drives through
    const x = s.x - s.dz * lat, z = s.z + s.dx * lat, roadIn = en.y, roadOut = s.y;
    const dYaw = (car.angle - en.yaw), newAngle = Math.atan2(s.dx, s.dz) + dYaw, d = newAngle - car.angle, cs = Math.cos(d), sn = Math.sin(d);
    // keep the speed and the heading relative to the road (velocity turns with the car), and the height above the road
    const vx = car.vx * cs + car.vz * sn, vz = car.vz * cs - car.vx * sn;
    car.vx = vx; car.vz = vz; car.y = roadOut + Math.max(0, car.y - roadIn);
    if (!car.airborne) car.vy = 0;
    // v6.11 shared helper: moves the car + mesh, credits exactly the distance jumped (prog / lastT / lastGoodT), clears the
    // off-track and stuck timers, snaps the player's camera and opens the no-overtake-points window. Returns metres gained.
    { const a = aim.get(car); if (a && a.go && a.id === p.id) stats.aim.hit++; }
    const gained = fx.teleport(car, x, z, newAngle);
    cd.set(car, clock + P.cooldown); prevA.delete(car); aim.delete(car);
    const nt = trackQuery(car.x, car.z).t;
    stats.n++; stats.log.push({ name: car.name, k: p.k, gain: Math.round(gained), t0: en.t, t1: nt }); if (stats.log.length > 200) stats.log.shift();
    const col = P.colors[p.k];
    ctx.burst.spawnDrops(en.x, en.y + 2, en.z, en.y, 40, [col, 0xffffff], 7, 4); ctx.burst.spawnGas(en.x, en.y + 2.5, en.z, 2, col);
    ctx.burst.spawnDrops(car.x, car.y + 1.5, car.z, roadOut, 50, [col, 0xffffff], 8, 5); ctx.burst.spawnGas(car.x, car.y + 2, car.z, 3, col);
    const Pl = fx.player;
    if (car.isPlayer || (Pl && (Math.hypot(Pl.x - en.x, Pl.z - en.z) < 50 || Math.hypot(Pl.x - car.x, Pl.z - car.z) < 50))) fx.cue('alnPortal');
    if (car.isPlayer) { fx.toast(car, P.names[p.k] + ' PORTAL  +' + Math.round(gained) + ' m', P.css[p.k]); fx.score(car, P.score, P.names[p.k] + ' PORTAL', P.css[p.k]); }
    return true;
  };
  // rivals aim for a gate sometimes: when an open entry lies 25–150 m ahead within reach of its lane, a rival decides once
  // per gate (P_AIM) whether to go for it; if so its lane target (the classic AI's own aiLane) is held on the arch until it
  // passes or the gate closes. The AI keeps steering itself (and still dodges obstacles first).
  const aim = new Map(); // car -> { id: pair spawn id, go: bool, prevLane }
  const steerRivals = (cs) => {
    for (const car of cs) {
      if (car.isPlayer || car.finished || car.aiLane === undefined || (car.rlAlgo && car.rlAlgo !== 'classic')) continue;
      const a = aim.get(car);
      // a rival that decided to go for a gate stays lined up until it is through (or the gate closes)
      if (a && a.go) {
        const p = pairs.find((q) => q.id === a.id && q.state !== 'off' && q.en);
        const along = p ? (car.x - p.en.x) * p.en.dx + (car.z - p.en.z) * p.en.dz : 1;
        if (p && along < 1) { // lane target on the arch, corrected by how far off the car actually runs (it lags on curves)
          const off = (car.x - p.en.x) * p.en.rx + (car.z - p.en.z) * p.en.rz, k = along > -60 ? 0.9 : 0.3;
          car.aiLane = Math.max(-HW + 2.5, Math.min(HW - 2.5, p.en.lat - off * k)); continue;
        }
        if (a.prevLane != null && !(along < 1)) car.aiLane = a.prevLane;
        aim.delete(car);
      }
      // otherwise: is an open entry 25–150 m ahead within reach of its lane? decide once per gate
      let tp = null, best = -1e9;
      for (const p of pairs) {
        if (p.state === 'off' || p.fade < 0.5) continue;
        const en = p.en, rx = car.x - en.x, rz = car.z - en.z, along = rx * en.dx + rz * en.dz, lat = rx * en.rx + rz * en.rz;
        if (along < -150 || along > -25 || Math.abs(lat) > P.aimReach) continue;
        if (along > best) { best = along; tp = p; }
      }
      if (!tp) continue;
      const b = aim.get(car);
      if (b && b.id === tp.id) continue; // already decided (not going)
      const go = rnd() < P.aimP; aim.set(car, { id: tp.id, go, prevLane: car.aiLane }); stats.aim.seen++; if (go) stats.aim.go++;
    }
  };
  const step = (dt, cs, fx) => {
    cars = cs;
    if (!enabled) return;
    steerRivals(cs);
    for (const car of cs) {
      if (!car || car.finished || car.penaltyT > 0 || car.held || (cd.get(car) || 0) > clock) { prevA.delete(car); continue; }
      let pa = prevA.get(car); if (!pa) { pa = new Float32Array(NP).fill(NaN); prevA.set(car, pa); }
      for (const p of pairs) {
        if (p.state === 'off' || p.fade < 0.35) { pa[p.k] = NaN; continue; }
        const en = p.en, rx = car.x - en.x, rz = car.z - en.z, along = rx * en.dx + rz * en.dz, lat = rx * en.rx + rz * en.rz;
        const prev = pa[p.k]; pa[p.k] = along;
        if (!(prev < 0) || along < 0 || along > 8) continue;                            // must cross the arch plane going forwards
        if (Math.abs(lat) > P.open) { stats.miss.open++; continue; }                     // through the opening...
        if (car.y - en.y > P.CY + P.R - 1.2) { stats.miss.high++; continue; }           // ...not over the top
        if (car.vx * en.dx + car.vz * en.dz < 2) { stats.miss.slow++; continue; }
        if (teleport(car, p, lat, fx)) break;
        stats.miss.noExit++;
      }
    }
    // the hum: when the player is near an open entry arch
    humT -= dt; const Pl = fx.player;
    if (Pl && humT <= 0) {
      let best = 1e9; for (const p of pairs) if (p.state !== 'off' && p.fade > 0.5) best = Math.min(best, Math.hypot(Pl.x - p.en.x, Pl.z - p.en.z));
      if (best < 90) { fx.cue('alnHum' + (best < 30 ? 3 : best < 60 ? 2 : 1)); humT = 1.1; } else humT = 0.5;
    }
  };
  const update = (dt, time) => {
    clock += dt;
    const focus = ctx.getFocus();
    for (const p of pairs) {
      if (p.state === 'off') { p.timer -= dt; if (p.timer <= 0) spawn(p); continue; }
      if (p.state === 'in') { p.fade = Math.min(1, p.fade + dt / P.fade); if (p.fade >= 1) p.state = 'on'; }
      else if (p.state === 'on') {
        p.life -= dt;
        if (p.life <= 0) {
          // never close an arch the player is about to reach (up to 4 s extra)
          let near = false; if (focus && p.extra < 4) { const rx = focus.x - p.en.x, rz = focus.z - p.en.z, along = rx * p.en.dx + rz * p.en.dz; near = along < 0 && along > -110 && Math.abs(rx * p.en.rx + rz * p.en.rz) < HW + 4; }
          if (near) p.extra += dt; else p.state = 'out';
        }
      } else if (p.state === 'out') { p.fade = Math.max(0, p.fade - dt / P.fade); if (p.fade <= 0) { p.state = 'off'; p.timer = P.gap[0] + rnd() * (P.gap[1] - P.gap[0]); p.en = p.ex = null; syncTs(); } }
    }
    // draw
    let pi = 0;
    for (const p of pairs) for (let e = 0; e < 2; e++, pi++) {
      const i = p.k * 2 + e, g = p.state === 'off' ? null : (e ? p.ex : p.en);
      if (!g) { ringIM.setMatrixAt(i, Z4); horIM.setMatrixAt(i, Z4); glowIM.setMatrixAt(i, Z4); beamIM.setMatrixAt(i, Z4); for (let j = 0; j < PPG; j++) ptPos[(i * PPG + j) * 3 + 1] = -9999; continue; }
      const f = p.fade, rise = (1 - f) * (P.R + P.CY + 0.5), sc = e ? 0.9 : 1;
      scAln_E.set(0, g.yaw, 0, 'YXZ'); scAln_Q.setFromEuler(scAln_E);
      ringIM.setMatrixAt(i, M4.compose(scAln_P.set(g.x, g.y - rise, g.z), scAln_Q, scAln_S.set(sc, sc, sc)));
      horIM.setMatrixAt(i, M4.compose(scAln_P.set(g.x, g.y + P.CY * sc - rise, g.z), scAln_Q, scAln_S.set(sc, sc, sc)));
      iP.setX(i, f * (e ? 0.75 : 1));
      glowIM.setMatrixAt(i, M4.compose(scAln_P.set(g.x, g.y + 0.06, g.z), scAln_Q, scAln_S.set(1, 1, 1)));
      glowIM.setColorAt(i, tmpC.set(P.colors[p.k]).multiplyScalar(f * (0.75 + 0.25 * Math.sin(time * 5 + i))));
      beamIM.setMatrixAt(i, M4.compose(scAln_P.set(g.x, g.y + P.CY + P.R * sc - 0.3 - rise, g.z), scAln_Q, scAln_S.set(1, 1, 1)));
      beamIM.setColorAt(i, tmpC.set(P.colors[p.k]).multiplyScalar(f * (e ? 0.55 : 0.8)));
      // particles: drawn into the entry, streaming out of the exit
      tmpC.set(P.colors[p.k]);
      for (let j = 0; j < PPG; j++) {
        let u = (time * 0.55 + j / PPG) % 1; if (e) u = 1 - u;
        const r = 0.3 + (P.R + 1.2) * (1 - u) * sc, a = j * 2.39996 + u * 5 * (e ? -1 : 1), off = (e ? 1 : -1) * (1 - u) * 4;
        const lx = Math.cos(a) * r, ly = Math.max(0.2, P.CY * sc + Math.sin(a) * r) - rise, o = (i * PPG + j) * 3;
        ptPos[o] = g.x + g.rx * lx + g.dx * off; ptPos[o + 1] = g.y + ly; ptPos[o + 2] = g.z + g.rz * lx + g.dz * off;
        const b = f * Math.sin(u * Math.PI) * 1.2; ptCol[o] = tmpC.r * b; ptCol[o + 1] = tmpC.g * b; ptCol[o + 2] = tmpC.b * b;
      }
    }
    ringIM.instanceMatrix.needsUpdate = horIM.instanceMatrix.needsUpdate = glowIM.instanceMatrix.needsUpdate = beamIM.instanceMatrix.needsUpdate = true;
    glowIM.instanceColor.needsUpdate = beamIM.instanceColor.needsUpdate = true; iP.needsUpdate = true;
    ptG.attributes.position.needsUpdate = ptG.attributes.color.needsUpdate = true;
  };
  reset();
  return { step, update, reset, pairs, stats, why, get enabled() { return enabled; }, set enabled(v) { enabled = !!v; if (!enabled) { for (const p of pairs) { p.state = 'off'; p.timer = 1e9; p.en = p.ex = null; } syncTs(); } }, okAt };
}
