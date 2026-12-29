// ---- world.js (v4.2: per-theme tracks + 3D terrain + themes) ----
const WORLD_N = 1600;
const WORLD_PTS = {
  alien: [[-150, 0, 100], [-150, 28, -124], [-118, 40, -236], [-6, 34, -284], [106, 52, -236], [122, 30, -124], [42, 14, -44], [58, 22, 52], [154, 38, 116], [122, 30, 212], [-6, 12, 228], [-102, 4, 196]],
  moscow_winter: [[-161, 0, 150], [-161, 2, -46], [-138, 8, -150], [-46, 22, -195], [69, 30, -172], [138, 24, -92], [98, 12, -12], [138, 6, 63], [207, 14, 126], [172, 20, 230], [46, 10, 241], [-69, 4, 218]],
  desert: [[-200, 0, 60], [-200, 12, -110], [-130, 24, -220], [0, 10, -250], [130, 26, -200], [210, 10, -90], [200, 22, 50], [110, 8, 160], [-20, 20, 200], [-140, 6, 170]],
  greatwall: [[-130, 0, 150], [-160, 14, 20], [-130, 30, -90], [-50, 44, -150], [40, 54, -150], [85, 60, -100], [70, 62, -45], [110, 58, -5], [165, 48, -25], [210, 38, 20], [215, 30, 85], [160, 22, 150], [60, 30, 125], [-20, 14, 205]]
};
// ---- per-theme layouts (t-ranges / lateral offsets; + = right of driving direction) ----
// crests: [t centre, half-length in t, height]; zones: {type,t0,t1,l0,l1}; obst: [t, lateral, kind]; cans: [t, lateral]
const WORLD_LAYOUT = {
  alien: {
    crests: [[0.098, 0.010, 3.5], [0.345, 0.010, 3.5], [0.505, 0.010, 3.5], [0.650, 0.010, 3.5]],
    zones: [
      { type: 'nitro', t0: 0.052, t1: 0.068, l0: -5, l1: 5 },
      { type: 'ice',   t0: 0.130, t1: 0.180, l0: -11, l1: 11 },
      { type: 'water', t0: 0.248, t1: 0.280, l0: -11, l1: 11 },
      { type: 'nitro', t0: 0.288, t1: 0.304, l0: -5, l1: 5 },
      { type: 'fire',  t0: 0.380, t1: 0.420, l0: -11, l1: 3 },
      { type: 'nitro', t0: 0.555, t1: 0.572, l0: -5, l1: 5 },
      { type: 'ice',   t0: 0.822, t1: 0.862, l0: -4, l1: 11 },
      { type: 'water', t0: 0.770, t1: 0.810, l0: -11, l1: 3 },
      { type: 'fire',  t0: 0.880, t1: 0.920, l0: -3, l1: 11 },
      { type: 'nitro', t0: 0.972, t1: 0.987, l0: -5, l1: 5 },
      // [orchestrator v5.6] user: more nitro on Alien Pass (8 pads instead of 4, placed on clean road between hazards)
      { type: 'nitro', t0: 0.188, t1: 0.202, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.620, t1: 0.636, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.700, t1: 0.716, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.940, t1: 0.955, l0: -5, l1: 5 }
    ],
    obst: [[0.076, 6, 0], [0.12, -6, 1], [0.21, 5, 2], [0.32, -5, 0], [0.43, 7, 1], [0.455, -6, 2], [0.472, 5, 0],
      [0.52, 5, 2], [0.54, -7, 1], [0.605, -5.5, 0], [0.69, 6, 1], [0.75, -6.5, 2], [0.835, 5, 0], [0.93, -5, 1]],
    cans: [[0.098, 0], [0.230, -4], [0.230, 4], [0.345, 0], [0.400, 6], [0.505, 0], [0.650, 0], [0.710, 4],
      // [orchestrator v5.6] 8 more canisters (16 total)
      [0.150, 0], [0.300, -5], [0.460, 0], [0.580, -4], [0.580, 4], [0.790, 0], [0.900, -7], [0.955, 0]],
    peaks: null, hs: 1, baseK: 0
  }
  ,
  moscow_winter: {
    crests: [[0.125, 0.012, 2.5], [0.830, 0.012, 2.5]],
    zones: [
      { type: 'nitro', t0: 0.060, t1: 0.076, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.150, t1: 0.166, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.605, t1: 0.621, l0: -5, l1: 5 },
      { type: 'ice',   t0: 0.098, t1: 0.118, l0: -11, l1: 4 },
      { type: 'ice',   t0: 0.285, t1: 0.308, l0: -3, l1: 11 },
      { type: 'ice',   t0: 0.340, t1: 0.362, l0: -11, l1: 11 },
      { type: 'ice',   t0: 0.780, t1: 0.805, l0: -11, l1: 11 },
      { type: 'ice',   t0: 0.905, t1: 0.930, l0: -4, l1: 11 },
      { type: 'water', t0: 0.548, t1: 0.575, l0: -11, l1: 11 },
      { type: 'snow',  t0: 0.082, t1: 0.148, l0: -11, l1: 11 },
      { type: 'snow',  t0: 0.172, t1: 0.215, l0: -11, l1: 11 },
      { type: 'snow',  t0: 0.250, t1: 0.395, l0: -11, l1: 11 },
      { type: 'snow',  t0: 0.450, t1: 0.510, l0: -11, l1: 11 },
      { type: 'snow',  t0: 0.578, t1: 0.600, l0: -11, l1: 11 },
      { type: 'snow',  t0: 0.668, t1: 0.735, l0: -11, l1: 11 },
      { type: 'snow',  t0: 0.760, t1: 0.850, l0: -11, l1: 11 },
      { type: 'snow',  t0: 0.890, t1: 0.945, l0: -11, l1: 11 }
    ],
    obst: [[0.056, -6, 1], [0.090, 6, 0], [0.130, -6, 2], [0.182, 5, 1], [0.232, 6, 0], [0.262, -6, 1], [0.320, 5, 2],
      [0.380, -6, 0], [0.408, 6, 1], [0.490, 5, 0], [0.600, -6, 1], [0.685, -6, 1], [0.760, 6, 2], [0.815, -5, 0], [0.875, 6, 1], [0.925, -6, 2]],
    cans: [[0.125, -3], [0.125, 3], [0.385, -4], [0.385, 4], [0.715, -3], [0.715, 3], [0.830, -3], [0.830, 3]],
    peaks: null, hs: 0.35, baseK: 0.6
  },
  desert: {
    crests: [[0.105, 0.0125, 4], [0.270, 0.0125, 4], [0.385, 0.0125, 4], [0.565, 0.0125, 4], [0.775, 0.0125, 4], [0.860, 0.0125, 4]],
    zones: [
      { type: 'nitro', t0: 0.060, t1: 0.076, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.318, t1: 0.334, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.515, t1: 0.531, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.722, t1: 0.738, l0: -5, l1: 5 },
      { type: 'water', t0: 0.150, t1: 0.180, l0: -11, l1: 11 },
      { type: 'water', t0: 0.440, t1: 0.470, l0: -11, l1: 11 },
      { type: 'fire',  t0: 0.210, t1: 0.240, l0: -11, l1: 3 },
      { type: 'fire',  t0: 0.640, t1: 0.670, l0: -3, l1: 11 },
      { type: 'fire',  t0: 0.885, t1: 0.920, l0: -11, l1: 3 }
    ],
    obst: [[0.090, 6, 0], [0.130, -6, 1], [0.200, 5, 2], [0.255, -6, 0], [0.300, 6, 1], [0.350, -5, 2], [0.410, 6, 0],
      [0.485, -6, 1], [0.545, 5, 2], [0.590, -6, 0], [0.690, 6, 1], [0.760, -6, 2], [0.810, 5, 0], [0.840, -6, 1], [0.925, 5, 2]],
    cans: [[0.105, 0], [0.220, -4], [0.220, 4], [0.270, 0], [0.385, 0], [0.420, 5], [0.565, 0], [0.620, -4], [0.775, 0], [0.860, 0]],
    peaks: null, hs: 0.5, baseK: 0.55
  },
  greatwall: {
    crests: [[0.090, 0.010, 3], [0.772, 0.010, 3]],
    zones: [
      { type: 'nitro', t0: 0.055, t1: 0.070, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.225, t1: 0.240, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.744, t1: 0.758, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.958, t1: 0.972, l0: -5, l1: 5 },
      { type: 'ice',   t0: 0.295, t1: 0.325, l0: -11, l1: 11 },
      { type: 'ice',   t0: 0.575, t1: 0.605, l0: -4, l1: 11 },
      { type: 'water', t0: 0.130, t1: 0.155, l0: -11, l1: 11 },
      { type: 'water', t0: 0.832, t1: 0.860, l0: -11, l1: 3 },
      { type: 'fire',  t0: 0.665, t1: 0.690, l0: -11, l1: 3 }
    ],
    obst: [[0.078, 6, 0], [0.105, -6, 1], [0.125, 6, 0], [0.175, 5, 2], [0.205, -6, 0], [0.245, -6, 1], [0.265, 6, 1],
      [0.285, 6, 2], [0.335, -5, 2], [0.375, 6, 0], [0.620, 5, 0], [0.660, 5, 1], [0.870, 5, 1]],
    cans: [[0.090, -4], [0.090, 4], [0.430, -3], [0.430, 3], [0.460, 0], [0.772, 0], [0.800, 3], [0.800, -3]],
    peaks: null, hs: 1.0, baseK: 0.8
  }
};

