// scene_japan.js: "Sakura Japan" (v6 scene). Private prefix scJp_ / SCJP_.
// Round 3 (ver 2): a 2.8 km lap. Valley village (koi pond, red bridge, rice terraces) -> torii tunnel climb -> two
// hairpins round a five-storey pagoda -> summit shrine -> fast descent through a bamboo grove -> a flat night-time
// Tokyo district (skyscrapers, LED screens, neon, an elevated expressway and train, a lattice tower, a scramble crossing,
// vending machines, wet road reflections) -> back out at dawn through the rice fields to the valley.
// Mt Fuji smokes, glows and shows cooled lava rivers all race long and erupts on a random CHANCE (not a timer); a big
// eruption is followed a few seconds later by an EARTHQUAKE (foreshock rumble, camera shake, swinging lanterns, dust off
// the rooftops, a rockfall on ONE half of the road). Giant armoured samurai beside the road sweep katana across one half
// of the road (telegraphed). 16 crashables: smash them with nitro (+50), without nitro they still break but cost speed.
// Creatures: koi, deer, cranes (never crushable). Petals drift.
// Round 5: rain through the night district (neon-lit streaks + splashes, fading with the dusk/dawn ramp), wet-road
// reflections with fresnel, puddles, raindrop rings and distance blur, earthquakes, and a kaiju smash that picks a
// different tower, attack and landing spot every time and brings a roadside tower down beside the player.

const SCJP_PTS = [[-80, 2, 210], [-190, 4.6, 172], [-185, 15.6, 48], [-141, 25.8, -2], [-73, 34.3, -20], [-10, 39.4, -64], [-5, 42.8, -108],
  [-28, 46.2, -133], [-126, 49.6, -149], [-155, 52.2, -193], [-126, 54.8, -249], [62, 53, -234], [185, 28, -233], [300, 18, -245],
  [366, 18, -151], [361, 18, -23], [351, 18, 81], [368, 18, 200], [301, 18, 297], [223, 18, 278], [204, 18, 185], [233, 18, 70],
  [219, 18, -50], [185, 18, -98], [126, 17.5, -95], [89, 14, -20], [105, 9, 111], [44, 5, 220]];
const SCJP_HW = 12.5;                   // road half-width (layout.halfWidth); build() reads api.TRACK.halfWidth
const SCJP_TORII = [0.050, 0.092];      // torii tunnel t-range (straight climb on the west side)
const SCJP_BRIDGE = [0.948, 0.966];     // red bridge over the valley stream (water zone 0.951..0.963)
const SCJP_FALLS = [0.312, 0.328];      // mountain stream crossing past the shrine (water zone 0.315..0.325, left half)
const SCJP_BAMBOO = [0.345, 0.405];     // bamboo grove on the summit descent
const SCJP_CITY = [0.430, 0.835];       // flat night-time Tokyo district (road y = SCJP_CY)
const SCJP_RAMP = 0.054;                // ~150 m of dusk before the city and dawn after it
const SCJP_CY = 18;                     // city road height
const SCJP_SAM = [0.128, 0.210, 0.284, 0.452]; // samurai pairs (t at the figures)
const SCJP_SCRAMBLE = 0.522;            // scramble crossing on the east avenue
const SCJP_EXPRESS_Z = -205;            // elevated expressway runs east-west along this z (round 4d: moved south, off the kaiju approach)
const SCJP_TRAIN_X = 290;               // elevated train runs north-south along this x
const SCJP_TOWER = [450, -110];         // lattice tower site (round 4d: moved off the kaiju sightline)
// crashables: one per world obstacle (layout.obst, same order). Type ids index SCJP_CR_NAME.
const SCJP_OBST = [[0.020, 7, 1], [0.080, -7, 2], [0.105, 7, 1], [0.150, -6.5, 0], [0.336, 7, 2], [0.372, -7, 1], [0.396, 7, 1],
  [0.470, 7, 1], [0.655, 7, 2], [0.560, 7, 2], [0.645, -7, 0], [0.690, 7, 1], [0.745, -7, 2], [0.705, -7, 2], [0.920, -7, 1], [0.978, 7, 0]];
const SCJP_CR_TYPE = [0, 1, 2, 3, 1, 2, 0, 4, 5, 6, 7, 4, 5, 6, 2, 3];
const SCJP_CR_NAME = ['SAKE BARRELS', 'A LANTERN RACK', 'STRAW BALES', 'A TAIKO DRUM', 'A VENDING MACHINE', 'A TRAFFIC BARRIER', 'A RAMEN CART', 'A SIGNBOARD'];
const SCJP_CR_CUE = ['smashWood', 'smashWood', 'smashSoft', 'smashDrum', 'smashCans', 'smashMetal', 'smashWood', 'smashMetal'];
function scJp_inDistrict(x, z, m) { // the flat city ground (main block + the pocket round the U-turn)
  m = m || 0;
  return (x > 145 - m && x < 490 + m && z > -215 - m && z < 345 + m) || (x > 108 - m && x <= 145 + m && z > -135 - m && z < -55 + m)
    || (x > 470 - m && x < 640 + m && z > 300 - m && z < 490 + m); // + the flattened ground the kaiju stands on (NE)
}
function scJp_districtIn(x, z) { // signed distance-ish inside the district (positive inside)
  const a = Math.min(x - 145, 490 - x, z + 215, 345 - z), b = Math.min(x - 108, 146 - x, z + 135, -55 - z), c = Math.min(x - 470, 640 - x, z - 300, 490 - z);
  return Math.max(a, b, c);
}
const scJp_ss = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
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
  const blobs = [[0, 4.8, 0, 2.7, C.pink], [1.7, 4.2, 0.6, 2.0, C.pink2], [-1.6, 4.3, -0.5, 2.1, C.pink], [0.2, 5.4, -1.2, 1.9, C.pink3], [-0.4, 4.0, 1.5, 1.8, C.pink2]];
  for (const b of blobs) P.push([new THREE.IcosahedronGeometry(1, 0), b[4], scJp_mat4(b[0], b[1], b[2], b[0] * 2 + b[2], b[3], b[3] * 0.8, b[3])]); // low-poly (fast on software renderers)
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
    [new THREE.IcosahedronGeometry(1, 0), C.leaf, scJp_mat4(0.4, 9.4, 0.2, 0, 0.8, 1.9, 0.7, 0.3, -0.5)],
    [new THREE.IcosahedronGeometry(1, 0), 0x6fa044, scJp_mat4(-0.35, 11.5, -0.2, 1, 0.8, 2.0, 0.7, -0.3, 0.4)],
    [new THREE.IcosahedronGeometry(1, 0), C.leaf, scJp_mat4(0.05, 13.3, 0.1, 2, 0.6, 1.4, 0.55)]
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


// ======================= round 3 builders =======================
// instanced mesh split into spatial chunks so frustum culling skips the trees behind the camera (big win on software GL)
function scJp_instChunked(root, geo, mat, mats, cols, shadow, cell) {
  const groups = new Map(), v = new THREE.Vector3(), out = [];
  mats.forEach((m, i) => { v.setFromMatrixPosition(m); const k = Math.floor(v.x / cell) + ',' + Math.floor(v.z / cell); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
  for (const idx of groups.values()) out.push(scJp_inst(root, geo, mat, idx.map((i) => mats[i]), cols ? idx.map((i) => cols[i]) : null, shadow));
  return out;
}
// merge [geometry, colour, matrix] parts keeping uv (parts without uv get a constant uv)
function scJp_mergeUV(parts, cuv) {
  let n = 0; const gs = [];
  for (const [g0, c, m] of parts) {
    const flat = !!g0.userData.cuv, g = g0.index ? g0.toNonIndexed() : g0.clone(); g0.dispose();
    if (m) g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    gs.push([g, new THREE.Color(c), flat]); n += g.attributes.position.count;
  }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0; const cu = cuv || [0.02, 0.02];
  for (const [g, c, flat] of gs) {
    const cnt = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv && !flat) uv.set(g.attributes.uv.array, o * 2); else for (let i = 0; i < cnt; i++) { uv[(o + i) * 2] = cu[0]; uv[(o + i) * 2 + 1] = cu[1]; }
    for (let i = 0; i < cnt; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b; }
    o += cnt; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}
function scJp_cuv(g) { g.userData.cuv = true; return g; } // part uses the constant (roof) uv
// box with window-grid uvs: x in [-w/2,w/2], y in [0,h], z in [-d/2,d/2]; cw/ch = metres per texture repeat
function scJp_boxUV(w, h, d, cw, ch, uo, vo) {
  const pos = [], nor = [], uv = [];
  const quad = (a, b, c, e, n, uA, vA, uB, vB) => {
    const P = [a, b, c, a, c, e], U = [[uA, vA], [uB, vA], [uB, vB], [uA, vA], [uB, vB], [uA, vB]];
    for (let i = 0; i < 6; i++) { pos.push(P[i][0], P[i][1], P[i][2]); nor.push(n[0], n[1], n[2]); uv.push(U[i][0], U[i][1]); }
  };
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, vB = vo + h / ch;
  quad([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1], [0, 0, 1], uo, vo, uo + w / cw, vB);
  quad([x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0], [0, 0, -1], uo + 0.375, vo, uo + 0.375 + w / cw, vB);
  quad([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1], [1, 0, 0], uo + 0.625, vo, uo + 0.625 + d / cw, vB);
  quad([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0], [-1, 0, 0], uo + 0.25, vo, uo + 0.25 + d / cw, vB);
  quad([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0], [0, 1, 0], 0.015, 0.015, 0.03, 0.03);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
// facade textures: glass + mullions (map) and lit windows (emissive). 16 x 16 window cells per repeat.
function scJp_facadeTex(rnd) {
  const N = 512, cell = 32, cm = world_canvas(N, N), g = cm.getContext('2d'), ce = world_canvas(N, N), e = ce.getContext('2d');
  g.fillStyle = '#7f8792'; g.fillRect(0, 0, N, N);
  e.fillStyle = '#000'; e.fillRect(0, 0, N, N);
  const warm = ['#ffd49a', '#ffe2b8', '#ffc880'], cool = ['#e2f0ff', '#cfe4ff', '#f2f6ff'], rare = ['#8fd8ff', '#ff9ad0', '#b8ffcf'];
  for (let r = 0; r < 16; r++) {
    const rowMode = rnd(); // 0..0.25 office floor (all lit cool), 0.25..0.4 dark floor, else scattered warm/cool
    for (let c = 0; c < 16; c++) {
      const x = c * cell, y = r * cell, k = 40 + rnd() * 30 | 0;
      const gr = g.createLinearGradient(x, y, x + cell, y + cell);
      gr.addColorStop(0, 'rgb(' + (k - 6) + ',' + (k + 10) + ',' + (k + 34) + ')'); gr.addColorStop(1, 'rgb(' + (k + 22) + ',' + (k + 40) + ',' + (k + 66) + ')');
      g.fillStyle = gr; g.fillRect(x + 3, y + 4, cell - 6, cell - 7);
      let lit = null;
      if (rowMode < 0.25) lit = rnd() < 0.9 ? cool[(c + r) % 3] : null;
      else if (rowMode < 0.4) lit = rnd() < 0.08 ? warm[0] : null;
      else { const p = rnd(); lit = p < 0.28 ? warm[(rnd() * 3) | 0] : p < 0.45 ? cool[(rnd() * 3) | 0] : p < 0.48 ? rare[(rnd() * 3) | 0] : null; }
      if (lit) { e.fillStyle = lit; e.fillRect(x + 3, y + 4, cell - 6, cell - 7); if (rnd() < 0.3) { e.fillStyle = 'rgba(0,0,0,0.45)'; e.fillRect(x + 3, y + 4, (cell - 6) * rnd(), cell - 7); } }
    }
  }
  g.fillStyle = '#5e646c'; g.fillRect(0, 0, 40, 40); e.fillStyle = '#000'; e.fillRect(0, 0, 40, 40); // roof colour lives in the corner (uv ~0.02)
  return { map: world_tex(cm), emi: world_tex(ce) };
}
// fictional katakana-like glyph: 2-3 strokes from a small stroke set
function scJp_glyph(g, cx, cy, s, rnd) {
  const n = 2 + (rnd() < 0.5 ? 1 : 0);
  g.beginPath();
  for (let k = 0; k < n; k++) {
    const t = (rnd() * 6) | 0, ox = (rnd() - 0.5) * s * 0.3, oy = (k - (n - 1) / 2) * s * 0.32;
    if (t === 0) { g.moveTo(cx - s * 0.38 + ox, cy + oy); g.lineTo(cx + s * 0.38 + ox, cy + oy); }
    else if (t === 1) { g.moveTo(cx + ox, cy - s * 0.4); g.lineTo(cx + ox, cy + s * 0.4); }
    else if (t === 2) { g.moveTo(cx + s * 0.3, cy - s * 0.38 + oy * 0.3); g.quadraticCurveTo(cx + s * 0.1, cy + s * 0.1, cx - s * 0.36, cy + s * 0.38); }
    else if (t === 3) { g.moveTo(cx - s * 0.12 + ox, cy - s * 0.12 + oy); g.lineTo(cx + s * 0.08 + ox, cy + s * 0.06 + oy); }
    else if (t === 4) { g.moveTo(cx - s * 0.35, cy - s * 0.3 + oy * 0.4); g.lineTo(cx + s * 0.32, cy - s * 0.3 + oy * 0.4); g.quadraticCurveTo(cx + s * 0.25, cy + s * 0.15, cx - s * 0.2, cy + s * 0.4); }
    else { g.moveTo(cx - s * 0.3, cy - s * 0.35); g.lineTo(cx - s * 0.3, cy + s * 0.3); g.lineTo(cx + s * 0.32, cy + s * 0.3); }
  }
  g.stroke();
}
function scJp_neonAtlas(rnd) { // 8 vertical shop signs, 64 x 512 px each
  const c = world_canvas(512, 512), g = c.getContext('2d');
  const cols = ['#ff3ca6', '#3cf0ff', '#ffe14a', '#5cff7a', '#ff8a2a', '#b06bff', '#ff4848', '#cfe8ff'];
  g.fillStyle = '#0d0710'; g.fillRect(0, 0, 512, 512);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 8; i++) {
    const x = i * 64, col = cols[i], col2 = cols[(i + 3) % 8];
    g.fillStyle = i % 3 === 0 ? '#22081a' : (i % 3 === 1 ? '#061a22' : '#141414'); g.fillRect(x + 2, 2, 60, 508);
    g.shadowColor = col; g.shadowBlur = 10; g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(x + 6, 6, 52, 500);
    g.lineWidth = 5;
    const nG = 5 + (i % 2);
    for (let k = 0; k < nG; k++) { g.strokeStyle = k === nG - 1 ? col2 : col; g.shadowColor = g.strokeStyle; scJp_glyph(g, x + 32, 40 + k * (440 / nG) + 20, 40, rnd); }
    g.shadowBlur = 0;
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function scJp_zebraTex() { // white bars along v (repeat across u)
  const c = world_canvas(64, 16), g = c.getContext('2d');
  g.clearRect(0, 0, 64, 16); g.fillStyle = 'rgba(245,245,240,0.95)'; g.fillRect(8, 0, 32, 16);
  return world_tex(c);
}
function scJp_vendTex() { // vending machine front: rows of drinks behind glass + lit panel
  const c = world_canvas(64, 128), g = c.getContext('2d');
  g.fillStyle = '#eaf6ff'; g.fillRect(0, 0, 64, 128);
  const cc = ['#ff4040', '#3a8cff', '#ffd040', '#40d070', '#ff7ab8', '#f0f0f0', '#8a50ff', '#ff9a30'];
  for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { g.fillStyle = cc[(r * 3 + k * 5) % 8]; g.fillRect(5 + k * 9.5, 8 + r * 18, 6, 12); g.fillStyle = '#ffffff'; g.fillRect(5 + k * 9.5, 8 + r * 18, 6, 2); }
  g.fillStyle = '#1a1a22'; g.fillRect(4, 84, 56, 14); g.fillStyle = '#7fe0ff'; g.fillRect(8, 88, 20, 6); g.fillStyle = '#333'; g.fillRect(4, 104, 56, 18);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function scJp_softTex(inner, outer, blobs, rnd) { // soft round sprite (glow / smoke / cloud)
  const c = world_canvas(128, 128), g = c.getContext('2d');
  if (!blobs) { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  else for (let i = 0; i < blobs; i++) {
    const x = 30 + rnd() * 68, y = 34 + rnd() * 60, r = 18 + rnd() * 26, gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, inner); gr.addColorStop(1, outer); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
  }
  return new THREE.CanvasTexture(c);
}
function scJp_cloudTex(rnd) { // night cloud lit from below by the city (pink-orange underside)
  const c = world_canvas(256, 128), g = c.getContext('2d');
  for (let i = 0; i < 22; i++) {
    const x = 30 + rnd() * 196, y = 40 + rnd() * 50, r = 16 + rnd() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r);
    const lit = y > 64 ? 'rgba(255,150,170,0.55)' : 'rgba(150,140,190,0.45)';
    gr.addColorStop(0, lit); gr.addColorStop(1, 'rgba(60,50,90,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
  }
  return new THREE.CanvasTexture(c);
}
function scJp_moonTex() {
  const c = world_canvas(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(56, 56, 4, 64, 64, 46); gr.addColorStop(0, '#fffdf0'); gr.addColorStop(0.9, '#e8e4d0'); gr.addColorStop(1, 'rgba(232,228,208,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 46, 0, 6.3); g.fill();
  g.fillStyle = 'rgba(170,168,150,0.35)'; for (const [x, y, r] of [[50, 52, 9], [76, 70, 7], [62, 84, 5], [80, 48, 4]]) { g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill(); }
  return new THREE.CanvasTexture(c);
}
function scJp_flagTex(kind) { // samurai sashimono (0) / roadside nobori banner (1): fictional mon, no text
  const c = world_canvas(64, 160), g = c.getContext('2d');
  if (kind === 0) {
    g.fillStyle = '#f4efe2'; g.fillRect(0, 0, 64, 160); g.fillStyle = '#1a1414'; g.fillRect(0, 0, 64, 14); g.fillRect(0, 146, 64, 14);
    g.fillStyle = '#c8241c'; g.beginPath(); g.arc(32, 70, 22, 0, 6.3); g.fill();
    g.strokeStyle = '#1a1414'; g.lineWidth = 4; g.beginPath(); g.arc(32, 70, 26, 0, 6.3); g.stroke();
    g.fillStyle = '#f4efe2'; for (let k = 0; k < 3; k++) { const a = k * 2.09; g.beginPath(); g.arc(32 + Math.cos(a) * 9, 70 + Math.sin(a) * 9, 5, 0, 6.3); g.fill(); }
  } else {
    g.fillStyle = '#b81e1e'; g.fillRect(0, 0, 64, 160); g.fillStyle = '#f2e6c8'; g.fillRect(10, 18, 44, 124);
    g.strokeStyle = '#1a1414'; g.lineWidth = 6; g.lineCap = 'round';
    const r = scJp_rng(91); for (let k = 0; k < 4; k++) scJp_glyph(g, 32, 38 + k * 28, 22, r);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function scJp_slashTex() { // telegraph decal: glowing crescent slash + chevrons (additive)
  const c = world_canvas(128, 256), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 256);
  g.strokeStyle = '#ff5030'; g.lineWidth = 7; g.shadowColor = '#ff8040'; g.shadowBlur = 12;
  for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(-20, 128, 120 - k * 26, 112 - k * 22, 0, -1.2, 1.2); g.stroke(); }
  g.strokeStyle = '#ffd060'; g.lineWidth = 5;
  for (let y = 24; y < 256; y += 56) { g.beginPath(); g.moveTo(90, y); g.lineTo(116, y + 16); g.lineTo(90, y + 32); g.stroke(); }
  g.strokeStyle = '#ff3020'; g.lineWidth = 6; g.strokeRect(4, 4, 120, 248);
  return new THREE.CanvasTexture(c);
}

// LED video screens: procedural programmes (no texture uploads). aSeed picks programme + colours.
function scJp_screenMat() {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uK: { value: 0.8 } }]),
    vertexShader: [
      'attribute float aSeed; varying float vSeed; varying vec2 vUv;', '#include <fog_pars_vertex>',
      'void main(){ vUv = uv; vSeed = aSeed; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;', '#include <fog_vertex>', '}'
    ].join('\n'),
    fragmentShader: [
      'uniform float uTime; uniform float uK; varying float vSeed; varying vec2 vUv;', '#include <fog_pars_fragment>',
      'float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
      'vec3 hsv(float h, float s, float v){ vec3 k = clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); return v * mix(vec3(1.0), k, s); }',
      'void main(){',
      ' vec2 uv = vUv; float t = uTime + vSeed * 37.0; float pr = floor(fract(vSeed * 7.31) * 4.0); vec3 c;',
      ' if (pr < 0.5) {',
      '  vec2 p = uv - vec2(0.5, 0.58); float a = atan(p.y, p.x); float r = length(p * vec2(1.7, 1.0));',
      '  c = hsv(fract(a / 6.283 + r * 1.4 - t * 0.12 + vSeed), 0.85, 0.85) * (0.65 + 0.35 * sin(t * 2.0 + r * 18.0));',
      '  float ring = smoothstep(0.25, 0.235, r) - smoothstep(0.2, 0.185, r); c = mix(c, vec3(1.0), ring);',
      '  c = mix(c, vec3(1.0, 0.95, 0.85), smoothstep(0.09, 0.07, r) * (0.5 + 0.5 * sin(t * 3.0)));',
      '  if (uv.y < 0.17) { vec2 g = vec2(floor((uv.x + t * 0.22) * 16.0), floor(uv.y * 3.0 / 0.17)); c = vec3(0.04, 0.02, 0.06) + hsv(fract(vSeed + 0.15), 0.6, 1.0) * step(0.5, h21(g)); }',
      ' } else if (pr < 1.5) {',
      '  float colI = floor(uv.x * 9.0); float sp = 0.6 + h21(vec2(colI, 3.0)) * 1.6; float yy = uv.y * 6.0 + t * sp;',
      '  vec2 g = vec2(colI, floor(yy)); vec2 f = vec2(fract(uv.x * 9.0), fract(yy));',
      '  float on = step(0.3, h21(g)); float cellm = step(0.14, f.x) * step(f.x, 0.86) * step(0.1, f.y) * step(f.y, 0.9);',
      '  float strokes = step(0.45, h21(floor(f * vec2(3.0, 4.0)) + g * 7.13));',
      '  float head = smoothstep(0.85, 1.0, fract(-yy * 0.08 + h21(vec2(colI, 9.0))));',
      '  c = hsv(fract(vSeed * 3.0 + colI * 0.04), 0.75, 1.0) * on * cellm * strokes * (0.35 + 0.65 * head) + vec3(0.02, 0.0, 0.05);',
      ' } else if (pr < 2.5) {',
      '  float colI = floor(uv.x * 18.0); float hgt = 0.15 + 0.7 * abs(sin(t * 3.1 + colI * 0.7 + sin(t * 1.3 + colI)));',
      '  float bar = step(uv.y, hgt) * step(0.12, fract(uv.x * 18.0)) * step(fract(uv.x * 18.0), 0.88) * step(0.25, fract(uv.y * 24.0));',
      '  c = mix(vec3(0.05, 0.0, 0.12), hsv(0.78 - uv.y * 0.55 + vSeed, 0.9, 1.0), bar);',
      '  float r = length((uv - vec2(0.5, 0.62)) * vec2(1.78, 1.0)); c += vec3(0.25, 0.55, 1.0) * smoothstep(0.035, 0.0, abs(fract(r * 3.0 - t * 0.7) - 0.5) - 0.02) * 0.7;',
      ' } else {',
      '  vec2 p = (uv - vec2(0.5, 0.52)) * vec2(1.78, 1.0);',
      '  vec3 bg = mix(vec3(1.0, 0.5, 0.72), vec3(0.55, 0.72, 1.0), uv.y);',
      '  float open = 0.12 + 0.88 * smoothstep(0.02, 0.1, abs(fract(t * 0.16) - 0.5));',
      '  float shape = step(abs(p.y), 0.33 * open * sqrt(max(0.0, 1.0 - p.x * p.x / 0.4)));',
      '  float r = length(p - vec2(0.05 * sin(t * 0.6), 0.0));',
      '  vec3 iris = mix(vec3(0.18, 0.04, 0.42), vec3(0.35, 0.8, 1.0), smoothstep(0.25, 0.04, r));',
      '  iris = mix(iris, vec3(0.03), smoothstep(0.095, 0.075, r)); iris += vec3(1.0) * smoothstep(0.045, 0.025, length(p - vec2(-0.08, 0.09)));',
      '  vec3 eye = mix(vec3(1.0), iris, smoothstep(0.27, 0.25, r)); c = mix(bg, eye, shape);',
      '  c += vec3(1.0) * step(0.993, h21(floor(uv * vec2(64.0, 36.0)) + floor(t * 5.0)));',
      ' }',
      ' vec2 px = fract(uv * vec2(110.0, 62.0)); c *= 0.72 + 0.28 * step(0.22, px.x) * step(0.22, px.y);',
      ' c *= smoothstep(0.0, 0.015, uv.x) * smoothstep(1.0, 0.985, uv.x) * smoothstep(0.0, 0.02, uv.y) * smoothstep(1.0, 0.98, uv.y);',
      ' gl_FragColor = vec4(c * uK, 1.0);', '#include <fog_fragment>', '}'
    ].join('\n')
  });
}
// lava rivers on Fuji: front advances with uProg, brightness uHeat, flowing noise
function scJp_lavaMat() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: { value: 0 }, uProg: { value: 0 }, uHeat: { value: 0 } },
    vertexShader: 'attribute vec2 aR; varying vec2 vR; void main(){ vR = aR; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform float uTime; uniform float uProg; uniform float uHeat; varying vec2 vR;',
      'float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 15731.7); }',
      'float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }',
      'void main(){',
      ' float front = smoothstep(uProg, uProg - 0.04, vR.y);',
      ' float edge = 1.0 - vR.x * vR.x; float flow = n(vec2(vR.x * 3.0, vR.y * 26.0 - uTime * 1.6)) * 0.6 + n(vec2(vR.x * 7.0 + 3.0, vR.y * 60.0 - uTime * 3.0)) * 0.4;',
      ' float hot = clamp(flow * 1.2 - vR.y * 0.35 + uHeat * 0.4, 0.0, 1.0);',
      ' vec3 c = mix(vec3(0.55, 0.04, 0.0), vec3(1.0, 0.75, 0.2), hot * hot);',
      ' gl_FragColor = vec4(c * edge * front * (0.25 + 0.95 * uHeat), 1.0);',
      '}'
    ].join('\n')
  });
}
// wet-road reflection overlay: projects the mirrored emissive layer with ripples, streaks and a fresnel term
function scJp_wetMat(rt) { // round 5: puddles + fresnel + blur growing with the reflected distance + raindrop rings
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // + reflection, darker water
    uniforms: { tRef: { value: rt.texture }, tDep: { value: rt.depthTexture }, texMat: { value: new THREE.Matrix4() }, uTime: { value: 0 }, uK: { value: 0 }, uRain: { value: 0 },
      uNF: { value: new THREE.Vector2(0.1, 2000) }, uFog: { value: new THREE.Vector2(60, 620) } },
    vertexShader: [
      'uniform mat4 texMat; varying vec4 vP; varying vec3 vW; varying float vVZ;',
      'void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vP = texMat * w; vec4 mv = viewMatrix * w; vVZ = -mv.z; gl_Position = projectionMatrix * mv; }'
    ].join('\n'),
    fragmentShader: [
      'uniform sampler2D tRef; uniform sampler2D tDep; uniform float uTime; uniform float uK; uniform float uRain; uniform vec2 uNF; uniform vec2 uFog; varying vec4 vP; varying vec3 vW; varying float vVZ;',
      'float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
      'float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }',
      'vec2 rings(vec2 p){ vec2 o = vec2(0.0);', // expanding rings from raindrop impacts: two interleaved cell grids
      ' for (int g = 0; g < 1; g++) { vec2 q = p * 2.0 + float(g) * vec2(0.37, 0.61), id = floor(q), f = fract(q) - 0.5; float r = h(id + float(g) * 7.1);',
      '  vec2 c = (vec2(h(id + 3.3), h(id + 5.7)) - 0.5) * 0.6, d = f - c; float ph = fract(uTime * (1.1 + 0.7 * r) + r), dl = length(d), e = dl - ph * 0.42;',
      '  o += d / max(dl, 0.001) * exp(-e * e * 900.0) * (1.0 - ph) * step(0.5, r + 0.25); }',
      ' return o; }',
      'void main(){',
      ' vec2 uv = vP.xy / vP.w;',
      ' float wet = n(vW.xz * 0.05) * 0.6 + n(vW.xz * 0.17 + 7.0) * 0.4, pud = smoothstep(0.40, 0.66, wet);', // puddles vs drier patches, varying along the street
      ' vec2 chop = vec2(n(vW.xz * 1.9 + uTime * 0.8), n(vW.zx * 2.3 - uTime * 0.7)) - 0.5, rip = rings(vW.xz) * uRain;',
      ' uv += chop * (0.0045 - 0.003 * pud) * (0.5 + 0.5 * uRain) + rip * 0.0045 * (0.4 + 0.6 * pud);',
      ' float dR = texture2D(tDep, uv).x, zR = uNF.x * uNF.y / (uNF.y - dR * (uNF.y - uNF.x)), travel = clamp(zR - vVZ, 0.0, 400.0);', // how far the light travelled under the surface
      ' float rough = 1.0 - pud, lod = clamp(log2(1.0 + travel * 0.014), 0.0, 3.0) + 2.0 * rough, sp = (0.0015 + travel * 0.000025) * (1.0 + 5.0 * rough);',
      ' vec3 c = texture2D(tRef, uv, lod).rgb * 0.5;',
      ' c += (texture2D(tRef, uv + vec2(0.0, sp * 1.6), lod + 0.4).rgb + texture2D(tRef, uv - vec2(0.0, sp * 1.6), lod + 0.4).rgb) * 0.25;',
      ' vec3 V = normalize(cameraPosition - vW); float fr = 0.04 + 0.96 * pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);', // Schlick fresnel: mirror at grazing angles, dark straight down
      ' float depth = gl_FragCoord.z / gl_FragCoord.w, fogK = (1.0 - smoothstep(uFog.x, uFog.y, depth)) * uK;',
      ' c = c * fr * mix(0.2, 1.0, pud) * fogK * 2.0 + vec3(0.2, 0.25, 0.32) * length(rip) * 0.06 * pud * fogK;',
      ' gl_FragColor = vec4(c, (0.05 + 0.32 * pud) * fogK);', // premultiplied: the water darkens the asphalt under it
      '#include <colorspace_fragment>', '}'
    ].join('\n')
  });
}

