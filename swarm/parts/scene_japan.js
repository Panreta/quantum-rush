// scene_japan.js: "Sakura Japan" (v6 scene, Trial 09). Private prefix scJp_ / SCJP_.
// A spring mountain-shrine road: start in a valley village (koi pond, red bridge over a stream, rice terraces), climb
// north through a tunnel of vermilion torii gates, two hairpins round a five-storey pagoda up to the shrine, then a fast
// sweeping descent through a bamboo grove. Mt Fuji fills the northern sky, a white castle stands far to the east.
// Creatures: koi in the pond, Nara-style deer near the shrine, cranes circling overhead. Petals drift everywhere.

// v6.1 (round 2): hairpins opened up (min radius 37 m, was 26.6), ~110 m straight before hairpin 1, road half-width 12.5,
// low stone walls on the outside of every bend tighter than ~130 m radius.
const SCJP_PTS = [[-80, 2, 210], [-190, 5, 172], [-185, 18, 48], [-141, 30, -2], [-73, 40, -20], [-10, 46, -64], [-5, 50, -108],
  [-28, 54, -133], [-126, 58, -149], [-155, 61, -193], [-126, 64, -249], [80, 66, -216], [128, 40, -18], [44, 10, 219]];
const SCJP_HW = 12.5;                   // road half-width (layout.halfWidth); build() reads api.TRACK.halfWidth
const SCJP_TORII = [0.088, 0.165];      // torii tunnel t-range (straight climb on the west side)
const SCJP_BRIDGE = [0.913, 0.939];     // red bridge over the valley stream (water zone 0.918..0.934)
const SCJP_FALLS = [0.556, 0.582];      // mountain stream crossing past the shrine (water zone 0.560..0.578, left half)
const SCJP_BAMBOO = [0.735, 0.800];     // bamboo grove on the descent
const SCJP_C = {
  verm: 0xd2412b, black: 0x1e1c1b, stone: 0x9b978d, stoneD: 0x77736b, wood: 0x6b4a32, plaster: 0xf1ece0, roof: 0x3a3d40,
  roofG: 0x4a5c5f, gold: 0xc9a040, bark: 0x5a4034, pink: 0xf6b3c8, pink2: 0xfbd3e0, pink3: 0xee9cb8, pine: 0x2f5434,
  pine2: 0x3d6a42, bamboo: 0x86a94e, leaf: 0x5f9139, thatch: 0x8f7a52
};

function scJp_rng(seed) { let s = seed | 0 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function scJp_mat4(x, y, z, ry, sx, sy, sz, rx, rz) {
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')),
    new THREE.Vector3(sx === undefined ? 1 : sx, sy === undefined ? (sx === undefined ? 1 : sx) : sy, sz === undefined ? (sx === undefined ? 1 : sx) : sz));
  return m;
}
// merge [geometry, colour, matrix] parts into one non-indexed geometry with vertex colours
function scJp_merge(parts) {
  let n = 0; const gs = [];
  for (const [g0, c, m] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    g0.dispose();
    if (m) g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    gs.push([g, new THREE.Color(c)]); n += g.attributes.position.count;
  }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const [g, c] of gs) {
    const cnt = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
    o += cnt; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
function scJp_inst(root, geo, mat, mats, cols, shadow) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, mats.length));
  im.count = mats.length;
  for (let i = 0; i < mats.length; i++) im.setMatrixAt(i, mats[i]);
  if (cols) { const c = new THREE.Color(); for (let i = 0; i < mats.length; i++) im.setColorAt(i, c.set(cols[i])); }
  im.castShadow = !!shadow; im.receiveShadow = true;
  im.computeBoundingSphere && im.computeBoundingSphere();
  root.add(im);
  return im;
}