const TRACK = { halfWidth: 11, curve: null, length: 0, laps: 3, points: null, theme: 'alien' };
let WORLD_CRESTS = [];
let world_tab = null;
let WORLD_PEAKS = [];
let world_baseK = 0, world_baseCnt = 0, world_baseX = null, world_baseZ = null, world_baseY = null;
let world_ZDEF = [];
let world_tcache = null;

function world_crest(t) {
  let s = 0;
  for (const c of WORLD_CRESTS) {
    const d = Math.abs(t - c.t);
    if (d < c.hl) s += c.h * 0.5 * (1 + Math.cos(Math.PI * d / c.hl));
  }
  return s;
}

function trackSample(t) {
  let u = t - Math.floor(t);
  const f = u * WORLD_N;
  let i = Math.floor(f); const k = f - i;
  if (i >= WORLD_N) i = 0;
  const j = (i + 1) % WORLD_N, T = world_tab;
  let dx = T.tx[i] + (T.tx[j] - T.tx[i]) * k, dz = T.tz[i] + (T.tz[j] - T.tz[i]) * k;
  const l = Math.hypot(dx, dz) || 1;
  return { x: T.px[i] + (T.px[j] - T.px[i]) * k, y: T.py[i] + (T.py[j] - T.py[i]) * k, z: T.pz[i] + (T.pz[j] - T.pz[i]) * k, dx: dx / l, dz: dz / l };
}

function world_projSeg(x, z, a) {
  // project onto segment a -> a+1; returns {u, d2}
  const T = world_tab, b = (a + 1) % WORLD_N;
  const sx = T.px[b] - T.px[a], sz = T.pz[b] - T.pz[a];
  const l2 = sx * sx + sz * sz || 1;
  let u = ((x - T.px[a]) * sx + (z - T.pz[a]) * sz) / l2;
  u = u < 0 ? 0 : u > 1 ? 1 : u;
  const cx = T.px[a] + sx * u, cz = T.pz[a] + sz * u;
  return { u, cx, cz, d2: (x - cx) * (x - cx) + (z - cz) * (z - cz), sx, sz, l: Math.sqrt(l2) };
}

function trackQuery(x, z) {
  const T = world_tab, S = 16;
  // coarse pass (every S samples) then fine pass around the best coarse sample
  let c = 0, bd = Infinity;
  for (let i = 0; i < WORLD_N; i += S) {
    const ex = x - T.px[i], ez = z - T.pz[i];
    const d = ex * ex + ez * ez;
    if (d < bd) { bd = d; c = i; }
  }
  let best = c; bd = Infinity;
  for (let k = -S; k <= S; k++) {
    const i = (c + k + WORLD_N) % WORLD_N;
    const ex = x - T.px[i], ez = z - T.pz[i];
    const d = ex * ex + ez * ez;
    if (d < bd) { bd = d; best = i; }
  }
  const s0 = world_projSeg(x, z, (best - 1 + WORLD_N) % WORLD_N);
  const s1 = world_projSeg(x, z, best);
  let seg, a;
  if (s0.d2 < s1.d2) { seg = s0; a = (best - 1 + WORLD_N) % WORLD_N; } else { seg = s1; a = best; }
  const b = (a + 1) % WORLD_N;
  let t = (a + seg.u) / WORLD_N; t -= Math.floor(t);
  const dist = Math.sqrt(seg.d2);
  const fx = seg.sx / seg.l, fz = seg.sz / seg.l;
  const lateral = (x - seg.cx) * (-fz) + (z - seg.cz) * fx;
  return { t, dist, lateral, onTrack: dist <= TRACK.halfWidth, y: T.py[a] + (T.py[b] - T.py[a]) * seg.u };
}

// ---------- natural terrain + ground height ----------
// base peaks [x, z, height, radius]
const WORLD_PEAKS_BASE = [
  // infield
  [-60, 0, 110, 70], [30, -170, 125, 75], [60, 150, 95, 60], [-70, -110, 90, 55],
  // outside
  [-330, -30, 130, 90], [-300, -330, 120, 85], [-60, -440, 140, 90], [230, -390, 115, 80], [330, -120, 125, 85],
  [300, 120, 105, 75], [310, 290, 120, 85], [100, 380, 130, 90], [-180, 370, 110, 80], [-330, 230, 125, 85],
  [-480, -200, 110, 80], [-120, -360, 80, 60], [480, 20, 110, 80], [-20, 520, 100, 80], [-520, 60, 120, 85]
];
function world_natural(x, z) {
  let h = 3.0 * Math.sin(x * 0.011 + 1.3) * Math.cos(z * 0.013) + 2.2 * Math.sin(x * 0.027 + z * 0.021 + 0.7)
    + 1.2 * Math.sin(z * 0.05 + x * 0.03) + 0.6 * Math.sin(x * 0.09 - z * 0.07);
  for (let i = 0; i < WORLD_PEAKS.length; i++) {
    const p = WORLD_PEAKS[i], dx = x - p[0], dz = z - p[1];
    const q = (dx * dx + dz * dz) / (p[3] * p[3]);
    if (q < 9) h += p[2] * Math.exp(-q);
  }
  if (world_baseK > 0) { // smooth, continuous pedestal that follows the road height (gentler embankments)
    let sw = 0, sy = 0;
    for (let i = 0; i < world_baseCnt; i++) {
      const ex = x - world_baseX[i], ez = z - world_baseZ[i], w = Math.exp(-(ex * ex + ez * ez) / 14400);
      sw += w; sy += w * world_baseY[i];
    }
    h += world_baseK * sy / (sw + 0.25);
  }
  return h;
}
let WORLD_FLAT = TRACK.halfWidth + 4; const WORLD_BLEND = 25; // v6.1: WORLD_FLAT follows the scene's road width
function world_blend(q, x, z) {
  const d = q.dist - WORLD_FLAT;
  if (d <= 0) return q.y;
  const k = d >= WORLD_BLEND ? 1 : d / WORLD_BLEND, s = k * k * (3 - 2 * k);
  return q.y + (world_natural(x, z) - q.y) * s;
}
function groundHeight(x, z) { return world_blend(trackQuery(x, z), x, z); }

function surfaceAt(x, z) {
  const q = trackQuery(x, z);
  if (!q.onTrack) return 'grass';
  for (const z of world_ZDEF) {
    if (q.t >= z.t0 && q.t <= z.t1 && q.lateral >= z.l0 && q.lateral <= z.l1) return z.type;
  }
  return 'road';
}

// switch the (single, shared) TRACK object to another theme's track
function world_setTrack(id) {
  const L = WORLD_LAYOUT[id] || WORLD_LAYOUT.alien;
  if (!WORLD_LAYOUT[id]) id = 'alien';
  const pts = WORLD_PTS[id].map(p => new THREE.Vector3(p[0], p[1], p[2]));
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  curve.arcLengthDivisions = 3000;
  curve.updateArcLengths();
  TRACK.curve = curve; TRACK.length = curve.getLength(); TRACK.points = pts; TRACK.theme = id;
  TRACK.halfWidth = L.halfWidth || 11; WORLD_FLAT = TRACK.halfWidth + 4; // v6.1: optional per-scene road width (layout.halfWidth)
  WORLD_CRESTS = L.crests.map(c => ({ t: c[0], hl: c[1], h: c[2] }));
  const sp = curve.getSpacedPoints(WORLD_N);
  const px = new Float64Array(WORLD_N), py = new Float64Array(WORLD_N), pz = new Float64Array(WORLD_N);
  const tx = new Float64Array(WORLD_N), tz = new Float64Array(WORLD_N);
  for (let i = 0; i < WORLD_N; i++) { px[i] = sp[i].x; py[i] = sp[i].y + world_crest(i / WORLD_N); pz[i] = sp[i].z; }
  for (let i = 0; i < WORLD_N; i++) {
    const a = (i + 1) % WORLD_N, b = (i - 1 + WORLD_N) % WORLD_N;
    let dx = px[a] - px[b], dz = pz[a] - pz[b];
    const l = Math.hypot(dx, dz) || 1;
    tx[i] = dx / l; tz[i] = dz / l;
  }
  world_tab = { px, py, pz, tx, tz };
  // terrain: per-theme peaks (pushed away from the road so they never bury it) + road-following pedestal
  world_baseK = L.baseK;
  if (L.baseK > 0) {
    world_baseCnt = 0; world_baseX = []; world_baseZ = []; world_baseY = [];
    for (let i = 0; i < WORLD_N; i += 20) { world_baseX.push(px[i]); world_baseZ.push(pz[i]); world_baseY.push(py[i]); world_baseCnt++; }
  }
  WORLD_PEAKS = WORLD_PEAKS_BASE.map(p => [p[0], p[1], p[2] * L.hs, p[3]]);
  if (id !== 'alien') {
    for (const p of WORLD_PEAKS) {
      for (let it = 0; it < 8; it++) {
        let bd = Infinity, bx = 0, bz = 0;
        for (let i = 0; i < WORLD_N; i += 4) { const d = Math.hypot(p[0] - px[i], p[1] - pz[i]); if (d < bd) { bd = d; bx = px[i]; bz = pz[i]; } }
        const need = p[3] * 1.15 + 30;
        if (bd >= need) break;
        const ux = (p[0] - bx) / (bd || 1), uz = (p[1] - bz) / (bd || 1);
        p[0] += ux * (need - bd + 4); p[1] += uz * (need - bd + 4);
      }
    }
  }
  world_tcache = null;
  world_ZDEF = L.zones.map(z => Object.assign({}, z));
  for (const z of world_ZDEF) {
    const s = trackSample((z.t0 + z.t1) / 2), m = (z.l0 + z.l1) / 2;
    z.x = s.x - s.dz * m; z.z = s.z + s.dx * m; z.y = s.y;
  }
  return L;
}