// ---------- samurai (local: feet at y = 0, faces +z; ~10.5 m tall). Arms + katana pivot at (0, 7.0, 0.5) ----------
const SCJP_SAM_PIV = [0, 7.0, 0.5];
function scJp_samBodyGeo() {
  const P = [], IND = 0x262a4e, IRON = 0x2a2c33, LAC = 0x1c1a1a, RED = 0xa21f1a, GOLD = 0xc9a040, RED2 = 0x7a1414;
  for (const sx of [-1, 1]) {
    P.push([new THREE.CylinderGeometry(0.95, 1.3, 3.6, 10), IND, scJp_mat4(sx * 0.95, 1.8, 0)]);
    P.push([new THREE.BoxGeometry(1.0, 2.0, 0.3), IRON, scJp_mat4(sx * 0.95, 1.4, 1.15)]);
    P.push([new THREE.BoxGeometry(1.04, 0.12, 0.34), GOLD, scJp_mat4(sx * 0.95, 2.35, 1.16)]);
    P.push([new THREE.BoxGeometry(1.2, 0.5, 1.8), IRON, scJp_mat4(sx * 0.95, 0.25, 0.25)]);
  }
  for (let k = 0; k < 7; k++) { // kusazuri (tassets) round the waist
    const a = (k / 7) * Math.PI * 2, x = Math.sin(a) * 1.55, z = Math.cos(a) * 1.35;
    for (let b = 0; b < 3; b++) P.push([new THREE.BoxGeometry(1.25, 0.5, 0.22), b === 1 ? RED : LAC, scJp_mat4(x, 4.2 - b * 0.5, z, a, 1, 1, 1, 0.22)]);
    P.push([new THREE.BoxGeometry(1.27, 0.08, 0.24), GOLD, scJp_mat4(x, 4.45, z, a, 1, 1, 1, 0.22)]);
  }
  P.push([new THREE.BoxGeometry(3.3, 0.5, 2.4), 0xe8dcc0, scJp_mat4(0, 4.6, 0)]);   // obi
  P.push([new THREE.BoxGeometry(3.2, 2.9, 2.3), LAC, scJp_mat4(0, 6.2, 0)]);        // do
  for (let b = 0; b < 4; b++) P.push([new THREE.BoxGeometry(3.28, 0.16, 2.36), b % 2 ? GOLD : RED, scJp_mat4(0, 5.1 + b * 0.62, 0)]);
  P.push([new THREE.BoxGeometry(2.6, 1.3, 0.3), RED, scJp_mat4(0, 7.0, 1.2)]);      // chest plate
  for (const sx of [-1, 1]) { // sode (shoulder guards)
    for (let b = 0; b < 4; b++) P.push([new THREE.BoxGeometry(0.35, 0.62, 2.2), b % 2 ? RED : LAC, scJp_mat4(sx * 2.25, 7.6 - b * 0.6, 0, 0, 1, 1, 1, 0, sx * 0.32)]);
    P.push([new THREE.BoxGeometry(0.37, 0.1, 2.22), GOLD, scJp_mat4(sx * 2.3, 7.2, 0, 0, 1, 1, 1, 0, sx * 0.32)]);
  }
  P.push([new THREE.CylinderGeometry(0.55, 0.7, 0.6, 10), LAC, scJp_mat4(0, 7.95, 0)]);
  // kabuto, shikoro, crest
  P.push([new THREE.SphereGeometry(0.98, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), IRON, scJp_mat4(0, 8.6, 0, 0, 1, 0.85, 1)]);
  P.push([new THREE.CylinderGeometry(1.0, 1.7, 0.9, 14, 1, true), RED2, scJp_mat4(0, 8.25, -0.1)]);
  P.push([new THREE.CylinderGeometry(1.05, 1.85, 0.4, 14, 1, true), LAC, scJp_mat4(0, 7.85, -0.12)]);
  for (const sx of [-1, 1]) {
    P.push([new THREE.BoxGeometry(0.16, 2.3, 0.45), GOLD, scJp_mat4(sx * 0.55, 9.9, 0.55, 0, 1, 1, 1, 0, -sx * 0.42)]);
    P.push([new THREE.BoxGeometry(0.6, 0.7, 0.18), RED2, scJp_mat4(sx * 1.05, 8.35, 0.6, sx * 0.6)]); // fukigaeshi
  }
  P.push([new THREE.CylinderGeometry(0.32, 0.32, 0.08, 12), GOLD, scJp_mat4(0, 9.05, 0.92, 0, 1, 1, 1, Math.PI / 2)]);
  // oni mempo: red face, brows, nose, black moustache, white fangs
  P.push([new THREE.BoxGeometry(1.25, 1.05, 0.55), 0xb81818, scJp_mat4(0, 8.05, 0.72)]);
  P.push([new THREE.BoxGeometry(1.3, 0.18, 0.3), 0x5a0c0c, scJp_mat4(0, 8.45, 1.0, 0, 1, 1, 1, 0.25)]);
  P.push([new THREE.ConeGeometry(0.16, 0.5, 4), 0xb81818, scJp_mat4(0, 8.0, 1.1, 0, 1, 1, 1, Math.PI / 2)]);
  P.push([new THREE.BoxGeometry(1.0, 0.12, 0.12), 0x141010, scJp_mat4(0, 7.82, 1.02)]);
  for (const sx of [-1, 1]) P.push([new THREE.ConeGeometry(0.09, 0.36, 5), 0xf4f0e6, scJp_mat4(sx * 0.33, 7.75, 1.03)]);
  // sashimono pole
  P.push([new THREE.CylinderGeometry(0.09, 0.09, 8.5, 6), 0x2a2018, scJp_mat4(0, 9.0, -1.35)]);
  P.push([new THREE.BoxGeometry(2.4, 0.1, 0.1), 0x2a2018, scJp_mat4(0, 13.1, -1.35)]);
  return scJp_merge(P);
}
function scJp_samArmsGeo() { // relative to the pivot; blade along +z, slight upward sori
  const P = [], SL = 0x7a1414, KOTE = 0x1e1c1c, GOLD = 0xc9a040, STEEL = 0xd4dae2;
  for (const sx of [-1, 1]) {
    P.push([new THREE.CylinderGeometry(0.5, 0.42, 2.0, 8), SL, scJp_mat4(sx * 1.6, -0.3, 0.6, 0, 1, 1, 1, Math.PI / 2 - 0.4, 0)]);
    P.push([new THREE.CylinderGeometry(0.4, 0.34, 1.9, 8), KOTE, scJp_mat4(sx * 0.85, -0.55, 1.9, -sx * 0.55, 1, 1, 1, Math.PI / 2 - 0.1)]);
    P.push([new THREE.SphereGeometry(0.38, 8, 6), KOTE, scJp_mat4(sx * 0.22, -0.55, 2.7 + (sx > 0 ? 0.5 : 0))]);
  }
  P.push([new THREE.CylinderGeometry(0.18, 0.2, 1.8, 8), 0x161414, scJp_mat4(0, -0.55, 3.0, 0, 1, 1, 1, Math.PI / 2)]);
  for (let k = 0; k < 4; k++) P.push([new THREE.BoxGeometry(0.42, 0.06, 0.12), 0xf0ece0, scJp_mat4(0, -0.55, 2.3 + k * 0.42, 0, 1, 1, 1, 0, 0.8)]);
  P.push([new THREE.CylinderGeometry(0.6, 0.6, 0.14, 12), GOLD, scJp_mat4(0, -0.55, 3.95, 0, 1, 1, 1, Math.PI / 2)]);
  const N = 7, L0 = 4.05, BL = 15;
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N, z0 = L0 + u0 * BL, z1 = L0 + u1 * BL, y0 = -0.55 + 0.7 * u0 * u0, y1 = -0.55 + 0.7 * u1 * u1;
    const hgt = 0.85 * (1 - 0.55 * (u0 + u1) / 2), pitch = Math.atan2(y1 - y0, z1 - z0);
    P.push([new THREE.BoxGeometry(0.3, hgt, z1 - z0 + 0.04), STEEL, scJp_mat4(0, (y0 + y1) / 2, (z0 + z1) / 2, 0, 1, 1, 1, -pitch)]);
  }
  P.push([new THREE.ConeGeometry(0.3, 1.2, 4), STEEL, scJp_mat4(0, 0.15, L0 + BL + 0.5, 0, 1, 1, 1, Math.PI / 2)]);
  return scJp_merge(P);
}
function scJp_bladeGlowGeo() { // glowing cutting edge along the blade (MeshBasic: readable at night and in fog)
  const P = [], N = 7, L0 = 4.05, BL = 15;
  for (let i = 0; i < N; i++) {
    const u0 = i / N, u1 = (i + 1) / N, z0 = L0 + u0 * BL, z1 = L0 + u1 * BL, y0 = -0.55 + 0.7 * u0 * u0, y1 = -0.55 + 0.7 * u1 * u1;
    const hgt = 0.85 * (1 - 0.55 * (u0 + u1) / 2), pitch = Math.atan2(y1 - y0, z1 - z0);
    P.push([new THREE.BoxGeometry(0.36, 0.22, z1 - z0 + 0.04), 0xcff0ff, scJp_mat4(0, (y0 + y1) / 2 - hgt / 2, (z0 + z1) / 2, 0, 1, 1, 1, -pitch)]);
  }
  return scJp_merge(P);
}

// ---------- crashables (local: +z = along the road, centred, ground y = 0): body (lit) + glow (basic) ----------
function scJp_crashGeo(type) {
  const B = [], G = [], C = SCJP_C;
  if (type === 0) { // sake barrel stack (komodaru): straw-wrapped barrels with red labels, a lantern on top
    const spots = [[-1.25, 0], [0, 0], [1.25, 0], [-0.62, 1], [0.62, 1], [0, 2]];
    for (const [x, r] of spots) {
      const y = 0.5 + r * 1.0;
      B.push([new THREE.CylinderGeometry(0.6, 0.6, 1.0, 12), 0xe8dab0, scJp_mat4(x, y, 0)]);
      B.push([new THREE.TorusGeometry(0.61, 0.05, 4, 14), 0x5a3a20, scJp_mat4(x, y + 0.3, 0, 0, 1, 1, 1, Math.PI / 2)]);
      B.push([new THREE.TorusGeometry(0.61, 0.05, 4, 14), 0x5a3a20, scJp_mat4(x, y - 0.3, 0, 0, 1, 1, 1, Math.PI / 2)]);
      G.push([new THREE.BoxGeometry(0.5, 0.42, 0.62), 0xd8282a, scJp_mat4(x, y, -0.42)]);
    }
    G.push([new THREE.SphereGeometry(0.42, 10, 8), 0xff5a30, scJp_mat4(0, 3.45, 0, 0, 0.9, 1.15, 0.9)]);
  } else if (type === 1) { // paper lantern rack: wooden frame with six red chochin
    for (const z of [-1.6, 1.6]) B.push([new THREE.BoxGeometry(0.18, 3.0, 0.18), C.wood, scJp_mat4(0, 1.5, z)]);
    B.push([new THREE.BoxGeometry(0.2, 0.2, 3.6), C.wood, scJp_mat4(0, 2.9, 0)]);
    B.push([new THREE.BoxGeometry(0.2, 0.2, 3.6), C.wood, scJp_mat4(0, 1.5, 0)]);
    for (const z of [-1.6, 1.6]) B.push([new THREE.BoxGeometry(1.4, 0.15, 0.3), C.wood, scJp_mat4(0, 0.08, z)]);
    for (let k = 0; k < 6; k++) {
      const z = -1.2 + (k % 3) * 1.2, y = k < 3 ? 2.35 : 0.95;
      G.push([new THREE.SphereGeometry(0.42, 10, 8), k % 2 ? 0xff4a2a : 0xff2a24, scJp_mat4(0, y, z, 0, 0.85, 1.1, 0.85)]);
      B.push([new THREE.CylinderGeometry(0.2, 0.2, 0.12, 8), 0x1a1414, scJp_mat4(0, y + 0.48, z)]);
      B.push([new THREE.CylinderGeometry(0.2, 0.2, 0.12, 8), 0x1a1414, scJp_mat4(0, y - 0.48, z)]);
    }
  } else if (type === 2) { // rice-straw bale stack
    const spots = [[-0.75, 0, 0], [0.75, 0, 0], [-0.75, 0, 1], [0.75, 0, 1], [0, 1, 0], [0, 1, 1], [0, 2, 0.5]];
    for (const [z, r, xo] of spots) {
      B.push([new THREE.BoxGeometry(1.0, 0.85, 1.45), (r + xo) % 2 ? 0xdcbc6c : 0xcfae5e, scJp_mat4(-0.55 + xo * 1.1, 0.43 + r * 0.85, z)]);
      B.push([new THREE.BoxGeometry(1.02, 0.87, 0.06), 0x8a6a30, scJp_mat4(-0.55 + xo * 1.1, 0.43 + r * 0.85, z + 0.35)]);
      B.push([new THREE.BoxGeometry(1.02, 0.87, 0.06), 0x8a6a30, scJp_mat4(-0.55 + xo * 1.1, 0.43 + r * 0.85, z - 0.35)]);
    }
    G.push([new THREE.SphereGeometry(0.36, 10, 8), 0xffc040, scJp_mat4(0, 3.0, 0.5, 0, 0.9, 1.15, 0.9)]);
  } else if (type === 3) { // taiko drum on a stand
    B.push([new THREE.CylinderGeometry(1.05, 1.05, 1.4, 18), 0x7a2f16, scJp_mat4(0, 1.75, 0, 0, 1, 1, 1, Math.PI / 2)]);
    B.push([new THREE.CylinderGeometry(1.12, 1.12, 0.26, 18), 0x8a3a1c, scJp_mat4(0, 1.75, 0, 0, 1, 1, 1, Math.PI / 2)]);
    for (const z of [-0.72, 0.72]) B.push([new THREE.TorusGeometry(0.98, 0.06, 4, 20), 0xc9a040, scJp_mat4(0, 1.75, z)]);
    for (const z of [-0.71, 0.71]) G.push([new THREE.CircleGeometry(0.95, 18), 0xf2e2bc, scJp_mat4(0, 1.75, z, z > 0 ? 0 : Math.PI)]);
    for (const z of [-0.72, 0.72]) G.push([new THREE.CircleGeometry(0.34, 3), 0xc8241c, scJp_mat4(0, 1.75, z * 1.01, z > 0 ? 0 : Math.PI)]);
    for (const x of [-0.8, 0.8]) for (const z of [-0.6, 0.6]) B.push([new THREE.BoxGeometry(0.16, 1.1, 0.16), 0x2a1c12, scJp_mat4(x, 0.55, z, 0, 1, 1, 1, 0, x > 0 ? 0.3 : -0.3)]);
    B.push([new THREE.BoxGeometry(2.0, 0.14, 1.4), 0x2a1c12, scJp_mat4(0, 0.07, 0)]);
  } else if (type === 4) { // two vending machines side by side, glowing fronts face the oncoming cars (-z) and the road
    for (const x of [-0.62, 0.62]) {
      B.push([new THREE.BoxGeometry(1.15, 1.95, 0.95), x < 0 ? 0xf4f4f0 : 0xd02a2a, scJp_mat4(x, 0.98, 0)]);
      B.push([new THREE.BoxGeometry(1.2, 0.12, 1.0), 0x303036, scJp_mat4(x, 1.98, 0)]);
      G.push([new THREE.PlaneGeometry(0.95, 1.55), 0xffffff, scJp_mat4(x, 1.05, -0.48, Math.PI)]);
    }
  } else if (type === 5) { // traffic barriers: striped boards on A-frames + amber blinkers
    for (const x of [-0.95, 0.95]) {
      for (const z of [-0.45, 0.45]) B.push([new THREE.BoxGeometry(0.12, 1.3, 0.12), 0xf0f0f0, scJp_mat4(x, 0.62, z, 0, 1, 1, 1, z > 0 ? -0.22 : 0.22)]);
      for (let k = 0; k < 5; k++) B.push([new THREE.BoxGeometry(0.36, 0.32, 0.08), k % 2 ? 0xf6f6f2 : 0xff6a14, scJp_mat4(x - 0.72 + k * 0.36, 1.0, -0.36)]);
      for (let k = 0; k < 5; k++) B.push([new THREE.BoxGeometry(0.36, 0.22, 0.08), k % 2 ? 0xff6a14 : 0xf6f6f2, scJp_mat4(x - 0.72 + k * 0.36, 0.55, -0.36)]);
      G.push([new THREE.SphereGeometry(0.17, 8, 6), 0xffb020, scJp_mat4(x, 1.35, -0.36)]);
    }
  } else if (type === 6) { // ramen cart (yatai): wooden counter, wheels, roof, red lantern, navy noren
    B.push([new THREE.BoxGeometry(1.2, 1.0, 2.6), C.wood, scJp_mat4(0, 0.9, 0)]);
    B.push([new THREE.BoxGeometry(1.5, 0.1, 2.8), 0x8a6a46, scJp_mat4(0.12, 1.43, 0)]);
    for (const z of [-0.9, 0.9]) B.push([new THREE.CylinderGeometry(0.42, 0.42, 0.14, 12), 0x2a2018, scJp_mat4(-0.66, 0.42, z, 0, 1, 1, 1, 0, Math.PI / 2)]);
    for (const z of [-1.25, 1.25]) for (const x of [-0.5, 0.5]) B.push([new THREE.BoxGeometry(0.1, 1.4, 0.1), C.wood, scJp_mat4(x, 2.1, z)]);
    B.push([new THREE.BoxGeometry(1.8, 0.14, 3.0), 0x3a2a1a, scJp_mat4(0, 2.85, 0, 0, 1, 1, 1, 0, 0.12)]);
    B.push([new THREE.BoxGeometry(0.05, 0.55, 2.4), 0x1a2a5a, scJp_mat4(0.7, 2.5, 0)]);
    for (let k = 0; k < 3; k++) B.push([new THREE.CylinderGeometry(0.16, 0.12, 0.12, 8), 0xf4f0e6, scJp_mat4(0.25, 1.55, -0.7 + k * 0.7)]);
    G.push([new THREE.SphereGeometry(0.34, 10, 8), 0xff3020, scJp_mat4(0.75, 2.2, 1.05, 0, 0.85, 1.15, 0.85)]);
  } else { // standing illuminated signboard
    B.push([new THREE.BoxGeometry(1.1, 2.7, 0.5), 0x2a2a30, scJp_mat4(0, 1.35, 0)]);
    B.push([new THREE.BoxGeometry(1.5, 0.12, 0.9), 0x2a2a30, scJp_mat4(0, 0.06, 0)]);
    for (const z of [-0.26, 0.26]) G.push([new THREE.PlaneGeometry(0.95, 2.3), 0xffffff, scJp_mat4(0, 1.45, z, z > 0 ? 0 : Math.PI)]);
  }
  const body = scJp_merge(B), glow = G.length ? scJp_mergeUV(G) : null;
  if (type === 1 || type === 2) { body.rotateY(Math.PI / 2); if (glow) glow.rotateY(Math.PI / 2); } // frames/stacks face the oncoming cars
  return { body, glow };
}

// ---------- lattice tower (generic Tokyo-tower style): orange/white lattice, two decks, antenna ----------
function scJp_towerGeo() {
  const P = [], OR = 0xe2481c, WH = 0xf2f0ea, Hd = 150, rOf = (h) => h < Hd ? 3.4 + 19 * Math.pow(1 - h / Hd, 1.8) : 3.4;
  const band = (h) => (Math.floor(h / 22) % 2 ? WH : OR);
  const seg = (a, b, w, col) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
    const m = new THREE.Matrix4().lookAt(new THREE.Vector3(0, 0, 0), new THREE.Vector3(dx, dy, dz), new THREE.Vector3(0.0001, 1, 0));
    m.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    P.push([new THREE.BoxGeometry(w, w, len), col, m]);
  };
  const levels = [0, 10, 20, 31, 42, 54, 66, 78, 90, 104, 118, 134, 150];
  const corner = (h, i) => { const r = rOf(h), a = Math.PI / 4 + i * Math.PI / 2; return [Math.cos(a) * r * 1.414, h, Math.sin(a) * r * 1.414]; };
  for (let L = 0; L < levels.length - 1; L++) {
    const h0 = levels[L], h1 = levels[L + 1], col = band((h0 + h1) / 2);
    for (let i = 0; i < 4; i++) {
      const a0 = corner(h0, i), a1 = corner(h1, i), b0 = corner(h0, (i + 1) % 4), b1 = corner(h1, (i + 1) % 4);
      seg(a0, a1, 1.6 - L * 0.07, col);         // leg
      seg(a0, b1, 0.5, col); seg(b0, a1, 0.5, col); // X bracing on the face
      seg(a1, b1, 0.55, col);                   // horizontal
    }
  }
  P.push([new THREE.BoxGeometry(22, 5, 22), 0xd8d4cc, scJp_mat4(0, 92, 0)]);
  P.push([new THREE.BoxGeometry(23, 1, 23), OR, scJp_mat4(0, 95, 0)]);
  P.push([new THREE.BoxGeometry(10, 3.5, 10), 0xd8d4cc, scJp_mat4(0, 151, 0)]);
  for (let k = 0; k < 8; k++) P.push([new THREE.CylinderGeometry(1.2 - k * 0.12, 1.3 - k * 0.12, 11, 8), k % 2 ? WH : OR, scJp_mat4(0, 158 + k * 11, 0)]);
  P.push([new THREE.CylinderGeometry(0.2, 0.3, 12, 6), WH, scJp_mat4(0, 250, 0)]);
  // base pavilion
  P.push([new THREE.BoxGeometry(30, 7, 30), 0xcfd2d6, scJp_mat4(0, 3.5, 0)]);
  return scJp_merge(P);
}

worldRegisterScene({
  id: 'japan', name: 'Sakura Japan', ver: 2,
  desc: 'Shrine road under an erupting Mt Fuji, samurai guards, then night-time Tokyo in the rain-wet neon',
  sw: ['#f4a7c0', '#d23a2c', '#1a1440', '#ff3ca6', '#3cf0ff'],
  pts: SCJP_PTS,
  layout: {
    halfWidth: SCJP_HW,
    crests: [],
    zones: [
      { type: 'nitro', t0: 0.062, t1: 0.070, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.300, t1: 0.307, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.495, t1: 0.503, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.715, t1: 0.723, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.875, t1: 0.883, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.985, t1: 0.993, l0: -5, l1: 5 },
      { type: 'water', t0: 0.951, t1: 0.963, l0: -SCJP_HW, l1: SCJP_HW },
      { type: 'water', t0: 0.315, t1: 0.325, l0: -SCJP_HW, l1: 2 }
    ],
    obst: SCJP_OBST,
    cans: [[0.030, 0], [0.075, 3], [0.115, 0], [0.198, 0], [0.276, 0], [0.332, -3], [0.380, 0], [0.462, -3], [0.528, 3], [0.556, 0],
      [0.650, 0], [0.728, -3], [0.748, 3], [0.862, 0], [0.935, 0], [0.990, -3]],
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
// ---------- countryside: everything from rounds 1-2 (shrine road, valley, pagoda, bamboo, creatures) ----------
function scJp_country(K) {
  const C = SCJP_C, { root, api, TS, TQ, GH, L, rnd, colliders, upd, P, reserve, isRes, HW, inT, lam, std } = K;
  const free = K.country; // never inside the city district

  // ---- landmark sites ----
  // pagoda: deepest point inside hairpin 1
  let pg = { x: -75, z: -108, d: 0 };
  for (let gx = -75; gx <= -20; gx += 3) for (let gz = -125; gz <= -60; gz += 3) { const d = TQ(gx, gz).dist; if (d > pg.d) pg = { x: gx, z: gz, d }; }
  // shrine hall: north of the summit straight, front facing the road
  const shT = 0.294, shP = P(shT, -52), shRoad = P(shT, 0), shYaw = Math.atan2(shRoad.x - shP.x, shRoad.z - shP.z); // hall front faces the road
  // valley: koi pond beside the stream, inside the last bend
  const brT = (SCJP_BRIDGE[0] + SCJP_BRIDGE[1]) / 2, pond = P(brT, 44); pond.r = 13;
  const castle = { x: -440, z: 330 }; // far-off white castle, south-west (ahead on the start straight)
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
    scJp_inst(root, scJp_toriiGeo(), lam(), ms, null, true);
  }

  // ---- stone lanterns (shrine approach, hairpins, summit, valley) ----
  const lanterns = [];
  {
    const ms = [], bm = [], ranges = [[0.115, 0.342], [0.975, 1.0], [0.0, 0.017], [0.93, 0.948], [0.966, 0.975]];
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
    scJp_instChunked(root, scJp_lanternGeo(), lam(), ms, null, true, 150);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xe8d8b0, emissive: 0xffb860, emissiveIntensity: 0.9, roughness: 0.8 });
    scJp_instChunked(root, new THREE.BoxGeometry(0.85, 0.78, 0.85), boxMat, bm, null, false, 150);
    upd.push((dt, time) => { boxMat.emissiveIntensity = 0.85 + 0.08 * Math.sin(time * 7.3) + 0.05 * Math.sin(time * 17.1); });
  }

  // ---- pagoda (inside hairpin 1) ----
  {
    const y = GH(pg.x, pg.z);
    const m = new THREE.Mesh(scJp_pagodaGeo(), lam());
    m.position.set(pg.x, y - 0.3, pg.z); m.rotation.y = 0.35; m.scale.setScalar(1.25); m.castShadow = true; m.receiveShadow = true;
    root.add(m);
    colliders.push({ kind: 'circle', x: pg.x, z: pg.z, r: 9.5, top: y + 40 });
  }

  // ---- shrine hall (summit) ----
  {
    const y = GH(shP.x, shP.z);
    const m = new THREE.Mesh(scJp_shrineGeo(), lam());
    m.position.set(shP.x, y + 0.6, shP.z); m.rotation.y = shYaw; m.castShadow = true; m.receiveShadow = true;
    root.add(m);
    colliders.push({ kind: 'circle', x: shP.x, z: shP.z, r: 17, top: y + 16 });
  }

  // ---- far-off white castle ----
  {
    const y = GH(castle.x, castle.z);
    const m = new THREE.Mesh(scJp_castleGeo(), lam());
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
    const m = new THREE.Mesh(scJp_merge(parts), lam()); m.castShadow = true; m.receiveShadow = true; root.add(m);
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
      const ok = sd && !inT(t, [SCJP_BRIDGE[0] - 0.004, SCJP_BRIDGE[1] + 0.004]) && !inT(t, [SCJP_CITY[0] - 0.004, SCJP_CITY[1] + 0.004]); // the city has guardrails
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
    if (parts.length) { const m = new THREE.Mesh(scJp_merge(parts), lam()); m.castShadow = true; m.receiveShadow = true; root.add(m); }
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
    const fb = new THREE.Mesh(scJp_merge(bp), lam()); fb.castShadow = true; root.add(fb);
  }

  // ---- rice terraces: flooded paddies stepped down the valley slopes (silver sky reflections + young green rice) ----
  {
    const em = [], wm = [], wc = [], CS = 9;
    const zonesR = [[-150, -60, 60, 175], [-60, 40, 110, 185], [-50, 60, -10, 60]];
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
    scJp_instChunked(root, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0x7a7a44 }), em, null, false, 120);
    const pg2 = new THREE.PlaneGeometry(1, 1); pg2.rotateX(-Math.PI / 2);
    scJp_instChunked(root, pg2, new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0.3, emissive: 0x4a6a96, emissiveIntensity: 0.3 }), wm, wc, false, 120);
  }

  // ---- village houses along the start straight (south side) ----
  {
    const ms = [];
    for (let i = 0; i < 40 && ms.length < 14; i++) {
      const t = (0.93 + rnd() * 0.12) % 1, sd = rnd() < 0.75 ? -1 : 1, q = P(t, sd * (24 + rnd() * 22));
      if (!free(q.x, q.z, 6)) continue;
      ms.push(scJp_mat4(q.x, GH(q.x, q.z) - 0.2, q.z, q.yaw + (rnd() < 0.5 ? 0 : Math.PI / 2), 1 + rnd() * 0.3));
      reserve(q.x, q.z, 7);
      colliders.push({ kind: 'circle', x: q.x, z: q.z, r: 5, top: GH(q.x, q.z) + 7 });
    }
    scJp_inst(root, scJp_houseGeo(), lam(), ms, null, true);
  }

  // ---- bamboo grove (descent) ----
  {
    const ms = [], cs = [];
    for (let i = 0; i < 900 && ms.length < 280; i++) {
      const t = SCJP_BAMBOO[0] + rnd() * (SCJP_BAMBOO[1] - SCJP_BAMBOO[0]), sd = rnd() < 0.5 ? -1 : 1;
      const q = P(t, sd * (HW + 4.5 + Math.pow(rnd(), 1.4) * 34));
      if (TQ(q.x, q.z).dist < HW + 4 || isRes(q.x, q.z, 1) || scJp_inDistrict(q.x, q.z, 6)) continue;
      ms.push(scJp_mat4(q.x, GH(q.x, q.z) - 0.3, q.z, rnd() * 6.28, 0.8 + rnd() * 0.45, 0.75 + rnd() * 0.5, 0.8 + rnd() * 0.45, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.12));
      const v = 0.85 + rnd() * 0.25; cs.push(new THREE.Color(v, v, v * 0.95).getHex());
    }
    for (const im of scJp_instChunked(root, scJp_bambooGeo(), lam(), ms, cs, false, 120)) im.receiveShadow = false;
  }

  // ---- cherry trees ----
  {
    const ms = [], cs = [];
    const add = (x, z, s) => { ms.push(scJp_mat4(x, GH(x, z) - 0.2, z, rnd() * 6.28, s)); const v = 0.88 + rnd() * 0.12; cs.push(new THREE.Color(v, v * (0.94 + rnd() * 0.06), v).getHex()); };
    for (let i = 0; i < 1400 && ms.length < 260; i++) {
      const t = rnd();
      if (inT(t, SCJP_BAMBOO) || inT(t, [SCJP_CITY[0] - 0.03, SCJP_CITY[1] + 0.03])) continue;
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
    for (const im of scJp_instChunked(root, scJp_cherryGeo(), mat, ms, cs, false, 140)) im.receiveShadow = false;
  }

  // ---- pines / cedars: outer slopes and the mountain behind the shrine ----
  {
    const ms = [];
    for (let i = 0; i < 1500 && ms.length < 220; i++) {
      let x, z;
      if (i % 3 === 0) { x = -260 + rnd() * 520; z = -460 + rnd() * 200; }
      else { const t = rnd(), sd = rnd() < 0.5 ? -1 : 1, q = P(t, sd * (55 + rnd() * 120)); x = q.x; z = q.z; }
      if (!free(x, z, 3) || TQ(x, z).dist < 40) continue;
      ms.push(scJp_mat4(x, GH(x, z) - 0.3, z, rnd() * 6.28, 1.2 + rnd() * 1.1));
    }
    for (const im of scJp_instChunked(root, scJp_pineGeo(), lam(), ms, null, false, 160)) im.receiveShadow = false;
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

  K.stats.wallLen = Math.round(wallLen); K.stats.pagoda = pg; K.stats.shrine = { x: shP.x, z: shP.z }; K.stats.pond = { x: pond.x, z: pond.z };
  K.stats.lanterns = lanterns.length; K.stats.deer = deer.length;
}

// ======================= build orchestration =======================
function scJp_segDist(x, z, s) {
  const dx = s[2] - s[0], dz = s[3] - s[1], l2 = dx * dx + dz * dz || 1;
  const u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / l2));
  return Math.hypot(x - s[0] - dx * u, z - s[1] - dz * u);
}
function scJp_ctx(root, api) {
  const TS = api.trackSample, TQ = api.trackQuery, GH = api.groundHeight, L = api.TRACK.length, HW = api.TRACK.halfWidth || SCJP_HW;
  const K = { root, api, TS, TQ, GH, L, HW, rnd: scJp_rng(20260415), colliders: [], upd: [], steps: [], resets: [], disposers: [],
    reserved: [], segRes: [], night: 0, nightT: 0, time: 0, lastStep: -1e9, stats: {}, cam: null, events: [] };
  K.P = (t, lat) => { const s = TS(t); return { x: s.x - s.dz * lat, z: s.z + s.dx * lat, y: s.y, yaw: Math.atan2(s.dx, s.dz), s, rx: -s.dz, rz: s.dx }; };
  K.reserve = (x, z, r) => K.reserved.push([x, z, r]);
  K.reserveSeg = (ax, az, bx, bz, r) => K.segRes.push([ax, az, bx, bz, r]);
  K.isRes = (x, z, r) => {
    for (const q of K.reserved) if (Math.hypot(x - q[0], z - q[1]) < q[2] + r) return true;
    for (const q of K.segRes) if (scJp_segDist(x, z, q) < q[4] + r) return true;
    return false;
  };
  K.free = (x, z, r) => TQ(x, z).dist >= HW + 4 + r && !K.isRes(x, z, r);
  K.country = (x, z, r) => K.free(x, z, r) && !scJp_inDistrict(x, z, 12 + (r || 0));
  K.inT = (t, a) => t >= a[0] && t <= a[1];
  K.lam = (o) => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o || {}));
  K.std = (o) => new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.85, metalness: 0 }, o || {}));
  K.layer1 = (o) => { o.layers.enable(1); return o; }; // emissive city layer: drawn into the wet-road reflection
  K.nightAt = (t) => { const [a, b] = SCJP_CITY, R = SCJP_RAMP; t -= Math.floor(t); return t < a ? scJp_ss(a - R, a, t) : t > b ? 1 - scJp_ss(b, b + R, t) : 1; };
  return K;
}
function scJp_build(root, api) {
  const K = scJp_ctx(root, api);
  scJp_country(K);
  scJp_fuji(K);
  scJp_sky(K);
  scJp_cityMusic(K);
  scJp_city(K);
  scJp_reflect(K);
  scJp_rain(K);
  scJp_samurai(K);
  scJp_crash(K);
  scJp_quake(K);
  scJp_kaiju(K);
  K.stats.colliders = K.colliders.length;
  return {
    colliders: K.colliders,
    update(dt, time, focus) {
      K.time = time;
      if (focus) K.nightT = K.nightAt(K.TQ(focus.x, focus.z).t);
      const d = K.nightT - K.night; K.night = Math.abs(d) > 0.5 ? K.nightT : K.night + d * Math.min(1, dt * 2.5); // jumps (teleports, resets) snap
      for (const u of K.upd) u(dt, time, focus);
    },
    step(dt, cars, fx) { K.lastStep = K.time; for (const s of K.steps) s(dt, cars, fx); },
    reset() { for (const r of K.resets) r(); },
    dispose() { for (const d of K.disposers) { try { d(); } catch (e) { /* ignore */ } } },
    stats: K.stats,
    _k: K // test hooks (samurai sites, crashables, erupt)
  };
}

