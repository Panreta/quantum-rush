// scene_heaven.js: "Heaven" — a white-marble, gold-edged road floating above an endless sea of clouds.
// Pearly gates at the start, a chicane, a long spiral climb round the north lobe up to a cloud island (summit ~66 m),
// then a long descending sweep down to the low southern straight. Floating islands with temples and colonnades,
// golden pillars, angels with flapping wings, rainbows, god rays. Zones: nitro = holy light, ice = cloud slick,
// water = mist pool. All identifiers are prefixed scHvn_ / SCHVN_.

const SCHVN_PTS = [[-150, 18, 120], [-150, 20, 30], [-92, 26, -50], [-110, 36, -125], [-60, 48, -215], [30, 58, -240],
  [110, 66, -180], [100, 60, -100], [68, 46, -30], [120, 30, 65], [160, 16, 160], [80, 6, 230], [-60, 8, 225], [-140, 14, 190]];
const SCHVN_HW = 12.5; // v6.1: slightly wider road (25 m) with balustrades along both edges

const SCHVN_LAYOUT = {
  halfWidth: SCHVN_HW,
  crests: [[0.600, 0.012, 3], [0.740, 0.014, 2.5]],
  zones: [
    { type: 'nitro', t0: 0.040, t1: 0.055, l0: -6, l1: 6 },
    { type: 'nitro', t0: 0.245, t1: 0.260, l0: -6, l1: 6 },
    { type: 'nitro', t0: 0.445, t1: 0.460, l0: -6, l1: 6 },
    { type: 'nitro', t0: 0.565, t1: 0.580, l0: -6, l1: 6 },
    { type: 'nitro', t0: 0.840, t1: 0.855, l0: -6, l1: 6 },
    { type: 'nitro', t0: 0.955, t1: 0.968, l0: -6, l1: 6 },
    { type: 'ice',   t0: 0.300, t1: 0.330, l0: -12.5, l1: 4 },
    { type: 'ice',   t0: 0.655, t1: 0.685, l0: -4, l1: 12.5 },
    { type: 'ice',   t0: 0.905, t1: 0.930, l0: -12.5, l1: 5 },
    { type: 'water', t0: 0.170, t1: 0.195, l0: -12.5, l1: 12.5 },
    { type: 'water', t0: 0.505, t1: 0.530, l0: -12.5, l1: 3 },
    { type: 'water', t0: 0.795, t1: 0.820, l0: -3, l1: 12.5 }
  ],
  obst: [[0.075, 7, 0], [0.110, -8, 1], [0.155, 6, 2], [0.225, -7, 0], [0.275, 8, 1], [0.345, -6, 2], [0.395, 8, 0],
    [0.425, -8, 1], [0.475, 6, 2], [0.545, -7, 0], [0.625, 8, 1], [0.700, -6, 2], [0.765, 7, 0], [0.870, -8, 1], [0.920, 8, 2]],
  cans: [[0.600, 0], [0.740, 0], [0.090, 0], [0.210, -3], [0.210, 3], [0.320, 5], [0.410, 0], [0.490, -3],
    [0.660, -5], [0.830, 3], [0.900, 0], [0.985, -3]],
  peaks: null, hs: 0.14, baseK: 0.4
};

