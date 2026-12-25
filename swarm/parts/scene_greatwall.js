// scene_greatwall.js (v6.7): crashables for the built-in "Great Wall" map: terracotta-warrior statues, red lantern racks,
// porcelain vase stands and firework crates. With nitro you smash through at full speed (+50, a type-specific burst and
// sound); without nitro it still breaks (never blocks) but the car keeps only 60% of its speed. Broken ones re-form
// >= 12 s later, > 120 m from the player. Everything is private (scGw_ / SCGW_); public effect: worldExtendScene('greatwall').

const SCGW_E = new THREE.Euler(), SCGW_Q = new THREE.Quaternion(), SCGW_P = new THREE.Vector3(), SCGW_S = new THREE.Vector3();
const SCGW_KINDS = [
  { name: 'TERRACOTTA WARRIORS', label: 'SHATTERED THE TERRACOTTA WARRIORS', color: '#e8a070', R: 1.9, n: 4, sc: 1.15, rough: 0.9 },
  { name: 'LANTERN RACK', label: 'LANTERN RACK DOWN', color: '#ff7060', R: 1.9, n: 4, sc: 1.1, rough: 0.7 },
  { name: 'PORCELAIN VASES', label: 'SMASHED THE PORCELAIN', color: '#a8c8ff', R: 1.8, n: 3, sc: 1.2, rough: 0.22 },
  { name: 'FIREWORK CRATES', label: 'FIREWORKS!', color: '#ffd24a', R: 1.8, n: 3, sc: 1.2, rough: 0.8 },
];

function scGw_rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function scGw_mat(x, y, z, rx, ry, rz, sx, sy, sz) {
  SCGW_E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); SCGW_Q.setFromEuler(SCGW_E);
  return new THREE.Matrix4().compose(SCGW_P.set(x, y, z), SCGW_Q, SCGW_S.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz));
}
// merge parts {g, m, c (hex | fn(x,y,z)), gl (glow 0..2 | fn)} -> flat-shaded non-indexed geometry with colour + aGl glow
function scGw_merge(parts) {
  let cnt = 0;
  const gs = parts.map((p) => { const g = p.g.index ? p.g.toNonIndexed() : p.g; cnt += g.attributes.position.count; return g; });
  const P = new Float32Array(cnt * 3), N = new Float32Array(cnt * 3), C = new Float32Array(cnt * 3), G = new Float32Array(cnt);
  const v = new THREE.Vector3(), col = new THREE.Color(), I4 = new THREE.Matrix4();
  let o = 0;
  parts.forEach((p, k) => {
    const g = gs[k], m = p.m || I4, pa = g.attributes.position, base = o, n = pa.count - pa.count % 3;
    for (let i = 0; i < n; i++, o++) { v.fromBufferAttribute(pa, i).applyMatrix4(m); P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z; }
    if (typeof p.c !== 'function') col.set(p.c == null ? 0xffffff : p.c);
    for (let i = base; i < o; i += 3) {
      const a = i * 3, b = a + 3, c = a + 6;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2];
      let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const cx = (P[a] + P[b] + P[c]) / 3, cy = (P[a + 1] + P[b + 1] + P[c + 1]) / 3, cz = (P[a + 2] + P[b + 2] + P[c + 2]) / 3;
      if (typeof p.c === 'function') col.set(p.c(cx, cy, cz));
      const gl = typeof p.gl === 'function' ? p.gl(cx, cy, cz) : (p.gl || 0);
      for (let j = 0; j < 3; j++) { N[a + j * 3] = nx; N[a + j * 3 + 1] = ny; N[a + j * 3 + 2] = nz; C[a + j * 3] = col.r; C[a + j * 3 + 1] = col.g; C[a + j * 3 + 2] = col.b; G[i + j] = gl; }
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3)); out.setAttribute('aGl', new THREE.BufferAttribute(G, 1));
  out.computeBoundingSphere();
  return out;
}
// vertex glow: emissive += vertex colour * aGl (+ per-instance iGl if the geometry has it), flickering slightly
const SCGW_U = { value: 0 };
function scGw_glowMat(mat, key, inst) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = SCGW_U;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;\nattribute float aGl;\n' + (inst ? 'attribute float iGl;\n' : '') + 'varying float vGl;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph = 0.0;\n#ifdef USE_INSTANCING\n ph = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.3;\n#endif\nvGl = (aGl' + (inst ? ' + iGl' : '') + ') * (0.88 + 0.12 * sin(uT * 7.0 + ph + position.y * 3.0));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGl;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGl;');
  };
  mat.customProgramCacheKey = () => 'scGw_' + key;
  return mat;
}
function scGw_cyl(L, r0, r1, h, x, y, z, rx, ry, rz, c, seg, gl) { const g = new THREE.CylinderGeometry(r0, r1, h, seg || 8); g.translate(0, h / 2, 0); L.push({ g, m: scGw_mat(x, y, z, rx, ry, rz), c, gl }); }
function scGw_box(L, w, h, d, x, y, z, ry, c, gl) { L.push({ g: new THREE.BoxGeometry(w, h, d), m: scGw_mat(x, y, z, 0, ry || 0, 0), c, gl }); }
function scGw_sph(L, rx, ry, rz, x, y, z, c, seg, gl) { L.push({ g: new THREE.SphereGeometry(1, seg || 10, Math.max(5, ((seg || 10) * 0.7) | 0)), m: scGw_mat(x, y, z, 0, 0, 0, rx, ry, rz), c, gl }); }