// ======================= day <-> night (the city is at night; ~150 m of dusk/dawn either side) =======================
function scJp_sky(K) {
  const { root, api, rnd } = K, scene = api.scene, th = api.theme;
  const dome = root.children.find((o) => o.isMesh && o.renderOrder === -10 && o.geometry && o.geometry.type === 'SphereGeometry');
  const sunGlow = root.children.find((o) => o.isSprite && o.renderOrder === -9);
  let hemi = null, amb = null, sun = null;
  for (const o of scene.children) { if (o.isHemisphereLight) hemi = o; else if (o.isAmbientLight) amb = o; else if (o.isDirectionalLight) sun = o; }
  const c = (h) => new THREE.Color(h);
  const D = { bg: c(th.sky), fog: c(th.fog[0]), fn: th.fog[1], ff: th.fog[2], hs: c(th.hemi[0]), hg: c(th.hemi[1]), hi: th.hemi[2], ac: c(th.amb[0]), ai: th.amb[1], sc: c(th.sun[0]), si: th.sun[1] };
  const N = { bg: c(0x070a18), fog: c(0x16132c), fn: 45, ff: 640, hs: c(0x8494d8), hg: c(0x342a40), hi: 0.85, ac: c(0x8a92c8), ai: 0.32, sc: c(0xaab8ff), si: 0.45 };
  // sky dome: recolour the world's dome between its day gradient and a night gradient with a pink city glow on the horizon
  let dayCol = null, nightCol = null;
  if (dome && dome.geometry.attributes.color) {
    const pa = dome.geometry.attributes.position, ca = dome.geometry.attributes.color;
    dayCol = new Float32Array(ca.array); nightCol = new Float32Array(ca.array.length);
    const top = c(0x02030c), mid = c(0x0d1030), hor = c(0x5a2a4c), tmp = new THREE.Color();
    for (let i = 0; i < pa.count; i++) {
      const k = Math.max(0, Math.min(1, pa.getY(i) / 1000));
      tmp.copy(hor).lerp(mid, scJp_ss(0.02, 0.25, k)).lerp(top, scJp_ss(0.25, 0.9, k));
      nightCol[i * 3] = tmp.r; nightCol[i * 3 + 1] = tmp.g; nightCol[i * 3 + 2] = tmp.b;
    }
  }
  // stars (above Fuji's height in the sky), the moon, city-lit clouds: all fog-free, they follow the camera focus
  const NS = 900, sp = new Float32Array(NS * 3), sc = new Float32Array(NS * 3);
  for (let i = 0; i < NS; i++) {
    const a = rnd() * 6.283, e = 0.4 + rnd() * 1.1, r = 930;
    sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    const w = 0.7 + rnd() * 0.3; sc[i * 3] = w; sc[i * 3 + 1] = w; sc[i * 3 + 2] = w * (0.9 + rnd() * 0.2);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, opacity: 0, depthWrite: false }));
  stars.frustumCulled = false; stars.visible = false; root.add(stars);
  const moonDir = new THREE.Vector3(0.78, 0.52, 0.36).normalize();
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: scJp_moonTex(), fog: false, transparent: true, opacity: 0, depthWrite: false }));
  moon.scale.set(64, 64, 1); moon.visible = false; root.add(moon);
  const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: scJp_softTex('rgba(200,210,255,0.6)', 'rgba(200,210,255,0)'), fog: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  moonGlow.scale.set(260, 260, 1); moonGlow.visible = false; root.add(moonGlow);
  const cloudTex = scJp_cloudTex(rnd), clouds = [];
  for (let i = 0; i < 7; i++) {
    const a = -0.7 + i * 0.5 + rnd() * 0.2, e = 0.12 + rnd() * 0.16, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, fog: false, transparent: true, opacity: 0, depthWrite: false }));
    s.scale.set(320 + rnd() * 140, 120 + rnd() * 50, 1); s.visible = false; root.add(s);
    clouds.push({ s, d: new THREE.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)).multiplyScalar(720), w: rnd() * 6 });
  }
  let last = -1;
  const tc = new THREE.Color();
  K.upd.push((dt, time, f) => {
    const k = K.night, fx = f ? f.x : 0, fz = f ? f.z : 0;
    const on = k > 0.003;
    stars.visible = moon.visible = moonGlow.visible = on; for (const cl of clouds) cl.s.visible = on;
    if (on) {
      stars.position.set(fx, 0, fz); stars.material.opacity = k * (0.85 + 0.15 * Math.sin(time * 3.1));
      moon.position.set(fx + moonDir.x * 870, moonDir.y * 870, fz + moonDir.z * 870); moon.material.opacity = k;
      moonGlow.position.copy(moon.position); moonGlow.material.opacity = 0.35 * k;
      for (const cl of clouds) { cl.s.position.set(fx + cl.d.x + Math.sin(time * 0.02 + cl.w) * 20, cl.d.y + 40, fz + cl.d.z); cl.s.material.opacity = 0.75 * k; }
    }
    if (Math.abs(k - last) < 0.002) return;
    last = k;
    if (scene.background && scene.background.isColor) scene.background.lerpColors(D.bg, N.bg, k);
    if (scene.fog) { scene.fog.color.lerpColors(D.fog, N.fog, k); scene.fog.near = D.fn + (N.fn - D.fn) * k; scene.fog.far = D.ff + (N.ff - D.ff) * k; }
    if (hemi) { hemi.color.lerpColors(D.hs, N.hs, k); hemi.groundColor.lerpColors(D.hg, N.hg, k); hemi.intensity = D.hi + (N.hi - D.hi) * k; }
    if (amb) { amb.color.lerpColors(D.ac, N.ac, k); amb.intensity = D.ai + (N.ai - D.ai) * k; }
    if (sun) { sun.color.lerpColors(D.sc, N.sc, k); sun.intensity = D.si + (N.si - D.si) * k; }
    if (sunGlow) sunGlow.material.opacity = (th.sunGlow ? th.sunGlow[1] : 0.9) * (1 - k);
    if (dayCol) {
      const a = dome.geometry.attributes.color.array;
      for (let i = 0; i < a.length; i++) a[i] = dayCol[i] + (nightCol[i] - dayCol[i]) * k;
      dome.geometry.attributes.color.needsUpdate = true;
    }
    if (K.ridge) K.ridge.material.color.copy(tc.setRGB(1, 1, 1).lerp(c(0x2a2442), k));
  });
}
// tell the music when the player enters / leaves the night city (the style adds a neon synth layer)
function scJp_cityMusic(K) {
  K.cityMusic = null;
  K.resets.push(() => { K.cityMusic = null; });
  K.steps.push((dt, cars, fx) => { const c = K.night > 0.5; if (c !== K.cityMusic) { K.cityMusic = c; fx.cue(c ? 'jpCity' : 'jpCountry'); } });
}

// ======================= Mt Fuji (fog-free backdrop) + eruptions =======================
function scJp_fuji(K) {
  const { root, rnd } = K;
  const FX = -1000, FY = -70, FZ = -1080, H = 600, R0 = 860, R1 = 70;
  const fuji = new THREE.Mesh(scJp_fujiGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }));
  fuji.position.set(FX, FY, FZ); fuji.renderOrder = -8; root.add(fuji); // north-west: ahead on the start straight, left of the torii climb
  const ridge = new THREE.Mesh(scJp_ridgeGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }));
  ridge.renderOrder = -7; root.add(ridge); K.ridge = ridge;
  K.upd.push((dt, time, f) => { if (f) ridge.position.set(f.x * 0.9, 0, f.z * 0.9); });
  const CR = new THREE.Vector3(FX, FY + H - 6, FZ);
  const surfY = (r) => (r <= R1 ? FY + H - 9 : FY + H * (1 - Math.pow(Math.min(1, (r - R1) / (R0 - R1)), 1 / 1.9)));
  const glowTex = scJp_softTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');

  // lava rivers down the flanks facing the track
  const lavaMat = scJp_lavaMat();
  {
    const pos = [], ar = [], idx = [], angs = [0.82, 0.52, 1.12, 0.24, 1.42, -0.06, 1.72];
    let base = 0;
    angs.forEach((a0, i) => {
      const NV = 30, vEnd = 0.42 + (i % 3) * 0.06;
      for (let j = 0; j <= NV; j++) {
        const u = j / NV, v = 0.985 - u * (0.985 - vEnd), r = R1 + (R0 - R1) * Math.pow(1 - v, 1.9) + 6;
        const a = a0 + 0.06 * Math.sin(j * 0.55 + i * 1.7) + (i % 2 ? 0.04 : -0.04) * u, w = 10 + 40 * (1 - v);
        const cx = FX + Math.cos(a) * r, cz = FZ + Math.sin(a) * r, cy = FY + v * H + 4, ax = -Math.sin(a), az = Math.cos(a);
        pos.push(cx - ax * w / 2, cy, cz - az * w / 2, cx + ax * w / 2, cy, cz + az * w / 2); ar.push(-1, u, 1, u);
        if (j < NV) { const o = base + j * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      }
      base += (NV + 1) * 2;
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(ar, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, lavaMat); m.renderOrder = -6; m.frustumCulled = false; root.add(m);
  }
  // crater glow + flash
  const craterGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff6a20, fog: false, transparent: true, opacity: 0.15, depthWrite: false, blending: THREE.AdditiveBlending }));
  craterGlow.position.copy(CR).y += 30; craterGlow.scale.set(320, 260, 1); root.add(craterGlow);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xd8ccff, fog: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  flash.scale.set(420, 420, 1); flash.visible = false; root.add(flash);
  // lava fountain
  const NF = 520, fp = new Float32Array(NF * 3), fv = new Float32Array(NF * 3), fl = new Float32Array(NF), fc = new Float32Array(NF * 3);
  for (let i = 0; i < NF; i++) fp[i * 3 + 1] = -9999;
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fc, 3));
  const fountain = new THREE.Points(fg, new THREE.PointsMaterial({ size: 30, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  fountain.frustumCulled = false; root.add(fountain);
  let fNext = 0, fAcc = 0;
  // ash plume
  const smokeTex = scJp_softTex('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)', 9, rnd), puffs = [];
  for (let i = 0; i < 16; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: 0x3e3836, fog: false, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; root.add(s); puffs.push({ s, age: 99, x: 0, y: 0, z: 0, rot: 0 }); }
  let pNext = 0, pT = 0;
  // volcanic lightning (ribbons in a plane facing the track)
  const bolts = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(26 * 3), 3));
    const ix = []; for (let j = 0; j < 12; j++) { const o = j * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xece4ff, fog: false, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.visible = false; m.frustumCulled = false; root.add(m); bolts.push({ m, life: 0 });
  }
  let boltT = 0;
  const strike = () => {
    const b = bolts.find((q) => q.life <= 0) || bolts[0], pa = b.m.geometry.attributes.position;
    let x = CR.x + (rnd() - 0.5) * 160, y = CR.y + 170 + rnd() * 150, z = CR.z + (rnd() - 0.5) * 160;
    const ax = 0.73, az = -0.68;
    for (let j = 0; j <= 12; j++) {
      const w = 7 * (1 - j / 14);
      pa.setXYZ(j * 2, x - ax * w, y, z - az * w); pa.setXYZ(j * 2 + 1, x + ax * w, y, z + az * w);
      x += (rnd() - 0.5) * 44; y -= 14 + rnd() * 20; z += (rnd() - 0.5) * 44;
    }
    pa.needsUpdate = true; b.life = 0.09 + rnd() * 0.1; b.m.visible = true;
    flash.position.set(x, y + 90, z); flash.visible = true; flash.material.opacity = 0.65;
  };
  // eruption schedule: a CHANCE every few seconds, never a timetable, so a lap may pass a quiet mountain and the next
  // one blow up; between eruptions Fuji still smokes, glows and shows its cooled lava rivers. A big one shakes the ground.
  const E = { start: -1e9, first: -1, next: 10 + rnd() * 8, big: false, dur: 6.5 };
  K.eruptCue = 0; K.eruptLog = []; K.eruptState = E;
  const erupt = (time, big) => {
    E.start = time; E.big = !!big; E.dur = big ? 13 : 6.5; if (E.first < 0) E.first = time;
    K.eruptCue = big ? 2 : 1; K.stats.eruptions = (K.stats.eruptions || 0) + 1; if (big) K.stats.bigEruptions = (K.stats.bigEruptions || 0) + 1;
    K.eruptLog.push({ at: +time.toFixed(1), big: big ? 1 : 0, city: K.night > 0.5 ? 1 : 0 });
    if (big && K.quakeReq) K.quakeReq(3.4 + rnd() * 2.4, 'erupt');   // the earthquake follows a few seconds later
  };
  K.erupt = (big) => erupt(K.time, big !== false);
  K.resets.push(() => { E.start = -1e9; E.next = K.time + 10 + rnd() * 8; E.big = false; E.dur = 6.5; K.eruptCue = 0; K.eruptLog.length = 0; });
  K.upd.push((dt, time) => {
    if (time >= E.next) {
      E.next = time + 7 + rnd() * 5;
      const quiet = time - E.start, p = (K.night > 0.5 ? 0.3 : 0.6) * Math.min(1.8, 0.5 + quiet / 60); // Fuji is in view from the countryside: erupt mostly there
      if (quiet > 20 && rnd() < p) erupt(time, rnd() < 0.45 || quiet > 95);
    }
    const eT = time - E.start, k0 = E.big ? 1 : 0.55;
    const heat = (eT < 1.2 ? eT / 1.2 : eT < E.dur ? 1 : Math.max(0, 1 - (eT - E.dur) / 22)) * k0;
    const erupting = eT < E.dur;
    // rivers advance on the first eruption, then stay (cooling between eruptions)
    lavaMat.uniforms.uTime.value = time;
    lavaMat.uniforms.uProg.value = Math.min(1.05, 0.52 + (E.first < 0 ? 0 : (time - E.first) / 18));  // old cooled rivers from the start
    lavaMat.uniforms.uHeat.value = Math.max(0.17, heat);
    craterGlow.material.opacity = (0.2 + 0.07 * Math.sin(time * 0.6)) + 0.8 * heat * (0.85 + 0.15 * Math.sin(time * 11) * Math.sin(time * 7.3));
    craterGlow.scale.set(300 + 160 * heat, 240 + 180 * heat, 1);
    // fountain
    if (erupting) {
      fAcc += dt * (E.big ? 150 : 60) * Math.min(1, eT * 2);
      while (fAcc >= 1) {
        fAcc -= 1; const i = fNext, a = rnd() * 6.283, hs = 12 + rnd() * 40; fNext = (fNext + 1) % NF;
        fp[i * 3] = CR.x + (rnd() - 0.5) * 30; fp[i * 3 + 1] = CR.y + 4; fp[i * 3 + 2] = CR.z + (rnd() - 0.5) * 30;
        fv[i * 3] = Math.cos(a) * hs; fv[i * 3 + 1] = 70 + rnd() * 90; fv[i * 3 + 2] = Math.sin(a) * hs; fl[i] = 0.001;
      }
    }
    for (let i = 0; i < NF; i++) {
      if (fl[i] <= 0) continue;
      fl[i] += dt; fv[i * 3 + 1] -= 72 * dt;
      fp[i * 3] += fv[i * 3] * dt; fp[i * 3 + 1] += fv[i * 3 + 1] * dt; fp[i * 3 + 2] += fv[i * 3 + 2] * dt;
      const r = Math.hypot(fp[i * 3] - FX, fp[i * 3 + 2] - FZ);
      if ((fv[i * 3 + 1] < 0 && fp[i * 3 + 1] < surfY(r)) || fl[i] > 7) { fl[i] = 0; fp[i * 3 + 1] = -9999; continue; }
      const k = Math.min(1, fl[i] / 3.2); fc[i * 3] = 1; fc[i * 3 + 1] = 0.85 - 0.65 * k; fc[i * 3 + 2] = 0.35 - 0.33 * k;
    }
    fg.attributes.position.needsUpdate = true; fg.attributes.color.needsUpdate = true;
    // plume
    pT -= dt;
    if (pT <= 0) {                                   // the plume never stops: thin and grey when quiet, black and fast when it blows
      const act = eT < E.dur + 3; pT = act ? 0.55 : 2.2;
      const p = puffs[pNext]; pNext = (pNext + 1) % puffs.length;
      p.age = 0; p.big = act; p.x = CR.x + (rnd() - 0.5) * 30; p.y = CR.y + 20; p.z = CR.z + (rnd() - 0.5) * 30; p.rot = rnd() * 6; p.s.visible = true;
    }
    for (const p of puffs) {
      if (p.age > (p.big ? 24 : 17)) { p.s.visible = false; continue; }
      p.age += dt; const a = p.age;
      p.y += (p.big ? 30 : 17) * Math.exp(-a / 8) * dt; p.x += 9 * dt; p.z += 3 * dt;
      const sc = (p.big ? 70 : 38) + a * (p.big ? 20 : 9); p.s.position.set(p.x, p.y + sc * 0.3, p.z); p.s.scale.set(sc * 1.15, sc, 1); p.s.material.rotation = p.rot + a * 0.03;
      p.s.material.opacity = Math.min(1, a / 2) * (1 - scJp_ss(p.big ? 13 : 9, p.big ? 24 : 17, a)) * (p.big ? 0.85 : 0.5);
      const g = Math.max(0, Math.min(1, heat * (1 - a / 7)));
      p.s.material.color.setRGB(0.24 + 0.5 * g, 0.22 + 0.12 * g, 0.21 + 0.02 * g);
    }
    // lightning
    boltT -= dt;
    if (E.big && eT < 18 && eT > 2 && boltT <= 0) { boltT = 0.3 + rnd() * 1.1; strike(); }
    for (const b of bolts) { if (b.life > 0) { b.life -= dt; b.m.material.opacity = rnd() < 0.3 ? 0.4 : 1; if (b.life <= 0) b.m.visible = false; } }
    if (flash.visible) { flash.material.opacity -= dt * 5; if (flash.material.opacity <= 0) flash.visible = false; }
  });
  K.steps.push((dt, cars, fx) => { if (K.eruptCue) { const b = K.eruptCue === 2; K.eruptCue = 0; fx.cue(b ? 'eruptBig' : 'erupt'); } });
}