// ---------- helpers ----------
function scHvn_rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// parts: [{ g: geometry, m: Matrix4, c: hex colour }] -> one non-indexed geometry with position/normal/color(/uv)
function scHvn_merge(parts, withUV) {
  let n = 0;
  const gs = parts.map(p => { const g = (p.g.index ? p.g.toNonIndexed() : p.g.clone()); g.applyMatrix4(p.m); n += g.attributes.position.count; return g; });
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = withUV ? new Float32Array(n * 2) : null;
  const c = new THREE.Color();
  let o = 0;
  gs.forEach((g, i) => {
    const k = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (!g.attributes.normal) g.computeVertexNormals();
    nor.set(g.attributes.normal.array, o * 3);
    c.set(parts[i].c == null ? 0xffffff : parts[i].c);
    for (let j = 0; j < k; j++) { col[(o + j) * 3] = c.r; col[(o + j) * 3 + 1] = c.g; col[(o + j) * 3 + 2] = c.b; }
    if (uv && g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += k; g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (uv) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
const SCHVN_Q = new THREE.Quaternion(), SCHVN_E = new THREE.Euler(), SCHVN_V = new THREE.Vector3(), SCHVN_S = new THREE.Vector3();
function scHvn_m4(x, y, z, rx, ry, rz, sx, sy, sz) {
  SCHVN_E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); SCHVN_Q.setFromEuler(SCHVN_E);
  SCHVN_V.set(x, y, z); SCHVN_S.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz);
  return new THREE.Matrix4().compose(SCHVN_V, SCHVN_Q, SCHVN_S);
}
// world point at track parameter t, lateral offset lat (+ = right), forward offset fwd (metres)
function scHvn_at(trackSample, t, lat, fwd) {
  const s = trackSample(t), f = fwd || 0;
  return { x: s.x - s.dz * lat + s.dx * f, y: s.y, z: s.z + s.dx * lat + s.dz * f, s };
}

// vertical ribbon along the road at lateral `lat` from t0 to t1, height h (uv.y = 0 at the bottom)
function scHvn_curtain(ts, t0, t1, lat, h, segs) {
  const pos = [], uv = [];
  for (let i = 0; i < segs; i++) {
    const a = ts(t0 + (t1 - t0) * i / segs), b = ts(t0 + (t1 - t0) * (i + 1) / segs);
    const ax = a.x - a.dz * lat, az = a.z + a.dx * lat, bx = b.x - b.dz * lat, bz = b.z + b.dx * lat, ua = i / segs, ub = (i + 1) / segs;
    pos.push(ax, a.y, az, bx, b.y, bz, bx, b.y + h, bz, ax, a.y, az, bx, b.y + h, bz, ax, a.y + h, az);
    uv.push(ua, 0, ub, 0, ub, 1, ua, 0, ub, 1, ua, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return g;
}

// ---------- textures ----------
function scHvn_marbleTex() {
  const c = world_canvas(256, 512), g = c.getContext('2d');
  g.fillStyle = '#ece7df'; g.fillRect(0, 0, 256, 512);
  const R = scHvn_rng(77);
  for (let i = 0; i < 2600; i++) { // fine grain
    const v = 215 + R() * 35 | 0;
    g.fillStyle = 'rgba(' + v + ',' + (v - 3) + ',' + (v + 4) + ',0.35)'; g.fillRect(R() * 256, R() * 512, 2, 2);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 22; i++) { // veins
    let x = R() * 256, y = R() * 512, a = R() * 6.28;
    g.strokeStyle = i % 4 ? 'rgba(170,160,190,0.13)' : 'rgba(210,175,110,0.2)'; g.lineWidth = 0.6 + R() * 1.2;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 9; k++) { a += (R() - 0.5) * 1.1; x += Math.cos(a) * 16; y += Math.sin(a) * 16; g.lineTo(x, y); }
    g.stroke();
  }
  g.fillStyle = 'rgba(175,165,160,0.3)'; // slab joints
  for (let k = 0; k < 4; k++) g.fillRect(0, k * 128, 256, 2);
  g.fillRect(84, 0, 1.5, 512); g.fillRect(171, 0, 1.5, 512);
  g.fillStyle = '#d2a63a'; // gold inlay: centre dashes and edge lines
  g.fillRect(125, 34, 6, 188); g.fillRect(125, 290, 6, 188);
  g.fillStyle = '#e0ae36'; g.fillRect(0, 0, 9, 512); g.fillRect(247, 0, 9, 512); // gold borders (~1 m)
  g.fillStyle = '#c89a30'; g.fillRect(13, 0, 2, 512); g.fillRect(241, 0, 2, 512);
  const t = world_tex(c); t.anisotropy = 8; return t;
}
function scHvn_puffTex(base) { // soft cloud blobs on transparent (or on a translucent white base)
  const c = world_canvas(256, 256), g = c.getContext('2d'), R = scHvn_rng(5);
  if (base) { g.fillStyle = 'rgba(255,255,255,' + base + ')'; g.fillRect(0, 0, 256, 256); }
  for (let i = 0; i < 60; i++) {
    const x = R() * 256, y = R() * 256, r = 14 + R() * 40;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { g.save(); g.translate(dx, dy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
  }
  return world_tex(c);
}
function scHvn_mistTex() { // pale lavender pool with soft swirls (replaces the blue water texture)
  const c = world_canvas(128, 128), g = c.getContext('2d'), R = scHvn_rng(11);
  g.fillStyle = '#e2dcf2'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) {
    const x = R() * 128, y = R() * 128, r = 8 + R() * 22, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.strokeStyle = 'rgba(160,150,210,0.45)'; g.lineWidth = 1.5;
  for (let i = 0; i < 10; i++) { g.beginPath(); g.ellipse(R() * 128, R() * 128, 6 + R() * 12, 2 + R() * 3, 0, 0, 6.3); g.stroke(); }
  return world_tex(c);
}
function scHvn_rayTex(streaks) { // bright at the top (uv.y = 1), fading to black at the bottom (for additive cones)
  const c = world_canvas(64, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(150,150,150,1)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  if (streaks) {
    const R = scHvn_rng(9);
    for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(0,0,0,' + (0.25 + R() * 0.4) + ')'; g.fillRect(R() * 64, 0, 2 + R() * 5, 256); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
}
function scHvn_columnTex() { // holy light: bright at the bottom (uv.y = 0), fading up, with sparkles
  const c = world_canvas(64, 256), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 256, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(120,120,120,1)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
  const R = scHvn_rng(3);
  for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.4 + R() * 0.6) + ')'; g.fillRect(R() * 64, R() * 256, 2, 2 + R() * 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function scHvn_chevTex() { // golden chevrons for the holy-light pads (replaces the cyan ones)
  const c = world_canvas(128, 64), g = c.getContext('2d');
  g.strokeStyle = '#fff2b0'; g.lineWidth = 9; g.lineJoin = 'miter'; g.shadowColor = '#ffc840'; g.shadowBlur = 10;
  g.beginPath(); g.moveTo(16, 56); g.lineTo(64, 14); g.lineTo(112, 56); g.stroke();
  return world_tex(c);
}

// ---------- geometry builders (parts for scHvn_merge) ----------
const SCHVN_MARBLE = 0xf6f2ea, SCHVN_GOLD = 0xe6b94a, SCHVN_PEARL = 0xfbf6f2;
function scHvn_island(P, x, y, z, r, R) { // y = top surface
  P.push({ g: new THREE.CylinderGeometry(r, r * 0.97, 1.6, 20), m: scHvn_m4(x, y - 0.8, z), c: 0xcfe9b4 });
  P.push({ g: new THREE.CylinderGeometry(r * 0.97, r * 0.8, 2.4, 20), m: scHvn_m4(x, y - 2.8, z), c: 0xe3d2bc });
  P.push({ g: new THREE.ConeGeometry(r * 0.8, r * 1.3, 11), m: scHvn_m4(x, y - 4 - r * 0.65, z, Math.PI, R() * 3, 0), c: 0xcdb9a6 });
  for (let k = 0; k < 3; k++) {
    const a = R() * 6.28, d = r * (0.35 + R() * 0.3), h = r * (0.4 + R() * 0.4);
    P.push({ g: new THREE.ConeGeometry(r * 0.22, h, 7), m: scHvn_m4(x + Math.cos(a) * d, y - 4 - h / 2, z + Math.sin(a) * d, Math.PI, 0, 0), c: 0xd9c4b0 });
  }
}
function scHvn_tree(P, x, y, z, s) { // slender golden-leaf cypress
  P.push({ g: new THREE.CylinderGeometry(0.15 * s, 0.2 * s, 1.2 * s, 5), m: scHvn_m4(x, y + 0.6 * s, z), c: 0xb89870 });
  P.push({ g: new THREE.ConeGeometry(0.9 * s, 4.2 * s, 7), m: scHvn_m4(x, y + 3.2 * s, z), c: 0xe9d68a });
}
function scHvn_column(P, x, y, z, h, r, col) {
  P.push({ g: new THREE.BoxGeometry(r * 2.6, 0.5, r * 2.6), m: scHvn_m4(x, y + 0.25, z), c: col || SCHVN_MARBLE });
  P.push({ g: new THREE.CylinderGeometry(r * 0.9, r, h - 1, 10), m: scHvn_m4(x, y + 0.5 + (h - 1) / 2, z), c: col || SCHVN_MARBLE });
  P.push({ g: new THREE.BoxGeometry(r * 2.6, 0.5, r * 2.6), m: scHvn_m4(x, y + h - 0.25, z), c: SCHVN_GOLD });
}
function scHvn_greek(P, x, y, z, ry, w, d, h) { // rectangular temple (w across, d deep), y = ground
  const M = (lx, ly, lz) => { const c = Math.cos(ry), s = Math.sin(ry); return [x + lx * c + lz * s, y + ly, z - lx * s + lz * c]; };
  for (let k = 0; k < 3; k++) { const p = M(0, 0.35 + k * 0.7, 0); P.push({ g: new THREE.BoxGeometry(w + 3 - k, 0.7, d + 3 - k), m: scHvn_m4(p[0], p[1], p[2], 0, ry, 0), c: SCHVN_MARBLE }); }
  const nx = Math.max(3, Math.round(w / 3)), nz = Math.max(3, Math.round(d / 3));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue;
    const p = M(-w / 2 + w * i / (nx - 1), 2.1, -d / 2 + d * j / (nz - 1));
    scHvn_column(P, p[0], p[1], p[2], h, 0.55);
  }
  let p = M(0, 2.1 + h + 0.6, 0); P.push({ g: new THREE.BoxGeometry(w + 1.6, 1.2, d + 1.6), m: scHvn_m4(p[0], p[1], p[2], 0, ry, 0), c: SCHVN_MARBLE });
  p = M(0, 2.1 + h + 1.35, 0); P.push({ g: new THREE.BoxGeometry(w + 1.8, 0.35, d + 1.8), m: scHvn_m4(p[0], p[1], p[2], 0, ry, 0), c: SCHVN_GOLD });
  const sh = new THREE.Shape(); sh.moveTo(-(w + 1.8) / 2, 0); sh.lineTo((w + 1.8) / 2, 0); sh.lineTo(0, w * 0.22); sh.lineTo(-(w + 1.8) / 2, 0);
  const pg = new THREE.ExtrudeGeometry(sh, { depth: d + 1.8, bevelEnabled: false }); pg.translate(0, 0, -(d + 1.8) / 2);
  p = M(0, 2.1 + h + 1.5, 0); P.push({ g: pg, m: scHvn_m4(p[0], p[1], p[2], 0, ry, 0), c: SCHVN_MARBLE });
  p = M(0, 2.1 + h + 1.5 + w * 0.22, 0); P.push({ g: new THREE.SphereGeometry(0.6, 8, 6), m: scHvn_m4(p[0], p[1], p[2]), c: SCHVN_GOLD });
}
function scHvn_tholos(P, x, y, z, r, h) { // round temple with a golden dome
  for (let k = 0; k < 3; k++) P.push({ g: new THREE.CylinderGeometry(r + 2.2 - k * 0.8, r + 2.2 - k * 0.8, 0.6, 24), m: scHvn_m4(x, y + 0.3 + k * 0.6, z), c: SCHVN_MARBLE });
  const n = Math.max(8, Math.round(r * 2.2));
  for (let i = 0; i < n; i++) { const a = i / n * 6.283; scHvn_column(P, x + Math.cos(a) * r, y + 1.8, z + Math.sin(a) * r, h, 0.5); }
  P.push({ g: new THREE.CylinderGeometry(r + 1, r + 1, 1.2, 24), m: scHvn_m4(x, y + 1.8 + h + 0.6, z), c: SCHVN_MARBLE });
  P.push({ g: new THREE.CylinderGeometry(r + 1.1, r + 1.1, 0.35, 24), m: scHvn_m4(x, y + 1.8 + h + 1.3, z), c: SCHVN_GOLD });
  P.push({ g: new THREE.SphereGeometry(r + 0.6, 20, 10, 0, 6.283, 0, Math.PI / 2), m: scHvn_m4(x, y + 1.8 + h + 1.4, z), c: 0xf0c75a });
  P.push({ g: new THREE.ConeGeometry(0.5, 2.5, 8), m: scHvn_m4(x, y + 1.8 + h + 1.4 + r + 1.6, z), c: SCHVN_GOLD });
  P.push({ g: new THREE.CylinderGeometry(r * 0.55, r * 0.55, h, 14), m: scHvn_m4(x, y + 1.8 + h / 2, z), c: 0xf2e6d6 }); // cella
}
function scHvn_colonnade(P, x, y, z, ry, len, h) { // a straight ruin-like colonnade with a lintel
  const n = Math.max(3, Math.round(len / 3.2)), c = Math.cos(ry), s = Math.sin(ry);
  for (let i = 0; i < n; i++) { const l = -len / 2 + len * i / (n - 1); scHvn_column(P, x + l * c, y, z - l * s, h, 0.5); }
  P.push({ g: new THREE.BoxGeometry(len + 1.4, 0.9, 1.6), m: scHvn_m4(x, y + h + 0.45, z, 0, ry, 0), c: SCHVN_MARBLE });
  P.push({ g: new THREE.BoxGeometry(len + 1.5, 0.25, 1.7), m: scHvn_m4(x, y + h + 1.0, z, 0, ry, 0), c: SCHVN_GOLD });
}
function scHvn_angelBody() { // standing frame: spine +y, faces +z
  const P = [];
  P.push({ g: new THREE.ConeGeometry(0.72, 2.3, 12), m: scHvn_m4(0, 1.15, 0), c: 0xfdfbf6 });
  P.push({ g: new THREE.CylinderGeometry(0.3, 0.34, 0.12, 10), m: scHvn_m4(0, 1.55, 0), c: SCHVN_GOLD });
  P.push({ g: new THREE.SphereGeometry(0.32, 10, 8), m: scHvn_m4(0, 2.6, 0.02), c: 0xf3d3b4 });
  P.push({ g: new THREE.SphereGeometry(0.35, 10, 8), m: scHvn_m4(0, 2.68, -0.07, 0, 0, 0, 1, 0.9, 1), c: 0xf2cd6a });
  P.push({ g: new THREE.CylinderGeometry(0.1, 0.12, 1.0, 6), m: scHvn_m4(0.28, 1.95, 0.32, 1.2, 0, -0.3), c: 0xfdfbf6 }); // arms reaching forward
  P.push({ g: new THREE.CylinderGeometry(0.1, 0.12, 1.0, 6), m: scHvn_m4(-0.28, 1.95, 0.32, 1.2, 0, 0.3), c: 0xfdfbf6 });
  P.push({ g: new THREE.ConeGeometry(0.16, 0.9, 8, 1, true), m: scHvn_m4(0, 2.2, 0.95, Math.PI / 2 + 0.3, 0, 0), c: SCHVN_GOLD }); // trumpet
  return scHvn_merge(P);
}
function scHvn_wingGeo() { // in the XY plane, root at x=0, spread +x, trailing edge toward -y
  const s = new THREE.Shape();
  const o = [[0, 0.12], [0.6, 0.42], [1.4, 0.55], [2.3, 0.35], [2.75, 0.02], [2.3, -0.22], [2.05, -0.12], [1.8, -0.5], [1.55, -0.32],
    [1.3, -0.8], [1.05, -0.55], [0.8, -1.0], [0.55, -0.72], [0.3, -1.05], [0.05, -0.65]];
  s.moveTo(o[0][0], o[0][1]); for (let i = 1; i < o.length; i++) s.lineTo(o[i][0], o[i][1]); s.lineTo(o[0][0], o[0][1]);
  const g = new THREE.ShapeGeometry(s); g.computeVertexNormals(); return g;
}

// ---------- build ----------
function scHvn_build(root, api) {
  const TR = api.TRACK, L = TR.length, hw = TR.halfWidth, ts = api.trackSample, R = scHvn_rng(2024);
  const colliders = [], upd = [];
  const lambertVC = (o) => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o || {}));
  const add = (m, sh) => { if (sh) m.castShadow = true; root.add(m); return m; };
  const natural = (x, z) => (typeof world_natural === 'function' ? world_natural(x, z) : 0);

  // ---- recolour the shared zone visuals: golden holy-light pads, misty pools ----
  const myChev = scHvn_chevTex(), myMist = scHvn_mistTex();
  root.traverse(o => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    const m = o.material;
    if (m.isMeshBasicMaterial && m.blending === THREE.AdditiveBlending && m.map && m.polygonOffsetFactor === -4) { m.map = myChev; m.needsUpdate = true; }
    else if (m.isMeshBasicMaterial && m.transparent && m.polygonOffsetFactor === -3 && !m.map && Math.abs(m.opacity - 0.45) < 0.01) { m.color.set(0xfff0c0); m.opacity = 0.5; }
    else if (m.isMeshStandardMaterial && m.map && m.transparent && m.polygonOffsetFactor === -3 && !m.emissiveMap && Math.abs(m.metalness - 0.4) < 0.01) { m.map = myMist; m.color.set(0xf2eefc); m.emissive.set(0x5a5480); m.metalness = 0; m.roughness = 0.6; m.needsUpdate = true; }
  });
  upd.push((dt, time) => { myChev.offset.y = -(time * 1.2 % 1); myMist.offset.set(time * 0.03, time * 0.05); });

  // ---- cloud sea surface (follows the physical ground, kept below the road) ----
  {
    const S = 1600, N = 110, g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
    const pa = g.attributes.position, col = new Float32Array(pa.count * 3), cW = new THREE.Color(0xffffff), cL = new THREE.Color(0xd9cdea), cP = new THREE.Color(0xfbe2ea), tmp = new THREE.Color();
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), z = pa.getZ(i), q = api.trackQuery(x, z);
      let h = natural(x, z) - 2;
      if (q.dist < 70) h = Math.min(h, q.y - 5 - (70 - q.dist) * 0.2);
      pa.setY(i, h);
      const k = Math.max(0, Math.min(1, (h + 6) / 22)), w = 0.5 + 0.5 * Math.sin(x * 0.013 + z * 0.009);
      tmp.copy(cL).lerp(cW, k).lerp(cP, w * 0.35);
      col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
    const sea = new THREE.Mesh(g, lambertVC({ emissive: 0x3a3048 })); sea.receiveShadow = true; add(sea);
    const far = new THREE.Mesh(new THREE.PlaneGeometry(7000, 7000), new THREE.MeshLambertMaterial({ color: 0xf2ecf6, emissive: 0x403850 }));
    far.rotation.x = -Math.PI / 2; far.position.y = -9; add(far);
  }

  // ---- cloud puffs: shoulders hugging the road, the summit cloud island, the sea ----
  {
    const one = new THREE.IcosahedronGeometry(1, 1);
    const cl = []; // cumulus cluster
    cl.push({ g: one, m: scHvn_m4(0, 0, 0), c: 0xffffff }, { g: one, m: scHvn_m4(0.7, -0.15, 0.2, 0, 0, 0, 0.7), c: 0xffffff },
      { g: one, m: scHvn_m4(-0.65, -0.2, -0.15, 0, 0, 0, 0.65), c: 0xffffff }, { g: one, m: scHvn_m4(0.1, 0.35, -0.5, 0, 0, 0, 0.6), c: 0xffffff });
    const clusterGeo = scHvn_merge(cl);
    const lowG = new THREE.IcosahedronGeometry(1, 0), low = lowG.index ? lowG.toNonIndexed() : lowG; // far puffs: 20 triangles, smoothed normals
    { const pp = low.attributes.position, nn = low.attributes.normal; for (let i = 0; i < pp.count; i++) { SCHVN_V.set(pp.getX(i), pp.getY(i), pp.getZ(i)).normalize(); nn.setXYZ(i, SCHVN_V.x, SCHVN_V.y, SCHVN_V.z); } }
    const lowCl = scHvn_merge([{ g: low, m: scHvn_m4(0, 0, 0), c: 0xffffff }, { g: low, m: scHvn_m4(0.75, -0.2, 0.2, 0, 0.5, 0, 0.7), c: 0xffffff }, { g: low, m: scHvn_m4(-0.7, -0.2, -0.1, 0, 1.1, 0, 0.65), c: 0xffffff }]);
    const farL = [];
    const puffMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x4c4460 });
    const near = [], big = [];
    const tints = [0xffffff, 0xffffff, 0xfff4f8, 0xf6f2ff, 0xfffaf0];
    // shoulders
    const step = 4.6, nS = Math.floor(L / step);
    for (let i = 0; i < nS; i++) for (const sd of [-1, 1]) {
      const t = (i + R() * 0.5) / nS, sx = 2.2 + R() * 1.6, s = ts(t);
      const lat = sd * (hw + 1.9 + sx * 0.9);
      near.push([s.x - s.dz * lat, s.y - 0.95 + R() * 0.3, s.z + s.dx * lat, Math.atan2(s.dx, s.dz), sx, 1.0 + R() * 0.9, 2.8 + R() * 2]);
      if (i % 2 === 0) {
        const sx2 = 4 + R() * 3, lat2 = sd * (hw + 6 + sx2 * 0.6 + R() * 3);
        near.push([s.x - s.dz * lat2, s.y - 2.6 - R() * 1.5, s.z + s.dx * lat2, R() * 6.28, sx2, 2 + R() * 1.5, sx2 * 0.9]);
      }
    }
    // summit cloud island: big masses piled around and under the road
    for (let i = 0; i < 90; i++) {
      const t = 0.385 + R() * 0.085, sd = R() < 0.5 ? -1 : 1, s = ts(t), lat = sd * (hw + 4 + R() * 45), sc = 7 + R() * 10;
      big.push([s.x - s.dz * lat, s.y - 3.5 - sc * 0.5 - R() * 14, s.z + s.dx * lat, R() * 6.28, sc * 1.2, sc * 0.6, sc]);
    }
    // the sea: scattered cumulus on the cloud surface, bigger far away
    for (let i = 0, n = 0; i < 2600 && n < 720; i++) {
      const a = R() * 6.283, d = 40 + Math.pow(R(), 0.7) * 820, x = Math.cos(a) * d, z = Math.sin(a) * d;
      const q = api.trackQuery(x, z), sc = 9 + R() * 16 + d * 0.02;
      let y = natural(x, z) - 1.5;
      if (q.dist < hw + 19 + sc) { if (q.y - y < 12 + sc) continue; }
      if (q.dist < hw + 34) y = Math.min(y, q.y - 6 - sc * 0.6);
      (d > 260 ? farL : big).push([x, y, z, R() * 6.28, sc * 1.3, sc * (0.35 + R() * 0.2), sc]); n++;
    }
    const mk = (geo, list) => {
      const im = new THREE.InstancedMesh(geo, puffMat, list.length), m4 = new THREE.Matrix4(), c = new THREE.Color();
      list.forEach((p, i) => { im.setMatrixAt(i, scHvn_m4(p[0], p[1], p[2], 0, p[3], 0, p[4], p[5], p[6])); im.setColorAt(i, c.set(tints[i % tints.length])); });
      im.receiveShadow = true; add(im); return im;
    };
    mk(one, near); mk(clusterGeo, big); mk(lowCl, farL);
  }

  // ---- marble road slab skirts (gold trim) so the road reads as a floating slab ----
  {
    const N = 800, pos = [], colA = [], gold = new THREE.Color(SCHVN_GOLD), wh = new THREE.Color(0xe9e2d8);
    for (const sd of [-1, 1]) for (let i = 0; i < N; i++) {
      const a = ts(i / N), b = ts((i + 1) / N), la = sd * (hw + 0.8);
      const ax = a.x - a.dz * la, az = a.z + a.dx * la, bx = b.x - b.dz * la, bz = b.z + b.dx * la;
      const bands = [[0.09, -0.5, gold], [-0.5, -2.6, wh]];
      for (const [y0, y1, c] of bands) {
        pos.push(ax, a.y + y0, az, bx, b.y + y0, bz, ax, a.y + y1, az, bx, b.y + y0, bz, bx, b.y + y1, bz, ax, a.y + y1, az);
        for (let k = 0; k < 6; k++) colA.push(c.r, c.g, c.b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colA, 3)); g.computeVertexNormals();
    add(new THREE.Mesh(g, lambertVC({ side: THREE.DoubleSide, emissive: 0x302820 })));
  }

  // ---- balustrades along both edges: marble balusters, newel posts, a marble handrail with a glowing gold band,
  //      a gold kerb; seg colliders keep cars on the road, all the way round ----
  {
    const RL = hw + 1.2, segLen = 4, nSeg = Math.round(L / segLen), gap = -1; // continuous (it runs inside the pearly-gate posts)
    const hand = [], hc = [], glow = [], balP = [], newP = [];
    const cM = new THREE.Color(0xf4efe6), cG = new THREE.Color(0xe2b13e);
    const quad = (arr, col, a, b, c, d) => { arr.push(...a, ...b, ...c, ...a, ...c, ...d); if (col) for (let k = 0; k < 6; k++) col.push(col.c.r, col.c.g, col.c.b); };
    for (const sd of [-1, 1]) for (let i = 0; i < nSeg; i++) {
      const t0 = i / nSeg, t1 = (i + 1) / nSeg;
      if (t0 < gap || t1 > 1 - gap) continue;
      const a = ts(t0), b = ts(t1);
      const P = (s0, lat, y) => [s0.x - s0.dz * lat, s0.y + y, s0.z + s0.dx * lat];
      const li = sd * (RL - 0.18), lo = sd * (RL + 0.18);
      // handrail (top + inner + outer faces), kerb (inner face + top), glow band on the inner face
      hc.c = cM;
      quad(hand, hc, P(a, li, 1.18), P(b, li, 1.18), P(b, lo, 1.18), P(a, lo, 1.18));
      quad(hand, hc, P(a, li, 0.98), P(b, li, 0.98), P(b, li, 1.18), P(a, li, 1.18));
      quad(hand, hc, P(a, lo, 0.98), P(b, lo, 0.98), P(b, lo, 1.18), P(a, lo, 1.18));
      hc.c = cG;
      const ki = sd * (RL - 0.3);
      quad(hand, hc, P(a, ki, 0.0), P(b, ki, 0.0), P(b, ki, 0.3), P(a, ki, 0.3));
      quad(hand, hc, P(a, ki, 0.3), P(b, ki, 0.3), P(b, lo, 0.3), P(a, lo, 0.3));
      const gi = sd * (RL - 0.2);
      quad(glow, null, P(a, gi, 1.0), P(b, gi, 1.0), P(b, gi, 1.13), P(a, gi, 1.13));
      if (i % 6) balP.push(P(ts((t0 + t1) / 2), sd * RL, 0.3));
      if (i % 6 === 0) newP.push(P(a, sd * RL, 0));
      colliders.push({ kind: 'seg', ax: a.x - a.dz * sd * RL, az: a.z + a.dx * sd * RL, bx: b.x - b.dz * sd * RL, bz: b.z + b.dx * sd * RL, r: 0.3, top: Math.max(a.y, b.y) + 3 });
    }
    const g1 = new THREE.BufferGeometry();
    g1.setAttribute('position', new THREE.Float32BufferAttribute(hand, 3)); g1.setAttribute('color', new THREE.Float32BufferAttribute(hc, 3)); g1.computeVertexNormals();
    add(new THREE.Mesh(g1, lambertVC({ side: THREE.DoubleSide, emissive: 0x3a3428 })));
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(glow, 3));
    add(new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ color: 0xffd257, side: THREE.DoubleSide })));
    // balusters (vase profile) and newel posts with gold caps, instanced
    const prof = [[0.0, 0], [0.13, 0], [0.13, 0.06], [0.08, 0.14], [0.12, 0.36], [0.07, 0.62], [0.11, 0.68], [0.11, 0.7], [0, 0.7]].map(v => new THREE.Vector2(v[0], v[1]));
    const balG = new THREE.LatheGeometry(prof, 6);
    const bal = new THREE.InstancedMesh(balG, new THREE.MeshLambertMaterial({ color: 0xf7f3ec, emissive: 0x3a3428 }), balP.length);
    balP.forEach((q, i) => bal.setMatrixAt(i, scHvn_m4(q[0], q[1], q[2])));
    add(bal);
    const NP = [];
    NP.push({ g: new THREE.BoxGeometry(0.62, 1.3, 0.62), m: scHvn_m4(0, 0.65, 0), c: 0xf7f3ec });
    NP.push({ g: new THREE.BoxGeometry(0.74, 0.12, 0.74), m: scHvn_m4(0, 1.34, 0), c: SCHVN_GOLD });
    NP.push({ g: new THREE.SphereGeometry(0.2, 8, 6), m: scHvn_m4(0, 1.55, 0), c: 0xffe38a });
    const newel = new THREE.InstancedMesh(scHvn_merge(NP), lambertVC({ emissive: 0x3a3428 }), newP.length);
    newP.forEach((q, i) => newel.setMatrixAt(i, scHvn_m4(q[0], q[1], q[2])));
    add(newel);
  }

  // ---- pearly gates over the start line ----
  {
    const s0 = ts(0), yaw = Math.atan2(s0.dx, s0.dz), P = [], PX = hw + 3.5, H = 11;
    for (const sx of [-PX, PX]) {
      P.push({ g: new THREE.BoxGeometry(3.4, 1.6, 3.4), m: scHvn_m4(sx, 0.8, 0), c: SCHVN_MARBLE });
      P.push({ g: new THREE.BoxGeometry(3.0, 0.4, 3.0), m: scHvn_m4(sx, 1.8, 0), c: SCHVN_GOLD });
      P.push({ g: new THREE.CylinderGeometry(1.05, 1.2, H - 2.6, 16), m: scHvn_m4(sx, 2 + (H - 2.6) / 2, 0), c: SCHVN_PEARL });
      for (let r = 0; r < 4; r++) for (let k = 0; k < 12; k++) {
        const a = k / 12 * 6.283 + r * 0.26, y = 3.2 + r * 2;
        P.push({ g: new THREE.SphereGeometry(0.28, 7, 5), m: scHvn_m4(sx + Math.cos(a) * 1.12, y, Math.sin(a) * 1.12), c: 0xfff8f6 });
      }
      P.push({ g: new THREE.BoxGeometry(3.0, 0.7, 3.0), m: scHvn_m4(sx, H - 0.25, 0), c: SCHVN_GOLD });
      P.push({ g: new THREE.SphereGeometry(1.3, 14, 10), m: scHvn_m4(sx, H + 1.0, 0), c: SCHVN_PEARL });
      // open gate leaves: golden bars, splayed outward and forward
      const dir = Math.sign(sx), ang = dir * 0.9, len = 11;
      for (let b = 0; b <= 15; b++) {
        const l = 0.6 + (len - 0.6) * b / 15, hh = 7.5 + 1.6 * Math.sin(Math.PI * b / 15);
        const lx = sx + dir * Math.sin(Math.abs(ang)) * l, lz = Math.cos(ang) * l;
        P.push({ g: new THREE.CylinderGeometry(0.09, 0.09, hh, 5), m: scHvn_m4(lx, 0.6 + hh / 2, lz), c: SCHVN_GOLD });
        if (b % 3 === 0) P.push({ g: new THREE.SphereGeometry(0.22, 7, 5), m: scHvn_m4(lx, 0.6 + hh + 0.2, lz), c: SCHVN_PEARL });
      }
      for (const ry of [1.2, 4.0, 6.8]) {
        const mx = sx + dir * Math.sin(Math.abs(ang)) * len / 2, mz = Math.cos(ang) * len / 2;
        P.push({ g: new THREE.BoxGeometry(0.18, 0.22, len), m: scHvn_m4(mx, ry, mz, 0, ang, 0), c: SCHVN_GOLD });
      }
      const e = scHvn_at(ts, 0, -sx, 0); // lateral + = local -x
      colliders.push({ kind: 'circle', x: e.x, z: e.z, r: 1.6, top: s0.y + H + 2 });
      const tip = scHvn_at(ts, 0, -(sx + dir * Math.sin(Math.abs(ang)) * len), Math.cos(ang) * len);
      colliders.push({ kind: 'seg', ax: e.x, az: e.z, bx: tip.x, bz: tip.z, r: 0.4, top: s0.y + 9 });
    }
    // arch: gold outer, pearl inner, gold spokes, keystone pearl
    P.push({ g: new THREE.TorusGeometry(PX, 0.75, 10, 48, Math.PI), m: scHvn_m4(0, H + 0.5, 0), c: SCHVN_GOLD });
    P.push({ g: new THREE.TorusGeometry(PX - 2.4, 0.32, 8, 40, Math.PI), m: scHvn_m4(0, H + 0.5, 0), c: SCHVN_PEARL });
    for (let k = 1; k < 12; k++) {
      const a = Math.PI * k / 12, rm = PX - 1.2;
      P.push({ g: new THREE.BoxGeometry(0.16, 2.4, 0.16), m: scHvn_m4(Math.cos(a) * rm, H + 0.5 + Math.sin(a) * rm, 0, 0, 0, a - Math.PI / 2), c: SCHVN_GOLD });
      P.push({ g: new THREE.SphereGeometry(0.3, 7, 5), m: scHvn_m4(Math.cos(a) * (PX - 2.4), H + 0.5 + Math.sin(a) * (PX - 2.4), 0), c: 0xfff8f6 });
    }
    P.push({ g: new THREE.SphereGeometry(1.5, 16, 12), m: scHvn_m4(0, H + 0.5 + PX + 0.6, 0), c: SCHVN_PEARL });
    const gate = new THREE.Mesh(scHvn_merge(P), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.05, emissive: 0x3a3020 }));
    gate.position.set(s0.x, s0.y, s0.z); gate.rotation.y = yaw; add(gate, true);
    // glowing halo of light inside the arch
    const halo = new THREE.Mesh(new THREE.RingGeometry(PX - 2.2, PX + 2.5, 48, 1, 0, Math.PI),
      new THREE.MeshBasicMaterial({ map: api.glowTex('rgba(255,240,190,0.9)', 'rgba(255,240,190,0)'), color: 0xfff0c0, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    halo.position.set(s0.x, s0.y + H + 0.5, s0.z); halo.rotation.y = yaw; add(halo);
    upd.push((dt, time) => { halo.material.opacity = 0.28 + 0.1 * Math.sin(time * 1.7); });
  }

  // ---- golden pillars along some sections, with glowing orbs ----
  {
    const secs = [[0.010, 0.062], [0.388, 0.468], [0.862, 0.938]], list = [];
    for (const [a, b] of secs) {
      const n = Math.max(2, Math.round((b - a) * L / 16));
      for (let i = 0; i <= n; i++) for (const sd of [-1, 1]) list.push(scHvn_at(ts, a + (b - a) * i / n, sd * (hw + 5.5), 0));
    }
    const P = [];
    P.push({ g: new THREE.CylinderGeometry(1.3, 1.5, 1.2, 12), m: scHvn_m4(0, -0.2, 0), c: 0xf3ead8 });
    P.push({ g: new THREE.CylinderGeometry(0.7, 0.8, 8, 12), m: scHvn_m4(0, 4.4, 0), c: 0xf2c650 });
    for (const y of [1.2, 4.4, 7.6]) P.push({ g: new THREE.TorusGeometry(0.8, 0.12, 6, 14), m: scHvn_m4(0, y, 0, Math.PI / 2, 0, 0), c: 0xfff0b0 });
    P.push({ g: new THREE.CylinderGeometry(1.15, 0.8, 0.8, 12), m: scHvn_m4(0, 8.8, 0), c: 0xf2c650 });
    const pg = scHvn_merge(P);
    const pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.05, emissive: 0x4a3608 });
    const im = new THREE.InstancedMesh(pg, pm, list.length);
    const orbP = new Float32Array(list.length * 3);
    list.forEach((p, i) => {
      im.setMatrixAt(i, scHvn_m4(p.x, p.y, p.z));
      colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 1.1, top: p.y + 9.5 });
      orbP[i * 3] = p.x; orbP[i * 3 + 1] = p.y + 10.2; orbP[i * 3 + 2] = p.z;
    });
    im.castShadow = true; add(im);
    const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.BufferAttribute(orbP, 3));
    const orbs = new THREE.Points(og, new THREE.PointsMaterial({ map: api.glowTex('rgba(255,250,220,1)', 'rgba(255,220,120,0)'), color: 0xfff2c0, size: 5.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    add(orbs);
    upd.push((dt, time) => { orbs.material.size = 5.2 + 0.8 * Math.sin(time * 2.2); });
  }

  // ---- floating islands with temples ----
  const islands = [];
  {
    const defs = [ // x, z, top y, radius, kind (0 greek, 1 tholos, 2 colonnade, 3 grove)
      [12, -152, 84, 26, 1], [0, 128, 42, 24, 0], [-8, -36, 52, 12, 2], [178, -178, 60, 15, 2], [-232, 10, 36, 17, 0],
      [-215, -205, 72, 15, 1], [255, 75, 30, 16, 3], [-95, 300, 24, 18, 2], [150, -330, 88, 20, 0], [-35, 70, 26, 10, 3],
      // far silhouettes
      [-520, -380, 120, 50, 1], [480, -460, 140, 55, 0], [620, 150, 95, 45, 2], [-640, 160, 105, 48, 0], [120, 640, 80, 50, 1], [-300, 620, 110, 40, 3]
    ];
    const mat = lambertVC({ emissive: 0x2a2420 });
    for (const d of defs) {
      const [x, z, y, r, kind] = d, P = [];
      if (api.trackQuery(x, z).dist < r + 25) continue;
      scHvn_island(P, 0, 0, 0, r, R);
      if (kind === 0) scHvn_greek(P, 0, 0, 0, R() * 3, r * 0.62, r * 0.95, Math.max(5, r * 0.32));
      else if (kind === 1) scHvn_tholos(P, 0, 0, 0, r * 0.4, Math.max(5, r * 0.3));
      else if (kind === 2) { scHvn_colonnade(P, 0, 0, -r * 0.2, R() * 3, r * 1.3, Math.max(5, r * 0.4)); scHvn_tree(P, r * 0.5, 0, r * 0.4, 1.2); }
      for (let k = 0; k < (kind === 3 ? 9 : 3); k++) { const a = R() * 6.28, rr = r * (kind === 3 ? 0.2 + R() * 0.65 : 0.78 + R() * 0.12); scHvn_tree(P, Math.cos(a) * rr, 0, Math.sin(a) * rr, 0.8 + R() * 0.6); }
      const m = new THREE.Mesh(scHvn_merge(P), mat); m.position.set(x, y, z);
      add(m, r < 40); islands.push({ m, y, ph: R() * 6.28, amp: 0.8 + R() * 1.2 });
      if (y - r * 1.4 - 6 < natural(x, z) + 8) colliders.push({ kind: 'circle', x, z, r: r * 0.9, top: y + 2 });
    }
    // a waterfall of light spilling off the main island
    const wf = new THREE.Mesh(new THREE.PlaneGeometry(5, 60), new THREE.MeshBasicMaterial({ map: scHvn_rayTex(true), color: 0xd8ecff, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    wf.position.set(12 + 25.5, 84 - 31, -152); wf.rotation.y = Math.PI / 2; add(wf);
    upd.push((dt, time) => { for (const s of islands) s.m.position.y = s.y + Math.sin(time * 0.35 + s.ph) * s.amp; wf.material.map.offset.x = time * 0.05; });
  }

  // ---- rainbows ----
  {
    const P = [], band = (r0, r1, cx, cy, cz, ry, seg) => {
      const cols = [0x9a6cff, 0x6c8cff, 0x6cd2ff, 0x8cf08c, 0xfff07a, 0xffb060, 0xff6a7a];
      for (let k = 0; k < 7; k++) {
        const a = r0 + (r1 - r0) * k / 7, b = r0 + (r1 - r0) * (k + 1) / 7;
        P.push({ g: new THREE.RingGeometry(a, b, seg, 1, 0, Math.PI), m: scHvn_m4(cx, cy, cz, 0, ry, 0), c: cols[k] });
      }
    };
    band(210, 240, -20, -30, -470, 0, 64);
    band(150, 172, 380, -20, 60, -Math.PI / 2, 56);
    const rs = scHvn_at(ts, 0.635, 0, 0); band(hw + 6, hw + 9, rs.x, rs.y - 3, rs.z, Math.atan2(rs.s.dx, rs.s.dz), 40);
    const rb = new THREE.Mesh(scHvn_merge(P), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    add(rb);
    upd.push((dt, time) => { rb.material.opacity = 0.36 + 0.07 * Math.sin(time * 0.6); });
  }

  // ---- god rays from the sun (additive cones that travel with the viewer) ----
  {
    const sd = new THREE.Vector3(api.theme.sun[2][0], api.theme.sun[2][1], api.theme.sun[2][2]).normalize(), apex = sd.clone().multiplyScalar(760);
    const P = [];
    for (let i = 0; i < 9; i++) {
      const a = R() * 6.283, d = 60 + R() * 380, bot = new THREE.Vector3(Math.cos(a) * d, -10, Math.sin(a) * d);
      const dir = bot.clone().sub(apex), h = dir.length(), g = new THREE.CylinderGeometry(4 + R() * 6, 26 + R() * 30, h, 14, 1, true);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().negate().normalize());
      const mid = apex.clone().add(bot).multiplyScalar(0.5);
      P.push({ g, m: new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1)), c: i % 3 ? 0xfff3d0 : 0xffe6f0 });
    }
    const rays = new THREE.Mesh(scHvn_merge(P, true), new THREE.MeshBasicMaterial({ map: scHvn_rayTex(true), vertexColors: true, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    rays.frustumCulled = false; rays.renderOrder = 2; add(rays);
    upd.push((dt, time, f) => { if (f) rays.position.set(f.x, 0, f.z); rays.material.opacity = 0.085 + 0.03 * Math.sin(time * 0.4); rays.material.map.offset.x = time * 0.004; });
  }

  // ---- holy light over the nitro pads, cloud slick on ice, mist over the pools ----
  {
    const colP = [], floorP = [], slickP = [], mistP = [];
    for (const z of api.zones) {
      const len = (z.t1 - z.t0) * L, segs = Math.max(6, Math.ceil(len / 2));
      if (z.type === 'nitro') {
        const tm = (z.t0 + z.t1) / 2, c = scHvn_at(ts, tm, (z.l0 + z.l1) / 2, 0), w = z.l1 - z.l0;
        for (const lat of [z.l0 - 0.7, z.l1 + 0.7]) colP.push({ g: scHvn_curtain(ts, z.t0, z.t1, lat, 5, segs), m: new THREE.Matrix4(), c: 0xffc860 });
        floorP.push({ g: api.strip(z.t0 - 0.002, z.t1 + 0.002, z.l0 - 1.5, z.l1 + 1.5, 0.09, segs, len), m: new THREE.Matrix4(), c: 0xfff2c0 });
      } else if (z.type === 'ice') {
        slickP.push({ g: api.strip(z.t0, z.t1, z.l0, z.l1, 0.08, segs, 14), m: new THREE.Matrix4(), c: 0xffffff });
      } else if (z.type === 'water') {
        mistP.push({ g: api.strip(z.t0 - 0.003, z.t1 + 0.003, z.l0 - 1, z.l1 + 1, 0.9, segs, 16), m: new THREE.Matrix4(), c: 0xf4f0ff });
        mistP.push({ g: api.strip(z.t0 + 0.002, z.t1 - 0.002, z.l0, z.l1, 2.0, segs, 22), m: new THREE.Matrix4(), c: 0xfff4fa });
      }
    }
    const colTex = scHvn_columnTex();
    if (colP.length) {
      const m = new THREE.Mesh(scHvn_merge(colP, true), new THREE.MeshBasicMaterial({ map: colTex, vertexColors: true, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      add(m);
      const fl = new THREE.Mesh(scHvn_merge(floorP, true), api.polyOff(new THREE.MeshBasicMaterial({ map: api.glowTex('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)'), vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }), 5));
      add(fl);
      upd.push((dt, time) => { colTex.offset.x = time * 0.15; m.material.opacity = 0.22 + 0.08 * Math.sin(time * 3); fl.material.opacity = 0.35 + 0.15 * Math.sin(time * 3); });
    }
    const puffT = scHvn_puffTex();
    if (slickP.length) add(new THREE.Mesh(scHvn_merge(slickP, true), api.polyOff(new THREE.MeshLambertMaterial({ map: scHvn_puffTex(0.4), vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, emissive: 0x605870 }), 5)));
    if (mistP.length) {
      const mt = puffT.clone(); mt.needsUpdate = true;
      const mm = new THREE.Mesh(scHvn_merge(mistP, true), new THREE.MeshBasicMaterial({ map: mt, vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
      add(mm);
      upd.push((dt, time) => { mt.offset.set(time * 0.03, time * 0.05); mm.material.opacity = 0.42 + 0.1 * Math.sin(time * 1.3); });
    }
  }

  // ---- angels: escorts flying along the road + circlers around the islands ----
  const ang = { list: [] };
  {
    const bodyGeo = scHvn_angelBody(), wingGeo = scHvn_wingGeo();
    const nEsc = 6, circ = [[12, 102, -152, 48, 0.32], [12, 96, -152, 62, -0.25], [0, 58, 128, 42, 0.35], [-232, 50, 10, 34, -0.4],
      [178, 76, -178, 30, 0.45], [-215, 88, -205, 30, 0.38], [0, 30, 0, 300, 0.06], [-20, 70, -100, 180, -0.08]];
    const n = nEsc + circ.length;
    const body = new THREE.InstancedMesh(bodyGeo, lambertVC({ emissive: 0x4a4440 }), n);
    const halos = new THREE.InstancedMesh(new THREE.TorusGeometry(0.36, 0.06, 6, 16), new THREE.MeshBasicMaterial({ color: 0xffe27a }), n);
    const wings = new THREE.InstancedMesh(wingGeo, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6a6070, side: THREE.DoubleSide }), n * 2);
    body.frustumCulled = halos.frustumCulled = wings.frustumCulled = false;
    add(body); add(halos); add(wings);
    for (let i = 0; i < nEsc; i++) ang.list.push({ esc: true, t0: i / nEsc, lat: (i % 2 ? 1 : -1) * (hw + 11 + (i % 3) * 4), hy: 12 + (i % 3) * 3, ph: i * 1.3, sc: 1.9 });
    for (const c of circ) ang.list.push({ esc: false, cx: c[0], cy: c[1], cz: c[2], r: c[3], w: c[4], ph: R() * 6.28, sc: c[3] > 100 ? 2.6 : 2.0 });
    const M = new THREE.Matrix4(), T = new THREE.Matrix4(), Ry = new THREE.Matrix4(), Sm = new THREE.Matrix4(), Hx = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    const e = new THREE.Euler(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sv = new THREE.Vector3();
    ang.step = (time) => {
      ang.list.forEach((A, i) => {
        let x, y, z, dx, dz, bank = 0;
        if (A.esc) {
          const t = A.t0 + time * 13 / L, s = ts(t), s2 = ts(t + 0.004);
          x = s.x - s.dz * A.lat; z = s.z + s.dx * A.lat; y = Math.max(s.y, s2.y) + A.hy + Math.sin(time * 1.1 + A.ph) * 1.5;
          dx = s.dx; dz = s.dz;
        } else {
          const a = A.ph + time * A.w;
          x = A.cx + Math.cos(a) * A.r; z = A.cz + Math.sin(a) * A.r; y = A.cy + Math.sin(time * 0.7 + A.ph) * 3;
          const sg = Math.sign(A.w); dx = -Math.sin(a) * sg; dz = Math.cos(a) * sg; bank = -sg * 0.35;
        }
        e.set(1.15, Math.atan2(dx, dz), bank, 'YZX'); q.setFromEuler(e); p.set(x, y, z); sv.set(A.sc, A.sc, A.sc);
        M.compose(p, q, sv);
        body.setMatrixAt(i, M);
        T.makeTranslation(0, 3.08, -0.05); halos.setMatrixAt(i, T.premultiply(M).multiply(Hx));
        const fl = 0.15 + 0.55 * Math.sin(time * 5.5 + A.ph);
        for (const sdw of [1, -1]) {
          T.makeTranslation(sdw * 0.18, 2.1, -0.28); Ry.makeRotationY(sdw * fl); Sm.makeScale(sdw, 1, 1);
          T.premultiply(M).multiply(Ry).multiply(Sm);
          wings.setMatrixAt(i * 2 + (sdw > 0 ? 0 : 1), T);
        }
      });
      body.instanceMatrix.needsUpdate = halos.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
    };
    ang.step(0);
    upd.push((dt, time) => ang.step(time));
  }

  // ---- drifting golden motes around the viewer ----
  {
    const N = 360, B = 160, base = new Float32Array(N * 3), pos = new Float32Array(N * 3);
    for (let i = 0; i < N * 3; i++) base[i] = R() * B;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: api.glowTex('rgba(255,255,230,1)', 'rgba(255,230,150,0)'), color: 0xffe7a0, size: 0.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false; add(pts);
    const fc = { x: 0, y: 20, z: 0 }, wrap = (v, m) => ((v % m) + m) % m;
    upd.push((dt, time, f) => {
      if (f) { fc.x = f.x; fc.y = f.y; fc.z = f.z; }
      pts.position.set(fc.x, fc.y, fc.z);
      for (let i = 0; i < N; i++) {
        const j = i * 3;
        pos[j] = wrap(base[j] + Math.sin(time * 0.3 + i) * 3 - fc.x, B) - B / 2;
        pos[j + 1] = wrap(base[j + 1] + time * 1.2 - fc.y, 50) - 15;
        pos[j + 2] = wrap(base[j + 2] + Math.cos(time * 0.25 + i) * 3 - fc.z, B) - B / 2;
      }
      g.attributes.position.needsUpdate = true;
    });
  }

  return {
    colliders,
    update(dt, time, focus) { for (const u of upd) u(dt, time, focus); }
  };
}

worldRegisterScene({
  id: 'heaven', name: 'Heaven', desc: 'A marble road above an endless sea of clouds: pearly gates, temples and angels',
  sw: ['#fbf6f2', '#e6b94a', '#9cc8f5', '#fbe2ea', '#d9cdea'],
  pts: SCHVN_PTS,
  layout: SCHVN_LAYOUT,
  theme: {
    sky: 0xf6e9f2, fog: [0xf6e9f2, 160, 1000], hideTerrain: true,
    road: 'stone', roadTex: scHvn_marbleTex, roadVS: 44, edge: 'custom', edgeColors: [0xf2c04a, 0xf2c04a],
    skyDome: [0x86bdf3, 0xfbe9f2], sunGlow: [0xfff4d4, 1.0],
    hemi: [0xfdf6ff, 0xc8bcdc, 1.0], amb: [0xfff8f0, 0.25], sun: [0xfff0d4, 1.6, [-220, 330, -380]],
    ramp: { grass: 0xffffff, grass2: 0xf4eefa, rock: 0xe6def0, rock2: 0xdcd2ea, snow: 0xffffff, rockH: [999, 1000], rockHK: 0, rockSlope: [9, 10], snowH: [999, 1000], snowKill: 0 },
    roadRough: 0.45, roadMetal: 0.05, roadEmissive: 0xfff8f0, roadEmissiveK: 0.3,
    skin: { body: 0xf6f2ea, metal: 0.1, tip: 0xe6b94a, ring: 0xe6b94a, crate: 0xeee8dc, band: 0xd9aa3a, beam: 0xf5cf5a, post: 0xf6f2ea, cap: 0xd9aa3a }
  },
  build: scHvn_build
});
