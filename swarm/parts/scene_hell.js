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
// round 6: three stretches, each ending in a place where a leader must slow down: the caldera plunge into the
// hairpin-A braking zone, leg 2 (past its nitro pad) into hairpin B, and the run from the bone bridge to the bend before the line.
// round 7: they are no longer the only places the demon exists - they are the KILLING FLOORS where it presses hardest.
const SCHEL_DEMON = [[0.250, 0.408], [0.482, 0.556], [0.865, 0.978]];
// a fourth killing floor, open from ENRAGED: out of the bend after the lava bridge into the tight left at t 0.765
const SCHEL_DEMON4 = [0.700, 0.782];
// round 7 (user: "The leading punishment in hell is totally a bug. I didn't accelerate for almost five seconds but got no
// punishment. Make it so that once you are the first one, you are always caught by the demon, and if you don't accelerate
// in three seconds, you are immediately thrown."). Three rules changed:
//   1. The demon is PERMANENTLY on whoever is 1st, anywhere on the track. There is no longer any stretch where nothing
//      hunts the leader. When the lead changes the demon changes target; the old leader is released.
//   2. Three seconds without the throttle while leading and it is on you, wherever you are (SCHEL_LIFT).
//   3. It flies a little FASTER than a car's road top speed (50 m/s), so a leader who merely drives well is run down in
//      the end. Nitro (80 m/s) is the only thing that actually breaks a chase.
// round 8 (user: "Make the demon just drag the first car, make it slower. Don't even throw it, delete all the throw the
// car into the air."): it no longer lifts, carries or drops anything. It latches on and hauls the car back (SCHEL_DRAG).
// The old "speed > 8" fairness guard is gone: it meant a car that stopped could not be grabbed, so slowing down was the
// perfect defence. Only guards that protect a car which genuinely cannot react remain (held, stunned, respawning,
// airborne, just landed).
// band: beyond this gap it flies faster, so it never drops out of sight (it can never grab from out there).
// cornerK: it flies the short way across a bend (chord, not arc), so along the road it gains about (1 + cornerK / radius).
// shield: how long a spent nitro CHARGE holds the demon off. Only a charge counts - the six nitro PADS a lap set
// car.nitroT too, and while they did, a leader got eighteen free escapes a race and could not be caught at all.
const SCHEL_DT = { band: 40, bandK: 0.5, cornerK: 10, warnD: 16, vcap: 64, lead: 0.6, recover: 3.0, recoverGap: 40, nitroEdge: 12, shield: 2.0 };
// THE DIAL: how many demon drags end the PLAYER's race. round 8 (user: "Make the demon just drag the first car, make it
// slower. Don't even throw it") - the demon no longer ends anybody's race, so this is OFF (0). Set it to 3 (or whatever)
// to bring back a race-ending limit. Rivals never fail out of the race whatever this says.
let SCHEL_CRUSH_FAIL = 0;
// round 8: the demon LATCHES ON instead of lifting the car. No car ever leaves the ground because of the demon, and it
// never takes control of one: steering, brake and throttle all keep working, the car is simply hauled back.
//   cap  = the top speed while dragged, as a fraction of the car's normal road top speed (50 m/s). Gentle at
//          HUNTED (52%) and brutal at DAMNED (32%): the escalation does the work, not tier 1.
//   time = how long it holds on before it has to let go (a driver with no charge is never dragged forever)
//   tug  = the speed left the instant it bites (the lurch), pull = how hard it hauls back (m/s^2)
//   cool = how long before it can latch again, squat = how far the car's body visibly sags while it is on
//   bite = nitro charges the talons tear out as they go in. Nitro is still the only escape, but LEADING now burns your
//          supply: shaking it off costs a charge you then do not have for the next one.
const SCHEL_DRAG = { tug: 0.62, pull: 26, cool: 1.2, bite: 1, squat: 0.86 };
// the lift-off rule. The timer runs only for the car the demon is on, pauses (without resetting) while that car cannot
// react, and resets the instant the throttle is held again. warn = when the countdown chip starts, shriek = the last call.
const SCHEL_LIFT = { time: 3.0, warn: 1.5, shriek: 2.1, arm: 5 };
// A permanent chase fires messages constantly, and six of them overlapping hid the road. Every demon toast now goes
// through say(): at most one on screen (a toast lives 1.25 s), and the same line never repeats inside `repeat` seconds.
// The warnings themselves were deleted outright - the HUNTED chip and the TAKEN IN / DRAGGED countdown already say it.
const SCHEL_SAY = { gap: 1.6, repeat: 10 };
// the DAMNATION ladder: a meter that fills while a car is 1st and drains much faster when it is not. Four named tiers,
// each adding a DIFFERENT punishment. Being dragged knocks the meter back, so getting caught is also a small relief.
const SCHEL_DAMN = {
  fill: 1 / 32,        // full after 32 s of leading
  drain: 1 / 9,        // 4.4x faster the other way: full -> empty in 9 s of not leading
  crushDrop: 0.18,     // the meter lost to a drag. At 0.55 it cost two tiers, and with a permanent chase the
                       // ladder never left HUNTED: nobody ever saw MARKED, ENRAGED or DAMNED.
  up: [0.02, 0.33, 0.62, 0.88],   // entry thresholds for tiers 1..4
  hyst: 0.05,                      // a tier is left this far below its own entry
  names: ['WATCHED', 'HUNTED', 'MARKED', 'ENRAGED', 'DAMNED'],
  cols: ['#c0a090', '#ffd060', '#ff9a30', '#ff5a20', '#ff2010'],
  msg: ['HELL LOSES INTEREST', 'HUNTED · A DEMON IS ON THE LEADER', 'MARKED · THE GEYSERS NOW WAIT FOR YOU',
    'ENRAGED · IT ENTERS CLOSER, A FOURTH KILLING FLOOR OPENS', 'DAMNED · A SECOND DEMON, AND IT LEAVES YOU BURNING']
};
// per-tier demon tuning. vd = flight speed (m/s), start = how far behind it enters, grabD / hold = the grab, press = extra
// speed on a killing floor, g4 = the fourth floor is open, two = a second demon joins from the other side.
// The flight speed is capped at SCHEL_DT.vcap = 64 m/s, well under a car's 80 m/s nitro, so nitro always escapes.
const SCHEL_TIERS = [
  { vd: 0, start: 0, grabD: 0, hold: 9, press: 0, g4: 0, two: 0, cap: 0.5, time: 0 },        // 0 WATCHED: not leading, no demon
  { vd: 52, start: 30, grabD: 6.0, hold: 1.00, press: 3, g4: 0, two: 0, cap: 0.52, time: 3.0 },  // 1 HUNTED
  { vd: 53, start: 26, grabD: 6.0, hold: 1.00, press: 3, g4: 0, two: 0, cap: 0.50, time: 3.2 },  // 2 MARKED  (+ aimed geysers)
  { vd: 56, start: 18, grabD: 6.5, hold: 0.90, press: 5, g4: 1, two: 0, cap: 0.38, time: 4.5 },  // 3 ENRAGED (+ closer, faster, 4th floor)
  { vd: 58, start: 13, grabD: 7.0, hold: 0.85, press: 6, g4: 1, two: 1, cap: 0.32, time: 5.5 }   // 4 DAMNED  (+ a second demon, and it leaves the car burning)
];
// v6.12 (user: "every time I come out from the lava ... directly be able to run, not stuck there"):
// climbing out costs the sink and the lost speed, nothing more - no frozen seconds, and it rolls away at 18 m/s.
const SCHEL_BACK = { freeze: 0, roll: 18 };
const SCHEL_ROADCAP = 50;   // a car's normal road top speed (VEH_MAX_ROAD), the drag cap is a fraction of it
// half-width of solid ground at track position t inside bridge bi (funnels at both ends, the bridge deck in between)
function scHel_brW(bi, t, L, hw) {
  const b = SCHEL_BRIDGES[bi], a = (t - b[0]) * L / SCHEL_FUN_IN, e = (b[1] - t) * L / SCHEL_FUN_OUT, k = Math.max(0, 1 - Math.min(a, e));
  return SCHEL_BR_HW + (hw - SCHEL_BR_HW) * Math.min(1, k);
}
function scHel_inBridge(t, pad) { for (let i = 0; i < SCHEL_BRIDGES.length; i++) { const b = SCHEL_BRIDGES[i]; if (t >= b[0] - (pad || 0) && t <= b[1]) return i; } return -1; }
// inside one of the demon's killing floors: the gore is three times as thick there, so the stretches read as killing
// floors before anything happens on them (free foreshadowing for the hunt)
function scHel_hotT(t) {
  for (const g of SCHEL_DEMON) if (t >= g[0] - 0.02 && t <= g[1] + 0.01) return true;
  return t >= SCHEL_DEMON4[0] - 0.02 && t <= SCHEL_DEMON4[1] + 0.01;
}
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