// ======================= the Tokyo district (flat, night) =======================
function scJp_city(K) {
  const { root, api, TQ, L, HW, P, rnd, colliders } = K, CY = SCJP_CY, [C0, C1] = SCJP_CITY, SC = SCJP_SCRAMBLE;
  const lay = K.layer1, BLD = [], glowTex = scJp_softTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const cityFx = []; // per-frame city updates (only run near the city)

  // ---- 1. flatten and repave the terrain mesh under the district (visual only; the road keeps its own height) ----
  const terr = root.children.find((o) => o.isMesh && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.count > 30000 && o.geometry.attributes.color);
  if (terr) {
    const pa = terr.geometry.attributes.position, ca = terr.geometry.attributes.color, cg = new THREE.Color(0x3a3b41), cg2 = new THREE.Color(0x4b4b50), tmp = new THREE.Color();
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), z = pa.getZ(i), din = scJp_districtIn(x, z);
      if (din < -32) continue;
      const w = scJp_ss(-32, 4, din), q = TQ(x, z), kr = scJp_ss(HW + 5, HW + 12, q.dist), y = pa.getY(i);
      pa.setY(i, y + (Math.min(CY - 0.12, q.y - 0.12) - y) * w * kr);
      tmp.copy(cg).lerp(cg2, 0.5 + 0.5 * Math.sin(x * 0.21) * Math.sin(z * 0.17));
      ca.setXYZ(i, ca.getX(i) + (tmp.r - ca.getX(i)) * w, ca.getY(i) + (tmp.g - ca.getY(i)) * w, ca.getZ(i) + (tmp.b - ca.getZ(i)) * w);
    }
    pa.needsUpdate = true; ca.needsUpdate = true; terr.geometry.computeVertexNormals(); terr.geometry.computeBoundingSphere();
  }

  // ---- reserved corridors: expressway, train viaduct, scramble side streets, tower ----
  const EZ = SCJP_EXPRESS_Z, TX = SCJP_TRAIN_X;
  K.reserveSeg(140, EZ, 500, EZ, 11); K.reserveSeg(TX, -215, TX, 352, 7);
  for (const sd of [-1, 1]) { const a = P(SC, sd * (HW + 2)), b = P(SC, sd * (HW + 90)); K.reserveSeg(a.x, a.z, b.x, b.z, 11); }
  K.reserve(SCJP_TOWER[0], SCJP_TOWER[1], 27);
  K.kj = scJp_kaijuPlan(K); // round 4: kaiju stations reserve their target buildings and the giant's ground first

  // ---- 2. sidewalks + side streets ----
  const segs = Math.ceil((C1 - C0) * L / 2.5);
  {
    const c = world_canvas(64, 64), g = c.getContext('2d'); g.fillStyle = '#77787c'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#5e5f63'; for (let k = 0; k < 4; k++) { g.fillRect(k * 16, 0, 1, 64); g.fillRect(0, k * 16, 64, 1); }
    const pav = api.polyOff(new THREE.MeshStandardMaterial({ map: world_tex(c), roughness: 0.55, metalness: 0.05 }), 1);
    for (const sd of [-1, 1]) {
      const m = new THREE.Mesh(api.strip(C0 - 0.004, C1 + 0.004, sd < 0 ? -(HW + 8) : HW + 1.3, sd < 0 ? -(HW + 1.3) : HW + 8, 0.06, segs, 4), pav); m.receiveShadow = true; root.add(m);
      const st = new THREE.Mesh(api.strip(SC - 8.5 / L, SC + 8.5 / L, sd < 0 ? -(HW + 92) : HW + 0.6, sd < 0 ? -(HW + 0.6) : HW + 92, 0.075, 3, 10), api.polyOff(new THREE.MeshStandardMaterial({ color: 0x303136, roughness: 0.7 }), 2));
      root.add(st);
    }
  }

  // ---- 3. guardrails along both edges (cars cannot leave the road in the city), gap at the scramble ----
  {
    const parts = [], step = 4, n = Math.floor((C1 - C0) * L / step), GL = HW + 1.05;
    for (const sd of [-1, 1]) {
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const t = C0 + (C1 - C0) * i / n, q = P(t, sd * GL);
        if (Math.abs(t - SC) < 11 / L || TQ(q.x, q.z).dist < HW + 0.7) { prev = null; continue; }
        parts.push([new THREE.BoxGeometry(0.16, 1.5, 0.16), 0x9a9ea6, scJp_mat4(q.x, q.y + 0.25, q.z, q.yaw)]);
        if (prev) {
          const dx = q.x - prev.x, dz = q.z - prev.z, len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), mx = (q.x + prev.x) / 2, mz = (q.z + prev.z) / 2, my = (q.y + prev.y) / 2;
          parts.push([new THREE.BoxGeometry(0.08, 0.34, len + 0.05), 0xc4c8ce, scJp_mat4(mx, my + 0.72, mz, yaw)]);
          parts.push([new THREE.BoxGeometry(0.08, 0.1, len + 0.05), 0xe8a020, scJp_mat4(mx, my + 0.95, mz, yaw)]);
          colliders.push({ kind: 'seg', ax: prev.x, az: prev.z, bx: q.x, bz: q.z, r: 0.35, top: q.y + 1.2 });
        }
        prev = q;
      }
    }
    const m = new THREE.Mesh(scJp_merge(parts), K.lam()); m.receiveShadow = true; root.add(m);
  }

  // ---- 4. buildings: a street wall along the road, then towers filling the blocks ----
  const fac = scJp_facadeTex(rnd), bParts = [];
  const tints = [0xffffff, 0xdfe6f0, 0xc6d2e6, 0xece2d6, 0xb4bcc8, 0x9eabc0, 0xd8d0e8];
  const okSpot = (x, z, w, d, yaw, minRoad) => {
    const ca = Math.cos(yaw), sa = Math.sin(yaw);
    for (const [lx, lz] of [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [0, 0], [0, d / 2], [0, -d / 2]]) {
      const px = x + lx * ca + lz * sa, pz = z - lx * sa + lz * ca;
      if (TQ(px, pz).dist < minRoad || !scJp_inDistrict(px, pz, -2)) return false;
    }
    if (K.isRes(x, z, Math.min(w, d) * 0.45)) return false;
    const r = Math.hypot(w, d) / 2;
    for (const b of BLD) if (Math.hypot(b.x - x, b.z - z) < (b.r + r) * 0.72) return false;
    return true;
  };
  const addBuilding = (x, z, w, d, h, yaw, front) => {
    const uo = ((rnd() * 16) | 0) / 16, vo = ((rnd() * 16) | 0) / 16, tint = tints[(rnd() * tints.length) | 0];
    const M = (lx, ly, lz) => scJp_mat4(x + lx * Math.cos(yaw) + lz * Math.sin(yaw), CY - 0.4 + ly, z - lx * Math.sin(yaw) + lz * Math.cos(yaw), yaw);
    const main = h > 50 && rnd() < 0.55 ? h * (0.72 + rnd() * 0.12) : h;
    bParts.push([scJp_boxUV(w, main + 0.4, d, 64, 56, uo, vo), tint, M(0, 0, 0)]);
    if (main < h) bParts.push([scJp_boxUV(w * 0.68, h - main, d * 0.68, 64, 56, uo + 0.5, vo), tint, M(0, main + 0.4, 0)]);
    const top = h + 0.4;
    for (let k = 0; k < 2 + ((rnd() * 3) | 0); k++) bParts.push([scJp_cuv(new THREE.BoxGeometry(1.5 + rnd() * 3, 1 + rnd() * 2, 1.5 + rnd() * 3)), 0x9aa0a8, M((rnd() - 0.5) * w * 0.6, top + 0.8, (rnd() - 0.5) * d * 0.6)]);
    if (h > 95 && rnd() < 0.6) bParts.push([scJp_cuv(new THREE.CylinderGeometry(0.25, 0.4, 14, 6)), 0xd0d0d0, M(0, top + 7, 0)]);
    BLD.push({ x, z, w, d, h, yaw, front, r: Math.hypot(w, d) / 2, top });
  };
  for (const sd of [-1, 1]) { // street wall
    let t = C0 + 0.002;
    while (t < C1 - 0.002) {
      const w = 13 + rnd() * 13, d = 14 + rnd() * 10; let h = rnd() < 0.15 ? 60 + rnd() * 40 : 16 + rnd() * 44;
      const q = P(t + w / 2 / L, sd * (HW + 9.2 + d / 2)), yaw = Math.atan2(-sd * q.rx, -sd * q.rz);
      { const cp = K.kjCap(q.x, q.z, Math.hypot(w, d) / 2), rr = rnd() * 4; h = Math.min(h, cp + (cp < 12 ? 0 : rr)); }
      if (okSpot(q.x, q.z, w, d, yaw, HW + 7.6)) addBuilding(q.x, q.z, w, d, h, yaw, true);
      t += (w + 1 + rnd() * 3) / L;
    }
  }
  for (let gx = 150; gx <= 486; gx += 30) for (let gz = -208; gz <= 342; gz += 30) { // blocks
    const x = gx + (rnd() - 0.5) * 10, z = gz + (rnd() - 0.5) * 10, w = 15 + rnd() * 15, d = 15 + rnd() * 15;
    const cdist = Math.hypot(x - 300, z - 60); let h = Math.max(30, (40 + rnd() * 110) * (1.15 - Math.min(0.5, cdist / 600)));
    { const cp = K.kjCap(x, z, Math.hypot(w, d) / 2), rr = rnd() * 4; h = Math.min(h, cp + (cp < 12 ? 0 : rr)); } // keep the kaiju readable over the rooftops
    const yaw = (rnd() < 0.7 ? 0 : 0.35) * (rnd() < 0.5 ? 1 : -1);
    if (okSpot(x, z, w, d, yaw, HW + 10)) addBuilding(x, z, w, d, h, yaw, false);
  }
  const bMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: fac.map, emissiveMap: fac.emi, emissive: 0xffffff, emissiveIntensity: 0.05 });
  const bMesh = lay(new THREE.Mesh(scJp_mergeUV(bParts), bMat)); bMesh.castShadow = true; bMesh.receiveShadow = true; root.add(bMesh);
  scJp_kaijuTargets(K, K.kj, fac);
  K.stats.buildings = BLD.length; K.bld = BLD; // test hook (kaiju clearance checks)

  // ---- 5. vertical neon signs + horizontal shop bands (one merged mesh, atlas of fictional glyph signs) ----
  const signPos = [], signUv = [];
  const quad = (b, corners, uvs) => { // corners in building-local coords
    const ca = Math.cos(b.yaw), sa = Math.sin(b.yaw), W = corners.map(([lx, ly, lz]) => [b.x + lx * ca + lz * sa, CY - 0.4 + ly, b.z - lx * sa + lz * ca]);
    for (const i of [0, 1, 2, 0, 2, 3]) { signPos.push(W[i][0], W[i][1], W[i][2]); signUv.push(uvs[i][0], uvs[i][1]); }
  };
  for (const b of BLD) {
    if (!b.front) continue;
    const ci = (rnd() * 8) | 0, u0 = ci / 8 + 0.004, u1 = (ci + 1) / 8 - 0.004;
    if (b.h > 18 && rnd() < 0.75) { // vertical sign sticking out from a front corner
      const hs = Math.min(19, b.h - 7), y0 = 5.5, sx = (rnd() < 0.5 ? -1 : 1) * (b.w / 2 - 0.5), z0 = b.d / 2 + 0.2, z1 = b.d / 2 + 3.0, v0 = 1 - hs / 20;
      quad(b, [[sx, y0, z0], [sx, y0, z1], [sx, y0 + hs, z1], [sx, y0 + hs, z0]], [[u0, v0], [u1, v0], [u1, 1], [u0, 1]]);
      if (rnd() < 0.3) { const c2 = ((ci + 3) % 8) / 8; quad(b, [[-sx, y0 + 1, z0], [-sx, y0 + 1, z1], [-sx, y0 + 1 + hs * 0.7, z1], [-sx, y0 + 1 + hs * 0.7, z0]], [[c2 + 0.004, 0.3], [c2 + 0.121, 0.3], [c2 + 0.121, 1], [c2 + 0.004, 1]]); }
    }
    if (rnd() < 0.6) { // horizontal band over the shop front (column texture turned sideways)
      const bw = b.w * 0.8, z = b.d / 2 + 0.12, y0 = 3.0, y1 = 4.6;
      quad(b, [[-bw / 2, y0, z], [bw / 2, y0, z], [bw / 2, y1, z], [-bw / 2, y1, z]], [[u0, 1], [u0, 0.25], [u1, 0.25], [u1, 1]]);
    }
  }
  const signMat = new THREE.MeshBasicMaterial({ map: scJp_neonAtlas(rnd), side: THREE.DoubleSide });
  {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(signPos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(signUv, 2));
    const m = lay(new THREE.Mesh(g, signMat)); root.add(m);
  }

  // ---- 6. LED video screens (procedural, animated) on big street-wall facades; screens round the scramble first ----
  const scrMat = scJp_screenMat(), scrPos = [], scrUv = [], scrSeed = [];
  {
    const s0 = P(SC, 0), cands = BLD.filter((b) => b.front && b.h >= 30 && b.w >= 15).map((b) => ({ b, dsc: Math.hypot(b.x - s0.x, b.z - s0.z) }));
    cands.sort((a, b2) => a.dsc - b2.dsc);
    const picked = cands.slice(0, 4).concat(cands.slice(4).filter((c, i) => i % 3 === 0)).slice(0, 13);
    picked.forEach((c, i) => {
      const b = c.b, sw = Math.min(b.w * 0.86, 24), sh = sw * 0.5625, yc = Math.min(b.h - sh / 2 - 2, 9 + sh / 2 + rnd() * 10);
      const z = b.d / 2 + 0.35, ca = Math.cos(b.yaw), sa = Math.sin(b.yaw), seed = (i * 0.618 + 0.13) % 1;
      const C = [[-sw / 2, yc - sh / 2], [sw / 2, yc - sh / 2], [sw / 2, yc + sh / 2], [-sw / 2, yc + sh / 2]].map(([lx, ly]) => [b.x + lx * ca + z * sa, CY - 0.4 + ly, b.z - lx * sa + z * ca]);
      const U = [[0, 0], [1, 0], [1, 1], [0, 1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { scrPos.push(C[k][0], C[k][1], C[k][2]); scrUv.push(U[k][0], U[k][1]); scrSeed.push(seed); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(scrPos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(scrUv, 2)); g.setAttribute('aSeed', new THREE.Float32BufferAttribute(scrSeed, 1));
    root.add(lay(new THREE.Mesh(g, scrMat)));
    K.stats.screens = picked.length;
  }

  // ---- 7. aviation lights on the tall towers (+ the lattice tower) ----
  const avPos = [];
  for (const b of BLD) if (b.h >= 70) { const ca = Math.cos(b.yaw), sa = Math.sin(b.yaw); for (const [lx, lz] of [[-b.w / 2 + 0.6, -b.d / 2 + 0.6], [b.w / 2 - 0.6, b.d / 2 - 0.6]]) avPos.push([b.x + lx * ca + lz * sa, CY + b.top + 0.4, b.z - lx * sa + lz * ca]); }

  // ---- 8. elevated expressway (east-west) with sodium lamps and moving car lights ----
  {
    const parts = [], lampHeads = [], DY = CY + 12.5;
    for (let x0 = 150; x0 < 490; x0 += 34) {
      const xc = x0 + 17;
      parts.push([new THREE.BoxGeometry(34.2, 1.6, 15), 0x8c8e92, scJp_mat4(xc, DY, EZ)]);
      for (const sz of [-1, 1]) {
        parts.push([new THREE.BoxGeometry(34.2, 1.1, 0.4), 0xa4a6aa, scJp_mat4(xc, DY + 1.35, EZ + sz * 7.3)]);
        parts.push([new THREE.BoxGeometry(34.2, 0.3, 0.6), 0x6a6c70, scJp_mat4(xc, DY - 0.75, EZ + sz * 7.2)]);
        parts.push([new THREE.BoxGeometry(0.25, 6, 0.25), 0x6a6c70, scJp_mat4(xc, DY + 3.8, EZ + sz * 6.9)]);
        parts.push([new THREE.BoxGeometry(0.2, 0.2, 2.2), 0x6a6c70, scJp_mat4(xc, DY + 6.7, EZ + sz * 5.9)]);
        lampHeads.push(scJp_mat4(xc, DY + 6.55, EZ + sz * 4.9));
      }
      if (TQ(x0, EZ).dist >= HW + 4) { // pier (never on the road)
        parts.push([new THREE.BoxGeometry(2.6, DY - 0.8 - CY + 0.6, 2.6), 0x9a9ca0, scJp_mat4(x0, CY - 0.6 + (DY - 0.8 - CY + 0.6) / 2, EZ)]);
        parts.push([new THREE.BoxGeometry(3.4, 1.6, 14), 0x9a9ca0, scJp_mat4(x0, DY - 1.4, EZ)]);
        colliders.push({ kind: 'circle', x: x0, z: EZ, r: 1.9, top: DY });
      }
    }
    const m = new THREE.Mesh(scJp_merge(parts), K.lam()); m.castShadow = true; m.receiveShadow = true; root.add(m);
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xffa040 });
    lay(scJp_inst(root, new THREE.BoxGeometry(0.9, 0.25, 0.5), lampMat, lampHeads, null, false));
    // traffic: white headlights eastbound, red taillights westbound
    const NT = 36, mk = (col, zl) => {
      const p = new Float32Array(NT * 2 * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const pts = lay(new THREE.Points(g, new THREE.PointsMaterial({ color: col, size: 1.6, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
      pts.frustumCulled = false; root.add(pts); return { p, g, pts, zl, off: Array.from({ length: NT }, () => rnd() * 340), sp: 18 + rnd() * 8 };
    };
    const lanes = [mk(0xfff4dc, EZ - 3.4), mk(0xff3020, EZ + 3.4)];
    cityFx.push((dt, time) => {
      lanes.forEach((ln, li) => {
        const dir = li === 0 ? 1 : -1;
        for (let i = 0; i < NT; i++) {
          const x = 150 + (((ln.off[i] + dir * time * ln.sp) % 340) + 340) % 340;
          for (let e = 0; e < 2; e++) { const o = (i * 2 + e) * 3; ln.p[o] = x; ln.p[o + 1] = DY + 1.6; ln.p[o + 2] = ln.zl + (e ? 0.8 : -0.8); }
        }
        ln.g.attributes.position.needsUpdate = true; ln.pts.material.opacity = 0.55 + 0.45 * K.night;
      });
      lampMat.color.setRGB(0.5 + 0.5 * K.night, (0.5 + 0.5 * K.night) * 0.62, (0.5 + 0.5 * K.night) * 0.25);
    });
  }

  // ---- 9. elevated train (north-south) on a viaduct, with stations at both ends ----
  {
    const parts = [], DY = CY + 6.5, zA = -205, zB = 345;
    for (let z0 = zA; z0 < zB; z0 += 30) {
      const zc = z0 + 15;
      parts.push([new THREE.BoxGeometry(8, 1.2, 30.2), 0x9496a0, scJp_mat4(TX, DY, zc)]);
      for (const sx of [-1, 1]) { parts.push([new THREE.BoxGeometry(0.35, 1.0, 30.2), 0xa8aab0, scJp_mat4(TX + sx * 3.85, DY + 1.1, zc)]); parts.push([new THREE.BoxGeometry(0.15, 0.15, 30.2), 0x55575c, scJp_mat4(TX + sx * 0.75, DY + 0.7, zc)]); }
      if (TQ(TX, z0).dist >= HW + 4) {
        parts.push([new THREE.BoxGeometry(1.8, DY - 0.6 - CY + 0.6, 1.8), 0x9496a0, scJp_mat4(TX, CY - 0.6 + (DY - 0.6 - CY + 0.6) / 2, z0)]);
        colliders.push({ kind: 'circle', x: TX, z: z0, r: 1.4, top: DY });
      }
    }
    for (const zs of [zA + 45, zB - 45]) { // stations
      for (const sx of [-1, 1]) parts.push([new THREE.BoxGeometry(4, 1.1, 70), 0xb0b2b8, scJp_mat4(TX + sx * 6, DY + 0.4, zs)]);
      parts.push([new THREE.BoxGeometry(17, 0.4, 70), 0x5a6a7a, scJp_mat4(TX, DY + 6.2, zs)]);
      for (let k = -3; k <= 3; k++) for (const sx of [-1, 1]) parts.push([new THREE.BoxGeometry(0.3, 5.6, 0.3), 0x777a80, scJp_mat4(TX + sx * 7.6, DY + 3.3, zs + k * 10)]);
    }
    const m = new THREE.Mesh(scJp_merge(parts), K.lam()); m.castShadow = true; m.receiveShadow = true; root.add(m);
    const carG = scJp_merge([[new THREE.BoxGeometry(3.0, 3.3, 18.6), 0xd8dce2, scJp_mat4(0, 1.65, 0)], [new THREE.BoxGeometry(3.04, 0.32, 18.62), 0x38b058, scJp_mat4(0, 0.95, 0)], [new THREE.BoxGeometry(2.6, 0.3, 18), 0x8a8e96, scJp_mat4(0, 3.45, 0)]]);
    const winG = scJp_merge([[new THREE.BoxGeometry(3.06, 0.95, 16.4), 0xfff0d0, scJp_mat4(0, 2.15, 0)], [new THREE.BoxGeometry(1.6, 0.35, 18.66), 0xffffff, scJp_mat4(0, 1.3, 0)]]);
    const NC = 6, bm = [], wm = []; for (let i = 0; i < NC; i++) { bm.push(new THREE.Matrix4()); wm.push(new THREE.Matrix4()); }
    const cars = scJp_inst(root, carG, K.lam(), bm, null, true), wins = lay(scJp_inst(root, winG, new THREE.MeshBasicMaterial({ vertexColors: true }), wm, null, false));
    cars.frustumCulled = false; wins.frustumCulled = false;
    const lo = zA + 62, hi = zB - 62, run = (hi - lo) / 20, T = 2 * (run + 5), tmp = new THREE.Matrix4();
    const place = (time) => {
      const ph = ((time % T) + T) % T;
      let zc, dir;
      if (ph < run) { zc = lo + (hi - lo) * scJp_ss(0, 1, ph / run); dir = 1; } else if (ph < run + 5) { zc = hi; dir = 1; }
      else if (ph < 2 * run + 5) { zc = hi - (hi - lo) * scJp_ss(0, 1, (ph - run - 5) / run); dir = -1; } else { zc = lo; dir = -1; }
      for (let i = 0; i < NC; i++) { tmp.makeTranslation(TX, DY + 0.65, zc + (i - (NC - 1) / 2) * 19.4 * dir); cars.setMatrixAt(i, tmp); wins.setMatrixAt(i, tmp); }
      cars.instanceMatrix.needsUpdate = true; wins.instanceMatrix.needsUpdate = true;
    };
    place(0);
    cityFx.push((dt, time) => place(time));
  }

  // ---- 10. lattice tower (orange, floodlit at night) ----
  const towerMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xff6a24, emissiveIntensity: 0 });
  {
    const m = lay(new THREE.Mesh(scJp_towerGeo(), towerMat)); m.position.set(SCJP_TOWER[0], CY - 0.5, SCJP_TOWER[1]); m.rotation.y = 0.3; m.castShadow = true; root.add(m);
    avPos.push([SCJP_TOWER[0], CY + 256.5, SCJP_TOWER[1]], [SCJP_TOWER[0] + 11, CY + 96, SCJP_TOWER[1] + 4], [SCJP_TOWER[0] - 11, CY + 96, SCJP_TOWER[1] - 4]);
  }
  const avMat = new THREE.MeshBasicMaterial({ color: 0xff2010 });
  lay(scJp_inst(root, new THREE.SphereGeometry(0.75, 8, 6), avMat, avPos.map((p) => scJp_mat4(p[0], p[1], p[2])), null, false));

  // ---- 11. scramble crossing: zebra bands (across the avenue, across both side streets, two diagonals) + signals ----
  {
    const zt = scJp_zebraTex(); zt.repeat.set(HW * 2 / 1.8, 1);
    const zc = world_canvas(16, 64), zg = zc.getContext('2d'); zg.clearRect(0, 0, 16, 64); zg.fillStyle = 'rgba(245,245,240,0.95)'; zg.fillRect(0, 8, 16, 32);
    const zt2 = world_tex(zc);
    const zm = api.polyOff(new THREE.MeshLambertMaterial({ map: zt, transparent: true, alphaTest: 0.3 }), 3), zm2 = api.polyOff(new THREE.MeshLambertMaterial({ map: zt2, transparent: true, alphaTest: 0.3 }), 3);
    for (const fd of [-12.5, 12.5]) root.add(new THREE.Mesh(api.strip(SC + (fd - 2.6) / L, SC + (fd + 2.6) / L, -HW, HW, 0.085, 2, 10), zm));
    for (const sd of [-1, 1]) root.add(new THREE.Mesh(api.strip(SC - 8 / L, SC + 8 / L, sd < 0 ? -(HW + 7.5) : HW + 2.5, sd < 0 ? -(HW + 2.5) : HW + 7.5, 0.09, 4, 1.8), zm2));
    const dg = [], du = [];
    for (const s of [1, -1]) {
      const A = P(SC - 9.5 / L, -s * (HW - 1.5)), B = P(SC + 9.5 / L, s * (HW - 1.5)), dx = B.x - A.x, dz = B.z - A.z, len = Math.hypot(dx, dz), nx = -dz / len * 2.4, nz = dx / len * 2.4, y = CY + 0.095;
      const C = [[A.x - nx, A.z - nz], [B.x - nx, B.z - nz], [B.x + nx, B.z + nz], [A.x + nx, A.z + nz]], U = [[0, 0], [len / 1.8, 0], [len / 1.8, 1], [0, 1]];
      for (const k of [0, 2, 1, 0, 3, 2]) { dg.push(C[k][0], y, C[k][1]); du.push(U[k][0], U[k][1]); }
    }
    const dgeo = new THREE.BufferGeometry(); dgeo.setAttribute('position', new THREE.Float32BufferAttribute(dg, 3)); dgeo.setAttribute('uv', new THREE.Float32BufferAttribute(du, 2)); dgeo.computeVertexNormals();
    const zt3 = scJp_zebraTex(); zt3.repeat.set(1, 1);
    root.add(new THREE.Mesh(dgeo, api.polyOff(new THREE.MeshLambertMaterial({ map: zt3, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }), 4)));
    // signals at the four corners: pole + arm over the road + 3-lens head facing the approaching traffic
    const parts = [], lens = [], lensCol = [];
    for (const [fd, sd] of [[-13.5, 1], [13.5, -1], [-13.5, -1], [13.5, 1]]) {
      const q = P(SC + fd / L, sd * (HW + 2.6)), toward = fd < 0 ? 0 : Math.PI;
      parts.push([new THREE.CylinderGeometry(0.18, 0.22, 6.4, 8), 0x50545c, scJp_mat4(q.x, q.y + 3.2, q.z)]);
      const arm = P(SC + fd / L, sd * (HW - 3.5));
      parts.push([new THREE.BoxGeometry(0.16, 0.16, Math.hypot(arm.x - q.x, arm.z - q.z)), 0x50545c, scJp_mat4((q.x + arm.x) / 2, q.y + 6.2, (q.z + arm.z) / 2, Math.atan2(arm.x - q.x, arm.z - q.z))]);
      parts.push([new THREE.BoxGeometry(2.0, 0.6, 0.45), 0x2a2c30, scJp_mat4(arm.x, q.y + 5.85, arm.z, q.yaw + toward)]);
      for (let k = 0; k < 3; k++) {
        const lx = (k - 1) * 0.62, ca = Math.cos(q.yaw), sa = Math.sin(q.yaw), fz = fd < 0 ? -1 : 1;
        lens.push(scJp_mat4(arm.x + lx * ca - 0.25 * q.s.dx * fz, q.y + 5.85, arm.z - lx * sa - 0.25 * q.s.dz * fz)); lensCol.push(0x202020);
      }
      // pedestrian head on the pole
      parts.push([new THREE.BoxGeometry(0.5, 1.0, 0.4), 0x2a2c30, scJp_mat4(q.x, q.y + 3.0, q.z, q.yaw + Math.PI / 2)]);
      lens.push(scJp_mat4(q.x - q.s.dz * sd * 0.25, q.y + 3.25, q.z + q.s.dx * sd * 0.25, 0, 0.8, 0.8, 0.8)); lensCol.push(0x202020);
      lens.push(scJp_mat4(q.x - q.s.dz * sd * 0.25, q.y + 2.75, q.z + q.s.dx * sd * 0.25, 0, 0.8, 0.8, 0.8)); lensCol.push(0x202020);
    }
    root.add(new THREE.Mesh(scJp_merge(parts), K.lam()));
    const lensIM = lay(scJp_inst(root, new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshBasicMaterial(), lens, lensCol, false));
    const R = 0xff2a20, Y = 0xffb020, G = 0x30ff80, OFF = 0x1c1c1c, col = new THREE.Color(); let lastPh = -1;
    cityFx.push((dt, time) => {
      const ph = (time % 18) < 9 ? 0 : (time % 18) < 11 ? 1 : 2; // 0 cars go, 1 amber, 2 everyone walks (scramble)
      if (ph === lastPh) return; lastPh = ph;
      for (let h = 0; h < 4; h++) {
        const b = h * 5;
        lensIM.setColorAt(b, col.set(ph === 2 ? R : OFF)); lensIM.setColorAt(b + 1, col.set(ph === 1 ? Y : OFF)); lensIM.setColorAt(b + 2, col.set(ph === 0 ? G : OFF));
        lensIM.setColorAt(b + 3, col.set(ph === 2 ? OFF : R)); lensIM.setColorAt(b + 4, col.set(ph === 2 ? G : OFF));
      }
      lensIM.instanceColor.needsUpdate = true;
    });
  }

  // ---- 12. street lamps along both sidewalks (heads + halos glow at night) ----
  const lampHalo = [];
  {
    const poles = [], heads = [], poleG = scJp_merge([[new THREE.CylinderGeometry(0.14, 0.2, 9, 8), 0x5a5e66, scJp_mat4(0, 4.5, 0)], [new THREE.BoxGeometry(0.14, 0.14, 2.6), 0x5a5e66, scJp_mat4(0, 8.9, 1.2)]]);
    const n = Math.floor((C1 - C0) * L / 26);
    for (let i = 0; i <= n; i++) for (const sd of [-1, 1]) {
      const t = C0 + (C1 - C0) * (i + (sd > 0 ? 0.5 : 0)) / n; if (t > C1 || Math.abs(t - SC) < 14 / L) continue;
      const q = P(t, sd * (HW + 2.3)); if (TQ(q.x, q.z).dist < HW + 1.6) continue;
      const yaw = Math.atan2(-sd * q.rx, -sd * q.rz); poles.push(scJp_mat4(q.x, q.y, q.z, yaw));
      const hx = q.x - sd * q.rx * 2.4, hz = q.z - sd * q.rz * 2.4; heads.push(scJp_mat4(hx, q.y + 8.75, hz, yaw)); lampHalo.push(hx, q.y + 8.4, hz);
    }
    scJp_inst(root, poleG, K.lam(), poles, null, true); K.lampPos = lampHalo; // (the rain brightens round them)
    const headMat = new THREE.MeshBasicMaterial({ color: 0xfff1d0 });
    lay(scJp_inst(root, new THREE.BoxGeometry(0.5, 0.22, 1.0), headMat, heads, null, false));
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(lampHalo, 3));
    const halo = (new THREE.Points(hg, new THREE.PointsMaterial({ color: 0xffd9a0, size: 3.6, map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })));
    root.add(halo);
    cityFx.push(() => { halo.material.opacity = 0.7 * K.night; halo.visible = K.night > 0.02; headMat.color.setScalar(0.55 + 0.45 * K.night); });
  }

  // ---- 13. glowing vending machine rows on the sidewalks ----
  {
    const body = [], bcol = [], front = [], vt = scJp_vendTex(), cols = [0xf4f4f0, 0xd02a2a, 0x2a5ad0, 0xf0c020, 0x30a050];
    let t = C0 + 0.01, sd = 1;
    while (t < C1 - 0.01) {
      if (Math.abs(t - SC) > 22 / L) {
        const nM = 3 + ((rnd() * 3) | 0);
        for (let k = 0; k < nM; k++) {
          const q = P(t + k * 1.25 / L, sd * (HW + 5.7)); if (TQ(q.x, q.z).dist < HW + 4.6) continue;
          const yaw = Math.atan2(-sd * q.rx, -sd * q.rz);
          body.push(scJp_mat4(q.x, q.y, q.z, yaw)); bcol.push(cols[(rnd() * cols.length) | 0]);
          front.push(scJp_mat4(q.x + (-sd * q.rx) * 0.43, q.y + 1.05, q.z + (-sd * q.rz) * 0.43, yaw));
        }
      }
      t += (55 + rnd() * 40) / L; sd = -sd;
    }
    const bg = new THREE.BoxGeometry(1.15, 1.95, 0.8); bg.translate(0, 0.98, 0);
    scJp_inst(root, bg, new THREE.MeshLambertMaterial(), body, bcol, false);
    lay(scJp_inst(root, new THREE.PlaneGeometry(0.95, 1.55), new THREE.MeshBasicMaterial({ map: vt }), front, null, false));
    K.stats.vending = body.length;
  }

  // ---- 14. neon welcome arch over the road at the city gate ----
  {
    const t = C0 + 0.003, q = P(t, 0), parts = [];
    for (const sd of [-1, 1]) { const p = P(t, sd * (HW + 2.2)); parts.push([new THREE.BoxGeometry(1.0, 11, 1.0), 0x2a2a34, scJp_mat4(p.x, p.y + 5.5, p.z)]); colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 0.8, top: p.y + 11 }); }
    parts.push([new THREE.BoxGeometry(2 * HW + 6, 2.6, 0.8), 0x1a1424, scJp_mat4(q.x, q.y + 11.3, q.z, q.yaw)]);
    root.add(new THREE.Mesh(scJp_merge(parts), K.lam()));
    const ag = [], au = [], W = HW + 2.6;
    for (const off of [-0.42, 0.42]) {
      const C = [[-W, 10.3], [W, 10.3], [W, 12.3], [-W, 12.3]].map(([lx, ly]) => [q.x + q.rx * lx + q.s.dx * off, q.y + ly, q.z + q.rz * lx + q.s.dz * off]);
      const U = [[0.379, 1], [0.379, 0.1], [0.496, 0.1], [0.496, 1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { ag.push(C[k][0], C[k][1], C[k][2]); au.push(U[k][0], U[k][1]); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ag, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(au, 2));
    root.add(lay(new THREE.Mesh(g, signMat)));
  }

  // ---- night-dependent materials + per-frame city animation (only near the city) ----
  let lastK = -1;
  K.upd.push((dt, time, f) => {
    const k = K.night;
    scrMat.uniforms.uTime.value = time; scrMat.uniforms.uK.value = 0.72 + 0.5 * k;
    avMat.color.setRGB(((time % 1.6) < 0.45 ? 1 : 0.12) * (0.4 + 0.6 * k), 0.08, 0.04);
    signMat.color.setScalar((0.55 + 0.5 * k) * (0.93 + 0.07 * Math.sin(time * 23) * Math.sin(time * 7.1)));
    if (Math.abs(k - lastK) > 0.003) { lastK = k; bMat.emissiveIntensity = 0.05 + 1.15 * k; towerMat.emissiveIntensity = 0.7 * k; }
    const near = f && (k > 0.01 || scJp_inDistrict(f.x, f.z, 260));
    if (near || K.time < 1) for (const u of cityFx) u(dt, time, f);
  });
}

// ======================= wet-road reflections of the city lights (planar mirror of the emissive layer 1) =======================
function scJp_reflect(K) {
  const { root, api, L, HW } = K, [C0, C1] = SCJP_CITY, H = SCJP_CY + 0.03;
  const rt = new THREE.WebGLRenderTarget(256, 256, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true });
  rt.depthTexture = new THREE.DepthTexture(256, 256); // the reflected distance drives the blur
  const mat = scJp_wetMat(rt);
  const wet = new THREE.Mesh(api.strip(C0 - 0.004, C1 + 0.004, -(HW + 7.8), HW + 7.8, 0.12, Math.ceil((C1 - C0) * L / 2.5), 10), mat);
  wet.renderOrder = 2; wet.visible = false; root.add(wet);
  const mc = new THREE.PerspectiveCamera(); mc.layers.set(1);
  const black = new THREE.Color(0x000000), size = new THREE.Vector2(), tgt = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  let busy = false;
  const carOn = [], addCar = (o) => { if (o.isMesh && !o.layers.isEnabled(1)) { o.layers.enable(1); carOn.push(o); } };
  K.stats.reflectRenders = 0; K.reflRT = rt; // (test hook)
  wet.onBeforeRender = (renderer, scene, camera) => {
    if (busy || camera === mc) return;
    busy = true;
    renderer.getDrawingBufferSize(size);
    const w = Math.max(64, Math.floor(size.x / 3)), h = Math.max(64, Math.floor(size.y / 3)); // a third of the screen (round 5 budget)
    if (rt.width !== w || rt.height !== h) { rt.depthTexture.dispose(); rt.depthTexture = new THREE.DepthTexture(w, h); mat.uniforms.tDep.value = rt.depthTexture; rt.setSize(w, h); }
    camera.getWorldDirection(dir); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    mc.position.set(camera.position.x, 2 * H - camera.position.y, camera.position.z);
    tgt.copy(camera.position).add(dir); tgt.y = 2 * H - tgt.y;
    mc.up.set(up.x, -up.y, up.z); mc.lookAt(tgt);
    mc.near = camera.near; mc.far = camera.far; mc.updateMatrixWorld(); mat.uniforms.uNF.value.set(camera.near, camera.far);
    mc.projectionMatrix.copy(camera.projectionMatrix); mc.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mat.uniforms.texMat.value.copy(bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    const bg = scene.background, prevT = renderer.getRenderTarget(), sAuto = renderer.shadowMap.autoUpdate, ar = renderer.info.autoReset;
    scene.background = black; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
    const cars = K.kjCars; carOn.length = 0; let c0 = null, c1 = null, d0 = 6400, d1 = 6400; // the two nearest cars within 80 m (and their lights) in the puddles too
    if (cars) for (const c of cars) { if (!c || !c.mesh) continue; const dd = (c.x - camera.position.x) ** 2 + (c.z - camera.position.z) ** 2; if (dd < d0) { c1 = c0; d1 = d0; c0 = c; d0 = dd; } else if (dd < d1) { c1 = c; d1 = dd; } }
    if (c0) c0.mesh.traverse(addCar); if (c1) c1.mesh.traverse(addCar);
    try { renderer.setRenderTarget(rt); renderer.render(scene, mc); } finally {
      for (const o of carOn) o.layers.disable(1);
      renderer.setRenderTarget(prevT); scene.background = bg; renderer.shadowMap.autoUpdate = sAuto; renderer.info.autoReset = ar; busy = false;
    }
    K.stats.reflectRenders++;
  };
  K.upd.push((dt, time) => {
    wet.visible = K.night > 0.02;
    mat.uniforms.uK.value = K.night; mat.uniforms.uTime.value = time; mat.uniforms.uRain.value = K.night;
    const f = api.scene.fog; if (f) mat.uniforms.uFog.value.set(f.near, f.far);
  });
  K.disposers.push(() => { rt.depthTexture.dispose(); rt.dispose(); });
}

// ======================= round 5: rain over the night district (fades with the dusk/dawn transition) =======================
// GPU-only: neon-lit streaks (line segments wrapped round the camera, brighter and heavier under the street lamps) and splash
// rings popping on the road. No per-frame allocation; out of the mirror layer, thin and additive so nothing on the road hides.
function scJp_rain(K) {
  const { root } = K, N = 1900, NS = 500, B = new THREE.Vector3(64, 34, 64), rr = scJp_rng(77);
  const pos = new Float32Array(N * 6), off = new Float32Array(N * 8);
  for (let i = 0; i < N; i++) { const a = rr(), b = rr(), c = rr(), s = rr(); for (let e = 0; e < 2; e++) { const o = i * 2 + e; off[o * 4] = a; off[o * 4 + 1] = b; off[o * 4 + 2] = c; off[o * 4 + 3] = s; pos[o * 3 + 1] = e; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aOff', new THREE.BufferAttribute(off, 4));
  const lamps = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4(0, -999, 0, 0));
  const U = { uTime: { value: 0 }, uK: { value: 0 }, uBox: { value: B }, uVel: { value: new THREE.Vector3() }, uLamp: { value: lamps }, uGround: { value: SCJP_CY }, uRoad: { value: SCJP_CY }, uScale: { value: 300 } };
  const rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: U,
    vertexShader: [
      'attribute vec4 aOff; uniform float uTime; uniform float uK; uniform float uGround; uniform vec3 uBox; uniform vec3 uVel; uniform vec4 uLamp[6]; varying vec3 vC; varying float vA;',
      'void main(){',
      ' float sp = 24.0 + aOff.w * 9.0; vec3 p = aOff.xyz * uBox; p.y -= uTime * sp; p.x += uTime * 2.5;',
      ' vec3 o = cameraPosition - uBox * 0.5; p = mod(p - o, uBox) + o;', // wrapped round the camera
      ' vec3 q = p - (vec3(2.5, -sp, 0.0) - uVel * 0.45) * (0.045 + 0.02 * aOff.w) * position.y;', // streak tail (falls + our own speed)
      ' float lamp = 0.0; for (int i = 0; i < 6; i++) lamp += uLamp[i].w * smoothstep(11.0, 1.0, distance(p, uLamp[i].xyz));',
      ' vec3 tint = aOff.w < 0.3 ? vec3(0.55, 0.75, 1.0) : aOff.w < 0.55 ? vec3(1.0, 0.6, 0.85) : aOff.w < 0.75 ? vec3(1.0, 0.82, 0.55) : vec3(0.85, 0.9, 1.0);',
      ' float dc = distance(p, cameraPosition);',
      ' vA = uK * (0.2 + 1.5 * lamp) * smoothstep(1.5, 4.0, dc) * (1.0 - smoothstep(22.0, 32.0, dc)) * step(uGround, q.y) * (1.0 - 0.85 * position.y);',
      ' vC = mix(tint, vec3(1.0, 0.92, 0.75), min(1.0, lamp)); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }'
    ].join('\n'),
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ gl_FragColor = vec4(vC * vA, 1.0); }' }));
  rain.frustumCulled = false; rain.visible = false; root.add(rain);
  const spos = new Float32Array(NS * 3); for (let i = 0; i < NS; i++) { spos[i * 3] = rr(); spos[i * 3 + 1] = rr(); spos[i * 3 + 2] = rr(); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(spos, 3));
  const splash = new THREE.Points(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, uniforms: U,
    vertexShader: [
      'uniform float uTime; uniform float uK; uniform float uRoad; uniform float uScale; varying float vA; varying float vPh;',
      'void main(){',
      ' float ph = uTime * (1.7 + position.z) + position.z * 7.0, cy = floor(ph); ph = fract(ph);',
      ' vec2 j = fract(sin(vec2(cy * 12.9898 + position.z * 78.233, cy * 39.346 + position.x * 11.135)) * 43758.5453);',
      ' vec3 p = vec3((position.x + j.x) * 44.0, uRoad + 0.07, (position.y + j.y) * 44.0); vec2 o = cameraPosition.xz - 22.0; p.xz = mod(p.xz - o, 44.0) + o;',
      ' float dc = distance(p, cameraPosition); vA = uK * (1.0 - ph) * smoothstep(3.0, 6.0, dc) * (1.0 - smoothstep(16.0, 24.0, dc)); vPh = ph;',
      ' vec4 mv = viewMatrix * vec4(p, 1.0); gl_PointSize = (0.12 + 0.5 * ph) * uScale / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }'
    ].join('\n'),
    fragmentShader: [
      'varying float vA; varying float vPh;',
      'void main(){ vec2 c = gl_PointCoord - 0.5; c.y *= 3.2; float r = length(c) * 2.0;', // squashed: a ring lying on the road
      ' float a = smoothstep(1.0, 0.82, r) * smoothstep(0.45, 0.8, r) + (1.0 - smoothstep(0.0, 0.35, r)) * (1.0 - smoothstep(0.0, 0.25, vPh)); if (a < 0.01) discard;',
      ' gl_FragColor = vec4(vec3(0.6, 0.72, 0.9) * a * vA * 0.7, 1.0); }'
    ].join('\n') }));
  splash.frustumCulled = false; splash.visible = false; root.add(splash);
  const best = new Float32Array(6), bi = new Int32Array(6), sz = new THREE.Vector2();
  splash.onBeforeRender = (renderer, scene, camera) => { renderer.getDrawingBufferSize(sz); U.uScale.value = sz.y * 0.5 / Math.tan((camera.fov || 65) * Math.PI / 360); };
  K.upd.push((dt, time, f) => {
    const k = K.night; U.uK.value = k; U.uTime.value = time; rain.visible = splash.visible = k > 0.02;
    if (!rain.visible || !f) return;
    const fy = f.y || SCJP_CY; U.uGround.value = fy - 1.6; U.uRoad.value = fy + 0.05;   // the dusk/dawn ramp leaves the flat city: the rain and its splashes follow the road height
    U.uVel.value.set(f.vx || 0, 0, f.vz || 0);
    const lp = K.lampPos || []; best.fill(1e12); bi.fill(-1);
    for (let i = 0; i < lp.length; i += 3) { const d = (lp[i] - f.x) ** 2 + (lp[i + 2] - f.z) ** 2; if (d >= best[5]) continue; let j = 5; while (j > 0 && best[j - 1] > d) { best[j] = best[j - 1]; bi[j] = bi[j - 1]; j--; } best[j] = d; bi[j] = i; }
    for (let j = 0; j < 6; j++) { const i = bi[j]; if (i < 0) lamps[j].set(0, -999, 0, 0); else lamps[j].set(lp[i], lp[i + 1] - 1, lp[i + 2], 1); }
  });
}

// ======================= earthquakes: a big Fuji eruption shakes the ground a few seconds later =======================
// Telegraphed (a foreshock rumble ~2.2 s before the main shock), it shakes the camera, swings the paper lanterns, shakes
// dust off the rooftops and drops loose rocks on ONE half of the road, far enough ahead to be read at racing speed.
// The rocks follow the shared crashable rule (nitro = straight through at full speed, +50; without nitro they still
// break but cost speed). Candidate spots are FIXED and their obstacle entries are toggled with `off` (contract v6.9).
const SCJP_QK_SPOT = [[0.120, -1], [0.168, 1], [0.252, -1], [0.483, 1], [0.592, -1], [0.762, 1], [0.892, -1]];
const SCJP_QK_OBS = [[4.6, -3.0], [7.8, -1.2], [10.8, 0.6]];            // [lateral, along]: the inner entry comes first, so the rivals steer off the blocked half
const SCJP_QK_ROCK = [[-4.0, 4.3], [-0.6, 6.6], [3.4, 5.2], [0.9, 9.6], [5.0, 10.6]]; // [along, lateral]
const SCJP_QK_WARN = 2.2, SCJP_QK_LAND = 3.15;                          // s: foreshock -> main shock -> the rocks are down
function scJp_quake(K) {
  const { root, api, P, L, HW, TQ, GH, rnd } = K;

  // ---- camera shake: the first object drawn each frame nudges the camera, for that frame only ----
  const shakeG = new THREE.BufferGeometry(); shakeG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  const shaker = new THREE.Mesh(shakeG, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
  shaker.renderOrder = -1000; shaker.frustumCulled = false; root.add(shaker);
  const SH = { t: 1, dur: 1, amp: 0, armed: false, x: 0, y: 0, z: 0 };
  shaker.onBeforeRender = (renderer, scene, camera) => {
    if (!SH.armed) return;
    SH.armed = false; // the reflection pass re-enters here: shake the main pass only
    camera.position.x += SH.x; camera.position.y += SH.y; camera.position.z += SH.z;
    camera.updateMatrixWorld(true); camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  };
  K.shake = (amp, dur) => { const live = SH.amp * Math.max(0, 1 - SH.t / SH.dur); if (amp >= live) { SH.amp = amp; SH.dur = dur; SH.t = 0; } };
  K.shakeK = () => SH.amp * Math.max(0, 1 - SH.t / SH.dur);
  K.upd.push((dt, time) => {
    if (SH.t >= SH.dur) { SH.armed = false; SH.x = SH.y = SH.z = 0; return; }
    SH.t += dt; const u = Math.max(0, 1 - SH.t / SH.dur), e = SH.amp * u * u;
    SH.x = e * (Math.sin(time * 62.7) * 0.6 + Math.sin(time * 23.3 + 1.1) * 0.4);
    SH.y = e * (Math.sin(time * 54.1 + 1.7) * 0.45 + Math.sin(time * 17.9) * 0.3);
    SH.z = e * (Math.sin(time * 47.3 + 3.1) * 0.6 + Math.sin(time * 29.7 + 2.2) * 0.35);
    SH.armed = true;
  });

  // ---- paper lanterns hung from the city street lamps: they swing when the ground shakes ----
  const lamps = K.lampPos || [], lanP = [];
  for (let i = 0; i < lamps.length; i += 6) lanP.push([lamps[i], lamps[i + 1] - 0.55, lamps[i + 2], rnd() * 6.28, 0.8 + rnd() * 0.5]);
  const lanG = scJp_merge([[new THREE.CylinderGeometry(0.5, 0.5, 0.92, 10), 0xff6a3c, scJp_mat4(0, -1.35, 0)],
    [new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10), 0x241e1a, scJp_mat4(0, -0.86, 0)],
    [new THREE.CylinderGeometry(0.34, 0.34, 0.1, 10), 0x241e1a, scJp_mat4(0, -1.84, 0)],
    [new THREE.CylinderGeometry(0.035, 0.035, 0.76, 4), 0x241e1a, scJp_mat4(0, -0.42, 0)]]);
  const lanIM = lanP.length ? K.layer1(scJp_inst(root, lanG, new THREE.MeshBasicMaterial({ vertexColors: true }), lanP.map((q) => scJp_mat4(q[0], q[1], q[2])), null, false)) : null;
  const lanM = new THREE.Matrix4();
  let lanSw = 0;
  const swingLanterns = (k, time) => {
    if (!lanIM) return;
    for (let i = 0; i < lanP.length; i++) {
      const q = lanP[i], sw = k * q[4];
      lanIM.setMatrixAt(i, scJp_trs(lanM, q[0], q[1], q[2], 0, 0.3 * sw * Math.sin(time * 3.1 + q[3] * 1.7), 0.42 * sw * Math.sin(time * 4.2 + q[3])));
    }
    lanIM.instanceMatrix.needsUpdate = true;
  };

  // ---- dust shaken off the rooftops and the slopes ----
  const dustTex = scJp_softTex('rgba(255,255,255,0.85)', 'rgba(255,255,255,0)', 8, rnd), dust = [];
  for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0x8e8378, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; root.add(K.layer1(s)); dust.push({ s, age: 99, life: 3.5, x: 0, y: 0, z: 0, vy: 0, s0: 6, s1: 22 }); }
  let dNext = 0;
  const puff = (x, y, z, s0, s1, life, vy) => { const d = dust[dNext]; dNext = (dNext + 1) % dust.length; d.age = 0; d.x = x; d.y = y; d.z = z; d.s0 = s0; d.s1 = s1; d.life = life; d.vy = vy; d.s.visible = true; d.s.material.rotation = rnd() * 6; };

  // ---- the candidate rock falls (fixed spots, obstacle entries toggled) ----
  const hzTex = scJp_hazardTex(); hzTex.wrapS = hzTex.wrapT = THREE.RepeatWrapping; hzTex.minFilter = THREE.LinearFilter; hzTex.generateMipmaps = false;
  const glowTex = scJp_softTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const Q = { T: -1, sp: -1, last: -1, deb: 'none', lie: 12, cool: 0, n: 0, pend: -1, fired: false, needHit: false, wob: 0, why: '' };
  K.qkQ = []; K.qkCue = []; K.qkLog = []; K.qkState = Q;
  const SP = SCJP_QK_SPOT.map(([t, sd], i) => {
    const sp = { i, t, sd, obs: [], rocks: [] };
    const l0 = sd < 0 ? -(HW - 0.5) : 1.0, l1 = sd < 0 ? -1.0 : HW - 0.5;
    sp.decal = new THREE.Mesh(api.strip(t - 8 / L, t + 8 / L, l0, l1, 0.16, 6, 8), api.polyOff(new THREE.MeshBasicMaterial({ map: hzTex, color: new THREE.Color(4.2, 2.6, 1.6), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 7));
    sp.decal.visible = false; root.add(K.layer1(sp.decal));
    for (const [lat, fd] of SCJP_QK_OBS) {
      const q = P(t + fd / L, sd * lat);
      const o = { mesh: new THREE.Object3D(), x: q.x, y: q.y, z: q.z, radius: 3.2, off: true, quake: sp };
      o.smash = (car) => { // the shared crashable rule: it always breaks; without nitro it costs speed and scores nothing
        if (Q.deb !== 'lying' || Q.sp !== i) return true;
        const n = car.nitroT > 0;
        if (!n) { car.vx *= 0.6; car.vz *= 0.6; car.speed *= 0.6; }
        Q.deb = 'gone'; K.qkQ.push({ car, nitro: n }); for (const e of sp.obs) e.off = true;
        return true;
      };
      api.obstacles.push(o); sp.obs.push(o);
    }
    for (const [fd, lat] of SCJP_QK_ROCK) { const q = P(t + fd / L, sd * lat); sp.rocks.push({ x: q.x, y: q.y, z: q.z, yaw: q.yaw, rx: q.rx, rz: q.rz }); }
    return sp;
  });
  // one shared set of rocks, beacons and glow: only one rockfall is live at a time
  const rockM = new THREE.Matrix4(), zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x6f675d, emissive: 0x412a14 });
  const rockIM = [2.0, 2.5, 1.8, 2.3, 1.9].map((r) => { const im = scJp_inst(root, new THREE.DodecahedronGeometry(r, 0), rockMat, [zeroM.clone()], null, false); im.frustumCulled = false; im.visible = false; return K.layer1(im); });
  const beacons = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa424, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.scale.set(11, 11, 1); s.visible = false; root.add(K.layer1(s)); return s; });
  const rockGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffb060, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  rockGlow.scale.set(26, 13, 1); rockGlow.visible = false; root.add(K.layer1(rockGlow));
  const setRocks = (u) => { // u < 0: hidden; 0..1: tumbling in from the shoulder; 1: lying on the road
    const sp = Q.sp >= 0 ? SP[Q.sp] : null;
    if (u < 0 || !sp) { for (const im of rockIM) { im.visible = false; im.setMatrixAt(0, zeroM); im.instanceMatrix.needsUpdate = true; } return; }
    for (let k = 0; k < rockIM.length; k++) {
      const r = sp.rocks[k], w = Math.min(1, u * (1 + k * 0.06)), out = (1 - w) * sp.sd * 15, spin = (1 - w) * 7;
      const y = r.y + 1.4 + (1 - w) * (1 - w) * 30 + Math.sin(Math.PI * w) * 2.5;
      rockIM[k].visible = true;
      rockIM[k].setMatrixAt(0, scJp_trs(rockM, r.x + r.rx * out, y, r.z + r.rz * out, spin * 0.8 + k, r.yaw + spin, spin * 0.5 + k * 2));
      rockIM[k].instanceMatrix.needsUpdate = true;
    }
  };
  const setLights = (on) => {
    const sp = Q.sp >= 0 ? SP[Q.sp] : null;
    for (let k = 0; k < 3; k++) { const b = beacons[k]; b.visible = on && !!sp; if (on && sp) { const q = P(sp.t + (k - 1) * 5.5 / L, sp.sd * (k === 1 ? 11.5 : 4.0)); b.position.set(q.x, q.y + 3.2, q.z); } }
    rockGlow.visible = on && !!sp; if (on && sp) { const q = P(sp.t, sp.sd * 7.4); rockGlow.position.set(q.x, q.y + 3.4, q.z); }
  };
  const clear = (big) => {
    const sp = Q.sp >= 0 ? SP[Q.sp] : null;
    setRocks(-1); setLights(false);
    if (sp) { for (const o of sp.obs) o.off = true; sp.decal.visible = false; const q = P(sp.t, sp.sd * 7); puff(q.x, q.y + 2, q.z, 6, big ? 24 : 15, big ? 2.2 : 1.6, 2.2); }
    Q.deb = 'gone';
  };
  const resetAll = () => {
    Q.T = -1; Q.pend = -1; Q.sp = -1; Q.last = -1; Q.deb = 'none'; Q.cool = 0; Q.fired = false; Q.needHit = false; Q.wob = 0; Q.n = 0;
    SH.t = SH.dur = 1; SH.amp = 0; SH.x = SH.y = SH.z = 0; SH.armed = false;
    setRocks(-1); setLights(false);
    for (const sp of SP) { for (const o of sp.obs) o.off = true; sp.decal.visible = false; }
    K.qkQ.length = 0; K.qkCue.length = 0; K.qkLog.length = 0; lanSw = 0; swingLanterns(0, 0);
  };
  resetAll(); K.resets.push(resetAll);

  // ---- a quake is asked for by Mt Fuji's big eruptions and by the kaiju's heaviest blows ----
  K.quakeReq = (delay, why) => { if (Q.T >= 0 || Q.pend >= 0 || Q.cool > 0) return false; Q.pend = Math.max(0.05, delay); Q.why = why || 'erupt'; return true; };
  const begin = (fx) => {
    const f = fx.player, v = f ? Math.max(18, Math.abs(f.speed || 0)) : 30, ft = f ? TQ(f.x, f.z).t : 0;
    const need = Math.max(190, v * 4.3 + 30);                       // the rocks must be down while the player can still read them
    const cand = [];
    for (const sp of SP) {
      if (sp.i === Q.last) continue;
      let d = (sp.t - ft) - Math.floor(sp.t - ft); d *= L;
      if (d >= need && d <= 820) cand.push([sp.i, d]);
    }
    const pick = cand.length ? cand[(rnd() * cand.length) | 0] : null;   // a different stretch each time
    const best = pick ? pick[0] : -1, bd = pick ? pick[1] : 1e9;
    Q.T = 0; Q.sp = best; Q.fired = false; Q.needHit = false; Q.deb = best < 0 ? 'none' : 'warn'; Q.n++; Q.lie = 11 + rnd() * 4;
    if (best >= 0) { Q.last = best; SP[best].decal.visible = true; }
    K.shake(0.11, SCJP_QK_WARN + 0.4);
    K.qkCue.push('quakeWarn');
    K.qkLog.push({ n: Q.n, why: Q.why, spot: best, t: best < 0 ? null : SP[best].t, side: best < 0 ? 0 : SP[best].sd, lead: bd === 1e9 ? -1 : Math.round(bd), v: Math.round(v), city: K.night > 0.5 ? 1 : 0 });
  };
  K.steps.push((dt, cars, fx) => {
    Q.cool -= dt;
    if (Q.pend >= 0) { Q.pend -= dt; if (Q.pend <= 0) { Q.pend = -1; begin(fx); } }
    if (Q.T >= 0) {
      Q.T += dt; const T = Q.T;
      if (!Q.fired && T >= SCJP_QK_WARN) {                          // the main shock
        Q.fired = true; K.shake(0.6, 5.5); Q.wob = 1.7; K.qkCue.push('quake');
        if (Q.sp >= 0) { Q.deb = 'fall'; const sp = SP[Q.sp], q = P(sp.t, sp.sd * 8); puff(q.x, q.y + 2, q.z, 8, 26, 2.6, 4); }
      }
      if (Q.deb === 'fall' && T >= SCJP_QK_LAND) {
        Q.deb = 'lying'; const sp = SP[Q.sp]; for (const o of sp.obs) o.off = false; setLights(true); Q.needHit = true;
        const q = P(sp.t, sp.sd * 7.4); puff(q.x, q.y + 1.5, q.z, 7, 20, 2.4, 2.4); K.qkCue.push('rockFall');
      }
      if (Q.needHit) {                                               // anyone standing on the spot when the rocks come down
        Q.needHit = false; const sp = SP[Q.sp], c = P(sp.t, 0), nx = -sp.sd * c.rx, nz = -sp.sd * c.rz;
        for (const car of cars) {
          if (!car || car.finished) continue;
          const q = TQ(car.x, car.z); let fd = (q.t - sp.t) * L; if (fd < -L / 2) fd += L; if (fd > L / 2) fd -= L;
          if (Math.abs(fd) > 8 || (sp.sd > 0 ? q.lateral < 1.0 : q.lateral > -1.0)) continue;
          fx.hit(car, { stun: 1.0, push: 7, nx, nz, label: 'HIT BY FALLING ROCK!', color: '#ffa44a' });
        }
      }
      if (Q.deb === 'lying' && T > SCJP_QK_LAND + Q.lie) clear(false);
      if (Q.wob > 0) {                                               // a short loss of grip: the car twitches, it never pushes you off
        Q.wob -= dt; const k = Math.max(0, Math.min(1, Q.wob / 1.7)), a = 9.5 * k * k;
        for (const car of cars) { if (!car || car.finished || car.held || car.stun > 0) continue; const w = Math.sin((K.time + car.z * 0.05) * 11.5) * a * dt; car.vx += -Math.cos(car.angle) * w; car.vz += Math.sin(car.angle) * w; }
      }
      if (T > 19) { Q.T = -1; Q.cool = 24; clear(false); }
    }
    while (K.qkQ.length) {                                           // through the rocks
      const h = K.qkQ.shift(), car = h.car, P0 = fx.player;
      clear(true);
      if (car.isPlayer || (P0 && Math.hypot(P0.x - car.x, P0.z - car.z) < 80)) fx.cue(h.nitro ? 'rockSmash' : 'smashSoft');
      if (car.isPlayer && h.nitro) { fx.score(car, 50, 'SMASHED THROUGH THE ROCKFALL', '#ffb35a'); K.stats.rockSmashes = (K.stats.rockSmashes || 0) + 1; }
    }
    if (K.qkCue.length) { for (const c of K.qkCue) fx.cue(c); K.qkCue.length = 0; }
  });

  // ---- per-frame: the lantern swing, the dust, the rocks tumbling in, the warning decal ----
  let dustT = 0;
  K.upd.push((dt, time, f) => {
    const sk = K.shakeK();
    if (sk > 0.004 || lanSw > 0.004) { lanSw = sk; swingLanterns(Math.min(1, sk * 1.8), time); }
    if (sk > 0.02 && f) {                                            // dust off the rooftops (city) or the slopes (countryside)
      dustT -= dt;
      if (dustT <= 0) {
        dustT = 0.1 + rnd() * 0.12;
        const bld = K.bld; let hit = false;
        if (bld && bld.length && scJp_inDistrict(f.x, f.z, 220)) {
          for (let k = 0; k < 6 && !hit; k++) {
            const b = bld[(rnd() * bld.length) | 0];
            if (Math.hypot(b.x - f.x, b.z - f.z) > 230) continue;
            puff(b.x + (rnd() - 0.5) * b.w, SCJP_CY + b.top - 2, b.z + (rnd() - 0.5) * b.d, 4, 16 + rnd() * 10, 2.6, 1.2); hit = true;
          }
        }
        if (!hit) { const q = TQ(f.x, f.z), c = P(q.t + (20 + rnd() * 70) / L, (rnd() < 0.5 ? -1 : 1) * (HW + 6 + rnd() * 22)); puff(c.x, GH(c.x, c.z) + 1.5, c.z, 4, 14 + rnd() * 8, 2.4, 1.6); }
      }
    }
    if (Q.T >= 0 && Q.sp >= 0) {
      const sp = SP[Q.sp], T = Q.T;
      sp.decal.visible = T < SCJP_QK_LAND + 0.2 || Q.deb === 'lying';
      if (sp.decal.visible) sp.decal.material.opacity = Math.min(1, T * 2) * (Q.deb === 'lying' ? 0.35 : 0.55 + 0.45 * Math.sin(time * 20));
      if (Q.deb === 'fall') setRocks(Math.min(1, (T - SCJP_QK_WARN) / (SCJP_QK_LAND - SCJP_QK_WARN)));
      if (Q.deb === 'lying') {
        const fl = Math.sin(time * 9);
        for (let k = 0; k < 3; k++) beacons[k].material.opacity = (fl > 0) === (k % 2 === 0) ? 1 : 0.25;
        rockGlow.material.opacity = 0.28 + 0.12 * Math.sin(time * 4);
        if (rnd() < dt * 1.1) { const q = P(sp.t, sp.sd * 7.4); puff(q.x, q.y + 1, q.z, 4, 11, 2.6, 1.6); }
      }
    }
    for (const d of dust) {
      if (d.age > d.life) { d.s.visible = false; continue; }
      d.age += dt; const k = d.age / d.life; d.y += d.vy * dt * (1 - k);
      const s2 = d.s0 + (d.s1 - d.s0) * Math.sqrt(k); d.s.position.set(d.x, d.y + s2 * 0.25, d.z); d.s.scale.set(s2, s2 * 0.8, 1);
      d.s.material.opacity = Math.min(1, d.age * 3) * (1 - k) * 0.8;
      d.s.material.color.setRGB(0.74 - 0.14 * (1 - K.night), 0.67 - 0.11 * (1 - K.night), 0.6 - 0.06 * (1 - K.night));
    }
  });
  K.stats.quakeSpots = SP.length;
}