world_setTrack('alien'); // at load TRACK holds the alien track

// ---------- collider grid (solid structures) ----------
const WORLD_GC = 16, WORLD_GN = 100, WORLD_GO = 800; // cell size, cells per side, origin offset (covers +-800)
let world_grid = null, world_moving = [], world_cq = [], world_qid = 0;
function world_cell(v) { const i = Math.floor((v + WORLD_GO) / WORLD_GC); return i < 0 ? 0 : i >= WORLD_GN ? WORLD_GN - 1 : i; }
function world_gridAdd(ci, cj, c) {
  const k = cj * WORLD_GN + ci; let a = world_grid[k];
  if (!a) a = world_grid[k] = [];
  if (a[a.length - 1] !== c) a.push(c);
}
function world_buildGrid(list) {
  const grid = new Array(WORLD_GN * WORLD_GN).fill(null); world_grid = grid; world_moving = [];
  for (const c of list) {
    if (!c) continue;
    if (c.moving) { world_moving.push(c); continue; }
    c._wq = 0;
    if (c.kind === 'seg') {
      const len = Math.hypot(c.bx - c.ax, c.bz - c.az), n = Math.max(1, Math.ceil(len / 6));
      for (let i = 0; i <= n; i++) {
        const x = c.ax + (c.bx - c.ax) * i / n, z = c.az + (c.bz - c.az) * i / n, r = c.r || 0;
        for (let cj = world_cell(z - r); cj <= world_cell(z + r); cj++) for (let ci = world_cell(x - r); ci <= world_cell(x + r); ci++) world_gridAdd(ci, cj, c);
      }
    } else {
      const r = c.r || 0;
      for (let cj = world_cell(c.z - r); cj <= world_cell(c.z + r); cj++) for (let ci = world_cell(c.x - r); ci <= world_cell(c.x + r); ci++) world_gridAdd(ci, cj, c);
    }
  }
}
// candidates in the 3x3 cells around (x,z) + all moving colliders. Returns a REUSED array (do not keep it).
function collidersNear(x, z) {
  const out = world_cq; out.length = 0;
  if (!world_grid) return out;
  const id = ++world_qid, ci = world_cell(x), cj = world_cell(z);
  const j0 = cj > 0 ? cj - 1 : 0, j1 = cj < WORLD_GN - 1 ? cj + 1 : cj, i0 = ci > 0 ? ci - 1 : 0, i1 = ci < WORLD_GN - 1 ? ci + 1 : ci;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const a = world_grid[j * WORLD_GN + i];
    if (!a) continue;
    for (let k = 0; k < a.length; k++) { const c = a[k]; if (c._wq !== id) { c._wq = id; out.push(c); } }
  }
  for (let k = 0; k < world_moving.length; k++) out.push(world_moving[k]);
  return out;
}

// ---------- helpers ----------
function world_canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function world_tex(c, rx, ry) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (rx) t.repeat.set(rx, ry);
  t.anisotropy = 4;
  return t;
}

// flat ribbon following the track between t0..t1 and lateral l0..l1. v in units of vScale length.
function world_strip(t0, t1, l0, l1, y, segs, vScale) {
  const pos = new Float32Array((segs + 1) * 6), uv = new Float32Array((segs + 1) * 4), nor = new Float32Array((segs + 1) * 6);
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = t0 + (t1 - t0) * i / segs, s = trackSample(t);
    const rx = -s.dz, rz = s.dx, o = i * 6;
    pos[o] = s.x + rx * l0; pos[o + 1] = s.y + y; pos[o + 2] = s.z + rz * l0;
    pos[o + 3] = s.x + rx * l1; pos[o + 4] = s.y + y; pos[o + 5] = s.z + rz * l1;
    nor[o + 1] = 1; nor[o + 4] = 1;
    const v = (t1 - t0) * TRACK.length * (i / segs) / (vScale || 10);
    uv[i * 4] = 0; uv[i * 4 + 1] = v; uv[i * 4 + 2] = 1; uv[i * 4 + 3] = v;
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function world_glowTex(inner, outer) {
  const c = world_canvas(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function world_roadTex(base, dash, edge) {
  const c = world_canvas(128, 256), g = c.getContext('2d');
  g.fillStyle = base || '#3b3f4d'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 1500; i++) {
    const v = 50 + Math.random() * 30 | 0;
    g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 12) + ',0.5)';
    g.fillRect(Math.random() * 128, Math.random() * 256, 2, 2);
  }
  g.fillStyle = dash || 'rgba(255,230,120,0.85)';
  g.fillRect(62, 20, 4, 90);   // center dashes
  g.fillRect(62, 148, 4, 90);
  g.fillStyle = edge || 'rgba(200,210,255,0.35)';
  g.fillRect(6, 0, 2, 256); g.fillRect(120, 0, 2, 256);
  return world_tex(c);
}

function world_gridTex() {
  const c = world_canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#1a1230'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(80,200,255,0.35)'; g.lineWidth = 2;
  g.strokeRect(1, 1, 254, 254);
  g.strokeStyle = 'rgba(255,80,220,0.12)'; g.lineWidth = 1;
  g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
  return world_tex(c, 50, 50);
}

function world_checkerTex() {
  const c = world_canvas(128, 32), g = c.getContext('2d');
  for (let r = 0; r < 2; r++) for (let k = 0; k < 8; k++) {
    g.fillStyle = (r + k) % 2 ? '#101018' : '#ffffff'; g.fillRect(k * 16, r * 16, 16, 16);
  }
  const t = world_tex(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}

function world_waterTex() {
  const c = world_canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#103a80'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(160,220,255,0.6)'; g.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * 128, y = Math.random() * 128;
    g.beginPath(); g.ellipse(x, y, 6 + Math.random() * 14, 2 + Math.random() * 3, 0, 0, 6.3); g.stroke();
  }
  return world_tex(c, 1, 1);
}

function world_crackTex() {
  const c = world_canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    let x = Math.random() * 256, y = Math.random() * 256, a = Math.random() * 6.28;
    g.strokeStyle = i % 3 ? '#ff4a00' : '#ffb030'; g.lineWidth = 1.5 + Math.random() * 3;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 7; k++) { a += (Math.random() - 0.5) * 1.4; x += Math.cos(a) * 18; y += Math.sin(a) * 18; g.lineTo(x, y); }
    g.stroke();
  }
  return world_tex(c);
}

function world_chevronTex() {
  const c = world_canvas(128, 64), g = c.getContext('2d');
  g.clearRect(0, 0, 128, 64);
  g.strokeStyle = '#7fffff'; g.lineWidth = 9; g.lineJoin = 'miter';
  g.shadowColor = '#00ffff'; g.shadowBlur = 8;
  g.beginPath(); g.moveTo(16, 56); g.lineTo(64, 14); g.lineTo(112, 56); g.stroke();
  return world_tex(c);
}

function world_polyOff(mat, n) {
  mat.polygonOffset = true; mat.polygonOffsetFactor = -n; mat.polygonOffsetUnits = -n;
  return mat;
}

function world_makeObstacle(kind, x, y, z, yaw, sk) {
  const g = new THREE.Group();
  const dark = new THREE.MeshStandardMaterial({ color: sk ? sk.body : 0x2a2d45, roughness: sk ? 0.8 : 0.5, metalness: sk ? sk.metal : 0.6 });
  const tipC = sk ? sk.tip : 0x33f0ff, ringC = sk ? sk.ring : 0xff40e0, beamC = sk ? sk.beam : 0xff3060;
  const accent = c => sk ? new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }) : new THREE.MeshBasicMaterial({ color: c });
  let radius = 1.5;
  if (kind === 0) { // pylon
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.1, 4.5, 8), dark); body.position.y = 2.25;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.4, 8), accent(tipC)); tip.position.y = 5.2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.1, 6, 16), accent(ringC)); ring.rotation.x = Math.PI / 2; ring.position.y = 3;
    g.add(body, tip, ring); radius = 1.3;
  } else if (kind === 1) { // crate
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.8, 2.8), new THREE.MeshStandardMaterial({ color: sk ? sk.crate : 0x4a3a66, roughness: 0.6, metalness: sk ? 0 : 0.3 }));
    box.position.y = 1.4;
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.35, 2.9), accent(sk ? sk.band : 0xffb020)); band.position.y = 1.4;
    g.add(box, band);
    if (sk && sk.cap) { const cap = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.35, 2.9), accent(sk.cap)); cap.position.y = 2.95; g.add(cap); } radius = 2.0;
  } else { // energy barrier
    const pa = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 3, 6), dark); pa.position.set(-2.2, 1.5, 0);
    const pb = pa.clone(); pb.position.x = 2.2;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 0.25), accent(beamC)); beam.position.y = 1.9;
    g.add(pa, pb, beam); radius = 2.4;
  }
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  g.position.set(x, y, z); g.rotation.y = yaw;
  return { mesh: g, x, y, z, radius };
}