// ---------- geometry builders (local frame: +z = forward, +x = side, y = up, ground at y = 0) ----------
function scJp_toriiGeo() {
  const C = SCJP_C, V = C.verm, B = C.black, P = [];
  for (const sx of [-13.5, 13.5]) {
    P.push([new THREE.CylinderGeometry(0.55, 0.64, 11.6, 10), V, scJp_mat4(sx, 4.2, 0)]);
    P.push([new THREE.CylinderGeometry(0.74, 0.74, 1.6, 10), B, scJp_mat4(sx, 0, 0)]);
  }
  P.push([new THREE.BoxGeometry(30.6, 0.7, 0.5), V, scJp_mat4(0, 7.7, 0)]);
  P.push([new THREE.BoxGeometry(0.6, 1.7, 0.45), V, scJp_mat4(0, 8.9, 0)]);
  P.push([new THREE.BoxGeometry(31.4, 0.75, 0.9), V, scJp_mat4(0, 9.95, 0)]);
  P.push([new THREE.BoxGeometry(31.0, 0.6, 1.35), B, scJp_mat4(0, 10.6, 0)]);
  for (const s of [-1, 1]) P.push([new THREE.BoxGeometry(3.2, 0.6, 1.35), B, scJp_mat4(s * 16.6, 10.86, 0, 0, 1, 1, 1, 0, s * 0.18)]);
  return scJp_merge(P);
}
function scJp_lanternGeo() { // stone toro (firebox is a separate glowing instanced mesh)
  const S = SCJP_C.stone, D = SCJP_C.stoneD;
  return scJp_merge([
    [new THREE.CylinderGeometry(0.62, 0.85, 1.9, 6), D, scJp_mat4(0, -0.6, 0)],
    [new THREE.CylinderGeometry(0.26, 0.32, 1.4, 8), S, scJp_mat4(0, 1.0, 0)],
    [new THREE.CylinderGeometry(0.72, 0.55, 0.35, 6), S, scJp_mat4(0, 1.85, 0)],
    [new THREE.ConeGeometry(1.05, 0.75, 6), D, scJp_mat4(0, 3.2, 0)],
    [new THREE.SphereGeometry(0.2, 6, 4), S, scJp_mat4(0, 3.68, 0)]
  ]);
}
function scJp_cherryGeo() {
  const C = SCJP_C, P = [];
  P.push([new THREE.CylinderGeometry(0.2, 0.36, 3.4, 6), C.bark, scJp_mat4(0, 1.6, 0, 0, 1, 1, 1, 0.08, 0)]);
  P.push([new THREE.CylinderGeometry(0.1, 0.17, 2.4, 5), C.bark, scJp_mat4(0.7, 3.3, 0.2, 0, 1, 1, 1, 0, -0.75)]);
  P.push([new THREE.CylinderGeometry(0.1, 0.16, 2.2, 5), C.bark, scJp_mat4(-0.6, 3.3, -0.3, 0.6, 1, 1, 1, 0, 0.7)]);
  const blobs = [[0, 4.7, 0, 2.5, C.pink], [1.7, 4.2, 0.6, 1.9, C.pink2], [-1.6, 4.3, -0.5, 2.0, C.pink], [0.3, 5.6, -1.1, 1.7, C.pink3],
    [-0.5, 4.1, 1.5, 1.7, C.pink2], [0.9, 5.3, 1.0, 1.5, C.pink]];
  for (const b of blobs) P.push([new THREE.IcosahedronGeometry(1, 1), b[4], scJp_mat4(b[0], b[1], b[2], b[0], b[3], b[3] * 0.78, b[3])]);
  return scJp_merge(P);
}
function scJp_pineGeo() {
  const C = SCJP_C;
  return scJp_merge([
    [new THREE.CylinderGeometry(0.22, 0.38, 3.2, 5), C.bark, scJp_mat4(0, 1.6, 0)],
    [new THREE.ConeGeometry(2.8, 4.2, 7), C.pine, scJp_mat4(0, 4.6, 0)],
    [new THREE.ConeGeometry(2.2, 3.6, 7), C.pine2, scJp_mat4(0, 6.8, 0, 0.4)],
    [new THREE.ConeGeometry(1.4, 3.0, 7), C.pine, scJp_mat4(0, 8.8, 0, 0.8)]
  ]);
}
function scJp_bambooGeo() {
  const C = SCJP_C;
  return scJp_merge([
    [new THREE.CylinderGeometry(0.09, 0.12, 13, 5), C.bamboo, scJp_mat4(0, 6.3, 0)],
    [new THREE.IcosahedronGeometry(1, 0), C.leaf, scJp_mat4(0.45, 8.6, 0.2, 0, 0.7, 1.5, 0.6, 0.3, -0.5)],
    [new THREE.IcosahedronGeometry(1, 0), 0x6fa044, scJp_mat4(-0.5, 9.9, -0.2, 1, 0.75, 1.7, 0.65, -0.3, 0.5)],
    [new THREE.IcosahedronGeometry(1, 0), C.leaf, scJp_mat4(0.35, 11.2, -0.4, 2, 0.7, 1.6, 0.6, 0.4, -0.4)],
    [new THREE.IcosahedronGeometry(1, 0), 0x6fa044, scJp_mat4(-0.2, 12.5, 0.35, 3, 0.65, 1.5, 0.6, -0.3, 0.3)],
    [new THREE.IcosahedronGeometry(1, 0), C.leaf, scJp_mat4(0.05, 13.6, 0, 0, 0.5, 1.2, 0.5)]
  ]);
}
function scJp_houseGeo() { // village minka: plaster over dark wood, steep thatched hip roof
  const C = SCJP_C;
  return scJp_merge([
    [new THREE.BoxGeometry(8, 4.6, 6), C.plaster, scJp_mat4(0, 1.0, 0)],
    [new THREE.BoxGeometry(8.06, 1.5, 6.06), C.wood, scJp_mat4(0, 0.4, 0)],
    [new THREE.BoxGeometry(0.25, 3.2, 6.1), C.wood, scJp_mat4(0, 1.8, 0)],
    [new THREE.ConeGeometry(7.0, 4.4, 4), C.thatch, scJp_mat4(0, 5.5, 0, Math.PI / 4, 1, 1, 0.78)],
    [new THREE.BoxGeometry(5.2, 0.5, 0.8), C.roof, scJp_mat4(0, 7.6, 0)]
  ]);
}
function scJp_pagodaGeo() {
  const C = SCJP_C, P = [];
  P.push([new THREE.BoxGeometry(14, 6, 14), C.stoneD, scJp_mat4(0, -2.0, 0)]);
  P.push([new THREE.BoxGeometry(11, 0.6, 11), C.stone, scJp_mat4(0, 1.3, 0)]);
  let y = 1.6;
  for (let i = 0; i < 5; i++) {
    const w = 8.2 - i * 0.95, h = 3.3 - i * 0.15;
    P.push([new THREE.BoxGeometry(w, h, w), C.verm, scJp_mat4(0, y + h / 2, 0)]);
    P.push([new THREE.BoxGeometry(w * 0.7, h * 0.45, w + 0.06), C.plaster, scJp_mat4(0, y + h * 0.55, 0)]);
    P.push([new THREE.BoxGeometry(w + 0.06, h * 0.45, w * 0.7), C.plaster, scJp_mat4(0, y + h * 0.55, 0)]);
    P.push([new THREE.BoxGeometry(w * 1.42, 0.4, w * 1.42), C.wood, scJp_mat4(0, y + h + 0.05, 0)]);
    P.push([new THREE.ConeGeometry(w * 1.06, 1.5, 4), C.roof, scJp_mat4(0, y + h + 0.95, 0, Math.PI / 4)]);
    y += h + 1.35;
  }
  P.push([new THREE.CylinderGeometry(0.16, 0.2, 7.5, 6), C.gold, scJp_mat4(0, y + 3.2, 0)]);
  for (let k = 0; k < 6; k++) P.push([new THREE.CylinderGeometry(0.55 - k * 0.04, 0.55 - k * 0.04, 0.14, 10), C.gold, scJp_mat4(0, y + 1.6 + k * 0.75, 0)]);
  P.push([new THREE.SphereGeometry(0.35, 8, 6), C.gold, scJp_mat4(0, y + 7.1, 0)]);
  return scJp_merge(P);
}
function scJp_shrineGeo() { // main hall on a stone terrace, front faces +z
  const C = SCJP_C, P = [];
  P.push([new THREE.BoxGeometry(34, 12, 26), C.stoneD, scJp_mat4(0, -5.0, 0)]);
  P.push([new THREE.BoxGeometry(24, 1.2, 16), C.wood, scJp_mat4(0, 1.6, -1)]);
  P.push([new THREE.BoxGeometry(10, 0.8, 4), C.stone, scJp_mat4(0, 1.4, 8.6)]);
  P.push([new THREE.BoxGeometry(18, 5.6, 10), C.plaster, scJp_mat4(0, 5.0, -1.5)]);
  P.push([new THREE.BoxGeometry(6, 4.4, 0.3), C.wood, scJp_mat4(0, 4.4, 3.6)]);
  for (const x of [-10, -5, 0, 5, 10]) for (const z of [-7.5, 5.5]) {
    if (z < 0 && Math.abs(x) < 9) continue;
    P.push([new THREE.CylinderGeometry(0.42, 0.42, 6.4, 8), C.verm, scJp_mat4(x, 5.4, z)]);
  }
  P.push([new THREE.BoxGeometry(22, 0.7, 14.5), C.verm, scJp_mat4(0, 8.6, -1)]);
  P.push([new THREE.BoxGeometry(27, 0.5, 19), C.roof, scJp_mat4(0, 9.1, -1)]);
  P.push([new THREE.ConeGeometry(18.5, 6.5, 4), C.roofG, scJp_mat4(0, 12.5, -1, Math.PI / 4, 1.05, 1, 0.66)]);
  P.push([new THREE.BoxGeometry(12, 0.8, 1.0), C.roof, scJp_mat4(0, 15.6, -1)]);
  for (const s of [-1, 1]) P.push([new THREE.BoxGeometry(0.4, 2.6, 0.4), C.gold, scJp_mat4(s * 5.8, 16.4, -1, 0, 1, 1, 1, 0, s * 0.45)]);
  P.push([new THREE.BoxGeometry(1.6, 0.9, 1.0), C.gold, scJp_mat4(0, 7.2, 3.8)]);
  return scJp_merge(P);
}
function scJp_castleGeo() { // far-off white castle (tenshu) on a battered stone base, layered roofs
  const C = SCJP_C, P = [];
  P.push([new THREE.CylinderGeometry(17, 24, 16, 4), 0x8c877c, scJp_mat4(0, 4, 0, Math.PI / 4)]);
  let y = 12, w = 24;
  for (let i = 0; i < 4; i++) {
    const h = i === 0 ? 7 : 5.2;
    P.push([new THREE.BoxGeometry(w, h, w * 0.8), 0xf7f5ef, scJp_mat4(0, y + h / 2, 0)]);
    P.push([new THREE.ConeGeometry(w * 0.86, 3.6, 4), C.roofG, scJp_mat4(0, y + h + 1.2, 0, Math.PI / 4, 1, 1, 0.8)]);
    if (i < 3) for (const s of [-1, 1]) P.push([new THREE.ConeGeometry(4.5, 3.4, 3), C.roofG, scJp_mat4(0, y + h + 0.6, s * w * 0.42, s > 0 ? 0 : Math.PI, 1, 1, 0.6)]);
    y += h + 2.2; w *= 0.76;
  }
  for (const s of [-1, 1]) P.push([new THREE.BoxGeometry(0.8, 1.8, 0.6), C.gold, scJp_mat4(s * w * 0.6, y + 0.6, 0, 0, 1, 1, 1, 0, s * 0.3)]);
  // side turret (yagura)
  P.push([new THREE.CylinderGeometry(9, 12, 9, 4), 0x8c877c, scJp_mat4(30, 0.5, 14, Math.PI / 4)]);
  P.push([new THREE.BoxGeometry(12, 6, 10), 0xf7f5ef, scJp_mat4(30, 8, 14)]);
  P.push([new THREE.ConeGeometry(10, 3.5, 4), C.roofG, scJp_mat4(30, 12.6, 14, Math.PI / 4, 1, 1, 0.8)]);
  // wall
  P.push([new THREE.BoxGeometry(60, 5, 3), 0xf2efe6, scJp_mat4(5, 2, 34)]);
  P.push([new THREE.BoxGeometry(62, 1, 4), C.roofG, scJp_mat4(5, 5, 34)]);
  return scJp_merge(P);
}
function scJp_fujiGeo() { // snow-capped volcano cone, coloured for haze (fog-free material)
  const H = 600, R0 = 860, R1 = 70, NS = 64, NH = 22;
  const g = new THREE.CylinderGeometry(1, 1, 1, NS, NH, true);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  const cBase = new THREE.Color(0xe7d3c8), cRock = new THREE.Color(0x7e8fb0), cRock2 = new THREE.Color(0x96a2bd),
    cSnow = new THREE.Color(0xfbeeea), cShade = new THREE.Color(0xd9dcef), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i) + 0.5, x0 = p.getX(i), z0 = p.getZ(i), a = Math.atan2(z0, x0);
    const k = Math.pow(1 - v, 1.9), r = R1 + (R0 - R1) * k;
    p.setXYZ(i, x0 * r, v * H + (v > 0.995 ? -6 : 0), z0 * r);
    const snowLine = 0.6 + 0.07 * Math.sin(a * 7) + 0.05 * Math.sin(a * 17 + 1) + 0.03 * Math.sin(a * 31);
    tmp.copy(cRock).lerp(cRock2, 0.5 + 0.5 * Math.sin(a * 11));
    tmp.lerp(cBase, Math.max(0, 1 - v / 0.28));
    const sn = Math.max(0, Math.min(1, (v - snowLine) / 0.05));
    tmp.lerp(Math.cos(a) < -0.2 ? cShade : cSnow, sn);
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function scJp_ridgeGeo() { // distant ring of hazy hills (fog-free), closes the horizon
  const N = 120, R = 900, pos = [], col = [], idx = [];
  const cTop = new THREE.Color(0xa7b0c8), cBot = new THREE.Color(0xeed8cc);
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2;
    const h = 40 + 35 * Math.abs(Math.sin(a * 3.3 + 0.6)) + 22 * Math.sin(a * 9.1 + 2) + 12 * Math.sin(a * 23.7);
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    pos.push(x, -20, z, x, Math.max(18, h), z);
    col.push(cBot.r, cBot.g, cBot.b, cTop.r, cTop.g, cTop.b);
    if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
function scJp_roadTex() { // warm grey mountain asphalt, white edge lines, white centre dashes
  const c = world_canvas(128, 256), g = c.getContext('2d');
  g.fillStyle = '#56555a'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 1800; i++) {
    const v = 70 + Math.random() * 40 | 0;
    g.fillStyle = 'rgba(' + (v + 4) + ',' + v + ',' + (v + 2) + ',0.45)';
    g.fillRect(Math.random() * 128, Math.random() * 256, 2, 2);
  }
  g.fillStyle = 'rgba(248,246,240,0.92)';
  g.fillRect(5, 0, 3, 256); g.fillRect(120, 0, 3, 256);
  g.fillRect(62, 24, 4, 80); g.fillRect(62, 152, 4, 80);
  return world_tex(c);
}
function scJp_petalTex() {
  const c = world_canvas(32, 32), g = c.getContext('2d');
  g.translate(16, 16); g.rotate(0.5);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, 12);
  gr.addColorStop(0, 'rgba(255,236,242,1)'); gr.addColorStop(0.7, 'rgba(250,190,210,0.95)'); gr.addColorStop(1, 'rgba(250,180,205,0)');
  g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2); g.fill();
  return new THREE.CanvasTexture(c);
}
function scJp_waterTex() {
  const c = world_canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#5f9fbf'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(225,245,255,0.55)'; g.lineWidth = 2;
  for (let i = 0; i < 18; i++) { g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 5 + Math.random() * 12, 1.5 + Math.random() * 2, 0, 0, 6.3); g.stroke(); }
  return world_tex(c);
}