// ======================= giant samurai: telegraphed katana sweeps across one half of the road =======================
function scJp_samurai(K) {
  const { root, api, TQ, L, HW, P, GH, rnd, colliders } = K, S = 0.82, lay = K.layer1;
  const sites = [], figs = [];
  const slashTex = scJp_slashTex();
  const TEL = 1.45, SWING = 0.26, HOLD = 0.45, REC = 1.1;
  SCJP_SAM.forEach((t0, si) => {
    const site = { t0, figs: [], state: 'idle', timer: 2.5 + si * 1.4 + rnd() * 1.5, side: 1, cue: false, impact: false };
    for (const side of [-1, 1]) {
      const p = P(t0, side * (HW + 5.2)), y = GH(p.x, p.z) - 0.1, yaw = Math.atan2(-side * p.rx, -side * p.rz);
      const sA = (Math.cos(yaw) * p.s.dx - Math.sin(yaw) * p.s.dz) > 0 ? 1 : -1; // +1 if the figure's local +x points downstream
      const l0 = side < 0 ? -(HW - 0.2) : 0.3, l1 = side < 0 ? -0.3 : HW - 0.2;
      const band = new THREE.Mesh(api.strip(t0 - 13 / L, t0 + 13 / L, l0, l1, 0.14, 12, 26), api.polyOff(new THREE.MeshBasicMaterial({ map: slashTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 6));
      band.visible = false; root.add(band);
      // slash trail: a flat ring sector round the pivot at ~2 m above the road (mirrored for the sweep direction)
      const fp = [], fc = [], fi = [], NA = 24, th0 = -1.8, th1 = 1.4, r0 = 3.5, r1 = 15.8;
      for (let a = 0; a <= NA; a++) {
        const th = th0 + (th1 - th0) * a / NA, k = a / NA;
        for (const [r, b] of [[r0, 0.05], [r1, 1]]) { fp.push(Math.sin(th) * r, 0, 1.5 + Math.cos(th) * r); const v = b * (0.2 + 0.8 * k * k); fc.push(v * 0.55, v * 0.85, v); }
        if (a < NA) { const o = a * 2; fi.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      }
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.Float32BufferAttribute(fc, 3)); fg.setIndex(fi);
      const fan = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
      fan.position.set(p.x, y + 2.1, p.z); fan.rotation.y = yaw; fan.scale.set(sA, 1, 1); fan.visible = false; root.add(fan);
      const f = { side, x: p.x, y, z: p.z, yaw, sA, band, fan, ya: 0.2 * sA, pa: 1.0, lean: 0, crouch: 0, ph: rnd() * 6, pv: p };
      site.figs.push(f); figs.push(f);
      colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 2.4, top: y + 9 });
      // two nobori banners beside each figure
      f.nobori = [-1, 1].map((k) => P(t0 + k * 17 / L, side * (HW + 3.6)));
    }
    sites.push(site);
  });
  const NF = figs.length, mk = () => { const a = []; for (let i = 0; i < NF; i++) a.push(new THREE.Matrix4()); return a; };
  const bodyIM = scJp_inst(root, scJp_samBodyGeo(), K.lam({ emissive: 0x100404 }), mk(), null, true);
  const armIM = scJp_inst(root, scJp_samArmsGeo(), K.lam(), mk(), null, true);
  const edgeIM = lay(scJp_inst(root, scJp_bladeGlowGeo(), new THREE.MeshBasicMaterial({ vertexColors: true }), mk(), null, false));
  const eyeIM = lay(scJp_inst(root, new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd040 }), mk().concat(mk()), null, false));
  const flagG = new THREE.PlaneGeometry(2.3, 4.6); flagG.translate(0, -2.3, 0);
  const flagIM = scJp_inst(root, flagG, new THREE.MeshLambertMaterial({ map: scJp_flagTex(0), side: THREE.DoubleSide }), mk(), null, false);
  for (const im of [bodyIM, armIM, edgeIM, eyeIM, flagIM]) im.frustumCulled = false;
  { // static nobori banners
    const poles = [], flags = [];
    for (const f of figs) for (const q of f.nobori) {
      const yy = GH(q.x, q.z) - 0.2, yaw = Math.atan2(q.s.dx, q.s.dz) + Math.PI;
      poles.push(scJp_mat4(q.x, yy + 4.8, q.z)); flags.push(scJp_mat4(q.x - q.s.dx * 0.05, yy + 5.6, q.z - q.s.dz * 0.05, yaw));
    }
    scJp_inst(root, new THREE.CylinderGeometry(0.08, 0.08, 9.6, 6), K.lam(), poles, null, false);
    const ng = new THREE.PlaneGeometry(1.5, 5.4); ng.translate(0.8, 0, 0);
    scJp_inst(root, ng, new THREE.MeshLambertMaterial({ map: scJp_flagTex(1), side: THREE.DoubleSide }), flags, null, false);
  }
  // pose targets
  const IDLE = (f) => [0.2 * f.sA, 1.0, 0, 0], WIND = (f) => [-1.8 * f.sA, 0.45, 0.05, 0.3], CUT = (f) => [1.4 * f.sA, -0.12, 0.12, 1.0];
  const ease = (k) => k * k * (3 - 2 * k);
  const reset = () => sites.forEach((s, i) => { s.state = 'idle'; s.timer = 2.5 + i * 1.4 + rnd() * 1.5; s.cue = false; for (const f of s.figs) { f.band.visible = false; f.fan.visible = false; } });
  const advance = (s, dt) => {
    s.timer -= dt; if (s.timer > 0) return;
    if (s.state === 'idle') { s.state = 'tel'; s.timer = TEL; s.side = rnd() < 0.5 ? -1 : 1; }
    else if (s.state === 'tel') { s.state = 'swing'; s.timer = SWING; s.cue = true; }
    else if (s.state === 'swing') { s.state = 'hold'; s.timer = HOLD; }
    else if (s.state === 'hold') { s.state = 'rec'; s.timer = REC; }
    else { s.state = 'idle'; s.timer = 4.5 + rnd() * 3.5; }
  };
  const lerp4 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
  const poseOf = (s, f, time) => {
    const act = f.side === s.side && s.state !== 'idle';
    const br = 0.03 * Math.sin(time * 1.3 + f.ph), idle = IDLE(f); idle[1] += br;
    if (!act) return idle;
    if (s.state === 'tel') return lerp4(idle, WIND(f), ease(1 - s.timer / TEL));
    if (s.state === 'swing') { const k = 1 - s.timer / SWING; const w = WIND(f), c = CUT(f); return [w[0] + (c[0] - w[0]) * k, w[1] + (c[1] - w[1]) * k, c[2], c[3]]; }
    if (s.state === 'hold') return CUT(f);
    return lerp4(CUT(f), idle, ease(1 - s.timer / REC));
  };
  const BM = new THREE.Matrix4(), AM = new THREE.Matrix4(), TM = new THREE.Matrix4();
  const draw = (time) => {
    figs.forEach((f, i) => {
      const s = sites.find((q) => q.figs.includes(f)), [ya, pa, lean, crouch] = poseOf(s, f, time);
      BM.copy(scJp_mat4(f.x, f.y - crouch, f.z, f.yaw, S, S, S, lean));
      bodyIM.setMatrixAt(i, BM);
      AM.multiplyMatrices(BM, TM.copy(scJp_mat4(SCJP_SAM_PIV[0], SCJP_SAM_PIV[1], SCJP_SAM_PIV[2], ya, 1, 1, 1, -pa)));
      armIM.setMatrixAt(i, AM); edgeIM.setMatrixAt(i, AM);
      for (const e of [0, 1]) eyeIM.setMatrixAt(i * 2 + e, TM.multiplyMatrices(BM, scJp_mat4(e ? 0.3 : -0.3, 8.18, 1.0)));
      flagIM.setMatrixAt(i, TM.multiplyMatrices(BM, scJp_mat4(0, 13.05, -1.38, 0.12 * Math.sin(time * 1.7 + f.ph), 1, 1, 1, 0.05 * Math.sin(time * 2.3 + f.ph))));
      const act = f.side === s.side, tel = act && s.state === 'tel', on = act && (s.state === 'tel' || s.state === 'swing' || s.state === 'hold');
      f.band.visible = on;
      if (on) f.band.material.opacity = tel ? (0.25 + 0.75 * (1 - s.timer / TEL)) * (0.7 + 0.3 * Math.sin(time * 20)) : 1;
      const fanOn = act && (s.state === 'swing' || s.state === 'hold');
      f.fan.visible = fanOn;
      if (fanOn) f.fan.material.opacity = s.state === 'swing' ? 0.7 * (1 - s.timer / SWING) : 0.7 * (s.timer / HOLD);
    });
    for (const im of [bodyIM, armIM, edgeIM, eyeIM, flagIM]) im.instanceMatrix.needsUpdate = true;
  };
  const hit = (s, cars, fx) => {
    for (const f of s.figs) {
      if (f.side !== s.side) continue;
      const nx = -f.side * f.pv.rx, nz = -f.side * f.pv.rz; // knocked toward the clear half
      for (const car of cars) {
        if (!car || car.finished) continue;
        const dx = car.x - f.x, dz = car.z - f.z;
        if (dx * dx + dz * dz > 19 * 19 || Math.abs(car.y - f.y) > 7) continue;
        const q = TQ(car.x, car.z); let fd = (q.t - s.t0) * L; if (fd < -L / 2) fd += L; if (fd > L / 2) fd -= L;
        if (Math.abs(fd) > 12.5 || (f.side > 0 ? q.lateral < -0.6 : q.lateral > 0.6)) continue;
        if (fx.hit(car, { stun: 1.0, push: 9, nx, nz, label: 'SAMURAI SLASH!', color: '#ff6a4a' }) && car.isPlayer) K.stats.samuraiHits = (K.stats.samuraiHits || 0) + 1;
      }
    }
  };
  reset();
  K.resets.push(reset);
  K.upd.push((dt, time) => { if (K.time - K.lastStep > 0.5) for (const s of sites) advance(s, dt); draw(time); }); // menu preview: no hits
  K.steps.push((dt, cars, fx) => {
    const P0 = fx.player;
    for (const s of sites) {
      advance(s, dt);
      if (s.cue) { s.cue = false; const m = K.P(s.t0, 0); if (P0 && Math.hypot(P0.x - m.x, P0.z - m.z) < 150) fx.cue('samurai'); }
      if ((s.state === 'swing' && s.timer < SWING * 0.6) || (s.state === 'hold' && s.timer > HOLD - 0.18)) hit(s, cars, fx);
    }
  });
  K.samSites = sites; // test hook
}