// ---------- themes (v4) ----------
const WORLD_THEMES = {
  alien: {
    sky: 0x0b0620, fog: [0x1c1040, 60, 380], sci: true, road: 'alien', edge: 'neon', skyDome: null, sunGlow: null,
    hemi: [0x9fb0ff, 0x4a2a66, 1.15], amb: [0x6a5a99, 0.45], sun: [0xffcfa8, 1.6, [220, 380, 160]],
    ramp: { grass: 0x1f6b57, grass2: 0x3b7a3a, rock: 0x6b6578, rock2: 0x4a3f62, snow: 0xf2f5ff, rockH: [14, 42], rockHK: 1, rockSlope: [0.45, 0.9], snowH: [70, 92], snowKill: 0.7 },
    roadRough: 0.85, roadMetal: 0.05, skin: null
  },
  moscow_winter: {
    sky: 0xd3dbe6, fog: [0xd3dbe6, 35, 330], snow: true, road: 'winter', edge: 'white', shoulder: 0xe8eef6,
    skyDome: [0x8fa3bf, 0xd3dbe6], sunGlow: [0xfff2e0, 0.5],
    hemi: [0xe4ecfa, 0xa9b6cc, 1.3], amb: [0xc4cfe2, 0.45], sun: [0xfff0dc, 0.85, [-260, 140, 200]],
    ramp: { grass: 0xeef4fb, grass2: 0xdbe6f4, rock: 0x77808f, rock2: 0x5f6776, snow: 0xe9f0fa, rockH: [0, 1], rockHK: 0, rockSlope: [0.7, 1.3], snowH: [-40, -30], snowKill: 0.55 },
    roadRough: 0.35, roadMetal: 0.25,
    skin: { body: 0xd2501c, metal: 0.1, tip: 0xffffff, ring: 0xffffff, crate: 0x8c6238, band: 0x3a2a1a, beam: 0xd02828, post: 0x555b66, cap: 0xf4f8ff }
  },
  desert: {
    sky: 0xf0e2c4, fog: [0xf2e0bc, 70, 430], sand: true, road: 'desert', edge: 'curb', shoulder: 0xe6cf9a,
    skyDome: [0x6fb4ee, 0xf6e6c2], sunGlow: [0xfff4d8, 1.0],
    hemi: [0xdbeaff, 0xd8b078, 1.1], amb: [0xfff0d0, 0.3], sun: [0xfff6e0, 2.4, [200, 420, 120]],
    ramp: { grass: 0xf0d48c, grass2: 0xe6bf72, rock: 0xc9743a, rock2: 0x93482a, snow: 0xffffff, rockH: [30, 85], rockHK: 1, rockSlope: [0.5, 0.95], snowH: [999, 1000], snowKill: 0 },
    roadRough: 0.8, roadMetal: 0.03,
    skin: { body: 0xcfa66a, metal: 0, tip: 0xb88a50, ring: 0x7a4a2a, crate: 0x9a6a38, band: 0x5a3a1c, beam: 0xcfa66a, post: 0xcfa66a, cap: null }
  },
  greatwall: {
    sky: 0xe3d6b6, fog: [0xd9d1b8, 30, 400], road: 'stone', edge: 'stone',
    skyDome: [0xa9b9b8, 0xe3d6b6], sunGlow: [0xffd890, 0.8],
    hemi: [0xffeac4, 0x6b6444, 1.0], amb: [0xb5a47e, 0.35], sun: [0xffd48a, 1.7, [-250, 260, 200]],
    ramp: { grass: 0x5f8a3c, grass2: 0x8d9548, rock: 0x9c8c62, rock2: 0x756a4c, snow: 0xffffff, rockH: [45, 95], rockHK: 1, rockSlope: [0.55, 1.0], snowH: [999, 1000], snowKill: 0 },
    roadRough: 0.9, roadMetal: 0,
    skin: { body: 0x8f897c, metal: 0, tip: 0xb5ae9c, ring: 0x6c675c, crate: 0x8f897c, band: 0x5f5a50, beam: 0x6c675c, post: 0x8f897c, cap: null }
  }
};

// ---- v6 scene registry (orchestrator): each extra scene is a self-contained part (parts/scene_<id>.js) that calls
// worldRegisterScene(def) at load. def = { id, name, desc, sw, pts, layout, theme, music, build }. See CONTRACT.md v6.
const WORLD_SCENES = {};
const WORLD_SCENE_LIST = [];
function worldRegisterScene(def) {
  if (!def || !def.id || !def.pts || !def.layout || !def.theme) { console.error('worldRegisterScene: bad def', def && def.id); return; }
  WORLD_PTS[def.id] = def.pts; WORLD_LAYOUT[def.id] = def.layout; WORLD_THEMES[def.id] = def.theme;
  if (!WORLD_SCENES[def.id]) WORLD_SCENE_LIST.push(def);
  WORLD_SCENES[def.id] = def;
}
// v6.6: give one of the BUILT-IN maps (alien, moscow_winter, desert, greatwall) a scene builder without replacing its track,
// layout or theme: def = { build(root, api) -> { colliders, update, step, reset, dispose } } exactly like a registered scene.
function worldExtendScene(id, def) {
  if (!id || !def || typeof def.build !== 'function' || !WORLD_LAYOUT[id]) { console.error('worldExtendScene: bad def', id); return; }
  WORLD_SCENES[id] = Object.assign({ id, extend: true }, def);
}

function world_stoneRoadTex() {
  const c = world_canvas(512, 192), g = c.getContext('2d');
  g.fillStyle = '#4b4a46'; g.fillRect(0, 0, 512, 192);
  const rows = 8, rh = 192 / rows, cols = 7, cw = 512 / cols;
  for (let r = 0; r < rows; r++) for (let k = -1; k < cols; k++) {
    const off = (r % 2) * cw * 0.5, x = k * cw + off, v = 120 + (Math.random() * 40 | 0);
    g.fillStyle = 'rgb(' + (v + 2) + ',' + (v + 1) + ',' + (v - 4) + ')';
    g.fillRect(x + 3, r * rh + 3, cw - 6, rh - 6);
    for (let i = 0; i < 40; i++) {
      const w = 60 + Math.random() * 60 | 0;
      g.fillStyle = 'rgba(' + w + ',' + w + ',' + (w - 8) + ',0.25)';
      g.fillRect(x + 3 + Math.random() * (cw - 10), r * rh + 3 + Math.random() * (rh - 10), 3, 2);
    }
  }
  const t = world_tex(c); t.anisotropy = 8; return t;
}

function world_snowTex() {
  const c = world_canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = '#eef3fa'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const v = 200 + Math.random() * 55 | 0;
    g.fillStyle = 'rgba(' + (v - 14) + ',' + (v - 6) + ',' + v + ',0.55)';
    g.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 3, 2);
  }
  g.fillStyle = 'rgba(120,135,160,0.35)'; // tyre-track streaks
  g.fillRect(34, 0, 7, 128); g.fillRect(87, 0, 7, 128);
  g.fillStyle = 'rgba(150,165,190,0.25)'; g.fillRect(36, 0, 3, 128); g.fillRect(89, 0, 3, 128);
  return world_tex(c);
}

function world_curbTex(c1, c2) {
  const c = world_canvas(8, 32), g = c.getContext('2d');
  g.fillStyle = c1; g.fillRect(0, 0, 8, 16); g.fillStyle = c2; g.fillRect(0, 16, 8, 16);
  return world_tex(c);
}

function world_skyDome(top, hor) {
  const g = new THREE.SphereGeometry(1000, 24, 16), p = g.attributes.position, col = new Float32Array(p.count * 3);
  const ct = new THREE.Color(top), ch = new THREE.Color(hor), tmp = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const k = Math.max(0, Math.min(1, p.getY(i) / 1000)); tmp.copy(ch).lerp(ct, Math.pow(k, 0.6));
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -10; m.frustumCulled = false;
  return m;
}

// terrain heights for the current track (cached until the track changes)
function world_terrainData() {
  if (world_tcache) return world_tcache;
  const TS = 1400, TN = 200, cnt = (TN + 1) * (TN + 1), hw = TRACK.halfWidth;
  const H = new Float32Array(cnt), Y = new Float32Array(cnt);
  const half = TS / 2;
  for (let i = 0; i < cnt; i++) {
    const x = -half + (i % (TN + 1)) * TS / TN, z = -half + ((i / (TN + 1)) | 0) * TS / TN;
    const q = trackQuery(x, z), h = world_blend(q, x, z);
    const d = q.dist, k = d <= hw + 0.5 ? 1 : d >= hw + 5 ? 0 : 1 - (d - hw - 0.5) / 4.5;
    let sink = 0.5;
    if (TRACK.theme !== 'alien' && k > 0) { // steep road: the coarse grid needs extra clearance under the shoulder
      const gr = Math.abs(trackSample(q.t + 0.002).y - trackSample(q.t - 0.002).y) / (0.004 * TRACK.length);
      sink = 0.5 + gr * 7;
    }
    H[i] = h; Y[i] = h - 0.02 - sink * k * k * (3 - 2 * k);
  }
  return (world_tcache = { H, Y, TS, TN });
}

