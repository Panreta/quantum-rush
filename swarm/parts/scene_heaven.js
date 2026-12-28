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
    { type: 'nitro', t0: 0.765, t1: 0.780, l0: -6, l1: 6 },
    { type: 'nitro', t0: 0.955, t1: 0.968, l0: -6, l1: 6 },
    { type: 'ice',   t0: 0.300, t1: 0.330, l0: -12.5, l1: 4 },
    { type: 'ice',   t0: 0.655, t1: 0.685, l0: -4, l1: 12.5 },
    { type: 'ice',   t0: 0.905, t1: 0.930, l0: -12.5, l1: 5 },
    { type: 'water', t0: 0.170, t1: 0.195, l0: -12.5, l1: 12.5 },
    { type: 'water', t0: 0.505, t1: 0.530, l0: -12.5, l1: 3 },
    { type: 'water', t0: 0.795, t1: 0.820, l0: -3, l1: 12.5 }
  ],
  obst: [[0.075, 7, 0], [0.110, -8, 1], [0.155, 6, 2], [0.225, -7, 0], [0.275, 8, 1], [0.345, -6, 2], [0.395, 8, 0],
    [0.425, -8, 1], [0.475, 6, 2], [0.545, -7, 0], [0.625, 8, 1], [0.700, -6, 2], [0.787, 8.5, 0], [0.815, -8, 1], [0.920, 8, 2]],
  cans: [[0.600, 0], [0.740, 0], [0.090, 0], [0.210, -3], [0.320, 5], [0.410, 0], [0.490, -3],
    [0.660, -5], [0.790, -6], [0.900, 0], [0.985, -3]],
  peaks: null, hs: 0.14, baseK: 0.4
};

// round 3: one holy-water sea on the straightest stretch (the low southern straight), crossed by a single narrow holy bridge.
// The whole road width becomes luminous water; only the 6 m marble deck crosses it. Off the deck = fall in = respawn.
const SCHVN_BRIDGE = [0.840, 0.890];
// v6.12 (user: "every time I come out from the lava or water from heaven ... directly be able to run"):
// no frozen seconds after a fall into the holy water; the car is lifted back out already rolling at 18 m/s.
const SCHVN_BACK = { freeze: 0, roll: 18 };
const SCHVN_FUN_IN = 12, SCHVN_FUN_OUT = 7; // metres over which the water closes in from the road edges to the deck (fair entry)
const SCHVN_BR_HW = 3.0;                   // deck half-width; a car whose centre passes |lat| > solid half-width + 0.45 falls in
// half-width of solid ground at track position t (funnels at both ends, the deck in between; the full road outside)
function scHvn_brW(t, L, hw) {
  const b = SCHVN_BRIDGE, a = (t - b[0]) * L / SCHVN_FUN_IN, e = (b[1] - t) * L / SCHVN_FUN_OUT, k = Math.max(0, 1 - Math.min(a, e));
  return SCHVN_BR_HW + (hw - SCHVN_BR_HW) * Math.min(1, k);
}
function scHvn_inBridge(t, pad) { const u = t - Math.floor(t); return u >= SCHVN_BRIDGE[0] - (pad || 0) && u <= SCHVN_BRIDGE[1]; }
// outer lateral extent of the holy-water sea at track position t (rounded ends)
function scHvn_seaFar(t, hw) { const u = Math.max(0, Math.min(1, (t - SCHVN_BRIDGE[0]) / (SCHVN_BRIDGE[1] - SCHVN_BRIDGE[0]))); return hw + 3 + 27 * Math.pow(Math.sin(Math.PI * u), 0.6); }

// round 3: heavenly crashables [t, lateral, type]: 0 crystal urns, 1 golden harp, 2 holy cloud, 3 offering chest, 4 stained glass.
// Clear of crests (take-off/landing), nitro pads, the holy bridge and its run-up, canisters and the grid; one side at a time.
const SCHVN_CRASH = [[0.066, -7.5, 0], [0.130, -8, 2], [0.205, 7.5, 1], [0.237, 7.5, 3], [0.290, -7.5, 4], [0.335, 7.5, 0], [0.362, -8, 2],
  [0.385, -7.5, 1], [0.500, 7.5, 4], [0.522, 7.5, 3], [0.640, -8, 2], [0.680, -8, 0], [0.940, -7.5, 4]]; // a clear ±4.5 m centre lane
const SCHVN_CR_NAME = ['THE CRYSTAL URNS', 'A GOLDEN HARP', 'A HOLY CLOUD', 'AN OFFERING CHEST', 'THE STAINED GLASS'];
const SCHVN_CR_R = [1.3, 1.4, 1.7, 1.5, 1.6];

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
const SCHVN_UP = new THREE.Vector3(0, 1, 0);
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

