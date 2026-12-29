// ---- scene_undersea.js (v6, Trial 09): "Deep Sea" ----
// A race from the rim of an ocean trench down to its floor, through a sunken city of slimy green stone built at wrong
// angles, past whales, jellyfish, a kraken on a wreck, a sea serpent, an anglerfish and giant isopods, all under the gaze
// of a colossal seated tentacled god. Gameplay: giant tentacles rise at the road edge and slam one HALF of the road
// (telegraphed by a glowing rune circle + bubbles); the other half is always clear. Water zones are strong currents.
// Everything here is private (scDeep_ prefix); the only public effect is the worldRegisterScene call at the bottom.

const scDeep_PTS = [[-205, 64, 70], [-200, 62, -45], [-151, 52, -189], [-74, 40, -216], [64, 26, -245], [126, 14, -172], [87, 6, -30], [120, 4, 43], [191, 10, 96], [200, 22, 174], [57, 36, 225], [-21, 48, 208], [-98, 58, 224], [-198, 62, 174]];
const scDeep_U = { value: 0 };                       // shared shader clock (all animated materials)
const scDeep_HW = 12.5;                                  // road half-width (v6.1 layout.halfWidth; wider than the default 11)
const scDeep_SITES = [0.125, 0.285, 0.535, 0.74];    // tentacle strike sites (t of the near end of the hit area; root 30 m further)
const scDeep_CTH = { x: -55, z: -5 };
const scDeep_SHIP = [0.27, -62];
const scDeep_TUNNELS = [[0.316, 0.432, 'arcade'], [0.600, 0.668, 'bones'], [0.862, 0.915, 'arcade']];
const scDeep_FWALLS = [0.238];                        // r8: ONE Cthulhu wall per lap (user). Kept the one beyond the temple portal (t 0.195) with
                                                      // its nitro pad (0.205-0.220) on a straight run-up; the old t 0.072 one was only ~110 m off the grid.
const scDeep_PILLARS = [[0.935, -1], [0.775, -1], [0.27, 1]]; // (none near the starting grid) // r5: temple pillars that topple across one half (t, side)
const scDeep_CHASE = [[0.12, 0.30, -1], [0.68, 0.855, -1]]; // r5: chase stretches (t start, t end, side the horror runs on) // r2 (t0, t1, roof)                    // wreck (t, lateral)                 // where the colossus sits (infield, 140–225 m from the road)
const scDeep_V = new THREE.Vector3(), scDeep_V2 = new THREE.Vector3(), scDeep_Q = new THREE.Quaternion(), scDeep_E = new THREE.Euler();
const scDeep_M4 = new THREE.Matrix4(), scDeep_S3 = new THREE.Vector3(), scDeep_P3 = new THREE.Vector3();

// ---------- small helpers ----------
function scDeep_rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0; let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function scDeep_ss(a, b, v) { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); }
// transform: position, euler (YXZ), scale, optional shear (x and z drift per unit of height = leaning / wrong angles)
function scDeep_mat(x, y, z, rx, ry, rz, sx, sy, sz, shx, shz) {
  scDeep_E.set(rx || 0, ry || 0, rz || 0, 'YXZ'); scDeep_Q.setFromEuler(scDeep_E);
  const m = new THREE.Matrix4().compose(scDeep_P3.set(x, y, z), scDeep_Q, scDeep_S3.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz));
  if (shx || shz) m.multiply(new THREE.Matrix4().makeShear(0, 0, shx || 0, shz || 0, 0, 0));
  return m;
}
function scDeep_box(w, h, d) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; }

// merge parts [{g, m, c, uv}] into one non-indexed geometry with vertex colours (and wave attributes if `wave`)
function scDeep_merge(parts, wave) {
  let cnt = 0;
  const geos = parts.map((p) => { const g = p.g.index ? p.g.toNonIndexed() : p.g; cnt += g.attributes.position.count; return g; });
  const P = new Float32Array(cnt * 3), N = new Float32Array(cnt * 3), C = new Float32Array(cnt * 3), U = new Float32Array(cnt * 2);
  const W = wave ? new Float32Array(cnt * 4) : null, S = wave ? new Float32Array(cnt * 2) : null;
  const v = scDeep_V, nm = new THREE.Matrix3(), dm = new THREE.Matrix3(), col = new THREE.Color(), I4 = new THREE.Matrix4();
  let o = 0;
  parts.forEach((p, pi) => {
    const g = geos[pi], m = p.m || I4; nm.getNormalMatrix(m); dm.setFromMatrix4(m);
    const pa = g.attributes.position, na = g.attributes.normal, ca = g.attributes.color, ua = g.attributes.uv, wa = g.attributes.aWave, sa = g.attributes.aS;
    col.set(p.c == null ? 0xffffff : p.c);
    const us = p.uv || 1;
    for (let i = 0; i < pa.count; i++, o++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); P[o * 3] = v.x; P[o * 3 + 1] = v.y; P[o * 3 + 2] = v.z;
      if (na) { v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N[o * 3] = v.x; N[o * 3 + 1] = v.y; N[o * 3 + 2] = v.z; }
      if (ca) { C[o * 3] = ca.getX(i); C[o * 3 + 1] = ca.getY(i); C[o * 3 + 2] = ca.getZ(i); } else { C[o * 3] = col.r; C[o * 3 + 1] = col.g; C[o * 3 + 2] = col.b; }
      if (ua) { U[o * 2] = ua.getX(i) * us; U[o * 2 + 1] = ua.getY(i) * us; }
      if (wave && wa) {
        v.set(wa.getX(i), wa.getY(i), wa.getZ(i)).applyMatrix3(dm);
        W[o * 4] = v.x; W[o * 4 + 1] = v.y; W[o * 4 + 2] = v.z; W[o * 4 + 3] = wa.getW(i);
        S[o * 2] = sa.getX(i); S[o * 2 + 1] = sa.getY(i);
      }
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  if (wave) { out.setAttribute('aWave', new THREE.BufferAttribute(W, 4)); out.setAttribute('aS', new THREE.BufferAttribute(S, 2)); }
  out.computeBoundingSphere();
  return out;
}

// material shader hooks: `body` is GLSL added after begin_vertex (may use uT, aWave, aS); fogMul stretches the fog range
function scDeep_hook(mat, key, body, fogMul, attrs) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = scDeep_U;
    sh.vertexShader = 'uniform float uT;\n' + (attrs ? 'attribute vec4 aWave;\nattribute vec2 aS;\n' : '') +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (body || ''));
    if (fogMul) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>',
        '#ifdef USE_FOG\n float fogFactor = smoothstep(fogNear, fogFar * ' + fogMul.toFixed(2) + ', vFogDepth);\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);\n#endif');
    }
  };
  mat.customProgramCacheKey = () => 'scDeep_' + key;
  return mat;
}
// travelling wave along a limb: offset = aWave.xyz * aS.y * sin(aS.x * k - t * w + aWave.w)
function scDeep_waveMat(key, k, w, opt) {
  opt = opt || {};
  const m = opt.basic ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true });
  if (opt.side) m.side = opt.side;
  if (opt.transparent) { m.transparent = true; m.opacity = opt.opacity; m.depthWrite = false; }
  if (opt.emissive) { m.emissive = new THREE.Color(opt.emissive); m.emissiveIntensity = opt.ei || 1; }
  return scDeep_hook(m, key, 'transformed += aWave.xyz * aS.y * sin(aS.x * ' + k.toFixed(3) + ' - uT * ' + w.toFixed(3) + ' + aWave.w);\n' + (opt.extra || ''), opt.fogMul, true);
}

// ---------- tubes (limbs, tentacles, bodies) ----------
function scDeep_tubeGeo(n, rad) {
  const V = (n + 1) * (rad + 1), g = new THREE.BufferGeometry(), uv = new Float32Array(V * 2), idx = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; uv[k * 2] = j / rad; uv[k * 2 + 1] = i / n; }
  for (let i = 0; i < n; i++) for (let j = 0; j < rad; j++) { const a = i * (rad + 1) + j, b = a + rad + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(V * 3), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
// C: flat centre points [x,y,z,...] (n+1), R: radii (n+1). Parallel-transport frames; ring seam starts at `ref` side.
function scDeep_tubeFill(g, C, R, rad, rx, ry, rz) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = R.length - 1;
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i <= n; i++) {
    const a = i > 0 ? i - 1 : 0, b = i < n ? i + 1 : n;
    let tx = C[b * 3] - C[a * 3], ty = C[b * 3 + 1] - C[a * 3 + 1], tz = C[b * 3 + 2] - C[a * 3 + 2];
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    if (i === 0) { nx = rx == null ? 0 : rx; ny = ry == null ? 1 : ry; nz = rz == null ? 0 : rz; if (Math.abs(nx * tx + ny * ty + nz * tz) > 0.95) { nx = 1; ny = 0; nz = 0; } }
    const d = nx * tx + ny * ty + nz * tz; nx -= tx * d; ny -= ty * d; nz -= tz * d;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    for (let j = 0; j <= rad; j++) {
      const an = j / rad * Math.PI * 2, c = Math.cos(an), s = Math.sin(an), k = (i * (rad + 1) + j) * 3;
      const ox = nx * c + bx * s, oy = ny * c + by * s, oz = nz * c + bz * s;
      N[k] = ox; N[k + 1] = oy; N[k + 2] = oz;
      P[k] = C[i * 3] + ox * R[i]; P[k + 1] = C[i * 3 + 1] + oy * R[i]; P[k + 2] = C[i * 3 + 2] + oz * R[i];
    }
  }
  g.attributes.position.needsUpdate = true; g.attributes.normal.needsUpdate = true;
}
// a limb along points pts ([x,y,z] list, smoothed with Catmull-Rom), radius rf(u). o: c, c2 (underside/suckers),
// ref [x,y,z] (seam/up side), n (segments), rad, wave: {dir:[x,y,z], ph, amp, pw}
function scDeep_limb(pts, rf, o) {
  o = o || {};
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
  const n = o.n || 16, rad = o.rad || 8, sp = curve.getSpacedPoints(n);
  const C = new Float32Array((n + 1) * 3), R = [];
  for (let i = 0; i <= n; i++) { C[i * 3] = sp[i].x; C[i * 3 + 1] = sp[i].y; C[i * 3 + 2] = sp[i].z; R.push(rf(i / n)); }
  const g = scDeep_tubeGeo(n, rad), ref = o.ref || [0, 1, 0];
  scDeep_tubeFill(g, C, R, rad, ref[0], ref[1], ref[2]);
  const V = (n + 1) * (rad + 1), col = new Float32Array(V * 3), c1 = new THREE.Color(o.c == null ? 0x888888 : o.c), c2 = new THREE.Color(o.c2 == null ? (o.c == null ? 0x888888 : o.c) : o.c2), tc = new THREE.Color();
  for (let i = 0; i <= n; i++) for (let j = 0; j <= rad; j++) {
    const k = i * (rad + 1) + j, a = j / rad, under = Math.abs(a - 0.5) < 0.17 ? 1 : 0;
    tc.copy(under ? c2 : c1);
    const mot = under ? (((i + (j & 1)) % 2) ? 0.82 : 1.05) : 0.9 + 0.18 * Math.sin(i * 1.7 + j * 2.3);
    col[k * 3] = tc.r * mot; col[k * 3 + 1] = tc.g * mot; col[k * 3 + 2] = tc.b * mot;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (o.wave) {
    const W = new Float32Array(V * 4), S = new Float32Array(V * 2), w = o.wave, dl = Math.hypot(w.dir[0], w.dir[1], w.dir[2]) || 1;
    let s = 0;
    for (let i = 0; i <= n; i++) {
      if (i > 0) s += Math.hypot(C[i * 3] - C[i * 3 - 3], C[i * 3 + 1] - C[i * 3 - 2], C[i * 3 + 2] - C[i * 3 - 1]);
      const wt = (w.amp || 1) * Math.pow(i / n, w.pw == null ? 1.5 : w.pw);
      for (let j = 0; j <= rad; j++) {
        const k = i * (rad + 1) + j;
        W[k * 4] = w.dir[0] / dl; W[k * 4 + 1] = w.dir[1] / dl; W[k * 4 + 2] = w.dir[2] / dl; W[k * 4 + 3] = w.ph || 0;
        S[k * 2] = s; S[k * 2 + 1] = wt;
      }
    }
    g.setAttribute('aWave', new THREE.BufferAttribute(W, 4)); g.setAttribute('aS', new THREE.BufferAttribute(S, 2));
  }
  return g;
}
// give any geometry constant wave attributes (dir, phase, s from coordinate `axis`, weight)
function scDeep_waveAttr(g, dir, ph, sFn, wFn) {
  const pa = g.attributes.position, n = pa.count, W = new Float32Array(n * 4), S = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    W[i * 4] = dir[0]; W[i * 4 + 1] = dir[1]; W[i * 4 + 2] = dir[2]; W[i * 4 + 3] = ph;
    S[i * 2] = sFn(x, y, z); S[i * 2 + 1] = wFn(x, y, z);
  }
  g.setAttribute('aWave', new THREE.BufferAttribute(W, 4)); g.setAttribute('aS', new THREE.BufferAttribute(S, 2));
  return g;
}
function scDeep_sphere(r, ws, hs) { return new THREE.SphereGeometry(r || 1, ws || 14, hs || 10); }

// ---------- r6: non-Euclidean stone ----------
// An irregular prism with its footprint inside the unit square [-0.5,0.5]^2 and height 0..1, built per vertex: the
// cross-section is the square's corners + edge midpoints pushed inwards at random (no right angles; `round` = a jittered
// n-gon instead), and every ring tapers, twists, leans/bends and swells/pinches. flat = faceted stone, else smooth.
function scDeep_aprism(o, r) {
  const seg = o.seg || 3, base = [];
  if (o.round) { const n = o.n || 8; for (let k = 0; k < n; k++) { const a = k / n * 6.283, rr = 0.5 * (1 - (o.rj == null ? 0.15 : o.rj) * r()); base.push([Math.cos(a) * rr, Math.sin(a) * rr]); } }
  else for (const [x, z] of [[0.5, 0.5], [0, 0.5], [-0.5, 0.5], [-0.5, 0], [-0.5, -0.5], [0, -0.5], [0.5, -0.5], [0.5, 0]]) { const k = 1 - (o.rj == null ? 0.22 : o.rj) * r(); base.push([x * k, z * k]); }
  const N = base.length, pos = [], uv = [], idx = [], tp = o.taper == null ? 0.8 : o.taper;
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, sw = o.swell ? o.swell(u) : 1, s = (1 - (1 - tp) * u) * sw, a = (o.twist || 0) * u, ca = Math.cos(a), sa = Math.sin(a);
    const lp = Math.pow(u, o.leanP || 1.6), lx = (o.leanX || 0) * lp, lz = (o.leanZ || 0) * lp;
    for (let k = 0; k <= N; k++) {
      const b = base[k % N], nz = o.noise ? 1 + o.noise * Math.sin(k * 2.3 + i * 1.9 + (o.ph || 0)) : 1, jx = b[0] * s * nz, jz = b[1] * s * nz;
      pos.push(jx * ca - jz * sa + lx, u, jx * sa + jz * ca + lz); uv.push(k / N * 2, u * (o.vr || 1));
    }
  }
  for (let i = 0; i < seg; i++) for (let k = 0; k < N; k++) { const a = i * (N + 1) + k, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const cb = pos.length / 3; pos.push(0, 0, 0); uv.push(0.5, 0);
  const ct = pos.length / 3; { const s = tp * (o.swell ? o.swell(1) : 1), lp = 1; pos.push((o.leanX || 0) * lp, 1, (o.leanZ || 0) * lp); uv.push(0.5, 1); void s; }
  for (let k = 0; k < N; k++) { idx.push(cb, k, k + 1); const t0 = seg * (N + 1); idx.push(ct, t0 + k + 1, t0 + k); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  if (o.flat !== false) g = g.toNonIndexed();
  g.computeVertexNormals();
  return g;
}
// a column that swells and pinches like a stack of vertebrae, flaring at foot and head (radius 1, height 1, like CYL)
function scDeep_vcolGeo(r, k) {
  const pts = [], nb = 3 + Math.floor(r() * 3), ph = r() * 3;
  for (let i = 0; i <= 28; i++) {
    const u = i / 28, flare = Math.max(scDeep_ss(0.1, 0, u), scDeep_ss(0.9, 1, u)) * 0.55;
    pts.push(new THREE.Vector2(0.72 + 0.32 * Math.pow(Math.abs(Math.sin(u * Math.PI * nb + ph)), 0.6) + flare - 0.12 * u * k, u));
  }
  const g = new THREE.LatheGeometry(pts, 9); const pa = g.attributes.position;
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); pa.setX(i, pa.getX(i) + Math.sin(y * 4 + k) * 0.12 * y); } // a slight bend
  g.computeVertexNormals(); return g;
}