// ---------- crashable geometry (origin on the road, z = towards oncoming cars after the yaw) ----------
function scGw_geos() {
  const out = [];
  { // two terracotta warriors standing to attention on a stone plinth (hands clasped, no arms carried)
    const L = [], clay = (x, y, z) => { const n = Math.sin(x * 23 + y * 17) * Math.sin(z * 19 - y * 11); return n > 0.55 ? 0x8a5a3c : (n < -0.6 ? 0xb88a64 : 0xa8724e); };
    const armour = (x, y, z) => (Math.abs(((y * 7.5) % 1) - 0.5) < 0.12 ? 0x6e4630 : clay(x, y, z));
    scGw_box(L, 3.3, 0.32, 1.5, 0, 0.16, 0, 0, 0x8c877c);
    for (const sx of [-0.82, 0.82]) {
      scGw_cyl(L, 0.42, 0.33, 1.05, sx, 0.32, 0, 0, 0, 0, clay, 10);                  // robe / legs
      scGw_box(L, 0.74, 0.78, 0.46, sx, 1.75, 0, 0, armour);                            // armoured torso
      scGw_sph(L, 0.42, 0.16, 0.27, sx, 2.16, 0, clay, 8);                              // shoulders
      for (const sd of [-1, 1]) { scGw_cyl(L, 0.1, 0.09, 0.75, sx + sd * 0.42, 1.38, 0.05, 0.25, 0, sd * 0.12, clay, 6); }
      scGw_sph(L, 0.17, 0.12, 0.14, sx, 1.42, 0.28, clay, 6);                          // clasped hands
      scGw_cyl(L, 0.1, 0.11, 0.18, sx, 2.2, 0, 0, 0, 0, clay, 6);                       // neck
      scGw_sph(L, 0.2, 0.24, 0.21, sx, 2.52, 0.02, clay, 10);                            // head
      scGw_sph(L, 0.11, 0.1, 0.11, sx + 0.08, 2.8, -0.04, 0x6e4630, 6);                 // top-knot
      scGw_box(L, 0.08, 0.03, 0.02, sx, 2.5, 0.21, 0, 0x4a2e1e);                         // brows
    }
    out.push(scGw_merge(L));
  }
  { // red lacquered rack with four glowing paper lanterns, gold caps and tassels
    const L = [], red = 0x9a2018, gold = 0xe8b030;
    for (const sx of [-1.45, 1.45]) { scGw_cyl(L, 0.1, 0.12, 3.3, sx, 0, 0, 0, 0, 0, red, 8); scGw_box(L, 0.6, 0.12, 0.6, sx, 0.06, 0, 0, 0x3a1810); }
    scGw_box(L, 3.4, 0.16, 0.18, 0, 3.25, 0, 0, red); scGw_box(L, 3.7, 0.1, 0.24, 0, 3.4, 0, 0, gold, 0.2);
    const lp = [[0.01, 0], [0.32, 0.06], [0.45, 0.3], [0.48, 0.55], [0.42, 0.8], [0.3, 0.95], [0.01, 1.0]].map(p => new THREE.Vector2(p[0], p[1]));
    for (const x of [-1.05, -0.35, 0.35, 1.05]) {
      const y = 1.75 + (Math.abs(x) > 0.5 ? 0.15 : 0);
      scGw_cyl(L, 0.015, 0.015, 3.25 - y - 1.05, x, y + 1.05, 0, 0, 0, 0, 0x2a1a10, 4);
      L.push({ g: new THREE.LatheGeometry(lp, 12), m: scGw_mat(x, y, 0, 0, 0, 0, 1, 1.05, 1), c: (cx, cy) => (Math.abs(((cy - y) * 8) % 1 - 0.5) < 0.08 ? 0xa01810 : 0xe0301c), gl: 1.25 });
      scGw_cyl(L, 0.2, 0.2, 0.08, x, y + 1.02, 0, 0, 0, 0, gold, 10, 0.3); scGw_cyl(L, 0.2, 0.2, 0.08, x, y - 0.06, 0, 0, 0, 0, gold, 10, 0.3);
      scGw_cyl(L, 0.05, 0.02, 0.45, x, y - 0.5, 0, 0, 0, 0, 0xffc040, 5, 0.4);              // tassel
    }
    out.push(scGw_merge(L));
  }
  { // blue-and-white porcelain vases on a rosewood stand
    const L = [], wood = 0x3a1c12;
    const blue = (x, y, z) => { const a = Math.atan2(x, z), yy = y % 1.6; if (Math.abs(yy - 0.35) < 0.04 || Math.abs(yy - 1.0) < 0.035) return 0x1c3a8a; return (Math.sin(a * 6 + yy * 9) * Math.sin(yy * 14 - a * 3) > 0.35 ? 0x2448a8 : 0xf2f4f8); };
    scGw_box(L, 3.0, 0.14, 1.2, 0, 0.5, 0, 0, wood); scGw_box(L, 2.8, 0.06, 1.0, 0, 0.12, 0, 0, wood);
    for (const [x, z] of [[-1.3, 0.45], [1.3, 0.45], [-1.3, -0.45], [1.3, -0.45]]) scGw_box(L, 0.12, 0.5, 0.12, x, 0.28, z, 0, wood);
    const vp = [[0.01, 0], [0.28, 0.02], [0.42, 0.25], [0.5, 0.6], [0.42, 0.95], [0.2, 1.2], [0.17, 1.4], [0.25, 1.52]].map(p => new THREE.Vector2(p[0], p[1]));
    for (const [x, z, s] of [[-0.85, 0, 1.0], [0.05, 0.08, 1.15], [0.95, -0.04, 0.95], [-0.4, 0, 0.65], [0.55, 0.02, 0.6]]) {
      const y = s < 0.8 ? 0.57 + 1.65 : 0.57; L.push({ g: new THREE.LatheGeometry(vp, 14), m: scGw_mat(x, y, z, 0, x, 0, s, s, s), c: (cx, cy, cz) => blue(cx - x, (cy - y) / s, cz - z), gl: 0.05 });
    }
    scGw_box(L, 1.6, 0.1, 0.7, 0.07, 2.2, 0.03, 0, wood); // little shelf on top
    out.push(scGw_merge(L));
  }
  { // stacked red firework crates with gold bands, rockets bristling from the top, glowing fuses
    const L = [], red = 0xc0201a, gold = 0xe8b030;
    for (const [x, y, z, s, a] of [[-0.75, 0.55, 0, 1.1, 0.05], [0.75, 0.55, 0.05, 1.1, -0.1], [0, 1.6, 0, 1.0, 0.25]]) {
      L.push({ g: new THREE.BoxGeometry(s, s, s), m: scGw_mat(x, y, z, 0, a, 0), c: (cx, cy) => (Math.abs(cy - y) > s * 0.36 ? gold : red) });
      L.push({ g: new THREE.CylinderGeometry(s * 0.22, s * 0.22, 0.02, 14).rotateX(Math.PI / 2), m: scGw_mat(x + Math.sin(a) * s * 0.51, y, z + Math.cos(a) * s * 0.51, 0, a, 0), c: gold, gl: 0.3 });
    }
    const rr = scGw_rng(9);
    for (let k = 0; k < 9; k++) {
      const x = (rr() - 0.5) * 0.8, z = (rr() - 0.5) * 0.7, tilt = (rr() - 0.5) * 0.4, h = 0.6 + rr() * 0.5, c = [0xd8281c, 0xf0c030, 0x2a8a4a, 0x2a50c0][k % 4];
      scGw_cyl(L, 0.07, 0.07, h, x, 2.1, z, tilt, 0, tilt * 0.5, c, 6);
      L.push({ g: new THREE.ConeGeometry(0.1, 0.22, 6), m: scGw_mat(x + Math.sin(tilt * 0.5) * -h, 2.1 + h + 0.1, z + Math.sin(tilt) * h, tilt, 0, tilt * 0.5), c: 0xf0e0c0 });
    }
    for (const [x, z] of [[-0.75, 0.56], [0.75, 0.6], [0.1, 0.52]]) scGw_sph(L, 0.08, 0.08, 0.08, x, 0.9 + (x === 0.1 ? 1.0 : 0), z, 0xff9a20, 6, 2.0); // lit fuses
    out.push(scGw_merge(L));
  }
  return out;
}