worldRegisterScene({
  id: 'japan', name: 'Sakura Japan', desc: 'Spring shrine road under Mt Fuji: torii tunnel, pagoda hairpins, sakura descent',
  sw: ['#f4a7c0', '#d23a2c', '#f7f2ea', '#5f8f4a', '#7fa8d8'],
  pts: SCJP_PTS,
  layout: {
    halfWidth: SCJP_HW,
    crests: [[0.790, 0.011, 2.0]],  // one small hop on the straight descent; the next bend is >150 m after it
    zones: [
      { type: 'nitro', t0: 0.030, t1: 0.044, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.112, t1: 0.126, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.512, t1: 0.526, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.690, t1: 0.704, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.810, t1: 0.824, l0: -5, l1: 5 },
      { type: 'water', t0: 0.918, t1: 0.934, l0: -SCJP_HW, l1: SCJP_HW },
      { type: 'water', t0: 0.560, t1: 0.578, l0: -SCJP_HW, l1: 2 }
    ],
    obst: [[0.058, 7, 1], [0.100, 6.5, 0], [0.180, -6.5, 2], [0.232, 7, 0], [0.262, -7, 1], [0.378, 7, 2], [0.392, -7, 0],
      [0.496, 7, 1], [0.545, -7, 0], [0.600, 7, 2], [0.665, -7, 1], [0.745, 7, 0], [0.860, -7, 2], [0.958, 7, 1]],
    cans: [[0.080, 0], [0.200, -3], [0.200, 3], [0.250, 0], [0.365, 0], [0.505, -4], [0.505, 4], [0.640, 3], [0.775, 0],
      [0.845, 0], [0.895, -3], [0.975, 0]],
    peaks: null, hs: 0.6, baseK: 0.8
  },
  theme: {
    sky: 0xf2d9c8, fog: [0xf0dccd, 80, 600], road: 'stone', edge: 'white', roadTex: scJp_roadTex,
    skyDome: [0x6f9fd6, 0xf8dcc4], sunGlow: [0xffd6a0, 0.9],
    hemi: [0xffeef2, 0x6c7a4c, 1.05], amb: [0xffe2d2, 0.32], sun: [0xffd49a, 2.0, [-340, 170, 150]],
    ramp: { grass: 0x6f9a48, grass2: 0x98b45c, rock: 0x857a68, rock2: 0x62594c, snow: 0xffffff, rockH: [70, 130], rockHK: 0.8, rockSlope: [0.6, 1.1], snowH: [999, 1000], snowKill: 0 },
    roadRough: 0.8, roadMetal: 0.02,
    skin: { body: 0x8d887c, metal: 0, tip: 0xc8352b, ring: 0x2a2a2a, crate: 0x9c7046, band: 0x2b2b2b, beam: 0xc8352b, post: 0x2b2b2b, cap: 0x3a3a3a }
  },
  build(root, api) { return scJp_build(root, api); }
});