// ======================= crashables (v6.7 smash hooks on the world obstacles) =======================
// With nitro: smash through at full speed, +50 for the player, a type-specific burst + sound. Without nitro: it still
// breaks (never blocks), but the car keeps only 60% of its speed and scores nothing. Rivals follow the same rules.
// Broken pieces re-form >= 12 s later, only when the player is more than 120 m away. reset() restores everything.
function scJp_crash(K) {
  const { root, api, rnd } = K, obs = (api.obstacles || []).slice(0, SCJP_OBST.length), lay = K.layer1; // the world's own obstacles only: scene-owned entries (rockfall, rubble) have their own rules
  const items = [], queue = [];
  const vendTex = scJp_vendTex(), atlas = scJp_neonAtlas(scJp_rng(5));
  const ims = [];
  for (let ty = 0; ty < 8; ty++) {
    const list = obs.map((o, i) => ({ o, i })).filter((q) => (SCJP_CR_TYPE[q.i] !== undefined ? SCJP_CR_TYPE[q.i] : q.i % 8) === ty);
    if (!list.length) { ims.push(null); continue; }
    const g = scJp_crashGeo(ty);
    if (ty === 7 && g.glow) { const uv = g.glow.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.629 + uv.getX(i) * 0.117, 0.2 + uv.getY(i) * 0.75); }
    const mats = list.map(() => new THREE.Matrix4());
    const b = scJp_inst(root, g.body, K.lam(), mats, null, true);
    let gl = null;
    if (g.glow) gl = lay(scJp_inst(root, g.glow, ty === 4 ? new THREE.MeshBasicMaterial({ map: vendTex }) : ty === 7 ? new THREE.MeshBasicMaterial({ map: atlas }) : new THREE.MeshBasicMaterial({ vertexColors: true }), mats, null, false));
    list.forEach((q, slot) => {
      const o = q.o, it = { o, type: ty, slot, broken: false, rt: 0, x: o.x, y: o.y, z: o.z, yaw: o.mesh ? o.mesh.rotation.y : 0, b, gl };
      if (o.mesh) o.mesh.visible = false;
      o.off = false;
      o.smash = (car) => {
        if (it.broken) return true;
        it.broken = true; o.off = true;
        const nitro = car.nitroT > 0;
        if (!nitro) { car.vx *= 0.6; car.vz *= 0.6; car.speed *= 0.6; }
        queue.push({ it, car, nitro, vx: car.vx, vz: car.vz });
        return true;
      };
      items.push(it);
    });
    ims.push({ b, gl });
  }
  const show = (it, on) => {
    const m = on ? scJp_mat4(it.x, it.y, it.z, it.yaw) : new THREE.Matrix4().makeScale(0, 0, 0);
    it.b.setMatrixAt(it.slot, m); it.b.instanceMatrix.needsUpdate = true;
    if (it.gl) { it.gl.setMatrixAt(it.slot, m); it.gl.instanceMatrix.needsUpdate = true; }
  };
  for (const it of items) show(it, true);

  // ---- debris pools: solid chunks, glowing chunks, drink cans, sparks/mist points ----
  const mkPool = (geo, mat, n) => { const ms = []; for (let i = 0; i < n; i++) ms.push(new THREE.Matrix4().makeScale(0, 0, 0)); const im = scJp_inst(root, geo, mat, ms, Array(n).fill(0xffffff), false); im.frustumCulled = false; return { im, n, next: 0, ch: Array.from({ length: n }, () => ({ life: 0 })) }; };
  const solid = mkPool(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), 240);
  const glow = mkPool(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial(), 60);
  const cans = mkPool(new THREE.CylinderGeometry(0.5, 0.5, 1, 8), new THREE.MeshLambertMaterial(), 80);
  lay(glow.im);
  const NP = 420, pp = new Float32Array(NP * 3), pv = new Float32Array(NP * 3), pl = new Float32Array(NP), pc = new Float32Array(NP * 3), pk = new Uint8Array(NP);
  for (let i = 0; i < NP; i++) pp[i * 3 + 1] = -9999;
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pc, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.55, map: scJp_softTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false; root.add(pts);
  let pNext = 0;
  const tc = new THREE.Color();
  const spawn = (pool, x, y, z, vx, vy, vz, sx, sy, sz, col, gy) => {
    const c = pool.ch[pool.next]; pool.im.setColorAt(pool.next, tc.set(col)); pool.im.instanceColor.needsUpdate = true;
    Object.assign(c, { i: pool.next, x, y, z, vx, vy, vz, sx, sy, sz, gy, life: 2.6 + rnd() * 1.4, rx: rnd() * 6, ry: rnd() * 6, rz: rnd() * 6, wx: (rnd() - 0.5) * 14, wy: (rnd() - 0.5) * 10, wz: (rnd() - 0.5) * 14 });
    pool.next = (pool.next + 1) % pool.n;
  };
  const puff = (x, y, z, n, cols, up, spread, mist) => {
    for (let k = 0; k < n; k++) {
      const i = pNext; pNext = (pNext + 1) % NP;
      pp[i * 3] = x + (rnd() - 0.5) * 1.5; pp[i * 3 + 1] = y + rnd() * 1.5; pp[i * 3 + 2] = z + (rnd() - 0.5) * 1.5;
      pv[i * 3] = (rnd() - 0.5) * spread; pv[i * 3 + 1] = up * (0.4 + rnd()); pv[i * 3 + 2] = (rnd() - 0.5) * spread;
      tc.set(cols[(rnd() * cols.length) | 0]); pc[i * 3] = tc.r; pc[i * 3 + 1] = tc.g; pc[i * 3 + 2] = tc.b; pl[i] = mist ? 1.6 + rnd() : 0.5 + rnd() * 0.5; pk[i] = mist ? 1 : 0;
    }
  };
  const burst = (it, vx, vz) => {
    const sp = Math.hypot(vx, vz) || 1, dx = vx / sp, dz = vz / sp, f = Math.min(1.7, 0.5 + sp / 40), x = it.x, y = it.y, z = it.z;
    const ch = (pool, n, cols, s, up, fw) => {
      for (let k = 0; k < n; k++) {
        const col = Array.isArray(cols) ? cols[k % cols.length] : cols, sc = 0.7 + rnd() * 0.6;
        spawn(pool, x + (rnd() - 0.5) * 2, y + 0.5 + rnd() * 1.6, z + (rnd() - 0.5) * 2, dx * fw * (0.4 + rnd()) * f + (rnd() - 0.5) * 8, up * (0.5 + rnd()), dz * fw * (0.4 + rnd()) * f + (rnd() - 0.5) * 8, s[0] * sc, s[1] * sc, s[2] * sc, col, y);
      }
    };
    const t = it.type;
    if (t === 0) { ch(solid, 16, [0xcfae78, 0x8a5a30, 0xe8dab0], [0.22, 1.0, 0.1], 7, 13); ch(solid, 6, 0xd8282a, [0.4, 0.3, 0.05], 8, 10); ch(glow, 1, 0xff6a30, [0.8, 1, 0.8], 9, 8); puff(x, y + 1, z, 70, [0xdfefff, 0xffffff, 0xb8d8ff], 3, 7, true); }
    else if (t === 1) { ch(solid, 9, 0x6b4a32, [0.15, 0.15, 2.0], 6, 11); ch(glow, 6, [0xff3a24, 0xff6a30], [0.8, 1.0, 0.8], 9, 10); puff(x, y + 1.5, z, 40, [0xff8a30, 0xffd060], 6, 9, false); }
    else if (t === 2) { ch(solid, 44, [0xdcbc6c, 0xcfae5e, 0xe8d090], [0.08, 0.08, 0.9], 7, 9); ch(solid, 5, 0xd9b86a, [0.8, 0.6, 0.7], 5, 8); ch(glow, 1, 0xffc040, [0.7, 0.9, 0.7], 8, 7); puff(x, y + 1, z, 80, [0xe8d090, 0xc8b070], 2.5, 9, true); }
    else if (t === 3) { ch(solid, 2, 0xf2e2bc, [1.7, 0.06, 1.7], 10, 9); ch(solid, 10, [0x7a2f16, 0x2a1c12], [0.5, 0.3, 0.9], 7, 11); ch(glow, 6, 0xffd060, [0.35, 0.35, 0.35], 8, 9); puff(x, y + 1.6, z, 30, [0xffd060], 5, 8, false); }
    else if (t === 4) { ch(cans, 30, [0xff4040, 0x3a8cff, 0xffd040, 0x40d070, 0xff7ab8, 0xf0f0f0, 0x8a50ff], [0.24, 0.5, 0.24], 11, 9); ch(glow, 6, [0xdff4ff, 0x9fd8ff], [0.6, 0.6, 0.15], 7, 10); ch(solid, 6, [0xf4f4f0, 0xd02a2a], [0.8, 0.6, 0.12], 6, 10); puff(x, y + 1.2, z, 50, [0xcfe8ff, 0x9fd8ff], 5, 10, false); }
    else if (t === 5) { ch(solid, 10, [0xff6a14, 0xf6f6f2], [1.2, 0.3, 0.08], 7, 12); ch(solid, 4, 0xf0f0f0, [0.12, 1.3, 0.12], 6, 10); ch(glow, 2, 0xffb020, [0.4, 0.4, 0.4], 7, 9); puff(x, y + 1, z, 40, [0xffb020, 0xffe080], 5, 9, false); }
    else if (t === 6) { ch(solid, 10, [0x6b4a32, 0x8a6a46], [0.3, 0.2, 1.3], 7, 12); ch(solid, 6, 0xf4f0e6, [0.35, 0.16, 0.35], 9, 9); ch(solid, 12, 0xf0d070, [0.04, 0.04, 0.7], 8, 9); ch(glow, 1, 0xff3020, [0.7, 0.9, 0.7], 9, 8); puff(x, y + 1.2, z, 60, [0xffffff, 0xeef0f4], 2.5, 6, true); }
    else { ch(glow, 8, [0xff3ca6, 0x3cf0ff, 0xffe14a], [0.6, 0.9, 0.06], 7, 11); ch(solid, 5, 0x2a2a30, [0.5, 1.0, 0.25], 6, 10); puff(x, y + 1.5, z, 70, [0xff3ca6, 0x3cf0ff, 0xffffff], 7, 11, false); }
  };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sv = new THREE.Vector3();
  const stepPool = (pool, dt) => {
    let any = false;
    for (const c of pool.ch) {
      if (c.life <= 0) continue; any = true; c.life -= dt;
      if (c.y > c.gy + c.sy * 0.5 || c.vy > 0) { c.vy -= 22 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.wx * dt; c.ry += c.wy * dt; c.rz += c.wz * dt; }
      else { c.y = c.gy + c.sy * 0.5; if (c.vy < -3) { c.vy = -c.vy * 0.3; c.vx *= 0.6; c.vz *= 0.6; } else { c.vy = 0; c.vx *= 0.88; c.vz *= 0.88; c.x += c.vx * dt; c.z += c.vz * dt; c.wx *= 0.8; c.wz *= 0.8; } }
      const k = Math.min(1, c.life / 0.5);
      E.set(c.rx, c.ry, c.rz); Q.setFromEuler(E); M.compose(V.set(c.x, c.y, c.z), Q, Sv.set(c.sx * k, c.sy * k, c.sz * k));
      pool.im.setMatrixAt(c.i, c.life > 0 ? M : M.makeScale(0, 0, 0));
    }
    if (any) pool.im.instanceMatrix.needsUpdate = true;
  };
  K.upd.push((dt) => {
    stepPool(solid, dt); stepPool(glow, dt); stepPool(cans, dt);
    let any = false;
    for (let i = 0; i < NP; i++) {
      if (pl[i] <= 0) continue; any = true; pl[i] -= dt;
      if (pl[i] <= 0) { pp[i * 3 + 1] = -9999; continue; }
      if (pk[i]) { pv[i * 3] *= 0.97; pv[i * 3 + 2] *= 0.97; pv[i * 3 + 1] *= 0.98; } else pv[i * 3 + 1] -= 14 * dt;
      pp[i * 3] += pv[i * 3] * dt; pp[i * 3 + 1] += pv[i * 3 + 1] * dt; pp[i * 3 + 2] += pv[i * 3 + 2] * dt;
    }
    if (any) pg.attributes.position.needsUpdate = true;
  });
  const reset = () => { queue.length = 0; for (const it of items) { it.broken = false; it.rt = 0; it.o.off = false; show(it, true); } };
  K.resets.push(reset);
  K.steps.push((dt, cars, fx) => {
    const P0 = fx.player;
    while (queue.length) {
      const q = queue.shift(), it = q.it, car = q.car;
      show(it, false); it.rt = 12; burst(it, q.vx, q.vz);
      if (car.isPlayer || (P0 && Math.hypot(P0.x - it.x, P0.z - it.z) < 60)) fx.cue(SCJP_CR_CUE[it.type]);
      if (car.isPlayer) {
        K.stats.smashes = (K.stats.smashes || 0) + 1;
        if (q.nitro) fx.score(car, 50, 'SMASHED ' + SCJP_CR_NAME[it.type], '#ffd36a');
        else fx.toast(car, 'CRUNCH! (smash it with NITRO for +50)', '#ffd36a');
      }
    }
    for (const it of items) if (it.broken) { it.rt -= dt; if (it.rt <= 0 && (!P0 || Math.hypot(P0.x - it.x, P0.z - it.z) > 120)) { it.broken = false; it.o.off = false; show(it, true); } }
  });
  K.crashItems = items; // test hook
  K.stats.crashables = items.length;
}

// ======================= BASALTOR, an original kaiju wrecking night Tokyo; rubble falls on the road =======================
// An original giant: a hunched basalt-armoured reptile-beast (~165 m), four burning eyes under a crown of swept horns,
// magma light seeping through cracked plates, cyan crystal clusters along its spine and tail, huge clawed forearms.
// It stands from the start at the NE edge of the night city: the east avenue runs at it for ~400 m and it sits just left of
// the timer panel, growing as you close. Round 5: what it does there varies every time. Each smash picks (at random, never
// the same tower or landing spot twice in a row) one of several candidate towers round its feet - and with it the attack
// (overhead punch, stomp or tail swipe) - one of several landing spots on the north bend (point along the road AND side),
// and a trigger distance inside the safe band. The tower cracks and collapses and its chunks fly onto ONE half of the road
// after a warning decal; a car under a landing chunk is knocked aside (fx.hit). The rubble lies there as fixed world
// obstacles (contract v6.9; every candidate spot has its own entries, toggled with o.off): without nitro it is solid (steer
// round it; rivals dodge it), with nitro you crash through it (+50).
const SCJP_KJ_G = [590, 410];   // the giant's feet (the only spot that frames well: tested against the HUD and the sightline)
const SCJP_KJ_REF = 0.635;      // framing reference on the road: the giant faces it and the trigger distance is measured to it
// candidate towers: [attack, bearing offset from its base facing (rad, + = its right), distance (m), height (m), facing offset (rad)]
// [type, bearing from the giant's ground (rad, + = the giant's right), distance, height, the giant's facing for it].
// (da - dy) is the tower's bearing in the GIANT's own frame and must not change: it is what the tuned pose hits.
// da itself swings the tower well off the camera-to-giant line, so the collapse is never hidden behind the giant.
const SCJP_KJ_TOW = [['punch', 1.00, 77, 59, 0.85], ['punch', 1.10, 71, 56, 0.94], ['stomp', 0.95, 66, 44, 0.60], ['tail', 1.05, 109, 52, -1.10]];
// candidate landing spots on the north bend: [t, side]; clear of the crashables, the samurai and any jump, and reached at
// least ~1.5 s after the chunks are down even at full nitro
const SCJP_KJ_LAND = [[0.628, 1], [0.628, -1], [0.640, 1], [0.652, -1], [0.664, 1], [0.664, -1], [0.676, -1]]; // (0.676 right dropped: rivals got stuck there)
// per-tower attack tuning (contact verified with a pose probe: fist / foot / tail tip meets the tower at the impact frame)
const SCJP_KJ_TU = [null, { lean: 0.05, twist: 0.3, arm: 0.5 }, { raise: -1.95, slam: 0.9, crush: 0.55, twist: 0 }, { wind: 0.15, whip: -0.25, tw0: 0.9, tw1: -2.0, tp: -0.3 }];
const SCJP_KS = 4.3; // ~165 m tall (top of the head above its feet): it dwarfs the skyscrapers
const scJp_E = new THREE.Euler(0, 0, 0, 'YXZ'), scJp_Q = new THREE.Quaternion(), scJp_V = new THREE.Vector3(), scJp_S1 = new THREE.Vector3(1, 1, 1);
function scJp_trs(out, x, y, z, rx, ry, rz, s) { // non-allocating compose (Euler order YXZ)
  scJp_E.set(rx || 0, ry || 0, rz || 0); scJp_Q.setFromEuler(scJp_E);
  return out.compose(scJp_V.set(x, y, z), scJp_Q, s ? scJp_S1.set(s, s, s) : scJp_S1.set(1, 1, 1));
}
// merge [geometry, colour, matrix, glow] parts with a per-vertex glow attribute (aGlow)
function scJp_mergeG(parts) {
  const g = scJp_merge(parts.map((p) => [p[0], p[1], p[2]]));
  const n = g.attributes.position.count, gl = new Float32Array(n);
  let o = 0;
  for (const p of parts) { const c = p[3] || 0; const cnt = p[4]; for (let i = 0; i < cnt; i++) gl[o + i] = c; o += cnt; }
  g.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1));
  return g;
}
// a giant (and its target) reads through the night haze from 500+ m: fog scaled down on these materials only
const SCJP_FOGK = '#ifdef USE_FOG\n float fogFactor = smoothstep(fogNear, fogFar, vFogDepth) * uFogK;\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);\n#endif';
function scJp_kaijuMat(uni) { // Lambert + per-vertex glow (magma seams, crystals, eyes) + a cool rim light for the night sky
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGlow = uni.glow; sh.uniforms.uRim = uni.rim; sh.uniforms.uSpill = uni.spill; sh.uniforms.uShade = uni.shade; sh.uniforms.uLift = uni.lift; sh.uniforms.uCrack = uni.crack; sh.uniforms.uFogK = { value: 0.1 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying float vGlow; varying vec3 vKp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow; vKp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vKp; uniform float uCrack; varying float vGlow; uniform float uGlow; uniform float uRim; uniform float uSpill; uniform float uFogK; uniform float uShade; uniform float uLift;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= uShade;').replace('#include <fog_fragment>', SCJP_FOGK)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vGlow * uGlow;\nfloat rimK = 1.0 - abs(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance += vec3(0.45, 0.8, 1.0) * pow(rimK, 2.2) * uRim;\nvec3 kq = vKp * 0.38; float cr = abs(sin(kq.x * 1.7 + sin(kq.y * 1.3) * 2.1) * sin(kq.y * 1.5 + sin(kq.z * 1.1) * 2.3) * sin(kq.z * 1.6 + sin(kq.x * 0.9) * 1.9)); totalEmissiveRadiance += vec3(1.0, 0.38, 0.08) * smoothstep(0.1, 0.01, cr) * uCrack * (1.0 - step(0.01, vGlow));\ntotalEmissiveRadiance += vec3(0.0) + mix(vec3(0.55, 0.12, 0.45), vec3(0.12, 0.45, 0.65), clamp(normal.y * 0.5 + 0.5, 0.0, 1.0)) * uSpill + vec3(0.55, 0.16, 0.08) * uLift;');
  };
  m.customProgramCacheKey = () => 'scJpKaiju';
  return m;
}
// kaiju body groups, built in metres (~46 m tall standing hunched). Group-local frames: pivot at the origin.
function scJp_kaijuGeo() {
  const A = 0x4a423c, A2 = 0x352f2a, PL = 0x6c6056, MAG = 0xff6a1a, CY = 0x58f0ff, EYE = 0xffd24a, HORN = 0x75685a, TOOTH = 0xf2ecdc, RED = 0xa01a14;
  const cnt = (g) => (g.index ? g.index.count : g.attributes.position.count);
  const P = (geo, col, m, glow) => [geo, col, m, glow || 0, cnt(geo)];
  const Y = new THREE.Vector3(0, 1, 0);
  const limb = (L, a, b, r0, r1, col, glow) => { // tapered cylinder from a to b
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va), len = d.length();
    const m = new THREE.Matrix4().compose(va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), new THREE.Vector3(1, 1, 1));
    L.push(P(new THREE.CylinderGeometry(r1, r0, len, 10), col, m, glow));
    return m;
  };
  const ring = (L, at, dir, r) => { const v = new THREE.Vector3(...dir).normalize(); const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v), new THREE.Vector3(1, 1, 1)); L.push(P(new THREE.TorusGeometry(r, Math.max(0.3, r * 0.14), 5, 14), MAG, m, 2.2)); };
  const crystal = (L, x, y, z, s, rx, rz) => { L.push(P(new THREE.CylinderGeometry(0.45 * s, 0.85 * s, 3.4 * s, 6), CY, scJp_mat4(x, y, z, 0, 1, 1, 1, rx, rz), 1.6)); L.push(P(new THREE.ConeGeometry(0.45 * s, 1.6 * s, 6), 0xd8fdff, scJp_mat4(x - Math.sin(rz) * 2.5 * s, y + Math.cos(rx) * 2.5 * s, z + Math.sin(rx) * 2.5 * s, 0, 1, 1, 1, rx, rz), 2.0)); };
  const crack = (L, x, y, z, len, ry, rx, rz) => L.push(P(new THREE.BoxGeometry(0.55, 0.55, len), MAG, scJp_mat4(x, y, z, ry, 1, 1, 1, rx, rz), 2.4));
  // ---- torso (origin = hips) ----
  const T = [];
  T.push(P(new THREE.SphereGeometry(5.2, 12, 9), A, scJp_mat4(0, 0, -0.5, 0, 1, 0.85, 1.1)));
  T.push(P(new THREE.SphereGeometry(1, 14, 10), A, scJp_mat4(0, 6.5, 3.5, 0, 6.8, 8.5, 7.8, 0.45)));
  T.push(P(new THREE.SphereGeometry(1, 12, 9), A2, scJp_mat4(0, 11.5, 6.5, 0, 8, 5, 6.5, 0.3)));
  for (let i = 0; i < 5; i++) { // belly plates with glowing seams between them
    const y = 1.5 + i * 2.3, z = 6.8 + i * 1.05, w = 9.5 - i * 0.6;
    T.push(P(new THREE.BoxGeometry(w, 1.7, 2), PL, scJp_mat4(0, y, z, 0, 1, 1, 1, 0.45)));
    T.push(P(new THREE.BoxGeometry(w * 0.92, 0.5, 2.1), MAG, scJp_mat4(0, y - 1.1, z - 0.4, 0, 1, 1, 1, 0.45), 2.3));
  }
  for (let r = 0; r < 4; r++) for (const sx of [-1, 1]) { // back plates + cracks
    T.push(P(new THREE.BoxGeometry(4.2, 3.2, 1.4), PL, scJp_mat4(sx * 3.6, 3 + r * 3.1, -3.5 + r * 2.2, sx * 0.4, 1, 1, 1, -0.5, sx * 0.3)));
    crack(T, sx * 6.2, 4 + r * 2.8, 1 + r * 1.6, 3.6, sx * 0.3, -0.6, 0);
  }
  for (let r = 0; r < 6; r++) crystal(T, 0, 2.5 + r * 2.4, -4.5 + r * 2.1, 1.7 - r * 0.12, -0.55, 0);
  for (const sx of [-1, 1]) { crystal(T, sx * 5.5, 13, 5, 1.1, -0.4, -sx * 0.7); crystal(T, sx * 3.2, 9, -1.5, 1.2, -0.7, -sx * 0.45); }
  limb(T, [0, 11.5, 9], [0, 16.8, 14.6], 4.0, 3.1, A); // thick neck
  crack(T, 0, 14.6, 12.6, 4, 0, -0.85, 0);
  // ---- head (origin = top of the neck) ----
  const H = [];
  H.push(P(new THREE.BoxGeometry(5.2, 4.6, 6.6), A, scJp_mat4(0, 1.3, 3)));
  H.push(P(new THREE.BoxGeometry(3.9, 2.4, 4.8), A2, scJp_mat4(0, 0.9, 7.9)));
  H.push(P(new THREE.BoxGeometry(6, 1.2, 2.6), PL, scJp_mat4(0, 3.4, 4.7)));
  H.push(P(new THREE.BoxGeometry(3.5, 0.5, 5.4), MAG, scJp_mat4(0, -0.35, 7.2), 3.0)); // glowing throat/mouth
  for (const sx of [-1, 1]) {
    H.push(P(new THREE.ConeGeometry(0.95, 7.5, 6), HORN, scJp_mat4(sx * 1.9, 3.8, 1.3, 0, 1, 1, 1, -1.15, -sx * 0.45)));
    H.push(P(new THREE.ConeGeometry(0.6, 4.6, 6), HORN, scJp_mat4(sx * 2.7, 2.9, -0.2, 0, 1, 1, 1, -1.4, -sx * 0.7)));
    for (const [ey, ez, ex] of [[2.3, 6.1, 1.95], [1.35, 5.3, 2.35]]) H.push(P(new THREE.SphereGeometry(0.62, 8, 6), EYE, scJp_mat4(sx * ex, ey, ez), 4.0));
    for (let k = 0; k < 5; k++) H.push(P(new THREE.ConeGeometry(0.26, 1.1, 4), TOOTH, scJp_mat4(sx * 1.55, -0.55, 6.1 + k * 0.85, 0, 1, 1, 1, Math.PI)));
  }
  H.push(P(new THREE.ConeGeometry(0.7, 2.6, 6), HORN, scJp_mat4(0, 2.4, 9.8, 0, 1, 1, 1, 0.8)));
  // ---- jaw (origin = hinge) ----
  const J = [];
  J.push(P(new THREE.BoxGeometry(4, 1.4, 7.2), A2, scJp_mat4(0, -0.7, 3.6)));
  J.push(P(new THREE.BoxGeometry(2.8, 0.4, 5.4), RED, scJp_mat4(0, 0.05, 3.8), 0.6));
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) J.push(P(new THREE.ConeGeometry(0.24, 1.0, 4), TOOTH, scJp_mat4(sx * 1.5, 0.45, 2.6 + k * 0.9)));
  // ---- arm (origin = shoulder), sx = side for the out-turned claws ----
  const arm = (sx) => {
    const R = [];
    R.push(P(new THREE.SphereGeometry(2.8, 10, 8), PL, scJp_mat4(0, 0, 0)));
    limb(R, [0, 0, 0], [sx * 1.4, -6, 3.4], 2.5, 2.1, A);
    ring(R, [sx * 1.4, -6, 3.4], [0, 1, 0], 2.2);
    limb(R, [sx * 1.4, -6, 3.4], [sx * 0.9, -8.2, 11], 2.6, 2.0, A2);
    crack(R, sx * 2.4, -7.2, 7.4, 4.5, 0, -0.25, 0);
    R.push(P(new THREE.SphereGeometry(2.1, 9, 7), A, scJp_mat4(sx * 0.9, -8.3, 12)));
    for (let k = 0; k < 3; k++) R.push(P(new THREE.ConeGeometry(0.5, 3.4, 5), TOOTH, scJp_mat4(sx * 0.9 + (k - 1) * 1.3, -8.6 - Math.abs(k - 1) * 0.4, 14.4, (k - 1) * 0.25, 1, 1, 1, Math.PI / 2 + 0.2)));
    crystal(R, sx * 0.2, -3.5, -1.8, 0.8, -1.3, 0);
    return scJp_mergeG(R);
  };
  // ---- leg (origin = hip joint), digitigrade, sx = side ----
  const leg = (sx) => {
    const G2 = [];
    limb(G2, [0, 0, 0], [sx * 1.0, -7.6, 3.6], 3.8, 2.9, A);
    G2.push(P(new THREE.BoxGeometry(3.6, 4.6, 1.2), PL, scJp_mat4(sx * 0.6, -3.6, 3.4, 0, 1, 1, 1, -0.4)));
    crack(G2, sx * 3.4, -3.8, 1.6, 4.2, 0, -0.45, 0);
    ring(G2, [sx * 1.0, -7.6, 3.6], [0, 0, 1], 2.6);
    limb(G2, [sx * 1.0, -7.6, 3.6], [sx * 1.0, -14.6, 0.4], 2.7, 2.0, A2);
    ring(G2, [sx * 1.0, -14.6, 0.4], [0, 1, 0], 1.9);
    G2.push(P(new THREE.BoxGeometry(3.8, 2.1, 6.2), A, scJp_mat4(sx * 1.0, -15.9, 2.4)));
    for (let k = 0; k < 3; k++) G2.push(P(new THREE.ConeGeometry(0.55, 2.6, 5), TOOTH, scJp_mat4(sx * 1.0 + (k - 1) * 1.2, -16.2, 6.2, 0, 1, 1, 1, Math.PI / 2)));
    return scJp_mergeG(G2);
  };
  // ---- tail (origin = tail root): curves down, sideways and up at the end ----
  const TL = [];
  let pos = new THREE.Vector3(0, 0, 0), pitch = -0.32, yawT = 0;
  for (let i = 0; i < 8; i++) {
    const r0 = 4.3 - i * 0.45, r1 = 4.3 - (i + 1) * 0.45, len = 4.8;
    const dir = new THREE.Vector3(Math.sin(yawT) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yawT) * Math.cos(pitch)), nxt = pos.clone().addScaledVector(dir, len);
    limb(TL, pos.toArray(), nxt.toArray(), r0, Math.max(0.7, r1), i % 2 ? A2 : A);
    if (i > 0 && i < 8) ring(TL, pos.toArray(), dir.toArray(), r0 * 0.95);
    if (i < 6) crystal(TL, pos.x + dir.x * 2.4, pos.y + dir.y * 2.4 + r0 * 0.8, pos.z + dir.z * 2.4, 1.25 - i * 0.12, -1.0, 0);
    pos = nxt; pitch += 0.13; yawT += 0.11;
  }
  TL.push(P(new THREE.ConeGeometry(0.9, 4, 6), HORN, new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(Math.sin(yawT), Math.sin(pitch), -Math.cos(yawT)).normalize()), new THREE.Vector3(1, 1, 1))));
  return { torso: scJp_mergeG(T), head: scJp_mergeG(H), jaw: scJp_mergeG(J), armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), tail: scJp_mergeG(TL),
    eyes: [[-1.95, 2.3, 6.7], [1.95, 2.3, 6.7], [-2.35, 1.35, 5.9], [2.35, 1.35, 5.9]] };
}
function scJp_hazardTex() { // landing warning: glowing red fill, thick amber rings, cross
  const c = world_canvas(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,60,20,0.9)'); gr.addColorStop(1, 'rgba(120,10,0,0.35)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.shadowColor = '#ff8030'; g.shadowBlur = 8; g.strokeStyle = '#ffb040'; g.lineWidth = 9;
  for (const r of [54, 34]) { g.beginPath(); g.arc(64, 64, r, 0, 6.3); g.stroke(); }
  g.lineWidth = 7; g.beginPath(); g.moveTo(64, 4); g.lineTo(64, 124); g.moveTo(4, 64); g.lineTo(124, 64); g.stroke();
  g.strokeStyle = '#ffe080'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 122);
  return new THREE.CanvasTexture(c);
}