// ================= build =================
function scGw_build(root, api) {
  const { trackSample, trackQuery, TRACK } = api;
  const HW = TRACK.halfWidth, LEN = TRACK.length, rnd = scGw_rng(20261225), colliders = [], items = [], pending = [];
  const F = (t, lat) => { const s = trackSample(t); return { x: s.x - s.dz * lat, z: s.z + s.dx * lat, y: s.y, a: Math.atan2(s.dx, s.dz) }; };
  // gate arches built by the landmarks (extruded shapes over the road): keep crashables out from under them
  const gates = []; root.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'ExtrudeGeometry') { const q = trackQuery(o.position.x, o.position.z); if (q.dist < 6) gates.push(q.t); } });
  const crests = (api.layout.crests || []).map(c => c[0]), obs = api.obstacles.map(ob => { const q = trackQuery(ob.x, ob.z); return { t: q.t, lat: q.lateral }; });
  const dT = (a, b) => Math.abs(((a - b + 1.5) % 1) - 0.5) * LEN;
  const NS = Math.round(LEN / 2), valid = [];
  const blind = (t) => { const ty = trackSample(t).y + 1.8; for (const d of [35, 60, 85]) { const t0 = t - d / LEN, ey = trackSample(t0).y + 2.4; for (let k = 1; k < d / 3; k++) { const u = k * 3 / d; if (trackSample(t0 + u * d / LEN).y > ey + (ty - ey) * u) return true; } } return false; };
  for (let i = 0; i < NS; i++) {
    const t = i / NS; let ok = t > 0.05 && t < 0.965;
    for (const c of crests) if (t > c - 0.012 && t < c + 0.04) ok = false;                         // jump take-off / landing
    for (const z of api.zones) if (t > z.t0 - (z.type === 'nitro' ? 0.004 : 0.012) && t < z.t1 + 0.004) ok = false;
    for (const b of obs) if (dT(b.t, t) < 14) ok = false;
    for (const g of gates) if (dT(g, t) < 16) ok = false;
    if (ok && blind(t)) ok = false;
    if (ok) valid.push(t);
  }
  const spaced = (it, t) => items.every(b => b === it || !b.active || dT(b.t, t) >= 36);
  const geos = scGw_geos(), ims = [];
  SCGW_KINDS.forEach((k, ki) => {
    const mat = scGw_glowMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: k.rough, metalness: ki === 2 ? 0.05 : 0 }), 'k' + ki, false);
    const im = new THREE.InstancedMesh(geos[ki], mat, k.n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = true; root.add(im); ims.push(im);
    for (let i = 0; i < k.n; i++) {
      const it = { kind: ki, idx: i, active: false, timer: 0, t: 0, lat: 0, x: 0, y: 0, z: 0, yaw: 0, pop: 1, ph: rnd() * 6, px: 0, pz: 0 };
      it.col = { kind: 'circle', x: 1e7, z: 1e7, r: k.R, top: -999, moving: true, smash: (car) => {
        if (!it.active) return true;
        it.active = false; it.timer = 12 + rnd() * 6; it.col.top = -999; it.col.x = 1e7;
        const nitro = car.nitroT > 0;
        if (!nitro) { car.vx *= 0.6; car.vz *= 0.6; car.speed *= 0.6; } // it breaks anyway, but costs 40% of the speed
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
      // one side only; beside a standard obstacle it stands on the obstacle's side, further out, so the other half stays open
      const ob = obs.find(b => dT(b.t, t) < 30), sd = ob ? Math.sign(ob.lat) || 1 : (rnd() < 0.5 ? -1 : 1);
      const R = SCGW_KINDS[it.kind].R, lat = ob ? sd * (HW - R - 0.7) : sd * (3 + R + rnd() * (HW - 4.2 - 2 * R));
      const f = F(t, lat);
      Object.assign(it, { t, lat, x: f.x, y: f.y + 0.03, z: f.z, yaw: f.a + Math.PI + (rnd() - 0.5) * 0.5, active: true, pop: first ? 1 : 0 });
      it.col.x = f.x; it.col.z = f.z; it.col.top = f.y + 3.8;
      return;
    }
    it.timer = 2;
  };

  // ---- debris: shards / lanterns (instanced, per-instance glow), bits (points), sparks + fireworks (additive points), dust (sprites) ----
  const chG = (() => { const g = new THREE.IcosahedronGeometry(0.4, 0), p = g.attributes.position, r = scGw_rng(4); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.7 + r() * 0.6), p.getY(i) * (0.7 + r() * 0.6), p.getZ(i) * (0.7 + r() * 0.6)); return scGw_merge([{ g, c: 0xffffff }]); })();
  const CH = 120, chGl = new THREE.InstancedBufferAttribute(new Float32Array(CH), 1); chGl.setUsage(THREE.DynamicDrawUsage); chG.setAttribute('iGl', chGl);
  const chIM = new THREE.InstancedMesh(chG, scGw_glowMat(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), 'chunk', true), CH), ch = [];
  chIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); chIM.frustumCulled = false; root.add(chIM);
  const col3 = new THREE.Color(), M4 = new THREE.Matrix4(), Z4 = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < CH; i++) { ch.push({ life: 0 }); chIM.setMatrixAt(i, Z4); chIM.setColorAt(i, col3.set(0xffffff)); }
  let chN = 0;
  const mkPts = (n, size, additive) => {
    const pos = new Float32Array(n * 3), colr = new Float32Array(n * 3), st = [];
    for (let i = 0; i < n; i++) { st.push({ life: 0 }); pos[i * 3 + 1] = -9999; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 3));
    const m = additive ? new THREE.PointsMaterial({ size, vertexColors: true, map: api.glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) : new THREE.PointsMaterial({ size, vertexColors: true });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; root.add(pts);
    return { pos, colr, st, g, n, next: 0 };
  };
  const bits = mkPts(360, 0.2, false), sparks = mkPts(1100, 0.9, true);
  const puffTex = api.glowTex('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'), puffs = [];
  for (let i = 0; i < 8; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false })); sp.visible = false; root.add(sp); puffs.push({ sp, life: 0, max: 1, s0: 1, s1: 1 }); }
  let pN = 0;
  const chunk = (it, colr, sx, sy, sz, spd, up, dy, glow) => {
    const c = ch[chN], i = chN; chN = (chN + 1) % CH; const a = rnd() * 6.283, v = spd * (0.35 + rnd() * 0.8);
    Object.assign(c, { life: 2 + rnd() * 1.5, x: it.x, y: it.y + (dy || 1), z: it.z, gy: it.y, vx: Math.cos(a) * v + it.px, vz: Math.sin(a) * v + it.pz, vy: up * (0.4 + rnd()), rx: rnd() * 6, ry: rnd() * 6, wx: (rnd() - 0.5) * 12, wz: (rnd() - 0.5) * 12, sx, sy, sz, glow: glow || 0 });
    chIM.setColorAt(i, col3.set(colr)); chIM.instanceColor.needsUpdate = true;
  };
  const emit = (S, x, y, z, vx, vy, vz, colr, life, kind, gy) => {
    const i = S.next, s = S.st[i]; S.next = (S.next + 1) % S.n;
    Object.assign(s, { life, max: life, vx, vy, vz, kind: kind || 0, gy: gy == null ? -9999 : gy, r: 0, g: 0, b: 0, tr: 0 });
    col3.set(colr); s.r = col3.r; s.g = col3.g; s.b = col3.b;
    S.pos[i * 3] = x; S.pos[i * 3 + 1] = y; S.pos[i * 3 + 2] = z; S.colr[i * 3] = s.r; S.colr[i * 3 + 1] = s.g; S.colr[i * 3 + 2] = s.b;
  };
  const spray = (S, it, n, cols, spd, up, dy, life, ground) => {
    for (let k = 0; k < n; k++) { const a = rnd() * 6.283, v = spd * rnd(); emit(S, it.x + (rnd() - 0.5), it.y + (dy || 1) * rnd(), it.z + (rnd() - 0.5), Math.cos(a) * v + it.px * 0.5, up * (0.2 + rnd()), Math.sin(a) * v + it.pz * 0.5, cols[k % cols.length], life * (0.6 + rnd() * 0.8), 0, ground ? it.y : null); }
  };
  const puff = (it, colr, s0, s1, life, dy) => { const p = puffs[pN]; pN = (pN + 1) % puffs.length; p.sp.material.color.set(colr); p.sp.position.set(it.x, it.y + (dy || 1.2), it.z); Object.assign(p, { life, max: life, s0, s1 }); p.sp.visible = true; };
  const FW = [0xff3a2a, 0xffd040, 0x40ff80, 0x50a0ff, 0xffffff, 0xff60d0];
  const burst = (it, car, nitro) => {
    const sp = Math.hypot(car.vx, car.vz) || 1; it.px = car.vx / sp * Math.min(12, sp * 0.3); it.pz = car.vz / sp * Math.min(12, sp * 0.3);
    const k = nitro ? 1 : 0.7;
    if (it.kind === 0) { // terracotta: clay shards, two heads bouncing, plinth chunks, ochre dust
      for (let j = 0; j < 22 * k; j++) chunk(it, [0xa8724e, 0x8a5a3c, 0xb88a64][j % 3], 0.55 + rnd() * 0.5, 0.2 + rnd() * 0.3, 0.45 + rnd() * 0.5, 8, 6, 1.6);
      for (let j = 0; j < 2; j++) chunk(it, 0xa8724e, 0.5, 0.6, 0.52, 6, 9, 2.5);
      for (let j = 0; j < 4; j++) chunk(it, 0x8c877c, 1.0, 0.5, 0.8, 4, 3, 0.3);
      spray(bits, it, 90, [0xa8724e, 0x6e4630, 0xc89a74], 6, 4, 2, 1.4, true); puff(it, 0xc8a078, 3, 10, 1.6, 1.6); puff(it, 0xa88060, 2, 7, 1.3, 2.4);
    } else if (it.kind === 1) { // lanterns: the glowing lanterns fly, paper shreds, sparks, lacquered splinters
      for (let j = 0; j < 4; j++) chunk(it, 0xe0301c, 0.95, 1.15, 0.95, 7, 9, 2, 1.3);
      for (let j = 0; j < 8 * k; j++) chunk(it, j % 2 ? 0x9a2018 : 0xe8b030, 0.18, 0.18, 1.5, 8, 6, 1.6);
      spray(bits, it, 110, [0xe0301c, 0xe8b030, 0xa01810], 7, 5, 2.5, 2.0, true);
      spray(sparks, it, 90, [0xffa030, 0xffd060, 0xff5020], 9, 6, 2, 0.9, false); puff(it, 0x6a5a50, 2, 7, 1.4, 2);
    } else if (it.kind === 2) { // porcelain: white and cobalt shards everywhere, a glitter of fragments
      for (let j = 0; j < 26 * k; j++) chunk(it, j % 3 ? 0xf2f4f8 : 0x2448a8, 0.5, 0.08, 0.4, 10, 6, 1.4);
      for (let j = 0; j < 4; j++) chunk(it, 0x3a1c12, 0.22, 0.2, 1.6, 6, 5, 0.6);
      spray(bits, it, 120, [0xf2f4f8, 0x2448a8, 0xd8e0f0], 9, 5, 2, 1.4, true);
      spray(sparks, it, 60, [0xd8e8ff, 0xffffff, 0x8ab0ff], 8, 5, 2, 0.6, false); puff(it, 0xf0f0f0, 2, 7, 1.0, 1.4);
    } else { // fireworks: crate shards, then rockets streak up and burst in colour
      for (let j = 0; j < 10 * k; j++) chunk(it, j % 3 ? 0xc0201a : 0xe8b030, 0.7, 0.12, 0.6, 8, 6, 1.4);
      spray(sparks, it, 50, [0xffa030, 0xffe080], 7, 5, 1.5, 0.7, false);
      const nr = nitro ? 7 : 5;
      for (let j = 0; j < nr; j++) { const a = rnd() * 6.283, s2 = 2 + rnd() * 3; emit(sparks, it.x, it.y + 2.2, it.z, Math.cos(a) * s2 + it.px * 0.3, 20 + rnd() * 9, Math.sin(a) * s2 + it.pz * 0.3, 0xffe8b0, 0.9 + rnd() * 0.5, 1); }
      puff(it, 0x8a8078, 2, 9, 1.8, 2);
    }
  };
  const fwPop = (x, y, z) => { // a firework shell bursting into a sphere of coloured sparks
    const c1 = FW[Math.floor(rnd() * FW.length)], c2 = FW[Math.floor(rnd() * FW.length)];
    for (let k = 0; k < 70; k++) { const u = rnd() * 2 - 1, a = rnd() * 6.283, r = Math.sqrt(1 - u * u), v = 9 + rnd() * 3; emit(sparks, x, y, z, Math.cos(a) * r * v, u * v + 2, Math.sin(a) * r * v, k % 3 ? c1 : c2, 1.1 + rnd() * 0.7, 2); }
  };
  let toastT = 0, stepAge = 9;
  const drain = (fx) => {
    while (pending.length) {
      const e = pending.shift(), K = SCGW_KINDS[e.it.kind];
      burst(e.it, e.car, e.nitro);
      if (!fx) continue;
      const P = fx.player, near = e.car.isPlayer || (P && Math.hypot(P.x - e.it.x, P.z - e.it.z) < 60);
      if (near) fx.cue('gwSmash' + e.it.kind);
      if (e.car.isPlayer) {
        if (e.nitro) fx.score(e.car, 50, K.label, K.color);
        else if (toastT <= 0) { toastT = 4; fx.toast(e.car, 'CRASHED THROUGH THE ' + K.name + ' - hit it on nitro for +50', '#ffd27a'); }
      }
    }
  };
  const updPts = (S, dt) => {
    let any = false;
    for (let i = 0; i < S.n; i++) {
      const s = S.st[i]; if (s.life <= 0) continue; any = true; s.life -= dt;
      const drag = s.kind === 2 ? 0.985 : 1, grav = s.kind === 1 ? 6 : (s.kind === 2 ? 7 : 20);
      s.vx *= drag; s.vz *= drag; s.vy = s.vy * drag - grav * dt;
      S.pos[i * 3] += s.vx * dt; S.pos[i * 3 + 1] += s.vy * dt; S.pos[i * 3 + 2] += s.vz * dt;
      if (S.pos[i * 3 + 1] < s.gy + 0.05) { S.pos[i * 3 + 1] = s.gy + 0.05; s.vy = 0; s.vx *= 0.5; s.vz *= 0.5; }
      if (s.kind === 1) { // rocket: leaves a trail, pops at the end of its climb
        s.tr -= dt; if (s.tr <= 0) { s.tr = 0.03; emit(S, S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2], (rnd() - 0.5), -1, (rnd() - 0.5), 0xffb050, 0.35, 0); }
        if (s.life <= 0 || s.vy < 2) { fwPop(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]); s.life = 0; }
      }
      const k = Math.max(0, Math.min(1, s.life / (s.max * 0.6))); // additive: fade = darken
      S.colr[i * 3] = s.r * k; S.colr[i * 3 + 1] = s.g * k; S.colr[i * 3 + 2] = s.b * k;
      if (s.life <= 0) S.pos[i * 3 + 1] = -9999;
    }
    if (any) { S.g.attributes.position.needsUpdate = true; S.g.attributes.color.needsUpdate = true; }
    return any;
  };
  const update = (dt, time, f) => {
    if (f) focus = f;
    SCGW_U.value = time;
    stepAge += dt; if (stepAge > 0.5 && pending.length) drain(null);
    for (const it of items) {
      const im = ims[it.kind];
      if (!it.active) { it.timer -= dt; if (it.timer <= 0) place(it, false); if (!it.active) { im.setMatrixAt(it.idx, Z4); continue; } }
      it.pop = Math.min(1, it.pop + dt * 1.5);
      const s = it.pop * SCGW_KINDS[it.kind].sc, sway = it.kind === 1 ? 0.03 * Math.sin(time * 1.7 + it.ph) : 0;
      SCGW_E.set(0, it.yaw, sway, 'YXZ'); SCGW_Q.setFromEuler(SCGW_E);
      im.setMatrixAt(it.idx, M4.compose(SCGW_P.set(it.x, it.y, it.z), SCGW_Q, SCGW_S.set(s, s, s)));
    }
    for (const im of ims) im.instanceMatrix.needsUpdate = true;
    let any = false;
    for (let i = 0; i < CH; i++) {
      const c = ch[i]; if (c.life <= 0) continue; any = true; c.life -= dt;
      if (c.y > c.gy + 0.1 || c.vy > 0) { c.vy -= 22 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.ry += c.wz * dt; }
      else { c.y = c.gy + 0.08; if (c.vy < -3) { c.vy = -c.vy * 0.3; c.vx *= 0.6; c.vz *= 0.6; } else { c.vy = 0; c.vx *= 0.88; c.vz *= 0.88; c.x += c.vx * dt; c.z += c.vz * dt; c.wx *= 0.8; c.wz *= 0.8; } }
      const k = Math.min(1, c.life / 0.5); SCGW_E.set(c.rx, c.ry, 0, 'YXZ'); SCGW_Q.setFromEuler(SCGW_E);
      chIM.setMatrixAt(i, c.life > 0 ? M4.compose(SCGW_P.set(c.x, c.y, c.z), SCGW_Q, SCGW_S.set(c.sx * k, c.sy * k, c.sz * k)) : Z4);
      chGl.setX(i, c.glow * k);
    }
    if (any) { chIM.instanceMatrix.needsUpdate = true; chGl.needsUpdate = true; }
    updPts(bits, dt); updPts(sparks, dt);
    for (const p of puffs) { if (p.life <= 0) continue; p.life -= dt; const u = 1 - p.life / p.max, s = p.s0 + (p.s1 - p.s0) * Math.sqrt(u); p.sp.scale.set(s, s, 1); p.sp.position.y += dt * 0.8; p.sp.material.opacity = 0.7 * (1 - u); if (p.life <= 0) p.sp.visible = false; }
  };
  const reset = () => {
    pending.length = 0; toastT = 0;
    for (const it of items) { it.active = false; it.col.x = 1e7; it.col.top = -999; }
    for (const it of items) place(it, true);
    for (let i = 0; i < CH; i++) { ch[i].life = 0; chIM.setMatrixAt(i, Z4); } chIM.instanceMatrix.needsUpdate = true;
    for (const S of [bits, sparks]) { for (let i = 0; i < S.n; i++) { S.st[i].life = 0; S.pos[i * 3 + 1] = -9999; } S.g.attributes.position.needsUpdate = true; }
    for (const p of puffs) { p.life = 0; p.sp.visible = false; }
  };
  reset();
  const crash = { items, valid, gates };
  return {
    colliders,
    update(dt, time, f) { update(dt, time, f); },
    step(dt, cars, fx) { stepAge = 0; toastT -= dt; drain(fx); },
    reset,
    crash,
  };
}

worldExtendScene('greatwall', { build: scGw_build });