function createWorld(scene, themeId) {
  themeId = themeId || 'alien';
  const th = WORLD_THEMES[themeId] || WORLD_THEMES.alien;
  if (!WORLD_THEMES[themeId]) themeId = 'alien';
  if (TRACK.theme !== themeId || !world_tcache) world_setTrack(themeId);
  const LAY = WORLD_LAYOUT[themeId];
  const upd = []; // update closures
  const hw = TRACK.halfWidth;
  const root = new THREE.Group(); root.name = 'worldRoot';
  scene.add(root);
  const lights = [];
  const own = []; // the world's own solid colliders
  const addLight = l => { scene.add(l); lights.push(l); return l; };

  // ---- atmosphere / lights ----
  scene.background = new THREE.Color(th.sky);
  scene.fog = new THREE.Fog(th.fog[0], th.fog[1], th.fog[2]);
  addLight(new THREE.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]));
  addLight(new THREE.AmbientLight(th.amb[0], th.amb[1]));
  const sun = new THREE.DirectionalLight(th.sun[0], th.sun[1]);
  sun.position.set(th.sun[2][0], th.sun[2][1], th.sun[2][2]);
  sun.target.position.set(0, 20, -30);
  addLight(sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -400; sc.right = 400; sc.top = 400; sc.bottom = -400; sc.near = 10; sc.far = 1100;
  sun.shadow.bias = -0.0006;
  addLight(sun);

  // ---- terrain heightfield (same height function as groundHeight; theme only recolors) ----
  {
    const T = world_terrainData(), TS = T.TS, TN = T.TN, W = TN + 1;
    const tg = new THREE.PlaneGeometry(TS, TS, TN, TN);
    tg.rotateX(-Math.PI / 2);
    const pa = tg.attributes.position, cnt = pa.count, H = T.H;
    for (let i = 0; i < cnt; i++) pa.setY(i, T.Y[i]);
    const colors = new Float32Array(cnt * 3), R = th.ramp;
    const cGrass = new THREE.Color(R.grass), cGrass2 = new THREE.Color(R.grass2), cRock = new THREE.Color(R.rock),
      cRock2 = new THREE.Color(R.rock2), cSnow = new THREE.Color(R.snow), tmp = new THREE.Color(), rk = new THREE.Color();
    const sm = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
    for (let i = 0; i < cnt; i++) {
      const c = i % W, r = (i / W) | 0, h = H[i];
      const hx = H[r * W + Math.min(W - 1, c + 1)] - H[r * W + Math.max(0, c - 1)];
      const hz = H[Math.min(TN, r + 1) * W + c] - H[Math.max(0, r - 1) * W + c];
      const slope = Math.hypot(hx, hz) / (2 * TS / TN);
      const x = pa.getX(i), z = pa.getZ(i);
      tmp.copy(cGrass).lerp(cGrass2, 0.5 + 0.5 * Math.sin(x * 0.05 + z * 0.037));
      const rockK = Math.max(sm(R.rockH[0], R.rockH[1], h) * R.rockHK, sm(R.rockSlope[0], R.rockSlope[1], slope));
      tmp.lerp(rk.copy(cRock).lerp(cRock2, 0.5 + 0.5 * Math.sin(x * 0.11 - z * 0.09)), rockK);
      const snowK = sm(R.snowH[0], R.snowH[1], h) * (1 - R.snowKill * sm(0.9, 1.7, slope));
      tmp.lerp(cSnow, snowK);
      colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
    }
    tg.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    tg.computeVertexNormals();
    const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
    terrain.receiveShadow = true;
    if (th.hideTerrain) terrain.visible = false; // v6: e.g. a cloud sea drawn by the scene instead
    root.add(terrain);
  }

  // ---- sky dome / sun glow (non-alien) ----
  let dome = null;
  if (th.skyDome) {
    dome = world_skyDome(th.skyDome[0], th.skyDome[1]); root.add(dome);
  }
  if (th.sunGlow) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: world_glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), color: th.sunGlow[0], transparent: true, opacity: th.sunGlow[1], fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    const d = new THREE.Vector3(th.sun[2][0], th.sun[2][1], th.sun[2][2]).normalize().multiplyScalar(900);
    sp.position.copy(d); sp.scale.set(380, 380, 1); sp.renderOrder = -9;
    root.add(sp);
    upd.push((dt, time, f) => { if (f) sp.position.set(f.x + d.x, d.y, f.z + d.z); });
  }

  // ---- road ribbon + edges ----
  {
    let roadMap, vs = 2 * hw * 2;
    if (th.roadTex) { roadMap = th.roadTex(); vs = th.roadVS || vs; } // v6: scene-supplied road texture
    else if (th.road === 'stone') { roadMap = world_stoneRoadTex(); vs = 8; }
    else if (th.road === 'winter') roadMap = world_roadTex('#363b45', 'rgba(255,255,255,0.7)', 'rgba(235,240,255,0.55)');
    else if (th.road === 'desert') roadMap = world_roadTex('#6d6e70', 'rgba(255,225,110,0.9)', 'rgba(255,255,255,0.75)');
    else roadMap = world_roadTex();
    const road = new THREE.Mesh(world_strip(0, 1, -hw, hw, 0.03, 1600, vs),
      new THREE.MeshStandardMaterial({ map: roadMap, roughness: th.roadRough, metalness: th.roadMetal,
        emissive: th.roadEmissive || 0x000000, emissiveMap: th.roadEmissive ? roadMap : null, emissiveIntensity: th.roadEmissiveK || 0 }));
    road.receiveShadow = true; root.add(road);
  }
  if (th.edge === 'custom') { // v6: two glowing edge strips in scene colours
    const ec = th.edgeColors || [0xffffff, 0xffffff];
    root.add(new THREE.Mesh(world_strip(0, 1, -hw - 0.8, -hw, 0.09, 1600, 10), new THREE.MeshBasicMaterial({ color: ec[0] })));
    root.add(new THREE.Mesh(world_strip(0, 1, hw, hw + 0.8, 0.09, 1600, 10), new THREE.MeshBasicMaterial({ color: ec[1] })));
  } else if (th.edge === 'neon') {
    root.add(new THREE.Mesh(world_strip(0, 1, -hw - 0.8, -hw, 0.09, 1600, 10), new THREE.MeshBasicMaterial({ color: 0x20f0ff })));
    root.add(new THREE.Mesh(world_strip(0, 1, hw, hw + 0.8, 0.09, 1600, 10), new THREE.MeshBasicMaterial({ color: 0xff30d8 })));
  } else {
    const side = (l0, l1, mat, y) => root.add(new THREE.Mesh(world_strip(0, 1, l0, l1, y, 1600, 4), mat));
    if (th.edge === 'white') {
      const m = world_polyOff(new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.6 }), 1);
      side(-hw - 0.6, -hw, m, 0.06); side(hw, hw + 0.6, m, 0.06);
    } else if (th.edge === 'curb') {
      const m = world_polyOff(new THREE.MeshStandardMaterial({ map: world_curbTex('#d82a2a', '#f6f6f6'), roughness: 0.7 }), 1);
      side(-hw - 0.9, -hw, m, 0.07); side(hw, hw + 0.9, m, 0.07);
    } else {
      const m = world_polyOff(new THREE.MeshStandardMaterial({ color: 0x9d9078, roughness: 0.95 }), 1);
      side(-hw - 0.9, -hw, m, 0.07); side(hw, hw + 0.9, m, 0.07);
    }
    if (th.shoulder) { // snowy shoulders
      const m = world_polyOff(new THREE.MeshStandardMaterial({ color: th.shoulder, roughness: 0.95 }), 1);
      side(-hw - 4.5, -hw - 0.6, m, 0.045); side(hw + 0.6, hw + 4.5, m, 0.045);
    }
  }

  if (th.snow) { // snowbanks along both road edges (visual only)
    const step = 5, nS = Math.floor(TRACK.length / step);
    const bg = new THREE.IcosahedronGeometry(1, 1);
    const banks = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: 0xf2f6fc, roughness: 0.95 }), nS * 2);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
    let rs = 7;
    const rnd = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };
    for (let i = 0; i < nS; i++) for (let sd = 0; sd < 2; sd++) {
      const s = trackSample(i / nS), r = rnd(), lat = (sd ? 1 : -1) * (hw + 2.3 + r * 0.8), k = i * 2 + sd;
      const sy = 0.55 + rnd() * 0.5;
      ps.set(s.x - s.dz * lat, s.y + 0.05, s.z + s.dx * lat);
      sc.set(1.3 + rnd() * 0.8, sy, 2.8 + rnd() * 1.2);
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(s.dx, s.dz));
      m4.compose(ps, q, sc); banks.setMatrixAt(k, m4);
    }
    banks.receiveShadow = true; root.add(banks);
  }

  if (th.sci) { // edge beacons (instanced)
    const nB = 120, postG = new THREE.CylinderGeometry(0.25, 0.3, 2.2, 6);
    const posts = new THREE.InstancedMesh(postG, new THREE.MeshStandardMaterial({ color: 0x2a2d45, roughness: 0.5, metalness: 0.6 }), nB * 2);
    const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), nB * 2);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    for (let i = 0; i < nB; i++) for (let sd = 0; sd < 2; sd++) {
      const s = trackSample(i / nB), lat = (sd ? hw : -hw) + (sd ? 2.2 : -2.2);
      const x = s.x - s.dz * lat, z = s.z + s.dx * lat, k = i * 2 + sd;
      m4.makeTranslation(x, s.y + 1.1, z); posts.setMatrixAt(k, m4);
      m4.makeTranslation(x, s.y + 2.5, z); lamps.setMatrixAt(k, m4);
      lamps.setColorAt(k, col.set(sd ? 0xff30d8 : 0x20f0ff));
    }
    posts.castShadow = true; root.add(posts, lamps);
  }

  // ---- start line (+ portal arch for alien) ----
  const s0 = trackSample(0), yaw0 = Math.atan2(s0.dx, s0.dz);
  const half = 2.75 / TRACK.length;
  root.add(new THREE.Mesh(world_strip(-half, half, -hw, hw, 0.06, 4, 5.5),
    world_polyOff(new THREE.MeshBasicMaterial({ map: world_checkerTex() }), 2)));
  if (th.sci) {
    const arch = new THREE.Group();
    arch.position.set(s0.x, s0.y, s0.z); arch.rotation.y = yaw0;
    const archMat = new THREE.MeshStandardMaterial({ color: 0x40f0ff, emissive: 0x10c0ff, emissiveIntensity: 1.6, roughness: 0.3 });
    const R = hw + 1.5;
    const top = new THREE.Mesh(new THREE.TorusGeometry(R, 0.9, 10, 48, Math.PI), archMat); top.position.y = 8;
    arch.add(top);
    for (const sx of [-R, R]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, 8, 1.8), new THREE.MeshStandardMaterial({ color: 0x2a2d55, emissive: 0xff30d8, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.4 }));
      p.position.set(sx, 4, 0); p.castShadow = true; arch.add(p);
    }
    const inner = new THREE.Mesh(new THREE.TorusGeometry(R - 2.2, 0.35, 8, 48, Math.PI), new THREE.MeshBasicMaterial({ color: 0xff40e0 }));
    inner.position.y = 8; arch.add(inner);
    const field = new THREE.Mesh(new THREE.CircleGeometry(R - 2.2, 40, 0, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x7040ff, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    field.position.y = 8.2; arch.add(field);
    root.add(arch);
    for (const sx of [-R, R]) own.push({ kind: 'circle', x: s0.x + sx * Math.cos(yaw0), z: s0.z - sx * Math.sin(yaw0), r: 1.3, top: s0.y + 8 });
    upd.push((dt, time) => {
      field.material.opacity = 0.16 + 0.08 * Math.sin(time * 3);
      inner.material.color.setHSL(0.82 + 0.06 * Math.sin(time * 2), 1, 0.6);
      archMat.emissiveIntensity = 1.4 + 0.5 * Math.sin(time * 4);
    });

    // ---- holo rings ----
    const rings = [];
    [0.22, 0.47, 0.67, 0.84].forEach((t, i) => {
      const s = trackSample(t);
      const grp = new THREE.Group();
      grp.position.set(s.x, s.y + 10, s.z); grp.rotation.y = Math.atan2(s.dx, s.dz);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(7, 0.3, 8, 40), new THREE.MeshBasicMaterial({ color: i % 2 ? 0xff40e0 : 0x30f0ff, transparent: true, opacity: 0.8 }));
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(5, 0.15, 6, 32), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x30f0ff : 0xff40e0, transparent: true, opacity: 0.6 }));
      grp.add(ring, ring2); root.add(grp); rings.push([ring, ring2]);
    });
    upd.push((dt, time) => {
      rings.forEach((r, i) => { r[0].rotation.z = time * 0.8 + i; r[1].rotation.z = -time * 1.3; r[0].position.y = Math.sin(time * 1.5 + i) * 0.6; });
    });

    // ---- sky: stars, planet, nebula ----
    const sn = 1400, sp = new Float32Array(sn * 3);
    for (let i = 0; i < sn; i++) {
      const a = Math.random() * 6.283, e = 0.04 + Math.random() * 1.4, r = 620;
      sp[i * 3] = Math.cos(a) * Math.cos(e) * r; sp[i * 3 + 1] = Math.sin(e) * r; sp[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r - 30;
    }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    root.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false })));

    const planet = new THREE.Group(); planet.position.set(-330, 130, -470);
    planet.add(new THREE.Mesh(new THREE.SphereGeometry(60, 32, 24), new THREE.MeshStandardMaterial({ color: 0x8a5cff, emissive: 0x2a1060, roughness: 0.8, fog: false })));
    const pr = new THREE.Mesh(new THREE.RingGeometry(80, 120, 64), new THREE.MeshBasicMaterial({ color: 0xffb0f0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, fog: false, depthWrite: false }));
    pr.rotation.x = Math.PI / 2 - 0.35; pr.rotation.y = 0.2; planet.add(pr);
    root.add(planet);
    const nebMap = world_glowTex('rgba(255,255,255,0.5)', 'rgba(255,255,255,0)');
    const neb = [[0xff40c0, 300, 180, -560], [0x4060ff, -80, 220, -560], [0x30e0ff, 420, 120, -300], [0xa040ff, -480, 160, 120]];
    for (const n of neb) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebMap, color: n[0], transparent: true, opacity: 0.45, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
      sprite.position.set(n[1], n[2], n[3]); sprite.scale.set(380, 220, 1); root.add(sprite);
    }
  }

  // ---- falling snow (winter) / drifting sand (desert) ----
  if (th.snow || th.sand) {
    const sandy = !!th.sand;
    const N = sandy ? 1200 : 2500, BX = 300, BY = 120, BZ = 300;
    const base = new Float32Array(N * 3), pos = new Float32Array(N * 3), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      base[i * 3] = Math.random() * BX; base[i * 3 + 1] = Math.random() * BY; base[i * 3 + 2] = Math.random() * BZ; ph[i] = Math.random() * 6.28;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const flake = world_canvas(32, 32), fg = flake.getContext('2d');
    const gr = fg.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    fg.fillStyle = gr; fg.fillRect(0, 0, 32, 32);
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: sandy ? 0xe8c68a : 0xffffff, size: sandy ? 0.9 : 1.5, map: new THREE.CanvasTexture(flake), transparent: true, opacity: sandy ? 0.55 : 0.9, depthWrite: false, sizeAttenuation: true }));
    pts.frustumCulled = false;
    root.add(pts);
    const fc = { x: 0, y: 25, z: 0 };
    const wrap = (v, m) => ((v % m) + m) % m;
    upd.push((dt, time, f) => {
      if (f) { fc.x = f.x; fc.y = f.y; fc.z = f.z; }
      pts.position.set(fc.x, fc.y, fc.z);
      for (let i = 0; i < N; i++) {
        const j = i * 3;
        pos[j] = wrap(base[j] + Math.sin(time * 0.6 + ph[i]) * 2 + time * (sandy ? 16 : 3) - fc.x, BX) - BX / 2;
        pos[j + 1] = wrap(base[j + 1] - time * (sandy ? 0.4 : 3.5 + (ph[i] % 1.5)) - fc.y, BY) - BY / 2 + (sandy ? 0 : 15);
        pos[j + 2] = wrap(base[j + 2] + Math.cos(time * 0.5 + ph[i]) * 2 - fc.z, BZ) - BZ / 2;
      }
      g.attributes.position.needsUpdate = true;
    });
  }

  // ---- hazard zones (identical in all themes) ----
  const zones = [];
  const iceMat = world_polyOff(new THREE.MeshPhysicalMaterial({ color: 0xbfeaff, emissive: 0x3070a0, emissiveIntensity: 0.35, roughness: 0.04, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.72, depthWrite: false }), 2);
  const snowMat = world_polyOff(new THREE.MeshStandardMaterial({ map: world_snowTex(), roughness: 0.92, metalness: 0 }), 1);
  snowMat.bumpMap = snowMat.map; snowMat.bumpScale = 1.2;
  const waterTex = world_waterTex();
  const waterMat = world_polyOff(new THREE.MeshStandardMaterial({ map: waterTex, color: 0x4a80d0, emissive: 0x0a2a70, emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.72, depthWrite: false }), 3);
  const crack = world_crackTex();
  const fireMat = world_polyOff(new THREE.MeshStandardMaterial({ color: 0x1a0500, emissive: 0xff5010, emissiveMap: crack, emissiveIntensity: 1.5, roughness: 0.9 }), 3);
  const chev = world_chevronTex();
  const boostMat = world_polyOff(new THREE.MeshBasicMaterial({ map: chev, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 4);
  const boostBase = world_polyOff(new THREE.MeshBasicMaterial({ color: 0x0a6080, transparent: true, opacity: 0.45, depthWrite: false }), 3);
  const flames = [];

  for (const d of world_ZDEF) {
    const len = (d.t1 - d.t0) * TRACK.length, segs = Math.max(8, Math.ceil(len / 2));
    const zw = d.l1 - d.l0;
    zones.push(d);
    if (d.type === 'ice') {
      const m = new THREE.Mesh(world_strip(d.t0, d.t1, d.l0, d.l1, 0.05, segs, 10), iceMat); m.receiveShadow = true; root.add(m);
    } else if (d.type === 'snow') {
      const m = new THREE.Mesh(world_strip(d.t0, d.t1, d.l0, d.l1, 0.04, segs, 12), snowMat); m.receiveShadow = true; root.add(m);
    } else if (d.type === 'water') {
      const m = new THREE.Mesh(world_strip(d.t0, d.t1, d.l0, d.l1, 0.06, segs, zw), waterMat); root.add(m);
    } else if (d.type === 'fire') {
      const g = world_strip(d.t0, d.t1, d.l0, d.l1, 0.06, segs, zw);
      root.add(new THREE.Mesh(g, fireMat));
      for (let k = 0; k < 7; k++) {
        const s = trackSample(d.t0 + (d.t1 - d.t0) * (0.08 + 0.84 * Math.random()));
        const lat = d.l0 + 1 + (zw - 2) * Math.random();
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.8 + Math.random() * 0.5, 2.6, 7, 1, true),
          new THREE.MeshBasicMaterial({ color: k % 2 ? 0xff7a10 : 0xffc030, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        f.position.set(s.x - s.dz * lat, s.y + 1.2, s.z + s.dx * lat);
        root.add(f); flames.push({ m: f, ph: Math.random() * 10, sp: 6 + Math.random() * 6, by: s.y });
      }
    } else { // nitro pad
      root.add(new THREE.Mesh(world_strip(d.t0, d.t1, d.l0, d.l1, 0.05, segs, zw), boostBase));
      root.add(new THREE.Mesh(world_strip(d.t0, d.t1, d.l0, d.l1, 0.07, segs, zw * 0.5), boostMat));
    }
  }
  upd.push((dt, time) => {
    chev.offset.y = -(time * 1.2 % 1);
    boostMat.opacity = 0.75 + 0.25 * Math.sin(time * 8);
    waterTex.offset.set(time * 0.04, time * 0.07);
    waterMat.opacity = 0.68 + 0.08 * Math.sin(time * 2.3);
    waterMat.emissiveIntensity = 0.5 + 0.25 * Math.sin(time * 3.1);
    iceMat.emissiveIntensity = 0.3 + 0.12 * Math.sin(time * 1.7);
    fireMat.emissiveIntensity = 1.3 + 0.4 * Math.sin(time * 9) * Math.sin(time * 5.3);
    for (const f of flames) {
      const w = Math.sin(time * f.sp + f.ph), w2 = Math.sin(time * f.sp * 1.7 + f.ph * 2);
      f.m.scale.set(1 + 0.2 * w2, 0.8 + 0.5 * (0.5 + 0.5 * w), 1 + 0.2 * w);
      f.m.material.opacity = 0.5 + 0.3 * (0.5 + 0.5 * w2);
      f.m.position.y = f.by + 1.3 * f.m.scale.y;
    }
  });

  // ---- obstacles ----
  const odefs = LAY.obst;
  const obstacles = [];
  odefs.forEach((d, i) => {
    const s = trackSample(d[0]);
    const x = s.x - s.dz * d[1], z = s.z + s.dx * d[1];
    const o = world_makeObstacle(d[2], x, s.y, z, Math.atan2(s.dx, s.dz), th.skin);
    root.add(o.mesh); obstacles.push(o);
  });

  // ---- nitro canisters (crest tops + summits) ----
  const nitros = [];
  const canGeo = new THREE.CylinderGeometry(0.65, 0.65, 2.0, 14), capGeo = new THREE.CylinderGeometry(0.72, 0.72, 0.25, 14);
  const canMat = new THREE.MeshStandardMaterial({ color: 0x66ccff, emissive: 0x2090ff, emissiveIntensity: 1.4, roughness: 0.2, metalness: 0.3 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xaadfff, emissiveIntensity: 0.8, roughness: 0.3 });
  const glowMap = world_glowTex('rgba(170,230,255,0.9)', 'rgba(80,160,255,0)');
  const cdefs = LAY.cans;
  // [orchestrator v5.7] user: "the first car always gets the nitro, the car right behind never gets a chance".
  // Canisters still start at the layout spots, but a canister that is picked up re-appears 1.5 s later at a RANDOM
  // clean spot: 65% of the time 50–160 m AHEAD of a random car that was behind the taker (a chaser gets the next one),
  // otherwise anywhere on the lap. (First try spawned it behind the pickup point: close followers had passed it already.)
  // The chaser is usually (60%) the car right behind the taker, and the taker cannot re-grab that canister for 8 s.
  const NIT_RESPAWN = 1.5, NIT_CHASER_P = 0.65, NIT_NEAREST_P = 0.6, NIT_EXCL = 8;
  // [orchestrator v6.5] user: "when I'm the leader, don't generate too much nitro; when I'm not, generate more, based on how
  // far behind I am, so I can catch up." The nitro director (nitroDirector, called every race step) measures the PLAYER's gap
  // to the leading rival:
  //   leading  -> [v6.13, user: "when I'm the first one in every map, the nitrogen is not enough to always do
  //               acceleration. That's not right."] The leader used to be starved: canisters took 10 s to come back
  //               and none could be placed within 400 m ahead. Measured on the shipped build, a leading player was
  //               boosting only 44% of the time on Hell with dry spells up to 8.7 s - and Hell's demon makes nitro the
  //               only escape, so the game was taking away the one tool the punishment demanded. The leader now waits
  //               2.2 s (vs 1.5 s for everybody else) and only the nearest 120 m is kept clear, so a canister never
  //               pops into existence under their nose. Being behind is still better: faster returns, more spots
  //               placed ahead of you, and the gold catch-up canisters, which stay for catching up only;
  //   behind   -> k = 0..1 over 30..450 m behind the leader: canisters come back faster (1.5 -> 0.6 s), are placed ahead of
  //               the player more often (35% -> 90%), and gold catch-up canisters (player-only) appear 70-150 m ahead of the
  //               player every 14 -> 5 s (at most 2 at a time) while the player has room for a charge.
  const NIT_LEAD_RESPAWN = 1.5, NIT_LEAD_CLEAR = 120, NIT_GAP0 = 30, NIT_GAP1 = 450, NIT_BONUS_MAX = 2;
  // v6.13: share of respawned canisters placed ahead of the player WHILE THEY LEAD, and how far ahead (m).
  // Without this every canister went to a chaser, i.e. behind the leader: measured 7.1 cans/min on Hell
  // against 18 on Alien, and a leading player boosting only 37% of the time.
  const NIT_LEAD_SHARE = 0.8, NIT_LEAD_AHEAD0 = 120, NIT_LEAD_AHEAD1 = 260;
  const nd = { player: null, gapM: 0, k: 0, leading: false, bonusT: 6 };
  const nitMakeMesh = () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(canGeo, canMat);
    const c1 = new THREE.Mesh(capGeo, capMat); c1.position.y = 1.05;
    const c2 = new THREE.Mesh(capGeo, capMat); c2.position.y = -1.05;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.set(6, 6, 1);
    g.add(body, c1, c2, glow);
    root.add(g);
    return g;
  };
  const nitPlace = (n, t, lat) => {
    const s = trackSample(t);
    n.t = t - Math.floor(t); n.lat = lat;
    n.x = s.x - s.dz * lat; n.z = s.z + s.dx * lat; n.y = s.y + 2.2;
    n.mesh.position.set(n.x, n.y, n.z);
  };
  const nitClean = (n, t, lat) => { // not in fire/water, not next to an obstacle or another canister
    const u = t - Math.floor(t);
    for (const d of world_ZDEF) {
      if ((d.type === 'fire' || d.type === 'water') && u >= d.t0 - 0.01 && u <= d.t1 + 0.01 && lat >= d.l0 - 2 && lat <= d.l1 + 2) return false;
    }
    const s = trackSample(u), x = s.x - s.dz * lat, z = s.z + s.dx * lat;
    for (const o of obstacles) if (Math.hypot(o.x - x, o.z - z) < (o.radius || 2) + 5) return false;
    for (const m of nitros) if (m !== n && m.active && Math.hypot(m.x - x, m.z - z) < 25) return false;
    return true;
  };
  const nitAheadOfPlayer = (t) => { // metres the spot t lies ahead of the player (0..L)
    const L = TRACK.length || 1, pt = trackQuery(nd.player.x, nd.player.z).t;
    const d = t - Math.floor(t) - pt; return (d - Math.floor(d)) * L;
  };
  const nitRelocate = (n) => {
    const L = TRACK.length || 1;
    const ch = n.chasers ? n.chasers.filter(c => !c.finished) : [];
    let tgt = null, forLeader = false;
    const P = nd.player && !nd.player.finished ? nd.player : null;
    if (P && nd.k > 0 && Math.random() < 0.35 + 0.55 * nd.k) tgt = P; // v6.5: the further behind, the more often it's for you
    else if (P && nd.leading && Math.random() < NIT_LEAD_SHARE) { tgt = P; forLeader = true; } // v6.13: the leader gets a share too
    else if (ch.length && Math.random() < NIT_CHASER_P) {
      tgt = Math.random() < NIT_NEAREST_P ? ch.reduce((a, c) => ((c.prog || 0) > (a.prog || 0) ? c : a)) : ch[Math.floor(Math.random() * ch.length)];
    }
    const tq = tgt ? trackQuery(tgt.x, tgt.z).t : 0;
    for (let k = 0; k < 24; k++) {
      // v6.13: a canister meant for the leader goes further up the road, so it is never seen appearing
      const ahead = forLeader ? NIT_LEAD_AHEAD0 + (NIT_LEAD_AHEAD1 - NIT_LEAD_AHEAD0) * Math.random() : 50 + 110 * Math.random();
      const t = tgt ? tq + ahead / L : Math.random();
      const lat = (Math.random() * 2 - 1) * 3; // near the middle: rivals do not steer for canisters
      if (P && nd.leading && k < 20 && nitAheadOfPlayer(t) < NIT_LEAD_CLEAR) continue; // v6.13: only keep a canister from appearing right under the leader's nose
      if (nitClean(n, t, lat)) { nitPlace(n, t, lat); return; }
    }
    nitPlace(n, n.home[0], n.home[1]); // fallback: its original spot
  };
  cdefs.forEach((d, i) => {
    const n = { x: 0, y: 0, z: 0, t: 0, lat: 0, mesh: nitMakeMesh(), active: true, timer: 0, ph: i * 1.7, home: d, chasers: null, pop: 1 };
    nitPlace(n, d[0], d[1]);
    nitros.push(n);
  });
  // v6.5: gold catch-up canisters (only the player can take them); hidden until the director places one
  const bonusMat = new THREE.MeshStandardMaterial({ color: 0xffd36a, emissive: 0xff9a1a, emissiveIntensity: 1.5, roughness: 0.25, metalness: 0.4 });
  const bonusGlow = world_glowTex('rgba(255,220,140,0.95)', 'rgba(255,150,40,0)');
  for (let i = 0; i < NIT_BONUS_MAX; i++) {
    const m = nitMakeMesh(); m.children[0].material = bonusMat; m.children[3].material.map = bonusGlow; m.visible = false;
    nitros.push({ x: 0, y: -999, z: 0, t: 0, lat: 0, mesh: m, active: false, timer: 0, ph: i * 2.3 + 0.5, home: [0, 0], chasers: null, pop: 1, bonus: true, life: 0 });
  }
  // v6.5 nitro director: call every race step with the field (main.js step). Measures the player's gap, places catch-up cans.
  function nitroDirector(dt, cars) {
    const P = cars && cars.find(c => c.isPlayer);
    nd.player = P || null;
    if (!P) return;
    let lead = -Infinity; for (const c of cars) if (!c.isPlayer && (c.prog || 0) > lead) lead = c.prog || 0;
    const L = TRACK.length || 1;
    nd.gapM = (lead - (P.prog || 0)) * L;           // > 0: metres behind the leading rival; < 0: the player leads
    nd.leading = nd.gapM < 0;
    nd.k = P.finished ? 0 : Math.max(0, Math.min(1, (nd.gapM - NIT_GAP0) / (NIT_GAP1 - NIT_GAP0)));
    const pt = trackQuery(P.x, P.z).t;
    for (const n of nitros) { // a catch-up can the player has driven past (or ignored for 25 s) goes away
      if (!n.bonus || !n.active) continue;
      n.life -= dt;
      const d = n.t - pt, behind = (d - Math.floor(d)) * L > L - 40;
      if (n.life <= 0 || behind) { n.active = false; n.mesh.visible = false; }
    }
    if (nd.k <= 0 || P.nitro >= 3 || P.finished) { nd.bonusT = Math.max(nd.bonusT, 4); return; }
    nd.bonusT -= dt;
    if (nd.bonusT > 0) return;
    nd.bonusT = 14 - 9 * nd.k;
    const n = nitros.find(m => m.bonus && !m.active);
    if (!n) return;
    for (let k = 0; k < 16; k++) {
      const t = pt + (70 + 80 * Math.random()) / L, lat = (Math.random() * 2 - 1) * 3;
      if (nitClean(n, t, lat)) { nitPlace(n, t, lat); n.active = true; n.mesh.visible = true; n.pop = 0; n.life = 25; return; }
    }
  }
  upd.push((dt, time) => {
    for (const n of nitros) {
      if (n.exclT > 0) n.exclT -= dt;
      if (!n.active) {
        if (n.bonus) continue; // v6.5: placed by the director, not on a timer
        n.timer -= dt;
        if (n.timer <= 0) { nitRelocate(n); n.active = true; n.mesh.visible = true; n.pop = 0; }
        continue;
      }
      if (n.pop < 1) { n.pop = Math.min(1, n.pop + dt * 2.5); const k = 0.2 + 0.8 * n.pop; n.mesh.scale.set(k, k, k); }
      n.mesh.rotation.y += dt * 2.2;
      n.mesh.position.y = n.y + 0.35 * Math.sin(time * 2.2 + n.ph);
    }
  });
  function collectNitro(car, cars) { // cars (optional): the field, to find who is chasing the taker
    for (const n of nitros) {
      if (!n.active) continue;
      if (n.excl === car && n.exclT > 0) continue; // the car that took this canister's last copy
      if (n.bonus && !car.isPlayer) continue;      // v6.5: catch-up canisters are the player's
      if (Math.hypot(car.x - n.x, car.z - n.z) < 3.5 && Math.abs(car.y - n.y) < 5) {
        n.active = false; n.mesh.visible = false;
        if (n.bonus) return 'bonus';
        // v6.13: the leader waits a little longer for canisters to come back (2.2 s); a player far behind waits less
        n.timer = nd.player && nd.leading ? NIT_LEAD_RESPAWN : NIT_RESPAWN - 0.9 * nd.k;
        n.excl = car; n.exclT = NIT_EXCL + NIT_RESPAWN;
        n.chasers = cars ? cars.filter(c => c !== car && (c.prog || 0) < (car.prog || 0)) : null;
        return true;
      }
    }
    return false;
  }
  function resetNitros() { // every race starts with the layout's canisters
    nd.bonusT = 6; nd.k = 0; nd.gapM = 0; nd.leading = false;
    for (const n of nitros) {
      if (n.bonus) { n.active = false; n.mesh.visible = false; n.life = 0; continue; }
      n.active = true; n.timer = 0; n.chasers = null; n.excl = null; n.exclT = 0; n.pop = 1;
      n.mesh.visible = true; n.mesh.scale.set(1, 1, 1);
      nitPlace(n, n.home[0], n.home[1]);
    }
  }

  // ---- landmarks (defined in landmarks.js) ----
  const lm = (typeof buildLandmarks === 'function') ? buildLandmarks(themeId, root) : null;
  const all = own.slice();
  if (lm && Array.isArray(lm.colliders)) for (const c of lm.colliders) all.push(c);
  // ---- v6: the registered scene's own builder (scenery, creatures, scene hazards) ----
  const sdef = WORLD_SCENES[themeId];
  let sx = null;
  if (sdef && typeof sdef.build === 'function') {
    const t0 = performance.now();
    try {
      sx = sdef.build(root, { scene, theme: th, layout: LAY, TRACK, trackSample, trackQuery, groundHeight, surfaceAt,
        obstacles, zones, nitros, glowTex: world_glowTex, canvas: world_canvas, tex: world_tex, strip: world_strip, polyOff: world_polyOff }) || null;
    } catch (e) { console.error('scene build failed: ' + themeId, e); sx = null; }
    if (sx) sx.buildMs = performance.now() - t0;
    if (sx && Array.isArray(sx.colliders)) for (const c of sx.colliders) all.push(c);
  }
  world_buildGrid(all);
  const myGrid = world_grid;
  if (dome) upd.push((dt, time, f) => { if (f) dome.position.set(f.x, 0, f.z); });

  let disposed = false;
  function dispose() {
    if (disposed) return; disposed = true;
    if (sx && sx.dispose) { try { sx.dispose(); } catch (e) { /* ignore */ } }
    scene.remove(root);
    root.traverse(o => {
      if (o.geometry && !o.isSprite) o.geometry.dispose();
      const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of ms) {
        for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); }
        m.dispose();
      }
      if (o.isInstancedMesh && o.dispose) o.dispose();
    });
    for (const l of lights) { scene.remove(l); if (l.shadow && l.shadow.map) l.shadow.map.dispose(); if (l.dispose) l.dispose(); }
    lights.length = 0;
    scene.fog = null;
    if (world_grid === myGrid) { world_grid = null; world_moving = []; world_cq.length = 0; }
  }

  return {
    obstacles, zones, nitros, collectNitro, resetNitros, nitroDirector, nitroState: nd, theme: themeId, root, dispose, sceneX: sx,
    update(dt, time, focus) {
      for (const u of upd) u(dt, time, focus); if (lm && lm.update) lm.update(dt, time);
      if (sx && sx.update) { try { sx.update(dt, time, focus); } catch (e) { if (!sx._err) { sx._err = 1; console.error('scene update failed', e); } } }
    },
    // v6: race-time scene hazards (e.g. undersea tentacles). Called by main each race step with the cars and an fx helper.
    sceneStep(dt, cars, fx) {
      if (sx && sx.step) { try { sx.step(dt, cars, fx); } catch (e) { if (!sx._serr) { sx._serr = 1; console.error('scene step failed', e); } } }
    },
    resetScene() { if (sx && sx.reset) { try { sx.reset(); } catch (e) { /* ignore */ } } }
  };
}