// ---- planning (called from scJp_city BEFORE the buildings): the giant's ground, the candidate towers, the sightline caps ----
function scJp_kaijuPlan(K) {
  const { P, HW, GH, TQ } = K;
  const vis = (x, z) => { // the visible ground (the district is flattened in scJp_city)
    const g = GH(x, z), din = scJp_districtIn(x, z); if (din < -32) return g;
    const q = TQ(x, z), w = scJp_ss(-32, 4, din) * scJp_ss(HW + 5, HW + 12, q.dist); return g + (Math.min(SCJP_CY - 0.12, q.y - 0.12) - g) * w;
  };
  const [gx, gz] = SCJP_KJ_G, r = P(SCJP_KJ_REF, 0), yaw0 = Math.atan2(r.x - gx, r.z - gz);
  const G = { x: gx, z: gz, y0: vis(gx, gz) - 0.4, yaw0, yaw: yaw0 };
  K.reserve(gx, gz, 60);
  const towers = SCJP_KJ_TOW.map(([type, da, dist, h, dy], i) => {
    const a = yaw0 + da, x = gx + Math.sin(a) * dist, z = gz + Math.cos(a) * dist;
    K.reserve(x, z, 22);
    return { i, type, x, z, w: 28, d: 28, h, yaw: a, y0: vis(x, z) - 0.4, face: yaw0 + dy };
  });
  const spots = SCJP_KJ_LAND.map(([t, sd], i) => ({ i, t, sd }));
  // A STREET-WALL TOWER BESIDE EVERY CANDIDATE LANDING SPOT. The first kaiju pass (73c76f1) smashed a building ~50 m from
  // the road and that is why its collapse read so well; the 165 m giant had to move 400 m away to be visible at all, which
  // left the collapse a smudge on the skyline. So the shock wave now also brings down a tower right next to the player,
  // and the rubble on the road falls out of THAT building.
  spots.forEach((sp, i) => {
    const q = P(sp.t - 6 / K.L, sp.sd * (HW + 17));
    sp.bld = { x: q.x, z: q.z, yaw: q.yaw, sd: sp.sd, w: 26, d: 24, h: 38 + (i % 3) * 7, y0: vis(q.x, q.z) - 0.4 };
    K.reserve(q.x, q.z, 19);
  });
  const beams = [[95, -70], [125, 10], [150, 80]].map(([f, l]) => { const x = gx + Math.sin(yaw0) * f - Math.cos(yaw0) * l, z = gz + Math.cos(yaw0) * f + Math.sin(yaw0) * l; return [x, vis(x, z) + 0.5, z]; });
  // sightlines: everything under the chase camera's line of sight to the giant's legs (centre, both flanks, toward its head),
  // seen from the whole approach, is kept low, so the colossus stands clear from its knees up
  const H = 39 * SCJP_KS, lines = [], px = -Math.cos(yaw0), pz = Math.sin(yaw0), fx = Math.sin(yaw0), fz = Math.cos(yaw0);
  for (let dd = 560; dd >= 110; dd -= 15) {
    const c = P(SCJP_KJ_REF - (dd + 10) / K.L, 0);
    for (const f of [0, 35]) for (const o of [-35, 0, 35]) lines.push([c.x, c.y + 4.8, c.z, gx + px * o + fx * f, G.y0 + 0.08 * H, gz + pz * o + fz * f]);
    for (const b of towers) for (const o of [-15, 0, 15]) lines.push([c.x, c.y + 4.8, c.z, b.x + px * o, b.y0 + 0.3 * b.h, b.z + pz * o]); // the target towers read too
  }
  const cap0 = (x, z, rad) => {
    let cap = 1e9; rad = rad || 12;
    for (const [cx, cy, cz, tx, ty, tz] of lines) {
      const dx = tx - cx, dz = tz - cz, l2 = dx * dx + dz * dz, u = Math.max(0, Math.min(1, ((x - cx) * dx + (z - cz) * dz) / l2));
      if (u < 0.03 || u > 0.9 || Math.hypot(cx + dx * u - x, cz + dz * u - z) > rad + 5) continue;
      cap = Math.min(cap, Math.max(3.5, cy + (ty - cy) * u - SCJP_CY - 1.5)); // the camera is only ~6 m above the street
    }
    return cap;
  };
  K.kjCap = cap0;
  for (const sp of spots) sp.bld.h = Math.max(22, Math.min(sp.bld.h, cap0(sp.bld.x, sp.bld.z, 15)));  // never hide the giant
  return { G, towers, spots, beams };
}
// ---- the candidate towers: own meshes (+ own materials) so each can crack and collapse on its own ----
function scJp_kaijuTargets(K, KJ, fac) {
  K.kjFac = fac;                                   // the sheared-off top uses the same facade texture
  for (const b of KJ.towers) {
    const g = scJp_mergeUV([[scJp_boxUV(b.w, b.h + 8, b.d, 44, 40, 0.25 * b.i, 0.5), 0xd8dfe8, scJp_mat4(0, -8, 0)], // + a plinth
      [scJp_cuv(new THREE.BoxGeometry(5, 3, 5)), 0x9aa0a8, scJp_mat4(5, b.h + 1.5, -4)], [scJp_cuv(new THREE.BoxGeometry(3, 5, 3)), 0x9aa0a8, scJp_mat4(-6, b.h + 2.5, 5)], [scJp_cuv(new THREE.CylinderGeometry(0.4, 0.6, 16, 6)), 0xd0d0d0, scJp_mat4(0, b.h + 8, 0)]]);
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, map: fac.map, emissiveMap: fac.emi, emissive: 0xffffff, emissiveIntensity: 0.05 });
    mat.onBeforeCompile = (sh) => { sh.uniforms.uFogK = { value: 0.4 }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFogK;').replace('#include <fog_fragment>', SCJP_FOGK); };
    mat.customProgramCacheKey = () => 'scJpKjBld';
    const m = K.layer1(new THREE.Mesh(g, mat)); m.matrixAutoUpdate = false; m.castShadow = true;
    scJp_trs(m.matrix, b.x, b.y0, b.z, 0, b.yaw, 0); K.root.add(m);
    b.bm = m; b.bmat = mat;
  }
  // the roadside towers: one InstancedMesh, scaled per spot; only the chosen one ever moves
  const ng = scJp_mergeUV([[scJp_boxUV(26, 40, 24, 48, 40, 0.12, 0.25), 0xd2d8e2, scJp_mat4(0, 20, 0)],
    [scJp_cuv(new THREE.BoxGeometry(6, 2.6, 6)), 0x9aa0a8, scJp_mat4(4, 41.3, -3)],
    [scJp_cuv(new THREE.BoxGeometry(3, 4, 3)), 0x9aa0a8, scJp_mat4(-6, 42, 4)],
    [scJp_cuv(new THREE.CylinderGeometry(0.3, 0.45, 9, 6)), 0xd0d0d0, scJp_mat4(-6, 48, 4)]]);
  const nmat = new THREE.MeshLambertMaterial({ vertexColors: true, map: fac.map, emissiveMap: fac.emi, emissive: 0xffffff, emissiveIntensity: 0.05 });
  nmat.onBeforeCompile = (sh) => { sh.uniforms.uFogK = { value: 0.75 }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFogK;').replace('#include <fog_fragment>', SCJP_FOGK); };
  nmat.customProgramCacheKey = () => 'scJpKjNear';
  const nIM = new THREE.InstancedMesh(ng, nmat, KJ.spots.length);
  nIM.castShadow = true; nIM.frustumCulled = false; K.layer1(nIM); K.root.add(nIM);
  K.kjNear = { im: nIM, mat: nmat };
}