// ---------- canvas textures ----------
function scDeep_cv(api, w, h) { const c = api.canvas(w, h); return [c, c.getContext('2d')]; }
function scDeep_stoneTex(api) {
  const [c, g] = scDeep_cv(api, 256, 256), r = scDeep_rng(11);
  g.fillStyle = '#8a9a88'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) { // mottled slime blotches
    const x = r() * 256, y = r() * 256, rr = 6 + r() * 26, v = r();
    g.fillStyle = v < 0.5 ? 'rgba(40,90,50,' + (0.12 + r() * 0.2) + ')' : 'rgba(150,170,140,' + (0.08 + r() * 0.15) + ')';
    g.beginPath(); g.arc(x, y, rr, 0, 6.283); g.fill();
  }
  for (let i = 0; i < 60; i++) { // slime drips
    const x = r() * 256, y = r() * 200, l = 20 + r() * 90;
    g.fillStyle = 'rgba(30,70,40,' + (0.2 + r() * 0.25) + ')'; g.fillRect(x, y, 2 + r() * 4, l);
  }
  g.strokeStyle = 'rgba(25,40,30,0.55)'; g.lineWidth = 3; // block seams
  for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(0, y + (r() * 6 - 3)); g.lineTo(256, y + (r() * 6 - 3)); g.stroke(); }
  for (let k = 0; k < 10; k++) { const x = r() * 256, y = Math.floor(r() * 4) * 64; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() * 30 - 15), y + 64); g.stroke(); }
  g.strokeStyle = 'rgba(20,35,25,0.6)'; g.lineWidth = 2; // carved glyphs
  for (let k = 0; k < 18; k++) {
    const x = r() * 230, y = r() * 230; g.beginPath();
    if (r() < 0.5) g.arc(x + 10, y + 10, 6 + r() * 6, r() * 3, 3 + r() * 3); else { g.moveTo(x, y); g.lineTo(x + 14, y + 6); g.lineTo(x + 4, y + 18); g.lineTo(x + 18, y + 22); }
    g.stroke();
  }
  return api.tex(c);
}
function scDeep_roadTex(api) {
  const [c, g] = scDeep_cv(api, 256, 512), r = scDeep_rng(5);
  g.fillStyle = '#1b2624'; g.fillRect(0, 0, 256, 512);
  // irregular basalt flagstones in rows
  let y = 0;
  while (y < 512) {
    const h = 44 + r() * 30, hh = Math.min(h, 512 - y); let x = 0;
    while (x < 256) {
      const w = 40 + r() * 46, ww = Math.min(w, 256 - x), v = 52 + r() * 26 | 0;
      g.fillStyle = 'rgb(' + (v - 10) + ',' + (v + 4) + ',' + (v - 2) + ')';
      g.fillRect(x + 3, y + 3, ww - 6, hh - 6);
      for (let i = 0; i < 26; i++) { const q = 30 + r() * 50 | 0; g.fillStyle = 'rgba(' + q + ',' + (q + 12) + ',' + (q + 4) + ',0.35)'; g.fillRect(x + 4 + r() * (ww - 12), y + 4 + r() * (hh - 12), 3 + r() * 6, 2 + r() * 3); }
      x += w;
    }
    y += h;
  }
  g.fillStyle = 'rgba(40,110,70,0.5)'; // moss in the seams
  for (let i = 0; i < 260; i++) g.fillRect(r() * 256, r() * 512, 2 + r() * 5, 2 + r() * 3);
  g.fillStyle = 'rgba(90,255,200,0.55)'; // faint glowing centre glyph marks (lane guide)
  for (let k = 0; k < 4; k++) { const yy = k * 128 + 30; g.fillRect(124, yy, 8, 40); g.fillRect(118, yy + 46, 20, 5); }
  g.fillStyle = 'rgba(120,255,210,0.35)';
  g.fillRect(6, 0, 4, 512); g.fillRect(246, 0, 4, 512);
  const t = api.tex(c); t.anisotropy = 8; return t;
}
function scDeep_causticTex(api) { // tileable Voronoi-edge caustic network
  const S = 128, [c, g] = scDeep_cv(api, S, S), r = scDeep_rng(21), pts = [], img = g.createImageData(S, S);
  for (let i = 0; i < 22; i++) pts.push([r() * S, r() * S]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let d1 = 1e9, d2 = 1e9;
    for (const p of pts) for (let ox = -S; ox <= S; ox += S) for (let oy = -S; oy <= S; oy += S) {
      const d = Math.hypot(x - p[0] - ox, y - p[1] - oy);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    const v = Math.exp(-(d2 - d1) * 0.45) * 255, k = (y * S + x) * 4;
    img.data[k] = v * 0.8; img.data[k + 1] = v; img.data[k + 2] = v; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = api.tex(c); t.colorSpace = THREE.NoColorSpace; return t;
}
function scDeep_shaftTex(api) {
  const [c, g] = scDeep_cv(api, 64, 256);
  const img = g.createImageData(64, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) {
    const u = x / 63, v = 1 - y / 255, h = Math.pow(Math.sin(Math.PI * u), 2) * (0.75 + 0.25 * Math.sin(u * 23 + v * 3));
    const a = h * (0.15 + 0.85 * Math.pow(v, 1.4)) * 255, k = (y * 64 + x) * 4;
    img.data[k] = a; img.data[k + 1] = a; img.data[k + 2] = a; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return new THREE.CanvasTexture(c);
}
function scDeep_dotTex(api, ring) {
  const [c, g] = scDeep_cv(api, 32, 32), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  if (ring) { gr.addColorStop(0, 'rgba(255,255,255,0.15)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.85, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
function scDeep_runeTex(api, col, glow) { // glowing summoning circle (additive: black = transparent)
  const [c, g] = scDeep_cv(api, 256, 256), r = scDeep_rng(77);
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
  g.translate(128, 128); g.strokeStyle = col || '#9dffd0'; g.shadowColor = glow || '#40ff9a'; g.shadowBlur = 10;
  g.lineWidth = 7; g.beginPath(); g.arc(0, 0, 118, 0, 6.283); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 100, 0, 6.283); g.stroke();
  g.beginPath(); g.arc(0, 0, 52, 0, 6.283); g.stroke();
  g.lineWidth = 4; g.beginPath(); // seven-pointed star (odd count: never quite symmetric)
  for (let k = 0; k <= 7; k++) { const a = k * 6.283 * 3 / 7 - 1.57; const x = Math.cos(a) * 100, y = Math.sin(a) * 100; k ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke();
  g.lineWidth = 3; g.fillStyle = col || '#c8ffe6';
  for (let k = 0; k < 21; k++) { // glyph ring between the circles
    const a = k / 21 * 6.283; g.save(); g.rotate(a); g.translate(0, -109);
    g.beginPath(); const t = Math.floor(r() * 4);
    if (t === 0) { g.moveTo(-4, -5); g.lineTo(4, 5); g.moveTo(4, -5); g.lineTo(-4, 5); } else if (t === 1) g.arc(0, 0, 4, 0, 4.5);
    else if (t === 2) { g.moveTo(-5, 4); g.lineTo(0, -5); g.lineTo(5, 4); } else { g.moveTo(-5, 0); g.lineTo(5, 0); g.moveTo(0, -5); g.lineTo(0, 5); }
    g.stroke(); g.restore();
  }
  g.beginPath(); g.arc(0, 0, 14, 0, 6.283); g.fill();
  return new THREE.CanvasTexture(c);
}
function scDeep_bandTex(api) {
  const [c, g] = scDeep_cv(api, 64, 256), r = scDeep_rng(9);
  g.fillStyle = '#000'; g.fillRect(0, 0, 64, 256);
  g.fillStyle = 'rgba(60,255,160,0.35)'; g.fillRect(0, 0, 64, 256);
  g.fillStyle = '#000'; g.fillRect(6, 0, 52, 256);
  g.strokeStyle = '#7dffc0'; g.lineWidth = 3;
  for (let y = 10; y < 256; y += 32) { g.beginPath(); g.moveTo(20 + r() * 8, y); g.lineTo(44 - r() * 8, y + 12); g.lineTo(22 + r() * 6, y + 22); g.stroke(); }
  return new THREE.CanvasTexture(c);
}

// ---------- track / layout / theme ----------
const scDeep_LAYOUT = {
  crests: [[0.10, 0.012, 2], [0.975, 0.010, 2]],   // r2: no crests before bends (cars flew off at 0.345)
  halfWidth: scDeep_HW,
  zones: [
    { type: 'nitro', t0: 0.040, t1: 0.055, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.205, t1: 0.220, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.385, t1: 0.400, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.575, t1: 0.590, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.815, t1: 0.830, l0: -5, l1: 5 },
    { type: 'nitro', t0: 0.955, t1: 0.968, l0: -5, l1: 5 },
    { type: 'water', t0: 0.165, t1: 0.195, l0: -scDeep_HW, l1: scDeep_HW },   // strong currents
    { type: 'water', t0: 0.445, t1: 0.470, l0: -scDeep_HW, l1: 2 },
    { type: 'water', t0: 0.665, t1: 0.695, l0: -2, l1: scDeep_HW }
  ],
  obst: [[0.092, 6, 0], [0.152, -6, 1], [0.262, -6, 0], [0.320, 6, 1], [0.362, -5.5, 2], [0.420, 6, 0],
    [0.482, -6, 1], [0.505, 6, 2], [0.600, -6, 0], [0.640, 5.5, 1], [0.712, -6, 2], [0.790, 6, 0], [0.850, -6, 1], [0.930, 5.5, 2]],
  cans: [[0.100, 0], [0.250, 3], [0.270, -2], [0.345, 0], [0.410, -3], [0.500, 2], [0.620, 0], [0.700, -3], [0.780, 4], [0.900, 0], [0.975, -3]],
  peaks: null, hs: 0.12, baseK: 0.55
};
const scDeep_THEME = {
  // r3: murkier, greener, gloomier water; visibility ~165 m (the far fog hides scenery; hazards carry their own glow)
  sky: 0x05201c, fog: [0x0a2a25, 4, 165], road: 'stone', edge: 'custom', edgeColors: [0x5affe6, 0xc0a4ff],
  skyDome: [0x10403a, 0x0a2a25], sunGlow: [0x7fe8c0, 0.28],
  hemi: [0x6fc0a4, 0x081a14, 0.9], amb: [0x1e4c42, 0.5], sun: [0x98e8c8, 0.85, [60, 420, -60]],
  ramp: { grass: 0x4f6a5a, grass2: 0x3f5a52, rock: 0x2b4042, rock2: 0x223234, snow: 0x5a7a70, rockH: [24, 70], rockHK: 0.8, rockSlope: [0.4, 0.9], snowH: [999, 1000], snowKill: 0 },
  roadTex: () => scDeep_roadTex({ canvas: world_canvas, tex: world_tex }), roadRough: 0.9, roadMetal: 0.02, roadEmissive: 0x2a8a70, roadEmissiveK: 0.12, roadVS: 16,
  skin: { body: 0x3d5a48, metal: 0, tip: 0x6dffb8, ring: 0x223a2c, crate: 0x4a5a3a, band: 0x7dffb0, beam: 0x5affc0, post: 0x3d5a48, cap: 0x2c4038 }
};

// ---------- builders ----------
function scDeep_build(root, api) {
  const T0 = performance.now();
  const L = api.TRACK.length, ts = api.trackSample, tq = api.trackQuery, gh = api.groundHeight;
  const ownTex = []; // textures held only in ShaderMaterial uniforms (world dispose doesn't see them)
  const rnd = scDeep_rng(1234);
  const colliders = [], upd = [], glows = [];
  const F = (t, lat) => { const s = ts(t); return { x: s.x - s.dz * lat, z: s.z + s.dx * lat, y: s.y, dx: s.dx, dz: s.dz, rx: -s.dz, rz: s.dx, a: Math.atan2(s.dx, s.dz) }; };
  const HW = api.TRACK.halfWidth || 11;
  const DG = F(0.50, -(HW + 42));                       // r3: Dagon's pit (outside the loop, in view as you leave the first tunnel)
  const dgA = F(0.44, -HW), dgB = F(0.56, -HW);
  const inLane = (x, z) => { // keep the sightline from the road to Dagon free of ruins and pillars
    const sgn = (ax, az, bx, bz) => (x - bx) * (az - bz) - (ax - bx) * (z - bz);
    const d1 = sgn(dgA.x, dgA.z, dgB.x, dgB.z), d2 = sgn(dgB.x, dgB.z, DG.x, DG.z), d3 = sgn(DG.x, DG.z, dgA.x, dgA.z);
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) || Math.hypot(x - DG.x, z - DG.z) < 30;
  };
  const C1P = F(0.52, -(HW + 205)), C1R = F(0.52, -(HW + 6)); // r6: Citadel 1 and the road point it is seen from
  const inLaneC1 = (x, z) => { const ex = C1P.x - C1R.x, ez = C1P.z - C1R.z, l2 = ex * ex + ez * ez, u = Math.max(0, Math.min(1, ((x - C1R.x) * ex + (z - C1R.z) * ez) / l2)); return Math.hypot(x - C1R.x - ex * u, z - C1R.z - ez * u) < 16 + 40 * u; };
  const clear = (x, z, r) => tq(x, z).dist > r + HW + 3 && !inLane(x, z) && !inLaneC1(x, z);
  const focus = { x: 0, y: 20, z: 0, a: 0, has: false };
  const dotTex = scDeep_dotTex(api, false), bubTex = scDeep_dotTex(api, true);
  const glowTex = api.glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
  const addGlow = (parent, x, y, z, size, color, op) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: op, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
    sp.position.set(x, y, z); sp.scale.set(size, size, 1); parent.add(sp); glows.push({ sp, op, k: 1 });
    return glows[glows.length - 1];
  };

  // ===== sky: caustic ceiling, light shafts, particles =====
  {
    const cTex = scDeep_causticTex(api);
    const mkCeil = (y, rep, op, col) => {
      const g = new THREE.CircleGeometry(900, 40); g.rotateX(Math.PI / 2);
      const pa = g.attributes.position, cc = new Float32Array(pa.count * 3);
      for (let i = 0; i < pa.count; i++) { const k = Math.pow(Math.max(0, 1 - Math.hypot(pa.getX(i), pa.getZ(i)) / 900), 1.6); cc[i * 3] = cc[i * 3 + 1] = cc[i * 3 + 2] = k; }
      g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      const tx = rep === 14 ? cTex : cTex.clone(); tx.needsUpdate = true; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rep, rep);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tx, color: col, vertexColors: true, transparent: true, opacity: op, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      m.position.y = y; m.renderOrder = -8; m.frustumCulled = false; root.add(m);
      return { m, tx, rep };
    };
    const c1 = mkCeil(250, 14, 0.2, 0x7fe8d0), c2 = mkCeil(262, 9, 0.12, 0x50c0a0);
    upd.push((dt, time) => {
      for (const [c, sx, sz] of [[c1, 0.012, 0.007], [c2, -0.008, 0.011]]) {
        c.m.position.x = focus.x; c.m.position.z = focus.z;
        c.tx.offset.set(focus.x / 1800 * c.rep + time * sx, -focus.z / 1800 * c.rep + time * sz);
      }
    });
    // light shafts from the surface (crossed quads, merged)
    const parts = [], sg = new THREE.PlaneGeometry(1, 1); sg.translate(0, 0.5, 0);
    for (let i = 0; i < 22; i++) {
      const t = (i + rnd() * 0.6) / 22, lat = (rnd() < 0.5 ? -1 : 1) * (HW + 7 + rnd() * 80), p = F(t, lat);
      const y0 = gh(p.x, p.z) - 2, h = 262 - y0, w = 9 + rnd() * 16, tilt = 0.14 + rnd() * 0.06;
      for (const ry of [0.3, 0.3 + Math.PI / 2]) parts.push({ g: sg, m: scDeep_mat(p.x, y0, p.z, 0, ry, tilt, w, h, 1), c: 0xffffff });
    }
    const shafts = new THREE.Mesh(scDeep_merge(parts), new THREE.MeshBasicMaterial({ map: scDeep_shaftTex(api), color: 0x9ff8ff, vertexColors: true, transparent: true, opacity: 0.17, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    shafts.frustumCulled = false; root.add(shafts);
    upd.push((dt, time) => { shafts.material.opacity = 0.075 + 0.03 * Math.sin(time * 0.7) + 0.02 * Math.sin(time * 1.9); });
    // marine snow + rising bubbles around the camera
    const mkParts = (N, B, size, tex, color, op, vy, wob) => {
      const base = new Float32Array(N * 3), pos = new Float32Array(N * 3), ph = new Float32Array(N);
      for (let i = 0; i < N; i++) { base[i * 3] = rnd() * B[0]; base[i * 3 + 1] = rnd() * B[1]; base[i * 3 + 2] = rnd() * B[2]; ph[i] = rnd() * 6.28; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pts = new THREE.Points(g, new THREE.PointsMaterial({ color, size, map: tex, transparent: true, opacity: op, depthWrite: false, sizeAttenuation: true }));
      pts.frustumCulled = false; root.add(pts);
      const wrap = (v, m) => ((v % m) + m) % m;
      upd.push((dt, time) => {
        pts.position.set(focus.x, focus.y, focus.z);
        for (let i = 0; i < N; i++) {
          const j = i * 3, sp = 0.6 + (ph[i] % 1) * 0.8;
          pos[j] = wrap(base[j] + Math.sin(time * 0.5 * sp + ph[i]) * wob + time * 0.8 - focus.x, B[0]) - B[0] / 2;
          pos[j + 1] = wrap(base[j + 1] + time * vy * sp - focus.y, B[1]) - B[1] * 0.4;
          pos[j + 2] = wrap(base[j + 2] + Math.cos(time * 0.6 * sp + ph[i]) * wob + time * 0.3 - focus.z, B[2]) - B[2] / 2;
        }
        g.attributes.position.needsUpdate = true;
      });
    };
    mkParts(1800, [170, 80, 170], 0.42, dotTex, 0xd8f4ec, 0.75, -0.55, 1.5);
    mkParts(260, [110, 60, 110], 0.75, bubTex, 0xcffcff, 0.8, 3.2, 0.6);
  }

  // ===== seabed cover: rocks, trench columns, kelp, coral, anemones, roadside glow bulbs =====
  {
    const IM = (geo, mat, list, colors) => {
      const im = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
      list.forEach((m, i) => { im.setMatrixAt(i, m); if (colors) im.setColorAt(i, colors[i]); });
      im.count = list.length; im.computeBoundingSphere(); root.add(im); return im;
    };
    // rocks
    const rk = [], rkc = [], tc = new THREE.Color();
    for (let i = 0; i < 280; i++) {
      const t = rnd(), lat = (rnd() < 0.5 ? -1 : 1) * (HW + 4 + Math.pow(rnd(), 1.5) * 110), p = F(t, lat), s = 0.8 + Math.pow(rnd(), 2) * 6;
      if (!clear(p.x, p.z, s)) continue;
      rk.push(scDeep_mat(p.x, gh(p.x, p.z) - s * 0.3, p.z, rnd() * 3, rnd() * 6, rnd() * 3, s * (0.8 + rnd() * 0.6), s * (0.5 + rnd() * 0.4), s * (0.8 + rnd() * 0.6)));
      rkc.push(tc.setHSL(0.38 + rnd() * 0.12, 0.12 + rnd() * 0.15, 0.22 + rnd() * 0.12).clone());
    }
    IM(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), rk, rkc);
    // basalt columns: the trench walls outside the loop (+ a few beyond the infield)
    const bc = [], bcc = [];
    for (let i = 0; i < 230; i++) {
      const t = rnd(), lat = -(HW + 47 + rnd() * 130), p = F(t, lat), r = 4 + rnd() * 7;
      if (!clear(p.x, p.z, r + 30)) continue;
      const depth = Math.max(0, 1 - Math.abs(t - 0.5) * 2.2); // taller walls deeper in the trench
      const h = 30 + rnd() * 50 + depth * 70;
      bc.push(scDeep_mat(p.x, gh(p.x, p.z) - 3, p.z, (rnd() - 0.5) * 0.12, rnd() * 6, (rnd() - 0.5) * 0.12, r, h, r));
      bcc.push(tc.setHSL(0.45 + rnd() * 0.06, 0.15, 0.13 + rnd() * 0.08).clone());
    }
    const colG = scDeep_aprism({ round: true, n: 6, rj: 0.25, seg: 8, taper: 0.3, twist: 0.7, leanX: 0.35, leanZ: -0.2, leanP: 1.8, swell: (u) => 1 + 0.12 * Math.sin(u * 14), noise: 0.05 }, scDeep_rng(77)); // r6: tapering, twisting, leaning basalt fangs
    IM(colG, new THREE.MeshLambertMaterial({ color: 0xffffff }), bc, bcc);
    // kelp forests (instanced ribbons swaying in the current)
    const kg = (() => {
      const a = new THREE.PlaneGeometry(1.8, 1, 1, 8); a.translate(0, 0.5, 0);
      const b = a.clone(); b.rotateY(Math.PI / 2);
      const pa = a.attributes.position; // ribbon edges wave
      for (const g of [a, b]) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (0.55 + 0.45 * Math.sin(y * 9))); p.setZ(i, p.getZ(i) * (0.55 + 0.45 * Math.sin(y * 9))); } }
      void pa;
      return scDeep_merge([{ g: a, c: 0xffffff }, { g: b, c: 0xffffff }]);
    })();
    const kl = [], klc = [], ship = F(scDeep_SHIP[0], scDeep_SHIP[1] - (HW - 11));
    for (let c = 0; c < 46; c++) {
      const r0 = rnd(), t = r0 < 0.45 ? (0.86 + rnd() * 0.38) % 1 : r0 < 0.75 ? 0.2 + rnd() * 0.16 : 0.62 + rnd() * 0.16;
      const lat = (rnd() < 0.5 ? -1 : 1) * (HW + 8 + rnd() * 55), p = F(t, lat);
      for (let k = 0; k < 14; k++) {
        const x = p.x + (rnd() - 0.5) * 18, z = p.z + (rnd() - 0.5) * 18;
        if (!clear(x, z, 1.5) || Math.hypot(x - ship.x, z - ship.z) < 38) continue;
        const h = 12 + rnd() * 22;
        kl.push(scDeep_mat(x, gh(x, z) - 0.5, z, 0, rnd() * 6, 0, 0.8 + rnd() * 0.6, h, 1));
        klc.push(tc.setHSL(0.16 + rnd() * 0.1, 0.45 + rnd() * 0.2, 0.22 + rnd() * 0.12).clone());
      }
    }
    const sway = '#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;\n#else\n float ph = 0.0;\n#endif\n' +
      'float hh = max(position.y, 0.0);\n transformed.x += sin(uT * 1.1 + ph + hh * 2.2) * hh * hh * SWX;\n transformed.z += cos(uT * 0.8 + ph * 1.3 + hh * 1.7) * hh * hh * SWZ;\n';
    const kelpMat = scDeep_hook(new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide }), 'kelp', sway.replace('SWX', '0.22').replace('SWZ', '0.16'));
    IM(kg, kelpMat, kl, klc);
    // coral: branching, brain and fan; instanced with colours
    const coralCols = [0xff6a8a, 0xff9a4a, 0xb070ff, 0xffd060, 0x60e0d0, 0xff4f6a, 0xe0a0ff];
    const branch = (() => {
      const parts = [], cy = new THREE.CylinderGeometry(0.12, 0.2, 1, 5); cy.translate(0, 0.5, 0);
      const r = scDeep_rng(3);
      const grow = (x, y, z, ax, az, len, d) => {
        parts.push({ g: cy, m: scDeep_mat(x, y, z, ax, 0, az, 1 + d * 0.3, len, 1 + d * 0.3) });
        if (d <= 0) return;
        const ex = x + Math.sin(az) * -len * Math.cos(ax), ey = y + len * Math.cos(az) * Math.cos(ax), ez = z + Math.sin(ax) * len;
        for (let k = 0; k < 2; k++) grow(ex, ey, ez, ax + (r() - 0.5) * 1.2, az + (r() - 0.5) * 1.2, len * 0.75, d - 1);
      };
      grow(0, 0, 0, 0, 0, 1.2, 3);
      return scDeep_merge(parts);
    })();
    const brain = new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    { const p = brain.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.08 * Math.sin(p.getX(i) * 9) * Math.sin(p.getZ(i) * 9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.7 * k, p.getZ(i) * k); } brain.computeVertexNormals(); }
    const fan = new THREE.CircleGeometry(1, 12, 0, Math.PI); fan.translate(0, 0.08, 0);
    const lists = [[], [], []], cols = [[], [], []];
    for (let i = 0; i < 360; i++) {
      const t = rnd() < 0.5 ? 0.17 + rnd() * 0.24 : 0.58 + rnd() * 0.3, lat = (rnd() < 0.5 ? -1 : 1) * (HW + 3.5 + Math.pow(rnd(), 1.4) * 45), p = F(t, lat);
      const kind = i % 3, s = kind === 0 ? 1.2 + rnd() * 1.8 : kind === 1 ? 0.8 + rnd() * 1.6 : 1.4 + rnd() * 2.2;
      if (!clear(p.x, p.z, s * 0.5)) continue;
      lists[kind].push(scDeep_mat(p.x, gh(p.x, p.z) - 0.2, p.z, 0, rnd() * 6, 0, s, s, s));
      cols[kind].push(new THREE.Color(coralCols[Math.floor(rnd() * coralCols.length)]).multiplyScalar(0.8 + rnd() * 0.4));
    }
    const coralMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x0a1414 });
    IM(branch, coralMat, lists[0], cols[0]);
    IM(brain, coralMat, lists[1], cols[1]);
    IM(fan, new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, emissive: 0x0a1414 }), lists[2], cols[2]);
    // bioluminescent anemones (glow, sway) near the road
    const anem = (() => {
      const parts = [{ g: new THREE.CylinderGeometry(0.35, 0.5, 0.9, 7).translate(0, 0.45, 0), c: 0x777777 }];
      const tg = new THREE.ConeGeometry(0.07, 1.3, 4); tg.translate(0, 0.65, 0);
      for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, rr = 0.15 + (k % 2) * 0.15; parts.push({ g: tg, m: scDeep_mat(Math.cos(a) * rr, 0.85, Math.sin(a) * rr, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6), c: 0xffffff }); }
      return scDeep_merge(parts);
    })();
    const an = [], anc = [], aCols = [0xff6ad8, 0x6affe0, 0xffb060, 0x9a7bff];
    for (let i = 0; i < 220; i++) {
      const t = rnd(), lat = (rnd() < 0.5 ? -1 : 1) * (HW + 3.5 + rnd() * 16), p = F(t, lat), s = 0.9 + rnd() * 1.4;
      if (!clear(p.x, p.z, 0)) continue;
      an.push(scDeep_mat(p.x, gh(p.x, p.z) - 0.1, p.z, 0, rnd() * 6, 0, s, s, s));
      anc.push(new THREE.Color(aCols[Math.floor(rnd() * aCols.length)]));
    }
    IM(anem, scDeep_hook(new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }), 'anem', sway.replace('SWX', '0.08').replace('SWZ', '0.08')), an, anc);
    // roadside glow bulbs (bioluminescent stalks every ~22 m, both sides)
    const nB = Math.floor(L / 12), stalks = [], bulbs = [], bc2 = [];
    for (let i = 0; i < nB; i++) for (let sd = -1; sd <= 1; sd += 2) {
      const p = F((i + (sd > 0 ? 0.5 : 0)) / nB, sd * (HW + 2.4)), y = p.y;
      stalks.push(scDeep_mat(p.x, y, p.z, 0, 0, (sd) * 0.08, 1, 1, 1));
      bulbs.push(scDeep_mat(p.x - p.rx * sd * 0.18, y + 2.3, p.z - p.rz * sd * 0.18, 0, 0, 0, 1, 1, 1));
      bc2.push(new THREE.Color(sd < 0 ? 0x2affd0 : 0x8a7bff));
    }
    const stG = new THREE.CylinderGeometry(0.08, 0.16, 2.2, 5); stG.translate(0, 1.1, 0);
    IM(stG, new THREE.MeshLambertMaterial({ color: 0x2a3a34 }), stalks);
    IM(new THREE.SphereGeometry(0.55, 8, 6), scDeep_hook(new THREE.MeshBasicMaterial({ color: 0xffffff }), 'bulb', '', 2.0), bulbs, bc2);
    // r2: soft glowing bands just outside both road edges, so the edge reads in the dark
    for (const [l0, l1, c] of [[-HW - 2.6, -HW - 0.8, 0x2affd0], [HW + 0.8, HW + 2.6, 0xa58aff]]) root.add(new THREE.Mesh(api.strip(0, 1, l0, l1, 0.1, 1600, 10), scDeep_hook(api.polyOff(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending }), 2), 'edgeBand', '', 2.2)));
  }

  // ===== the sunken city: slimy green stone at wrong angles (one merged mesh + one glowing glyph mesh) =====
  const stone = [], glyph = [];
  const stoneCols = [0x5a6e58, 0x4d6450, 0x62735a, 0x46604e, 0x587060];
  const sc = () => stoneCols[Math.floor(rnd() * stoneCols.length)];
  const BOX = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), CYL = new THREE.CylinderGeometry(1, 1, 1, 8).translate(0, 0.5, 0);
  const OCT = new THREE.OctahedronGeometry(1, 0), GLY = new THREE.BoxGeometry(1, 1, 1);
  // r6: alien blocks (replace cuboids), vertebra columns, towers/spires
  const ABOXV = Array.from({ length: 8 }, (_, i) => { const r = scDeep_rng(100 + i); return scDeep_aprism({ seg: 3, rj: 0.26, taper: 0.62 + r() * 0.3, twist: (r() - 0.5) * 0.5, leanX: (r() - 0.5) * 0.22, leanZ: (r() - 0.5) * 0.16, noise: 0.06, ph: i }, r); });
  const abox = () => ABOXV[Math.floor(rnd() * ABOXV.length)];
  const VCOLV = Array.from({ length: 4 }, (_, i) => scDeep_vcolGeo(scDeep_rng(150 + i), i));
  const vcol = () => VCOLV[Math.floor(rnd() * VCOLV.length)];
  const TOWV = Array.from({ length: 10 }, (_, i) => { const r = scDeep_rng(200 + i), o = { round: i % 3 === 0, n: 7, rj: 0.28, seg: 12, taper: 0.18 + r() * 0.35, twist: (r() - 0.5) * 1.8, leanX: (r() - 0.5) * 1.1, leanZ: (r() - 0.5) * 0.7, leanP: 1.9, swell: (u) => 1 + 0.13 * Math.sin(u * 11 + i) + 0.1 * Math.sin(u * 23 + i * 2), noise: 0.05, ph: i }; return { g: scDeep_aprism(o, r), o }; });
  const tower = () => TOWV[Math.floor(rnd() * TOWV.length)];
  const towAt = (o, u) => ({ s: 1 - (1 - o.taper) * u, lx: o.leanX * Math.pow(u, o.leanP), lz: o.leanZ * Math.pow(u, o.leanP) }); // a tower's centre/scale at height u
  const addGlyphs = (M, w, h, d, n) => { // little glowing marks on the +z face of a unit-ish block transformed by M
    for (let k = 0; k < n; k++) {
      const gx = (rnd() - 0.5) * w * 0.6, gy = h * (0.2 + rnd() * 0.7), gw = 0.5 + rnd() * 1.2, gh2 = 0.4 + rnd() * 1.6;
      glyph.push({ g: GLY, m: M.clone().multiply(scDeep_mat(gx, gy, d / 2 + 0.06, 0, 0, rnd() < 0.3 ? 0.6 : 0, gw, gh2, 0.12)), c: 0xffffff });
    }
  };
  const monolith = (x, z, w, h, d, ry) => { // r6: a R'lyeh tower: tall, tapering, twisting, leaning wrong; shards, reliefs, eyes
    const H = h * 1.7, y = gh(x, z) - 2, shx = (rnd() - 0.5) * 0.3, shz = (rnd() - 0.5) * 0.2;
    const M = scDeep_mat(x, y, z, 0, ry, 0, 1, 1, 1, shx, shz), T = tower(), o = T.o;
    stone.push({ g: T.g, m: M.clone().multiply(scDeep_mat(0, 0, 0, 0, 0, 0, w, H, d)), c: sc(), uv: Math.max(w, H) / 14 });
    if (rnd() < 0.55) { // an overhanging shard jutting out at an acute angle, defying gravity
      const u = 0.55 + rnd() * 0.25, q = towAt(o, u), sd = rnd() < 0.5 ? -1 : 1;
      stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(q.lx * w, u * H, q.lz * d, (rnd() - 0.5) * 0.4, rnd() * 6, sd * (0.85 + rnd() * 0.5), w * 0.35, H * (0.22 + rnd() * 0.2), d * 0.28)), c: sc() });
    }
    if (rnd() < 0.45) { // a tentacle carved spiralling up around it
      const pts = [], a0 = rnd() * 6, turns = 1.2 + rnd();
      for (let k = 0; k <= 10; k++) { const u = 0.04 + k / 10 * 0.55, q = towAt(o, u), a = a0 + u * turns * 6.283, rr = 0.5 * q.s; pts.push([q.lx * w + Math.cos(a) * rr * w, u * H, q.lz * d + Math.sin(a) * rr * d]); }
      const tg = scDeep_limb(pts, (u) => 0.9 * (1 - u * 0.75) * Math.min(w, d) * 0.12 + 0.2, { c: 0x2e3e34, n: 30, rad: 6 });
      stone.push({ g: tg, m: M.clone(), c: null });
    }
    if (rnd() < 0.6) { // carved eyes / glyph sockets that glow, low on the face (where the footprint is still the base)
      const n = 2 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) glyph.push({ g: scDeep_sphere(0.35 + rnd() * 0.3, 8, 6), m: M.clone().multiply(scDeep_mat((rnd() - 0.5) * w * 0.4, H * (0.03 + rnd() * 0.1), d * 0.42, 0, 0, 0, 1, 1, 0.6)), c: 0xffffff });
    }
    return { y, top: y + H };
  };
  const gate = (t) => { // trapezoid gateway across the road; posts lean differently, lintel tilted
    const p = F(t, 0), y = p.y, M = scDeep_mat(p.x, y, p.z, 0, p.a, 0);
    const lean = [(rnd() * 0.12 + 0.05), -(rnd() * 0.08)];
    [-(HW + 5.5), HW + 5.5].forEach((lx, i) => {
      const pm = M.clone().multiply(scDeep_mat(lx, -1, 0, 0, 0, 0, 1, 1, 1, (lx < 0 ? 1 : -1) * lean[i], 0));
      stone.push({ g: tower().g, m: pm.clone().multiply(scDeep_mat(0, 0, 0, 0, 0, 0, 4.2, 24, 4.2)), c: sc(), uv: 1.5 });
      for (let k = 0; k < 3; k++) glyph.push({ g: scDeep_sphere(0.35, 8, 6), m: pm.clone().multiply(scDeep_mat((k - 1) * 0.7, 3 + k * 1.4, -1.7, 0, 0, 0, 1, 1, 0.6)), c: 0xffffff });
      colliders.push({ kind: 'circle', x: p.x + p.rx * lx, z: p.z + p.rz * lx, r: 2.7, top: y + 17 });
    });
    const tilt = (rnd() - 0.5) * 0.14;
    { const pts = [], X = HW + 7, ph = rnd() * 6; for (let k = 0; k <= 10; k++) { const u = k / 10; pts.push([-X + 2 * X * u, 15.5 + 3.5 * Math.sin(Math.PI * u) + 1.1 * Math.sin(u * 9 + ph) + tilt * 20 * (u - 0.5), Math.sin(u * 6 + ph) * 1.4]); }
      stone.push({ g: scDeep_limb(pts, (u) => 1.9 - 0.6 * Math.sin(u * Math.PI) + 0.35 * Math.sin(u * 19 + ph), { c: 0x4e6052, n: 30, rad: 7 }), m: M.clone(), c: null }); } // a warped, sagging-and-rising beam
    stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat((rnd() - 0.5) * 10, 21, 0, 0.3, 0.15, -tilt * 4 + 0.5, 10, 4, 3.6)), c: sc() });
    glyph.push({ g: new THREE.TorusGeometry(2.2, 0.25, 6, 18), m: M.clone().multiply(scDeep_mat(0, 17, 2.3, 0, 0, 0)), c: 0xffffff });
  };
  const ziggurat = (x, z, s, ry) => {
    let y = gh(x, z) - 2, ox = 0, oz = 0;
    for (let k = 0; k < 6; k++) {
      const w = s * (1 - k * 0.15), h = s * 0.16;
      const M = scDeep_mat(x + ox, y, z + oz, (rnd() - 0.5) * 0.06, ry + k * 0.21, (rnd() - 0.5) * 0.08, 1, 1, 1, 0.05, 0);
      stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(0, 0, 0, 0, 0, 0, w, h, w)), c: sc(), uv: w / 12 });
      if (k === 5) glyph.push({ g: GLY, m: M.clone().multiply(scDeep_mat(0, h * 0.2, w / 2 + 0.06, 0, 0, 0, w * 0.25, h * 0.55, 0.12)), c: 0xffffff });
      y += h * 0.96; ox += (rnd() - 0.5) * s * 0.06; oz += (rnd() - 0.5) * s * 0.06;
    }
    return y;
  };
  const stairs = (x, z, ry) => { // a staircase that spirals up a leaning column and ends in the water
    const y = gh(x, z) - 1, M = scDeep_mat(x, y, z, 0, ry, 0, 1, 1, 1, 0.18, -0.06);
    stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(0, 0, 0, 0, 0, 0, 4, 34, 4)), c: sc(), uv: 2 });
    for (let k = 0; k < 22; k++) {
      const a = k * 0.42, hh = 1 + k * 1.45;
      stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(Math.cos(a) * 4.5, hh, Math.sin(a) * 4.5, 0.12 * Math.sin(k), -a, 0.1, 6, 0.8, 2.6)), c: sc() });
    }
  };
  const column = (x, z, fallen) => {
    const y = gh(x, z), r = 1.3 + rnd() * 0.8;
    if (fallen) stone.push({ g: vcol(), m: scDeep_mat(x, y + r * 0.4, z, Math.PI / 2 + (rnd() - 0.5) * 0.3, rnd() * 6, 0, r, 8 + rnd() * 14, r), c: sc(), uv: 1.5 });
    else {
      const h = 6 + rnd() * 16;
      stone.push({ g: vcol(), m: scDeep_mat(x, y - 1, z, (rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5, r, h, r), c: sc(), uv: 1.5 });
    }
  };
  const balanced = (x, z) => { // a pillar with an octahedron balanced impossibly on one vertex
    const y = gh(x, z) - 1, h = 8 + rnd() * 10, r = 4 + rnd() * 3;
    stone.push({ g: abox(), m: scDeep_mat(x, y, z, 0, rnd() * 6, 0, 3.5, h, 3.5, 0.1, 0), c: sc() });
    stone.push({ g: OCT, m: scDeep_mat(x + h * 0.1, y + h + r * 0.95, z, 0.2 + rnd() * 0.3, rnd() * 6, 0.5, r, r * 1.2, r), c: sc() });
  };
  const arcFrag = (x, z, ry) => { // r6: an arch that warps: wobbling, pinching, half sunk, never a true circle
    const y = gh(x, z) - 3, R = 8 + rnd() * 6, ph = rnd() * 6, span = Math.PI * (0.75 + rnd() * 0.3), pts = [];
    for (let k = 0; k <= 10; k++) { const a = span * k / 10, rr = R * (1 + 0.18 * Math.sin(a * 3 + ph)); pts.push([Math.cos(a) * rr, Math.sin(a) * rr * (1.2 + 0.3 * Math.sin(ph)), Math.sin(a * 2 + ph) * R * 0.25]); }
    stone.push({ g: scDeep_limb(pts, (u) => 1.6 - 0.7 * Math.sin(u * Math.PI) + 0.3 * Math.sin(u * 17), { c: 0x52645a, n: 26, rad: 7 }), m: scDeep_mat(x, y, z, (rnd() - 0.5) * 0.5, ry, 0.2 + rnd() * 0.5), c: null });
  };
  const wall = (t, lat) => {
    const p = F(t, lat), y = gh(p.x, p.z) - 1.5, len = 14 + rnd() * 14;
    if (!clear(p.x, p.z, 2)) return;
    stone.push({ g: abox(), m: scDeep_mat(p.x, y, p.z, 0, p.a + (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.16, 3, 4 + rnd() * 4, len), c: sc(), uv: len / 12 });
  };
  {
    // gateways over the road through the city
    for (const t of [0.452, 0.522, 0.572, 0.0]) gate(t);
    // monoliths, leaning towers
    let placed = 0;
    for (let i = 0; i < 260 && placed < 52; i++) {
      const city = rnd() < 0.75, t = city ? 0.39 + rnd() * 0.24 : rnd(), lat = (rnd() < 0.5 ? -1 : 1) * (HW + 9 + Math.pow(rnd(), 1.2) * (city ? 90 : 70));
      const p = F(t, lat), w = 5 + rnd() * 8, d = 5 + rnd() * 8, h = city ? 16 + rnd() * 42 : 10 + rnd() * 18;
      if (!clear(p.x, p.z, Math.max(w, d) * 0.75 + h * 0.2)) continue;
      const m = monolith(p.x, p.z, w, h, d, rnd() * 6); placed++;
      if (Math.abs(lat) < HW + 29) colliders.push({ kind: 'circle', x: p.x, z: p.z, r: Math.max(w, d) * 0.6, top: m.top });
    }
    // stepped, twisting ziggurats; spiral stairs; balanced octahedra; columns; arcs; walls
    for (const [t, lat, s] of [[0.44, 62, 34], [0.56, -70, 40], [0.29, 55, 26], [0.75, 60, 28]]) {
      const p = F(t, lat + Math.sign(lat) * (HW - 11)); if (clear(p.x, p.z, s * 0.75)) ziggurat(p.x, p.z, s, p.a + 0.4);
    }
    for (const [t, lat] of [[0.47, -34], [0.53, 38], [0.60, 30], [0.31, -30]]) { const p = F(t, lat + Math.sign(lat) * (HW - 11)); if (clear(p.x, p.z, 8)) stairs(p.x, p.z, rnd() * 6); }
    for (let i = 0; i < 10; i++) { const p = F(0.38 + rnd() * 0.28, (rnd() < 0.5 ? -1 : 1) * (HW + 15 + rnd() * 60)); if (clear(p.x, p.z, 7)) balanced(p.x, p.z); }
    for (let i = 0; i < 46; i++) { const p = F(rnd() < 0.7 ? 0.38 + rnd() * 0.28 : rnd(), (rnd() < 0.5 ? -1 : 1) * (HW + 6 + rnd() * 60)); if (clear(p.x, p.z, 3)) column(p.x, p.z, rnd() < 0.45); }
    for (let i = 0; i < 9; i++) { const p = F(0.36 + rnd() * 0.32, (rnd() < 0.5 ? -1 : 1) * (HW + 19 + rnd() * 60)); if (clear(p.x, p.z, 12)) arcFrag(p.x, p.z, rnd() * 6); }
    for (let i = 0; i < 26; i++) wall(0.39 + rnd() * 0.24, (rnd() < 0.5 ? -1 : 1) * (HW + 13 + rnd() * 16));
    // a ring of leaning monoliths around the colossus' throne
    for (let k = 0; k < 11; k++) {
      const a = k / 11 * 6.283 + 0.2, x = scDeep_CTH.x + Math.cos(a) * 72, z = scDeep_CTH.z + Math.sin(a) * 72;
      if (clear(x, z, 10)) monolith(x, z, 7, 26 + rnd() * 26, 6, a + 1.57);
    }
    // a broken dome in the infield
    { const p = F(0.50, 75 + HW - 11); if (clear(p.x, p.z, 22)) stone.push({ g: new THREE.SphereGeometry(20, 16, 8, 0, Math.PI * 1.55, 0, Math.PI / 2.2), m: scDeep_mat(p.x, gh(p.x, p.z) - 4, p.z, 0.12, 1, 0.2), c: 0x50645a, uv: 3 }); }
  }

  // ===== sunken ship (outside, north) with a kraken wrapped round it =====
  {
    const sp = F(scDeep_SHIP[0], scDeep_SHIP[1] - (HW - 11)), sy = gh(sp.x, sp.z);
    const ship = new THREE.Group(); ship.position.set(sp.x, sy - 2.5, sp.z); ship.rotation.set(0.06, sp.a + 0.5, 0.32, 'YXZ'); root.add(ship);
    const hull = (len, beam, depth, n, m) => {
      const pos = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n, z = (u - 0.5) * len;
        const w = u > 0.68 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.68) / 0.32, 2))) : (u < 0.08 ? 0.8 + 0.2 * u / 0.08 : 1);
        const sheer = 0.25 * Math.pow(Math.abs(u - 0.45) * 2, 2) * depth;
        for (let j = 0; j <= m; j++) {
          const a = -Math.PI / 2 + Math.PI * j / m;
          pos.push(Math.sin(a) * beam / 2 * Math.max(w, 0.03), -Math.cos(a) * depth * (0.55 + 0.45 * w) + sheer, z);
        }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    const parts = [];
    parts.push({ g: hull(64, 13, 9, 24, 10), c: 0x4a3c30 });
    for (let i = 0; i < 9; i++) parts.push({ g: BOX, m: scDeep_mat((rnd() - 0.5) * 3, -0.4, -26 + i * 5.2, 0, (rnd() - 0.5) * 0.2, (rnd() - 0.5) * 0.15, 12 * (i > 6 ? 0.6 : 1), 0.5, 4), c: 0x5a4a38 }); // deck planks (gappy)
    parts.push({ g: BOX, m: scDeep_mat(0, 0, -22, 0, 0, 0, 9, 5, 9), c: 0x4c3e30 }); // stern cabin
    parts.push({ g: CYL, m: scDeep_mat(0, 0, 8, 0.1, 0, 0.12, 0.6, 30, 0.6), c: 0x3a3028 }); // main mast
    parts.push({ g: CYL, m: scDeep_mat(0, 22, 9.5, Math.PI / 2, 0, 0.1, 0.35, 16, 0.35).multiply(scDeep_mat(0, -8, 0)), c: 0x3a3028 }); // yard
    parts.push({ g: CYL, m: scDeep_mat(0, 0, -10, -0.5, 0, 0.6, 0.55, 11, 0.55), c: 0x3a3028 }); // broken mizzen
    parts.push({ g: CYL, m: scDeep_mat(0, 3, 30, 1.1, 0, 0, 0.4, 14, 0.4), c: 0x3a3028 }); // bowsprit
    for (let i = 0; i < 6; i++) parts.push({ g: new THREE.TorusGeometry(6, 0.35, 4, 10, Math.PI), m: scDeep_mat(0, -0.2, 17 + i * 2, Math.PI, 0, 0), c: 0x3a3028 }); // exposed ribs
    const shipMesh = new THREE.Mesh(scDeep_merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    ship.add(shipMesh);
    // the kraken: mantle over the deck, arms coiling round the hull, two long feeding tentacles waving up
    const kp = [], KC = 0x9a2e40, KU = 0xe0a0a0;
    kp.push({ g: scDeep_limb([[0, 2, -4], [0, 6, -12], [0, 9, -20], [0, 10, -26]], (u) => 5.5 * Math.sin(Math.PI * (0.12 + 0.88 * u) * 0.95) * (1 - u * 0.75) + 0.3, { c: KC, c2: KU, n: 14, rad: 12 }) });
    kp.push({ g: new THREE.ConeGeometry(4.5, 1, 3).scale(1.8, 1, 0.5).rotateX(-1.2), m: scDeep_mat(0, 10.5, -25, 0, 0, 0), c: KC });
    const arms = [];
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 6.283, side = Math.cos(a) >= 0 ? 1 : -1, z0 = 0 + Math.sin(a) * 2;
      const pts = [[Math.cos(a) * 2.5, 2.5, z0]];
      const z1 = 4 + k * 3.4 - 10;
      // coil round the hull: down one side, under the keel, up the other
      for (let s = 0; s <= 5; s++) {
        const ang = side * (0.4 + s * 0.6), r = 8 + s * 0.3;
        pts.push([Math.sin(ang) * r, -Math.cos(ang) * r * 0.85 + 1, z1 + s * 1.6 * (k % 2 ? 1 : -1)]);
      }
      arms.push(pts);
      kp.push({ g: scDeep_limb(pts, (u) => 1.6 * (1 - u) + 0.25, { c: KC, c2: KU, n: 26, rad: 7, ref: [0, 1, 0], wave: { dir: [0, 1, 0.3], ph: k, amp: 0.55, pw: 1 } }) });
    }
    for (let k = 0; k < 2; k++) {
      const sx = k ? 1 : -1, pts = [[sx * 2, 3, 1], [sx * 6, 12, 6], [sx * 9, 24, 4], [sx * 6, 36, 8], [sx * 10, 46, 5]];
      kp.push({ g: scDeep_limb(pts, (u) => (u > 0.85 ? 1.3 : 0.9 * (1 - u) + 0.35), { c: KC, c2: KU, n: 30, rad: 7, wave: { dir: [1, 0, 0.6], ph: k * 2.1, amp: 4.5, pw: 1.4 } }) });
    }
    const kraken = new THREE.Mesh(scDeep_merge(kp, true), scDeep_waveMat('kraken', 0.18, 1.3, {}));
    ship.add(kraken);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(scDeep_sphere(1.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe070 })); e.position.set(sx * 4.6, 5.5, -6); ship.add(e); addGlow(ship, sx * 5.2, 5.5, -6, 9, 0xffd040, 0.7); }
    colliders.push({ kind: 'circle', x: sp.x, z: sp.z, r: 14, top: sy + 10 });
  }

  // ===== creatures =====
  // --- blue whale gliding overhead on a wide loop ---
  {
    const parts = [];
    const prof = (u) => { const a = u < 0.18 ? Math.sqrt(u / 0.18) : 1 - Math.pow((u - 0.18) / 0.82, 1.6) * 0.92; return 3.3 * Math.max(0.12, a); };
    const body = scDeep_limb([[0, 0, 17], [0, 0.3, 6], [0, 0, -6], [0, 0.6, -17]], prof, { c: 0x4c6680, n: 26, rad: 14, ref: [0, 1, 0] });
    { // pale belly + throat grooves via colour from normal
      const na = body.attributes.normal, ca = body.attributes.color, cb = new THREE.Color(0xa8b6c2), ct = new THREE.Color(0x3e566e), t = new THREE.Color();
      for (let i = 0; i < na.count; i++) { const k = scDeep_ss(-0.5, 0.25, na.getY(i)); t.copy(cb).lerp(ct, k); const m = 0.92 + 0.12 * Math.sin(i * 12.9898); ca.setXYZ(i, t.r * m, t.g * m, t.b * m); }
      body.scale(1, 0.82, 1);
    }
    parts.push({ g: body });
    const fluke = new THREE.Shape(); fluke.moveTo(0, 0); fluke.quadraticCurveTo(4, 1, 7.5, -2.5); fluke.quadraticCurveTo(4, -1.2, 0, -1.6); fluke.quadraticCurveTo(-4, -1.2, -7.5, -2.5); fluke.quadraticCurveTo(-4, 1, 0, 0);
    const fg = new THREE.ShapeGeometry(fluke); fg.rotateX(-Math.PI / 2);
    parts.push({ g: fg, m: scDeep_mat(0, 0.5, -17, 0, 0, 0), c: 0x3a5068 });
    for (const sx of [-1, 1]) parts.push({ g: new THREE.BoxGeometry(5.5, 0.35, 1.6), m: scDeep_mat(sx * 4.2, -1.6, 7, 0, sx * 0.5, sx * -0.35), c: 0x4a6278 });
    parts.push({ g: new THREE.ConeGeometry(0.6, 1.2, 4), m: scDeep_mat(0, 2.2, -9, -0.5, 0, 0), c: 0x3e566e });
    const g = scDeep_merge(parts);
    scDeep_waveAttr(g, [0, 1, 0], 0, (x, y, z) => 17 - z, (x, y, z) => Math.pow(Math.max(0, (6 - z) / 23), 1.8) * 1.6);
    const whale = new THREE.Mesh(g, scDeep_waveMat('whale', 0.09, 1.1, { fogMul: 1.3 }));
    whale.scale.setScalar(1.25); root.add(whale);
    const wc = { x: -20, z: 0 }, R = 185;
    upd.push((dt, time) => {
      const a = time * 0.032, x = wc.x + Math.cos(a) * R, z = wc.z + Math.sin(a) * R * 0.85;
      const vx = -Math.sin(a) * R, vz = Math.cos(a) * R * 0.85;
      whale.position.set(x, 96 + Math.sin(time * 0.21) * 7, z);
      whale.rotation.set(Math.sin(time * 0.21 + 1.2) * 0.06, Math.atan2(vx, vz), -0.12, 'YXZ');
    });
  }
  // --- giant glowing jellyfish ---
  {
    const jCols = [[0xff7ad8, 0x8a3070], [0x7affea, 0x207068], [0xb89aff, 0x4a3090], [0xffc080, 0x805030], [0x7ad0ff, 0x204a80]];
    const bellG = new THREE.LatheGeometry([[0.02, 1], [0.45, 0.95], [0.78, 0.78], [0.96, 0.5], [1.05, 0.2], [1.12, 0.02], [1.0, 0.06], [0.7, 0.3], [0.02, 0.36]].map((p) => new THREE.Vector2(p[0], p[1])), 20);
    const jellies = [];
    for (let k = 0; k < 6; k++) {
      const t = (k + 0.3 + rnd() * 0.4) / 6, lat = (rnd() < 0.5 ? -1 : 1) * (35 + rnd() * 55), p = F(t, lat), r = 7 + rnd() * 6;
      const grp = new THREE.Group(), base = p.y + 32 + rnd() * 24; grp.position.set(p.x, base, p.z); root.add(grp);
      const c = jCols[k % jCols.length];
      const bell = new THREE.Mesh(bellG, new THREE.MeshLambertMaterial({ color: c[0], emissive: c[1], emissiveIntensity: 1.2, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
      bell.scale.set(r, r * 0.8, r); grp.add(bell);
      const tp = [];
      for (let i = 0; i < 14; i++) {
        const a = i / 14 * 6.283, rr = r * (i % 2 ? 1.0 : 0.45), len = r * (i % 2 ? 4.5 : 2.6) * (0.8 + rnd() * 0.4);
        const pts = []; for (let s = 0; s <= 4; s++) pts.push([Math.cos(a) * rr * (1 - s * 0.05), -s * len / 4, Math.sin(a) * rr * (1 - s * 0.05)]);
        tp.push({ g: scDeep_limb(pts, (u) => (i % 2 ? 0.18 : 0.6) * (1 - u * 0.7), { c: c[0], n: 14, rad: 4, wave: { dir: [Math.sin(a), 0, -Math.cos(a)], ph: i * 0.7, amp: r * 0.35, pw: 1.2 } }) });
      }
      const tent = new THREE.Mesh(scDeep_merge(tp, true), scDeep_waveMat('jelly', 0.16, 1.6, { basic: true, transparent: true, opacity: 0.5 }));
      grp.add(tent);
      const gl = addGlow(grp, 0, r * 0.35, 0, r * 3.2, c[0], 0.55);
      jellies.push({ grp, bell, base, r, ph: rnd() * 6, gl, drift: rnd() * 6 });
    }
    upd.push((dt, time) => {
      for (const j of jellies) {
        const pulse = Math.sin(time * 1.3 + j.ph), sq = Math.max(0, pulse);
        j.bell.scale.set(j.r * (1 - 0.12 * sq), j.r * 0.8 * (1 + 0.1 * sq), j.r * (1 - 0.12 * sq));
        j.grp.position.y = j.base + Math.sin(time * 0.25 + j.ph) * 6 + sq * 0.6;
        j.grp.rotation.z = Math.sin(time * 0.3 + j.drift) * 0.1; j.grp.rotation.x = Math.cos(time * 0.27 + j.drift) * 0.1;
        j.gl.k = 0.75 + 0.25 * pulse;
      }
    });
  }
  // --- anglerfish with a glowing lure, hovering among the ruins ---
  {
    const p = F(0.49, HW + 23), grp = new THREE.Group(), y0 = gh(p.x, p.z) + 13; grp.position.set(p.x, y0, p.z); root.add(grp);
    const parts = [];
    parts.push({ g: scDeep_sphere(1, 16, 12), m: scDeep_mat(0, 0, 0, 0, 0, 0, 5, 4.4, 6), c: 0x2e2622 });
    parts.push({ g: new THREE.ConeGeometry(3.2, 7, 8), m: scDeep_mat(0, 0.4, -7, -Math.PI / 2, 0, 0), c: 0x2a221e });
    parts.push({ g: new THREE.BoxGeometry(0.3, 4.5, 3.5), m: scDeep_mat(0, 0.6, -11, 0, 0, 0), c: 0x3a2e28 });
    for (const sx of [-1, 1]) parts.push({ g: new THREE.BoxGeometry(0.25, 2.2, 3), m: scDeep_mat(sx * 4.6, -0.5, -1, 0, sx * 0.6, sx * 0.3), c: 0x3a2e28 });
    for (let k = 0; k < 12; k++) { const a = -1.1 + k / 11 * 2.2; parts.push({ g: new THREE.ConeGeometry(0.28, 1.8, 4), m: scDeep_mat(Math.sin(a) * 4.3, 0.4, 4.6 + Math.cos(a) * 0.8, Math.PI, 0, 0), c: 0xe8e0c8 }); }
    for (const sx of [-1, 1]) parts.push({ g: scDeep_sphere(0.8, 8, 6), m: scDeep_mat(sx * 3, 2.4, 3.6), c: 0xc8d0a0 });
    const lureG = scDeep_limb([[0, 4, 2.5], [0, 8, 4], [0, 10, 8], [0, 8.5, 11]], (u) => 0.35 * (1 - u * 0.5), { c: 0x3a2e28, n: 12, rad: 5 });
    parts.push({ g: lureG });
    grp.add(new THREE.Mesh(scDeep_merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x0a1218 })));
    const jawG = scDeep_merge([{ g: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m: scDeep_mat(0, 0, 0, 0, 0, 0, 4.8, 3, 5.6), c: 0x332a24 }].concat(
      Array.from({ length: 12 }, (_, k) => { const a = -1.1 + k / 11 * 2.2; return { g: new THREE.ConeGeometry(0.3, 2.2, 4), m: scDeep_mat(Math.sin(a) * 4.4, 0.6, 1 + Math.cos(a) * 4.2, 0, 0, 0), c: 0xe8e0c8 }; })));
    const jaw = new THREE.Mesh(jawG, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x0a1218 }));
    const jp = new THREE.Group(); jp.position.set(0, -0.6, -1.5); jp.add(jaw); jaw.position.set(0, 0, 1.5); grp.add(jp);
    const bulb = new THREE.Mesh(scDeep_sphere(0.8, 10, 8), new THREE.MeshBasicMaterial({ color: 0xd8fff4 })); bulb.position.set(0, 8.2, 11.3); grp.add(bulb);
    const lg = addGlow(grp, 0, 8.2, 11.3, 14, 0x9affe6, 0.95);
    let yaw = p.a + Math.PI / 2;
    upd.push((dt, time) => {
      grp.position.set(p.x + Math.sin(time * 0.15) * 8, y0 + Math.sin(time * 0.4) * 2, p.z + Math.cos(time * 0.12) * 6);
      const ty = Math.atan2(focus.x - grp.position.x, focus.z - grp.position.z); // turns lazily toward whoever passes
      let d = ty - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * Math.min(1, dt * 0.4);
      grp.rotation.y = yaw;
      jp.rotation.x = 0.15 + 0.35 * Math.max(0, Math.sin(time * 0.6));
      lg.k = 0.65 + 0.35 * Math.abs(Math.sin(time * 2.1)) * (0.7 + 0.3 * Math.sin(time * 7.3));
    });
  }
  // --- sea serpent: slithers on a wide circle above the trench floor (bend + lateral wave in the shader) ---
  {
    const R = 130, len = 95, parts = [];
    const body = scDeep_limb([[0, 0, 0], [0, 0, -len * 0.33], [0, 0, -len * 0.66], [0, 0, -len]], (u) => (u < 0.06 ? 1.6 + u * 18 : 2.7 * (1 - Math.pow(u, 2) * 0.85)), { c: 0x2a4a5e, c2: 0x8ab0a0, n: 60, rad: 9, ref: [0, -1, 0] });
    parts.push({ g: body });
    parts.push({ g: new THREE.ConeGeometry(2.2, 6, 8), m: scDeep_mat(0, 0.2, 3, Math.PI / 2, 0, 0, 1, 1, 0.75), c: 0x2a4a5e }); // snout
    for (const sx of [-1, 1]) parts.push({ g: new THREE.ConeGeometry(0.4, 4, 5), m: scDeep_mat(sx * 1.4, 2.2, -1.5, -1.1, 0, sx * -0.4), c: 0xd8d0b0 }); // horns
    for (let k = 0; k < 30; k++) { const z = -4 - k * 2.9, h = 2.2 * (1 - k / 34); parts.push({ g: new THREE.ConeGeometry(0.9, h, 3), m: scDeep_mat(0, 2.4 * (1 - k / 40) + h / 2 - 0.4, z, -0.5, 0, 0, 0.4, 1, 1), c: 0xc04060 }); } // dorsal frill
    const g = scDeep_merge(parts);
    scDeep_waveAttr(g, [1, 0, 0], 0, (x, y, z) => -z, (x, y, z) => 0.6 + Math.min(1, -z / 20) * 3.2);
    const extra = 'transformed.x -= aS.x * aS.x * ' + (1 / (2 * R)).toFixed(5) + ';\n transformed.y += sin(aS.x * 0.05 - uT * 0.6) * 1.5;\n';
    const mat = scDeep_waveMat('serpent', 0.11, 2.2, { extra, fogMul: 1.2 });
    const serp = new THREE.Mesh(g, mat); root.add(serp);
    const spots = []; for (let k = 0; k < 26; k++) for (const sx of [-1, 1]) spots.push({ g: scDeep_sphere(0.35, 6, 4), m: scDeep_mat(sx * 2.3 * (1 - k / 32), 0.5, -5 - k * 3.3), c: 0x70ffd8 });
    for (const sx of [-1, 1]) spots.push({ g: scDeep_sphere(0.55, 8, 6), m: scDeep_mat(sx * 1.5, 1.2, 1.2), c: 0xfff070 });
    const sg = scDeep_merge(spots); scDeep_waveAttr(sg, [1, 0, 0], 0, (x, y, z) => -z, (x, y, z) => 0.6 + Math.min(1, -z / 20) * 3.2);
    const smat = scDeep_waveMat('serpentGlow', 0.11, 2.2, { extra, basic: true });
    const spt = new THREE.Mesh(sg, smat); serp.add(spt);
    serp.frustumCulled = false; spt.frustumCulled = false;
    const c = F(0.5, 0), cx = c.x - 10, cz = c.z;
    upd.push((dt, time) => {
      const a = time * 0.085; // counter-clockwise (seen from above): centre is on the serpent's +x side
      serp.position.set(cx + Math.cos(a) * R, 34 + Math.sin(time * 0.3) * 6, cz + Math.sin(a) * R);
      serp.rotation.set(0, Math.atan2(-Math.sin(a), Math.cos(a)), 0);
    });
  }
  // --- giant isopods crawling beside the road ---
  {
    const parts = [];
    for (let k = 0; k < 8; k++) {
      const w = k === 0 ? 0.75 : 1 - Math.max(0, k - 4) * 0.12, z = 4.5 - k * 1.25;
      parts.push({ g: new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), m: scDeep_mat(0, 0, z, -0.08, 0, 0, 2.7 * w, 1.6 * w, 1.0), c: k % 2 ? 0xb8b0c8 : 0xa8a0ba });
    }
    for (const sx of [-1, 1]) {
      parts.push({ g: new THREE.BoxGeometry(1.2, 0.15, 2.2), m: scDeep_mat(sx * 0.9, 0.2, -5.8, 0, sx * 0.4, 0), c: 0x9a92ae }); // uropods
      parts.push({ g: scDeep_limb([[sx * 0.8, 0.6, 5.2], [sx * 2.4, 1.2, 7.5], [sx * 4.5, 0.8, 9]], (u) => 0.18 * (1 - u * 0.6), { c: 0x9a92ae, n: 8, rad: 4 }) }); // antennae
      parts.push({ g: scDeep_sphere(0.35, 6, 4), m: scDeep_mat(sx * 1.4, 0.7, 5), c: 0x101010 });
    }
    const legs = [];
    for (let k = 0; k < 7; k++) for (const sx of [-1, 1]) {
      const z = 3.6 - k * 1.2, lg = scDeep_limb([[sx * 1.6, 0.3, z], [sx * 2.9, 0.4, z + 0.2], [sx * 3.4, -1.3, z + 0.5]], (u) => 0.22 * (1 - u * 0.5), { c: 0x9a92ae, n: 6, rad: 4, wave: { dir: [0, 0.4, 1], ph: k * 1.1 + (sx > 0 ? Math.PI : 0), amp: 0.55, pw: 1 } });
      legs.push({ g: lg });
    }
    const bodyG = scDeep_merge(parts), legG = scDeep_merge(legs, true);
    const bMat = new THREE.MeshLambertMaterial({ vertexColors: true }), lMat = scDeep_waveMat('isoLeg', 0, 5.5, {});
    const isos = [];
    for (const [t, lat0, sp] of [[0.37, -24, 1.4], [0.585, 26, 1.1], [0.205, 22, 1.2]]) {
      const lat = lat0 + Math.sign(lat0) * (HW - 11);
      const grp = new THREE.Group(); grp.add(new THREE.Mesh(bodyG, bMat), new THREE.Mesh(legG, lMat)); grp.scale.setScalar(1.3); root.add(grp);
      isos.push({ grp, t, lat, sp, u: rnd() * 6 });
    }
    upd.push((dt, time) => {
      for (const s of isos) {
        s.u += dt * s.sp / 30; // laps a 30 x 12 m loop beside the road
        const c = F(s.t, s.lat), ca = Math.cos(s.u), sa = Math.sin(s.u);
        const x = c.x + c.dx * ca * 15 + c.rx * sa * 6 * Math.sign(s.lat), z = c.z + c.dz * ca * 15 + c.rz * sa * 6 * Math.sign(s.lat);
        const vx = -c.dx * sa * 15 + c.rx * ca * 6 * Math.sign(s.lat), vz = -c.dz * sa * 15 + c.rz * ca * 6 * Math.sign(s.lat);
        s.grp.position.set(x, gh(x, z) + 1.6 + Math.sin(time * 5.5) * 0.06, z);
        s.grp.rotation.y = Math.atan2(vx, vz);
      }
    });
  }
  // --- bioluminescent fish schools ---
  {
    const fg = scDeep_merge([{ g: new THREE.OctahedronGeometry(0.5, 0), m: scDeep_mat(0, 0, 0, 0, 0, 0, 0.35, 0.55, 1.3), c: 0xffffff }, { g: new THREE.ConeGeometry(0.35, 0.6, 3), m: scDeep_mat(0, 0, -0.85, -Math.PI / 2, 0, 0, 0.3, 1, 1), c: 0xbbbbbb }]);
    const schools = [], per = 48, sCols = [0x6affe8, 0x9affa0, 0xff8ae0, 0x8ab8ff, 0xffe07a, 0x6affe8];
    for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6 + 0.03, lat = (k % 2 ? 1 : -1) * (HW + 13 + rnd() * 20), p = F(t, lat); schools.push({ x: p.x, y: p.y + 9 + rnd() * 10, z: p.z, r: 10 + rnd() * 8, sp: 0.35 + rnd() * 0.25, col: sCols[k] }); }
    const im = new THREE.InstancedMesh(fg, new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }), schools.length * per);
    const offs = [], tc = new THREE.Color();
    schools.forEach((s, k) => { for (let i = 0; i < per; i++) { offs.push([rnd() * 6.283, (rnd() - 0.5) * 5, (rnd() - 0.5) * 6, 0.85 + rnd() * 0.3]); im.setColorAt(k * per + i, tc.set(s.col).multiplyScalar(0.7 + rnd() * 0.5)); } });
    im.frustumCulled = false; root.add(im);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), ps = new THREE.Vector3(), one = new THREE.Vector3(1.3, 1.3, 1.3);
    upd.push((dt, time) => {
      schools.forEach((s, k) => {
        const cx = s.x + Math.sin(time * 0.11 + k) * 12, cz = s.z + Math.cos(time * 0.09 + k) * 12, cy = s.y + Math.sin(time * 0.3 + k) * 3;
        for (let i = 0; i < per; i++) {
          const o = offs[k * per + i], a = o[0] + time * s.sp * o[3], rr = s.r + o[2] + Math.sin(time * 0.7 + i) * 1.5;
          ps.set(cx + Math.cos(a) * rr, cy + o[1] + Math.sin(a * 2 + i) * 1.2, cz + Math.sin(a) * rr);
          e.set(0, Math.atan2(-Math.sin(a), Math.cos(a)), 0); q.setFromEuler(e);
          m4.compose(ps, q, one); im.setMatrixAt(k * per + i, m4);
        }
      });
      im.instanceMatrix.needsUpdate = true;
    });
  }

  // ===== the colossus: seated on a throne in the infield, head turning to follow the player =====
  const cthMat = scDeep_hook(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x05100c }), 'cth', '', 1.8);
  const cthWave = scDeep_waveMat('cthTent', 0.13, 1.3, { fogMul: 1.8, emissive: 0x05100c });
  const cthWing = scDeep_hook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x05100c }), 'cthWing', '', 1.8);
  let cthHead = null, cthYaw = 0;
  {
    const cx = scDeep_CTH.x, cz = scDeep_CTH.z, gy = gh(cx, cz);
    const by = gy - 10; // the throne is half sunk into the seabed
    const yaw = Math.atan2(1, 0.25);
    const cth = new THREE.Group(); cth.position.set(cx, by, cz); cth.rotation.y = yaw; root.add(cth); cthYaw = yaw;
    const S = 0x18241d, D = 0x0f1712, B = 0x223026, ST = 0x3e4e42; // r3: darker, more evil
    const body = [];
    // throne / plinth (cyclopean blocks)
    body.push({ g: abox(), m: scDeep_mat(0, -4, -2, 0, 0, 0, 56, 24, 44, 0.03, 0), c: ST });
    body.push({ g: abox(), m: scDeep_mat(0, 18, -24, -0.12, 0, 0.04, 52, 40, 8), c: ST });
    body.push({ g: abox(), m: scDeep_mat(-30, 16, -6, 0, 0.1, 0.12, 6, 14, 30), c: ST });
    body.push({ g: abox(), m: scDeep_mat(30, 16, -6, 0, -0.06, -0.1, 6, 14, 30), c: ST });
    // hips, torso, chest plates, spine ridge
    body.push({ g: scDeep_sphere(1, 18, 12), m: scDeep_mat(0, 26, -4, 0, 0, 0, 16, 9, 13), c: S });
    body.push({ g: scDeep_sphere(1, 20, 14), m: scDeep_mat(0, 46, -2, 0.12, 0, 0, 17, 24, 13), c: S });
    for (let k = 0; k < 6; k++) body.push({ g: scDeep_sphere(1, 10, 6), m: scDeep_mat(0, 34 + k * 5, 9.5 - k * 0.3, 0.2, 0, 0, 9 - k * 0.4, 2.4, 3), c: B });
    for (let k = 0; k < 9; k++) body.push({ g: new THREE.ConeGeometry(1.6, 6, 4), m: scDeep_mat(0, 30 + k * 4.4, -14.5 + k * 0.2, -0.9, 0, 0), c: D });
    for (const sx of [-1, 1]) {
      body.push({ g: scDeep_limb([[sx * 9, 24, 0], [sx * 12, 27, 14], [sx * 13, 27, 26]], (u) => 8 - u * 1.6, { c: S, n: 10, rad: 12 }) }); // thigh
      body.push({ g: scDeep_limb([[sx * 13, 28, 27], [sx * 14, 14, 30], [sx * 14, 2, 31]], (u) => 6.2 - u * 1.6, { c: S, n: 10, rad: 12 }) }); // shin
      body.push({ g: scDeep_sphere(1, 12, 8), m: scDeep_mat(sx * 14, 2, 35, 0, 0, 0, 6, 3, 9), c: D }); // foot
      for (let c = 0; c < 3; c++) body.push({ g: new THREE.ConeGeometry(0.9, 5, 5), m: scDeep_mat(sx * 14 + (c - 1) * 3, 1.2, 44, Math.PI / 2, 0, 0), c: 0x0e1410 });
      body.push({ g: scDeep_sphere(1, 12, 8), m: scDeep_mat(sx * 19, 61, -1, 0, 0, 0, 8, 6, 7), c: S }); // shoulder
    }
    // left arm (resting on the knee)
    const arm = (sx, parts) => {
      parts.push({ g: scDeep_limb([[sx * 20, 60, -1], [sx * 27, 48, 6], [sx * 27, 41, 11]], (u) => 5.6 - u * 1.1, { c: S, n: 10, rad: 10 }) });
      parts.push({ g: scDeep_limb([[sx * 27, 41, 11], [sx * 23, 37, 21], [sx * 18, 35, 30]], (u) => 4.6 - u * 1.2, { c: S, n: 10, rad: 10 }) });
      parts.push({ g: scDeep_sphere(1, 10, 8), m: scDeep_mat(sx * 17, 35, 33, 0, 0, 0, 5, 2.6, 5.5), c: D });
      for (let f = 0; f < 4; f++) {
        const fx = sx * (14 + f * 2.3), pts = [[fx, 35, 35], [fx - sx * 0.5, 33, 40], [fx - sx * 0.8, 28, 42], [fx - sx * 0.6, 24, 41]];
        parts.push({ g: scDeep_limb(pts, (u) => 1.1 - u * 0.4, { c: S, n: 8, rad: 6 }) });
        parts.push({ g: new THREE.ConeGeometry(0.6, 4.5, 5), m: scDeep_mat(fx - sx * 0.6, 22, 40.5, 0.3, 0, 0), c: 0x0b100c });
      }
    };
    arm(1, body);
    const bodyMesh = new THREE.Mesh(scDeep_merge(body), cthMat); cth.add(bodyMesh);
    // right arm: separate group pivoting at the shoulder (slowly lifts its claw from the knee)
    const rArm = new THREE.Group(); rArm.position.set(-20, 60, -1); cth.add(rArm);
    const rp = []; arm(-1, rp);
    const rMesh = new THREE.Mesh(scDeep_merge(rp), cthMat); rMesh.position.set(20, -60, 1); rArm.add(rMesh);
    // wings (bat-like: bones + scalloped membrane), hinged on the upper back
    const wings = [];
    for (const sx of [-1, 1]) {
      const wg = new THREE.Group(); wg.position.set(sx * 10, 64, -11); wg.scale.setScalar(1.3); cth.add(wg);
      const wrist = [sx * 18, 26, -10], tips = [[sx * 44, 38, -20], [sx * 50, 18, -24], [sx * 44, -2, -22], [sx * 30, -16, -16], [sx * 6, -22, -6]];
      const wp = [];
      wp.push({ g: scDeep_limb([[0, 0, 0], [sx * 9, 16, -5], wrist], (u) => 2.4 - u * 0.9, { c: D, n: 8, rad: 6 }) });
      for (const tp of tips.slice(0, 4)) wp.push({ g: scDeep_limb([wrist, [(wrist[0] + tp[0]) / 2, (wrist[1] + tp[1]) / 2 + 3, (wrist[2] + tp[2]) / 2], tp], (u) => 1.3 - u * 0.9, { c: D, n: 8, rad: 5 }) });
      wp.push({ g: new THREE.ConeGeometry(1.2, 5, 5), m: scDeep_mat(wrist[0] + sx * 0.5, wrist[1] + 3, wrist[2], 0, 0, -sx * 0.5), c: 0x0b100c });
      // membrane: fan of triangles wrist -> consecutive tips, scalloped (edge midpoints pulled toward the wrist)
      const pos = [], ring = [[0, 0, 0]].concat(tips);
      const P = (a) => new THREE.Vector3(a[0], a[1], a[2]);
      for (let i = 0; i < tips.length; i++) {
        const a = P(i === 0 ? [sx * 9, 16, -5] : tips[i - 1]), b = P(tips[i]), w = P(wrist);
        const mid = a.clone().add(b).multiplyScalar(0.5).lerp(w, 0.22);
        if (i === tips.length - 1) { // last panel goes back to the body
          const r0 = P([0, 0, 0]); pos.push(w.x, w.y, w.z, a.x, a.y, a.z, mid.x, mid.y, mid.z, w.x, w.y, w.z, mid.x, mid.y, mid.z, b.x, b.y, b.z, w.x, w.y, w.z, b.x, b.y, b.z, r0.x, r0.y, r0.z);
        } else pos.push(w.x, w.y, w.z, a.x, a.y, a.z, mid.x, mid.y, mid.z, w.x, w.y, w.z, mid.x, mid.y, mid.z, b.x, b.y, b.z);
      }
      void ring;
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.computeVertexNormals();
      wp.push({ g: mg, c: 0x2a3430 });
      const wm = new THREE.Mesh(scDeep_merge(wp), cthWing); wg.add(wm);
      wings.push({ wg, sx });
    }
    // head: bulbous mantle, brow, eyes, face tentacles
    const head = new THREE.Group(); head.rotation.order = 'YXZ'; head.position.set(0, 68, 3); cth.add(head); cthHead = head;
    const hp = [];
    hp.push({ g: scDeep_sphere(1, 20, 14), m: scDeep_mat(0, 14, -6, -0.55, 0, 0, 12, 15, 17), c: S });
    hp.push({ g: scDeep_sphere(1, 16, 12), m: scDeep_mat(0, 6, 5, 0, 0, 0, 10, 8.5, 8.5), c: B });
    for (const sx of [-1, 1]) {
      hp.push({ g: BOX, m: scDeep_mat(sx * 4.6, 10.2, 11, 0.2, sx * -0.25, sx * -0.35, 6, 1.6, 3), c: D }); // brow ridge
      hp.push({ g: scDeep_sphere(1, 10, 8), m: scDeep_mat(sx * 4.4, 8.6, 12.4, 0, 0, 0, 1.6, 1.1, 0.8), c: 0x050505 });
    }
    for (let k = 0; k < 5; k++) hp.push({ g: new THREE.ConeGeometry(1.2, 4, 4), m: scDeep_mat(0, 20 + k * 2.5, -6 - k * 3.8, -1.2, 0, 0), c: D });
    head.add(new THREE.Mesh(scDeep_merge(hp), cthMat));
    const tp = [];
    for (let k = 0; k < 11; k++) {
      const u = k / 10, x = (u - 0.5) * 15, z0 = 11 - Math.abs(u - 0.5) * 7, len = 26 + (1 - Math.abs(u - 0.5) * 2) * 10;
      const pts = [[x, 3.5, z0], [x * 1.05, -len * 0.3, z0 + 3], [x * 1.1, -len * 0.65, z0 + 2 + Math.sin(k) * 2], [x * 1.15 + Math.sin(k * 2) * 2, -len, z0 + 1 + (k % 3)]];
      tp.push({ g: scDeep_limb(pts, (v) => 2.1 * (1 - v * 0.85), { c: 0x2c4234, c2: 0x5a6a50, n: 18, rad: 7, ref: [0, 0, -1], wave: { dir: [1, 0, 0.5], ph: k * 0.9, amp: 2.6, pw: 1.4 } }) });
    }
    head.add(new THREE.Mesh(scDeep_merge(tp, true), cthWave));
    const eyes = [-1, 1].map((sx) => addGlow(head, sx * 4.4, 8.6, 13.2, 11, 0xff6a20, 1.0));
    const cthAura = addGlow(head, 0, 10, -4, 60, 0x40ff80, 0.22); cthAura.far = true; cthAura.aura = true;
    eyes.forEach((e) => { e.far = true; });
    const eyeCore = [-1, 1].map((sx) => { const m = new THREE.Mesh(scDeep_sphere(0.9, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc070, fog: false })); m.position.set(sx * 4.4, 8.6, 12.9); head.add(m); return m; });
    void eyeCore;
    // ground tentacles: from the throne across the seabed, arching OVER the road (drive between them)
    const gt = [];
    for (const [t, ph] of [[0.463, 0.0], [0.482, 1.7], [0.499, 3.1]]) {
      const ins = F(t, HW + 19), in2 = F(t, HW + 5), mid = F(t, 0), out = F(t, -(HW + 5)), out2 = F(t, -(HW + 16)), ry = mid.y;
      const pts = [];
      // start under the throne, snake across the seabed toward the road (local coords of cth group)
      const toL = (x, y, z) => { const dx = x - cx, dz = z - cz, c = Math.cos(-yaw), s = Math.sin(-yaw); return [dx * c + dz * s, y - by, -dx * s + dz * c]; };
      const sx0 = cx + Math.cos(yaw - 1.57 + ph * 0.3) * 10, sz0 = cz + Math.sin(yaw - 1.57 + ph * 0.3) * 10;
      pts.push(toL(sx0, by + 2, sz0));
      for (let k = 1; k <= 4; k++) {
        const u = k / 5, x = sx0 + (ins.x - sx0) * u + Math.sin(u * 9 + ph) * 9, z = sz0 + (ins.z - sz0) * u + Math.cos(u * 7 + ph) * 9;
        pts.push(toL(x, gh(x, z) + 1.5, z));
      }
      pts.push(toL(ins.x, gh(ins.x, ins.z) + 1.5, ins.z));
      pts.push(toL(in2.x, ry + 4, in2.z));
      pts.push(toL((in2.x + mid.x) / 2, ry + 12, (in2.z + mid.z) / 2));
      pts.push(toL(mid.x, ry + 14.5, mid.z));
      pts.push(toL((out.x + mid.x) / 2, ry + 12, (out.z + mid.z) / 2));
      pts.push(toL(out.x, ry + 3, out.z));
      pts.push(toL(out2.x, ry - 4, out2.z));
      gt.push({ g: scDeep_limb(pts, (u) => 4.6 * (1 - u * 0.62), { c: 0x2c4234, c2: 0x6a7a5a, n: 70, rad: 9, ref: [0, 1, 0] }) });
      for (const lat of [HW + 5, -(HW + 5)]) { const p = F(t, lat); colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 3.2, top: ry + 6 }); }
    }
    cth.add(new THREE.Mesh(scDeep_merge(gt), scDeep_hook(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x05100c }), 'cthGT', '')));
    let lift = 0;
    upd.push((dt, time) => {
      const br = Math.sin(time * 0.45);
      bodyMesh.scale.set(1 + br * 0.012, 1 + br * 0.006, 1 + br * 0.015);
      head.position.y = 68 + br * 0.8;
      // head follows the player (world yaw -> local), slow and a little too far (unsettling)
      const hx = cth.position.x, hz = cth.position.z;
      const want = Math.atan2(focus.x - hx, focus.z - hz) - yaw;
      let d = Math.atan2(Math.sin(want), Math.cos(want)); d = Math.max(-1.9, Math.min(1.9, d));
      let cur = head.rotation.y, dd = d - cur; cur += dd * Math.min(1, dt * 0.5); head.rotation.y = cur;
      const dist = Math.hypot(focus.x - hx, focus.z - hz), pitch = Math.atan2(by + 76 - focus.y, Math.max(40, dist)) * 0.6;
      head.rotation.x += (pitch - head.rotation.x) * Math.min(1, dt * 0.5);
      head.rotation.z = Math.sin(time * 0.17) * 0.05;
      for (const w of wings) { w.wg.rotation.y = w.sx * (0.35 + 0.12 * Math.sin(time * 0.3)); w.wg.rotation.z = w.sx * 0.06 * Math.sin(time * 0.3 + 1); }
      lift = 0.5 + 0.5 * Math.sin(time * 0.11 - 1.2);
      rArm.rotation.x = -0.55 * scDeep_ss(0.3, 1, lift); rArm.rotation.z = -0.15 * scDeep_ss(0.3, 1, lift);
      for (const e of eyes) e.k = 0.8 + 0.2 * Math.sin(time * 0.9);
      cthAura.k = 0.55 + 0.45 * Math.sin(time * 0.7);
    });
    colliders.push({ kind: 'circle', x: cx, z: cz, r: 30, top: by + 100 });
  }

  // ===== gameplay: tentacle strike sites =====
  const sites = [];
  const tentMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x0c2418 });
  const runeTex = scDeep_runeTex(api); runeTex.center.set(0.5, 0.5);
  const bandTex = scDeep_bandTex(api); bandTex.wrapS = bandTex.wrapT = THREE.RepeatWrapping;
  // pooled bubble bursts + silt puffs
  const BN = 420, bPos = new Float32Array(BN * 3), bVel = new Float32Array(BN * 3), bLife = new Float32Array(BN);
  const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  const bPts = new THREE.Points(bGeo, new THREE.PointsMaterial({ color: 0xdffcff, size: 0.9, map: bubTex, transparent: true, opacity: 0.9, depthWrite: false })); bPts.frustumCulled = false; root.add(bPts);
  for (let i = 0; i < BN; i++) bPos[i * 3 + 1] = -9999;
  let bNext = 0;
  const emit = (x, y, z, n, up) => { for (let k = 0; k < n; k++) { const i = bNext; bNext = (bNext + 1) % BN; bPos[i * 3] = x + (Math.random() - 0.5) * 2; bPos[i * 3 + 1] = y; bPos[i * 3 + 2] = z + (Math.random() - 0.5) * 2; bVel[i * 3] = (Math.random() - 0.5) * 2; bVel[i * 3 + 1] = (up || 4) * (0.6 + Math.random() * 0.8); bVel[i * 3 + 2] = (Math.random() - 0.5) * 2; bLife[i] = 1.6 + Math.random() * 1.2; } };
  const puffMat = new THREE.SpriteMaterial({ map: glowTex, color: 0x8aa89a, transparent: true, opacity: 0, depthWrite: false });
  const puffs = []; for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(puffMat.clone()); s.visible = false; root.add(s); puffs.push({ s, life: 0 }); }
  let puffNext = 0;
  const puff = (x, y, z) => { const p = puffs[puffNext]; puffNext = (puffNext + 1) % puffs.length; p.s.position.set(x, y, z); p.life = 1.6; p.s.visible = true; };

  const TN = 32, TR = 10, TLEN = 41, S1 = 15; // S1: length of the arc from the root onto the road half
  const tRad = []; for (let i = 0; i <= TN; i++) tRad.push(3.1 * Math.pow(1 - i / TN, 0.55) + 0.28);
  scDeep_SITES.forEach((t0, si) => {
    const site = { t0, tents: [], timer: 0, state: 'idle', side: 1, period: 7, hitDone: false, impact: false };
    const fdMax = 31, s0 = ts(t0), roadY = []; // road heights along the hit area (per metre)
    for (let m = 0; m <= 40; m++) roadY.push(ts(t0 + (m - 4) / L).y);
    site.roadY = roadY; site.y = s0.y;
    for (const side of [-1, 1]) {
      const rootP = F(t0 + 30 / L, side * (HW + 4.5)), ry = gh(rootP.x, rootP.z) - 1.2;
      const g = scDeep_tubeGeo(TN, TR);
      const col = new Float32Array((TN + 1) * (TR + 1) * 3), cA = new THREE.Color(0x4f7a52), cB = new THREE.Color(0xb8d8a0), cT = new THREE.Color(0x6aff9a);
      for (let i = 0; i <= TN; i++) for (let j = 0; j <= TR; j++) {
        const k = (i * (TR + 1) + j) * 3, under = Math.abs(j / TR - 0.5) < 0.18, tip = i > TN - 4 ? 1 : 0;
        const c = under ? cB : cA, m = under ? ((i % 2) ? 0.8 : 1.1) : 0.9 + 0.15 * Math.sin(i * 1.3 + j);
        col[k] = (c.r + tip * cT.r * 0.4) * m; col[k + 1] = (c.g + tip * cT.g * 0.4) * m; col[k + 2] = (c.b + tip * cT.b * 0.4) * m;
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const mesh = new THREE.Mesh(g, tentMat); mesh.frustumCulled = false; root.add(mesh);
      // telegraph: faint glyph band over the half + rune circle in its middle
      const l0 = side < 0 ? -(HW - 0.3) : 0.3, l1 = side < 0 ? -0.3 : HW - 0.3, cw = HW - 0.6;
      const band = new THREE.Mesh(api.strip(t0 + 1 / L, t0 + fdMax / L, l0, l1, 0.13, 24, 8), api.polyOff(new THREE.MeshBasicMaterial({ map: bandTex, color: 0x7dffb0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 5));
      const circ = new THREE.Mesh(api.strip(t0 + (16 - cw / 2) / L, t0 + (16 + cw / 2) / L, l0, l1, 0.16, 12, cw), api.polyOff(new THREE.MeshBasicMaterial({ map: runeTex, color: 0x9dffd0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 6));
      band.visible = circ.visible = false; root.add(band, circ);
      colliders.push({ kind: 'circle', x: rootP.x, z: rootP.z, r: 2.3, top: ry + 20 });
      // slam pose: arc up out of the root, over onto the half, then lying along it (follows the road)
      const slam = new Float32Array((TN + 1) * 3);
      for (let i = 0; i <= TN; i++) {
        const s = i / TN * TLEN;
        let lat, fd, y;
        if (s < S1) {
          const u = s / S1; lat = side * (HW + 4.5 - (HW * 0.5 + 4.5) * scDeep_ss(0, 1, u)); fd = 30 - 3.5 * u * u;
          const p = F(t0 + fd / L, lat); y = ry + (p.y + tRad[i] * 0.85 - ry) * u + Math.sin(Math.PI * u) * 2.5;
          slam[i * 3] = p.x; slam[i * 3 + 1] = y; slam[i * 3 + 2] = p.z;
        } else {
          fd = 26.5 - (s - S1); lat = side * (HW * 0.5 + Math.sin((s - S1) * 0.33) * HW * 0.17);
          const p = F(t0 + fd / L, lat);
          slam[i * 3] = p.x; slam[i * 3 + 1] = p.y + tRad[i] * 0.85; slam[i * 3 + 2] = p.z;
        }
      }
      site.tents.push({ side, mesh, g, band, circ, root: rootP, ry, slam, C: new Float32Array((TN + 1) * 3), A: new Float32Array((TN + 1) * 3), ph: rnd() * 6 });
    }
    sites.push(site);
  });
  // idle / raised poses: integrate a bending angle along the tentacle (lean outward, curl, sway)
  const pose = (te, out, time, raise) => {
    const r = te.root, sx = -te.side * r.rx, sz = -te.side * r.rz; // s = toward the road centre
    let x = r.x, y = te.ry, z = r.z;
    const ds = TLEN / TN;
    for (let i = 0; i <= TN; i++) {
      out[i * 3] = x; out[i * 3 + 1] = y; out[i * 3 + 2] = z;
      const u = i / TN;
      const swayA = Math.sin(time * 0.9 + te.ph + u * 3) * 0.35 * u, swayB = Math.cos(time * 0.7 + te.ph * 1.3 + u * 2.5) * 0.3 * u;
      // idle: lean away from the road and curl outward; raised: tall, leaning back, tip hooked toward the road
      const th = (1 - raise) * (-0.25 - 2.3 * u * u + swayA) + raise * (-0.32 + 1.7 * Math.pow(u, 2.2) + swayA * 0.3);
      const az = swayB - raise * 0.35 * u; // raised: hooked back toward the oncoming cars
      const hx = Math.sin(th), vy = Math.cos(th);
      const dx = sx * hx * Math.cos(az) + r.dx * hx * Math.sin(az), dz = sz * hx * Math.cos(az) + r.dz * hx * Math.sin(az);
      x += dx * ds; y += vy * ds; z += dz * ds;
    }
  };
  const ease = (k) => k * k * (3 - 2 * k);
  const TEL = 1.3, SLAM = 0.24, HOLD = 0.6, LIFT = 1.4;
  const siteStart = (s, i, first) => { s.state = 'idle'; s.timer = first ? 2.0 + i * 1.15 + Math.random() * 1.5 : 6 + Math.random() * 3 - (TEL + SLAM + HOLD + LIFT); s.hitDone = false; s.impact = false; };
  const resetSites = () => sites.forEach((s, i) => { siteStart(s, i, true); for (const te of s.tents) { te.band.visible = te.circ.visible = false; } });
  resetSites();
  const siteAdvance = (s, dt, fx) => {
    s.timer -= dt;
    if (s.timer > 0) return;
    if (s.state === 'idle') { s.state = 'tel'; s.timer = TEL; s.side = Math.random() < 0.5 ? -1 : 1; s.burstT = 0; }
    else if (s.state === 'tel') { s.state = 'slam'; s.timer = SLAM; }
    else if (s.state === 'slam') { s.state = 'hold'; s.timer = HOLD; s.impact = true; }
    else if (s.state === 'hold') { s.state = 'lift'; s.timer = LIFT; }
    else siteStart(s, 0, false);
    void fx;
  };
  // blend factor 0 = idle .. 1 = raised .. 2 = slammed
  const siteBlend = (s) => {
    if (s.state === 'tel') return ease(1 - s.timer / TEL);
    if (s.state === 'slam') { const k = 1 - s.timer / SLAM; return 1 + k * k; }
    if (s.state === 'hold') return 2;
    if (s.state === 'lift') return 2 - 2 * ease(1 - s.timer / LIFT); // straight back down to idle (lifts away)
    return 0;
  };
  let lastStep = -1, clock = 0;
  const hitCheck = (s, cars, fx) => {
    const te = s.tents[s.side < 0 ? 0 : 1];
    const mid = F(s.t0 + 15 / L, s.side * HW * 0.5);
    for (const car of cars) {
      if (!car || car.finished) continue;
      const dx = car.x - mid.x, dz = car.z - mid.z;
      if (dx * dx + dz * dz > 40 * 40 || Math.abs(car.y - mid.y) > 7) continue;
      const q = tq(car.x, car.z);
      let fd = (q.t - s.t0) * L; if (fd < -L / 2) fd += L; if (fd > L / 2) fd -= L;
      if (fd < 0.5 || fd > 31) continue;
      if (s.side > 0 ? q.lateral < -0.4 : q.lateral > 0.4) continue;
      const nx = -s.side * mid.rx, nz = -s.side * mid.rz; // knocked toward the clear half
      fx.hit(car, { stun: 1.0, push: 8, nx, nz, label: 'TENTACLE!', color: '#7dffb0' });
    }
    void te;
  };
  const sitesUpdate = (dt, time, fx, cars) => {
    for (const s of sites) {
      siteAdvance(s, dt, fx);
      if (s.state === 'tel') {
        s.burstT -= dt;
        if (s.burstT <= 0) { s.burstT = 0.06; const p = F(s.t0 + (2 + Math.random() * 28) / L, s.side * (1 + Math.random() * (HW - 1.5))); emit(p.x, p.y + 0.3, p.z, s.timer > TEL - 0.1 ? 26 : 4, 5); }
      }
      if (s.impact) {
        s.impact = false;
        for (let k = 0; k < 4; k++) { const p = F(s.t0 + (5 + k * 7) / L, s.side * HW * 0.5); puff(p.x, p.y + 1.5, p.z); emit(p.x, p.y + 0.5, p.z, 22, 6); }
        if (fx && fx.player) { const P = fx.player, m = F(s.t0 + 15 / L, 0); if (Math.hypot(P.x - m.x, P.z - m.z) < 140) fx.cue('tentacle'); }
      }
      if (cars && fx && (s.state === 'hold' || (s.state === 'slam' && s.timer < SLAM * 0.3))) hitCheck(s, cars, fx);
    }
  };
  const tentDraw = (time) => {
    for (const s of sites) {
      const b = siteBlend(s);
      for (const te of s.tents) {
        const active = te.side === s.side && s.state !== 'idle';
        const bb = active ? b : 0;
        pose(te, te.C, time, Math.min(1, bb));
        if (bb > 1) { const k = bb - 1; for (let i = 0; i < te.C.length; i++) te.C[i] += (te.slam[i] - te.C[i]) * k; }
        scDeep_tubeFill(te.g, te.C, tRad, TR, 0, 1, 0);
        const tel = active && s.state === 'tel', on = active && (s.state === 'tel' || s.state === 'slam' || s.state === 'hold');
        te.band.visible = te.circ.visible = on;
        if (on) {
          const k = tel ? 1 - s.timer / TEL : 1;
          te.circ.material.opacity = (0.35 + 0.65 * k) * (0.75 + 0.25 * Math.sin(time * 18));
          te.band.material.opacity = 0.25 + 0.45 * k;
        }
      }
    }
    runeTex.rotation = time * 1.4; bandTex.offset.y = -time * 0.8;
  };
  upd.push((dt, time) => {
    clock = time;
    if (lastStep < 0 || time - lastStep > 0.5) sitesUpdate(dt, time, null, null); // menu preview: animate without hits
    tentDraw(time);
    // bubbles + silt puffs
    for (let i = 0; i < BN; i++) {
      if (bLife[i] <= 0) continue;
      bLife[i] -= dt;
      if (bLife[i] <= 0) { bPos[i * 3 + 1] = -9999; continue; }
      bPos[i * 3] += bVel[i * 3] * dt + Math.sin(time * 6 + i) * 0.02; bPos[i * 3 + 1] += bVel[i * 3 + 1] * dt; bPos[i * 3 + 2] += bVel[i * 3 + 2] * dt;
    }
    bGeo.attributes.position.needsUpdate = true;
    for (const p of puffs) {
      if (p.life <= 0) continue;
      p.life -= dt; const k = 1 - p.life / 1.6;
      if (p.life <= 0) { p.s.visible = false; continue; }
      p.s.scale.setScalar(6 + k * 16); p.s.material.opacity = 0.55 * (1 - k); p.s.position.y += dt * 1.2;
    }
  });

  // r6b: an organic edge ridge (no modules): a continuous knobbly mound along the road edge, built per vertex, with uneven
  // height, knuckled vertebrae at irregular spacing, fused flesh lumps, and glowing veins + pustules on the road side.
  // t0..t1 along the track, side = -1/+1, lat = centre line, hw = half width, [hMin, hMax] height, pal = bone/flesh mix.
  const ridge = (t0, t1, side, lat, hw, hMin, hMax, flesh, out, glowOut) => {
    const len = (t1 - t0) * L, m = Math.max(2, Math.ceil(len / 1.5)), J = 8, pos = [], col = [], idx = [];
    const ph = rnd() * 9, ph2 = rnd() * 9, cB = new THREE.Color(0xb8b096), cS = new THREE.Color(0x46564a), cF = new THREE.Color(0x6a3e44), tc = new THREE.Color();
    const H = [], C = [];
    for (let k = 0; k <= m; k++) {
      const t = t0 + (t1 - t0) * k / m, c = F(t, side * lat), n = 0.5 + 0.5 * (0.55 * Math.sin(k * 0.55 + ph) + 0.3 * Math.sin(k * 1.9 + ph2) + 0.15 * Math.sin(k * 4.1));
      const h = hMin + (hMax - hMin) * n, w = hw * (0.85 + 0.3 * Math.sin(k * 0.8 + ph2)); H.push(h); C.push(c);
      for (let j = 0; j <= J; j++) {
        const a = Math.PI * j / J, bump = 1 + 0.12 * Math.sin(j * 2.7 + k * 1.3) + 0.08 * Math.sin(k * 3.7 + j);
        const lo = -Math.cos(a) * w * (j === 0 || j === J ? 1 : bump), up = Math.sin(a) * h * bump - 0.35;
        pos.push(c.x + c.rx * side * lo, c.y + up, c.z + c.rz * side * lo);
        const fl = flesh * scDeep_ss(0.3, 0.9, Math.sin(k * 0.37 + ph + j * 0.4)), bo = scDeep_ss(0.55, 1, Math.sin(a)) * (0.5 + 0.5 * Math.sin(k * 0.9 + ph));
        tc.copy(cS).lerp(cB, bo * 0.7).lerp(cF, fl); const mm = 0.85 + 0.2 * Math.sin(k * 5.1 + j * 1.7); col.push(tc.r * mm, tc.g * mm, tc.b * mm);
      }
    }
    for (let k = 0; k < m; k++) for (let j = 0; j < J; j++) { const a0 = k * (J + 1) + j, b0 = a0 + J + 1; if (side > 0) idx.push(a0, a0 + 1, b0, b0, a0 + 1, b0 + 1); else idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    out.push({ g });
    // knuckled vertebrae on the crest, irregularly spaced; fused flesh lumps; glowing vein + pustules facing the road
    let k = Math.floor(rnd() * 3);
    while (k < m) {
      const c = C[k], h = H[k], s = 0.55 + rnd() * 0.5, top = c.y + h - 0.45;
      out.push({ g: scDeep_sphere(1, 9, 6), m: scDeep_mat(c.x, top, c.z, rnd() * 0.4, c.a + rnd(), rnd() * 0.4, s * 1.5, s * 0.75, s * 1.1), c: 0xb0a88c });
      out.push({ g: new THREE.ConeGeometry(0.28 * s + 0.1, 1.2 + rnd() * 1.4, 5), m: scDeep_mat(c.x, top + 0.7, c.z, -0.5 - rnd() * 0.4, c.a, side * (rnd() - 0.5) * 0.5), c: 0xc8c0a4 });
      if (rnd() < flesh) out.push({ g: scDeep_sphere(1, 8, 6), m: scDeep_mat(c.x + c.rx * side * hw * 0.5, c.y + h * 0.45, c.z + c.rz * side * hw * 0.5, rnd(), rnd() * 6, rnd(), 0.7 + rnd() * 0.5, 0.5 + rnd() * 0.4, 0.8 + rnd() * 0.5), c: 0x5a3a40 });
      k += 2 + Math.floor(rnd() * 3);
    }
    const vein = []; for (let q = 0; q <= m; q += 2) { const c = C[q], lo = -hw * 0.8, up = H[q] * (0.4 + 0.15 * Math.sin(q * 0.9 + ph)); vein.push([c.x + c.rx * side * lo, c.y + up, c.z + c.rz * side * lo]); }
    if (vein.length > 2) glowOut.push({ g: scDeep_limb(vein, () => 0.07, { c: 0xffffff, n: Math.min(120, vein.length * 3), rad: 4 }), c: null });
    for (let q = 0; q < m; q += 2 + Math.floor(rnd() * 3)) { const c = C[q], lo = -hw * (0.7 + rnd() * 0.2), up = H[q] * (0.25 + rnd() * 0.5); glowOut.push({ g: scDeep_sphere(0.16 + rnd() * 0.2, 7, 5), m: scDeep_mat(c.x + c.rx * side * lo, c.y + up, c.z + c.rz * side * lo), c: 0xffffff }); }
  };
  // ===== r2: tunnels (solid side walls + roof), guard rails on the dangerous outside edges =====
  const inTunnel = (t, pad) => { t -= Math.floor(t); for (const u of scDeep_TUNNELS) if (t >= u[0] - (pad || 0) && t <= u[1] + (pad || 0)) return true; return false; };
  {
    const bones = [], lairSlime = [];
    for (const [ta, tb, kind] of scDeep_TUNNELS) {
      const len = (tb - ta) * L, n = Math.max(4, Math.round(len / 6));
      for (const sd of [-1, 1]) { // walls: seg colliders along the edge + stone wall boxes + a glowing glyph band inside
        let prev = F(ta, sd * (HW + 1));
        for (let i = 1; i <= n; i++) {
          const p = F(ta + (tb - ta) * i / n, sd * (HW + 1));
          colliders.push({ kind: 'seg', ax: prev.x, az: prev.z, bx: p.x, bz: p.z, r: 0.9, top: Math.max(prev.y, p.y) + 7 });
          prev = p;
        }
        ridge(ta, tb, sd, HW + 1.9, 1.05, 1.5, 3.5, kind === 'arcade' ? 0.6 : 0.25, bones, glyph); // r6b: organic bony/fleshy ridge, no modules
      }
      if (kind === 'arcade') { // r6: the LAIR (魔窟): a living cave throat. Cartilage ribs, flesh fused into stone, stalactite teeth,
        // glowing pustules, dripping slime, and a toothed maw at the mouth. Nothing comes below 8 m over the road; the
        // collision is still just the wall segments at the road edge.
        const na = Math.max(3, Math.round(len / 8)), R = HW + 2.2, crown = 7.5 + R;
        const fleshC = [0x4a3a3e, 0x3e4a40, 0x5a3a40, 0x34443a], toothC = 0xd8d0b0;
        const arch = (t, Rr, lift, wob) => { const pts = []; for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8, w = Math.sin(k * 2.1 + wob) * 0.9, lat = -Math.cos(a) * Rr * (1 + 0.05 * Math.sin(k * 3 + wob)), y = (k === 0 || k === 8) ? -1.2 : 6 + Math.sin(a) * (crown + lift - 6) + w; const q = F(t + w * 0.4 / L, lat); pts.push([q.x, q.y + y, q.z]); } return pts; };
        for (let i = 0; i <= na; i++) {
          const t = ta + (tb - ta) * i / na, p = F(t, 0);
          bones.push({ g: scDeep_limb(arch(t, R, 0, i * 1.7), (u) => 1.55 - 0.75 * Math.sin(u * Math.PI) + 0.25 * Math.sin(u * 21 + i), { c: 0x3c4a40, c2: 0x5a3c42, n: 30, rad: 7 }) });
          for (const sd of [-1, 1]) for (let k = 0; k < 2; k++) { // flesh fused into the stone at the rib feet
            const q = F(t + (rnd() - 0.5) * 3 / L, sd * (HW + 3.0 + rnd() * 1.2)), rr = 1.2 + rnd() * 0.9;
            bones.push({ g: scDeep_sphere(1, 9, 7), m: scDeep_mat(q.x, q.y + 0.4 + k * 2.2, q.z, rnd(), rnd() * 6, rnd(), rr, rr * (0.8 + rnd() * 0.5), rr), c: fleshC[Math.floor(rnd() * 4)] });
          }
          if (i < na) { // ceiling between ribs: a warped slab, stalactite teeth, slime strands
            const tm = t + (tb - ta) / na * 0.5, q = F(tm, (rnd() - 0.5) * 6);
            stone.push({ g: abox(), m: scDeep_mat(q.x, q.y + crown - 0.6, q.z, (rnd() - 0.5) * 0.25, q.a, (rnd() - 0.5) * 0.3, 9 + rnd() * 6, 1.6, (tb - ta) / na * L * 0.95), c: sc() });
            for (let k = 0; k < 5; k++) { const qq = F(tm + (rnd() - 0.5) * 6 / L, (rnd() * 2 - 1) * R * 0.8), ln = 3 + rnd() * 4; bones.push({ g: new THREE.ConeGeometry(0.5 + rnd() * 0.6, ln, 6), m: scDeep_mat(qq.x, qq.y + crown - 1 - ln / 2, qq.z, Math.PI + (rnd() - 0.5) * 0.3, 0, (rnd() - 0.5) * 0.3), c: k % 2 ? 0x56665a : 0x6a5a5a }); }
            for (let k = 0; k < 3; k++) { const qq = F(tm + (rnd() - 0.5) * 5 / L, (rnd() * 2 - 1) * R * 0.7), y0 = qq.y + crown - 1.5, ln = 3 + rnd() * 3; lairSlime.push({ g: scDeep_limb([[qq.x, y0, qq.z], [qq.x + 0.2, y0 - ln * 0.5, qq.z], [qq.x - 0.1, y0 - ln, qq.z + 0.1]], (u) => 0.09 * (1 - u * 0.5) + (u > 0.9 ? 0.1 : 0), { c: 0x7aff9a, n: 6, rad: 4, wave: { dir: [1, 0, 0.5], ph: k + i, amp: 0.4, pw: 1.5 } }) }); }
          }
          for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { const q = F(t + (rnd() - 0.5) * 6 / L, sd * (HW + 1.0)); glyph.push({ g: scDeep_sphere(0.22 + rnd() * 0.22, 7, 5), m: scDeep_mat(q.x, q.y + 1.2 + rnd() * 5, q.z), c: 0xffffff }); } // glowing pustules
        }
        // the MAW at the entrance: a thick lip, fangs from above (high), teeth from the ground at the edges, two eyes
        const tl = ta - 1.5 / L, lip = arch(tl, R + 1.4, 1.5, 9);
        bones.push({ g: scDeep_limb(lip, (u) => 2.6 - 0.8 * Math.sin(u * Math.PI) + 0.4 * Math.sin(u * 13), { c: 0x3a2e32, c2: 0x6a3a40, n: 34, rad: 8 }) });
        for (let k = 0; k < 11; k++) { const lat = (k / 10 - 0.5) * 2 * R * 0.78, q = F(tl, lat), top = crown + 0.5 - Math.abs(lat) * 0.25, ln = 4 + rnd() * 4 - Math.abs(lat) * 0.12; bones.push({ g: new THREE.ConeGeometry(0.55 + rnd() * 0.35, ln, 6), m: scDeep_mat(q.x, q.y + top - ln / 2, q.z, Math.PI + 0.15, q.a, (rnd() - 0.5) * 0.25), c: toothC }); }
        for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const q = F(tl + (rnd() - 0.5) * 2 / L, sd * (HW + 2.2 + k * 0.9)), ln = 3 + rnd() * 3; bones.push({ g: new THREE.ConeGeometry(0.45 + rnd() * 0.3, ln, 6), m: scDeep_mat(q.x, q.y + ln / 2 - 0.3, q.z, 0, q.a, -sd * (0.08 + rnd() * 0.1)), c: toothC }); } // tips stay >= 1 m off the road
        for (const sd of [-1, 1]) { const q = F(tl - 1 / L, sd * 6); glyph.push({ g: scDeep_sphere(1.0, 10, 8), m: scDeep_mat(q.x, q.y + crown + 3.5, q.z, 0, q.a, 0, 1.3, 0.6, 0.6), c: 0xffffff }); } // the maw's eyes
      } else { // the ribcage of some leviathan, spine overhead
        const nr = Math.max(4, Math.round(len / 6)), spine = [];
        for (let i = 0; i <= nr; i++) {
          const t = ta + (tb - ta) * i / nr, h = HW + 9 + Math.sin(i * 0.7) * 1.2, pts = [];
          for (const [lat, y] of [[-(HW + 2.2), -1.5], [-(HW + 3.4), 7], [-(HW * 0.6), h - 2.5], [0, h], [HW * 0.6, h - 2.5], [HW + 3.4, 7], [HW + 2.2, -1.5]]) {
            const q = F(t + (Math.abs(lat) < 1 ? 0 : 0.002 * Math.abs(lat) / HW), lat); pts.push([q.x, q.y + y, q.z]);
          }
          bones.push({ g: scDeep_limb(pts, (u) => 0.75 + 0.45 * Math.abs(u - 0.5) * 2, { c: 0xc9c7a6, c2: 0xa8a68a, n: 22, rad: 6 }) });
          const top = F(t, 0); spine.push([top.x, top.y + h + 0.6, top.z]);
          bones.push({ g: new THREE.CylinderGeometry(1.5, 1.5, 1.4, 8), m: scDeep_mat(top.x, top.y + h + 0.8, top.z, Math.PI / 2, top.a, 0), c: 0xb8b698 });
        }
        bones.push({ g: scDeep_limb(spine, () => 0.8, { c: 0xb0ae90, n: spine.length * 3, rad: 6 }) });
        // a jaw/skull at the entrance (tusks either side of the road)
        for (const sd of [-1, 1]) { const q = F(ta - 0.004, sd * (HW + 3)); bones.push({ g: new THREE.ConeGeometry(1.3, 13, 7), m: scDeep_mat(q.x, q.y + 5, q.z, 0.25, q.a, -sd * 0.35), c: 0xd8d6b8 }); }
      }
    }
    // guard rails: low glowing parapets on the OUTSIDE of tight bends (and none inside the tunnels)
    const N = Math.floor(L / 5);
    let run = null;
    const flush = () => {
      if (!run || run.length < 3) { run = null; return; }
      for (let i = 1; i < run.length; i++) {
        const a = run[i - 1], b = run[i];
        colliders.push({ kind: 'seg', ax: a.x, az: a.z, bx: b.x, bz: b.z, r: 0.6, top: Math.max(a.y, b.y) + 1.5 });
      }
      ridge(run[0].t, run[run.length - 1].t, run[0].side, HW + 1.6, 0.75, 1.0, 1.9, 0.12, bones, glyph); // r6b: an irregular bony parapet
      run = null;
    };
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = ts(t - 12 / L), b = ts(t + 12 / L);
      let dh = Math.atan2(b.dx, b.dz) - Math.atan2(a.dx, a.dz); dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      const R = 24 / Math.max(1e-4, Math.abs(dh)), grade = Math.abs(b.y - a.y) / 24;
      const danger = (R < 85 || (R < 130 && grade > 0.12)) && !inTunnel(t, 0.006) && t > 0.03 && t < 0.97;
      if (!danger) { flush(); continue; }
      const side = dh > 0 ? 1 : -1; // heading angle increasing = turning left, so the outside is +lateral (right)
      const p = F(t, side * (HW + 1.3)); p.side = side; p.t = t;
      if (run && run[0].side !== side) flush();
      (run || (run = [])).push(p);
    }
    flush();
    if (bones.length) root.add(new THREE.Mesh(scDeep_merge(bones), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x141a12 })));
    if (lairSlime.length) root.add(new THREE.Mesh(scDeep_merge(lairSlime, true), scDeep_waveMat('lairSlime', 0.5, 1.6, { basic: true, transparent: true, opacity: 0.5 })));
  }

  // ===== r2: Cthulhu's warning drop: a head rises beside the road AHEAD of the player, then drops an idol =====
  const drop = { state: 'wait', timer: 14, tz: 0, zl: 0, R: HW * 0.45, zy: 0, top: 0, hx: 0, hy: 0, hz: 0, sinkT: 0 };
  const WARN = 3.0, FALL = 0.55, SINK = 3.6, RISE = 0.9;
  const headG = new THREE.Group(); headG.visible = false; headG.scale.setScalar(0.85); root.add(headG);
  const headEyes = [], headWings = [], headAura = [];
  { // r3: the EVIL head: near-black skin, horned crown, burning eyes, writhing face tentacles, bat wings, a pulsing aura
    const S = 0x121a15, D = 0x0a100c, B = 0x1c2820, hp = [], tp = [];
    hp.push({ g: scDeep_sphere(1, 18, 12), m: scDeep_mat(0, 14, -6, -0.55, 0, 0, 12, 15, 17), c: S });
    hp.push({ g: scDeep_sphere(1, 14, 10), m: scDeep_mat(0, 6, 5, 0, 0, 0, 10, 8.5, 8.5), c: B });
    for (const sx of [-1, 1]) {
      hp.push({ g: BOX, m: scDeep_mat(sx * 4.4, 10.4, 11.2, 0.25, sx * -0.3, sx * -0.55, 7, 1.8, 3.2), c: D }); // scowling brow
      hp.push({ g: scDeep_sphere(1, 10, 8), m: scDeep_mat(sx * 4.4, 8.6, 12.4, 0, 0, 0, 1.6, 1.0, 0.8), c: 0x050505 });
      for (let k = 0; k < 3; k++) hp.push({ g: new THREE.ConeGeometry(1.1 - k * 0.2, 7 - k, 5), m: scDeep_mat(sx * (5 + k * 2.5), 21 - k * 2, -3 - k * 3, -0.5, 0, -sx * (0.5 + k * 0.15)), c: 0x070a08 }); // horns
      for (let k = 0; k < 4; k++) hp.push({ g: BOX, m: scDeep_mat(sx * 9.5, 4 - k * 1.4, 4 + k * 0.6, 0, sx * 0.2, 0, 0.3, 0.35, 3), c: 0x050806 }); // gill slits
    }
    for (let k = 0; k < 7; k++) hp.push({ g: new THREE.ConeGeometry(1.4, 5, 4), m: scDeep_mat(0, 21 + k * 2.2, -5 - k * 3.4, -1.2, 0, 0), c: D });
    headG.add(new THREE.Mesh(scDeep_merge(hp), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x06100a })));
    for (let k = 0; k < 11; k++) {
      const u = k / 10, x = (u - 0.5) * 15, z0 = 11 - Math.abs(u - 0.5) * 7, len = 24 + (1 - Math.abs(u - 0.5) * 2) * 10;
      tp.push({ g: scDeep_limb([[x, 3.5, z0], [x * 1.05, -len * 0.3, z0 + 3], [x * 1.1, -len * 0.65, z0 + 2 + Math.sin(k) * 2], [x * 1.15, -len, z0 + 1 + (k % 3)]], (v) => 2.2 * (1 - v * 0.85), { c: 0x1a2a20, c2: 0x6a3a3a, n: 16, rad: 7, ref: [0, 0, -1], wave: { dir: [1, 0, 0.5], ph: k * 0.9, amp: 4.2, pw: 1.3 } }) });
    }
    headG.add(new THREE.Mesh(scDeep_merge(tp, true), scDeep_waveMat('cthTent3', 0.16, 2.6, { emissive: 0x100606, extra: 'transformed.z += aS.y * 0.7 * cos(aS.x * 0.21 - uT * 1.9 + aWave.w * 1.3);\n' })));
    // bat wings hinged behind the head: folded while it rises, spread wide during the warning
    const wMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x0a0606 });
    for (const sx of [-1, 1]) {
      const wg = new THREE.Group(); wg.position.set(sx * 8, 12, -14); headG.add(wg);
      const wrist = [sx * 16, 18, -6], tips = [[sx * 36, 26, -12], [sx * 42, 10, -14], [sx * 36, -6, -12], [sx * 22, -16, -8], [sx * 4, -14, -2]], wp = [], pos = [];
      wp.push({ g: scDeep_limb([[0, 0, 0], [sx * 8, 12, -3], wrist], (u) => 1.8 - u * 0.7, { c: 0x0a0e0b, n: 8, rad: 6 }) });
      for (const tpp of tips.slice(0, 4)) wp.push({ g: scDeep_limb([wrist, [(wrist[0] + tpp[0]) / 2, (wrist[1] + tpp[1]) / 2 + 2.5, (wrist[2] + tpp[2]) / 2], tpp], (u) => 1.0 - u * 0.7, { c: 0x0a0e0b, n: 8, rad: 5 }) });
      wp.push({ g: new THREE.ConeGeometry(1.0, 5, 5), m: scDeep_mat(wrist[0] + sx * 0.5, wrist[1] + 3, wrist[2], 0, 0, -sx * 0.5), c: 0x050505 });
      const P = (q) => new THREE.Vector3(q[0], q[1], q[2]);
      for (let i = 0; i < tips.length; i++) {
        const a2 = P(i === 0 ? [sx * 8, 12, -3] : tips[i - 1]), b2 = P(tips[i]), w = P(wrist), mid = a2.clone().add(b2).multiplyScalar(0.5).lerp(w, 0.24);
        pos.push(w.x, w.y, w.z, a2.x, a2.y, a2.z, mid.x, mid.y, mid.z, w.x, w.y, w.z, mid.x, mid.y, mid.z, b2.x, b2.y, b2.z);
        if (i === tips.length - 1) pos.push(w.x, w.y, w.z, b2.x, b2.y, b2.z, 0, 0, 0);
      }
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.computeVertexNormals();
      wp.push({ g: mg, c: 0x2a1c1c });
      wg.add(new THREE.Mesh(scDeep_merge(wp), wMat)); headWings.push({ wg, sx });
    }
    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(scDeep_sphere(0.95, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd080, fog: false })); m.position.set(sx * 4.4, 8.6, 12.9); headG.add(m);
      const e = addGlow(headG, sx * 4.4, 8.6, 13.4, 14, 0xff4a10, 1.0); e.far = true; headEyes.push(e);
    }
    const au1 = addGlow(headG, 0, 12, -12, 110, 0x30ff60, 0.5), au2 = addGlow(headG, 0, 8, -6, 60, 0xff2a10, 0.45);
    au1.far = au2.far = true; headAura.push(au1, au2);
  }
  const idol = new THREE.Group(); idol.visible = false; root.add(idol);
  {
    const ip = [];
    ip.push({ g: new THREE.CylinderGeometry(3.0, 3.5, 6.5, 8).translate(0, 3.25, 0), c: 0x4a5c4e, uv: 1 });
    ip.push({ g: scDeep_sphere(2.6, 12, 8), m: scDeep_mat(0, 8.4, 0, 0, 0, 0, 1, 1.15, 1), c: 0x3e5244 });
    for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283; ip.push({ g: new THREE.ConeGeometry(0.5, 3.2, 5), m: scDeep_mat(Math.cos(a) * 1.4, 6.6, Math.sin(a) * 1.4 + 0.6, Math.PI - 0.3, a, 0), c: 0x2e3e32 }); }
    for (const sx of [-1, 1]) ip.push({ g: BOX, m: scDeep_mat(sx * 2.6, 6, 0, 0, 0, sx * 0.5, 3.2, 1.2, 1.4), c: 0x3e5244 }); // stubby wings
    idol.add(new THREE.Mesh(scDeep_merge(ip), new THREE.MeshLambertMaterial({ map: scDeep_stoneTex(api), vertexColors: true, emissive: 0x0a140e })));
    const band = new THREE.Mesh(new THREE.TorusGeometry(3.35, 0.22, 6, 24), new THREE.MeshBasicMaterial({ color: 0xff7a40 })); band.rotation.x = Math.PI / 2; band.position.y = 3.3; idol.add(band);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(scDeep_sphere(0.4, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff8a40 })); e.position.set(sx * 0.9, 8.9, 2.3); idol.add(e); }
  }
  const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 1, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xc8ff70, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  tether.visible = false; root.add(tether);
  const zoneTex = scDeep_runeTex(api, '#ffd0a0', '#ff5020'); zoneTex.center.set(0.5, 0.5);
  const zoneM = new THREE.Mesh(new THREE.BufferGeometry(), api.polyOff(new THREE.MeshBasicMaterial({ map: zoneTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 7));
  zoneM.visible = false; zoneM.frustumCulled = false; root.add(zoneM);
  const zoneColTex = scDeep_shaftTex(api); zoneColTex.wrapT = THREE.RepeatWrapping; zoneColTex.repeat.set(1, -1); zoneColTex.offset.set(0, 1);
  const zoneCol = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ map: zoneColTex, color: 0xff7a40, transparent: true, opacity: 0.5, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  zoneCol.visible = false; zoneCol.frustumCulled = false; root.add(zoneCol);
  const idolCol = { kind: 'circle', x: 99999, z: 99999, r: 3.4, top: -999, moving: true }; colliders.push(idolCol);
  const dropReset = () => { drop.state = 'wait'; drop.timer = 12 + Math.random() * 6; zoneCol.visible = false; headG.visible = idol.visible = tether.visible = zoneM.visible = false; idolCol.x = idolCol.z = 99999; idolCol.top = -999; };
  const dropBegin = (fx) => {
    const P = fx.player; if (!P || P.finished) { drop.timer = 3; return; }
    const sp = Math.max(18, Math.hypot(P.vx || 0, P.vz || 0));
    let tz = tq(P.x, P.z).t + Math.max(70, Math.min(230, sp * (WARN + FALL) + 15)) / L;
    for (let k = 0; k < 14 && (inTunnel(tz, 30 / L) || scDeep_FWALLS.some((w) => Math.abs(tz - Math.floor(tz) - w) < 45 / L) || scDeep_PILLARS.some((q) => Math.abs(tz - Math.floor(tz) - q[0]) < 20 / L)); k++) tz += 25 / L; // never under a tunnel roof, a flesh wall or a pillar
    drop.tz = tz - Math.floor(tz); drop.zl = (Math.random() < 0.5 ? -1 : 1) * HW * (0.25 + Math.random() * 0.3);
    const z = F(drop.tz, drop.zl); drop.zx = z.x; drop.zz = z.z; drop.zy = z.y; drop.top = z.y + 34;
    const hs = Math.sign(drop.zl), h = F(drop.tz + 8 / L, hs * (HW + 17));
    drop.hx = h.x; drop.hz = h.z; drop.hy = gh(h.x, h.z) + 23;
    const look = F(drop.tz - 50 / L, 0); headG.rotation.set(0.12, Math.atan2(look.x - h.x, look.z - h.z), 0, 'YXZ');
    zoneM.geometry.dispose(); const R = drop.R;
    zoneM.geometry = api.strip(drop.tz - R / L, drop.tz + R / L, drop.zl - R, drop.zl + R, 0.2, 10, 2 * R);
    drop.state = 'warn'; drop.timer = WARN;
    headG.visible = idol.visible = tether.visible = zoneM.visible = true;
    fx.toast(P, 'CTHULHU! DODGE THE FALLING IDOL', '#d8ff50'); fx.cue('cthulhu');
  };
  const dropStep = (dt, cars, fx) => {
    drop.timer -= dt;
    if (drop.state === 'sink') squashZone(fx, SINK - drop.timer < 0.4 ? drop.R : idolCol.r); // r4: shockwave window, then anything walking under the idol
    if (drop.state === 'wait') { if (drop.timer <= 0) dropBegin(fx); return; }
    if (drop.timer > 0) return;
    if (drop.state === 'warn') { drop.state = 'fall'; drop.timer = FALL; tether.visible = false; return; }
    if (drop.state === 'fall') { // impact
      drop.state = 'sink'; drop.timer = SINK;
      idolCol.x = drop.zx; idolCol.z = drop.zz; idolCol.top = drop.zy + 9;
      for (const car of cars) {
        if (!car || car.finished) continue;
        const dx = car.x - drop.zx, dz = car.z - drop.zz, d = Math.hypot(dx, dz);
        if (d > drop.R + 1.2 || Math.abs(car.y - drop.zy) > 6) continue;
        const s = ts(drop.tz), nx = d > 0.1 ? dx / d : -s.dz * Math.sign(-drop.zl), nz = d > 0.1 ? dz / d : s.dx * Math.sign(-drop.zl);
        fx.hit(car, { stun: 1.0, push: 7, nx, nz, label: 'CRUSHED BY CTHULHU!', color: '#d8ff50' });
      }
      for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283; puff(drop.zx + Math.cos(a) * 4, drop.zy + 1.5, drop.zz + Math.sin(a) * 4); }
      emit(drop.zx, drop.zy + 0.5, drop.zz, 70, 7);
      fx.cue('impact');
      squashZone(fx, drop.R); // r4: crabs, prawns and Deep Ones under the idol are squashed (no score: the idol did it)
      return;
    }
    if (drop.state === 'sink') dropReset();
  };
  const dropDraw = (dt, time) => {
    if (drop.state === 'wait') return;
    const T = drop.timer;
    let hy = drop.hy;
    if (drop.state === 'warn') hy = drop.hy - 55 * Math.pow(1 - Math.min(1, (WARN - T) / RISE), 2);
    if (drop.state === 'sink') hy = drop.hy - 60 * Math.min(1, Math.max(0, (SINK - T - 0.6) / 1.8));
    headG.position.set(drop.hx + Math.sin(time * 0.8) * 0.8, hy, drop.hz);
    headG.visible = hy > drop.hy - 58;
    for (const e of headEyes) e.k = 0.7 + 0.3 * Math.abs(Math.sin(time * 6));
    { const spread = drop.state === 'warn' ? scDeep_ss(0.4, 1.6, WARN - T) : drop.state === 'fall' ? 1 : 1 - scDeep_ss(0, 1.5, SINK - T);
      for (const w of headWings) { w.wg.rotation.y = w.sx * (1.25 - 1.15 * spread) + w.sx * 0.08 * Math.sin(time * 2.2); w.wg.rotation.z = w.sx * 0.12 * spread * Math.sin(time * 1.6); }
      headAura[0].k = (0.5 + 0.5 * Math.sin(time * 3.1)) * spread; headAura[1].k = (0.5 + 0.5 * Math.sin(time * 4.3 + 1)) * spread; }
    let iy = drop.top;
    if (drop.state === 'warn') { iy = drop.top + Math.sin(time * 2) * 0.8; idol.rotation.y += dt * 0.8; }
    else if (drop.state === 'fall') { const k = 1 - T / FALL; iy = drop.top + (drop.zy - drop.top) * k * k; }
    else { const k = Math.max(0, (SINK - T - 1.0) / (SINK - 1.0)); iy = drop.zy - 10 * k * k; idol.rotation.z = 0.12 * k; idolCol.top = iy + 9; }
    idol.position.set(drop.zx, iy, drop.zz);
    if (tether.visible) { // a glowing strand from the head's face to the idol
      const ax = headG.position.x, ay = headG.position.y + 2, az = headG.position.z, bx = idol.position.x, by = iy + 9, bz = idol.position.z;
      scDeep_V.set(bx - ax, by - ay, bz - az); const l = scDeep_V.length(); scDeep_V.multiplyScalar(1 / l);
      tether.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); tether.quaternion.setFromUnitVectors(scDeep_V2.set(0, 1, 0), scDeep_V); tether.scale.set(1, l, 1);
      tether.material.opacity = 0.3 + 0.2 * Math.sin(time * 9);
    }
    zoneM.visible = drop.state === 'warn' || drop.state === 'fall';
    zoneCol.visible = zoneM.visible; zoneCol.position.set(drop.zx, drop.zy, drop.zz); zoneCol.scale.set(drop.R, 30, drop.R); zoneCol.material.opacity = 0.35 + 0.25 * Math.abs(Math.sin(time * 5));
    zoneM.material.opacity = 0.55 + 0.45 * Math.abs(Math.sin(time * (drop.state === 'fall' ? 16 : 6)));
    zoneTex.rotation = -time * 1.2;
  };

  // ===== r2: giant crabs and prawns on the road (nitro crushes them, otherwise they block you) =====
  const crit = [];
  const crabG = (() => {
    const parts = [], legs = [], cC = 0xd8582a, cU = 0xf0a070;
    parts.push({ g: scDeep_sphere(1, 14, 8), m: scDeep_mat(0, 1.35, 0, 0, 0, 0, 1.9, 0.75, 1.4), c: cC });
    for (let k = 0; k < 8; k++) { const a = (k / 7 - 0.5) * 2.4; parts.push({ g: new THREE.ConeGeometry(0.22, 0.7, 4), m: scDeep_mat(Math.sin(a) * 1.85, 1.45, Math.cos(a) * 1.3, Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2), c: 0xb84020 }); }
    for (const sx of [-1, 1]) {
      parts.push({ g: new THREE.CylinderGeometry(0.09, 0.09, 0.8, 4), m: scDeep_mat(sx * 0.45, 2.1, 1.15), c: cC });
      parts.push({ g: scDeep_sphere(0.2, 6, 4), m: scDeep_mat(sx * 0.45, 2.5, 1.15), c: 0x101010 });
      parts.push({ g: scDeep_limb([[sx * 1.3, 1.2, 0.9], [sx * 2.0, 1.5, 1.6], [sx * 2.2, 1.4, 2.3]], (u) => 0.32 - u * 0.08, { c: cC, n: 6, rad: 5 }) });
      parts.push({ g: scDeep_sphere(1, 10, 6), m: scDeep_mat(sx * 2.25, 1.45, 2.85, 0, sx * 0.3, 0, 0.75, 0.55, 1.0), c: cC });
      parts.push({ g: new THREE.ConeGeometry(0.22, 1.2, 5), m: scDeep_mat(sx * 2.15, 1.65, 3.9, Math.PI / 2 - 0.2, 0, 0), c: 0x3a1a10 });
      parts.push({ g: new THREE.ConeGeometry(0.18, 1.0, 5), m: scDeep_mat(sx * 2.35, 1.2, 3.8, Math.PI / 2 + 0.25, 0, 0), c: 0x3a1a10 });
      for (let k = 0; k < 4; k++) {
        const z = 0.75 - k * 0.55;
        legs.push({ g: scDeep_limb([[sx * 1.5, 1.15, z], [sx * 2.7, 1.9, z * 1.25], [sx * 3.4, 0.05, z * 1.45]], (u) => 0.2 - u * 0.1, { c: k % 2 ? cC : cU, n: 6, rad: 4, wave: { dir: [0, 0.5, 0.5], ph: k * 1.6 + (sx > 0 ? Math.PI : 0), amp: 0.5, pw: 1 } }) });
      }
    }
    const g = scDeep_merge(parts.map((p) => Object.assign(p, {}))), lg = scDeep_merge(legs, true);
    return { body: g, legs: lg };
  })();
  const shrG = (() => {
    const parts = [], legs = [], cS = 0xff7a62, cL = 0xffc0a8;
    parts.push({ g: scDeep_limb([[0, 1.3, 2.6], [0, 1.75, 1.0], [0, 1.65, -0.8], [0, 1.15, -2.4], [0, 0.7, -3.3]], (u) => 0.95 * (1 - u * 0.62), { c: cS, c2: cL, n: 16, rad: 9, ref: [0, -1, 0] }) });
    parts.push({ g: new THREE.ConeGeometry(0.18, 1.8, 5), m: scDeep_mat(0, 1.55, 3.7, Math.PI / 2 - 0.15, 0, 0), c: cS });
    for (const sx of [-1, 1]) {
      parts.push({ g: new THREE.BoxGeometry(0.9, 0.08, 1.2), m: scDeep_mat(sx * 0.45, 0.65, -3.8, 0.4, sx * 0.4, 0), c: cS }); // tail fan
      parts.push({ g: scDeep_sphere(0.22, 6, 4), m: scDeep_mat(sx * 0.5, 1.85, 2.6), c: 0x101010 });
      parts.push({ g: scDeep_limb([[sx * 0.3, 1.6, 3.0], [sx * 1.2, 2.6, 2.2], [sx * 2.0, 3.0, -0.5], [sx * 2.4, 2.6, -3.5]], () => 0.05, { c: cL, n: 10, rad: 3 }) });
      for (let k = 0; k < 5; k++) { const z = 1.6 - k * 0.6; legs.push({ g: scDeep_limb([[sx * 0.35, 1.1, z], [sx * 0.8, 0.5, z + 0.2], [sx * 0.9, 0.0, z + 0.35]], () => 0.09, { c: cL, n: 4, rad: 3, wave: { dir: [0, 0.2, 1], ph: k * 1.2, amp: 0.3, pw: 1 } }) }); }
    }
    return { body: scDeep_merge(parts), legs: scDeep_merge(legs, true) };
  })();
  const CR_N = 12, SH_N = 8;
  const instBody = 'vec4 ip4 = vec4(0.0);\n#ifdef USE_INSTANCING\n ip4 = instanceMatrix[3];\n#endif\n';
  const legMat = (key, w) => scDeep_hook(new THREE.MeshLambertMaterial({ vertexColors: true }), key, instBody + 'transformed += aWave.xyz * aS.y * sin(-uT * ' + w.toFixed(2) + ' + aWave.w + ip4.x * 0.9 + ip4.z * 0.7);\n', 0, true);
  const mkIM = (g, mat, n) => { const im = new THREE.InstancedMesh(g, mat, n); im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(im); return im; };
  const crabBody = mkIM(crabG.body, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x200804 }), CR_N), crabLegs = mkIM(crabG.legs, legMat('crabLeg', 9), CR_N);
  const shrBody = mkIM(shrG.body, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x200a08 }), SH_N), shrLegs = mkIM(shrG.legs, legMat('shrLeg', 12), SH_N);
  { const tint = [0xffffff, 0xffd0c0, 0xe0c0ff, 0xffe0a0]; for (let i = 0; i < CR_N; i++) { const c = new THREE.Color(tint[i % 4]); crabBody.setColorAt(i, c); crabLegs.setColorAt(i, c); } }
  const critPlace = (c, first) => { // somewhere on the lap, away from the cars (focus) unless it is the race start
    for (let k = 0; k < 30; k++) {
      const t = Math.random(); const p = F(t, 0);
      if (!first && Math.hypot(p.x - focus.x, p.z - focus.z) < 90) continue;
      if (scDeep_SITES.some((s0) => { const d = t - s0; return d > -0.005 && d < 0.03; })) continue;
      if (scDeep_FWALLS.some((w) => Math.abs(t - w) < 0.02)) continue;
      c.t = t; break;
    }
    const sd = Math.random() < 0.5 ? -1 : 1;
    if (c.kind === 0) {
      if (c.cross) { c.lat0 = -(HW - 1.5); c.lat1 = HW - 1.5; } else { c.lat0 = sd * HW * 0.55; c.lat1 = sd * (HW + 6); }
      c.lat = c.lat0 + (c.lat1 - c.lat0) * Math.random(); c.dir = Math.random() < 0.5 ? -1 : 1; c.sp = 0.8 + Math.random() * 0.7;
    } else { c.lat = sd * HW * (0.55 + Math.random() * 0.35); c.u = 0; c.dir = Math.random() < 0.5 ? -1 : 1; c.sp = 2.2 + Math.random() * 1.2; c.t0 = c.t; }
    c.active = true; c.respawn = 0; c.pause = 0; c.splat = 0;
  };
  for (let i = 0; i < CR_N; i++) crit.push({ kind: 0, idx: i, cross: i < 3, R: 2.0, ph: Math.random() * 6 });
  for (let i = 0; i < SH_N; i++) crit.push({ kind: 1, idx: i, R: 1.5, ph: Math.random() * 6 });
  const critReset = () => crit.forEach((c) => critPlace(c, true));
  critReset();
  // shell fragments (pooled)
  const FR_N = 180, frIM = mkIM(new THREE.TetrahedronGeometry(0.45, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x301008 }), FR_N);
  const frag = []; for (let i = 0; i < FR_N; i++) { frag.push({ x: 0, y: -9999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, rx: 0, ry: 0, s: 1 }); frIM.setColorAt(i, new THREE.Color(i % 3 ? 0xe86a3a : 0xffc090)); }
  let frNext = 0;
  const crushFx = (c) => {
    for (let k = 0; k < 22; k++) { const f = frag[frNext]; frNext = (frNext + 1) % FR_N; f.x = c.x; f.y = c.y + 1.2; f.z = c.z; f.vx = (Math.random() - 0.5) * 12; f.vz = (Math.random() - 0.5) * 12; f.vy = 4 + Math.random() * 7; f.life = 1.4 + Math.random() * 0.8; f.s = 0.6 + Math.random() * 1.2; }
    emit(c.x, c.y + 0.5, c.z, 18, 4); puff(c.x, c.y + 1, c.z);
  };
  const blk = new Map(); let blkToast = 0;
  const critStep = (dt, cars, fx) => {
    blkToast -= dt;
    const P = fx.player;
    for (const c of crit) {
      if (!c.active) continue;
      for (const car of cars) {
        if (!car || car.finished || car.ghostT > 0 || car.penaltyT > 0) continue;
        const dx = car.x - c.x, dz = car.z - c.z, R = c.R + 1.5;
        if (dx * dx + dz * dz > R * R || Math.abs(car.y - c.y) > 3) continue;
        if (car.nitroT > 0) { // CRUSH
          c.active = false; c.respawn = 8; crushFx(c);
          if (car.isPlayer || (P && Math.hypot(P.x - c.x, P.z - c.z) < 40)) fx.cue('crunch');
          if (car.isPlayer) fx.score(car, 50, c.kind ? 'CRUSHED SHRIMP' : 'CRUSHED CRAB', '#ffb070');
          break;
        }
        // BLOCKED: solid like a rock, strong slow-down (once per 0.6 s), no stun
        const d = Math.sqrt(dx * dx + dz * dz) || 0.01, nx = dx / d, nz = dz / d;
        car.x = c.x + nx * R; car.z = c.z + nz * R;
        const vn = car.vx * nx + car.vz * nz;
        if (vn < 0) { car.vx -= vn * nx; car.vz -= vn * nz; }
        const now = clock, last = blk.get(car) || -9;
        if (now - last > 0.6) {
          blk.set(car, now);
          // glance off sideways (toward the side the car is already on) so nobody stays pinned behind a crab
          let px = Math.cos(car.angle), pz = -Math.sin(car.angle); if (px * nx + pz * nz < 0) { px = -px; pz = -pz; }
          car.vx = car.vx * 0.4 + nx * 2.5 + px * 4; car.vz = car.vz * 0.4 + nz * 2.5 + pz * 4;
        }
        car.speed = car.vx * Math.sin(car.angle) + car.vz * Math.cos(car.angle);
        if (car.isPlayer && blkToast <= 0) { blkToast = 2.5; fx.toast(car, c.kind ? 'BLOCKED BY A PRAWN - use nitro to crush it!' : 'BLOCKED BY A CRAB - use nitro to crush it!', '#ffb070'); }
      }
    }
  };
  const critDraw = (dt, time) => {
    const m4 = scDeep_M4, q = scDeep_Q, ps = scDeep_P3, sc3 = scDeep_S3;
    for (const c of crit) {
      const im = c.kind ? shrBody : crabBody, il = c.kind ? shrLegs : crabLegs;
      if (!c.active) {
        c.respawn -= dt;
        if (c.respawn <= 0) { critPlace(c, false); }
        else if (c.splat > 0) { // r4: flattened splat under the idol, then gone until the respawn
          c.splat -= dt; const k = Math.min(1, c.splat / 0.4);
          q.setFromAxisAngle(scDeep_V.set(0, 1, 0), c.yaw || 0);
          m4.compose(ps.set(c.x, c.y + 0.05, c.z), q, sc3.set(2.2 * k, 0.15 * k, 2.2 * k)); im.setMatrixAt(c.idx, m4); il.setMatrixAt(c.idx, m4); continue;
        }
        m4.makeScale(0, 0, 0); im.setMatrixAt(c.idx, m4); il.setMatrixAt(c.idx, m4); continue;
      }
      let p, yaw, hop = 0;
      if (c.kind === 0) { // crab: walks sideways across its band, pausing at the ends
        if (c.pause > 0) c.pause -= dt;
        else {
          c.lat += c.dir * c.sp * dt;
          const lo = Math.min(c.lat0, c.lat1), hi = Math.max(c.lat0, c.lat1);
          if (c.lat < lo || c.lat > hi) { c.lat = Math.max(lo, Math.min(hi, c.lat)); c.dir = -c.dir; c.pause = 1 + Math.random() * 2.5; }
        }
        p = F(c.t, c.lat); yaw = p.a + Math.sin(time * 0.7 + c.ph) * 0.25;
      } else { // prawn: hops along the road edge, back and forth over ~30 m
        c.u += c.dir * c.sp * dt;
        if (Math.abs(c.u) > 15) { c.u = Math.sign(c.u) * 15; c.dir = -c.dir; }
        c.t = c.t0 + c.u / L;
        p = F(c.t, c.lat); yaw = p.a + (c.dir > 0 ? 0 : Math.PI);
        hop = Math.abs(Math.sin(time * 4 + c.ph)) * 1.3;
      }
      const onRoad = Math.abs(c.lat) <= HW + 0.5;
      c.x = p.x; c.z = p.z; c.y = onRoad ? p.y : gh(p.x, p.z); c.yaw = yaw;
      q.setFromAxisAngle(scDeep_V.set(0, 1, 0), yaw);
      m4.compose(ps.set(c.x, c.y + hop + 0.05, c.z), q, sc3.set(1.2, 1.2, 1.2));
      im.setMatrixAt(c.idx, m4); il.setMatrixAt(c.idx, m4);
    }
    for (const im of [crabBody, crabLegs, shrBody, shrLegs]) im.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < FR_N; i++) {
      const f = frag[i];
      if (f.life <= 0) { scDeep_M4.makeScale(0, 0, 0); frIM.setMatrixAt(i, scDeep_M4); continue; }
      f.life -= dt; f.vy -= 9 * dt; f.vx *= 0.97; f.vz *= 0.97;
      f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.rx += dt * 7; f.ry += dt * 5;
      scDeep_E.set(f.rx, f.ry, 0); scDeep_Q.setFromEuler(scDeep_E);
      const k = f.life > 0 ? f.s * Math.min(1, f.life * 2) : 0;
      scDeep_M4.compose(scDeep_P3.set(f.x, f.y, f.z), scDeep_Q, scDeep_S3.set(k, k, k)); frIM.setMatrixAt(i, scDeep_M4);
    }
    frIM.instanceMatrix.needsUpdate = true;
  };
  upd.push((dt, time) => { critDraw(dt, time); dropDraw(dt, time); });

  // ===== r3: murk. Slow drifting fog banks at road level (instanced billboards, 1 draw call) + darker fog during the warning =====
  const fogBase = api.scene.fog ? { c: api.scene.fog.color.clone(), near: api.scene.fog.near, far: api.scene.fog.far } : null;
  const fogDark = new THREE.Color(0x041a0e);
  let fogK = 0;
  {
    const [c, g2] = scDeep_cv(api, 128, 128), r = scDeep_rng(31);
    g2.fillStyle = '#000'; g2.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 26; i++) {
      const x = 30 + r() * 68, y = 40 + r() * 48, rr = 14 + r() * 26, gr = g2.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, 'rgba(255,255,255,' + (0.22 + r() * 0.2) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g2.fillStyle = gr; g2.fillRect(0, 0, 128, 128);
    }
    const murk = new THREE.CanvasTexture(c);
    ownTex.push(murk);
    const FB = 28, base = new THREE.PlaneGeometry(1, 1), fbG = new THREE.InstancedBufferGeometry();
    fbG.index = base.index; fbG.setAttribute('position', base.attributes.position); fbG.setAttribute('uv', base.attributes.uv);
    const iPos = new THREE.InstancedBufferAttribute(new Float32Array(FB * 3), 3), iSz = new THREE.InstancedBufferAttribute(new Float32Array(FB * 2), 2);
    iPos.setUsage(THREE.DynamicDrawUsage); fbG.setAttribute('iPos', iPos); fbG.setAttribute('iSz', iSz); fbG.instanceCount = FB;
    const fbMat = new THREE.ShaderMaterial({
      uniforms: { uT: scDeep_U, uMap: { value: murk }, uCol: { value: new THREE.Color(0x0c3328) }, uOp: { value: 0.65 } },
      vertexShader: 'uniform float uT; attribute vec3 iPos; attribute vec2 iSz; varying vec2 vUv; varying float vD;\n' +
        'void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(iPos, 1.0); float s = iSz.x * (1.0 + 0.1 * sin(uT * 0.21 + iSz.y));\n' +
        ' float a = uT * 0.025 + iSz.y; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a)); mv.xy += R * (position.xy * vec2(s, s * 0.5));\n' +
        ' vD = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uMap; uniform vec3 uCol; uniform float uOp; varying vec2 vUv; varying float vD;\n' +
        'void main(){ float e = 1.0 - smoothstep(0.25, 0.5, length(vUv - 0.5)); float a = texture2D(uMap, vUv).r * e * uOp * smoothstep(8.0, 34.0, vD) * (1.0 - smoothstep(115.0, 165.0, vD));\n' +
        ' gl_FragColor = vec4(uCol, a); }',
      transparent: true, depthWrite: false
    });
    const fbMesh = new THREE.Mesh(fbG, fbMat); fbMesh.frustumCulled = false; fbMesh.renderOrder = 2; root.add(fbMesh);
    const banks = [];
    const place = (b, ahead) => {
      const ft = tq(focus.x, focus.z).t, t = ft + (ahead ? 40 + Math.random() * 130 : (Math.random() * 2 - 1) * 150) / L;
      const p = F(t, (Math.random() * 2 - 1) * (HW + 30)); b.x = p.x; b.z = p.z; b.y = p.y + 2 + Math.random() * 9;
      b.vx = (Math.random() - 0.5) * 2.4; b.vz = (Math.random() - 0.5) * 2.4;
    };
    for (let i = 0; i < FB; i++) { const b = {}; place(b, false); banks.push(b); iSz.setXY(i, 26 + Math.random() * 40, Math.random() * 6.28); }
    upd.push((dt) => {
      for (let i = 0; i < FB; i++) {
        const b = banks[i]; b.x += b.vx * dt; b.z += b.vz * dt;
        const d = Math.hypot(b.x - focus.x, b.z - focus.z);
        if (d > 175 || d > 30 && ((b.x - focus.x) * Math.sin(focus.a) + (b.z - focus.z) * Math.cos(focus.a)) < -40) place(b, true);
        iPos.setXYZ(i, b.x, b.y, b.z);
      }
      iPos.needsUpdate = true;
      fbMat.uniforms.uCol.value.setRGB(0.047 - 0.025 * fogK, 0.2 - 0.06 * fogK, 0.157 - 0.07 * fogK);
    });
    // fog thickens and turns a sicklier green while Cthulhu's warning is up
    upd.push((dt) => {
      const want = drop.state === 'warn' || drop.state === 'fall' ? 1 : 0;
      fogK += (want - fogK) * Math.min(1, dt * (want ? 1.5 : 0.6));
      const fg = api.scene.fog; if (!fg || !fogBase) return;
      fg.color.copy(fogBase.c).lerp(fogDark, fogK * 0.7); fg.far = fogBase.far - 35 * fogK;
    });
  }

  // ===== r3: DEEP ONES: hunched fish-frog humanoids (instanced): worshippers, lurkers on the ruins, swimmers, and a few that lurch at the road =====
  const deepOneGeo = (pose) => {
    const P = [], E = [], SK = 0x3a5a4c, DK = 0x1c2c24, BL = 0x8e9c80, FN = 0x5a4a5a;
    const L5 = (pts, r0, r1, c) => P.push({ g: scDeep_limb(pts, (u) => r0 + (r1 - r0) * u, { c, n: 4, rad: 5 }) });
    const kneel = pose === 'kneel', swim = pose === 'swim';
    const hipY = kneel ? 0.8 : 1.05, tor = kneel ? 0.85 : 0.5;
    for (const sx of [-1, 1]) { // legs
      if (kneel) { L5([[sx * 0.32, hipY, 0], [sx * 0.42, 0.28, 0.45]], 0.2, 0.15, SK); L5([[sx * 0.42, 0.25, 0.45], [sx * 0.4, 0.14, -0.35]], 0.15, 0.1, SK); P.push({ g: BOX, m: scDeep_mat(sx * 0.4, 0.02, -0.55, 0, 0, 0, 0.42, 0.08, 0.6), c: DK }); }
      else if (swim) { L5([[sx * 0.3, hipY, -0.05], [sx * 0.34, hipY - 0.75, -0.12], [sx * 0.3, hipY - 1.4, 0]], 0.2, 0.1, SK); P.push({ g: BOX, m: scDeep_mat(sx * 0.3, hipY - 1.72, 0, 0, 0, 0, 0.55, 0.6, 0.06), c: DK }); } // legs down = trailing once rotated
      else { L5([[sx * 0.33, hipY, 0], [sx * 0.55, 0.62, 0.45]], 0.2, 0.15, SK); L5([[sx * 0.55, 0.62, 0.45], [sx * 0.48, 0.1, -0.15]], 0.15, 0.1, SK); P.push({ g: BOX, m: scDeep_mat(sx * 0.48, 0.03, 0.15, 0, 0, 0, 0.5, 0.08, 0.75), c: DK }); }
    }
    P.push({ g: scDeep_sphere(1, 10, 7), m: scDeep_mat(0, hipY + 0.45, 0.1, tor, 0, 0, 0.55, 0.78, 0.45), c: SK });
    P.push({ g: scDeep_sphere(1, 8, 6), m: scDeep_mat(0, hipY + 0.38, 0.32, tor, 0, 0, 0.42, 0.58, 0.28), c: BL });
    for (let k = 0; k < 5; k++) P.push({ g: new THREE.ConeGeometry(0.13, 0.5, 3), m: scDeep_mat(0, hipY + 0.25 + k * 0.2, -0.32 + k * 0.1 * tor, -0.6, 0, 0, 0.35, 1, 1), c: FN }); // dorsal spines
    const hy = hipY + 1.0 - (kneel ? 0.12 : 0), hz = 0.45 + tor * 0.25, up = kneel ? -0.35 : 0;
    P.push({ g: scDeep_sphere(1, 10, 7), m: scDeep_mat(0, hy, hz, up, 0, 0, 0.42, 0.36, 0.5), c: SK });
    P.push({ g: BOX, m: scDeep_mat(0, hy - 0.14, hz + 0.42, up, 0, 0, 0.55, 0.06, 0.12), c: 0x080c0a }); // wide lipless mouth
    for (const sx of [-1, 1]) {
      P.push({ g: scDeep_sphere(0.2, 7, 5), m: scDeep_mat(sx * 0.26, hy + 0.1, hz + 0.27), c: DK }); // eye sockets (the glow sits in front)
      E.push({ g: scDeep_sphere(0.14, 7, 5), m: scDeep_mat(sx * 0.27, hy + 0.11, hz + 0.36), c: 0xffffff });
      for (let k = 0; k < 3; k++) P.push({ g: BOX, m: scDeep_mat(sx * 0.4, hy - 0.22 - k * 0.07, hz - 0.1, 0, sx * 0.3, 0, 0.04, 0.03, 0.22), c: 0x0a1410 }); // gill slits
      P.push({ g: new THREE.ConeGeometry(0.16, 0.5, 3), m: scDeep_mat(sx * 0.44, hy - 0.05, hz - 0.15, 0, 0, -sx * 1.2, 0.3, 1, 1), c: FN }); // cheek fins
      // arms + webbed claws
      const sh = [sx * 0.5, hipY + 0.72, 0.25];
      const el = kneel ? [sx * 0.62, hipY + 1.15, 0.7] : swim ? [sx * 0.55, hipY + 1.25, 0.35] : [sx * 0.72, hipY + 0.28, 0.45];
      const wr = kneel ? [sx * 0.45, hipY + 1.65, 1.05] : swim ? [sx * 0.42, hipY + 1.95, 0.55] : [sx * 0.55, hipY - 0.05, 0.8];
      L5([sh, el], 0.13, 0.11, SK); L5([el, wr], 0.11, 0.08, SK);
      const hd = new THREE.CircleGeometry(0.32, 6, 0, Math.PI); hd.rotateX(kneel ? -0.3 : Math.PI / 2);
      P.push({ g: hd, m: scDeep_mat(wr[0], wr[1], wr[2] + 0.05, 0, 0, 0), c: FN }); // webbing
      for (let f = -1; f <= 1; f++) P.push({ g: new THREE.ConeGeometry(0.035, 0.42, 3), m: scDeep_mat(wr[0] + f * 0.13, wr[1] + (kneel ? 0.25 : -0.2), wr[2] + 0.2, kneel ? 0.4 : Math.PI - 0.6, 0, f * 0.3), c: 0xd8d0b0 });
    }
    let body = scDeep_merge(P), eyes = scDeep_merge(E);
    if (swim) for (const g of [body, eyes]) { g.translate(0, -hipY, 0); g.rotateX(Math.PI / 2 * 0.85); }
    return { body, eyes };
  };
  const doCol = (key, body) => scDeep_hook(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x081410 }), key, body, 0, false);
  const doEye = (key, body, col) => scDeep_hook(new THREE.MeshBasicMaterial({ color: col }), key, body, 2.4, false);
  const IPH = 'vec4 ip4 = vec4(0.0);\n#ifdef USE_INSTANCING\n ip4 = instanceMatrix[3];\n#endif\n float iph = ip4.x * 0.37 + ip4.z * 0.23;\n';
  const BOW = IPH + 'float bw = max(0.0, position.y - 0.8); float sb = 0.5 + 0.5 * sin(uT * 1.15 + iph); transformed.z += sb * bw * 0.28; transformed.y -= sb * bw * 0.12;\n';
  const SWAY = IPH + 'float hb = max(0.0, position.y - 1.0); transformed.x += sin(uT * 0.8 + iph) * hb * 0.07; transformed.z += sin(uT * 0.6 + iph * 1.7) * hb * 0.05;\n';
  const KICK = IPH + 'float bk = max(0.0, -position.z - 0.2); transformed.y += sin(uT * 5.0 + iph + position.z * 2.5) * bk * 0.22;\n';
  const mkDO = (pose, n, body, key) => {
    const gg = deepOneGeo(pose);
    const b = new THREE.InstancedMesh(gg.body, doCol('do' + key, body), Math.max(1, n)), e = new THREE.InstancedMesh(gg.eyes, doEye('doE' + key, body, 0xd8ff60), Math.max(1, n));
    b.count = e.count = n; b.frustumCulled = e.frustumCulled = false; root.add(b, e);
    return { b, e, set(i, m) { b.setMatrixAt(i, m); e.setMatrixAt(i, m); }, done() { b.instanceMatrix.needsUpdate = true; e.instanceMatrix.needsUpdate = true; } };
  };
  const DGy = gh(DG.x, DG.z);
  const CTHP = { x: scDeep_CTH.x, z: scDeep_CTH.z };
  const lurkers = []; let lurkIM = null, lurkDirty = false; // r4: squashable records of the roadside lurkers
  {
    const kneelM = [], lurkM = [];
    const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
    const addK = (cx, cz, r0, r1, n, from, to) => { // a crescent of worshippers facing (cx, cz)
      for (let i = 0; i < n; i++) {
        const a = from + (to - from) * (i + Math.random() * 0.6) / n, rr = r0 + Math.random() * (r1 - r0);
        const x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
        if (tq(x, z).dist < HW + 6 || Math.hypot(x - DG.x, z - DG.z) < 20) continue;
        const s = 1.4 + Math.random() * 0.5;
        kneelM.push(scDeep_mat(x, gh(x, z) - 0.05, z, 0, face(x, z, cx, cz) + (Math.random() - 0.5) * 0.3, 0, s, s, s));
      }
    };
    const toRoad = Math.atan2(F(0.52, 0).z - DG.z, F(0.52, 0).x - DG.x);
    addK(DG.x, DG.z, 24, 44, 30, toRoad - 1.3, toRoad + 1.3);
    addK(CTHP.x, CTHP.z, 44, 60, 22, 0, 6.283);
    for (let i = 0; i < 70 && lurkM.length < 26; i++) { // lurkers on the ruins beside the road, watching the cars
      const t = Math.random() < 0.7 ? 0.37 + Math.random() * 0.27 : Math.random(), sd = Math.random() < 0.5 ? -1 : 1, p = F(t, sd * (HW + 7 + Math.random() * 22));
      if (!clear(p.x, p.z, 1) || inTunnel(t, 0.01)) continue;
      const s = 1.5 + Math.random() * 0.6, rp = F(t, 0), yw = face(p.x, p.z, rp.x, rp.z) + (Math.random() - 0.5) * 0.6, y = gh(p.x, p.z) - 0.05;
      lurkers.push({ i: lurkM.length, x: p.x, y, z: p.z, yaw: yw, s, splat: 0, respawn: 0 });
      lurkM.push(scDeep_mat(p.x, y, p.z, 0, yw, 0, s, s, s));
    }
    const KN = mkDO('kneel', kneelM.length, BOW, 'K'), LK = mkDO('stand', lurkM.length, SWAY, 'S');
    kneelM.forEach((m, i) => KN.set(i, m)); lurkM.forEach((m, i) => LK.set(i, m)); KN.done(); LK.done(); lurkIM = LK;
    // schools swimming overhead
    const SW = mkDO('swim', 27, KICK, 'W'), sch = [];
    for (let k = 0; k < 3; k++) { const p = F(0.42 + k * 0.09, (k - 1) * 30); sch.push({ x: p.x, y: p.y + 22 + k * 5, z: p.z, r: 26 + k * 6, sp: 0.16 + k * 0.03, off: Array.from({ length: 9 }, () => [Math.random() * 6.28, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 8]) }); }
    upd.push((dt, time) => {
      let i = 0;
      for (const s of sch) for (const o of s.off) {
        const a = o[0] + time * s.sp, rr = s.r + o[2];
        scDeep_P3.set(s.x + Math.cos(a) * rr, s.y + o[1] + Math.sin(time * 0.7 + o[0]) * 1.5, s.z + Math.sin(a) * rr);
        scDeep_Q.setFromAxisAngle(scDeep_V.set(0, 1, 0), Math.atan2(-Math.sin(a), Math.cos(a)));
        scDeep_M4.compose(scDeep_P3, scDeep_Q, scDeep_S3.set(1.7, 1.7, 1.7)); SW.set(i++, scDeep_M4);
      }
      SW.done();
    });
  }
  // the lurchers: a few Deep Ones that lunge from the roadside onto part of the road as cars approach
  const LUR = mkDO('stand', 6, SWAY, 'L'), lur = [];
  [[0.11, 1], [0.255, -1], [0.47, 1], [0.585, -1], [0.70, 1], [0.83, -1]].forEach(([t, sd], i) => lur.push({ i, t, sd, lat: sd * (HW + 5), state: 'idle', timer: 0, cd: 4 + i * 2, R: 1.4, x: 0, y: 0, z: 0, fall: 0 }));
  const lurReset = () => { lur.forEach((u) => { u.state = 'idle'; u.lat = u.sd * (HW + 5); u.cd = 4 + u.i * 2; u.fall = 0; u.splat = 0; }); for (const k of lurkers) { k.splat = 0; k.respawn = 0; } lurkDirty = true; };
  const lurDraw = (dt, time) => {
    const ft = tq(focus.x, focus.z).t;
    for (const u of lur) {
      u.cd -= dt;
      const home = u.sd * (HW + 5), reach = u.sd * HW * 0.32;
      if (u.state === 'idle') {
        let ahead = (u.t - ft) * L; if (ahead < -L / 2) ahead += L; if (ahead > L / 2) ahead -= L;
        if (u.cd <= 0 && ahead > 55 && ahead < 120) { if (Math.random() < 0.6) { u.state = 'out'; } u.cd = 16; }
      } else if (u.state === 'out') { u.lat += (reach - home) / 2.0 * dt; if ((u.lat - reach) * u.sd <= 0) { u.lat = reach; u.state = 'hold'; u.timer = 1.4; } }
      else if (u.state === 'hold') { u.timer -= dt; if (u.timer <= 0) u.state = 'back'; }
      else if (u.state === 'back') { u.lat -= (reach - home) / 2.6 * dt; if ((u.lat - home) * u.sd >= 0) { u.lat = home; u.state = 'idle'; } }
      else if (u.state === 'down') { u.fall = Math.min(1, u.fall + dt * 2.5); u.timer -= dt; if (u.timer <= 0) { u.state = 'idle'; u.lat = home; u.fall = 0; } }
      else if (u.state === 'splat') { u.splat -= dt; u.timer -= dt; if (u.timer <= 0) { u.state = 'idle'; u.lat = home; u.splat = 0; } }
      const p = F(u.t, u.lat); u.x = p.x; u.z = p.z; u.y = Math.abs(u.lat) <= HW + 0.5 ? p.y : gh(p.x, p.z);
      const lunge = u.state === 'out' || u.state === 'hold' ? 0.35 : 0;
      scDeep_E.set(lunge + u.fall * 1.45, p.a - u.sd * Math.PI / 2, 0, 'YXZ'); scDeep_Q.setFromEuler(scDeep_E);
      const s = u.state === 'down' && u.timer < 1 ? 1.6 * Math.max(0, u.timer) : 1.6;
      if (u.state === 'splat') { const k = u.splat > 0 ? Math.min(1, u.splat / 0.4) : 0; scDeep_E.set(0, p.a - u.sd * Math.PI / 2, 0, 'YXZ'); scDeep_Q.setFromEuler(scDeep_E); scDeep_S3.set(3.0 * k, 0.2 * k, 3.0 * k); }
      else scDeep_S3.set(s, s, s);
      scDeep_M4.compose(scDeep_P3.set(u.x, u.y - u.fall * 0.6, u.z), scDeep_Q, scDeep_S3); LUR.set(u.i, scDeep_M4);
    }
    LUR.done();
  };
  let grabToast = 0;
  const lurStep = (dt, cars, fx) => {
    grabToast -= dt;
    const Pl = fx.player;
    for (const u of lur) {
      if (u.state === 'down' || u.state === 'splat' || u.state === 'idle' && Math.abs(u.lat) > HW + 2) continue;
      for (const car of cars) {
        if (!car || car.finished || car.ghostT > 0 || car.penaltyT > 0) continue;
        const dx = car.x - u.x, dz = car.z - u.z, R = u.R + 1.5;
        if (dx * dx + dz * dz > R * R || Math.abs(car.y - u.y) > 3) continue;
        if (car.nitroT > 0) { // bowled over
          u.state = 'down'; u.timer = 9; u.fall = 0; crushFx(u);
          if (car.isPlayer || (Pl && Math.hypot(Pl.x - u.x, Pl.z - u.z) < 40)) { fx.cue('crunch'); fx.cue('croak'); }
          if (car.isPlayer) fx.score(car, 75, 'BOWLED OVER A DEEP ONE', '#d8ff60');
          break;
        }
        // grabbed: a brief strong slow-down, then it lets go and retreats (no stun)
        const d = Math.sqrt(dx * dx + dz * dz) || 0.01, nx = dx / d, nz = dz / d;
        car.x = u.x + nx * R; car.z = u.z + nz * R;
        const last = blk.get(car) || -9;
        if (clock - last > 1.2) { blk.set(car, clock); car.vx *= 0.5; car.vz *= 0.5; car.speed = car.vx * Math.sin(car.angle) + car.vz * Math.cos(car.angle); }
        u.state = 'back';
        if (car.isPlayer && grabToast <= 0) { grabToast = 3; fx.toast(car, 'A DEEP ONE GRABS YOU! (nitro bowls them over)', '#d8ff60'); fx.cue('croak'); }
      }
    }
  };
  upd.push((dt, time) => lurDraw(dt, time));
  // r4: the idol squashes every crab, prawn and Deep One inside its impact circle (flattened splat + shell burst, no score)
  const squashZone = (fx, R) => {
    const zx = drop.zx, zz = drop.zz, zy = drop.zy;
    const inZ = (x, z, y, r) => Math.hypot(x - zx, z - zz) < R + r && Math.abs(y - zy) < 6;
    let n = 0;
    for (const c of crit) if (c.active && inZ(c.x, c.z, c.y, c.R * 0.6)) { c.active = false; c.respawn = 8; c.splat = 1.6; crushFx(c); n++; }
    for (const u of lur) if (u.state !== 'down' && u.state !== 'splat' && inZ(u.x, u.z, u.y, u.R * 0.6)) { u.state = 'splat'; u.timer = 9; u.splat = 1.6; crushFx(u); n++; }
    for (const k of lurkers) if (!(k.respawn > 0) && inZ(k.x, k.z, k.y, 1)) { k.splat = 1.6; k.respawn = 10; crushFx(k); lurkDirty = true; n++; }
    if (n && fx && fx.player && Math.hypot(fx.player.x - zx, fx.player.z - zz) < 60) fx.cue('crunch');
    return n;
  };
  upd.push((dt) => {
    if (!lurkDirty || !lurkIM) return;
    let any = false;
    for (const k of lurkers) {
      if (!(k.respawn > 0) && !(k.splat > 0)) continue;
      k.splat -= dt; k.respawn -= dt; any = true;
      scDeep_Q.setFromAxisAngle(scDeep_V.set(0, 1, 0), k.yaw);
      if (k.respawn <= 0) { k.respawn = 0; k.splat = 0; scDeep_S3.set(k.s, k.s, k.s); }
      else { const f = k.splat > 0 ? Math.min(1, k.splat / 0.4) : 0; scDeep_S3.set(k.s * 1.9 * f, k.s * 0.12 * f, k.s * 1.9 * f); }
      scDeep_M4.compose(scDeep_P3.set(k.x, k.y, k.z), scDeep_Q, scDeep_S3); lurkIM.set(k.i, scDeep_M4);
    }
    lurkIM.done(); lurkDirty = any;
  });

  // ===== r3: DAGON: a colossal scaled fish-god in the dark beyond the city; rears up as the player passes =====
  const dagon = { state: 'idle', timer: 0, rise: 0.45, cd: 0, mouth: 0, lastT: -1 };
  {
    const grp = new THREE.Group(); grp.position.set(DG.x, DGy, DG.z); root.add(grp);
    const yaw0 = Math.atan2(F(0.48, 0).x - DG.x, F(0.48, 0).z - DG.z); grp.rotation.y = yaw0;
    const body = new THREE.Group(); grp.add(body);
    const SC = 0x1e3a36, SC2 = 0x2c5048, BE = 0x7e8c70, FIN = 0x4a2a3c, BN = 0xc8c0a0;
    const dm = scDeep_hook(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x06120e }), 'dagon', '', 1.6);
    const parts = [];
    parts.push({ g: scDeep_limb([[0, -34, -4], [0, -10, -2], [0, 12, 0], [0, 26, 1]], (u) => 11 - u * 2, { c: SC, c2: BE, n: 12, rad: 14, ref: [0, 0, -1] }) }); // trunk rising from the pit
    parts.push({ g: scDeep_sphere(1, 18, 12), m: scDeep_mat(0, 32, 1, 0.15, 0, 0, 14, 15, 10), c: SC2 });
    for (let k = 0; k < 6; k++) parts.push({ g: scDeep_sphere(1, 10, 6), m: scDeep_mat(0, 20 + k * 3.4, 8.5 - k * 0.3, 0.2, 0, 0, 9 - k * 0.6, 1.6, 2.4), c: BE }); // belly plates
    for (const sx of [-1, 1]) parts.push({ g: scDeep_sphere(1, 12, 8), m: scDeep_mat(sx * 13, 41, 0, 0, 0, 0, 6, 5, 5.5), c: SC });
    for (let k = 0; k < 40; k++) { const a = Math.random() * 6.28, y = -4 + Math.random() * 40; parts.push({ g: scDeep_sphere(0.6 + Math.random() * 0.7, 5, 4), m: scDeep_mat(Math.cos(a) * 11.5, y, Math.sin(a) * 9, 0, 0, 0, 1, 0.6, 1), c: BN }); } // barnacles
    body.add(new THREE.Mesh(scDeep_merge(parts), dm));
    // dorsal fin crest down the back (spines + rippling membrane)
    const crest = [], cm = [];
    for (let k = 0; k <= 12; k++) {
      const y = 62 - k * 4.2, z = -6 - k * 0.9 - Math.max(0, 6 - k) * 0.6, h = 9 - Math.abs(k - 3) * 0.55;
      crest.push({ g: scDeep_limb([[0, y, z], [0, y + h * 0.4, z - h * 0.7], [0, y + h * 0.6, z - h]], (u) => 0.7 - u * 0.5, { c: BN, n: 4, rad: 4 }) });
      cm.push([0, y, z], [0, y + h * 0.6, z - h]);
    }
    const mp = []; for (let k = 0; k + 3 < cm.length; k += 2) { const a = cm[k], b = cm[k + 1], c = cm[k + 2], d = cm[k + 3]; mp.push(...a, ...b, ...c, ...b, ...d, ...c); }
    const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mp, 3)); mg.computeVertexNormals();
    crest.push({ g: mg, c: FIN });
    const crestG = scDeep_merge(crest); scDeep_waveAttr(crestG, [1, 0, 0], 0, (x, y) => y, (x, y, z) => Math.max(0, -z - 6) * 0.12);
    body.add(new THREE.Mesh(crestG, scDeep_waveMat('dagonFin', 0.18, 1.4, { side: THREE.DoubleSide, fogMul: 1.6 })));
    // head (turns to watch), jaw, eyes
    const head = new THREE.Group(); head.position.set(0, 48, 3); head.rotation.order = 'YXZ'; body.add(head);
    const hp = [];
    hp.push({ g: scDeep_sphere(1, 18, 12), m: scDeep_mat(0, 6, 3, -0.15, 0, 0, 9.5, 8.5, 13), c: SC2 });
    hp.push({ g: scDeep_sphere(1, 12, 8), m: scDeep_mat(0, 3.5, 13, -0.1, 0, 0, 7, 4, 4), c: SC });
    for (const sx of [-1, 1]) {
      hp.push({ g: scDeep_sphere(1, 12, 8), m: scDeep_mat(sx * 6.6, 8, 9, 0, 0, 0, 3.2, 3.2, 2.6), c: 0x0a0a08 }); // eye bulges
      for (let k = 0; k < 4; k++) hp.push({ g: BOX, m: scDeep_mat(sx * 9.2, 2.5 - k * 1.6, -2 + k * 0.4, 0, sx * 0.25, 0, 0.4, 0.5, 5), c: 0x081210 }); // gills
      hp.push({ g: new THREE.ConeGeometry(3.2, 9, 3), m: scDeep_mat(sx * 10.5, 4, -3, 0.3, 0, -sx * 1.3, 0.35, 1, 1), c: FIN }); // cheek fins
    }
    for (let k = 0; k < 14; k++) { const a = -1.2 + k / 13 * 2.4; hp.push({ g: new THREE.ConeGeometry(0.35, 2.6, 4), m: scDeep_mat(Math.sin(a) * 6.6, 1.2, 13 + Math.cos(a) * 3.2, Math.PI, 0, 0), c: 0xe8e0c8 }); } // needle teeth
    head.add(new THREE.Mesh(scDeep_merge(hp), dm));
    const jaw = new THREE.Group(); jaw.position.set(0, 1.5, 2); head.add(jaw);
    const jp = [{ g: new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), m: scDeep_mat(0, 0, 6, 0, 0, 0, 8, 4, 11), c: SC }];
    for (let k = 0; k < 14; k++) { const a = -1.2 + k / 13 * 2.4; jp.push({ g: new THREE.ConeGeometry(0.35, 2.4, 4), m: scDeep_mat(Math.sin(a) * 6.8, 0.8, 7 + Math.cos(a) * 9.5, 0, 0, 0), c: 0xe8e0c8 }); }
    jaw.add(new THREE.Mesh(scDeep_merge(jp), dm));
    const eyeC = [];
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(scDeep_sphere(2.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0xe8ffb0, fog: false })); e.position.set(sx * 6.9, 8, 10.6); head.add(e); eyeC.push(e); }
    const eyeG = [-1, 1].map((sx) => { const g = addGlow(head, sx * 7.2, 8, 12, 26, 0xc8ff70, 0.9); g.far = true; return g; });
    // webbed arms (pivot at the shoulders, raised when it rears)
    const arms = [];
    for (const sx of [-1, 1]) {
      const ag = new THREE.Group(); ag.position.set(sx * 13, 41, 0); body.add(ag);
      const ap = [];
      ap.push({ g: scDeep_limb([[0, 0, 0], [sx * 9, -9, 7], [sx * 12, -2, 18]], (u) => 3.8 - u * 1.4, { c: SC, n: 10, rad: 9 }) });
      const wr = [sx * 12, -2, 18], tipsA = [];
      for (let f = 0; f < 4; f++) { const a = (f - 1.5) * 0.35, tp = [wr[0] + sx * Math.sin(a) * 9, wr[1] + 4 + Math.cos(a) * 5, wr[2] + 6]; tipsA.push(tp); ap.push({ g: scDeep_limb([wr, tp], (u) => 0.9 - u * 0.5, { c: SC, n: 4, rad: 5 }) }); ap.push({ g: new THREE.ConeGeometry(0.45, 2.4, 4), m: scDeep_mat(tp[0], tp[1] + 1, tp[2] + 0.4, 0.4, 0, 0), c: 0xd8d0b0 }); }
      const wpos = []; for (let f = 0; f < 3; f++) wpos.push(...wr, ...tipsA[f], ...tipsA[f + 1]);
      const wgm = new THREE.BufferGeometry(); wgm.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wgm.computeVertexNormals();
      ap.push({ g: wgm, c: FIN });
      ag.add(new THREE.Mesh(scDeep_merge(ap), dm)); arms.push({ ag, sx });
    }
    // the pit it rises from: a ring of tilted slabs
    for (let k = 0; k < 14; k++) { const a = k / 14 * 6.283, x = DG.x + Math.cos(a) * 20, z = DG.z + Math.sin(a) * 18; stone.push({ g: abox(), m: scDeep_mat(x, gh(x, z) - 2, z, (Math.random() - 0.5) * 0.5, a, 0.4 * Math.sin(a * 3), 7, 5 + Math.random() * 6, 3), c: 0x34443a }); }
    colliders.push({ kind: 'circle', x: DG.x, z: DG.z, r: 16, top: DGy + 90 });
    let hyaw = 0;
    upd.push((dt, time) => {
      // rise: idle 0.45 (head and shoulders out of the pit) .. 1 (reared up, arms spread)
      const want = dagon.state === 'rear' ? 1 : 0.45;
      dagon.rise += (want - dagon.rise) * Math.min(1, dt * (dagon.state === 'rear' ? 1.6 : 0.25));
      const br = Math.sin(time * 0.5);
      body.position.y = -40 * (1 - dagon.rise) + br * 0.8;
      body.rotation.x = -0.12 * (dagon.rise - 0.45) / 0.55;
      const wantYaw = Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(Math.atan2(focus.x - DG.x, focus.z - DG.z) - yaw0), Math.cos(Math.atan2(focus.x - DG.x, focus.z - DG.z) - yaw0))));
      hyaw += (wantYaw - hyaw) * Math.min(1, dt * 0.6); head.rotation.y = hyaw;
      head.rotation.x = 0.15 + Math.sin(time * 0.31) * 0.04;
      dagon.mouth += ((dagon.state === 'rear' ? 0.5 + 0.12 * Math.sin(time * 3) : 0.1 + 0.05 * Math.sin(time * 0.7)) - dagon.mouth) * Math.min(1, dt * 2);
      jaw.rotation.x = dagon.mouth;
      const k = (dagon.rise - 0.45) / 0.55;
      for (const a of arms) { a.ag.rotation.z = a.sx * (0.15 + 0.7 * k); a.ag.rotation.x = -0.5 * k + 0.05 * br; }
      for (const g of eyeG) g.k = 0.6 + 0.4 * k + 0.1 * Math.sin(time * 2.3);
    });
  }
  const dagonStep = (dt, fx) => { // rears up once per lap as the player approaches the city
    dagon.cd -= dt;
    const Pl = fx.player; if (!Pl) return;
    const t = tq(Pl.x, Pl.z).t;
    if (dagon.state === 'idle' && dagon.cd <= 0 && dagon.lastT >= 0 && dagon.lastT < 0.432 && t >= 0.432 && t < 0.5) { // as you leave the tunnel
      dagon.state = 'rear'; dagon.timer = 9; dagon.cd = 25; fx.cue('dagon'); fx.toast(Pl, 'DAGON RISES', '#c8ff70');
    }
    if (dagon.state === 'rear') { dagon.timer -= dt; if (dagon.timer <= 0) dagon.state = 'idle'; }
    dagon.lastT = t;
  };
  const dagonReset = () => { dagon.state = 'idle'; dagon.cd = 0; dagon.lastT = -1; };

  // ===== r3: hazards must cut through the murk: glowing eyes/photophores on crabs & prawns, fog-resistant cues =====
  {
    const cg = scDeep_merge([[-0.45, 2.5, 1.15], [0.45, 2.5, 1.15], [0, 2.0, 0.5], [-0.9, 1.85, 0], [0.9, 1.85, 0]].map((q, k) => ({ g: scDeep_sphere(k < 2 ? 0.3 : 0.2, 6, 4), m: scDeep_mat(q[0], q[1], q[2]), c: 0xffffff })));
    const sg = scDeep_merge([[-0.5, 1.85, 2.65], [0.5, 1.85, 2.65]].concat(Array.from({ length: 8 }, (_, k) => [(k % 2 ? 1 : -1) * 0.75, 1.5 - k * 0.05, 1.6 - Math.floor(k / 2) * 1.2])).map((q, k) => ({ g: scDeep_sphere(k < 2 ? 0.28 : 0.17, 6, 4), m: scDeep_mat(q[0], q[1], q[2]), c: 0xffffff })));
    const cGl = new THREE.InstancedMesh(cg, scDeep_hook(new THREE.MeshBasicMaterial({ color: 0xffa040 }), 'crabGlow', '', 2.4), 12);
    const sGl = new THREE.InstancedMesh(sg, scDeep_hook(new THREE.MeshBasicMaterial({ color: 0x70ffe0 }), 'shrGlow', '', 2.4), 8);
    cGl.frustumCulled = sGl.frustumCulled = false; root.add(cGl, sGl);
    upd.push(() => { // copy the creature matrices (critDraw runs earlier in the same frame)
      for (let i = 0; i < 12; i++) { crabBody.getMatrixAt(i, scDeep_M4); cGl.setMatrixAt(i, scDeep_M4); }
      for (let i = 0; i < 8; i++) { shrBody.getMatrixAt(i, scDeep_M4); sGl.setMatrixAt(i, scDeep_M4); }
      cGl.instanceMatrix.needsUpdate = sGl.instanceMatrix.needsUpdate = true;
    });
    zoneM.material.fog = false; idol.traverse((o) => { if (o.isMesh && o.material.isMeshBasicMaterial) o.material.fog = false; });
    for (const s of sites) for (const te of s.tents) { te.band.material.fog = false; te.circ.material.fog = false; }
    for (const o of api.obstacles || []) o.mesh.traverse((m) => { // obstacle accents glow a little, and the fog bites later
      if (!m.isMesh || !m.material) return;
      const c = m.material.color && m.material.color.getHex();
      if (c === scDeep_THEME.skin.tip || c === scDeep_THEME.skin.band || c === scDeep_THEME.skin.beam) { m.material.emissive = m.material.color.clone(); m.material.emissiveIntensity = 0.9; }
      scDeep_hook(m.material, 'obst', '', 1.8);
    });
  }

  // ======================= r5: TEMPLE / RELIC ESCAPE =======================
  const nearT = (t, list, pad) => { t -= Math.floor(t); for (const w of list) { let d = Math.abs(t - w); d = Math.min(d, 1 - d); if (d < pad) return true; } return false; };
  const PIL_T = scDeep_PILLARS.map((p) => p[0]), PORT_T = [0.03, 0.195, 0.69, 0.845];
  const idolEyeM = [];                                 // world matrices of carved eyes that light up as you pass
  // ---- temple architecture: colossal portals, colonnades, idols, altars, stairs, the relic chamber ----
  {
    const portal = (t) => {
      const p = F(t, 0), y = p.y, M = scDeep_mat(p.x, y, p.z, 0, p.a, 0), X = HW + 8;
      for (const sd of [-1, 1]) {
        const pm = M.clone().multiply(scDeep_mat(sd * X, -1.5, 0, 0, 0, 0, 1, 1, 1, -sd * 0.06, 0));
        stone.push({ g: tower().g, m: pm.clone().multiply(scDeep_mat(0, 0, 0, 0, 0, 0, 7.5, 44, 7.5)), c: 0x3c4c42, uv: 2.5 });
        stone.push({ g: abox(), m: pm.clone().multiply(scDeep_mat(0, 19, -3.5, 0, 0, 0, 5.4, 1.4, 1.2)), c: 0x26302a }); // carved brow
        for (let k = 0; k < 5; k++) stone.push({ g: new THREE.ConeGeometry(0.42, 5.5, 4), m: pm.clone().multiply(scDeep_mat(-2 + k, 13.6, -3.55, Math.PI, 0, 0)), c: 0x26302a }); // tentacle beard
        idolEyeM.push(pm.clone().multiply(scDeep_mat(-1.25, 17.4, -3.5)), pm.clone().multiply(scDeep_mat(1.25, 17.4, -3.5)));
        addGlyphs(pm.clone().multiply(scDeep_mat(0, 0, 0, 0, Math.PI, 0)), 6.5, 12, 6.5, 4);
        colliders.push({ kind: 'circle', x: p.x + p.rx * sd * X, z: p.z + p.rz * sd * X, r: 4.3, top: y + 30 });
      }
      const W = 2 * X + 12;
      for (let k = 0; k < 3; k++) stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(0, 27 + k * 3.1, 0, 0, 0, 0, W - k * 9, 3.2, 8 - k)), c: k % 2 ? 0x34443a : 0x3e4e44, uv: 3 });
      for (const sd of [-1, 1]) stone.push({ g: new THREE.ConeGeometry(1.7, 10, 5), m: M.clone().multiply(scDeep_mat(sd * (W / 2 - 7), 38, 0, 0, 0, -sd * 0.45)), c: 0x26302a });
      glyph.push({ g: new THREE.TorusGeometry(3.2, 0.35, 6, 20), m: M.clone().multiply(scDeep_mat(0, 31, -4.3)), c: 0xffffff });
      idolEyeM.push(M.clone().multiply(scDeep_mat(-1.3, 31.6, -4.5)), M.clone().multiply(scDeep_mat(1.3, 31.6, -4.5)));
    };
    PORT_T.forEach(portal);
    // carved idol (seated, tentacle-bearded, stub wings) on a stepped plinth, with an altar in front; eyes light up
    const idolAt = (t, sd) => {
      const p = F(t, sd * (HW + 10)), y = gh(p.x, p.z) - 0.4, rp = F(t, 0), yaw = Math.atan2(rp.x - p.x, rp.z - p.z);
      if (!clear(p.x, p.z, 0) && tq(p.x, p.z).dist < HW + 6) return;
      const M = scDeep_mat(p.x, y, p.z, 0, yaw, 0);
      for (let k = 0; k < 3; k++) stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(0, k * 1.1, -k * 0.6, 0, 0, 0, 7 - k * 1.5, 1.1, 7 - k * 1.5)), c: 0x3e4e44 });
      stone.push({ g: scDeep_sphere(1, 12, 8), m: M.clone().multiply(scDeep_mat(0, 5.6, -0.8, 0.15, 0, 0, 2.3, 2.6, 1.9)), c: 0x34443a });
      stone.push({ g: scDeep_sphere(1, 12, 8), m: M.clone().multiply(scDeep_mat(0, 8.9, -0.3, -0.25, 0, 0, 1.7, 2.0, 1.9)), c: 0x2e3c34 });
      for (let k = 0; k < 6; k++) stone.push({ g: new THREE.ConeGeometry(0.3, 2.6, 4), m: M.clone().multiply(scDeep_mat(-1 + k * 0.4, 6.9, 1.2, Math.PI - 0.2, 0, 0)), c: 0x26302a });
      for (const s2 of [-1, 1]) stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(s2 * 2.4, 7, -1.6, 0, s2 * 0.4, s2 * 0.6, 3, 2.4, 0.4)), c: 0x2a362e });
      idolEyeM.push(M.clone().multiply(scDeep_mat(-0.65, 9.3, 1.45)), M.clone().multiply(scDeep_mat(0.65, 9.3, 1.45)));
      stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(0, 0, 4.6, 0, 0, 0, 3.2, 1.3, 1.6)), c: 0x4a5a4c }); // altar
      glyph.push({ g: GLY, m: M.clone().multiply(scDeep_mat(0, 1.35, 4.6, 0, 0, 0, 2.2, 0.08, 0.6)), c: 0xffffff });
    };
    [[0.935, 1], [0.955, -1], [0.985, 1], [0.045, -1], [0.71, -1], [0.725, 1], [0.765, -1], [0.79, 1], [0.15, 1], [0.21, -1], [0.55, 1], [0.66, -1]].forEach(([t, sd]) => idolAt(t, sd));
    // colonnades lining the road (the start/relic approach, and the south climb); one per side every ~9 m
    const skipCol = (t) => nearT(t, scDeep_FWALLS, 11 / L) || nearT(t, PIL_T, 5 / L) || nearT(t, PORT_T, 8 / L) || nearT(t, [0.0], 5 / L) ||
      nearT(t, scDeep_SITES.map((s0) => s0 + 30 / L), 7 / L) || nearT(t, [0.11, 0.255, 0.47, 0.585, 0.70, 0.83], 5 / L) || inTunnel(t, 0.004);
    for (const [ta, tb] of [[0.918, 1.062], [0.700, 0.805]]) {
      const n = Math.floor((tb - ta) * L / 9);
      for (let i = 0; i <= n; i++) for (const sd of [-1, 1]) {
        const t = ta + (tb - ta) * i / n; if (skipCol(t)) continue;
        const p = F(t, sd * (HW + 3.5)), y = p.y - 0.4, broken = rnd() < 0.16, h = broken ? 3 + rnd() * 3 : 10 + rnd() * 1.5;
        stone.push({ g: abox(), m: scDeep_mat(p.x, y, p.z, 0, p.a, 0, 3.2, 0.9, 3.2), c: 0x4a5a4c });
        stone.push({ g: vcol(), m: scDeep_mat(p.x, y + 0.8, p.z, broken ? (rnd() - 0.5) * 0.3 : 0, p.a, broken ? (rnd() - 0.5) * 0.3 : 0, 1.3, h, 1.3), c: sc(), uv: 1.2 });
        if (!broken) { stone.push({ g: abox(), m: scDeep_mat(p.x, y + 0.8 + h, p.z, 0, p.a, 0, 3.4, 1.1, 3.4), c: 0x3e4e44 }); if (i % 3 === 0) glyph.push({ g: GLY, m: scDeep_mat(p.x - p.rx * sd * 1.32, y + 4, p.z - p.rz * sd * 1.32, 0, p.a + Math.PI / 2, 0, 0.1, 1.6, 0.4), c: 0xffffff }); }
        colliders.push({ kind: 'circle', x: p.x, z: p.z, r: 1.5, top: y + h + 1 });
      }
    }
    // temple stairs climbing away from the road to the idol terraces
    for (const [t, sd] of [[0.94, -1], [0.72, 1], [0.03, 1]]) {
      const p = F(t, sd * (HW + 16)), y = gh(p.x, p.z) - 0.5, rp = F(t, 0), yaw = Math.atan2(p.x - rp.x, p.z - rp.z);
      if (tq(p.x, p.z).dist < HW + 10) continue;
      for (let k = 0; k < 12; k++) stone.push({ g: abox(), m: scDeep_mat(p.x + Math.sin(yaw) * k * 1.3, y + k * 0.75, p.z + Math.cos(yaw) * k * 1.3, 0, yaw, 0, 9, 0.75 + k * 0.75, 1.4), c: k % 2 ? 0x4a5a4c : 0x44544a });
    }
    // the relic chamber near the start: a shrine with an empty, still-glowing cradle
    {
      const p = F(0.972, -(HW + 18)), y = gh(p.x, p.z) - 0.4, rp = F(0.972, 0), yaw = Math.atan2(rp.x - p.x, rp.z - p.z), M = scDeep_mat(p.x, y, p.z, 0, yaw, 0);
      for (let k = 0; k < 4; k++) stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(0, k * 0.9, 0, 0, 0, 0, 16 - k * 2.4, 0.9, 16 - k * 2.4)), c: 0x4a5a4c });
      for (const [sx, sz] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) stone.push({ g: vcol(), m: M.clone().multiply(scDeep_mat(sx, 3.6, sz, 0, 0, 0, 0.9, 9, 0.9)), c: 0x3e4e44 });
      stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(0, 12.6, 0, 0.05, 0, -0.06, 13, 1.4, 13)), c: 0x34443a });
      stone.push({ g: abox(), m: M.clone().multiply(scDeep_mat(0, 3.6, 0, 0, 0, 0, 2.6, 1.6, 2.6)), c: 0x56665a }); // altar
      glyph.push({ g: new THREE.TorusGeometry(0.9, 0.12, 6, 18), m: M.clone().multiply(scDeep_mat(0, 5.4, 0, Math.PI / 2, 0, 0)), c: 0xffffff });
      for (let k = 0; k < 6; k++) glyph.push({ g: GLY, m: M.clone().multiply(scDeep_mat(Math.cos(k) * 7, 3.65, Math.sin(k) * 7, 0, k, 0, 1.2, 0.06, 0.25)), c: 0xffffff });
      addGlow(root, p.x, y + 6, p.z, 10, 0xc8ff50, 0.45);
    }
  }
  // carved eyes: dim until you come near, then they burn
  const eyeIM = new THREE.InstancedMesh(scDeep_sphere(0.5, 8, 6), scDeep_hook(new THREE.MeshBasicMaterial({ color: 0xffffff }), 'idolEye', '', 2.2), Math.max(1, idolEyeM.length));
  const eyePos = idolEyeM.map((m) => new THREE.Vector3().setFromMatrixPosition(m));
  idolEyeM.forEach((m, i) => { eyeIM.setMatrixAt(i, scDeep_mat(eyePos[i].x, eyePos[i].y, eyePos[i].z)); eyeIM.setColorAt(i, new THREE.Color(0x200404)); });
  eyeIM.count = idolEyeM.length; eyeIM.frustumCulled = false; root.add(eyeIM);
  {
    const ec = new THREE.Color();
    upd.push((dt, time) => {
      for (let i = 0; i < eyePos.length; i++) {
        const d = Math.hypot(eyePos[i].x - focus.x, eyePos[i].z - focus.z), k = scDeep_ss(70, 30, d);
        ec.setRGB(0.12 + 0.88 * k * (0.85 + 0.15 * Math.sin(time * 9 + i)), 0.02 + 0.22 * k, 0.01 + 0.06 * k); eyeIM.setColorAt(i, ec);
      }
      if (eyeIM.instanceColor) eyeIM.instanceColor.needsUpdate = true;
    });
  }
  // ---- the relic: a pulsing idol-gem riding on the player's car ----
  const relic = new THREE.Group(); root.add(relic);
  {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0).scale(1, 1.55, 1), new THREE.MeshBasicMaterial({ color: 0xd8ff60, fog: false }));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffb040, fog: false }));
    relic.add(gem, ring);
    const rg = addGlow(relic, 0, 0, 0, 5, 0xc8ff50, 0.9);
    upd.push((dt, time) => {
      relic.position.set(focus.x, focus.y + 2.35 + Math.sin(time * 3) * 0.12, focus.z);
      gem.rotation.y += dt * 2.2; ring.rotation.x = 1.2 + Math.sin(time * 1.3) * 0.3; ring.rotation.y += dt * 1.1;
      rg.k = 0.6 + 0.4 * Math.abs(Math.sin(time * 2.6));
      gem.material.color.setHSL(0.2 + 0.03 * Math.sin(time * 2.6), 1, 0.55 + 0.12 * Math.sin(time * 2.6));
    });
  }

  // ---- shared debris systems: meat/stone chunks that tumble, bounce and slide; ichor splats; falling rubble ----
  const chunkG = (() => { const g = new THREE.IcosahedronGeometry(1, 1), pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const k = 0.75 + 0.35 * Math.abs(Math.sin(pa.getX(i) * 5.1 + pa.getY(i) * 3.7) * Math.cos(pa.getZ(i) * 4.3)); pa.setXYZ(i, pa.getX(i) * k, pa.getY(i) * k * 0.8, pa.getZ(i) * k); } g.computeVertexNormals(); return g; })();
  const CH_N = 120, chIM = mkIM(chunkG, new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x1c1612 }), CH_N); // glistening: green hide outside, meat inside
  const chk = []; for (let i = 0; i < CH_N; i++) { chk.push({ life: 0, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, w: 0, s: 1, home: null, gather: 0, hx: 0, hy: 0, hz: 0, gy: 0 }); chIM.setColorAt(i, new THREE.Color(0xc86a6a)); }
  let chNext = 0;
  const spawnChunk = (x, y, z, vx, vy, vz, s, col, life, home) => {
    const c = chk[chNext]; const i = chNext; chNext = (chNext + 1) % CH_N;
    Object.assign(c, { life, x, y, z, vx, vy, vz, rx: Math.random() * 6, ry: Math.random() * 6, rz: 0, w: 4 + Math.random() * 8, s, home, gather: 0, hx: x, hy: y, hz: z, gy: gh(x, z) });
    chIM.setColorAt(i, new THREE.Color(col)); if (chIM.instanceColor) chIM.instanceColor.needsUpdate = true;
    return c;
  };
  const SPL_N = 24, splG = (() => { const g = new THREE.CircleGeometry(1, 11); const pa = g.attributes.position; for (let i = 1; i < pa.count; i++) { const k = 0.6 + 0.5 * Math.abs(Math.sin(i * 2.3)); pa.setXY(i, pa.getX(i) * k, pa.getY(i) * k); } g.rotateX(-Math.PI / 2); return g; })();
  const splIM = mkIM(splG, api.polyOff(new THREE.MeshBasicMaterial({ color: 0x1e3a10, transparent: true, opacity: 0.9, depthWrite: false }), 4), SPL_N); // black-green ichor
  const spl = []; for (let i = 0; i < SPL_N; i++) spl.push({ life: 0, x: 0, y: 0, z: 0, s: 1, a: 0 });
  let splNext = 0;
  const splat = (x, z, s) => { const q = spl[splNext]; splNext = (splNext + 1) % SPL_N; const y = gh(x, z); Object.assign(q, { life: 7, x, y: y + 0.07, z, s, a: Math.random() * 6 }); };
  const RB_N = 30, rbIM = mkIM(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0x5a6a5c }), RB_N);
  const rb = []; for (let i = 0; i < RB_N; i++) rb.push({ life: 0, x: 0, y: -999, z: 0, vy: 0, s: 1, r: 0 });
  let rbNext = 0;
  const rubble = (x, z, yTop) => { const q = rb[rbNext]; rbNext = (rbNext + 1) % RB_N; Object.assign(q, { life: 4, x, y: yTop, z, vy: -2 - Math.random() * 4, s: 0.4 + Math.random() * 0.9, r: Math.random() * 6, gy: gh(x, z) }); };
  upd.push((dt, time) => {
    const m4 = scDeep_M4;
    for (let i = 0; i < CH_N; i++) {
      const c = chk[i];
      if (c.life <= 0) { m4.makeScale(0, 0, 0); chIM.setMatrixAt(i, m4); continue; }
      c.life -= dt;
      let k = 1;
      if (c.home && c.gather > 0) { // slither back together into the wall
        c.gather = Math.min(1, c.gather + dt / 1.4); const e = c.gather * c.gather * (3 - 2 * c.gather);
        c.x = c.hx + (c.home.x - c.hx) * e; c.y = c.hy + (c.home.y - c.hy) * e + Math.sin(e * 3.14) * 1.5; c.z = c.hz + (c.home.z - c.hz) * e; k = 1 - e * 0.85;
        if (c.gather >= 1) c.life = 0;
      } else {
        c.vy -= 9 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.rx += c.w * dt; c.ry += c.w * 0.7 * dt;
        if (c.gy < c.y - 30 || (i + Math.floor(time * 20)) % 6 === 0) c.gy = gh(c.x, c.z);
        if (c.y < c.gy + c.s * 0.5) { // bounce, then slide
          c.y = c.gy + c.s * 0.5;
          if (c.vy < -2.5) { c.vy = -c.vy * 0.32; if (c.home && Math.random() < 0.25) splat(c.x, c.z, 0.8 + c.s); } else c.vy = 0;
          c.vx *= Math.pow(0.25, dt); c.vz *= Math.pow(0.25, dt); c.w *= Math.pow(0.2, dt);
        }
        c.hx = c.x; c.hy = c.y; c.hz = c.z;
        if (!c.home) k = Math.min(1, c.life * 1.5);
      }
      scDeep_E.set(c.rx, c.ry, c.rz); scDeep_Q.setFromEuler(scDeep_E);
      m4.compose(scDeep_P3.set(c.x, c.y, c.z), scDeep_Q, scDeep_S3.set(c.s * k, c.s * k, c.s * k)); chIM.setMatrixAt(i, m4);
    }
    chIM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < SPL_N; i++) {
      const q = spl[i];
      if (q.life <= 0) { m4.makeScale(0, 0, 0); splIM.setMatrixAt(i, m4); continue; }
      q.life -= dt; const k = Math.min(1, q.life / 1.5);
      scDeep_Q.setFromAxisAngle(scDeep_V.set(0, 1, 0), q.a); m4.compose(scDeep_P3.set(q.x, q.y, q.z), scDeep_Q, scDeep_S3.set(q.s * k, 1, q.s * k)); splIM.setMatrixAt(i, m4);
    }
    splIM.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < RB_N; i++) {
      const q = rb[i];
      if (q.life <= 0) { m4.makeScale(0, 0, 0); rbIM.setMatrixAt(i, m4); continue; }
      q.life -= dt; q.vy -= 9 * dt; q.y += q.vy * dt; q.r += dt * 3;
      if (q.y < q.gy) { puff(q.x, q.gy + 0.8, q.z); q.life = 0; m4.makeScale(0, 0, 0); rbIM.setMatrixAt(i, m4); continue; }
      scDeep_E.set(q.r, q.r * 0.7, 0); scDeep_Q.setFromEuler(scDeep_E); m4.compose(scDeep_P3.set(q.x, q.y, q.z), scDeep_Q, scDeep_S3.set(q.s, q.s, q.s)); rbIM.setMatrixAt(i, m4);
    }
    rbIM.instanceMatrix.needsUpdate = true;
  });

  // ---- the temple collapses: pillars crack (dust, red cracks, a marked shadow), topple across one half of the road ----
  const pilTex = (() => { const [c, g2] = scDeep_cv(api, 64, 64); g2.fillStyle = '#000'; g2.fillRect(0, 0, 64, 64); g2.strokeStyle = '#ff5a30'; g2.lineWidth = 5; g2.strokeRect(3, 3, 58, 58); g2.lineWidth = 3; for (let k = -64; k < 64; k += 14) { g2.beginPath(); g2.moveTo(k, 64); g2.lineTo(k + 64, 0); g2.stroke(); } return new THREE.CanvasTexture(c); })();
  const pillars = scDeep_PILLARS.map(([t, sd]) => {
    const base = F(t, sd * (HW + 3.5)), Hh = HW + 3.5;
    const grp = new THREE.Group(); grp.position.set(base.x, base.y - 0.3, base.z); grp.rotation.y = base.a; root.add(grp);
    const pg = scDeep_merge([{ g: vcol(), m: scDeep_mat(0, 0, 0, 0, 0, 0, 1.55, Hh, 1.55), c: 0x56665a, uv: 1.5 }, { g: abox(), m: scDeep_mat(0, Hh, 0, 0, 0, 0, 3.6, 1.2, 3.6), c: 0x48584c }, { g: abox(), m: scDeep_mat(0, -0.2, 0, 0, 0, 0, 3.6, 1.0, 3.6), c: 0x48584c }]);
    const pm = new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ map: scDeep_stoneTex(api), vertexColors: true })); grp.add(pm);
    const cracks = new THREE.Mesh(scDeep_merge(Array.from({ length: 9 }, (_, k) => ({ g: GLY, m: scDeep_mat(Math.cos(k * 2.1) * 1.56, 1 + k * Hh / 10, Math.sin(k * 2.1) * 1.56, 0, -k * 2.1, (k % 2 ? 0.7 : -0.6), 0.08, 2.2, 0.08), c: 0xffffff }))), new THREE.MeshBasicMaterial({ color: 0xff4a20, fog: false }));
    cracks.visible = false; grp.add(cracks);
    const l0 = sd > 0 ? 0.3 : -(HW - 0.3), l1 = sd > 0 ? HW - 0.3 : -0.3;
    const dec = new THREE.Mesh(api.strip(t - 2.6 / L, t + 2.6 / L, l0, l1, 0.17, 6, 5.2), api.polyOff(new THREE.MeshBasicMaterial({ map: pilTex, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), 6));
    dec.visible = false; root.add(dec);
    const col = { kind: 'seg', ax: 99999, az: 99999, bx: 99999, bz: 99999, r: 1.6, top: -999, moving: true }; colliders.push(col);
    return { t, sd, base, Hh, grp, pm, cracks, dec, col, state: 'stand', timer: 0, cd: 0, k: 0 };
  });
  const pilReset = () => pillars.forEach((p) => { p.state = 'stand'; p.timer = 0; p.cd = 0; p.k = 0; p.broken = false; p.grp.visible = true; p.grp.rotation.z = 0; p.cracks.visible = false; p.dec.visible = false; p.col.ax = p.col.bx = 99999; p.col.top = -999; if (p.stand) p.stand.top = p.base.y + p.Hh; });
  const etaD = (t, P) => { let d = (t - tq(P.x, P.z).t) * L; if (d < -L / 2) d += L; if (d > L / 2) d -= L; return d; };
  const pilStep = (dt, cars, fx) => {
    const P = fx.player; if (!P) return;
    for (const p of pillars) {
      p.cd -= dt; p.timer -= dt;
      if (p.state === 'stand') {
        const d = etaD(p.t, P), v = Math.max(15, Math.hypot(P.vx || 0, P.vz || 0));
        if (p.cd <= 0 && d > 18 && d < Math.max(45, v * 2.5)) { p.state = 'crack'; p.timer = 1.7; fx.cue('collapse'); }
      } else if (p.state === 'crack' && p.timer <= 0) { p.state = 'fall'; p.timer = 0.65; p.stand.top = -999; }
      else if (p.state === 'fall' && p.timer > 0 && p.timer < 0.2) { const a = p.base, b = F(p.t, 0); Object.assign(p.col, { ax: a.x, az: a.z, bx: b.x, bz: b.z, top: b.y + 5 }); } // low enough to touch: breakable
      else if (p.state === 'fall' && p.timer <= 0) { // it lands across the half: crush whoever is under it, then it lies there briefly
        p.state = 'lie'; p.timer = 3.0;
        const a = p.base, b = F(p.t, 0);
        Object.assign(p.col, { ax: a.x, az: a.z, bx: b.x, bz: b.z, top: b.y + 3.2 });
        for (const car of cars) {
          if (!car || car.finished) continue;
          const dx = car.x - b.x, dz = car.z - b.z, fd = dx * b.dx + dz * b.dz, lat = dx * b.rx + dz * b.rz;
          if (Math.abs(fd) > 2.6 || lat * p.sd < -0.6 || lat * p.sd > HW + 1 || Math.abs(car.y - b.y) > 5) continue;
          fx.hit(car, { stun: 0.9, push: 6, nx: -p.sd * b.rx, nz: -p.sd * b.rz, label: 'CRUSHED BY A FALLING PILLAR', color: '#e0c890' });
        }
        for (let k = 0; k < 4; k++) { const q = F(p.t, p.sd * (HW + 3.5) * (1 - k / 3.5)); puff(q.x, q.y + 1, q.z); }
        if (Math.hypot(P.x - b.x, P.z - b.z) < 120) fx.cue('impact');
      } else if (p.state === 'lie' && p.timer <= 0) { // crumbles away into rubble
        p.state = 'gone'; p.cd = 14; p.col.ax = p.col.bx = 99999; p.col.top = -999; p.grp.visible = false;
        for (let k = 0; k < 14; k++) { const q = F(p.t + (Math.random() - 0.5) * 2 / L, p.sd * (HW + 3.5) * Math.random()); spawnChunk(q.x, q.y + 1.2, q.z, (Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5, 0.5 + Math.random() * 0.8, 0x56665a, 2.2, null); }
      } else if (p.state === 'gone' && p.cd <= 0 && Math.abs(etaD(p.t, P)) > 140) { p.state = 'stand'; p.grp.visible = true; p.grp.rotation.z = 0; p.stand.top = p.base.y + p.Hh; }
    }
  };
  upd.push((dt, time) => {
    for (const p of pillars) {
      const crack = p.state === 'crack', fall = p.state === 'fall';
      p.cracks.visible = crack || fall; p.dec.visible = crack || fall;
      if (crack) { p.grp.rotation.z = Math.sin(time * 40) * 0.012 * (1.7 - p.timer); p.dec.material.opacity = 0.5 + 0.5 * Math.abs(Math.sin(time * 9)); if (Math.random() < dt * 6) { puff(p.base.x, p.base.y + 1, p.base.z); } if (Math.random() < dt * 5) { const q = F(p.t + (Math.random() - 0.5) * 8 / L, p.sd * Math.random() * HW); rubble(q.x, q.z, q.y + 22); } }
      else if (fall) { const k = 1 - Math.max(0, p.timer) / 0.65; p.grp.rotation.z = -p.sd * (Math.PI / 2) * k * k; p.dec.material.opacity = 1; }
      else if (p.state === 'lie') p.grp.rotation.z = -p.sd * Math.PI / 2;
    }
  });

  // ======================= r7: EVERYTHING ON THE ROAD BREAKS (v6.7 smash hooks) =======================
  // The physics calls o.smash / collider.smash on contact: there we only record the hit and (without nitro) keep ~60% of
  // the speed. step() then pays out: debris, crawling things, score, cue, a short jolt. Pieces re-form >= 12 s later and
  // only when the player is > 120 m away, so every lap has them. Tunnel walls, edge ridges and rails stay solid.
  const smashQ = [];
  const smashHit = (car) => { const nitro = car.nitroT > 0; if (!nitro) { car.vx *= 0.6; car.vz *= 0.6; car.speed *= 0.6; } return nitro; };
  // crawling, writhing things that flee each burst (pooled, instanced, slithering in the shader)
  const CR_POOL = 14;
  const crawlG = (() => { const g = scDeep_limb([[0, 0.25, 1.4], [0.2, 0.3, 0.5], [-0.2, 0.25, -0.5], [0, 0.2, -1.5]], (u) => 0.32 * (1 - u * 0.8) + 0.05, { c: 0x2e4a32, c2: 0x9aaa70, n: 14, rad: 6, ref: [0, -1, 0] }); return scDeep_merge([{ g }, { g: scDeep_sphere(0.09, 6, 4), m: scDeep_mat(0.12, 0.42, 1.35), c: 0xd8ff60 }, { g: scDeep_sphere(0.09, 6, 4), m: scDeep_mat(-0.12, 0.42, 1.35), c: 0xd8ff60 }]); })();
  const crawlIM = mkIM(crawlG, scDeep_hook(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x0a1a0e }), 'crawler', instBody + 'transformed.x += sin(position.z * 3.2 - uT * 10.0 + ip4.x + ip4.z) * 0.28 * (abs(position.z) + 0.25);\n', 1.8, false), CR_POOL);
  const crw = []; for (let i = 0; i < CR_POOL; i++) crw.push({ life: 0, x: 0, z: 0, y: 0, a: 0, sp: 0 });
  let crwNext = 0;
  const spawnCrawler = (x, z, a) => { const c = crw[crwNext]; crwNext = (crwNext + 1) % CR_POOL; Object.assign(c, { life: 3.2, x, z, y: gh(x, z), a, sp: 2.5 + Math.random() * 2 }); };
  upd.push((dt, time) => {
    for (let i = 0; i < CR_POOL; i++) {
      const c = crw[i];
      if (c.life <= 0) { scDeep_M4.makeScale(0, 0, 0); crawlIM.setMatrixAt(i, scDeep_M4); continue; }
      c.life -= dt; c.a += Math.sin(time * 3 + i) * dt * 1.5; c.x += Math.sin(c.a) * c.sp * dt; c.z += Math.cos(c.a) * c.sp * dt;
      if ((i + Math.floor(time * 10)) % 4 === 0) c.y = gh(c.x, c.z);
      const sink = scDeep_ss(0.8, 0, c.life) * 0.9;
      scDeep_Q.setFromAxisAngle(scDeep_V.set(0, 1, 0), c.a); scDeep_M4.compose(scDeep_P3.set(c.x, c.y - sink, c.z), scDeep_Q, scDeep_S3.set(1.3, 1.3, 1.3)); crawlIM.setMatrixAt(i, scDeep_M4);
    }
    crawlIM.instanceMatrix.needsUpdate = true;
  });
  // the gross burst: stone shards, green ichor blobs and splats, silt, bubbles, and something that crawls away
  const grossBurst = (x, y, z, dx, dz, size, stoneCols) => {
    for (let k = 0; k < 10 + size * 6; k++) spawnChunk(x + (Math.random() - 0.5) * size, y + 0.5 + Math.random() * size, z + (Math.random() - 0.5) * size, dx * (4 + Math.random() * 8) + (Math.random() - 0.5) * 7, 2 + Math.random() * 6, dz * (4 + Math.random() * 8) + (Math.random() - 0.5) * 7, 0.25 + Math.random() * 0.55, stoneCols[k % stoneCols.length], 2.4, null);
    for (let k = 0; k < 7; k++) spawnChunk(x, y + 1, z, (Math.random() - 0.5) * 8 + dx * 3, 3 + Math.random() * 4, (Math.random() - 0.5) * 8 + dz * 3, 0.18 + Math.random() * 0.25, k % 2 ? 0x2a7a1e : 0x1a4a12, 1.8, null);
    for (let k = 0; k < 3; k++) splat(x + (Math.random() - 0.5) * 4 + dx * 2, z + (Math.random() - 0.5) * 4 + dz * 2, 0.8 + Math.random() * 1.2);
    puff(x, y + 1, z); emit(x, y + 0.5, z, 26, 4);
    const n = 1 + Math.floor(Math.random() * 2); for (let k = 0; k < n; k++) spawnCrawler(x + (Math.random() - 0.5) * 1.5, z + (Math.random() - 0.5) * 1.5, Math.atan2(dx, dz) + (Math.random() - 0.5) * 2.6);
  };
  const payOut = (q, fx) => { // score/toast/cue/jolt for a smash (step only)
    const P = fx.player, car = q.car;
    if (car.isPlayer || (P && Math.hypot(P.x - q.x, P.z - q.z) < 50)) fx.cue('smash');
    if (q.nitro) { if (car.isPlayer) fx.score(car, 40, 'SMASHED THROUGH ' + q.what, '#9aff70'); }
    else { fx.hit(car, { stun: 0.25, push: 0, keep: 1, cooldown: 0.4 }); fx.toast(car, 'CRUNCH! (NITRO KEEPS YOUR SPEED)', '#c8e890'); }
  };

  // ---- the road obstacles, re-made in a Cthulhu way: a leaning watcher-obelisk with one eye (pylon), a barnacled
  //      reliquary with a pulsing cyst and blinking eyes (crate), a bone fence strung with sinew and a glyph membrane (barrier) ----
  const OB_STONE = [0x4a5a4e, 0x3a4a40, 0x5a6a5c, 0x2e3a32];
  const obGeo = [
    (() => { const r = scDeep_rng(71), b = [], gl = [];
      b.push({ g: scDeep_aprism({ round: true, n: 6, rj: 0.3, seg: 6, taper: 0.25, twist: 1.1, leanX: 0.5, leanZ: -0.25, leanP: 1.6, noise: 0.08 }, r), m: scDeep_mat(0, -0.2, 0, 0, 0, 0, 1.9, 5.2, 1.9), c: 0x3e4e44 });
      const tp = []; for (let k = 0; k <= 8; k++) { const u = k / 8, a = u * 9; tp.push([Math.cos(a) * (0.95 - u * 0.55) + u * 0.5, 0.2 + u * 4.2, Math.sin(a) * (0.95 - u * 0.55) - u * 0.2]); }
      b.push({ g: scDeep_limb(tp, (u) => 0.32 * (1 - u * 0.7), { c: 0x2c4234, c2: 0x8a9a70, n: 30, rad: 6, ref: [0, -1, 0] }) });
      for (let k = 0; k < 5; k++) b.push({ g: scDeep_sphere(0.4 + r() * 0.3, 7, 5), m: scDeep_mat((r() - 0.5) * 2.4, 0.1, (r() - 0.5) * 2.4), c: 0x34443a });
      gl.push({ g: scDeep_sphere(0.62, 12, 8), m: scDeep_mat(0.25, 3.0, -0.72, 0, 0, 0, 1, 1.25, 0.55), c: 0xe8e060 }, { g: BOX, m: scDeep_mat(0.25, 3.0, -1.05, 0, 0, 0, 0.14, 0.85, 0.08), c: 0x050505 });
      for (let k = 0; k < 4; k++) gl.push({ g: GLY, m: scDeep_mat(0.05 + k * 0.08, 1.0 + k * 0.45, -0.86 + k * 0.05, 0, 0, k % 2 ? 0.5 : -0.4, 0.5, 0.14, 0.08), c: 0x7dffb0 });
      return { body: scDeep_merge(b), glow: scDeep_merge(gl), R: 1.3 }; })(),
    (() => { const r = scDeep_rng(72), b = [], gl = [];
      b.push({ g: scDeep_aprism({ seg: 3, rj: 0.3, taper: 0.7, twist: 0.35, leanX: 0.15, leanZ: 0.1, noise: 0.07 }, r), m: scDeep_mat(0, 0, 0, 0, 0.3, 0, 2.9, 2.3, 2.7), c: 0x44544a });
      for (let k = 0; k < 16; k++) { const a = r() * 6.28, y = 0.2 + r() * 1.9; b.push({ g: new THREE.ConeGeometry(0.16 + r() * 0.12, 0.35, 6), m: scDeep_mat(Math.cos(a) * 1.25, y, Math.sin(a) * 1.15, Math.cos(a) * 1.4, 0, -Math.sin(a) * 1.4), c: 0xb8b098 }); }
      gl.push({ g: scDeep_sphere(0.95, 12, 8), m: scDeep_mat(0.1, 2.55, 0.1, 0, 0, 0, 1, 0.85, 1), c: 0x8aff70 });
      for (let k = 0; k < 3; k++) gl.push({ g: scDeep_sphere(0.24, 8, 6), m: scDeep_mat(-0.7 + k * 0.7, 1.2 + (k % 2) * 0.35, -1.25, 0, 0, 0, 1, 0.7, 0.5), c: 0xff6a30 });
      return { body: scDeep_merge(b), glow: scDeep_merge(gl), R: 2.0 }; })(),
    (() => { const b = [], gl = [];
      for (const sx of [-1, 1]) { b.push({ g: VCOLV[(sx + 1) / 2], m: scDeep_mat(sx * 2.1, -0.1, 0, 0, 0, sx * 0.12, 0.38, 3.4, 0.38), c: 0xc8c0a4 }); b.push({ g: new THREE.ConeGeometry(0.22, 1.2, 5), m: scDeep_mat(sx * 2.25, 3.7, 0, 0, 0, -sx * 0.35), c: 0xd8d0b8 }); }
      for (let k = 0; k < 3; k++) { const y = 0.9 + k * 0.85, pts = []; for (let j = 0; j <= 6; j++) { const u = j / 6; pts.push([-2.1 + 4.2 * u, y - Math.sin(u * Math.PI) * (0.35 + k * 0.1), Math.sin(u * 7 + k) * 0.12]); } b.push({ g: scDeep_limb(pts, () => 0.07 + 0.03 * k, { c: 0x8a4a50, n: 14, rad: 5 }) }); }
      for (const sx of [-1, 1]) { const tp = []; for (let k = 0; k <= 7; k++) { const u = k / 7, a = u * 10 + sx; tp.push([sx * 2.1 + Math.cos(a) * 0.48, 0.1 + u * 3.3, Math.sin(a) * 0.48]); } b.push({ g: scDeep_limb(tp, (u) => 0.16 * (1 - u * 0.6), { c: 0x2c4234, n: 24, rad: 5 }) }); }
      gl.push({ g: scDeep_sphere(0.2, 7, 5), m: scDeep_mat(-2.1, 3.05, -0.38), c: 0xd8ff60 }, { g: scDeep_sphere(0.2, 7, 5), m: scDeep_mat(2.1, 3.05, -0.38), c: 0xd8ff60 });
      const mem = new THREE.PlaneGeometry(3.9, 2.1).translate(0, 1.9, 0);
      return { body: scDeep_merge(b), glow: scDeep_merge(gl), mem, R: 2.4 }; })(),
  ];
  const obBodyMat = scDeep_hook(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x0a140e }), 'obBody', '', 1.8);
  const obGlowMat = scDeep_hook(new THREE.MeshBasicMaterial({ vertexColors: true }), 'obGlow', '', 2.6);
  const obMemMat = new THREE.MeshBasicMaterial({ map: bandTex, color: 0x7dffb0, transparent: true, opacity: 0.6, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  // ---- the RANDOM FIELD. The 14 world obstacles are a pool. Every race (build + reset) rolls how many are in play (9-14),
  //      where, what kind and which lateral; while the race runs one unseen obstacle at a time sinks into the seabed and
  //      heaves up elsewhere (also unseen). Rules: never a wall (>= 7 m clear road everywhere), never on another feature,
  //      never solid within 120 m ahead of any car. ----
  const OB_R = [1.3, 2.0, 2.4];
  const OB_N = Math.max(1, (api.obstacles || []).length);
  const obs = (api.obstacles || []).map((o, i) => ({ o, i, kind: 0, t: 0, lat: 0, yaw: 0, slot: 0, sk: -1, st: 'solid', rt: 0, ph: 0, ns: 0 }));
  const obIM = [0, 1, 2].map((k) => {
    const b = mkIM(obGeo[k].body, obBodyMat, OB_N), g2 = mkIM(obGeo[k].glow, obGlowMat, OB_N), m2 = obGeo[k].mem ? mkIM(obGeo[k].mem, obMemMat, OB_N) : null;
    b.count = g2.count = 0; if (m2) m2.count = 0; // capacity OB_N (14) per kind, so any roll fits; .count follows what is standing
    return { b, g: g2, m: m2 };
  });
  const obOwn = [[], [], []]; // obOwn[kind][slot] = the obstacle drawn there; each kind draws only as many instances as it holds
  const obCount = (k) => { let n = obOwn[k].length; while (n > 0 && !obOwn[k][n - 1]) n--; obOwn[k].length = n; const im = obIM[k]; im.b.count = im.g.count = n; if (im.m) im.m.count = n; };
  const obFree = (q) => {
    if (q.sk < 0) return; const k = q.sk, im = obIM[k]; scDeep_M4.makeScale(0, 0, 0);
    im.b.setMatrixAt(q.slot, scDeep_M4); im.g.setMatrixAt(q.slot, scDeep_M4); if (im.m) im.m.setMatrixAt(q.slot, scDeep_M4);
    im.b.instanceMatrix.needsUpdate = im.g.instanceMatrix.needsUpdate = true; if (im.m) im.m.instanceMatrix.needsUpdate = true;
    obOwn[k][q.slot] = null; q.sk = -1; obCount(k);
  };
  const obDraw = (q, sc, dy) => { // sc 0 hides the obstacle; dy is how far it is sunk into the seabed
    if (sc <= 0) { obFree(q); return; }
    if (q.sk !== q.kind) { obFree(q); const own = obOwn[q.kind]; let j = 0; while (own[j]) j++; own[j] = q; q.slot = j; q.sk = q.kind; obCount(q.kind); }
    const im = obIM[q.kind];
    scDeep_Q.setFromAxisAngle(scDeep_V.set(0, 1, 0), q.yaw); scDeep_M4.compose(scDeep_P3.set(q.o.x, q.o.y + dy, q.o.z), scDeep_Q, scDeep_S3.set(sc, sc, sc));
    im.b.setMatrixAt(q.slot, scDeep_M4); im.g.setMatrixAt(q.slot, scDeep_M4); if (im.m) im.m.setMatrixAt(q.slot, scDeep_M4);
    im.b.instanceMatrix.needsUpdate = im.g.instanceMatrix.needsUpdate = true; if (im.m) im.m.instanceMatrix.needsUpdate = true;
  };
  const OB_NAME = ['THE WATCHER', 'THE RELIQUARY', 'THE BONE FENCE'];
  // where an obstacle may NOT stand (lap metres, 1 m bins): the start grid, nitro pads, flesh wall, pillars, strike sites,
  // portals, tunnels, and the small fixtures listed in skipCol
  const obForb = (() => {
    const n = Math.ceil(L) + 2, f = new Uint8Array(n), ban = (a, b) => { for (let m = Math.floor(a); m <= Math.ceil(b); m++) f[((m % Math.floor(L)) + Math.floor(L)) % Math.floor(L)] = 1; };
    ban(-30, 25);
    for (const z of scDeep_LAYOUT.zones) if (z.type === 'nitro') ban(z.t0 * L - 3, z.t1 * L + 3); // stand clear of the painted pad itself
    for (const w of scDeep_FWALLS) ban(w * L - 13, w * L + 13);
    for (const p of scDeep_PILLARS) ban(p[0] * L - 8, p[0] * L + 8);
    for (const s0 of scDeep_SITES) ban(s0 * L - 8, s0 * L + 40);
    for (const p of PORT_T) ban(p * L - 5, p * L + 5); // the portal towers stand outside the road (collider at HW+8)
    for (const u of scDeep_TUNNELS) { ban(u[0] * L - 6, u[0] * L + 4); ban(u[1] * L - 4, u[1] * L + 6); } // inside the tunnels is open road (roofs are 8 m / 21 m up, the walls are outside the road): only the two mouths stay clear
    for (const t of [0.11, 0.255, 0.47, 0.585, 0.70, 0.83]) ban(t * L - 6, t * L + 6);
    return f;
  })();
  const obMod = (v) => ((v % L) + L) % L;
  const obCarS = []; // each car's lap position in metres
  const obAhead = (s, sc) => obMod(s - sc); // metres from a car up the road to s
  const obSeen = (s, ahead) => { for (const sc of obCarS) { const a = obAhead(s, sc); if (a < ahead || a > L - 60) return true; } return false; } // true = inside some car's view (ahead..., or 60 m behind)
  const obGapOK = (s, lat, r, skip) => { // would >= 7.5 m of road stay clear at every metre this obstacle covers?
    const near = obs.filter((q) => q !== skip && (q.st === 'solid' || q.st === 'rise') && Math.abs(((q.t * L - s + L * 1.5) % L) - L / 2) < 8);
    for (let d = -r; d <= r + 1e-6; d += 0.5) {
      const iv = [[lat - Math.sqrt(Math.max(0, r * r - d * d)), lat + Math.sqrt(Math.max(0, r * r - d * d))]];
      for (const q of near) { const dd = ((q.t * L - s + L * 1.5) % L) - L / 2 + d, rr = OB_R[q.kind]; if (Math.abs(dd) < rr) { const h = Math.sqrt(rr * rr - dd * dd); iv.push([q.lat - h, q.lat + h]); } }
      iv.sort((a, b) => a[0] - b[0]);
      let cur = -HW, best = 0; for (const v of iv) { best = Math.max(best, v[0] - cur); cur = Math.max(cur, v[1]); } best = Math.max(best, HW - cur);
      if (best < 7.5) return false;
    }
    return true;
  };
  let obAvoid = [], obStart = [];
  const obSpot = (q, minAhead) => { // a random legal place for q (null if none found); minAhead = how far ahead of every car it must be (0 = no cars yet)
    for (let tr = 0; tr < 120; tr++) {
      const s = Math.random() * L; if (obForb[Math.floor(s) % Math.floor(L)]) continue;   // [orchestrator] wrap the bin: the lap is 1537.x m, and bin 1537 was in no exclusion zone at all (an obstacle could land on the start line)
      if (minAhead > 0 && obSeen(s, minAhead)) continue;
      if (tr < 90 && obAvoid.length && obAvoid.some((v) => Math.abs(obMod(v - s + L / 2) - L / 2) < 13)) continue; // a new race does not reuse last race's spots (soft: gives up after 90 tries)
      const kind = Math.floor(Math.random() * 3), r = OB_R[kind], lim = HW - r - 1, lat = (Math.random() * 2 - 1) * lim;
      let ok = true; for (const o2 of obs) if (o2 !== q && (o2.st === 'solid' || o2.st === 'rise')) { const d = Math.abs(obMod(o2.t * L - s + L / 2) - L / 2); if (d < 18) { ok = false; break; } }
      // [orchestrator] the same rule the world applies the other way round (nitClean): a canister and an obstacle never share a spot
      if (ok && api.nitros) { const fp = F(s / L, lat); for (const nz of api.nitros) if (nz.active && Math.hypot(nz.x - fp.x, nz.z - fp.z) < r + 5) { ok = false; break; } }
      if (ok && obGapOK(s, lat, r, q)) return { s, kind, lat };
    }
    return null;
  };
  const obPlace = (q, p) => { // put q at spot p (not solid yet)
    q.kind = p.kind; q.lat = p.lat; q.t = p.s / L; const f = F(q.t, p.lat); q.yaw = F(q.t, 0).a;
    q.o.x = f.x; q.o.z = f.z; q.o.y = f.y; q.o.radius = OB_R[p.kind]; q.o.mesh.position.set(f.x, f.y, f.z);
  };
  const obLog = [];                                    // (tests) every time an obstacle turned solid: { i, t, minAhead }
  const obSolid = (q) => { q.st = 'solid'; q.o.off = false; obDraw(q, 1, 0); let m = 1e9; for (const sc of obCarS) m = Math.min(m, obAhead(q.t * L, sc)); obLog.push({ i: q.i, t: q.t, minAhead: m }); if (obLog.length > 400) obLog.shift(); };
  const obHide = (q) => { q.o.off = true; obDraw(q, 0, 0); };
  let obNext = 6, obSwaps = 0, obRolls = 0;
  const obRoll = () => { // a whole new field: how many, where, which kind. Nothing is within 135 m of the start grid.
    obRolls++;
    const order = obs.map((q) => q).sort(() => Math.random() - 0.5), want = Math.min(order.length, 9 + Math.floor(Math.random() * 6)), save = obForb.slice(0);
    const g0 = Math.floor(L) - 30; for (let m = 0; m <= 135; m++) obForb[(g0 + 30 + m) % Math.floor(L)] = 1; for (let m = 0; m < 30; m++) obForb[g0 + m] = 1; // grid cars sit 8-26 m behind the line: 120 m ahead of them is 135 m of road
    for (const q of order) { q.st = 'park'; obHide(q); }
    obAvoid = obStart; const fresh = [];
    let n = 0; for (const q of order) { if (n >= want) break; const p = obSpot(q, 0); if (!p) continue; obPlace(q, p); obSolid(q); fresh.push(p.s); n++; }
    obAvoid = []; obStart = fresh;
    obForb.set(save); obCarS.length = 0;
    obNext = 4 + Math.random() * 5;
  };
  for (const q of obs) {
    q.o.mesh.visible = false;
    q.o.smash = (car) => { if (q.o.off) return true; q.o.off = true; smashQ.push({ kind: 'ob', q, car, nitro: smashHit(car), x: q.o.x, y: q.o.y, z: q.o.z, what: OB_NAME[q.kind] }); return true; };
  }
  const obReset = () => { obRoll(); };
  obRoll();
  upd.push((dt, time) => { obGlowMat.color.setRGB(0.85 + 0.15 * Math.sin(time * 3.1), 0.85 + 0.15 * Math.sin(time * 3.1), 0.85 + 0.15 * Math.sin(time * 3.1)); obMemMat.opacity = 0.45 + 0.2 * Math.sin(time * 2.3); });
  const OB_SINK = 0.7, OB_RISE = 1.0, OB_DEPTH = 6.5, OB_MARGIN = 130;
  const obStep = (dt, cars, fx) => {
    obCarS.length = 0; for (const c of cars) obCarS.push(tq(c.x, c.z).t * L);
    const running = fx.raceTime > 0;
    for (const q of obs) {
      if (q.st === 'sink') {
        q.ph += dt / OB_SINK; const u = Math.min(1, q.ph); obDraw(q, 1, -OB_DEPTH * u * u);
        if (u >= 1) { obDraw(q, 0, 0); q.st = 'wait'; q.rt = 0; }
      } else if (q.st === 'rise') {
        q.ph += dt / OB_RISE; const u = Math.min(1, q.ph); obDraw(q, 0.4 + 0.6 * u, -OB_DEPTH * (1 - u) * (1 - u));
        if (u >= 1) {
          let ok = true; for (const sc of obCarS) if (obAhead(q.t * L, sc) < 120 + 8) { ok = false; break; } // the 120 m rule, with a little margin, at the instant it turns solid
          if (ok) { obSolid(q); obSwaps++; puff(q.o.x, q.o.y + 0.5, q.o.z); emit(q.o.x, q.o.y, q.o.z, 8, 3); } else { obHide(q); q.st = 'wait'; q.rt = 0; }
        }
      } else if (q.st === 'wait') {
        q.rt -= dt;
        if (q.rt <= 0) { q.rt = 0.4; const p = obSpot(q, OB_MARGIN + 110); if (p) { obPlace(q, p); q.st = 'rise'; q.ph = 0; q.o.off = true; obDraw(q, 0.4, -OB_DEPTH); puff(q.o.x, q.o.y + 0.3, q.o.z); emit(q.o.x, q.o.y, q.o.z, 10, 2.5); } }
      }
    }
    if (!running) return;
    obNext -= dt;
    if (obNext <= 0) { // drift: one obstacle nobody can see sinks away
      const pool = obs.filter((q) => q.st === 'solid' && !obSeen(q.t * L, 120)).sort(() => Math.random() - 0.5);
      const moving = obs.filter((q) => q.st === 'sink' || q.st === 'rise' || q.st === 'wait').length;
      if (pool.length && moving < 3) { const q = pool[0]; q.st = 'sink'; q.ph = 0; q.o.off = true; puff(q.o.x, q.o.y + 0.3, q.o.z); emit(q.o.x, q.o.y, q.o.z, 8, 2); obNext = 4 + Math.random() * 5; } else obNext = 0.8;
    }
  };

  // ---- breakable temple pillars (standing, falling or lying): weirder too (vertebral, tentacle-strangled, carved eyes) ----
  for (const p of pillars) {
    const tp = []; for (let k = 0; k <= 12; k++) { const u = k / 12, a = u * 14 + p.t * 20; tp.push([Math.cos(a) * (1.7 - u * 0.4), 0.5 + u * (p.Hh - 1.5), Math.sin(a) * (1.7 - u * 0.4)]); }
    p.grp.add(new THREE.Mesh(scDeep_merge([{ g: scDeep_limb(tp, (u) => 0.42 * (1 - u * 0.6) + 0.08, { c: 0x2c4234, c2: 0x8a9a70, n: 48, rad: 6, ref: [0, -1, 0] }) }]), obBodyMat));
    const eg = []; for (let k = 0; k < 3; k++) { const y = p.Hh * (0.35 + k * 0.2), a = k * 2.1 + 1; eg.push({ g: scDeep_sphere(0.38, 10, 7), m: scDeep_mat(Math.cos(a) * 1.45, y, Math.sin(a) * 1.45, 0, -a + Math.PI / 2, 0, 1, 0.55, 0.5), c: 0xe8e060 }, { g: BOX, m: scDeep_mat(Math.cos(a) * 1.62, y, Math.sin(a) * 1.62, 0, -a + Math.PI / 2, 0, 0.07, 0.36, 0.05), c: 0x050505 }); }
    p.grp.add(new THREE.Mesh(scDeep_merge(eg), obGlowMat));
    const smash = (car) => { if (p.state === 'gone' || p.broken) return true; p.broken = true; smashQ.push({ kind: 'pil', p, car, nitro: smashHit(car), x: car.x, y: car.y, z: car.z, what: 'A PILLAR' }); return true; };
    p.col.smash = smash;
    p.stand = { kind: 'circle', x: p.base.x, z: p.base.z, r: 1.9, top: p.base.y + p.Hh, smash }; colliders.push(p.stand);
  }
  const pilBreak = (p) => { // crumble a pillar right now (from any state)
    p.state = 'gone'; p.cd = 14; p.broken = false; p.col.ax = p.col.bx = 99999; p.col.top = -999; p.stand.top = -999; p.grp.visible = false; p.cracks.visible = false; p.dec.visible = false;
    for (let k = 0; k < 10; k++) { const q = F(p.t + (Math.random() - 0.5) * 2 / L, p.sd * (HW + 3.5) * Math.random()); spawnChunk(q.x, q.y + 1.2, q.z, (Math.random() - 0.5) * 6, 2 + Math.random() * 5, (Math.random() - 0.5) * 6, 0.5 + Math.random() * 0.9, OB_STONE[k % 4], 2.4, null); }
  };
  // process the queued smashes (step only), and bring the pieces back out of sight
  const smashStep = (dt, fx, cars) => {
    const P = fx.player;
    while (smashQ.length) {
      const q = smashQ.shift(), car = q.car, sp = Math.hypot(car.vx || 0, car.vz || 0) || 1, dx = (car.vx || 0) / sp, dz = (car.vz || 0) / sp;
      if (q.kind === 'ob') { obDraw(q.q, 0, 0); q.q.st = 'wait'; q.q.rt = 5 + Math.random() * 6; grossBurst(q.x, q.y, q.z, dx, dz, q.q.kind === 0 ? 1.2 : 1.8, OB_STONE); }
      else { pilBreak(q.p); grossBurst(q.x, q.y, q.z, dx, dz, 2.2, OB_STONE); }
      payOut(q, fx);
    }
    obStep(dt, cars, fx);
  };

  // ---- the Cthulhu FLESH WALL: the body heaves up across the WHOLE road; burst through it with nitro ----
  // r5b: Cthulhu's flank (not a crab): slimy dark-green hide with a wet sheen, wrinkled folds, glistening pustules,
  // writhing suckered face-tentacles, slit-pupil eyes that open, a pulsing toothed gill-mouth, slime strands, a sickly glow
  const FLESH_BREATH = 'transformed += normal * (sin(uT * 2.4 + position.x * 0.35 + position.y * 0.25) * 0.4 + sin(uT * 1.3 + position.y * 0.6 + position.x * 0.2) * 0.25);\n';
  const fleshMat = scDeep_hook(new THREE.MeshPhongMaterial({ vertexColors: true, emissive: 0x0a2412, specular: 0x7aa88a, shininess: 55 }), 'flesh', FLESH_BREATH, 1.7);
  const fleshTent = scDeep_waveMat('fleshTent', 0.2, 2.4, { fogMul: 1.7, emissive: 0x081a0e, extra: 'transformed.z += aS.y * 0.6 * cos(aS.x * 0.23 - uT * 1.8 + aWave.w * 1.4);\n' });
  const slimeMat = scDeep_waveMat('fleshSlime', 0.5, 1.6, { basic: true, transparent: true, opacity: 0.5, fogMul: 1.7 });
  const eyeMat = scDeep_hook(new THREE.MeshBasicMaterial({ vertexColors: true }), 'fleshEye', '', 2.2);
  const mouthMat = scDeep_hook(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x200606 }), 'fleshMouth', '', 1.7);
  const nitroTex = (() => { const [c, g2] = scDeep_cv(api, 128, 256); g2.fillStyle = '#000'; g2.fillRect(0, 0, 128, 256); g2.strokeStyle = '#ff4a30'; g2.lineWidth = 9; for (let y = 40; y < 256; y += 64) { g2.beginPath(); g2.moveTo(14, y + 28); g2.lineTo(64, y - 6); g2.lineTo(114, y + 28); g2.stroke(); } g2.fillStyle = '#ffb060'; g2.font = 'bold 30px sans-serif'; g2.save(); g2.translate(64, 128); g2.rotate(Math.PI); g2.textAlign = 'center'; g2.fillText('NITRO', 0, 10); g2.restore(); g2.fillStyle = '#ff4a30'; g2.fillRect(0, 0, 6, 256); g2.fillRect(122, 0, 6, 256); return new THREE.CanvasTexture(c); })();
  // r7: the wall is now a crouching HUMANOID Cthulhu (~42 m): knees planted beyond both road edges, a vast gut filling the
  // whole road down to the surface (that is what nitro tears through), long arms with clawed hands slammed on the road
  // edges, a real head bent forward with face-tentacles and slit-pupil eyes glaring down, wings folded on its back.
  const lumpy = (rx, ry, rz, seed) => { // a lumpy, wrinkled, slimy ellipsoid (smooth, per-vertex), coloured hide-green
    const g = new THREE.SphereGeometry(1, 40, 22), pa = g.attributes.position, col = new Float32Array(pa.count * 3), r = scDeep_rng(seed);
    const cH = new THREE.Color(0x2e4636), cH2 = new THREE.Color(0x3c5444), cFold = new THREE.Color(0x0e1a12), cSl = new THREE.Color(0x4e7a4a), cP = new THREE.Color(0x6a4a46), tc = new THREE.Color(), ph = r() * 6;
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), fold = Math.sin(y * 22 + Math.sin(x * 5 + ph) * 2.2) * Math.sin(x * 3 + y * 2);
      const k = 1 + 0.05 * Math.sin(x * 9 + y * 4 + ph) * Math.sin(y * 7 - z * 3) + 0.03 * Math.sin(x * 17 - y * 11) + 0.018 * fold;
      pa.setXYZ(i, x * rx * k, y * ry * k, z * rz * k);
      tc.copy(cH).lerp(cH2, 0.5 + 0.5 * Math.sin(x * 6 - y * 4 + ph)).lerp(cFold, scDeep_ss(0.2, 0.9, -fold) * 0.7).lerp(cSl, scDeep_ss(0.6, 0.95, Math.sin(x * 11 + y * 23)) * 0.35).lerp(cP, scDeep_ss(0.7, 1, Math.sin(y * 9 + x * 2 + ph)) * 0.3);
      col[i * 3] = tc.r; col[i * 3 + 1] = tc.g; col[i * 3 + 2] = tc.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
  };
  const HUMB = (() => { // the body: legs, chest, shoulders, arms with clawed hands, neck, back spines, folded wings
    const parts = [], H = 0x2e4636, HD = 0x223428, CL = 0x0c120e;
    parts.push({ g: lumpy(15, 10, 8, 5), m: scDeep_mat(0, 19.5, 3.5, -0.25, 0, 0) });
    for (const sx of [-1, 1]) {
      parts.push({ g: lumpy(6, 5.5, 6, 6 + sx), m: scDeep_mat(sx * 14.5, 25, 3.5) });
      parts.push({ g: scDeep_limb([[sx * 9, 12, 6], [sx * 16, 16, 3], [sx * (HW + 9), 17.5, -1.5]], (u) => 4.6 - u * 0.8, { c: H, c2: HD, n: 12, rad: 12 }) }); // thigh, out to a knee beyond the road edge
      parts.push({ g: lumpy(4.2, 4.2, 4.2, 9 + sx), m: scDeep_mat(sx * (HW + 9), 17.5, -1.5) }); // knee
      parts.push({ g: scDeep_limb([[sx * (HW + 9), 17, -1.5], [sx * (HW + 9.5), 8, 0.5], [sx * (HW + 9), 0.5, 2]], (u) => 3.8 - u * 0.9, { c: H, c2: HD, n: 12, rad: 12 }) }); // shin
      parts.push({ g: lumpy(3.2, 1.6, 5.2, 12 + sx), m: scDeep_mat(sx * (HW + 9), 0.6, -1) }); // foot
      for (let k = 0; k < 3; k++) parts.push({ g: new THREE.ConeGeometry(0.7, 3.4, 5), m: scDeep_mat(sx * (HW + 9) + (k - 1) * 2, 0.6, -6.4, Math.PI / 2 + 0.15, 0, 0), c: CL });
      // the arm: shoulder -> elbow (out and forward) -> a clawed hand slammed down on the road edge in front of it
      parts.push({ g: scDeep_limb([[sx * 15, 25, 3], [sx * 21, 19, -3], [sx * 22, 13, -8]], (u) => 3.6 - u * 0.8, { c: H, c2: HD, n: 12, rad: 11 }) });
      parts.push({ g: scDeep_limb([[sx * 22, 13, -8], [sx * (HW + 7), 6, -11], [sx * (HW + 4.5), 1.6, -13.5]], (u) => 2.8 - u * 0.9, { c: H, c2: HD, n: 12, rad: 10 }) });
      parts.push({ g: lumpy(3, 1.4, 3.4, 15 + sx), m: scDeep_mat(sx * (HW + 4.5), 1.0, -14.5) });
      for (let f = 0; f < 4; f++) { const fx0 = sx * (HW + 4.5) + (f - 1.5) * 1.3 * sx, tip = [fx0 + sx * (f - 1.5) * 0.5, 0.35, -19.5 + Math.abs(f - 1.5) * 0.8];
        parts.push({ g: scDeep_limb([[fx0, 1.2, -15.5], [fx0, 1.6, -17.5], tip], (u) => 0.6 - u * 0.25, { c: H, n: 8, rad: 6 }) });
        parts.push({ g: new THREE.ConeGeometry(0.4, 2.2, 5), m: scDeep_mat(tip[0], 0.45, tip[2] - 0.9, -Math.PI / 2 - 0.25, 0, 0), c: CL }); }
      // folded bat wings on the back: bones + membrane, tucked up and behind
      const root0 = [sx * 7, 27, 9], wrist = [sx * 12, 41, 15], tips = [[sx * 19, 35, 20], [sx * 17, 26, 19], [sx * 12, 18, 15]];
      parts.push({ g: scDeep_limb([root0, [sx * 10, 35, 12], wrist], (u) => 1.6 - u * 0.6, { c: HD, n: 8, rad: 6 }) });
      for (const tp of tips) parts.push({ g: scDeep_limb([wrist, [(wrist[0] + tp[0]) / 2 + sx, (wrist[1] + tp[1]) / 2 + 1.5, (wrist[2] + tp[2]) / 2 + 1], tp], (u) => 0.9 - u * 0.6, { c: HD, n: 8, rad: 5 }) });
      const P = (q) => new THREE.Vector3(q[0], q[1], q[2]), pos = [], w = P(wrist);
      const ring = [P(root0)].concat(tips.map(P)).concat([P([sx * 6, 17, 10])]);
      for (let i = 0; i + 1 < ring.length; i++) { const a2 = ring[i], b2 = ring[i + 1], mid = a2.clone().add(b2).multiplyScalar(0.5).lerp(w, 0.2); pos.push(w.x, w.y, w.z, a2.x, a2.y, a2.z, mid.x, mid.y, mid.z, w.x, w.y, w.z, mid.x, mid.y, mid.z, b2.x, b2.y, b2.z); }
      const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); mg.computeVertexNormals();
      parts.push({ g: mg, c: 0x26302a });
    }
    for (let k = 0; k < 7; k++) parts.push({ g: new THREE.ConeGeometry(1.1, 4, 5), m: scDeep_mat(0, 14 + k * 2.6, 9.5 - k * 0.3, -1.0, 0, 0), c: HD });
    parts.push({ g: scDeep_limb([[0, 25, 2], [0, 28, 0], [0, 30, -2]], () => 5, { c: H, n: 6, rad: 12 }) }); // neck
    const g = scDeep_merge(parts); return g;
  })();
  const HUMGUT = (() => { const g = lumpy(HW + 6.5, 13, 6.5, 21), pa = g.attributes.position; g.translate(0, 5.5, 1.5); return g; })(); // the gut: wide enough to fill the road at the surface
  const HUMHEAD = (() => { // r7b: octopus head (pivot at the neck top): a big domed, lumpy mantle swept up and back, a heavy
    // scowling brow, deep dark eye sockets, a face mass where the tentacle beard grows, gill slits
    const parts = [{ g: lumpy(8.5, 10.5, 10.5, 31), m: scDeep_mat(0, 8, 3, -0.75, 0, 0) }, { g: lumpy(5.6, 4.2, 4.2, 32), m: scDeep_mat(0, -1.7, -4.3) }];
    for (const [x, y, z, s] of [[-5.5, 10, 0, 3.6], [5, 12, 2, 3.2], [0, 15, 6, 3.8], [-3, 6, -4.5, 2.6], [3.5, 6.5, -4, 2.4]]) parts.push({ g: lumpy(s, s * 0.85, s, 40 + x), m: scDeep_mat(x, y, z) }); // mantle bulges
    for (const sx of [-1, 1]) {
      parts.push({ g: lumpy(3.4, 1.15, 1.9, 33 + sx), m: scDeep_mat(sx * 2.9, 3.9, -8.4, 0.25, sx * -0.25, sx * 0.42) }); // brow ridge, angled into a V (scowl)
      parts.push({ g: scDeep_sphere(1, 12, 8), m: scDeep_mat(sx * 2.9, 2.1, -7.5, 0, 0, 0, 1.8, 1.3, 1.0), c: 0x020403 }); // deep socket
      for (let k = 0; k < 3; k++) parts.push({ g: BOX, m: scDeep_mat(sx * 6.3, 0.6 - k * 0.8, -3 + k * 0.3, 0, sx * 0.3, 0, 0.3, 0.35, 2.6), c: 0x050806 });
    }
    return scDeep_merge(parts);
  })();
  const HUMTENT = (() => { // a thick beard of 11 long suckered face-tentacles: front row reaches down past the chest toward the gut,
    // hanging in front of the body (head space is tilted down ~24 deg); light sucker undersides face the player
    const tp = [], rows = [[-4.6, 0.8, 0.7], [-2.3, 1, 1], [0, 1, 1], [2.3, 1, 1], [4.6, 0.8, 0.7], [-5.6, -0.5, 0.55], [-3.4, -0.2, 0.8], [-1.1, -0.2, 0.92], [1.2, -0.2, 0.92], [3.5, -0.2, 0.8], [5.7, -0.5, 0.55]];
    rows.forEach(([x, dz, k], i) => {
      const z0 = -8.6 - dz, L1 = 0.45 + 0.55 * k, sw = Math.sin(i * 2.3) * 1.2;
      const pts = [[x, -0.6, z0], [x * 1.08, -5 * L1, z0 - 2.4 * L1], [x * 1.14 + sw * 0.5, -10 * L1, z0 - 3.8 * L1], [x * 1.18 + sw, -14.5 * L1, z0 - 4.3 * L1], [x * 1.1 - sw * 0.6, -18 * L1, z0 - 3.4 * L1], [x * 0.95 - sw, -19.5 * L1, z0 - 1.6 * L1]];
      tp.push({ g: scDeep_limb(pts, (v) => (1.25 + 0.35 * k) * (1 - v * 0.9) + 0.08, { c: 0x3e6046, c2: 0xe8e4b8, n: 26, rad: 8, ref: [0, 0, 1], wave: { dir: [1, 0, -0.35], ph: i * 0.85, amp: 2.4 + 0.8 * k, pw: 1.3 } }) });
    });
    return scDeep_merge(tp, true);
  })();
  const HUMEYES = (() => { // deep-set malevolent eyes, NO lids: a burning amber iris, a red rim and a black slit pupil; plus 4 small extra eyes
    const parts = [];
    for (const sx of [-1, 1]) {
      parts.push({ g: scDeep_sphere(1, 14, 10), m: scDeep_mat(sx * 2.9, 2.1, -8.6, 0, 0, 0, 1.4, 1.0, 0.55), c: 0xff4a10 });
      parts.push({ g: scDeep_sphere(1, 12, 8), m: scDeep_mat(sx * 2.9, 2.1, -8.85, 0, 0, 0, 1.05, 0.78, 0.4), c: 0xffc040 });
      parts.push({ g: BOX, m: scDeep_mat(sx * 2.9, 2.1, -9.28, 0, 0, sx * -0.12, 0.22, 1.35, 0.08), c: 0x020202 });
    }
    for (const [x, y, z, r] of [[-5.6, 5.6, -6.6, 0.42], [5.4, 6.1, -6.4, 0.38], [-1.3, 5.3, -8.9, 0.3], [1.5, 5.6, -8.8, 0.28]]) {
      parts.push({ g: scDeep_sphere(r, 8, 6), m: scDeep_mat(x, y, z, 0, 0, 0, 1.3, 0.85, 0.6), c: 0xff7a20 });
      parts.push({ g: BOX, m: scDeep_mat(x, y, z - r * 0.55, 0, 0, 0, r * 0.25, r * 1.4, 0.05), c: 0x020202 });
    }
    return scDeep_merge(parts);
  })();
  const humEyeMat = scDeep_hook(new THREE.MeshBasicMaterial({ vertexColors: true }), 'humEye', '', 2.6);
  const fwalls = scDeep_FWALLS.map((t) => {
    const p = F(t, 0), grp = new THREE.Group(); grp.position.set(p.x, p.y - 46, p.z); grp.rotation.y = p.a; grp.visible = false; root.add(grp);
    const fig = new THREE.Group(); grp.add(fig); // reels back when its gut is torn open
    fig.add(new THREE.Mesh(HUMB, fleshMat));
    const gut = new THREE.Mesh(HUMGUT, fleshMat); fig.add(gut);
    const head = new THREE.Group(); head.position.set(0, 30, -2); head.rotation.order = 'YXZ'; fig.add(head);
    head.add(new THREE.Mesh(HUMHEAD, fleshMat));
    const tent = new THREE.Mesh(HUMTENT, fleshTent); head.add(tent);
    const eyeMesh = new THREE.Mesh(HUMEYES, humEyeMat); head.add(eyeMesh); const eyes = [];
    const glows = [[-2.9, 2.1], [2.9, 2.1]].map(([ex, ey]) => { const g2 = addGlow(head, ex, ey, -10, 7, 0xff5a10, 0.95); g2.far = true; return g2; });
    const aura = addGlow(fig, 0, 16, -8, 60, 0x40ff70, 0.17); aura.far = true;
    // slime strands hanging from the gut and the arms
    const sp = [];
    for (let k = 0; k < 9; k++) { const x = (k - 4) * 3.4, y0 = 15 + Math.sin(k) * 2, z0 = -3.5 + Math.abs(x) * 0.05, len = 4 + (k % 3) * 2.2; sp.push({ g: scDeep_limb([[x, y0, z0], [x + 0.3, y0 - len * 0.5, z0 - 0.4], [x - 0.2, y0 - len, z0 - 0.3]], (u) => 0.12 * (1 - u * 0.6) + (u > 0.9 ? 0.12 : 0), { c: 0x6aff8a, n: 8, rad: 4, wave: { dir: [1, 0, 0.4], ph: k, amp: 0.5, pw: 1.5 } }) }); }
    const slime = new THREE.Mesh(scDeep_merge(sp, true), slimeMat); fig.add(slime);
    const band = new THREE.Mesh(api.strip(t - 28 / L, t - 5 / L, -HW, HW, 0.15, 12, 23), api.polyOff(new THREE.MeshBasicMaterial({ map: nitroTex, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), 6));
    band.visible = false; root.add(band);
    return { t, p, grp, fig, gut, head, tent, slime, eyes, glows, aura, band, state: 'down', timer: 0, cd: 0, rise: 0, vr: 0, reel: 0 };
  });
  const FW_RISE = 2.8, FW_UP = 3.8, FW_SINK = 1.6, FW_BURST = 2.8, FW_REFORM = 1.6;
  const fwReset = () => fwalls.forEach((w) => { w.state = 'down'; w.timer = 0; w.cd = 0; w.rise = 0; w.grp.visible = false; w.band.visible = false; });
  const fwSolid = (w) => (w.state === 'up' || w.state === 'rising' || w.state === 'sinking') && w.rise > 0.75;
  const slam = new Map();
  const burstWall = (w, car, fx) => {
    const P = fx.player, p = w.p, dir = Math.sign(car.vx * p.dx + car.vz * p.dz) || 1;
    w.state = 'burst'; w.timer = FW_BURST; w.rise = 0;
    for (let k = 0; k < 46; k++) { // meat chunks blown out along the car's path, each remembers its slot in the wall
      const lx = (Math.random() * 2 - 1) * (HW + 3), ly = 0.6 + Math.random() * 13, lz = (Math.random() - 0.5) * 4;
      const x = p.x + p.rx * lx + p.dx * lz, z = p.z + p.rz * lx + p.dz * lz, y = p.y + ly;
      const near = 1 - Math.min(1, Math.hypot(car.x - x, car.z - z) / 14);
      const sp = 6 + Math.random() * 10 + near * 14;
      const cols = [0x3a8a48, 0xff5a6e, 0x2e7a3c, 0xff8c9c, 0x4a9a52, 0xe8405a]; // green hide outside, meaty pink inside
      spawnChunk(x, y, z, p.dx * dir * sp + (car.vx || 0) * 0.25 + p.rx * lx * 0.25, 2 + Math.random() * 7, p.dz * dir * sp + (car.vz || 0) * 0.25 + p.rz * lx * 0.25, 0.6 + Math.random() * 1.3, cols[k % cols.length], FW_BURST + FW_REFORM + 0.2, { x, y, z });
    }
    for (let k = 0; k < 8; k++) splat(p.x + p.rx * (Math.random() * 2 - 1) * HW + p.dx * dir * (2 + Math.random() * 14), p.z + p.rz * (Math.random() * 2 - 1) * HW + p.dz * dir * (2 + Math.random() * 14), 1.2 + Math.random() * 2);
    emit(car.x, car.y + 1, car.z, 60, 5); for (let k = 0; k < 4; k++) puff(p.x + p.rx * (k - 1.5) * 6, p.y + 3, p.z + p.rz * (k - 1.5) * 6);
    if (car.isPlayer || (P && Math.hypot(P.x - p.x, P.z - p.z) < 70)) fx.cue('burst');
    if (car.isPlayer) fx.score(car, 100, 'BURST THROUGH CTHULHU', '#ff7a6a');
  };
  const fwStep = (dt, cars, fx) => {
    const P = fx.player; if (!P) return;
    for (const w of fwalls) {
      w.cd -= dt; w.timer -= dt;
      if (w.state === 'down') {
        const d = etaD(w.t, P), v = Math.max(15, Math.hypot(P.vx || 0, P.vz || 0));
        if (w.cd <= 0 && d > 16 && d < Math.max(55, v * 3.1)) { w.state = 'rising'; w.timer = FW_RISE; fx.toast(P, 'CTHULHU BLOCKS THE ROAD: NITRO!', '#ff6a5a'); fx.cue('wallrise'); }
      } else if (w.state === 'rising') { w.rise = 1 - Math.max(0, w.timer) / FW_RISE; w.rise = w.rise * w.rise * (3 - 2 * w.rise); if (w.timer <= 0) { w.state = 'up'; w.timer = FW_UP; w.rise = 1; } }
      else if (w.state === 'up') { if (w.timer <= 0) { w.state = 'sinking'; w.timer = FW_SINK; } }
      else if (w.state === 'sinking') { w.rise = Math.min(w.rise, Math.max(0, w.timer) / FW_SINK); if (w.timer <= 0) { w.state = 'down'; w.rise = 0; w.cd = 12; } }
      else if (w.state === 'burst') { if (w.timer <= 0) { w.state = 'reform'; w.timer = FW_REFORM; for (const c of chk) if (c.home && c.life > 0) c.gather = 0.001; } }
      else if (w.state === 'reform') { w.rise = 0.6 * (1 - Math.max(0, w.timer) / FW_REFORM); if (w.timer <= 0) { w.state = 'sinking'; w.timer = FW_SINK; } }
      if (!fwSolid(w)) continue;
      const p = w.p;
      for (const car of cars) {
        if (!car || car.finished || car.ghostT > 0 || car.held) continue;
        const dx = car.x - p.x, dz = car.z - p.z, fd = dx * p.dx + dz * p.dz, lat = dx * p.rx + dz * p.rz;
        if (Math.abs(lat) > HW + 3 || Math.abs(fd) > 4.2 || Math.abs(car.y - p.y) > 9) continue;
        if (car.nitroT > 0) { burstWall(w, car, fx); break; }
        // no nitro: rubbery flesh. Put the car back on the side it came from, bounce it, stun it briefly
        const sg = fd < 0 ? -1 : 1, out = sg * 4.3 - fd;
        car.x += p.dx * out; car.z += p.dz * out;
        const again = clock - (slam.get(car) || -9) < 3; // pressing on into it: blocked, but no repeated stun
        if (!again) slam.set(car, clock);
        if (again || !fx.hit(car, { stun: 1.0, push: 7, nx: sg * p.dx, nz: sg * p.dz, keep: 0.05, cooldown: 1.2, label: 'SLAMMED INTO CTHULHU! (NITRO BURSTS IT)', color: '#ff6a5a' })) {
          const va = car.vx * p.dx + car.vz * p.dz; if (va * sg < 0) { car.vx -= p.dx * va * 1.4; car.vz -= p.dz * va * 1.4; }
          car.speed = car.vx * Math.sin(car.angle) + car.vz * Math.cos(car.angle);
        } else if (car.isPlayer || (P && Math.hypot(P.x - p.x, P.z - p.z) < 50)) fx.cue('squelch');
      }
    }
  };
  upd.push((dt, time) => {
    for (const w of fwalls) {
      let vr = w.rise;
      if (w.state === 'burst') { const k = 1 - Math.max(0, w.timer) / FW_BURST; vr = 1 - 0.7 * k; w.reel = Math.min(1, k * 3); } // gut torn: it reels and sinks
      else if (w.state === 'reform') { const k = 1 - Math.max(0, w.timer) / FW_REFORM; vr = 0.3 + 0.3 * k; w.reel = 1 - k; }
      else w.reel = Math.max(0, w.reel - dt);
      w.vr = vr;
      const vis = vr > 0.01;
      w.grp.visible = vis; w.band.visible = w.state === 'rising' || w.state === 'up';
      if (w.band.visible) w.band.material.opacity = 0.55 + 0.45 * Math.abs(Math.sin(time * 7));
      if (!vis) continue;
      const br = Math.sin(time * 1.5);
      w.grp.position.y = w.p.y - 46 * (1 - vr) + br * 0.3;
      w.fig.rotation.x = 0.38 * w.reel; w.fig.scale.set(1 + br * 0.01, 1, 1 + br * 0.015);
      w.gut.visible = w.state !== 'burst'; const gs = w.state === 'reform' ? 0.3 + 0.7 * (1 - Math.max(0, w.timer) / FW_REFORM) : 1; w.gut.scale.set(gs, gs, gs);
      // the head glares down at the player and follows a little
      const want = Math.atan2(focus.x - w.p.x, focus.z - w.p.z) - (w.p.a + Math.PI); let d = Math.atan2(Math.sin(want), Math.cos(want)); d = Math.max(-0.6, Math.min(0.6, d));
      w.head.rotation.y += (d - w.head.rotation.y) * Math.min(1, dt * 1.5); w.head.rotation.x = -0.42 - 0.05 * Math.sin(time * 0.8) + 0.3 * w.reel; // negative = glaring down at the road
      const open = scDeep_ss(0.55, 0.95, vr);
      { const b2 = 0.55 + 0.45 * open + 0.1 * Math.sin(time * 5); humEyeMat.color.setRGB(b2, b2, b2); } // the eyes burn up as it rises
      for (const g2 of w.glows) g2.k = open * (0.7 + 0.3 * Math.sin(time * 4));
      w.aura.k = 0.6 + 0.4 * Math.sin(time * 1.9);
    }
  });

  // ---- the CHASE: a shoggoth (bubbling mass of eyes and mouths) pursues the relic on two stretches per lap ----
  const shog = new THREE.Group(); shog.visible = false; root.add(shog);
  const BUB = 'transformed += normalize(position) * (sin(position.x * 3.1 + uT * 2.3) * sin(position.y * 2.7 - uT * 1.9) * sin(position.z * 2.9 + uT * 1.4) * 0.22 + sin(position.y * 7.0 + uT * 4.0) * 0.04);\n';
  {
    const g = new THREE.IcosahedronGeometry(1, 4), pa = g.attributes.position, col = new Float32Array(pa.count * 3), tc = new THREE.Color();
    const pal = [0x0e1812, 0x16241c, 0x22142a, 0x10201e];
    for (let i = 0; i < pa.count; i++) { const n = Math.abs(Math.sin(pa.getX(i) * 7 + pa.getY(i) * 5) * Math.cos(pa.getZ(i) * 6)); tc.set(pal[Math.floor(n * 3.99)]); col[i * 3] = tc.r; col[i * 3 + 1] = tc.g; col[i * 3 + 2] = tc.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mouths = [];
    for (let k = 0; k < 7; k++) { const a = k * 2.4, e = (k % 3 - 1) * 0.5, nx = Math.cos(a) * Math.cos(e), ny = Math.sin(e), nz = Math.sin(a) * Math.cos(e);
      mouths.push({ g: scDeep_sphere(0.2, 10, 6), m: scDeep_mat(nx * 0.95, ny * 0.95, nz * 0.95, 0, Math.atan2(nx, nz), 0, 1.4, 0.55, 0.4), c: 0x050303 });
      for (let j = 0; j < 6; j++) mouths.push({ g: new THREE.ConeGeometry(0.03, 0.12, 3), m: scDeep_mat(nx * 0.97 + Math.cos(a + 1.57) * (j - 2.5) * 0.04, ny * 0.97 + 0.06, nz * 0.97 + Math.sin(a + 1.57) * (j - 2.5) * 0.04, Math.PI, 0, 0), c: 0xe8e0c8 }); }
    shog.add(new THREE.Mesh(scDeep_merge([{ g }].concat(mouths)), scDeep_hook(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x061008 }), 'shog', BUB, 1.4)));
    const ep = [];
    for (let k = 0; k < 80; k++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s2 = Math.sqrt(1 - u * u), r = k < 5 ? 0.07 : 0.022 + Math.random() * 0.025; ep.push({ g: scDeep_sphere(r, 7, 5), m: scDeep_mat(s2 * Math.cos(a) * 1.0, u * 1.0, s2 * Math.sin(a) * 1.0), c: k % 5 ? 0xd8ff70 : 0xff5a30 }); }
    shog.add(new THREE.Mesh(scDeep_merge(ep), scDeep_hook(new THREE.MeshBasicMaterial({ vertexColors: true }), 'shogEye', BUB, 2.2)));
    shog.scale.setScalar(11);
  }
  const shogGlow = addGlow(shog, 0, 0.4, 0.9, 3.4, 0x9aff60, 0.5); shogGlow.far = true;
  const chase = { on: false, k: -1, off: -60, vis: 0, side: -1, lastT: -1, catchCD: 0, growl: 0, slowT: 0 };
  const chaseReset = () => { chase.on = false; chase.k = -1; chase.off = -60; chase.vis = 0; chase.lastT = -1; chase.slowT = 0; shog.visible = false; };
  const chaseStep = (dt, cars, fx) => {
    const P = fx.player; if (!P) return;
    const t = tq(P.x, P.z).t, sp = Math.hypot(P.vx || 0, P.vz || 0);
    chase.catchCD -= dt; chase.growl -= dt;
    const crossed = (a) => chase.lastT >= 0 && ((chase.lastT < a && t >= a) || (chase.lastT > 0.9 && t < 0.1 && (a > chase.lastT || a <= t))) && Math.abs(t - chase.lastT) < 0.5;
    if (!chase.on) {
      scDeep_CHASE.forEach(([a, b, side], k) => { if (!chase.on && crossed(a) && !P.finished) {
        chase.on = true; chase.k = k; chase.side = side; chase.off = -60;
        fx.toast(P, "IT'S BEHIND YOU", '#ff5a4a'); fx.status && fx.status('chase', "☠ IT'S BEHIND YOU", '#ff5a4a'); fx.cue('chase');
      } });
    } else {
      const [, b] = scDeep_CHASE[chase.k];
      if (crossed(b) || P.finished) { chase.on = false; fx.status && fx.status('chase', null); fx.cue('chaseoff'); }
      else {
        // it surges up alongside every ~11 s (visible at the side of the view); if you crawl, it closes in and catches you
        const surge = Math.pow(Math.max(0, Math.sin(fx.raceTime * 0.57)), 3);
        if (sp < 10) chase.slowT += dt; else chase.slowT = Math.max(0, chase.slowT - dt * 2);
        if (fwalls.some((w) => (w.state === 'rising' || w.state === 'up' || w.state === 'sinking') && etaD(w.t, P) > -8 && etaD(w.t, P) < 45)) chase.slowT = 0; // r8b: held at Cthulhu's wall = one punishment, no catch on top
        const want = chase.slowT > 1.2 ? 2 : -30 + 40 * surge;
        chase.off += Math.max(-25 * dt, Math.min(18 * dt, want - chase.off));
        if (want > -8 && chase.growl <= 0) { chase.growl = 5; fx.cue('growl'); }
        if (chase.slowT > 1.2 && chase.off > -4 && chase.catchCD <= 0) {
          chase.catchCD = 4; chase.slowT = 0; chase.off = -45;
          fx.hit(P, { stun: 0.8, push: 5, nx: Math.sin(P.angle), nz: Math.cos(P.angle), label: 'IT CAUGHT YOU!', color: '#ff5a4a' }); fx.cue('growl');
        }
      }
    }
    chase.lastT = t;
  };
  upd.push((dt, time) => {
    chase.vis += ((chase.on ? 1 : 0) - chase.vis) * Math.min(1, dt * (chase.on ? 1.2 : 0.8));
    shog.visible = chase.vis > 0.02; if (!shog.visible) return;
    const t = tq(focus.x, focus.z).t + chase.off / L, near = scDeep_ss(-30, 6, chase.off);
    const p = F(t, chase.side * (HW + 12 - 3 * near)), gy = gh(p.x, p.z);
    shog.position.set(p.x, gy + 11 * 0.7 - 16 * (1 - chase.vis) + Math.sin(time * 2.1) * 0.6, p.z);
    shog.rotation.y = p.a + Math.sin(time * 0.6) * 0.4; shog.rotation.x += dt * 0.35;
    const s = 11 * (1 + 0.06 * Math.sin(time * 3.3)); shog.scale.set(s, s * (0.92 + 0.05 * Math.sin(time * 2.2)), s);
    shogGlow.k = 0.5 + 0.5 * near;
  });

  // ---- red eyes open in the dark at the roadside ----
  const RE_N = 46, reIM = new THREE.InstancedMesh(scDeep_merge([-0.45, 0.45].map((x) => ({ g: scDeep_sphere(0.22, 7, 5), m: scDeep_mat(x, 0, 0, 0, 0, 0, 1, 0.7, 1), c: 0xffffff }))), scDeep_hook(new THREE.MeshBasicMaterial({ color: 0xff2a14 }), 'redEyes', '', 2.0), RE_N);
  reIM.frustumCulled = false; root.add(reIM);
  const reD = [];
  for (let i = 0; i < 160 && reD.length < RE_N; i++) {
    const t = Math.random(), sd = Math.random() < 0.5 ? -1 : 1, p = F(t, sd * (HW + 18 + Math.random() * 32));
    if (inTunnel(t, 0.01) || tq(p.x, p.z).dist < HW + 14) continue;
    const rp = F(t, 0); reD.push({ x: p.x, y: gh(p.x, p.z) + 1.5 + Math.random() * 5, z: p.z, yaw: Math.atan2(rp.x - p.x, rp.z - p.z), ph: Math.random() * 6.28, s: 0.9 + Math.random() * 0.8 });
  }
  reIM.count = reD.length;
  upd.push((dt, time) => {
    for (let i = 0; i < reD.length; i++) {
      const e = reD[i], d = Math.hypot(e.x - focus.x, e.z - focus.z);
      const open = scDeep_ss(100, 55, d) * (Math.sin(time * 0.6 + e.ph) > -0.88 ? 1 : 0.05);
      scDeep_Q.setFromAxisAngle(scDeep_V.set(0, 1, 0), e.yaw);
      scDeep_M4.compose(scDeep_P3.set(e.x, e.y, e.z), scDeep_Q, scDeep_S3.set(e.s, Math.max(0.02, open) * e.s, e.s)); reIM.setMatrixAt(i, scDeep_M4);
    }
    reIM.instanceMatrix.needsUpdate = true;
  });
  // the relic toast + chip once per race
  let relicSaid = false;
  const relicStep = (fx) => { if (relicSaid || !fx.player) return; relicSaid = true; fx.toast(fx.player, 'YOU STOLE THE RELIC: ESCAPE THE TEMPLE!', '#d8ff60'); fx.status && fx.status('relic', '◈ RELIC', '#d8ff60'); };

  // ======================= r6: THE SKYLINE OF R'LYEH (silhouettes through the fog) =======================
  // Its own merged mesh with a long fog range, so the 60-150 m spires and the two citadels loom out of the murk.
  {
    const sky = [], skyCols = [0x2a3a32, 0x22322c, 0x34443a, 0x1e2a24];
    const SPV = Array.from({ length: 8 }, (_, i) => { const r = scDeep_rng(300 + i); return scDeep_aprism({ round: i % 2 === 0, n: 7, rj: 0.3, seg: 16, taper: 0.06 + r() * 0.18, twist: (r() - 0.5) * 2.6, leanX: (r() - 0.5) * 1.6, leanZ: (r() - 0.5) * 1.0, leanP: 2.1, swell: (u) => 1 + 0.16 * Math.sin(u * 13 + i) * (1 - u) + 0.1 * Math.sin(u * 29 + i), noise: 0.06, ph: i }, r); });
    const spire = (x, z, h, w, d) => sky.push({ g: SPV[Math.floor(rnd() * SPV.length)], m: scDeep_mat(x, gh(x, z) - 4, z, (rnd() - 0.5) * 0.12, rnd() * 6, (rnd() - 0.5) * 0.12, w, h, d), c: skyCols[Math.floor(rnd() * 4)], uv: h / 20 });
    // a ring of towering spires beyond the road, mostly outside the loop (the colossus keeps the infield)
    let n = 0;
    for (let i = 0; i < 120 && n < 26; i++) {
      const t = rnd(), lat = -(HW + 45 + rnd() * 150), p = F(t, lat);
      if (tq(p.x, p.z).dist < HW + 40 || inLane(p.x, p.z) || inLaneC1(p.x, p.z)) continue;
      spire(p.x, p.z, 60 + rnd() * 90, 10 + rnd() * 12, 9 + rnd() * 10); n++;
    }
    // CITADEL 1 (east, behind Dagon): stacked tilted masses, a crown of spires, and Cthulhu's tomb door, ajar, leaking green light
    const C1 = C1P, c1y = gh(C1.x, C1.z) - 6, face1 = Math.atan2(F(0.52, 0).x - C1.x, F(0.52, 0).z - C1.z);
    const M1 = scDeep_mat(C1.x, c1y, C1.z, 0, face1, 0);
    let yb = 0;
    [[110, 26, 90, 0.06, -0.04], [78, 30, 64, -0.08, 0.07], [52, 24, 44, 0.1, 0.05]].forEach(([w, h, d, rx, rz], k) => { sky.push({ g: abox(), m: M1.clone().multiply(scDeep_mat((k - 1) * 4, yb, -k * 3, rx, k * 0.35, rz, w, h + 4, d)), c: skyCols[k] }); yb += h * 0.92; });
    for (let k = 0; k < 11; k++) { const a = Math.PI * (1.05 + 0.9 * k / 10), rr = 32 + rnd() * 26; sky.push({ g: SPV[k % SPV.length], m: M1.clone().multiply(scDeep_mat(Math.cos(a) * rr, -2, Math.sin(a) * rr - 8, (rnd() - 0.5) * 0.25, rnd() * 6, (rnd() - 0.5) * 0.25, 12 + rnd() * 8, 90 + rnd() * 70, 11 + rnd() * 8)), c: skyCols[k % 4] }); }
    // the tomb door: two leaning posts that are not parallel, a lintel at a wrong angle, the vast slab door swung open and tilted
    const dz = 18, DW = 30, DH = 40;
    for (const sd of [-1, 1]) sky.push({ g: abox(), m: M1.clone().multiply(scDeep_mat(sd * (DW / 2 + 3), yb - 2, dz, 0, sd * 0.1, -sd * (0.08 + 0.05 * sd), 7, DH + 6, 7)), c: 0x1e2a24 });
    sky.push({ g: abox(), m: M1.clone().multiply(scDeep_mat(0, yb + DH + 2, dz, 0.05, 0.1, 0.13, DW + 16, 7, 9)), c: 0x2a3a32 });
    sky.push({ g: abox(), m: M1.clone().multiply(scDeep_mat(-DW / 2, yb - 1, dz + 1, -0.17, -0.62, 0.05, 1, 1, 1).multiply(scDeep_mat(DW / 2 * 0.98, 0, 0, 0, 0, 0, DW * 0.98, DH, 3))), c: 0x34443a }); // the door slab, hinged at the left, ajar
    for (let k = 0; k < 9; k++) glyph.push({ g: GLY, m: M1.clone().multiply(scDeep_mat((k - 4) * 3.2, yb + DH + 3, dz - 4.6, 0, 0, k % 2 ? 0.5 : -0.4, 1.2, 2.8, 0.5)), c: 0xffffff });
    const doorG = new THREE.Group(); doorG.position.set(C1.x, c1y, C1.z); doorG.rotation.y = face1; root.add(doorG);
    const leak = new THREE.Mesh(new THREE.PlaneGeometry(DW * 0.9, DH * 0.95).translate(0, yb + DH / 2, dz - 0.5), new THREE.MeshBasicMaterial({ color: 0x5aff7a, transparent: true, opacity: 0.75, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    doorG.add(leak);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(8, 22, 140, 16, 1, true).translate(0, 70, 0), new THREE.MeshBasicMaterial({ color: 0x40ff70, transparent: true, opacity: 0.06, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.set(0, yb + DH * 0.6, dz + 26); beam.rotation.x = 0.55; doorG.add(beam);
    const dg1 = addGlow(doorG, 0, yb + DH * 0.5, dz + 6, 70, 0x50ff70, 0.55); dg1.far = true;
    upd.push((dt, time) => { const k = 0.75 + 0.25 * Math.sin(time * 0.8) * Math.sin(time * 2.3); leak.material.opacity = 0.6 * k + 0.15; beam.material.opacity = 0.045 + 0.03 * k; dg1.k = k; });
    // CITADEL 2 (north-west): a smaller crown of spires on a tilted mass, a glyph ring glowing at its heart
    const C2 = F(0.17, -(HW + 175)), c2y = gh(C2.x, C2.z) - 6, M2 = scDeep_mat(C2.x, c2y, C2.z, 0.05, rnd() * 6, -0.06);
    sky.push({ g: abox(), m: M2.clone().multiply(scDeep_mat(0, 0, 0, 0, 0, 0, 70, 34, 60)), c: skyCols[1] });
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, rr = 18 + rnd() * 16; sky.push({ g: SPV[(k + 3) % SPV.length], m: M2.clone().multiply(scDeep_mat(Math.cos(a) * rr, 10, Math.sin(a) * rr, (rnd() - 0.5) * 0.3, rnd() * 6, (rnd() - 0.5) * 0.3, 10 + rnd() * 8, 70 + rnd() * 60, 10 + rnd() * 6)), c: skyCols[k % 4] }); }
    glyph.push({ g: new THREE.TorusGeometry(9, 0.8, 6, 24), m: M2.clone().multiply(scDeep_mat(0, 42, 0, 0.4, 0, 0.2)), c: 0xffffff });
    const skyMat = scDeep_hook(new THREE.MeshLambertMaterial({ map: scDeep_stoneTex(api), vertexColors: true, emissive: 0x050c08 }), 'skyline', '', 2.4);
    root.add(new THREE.Mesh(scDeep_merge(sky), skyMat));
  }

  // ===== merged ruins meshes =====
  if (stone.length) {
    const sm = new THREE.Mesh(scDeep_merge(stone), new THREE.MeshLambertMaterial({ map: scDeep_stoneTex(api), vertexColors: true }));
    root.add(sm);
  }
  if (glyph.length) {
    const gm = new THREE.Mesh(scDeep_merge(glyph), new THREE.MeshBasicMaterial({ color: 0x5dffb8 }));
    root.add(gm);
    upd.push((dt, time) => { gm.material.color.setHSL(0.42, 1, 0.48 + 0.12 * Math.sin(time * 1.3)); });
  }

  // r3: the world's own glowing edge strips keep reading through the murk
  root.traverse((o) => { if (o.isMesh && o.material && o.material.isMeshBasicMaterial && !o.material.transparent && !o.material.onBeforeCompile.toString().includes('uT') && [0x5affe6, 0xc0a4ff].includes(o.material.color.getHex())) scDeep_hook(o.material, 'edgeStrip', '', 2.2); });

  return {
    colliders,
    update(dt, time, f) {
      if (f) { focus.x = f.x; focus.y = f.y; focus.z = f.z; focus.a = f.angle || 0; focus.has = true; }
      scDeep_U.value = time;
      for (let i = 0; i < upd.length; i++) upd[i](dt, time, f);
      for (const g of glows) { // fake fog for additive glows (they ignore scene fog)
        g.sp.getWorldPosition(scDeep_V);
        const d = Math.hypot(scDeep_V.x - focus.x, scDeep_V.y - focus.y, scDeep_V.z - focus.z);
        g.sp.material.opacity = g.op * g.k * Math.max(0, Math.min(1, 1 - (d - (g.far ? 70 : 15)) / (g.far ? 280 : 165)));
      }
    },
    step(dt, cars, fx) {
      lastStep = clock;
      sitesUpdate(dt, clock, fx, cars);
      dropStep(dt, cars, fx);
      critStep(dt, cars, fx);
      lurStep(dt, cars, fx);
      dagonStep(dt, fx);
      relicStep(fx); fwStep(dt, cars, fx); pilStep(dt, cars, fx); smashStep(dt, fx, cars); chaseStep(dt, cars, fx);
    },
    dispose() { for (const t of ownTex) t.dispose(); },
    reset() { resetSites(); dropReset(); critReset(); lurReset(); dagonReset(); fwReset(); pilReset(); obReset(); smashQ.length = 0; for (const c of crw) c.life = 0; chaseReset(); relicSaid = false; for (const c of chk) c.life = 0; blk.clear(); slam.clear(); for (let i = 0; i < BN; i++) { bLife[i] = 0; bPos[i * 3 + 1] = -9999; } },
    _sites: sites, _drop: drop, _crit: crit, _lur: lur, _lurkers: lurkers, _dagon: dagon, _dropBegin: dropBegin, _fwalls: fwalls, _pillars: pillars, _chase: chase, _chunks: chk, _obs: obs, _obLog: obLog, _obRoll: obRoll, _obForb: obForb, _obStats: () => ({ swaps: obSwaps, rolls: obRolls }), _obR: OB_R, _crawlers: crw, // (for tests)
    buildInfo: { ms: performance.now() - T0 }
  };
}

worldRegisterScene({
  id: 'undersea', name: 'Deep Sea',
  desc: 'Down a trench, through drowned wrong-angled ruins; dodge the tentacles',
  sw: ['#0b3d48', '#2affd0', '#4a6a50', '#8a7bff', '#d8ff50'],
  pts: scDeep_PTS,
  layout: scDeep_LAYOUT,
  theme: scDeep_THEME,
  build: scDeep_build
});