function scJp_build(root, api) {
  const C = SCJP_C, TS = api.trackSample, TQ = api.trackQuery, GH = api.groundHeight, L = api.TRACK.length;
  const rnd = scJp_rng(20260415), colliders = [], upd = [], reserved = [];
  const P = (t, lat) => { const s = TS(t); return { x: s.x - s.dz * lat, z: s.z + s.dx * lat, y: s.y, yaw: Math.atan2(s.dx, s.dz), s }; };
  const reserve = (x, z, r) => reserved.push([x, z, r]);
  const isRes = (x, z, r) => { for (const q of reserved) if (Math.hypot(x - q[0], z - q[1]) < q[2] + r) return true; return false; };
  const HW = api.TRACK.halfWidth || SCJP_HW;
  const free = (x, z, r) => TQ(x, z).dist >= HW + 4 + r && !isRes(x, z, r);
  const inT = (t, a) => t >= a[0] && t <= a[1];
  const lam = (o) => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o || {}));
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.85, metalness: 0 }, o || {}));

  // ---- sky backdrop: Mt Fuji + a ring of hazy hills (fog-free so they read through the haze) ----
  const fuji = new THREE.Mesh(scJp_fujiGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }));
  fuji.position.set(-1000, -70, -1080); fuji.renderOrder = -8; root.add(fuji); // north-west: ahead on the start straight, left of the torii climb
  const ridge = new THREE.Mesh(scJp_ridgeGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  ridge.renderOrder = -7; root.add(ridge);
  upd.push((dt, time, f) => { if (f) ridge.position.set(f.x * 0.9, 0, f.z * 0.9); });

  // ---- landmark sites ----
  // pagoda: deepest point inside hairpin 1
  let pg = { x: -75, z: -108, d: 0 };
  for (let gx = -75; gx <= -20; gx += 3) for (let gz = -125; gz <= -60; gz += 3) { const d = TQ(gx, gz).dist; if (d > pg.d) pg = { x: gx, z: gz, d }; }
  // shrine hall: north of the summit straight, front facing the road
  const shT = 0.524, shP = P(shT, -52), shRoad = P(shT, 0), shYaw = Math.atan2(shRoad.x - shP.x, shRoad.z - shP.z); // hall front faces the road
  // valley: koi pond beside the stream, inside the last bend
  const brT = (SCJP_BRIDGE[0] + SCJP_BRIDGE[1]) / 2, pond = P(brT, 44); pond.r = 13;
  const castle = { x: 470, z: 150 };
  reserve(pg.x, pg.z, 13); reserve(shP.x, shP.z, 22); reserve(pond.x, pond.z, pond.r + 4); reserve(castle.x, castle.z, 50);

  // ---- torii: tunnel over the west climb + start gate + shrine gate ----
  {
    const ms = [];
    const n = Math.floor((SCJP_TORII[1] - SCJP_TORII[0]) * L / 4.6);
    const tl = HW + 2.5, tw = tl / 13.5; // posts 2.5 m outside the road edge (geometry is built with posts at 13.5)
    for (let i = 0; i <= n; i++) {
      const t = SCJP_TORII[0] + (SCJP_TORII[1] - SCJP_TORII[0]) * i / n, p = P(t, 0);
      ms.push(scJp_mat4(p.x, p.y, p.z, p.yaw, tw, 1, 1));
      for (const sd of [-tl, tl]) { const q = P(t, sd); colliders.push({ kind: 'circle', x: q.x, z: q.z, r: 0.8, top: p.y + 10.5 }); }
    }
    const st = P(0.004, 0); ms.push(scJp_mat4(st.x, st.y, st.z, st.yaw, tw * 1.08, 1.22, 1.08));
    for (const sd of [-tl * 1.08, tl * 1.08]) { const q = P(0.004, sd); colliders.push({ kind: 'circle', x: q.x, z: q.z, r: 0.9, top: st.y + 13 }); }
    // shrine gate: stands on the approach between the road and the hall, perpendicular to the road (posts off the road)
    const g2 = P(shT, -27.5); ms.push(scJp_mat4(g2.x, GH(g2.x, g2.z) - 0.3, g2.z, shYaw, 0.4, 0.75, 0.6));
    scJp_inst(root, scJp_toriiGeo(), std({ roughness: 0.6 }), ms, null, true);
  }

  // ---- stone lanterns (shrine approach, hairpins, summit, valley) ----
  const lanterns = [];
  {
    const ms = [], bm = [], ranges = [[0.205, 0.61], [0.955, 1.0], [0.0, 0.03], [0.87, 0.912], [0.94, 0.955]];
    for (const [a, b] of ranges) {
      const n = Math.floor((b - a) * L / 21);
      for (let i = 0; i <= n; i++) {
        const t = a + (b - a) * i / n;
        for (const sd of [-(HW + 3.4), HW + 3.4]) {
          const q = P(t, sd), qq = TQ(q.x, q.z);
          if (qq.dist < HW + 2.6 || isRes(q.x, q.z, 2) || inT(t, SCJP_FALLS) || inT(t, SCJP_BRIDGE)) continue;
          ms.push(scJp_mat4(q.x, q.y, q.z, q.yaw)); bm.push(scJp_mat4(q.x, q.y + 2.42, q.z, q.yaw));
          colliders.push({ kind: 'circle', x: q.x, z: q.z, r: 0.75, top: q.y + 3.7 });
          lanterns.push(q);
        }
      }
    }
    scJp_inst(root, scJp_lanternGeo(), std({ roughness: 0.95 }), ms, null, true);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xe8d8b0, emissive: 0xffb860, emissiveIntensity: 0.9, roughness: 0.8 });
    scJp_inst(root, new THREE.BoxGeometry(0.85, 0.78, 0.85), boxMat, bm, null, false);
    upd.push((dt, time) => { boxMat.emissiveIntensity = 0.85 + 0.08 * Math.sin(time * 7.3) + 0.05 * Math.sin(time * 17.1); });
  }

  // ---- pagoda (inside hairpin 1) ----
  {
    const y = GH(pg.x, pg.z);
    const m = new THREE.Mesh(scJp_pagodaGeo(), std({ roughness: 0.75 }));
    m.position.set(pg.x, y - 0.3, pg.z); m.rotation.y = 0.35; m.scale.setScalar(1.25); m.castShadow = true; m.receiveShadow = true;
    root.add(m);
    colliders.push({ kind: 'circle', x: pg.x, z: pg.z, r: 9.5, top: y + 40 });
  }

  // ---- shrine hall (summit) ----
  {
    const y = GH(shP.x, shP.z);
    const m = new THREE.Mesh(scJp_shrineGeo(), std({ roughness: 0.8 }));
    m.position.set(shP.x, y + 0.6, shP.z); m.rotation.y = shYaw; m.castShadow = true; m.receiveShadow = true;
    root.add(m);
    colliders.push({ kind: 'circle', x: shP.x, z: shP.z, r: 17, top: y + 16 });
  }

  // ---- far-off white castle ----
  {
    const y = GH(castle.x, castle.z);
    const m = new THREE.Mesh(scJp_castleGeo(), std({ roughness: 0.8 }));
    m.position.set(castle.x, y - 2, castle.z); m.rotation.y = -0.9; m.scale.setScalar(1.5);
    root.add(m);
  }

  // ---- streams: valley stream (under the red bridge, from the koi pond) and the mountain stream below the shrine ----
  const waterTex = scJp_waterTex();
  const streamMat = api.polyOff(new THREE.MeshStandardMaterial({ map: waterTex, color: 0x9fd0e8, emissive: 0x24587a, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.88, depthWrite: false }), 2);
  const stream = (tc, lats, width, wig) => { // lats: ordered lateral stations; ribbon is cut where it would lie on the road
    const pts = [];
    for (let i = 0; i < lats.length - 1; i++) {
      const a = lats[i], b = lats[i + 1], n = Math.max(2, Math.ceil(Math.abs(b - a) / 2.5));
      for (let k = 0; k < n; k++) { const lat = a + (b - a) * k / n; pts.push(lat); }
    }
    pts.push(lats[lats.length - 1]);
    const pieces = [[]];
    for (const lat of pts) {
      if (Math.abs(lat) < HW + 1.2) { if (pieces[pieces.length - 1].length) pieces.push([]); continue; }
      pieces[pieces.length - 1].push(lat);
    }
    for (const pc of pieces) {
      if (pc.length < 2) continue;
      const pos = [], uv = [], idx = [];
      pc.forEach((lat, i) => {
        const s = TS(tc), bend = Math.abs(lat) > 20 ? wig * Math.sin(lat * 0.11) : 0;
        const fx = s.dx, fz = s.dz; // stream runs across the road, so its width is along the road direction
        const cx = s.x - s.dz * lat + fx * bend, cz = s.z + s.dx * lat + fz * bend;
        const w = width * (Math.abs(lat) < HW + 4 ? 0.8 : 1);
        for (const sg of [-1, 1]) {
          const x = cx + fx * w * 0.5 * sg, z = cz + fz * w * 0.5 * sg;
          pos.push(x, Math.max(GH(x, z), GH(cx, cz)) + 0.22, z); uv.push(sg < 0 ? 0 : 1, i * 0.4);
        }
        if (i < pc.length - 1) { const o = i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      const m = new THREE.Mesh(g, streamMat); m.receiveShadow = true; root.add(m);
    }
  };
  stream(brT, [pond.r + 31, 24, HW + 1, -HW - 1, -30, -60, -95], 6.5, 4);
  stream((SCJP_FALLS[0] + SCJP_FALLS[1]) / 2 - 0.002, [-75, -50, -30, -HW - 2, -HW - 1, HW + 1, HW + 2, 30, 55], 5, 3);
  upd.push((dt, time) => { waterTex.offset.set(time * 0.03, -time * 0.25); });

  // ---- red bridge: arched vermilion railings + fascia along both road edges over the valley stream ----
  {
    const parts = [], [t0, t1] = SCJP_BRIDGE, n = Math.ceil((t1 - t0) * L / 3.6);
    for (const sd of [-1, 1]) {
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const u = i / n, t = t0 + (t1 - t0) * u, q = P(t, sd * (HW + 1.5)), h = 1.1 + 0.85 * Math.sin(Math.PI * u);
        parts.push([new THREE.BoxGeometry(0.34, h + 2.2, 0.34), C.verm, scJp_mat4(q.x, q.y + (h - 2.2) / 2, q.z, q.yaw)]);
        parts.push([new THREE.SphereGeometry(0.26, 8, 6), C.gold, scJp_mat4(q.x, q.y + h + 0.2, q.z)]);
        const cur = { x: q.x, y: q.y + h, z: q.z, yb: q.y };
        if (prev) {
          const dx = cur.x - prev.x, dz = cur.z - prev.z, len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), pitch = Math.atan2(cur.y - prev.y, len);
          parts.push([new THREE.BoxGeometry(0.22, 0.24, len + 0.1), C.verm, scJp_mat4((cur.x + prev.x) / 2, (cur.y + prev.y) / 2, (cur.z + prev.z) / 2, yaw, 1, 1, 1, -pitch)]);
          parts.push([new THREE.BoxGeometry(0.14, 0.14, len), C.verm, scJp_mat4((cur.x + prev.x) / 2, (cur.yb + prev.yb) / 2 + 0.55, (cur.z + prev.z) / 2, yaw)]);
          const fq = P(t - (t1 - t0) / n / 2, sd * (HW + 1.1));
          parts.push([new THREE.BoxGeometry(0.5, 1.6, len + 0.2), C.verm, scJp_mat4(fq.x, fq.y - 0.8, fq.z, yaw)]);
          colliders.push({ kind: 'seg', ax: prev.x, az: prev.z, bx: cur.x, bz: cur.z, r: 0.35, top: cur.y + 0.4 });
        }
        prev = cur;
      }
    }
    const m = new THREE.Mesh(scJp_merge(parts), std({ roughness: 0.55 })); m.castShadow = true; m.receiveShadow = true; root.add(m);
  }

  // ---- safety: low stone walls on the OUTSIDE of every bend tighter than ~130 m (a car sliding wide bounces back) ----
  let wallLen = 0;
  {
    const parts = [], ds = 4, n = Math.floor(L / ds), WL = HW + 1.2, keep = new Int8Array(n);
    for (let i = 0; i < n; i++) { // mark bend samples (radius over a 12 m window) and which side is outside
      const t = i / n, a = TS(t - 6 / L), b = TS(t + 6 / L), cr = a.dx * b.dz - a.dz * b.dx;
      const R = 12 / Math.max(1e-4, Math.asin(Math.min(1, Math.abs(cr))));
      if (R < 130) keep[i] = cr > 0 ? -1 : 1; // turning right -> outside is the left (-) side
    }
    const side = new Int8Array(n); // extend 16 m before and 40 m after each bend (cars run wide on the exit)
    for (let i = 0; i < n; i++) if (keep[i]) for (let k = -4; k <= 10; k++) { const j = (i + k + n) % n; if (!side[j]) side[j] = keep[i]; }
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const ii = i % n, t = ii / n, sd = side[ii];
      const ok = sd && !inT(t, [SCJP_BRIDGE[0] - 0.004, SCJP_BRIDGE[1] + 0.004]);
      let cur = null;
      if (ok) { const q = P(t, sd * WL); if (TQ(q.x, q.z).dist >= HW + 0.9) cur = { x: q.x, y: q.y, z: q.z, sd }; }
      if (cur && prev && prev.sd === cur.sd) {
        const dx = cur.x - prev.x, dz = cur.z - prev.z, len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
        const mx = (cur.x + prev.x) / 2, mz = (cur.z + prev.z) / 2, my = (cur.y + prev.y) / 2, pitch = Math.atan2(cur.y - prev.y, len);
        parts.push([new THREE.BoxGeometry(0.8, 2.7, len + 0.12), (i & 1) ? C.stone : 0x8f8b82, scJp_mat4(mx, my - 0.25, mz, yaw, 1, 1, 1, -pitch)]);
        parts.push([new THREE.BoxGeometry(1.05, 0.22, len + 0.14), C.stoneD, scJp_mat4(mx, my + 1.18, mz, yaw, 1, 1, 1, -pitch)]);
        colliders.push({ kind: 'seg', ax: prev.x, az: prev.z, bx: cur.x, bz: cur.z, r: 0.5, top: my + 1.3 });
        wallLen += len;
      }
      prev = cur;
    }
    if (parts.length) { const m = new THREE.Mesh(scJp_merge(parts), std({ roughness: 0.95 })); m.castShadow = true; m.receiveShadow = true; root.add(m); }
  }

  // ---- koi pond: raised stone-rimmed pool, lily pads, koi, a little arched footbridge ----
  const koi = [];
  {
    let wy = -1e9; for (let a = 0; a < 12; a++) wy = Math.max(wy, GH(pond.x + Math.cos(a) * pond.r, pond.z + Math.sin(a) * pond.r));
    wy = Math.max(wy, GH(pond.x, pond.z)) + 0.35; pond.wy = wy;
    const pondTex = scJp_waterTex(); pondTex.repeat.set(3, 3);
    const water = new THREE.Mesh(new THREE.CircleGeometry(pond.r, 40), new THREE.MeshStandardMaterial({ map: pondTex, color: 0x6fb8b0, emissive: 0x1d4a50, emissiveIntensity: 0.4, roughness: 0.1, metalness: 0.35, transparent: true, opacity: 0.8, depthWrite: false }));
    water.rotation.x = -Math.PI / 2; water.position.set(pond.x, wy, pond.z); root.add(water);
    const bed = new THREE.Mesh(new THREE.CylinderGeometry(pond.r + 0.3, pond.r + 0.3, wy - GH(pond.x, pond.z) + 2.5, 32), new THREE.MeshStandardMaterial({ color: 0x3b4a40, roughness: 1 }));
    bed.position.set(pond.x, wy - 0.9 - (wy - GH(pond.x, pond.z) + 2.5) / 2, pond.z); root.add(bed);
    upd.push((dt, time) => { pondTex.offset.set(time * 0.01, time * 0.013); });
    // rim rocks
    const rm = [], rc = [];
    for (let i = 0; i < 46; i++) {
      const a = i / 46 * Math.PI * 2 + rnd() * 0.05, r = pond.r + 0.4 + rnd() * 0.6, x = pond.x + Math.cos(a) * r, z = pond.z + Math.sin(a) * r, s = 0.9 + rnd() * 0.8;
      rm.push(scJp_mat4(x, wy - 0.3, z, rnd() * 6, s * 1.3, s * 0.9, s)); rc.push(rnd() < 0.5 ? 0x8e8a80 : 0x6f6c66);
    }
    scJp_inst(root, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.95 }), rm, rc, false);
    // lily pads + lotus
    const lm = [], lc = [];
    for (let i = 0; i < 22; i++) {
      const a = rnd() * 6.283, r = pond.r * (0.45 + rnd() * 0.5), s = 0.6 + rnd() * 0.5;
      lm.push(scJp_mat4(pond.x + Math.cos(a) * r, wy + 0.04, pond.z + Math.sin(a) * r, rnd() * 6, s, 1, s)); lc.push(i % 6 === 0 ? 0xf7a6c4 : (i % 2 ? 0x4f8a3a : 0x63a044));
    }
    scJp_inst(root, new THREE.CylinderGeometry(1, 1, 0.06, 10), new THREE.MeshLambertMaterial(), lm, lc, false);
    // koi (animated)
    const kg = scJp_merge([[new THREE.SphereGeometry(0.4, 8, 6), 0xffffff, scJp_mat4(0, 0, 0, 0, 0.55, 0.42, 1.5)],
      [new THREE.ConeGeometry(0.3, 0.55, 4), 0xffffff, scJp_mat4(0, 0, -0.75, 0, 1, 0.3, 1, -Math.PI / 2)]]);
    const kc = [0xff6a1e, 0xf5f2ea, 0xd8302a, 0xffb83a, 0xff8a40, 0xf0ece0, 0xe04020, 0xffd060, 0xff6a1e, 0xfaf6ee, 0xd8302a, 0xff9a30];
    const km = kc.map(() => new THREE.Matrix4());
    const kim = scJp_inst(root, kg, new THREE.MeshLambertMaterial(), km, kc, false);
    for (let i = 0; i < kc.length; i++) koi.push({ r: 2.5 + rnd() * (pond.r - 5), w: (0.18 + rnd() * 0.25) * (rnd() < 0.5 ? -1 : 1), ph: rnd() * 6.28, wob: rnd() * 6 });
    const tmpM = new THREE.Matrix4();
    upd.push((dt, time) => {
      for (let i = 0; i < koi.length; i++) {
        const k = koi[i], a = k.ph + time * k.w, r = k.r + 1.2 * Math.sin(time * 0.3 + k.wob);
        const x = pond.x + Math.cos(a) * r, z = pond.z + Math.sin(a) * r;
        const yaw = Math.atan2(-Math.sin(a) * k.w, Math.cos(a) * k.w) + 0.25 * Math.sin(time * 4 + k.wob);
        tmpM.copy(scJp_mat4(x, wy - 0.28, z, yaw)); kim.setMatrixAt(i, tmpM);
      }
      kim.instanceMatrix.needsUpdate = true;
    });
    // arched footbridge across the pond
    const bp = [], span = pond.r * 2 + 2, ba = rnd() * 3;
    const ux = Math.cos(ba), uz = Math.sin(ba), byaw = Math.atan2(ux, uz);
    const NB = 12;
    for (let i = 0; i <= NB; i++) {
      const u = i / NB - 0.5, x = pond.x + ux * u * span, z = pond.z + uz * u * span, y = wy + 0.3 + 2.6 * Math.cos(u * Math.PI);
      if (i < NB) { // deck plank between station u and the next one, tilted to the arch
        const um = u + 0.5 / NB, ym = wy + 0.3 + 2.6 * Math.cos(um * Math.PI), sl = Math.atan(2.6 * Math.PI * Math.sin(um * Math.PI) / span);
        bp.push([new THREE.BoxGeometry(2.6, 0.25, span / NB + 0.12), C.wood, scJp_mat4(pond.x + ux * um * span, ym - 0.05, pond.z + uz * um * span, byaw, 1, 1, 1, sl)]);
      }
      for (const sd of [-1.25, 1.25]) {
        const px = x + uz * sd, pz = z - ux * sd;
        bp.push([new THREE.BoxGeometry(0.16, 1.0, 0.16), C.verm, scJp_mat4(px, y + 0.45, pz)]);
      }
    }
    for (const sd of [-1.25, 1.25]) for (let i = 0; i < NB; i++) {
      const u0 = i / NB - 0.5, u1 = (i + 1) / NB - 0.5, y0 = wy + 1.3 + 2.6 * Math.cos(u0 * Math.PI), y1 = wy + 1.3 + 2.6 * Math.cos(u1 * Math.PI);
      const x = pond.x + ux * (u0 + u1) / 2 * span + uz * sd, z = pond.z + uz * (u0 + u1) / 2 * span - ux * sd;
      bp.push([new THREE.BoxGeometry(0.14, 0.14, span / NB + 0.1), C.verm, scJp_mat4(x, (y0 + y1) / 2, z, byaw, 1, 1, 1, -Math.atan2(y1 - y0, span / NB))]);
    }
    const fb = new THREE.Mesh(scJp_merge(bp), std({ roughness: 0.6 })); fb.castShadow = true; root.add(fb);
  }

  // ---- rice terraces: flooded paddies stepped down the valley slopes (silver sky reflections + young green rice) ----
  {
    const em = [], wm = [], wc = [], CS = 9;
    const zonesR = [[-150, -60, 60, 175], [20, 110, 40, 150], [-60, 30, 120, 180]];
    for (const [x0, x1, z0, z1] of zonesR) for (let x = x0; x <= x1; x += CS) for (let z = z0; z <= z1; z += CS) {
      const jx = x + (rnd() - 0.5) * 1.2, jz = z + (rnd() - 0.5) * 1.2;
      if (!free(jx, jz, 7) || rnd() < 0.12) continue;
      let hmin = 1e9, hmax = -1e9;
      for (const [ox, oz] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5], [0, 0]]) { const h = GH(jx + ox, jz + oz); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
      const top = Math.ceil((hmax + 0.15) / 0.9) * 0.9 + 0.05, hgt = top - hmin + 1.2;
      em.push(scJp_mat4(jx, top - hgt / 2, jz, 0, CS + 0.02, hgt, CS + 0.02));
      wm.push(scJp_mat4(jx, top + 0.03, jz, 0, CS - 1.1, 1, CS - 1.1));
      const r = rnd(); wc.push(r < 0.6 ? (r < 0.3 ? 0xa9cdec : 0xc2dcf2) : (r < 0.82 ? 0x86bd50 : 0x9fcc5e));
    }
    scJp_inst(root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x7a7a44, roughness: 1 }), em, null, false);
    const pg2 = new THREE.PlaneGeometry(1, 1); pg2.rotateX(-Math.PI / 2);
    scJp_inst(root, pg2, new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.3, emissive: 0x4a6a96, emissiveIntensity: 0.3 }), wm, wc, false);
  }

  // ---- village houses along the start straight (south side) ----
  {
    const ms = [];
    for (let i = 0; i < 40 && ms.length < 14; i++) {
      const t = (0.93 + rnd() * 0.14) % 1, sd = rnd() < 0.75 ? -1 : 1, q = P(t, sd * (24 + rnd() * 22));
      if (!free(q.x, q.z, 6)) continue;
      ms.push(scJp_mat4(q.x, GH(q.x, q.z) - 0.2, q.z, q.yaw + (rnd() < 0.5 ? 0 : Math.PI / 2), 1 + rnd() * 0.3));
      reserve(q.x, q.z, 7);
      colliders.push({ kind: 'circle', x: q.x, z: q.z, r: 5, top: GH(q.x, q.z) + 7 });
    }
    scJp_inst(root, scJp_houseGeo(), std({ roughness: 0.9 }), ms, null, true);
  }

  // ---- bamboo grove (descent) ----
  {
    const ms = [], cs = [];
    for (let i = 0; i < 900 && ms.length < 460; i++) {
      const t = SCJP_BAMBOO[0] + rnd() * (SCJP_BAMBOO[1] - SCJP_BAMBOO[0]), sd = rnd() < 0.5 ? -1 : 1;
      const q = P(t, sd * (HW + 4.5 + Math.pow(rnd(), 1.4) * 34));
      if (TQ(q.x, q.z).dist < HW + 4 || isRes(q.x, q.z, 1)) continue;
      ms.push(scJp_mat4(q.x, GH(q.x, q.z) - 0.3, q.z, rnd() * 6.28, 0.8 + rnd() * 0.45, 0.75 + rnd() * 0.5, 0.8 + rnd() * 0.45, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.12));
      const v = 0.85 + rnd() * 0.25; cs.push(new THREE.Color(v, v, v * 0.95).getHex());
    }
    scJp_inst(root, scJp_bambooGeo(), lam(), ms, cs, true);
  }

  // ---- cherry trees ----
  {
    const ms = [], cs = [];
    const add = (x, z, s) => { ms.push(scJp_mat4(x, GH(x, z) - 0.2, z, rnd() * 6.28, s)); const v = 0.88 + rnd() * 0.12; cs.push(new THREE.Color(v, v * (0.94 + rnd() * 0.06), v).getHex()); };
    for (let i = 0; i < 1400 && ms.length < 300; i++) {
      const t = rnd();
      if (inT(t, SCJP_BAMBOO)) continue;
      const sd = rnd() < 0.5 ? -1 : 1, lat = sd * (HW + 7 + Math.pow(rnd(), 1.6) * 55), q = P(t, lat);
      if (!free(q.x, q.z, 3)) continue;
      add(q.x, q.z, 1.1 + rnd() * 0.8);
    }
    // clusters around the landmarks
    for (const [cx, cz, rr, n] of [[pg.x, pg.z, 24, 10], [shP.x, shP.z, 34, 16], [pond.x, pond.z, 26, 12]]) {
      for (let i = 0, k = 0; i < 80 && k < n; i++) {
        const a = rnd() * 6.283, r = rr * (0.55 + rnd() * 0.5), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (!free(x, z, 3)) continue;
        add(x, z, 1.3 + rnd() * 0.7); k++;
      }
    }
    const mat = lam({ emissive: 0x3a1822 });
    scJp_inst(root, scJp_cherryGeo(), mat, ms, cs, true);
  }

  // ---- pines / cedars: outer slopes and the mountain behind the shrine ----
  {
    const ms = [];
    for (let i = 0; i < 1500 && ms.length < 260; i++) {
      let x, z;
      if (i % 3 === 0) { x = -260 + rnd() * 520; z = -460 + rnd() * 200; }
      else { const t = rnd(), sd = rnd() < 0.5 ? -1 : 1, q = P(t, sd * (55 + rnd() * 120)); x = q.x; z = q.z; }
      if (!free(x, z, 3) || TQ(x, z).dist < 40) continue;
      ms.push(scJp_mat4(x, GH(x, z) - 0.3, z, rnd() * 6.28, 1.2 + rnd() * 1.1));
    }
    scJp_inst(root, scJp_pineGeo(), lam(), ms, null, true);
  }

  // ---- deer (Nara style) grazing near the pagoda and the shrine ----
  const deer = [];
  {
    const D = 0x9c6a40, DL = 0x6e4a2c, W = 0xf2e8d8;
    const g = scJp_merge([
      [new THREE.SphereGeometry(0.5, 8, 6), D, scJp_mat4(0, 1.05, 0, 0, 0.62, 0.6, 1.35)],
      [new THREE.CylinderGeometry(0.11, 0.16, 0.75, 6), D, scJp_mat4(0, 1.45, 0.55, 0, 1, 1, 1, 0.6)],
      [new THREE.SphereGeometry(0.2, 8, 6), D, scJp_mat4(0, 1.78, 0.82, 0, 0.8, 0.8, 1.5)],
      [new THREE.ConeGeometry(0.06, 0.25, 4), DL, scJp_mat4(0.12, 1.95, 0.72, 0, 1, 1, 1, 0, -0.5)],
      [new THREE.ConeGeometry(0.06, 0.25, 4), DL, scJp_mat4(-0.12, 1.95, 0.72, 0, 1, 1, 1, 0, 0.5)],
      [new THREE.SphereGeometry(0.12, 6, 4), W, scJp_mat4(0, 1.15, -0.66)],
      ...[[-0.18, 0.38], [0.18, 0.38], [-0.18, -0.4], [0.18, -0.4]].map(([x, z]) => [new THREE.CylinderGeometry(0.06, 0.045, 0.95, 5), DL, scJp_mat4(x, 0.47, z)])
    ]);
    const homes = [];
    for (let i = 0; i < 60 && homes.length < 7; i++) {
      const c = i % 2 ? pg : shP, a = rnd() * 6.283, r = 16 + rnd() * 14, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
      if (!free(x, z, 3)) continue;
      homes.push({ x, z, a: rnd() * 6.283, sp: 0.15 + rnd() * 0.2, r: 2 + rnd() * 3, ph: rnd() * 6 });
    }
    const dm = homes.map(() => new THREE.Matrix4());
    const dim = scJp_inst(root, g, lam(), dm, null, true);
    const tmp = new THREE.Matrix4();
    upd.push((dt, time) => {
      for (let i = 0; i < homes.length; i++) {
        const h = homes[i], graze = Math.sin(time * 0.4 + h.ph) > 0.2; // pause and graze, then amble on
        if (!graze) h.a += h.sp * dt;
        const x = h.x + Math.cos(h.a) * h.r, z = h.z + Math.sin(h.a) * h.r, yaw = Math.atan2(-Math.sin(h.a), Math.cos(h.a));
        tmp.copy(scJp_mat4(x, GH(x, z) + (graze ? 0 : 0.03 * Math.abs(Math.sin(time * 6 + i))), z, yaw, 1, 1, 1, graze ? 0.18 : 0));
        dim.setMatrixAt(i, tmp);
      }
      dim.instanceMatrix.needsUpdate = true;
    });
    for (const h of homes) deer.push(h);
  }

  // ---- cranes circling over the valley ----
  {
    const W = 0xf6f4f0, B = 0x1b1b1b;
    const body = scJp_merge([
      [new THREE.SphereGeometry(0.4, 8, 6), W, scJp_mat4(0, 0, 0, 0, 0.7, 0.6, 1.8)],
      [new THREE.CylinderGeometry(0.06, 0.09, 1.4, 5), B, scJp_mat4(0, 0.1, 1.2, 0, 1, 1, 1, Math.PI / 2 - 0.15)],
      [new THREE.SphereGeometry(0.13, 6, 4), 0xc8302a, scJp_mat4(0, 0.2, 1.9)],
      [new THREE.ConeGeometry(0.05, 0.5, 4), 0x6a6a50, scJp_mat4(0, 0.18, 2.2, 0, 1, 1, 1, Math.PI / 2)],
      [new THREE.CylinderGeometry(0.03, 0.03, 1.6, 4), B, scJp_mat4(0, -0.1, -1.4, 0, 1, 1, 1, Math.PI / 2)]
    ]);
    const wingG = scJp_merge([[new THREE.BoxGeometry(2.4, 0.05, 0.9), W, scJp_mat4(1.2, 0, 0)], [new THREE.BoxGeometry(0.8, 0.06, 0.7), B, scJp_mat4(2.55, 0, -0.1)]]);
    const NCr = 4, cr = [];
    for (let i = 0; i < NCr; i++) cr.push({ cx: -20 + rnd() * 60, cz: 40 + rnd() * 80, r: 70 + rnd() * 50, y: 120 + rnd() * 30, w: 0.07 + rnd() * 0.03, ph: i * 1.6 });
    const bm = cr.map(() => new THREE.Matrix4()), wm = [];
    for (let i = 0; i < NCr * 2; i++) wm.push(new THREE.Matrix4());
    const bim = scJp_inst(root, body, lam(), bm, null, false), wim = scJp_inst(root, wingG, lam({ side: THREE.DoubleSide }), wm, null, false);
    bim.frustumCulled = false; wim.frustumCulled = false;
    const tmp = new THREE.Matrix4(), base = new THREE.Matrix4(), wl = new THREE.Matrix4();
    upd.push((dt, time) => {
      for (let i = 0; i < NCr; i++) {
        const c = cr[i], a = c.ph + time * c.w, x = c.cx + Math.cos(a) * c.r, z = c.cz + Math.sin(a) * c.r;
        const y = c.y + 4 * Math.sin(time * 0.5 + i), yaw = Math.atan2(-Math.sin(a), Math.cos(a));
        base.copy(scJp_mat4(x, y, z, yaw, 1.6, 1.6, 1.6, 0, -0.25));
        bim.setMatrixAt(i, base);
        const fl = 0.55 * Math.sin(time * 3.2 + c.ph);
        for (const s of [-1, 1]) {
          wl.makeRotationZ(s < 0 ? Math.PI - fl : fl); // left wing mirrored
          tmp.multiplyMatrices(base, wl); wim.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), tmp);
        }
      }
      bim.instanceMatrix.needsUpdate = true; wim.instanceMatrix.needsUpdate = true;
    });
  }

  // ---- drifting cherry petals (around the camera focus) ----
  {
    const N = 1600, BX = 170, BY = 50, BZ = 170;
    const base = new Float32Array(N * 3), pos = new Float32Array(N * 3), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) { base[i * 3] = rnd() * BX; base[i * 3 + 1] = rnd() * BY; base[i * 3 + 2] = rnd() * BZ; ph[i] = rnd() * 6.28; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffd8e4, size: 0.55, map: scJp_petalTex(), transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true, alphaTest: 0.05 }));
    pts.frustumCulled = false; root.add(pts);
    const fc = { x: 0, y: 20, z: 0 }, wrap = (v, m) => ((v % m) + m) % m;
    upd.push((dt, time, f) => {
      if (f) { fc.x = f.x; fc.y = f.y; fc.z = f.z; }
      pts.position.set(fc.x, fc.y, fc.z);
      for (let i = 0; i < N; i++) {
        const j = i * 3, p = ph[i];
        pos[j] = wrap(base[j] + time * 2.4 + Math.sin(time * 1.3 + p) * 1.8 - fc.x, BX) - BX / 2;
        pos[j + 1] = wrap(base[j + 1] - time * (0.9 + (p % 0.8)) + Math.sin(time * 2.1 + p * 3) * 0.4 - fc.y, BY) - BY / 2 + 8;
        pos[j + 2] = wrap(base[j + 2] + time * 1.1 + Math.cos(time * 1.1 + p) * 1.8 - fc.z, BZ) - BZ / 2;
      }
      g.attributes.position.needsUpdate = true;
    });
  }

  return {
    colliders,
    update(dt, time, focus) { for (const u of upd) u(dt, time, focus); },
    stats: { wallLen: Math.round(wallLen), pagoda: pg, shrine: { x: shP.x, z: shP.z }, pond: { x: pond.x, z: pond.z }, lanterns: lanterns.length, deer: deer.length }
  };
}