// ---- the giant, its varied smashes, the hurled rubble and the road obstacles ----
function scJp_kaiju(K) {
  const KJ = K.kj; if (!KJ) return;
  const { root, api, TQ, L, HW, P, rnd } = K, CY = SCJP_CY, KS = SCJP_KS, GI = KJ.G, TW = KJ.towers, SP = KJ.spots;
  const uni = { glow: { value: 1 }, rim: { value: 0.3 }, spill: { value: 0 }, shade: { value: 1 }, lift: { value: 0 }, crack: { value: 0 } }, mat = scJp_kaijuMat(uni), G = scJp_kaijuGeo();
  const eyeTex = scJp_softTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const M = { tmp: new THREE.Matrix4() };
  // the rig: 8 parts (shared material), 4 eye glows
  const mk = (geo) => { const m = new THREE.Mesh(geo, mat); m.matrixAutoUpdate = false; root.add(K.layer1(m)); return m; };
  const R = { parts: { torso: mk(G.torso), head: mk(G.head), jaw: mk(G.jaw), armL: mk(G.armL), armR: mk(G.armR), legL: mk(G.legL), legR: mk(G.legR), tail: mk(G.tail) },
    root: new THREE.Matrix4(), torso: new THREE.Matrix4(), head: new THREE.Matrix4(), pose: new Float32Array(14),
    eyes: G.eyes.map((e) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: eyeTex, color: 0xffc23a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.scale.set(8 * KS, 8 * KS, 1); root.add(K.layer1(sp)); return { sp, l: new THREE.Vector3(e[0], e[1], e[2]) }; }) };
  const draw = () => { // pose: [lean, twist, bob, headPitch, headYaw, armLp, armLr, armRp, armRr, legL, legR, tailYaw, tailPitch, jaw]
    const [lean, twist, bob, hp, hy, alp, alr, arp, arr, ll, lr, ty, tp, jw] = R.pose, pt = R.parts;
    scJp_trs(R.root, GI.x, GI.y0, GI.z, 0, GI.yaw, 0, KS);
    const set = (mesh, parent, x, y, z, rx, ry, rz, sc) => { mesh.matrix.multiplyMatrices(parent, scJp_trs(M.tmp, x, y, z, rx, ry, rz, sc)); mesh.matrixWorldNeedsUpdate = true; };
    R.torso.multiplyMatrices(R.root, scJp_trs(M.tmp, 0, 17 + bob, 0, lean, twist, 0)); pt.torso.matrix.copy(R.torso); pt.torso.matrixWorldNeedsUpdate = true;
    set(pt.head, R.torso, 0, 16.8, 14.6, hp - lean * 0.7, hy, 0, 1.35); R.head.copy(pt.head.matrix);
    set(pt.jaw, R.head, 0, -0.75, 1.7, 0.18 + jw, 0, 0);
    set(pt.armL, R.torso, -6.8, 10.5, 7.5, alp - lean, 0, alr); set(pt.armR, R.torso, 6.8, 10.5, 7.5, arp - lean, 0, -arr);
    set(pt.legL, R.root, -4.6, 17 + bob * 0.3, -0.5, ll, 0, 0); set(pt.legR, R.root, 4.6, 17 + bob * 0.3, -0.5, lr, 0, 0);
    set(pt.tail, R.torso, 0, 0.5, -5, tp - lean * 0.8, ty, 0);
    for (const e of R.eyes) { scJp_V.copy(e.l).applyMatrix4(R.head); e.sp.position.copy(scJp_V); }
  };
  // rubble: 7 lit pieces + a neon sign + an LED panel (one smash at a time)
  const pieceG = [new THREE.BoxGeometry(6.5, 1.8, 5), new THREE.BoxGeometry(5, 1.6, 4.2), scJp_merge([[new THREE.BoxGeometry(11, 0.5, 1.4), 0xffffff, null], [new THREE.BoxGeometry(11, 1.6, 0.4), 0xffffff, null]]), new THREE.DodecahedronGeometry(2.4, 0), new THREE.BoxGeometry(4, 2.4, 3.5), new THREE.DodecahedronGeometry(1.9, 0), new THREE.BoxGeometry(3.6, 2.8, 3.2)];
  const pieceC = [0xc8c4bc, 0xb4b0a8, 0xe0602e, 0xa09c96, 0xd2ccc2, 0x9a948c, 0xbab4aa];
  const solidIM = [], zero = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let k = 0; k < pieceG.length; k++) { const im = scJp_inst(root, pieceG[k], new THREE.MeshLambertMaterial({ color: pieceC[k], emissive: 0x3a2414 }), [zero.clone()], null, false); im.frustumCulled = false; solidIM.push(K.layer1(im)); }
  const signG = new THREE.PlaneGeometry(2.6, 11); const sgu = signG.attributes.uv; for (let i = 0; i < sgu.count; i++) sgu.setXY(i, 0.254 + sgu.getX(i) * 0.117, 0.05 + sgu.getY(i) * 0.9);
  const glowA = scJp_inst(root, signG, new THREE.MeshBasicMaterial({ map: scJp_neonAtlas(scJp_rng(9)), side: THREE.DoubleSide }), [zero.clone()], null, false);
  const glowB = scJp_inst(root, new THREE.BoxGeometry(7.5, 4.2, 0.5), new THREE.MeshBasicMaterial({ color: 0x4ad0ff }), [zero.clone()], null, false);
  glowA.frustumCulled = glowB.frustumCulled = false; K.layer1(glowA); K.layer1(glowB);
  const moundG = scJp_merge([[new THREE.BoxGeometry(30, 9, 22), 0x5c5a56, scJp_mat4(0, 2.5, 0, 0.2)], [new THREE.BoxGeometry(17, 7, 17), 0x6e6a64, scJp_mat4(7, 7, 4, 0.6, 1, 1, 1, 0.3)], [new THREE.BoxGeometry(19, 1.5, 2.2), 0xb0462a, scJp_mat4(-6, 11, -2, 0.4, 1, 1, 1, 0.5)], [new THREE.DodecahedronGeometry(7.5, 0), 0x55524e, scJp_mat4(-9, 4, 6)]]);
  const mound = scJp_inst(root, moundG, K.lam(), TW.map(() => zero.clone()), null, false); mound.frustumCulled = false;
  const hzTex = scJp_hazardTex(); hzTex.wrapS = hzTex.wrapT = THREE.RepeatWrapping; hzTex.minFilter = THREE.LinearFilter; hzTex.generateMipmaps = false;
  // obstacle entries per spot [lateral, along, radius]: the outer row sits a little further along than the inner one, so the rivals'
  // single-obstacle dodge always reacts to an inner entry first and steers off to the clear half
  const OBS = [[5.0, -3.4, 3.2], [5.0, 3.4, 3.2], [9.6, -1.9, 3.2], [9.6, 4.9, 3.2]], S = { active: false, T: 0, deb: 'none', impacted: false, needHit: false, tw: 0, sp: 0, k: 4.3, lie: 9, lastTw: -1, lastSp: -1, n: 0 };
  K.kjQ = []; K.kjCue = [];
  const land = (sp, fd, lat, ry, rx, rz) => { const q = P(sp.t + fd / L, sp.sd * lat); return { x: q.x, y: q.y, z: q.z, ry: q.yaw + ry, rx, rz }; };
  for (const sp of SP) { // every candidate landing spot: warning decal, lying positions, obstacle entries (fixed, toggled)
    const sd = sp.sd, l0 = sd < 0 ? -(HW - 0.4) : 0.8, l1 = sd < 0 ? -0.8 : HW - 0.4;
    sp.decal = new THREE.Mesh(api.strip(sp.t - 7.5 / L, sp.t + 7.5 / L, l0, l1, 0.16, 6, 7.5), api.polyOff(new THREE.MeshBasicMaterial({ map: hzTex, color: new THREE.Color(4.5, 3.0, 2.2), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 7));
    sp.decal.visible = false; root.add(sp.decal);
    sp.pieces = [land(sp, -3.5, 5.2, 0.3, 0.05, 0.06), land(sp, 3.8, 9.2, -0.5, 0.1, -0.04), land(sp, 0.5, 7.2, 1.2, 0, 0.08), land(sp, -4.5, 10.2, 0, 0.3, 0.2), land(sp, 4.2, 4.6, 0.8, -0.06, 0), land(sp, -1.5, 3.6, 0.5, 0.4, 0.3), land(sp, 1.0, 11.0, -0.9, 0.1, 0.2)];
    sp.pieces.forEach((p, k) => { p.y += [0.9, 0.8, 1.1, 1.7, 1.2, 1.4, 1.4][k]; });
    sp.sign = land(sp, -1.2, 10.4, 0.2, -Math.PI / 2 + 0.25, 0.1); sp.sign.y += 0.6;
    sp.led = land(sp, 2.0, 7.0, -0.3, -1.2, 0); sp.led.y += 1.4;
    sp.obs = [];
    for (const [lat, fd, rad] of OBS) {
      const q = P(sp.t + fd / L, sd * lat);
      const o = { mesh: new THREE.Object3D(), x: q.x, y: q.y, z: q.z, radius: rad, off: true, kaiju: sp };
      o.smash = (car) => { if (S.deb !== 'lying' || SP[S.sp] !== sp) return true; if (!(car.nitroT > 0)) return false; S.deb = 'gone'; K.kjQ.push({ car }); for (const e of sp.obs) e.off = true; return true; };
      api.obstacles.push(o); sp.obs.push(o);
    }
  }
  const launch = Array.from({ length: 7 }, () => ({ x: 0, y: 0, z: 0 })); // reused per smash
  // the parked rubble carries its own light (readable from 120+ m): glowing hot rebar, an amber outline, beacons, lit dust
  const rr = scJp_rng(33), rods = [];
  for (let k = 0; k < 11; k++) { const x = 2.6 + rr() * 8.4, z = (rr() - 0.5) * 11, len = 2.5 + rr() * 3; rods.push([new THREE.CylinderGeometry(0.13, 0.13, len, 5), 0xffffff, scJp_mat4(x, 0.8 + rr() * 1.4, z, rr() * 6, 1, 1, 1, (rr() - 0.5) * 1.6, (rr() - 0.5) * 1.6)]); }
  const rebar = scJp_inst(root, scJp_merge(rods), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 1.25, 0.35), side: THREE.DoubleSide }), SP.map(() => zero.clone()), null, false);
  rebar.frustumCulled = false; K.layer1(rebar);
  const oc = world_canvas(64, 64), og = oc.getContext('2d'); og.clearRect(0, 0, 64, 64); og.strokeStyle = 'rgba(255,190,60,1)'; og.lineWidth = 7; og.shadowColor = '#ff9a20'; og.shadowBlur = 6; og.strokeRect(4, 4, 56, 56);
  const outTex = new THREE.CanvasTexture(oc); outTex.minFilter = THREE.LinearFilter; outTex.generateMipmaps = false;
  const RB = new THREE.Quaternion(), RS = new THREE.Vector3();
  for (const sp of SP) {
    const sd = sp.sd, l0 = sd < 0 ? -(HW - 0.6) : 1.2, l1 = sd < 0 ? -1.2 : HW - 0.6, c = P(sp.t, 0);
    sp.outline = new THREE.Mesh(api.strip(sp.t - 8 / L, sp.t + 8 / L, l0, l1, 0.15, 6, 16), api.polyOff(new THREE.MeshBasicMaterial({ map: outTex, color: new THREE.Color(3.2, 2.1, 0.7), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 6));
    sp.outline.visible = false; root.add(K.layer1(sp.outline));
    sp.beacons = [[-6, 2.6], [6, 11], [-6, 11], [6, 2.6]].map(([fd, lt]) => { const q = P(sp.t + fd / L, sd * lt); const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: eyeTex, color: 0xffa020, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); b.position.set(q.x, q.y + 3.6, q.z); b.scale.set(12, 12, 1); b.visible = false; root.add(K.layer1(b)); return b; });
    { const q = P(sp.t, sd * 6.8); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: eyeTex, color: 0xff7a20, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); gl.position.set(q.x, q.y + 4, q.z); gl.scale.set(26, 14, 1); gl.visible = false; root.add(K.layer1(gl)); sp.beacons.push(gl); }
    sp.rebarM = new THREE.Matrix4().compose(new THREE.Vector3(c.x, c.y, c.z), RB.setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.yaw), RS.set(-sd, 1, 1));
  }
  // a pulsing light column over the lying rubble: on the north bend the road round the corner is hidden by the buildings, the
  // column shows over them (and which half of the road is blocked) well before the rubble itself comes into view
  const colG = new THREE.CylinderGeometry(1.4, 2.6, 80, 12, 1, true); colG.translate(0, 40, 0);
  { const pa = colG.attributes.position, cc = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) { const k = 1 - pa.getY(i) / 80; cc[i * 3] = k; cc[i * 3 + 1] = 0.55 * k; cc[i * 3 + 2] = 0.15 * k; } colG.setAttribute('color', new THREE.BufferAttribute(cc, 3)); }
  const column = new THREE.Mesh(colG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  column.visible = false; root.add(K.layer1(column));
  const setLights = (sp, on) => { sp.outline.visible = on; for (const b of sp.beacons) b.visible = on; rebar.setMatrixAt(sp.i, on ? sp.rebarM : zero); rebar.instanceMatrix.needsUpdate = true; rebar.visible = SP.some((q) => q.outline.visible);
    column.visible = on; if (on) { const q = P(sp.t, sp.sd * 7); column.position.set(q.x, q.y, q.z); } };
  // dust (sprites), sparks (points), a small local impact flash
  const dustTex = scJp_softTex('rgba(255,255,255,0.85)', 'rgba(255,255,255,0)', 8, rnd), dust = [];
  // fog: false - the collapse happens 400+ m away and the night fog swallowed it completely (the giant's own materials
  // already scale their fog down for the same reason). The colour is darkened instead, so it still reads as dust at night.
  for (let i = 0; i < 26; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, color: 0x9a8e84, transparent: true, opacity: 0, depthWrite: false, fog: false })); sp.visible = false; root.add(K.layer1(sp)); dust.push({ s: sp, age: 99, life: 4, x: 0, y: 0, z: 0, vy: 0, s0: 10, s1: 40 }); }
  let dNext = 0;
  const puff = (x, y, z, s0, s1, life, vy) => { const d = dust[dNext]; dNext = (dNext + 1) % dust.length; d.age = 0; d.x = x; d.y = y; d.z = z; d.s0 = s0; d.s1 = s1; d.life = life; d.vy = vy; d.s.visible = true; d.s.material.rotation = rnd() * 6; };
  const NP = 320, spa = new Float32Array(NP * 3), sv = new Float32Array(NP * 3), sl = new Float32Array(NP), sc = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) spa[i * 3 + 1] = -9999;
  const spg = new THREE.BufferGeometry(); spg.setAttribute('position', new THREE.BufferAttribute(spa, 3)); spg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const sparks = K.layer1(new THREE.Points(spg, new THREE.PointsMaterial({ size: 2.6, map: eyeTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })));
  sparks.frustumCulled = false; root.add(sparks);
  let sNext = 0; const tc = new THREE.Color();
  const sparkle = (x, y, z, n, spread, up, cols) => { for (let k = 0; k < n; k++) { const i = sNext; sNext = (sNext + 1) % NP; spa[i * 3] = x; spa[i * 3 + 1] = y; spa[i * 3 + 2] = z; sv[i * 3] = (rnd() - 0.5) * spread; sv[i * 3 + 1] = up * (0.3 + rnd()); sv[i * 3 + 2] = (rnd() - 0.5) * spread; sl[i] = 0.6 + rnd() * 0.9; tc.set(cols[(rnd() * cols.length) | 0]); sc[i * 3] = tc.r; sc[i * 3 + 1] = tc.g; sc[i * 3 + 2] = tc.b; } };
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: eyeTex, color: 0xff9a50, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); flash.visible = false; root.add(K.layer1(flash));
  // round 5 (restored from the first kaiju pass, where the collapse read best): the top of the tower SHEARS OFF and topples
  // on its own while the rest sinks, the wreck burns afterwards, and a ground-level dust ring rolls out of the base.
  const shearG = scJp_mergeUV([[scJp_boxUV(28, 22, 28, 44, 16, 0.37, 0.1), 0xd8dfe8, scJp_mat4(0, 11, 0)],
    [scJp_cuv(new THREE.BoxGeometry(5, 3, 5)), 0x9aa0a8, scJp_mat4(5, 23.5, -4)], [scJp_cuv(new THREE.BoxGeometry(3, 5, 3)), 0x9aa0a8, scJp_mat4(-6, 24.5, 5)]]);
  const shearMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: K.kjFac.map, emissiveMap: K.kjFac.emi, emissive: 0xffffff, emissiveIntensity: 0.05 });
  shearMat.onBeforeCompile = (sh) => { sh.uniforms.uFogK = { value: 0.4 }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFogK;').replace('#include <fog_fragment>', SCJP_FOGK); };
  shearMat.customProgramCacheKey = () => 'scJpKjBld';
  const shear = K.layer1(new THREE.Mesh(shearG, shearMat)); shear.matrixAutoUpdate = false; shear.visible = false; root.add(shear);
  const fireTex = scJp_softTex('rgba(255,210,130,1)', 'rgba(255,70,10,0)');
  const mkFire = (sz) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.scale.set(sz, sz, 1); sp.visible = false; root.add(K.layer1(sp)); return sp; };
  const fires = [0, 1, 2].map(() => mkFire(26));
  const nearFires = [0, 1, 2, 3].map(() => mkFire(13));   // the wreck beside the road burns: at night, unlit rubble is invisible
  // searchlights (faint at night): three beams from the city edge sweeping over its head
  const beamG = new THREE.CylinderGeometry(1, 0.06, 1, 14, 1, true); beamG.translate(0, 0.5, 0); beamG.rotateX(Math.PI / 2);
  { const pa = beamG.attributes.position, bc = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) { const k = 1 - 0.9 * pa.getZ(i); bc[i * 3] = 0.62 * k; bc[i * 3 + 1] = 0.7 * k; bc[i * 3 + 2] = 0.85 * k; } beamG.setAttribute('color', new THREE.BufferAttribute(bc, 3)); }
  const beams = new THREE.InstancedMesh(beamG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }), 3);
  beams.frustumCulled = false; root.add(beams);
  const bmO = new THREE.Vector3(), bmT = new THREE.Vector3(), bmU = new THREE.Vector3(0, 1, 0), bmS = new THREE.Vector3();
  // ---- the roadside tower beside the chosen landing spot: the shock wave brings it down AWAY from the road ----
  const nIM = K.kjNear.im, nM = new THREE.Matrix4(), nQ = new THREE.Quaternion(), nE = new THREE.Euler(0, 0, 0, 'YXZ'), nV = new THREE.Vector3(), nS = new THREE.Vector3();
  const nearM = (out, x, y, z, ry, rz, sy) => { nE.set(0, ry, rz); nQ.setFromEuler(nE); return out.compose(nV.set(x, y, z), nQ, nS.set(1, sy, 1)); };
  const setNear = (sp, u) => { // u: 0 = standing, 1 = flat; local +x is the road's left, so sd * lean always falls outwards
    const b = sp.bld, lean = 1.15 * u * u * (1 + 0.22 * u), drop = b.h * 0.14 * u * u, sh = u > 0 && u < 0.14 ? 1.8 * Math.sin(u * 150) : 0;
    nIM.setMatrixAt(sp.i, nearM(nM, b.x + sh, b.y0 - drop, b.z, b.yaw, b.sd * lean, b.h / 40));
    nIM.instanceMatrix.needsUpdate = true;
    const on = u > 0.3, ca = Math.cos(b.yaw), sa = Math.sin(b.yaw);
    nearFires.forEach((sp2, k) => { sp2.visible = on; if (on) sp2.position.set(b.x + sa * (k - 1.5) * 9 - b.sd * ca * 5, b.y0 + 4 + (k % 2) * 3, b.z + ca * (k - 1.5) * 9 + b.sd * sa * 5); });
  };
  for (const sp of SP) setNear(sp, 0);
  K.bld && K.bld.push(...SP.map((sp) => ({ x: sp.bld.x, z: sp.bld.z, w: sp.bld.w, d: sp.bld.d, h: sp.bld.h, yaw: sp.bld.yaw, top: sp.bld.h, r: 18, front: true })));
  // ---- smash state helpers ----
  const IMPACT = 0.65, SHOCK = 0.5, FLY = 1.5, LAND = IMPACT + SHOCK + FLY;
  const setPiece = (show, u) => { // u: flight progress 0..1 (1 = landed), measured from the roadside tower breaking up
    const sp = SP[S.sp], arc = Math.sin(Math.PI * Math.min(1, u)) * S.apex;
    for (const im of solidIM) im.visible = show; glowA.visible = glowB.visible = show; // no draw calls while there is no rubble
    for (let k = 0; k < solidIM.length; k++) {
      if (!show) { solidIM[k].setMatrixAt(0, zero); continue; }
      const p = sp.pieces[k], a = launch[k], w = Math.min(1, u * (1 + k * 0.03)), spin = (1 - w) * 6;
      solidIM[k].setMatrixAt(0, scJp_trs(M.tmp, a.x + (p.x - a.x) * w, a.y + (p.y - a.y) * w + arc, a.z + (p.z - a.z) * w, p.rx + spin * 0.9, p.ry + spin, p.rz + spin * 0.6));
    }
    for (let j = 0; j < 2; j++) {
      const im = j ? glowB : glowA, p = j ? sp.led : sp.sign;
      if (!show) { im.setMatrixAt(0, zero); continue; }
      const w = Math.min(1, u), a = launch[2], spin = (1 - w) * 5;
      im.setMatrixAt(0, scJp_trs(M.tmp, a.x + (p.x - a.x) * w, a.y + (p.y - a.y) * w + arc * 0.9, a.z + (p.z - a.z) * w, p.rx + spin, p.ry + spin * 0.7, p.rz));
    }
    for (const im of solidIM) im.instanceMatrix.needsUpdate = true; glowA.instanceMatrix.needsUpdate = true; glowB.instanceMatrix.needsUpdate = true;
  };
  const showTower = (b, on) => { b.bm.visible = on; scJp_trs(b.bm.matrix, b.x, b.y0, b.z, 0, b.yaw, 0); b.bm.matrixWorldNeedsUpdate = true; b.bmat.emissiveIntensity = 0.05 + 1.15 * K.night; };
  const showMound = (b, on) => {
    mound.setMatrixAt(b.i, on ? scJp_trs(M.tmp, b.x, b.y0, b.z, 0, b.yaw, 0) : zero); mound.instanceMatrix.needsUpdate = true; if (on) mound.visible = true;
    fires.forEach((sp, k) => { sp.visible = on; if (on) sp.position.set(b.x + (k - 1) * 9, b.y0 + 5 + k * 2.5, b.z + (k === 1 ? 7 : -5)); });
  };
  const setShear = (b, u) => { // u < 0: hidden. The sheared top tips away from the giant and crashes down beside the stump
    if (u < 0) { shear.visible = false; return; }
    const w = Math.min(1, u), lean = 1.3 * w * w, drop = b.h * 0.6 * w * w * w, slide = 18 * w * w;
    shear.visible = true;
    scJp_trs(shear.matrix, b.x + Math.sin(b.yaw) * slide, b.y0 + b.h - 20 - drop, b.z + Math.cos(b.yaw) * slide, lean, b.yaw, 0.1 * w);
    shear.matrixWorldNeedsUpdate = true;
  };
  const crumble = (big) => {
    const sp = SP[S.sp]; setPiece(false); setLights(sp, false); for (const o of sp.obs) o.off = true; sp.decal.visible = false;
    const c = P(sp.t, sp.sd * 6.7); puff(c.x, c.y + 2, c.z, 6, big ? 26 : 16, big ? 2.2 : 1.6, 2);
    sparkle(c.x, c.y + 1.5, c.z, big ? 110 : 30, big ? 26 : 10, big ? 12 : 4, big ? [0xffd080, 0xffffff, 0x9fe8ff, 0xff8a30] : [0xb0a8a0]);
  };
  // pick the next smash: a different tower (so a different attack more often than not) and a different landing spot
  // than last time, and a trigger distance inside the safe band. K.kjForce = { tw, sp, k } pins it (test hook).
  const choose = () => {
    const F = K.kjForce;
    let tw = F && F.tw != null ? F.tw : Math.floor(Math.random() * (TW.length - 1)); if (!(F && F.tw != null) && tw >= S.lastTw && S.lastTw >= 0) tw++;
    let sp = F && F.sp != null ? F.sp : Math.floor(Math.random() * (SP.length - 1)); if (!(F && F.sp != null) && sp >= S.lastSp && S.lastSp >= 0) sp++;
    S.tw = Math.min(TW.length - 1, tw); S.sp = Math.min(SP.length - 1, sp);
    S.k = F && F.k != null ? F.k : 4.25 + Math.random() * 0.55; // varies the trigger distance; far enough that the HUD panels never clip the giant at the moment of impact
    GI.yaw = TW[S.tw].face; S.n++;
  };
  const rearm = () => {
    S.active = false; S.deb = 'none'; S.T = 0; S.impacted = S.needHit = S.nearHit = false;
    for (const b of TW) { showTower(b, true); showMound(b, false); } mound.visible = false; setShear(TW[0], -1);
    for (const sp of SP) setNear(sp, 0);
    for (const f of fires.concat(nearFires)) { f.visible = false; f.material.opacity = 0; }
    for (const sp of SP) { setLights(sp, false); for (const o of sp.obs) o.off = true; sp.decal.visible = false; }
    setPiece(false); choose();
  };
  const resetAll = () => { S.lastTw = S.lastSp = -1; rearm(); K.kjQ.length = 0; K.kjCue.length = 0; K.kjLog.length = 0; };
  K.kjLog = []; K.kjState = { mode: 'stand', S }; K.kjTune = { lean: 0.05, twist: 0.3, arm: 0.4 };
  K.kjTowers = TW; K.kjSpots = SP; K.kjG = GI; K.kjRig = R;
  resetAll();
  K.resets.push(resetAll);
  const along = (ft) => { const d = (SCJP_KJ_REF - ft) - Math.floor(SCJP_KJ_REF - ft); return d * L; }; // metres from the player to the framing point
  const start = (f, d, fv) => { // the giant attacks; the road rubble falls out of the roadside tower it brings down
    const b = TW[S.tw], sp = SP[S.sp], nb = sp.bld, q = P(sp.t, sp.sd * 7), dx = q.x - nb.x, dz = q.z - nb.z, dl = Math.hypot(dx, dz) || 1;
    for (let k = 0; k < 7; k++) { launch[k].x = nb.x + dx / dl * 9; launch[k].z = nb.z + dz / dl * 9; launch[k].y = nb.y0 + nb.h * (0.5 + 0.07 * k); }
    S.apex = 10 + 0.3 * dl; S.active = true; S.T = 0; S.deb = 'fall'; S.impacted = S.nearHit = false;
    const ds = (sp.t - TQ(f.x, f.z).t) * L; S.lie = Math.max(8, Math.min(16, ds / Math.max(fv, 15) + 3));
    S.lastTw = S.tw; S.lastSp = S.sp;
    K.kjLog.push({ n: S.n, tower: S.tw, attack: b.type, spot: S.sp, t: sp.t, side: sp.sd, trigger: Math.round(d), k: +S.k.toFixed(2), v: Math.round(fv) });
    K.kjCue.push('kaijuRoar');
  };
  K.upd.push((dt, time, f) => {
    const night = K.night;
    uni.rim.value = 0.6 + 2.6 * night; uni.spill.value = 0.05; uni.shade.value = 0.5 + 0.5 * night; uni.lift.value = 0.04 * night; uni.crack.value = 0.2 + 1.8 * night; // night: the brightest thing around
    uni.glow.value = (1.8 + 2.6 * night) * (0.85 + 0.15 * Math.sin(time * 3.1)); uni.crack.value *= 0.85 + 0.15 * Math.sin(time * 2.3 + 1);
    const ft = f ? TQ(f.x, f.z).t : 0, fv = f ? Math.max(8, Math.abs(f.speed || 0)) : 20, pose = R.pose, d = f ? along(ft) : 1e9;
    // standing: breathing, tail swaying, head tracking the approaching player, a roar every 7 s
    pose.fill(0); pose[0] = 0.12 + 0.04 * Math.sin(time * 1.3); pose[2] = 0.3 * Math.sin(time * 1.3); pose[9] = -0.3; pose[10] = 0.25; pose[6] = 0.5; pose[8] = 0.5; pose[5] = -0.55 + 0.1 * Math.sin(time * 0.9); pose[7] = -0.55 - 0.1 * Math.sin(time * 0.9);
    pose[11] = 0.35 * Math.sin(time * 0.8); pose[13] = 0.25 + 0.15 * Math.sin(time * 1.9);
    { const rp = time % 7, roar = scJp_ss(0, 0.4, rp) * (1 - scJp_ss(1.4, 2.0, rp)); pose[3] = -0.45 * roar; pose[13] += 0.7 * roar; pose[5] -= 0.3 * roar; pose[7] -= 0.3 * roar; }
    if (f) { let hy = Math.atan2(f.x - GI.x, f.z - GI.z) - GI.yaw; hy = Math.atan2(Math.sin(hy), Math.cos(hy)); pose[4] = Math.max(-0.6, Math.min(0.6, hy)); }
    if (!S.active && f && K.kjState.mode !== 'hold' && d < Math.max(300, Math.min(395, fv * S.k)) && d > 150) start(f, d, fv);
    const b = TW[S.tw], sp = SP[S.sp];
    if (S.active) {
      S.T += dt; const T = S.T;
      sp.decal.visible = T > IMPACT - 0.3 && T < LAND + 0.15;
      if (sp.decal.visible) sp.decal.material.opacity = Math.min(1, (T - IMPACT + 0.3) * 2.5) * (0.6 + 0.4 * Math.sin(time * 22));
      if (b.type === 'punch') { // overhead hammer blow down onto the roof
        const TU = (K.kjTU && K.kjTU[b.i]) || (b.i === 0 ? K.kjTune : SCJP_KJ_TU[b.i]), wind = scJp_ss(0, IMPACT - 0.12, T), hit = scJp_ss(IMPACT - 0.12, IMPACT, T), rec = scJp_ss(1.8, 3.0, T);
        pose[0] = 0.12 - 0.1 * wind + TU.lean * hit * (1 - rec) + 0.1 * wind * rec; pose[1] = (-0.3 * wind + TU.twist * hit) * (1 - rec);
        const arm = (-0.55 - 2.25 * wind + (2.25 + 0.55 + TU.arm) * hit) * (1 - rec) - 0.55 * rec; pose[7] = arm + pose[0]; pose[8] = 0.5 + 0.1 * wind * (1 - rec);
        pose[5] = -0.55 - 0.6 * wind * (1 - hit) * (1 - rec); pose[9] = -0.3 - 0.3 * hit * (1 - rec); pose[10] = 0.25 + 0.25 * hit * (1 - rec);
      } else if (b.type === 'stomp') { // lift the foot high over the roof, slam it down through the tower
        const TU = (K.kjTU && K.kjTU[b.i]) || SCJP_KJ_TU[b.i], up = scJp_ss(0, IMPACT - 0.12, T), down = scJp_ss(IMPACT - 0.12, IMPACT, T), crush = scJp_ss(IMPACT, IMPACT + 1.0, T), rec = scJp_ss(2.0, 3.2, T);
        pose[10] = (0.25 + TU.raise * up + TU.slam * down + TU.crush * crush) * (1 - rec) + 0.25 * rec; pose[9] = -0.3 + 0.25 * up * (1 - rec);
        pose[0] = 0.12 - 0.16 * up * (1 - down) - 0.04 * down * (1 - rec); pose[1] = TU.twist * up * (1 - rec); pose[3] = -0.15 * down * (1 - rec); // stays upright: head high pose[5] = -0.55 + 0.4 * up * (1 - rec); pose[7] = -0.55 + 0.4 * up * (1 - rec); pose[6] = 0.5 + 0.45 * up * (1 - rec); pose[8] = 0.5 + 0.45 * up * (1 - rec);
      } else { // tail swipe: wind the tail away, then whip it round through the tower (the body hardly turns)
        const TU = (K.kjTU && K.kjTU[b.i]) || SCJP_KJ_TU[b.i], wind = scJp_ss(0, IMPACT - 0.2, T), whip = scJp_ss(IMPACT - 0.25, IMPACT + 0.1, T), rec = scJp_ss(1.8, 3.2, T);
        pose[1] = (TU.wind * wind * (1 - whip) + TU.whip * whip) * (1 - rec); pose[11] = (TU.tw0 * wind * (1 - whip) + TU.tw1 * whip) * (1 - rec) + pose[11] * rec;
        pose[12] = TU.tp * whip * (1 - rec); pose[0] = 0.12 - 0.1 * whip * (1 - rec); // the tail does the work; the body rears back, head high pose[9] = -0.3 + 0.2 * whip * (1 - rec); pose[10] = 0.25 - 0.2 * whip * (1 - rec);
      }
      if (T < 1.1) { const roar = scJp_ss(0, 0.3, T) * (1 - scJp_ss(0.8, 1.1, T)); pose[3] = -0.5 * roar; pose[13] = 0.25 + 0.75 * roar; }
      if (T >= IMPACT && !S.impacted) { // the blow lands: dust column, sparks, a LOCAL flash (never the full-frame white-out of pass 1)
        S.impacted = true; K.kjCue.push(b.type === 'stomp' ? 'kaijuStomp' : 'kaijuSmash'); K.kjCue.push('kaijuCrumble');
        puff(b.x, b.y0 + b.h * 0.72, b.z, 34, 150, 5.5, 9); puff(b.x, b.y0 + b.h * 0.45, b.z, 40, 170, 6, 6);
        puff(b.x + 16, b.y0 + b.h * 0.3, b.z - 12, 30, 130, 5.5, 5); puff(b.x - 18, b.y0 + b.h * 0.25, b.z + 10, 30, 130, 5.5, 4);
        for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.4; puff(b.x + Math.sin(a) * 22, b.y0 + 3, b.z + Math.cos(a) * 22, 16, 110, 5, 1.2); } // the dust ring rolling out of the base
        sparkle(b.x, b.y0 + b.h * 0.65, b.z, 230, 58, 22, [0xffd080, 0xffffff, 0xff8a30, 0x9fe8ff]);
        sparkle(b.x, b.y0 + b.h * 0.95, b.z, 70, 34, 14, [0xffffff, 0x9fe8ff]);
        flash.position.set(b.x, b.y0 + b.h * 0.72, b.z); flash.visible = true; flash.material.opacity = 0.9; flash.scale.set(62, 62, 1);
        setShear(b, 0);
        if (K.shake && f && Math.hypot(f.x - b.x, f.z - b.z) < 900) K.shake(0.3, 1.3);   // the city feels the blow
      }
      if (T >= IMPACT && b.bm.visible) { // the tower: crack-shake, the top shears off, the stump leans into the street and sinks
        const c = T - IMPACT, shake = c < 0.75 ? 3.2 * Math.sin(c * 60) * (1 - c / 0.75) : 0;
        const fall = Math.min(1, Math.max(0, (c - 0.25) / 2.5)), sink = fall * fall, lean = 0.62 * fall * fall * (1 + 0.3 * fall);
        scJp_trs(b.bm.matrix, b.x + shake, b.y0 - b.h * 1.05 * sink * sink, b.z, lean, b.yaw, shake * 0.02); b.bm.matrixWorldNeedsUpdate = true;
        b.bmat.emissiveIntensity = (0.05 + 1.15 * night) * Math.max(0, 1 - c / 1.4) * (rnd() < 0.3 ? 0.3 : 1);
        setShear(b, Math.min(1, c / 1.9));
        if (c > 0.25 && c < 3.0 && rnd() < dt * 14) puff(b.x + (rnd() - 0.5) * 40, b.y0 + 4 + rnd() * b.h * 0.7, b.z + (rnd() - 0.5) * 40, 26, 110, 5, 4);
        if (c > 1.5 && c < 2.4 && rnd() < dt * 5) sparkle(b.x + (rnd() - 0.5) * 24, b.y0 + 4 + rnd() * 20, b.z + (rnd() - 0.5) * 24, 26, 30, 10, [0xffd080, 0xff8a30, 0xffffff]);
        if (c >= 3.0) { b.bm.visible = false; showMound(b, true); setShear(b, -1); puff(b.x, b.y0 + 6, b.z, 30, 150, 5, 2); }
      }
      if (T >= IMPACT + 0.15) { // the roadside tower: a crack, then it topples into the block behind, dust rolling over the road
        const u = Math.min(1, (T - IMPACT - 0.15) / 2.2);
        setNear(sp, u);
        if (!S.nearHit) { // the moment it gives way: dust bursting out across the road, glass and sparks
          S.nearHit = true; const nb = sp.bld;
          for (let k = 0; k < 5; k++) { const c = P(sp.t + (k - 2) * 11 / L, sp.sd * (2 + k * 4)); puff(c.x, c.y + 3 + k * 4, c.z, 14, 70 + k * 12, 4.2, 5); }
          puff(nb.x, nb.y0 + nb.h * 0.6, nb.z, 20, 95, 4.6, 6);
          sparkle(nb.x, nb.y0 + nb.h * 0.7, nb.z, 90, 30, 14, [0xffd080, 0xffffff, 0x9fe8ff]);
          K.kjCue.push('kaijuCrumble');
        }
        if (u < 1 && rnd() < dt * 16) { const nb = sp.bld, c = P(sp.t + (rnd() - 0.5) * 30 / L, sp.sd * (3 + rnd() * 16)); puff(c.x, c.y + 2 + rnd() * nb.h * 0.5, c.z, 10, 46 + rnd() * 26, 3.6, 3); }
        if (u > 0.05 && u < 0.5 && rnd() < dt * 7) { const nb = sp.bld; sparkle(nb.x, nb.y0 + nb.h * (0.3 + rnd() * 0.6), nb.z, 14, 16, 7, [0xffd080, 0xffffff, 0xff8a30]); }
      }
      if (S.impacted && b.bm.visible === false) { const fl = 0.45 + 0.35 * Math.sin(time * 9.3) * Math.sin(time * 5.1); for (const sp2 of fires) sp2.material.opacity = fl * (0.35 + 0.65 * night); }
      if (nearFires[0].visible) { for (let k = 0; k < 4; k++) nearFires[k].material.opacity = (0.5 + 0.4 * Math.sin(time * (8 + k) + k * 2) * Math.sin(time * 5.3 + k)) * (0.4 + 0.6 * night);
        if (rnd() < dt * 7) { const nb = sp.bld; sparkle(nb.x + (rnd() - 0.5) * 20, nb.y0 + 2 + rnd() * 8, nb.z + (rnd() - 0.5) * 20, 6, 7, 5, [0xff8a30, 0xffd080]); } }
      if (S.deb === 'fall' && T >= IMPACT + SHOCK) setPiece(true, (T - IMPACT - SHOCK) / FLY);
      if (S.deb === 'fall' && T >= LAND) { S.deb = 'lying'; setLights(sp, true); for (const o of sp.obs) o.off = false; const c = P(sp.t, sp.sd * 7.2); puff(c.x, c.y + 2, c.z, 8, 22, 2.4, 2.5); sparkle(c.x, c.y + 1, c.z, 70, 18, 7, [0xffd080, 0xffffff, 0xff8a30]); K.kjCue.push('kaijuDebris'); S.needHit = true; }
      if (S.deb === 'lying') { const fl = Math.sin(time * 9); for (let k = 0; k < 4; k++) sp.beacons[k].material.opacity = (fl > 0) === (k % 2 === 0) ? 1 : 0.2; sp.beacons[4].material.opacity = 0.3 + 0.12 * Math.sin(time * 4); sp.outline.material.opacity = 0.7 + 0.3 * Math.sin(time * 6); column.material.opacity = 0.55 + 0.35 * Math.sin(time * 5); if (rnd() < dt * 9) { const c = P(sp.t + (rnd() - 0.5) * 9 / L, sp.sd * (5 + rnd() * 5)); sparkle(c.x, c.y + 1.2, c.z, 6, 3, 3, [0xff8a30, 0xffd080]); } if (rnd() < dt * 1.2) { const c = P(sp.t, sp.sd * 7.2); puff(c.x, c.y + 1, c.z, 5, 14, 3, 2); } }
      if (S.deb === 'lying' && T > LAND + S.lie) { S.deb = 'gone'; crumble(false); }
      if (f && T > LAND + 1 && S.deb !== 'lying' && S.deb !== 'fall' && K.kjState.mode !== 'hold' && d > L * 0.5 && d < L - 160 && Math.hypot(f.x - GI.x, f.z - GI.z) > 330) rearm(); // rebuilt (and re-aimed) out of sight
    } else for (const t of TW) t.bmat.emissiveIntensity = 0.05 + 1.15 * night;
    K.kjNear.mat.emissiveIntensity = 0.05 + 1.15 * night;
    if (S.active && S.T < 2.4) uni.glow.value = Math.max(uni.glow.value, (1.8 + 2.6 * night) + 2.0 * Math.max(0, 1 - Math.abs(S.T - 0.3) * 2));
    draw();
    if (flash.visible) { flash.material.opacity -= dt * 2.0; flash.scale.multiplyScalar(1 + dt * 1.4); if (flash.material.opacity <= 0) flash.visible = false; }
    beams.material.opacity = 0.07 * scJp_ss(0.05, 0.6, night); beams.visible = beams.material.opacity > 0.01;
    if (beams.visible) { const hm = R.head.elements; KJ.beams.forEach((o, k) => {
      bmO.set(o[0], o[1], o[2]); bmT.set(hm[12] + 14 * Math.sin(time * 0.45 + k * 2.1), hm[13] - 8 + 10 * Math.sin(time * 0.31 + k), hm[14] + 14 * Math.cos(time * 0.38 + k * 1.7));
      const len = bmO.distanceTo(bmT) + 80; M.tmp.lookAt(bmT, bmO, bmU); M.tmp.scale(bmS.set(14, 14, len)); M.tmp.setPosition(bmO); beams.setMatrixAt(k, M.tmp); });
      beams.instanceMatrix.needsUpdate = true; }
    for (const ds of dust) {
      if (ds.age > ds.life) { ds.s.visible = false; continue; }
      ds.age += dt; const k = ds.age / ds.life; ds.y += ds.vy * dt * (1 - k);
      const s2 = ds.s0 + (ds.s1 - ds.s0) * Math.sqrt(k); ds.s.position.set(ds.x, ds.y + s2 * 0.25, ds.z); ds.s.scale.set(s2, s2 * 0.8, 1);
      // at night the old mid-grey dust was invisible against the dark city: light it warm, as the fires and the neon would
      ds.s.material.opacity = Math.min(1, ds.age * 3) * (1 - k) * 0.95; ds.s.material.color.setRGB(0.8 - 0.18 * (1 - night), 0.71 - 0.13 * (1 - night), 0.63 - 0.07 * (1 - night));
    }
    let any = false;
    for (let i = 0; i < NP; i++) { if (sl[i] <= 0) continue; any = true; sl[i] -= dt; if (sl[i] <= 0) { spa[i * 3 + 1] = -9999; continue; } sv[i * 3 + 1] -= 16 * dt; spa[i * 3] += sv[i * 3] * dt; spa[i * 3 + 1] += sv[i * 3 + 1] * dt; spa[i * 3 + 2] += sv[i * 3 + 2] * dt; }
    if (any) spg.attributes.position.needsUpdate = true; sparks.visible = any;
  });
  // race steps: landing hits, nitro crashes, sound cues
  K.steps.push((dt, cars, fx) => {
    const P0 = fx.player; K.kjCars = cars;
    if (S.needHit) {
      S.needHit = false; const sp = SP[S.sp], nx = -sp.sd * P(sp.t, 0).rx, nz = -sp.sd * P(sp.t, 0).rz;
      for (const car of cars) {
        if (!car || car.finished) continue;
        const q = TQ(car.x, car.z); let fd = (q.t - sp.t) * L; if (fd < -L / 2) fd += L; if (fd > L / 2) fd -= L;
        if (Math.abs(fd) > 7.5 || (sp.sd > 0 ? q.lateral < 0.5 : q.lateral > -0.5) || Math.abs(car.y - CY) > 6) continue;
        fx.hit(car, { stun: 1.1, push: 8, nx, nz, label: 'HIT BY FALLING RUBBLE!', color: '#ff8a4a' });
      }
    }
    while (K.kjQ.length) {
      const q = K.kjQ.shift(), car = q.car;
      crumble(true);
      if (car.isPlayer || (P0 && Math.hypot(P0.x - car.x, P0.z - car.z) < 80)) fx.cue('rubbleSmash');
      if (car.isPlayer) { fx.score(car, 50, 'SMASHED THROUGH THE RUBBLE', '#ffb35a'); K.stats.rubbleSmashes = (K.stats.rubbleSmashes || 0) + 1; }
    }
    if (K.kjCue.length) { if (P0 && K.night > 0.02) for (const c of K.kjCue) fx.cue(c); K.kjCue.length = 0; }
  });
  K.stats.kaiju = { towers: TW.map((b) => b.type), spots: SP.length, giant: [Math.round(GI.x), Math.round(GI.z)] };
}