// ---------- round 7 (user: "generate more corpse and bloods and some 断肢 in hell"): severed limbs, roadside dead, blood ----------
// Low-poly and stylised, dark crimson, lit by the scene's fire - readable in the half-second you get at 80 m/s, with no
// attempt at viscera detail. Each prefab is merged once and drawn as ONE InstancedMesh.
function scHel_gibStump(parts, x, y, z, r, rx) { // a torn end: dark meat with a pale bone core
  parts.push({ g: new THREE.SphereGeometry(r, 6, 4), m: scHel_m4(x, y, z, rx || 0, 0, 0, 1, 0.6, 1), c: 0x5a0a06 });
  parts.push({ g: new THREE.CylinderGeometry(r * 0.3, r * 0.3, r * 0.95, 4), m: scHel_m4(x, y, z, rx || 0, 0, 0), c: SCHEL_BONE });
}
function scHel_armGeo() {
  // a severed arm lying along +z (about 1.5 m), torn off at the shoulder, in its own smear of blood.
  // Kept deliberately cheap (about 110 triangles): it is scattered by the dozen and only ever seen for half a second.
  const parts = [], sk = SCHEL_SKIN, rt = SCHEL_ROT;
  parts.push({ g: new THREE.CircleGeometry(0.62, 7), m: scHel_m4(0, 0.012, 0, -Math.PI / 2, 0.4, 0, 1, 1, 1.7), c: 0x3a0303 });
  parts.push({ g: new THREE.CylinderGeometry(0.105, 0.125, 0.56, 5), m: scHel_m4(0, 0.12, -0.42, Math.PI / 2, 0, 0), c: sk });
  parts.push({ g: new THREE.CylinderGeometry(0.085, 0.1, 0.56, 5), m: scHel_m4(0.05, 0.1, 0.14, Math.PI / 2, 0.12, 0), c: rt });
  parts.push({ g: new THREE.BoxGeometry(0.2, 0.18, 0.2), m: scHel_m4(0.02, 0.11, -0.13, 0, 0.3, 0), c: sk });            // elbow
  parts.push({ g: new THREE.BoxGeometry(0.15, 0.07, 0.22), m: scHel_m4(0.1, 0.09, 0.49, 0, 0.25, 0), c: rt });           // hand
  parts.push({ g: new THREE.BoxGeometry(0.17, 0.045, 0.15), m: scHel_m4(0.11, 0.085, 0.64, 0.2, 0.15, 0), c: rt });      // splayed fingers
  parts.push({ g: new THREE.BoxGeometry(0.034, 0.034, 0.1), m: scHel_m4(0.19, 0.085, 0.52, 0, 0.9, 0), c: rt });         // thumb
  parts.push({ g: new THREE.BoxGeometry(0.24, 0.2, 0.12), m: scHel_m4(0, 0.13, -0.72, 0, 0.2, 0), c: 0x5a0a06 });        // the torn end
  parts.push({ g: new THREE.CylinderGeometry(0.038, 0.038, 0.13, 4), m: scHel_m4(0, 0.13, -0.74, Math.PI / 2, 0, 0), c: SCHEL_BONE });
  parts.push({ g: new THREE.BoxGeometry(0.09, 0.02, 0.45), m: scHel_m4(0.01, 0.024, -1.0, 0, 0.18, 0), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_legGeo() {
  // a severed leg lying along +z (about 1.8 m), torn off at the hip
  const parts = [], sk = SCHEL_SKIN, rt = SCHEL_ROT;
  parts.push({ g: new THREE.CircleGeometry(0.8, 7), m: scHel_m4(0, 0.012, 0, -Math.PI / 2, -0.3, 0, 1, 1, 1.6), c: 0x3a0303 });
  parts.push({ g: new THREE.CylinderGeometry(0.14, 0.18, 0.72, 5), m: scHel_m4(0, 0.17, -0.48, Math.PI / 2, 0, 0), c: sk });
  parts.push({ g: new THREE.BoxGeometry(0.26, 0.26, 0.24), m: scHel_m4(-0.02, 0.15, -0.08, 0, 0.3, 0), c: sk });         // knee
  parts.push({ g: new THREE.CylinderGeometry(0.1, 0.135, 0.68, 5), m: scHel_m4(-0.06, 0.13, 0.3, Math.PI / 2, -0.1, 0), c: rt });
  parts.push({ g: new THREE.BoxGeometry(0.16, 0.12, 0.3), m: scHel_m4(-0.09, 0.1, 0.74, -0.25, -0.12, 0), c: rt });      // foot
  parts.push({ g: new THREE.BoxGeometry(0.34, 0.3, 0.14), m: scHel_m4(0, 0.18, -0.86, 0, 0.15, 0), c: 0x5a0a06 });       // the torn end
  parts.push({ g: new THREE.CylinderGeometry(0.055, 0.055, 0.15, 4), m: scHel_m4(0, 0.18, -0.88, Math.PI / 2, 0, 0), c: SCHEL_BONE });
  parts.push({ g: new THREE.BoxGeometry(0.03, 0.02, 0.5), m: scHel_m4(0.09, 0.024, -0.3, 0, 0.2, 0), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_ribsGeo() {
  // a ripped-open ribcage with a length of spine (about 1.1 m), lying on its side. Flat boxes, not tori: a torus arc
  // costs 54 triangles each and this prefab is instanced dozens of times.
  const parts = [];
  parts.push({ g: new THREE.CircleGeometry(0.85, 8), m: scHel_m4(0, 0.012, 0, -Math.PI / 2, 0, 0, 1.3, 1, 1), c: 0x3a0303 });
  parts.push({ g: new THREE.CylinderGeometry(0.075, 0.09, 0.95, 4), m: scHel_m4(0, 0.17, 0, Math.PI / 2, 0, 0), c: SCHEL_BONE });
  for (let k = 0; k < 4; k++) {
    const z = -0.33 + k * 0.22, w = 0.42 - 0.05 * Math.abs(k - 1.5);
    for (const sx of [-1, 1]) {
      parts.push({ g: new THREE.BoxGeometry(0.05, 0.3, 0.05), m: scHel_m4(sx * w * 0.5, 0.26, z, 0, 0, sx * 0.85), c: k % 2 ? SCHEL_BONE : 0xd8c8a4 });
      parts.push({ g: new THREE.BoxGeometry(0.05, 0.05, 0.05), m: scHel_m4(sx * w, 0.12, z, 0, 0, 0, 1, 1, 1), c: SCHEL_BONE });
    }
  }
  parts.push({ g: new THREE.BoxGeometry(0.3, 0.16, 0.42), m: scHel_m4(0.04, 0.12, 0.06, 0.1, 0.2, 0), c: 0x5a0a06 });
  parts.push({ g: new THREE.BoxGeometry(0.26, 0.14, 0.2), m: scHel_m4(-0.12, 0.1, 0.3, 0, 0.4, 0), c: 0x6e1008 });
  parts.push({ g: new THREE.BoxGeometry(0.05, 0.02, 0.5), m: scHel_m4(0.2, 0.022, 0.4, 0, 0.3, 0), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_deadGeo() {
  // a body on a short spike (about 3.3 m): the roadside dead. Laid on its side it also serves as a corpse slumped on the rocks.
  const parts = [];
  parts.push({ g: new THREE.CylinderGeometry(0.055, 0.13, 3.0, 5), m: scHel_m4(0, 1.5, 0), c: 0x241a16 });
  parts.push({ g: new THREE.ConeGeometry(0.055, 0.35, 5), m: scHel_m4(0, 3.1, 0), c: 0x6a1010 });
  scHel_corpseParts(parts, scHel_m4(0, 2.95, 0.04, 0, 0.35, 0.08, 1, 1.02, 1));
  for (let k = 0; k < 3; k++) parts.push({ g: new THREE.BoxGeometry(0.045, 1.0 + k * 0.45, 0.02), m: scHel_m4(0.05 - k * 0.04, 1.7 - k * 0.2, 0.09 + k * 0.02), c: SCHEL_BLOOD });
  parts.push({ g: new THREE.CircleGeometry(0.85, 9), m: scHel_m4(0, 0.03, 0, -Math.PI / 2, 0, 0, 1, 1, 1.3), c: SCHEL_BLOOD });
  return scHel_merge(parts);
}
function scHel_splatGeo() {
  // the mark the demon leaves where it bites a car: a blood pool with two talon drag gouges running out of it (along +z)
  const parts = [];
  const g0 = new THREE.CircleGeometry(1, 16), pa = g0.attributes.position;
  for (let i = 1; i < pa.count; i++) { const k = 0.55 + 0.75 * Math.abs(Math.sin(i * 2.3) * Math.sin(i * 0.9)); pa.setX(i, pa.getX(i) * k); pa.setY(i, pa.getY(i) * k); }
  g0.rotateX(-Math.PI / 2);
  parts.push({ g: g0, m: scHel_m4(0, 0, 0, 0, 0, 0, 2.6, 1, 2.0), c: 0x4a0202 });
  for (const sx of [-1.1, -0.45, 0.45, 1.1]) parts.push({ g: new THREE.PlaneGeometry(0.28, 4.6).rotateX(-Math.PI / 2), m: scHel_m4(sx, 0.004, 2.6 + Math.abs(sx) * 0.3, 0, sx * 0.05, 0), c: 0x300101 });
  for (let k = 0; k < 7; k++) { const a = k * 1.4, r = 2.4 + (k % 3) * 1.1; parts.push({ g: new THREE.CircleGeometry(0.2 + (k % 2) * 0.16, 7).rotateX(-Math.PI / 2), m: scHel_m4(Math.cos(a) * r * 0.8, 0.003, Math.sin(a) * r), c: 0x3a0202 }); }
  return scHel_merge(parts);
}

// ---------- build ----------
function scHel_build(root, api) {
  const R = scHel_rng(666), TR = api.TRACK, L = TR.length, hw = TR.halfWidth;
  const upd = [], colliders = [];
  // round 7: the damnation ladder, shared between the geysers (MARKED aims them) and the demon (every other tier).
  // Written by damnStep, which runs first in step(). `hunted` is true while the demon is actually closing on the marked
  // car, so a geyser never stacks a second punishment on top of a chase that is already happening.
  const DAMN = { car: null, tier: 0, meter: 0, hunted: false, msgT: 0 };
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
    // round 7: more of them, and the ones marked `1` lean right out over the verge inside the killing floors, so a body
    // swings over the road edge about 5 m up (well clear of a car) instead of standing back in the dark
    const spots = [[0.050, 1, 0], [0.160, -1, 0], [0.232, 1, 0], [0.315, -1, 0], [0.480, -1, 0], [0.615, 1, 0], [0.690, -1, 0],
      [0.785, 1, 0], [0.905, -1, 0], [0.975, -1, 0],
      [0.296, -1, 1], [0.386, -1, 1], [0.534, -1, 1], [0.752, -1, 1], [0.884, 1, 1], [0.920, -1, 1]];
    const M = [];
    for (const [t, sd, close] of spots) {
      const p = scHel_at(api, t, sd * (hw + (close ? 5.0 : 6.5)));
      if (!clearOfRoad(p.x, p.z, hw + (close ? 4.2 : 5)) || !free(p.x, p.z, close ? 1.4 : 2)) continue;
      const y = Math.min(scHel_terrY(p.x, p.z), p.y + 0.3) - 0.3;
      // local -x must point at the road: lateral direction toward the road is -sd
      const yaw = p.yaw + (sd > 0 ? Math.PI : 0);
      M.push(scHel_m4(p.x, y, p.z, 0, yaw, close ? 0.09 + R() * 0.06 : 0));
      colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 1.4, top: y + 13 });
      const tip = scHel_at(api, t, sd * (hw + (close ? 0.6 : 1.4)));
      chains.push({ x: tip.x, z: tip.z, y: y + (close ? 11.2 : 12.0), n: (close ? 4 : 6) + (R() * 3 | 0), hang: M.length % 3 === 1 ? 'cage' : 'body', yaw: p.yaw + R() * 3 });
      reserve.push([p.x, p.z, close ? 2 : 3]);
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
    // round 7: far more of it, and closer - pools along the shoulder and rivulets running off the rock toward the lava,
    // three times as thick on the demon's killing floors. Entry = [x, z, halfX, halfZ?, yaw?]; same mesh, no new draw call.
    for (let i = 0; i < 2000 && bloodPools.length < 360; i++) {
      const t = R(), hot = scHel_hotT(t);
      if (!hot && R() > 0.34) continue;
      const sd = R() < 0.5 ? -1 : 1, riv = R() < 0.42;
      const lat = sd * (hw + 1.4 + R() * (riv ? 3.4 : 5.0));
      const p = scHel_at(api, t, lat);
      if (!clearOfRoad(p.x, p.z, hw + 1.3)) continue;
      if (riv) { const yaw = Math.atan2(-p.dz * sd, p.dx * sd); bloodPools.push([p.x, p.z, 0.22 + R() * 0.2, 1.8 + R() * 4.2, yaw]); }
      else bloodPools.push([p.x, p.z, 0.7 + R() * 1.6]);
    }
    const pg = new THREE.CircleGeometry(1, 12), pa = pg.attributes.position;
    for (let i = 1; i < pa.count; i++) { const k = 0.7 + 0.5 * Math.sin(i * 2.7) * Math.sin(i * 1.3); pa.setX(i, pa.getX(i) * k); pa.setY(i, pa.getY(i) * k); }
    pg.rotateX(-Math.PI / 2);
    const poolMat = world_polyOff(new THREE.MeshStandardMaterial({ color: 0x2e0202, roughness: 0.12, metalness: 0.35, emissive: 0x120000 }), 2);
    const pools = new THREE.InstancedMesh(pg, poolMat, bloodPools.length);
    bloodPools.forEach((b, i) => pools.setMatrixAt(i, scHel_m4(b[0], scHel_terrY(b[0], b[1]) + 0.07, b[1], 0, b[4] != null ? b[4] : R() * 6, 0, b[2], 1, b[3] != null ? b[3] : b[2] * (0.6 + R() * 0.5))));
    root.add(pools);
    // blood on the road: under the hanging bodies, smeared along the edges, drag marks
    const bt = scHel_bloodTex(api), geos = [];
    for (const t of gantryT) geos.push(api.strip(t - 7 / L, t + 7 / L, -9, 9, 0.1, 6, 18));
    for (const [t0, t1] of [[0.02, 0.06], [0.205, 0.235], [0.30, 0.335], [0.70, 0.74], [0.875, 0.90], [0.925, 0.955]]) {
      geos.push(api.strip(t0, t1, -hw, -hw + 3, 0.1, Math.ceil((t1 - t0) * L / 3), 12));
      geos.push(api.strip(t0 + 0.004, t1 - 0.002, hw - 3, hw, 0.1, Math.ceil((t1 - t0) * L / 3), 12));
    }
    // round 7: blood-slicked patches and drag smears on the road itself, heaviest on the killing floors. VISUAL ONLY -
    // the road surface and its grip are untouched. Every range is clear of the nitro pads (t 0.060 0.140 0.350 0.498
    // 0.790 0.955), the geyser warnings (0.245 0.457 0.745), the jump crests (0.190 0.845) and the lava bridge.
    for (const [t0, t1, l0, l1] of [
      [0.262, 0.296, -hw, 1], [0.310, 0.342, -2, hw], [0.362, 0.396, -hw + 1, 4],
      [0.506, 0.540, -5, hw], [0.712, 0.738, -hw, 2], [0.756, 0.782, -1, hw],
      [0.872, 0.902, -hw, 3], [0.908, 0.944, -4, hw], [0.100, 0.128, -hw, -2], [0.600, 0.624, 2, hw]]) {
      geos.push(api.strip(t0, t1, l0, l1, 0.1, Math.max(4, Math.ceil((t1 - t0) * L / 3.5)), Math.round(l1 - l0)));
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
      geysers.push({ t, geos, decal, dm, col, core, cm, km, li: 1, x: 0, y: 0, z: 0, st: 'idle', timer: 0, aim: 0, hit: new Set(), gi });
    });
    const place = (G, aimLat) => {
      // round 7 MARKED: an aimed geyser opens in the lane the marked car is actually in; otherwise a random lane.
      if (aimLat == null) G.li = (R() * 3) | 0;
      else { let b = 0; for (let i = 1; i < 3; i++) if (Math.abs(SCHEL_GEYSER_LANE[i] * hw - aimLat) < Math.abs(SCHEL_GEYSER_LANE[b] * hw - aimLat)) b = i; G.li = b; }
      const p = scHel_at(api, G.t, SCHEL_GEYSER_LANE[G.li] * hw);
      G.x = p.x; G.y = p.y; G.z = p.z;
      G.decal.geometry = G.geos[G.li];
      G.col.position.set(p.x, p.y, p.z); G.core.position.set(p.x, p.y, p.z);
    };
    const resetAll = () => {
      geysers.forEach((G, i) => { G.st = 'idle'; G.timer = 2.5 + i * 1.4 + R() * 1.5; G.aim = 0; G.hit.clear(); G.dm.opacity = 0; G.col.visible = G.core.visible = false; place(G); });
    };
    resetAll();
    scHel_build.reset = resetAll;
    // advance every geyser by dt. cars/fx only in a race step
    const advance = (dt, cars, fx) => {
      const pl = fx ? fx.player : null;
      const M = fx && DAMN.tier >= 2 && DAMN.car && !DAMN.hunted ? DAMN.car : null;  // MARKED: the geysers wait for this car
      let mq = null;
      if (M) { mq = api.trackQuery(M.x, M.z); DAMN.msgT = Math.max(0, DAMN.msgT - dt); }
      for (const G of geysers) {
        G.timer -= dt;
        if (G.aim > 0) G.aim -= dt;
        // MARKED: instead of running on its own clock, a geyser in front of the marked car times itself to erupt as that
        // car arrives. The warning window is unchanged (SCHEL_WARN = 1.2 s of flashing cracks), so it is still dodgeable.
        if (M && G.st === 'idle' && G.aim <= 0) {
          let d = G.t - mq.t; if (d < -0.5) d += 1; if (d > 0.5) d -= 1;
          const eta = d * L / Math.max(14, M.speed);
          if (d > 0 && eta <= SCHEL_WARN + 0.1 && eta > SCHEL_WARN - 0.3) {
            G.st = 'warn'; G.timer = SCHEL_WARN; G.aim = 9; place(G, mq.lateral);
            if (pl && Math.hypot(pl.x - G.x, pl.z - G.z) < 200) fx.cue('hel_rumble');
            if (M.isPlayer && DAMN.msgT <= 0) { DAMN.msgT = 14; say(fx, 'mark', 'MARKED: THE GROUND OPENS FOR YOU', '#ff9a30', 1); }
            continue;
          }
        }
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
  const dEyeMat = new THREE.MeshBasicMaterial({ color: 0xffd040 });
  // one flyer: body + legs + two wings + burning eyes + a red halo so it reads through the fog. The DAMNED tier adds a
  // second one from the other side; it shares every geometry and material, and costs no draw calls while it is hidden.
  const mkDemon = () => {
    const g = new THREE.Group(), inner = new THREE.Group(); g.rotation.order = 'YXZ'; g.visible = false;
    const body = new THREE.Mesh(DG.body, dMat), legs = new THREE.Mesh(DG.legs, dMat); legs.position.y = -1.05;
    const wR = new THREE.Mesh(DG.wing, dMat), wL = new THREE.Mesh(DG.wing, dMat);
    wR.position.set(0.75, 1.3, -0.35); wL.position.set(-0.75, 1.3, -0.35); wL.scale.x = -1;
    body.castShadow = wR.castShadow = wL.castShadow = true;
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), dEyeMat); e.position.set(sx * 0.2, 2.02, 0.8); inner.add(e); }
    inner.add(body, legs, wR, wL); inner.scale.setScalar(1.15);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff2a10, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.set(16, 12, 1); halo.position.set(0, 1, -1.5);
    g.add(inner, halo); root.add(g);
    return { g, legs, wR, wL, halo, pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
  };
  const demon = mkDemon(), demon2 = mkDemon();
  demon2.halo.material = new THREE.SpriteMaterial({ map: glowTex, color: 0xff6a10, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending });
  const D = { st: 'off', timer: 0, meter: 0, idx: -1, T: null, cd: 0, crush: 0, wingT: 0, bar: -1, damBar: -1, leaveT: 0, P: null,
    gap: 99, gap2: 99, sd2: 0, two: false, switchT: 0, noGrab: 0, lift: 0, liftBar: -1, liftWarn: 0,
    dragT: 0, dragMax: 0, dragTotal: 0, liftLatch: false,
    pos: new THREE.Vector3(), from: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, pitch: 0, lastStep: -1 };
  let squat = null;      // the car's visible squat while it is being dragged (restored on release)
  const sink = new Map();
  // round 5 (user: "implement the demon chasing on the first car"): the demon hunts whoever LEADS the race.
  // round 7 re-targeting rule: the demon is on whoever is 1st, always. When the lead changes it switches target (after
  // SCHEL_DT.lead seconds, so two cars swapping places don't make it flicker) and re-enters behind the new leader.
  // It only lets go when that car finishes or fails. Mid-bite it finishes the job first (there is no carry or drop
  // any more: round 7 replaced the throw with the drag, user: "don't even throw it").
  const crushBy = new Map();                                            // rivals' crush counts (the player's is D.crush)
  const dam = new Map(), tierC = new Map(), liftT = new Map(), airM = new Map(), nitroPrev = new Map(), shieldM = new Map();
  // a spent CHARGE (car.nitro went down), not a nitro pad, is what holds the demon off
  const shielded = (c) => (shieldM.get(c) || 0) > 0;
  const airOf = (c) => { const v = airM.get(c); return v == null ? 9 : v; };
  const damOf = (c) => dam.get(c) || 0;
  const tierOf = (c) => tierC.get(c) || 0;
  const tuneOf = (c) => SCHEL_TIERS[Math.max(1, tierOf(c))];
  const nameOf = (c) => c.isPlayer ? 'PLAYER' : (c.name || 'RIVAL');
  const leaderOf = (cars) => {
    let L = null;
    for (const c of cars) if (c.place === 1 && !c.finished && !c.failed) { L = c; break; }
    if (!L) for (const c of cars) if (!c.finished && !c.failed && (!L || (c.prog || 0) > (L.prog || 0))) L = c;
    return L;
  };
  // the killing floors: where the demon presses hardest. The fourth one opens at ENRAGED.
  const floorOf = (c) => {
    const q = api.trackQuery(c.x, c.z);
    let si = -1;
    for (let i = 0; i < SCHEL_DEMON.length; i++) if (q.t >= SCHEL_DEMON[i][0] && q.t <= SCHEL_DEMON[i][1]) si = i;
    if (si < 0 && tierOf(c) >= 3 && q.t >= SCHEL_DEMON4[0] && q.t <= SCHEL_DEMON4[1]) si = 3;
    return { q, si };
  };
  // only the guards that protect a car which genuinely CANNOT react. The old `speed > 8` floor is gone on purpose:
  // slowing down used to be the perfect defence, which was exactly backwards.
  const isBlocked = (c) => !!(c.held || c.stun > 0 || c.penaltyT > 0 || c.ghostT > 0 || c.finished || c.failed || sink.has(c));
  const nearP = (fx, c) => { const P = fx.player; return !!P && (c === P || Math.hypot(P.x - c.x, P.z - c.z) < 160); };
  const showMeter = (fx) => {
    const b = Math.round(D.meter * 10), m = Math.max(0, Math.round(Math.min(D.gap, D.two ? D.gap2 : 1e9) || 0));
    const key = b + ':' + m + (D.two ? 'x2' : '') + (D.T ? nameOf(D.T) : '');
    if (key === D.bar) return; D.bar = key;
    const bars = '■'.repeat(b) + '□'.repeat(10 - b), col = b >= 8 ? '#ff3020' : b >= 5 ? '#ff9a30' : '#ffd060';
    const two = D.two ? '×2 ' : '';
    fx.status('demon', D.T && D.T.isPlayer ? 'DEMON ' + two + m + ' m BEHIND ' + bars : 'DEMON ' + two + '▸ ' + nameOf(D.T) + ' ' + m + ' m ' + bars, col);
  };
  // the damnation chip: whoever Hell is working on right now, with the tier named in words
  const showDamn = (fx, lead) => {
    const P = fx.player, C = (damOf(P) > 0.004 || !lead) ? P : lead;
    const v = damOf(C), tr = tierOf(C), b = Math.round(v * 10);
    const txt = '☠ ' + (C === P ? '' : nameOf(C) + ' ') + SCHEL_DAMN.names[tr] + ' ' + '■'.repeat(b) + '□'.repeat(10 - b);
    if (txt === D.damBar) return; D.damBar = txt;
    fx.status('damn', txt, SCHEL_DAMN.cols[tr]);
  };
  const burst = (x, y, z, n, fire) => {
    for (let i = 0; i < n; i++) {
      const a = R() * 6.28, v = 3 + R() * 9;
      sparkP.emit(x, y + 0.4, z, Math.cos(a) * v, 3 + R() * 9, Math.sin(a) * v, 0.5 + R() * 0.7, 1, fire ? 0.45 : 0.75, fire ? 0.1 : 0.3);
      if (i % 2 === 0) smokeP.emit(x + (R() - 0.5) * 2, y + 0.5, z + (R() - 0.5) * 2, Math.cos(a) * v * 0.5, 2 + R() * 6, Math.sin(a) * v * 0.5, 0.8 + R() * 0.8, 0.12 + R() * 0.1, 0.04, 0.03);
    }
  };
  // round 8: the demon LATCHES ON to the back of the car and hauls it back. The car stays on its wheels, on the road and
  // fully under its driver's control - it is just much slower. Nothing here freezes, holds, teleports or takes input away.
  const latch = (T, fx, why) => {
    const P = fx.player, nm = nameOf(T), tr = tierOf(T), Kt = tuneOf(T);
    dam.set(T, Math.max(0, damOf(T) - SCHEL_DAMN.crushDrop));            // being caught is the relief valve for the ladder
    liftT.set(T, 0);
    D.st = 'drag'; D.dragT = 0; D.dragMax = Kt.time; D.close = 0; D.bar = -1; fx.status('demon', null);
    stats.grabs++; stats.grabsBy[nm] = (stats.grabsBy[nm] || 0) + 1;
    stats.crushBy[nm] = (stats.crushBy[nm] || 0) + 1;
    // the tug: it bites and the car lurches back at once, then settles into the drag
    T.vx *= SCHEL_DRAG.tug; T.vz *= SCHEL_DRAG.tug; T.speed *= SCHEL_DRAG.tug;
    T.nitro = Math.max(0, (T.nitro || 0) - SCHEL_DRAG.bite);            // the talons tear a charge out as they go in
    if (T.mesh) { if (squat && squat.car !== T && squat.car.mesh) squat.car.mesh.scale.y = squat.base; squat = { car: T, base: squat && squat.car === T ? squat.base : T.mesh.scale.y }; T.mesh.scale.y = squat.base * SCHEL_DRAG.squat; }
    if (T === P) {
      D.crush++; stats.crushes = D.crush;
      say(fx, 'latch', why === 'lift' ? 'THREE SECONDS OFF THE THROTTLE: IT HAS YOU' : 'THE DEMON IS ON YOUR BACK', '#ff2a2a', 3);
      if (SCHEL_CRUSH_FAIL > 0) {
        fx.status('crush', '\u2620 ' + D.crush + '/' + SCHEL_CRUSH_FAIL, '#ff4d4d');
        if (D.crush >= SCHEL_CRUSH_FAIL) fx.fail(T, 'Dragged by a demon ' + SCHEL_CRUSH_FAIL + ' times');
      }
    } else {
      crushBy.set(T, (crushBy.get(T) || 0) + 1); stats.rivalCrushes++;
      calmAI(T, Kt.time + 2.0);
      if (nearP(fx, T)) say(fx, 'latchR', 'THE DEMON DRAGS ' + nm, '#ff9a30', 1);
    }
    if (nearP(fx, T)) { fx.cue('hel_crush'); fx.cue('hel_gore'); }
    burst(T.x, T.y + 0.4, T.z, 26, false);
    goreBurst(T.x, T.y, T.z, T.angle, 0.8);                              // claws into the bodywork: blood and a mark on the road
  };
  const unlatch = (T, fx, how) => {
    const P = fx.player, tr = tierOf(T);
    D.dragTotal = (D.dragTotal || 0) + D.dragT; stats.dragTime = +(D.dragTotal || 0).toFixed(1);
    if (squat && squat.car === T && T.mesh) T.mesh.scale.y = squat.base;
    squat = null;
    // DAMNED: it leaves the car burning for three seconds (30% off its cap). It never takes the charges away - nitro has
    // to stay the escape at every tier.
    if (tr >= 4) { T.burn = Math.max(T.burn || 0, 3.0); stats.damnedDrags = (stats.damnedDrags || 0) + 1; }
    D.two = false; D.noGrab = SCHEL_DRAG.cool; D.cd = 0;
    enter(T, fx, Math.max(12, tuneOf(T).start * 0.55), 1.2, 'again');   // it comes straight back, not half a lap later
    if (T === P) say(fx, 'free', how === 'nitro' ? 'NITRO TEARS IT OFF' : 'IT LETS GO', how === 'nitro' ? '#9fe8ff' : '#ffd060', 2);
    else if (nearP(fx, T)) say(fx, 'freeR', nameOf(T) + (how === 'nitro' ? ' TEARS IT OFF' : ' SHAKES IT OFF'), '#ffd060', 0);
    if (nearP(fx, T)) fx.cue('hel_shriek');
    stats.dragsBy = stats.dragsBy || {}; stats.dragsBy[how] = (stats.dragsBy[how] || 0) + 1;
  };
  // enter (or re-enter) the chase on car T. gap0 = how far behind it comes in.
  const enter = (T, fx, gap0, swoopT, why) => {
    const P = fx.player, first = D.st === 'off' && D.leaveT <= 0;
    D.T = T; D.st = 'swoop'; D.timer = swoopT; D.meter = 0; D.bar = -1; D.wingT = 0.3; D.cd = 0; D.close = 0;
    { const q0 = api.trackQuery(T.x, T.z); D.tPrev = q0.t; D.sT = q0.t * L; D.sd = D.sT - gap0; D.gap = gap0; D.close = 0; D.latT = q0.lateral; D.warned = false; D.airT = 9; }
    D.two = !!tuneOf(T).two; D.sd2 = D.sd - 9; D.gap2 = gap0 + 9;
    if (first) { const fx0 = Math.sin(T.angle), fz0 = Math.cos(T.angle); D.from.set(T.x - fx0 * 50, T.y + 42, T.z - fz0 * 50); D.pos.copy(D.from); }
    else D.from.copy(D.pos);
    if (nearP(fx, T)) fx.cue('hel_shriek');
    if (why === 'new') {
      if (T === P) say(fx, 'mine', 'YOU LEAD: THE DEMON IS YOURS NOW', '#ff3a2a', 2);
      else say(fx, 'turns', 'THE DEMON TURNS ON ' + nameOf(T), '#ff9a30', 1);
    }
    stats.hunts++;
  };
  // a rival's AI must not think it is stuck while the demon is dragging it back to half speed,
  // otherwise it starts reversing when it lands: clear its stuck counter until it is driving again
  const calm = new Map();
  const calmAI = (c, s) => { if (!c.isPlayer) calm.set(c, Math.max(calm.get(c) || 0, s)); };
  // ---- the damnation ladder: fills while a car is 1st, drains when it is not ----
  const SAY = { t: -99, pri: 0, last: new Map() };
  const say = (fx, key, text, col, pri) => {
    const P = fx.player; if (!P) return;
    const now = fx.raceTime, p = pri || 0;
    if (now - SAY.t < SCHEL_SAY.gap && p <= SAY.pri) return;            // one is still on screen and this is no more urgent
    if (now - (SAY.last.get(key) == null ? -99 : SAY.last.get(key)) < SCHEL_SAY.repeat) return;
    SAY.t = now; SAY.pri = p; SAY.last.set(key, now);
    fx.toast(P, text, col);
  };
  const announce = (c, tr, prev, fx) => {
    const P = fx.player;
    if (c === P) {
      if (tr > prev) { say(fx, 'tier' + tr, SCHEL_DAMN.msg[tr], SCHEL_DAMN.cols[tr], 4); fx.cue(tr >= 3 ? 'hel_doom' : 'hel_shriek'); }
      else say(fx, 'fall', 'DAMNATION FALLS: ' + SCHEL_DAMN.names[tr], '#9fe8ff', 1);
    } else if (tr > prev && tr >= 2) say(fx, 'rtier', nameOf(c) + ' IS ' + SCHEL_DAMN.names[tr] + ' FOR LEADING', '#ff9a30', 1);
  };
  const damnStep = (dt, cars, fx) => {
    const P = fx.player; if (!P) return;
    const lead = leaderOf(cars);
    for (const c of cars) {
      airM.set(c, c.airborne ? 0 : airOf(c) + dt);                     // seconds since it last landed
      const pv = nitroPrev.get(c);
      if (pv != null && (c.nitro || 0) < pv) shieldM.set(c, SCHEL_DT.shield);   // a charge was spent: the escape is lit
      nitroPrev.set(c, c.nitro || 0);
      const sh = shieldM.get(c) || 0; if (sh > 0) shieldM.set(c, Math.max(0, sh - dt));
      const first = c === lead && !c.finished && !c.failed;
      let v = damOf(c) + (first ? SCHEL_DAMN.fill : -SCHEL_DAMN.drain) * dt;
      v = Math.max(0, Math.min(1, v)); dam.set(c, v);
      let tr = tierOf(c); const prev = tr;
      while (tr < 4 && v >= SCHEL_DAMN.up[tr]) tr++;
      while (tr > 0 && v < Math.max(0.001, SCHEL_DAMN.up[tr - 1] - SCHEL_DAMN.hyst)) tr--;
      if (tr !== prev) { tierC.set(c, tr); announce(c, tr, prev, fx); }
    }
    DAMN.car = lead; DAMN.tier = lead ? tierOf(lead) : 0; DAMN.meter = lead ? damOf(lead) : 0;
    DAMN.hunted = !!(lead && D.T === lead && D.st !== 'off' && D.gap < 45);
    stats.tier = DAMN.tier; stats.damn = +DAMN.meter.toFixed(3); stats.tierName = SCHEL_DAMN.names[DAMN.tier];
    showDamn(fx, lead);
  };
  // ---- the three-second lift-off rule: the headline punishment ----
  // While the demon is on a car, a timer runs whenever that car's driver is NOT holding the throttle (coasting and
  // braking both count). It pauses, without resetting, while the car cannot react, and resets the moment the throttle
  // comes back. At SCHEL_LIFT.time the demon takes it on the spot, wherever it is and whatever the gap.
  const liftStep = (dt, fx, lead) => {
    const P = fx.player;
    // it runs for the car the demon is on; during the short re-approach after a crush the demon is 'off' but the leader
    // is still on the clock, so lifting off then is punished exactly the same.
    let T = (D.st === 'swoop' || D.st === 'chase') ? D.T : null;
    if (!T) {
      // the demon is busy (re-approaching, or biting / dragging somebody else). The rule is absolute, so the clock keeps
      // running on the leader anyway and the demon drops whatever it has when it fires. Only the car it is already
      // dragging is exempt - it has that one.
      const C = (D.T && !D.T.finished && !D.T.failed && (liftT.get(D.T) || 0) > 0.5) ? D.T : lead;
      if (C && !(D.T === C && (D.st === 'bite' || D.st === 'drag'))) T = C;
    }
    if (!T || fx.raceTime < SCHEL_LIFT.arm) {
      if (D.liftBar !== null) { D.liftBar = null; fx.status('lift', null); }
      return false;
    }
    let t0 = liftT.get(T) || 0;
    const frozen = isBlocked(T) || T.airborne || airOf(T) <= 0.6;       // cannot react: pause, do not reset, do not fire
    if (!frozen) {
      // v6.15: the driver's INTENT, the same way for the player, a classic AI and an RL agent.
      if (fx.throttle(T) && !fx.braking(T)) t0 = 0; else t0 += dt;
    }
    liftT.set(T, t0); stats.lift = +t0.toFixed(2);
    if (t0 >= SCHEL_LIFT.shriek && D.liftWarn < 2) { D.liftWarn = 2; if (nearP(fx, T)) fx.cue('hel_shriek'); }
    else if (t0 >= SCHEL_LIFT.warn && D.liftWarn < 1) {
      D.liftWarn = 1;
      // no toast: the "TAKEN IN x.x s" chip is already counting down in front of the player
      if (T !== P && nearP(fx, T)) say(fx, 'stopR', nameOf(T) + ' HAS STOPPED DRIVING', '#ff9a30', 0);
    }
    if (t0 < SCHEL_LIFT.warn) D.liftWarn = 0;
    // the countdown chip, from about 1.5 s in
    const show = t0 >= SCHEL_LIFT.warn ? Math.max(0, SCHEL_LIFT.time - t0).toFixed(1) : null;
    const key = show == null ? null : (T.isPlayer ? '' : nameOf(T) + ' ') + show;
    if (key !== D.liftBar) { D.liftBar = key; fx.status('lift', key == null ? null : '☠ ' + (T.isPlayer ? '' : nameOf(T) + ' ') + 'TAKEN IN ' + show + ' s', '#ff2010'); }
    if (t0 >= SCHEL_LIFT.time) {
      liftT.set(T, 0); D.liftBar = null; fx.status('lift', null);
      // the demon comes in wherever it is: the rule is absolute, so the gap does not matter. It LATCHES - it does not throw.
      // If it was dragging somebody else, it lets that car go: the leader comes first.
      if ((D.st === 'bite' || D.st === 'drag') && D.T && D.T !== T) {
        const V = D.T;
        if (squat && squat.car === V && V.mesh) V.mesh.scale.y = squat.base;
        squat = null; D.dragTotal = (D.dragTotal || 0) + D.dragT;
        if (V === P) say(fx, 'free', 'IT LETS YOU GO: THE LEADER IS WORSE', '#ffd060', 2);
      }
      const q = api.trackQuery(T.x, T.z);
      D.T = T; D.cd = 0; D.tPrev = q.t; D.sT = q.t * L; D.latT = q.lateral; D.airT = 9; D.warned = true;
      D.sd = D.sT - 1; D.gap = 1; D.sd2 = D.sd; D.gap2 = 1; D.close = 9; D.st = 'bite'; D.timer = 0.25; D.liftLatch = true;
      D.pos.set(T.x - Math.sin(T.angle) * 4, T.y + 3.5, T.z - Math.cos(T.angle) * 4);
      stats.lifts = (stats.lifts || 0) + 1;
      fx.status('demon', null); D.bar = -1;
      if (nearP(fx, T)) fx.cue('hel_shriek');
      if (T !== P) say(fx, 'liftR', 'THE DEMON TAKES ' + nameOf(T) + ': NO THROTTLE', '#ff9a30', 1);
      return true;
    }
    return false;
  };
  const demonStep = (dt, cars, fx) => {
    const P = fx.player; if (!P) return;
    D.P = P; D.lastStep = performance.now();
    for (const [c, s] of calm) { if (c._ai) { c._ai.stuck = 0; c._ai.rev = 0; } if (s - dt <= 0) calm.delete(c); else calm.set(c, s - dt); }
    if (D.cd > 0) D.cd -= dt;
    const lead = leaderOf(cars);
    // permanent presence: the demon is on whoever is 1st. It only stops for the short re-approach after a crush.
    if (D.st === 'off') {
      if (lead && D.cd <= 0 && fx.raceTime > 0.5) enter(lead, fx, D.T === lead ? SCHEL_DT.recoverGap : tuneOf(lead).start, 1.2, D.T === lead ? 'again' : 'new');
    } else if ((D.st === 'swoop' || D.st === 'chase') && lead && lead !== D.T) {
      D.switchT += dt;                                                   // hysteresis: ignore a lead that keeps swapping
      // but it never abandons a car whose lift-off clock is already running: a leader that stops is not first for long,
      // and dropping it there is exactly the hole the user found ("I didn't accelerate for five seconds, no punishment")
      const committed = (liftT.get(D.T) || 0) >= 0.5;
      if (!committed && (D.switchT >= SCHEL_DT.lead || isBlocked(D.T))) { D.switchT = 0; liftT.set(D.T, 0); enter(lead, fx, tuneOf(lead).start, 0.9, 'new'); }
    } else D.switchT = 0;
    switch (D.st) {
      case 'swoop': case 'chase': {
        const T = D.T, st0 = floorOf(T), si = st0.si, blocked = isBlocked(T), K = SCHEL_DT, Kt = tuneOf(T);
        if (T.finished || T.failed) { D.st = 'off'; D.cd = 0.5; D.leaveT = 2.5; D.vel.set(Math.sin(D.yaw) * 18, 16, Math.cos(D.yaw) * 18); fx.status('demon', null); D.bar = -1; break; }
        D.idx = si;
        // the pursuit: the leader's distance along the road vs the demon's
        let dtt = st0.q.t - D.tPrev; if (dtt < -0.5) dtt += 1; if (dtt > 0.5) dtt -= 1;
        D.tPrev = st0.q.t; D.sT += dtt * L; D.latT += (st0.q.lateral - D.latT) * Math.min(1, 4 * dt);
        D.airT = T.airborne ? 0 : D.airT + dt;
        if (D.st === 'swoop') { D.timer -= dt; if (D.timer <= 0) D.st = 'chase'; }
        else {
          const g0 = D.sT - D.sd, a = api.trackSample(D.sd / L - 6 / L), b = api.trackSample(D.sd / L + 6 / L);
          let dh = Math.abs(Math.atan2(b.dx, b.dz) - Math.atan2(a.dx, a.dz)); if (dh > Math.PI) dh = 2 * Math.PI - dh;
          const rad = 12 / Math.max(dh, 1e-4), corner = 1 + Math.min(1.2, K.cornerK / rad);   // cuts across bends
          // base flight speed: the tier's, plus the killing-floor press, hard-capped at K.vcap (= 64 m/s, far under nitro)
          const base = Math.min(K.vcap, Kt.vd + (si >= 0 ? Kt.press : 0)) * (T.capScale || 1);
          let vd = base * corner + Math.max(0, g0 - K.band) * K.bandK;     // the band term only ever closes it back into sight
          // NITRO ALWAYS ESCAPES. While a spent CHARGE is lit the demon can only fly slower than the car is actually
          // moving, so the gap grows at every tier, at any speed and in any corner - and the lock it had is broken.
          const shd = shielded(T);
          if (shd) { vd = Math.min(vd, Math.max(0, T.speed) - K.nitroEdge); D.close = 0; D.nitroBreaks = (D.nitroBreaks || 0) + dt; }
          D.sd = Math.min(D.sd + vd * dt, D.sT - 0.5);
          if (D.two) D.sd2 = Math.min(D.sd2 + Math.min(shd ? Math.max(0, T.speed) - K.nitroEdge : 1e9, base * 0.99 * corner + Math.max(0, (D.sT - D.sd2) - K.band) * K.bandK) * dt, D.sT - 0.5);
        }
        D.gap = D.sT - D.sd; D.gap2 = D.two ? D.sT - D.sd2 : 1e9;
        // DAMNED: the second demon joins mid-chase if the ladder gets there
        if (!D.two && Kt.two) { D.two = true; D.sd2 = D.sd - 24; D.gap2 = D.gap + 24; if (nearP(fx, T)) fx.cue('hel_shriek'); say(fx, 'two', T === P ? 'A SECOND DEMON COMES FROM THE OTHER SIDE' : 'A SECOND DEMON JOINS THE HUNT', '#ff2010', 3); }
        else if (D.two && !Kt.two) D.two = false;
        const gm = Math.min(D.gap, D.gap2);
        // only guards that protect a car which genuinely cannot react (the speed floor is gone on purpose)
        if (D.noGrab > 0) D.noGrab -= dt;
        const fair = !blocked && D.airT > 0.6 && D.noGrab <= 0;
        D.close = gm <= Kt.grabD && fair && D.st === 'chase' ? D.close + dt : Math.max(0, D.close - 2 * dt);
        D.meter = Math.max(0, Math.min(1, 1 - (gm - Kt.grabD) / (K.band - Kt.grabD)));
        // no toast: the DEMON chip is showing the gap in metres and the bar is filling
        if (gm < K.warnD && !D.warned) { D.warned = true; if (nearP(fx, T)) fx.cue('hel_shriek'); stats.warns = (stats.warns || 0) + 1; }
        if (gm > K.warnD + 4) D.warned = false;                          // re-arm soon, so every new approach warns again
        showMeter(fx);
        D.wingT -= dt; if (D.wingT <= 0) { D.wingT = 0.25 + Math.min(0.6, gm / 60); if (nearP(fx, T)) fx.cue('hel_wing'); }
        if (D.close >= Kt.hold) { if (D.gap2 < D.gap) D.pos.copy(demon2.pos); D.st = 'bite'; D.timer = 0.3; fx.status('demon', null); D.bar = -1; if (nearP(fx, T)) fx.cue('hel_shriek'); }
        break;
      }
      case 'bite': {                                                     // the half-second it takes to sink the talons in
        const T = D.T;
        if (isBlocked(T) || T.airborne) { D.st = 'chase'; D.close = 0; break; }
        D.timer -= dt;
        { const q = api.trackQuery(T.x, T.z); D.tPrev = q.t; D.sT = q.t * L; D.sd = D.sT - 1; D.gap = 1; D.latT = q.lateral; }
        if (D.timer <= 0) latch(T, fx, D.liftLatch ? 'lift' : 'grab');
        D.liftLatch = false;
        break;
      }
      case 'drag': {
        // the drag itself. The car drives normally - throttle, brake and steering all work - but its top speed is cut
        // to about half. Implemented the v6.7 way: the scene scales the car's velocity in step(), nothing is held.
        const T = D.T, Kt = tuneOf(T);
        D.dragT += dt;
        { const q = api.trackQuery(T.x, T.z); D.tPrev = q.t; D.sT = q.t * L; D.sd = D.sT - 1; D.gap = 1; D.latT = q.lateral; }
        const vmax = SCHEL_ROADCAP * Kt.cap * (T.capScale || 1);
        if (T.speed > vmax) {                                            // haul it back toward the cap at SCHEL_DRAG.pull m/s^2
          const target = Math.max(vmax, T.speed - SCHEL_DRAG.pull * dt), k = target / Math.max(0.01, T.speed);
          T.vx *= k; T.vz *= k; T.speed = target;
        }
        calmAI(T, 0.6);
        D.wingT -= dt; if (D.wingT <= 0) { D.wingT = 0.2; if (nearP(fx, T)) fx.cue('hel_wing'); }
        // claws grinding on the bodywork
        if (R() < 0.75) { const bx = T.x - Math.sin(T.angle) * 2.2, bz = T.z - Math.cos(T.angle) * 2.2, a = R() * 6.28;
          sparkP.emit(bx + (R() - 0.5) * 1.6, T.y + 0.7 + R() * 0.5, bz + (R() - 0.5) * 1.6, Math.cos(a) * 4 - T.vx * 0.25, 1 + R() * 5, Math.sin(a) * 4 - T.vz * 0.25, 0.35 + R() * 0.35, 1, 0.65, 0.25); }
        if (T.isPlayer || nearP(fx, T)) {
          const left = Math.max(0, D.dragMax - D.dragT).toFixed(1), key = (T.isPlayer ? '' : nameOf(T)) + left;
          if (key !== D.bar) { D.bar = key; fx.status('demon', '\u2620 ' + (T.isPlayer ? 'DRAGGED' : nameOf(T) + ' DRAGGED') + ' ' + left + ' s \u00b7 NITRO!', '#ff2010'); }
        }
        // nitro tears it off at once; otherwise it lets go on its own, or when the car can no longer be dragged
        // Once it is ON you, ANY boost tears it off - a spent charge or a nitro pad. (The chase shield above stays
        // charge-only, which is where the free pad escapes were the problem.) updateCar will not ignite a charge while
        // a pad boost is already running, so without this a player pressing nitro on a pad would press it and see
        // nothing happen for up to 1.2 s.
        if (shielded(T) || T.nitroT > 0) { fx.status('demon', null); D.bar = -1; unlatch(T, fx, 'nitro'); }
        else if (D.dragT >= D.dragMax || T.finished || T.failed || isBlocked(T)) { fx.status('demon', null); D.bar = -1; unlatch(T, fx, D.dragT >= D.dragMax ? 'timeout' : 'lost'); }
        break;
      }
    }
    liftStep(dt, fx, lead);
    stats.demon = D.st; stats.meter = D.meter; stats.target = D.T && D.st !== 'off' ? nameOf(D.T) : null;
    stats.gap = +D.gap.toFixed(1); stats.two = D.two; stats.floor = D.idx;
    stats.onLeader = !!(lead && D.T === lead && D.st !== 'off');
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
  const amb = { scream: 4, arch: -1, echo: 0 };
  const ambientStep = (dt, cars, fx) => {
    const P = fx.player; if (!P) return;
    // round 7: many more screams, and closer ones on the killing floors, where the gore is thickest
    if (amb.echo > 0) { amb.echo -= dt; if (amb.echo <= 0) fx.cue('hel_scream'); }
    amb.scream -= dt;
    if (amb.scream <= 0) {
      const hot = scHel_hotT(api.trackQuery(P.x, P.z).t);
      amb.scream = (hot ? 2.6 : 5.0) + R() * (hot ? 3.0 : 5.0);
      fx.cue(hot && R() < 0.45 ? 'hel_wail' : 'hel_scream');
      if (R() < 0.3) amb.echo = 0.35 + R() * 0.5;                       // a second voice answering from further off
    }
    let near = -1; for (let i = 0; i < gantryT.length; i++) { const g = scHel_at(api, gantryT[i], 0); if (Math.hypot(g.x - P.x, g.z - P.z) < 28) near = i; }
    if (near >= 0 && near !== amb.arch) fx.cue('hel_chain');
    amb.arch = near;
  };
  // --- visuals: demon flight, the drag pose, effects ---
  const dTmp = new THREE.Vector3();
  upd.push((dt, time) => {
    const d = Math.min(dt, 0.05);
    sparkP.update(d, 14); smokeP.update(d, -1.5);
    const P = D.T || D.P, menu = D.st === 'off' && D.leaveT <= 0 && (D.lastStep < 0 || performance.now() - D.lastStep > 600); // the menu (or the short re-approach after a crush)
    let flap = 7, reach = 0, drag = 0;
    demon.g.visible = false;
    if (menu) { // the menu: the demon circles high over the gate of hell
      const g = scHel_at(api, 0.0, 0), a = time * 0.25;
      demon.g.visible = true; D.pos.set(g.x + Math.cos(a) * 55, g.y + 42 + 4 * Math.sin(time * 0.9), g.z + Math.sin(a) * 55);
      D.yaw = Math.atan2(-Math.sin(a), Math.cos(a)); D.pitch = 0.2; flap = 5;
    } else if (D.st === 'off') {
      if (D.leaveT > 0) { D.leaveT -= d; D.pos.addScaledVector(D.vel, d); D.vel.y += 6 * d; D.pitch = -0.3; demon.g.visible = true; flap = 10; }
    } else if (P) {
      demon.g.visible = true;
      const side = Math.sin(time * 0.8) * 3;
      if (D.st === 'drag') {
        // latched on: it crouches on the car's tail, hauling back. It sits high and a little to one side, and its wings
        // fold in - at full span right behind the car it filled the whole chase camera and the road vanished.
        const T = D.T, fxd = Math.sin(T.angle), fzd = Math.cos(T.angle);
        dTmp.set(T.x - fxd * 2.25 - fzd * -1.25, T.y + 2.45 + 0.1 * Math.sin(time * 12), T.z - fzd * 2.25 - fxd * 1.25);
        D.pos.lerp(dTmp, 1 - Math.exp(-26 * d));
        D.yaw = T.angle + 0.3; D.pitch = -0.42 + 0.05 * Math.sin(time * 7); flap = 15; reach = -0.95; drag = 1;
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
    const poseD = (M, flap2, reach2, fold) => {
      M.g.position.copy(M.pos); M.g.rotation.set(M.pitch, M.yaw, 0.12 * Math.sin(time * 1.7));
      M.g.scale.setScalar(fold ? 0.74 : 1);                              // clinging to the car: smaller and hunched
      const amp = fold ? 0.26 : 0.7, sweep = fold ? 1.15 : 0;            // wings folded back while it drags
      const f = (fold ? 0.5 : 0.15) + amp * Math.sin(time * flap2);
      M.wR.rotation.set(0, 0.25 * Math.cos(time * flap2) + sweep, f); M.wL.rotation.set(0, -0.25 * Math.cos(time * flap2) - sweep, -f);
      M.legs.rotation.x = reach2 + 0.1 * Math.sin(time * 3);
      M.halo.material.opacity = (fold ? 0.5 : 0.35) + 0.15 * Math.sin(time * 5);   // latched: it has to glow or it is a black blob at night
    };
    if (demon.g.visible) { demon.pos.copy(D.pos); demon.yaw = D.yaw; demon.pitch = D.pitch; poseD(demon, flap, reach, drag); dEyeMat.color.setRGB(1, 0.7 + 0.3 * Math.sin(time * 9), 0.2); }
    // DAMNED: the second demon flies the mirror line, on the other side of the road
    const two = D.two && P && (D.st === 'swoop' || D.st === 'chase');   // it peels away while the first one is latched on
    demon2.g.visible = !!two;
    if (two) {
      const g2 = Math.max(0, D.gap2 || 0), side2 = -Math.sin(time * 0.8 + 2.1) * 3;
      const dp2 = scHel_at(api, (D.sd2 || 0) / L, -(D.latT || 0) + side2 * (1.6 - 0.6 * Math.min(1, g2 / 20)));
      dTmp.set(dp2.x, P.y + 5.2 + Math.min(g2, 40) * 0.2 + 0.8 * Math.sin(time * 1.7 + 1), dp2.z);
      demon2.pos.lerp(dTmp, 1 - Math.exp(-6 * d)); demon2.yaw = dp2.yaw; demon2.pitch = 0.22 + 0.25 * Math.max(0, 1 - g2 / 30);
      poseD(demon2, 7.8 + Math.max(0, 6 - g2 / 6), 0, 0);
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

  // ===== round 7 (user: "generate more corpse and bloods and some 断肢 in hell"): the slaughterhouse pass =====
  // Severed limbs scattered along the shoulder, the roadside dead on spikes and slumped on the rock, the damned
  // half-buried with an arm still reaching out of the ash, and three times as much of all of it on the demon's killing
  // floors. Four InstancedMeshes in total (arms, legs, ribcages, bodies) plus one for the splats the demon leaves.
  // NONE of it carries a collider and none of it is on the racing line: every piece lies beyond the edge line (and,
  // where the map has one, beyond the safety wall), so nothing new can be hit, hide a hazard or be mistaken for one.
  let goreBurst = () => {};
  {
    const armM = [], legM = [], ribM = [], deadM = [];
    const MAXA = 46, MAXL = 34, MAXR = 24, MAXD = 16;
    for (let i = 0; i < 3000 && (armM.length < MAXA || legM.length < MAXL || ribM.length < MAXR); i++) {
      const t = R(), hot = scHel_hotT(t);
      if (!hot && R() > 0.34) continue;                                  // 3x the density on a killing floor
      const sd = R() < 0.5 ? -1 : 1, lat = sd * (hw + 1.5 + R() * 4.5);
      const p = scHel_at(api, t, lat);
      if (!clearOfRoad(p.x, p.z, hw + 1.35)) continue;
      const y = Math.min(scHel_terrY(p.x, p.z), p.y + 0.25) + 0.02, sc = 0.85 + R() * 0.7;
      const k = R();
      if (k < 0.08 && armM.length < MAXA) {                              // half-buried in the ash, one arm still reaching up
        armM.push(scHel_m4(p.x, y - 0.42 * sc, p.z, -1.32 + (R() - 0.5) * 0.3, R() * 6.28, (R() - 0.5) * 0.4, sc));
      } else if (k < 0.46) { if (armM.length < MAXA) armM.push(scHel_m4(p.x, y, p.z, (R() - 0.5) * 0.28, R() * 6.28, (R() - 0.5) * 0.28, sc)); }
      else if (k < 0.78) { if (legM.length < MAXL) legM.push(scHel_m4(p.x, y, p.z, (R() - 0.5) * 0.28, R() * 6.28, (R() - 0.5) * 0.28, sc)); }
      else if (ribM.length < MAXR) ribM.push(scHel_m4(p.x, y, p.z, (R() - 0.5) * 0.22, R() * 6.28, (R() - 0.5) * 0.22, sc));
    }
    for (let i = 0; i < 1400 && deadM.length < MAXD; i++) {
      const t = R(), hot = scHel_hotT(t);
      if (!hot && R() > 0.4) continue;
      const sd = R() < 0.5 ? -1 : 1, lat = sd * (hw + 3.0 + R() * 2.8), p = scHel_at(api, t, lat);
      if (!clearOfRoad(p.x, p.z, hw + 2.9) || !free(p.x, p.z, 1.5)) continue;
      const y = Math.min(scHel_terrY(p.x, p.z), p.y + 0.25) - 0.1, sc = 0.9 + R() * 0.35;
      const slump = R() < 0.42;                                          // the same body, laid on its side on the rock
      deadM.push(slump ? scHel_m4(p.x, y + 0.22 * sc, p.z, -1.42 + (R() - 0.5) * 0.25, R() * 6.28, (R() - 0.5) * 0.3, sc)
        : scHel_m4(p.x, y, p.z, (R() - 0.5) * 0.12, R() * 6.28, (R() - 0.5) * 0.12, sc));
      reserve.push([p.x, p.z, 1.3]);
    }
    const mk = (geo, M) => { const im = new THREE.InstancedMesh(geo, gMat, Math.max(1, M.length)); im.count = M.length; M.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; root.add(im); return im; };
    mk(scHel_armGeo(), armM); mk(scHel_legGeo(), legM); mk(scHel_ribsGeo(), ribM); mk(scHel_deadGeo(), deadM);
    stats.gore = { arms: armM.length, legs: legM.length, ribs: ribM.length, bodies: deadM.length };

    // --- the blood the demon leaves: a burst where it drops a car, then a splat with talon drag marks that fades out ---
    const NS = 10, SP = [];
    const splats = new THREE.InstancedMesh(scHel_splatGeo(),
      world_polyOff(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0.3, emissive: 0x0e0000 }), 4), NS);
    const zeroM = new THREE.Matrix4().makeScale(0, 0, 0), splatCol = new THREE.Color();
    for (let i = 0; i < NS; i++) { splats.setMatrixAt(i, zeroM); splats.setColorAt(i, splatCol.setRGB(0.35, 0.02, 0.02)); SP.push({ k: -1, x: 0, z: 0, y: 0, yaw: 0, sc: 1 }); }
    root.add(splats);
    let sNextSplat = 0;
    const SPLAT_LIFE = 20, SPLAT_FADE = 6;
    const poseSplat = (i) => {
      const s = SP[i];
      if (s.k < 0) { splats.setMatrixAt(i, zeroM); return; }
      const f = Math.max(0, Math.min(1, (SPLAT_LIFE - s.k) / SPLAT_FADE));   // 14 s at full, then it dries away
      splats.setMatrixAt(i, scHel_m4(s.x, s.y, s.z, 0, s.yaw, 0, s.sc * (0.55 + 0.45 * f), 1, s.sc * (0.55 + 0.45 * f)));
      splats.setColorAt(i, splatCol.setRGB(0.35 * f, 0.02 * f, 0.02 * f));
    };
    goreBurst = (x, y, z, angle, k) => {
      const n = Math.round(46 * (k || 1));
      for (let i = 0; i < n; i++) {                                      // chunks: dark crimson, thrown forward and up
        const a = R() * 6.28, v = 3 + R() * 10;
        debrisP.emit(x + (R() - 0.5) * 1.4, y + 0.6 + R() * 1.2, z + (R() - 0.5) * 1.4, Math.cos(a) * v, 3 + R() * 9, Math.sin(a) * v,
          0.7 + R() * 0.9, 0.22 + R() * 0.3, 0.012, 0.012);
      }
      for (let i = 0; i < 16; i++) {                                     // a low red mist over the mark
        const a = R() * 6.28, v = 1 + R() * 4;
        smokeP.emit(x + (R() - 0.5) * 2.4, y + 0.4 + R() * 0.8, z + (R() - 0.5) * 2.4, Math.cos(a) * v, 1 + R() * 2.5, Math.sin(a) * v, 1.1 + R() * 0.9, 0.3, 0.025, 0.02);
      }
      const i = sNextSplat++ % NS, S = SP[i];
      S.k = 0; S.x = x; S.z = z; S.y = api.groundHeight(x, z) + 0.08; S.yaw = angle || 0; S.sc = 0.85 + 0.35 * (k || 1);
      poseSplat(i); splats.instanceMatrix.needsUpdate = true; if (splats.instanceColor) splats.instanceColor.needsUpdate = true;
    };
    const clear = () => { for (let i = 0; i < NS; i++) { SP[i].k = -1; poseSplat(i); } splats.instanceMatrix.needsUpdate = true; if (splats.instanceColor) splats.instanceColor.needsUpdate = true; sNextSplat = 0; };
    resets0.push(clear);
    upd.push((dt) => {
      let dirty = false;
      for (let i = 0; i < NS; i++) {
        const s = SP[i]; if (s.k < 0) continue;
        s.k += dt; dirty = true;
        if (s.k >= SPLAT_LIFE) s.k = -1;
        poseSplat(i);
      }
      if (dirty) { splats.instanceMatrix.needsUpdate = true; if (splats.instanceColor) splats.instanceColor.needsUpdate = true; }
    });
  }
  // damnStep runs first: the geysers and the demon both read the ladder it writes
  const steps = [damnStep, scHel_build.step, demonStep, lavaStep, ambientStep, ...steps0];
  const resetGeysers = scHel_build.reset;
  const resetAllRound3 = () => {
    resetGeysers();
    D.st = 'off'; D.meter = 0; D.T = null; D.cd = 0; D.crush = 0; D.leaveT = 0; D.bar = -1; D.damBar = -1;
    D.dragT = 0; D.dragMax = 0; D.dragTotal = 0; D.liftLatch = false; stats.dragTime = 0; stats.dragsBy = {}; stats.damnedDrags = 0;
    D.liftBar = -1; D.liftWarn = 0; D.two = false; D.switchT = 0; D.gap = 99; D.gap2 = 99; D.idx = -1; D.noGrab = 3;
    demon.g.visible = false; demon2.g.visible = false; crushBy.clear();
    dam.clear(); tierC.clear(); liftT.clear(); airM.clear(); nitroPrev.clear(); shieldM.clear();
    DAMN.car = null; DAMN.tier = 0; DAMN.meter = 0; DAMN.hunted = false; DAMN.msgT = 0;
    stats.hunts = stats.rivalCrushes = 0; stats.grabsBy = {}; stats.crushBy = {}; stats.target = null;
    stats.tier = 0; stats.tierName = SCHEL_DAMN.names[0]; stats.damn = 0; stats.lift = 0; stats.lifts = 0; stats.warns = 0; stats.damnedCrushes = 0;
    for (const car of sink.keys()) if (car.held) car.held = null;
    sink.clear(); sparkP.clear(); smokeP.clear(); calm.clear();
    if (squat && squat.car.mesh) squat.car.mesh.scale.y = squat.base; squat = null;
    stats.grabs = stats.crushes = stats.lavaFalls = 0; stats.demon = 'off'; stats.meter = 0; amb.scream = 4; amb.arch = -1; amb.echo = 0;
    for (const f of resets0) f();
  };
  return {
    colliders,
    update(dt, time, focus) { for (const u of upd) u(dt, time, focus); },
    step(dt, cars, fx) { for (const f of steps) f(dt, cars, fx); },
    reset: resetAllRound3,
    // exposed for tests
    geysers, stats, demon: D, props, crash, tune: SCHEL_DT, tiers: SCHEL_TIERS, lift: SCHEL_LIFT, failAt: SCHEL_CRUSH_FAIL,
    damnOf: (c) => damOf(c), tierOf: (c) => tierOf(c), liftOf: (c) => liftT.get(c) || 0, leaderOf: (cars) => leaderOf(cars),
    setFailAt: (n) => { SCHEL_CRUSH_FAIL = Math.max(0, n | 0); return SCHEL_CRUSH_FAIL; }   // 0 = the demon can never end a race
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