function scHvn_holyTex() { // luminous azure water with bright white caustic ripples
  const c = world_canvas(256, 256), g = c.getContext('2d'), R = scHvn_rng(41);
  const gr = g.createLinearGradient(0, 0, 256, 256); gr.addColorStop(0, '#58b4f6'); gr.addColorStop(0.5, '#7cc8fb'); gr.addColorStop(1, '#5ab0f2');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    let x = R() * 256, y = R() * 256, a = R() * 6.28; g.strokeStyle = 'rgba(235,250,255,' + (0.25 + R() * 0.45) + ')'; g.lineWidth = 1 + R() * 2.5;
    g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { a += (R() - 0.5) * 2; x += Math.cos(a) * 12; y += Math.sin(a) * 12; g.lineTo(x, y); } g.stroke();
  }
  return world_tex(c);
}
function scHvn_causticTex() { // golden light network on black (for an additive layer)
  const c = world_canvas(256, 256), g = c.getContext('2d'), R = scHvn_rng(43);
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
  for (let i = 0; i < 55; i++) {
    let x = R() * 256, y = R() * 256, a = R() * 6.28; g.strokeStyle = i % 3 ? 'rgba(255,214,110,0.9)' : 'rgba(255,255,230,0.9)'; g.lineWidth = 1 + R() * 2;
    g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { a += (R() - 0.5) * 2.2; x += Math.cos(a) * 10; y += Math.sin(a) * 10; g.lineTo(x, y); } g.stroke();
  }
  return world_tex(c);
}
function scHvn_deckTex() { // white marble deck with a gold border; runes in a separate glow mask
  const c = world_canvas(128, 512), g = c.getContext('2d'), e = world_canvas(128, 512), h = e.getContext('2d'), R = scHvn_rng(47);
  g.fillStyle = '#f4f0e8'; g.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 900; i++) { const v = 220 + R() * 30 | 0; g.fillStyle = 'rgba(' + v + ',' + (v - 2) + ',' + (v + 3) + ',0.4)'; g.fillRect(R() * 128, R() * 512, 2, 2); }
  g.strokeStyle = 'rgba(190,175,200,0.18)'; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(R() * 128, R() * 512); g.lineTo(R() * 128, R() * 512); g.stroke(); }
  g.fillStyle = 'rgba(170,160,150,0.4)'; for (let k = 0; k < 4; k++) g.fillRect(0, k * 128, 128, 2);
  h.fillStyle = '#000'; h.fillRect(0, 0, 128, 512);
  for (const ctx of [g, h]) { ctx.strokeStyle = ctx === g ? '#d7a93c' : '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; }
  for (let k = 0; k < 8; k++) { // an original rune per slab half: circle + rays + a small star
    const cy = 32 + k * 64, n = 3 + (k % 4);
    for (const ctx of [g, h]) {
      ctx.beginPath(); ctx.arc(64, cy, 14, 0, 6.283); ctx.stroke();
      for (let j = 0; j < n; j++) { const a = j / n * 6.283 + k; ctx.beginPath(); ctx.moveTo(64 + Math.cos(a) * 18, cy + Math.sin(a) * 18); ctx.lineTo(64 + Math.cos(a) * 26, cy + Math.sin(a) * 26); ctx.stroke(); }
      ctx.beginPath(); for (let j = 0; j < 5; j++) { const a = j * 2.513 - 1.571; ctx.lineTo(64 + Math.cos(a) * 6, cy + Math.sin(a) * 6); } ctx.closePath(); ctx.stroke();
    }
  }
  g.fillStyle = '#e2b13e'; g.fillRect(0, 0, 10, 512); g.fillRect(118, 0, 10, 512);
  return { map: world_tex(c), emi: world_tex(e) };
}
// tiered marble-and-gold fountain at (x, y, z), scale s (s = 1: 3.2 m basin). Pushes into F = { P: stone parts,
// J: jet parts (uv), W: water discs (uv), D: droplets [ox, oy, oz, vx, vy, vz, flightTime, size] }
function scHvn_fountain(F, x, y, z, s, R) {
  const M = SCHVN_MARBLE, G = SCHVN_GOLD, P = F.P;
  P.push({ g: new THREE.CylinderGeometry(3.2 * s, 3.45 * s, 0.9 * s, 24), m: scHvn_m4(x, y + 0.45 * s, z), c: M });
  P.push({ g: new THREE.TorusGeometry(3.2 * s, 0.17 * s, 6, 32), m: scHvn_m4(x, y + 0.9 * s, z, Math.PI / 2, 0, 0), c: G });
  P.push({ g: new THREE.CylinderGeometry(0.45 * s, 0.62 * s, 2.0 * s, 12), m: scHvn_m4(x, y + 1.9 * s, z), c: M });
  P.push({ g: new THREE.CylinderGeometry(1.8 * s, 0.85 * s, 0.5 * s, 20), m: scHvn_m4(x, y + 2.9 * s, z), c: M });
  P.push({ g: new THREE.TorusGeometry(1.8 * s, 0.11 * s, 6, 28), m: scHvn_m4(x, y + 3.15 * s, z, Math.PI / 2, 0, 0), c: G });
  P.push({ g: new THREE.CylinderGeometry(0.25 * s, 0.36 * s, 1.2 * s, 10), m: scHvn_m4(x, y + 3.75 * s, z), c: M });
  P.push({ g: new THREE.CylinderGeometry(0.95 * s, 0.5 * s, 0.36 * s, 16), m: scHvn_m4(x, y + 4.45 * s, z), c: M });
  P.push({ g: new THREE.TorusGeometry(0.95 * s, 0.08 * s, 6, 20), m: scHvn_m4(x, y + 4.63 * s, z, Math.PI / 2, 0, 0), c: G });
  P.push({ g: new THREE.SphereGeometry(0.28 * s, 10, 8), m: scHvn_m4(x, y + 4.88 * s, z), c: G });
  const g = 9.8, fl = (oy, vy, ly) => (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * (oy - ly)))) / g;
  const wB = y + 0.8 * s, wM = y + 3.1 * s, wU = y + 4.58 * s;
  for (const [r, wy] of [[3.0, wB], [1.7, wM], [0.88, wU]]) F.W.push({ g: new THREE.CircleGeometry(r * s, 24), m: scHvn_m4(x, wy, z, -Math.PI / 2, 0, 0), c: 0xffffff });
  F.J.push({ g: new THREE.CylinderGeometry(0.06 * s, 0.16 * s, 2.2 * s, 8, 1, true), m: scHvn_m4(x, y + 4.9 * s + 1.1 * s, z), c: 0x9ab8d4 });
  // water veils spilling over the upper and middle rims (open cylinders with falling streaks)
  F.J.push({ g: new THREE.CylinderGeometry(0.97 * s, 1.12 * s, wU - wM, 20, 1, true), m: scHvn_m4(x, (wU + wM) / 2, z), c: 0x4a6a88 });
  F.J.push({ g: new THREE.CylinderGeometry(1.83 * s, 2.15 * s, wM - wB, 24, 1, true), m: scHvn_m4(x, (wM + wB) / 2, z), c: 0x4a6a88 });
  const ss = Math.sqrt(s), D = F.D;
  for (let i = 0; i < 60; i++) { // the crown jet
    const a = R() * 6.283, vh = (0.15 + R() * 0.35) * ss, vy = (5.2 + R() * 1.2) * ss, oy = y + 5.0 * s;
    D.push([x, oy, z, Math.cos(a) * vh, vy, Math.sin(a) * vh, fl(oy, vy, wU), 0.3 * ss]);
  }
  for (const [r, n, oy, ly, vo] of [[0.95, 34, wU + 0.03 * s, wM, 0.35], [1.8, 60, wM + 0.06 * s, wB, 0.55]]) for (let i = 0; i < n; i++) { // rim curtains
    const a = R() * 6.283, vh = vo * ss * (0.7 + R() * 0.6), vy = 0.15 * ss;
    D.push([x + Math.cos(a) * r * s, oy, z + Math.sin(a) * r * s, Math.cos(a) * vh, vy, Math.sin(a) * vh, fl(oy, vy, ly), 0.24 * ss]);
  }
  for (let k = 0; k < 4; k++) { // four golden spouts on the base rim arcing toward the stem
    const a = k * 1.571 + 0.785, sx = x + Math.cos(a) * 3.0 * s, sz = z + Math.sin(a) * 3.0 * s, oy = y + 1.15 * s;
    P.push({ g: new THREE.ConeGeometry(0.16 * s, 0.55 * s, 8), m: scHvn_m4(sx, oy, sz, Math.PI / 2 - 0.5, -a - Math.PI / 2, 0), c: G });
    for (let i = 0; i < 16; i++) {
      const vy = (3.0 + R() * 0.5) * ss, T = fl(oy, vy, wB), dist = (1.7 + R() * 0.4) * s, vh = dist / T, j = (R() - 0.5) * 0.12;
      D.push([sx, oy, sz, -Math.cos(a + j) * vh, vy, -Math.sin(a + j) * vh, T, 0.28 * ss]);
    }
  }
}
function scHvn_dropMat() { // fountain droplets: parabolic arcs computed in the vertex shader (no textures, nothing to leak)
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: 'attribute vec3 vel; attribute vec3 tp; uniform float uTime; varying float vA;' +
      'void main(){ float tau = mod(uTime + tp.x, tp.y); vec3 p = position + vel * tau + vec3(0.0, -4.9 * tau * tau, 0.0);' +
      ' vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(tp.z * 420.0 / -mv.z, 1.0, 28.0);' +
      ' vA = 0.6 + 0.4 * sin(uTime * 11.0 + tp.x * 37.0); }',
    fragmentShader: 'varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = dot(c, c); if (d > 0.25) discard;' +
      ' float a = smoothstep(0.25, 0.0, d); gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * a * vA * 1.3, 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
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
function scHvn_crashGeo(type) { // local frame: faces +z, base at y = 0
  const P = [], G = SCHVN_GOLD;
  if (type === 0) { // crystal urn stack on a gold plinth
    const prof = [[0, 0], [0.22, 0], [0.26, 0.08], [0.42, 0.35], [0.48, 0.6], [0.36, 0.9], [0.17, 1.05], [0.2, 1.18], [0, 1.18]].map(v => new THREE.Vector2(v[0], v[1]));
    const urn = new THREE.LatheGeometry(prof, 10);
    P.push({ g: new THREE.CylinderGeometry(1.15, 1.25, 0.3, 14), m: scHvn_m4(0, 0.15, 0), c: G });
    for (const [x, y, z, c] of [[-0.55, 0.3, 0.1, 0x9fdcff], [0.55, 0.3, -0.1, 0xc4ecff], [0, 1.45, 0, 0xb2e4ff]]) {
      P.push({ g: urn, m: scHvn_m4(x, y, z, 0, 0, 0, 1.15), c });
      P.push({ g: new THREE.TorusGeometry(0.24, 0.05, 5, 12), m: scHvn_m4(x, y + 1.33, z, Math.PI / 2, 0, 0), c: G });
    }
  } else if (type === 1) { // golden harp on a marble foot
    P.push({ g: new THREE.BoxGeometry(1.9, 0.35, 1.0), m: scHvn_m4(0, 0.17, 0), c: SCHVN_MARBLE });
    P.push({ g: new THREE.CylinderGeometry(0.11, 0.14, 2.9, 8), m: scHvn_m4(-0.75, 1.8, 0), c: G });
    P.push({ g: new THREE.BoxGeometry(0.32, 2.9, 0.3), m: scHvn_m4(0.15, 1.75, 0, 0, 0, -0.33), c: 0xd9a33a });
    P.push({ g: new THREE.TorusGeometry(0.62, 0.11, 6, 16, Math.PI), m: scHvn_m4(-0.13, 3.15, 0, 0, 0, 0.1), c: G });
    for (let k = 0; k < 7; k++) { const x = -0.6 + k * 0.17, h = 2.55 - k * 0.24; P.push({ g: new THREE.BoxGeometry(0.03, h, 0.03), m: scHvn_m4(x, 0.4 + h / 2 + k * 0.05, 0), c: 0xfff4c8 }); }
    P.push({ g: new THREE.SphereGeometry(0.2, 8, 6), m: scHvn_m4(-0.75, 3.35, 0), c: 0xffe38a });
  } else if (type === 2) { // holy cloud with a golden halo
    for (const [x, y, z, r] of [[0, 1.2, 0, 1.25], [0.95, 0.85, 0.15, 0.85], [-0.95, 0.85, -0.1, 0.9], [0.15, 1.75, -0.3, 0.8], [0.1, 0.7, 0.7, 0.7]])
      P.push({ g: new THREE.IcosahedronGeometry(r, 1), m: scHvn_m4(x, y, z), c: 0xfffaff });
    P.push({ g: new THREE.TorusGeometry(0.75, 0.1, 6, 20), m: scHvn_m4(0, 3.0, 0, Math.PI / 2 - 0.25, 0, 0), c: 0xffd24a });
  } else if (type === 3) { // gold offering chest with jewels and coins
    P.push({ g: new THREE.BoxGeometry(1.8, 1.0, 1.15), m: scHvn_m4(0, 0.5, 0), c: 0xb9822a });
    P.push({ g: new THREE.CylinderGeometry(0.58, 0.58, 1.8, 12, 1, false, 0, Math.PI), m: scHvn_m4(0, 1.0, 0, 0, 0, Math.PI / 2), c: 0xc89332 });
    for (const x of [-0.6, 0.6]) P.push({ g: new THREE.BoxGeometry(0.16, 1.62, 1.2), m: scHvn_m4(x, 0.8, 0), c: 0xf4cc54 });
    P.push({ g: new THREE.BoxGeometry(0.36, 0.42, 0.08), m: scHvn_m4(0, 0.95, 0.6), c: 0xffe070 });
    for (const [x, c] of [[-0.3, 0xe0304a], [0.3, 0x3a6aff]]) P.push({ g: new THREE.OctahedronGeometry(0.13), m: scHvn_m4(x, 0.62, 0.6), c });
    for (let k = 0; k < 9; k++) P.push({ g: new THREE.CylinderGeometry(0.13, 0.13, 0.04, 8), m: scHvn_m4(-0.55 + (k % 5) * 0.27, 1.62 + Math.floor(k / 5) * 0.05, -0.15 + (k % 3) * 0.12, 0.3 * (k % 2), 0, 0.2), c: 0xffd85a });
  } else { // stained-glass panel in a golden frame
    for (const x of [-1.25, 1.25]) P.push({ g: new THREE.BoxGeometry(0.18, 3.0, 0.22), m: scHvn_m4(x, 1.5, 0), c: G });
    P.push({ g: new THREE.TorusGeometry(1.25, 0.1, 6, 20, Math.PI), m: scHvn_m4(0, 3.0, 0), c: G });
    P.push({ g: new THREE.BoxGeometry(2.7, 0.22, 0.4), m: scHvn_m4(0, 0.11, 0), c: G });
    const cols = [0xe0304a, 0x3a6aff, 0x30c060, 0xffb020, 0x9a40e0, 0x40d0ff];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) P.push({ g: new THREE.BoxGeometry(0.72, 0.62, 0.05), m: scHvn_m4(-0.78 + i * 0.78, 0.6 + j * 0.66, 0), c: cols[(i * 4 + j * 3) % cols.length] });
    for (let k = 0; k < 5; k++) { const a = Math.PI * (k + 0.5) / 5; P.push({ g: new THREE.BoxGeometry(0.4, 0.4, 0.05), m: scHvn_m4(Math.cos(a) * 0.72, 3.0 + Math.sin(a) * 0.72, 0, 0, 0, a), c: cols[k] }); }
  }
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
      if (scHvn_inBridge(t, 0.002)) continue; // the holy-water sea replaces the shoulders here
      const lat = sd * (hw + 1.9 + sx * 0.9);
      near.push([s.x - s.dz * lat, s.y - 0.95 + R() * 0.3, s.z + s.dx * lat, Math.atan2(s.dx, s.dz), sx, 1.0 + R() * 0.9, 2.8 + R() * 2]);
      if (i % 2 === 0) {
        const sx2 = 4 + R() * 3, lat2 = sd * (hw + 6 + sx2 * 0.6 + R() * 3);
        near.push([s.x - s.dz * lat2, s.y - 2.6 - R() * 1.5, s.z + s.dx * lat2, R() * 6.28, sx2, 2 + R() * 1.5, sx2 * 0.9]);
      }
    }
    // a cloud rim around the holy-water sea
    for (let t = SCHVN_BRIDGE[0]; t <= SCHVN_BRIDGE[1]; t += 4.5 / L) for (const sd of [-1, 1]) {
      const s = ts(t), f = scHvn_seaFar(t, hw), sx = 4 + R() * 3, lat = sd * (f + sx * 0.55);
      near.push([s.x - s.dz * lat, s.y - 1.6 - R() * 0.6, s.z + s.dx * lat, R() * 6.28, sx, 2.2 + R(), sx * 0.9]);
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
      if (scHvn_inBridge(t1, 0.003) || scHvn_inBridge(t0 - 0.002)) continue; // no balustrade on the holy bridge (like Hell)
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
    const secs = [[0.050, 0.095], [0.388, 0.468], [0.898, 0.945]], list = []; // (start section begins after the grand fountain)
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
  const islands = [], fountainSites = [];
  {
    const defs = [ // x, z, top y, radius, kind (0 greek, 1 tholos, 2 colonnade, 3 grove), fountain (1 = in the centre, 2 = beside the temple)
      [12, -152, 84, 26, 1, 2], [0, 128, 42, 24, 0], [-8, -36, 52, 12, 2], [178, -178, 60, 15, 2], [-232, 10, 36, 17, 0],
      [-215, -205, 72, 15, 1], [255, 75, 30, 16, 3, 1], [-95, 300, 24, 18, 2], [150, -330, 88, 20, 0], [-35, 70, 26, 10, 3, 1],
      // far silhouettes
      [-520, -380, 120, 50, 1], [480, -460, 140, 55, 0], [620, 150, 95, 45, 2], [-640, 160, 105, 48, 0], [120, 640, 80, 50, 1], [-300, 620, 110, 40, 3]
    ];
    const mat = lambertVC({ emissive: 0x2a2420 });
    for (const d of defs) {
      const [x, z, y, r, kind, fo] = d, P = [];
      if (api.trackQuery(x, z).dist < r + 25) continue;
      scHvn_island(P, 0, 0, 0, r, R);
      if (kind === 0) scHvn_greek(P, 0, 0, 0, R() * 3, r * 0.62, r * 0.95, Math.max(5, r * 0.32));
      else if (kind === 1) scHvn_tholos(P, 0, 0, 0, r * 0.4, Math.max(5, r * 0.3));
      else if (kind === 2) { scHvn_colonnade(P, 0, 0, -r * 0.2, R() * 3, r * 1.3, Math.max(5, r * 0.4)); scHvn_tree(P, r * 0.5, 0, r * 0.4, 1.2); }
      for (let k = 0; k < (kind === 3 ? 9 : 3); k++) { const a = R() * 6.28, rr = r * (kind === 3 ? (fo ? 0.5 + R() * 0.35 : 0.2 + R() * 0.65) : 0.78 + R() * 0.12); scHvn_tree(P, Math.cos(a) * rr, 0, Math.sin(a) * rr, 0.8 + R() * 0.6); }
      if (fo) fountainSites.push(fo === 1 ? [x, y, z, Math.min(1.1, r / 9)] : [x + 13, y, z + 12, 0.9]);
      const m = new THREE.Mesh(scHvn_merge(P), mat); m.position.set(x, y, z);
      add(m, r < 40); islands.push({ m, y, ph: R() * 6.28, amp: fo ? 0 : 0.8 + R() * 1.2 }); // islands with fountains hold still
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

  // ===== round 3: the holy-water sea and its single narrow holy bridge =====
  const B0 = SCHVN_BRIDGE[0], B1 = SCHVN_BRIDGE[1], BMID = (B0 + B1) / 2;
  const glowP = []; // [x, y, z] soft glow points (braziers, arch crowns)
  {
    // the sea: the whole road width plus a rounded pool around it, two layers (luminous water + additive golden caustics)
    const pos = [], uv = [], col = [], n = Math.ceil((B1 - B0) * L / 2.5), K = 10;
    const sm = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
    const rows = [];
    for (let i = 0; i <= n; i++) {
      const t = B0 + (B1 - B0) * i / n, s0 = ts(t), w = scHvn_brW(t, L, hw), far = Math.max(w + 1, scHvn_seaFar(t, hw)), endD = Math.min(t - B0, B1 - t) * L;
      const row = [];
      for (const sd of [-1, 1]) {
        const side = [];
        for (let k = 0; k <= K; k++) {
          const lat = w + (far - w) * Math.pow(k / K, 1.5), x = s0.x - s0.dz * sd * lat, z = s0.z + s0.dx * sd * lat;
          const c = sm(w, w + 2.2, lat) * (1 - 0.8 * sm(far - 9, far, lat)) * (0.4 + 0.6 * Math.min(1, endD / 6));
          side.push([x, s0.y + 0.14, z, x / 22, z / 22, c]);
        }
        row.push(side);
      }
      rows.push(row);
    }
    const V = (v) => { pos.push(v[0], v[1], v[2]); uv.push(v[3], v[4]); col.push(v[5], v[5], v[5]); };
    for (let i = 0; i < n; i++) for (let h = 0; h < 2; h++) for (let k = 0; k < K; k++) {
      const a = rows[i][h][k], b = rows[i][h][k + 1], c = rows[i + 1][h][k], d = rows[i + 1][h][k + 1];
      V(a); V(c); V(b); V(b); V(c); V(d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const wTex = scHvn_holyTex(), cTex = scHvn_causticTex(); cTex.repeat.set(1.6, 1.6);
    const wMat = api.polyOff(new THREE.MeshBasicMaterial({ map: wTex, color: 0xdff4ff, side: THREE.DoubleSide }), 5);
    const cMat = api.polyOff(new THREE.MeshBasicMaterial({ map: cTex, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 6);
    add(new THREE.Mesh(g, wMat)); add(new THREE.Mesh(g, cMat));
    upd.push((dt, time) => {
      wTex.offset.set(time * 0.012, time * 0.02); cTex.offset.set(-time * 0.025, time * 0.017);
      const k = 0.93 + 0.07 * Math.sin(time * 1.3); wMat.color.setRGB(0.87 * k, 0.95 * k, 1.0);
      cMat.opacity = 0.45 + 0.15 * Math.sin(time * 2.1) * Math.sin(time * 0.7 + 1);
    });
    // waterfalls of light spilling over the pool's outer rim, down into the clouds
    const wfP = [];
    for (const sd of [-1, 1]) {
      const p = scHvn_at(ts, BMID, sd * (scHvn_seaFar(BMID, hw) + 1.5), 0), yaw = Math.atan2(p.s.dx, p.s.dz);
      wfP.push({ g: new THREE.PlaneGeometry(22, 34), m: scHvn_m4(p.x, p.y - 17.5, p.z, 0, yaw + Math.PI / 2, 0), c: 0xd8f0ff });
    }
    const wfm = new THREE.Mesh(scHvn_merge(wfP, true), new THREE.MeshBasicMaterial({ map: scHvn_rayTex(true), vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    add(wfm); upd.push((dt, time) => { wfm.material.map.offset.x = time * 0.06; });

    // the holy bridge: rune-marble deck, gold edges, glowing halo lines, gold slab sides
    const segs = Math.ceil((B1 - B0) * L / 2), t0 = B0 - 0.0015, t1 = B1 + 0.0015, dt2 = scHvn_deckTex();
    const deck = new THREE.Mesh(api.strip(t0, t1, -SCHVN_BR_HW, SCHVN_BR_HW, 0.2, segs, 4 * SCHVN_BR_HW * 2),
      api.polyOff(new THREE.MeshLambertMaterial({ map: dt2.map, emissive: 0xffc850, emissiveMap: dt2.emi, emissiveIntensity: 0.9 }), 7));
    deck.receiveShadow = true; add(deck);
    const goldP = [], haloP = [], sideP = [];
    for (const sd of [-1, 1]) {
      const a = sd * SCHVN_BR_HW, b = sd * (SCHVN_BR_HW - 0.35);
      goldP.push({ g: api.strip(t0, t1, Math.min(a, b), Math.max(a, b), 0.23, segs, 10), m: new THREE.Matrix4(), c: 0xffd257 });
      haloP.push({ g: api.strip(t0, t1, Math.min(a, a + sd * 1.2), Math.max(a, a + sd * 1.2), 0.19, segs, 10), m: new THREE.Matrix4(), c: 0xffe9a0 });
      const cg = scHvn_curtain(ts, t0, t1, a, 1.15, segs); cg.translate(0, -0.92, 0);
      sideP.push({ g: cg, m: new THREE.Matrix4(), c: 0xe8c25a });
    }
    // halo arches over the deck (rings rising out of the water)
    const archT = [B0 + (B1 - B0) * 0.22, BMID, B0 + (B1 - B0) * 0.8];
    for (const t of archT) {
      const p = scHvn_at(ts, t, 0, 0), yaw = Math.atan2(p.s.dx, p.s.dz);
      goldP.push({ g: new THREE.TorusGeometry(7, 0.32, 8, 48), m: scHvn_m4(p.x, p.y + 4, p.z, 0, yaw, 0), c: 0xffd860 });
      haloP.push({ g: new THREE.TorusGeometry(7, 0.9, 8, 48), m: scHvn_m4(p.x, p.y + 4, p.z, 0, yaw, 0), c: 0xffe9a0 });
      glowP.push([p.x, p.y + 11.2, p.z]);
    }
    const goldM = new THREE.Mesh(scHvn_merge(goldP), api.polyOff(new THREE.MeshBasicMaterial({ vertexColors: true }), 8));
    const haloM = new THREE.Mesh(scHvn_merge(haloP), api.polyOff(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 6));
    add(goldM); add(haloM);
    // braziers of light at both ends and two marble angel statues welcoming the cars at the entry
    const decP = sideP, flameP = [], body = scHvn_angelBody(), wing = scHvn_wingGeo();
    for (const [t, sd] of [[B0 - 0.005, -1], [B0 - 0.005, 1], [B1 + 0.005, -1], [B1 + 0.005, 1]]) {
      const p = scHvn_at(ts, t, sd * (hw + 2.6), 0);
      decP.push({ g: new THREE.CylinderGeometry(0.7, 0.95, 2.2, 10), m: scHvn_m4(p.x, p.y + 1.1, p.z), c: SCHVN_MARBLE });
      decP.push({ g: new THREE.CylinderGeometry(1.25, 0.55, 0.8, 14, 1, true), m: scHvn_m4(p.x, p.y + 2.6, p.z), c: SCHVN_GOLD });
      decP.push({ g: new THREE.TorusGeometry(1.25, 0.1, 6, 18), m: scHvn_m4(p.x, p.y + 3.0, p.z, Math.PI / 2, 0, 0), c: 0xffe08a });
      flameP.push({ g: new THREE.ConeGeometry(0.95, 3.4, 12, 1, true), m: scHvn_m4(p.x, p.y + 4.6, p.z), c: 0xfff0c0 });
      glowP.push([p.x, p.y + 4.2, p.z]);
      colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 1.1, top: p.y + 3.2 });
    }
    for (const sd of [-1, 1]) {
      const p = scHvn_at(ts, B0 - 0.011, sd * (hw + 5.5), 0), yaw = Math.atan2(p.s.dx, p.s.dz) + Math.PI, S = 2.3;
      const base = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y + 3, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)), new THREE.Vector3(S, S, S));
      decP.push({ g: new THREE.BoxGeometry(2.8, 3, 2.8), m: scHvn_m4(p.x, p.y + 1.5, p.z, 0, yaw, 0), c: SCHVN_MARBLE });
      decP.push({ g: new THREE.BoxGeometry(3.1, 0.3, 3.1), m: scHvn_m4(p.x, p.y + 3.05, p.z, 0, yaw, 0), c: SCHVN_GOLD });
      decP.push({ g: body, m: base.clone(), c: 0xf8f5ef });
      for (const w of [1, -1]) decP.push({ g: wing, m: base.clone().multiply(scHvn_m4(w * 0.18, 2.15, -0.25, 0, w * 0.5, w * 0.55, w, 1, 1)), c: 0xfbf8f2 });
      colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 2.0, top: p.y + 9 });
    }
    add(new THREE.Mesh(scHvn_merge(decP), lambertVC({ side: THREE.DoubleSide, emissive: 0x40382c })), true);
    const flTex = scHvn_columnTex();
    const flM = new THREE.Mesh(scHvn_merge(flameP, true), new THREE.MeshBasicMaterial({ map: flTex, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    add(flM);
    upd.push((dt, time) => {
      flTex.offset.x = time * 0.3; flM.material.opacity = 0.65 + 0.2 * Math.sin(time * 7) * Math.sin(time * 4.3);
      haloM.material.opacity = 0.32 + 0.12 * Math.sin(time * 2.6); deck.material.emissiveIntensity = 0.7 + 0.35 * Math.sin(time * 2.2);
    });
  }
  // light motes rising from the sea + splash droplets for falls (one Points each)
  const splash = { N: 220, i: 0 };
  {
    const N = 170, pos = new Float32Array(N * 3), seed = [];
    for (let i = 0; i < N; i++) seed.push([B0 + R() * (B1 - B0), (R() < 0.5 ? -1 : 1) * R(), R() * 9, 0.6 + R() * 1.2]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const motes = new THREE.Points(g, new THREE.PointsMaterial({ map: api.glowTex('rgba(255,255,235,1)', 'rgba(255,220,140,0)'), color: 0xfff0c0, size: 1.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    motes.frustumCulled = false; add(motes);
    const base = seed.map(([t, f]) => { const w = scHvn_brW(t, L, hw), far = scHvn_seaFar(t, hw), lat = Math.sign(f) * (w + 0.8 + (far - w - 2) * Math.abs(f)); return scHvn_at(ts, t, lat, 0); });
    upd.push((dt, time) => {
      for (let i = 0; i < N; i++) { const b = base[i], sd = seed[i], h = (sd[2] + time * sd[3]) % 9; pos[i * 3] = b.x + Math.sin(time * 0.7 + i) * 0.6; pos[i * 3 + 1] = b.y + 0.2 + h; pos[i * 3 + 2] = b.z + Math.cos(time * 0.6 + i) * 0.6; }
      g.attributes.position.needsUpdate = true;
    });
    const sp = new Float32Array(splash.N * 3).fill(-9999), sv = new Float32Array(splash.N * 3), sl = new Float32Array(splash.N);
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    const spts = new THREE.Points(sg, new THREE.PointsMaterial({ map: api.glowTex('rgba(255,255,255,1)', 'rgba(170,220,255,0)'), color: 0xe8f6ff, size: 1.3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    spts.frustumCulled = false; add(spts);
    splash.emit = (x, y, z, n) => { for (let k = 0; k < n; k++) { const i = splash.i = (splash.i + 1) % splash.N, a = R() * 6.283, v = 2 + R() * 4; sp[i * 3] = x + Math.cos(a) * 0.8; sp[i * 3 + 1] = y + 0.3; sp[i * 3 + 2] = z + Math.sin(a) * 0.8; sv[i * 3] = Math.cos(a) * v; sv[i * 3 + 1] = 5 + R() * 7; sv[i * 3 + 2] = Math.sin(a) * v; sl[i] = 1.1 + R() * 0.5; } };
    upd.push((dt) => {
      const d = Math.min(dt, 0.05);
      for (let i = 0; i < splash.N; i++) { if (sl[i] <= 0) continue; sl[i] -= d; if (sl[i] <= 0) { sp[i * 3 + 1] = -9999; continue; } sv[i * 3 + 1] -= 14 * d; sp[i * 3] += sv[i * 3] * d; sp[i * 3 + 1] += sv[i * 3 + 1] * d; sp[i * 3 + 2] += sv[i * 3 + 2] * d; }
      sg.attributes.position.needsUpdate = true;
    });
  }

  // ===== round 3: fountains (grand one beside the pearly gates, roadside plazas, floating islands) =====
  {
    const F = { P: [], J: [], W: [], D: [] };
    const plaza = (t, lat, r, s) => {
      const p = scHvn_at(ts, t, lat, 0), y = p.y - 0.25;
      F.P.push({ g: new THREE.CylinderGeometry(r, r * 0.9, 1.4, 32), m: scHvn_m4(p.x, y - 0.7, p.z), c: 0xf1ece3 });
      F.P.push({ g: new THREE.TorusGeometry(r, 0.18, 6, 40), m: scHvn_m4(p.x, y, p.z, Math.PI / 2, 0, 0), c: SCHVN_GOLD });
      F.P.push({ g: new THREE.ConeGeometry(r * 0.88, r * 0.9, 16), m: scHvn_m4(p.x, y - 1.4 - r * 0.45, p.z, Math.PI, 0, 0), c: 0xe8e0d6 });
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + 0.4; scHvn_tree(F.P, p.x + Math.cos(a) * (r - 1.6), y, p.z + Math.sin(a) * (r - 1.6), 0.7 + 0.25 * (k % 2)); }
      scHvn_fountain(F, p.x, y, p.z, s, R);
      colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 3.5 * s, top: y + 5 * s });
      return p;
    };
    plaza(40 / L, -(hw + 23), 17, 3.0);             // the grand fountain, just past the pearly gates on the left
    plaza(0.125, hw + 11, 7.5, 1.0);                // roadside plazas
    plaza(0.715, -(hw + 11), 7.5, 1.0);
    plaza(0.968, hw + 11, 7.5, 1.0);
    for (const f of fountainSites) scHvn_fountain(F, f[0], f[1], f[2], f[3], R);
    add(new THREE.Mesh(scHvn_merge(F.P), lambertVC({ emissive: 0x40382c })), true);
    const wt = scHvn_holyTex(), wm = new THREE.Mesh(scHvn_merge(F.W, true), new THREE.MeshBasicMaterial({ map: wt, color: 0xe6f6ff, side: THREE.DoubleSide }));
    add(wm);
    const jt = scHvn_rayTex(true), jm = new THREE.Mesh(scHvn_merge(F.J, true), new THREE.MeshBasicMaterial({ map: jt, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    add(jm);
    const nD = F.D.length, dp = new Float32Array(nD * 3), dv = new Float32Array(nD * 3), dtp = new Float32Array(nD * 3);
    F.D.forEach((d, i) => { dp.set([d[0], d[1], d[2]], i * 3); dv.set([d[3], d[4], d[5]], i * 3); dtp.set([R() * d[6], d[6], d[7]], i * 3); });
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('vel', new THREE.BufferAttribute(dv, 3)); dg.setAttribute('tp', new THREE.BufferAttribute(dtp, 3));
    const dm = scHvn_dropMat(), drops = new THREE.Points(dg, dm); drops.frustumCulled = false; add(drops);
    upd.push((dt, time) => { dm.uniforms.uTime.value = time % 1000; wt.offset.set(time * 0.05, time * 0.08); jt.offset.x = time * 0.8; });
  }
  // soft glow points (braziers, arch crowns)
  {
    const gp = new Float32Array(glowP.length * 3); glowP.forEach((p, i) => gp.set(p, i * 3));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(gp, 3));
    const pm = new THREE.Points(g, new THREE.PointsMaterial({ map: api.glowTex('rgba(255,250,225,1)', 'rgba(255,215,120,0)'), color: 0xfff0c8, size: 7, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    add(pm); upd.push((dt, time) => { pm.material.size = 6.5 + 1.2 * Math.sin(time * 3.1); });
  }

  // ===== round 3: falls into the holy water (every car) + gentle centring help for the rivals near the bridge =====
  const stats = { waterFalls: 0, playerFalls: 0 };
  const sink = new Map();
  const nudge = (car, q, dt) => {
    if (car._ai) { car.aiLane = 0; car._ai.laneT = Math.max(car._ai.laneT || 0, 1.5); }
    const s = ts(q.t), rx = -s.dz, rz = s.dx, vl = car.vx * rx + car.vz * rz;
    const dv = (Math.max(-5, Math.min(5, -q.lateral * 1.8)) - vl) * Math.min(1, 4 * dt);
    car.vx += rx * dv; car.vz += rz * dv;
    const k = Math.max(-0.5, Math.min(0.5, q.lateral * 0.12)), dx = s.dx - rx * k, dz = s.dz - rz * k;
    let da = Math.atan2(dx, dz) - car.angle; da = Math.atan2(Math.sin(da), Math.cos(da));
    if (Math.abs(da) < 1.2) car.angle += da * Math.min(1, 3 * dt);
  };
  const step = (dt, cars, fx) => {
    for (const car of cars) {
      const S = sink.get(car);
      if (S) { // sinking: hold the car and let it slip under the glowing water
        S.k += dt; const k = Math.min(1, S.k / 0.6);
        fx.hold(car, { x: S.x, y: S.y - 2.2 * k, z: S.z, angle: S.a + 0.4 * k });
        if (R() < 0.5) splash.emit(S.x, S.y, S.z, 2);
        if (S.k >= 0.6) { sink.delete(car); stats.waterFalls++; if (car.isPlayer) stats.playerFalls++; if (!fx.respawn(car, 'FELL INTO THE HOLY WATER', SCHVN_BACK)) fx.release(car, 0); }
        continue;
      }
      if (car.held || car.airborne || car.finished || car.penaltyT > 0) continue;
      const q = api.trackQuery(car.x, car.z);
      if (!car.isPlayer && scHvn_inBridge(q.t, 70 / L)) nudge(car, q, dt);
      if (!scHvn_inBridge(q.t) || Math.abs(q.lateral) <= scHvn_brW(q.t, L, hw) + 0.45) continue;
      sink.set(car, { k: 0, x: car.x, y: car.y, z: car.z, a: car.angle });
      splash.emit(car.x, car.y, car.z, 36);
      if (car.isPlayer) { fx.cue('hvn_splash'); fx.toast(car, 'INTO THE HOLY WATER!', '#7fd4ff'); }
    }
  };

  // ===== round 3: heavenly crashables (v6.7 smash hooks). With nitro: smash through at full speed, +50. Without: it still
  //       breaks, but the car keeps only 60 % of its speed. They re-form >= 12 s later, > 120 m from the player. =====
  const crash = [], smashQ = [];
  stats.smashes = 0; stats.nitroSmashes = 0;
  // debris: shards / coins (instanced, coloured), feathers (instanced), golden sparkles (points)
  const DN = 150, FN = 48, SN = 240;
  const shardIM = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x403830 }), DN);
  const featherG = new THREE.PlaneGeometry(0.16, 0.55); featherG.translate(0, 0.27, 0);
  const featherIM = new THREE.InstancedMesh(featherG, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6a6670, side: THREE.DoubleSide }), FN);
  shardIM.frustumCulled = featherIM.frustumCulled = false; add(shardIM); add(featherIM);
  const sh = [], fe = []; for (let i = 0; i < DN; i++) sh.push({ life: 0 }); for (let i = 0; i < FN; i++) fe.push({ life: 0 });
  const Z0 = new THREE.Matrix4().makeScale(0, 0, 0), cTmp = new THREE.Color();
  for (let i = 0; i < DN; i++) { shardIM.setMatrixAt(i, Z0); shardIM.setColorAt(i, cTmp.set(0xffffff)); } for (let i = 0; i < FN; i++) featherIM.setMatrixAt(i, Z0);
  let shI = 0, feI = 0;
  const spP = new Float32Array(SN * 3).fill(-9999), spV = new Float32Array(SN * 3), spL = new Float32Array(SN);
  const spG = new THREE.BufferGeometry(); spG.setAttribute('position', new THREE.BufferAttribute(spP, 3));
  const spPts = new THREE.Points(spG, new THREE.PointsMaterial({ map: api.glowTex('rgba(255,255,230,1)', 'rgba(255,200,90,0)'), color: 0xffe9a0, size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  spPts.frustumCulled = false; add(spPts);
  let spI = 0;
  const DEB = [[0x9fdcff, 0xd8f4ff, 0xffffff], [0xf2c24a, 0xffe38a, 0xd9a33a], [0xffffff, 0xf4f0ff, 0xfff0f6], [0xffd85a, 0xf2c24a, 0xe0304a, 0x3a6aff], [0xe0304a, 0x3a6aff, 0x30c060, 0xffb020, 0x9a40e0]];
  const burst = (type, x, y, z, dx, dz, fast) => {
    const n = type === 2 ? 14 : 26, cols = DEB[type], k = fast ? 1 : 0.6;
    for (let j = 0; j < n; j++) {
      const d = sh[shI]; shI = (shI + 1) % DN;
      Object.assign(d, { life: 1.4 + R() * 0.8, x: x + (R() - 0.5), y: y + 0.6 + R() * 1.6, z: z + (R() - 0.5), vx: dx * (6 + R() * 10) * k + (R() - 0.5) * 7, vy: 3 + R() * 7, vz: dz * (6 + R() * 10) * k + (R() - 0.5) * 7,
        rx: R() * 6, ry: R() * 6, sp: (R() - 0.5) * 18, s: type === 2 ? 2.6 + R() * 1.8 : (type === 3 ? 0.9 + R() * 0.5 : 0.9 + R() * 1.1), g: type === 2 ? 2 : 14, flat: type === 3 });
      shardIM.setColorAt(shI === 0 ? DN - 1 : shI - 1, cTmp.set(cols[j % cols.length]));
    }
    if (type === 2 || type === 1) for (let j = 0; j < (type === 2 ? 18 : 6); j++) {
      const f = fe[feI]; feI = (feI + 1) % FN;
      Object.assign(f, { life: 3 + R() * 1.5, x: x + (R() - 0.5) * 2, y: y + 1 + R() * 2.5, z: z + (R() - 0.5) * 2, vx: dx * 4 * k + (R() - 0.5) * 3, vy: 1.5 + R() * 2.5, vz: dz * 4 * k + (R() - 0.5) * 3, ph: R() * 6 });
    }
    for (let j = 0; j < 40; j++) {
      const i = spI; spI = (spI + 1) % SN; const a = R() * 6.283, v = 2 + R() * 5;
      spP[i * 3] = x; spP[i * 3 + 1] = y + 1 + R() * 1.5; spP[i * 3 + 2] = z; spV[i * 3] = Math.cos(a) * v + dx * 4; spV[i * 3 + 1] = 2 + R() * 6; spV[i * 3 + 2] = Math.sin(a) * v + dz * 4; spL[i] = 0.8 + R() * 0.7;
    }
    shardIM.instanceColor.needsUpdate = true;
  };
  const dM = new THREE.Matrix4(), dQ = new THREE.Quaternion(), dE = new THREE.Euler(), dP = new THREE.Vector3(), dS = new THREE.Vector3();
  upd.push((dt, time) => {
    const d = Math.min(dt, 0.05);
    for (let i = 0; i < DN; i++) {
      const q = sh[i]; if (q.life <= 0) continue;
      q.life -= d; if (q.life <= 0) { shardIM.setMatrixAt(i, Z0); continue; }
      q.vy -= q.g * d; q.x += q.vx * d; q.y += q.vy * d; q.z += q.vz * d; q.rx += q.sp * d; q.ry += q.sp * 0.7 * d;
      if (q.g < 5) { q.vx *= 0.97; q.vz *= 0.97; q.vy *= 0.95; } // cloud wisps drift and fade
      const sc = q.s * Math.min(1, q.life * 2.5) * (q.g < 5 ? 1 + (1.6 - q.life) * 0.6 : 1);
      dE.set(q.rx, q.ry, 0); dQ.setFromEuler(dE); dS.set(sc, q.flat ? sc * 0.2 : sc, sc); dM.compose(dP.set(q.x, q.y, q.z), dQ, dS); shardIM.setMatrixAt(i, dM);
    }
    shardIM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < FN; i++) {
      const f = fe[i]; if (f.life <= 0) continue;
      f.life -= d; if (f.life <= 0) { featherIM.setMatrixAt(i, Z0); continue; }
      f.vy = Math.max(-1.3, f.vy - 3 * d); f.vx *= 0.98; f.vz *= 0.98;
      f.x += (f.vx + Math.sin(time * 3 + f.ph) * 1.2) * d; f.y += f.vy * d; f.z += (f.vz + Math.cos(time * 2.6 + f.ph) * 1.2) * d;
      dE.set(Math.sin(time * 4 + f.ph) * 0.9, time * 2 + f.ph, Math.cos(time * 3.3 + f.ph) * 0.7); dQ.setFromEuler(dE); const sc = Math.min(1, f.life);
      dM.compose(dP.set(f.x, f.y, f.z), dQ, dS.set(sc * 1.4, sc * 1.4, sc * 1.4)); featherIM.setMatrixAt(i, dM);
    }
    featherIM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < SN; i++) { if (spL[i] <= 0) continue; spL[i] -= d; if (spL[i] <= 0) { spP[i * 3 + 1] = -9999; continue; } spV[i * 3 + 1] -= 6 * d; spP[i * 3] += spV[i * 3] * d; spP[i * 3 + 1] += spV[i * 3 + 1] * d; spP[i * 3 + 2] += spV[i * 3 + 2] * d; }
    spG.attributes.position.needsUpdate = true;
  });
  // the crashables themselves: one InstancedMesh per type, a glow point above each, a breakable collider
  const crMat = lambertVC({ emissive: 0x4a4030 });
  const crIM = [0, 1, 2, 3, 4].map(k => { const n = Math.max(1, SCHVN_CRASH.filter(c => c[2] === k).length), im = new THREE.InstancedMesh(scHvn_crashGeo(k), crMat, n); im.castShadow = true; add(im); im.count = 0; return im; });
  const cgP = new Float32Array(SCHVN_CRASH.length * 3);
  const cgG = new THREE.BufferGeometry(); cgG.setAttribute('position', new THREE.BufferAttribute(cgP, 3));
  const cgPts = new THREE.Points(cgG, new THREE.PointsMaterial({ map: api.glowTex('rgba(255,250,225,1)', 'rgba(255,215,120,0)'), color: 0xfff0c0, size: 3.2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  add(cgPts);
  const crShow = (c, on) => {
    if (on) { dQ.setFromAxisAngle(SCHVN_UP, c.yaw); dM.compose(dP.set(c.x, c.y, c.z), dQ, dS.set(1.15, 1.15, 1.15)); } else dM.copy(Z0);
    crIM[c.type].setMatrixAt(c.slot, dM); crIM[c.type].instanceMatrix.needsUpdate = true;
    cgP[c.i * 3] = c.x; cgP[c.i * 3 + 1] = on ? c.y + 4.2 : -9999; cgP[c.i * 3 + 2] = c.z; cgG.attributes.position.needsUpdate = true;
    c.col.top = on ? c.y + 3.5 : -999; c.broken = !on;
  };
  SCHVN_CRASH.forEach(([t, lat, type], i) => {
    const p = scHvn_at(ts, t, lat, 0), c = { i, t, type, x: p.x, y: p.y, z: p.z, yaw: Math.atan2(p.s.dx, p.s.dz) + Math.PI, slot: crIM[type].count++, broken: false, rt: 0 };
    c.col = { kind: 'circle', x: p.x, z: p.z, r: SCHVN_CR_R[type], top: p.y + 3.5,
      smash(car) {
        if (c.broken) return true;
        const nitro = car.nitroT > 0;
        if (!nitro) { car.vx *= 0.6; car.vz *= 0.6; car.speed *= 0.6; }
        c.broken = true; c.col.top = -999; smashQ.push({ c, car, nitro });
        return true;
      } };
    colliders.push(c.col); crash.push(c); crShow(c, true);
  });
  const smashStep = (dt, fx) => {
    const P = fx.player;
    while (smashQ.length) {
      const { c, car, nitro } = smashQ.shift(), sp = Math.hypot(car.vx || 0, car.vz || 0) || 1;
      crShow(c, false); c.rt = 12; stats.smashes++; if (nitro) stats.nitroSmashes++;
      burst(c.type, c.x, c.y, c.z, (car.vx || 0) / sp, (car.vz || 0) / sp, nitro);
      if (car.isPlayer || (P && Math.hypot(P.x - c.x, P.z - c.z) < 60)) fx.cue('hvn_smash' + c.type);
      if (nitro) fx.score(car, 50, 'SMASHED ' + SCHVN_CR_NAME[c.type], '#ffe27a');
      else fx.toast(car, 'CRASH! (NITRO SMASHES THROUGH AT FULL SPEED)', '#ffe9b0');
    }
    for (const c of crash) if (c.broken) { c.rt -= dt; if (c.rt <= 0 && (!P || Math.hypot(P.x - c.x, P.z - c.z) > 120)) crShow(c, true); }
  };
  const stepBridge = step;
  const stepAll = (dt, cars, fx) => { stepBridge(dt, cars, fx); smashStep(dt, fx); };
  const reset = () => {
    sink.clear(); stats.waterFalls = 0; stats.playerFalls = 0; stats.smashes = 0; stats.nitroSmashes = 0; smashQ.length = 0;
    for (const c of crash) { c.rt = 0; crShow(c, true); }
    for (let i = 0; i < DN; i++) { sh[i].life = 0; shardIM.setMatrixAt(i, Z0); } for (let i = 0; i < FN; i++) { fe[i].life = 0; featherIM.setMatrixAt(i, Z0); }
    shardIM.instanceMatrix.needsUpdate = featherIM.instanceMatrix.needsUpdate = true; spL.fill(0); spP.fill(-9999);
  };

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
    colliders, step: stepAll, reset, stats, crash, // stats/crash exposed for tests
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
