// scene_seashore.js (v6, Trial 09): "Seashore", a sunny tropical coastal road. The lap runs along a beach (fast
// beachfront straight), climbs over a cliff headland with a striped lighthouse (jump crest at the top), cuts through a
// jungle valley and comes back down a dune coast. Ocean on the right-hand side for most of the lap.
// Everything top-level is prefixed scSea_ (except the worldRegisterScene call).

const scSea_SEA = 0;                 // sea level (y)
const scSea_HM = { half: 700, n: 201, step: 7 }; // terrain grid (same as world_terrainData)

function scSea_rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function scSea_sm(a, b, v) { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); }
// wrapped distance in t
function scSea_dt(a, b) { let d = Math.abs(a - b) % 1; return d > 0.5 ? 1 - d : d; }
// how much the right-hand (outer) side of the road at t is coast (1) or inland jungle (0)
function scSea_coastK(t) {
  t = t - Math.floor(t);
  if (t > 0.49 && t < 0.69) return 0;
  if (t >= 0.45 && t <= 0.49) return scSea_sm(0.49, 0.45, t);
  if (t >= 0.69 && t <= 0.73) return scSea_sm(0.69, 0.73, t);
  return 1;
}
// distance from the centre line to the shoreline (beach is narrow, headland is wide)
function scSea_coastD(t) {
  t = t - Math.floor(t);
  const head = scSea_sm(0.17, 0.25, t) * scSea_sm(0.47, 0.40, t);   // cliff headland
  const west = scSea_sm(0.70, 0.76, t) * scSea_sm(0.92, 0.86, t);   // dune coast
  const cove = scSea_sm(0.024, 0, Math.abs(t - 0.196));                // rocky cove at the crashing-wave seawall
  return 40 + 26 * head + 12 * west - 20 * cove;
}
const scSea_WAVE_T = 0.196;            // crashing-wave hazard site (t), seawall on the right edge
// world point at (t, lateral)
function scSea_at(t, lat) { const s = trackSample(t); return { x: s.x - s.dz * lat, z: s.z + s.dx * lat, y: s.y, s }; }

// ---------- textures ----------
function scSea_roadTex() {
  const c = world_canvas(128, 256), g = c.getContext('2d');
  g.fillStyle = '#5b5e66'; g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 1600; i++) {
    const v = 70 + Math.random() * 40 | 0;
    g.fillStyle = 'rgba(' + v + ',' + v + ',' + (v + 6) + ',0.5)';
    g.fillRect(Math.random() * 128, Math.random() * 256, 2, 2);
  }
  for (let i = 0; i < 160; i++) { // a little wind-blown sand at the edges
    const e = Math.random() < 0.5 ? Math.random() * 9 : 128 - Math.random() * 9;
    g.fillStyle = 'rgba(232,212,165,' + (0.2 + Math.random() * 0.3).toFixed(2) + ')';
    g.fillRect(e, Math.random() * 256, 1 + Math.random() * 2, 1);
  }
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillRect(62, 24, 4, 80); g.fillRect(62, 152, 4, 80);
  g.fillRect(7, 0, 3, 256); g.fillRect(118, 0, 3, 256);
  return world_tex(c);
}

// ---------- merged, vertex-coloured geometry ----------
// parts: [geometry, colorHex, matrix4 | null]
function scSea_merge(parts) {
  let n = 0; const gs = [];
  for (const [g0, col, m] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    if (m) g.applyMatrix4(m);
    if (!g.attributes.normal) g.computeVertexNormals();
    gs.push([g, typeof col === 'function' ? col : new THREE.Color(col)]); n += g.attributes.position.count;
  }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), colr = new Float32Array(n * 3);
  let o = 0; const tc = new THREE.Color();
  for (const [g, cf] of gs) {
    const p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++, o++) {
      let c = cf;
      if (typeof cf === 'function') { const r = cf(i); c = r && r.isColor ? r : tc.set(r || 0); }
      pos[o * 3] = p.getX(i); pos[o * 3 + 1] = p.getY(i); pos[o * 3 + 2] = p.getZ(i);
      nor[o * 3] = q.getX(i); nor[o * 3 + 1] = q.getY(i); nor[o * 3 + 2] = q.getZ(i);
      colr[o * 3] = c.r; colr[o * 3 + 1] = c.g; colr[o * 3 + 2] = c.b;
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  return out;
}
function scSea_m4(x, y, z, ry, s, rx, rz) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : (s || new THREE.Vector3(1, 1, 1));
  return m.compose(new THREE.Vector3(x, y, z), q, sc);
}

// ---------- terrain: same heights as groundHeight near the road, beach / cliffs sloping into the sea outside ----------
function scSea_terrain(root, S) {
  const T = world_terrainData(), TS = T.TS, TN = T.TN, W = TN + 1, half = TS / 2, cnt = W * W;
  const g = new THREE.PlaneGeometry(TS, TS, TN, TN); g.rotateX(-Math.PI / 2);
  const pa = g.attributes.position, hv = new Float32Array(cnt), side = new Float32Array(cnt);
  for (let i = 0; i < cnt; i++) {
    const x = -half + (i % W) * TS / TN, z = -half + ((i / W) | 0) * TS / TN;
    const q = trackQuery(x, z), d = q.dist;
    let h = T.Y[i];
    const cK = q.lateral > 0 ? scSea_coastK(q.t) : 0;
    if (cK > 0 && d > 13) {
      const dC = scSea_coastD(q.t), ry = q.y;
      const pw = 1 + Math.min(3, Math.max(0, (ry - 6) / 9));   // high road: flat top then a steep cliff
      let ho;
      if (d < dC) ho = ry + (scSea_SEA - 0.7 - ry) * Math.pow((d - 13) / (dC - 13), pw);
      else ho = scSea_SEA - 0.7 - Math.min(16, (d - dC) * 0.22);
      h += (ho - h) * cK * scSea_sm(13, 18, d);
    }
    const ow = cK * scSea_sm(16, 40, d);
    h = Math.max(h, (scSea_SEA + 1.1) * (1 - ow) - 60 * ow);
    hv[i] = h; side[i] = ow;
    pa.setY(i, h);
  }
  // colours: sand (beach, low ground), grass (jungle), rock (cliffs)
  const colors = new Float32Array(cnt * 3);
  const cSand = new THREE.Color(0xf2dfae), cWet = new THREE.Color(0xc9ae7a), cDeep = new THREE.Color(0x3aa6a0),
    cG1 = new THREE.Color(0x4f9a35), cG2 = new THREE.Color(0x7dbb43), cR1 = new THREE.Color(0x8d7b68), cR2 = new THREE.Color(0x675a4e),
    tmp = new THREE.Color(), rk = new THREE.Color();
  for (let i = 0; i < cnt; i++) {
    const c = i % W, r = (i / W) | 0, h = hv[i], x = pa.getX(i), z = pa.getZ(i);
    const hx = hv[r * W + Math.min(W - 1, c + 1)] - hv[r * W + Math.max(0, c - 1)];
    const hz = hv[Math.min(TN, r + 1) * W + c] - hv[Math.max(0, r - 1) * W + c];
    const slope = Math.hypot(hx, hz) / (2 * TS / TN);
    tmp.copy(cG1).lerp(cG2, 0.5 + 0.5 * Math.sin(x * 0.045 + z * 0.031) * Math.cos(z * 0.02));
    const sandK = Math.max(side[i] * (1 - scSea_sm(5, 9, h)), 1 - scSea_sm(1.6, 3.2, h));
    tmp.lerp(cSand, sandK);
    tmp.lerp(cWet, scSea_sm(1.2, -0.2, h));
    tmp.lerp(cDeep, scSea_sm(-1.5, -6, h));
    const rockK = scSea_sm(0.55, 1.0, slope);
    tmp.lerp(rk.copy(cR1).lerp(cR2, 0.5 + 0.5 * Math.sin(x * 0.13 - z * 0.11)), rockK);
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.receiveShadow = true; root.add(mesh);
  S.hv = hv; S.W = W;
  // height map texture for the water shader (depth colour + shoreline foam)
  const data = new Uint8Array(cnt * 4);
  for (let i = 0; i < cnt; i++) { const v = Math.max(0, Math.min(255, Math.round((hv[i] + 8) / 10 * 255))); data[i * 4] = v; data[i * 4 + 3] = 255; }
  const ht = new THREE.DataTexture(data, W, W, THREE.RGBAFormat);
  ht.magFilter = THREE.LinearFilter; ht.minFilter = THREE.LinearFilter; ht.needsUpdate = true;
  S.hTex = ht;
}
// visual terrain height (bilinear on the grid)
function scSea_h(S, x, z) {
  const f = (x + scSea_HM.half) / scSea_HM.step, gz = (z + scSea_HM.half) / scSea_HM.step, W = S.W;
  const c = Math.max(0, Math.min(W - 2, Math.floor(f))), r = Math.max(0, Math.min(W - 2, Math.floor(gz)));
  const u = Math.max(0, Math.min(1, f - c)), v = Math.max(0, Math.min(1, gz - r)), H = S.hv;
  const a = H[r * W + c], b = H[r * W + c + 1], d = H[(r + 1) * W + c], e = H[(r + 1) * W + c + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v;
}

// ---------- ocean (shader: waves, depth colour, shoreline foam, sun glitter, fog) ----------
function scSea_waterMat(S, sunDir, outer) {
  const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    uTime: { value: 0 }, uHMap: { value: S.hTex }, uSun: { value: sunDir.clone().normalize() }, uAmp: { value: outer ? 0 : 1 },
    uDeep: { value: new THREE.Color(0x0b5fa8) }, uShal: { value: new THREE.Color(0x3fe0d0) }, uSky: { value: new THREE.Color(0xbfe8f8) },
    uFoam: { value: new THREE.Color(0xffffff) }
  }]);
  u.uHMap.value = S.hTex;
  const wave = `
    float scW(vec2 p, float t) { return sin(p.x * 0.050 + t * 1.10) * 0.20 + sin(p.y * 0.070 - t * 0.90 + p.x * 0.02) * 0.15 + sin((p.x + p.y) * 0.13 + t * 1.7) * 0.06; }`;
  return new THREE.ShaderMaterial({
    uniforms: u, fog: true,
    vertexShader: `uniform float uTime; uniform float uAmp; varying vec3 vW;
      ${wave}
      #include <fog_pars_vertex>
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        wp.y += scW(wp.xz, uTime) * uAmp;
        vW = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform float uAmp; uniform sampler2D uHMap; uniform vec3 uSun, uDeep, uShal, uSky, uFoam; varying vec3 vW;
      ${wave}
      #include <common>
      #include <fog_pars_fragment>
      float scR(vec2 p) { return sin(p.x * 0.9 + uTime * 2.3) * sin(p.y * 1.1 - uTime * 1.9) + 0.5 * sin(p.x * 2.1 - p.y * 1.7 + uTime * 3.1); }
      void main() {
        vec2 g = (vW.xz + ${scSea_HM.half.toFixed(1)}) / ${scSea_HM.step.toFixed(1)};
        vec2 uv = (g + 0.5) / ${scSea_HM.n.toFixed(1)};
        float th = -8.0;
        if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) th = texture2D(uHMap, uv).r * 10.0 - 8.0;
        float depth = vW.y - th;
        float e = 1.5;
        float dx = (scW(vW.xz + vec2(e, 0.0), uTime) - scW(vW.xz - vec2(e, 0.0), uTime)) / (2.0 * e) * uAmp;
        float dz = (scW(vW.xz + vec2(0.0, e), uTime) - scW(vW.xz - vec2(0.0, e), uTime)) / (2.0 * e) * uAmp;
        float rx = (scR(vW.xz + vec2(0.3, 0.0)) - scR(vW.xz)) * 0.25, rz = (scR(vW.xz + vec2(0.0, 0.3)) - scR(vW.xz)) * 0.25;
        vec3 n = normalize(vec3(-dx - rx * 0.12, 1.0, -dz - rz * 0.12));
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(n, V), 0.0), 4.0);
        vec3 col = mix(uShal, uDeep, smoothstep(0.2, 7.0, depth));
        col *= 0.82 + 0.18 * max(dot(n, uSun), 0.0);
        col = mix(col, uSky, clamp(fres * 0.75, 0.0, 0.8));
        vec3 H = normalize(uSun + V);
        col += vec3(1.0, 0.97, 0.88) * (pow(max(dot(n, H), 0.0), 180.0) * 2.2 + pow(max(dot(n, H), 0.0), 24.0) * 0.12);
        float shore = smoothstep(1.1, 0.0, depth);
        float bands = 0.5 + 0.5 * sin(depth * 7.0 - uTime * 2.4 + sin(vW.x * 0.11 + vW.z * 0.07) * 2.0);
        float foam = shore * (0.35 + 0.65 * bands) + smoothstep(0.25, 0.0, depth);
        float crest = smoothstep(0.34, 0.41, scW(vW.xz, uTime) * uAmp) * smoothstep(0.6, 1.3, scR(vW.xz * 0.37) + 0.6 * sin(vW.x * 0.013 - vW.z * 0.017)) * smoothstep(60.0, 6.0, depth) * 0.6;
        col = mix(col, uFoam, clamp(foam + crest, 0.0, 0.95));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}
function scSea_ocean(root, S, sunDir) {
  const inner = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500, 170, 170).rotateX(-Math.PI / 2), scSea_waterMat(S, sunDir, false));
  inner.position.y = scSea_SEA; inner.frustumCulled = false;
  const outerG = new THREE.PlaneGeometry(6000, 6000, 8, 8).rotateX(-Math.PI / 2);
  const outer = new THREE.Mesh(outerG, scSea_waterMat(S, sunDir, true));
  outer.position.y = scSea_SEA - 0.6;
  root.add(inner, outer);
  S.waterMats = [inner.material, outer.material];
}

// ---------- placement helpers ----------
function scSea_free(S, x, z, r) { for (const q of S.res) if (Math.hypot(q.x - x, q.z - z) < q.r + r) return false; return true; }
function scSea_reserve(S, x, z, r) { S.res.push({ x, z, r }); }
function scSea_slope(S, x, z) { return Math.hypot(scSea_h(S, x + 2, z) - scSea_h(S, x - 2, z), scSea_h(S, x, z + 2) - scSea_h(S, x, z - 2)) / 4; }
function scSea_inst(S, geo, mat, mats, colors, shadow) {
  const im = new THREE.InstancedMesh(geo, mat, Math.max(1, mats.length));
  for (let i = 0; i < mats.length; i++) { im.setMatrixAt(i, mats[i]); if (colors) im.setColorAt(i, colors[i]); }
  im.count = mats.length; im.castShadow = !!shadow; im.receiveShadow = true;
  im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  S.root.add(im); return im;
}
// leaf / ribbon geometry: drooping palm frond along +x
function scSea_leafGeo(L, W, droop) {
  const N = 5, pos = [];
  const P = (s, w) => { const r = L * s, y = 0.7 * s * L * 0.25 - droop * s * s; return [r, y + (w === 0 ? 0.12 : 0), w * W * (0.15 + Math.sin(Math.PI * Math.min(1, s * 1.1)) * 0.85)]; };
  for (let i = 0; i < N; i++) {
    const s0 = i / N, s1 = (i + 1) / N;
    const a = P(s0, -1), b = P(s0, 0), c = P(s0, 1), d = P(s1, -1), e = P(s1, 0), f = P(s1, 1);
    pos.push(...a, ...d, ...b, ...b, ...d, ...e, ...b, ...e, ...c, ...c, ...e, ...f);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

// ---------- palms + jungle ----------
function scSea_palmGeos() {
  const H = 9, bend = 0.16;
  const tr = new THREE.CylinderGeometry(0.22, 0.36, H, 6, 6, false); tr.translate(0, H / 2, 0);
  const tp = tr.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i), k = y / H; tp.setX(i, tp.getX(i) + bend * k * k * H); }
  tr.computeVertexNormals();
  const trunk = scSea_merge([[tr, (i) => 0, null]]);
  // banded colours
  const tc = trunk.attributes.color, tpp = trunk.attributes.position, c1 = new THREE.Color(0x8a6a48), c2 = new THREE.Color(0x6b5038);
  for (let i = 0; i < tc.count; i += 3) { const cy = (tpp.getY(i) + tpp.getY(i + 1) + tpp.getY(i + 2)) / 3, c = (Math.floor(cy / H * 6) % 2) ? c1 : c2; for (let j = 0; j < 3; j++) tc.setXYZ(i + j, c.r, c.g, c.b); }
  const top = [bend * H, H, 0], parts = [];
  for (let k = 0; k < 8; k++) {
    const leaf = scSea_leafGeo(4.6 + (k % 3) * 0.5, 0.75, 1.9 + (k % 2) * 0.6);
    const m = new THREE.Matrix4().makeRotationY(k * 2 * Math.PI / 8 + (k % 2) * 0.2);
    m.premultiply(new THREE.Matrix4().makeTranslation(top[0], top[1], top[2]));
    parts.push([leaf, k % 2 ? 0x3f8f2c : 0x2f7a26, m]);
  }
  for (let k = 0; k < 3; k++) parts.push([new THREE.SphereGeometry(0.28, 5, 3), 0x5a4020, scSea_m4(top[0] + Math.cos(k * 2.1) * 0.35, H - 0.35, Math.sin(k * 2.1) * 0.35, 0, 1)]);
  const crown = scSea_merge(parts);
  return { trunk, crown, top };
}
function scSea_palms(S) {
  const R = S.rnd, mats = [], cols = [], far = [], fcols = [];
  const add = (x, z, sc) => {
    const y = scSea_h(S, x, z);
    if (y < scSea_SEA + 1.0 || y > 60) return false;
    if (scSea_slope(S, x, z) > 0.55) return false;
    const q = trackQuery(x, z); if (q.dist < 15.5) return false;
    if (!scSea_free(S, x, z, 1.2)) return false;
    const near = q.dist < 70;   // only palms near the road cast shadows (swiftshader budget)
    (near ? mats : far).push(scSea_m4(x, y - 0.2, z, R() * 6.28, sc, (R() - 0.5) * 0.12, (R() - 0.5) * 0.12));
    (near ? cols : fcols).push(new THREE.Color().setHSL(0.27 + R() * 0.06, 0.55 + R() * 0.2, 0.42 + R() * 0.16));
    if (q.dist < 26) S.col.push({ kind: 'circle', x, z, r: 0.55 * sc, top: y + 9 * sc });
    scSea_reserve(S, x, z, 2.2);
    return true;
  };
  // along the road: beach side (ocean) and inland side
  for (let i = 0; i < 260; i++) {
    const t = R(), ck = scSea_coastK(t);
    const side = R() < 0.5 ? 1 : -1;
    let lat;
    if (side > 0 && ck > 0.5) lat = 16 + R() * (scSea_coastD(t) - 20);
    else lat = side * (16 + R() * 40);
    const p = scSea_at(t, lat); add(p.x, p.z, 0.8 + R() * 0.55);
  }
  // groves inland (infield + jungle valley)
  for (let i = 0; i < 900 && mats.length + far.length < 310; i++) {
    const x = (R() - 0.5) * 760, z = (R() - 0.5) * 760;
    add(x, z, 0.85 + R() * 0.6);
  }
  const G = scSea_palmGeos();
  const tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const cm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  scSea_inst(S, G.trunk, tm, mats, null, true);
  scSea_inst(S, G.crown, cm, mats, cols, true);
  scSea_inst(S, G.trunk, tm, far, null, false);
  scSea_inst(S, G.crown, cm, far, fcols, false);
  S.nPalms = mats.length + far.length;
}
function scSea_bushes(S) {
  const R = S.rnd, mats = [], cols = [];
  for (let i = 0; i < 1400 && mats.length < 320; i++) {
    let x, z;
    if (i % 3 === 0) { const p = scSea_at(R(), (R() < 0.5 ? -1 : 1) * (14.5 + R() * 6)); x = p.x; z = p.z; }
    else { x = (R() - 0.5) * 760; z = (R() - 0.5) * 760; }
    const y = scSea_h(S, x, z); if (y < scSea_SEA + 1.6) continue;
    const q = trackQuery(x, z); if (q.dist < 14) continue;
    if (q.lateral > 0 && scSea_coastK(q.t) > 0.5 && y < 5) continue; // not on the beach sand
    if (!scSea_free(S, x, z, 0.6)) continue;
    const sc = 0.7 + R() * 1.3;
    mats.push(scSea_m4(x, y + 0.2 * sc, z, R() * 6, new THREE.Vector3(sc * 1.3, sc * 0.8, sc * 1.2)));
    const fl = R();
    cols.push(fl < 0.05 ? new THREE.Color().setHSL(0.93 + R() * 0.06, 0.55, 0.45) : new THREE.Color().setHSL(0.25 + R() * 0.1, 0.55, 0.28 + R() * 0.14));
  }
  const g = new THREE.IcosahedronGeometry(1, 0);
  scSea_inst(S, g, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), mats, cols, false);
}

// ---------- beach life: umbrellas, towels, lifeguard tower, tiki bar, crabs ----------
function scSea_beachT(t) { t = t - Math.floor(t); return t > 0.925 || t < 0.158; }
function scSea_beach(S) {
  const R = S.rnd;
  // lifeguard tower
  {
    const t = 0.052, lat = 25, p = scSea_at(t, lat), y = scSea_h(S, p.x, p.z), yaw = Math.atan2(p.s.dx, p.s.dz);
    const W = 0xf4f1e8, RD = 0xe8402a, parts = [];
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) parts.push([new THREE.BoxGeometry(0.22, 3.4, 0.22), W, scSea_m4(a * 1.2, 1.5, b * 1.2, 0, 1)]);
    parts.push([new THREE.BoxGeometry(3.4, 0.2, 3.4), 0xd8c8a8, scSea_m4(0, 3.1, 0, 0, 1)]);
    parts.push([new THREE.BoxGeometry(2.4, 1.8, 2.4), W, scSea_m4(0, 4.1, 0, 0, 1)]);
    parts.push([new THREE.BoxGeometry(2.45, 0.35, 2.45), RD, scSea_m4(0, 4.3, 0, 0, 1)]);
    parts.push([new THREE.BoxGeometry(1.6, 0.8, 0.05), 0x3a6f9a, scSea_m4(0, 4.4, 1.23, 0, 1)]);
    parts.push([new THREE.ConeGeometry(2.3, 1.0, 4), RD, scSea_m4(0, 5.5, 0, Math.PI / 4, 1)]);
    parts.push([new THREE.BoxGeometry(0.9, 0.1, 3.6), 0xd8c8a8, scSea_m4(0, 1.55, -2.7, 0, 1, -0.95)]);   // ramp
    parts.push([new THREE.CylinderGeometry(0.04, 0.04, 2.2, 4), 0xdddddd, scSea_m4(1.3, 7.0, 1.3, 0, 1)]);
    parts.push([new THREE.BoxGeometry(0.05, 0.6, 0.9), RD, scSea_m4(1.3, 7.7, 1.75, 0, 1)]);          // flag
    parts.push([new THREE.TorusGeometry(0.35, 0.08, 6, 12), 0xff7020, scSea_m4(1.25, 3.7, 0, Math.PI / 2, 1)]);
    const g = scSea_merge(parts);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }));
    m.position.set(p.x, y, p.z); m.rotation.y = yaw - Math.PI / 2; m.castShadow = true; S.root.add(m);
    S.col.push({ kind: 'circle', x: p.x, z: p.z, r: 2.2, top: y + 6 }); scSea_reserve(S, p.x, p.z, 5);
  }
  // tiki beach bar
  {
    const t = 0.978, lat = 27, p = scSea_at(t, lat), y = scSea_h(S, p.x, p.z), yaw = Math.atan2(p.s.dx, p.s.dz);
    const parts = [], WD = 0x8a5a32, TH = 0xc9a25a;
    for (const [a, b] of [[-2.2, -1.8], [2.2, -1.8], [-2.2, 1.8], [2.2, 1.8]]) parts.push([new THREE.CylinderGeometry(0.15, 0.18, 3.2, 6), WD, scSea_m4(a, 1.6, b, 0, 1)]);
    parts.push([new THREE.ConeGeometry(4.2, 2.2, 8), TH, scSea_m4(0, 4.1, 0, 0, 1)]);
    parts.push([new THREE.ConeGeometry(3.4, 1.4, 8), 0xb38a46, scSea_m4(0, 3.2, 0, 0.4, 1)]);
    parts.push([new THREE.BoxGeometry(4.4, 1.1, 0.7), WD, scSea_m4(0, 0.55, 1.6, 0, 1)]);
    parts.push([new THREE.BoxGeometry(4.6, 0.12, 0.9), 0xd8b07a, scSea_m4(0, 1.15, 1.6, 0, 1)]);
    for (let k = 0; k < 4; k++) parts.push([new THREE.CylinderGeometry(0.28, 0.22, 0.7, 6), [0xe85a8a, 0x2fb8d8, 0xffc020, 0x3fae5a][k], scSea_m4(-1.6 + k * 1.05, 0.35, 2.8, 0, 1)]);
    parts.push([new THREE.BoxGeometry(2.6, 0.5, 0.06), 0xffd040, scSea_m4(0, 2.75, 2.0, 0, 1)]);
    const m = new THREE.Mesh(scSea_merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
    m.position.set(p.x, y, p.z); m.rotation.y = yaw + Math.PI / 2; m.castShadow = true; S.root.add(m);
    S.col.push({ kind: 'circle', x: p.x, z: p.z, r: 3.2, top: y + 5 }); scSea_reserve(S, p.x, p.z, 6);
  }
  // umbrellas (4 colour variants, white stripes baked) + towels
  const variants = [0xe8402a, 0x2f7fc0, 0xffc020, 0x2fae6a];
  const umats = [[], [], [], []], tmats = [], tcols = [];
  for (let i = 0; i < 400 && tmats.length < 64; i++) {
    let t = 0.925 + R() * 0.233; t -= Math.floor(t);
    const dC = scSea_coastD(t), lat = 17 + R() * (dC - 22), p = scSea_at(t, lat), y = scSea_h(S, p.x, p.z);
    if (y < 0.9 || y > 4) continue;
    if (!scSea_free(S, p.x, p.z, 2.6)) continue;
    const yaw = R() * 6.28;
    umats[i % 4].push(scSea_m4(p.x, y - 0.1, p.z, yaw, 1, (R() - 0.5) * 0.25, (R() - 0.5) * 0.25));
    for (let k = 0; k < (R() < 0.6 ? 2 : 1); k++) {
      const a = yaw + k * 1.1, tx = p.x + Math.cos(a) * 1.9, tz = p.z + Math.sin(a) * 1.9;
      tmats.push(scSea_m4(tx, scSea_h(S, tx, tz) + 0.03, tz, a + (R() - 0.5) * 0.4, 1));
      tcols.push(new THREE.Color().setHSL(R(), 0.75, 0.55));
    }
    scSea_reserve(S, p.x, p.z, 3.2);
  }
  const umat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide });
  variants.forEach((vc, k) => {
    const can = new THREE.ConeGeometry(2.3, 0.85, 10, 1, true).toNonIndexed();
    const cc = new THREE.Color(vc), ww = new THREE.Color(0xf8f8f4);
    const g = scSea_merge([[can, (i) => (Math.floor(i / 6) % 2 ? cc : ww), scSea_m4(0, 2.75, 0, 0, 1)],
      [new THREE.CylinderGeometry(0.05, 0.05, 3.0, 5), 0xf0f0f0, scSea_m4(0, 1.5, 0, 0, 1)],
      [new THREE.SphereGeometry(0.12, 6, 4), vc, scSea_m4(0, 3.2, 0, 0, 1)]]);
    scSea_inst(S, g, umat, umats[k], null, true);
  });
  scSea_inst(S, new THREE.BoxGeometry(1.0, 0.04, 2.0), new THREE.MeshStandardMaterial({ roughness: 0.95 }), tmats, tcols, false);
  // crabs scuttling sideways near the waterline
  const crabParts = [[new THREE.SphereGeometry(0.28, 7, 4), 0xe0482a, scSea_m4(0, 0.15, 0, 0, new THREE.Vector3(1, 0.45, 0.8))]];
  for (const sx of [-1, 1]) {
    crabParts.push([new THREE.SphereGeometry(0.1, 5, 3), 0xe0482a, scSea_m4(sx * 0.34, 0.18, 0.22, 0, 1)]);
    for (let k = 0; k < 3; k++) crabParts.push([new THREE.BoxGeometry(0.28, 0.04, 0.04), 0xc83a20, scSea_m4(sx * 0.32, 0.08, -0.12 + k * 0.12, 0, 1, 0, sx * -0.5)]);
  }
  const crabs = [], cm = [];
  for (let i = 0; i < 200 && crabs.length < 18; i++) {
    let t = 0.925 + R() * 0.233; t -= Math.floor(t);
    const lat = scSea_coastD(t) - 4 - R() * 5, p = scSea_at(t, lat), y = scSea_h(S, p.x, p.z);
    if (y < 0.15 || y > 1.6) continue;
    crabs.push({ x: p.x, z: p.z, ax: p.s.dx, az: p.s.dz, ph: R() * 10, sp: 0.6 + R() * 0.8, amp: 2 + R() * 3 }); cm.push(new THREE.Matrix4());
  }
  const crabIM = scSea_inst(S, scSea_merge(crabParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), cm, null, false);
  crabIM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); crabIM.frustumCulled = false;
  const M = new THREE.Matrix4();
  S.upd.push((dt, time) => {
    for (let i = 0; i < crabs.length; i++) {
      const c = crabs[i], k = Math.sin(time * c.sp + c.ph), x = c.x + c.ax * k * c.amp, z = c.z + c.az * k * c.amp;
      M.copy(scSea_m4(x, scSea_h(S, x, z) + 0.02 + Math.abs(Math.sin(time * 14 + i)) * 0.03, z, Math.atan2(c.az, -c.ax), 1));
      crabIM.setMatrixAt(i, M);
    }
    crabIM.instanceMatrix.needsUpdate = true;
  });
}

// ---------- wooden pier ----------
function scSea_pier(S) {
  const t = 0.112, p0 = scSea_at(t, 0), yaw = Math.atan2(p0.s.dx, p0.s.dz);
  const rx = -p0.s.dz, rz = p0.s.dx; // right (towards the sea)
  const L0 = 17, L1 = 128, deckY = 2.6, parts = [], WD = 0x9a7048, WD2 = 0x7d5a3a;
  for (let d = L0; d < L1; d += 1.5) parts.push([new THREE.BoxGeometry(4.2, 0.18, 1.35), (Math.floor(d / 1.5) % 3) ? WD : 0xa87c52, scSea_m4(0, deckY, d + 0.75, 0, 1)]);
  for (let d = L0 + 2; d <= L1; d += 6) for (const sx of [-1.9, 1.9]) {
    const gx = p0.x + rx * d - p0.s.dx * 0, gz = p0.z + rz * d;
    const gy = Math.min(deckY - 0.3, scSea_h(S, gx, gz));
    const h = deckY - gy + 0.2;
    parts.push([new THREE.CylinderGeometry(0.2, 0.24, h, 6), WD2, scSea_m4(sx, gy + h / 2 - 0.2, d, 0, 1)]);
  }
  for (let d = L0; d <= L1; d += 3) for (const sx of [-2.0, 2.0]) parts.push([new THREE.BoxGeometry(0.12, 1.0, 0.12), WD2, scSea_m4(sx, deckY + 0.55, d, 0, 1)]);
  for (const sx of [-2.0, 2.0]) parts.push([new THREE.BoxGeometry(0.1, 0.1, L1 - L0), 0xb88a5a, scSea_m4(sx, deckY + 1.0, (L0 + L1) / 2, 0, 1)]);
  // hut + lamp + bench at the end
  parts.push([new THREE.BoxGeometry(4.6, 0.2, 7), WD, scSea_m4(0, deckY, L1 + 3.5, 0, 1)]);
  for (let d = L1 + 1; d <= L1 + 7; d += 3) for (const sx of [-2.1, 2.1]) parts.push([new THREE.CylinderGeometry(0.22, 0.26, 7, 6), WD2, scSea_m4(sx, deckY - 3.3, d, 0, 1)]);
  parts.push([new THREE.BoxGeometry(2.6, 2.2, 2.6), 0xf2efe6, scSea_m4(0, deckY + 1.2, L1 + 4.5, 0, 1)]);
  parts.push([new THREE.ConeGeometry(2.4, 1.3, 4), 0x2f7fc0, scSea_m4(0, deckY + 2.95, L1 + 4.5, Math.PI / 4, 1)]);
  parts.push([new THREE.BoxGeometry(0.9, 1.4, 0.06), 0x5a3a24, scSea_m4(0, deckY + 0.8, L1 + 3.17, 0, 1)]);
  parts.push([new THREE.CylinderGeometry(0.07, 0.07, 3.4, 5), 0x333333, scSea_m4(1.8, deckY + 1.8, L1 + 1.2, 0, 1)]);
  parts.push([new THREE.SphereGeometry(0.25, 8, 6), 0xfff4c0, scSea_m4(1.8, deckY + 3.6, L1 + 1.2, 0, 1)]);
  const g = scSea_merge(parts);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  m.position.set(p0.x, 0, p0.z); m.rotation.y = yaw - Math.PI / 2; m.castShadow = true; m.receiveShadow = true; S.root.add(m);
  // the pier runs along local +z = world right; collider where it meets the beach (rails) and reserve its footprint
  for (let d = L0; d < L1; d += 8) scSea_reserve(S, p0.x + rx * d, p0.z + rz * d, 5);
  for (const sx of [-2.1, 2.1]) {
    const ax = p0.x + rx * L0 + p0.s.dx * sx, az = p0.z + rz * L0 + p0.s.dz * sx;
    S.col.push({ kind: 'seg', ax, az, bx: ax + rx * 20, bz: az + rz * 20, r: 0.3, top: deckY + 1.1 });
  }
  S.pierEnd = { x: p0.x + rx * (L1 + 3), z: p0.z + rz * (L1 + 3) };
}

// ---------- lighthouse on the headland ----------
function scSea_lighthouse(S) {
  const t = 0.334, lat = 41, p = scSea_at(t, lat), y = scSea_h(S, p.x, p.z) - 0.3;
  const H = 21, parts = [];
  const tower = new THREE.CylinderGeometry(2.0, 3.1, H, 16, 14, false).toNonIndexed();
  tower.translate(0, H / 2, 0);
  const red = new THREE.Color(0xd8302a), wh = new THREE.Color(0xf6f4ee), tpos = tower.attributes.position;
  parts.push([tower, (i) => {
    // colour each triangle by its centroid height: 4 red bands
    const b = Math.floor(i / 3) * 3, cy = (tpos.getY(b) + tpos.getY(b + 1) + tpos.getY(b + 2)) / 3;
    return (Math.floor(cy / H * 7) % 2) ? red : wh;
  }, null]);
  parts.push([new THREE.CylinderGeometry(3.0, 3.0, 0.35, 16), 0x2a2a2e, scSea_m4(0, H + 0.15, 0, 0, 1)]);
  for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283; parts.push([new THREE.BoxGeometry(0.08, 1.0, 0.08), 0x2a2a2e, scSea_m4(Math.cos(a) * 2.85, H + 0.8, Math.sin(a) * 2.85, 0, 1)]); }
  parts.push([new THREE.TorusGeometry(2.85, 0.06, 4, 24), 0x2a2a2e, scSea_m4(0, H + 1.3, 0, 0, 1, Math.PI / 2)]);
  parts.push([new THREE.CylinderGeometry(1.7, 1.7, 0.5, 12), 0x2a2a2e, scSea_m4(0, H + 0.55, 0, 0, 1)]);
  parts.push([new THREE.SphereGeometry(1.75, 12, 6, 0, 6.283, 0, Math.PI / 2), red, scSea_m4(0, H + 3.4, 0, 0, 1)]);
  parts.push([new THREE.ConeGeometry(0.15, 1.0, 6), 0x2a2a2e, scSea_m4(0, H + 5.6, 0, 0, 1)]);
  // keeper's cottage
  parts.push([new THREE.BoxGeometry(7, 3.4, 5), wh, scSea_m4(-6.5, 1.7, 0, 0, 1)]);
  parts.push([new THREE.CylinderGeometry(0.01, 4.4, 2.2, 4, 1), red, scSea_m4(-6.5, 4.5, 0, Math.PI / 4, new THREE.Vector3(1.15, 1, 0.82))]);
  parts.push([new THREE.BoxGeometry(1.0, 1.9, 0.08), 0x3a5f8a, scSea_m4(-6.5, 0.95, 2.52, 0, 1)]);
  parts.push([new THREE.BoxGeometry(5.0, 0.4, 0.4), 0x9d9078, scSea_m4(0, 0.2, 4.0, 0, 1)]);
  const m = new THREE.Mesh(scSea_merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  const yaw = Math.atan2(p.s.dx, p.s.dz);
  m.position.set(p.x, y, p.z); m.rotation.y = yaw; m.castShadow = true; m.receiveShadow = true; S.root.add(m);
  // lantern (glowing) + rotating beams + glow
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.2, 12), new THREE.MeshStandardMaterial({ color: 0xfff6c8, emissive: 0xffe080, emissiveIntensity: 1.2, roughness: 0.2 }));
  lamp.position.set(p.x, y + H + 1.9, p.z); S.root.add(lamp);
  const beamG = new THREE.ConeGeometry(2.2, 30, 12, 1, true); beamG.translate(0, -15, 0); beamG.rotateZ(Math.PI / 2);
  const beamM = new THREE.MeshBasicMaterial({ color: 0xfffcf0, transparent: true, opacity: 0.05, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beams = new THREE.Group(); beams.position.copy(lamp.position);
  const b1 = new THREE.Mesh(beamG, beamM), b2 = new THREE.Mesh(beamG, beamM); b2.rotation.y = Math.PI; beams.add(b1, b2); S.root.add(beams);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: S.api.glowTex('rgba(255,250,210,1)', 'rgba(255,230,150,0)'), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(9, 9, 1); glow.position.copy(lamp.position); S.root.add(glow);
  S.upd.push((dt, time) => { beams.rotation.y = time * 0.9; glow.material.opacity = 0.45 + 0.35 * Math.max(0, Math.cos(time * 0.9 * 2)); });
  S.col.push({ kind: 'circle', x: p.x, z: p.z, r: 3.3, top: y + H + 5 });
  const cx = p.x - 6.5 * Math.cos(yaw), cz = p.z + 6.5 * Math.sin(yaw);
  S.col.push({ kind: 'circle', x: cx, z: cz, r: 4.0, top: y + 5 });
  scSea_reserve(S, p.x, p.z, 7); scSea_reserve(S, cx, cz, 6);
  S.lighthouse = { x: p.x, y: y + H, z: p.z };
}

// ---------- guard rail along the cliff road, seawall at the wave cove ----------
function scSea_rail(S, t0, t1, lat, h, col, postCol, step) {
  const L = TRACK.length, n = Math.max(2, Math.ceil((t1 - t0) * L / 2)), pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * i / n, p = scSea_at(t, lat);
    pos.push(p.x, p.y + h[0], p.z, p.x, p.y + h[1], p.z);
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }));
  m.castShadow = true; S.root.add(m);
  const mats = [], nP = Math.floor((t1 - t0) * L / step);
  for (let i = 0; i <= nP; i++) { const t = t0 + (t1 - t0) * i / nP, p = scSea_at(t, lat); mats.push(scSea_m4(p.x, p.y + h[1] / 2, p.z, Math.atan2(p.s.dx, p.s.dz), new THREE.Vector3(1, h[1] + 0.1, 1))); }
  scSea_inst(S, new THREE.BoxGeometry(0.16, 1, 0.16), new THREE.MeshStandardMaterial({ color: postCol, roughness: 0.7 }), mats, null, false);
  const nC = Math.ceil((t1 - t0) * L / 8);
  for (let i = 0; i < nC; i++) {
    const a = scSea_at(t0 + (t1 - t0) * i / nC, lat), b = scSea_at(t0 + (t1 - t0) * (i + 1) / nC, lat);
    S.col.push({ kind: 'seg', ax: a.x, az: a.z, bx: b.x, bz: b.z, r: 0.4, top: Math.max(a.y, b.y) + h[1] });
  }
}
function scSea_seawall(S) {
  const t0 = scSea_WAVE_T - 0.017, t1 = scSea_WAVE_T + 0.017, L = TRACK.length, n = Math.ceil((t1 - t0) * L / 2.5), parts = [];
  for (let i = 0; i < n; i++) {
    const t = t0 + (t1 - t0) * (i + 0.5) / n, p = scSea_at(t, 13.3);
    parts.push([new THREE.BoxGeometry(1.1, 1.3, 2.55), (i % 2) ? 0xcfc6b2 : 0xbdb3a0, scSea_m4(p.x, p.y + 0.55, p.z, Math.atan2(p.s.dx, p.s.dz), 1)]);
  }
  const m = new THREE.Mesh(scSea_merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  m.castShadow = true; m.receiveShadow = true; S.root.add(m);
  const nC = Math.ceil((t1 - t0) * L / 8);
  for (let i = 0; i < nC; i++) {
    const a = scSea_at(t0 + (t1 - t0) * i / nC, 13.3), b = scSea_at(t0 + (t1 - t0) * (i + 1) / nC, 13.3);
    S.col.push({ kind: 'seg', ax: a.x, az: a.z, bx: b.x, bz: b.z, r: 0.6, top: Math.max(a.y, b.y) + 1.2 });
  }
}

// ---------- rocks (one instanced mesh): cliff foot, cove, sea stacks, tide-pool rims ----------
function scSea_rocks(S) {
  const R = S.rnd, mats = [], cols = [], spots = [];
  const rock = (x, z, sc, yo) => {
    const y = scSea_h(S, x, z);
    mats.push(scSea_m4(x, y + (yo || 0) * sc, z, R() * 6, new THREE.Vector3(sc * (0.8 + R() * 0.6), sc * (0.6 + R() * 0.6), sc * (0.8 + R() * 0.6)), R(), R()));
    const v = 0.38 + R() * 0.16; cols.push(new THREE.Color(v * 1.05, v, v * 0.92));
    return y;
  };
  // cliff foot around the headland + west dunes
  for (let i = 0; i < 150; i++) {
    const t = 0.18 + R() * 0.29, dC = scSea_coastD(t), lat = dC - 6 + R() * 12, p = scSea_at(t, lat);
    if (Math.abs(t - scSea_WAVE_T) < 0.03 || scSea_coastK(t) < 0.5) continue;
    const y = rock(p.x, p.z, 1.6 + R() * 3.2, 0.1);
    if (i % 22 === 0 && y < 1.5) spots.push({ x: p.x, y: 0.5, z: p.z, nx: -p.s.dz, nz: p.s.dx, k: 0.6 });
  }
  for (let i = 0; i < 40; i++) {
    const t = 0.72 + R() * 0.18, lat = scSea_coastD(t) - 4 + R() * 10, p = scSea_at(t, lat); rock(p.x, p.z, 1 + R() * 2, 0);
  }
  // cove at the seawall: big boulders below the wall, where the waves hit
  for (let i = 0; i < 26; i++) {
    const t = scSea_WAVE_T + (R() - 0.5) * 0.04, lat = 15.5 + R() * 11, p = scSea_at(t, lat);
    rock(p.x, p.z, 1.8 + R() * 2.2, 0.2);
  }
  // sea stacks off the headland
  for (let i = 0; i < 9; i++) {
    const t = 0.24 + R() * 0.2, lat = scSea_coastD(t) + 18 + R() * 70, p = scSea_at(t, lat);
    rock(p.x, p.z, 4 + R() * 6, 0.3);
    spots.push({ x: p.x, y: 0.5, z: p.z, nx: -p.s.dz, nz: p.s.dx, k: 0.9 });
  }
  // tide-pool rims
  for (const z of S.api.zones) if (z.type === 'water') {
    for (let i = 0; i < 12; i++) {
      const t = z.t0 + (z.t1 - z.t0) * R(), side = i % 2 ? z.l0 : z.l1;
      if (Math.abs(side) > 10.5) continue;
      const p = scSea_at(t, side + (side === z.l0 ? -0.6 : 0.6));
      const y = p.y; mats.push(scSea_m4(p.x, y, p.z, R() * 6, new THREE.Vector3(0.6 + R() * 0.5, 0.25 + R() * 0.2, 0.6 + R() * 0.5), R(), R()));
      const v = 0.42 + R() * 0.12; cols.push(new THREE.Color(v, v * 0.97, v * 0.9));
    }
  }
  const g = new THREE.DodecahedronGeometry(1, 0);
  scSea_inst(S, g, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), mats, cols, true);
  S.spraySpots = spots;
}

// ---------- tide pools and sand drifts over the shared zone strips ----------
function scSea_zoneSkins(S) {
  const api = S.api;
  const pc = api.canvas(128, 128), g = pc.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 128, 0);
  gr.addColorStop(0, 'rgba(60,200,200,0.15)'); gr.addColorStop(0.15, 'rgba(70,210,205,0.75)'); gr.addColorStop(0.85, 'rgba(70,210,205,0.75)'); gr.addColorStop(1, 'rgba(60,200,200,0.15)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(235,255,255,0.55)'; g.lineWidth = 1.5;
  for (let i = 0; i < 26; i++) { const x = Math.random() * 128, y = Math.random() * 128; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y + (Math.random() - 0.5) * 12, x + 16, y + (Math.random() - 0.5) * 6); g.stroke(); }
  const pt = api.tex(pc); const pm = api.polyOff(new THREE.MeshStandardMaterial({ map: pt, transparent: true, depthWrite: false, roughness: 0.1, metalness: 0.2, emissive: 0x0a5a5a, emissiveIntensity: 0.25 }), 5);
  const dc = api.canvas(128, 128), h = dc.getContext('2d');
  h.clearRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    const e0 = 10 + 8 * Math.sin(y * 0.2) + 5 * Math.sin(y * 0.53), e1 = 118 - 8 * Math.sin(y * 0.17 + 1) - 5 * Math.sin(y * 0.61);
    h.fillStyle = '#e9d29c'; h.fillRect(e0, y, e1 - e0, 2);
  }
  h.strokeStyle = 'rgba(190,160,100,0.6)'; h.lineWidth = 2;
  for (let i = 0; i < 9; i++) { h.beginPath(); for (let x = 20; x < 108; x += 4) h.lineTo(x, i * 14 + 5 + Math.sin(x * 0.12 + i) * 3); h.stroke(); }
  const dt = api.tex(dc); const dm = api.polyOff(new THREE.MeshStandardMaterial({ map: dt, alphaTest: 0.5, transparent: false, roughness: 1 }), 2);
  for (const z of api.zones) {
    const len = (z.t1 - z.t0) * TRACK.length, segs = Math.max(8, Math.ceil(len / 2));
    if (z.type === 'water') { const m = new THREE.Mesh(api.strip(z.t0, z.t1, z.l0, z.l1, 0.075, segs, (z.l1 - z.l0)), pm); S.root.add(m); S.poolTex = pt; }
    else if (z.type === 'snow') { const m = new THREE.Mesh(api.strip(z.t0, z.t1, z.l0, z.l1, 0.05, segs, (z.l1 - z.l0) * 0.8), dm); m.receiveShadow = true; S.root.add(m); }
  }
  S.upd.push((dt2, time) => { if (S.poolTex) S.poolTex.offset.set(Math.sin(time * 0.5) * 0.03, time * 0.03); });
}

// ---------- spray particles (rocks + the crashing-wave hazard) ----------
function scSea_spray(S) {
  const api = S.api, N = 1600, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
  for (let i = 0; i < N; i++) pos[i * 3 + 1] = -50;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, map: api.glowTex('rgba(255,255,255,0.95)', 'rgba(235,250,255,0)'), transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; S.root.add(pts);
  let next = 0;
  S.burst = (x, y, z, nx, nz, n, up, out, spread) => {
    for (let k = 0; k < n; k++) {
      const i = next; next = (next + 1) % N;
      pos[i * 3] = x + (Math.random() - 0.5) * spread; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z + (Math.random() - 0.5) * spread;
      const o = out * (0.4 + Math.random() * 0.8);
      vel[i * 3] = nx * o + (Math.random() - 0.5) * 3; vel[i * 3 + 1] = up * (0.6 + Math.random() * 0.6); vel[i * 3 + 2] = nz * o + (Math.random() - 0.5) * 3;
      life[i] = 2.5;
    }
  };
  const spots = S.spraySpots || [];
  spots.forEach((s, i) => { s.ph = i * 1.37; s.per = 4 + (i % 3) * 1.3; });
  S.upd.push((dt, time) => {
    dt = Math.min(dt, 0.05);
    for (const s of spots) {
      const ph = (time + s.ph) % s.per;
      if (ph < s.prev) S.burst(s.x, s.y, s.z, -s.nx, -s.nz, Math.round(36 * s.k), 9 * s.k + 3, 2.5, 3);
      s.prev = ph;
    }
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt; vel[i * 3 + 1] -= 9.8 * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      if (life[i] <= 0 || pos[i * 3 + 1] < scSea_SEA - 1.5) { life[i] = 0; pos[i * 3 + 1] = -50; }
    }
    g.attributes.position.needsUpdate = true;
  });
}

// ---------- the crashing-wave hazard at the cove seawall ----------
function scSea_waveHazard(S) {
  const t = scSea_WAVE_T, p = scSea_at(t, 0), rx = -p.s.dz, rz = p.s.dx;   // right = seaward
  const PER = 7.0, RISE = 1.4, HIT0 = 1.45, HIT1 = 2.35;
  // breaking wave: a curling profile extruded along the seawall, rising and rolling in, then bursting over the road
  const prof = [[14, -9], [8, -2], [5, 0.3], [2.6, 1.8], [1.0, 3.1], [0, 4.0], [-1.2, 4.35], [-2.2, 3.9], [-2.7, 3.1], [-2.5, 2.4]];
  const LEN = 46, NS = 16, pos = [], col = [], idx = [], cA = new THREE.Color(0x2fb8c0), cB = new THREE.Color(0x7ff0e8), cF = new THREE.Color(0xffffff), tc = new THREE.Color();
  for (let i = 0; i <= NS; i++) {
    const x = -LEN / 2 + LEN * i / NS, wob = Math.sin(i * 0.9) * 0.25 + 1, edge = Math.sin(Math.PI * i / NS);
    for (let j = 0; j < prof.length; j++) {
      const [pz, py] = prof[j], hk = j >= 5 ? 1 : 0.35 + 0.65 * edge;
      pos.push(x, py * hk * wob, pz);
      const u = j / (prof.length - 1);
      tc.copy(cA).lerp(cB, Math.min(1, u * 2)); if (j >= 5) tc.lerp(cF, 0.6 + 0.4 * (j - 5) / 4);
      col.push(tc.r, tc.g, tc.b);
      if (i < NS && j < prof.length - 1) { const a = i * prof.length + j, b = a + prof.length; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
  }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  wg.setIndex(idx); wg.computeVertexNormals();
  const wm = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0x0d4a55, emissiveIntensity: 0.3, roughness: 0.15, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const wave = new THREE.Mesh(wg, wm); wave.rotation.y = Math.atan2(rx, rz); S.root.add(wave);
  // foam washing over the road after the crash
  const fc = S.api.canvas(128, 128), fg = fc.getContext('2d');
  for (let i = 0; i < 90; i++) {
    const x = Math.random() * 128, y = Math.random() * 128, r = 4 + Math.random() * 12;
    const gr = fg.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(220,250,255,0)');
    fg.fillStyle = gr; fg.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const foamM = S.api.polyOff(new THREE.MeshStandardMaterial({ map: S.api.tex(fc), transparent: true, opacity: 0, depthWrite: false, roughness: 0.2 }), 6);
  const foam = new THREE.Mesh(S.api.strip(t - 0.016, t + 0.016, -6, 12.5, 0.09, 24, 9), foamM); S.root.add(foam);
  S.clock = 0; S.lastF = 0; S.waveD = 99;
  const ph = () => S.clock % PER;
  S.upd.push((dt, time) => {
    S.clock += Math.min(dt, 0.1);
    const f = ph();
    let d, sy, crest, op;
    if (f < RISE) {           // the swell rises behind the seawall
      const k = scSea_sm(0, RISE, f);
      d = 30 - 14 * k; sy = 0.45 + 0.85 * k; crest = -1.2 + k * (p.y + 3.7); op = 0.9;
    } else if (f < HIT1) {    // ...and rolls over the road, collapsing
      const u = (f - RISE) / (HIT1 - RISE);
      d = 16 - 24 * u; sy = 1.3 - 0.8 * u; crest = p.y + 3.7 - 3.0 * u; op = 0.9 * Math.pow(1 - u, 0.7);
    } else { d = 99; sy = 0.4; crest = -5; op = 0; }
    S.waveD = (f >= HIT0 && f <= HIT1) ? d : 99;
    wave.position.set(p.x + rx * d, crest - 4 * sy, p.z + rz * d);
    wave.scale.set(1, sy, 0.9);
    wm.opacity = op; wave.visible = op > 0.02;
    foamM.opacity = f < RISE + 0.3 ? 0 : 0.75 * Math.max(0, 1 - (f - RISE - 0.3) / 2.6);
    foamM.map.offset.y = -f * 0.05;
    if (f >= RISE && S.lastF < RISE) {
      for (let j = -5; j <= 5; j++) {
        const sx = p.x + p.s.dx * j * 4 + rx * 14, sz = p.z + p.s.dz * j * 4 + rz * 14;
        S.burst(sx, p.y + 1.2, sz, -rx, -rz, 55, 10, 10, 4);
      }
    }
    S.lastF = f;
  });
  S.step = (dt, cars, fx) => {
    const d = S.waveD; if (d > 50) return;
    for (const c of cars) {
      if (c.finished) continue;
      const q = trackQuery(c.x, c.z);
      // the wash front sweeps from the seawall across to the centre line; the left lane stays dry
      if (scSea_dt(q.t, t) * TRACK.length > 21 || q.lateral < -3 || q.lateral < d - 5 || q.lateral > d + 6 || c.y > p.y + 4) continue;
      fx.hit(c, { stun: 0.5, push: 9, nx: -rx, nz: -rz, keep: 0.6, label: 'WAVE!', color: '#7fe8ff', cooldown: 2.0 });
    }
  };
  S.reset = () => { S.clock = 0; S.lastF = 0; S.waveD = 99; };
}

// ---------- sea life & boats: sailboats, a ship, surfers, dolphins, gulls ----------
function scSea_boats(S) {
  const R = S.rnd;
  const parts = [[new THREE.CylinderGeometry(0.01, 1.1, 6, 8, 1), 0xf8f8f8, scSea_m4(0, 0.4, 0, 0, new THREE.Vector3(1, 1, 0.55), Math.PI / 2)],
    [new THREE.BoxGeometry(1.6, 0.6, 3.2), 0xf0f0f0, scSea_m4(0, 0.25, -1.4, 0, 1)],
    [new THREE.BoxGeometry(1.65, 0.12, 6.0), 0x1f5f9f, scSea_m4(0, 0.05, -0.2, 0, 1)],
    [new THREE.CylinderGeometry(0.07, 0.07, 9, 5), 0xdddddd, scSea_m4(0, 5, 0.2, 0, 1)]];
  const sail = new THREE.BufferGeometry(); sail.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0.3, 0, 9.2, 0.3, 0, 1, -3.4], 3)); sail.computeVertexNormals();
  const jib = new THREE.BufferGeometry(); jib.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0.5, 0, 8.4, 0.4, 0, 1, 3.2], 3)); jib.computeVertexNormals();
  parts.push([sail, 0xffffff, null], [jib, 0xffe8d8, null]);
  const g = scSea_merge(parts);
  const boats = [], mats = [], cols = [];
  const tints = [0xffffff, 0xfff0e0, 0xe0f0ff, 0xffffff, 0xffe0e0, 0xffffff];
  for (let i = 0; i < 6; i++) {
    const a0 = R() * 6.28, rr = (i < 3 ? 170 : 330) + R() * 220;
    boats.push({ cx: 60 + Math.cos(i * 1.3) * 40, cz: 485 + R() * 40, r: rr, a: a0, w: (R() < 0.5 ? 1 : -1) * (0.008 + R() * 0.008), sc: 1 + R() * 0.5 });
    mats.push(new THREE.Matrix4()); cols.push(new THREE.Color(tints[i]));
  }
  const im = scSea_inst(S, g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }), mats, cols, false);
  im.frustumCulled = false;
  // cargo ship on the horizon
  const sp = [[new THREE.BoxGeometry(14, 6, 110), 0x24344c, scSea_m4(0, 1, 0, 0, 1)], [new THREE.BoxGeometry(14.2, 1.2, 110.5), 0xa83228, scSea_m4(0, -1.6, 0, 0, 1)],
    [new THREE.BoxGeometry(12, 10, 14), 0xf2f2f2, scSea_m4(0, 9, -42, 0, 1)], [new THREE.CylinderGeometry(1.8, 2, 7, 10), 0xd04a2a, scSea_m4(0, 17, -46, 0, 1)]];
  const cc = [0xd85a2a, 0x2f7fc0, 0x3a9a5a, 0xe8b030, 0x8a3a8a, 0xc0c0c0];
  for (let k = 0; k < 18; k++) sp.push([new THREE.BoxGeometry(12, 2.6, 12), cc[k % 6], scSea_m4(0, 5.3 + (k % 3) * 2.6, -26 + Math.floor(k / 3) * 13, 0, 1)]);
  const ship = new THREE.Mesh(scSea_merge(sp), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  ship.position.set(-300, 0, 820); ship.rotation.y = Math.PI / 2; S.root.add(ship);
  const M = new THREE.Matrix4();
  S.upd.push((dt, time) => {
    for (let i = 0; i < boats.length; i++) {
      const b = boats[i], a = b.a + time * b.w, x = b.cx + Math.cos(a) * b.r, z = b.cz + Math.sin(a) * b.r * 0.35;
      const hd = Math.atan2(-Math.sin(a) * b.w, Math.cos(a) * b.w * 0.35);
      M.copy(scSea_m4(x, scSea_SEA + Math.sin(time * 1.3 + i) * 0.25, z, hd, b.sc, Math.sin(time * 0.9 + i) * 0.05, 0, 0.12 * Math.sign(b.w) + Math.sin(time * 1.1 + i * 2) * 0.04));
      im.setMatrixAt(i, M);
    }
    im.instanceMatrix.needsUpdate = true;
    ship.position.x = -420 + ((time * 2.2) % 840);
    ship.position.y = Math.sin(time * 0.5) * 0.2;
  });
}
function scSea_surfers(S) {
  // waves roll in towards the beach straight; a surfer rides each one sideways
  const waveG = new THREE.CylinderGeometry(1.4, 1.4, 30, 12, 1, true, 0, Math.PI).toNonIndexed(); waveG.rotateZ(Math.PI / 2);
  const wp = waveG.attributes.position, wc = new Float32Array(wp.count * 3), foam = new THREE.Color(0xffffff), aq = new THREE.Color(0x48d8d0);
  for (let i = 0; i < wp.count; i++) {
    const c = wp.getY(i) > 1.0 ? foam : aq; wc[i * 3] = c.r; wc[i * 3 + 1] = c.g; wc[i * 3 + 2] = c.b;
    const e = Math.pow(Math.sin(Math.PI * (wp.getX(i) / 30 + 0.5)), 0.6);   // taper the ends into the sea
    wp.setY(i, wp.getY(i) * e); wp.setZ(i, wp.getZ(i) * (0.4 + 0.6 * e));
  }
  waveG.computeVertexNormals();
  waveG.setAttribute('color', new THREE.BufferAttribute(wc, 3));
  const figure = scSea_merge([
    [new THREE.SphereGeometry(1, 10, 5), 0xffd23a, scSea_m4(0, 0.06, 0, 0, new THREE.Vector3(0.32, 0.06, 1.15))],
    [new THREE.BoxGeometry(0.16, 0.7, 0.16), 0xc88a5a, scSea_m4(0.0, 0.45, -0.25, 0, 1, 0.3)],
    [new THREE.BoxGeometry(0.16, 0.7, 0.16), 0xc88a5a, scSea_m4(0.0, 0.45, 0.25, 0, 1, -0.3)],
    [new THREE.BoxGeometry(0.34, 0.3, 0.42), 0x2f6fd0, scSea_m4(0, 0.88, 0, 0, 1)],
    [new THREE.BoxGeometry(0.3, 0.6, 0.36), 0x1a1a1a, scSea_m4(0.05, 1.3, 0, 0, 1, 0, -0.2)],
    [new THREE.SphereGeometry(0.15, 7, 5), 0xc88a5a, scSea_m4(0.1, 1.75, 0, 0, 1)],
    [new THREE.BoxGeometry(0.1, 0.1, 1.3), 0xc88a5a, scSea_m4(0.05, 1.45, 0, 0, 1)]]);
  const n = 3, wm = [], fm = [];
  for (let i = 0; i < n; i++) { wm.push(new THREE.Matrix4()); fm.push(new THREE.Matrix4()); }
  const waves = scSea_inst(S, waveG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.2, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }), wm, null, false);
  const figs = scSea_inst(S, figure, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), fm, null, false);
  waves.frustumCulled = false; figs.frustumCulled = false;
  const lane = [{ t: 0.02, per: 13, ph: 0 }, { t: 0.075, per: 11, ph: 4 }, { t: 0.13, per: 14, ph: 8 }];
  const M = new THREE.Matrix4();
  S.upd.push((dt, time) => {
    for (let i = 0; i < n; i++) {
      const L = lane[i], f = ((time + L.ph) % L.per) / L.per, p = scSea_at(L.t, 0), rx = -p.s.dz, rz = p.s.dx;
      const d = 150 - f * 90, k = Math.sin(Math.PI * Math.min(1, f * 1.25));
      const x = p.x + rx * d, z = p.z + rz * d, yaw = Math.atan2(p.s.dx, p.s.dz);
      M.copy(scSea_m4(x, scSea_SEA - 1.4 + k * 1.2, z, yaw - Math.PI / 2, new THREE.Vector3(1, 0.5 + k * 0.6, 1)));
      waves.setMatrixAt(i, M);
      const side = Math.sin(time * 0.45 + i * 2) * 11;
      const sx = x + p.s.dx * side - rx * 1.2, sz = z + p.s.dz * side - rz * 1.2;
      M.copy(scSea_m4(sx, scSea_SEA - 0.2 + k * 1.1, sz, yaw + Math.cos(time * 0.45 + i * 2) * 0.5, 1, 0, 0, -0.35 + Math.sin(time * 1.3 + i) * 0.12));
      figs.setMatrixAt(i, M);
    }
    waves.instanceMatrix.needsUpdate = true; figs.instanceMatrix.needsUpdate = true;
  });
}
function scSea_dolphins(S) {
  const g = scSea_merge([
    [new THREE.SphereGeometry(1, 12, 8), 0x6a8aa8, scSea_m4(0, 0, 0, 0, new THREE.Vector3(0.45, 0.42, 1.6))],
    [new THREE.SphereGeometry(1, 10, 6), 0xd8e4ee, scSea_m4(0, -0.14, 0.05, 0, new THREE.Vector3(0.35, 0.3, 1.3))],
    [new THREE.ConeGeometry(0.3, 0.8, 4), 0x5a7a98, scSea_m4(0, 0.5, -0.1, 0, new THREE.Vector3(0.3, 1, 1), -0.5)],
    [new THREE.ConeGeometry(0.12, 0.5, 6), 0x6a8aa8, scSea_m4(0, -0.05, 1.75, 0, 1, Math.PI / 2)],
    [new THREE.BoxGeometry(1.2, 0.06, 0.4), 0x5a7a98, scSea_m4(0, 0, -1.65, 0, 1)]]);
  const D = [], mats = [];
  for (let i = 0; i < 4; i++) { const t = [0.05, 0.12, 0.30, 0.90][i], p = scSea_at(t, [95, 80, 120, 85][i]); D.push({ x: p.x, z: p.z, dx: p.s.dx, dz: p.s.dz, ph: i * 1.9, per: 5 + i * 0.7 }); mats.push(new THREE.Matrix4()); }
  const im = scSea_inst(S, g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35 }), mats, null, false); im.frustumCulled = false;
  const M = new THREE.Matrix4();
  S.upd.push((dt, time) => {
    for (let i = 0; i < D.length; i++) {
      const d = D[i], c = (time + d.ph) / d.per, f = c % 1, cyc = Math.floor(c), JMP = 0.28;
      const off = ((cyc * 37) % 30) - 15;
      if (f > JMP) { M.makeTranslation(d.x, -20, d.z); im.setMatrixAt(i, M); continue; }
      const u = f / JMP, along = off + (u - 0.5) * 14, y = scSea_SEA - 1 + Math.sin(Math.PI * u) * 3.2;
      const pitch = Math.cos(Math.PI * u) * 0.9;
      M.copy(scSea_m4(d.x + d.dx * along, y, d.z + d.dz * along, Math.atan2(d.dx, d.dz), 1, -pitch));
      im.setMatrixAt(i, M);
    }
    im.instanceMatrix.needsUpdate = true;
  });
}
function scSea_gulls(S) {
  const body = scSea_merge([[new THREE.SphereGeometry(1, 8, 5), 0xf6f6f6, scSea_m4(0, 0, 0, 0, new THREE.Vector3(0.16, 0.15, 0.5))],
    [new THREE.ConeGeometry(0.05, 0.18, 4), 0xf0b020, scSea_m4(0, 0, 0.56, 0, 1, Math.PI / 2)],
    [new THREE.BoxGeometry(0.22, 0.03, 0.18), 0xe0e0e0, scSea_m4(0, 0, -0.5, 0, 1)]]);
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.2, 0, 0, -0.18, 0.7, 0.05, 0.12, 0.7, 0.05, 0.12, 0, 0, -0.18, 0.75, 0.05, -0.12,
    0.7, 0.05, 0.12, 0.75, 0.05, -0.12, 1.3, -0.12, -0.15], 3));
  const wc = []; for (let i = 0; i < 9; i++) { const c = i >= 6 ? 0.25 : 0.95; wc.push(c, c, c); }
  wing.setAttribute('color', new THREE.Float32BufferAttribute(wc, 3)); wing.computeVertexNormals();
  const centers = [];
  const lh = S.lighthouse, pe = S.pierEnd;
  if (lh) centers.push([lh.x, lh.y + 8, lh.z]);
  if (pe) centers.push([pe.x, 14, pe.z]);
  for (const t of [0.02, 0.09, 0.2, 0.75, 0.95]) { const p = scSea_at(t, 30); centers.push([p.x, 16, p.z]); }
  const G = [], bm = [], wmats = [];
  for (let i = 0; i < 18; i++) {
    const c = centers[i % centers.length];
    G.push({ c, r: 10 + S.rnd() * 18, w: (S.rnd() < 0.5 ? 1 : -1) * (0.35 + S.rnd() * 0.3), a: S.rnd() * 6.28, h: S.rnd() * 8, ph: S.rnd() * 6 });
    bm.push(new THREE.Matrix4()); wmats.push(new THREE.Matrix4(), new THREE.Matrix4());
  }
  const bim = scSea_inst(S, body, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), bm, null, false);
  const wim = scSea_inst(S, wing, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide }), wmats, null, false);
  bim.frustumCulled = false; wim.frustumCulled = false;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), SC = new THREE.Vector3(1, 1, 1), SCm = new THREE.Vector3(-1, 1, 1);
  const base = new THREE.Matrix4(), loc = new THREE.Matrix4();
  S.upd.push((dt, time) => {
    for (let i = 0; i < G.length; i++) {
      const g = G[i], a = g.a + time * g.w, x = g.c[0] + Math.cos(a) * g.r, z = g.c[2] + Math.sin(a) * g.r, y = g.c[1] + g.h + Math.sin(time * 0.7 + g.ph) * 1.5;
      const hd = Math.atan2(-Math.sin(a) * g.w, Math.cos(a) * g.w);
      E.set(0, hd, -Math.sign(g.w) * 0.3); Q.setFromEuler(E); P.set(x, y, z);
      base.compose(P, Q, SC); bim.setMatrixAt(i, base);
      const flap = Math.sin(time * 7 + g.ph) * 0.55 * (0.5 + 0.5 * Math.sin(time * 0.6 + g.ph));
      loc.makeRotationZ(flap); M.multiplyMatrices(base, loc); wim.setMatrixAt(i * 2, M);
      loc.makeRotationZ(-flap); loc.scale(SCm); M.multiplyMatrices(base, loc); wim.setMatrixAt(i * 2 + 1, M);
    }
    bim.instanceMatrix.needsUpdate = true; wim.instanceMatrix.needsUpdate = true;
  });
}

// ---------- sky: puffy clouds ----------
function scSea_clouds(S) {
  const c = S.api.canvas(256, 128), g = c.getContext('2d');
  for (let i = 0; i < 16; i++) {
    const x = 40 + Math.random() * 176, y = 50 + Math.random() * 40, r = 18 + Math.random() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(250,252,255,0.8)'); gr.addColorStop(1, 'rgba(240,246,252,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const cl = [];
  for (let i = 0; i < 7; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.92, fog: false, depthWrite: false }));
    const a = i / 7 * 6.28 + 0.3, r = 700 + (i % 3) * 120;
    sp.position.set(Math.cos(a) * r, 170 + (i % 4) * 35, Math.sin(a) * r); sp.scale.set(300 + (i % 3) * 80, 120 + (i % 2) * 40, 1);
    sp.renderOrder = -8; S.root.add(sp); cl.push({ sp, a, r });
  }
  S.upd.push((dt, time, f) => { for (const o of cl) { const a = o.a + time * 0.004; o.sp.position.x = (f ? f.x : 0) + Math.cos(a) * o.r; o.sp.position.z = (f ? f.z : 0) + Math.sin(a) * o.r; } });
}

// ---------- start arch: two giant surfboards and a banner ----------
function scSea_arch(S) {
  const p = scSea_at(0.006, 0), yaw = Math.atan2(p.s.dx, p.s.dz), parts = [];
  const board = (sx, col, stripe) => {
    parts.push([new THREE.SphereGeometry(1, 16, 10), col, scSea_m4(sx, 6.5, 0, 0, new THREE.Vector3(1.5, 6.8, 0.35))]);
    parts.push([new THREE.SphereGeometry(1, 16, 10), stripe, scSea_m4(sx, 6.5, 0, 0, new THREE.Vector3(0.35, 6.75, 0.37))]);
  };
  board(-14.8, 0xff6a3a, 0xffffff); board(14.8, 0x2fb8d8, 0xffffff);
  parts.push([new THREE.BoxGeometry(28.2, 0.3, 0.3), 0x8a6a48, scSea_m4(0, 11.4, 0, 0, 1)], [new THREE.BoxGeometry(28.2, 0.3, 0.3), 0x8a6a48, scSea_m4(0, 8.2, 0, 0, 1)]);
  const m = new THREE.Mesh(scSea_merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
  m.position.set(p.x, p.y, p.z); m.rotation.y = yaw + Math.PI; m.castShadow = true; S.root.add(m);
  const c = S.api.canvas(512, 96), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 0); gr.addColorStop(0, '#16a0d8'); gr.addColorStop(1, '#3fe0c0');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 96);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  for (let x = 0; x < 512; x += 32) { g.beginPath(); g.arc(x + 16, 96, 16, Math.PI, 0); g.fill(); }
  g.fillStyle = '#fff8e0'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SEASHORE', 256, 44);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.2), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8 }));
  ban.position.set(p.x, p.y + 9.8, p.z); ban.rotation.y = yaw + Math.PI; S.root.add(ban);
  for (const sx of [-14.8, 14.8]) S.col.push({ kind: 'circle', x: p.x - p.s.dz * sx, z: p.z + p.s.dx * sx, r: 1.4, top: p.y + 13 });
}

// ---------- crashables (v6.7 follow-up): roadside props every car can crash through ----------
// With nitro: smashed at full speed, +50 for the player, a type-specific burst and a smash cue. Without nitro: it still
// breaks (never blocks the road) but the car keeps only 60% of its speed and scores nothing. Rivals follow the same rules.
// A broken prop re-forms at its spot >= 12 s later, once the player is > 120 m away and not about to see it (next 260 m).
// kinds: [{ name, n, R, geo, col (label colour), burst(D, c, vx, vz) }]; D = debris API (chunk/ball/ring/board/puff)
function scSea_crashEngine(S, kinds, opt) {
  const api = S.api, L = TRACK.length, R = scSea_rng(opt.seed || 7);
  // --- where a crashable may stand ---
  const crestsT = ((api.layout && api.layout.crests) || []).map((c) => c[0]);
  const obstQ = api.obstacles.map((o) => trackQuery(o.x, o.z));
  // standard obstacles: never within 15 m; within 30 m only on the obstacle's own side (the other half stays clear)
  const sideAt = (t) => {
    let sd = 2;
    for (const o of obstQ) {
      const d = scSea_dt(o.t, t) * L; if (d < 15) return 0;
      if (d < 30) { const os = o.lateral < 0 ? -1 : 1; if (sd === 2) sd = os; else if (sd !== os) return 0; }
    }
    return sd;
  };
  const blind = (t) => { // can a driver (eye ~2.6 m up) see the top of a 2 m prop at t from 35, 55 and 80 m back?
    const ty = trackSample(t).y + 2.0;
    for (const d of [35, 55, 80]) {
      const t0 = t - d / L, ey = trackSample(t0).y + 2.6;
      for (let k = 1; k < d / 3; k++) { const u = k * 3 / d, ry = trackSample(t0 + u * d / L).y; if (ry > ey + (ty - ey) * u) return true; }
    }
    return false;
  };
  const valid = (t) => {
    t -= Math.floor(t);
    if (t < 0.06 || t > 0.955) return false;                                            // start grid / finish
    for (const c of crestsT) if (t > c - 0.02 && t < c + 0.045) return false;           // take-off, crest, landing
    for (const z of api.zones) if ((!opt.zoneTypes || opt.zoneTypes.includes(z.type)) && t > z.t0 - 0.012 && t < z.t1 + 0.006) return false; // pads, hazards
    if (opt.avoid) for (const a of opt.avoid) if (scSea_dt(a[0], t) * L < a[1]) return false;
    return !blind(t);
  };
  const total = kinds.reduce((a, k) => a + k.n, 0), order = [];
  kinds.forEach((k, ki) => { for (let i = 0; i < k.n; i++) order.push(ki); });
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const tmp = order[i]; order[i] = order[j]; order[j] = tmp; }
  // spread over the lap; >= 45 m apart, so there is only ever one crashable (on one side) in a stretch of road
  const NS = Math.round(L / 2), vt = [];
  for (let i = 0; i < NS; i++) if (sideAt(i / NS) && valid(i / NS)) vt.push(i / NS);
  const spots = [];
  for (let i = 0; i < total; i++) {
    const base = 0.065 + (i + 0.5) * (0.885 / total);
    let best = -1, bd = 1e9;
    for (const t of vt) {
      const d = scSea_dt(t, base); if (d >= bd) continue;
      if (spots.some((s) => scSea_dt(s, t) * L < 45)) continue;
      best = t; bd = d;
    }
    if (best >= 0) spots.push(best);
  }
  spots.sort((a, b) => a - b);
  const ims = kinds.map((k) => {
    const im = new THREE.InstancedMesh(k.geo, k.mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.05, emissive: 0xffffff, emissiveIntensity: opt.glow || 0.06 }), k.n);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = k.n;
    S.root.add(im); return im;
  });
  const crs = [], used = kinds.map(() => 0), HW = TRACK.halfWidth;
  const snowAt = (t) => api.zones.some((z) => z.type === 'snow' && t > z.t0 - 0.006 && t < z.t1 + 0.006);
  const pool = order.slice();
  spots.forEach((t) => {
    let j = pool.findIndex((ki) => !(kinds[ki].avoidSnow && snowAt(t))); if (j < 0) j = 0;   // e.g. no white snowman on white snow
    const ki = pool.splice(j, 1)[0]; if (ki == null || used[ki] >= kinds[ki].n) return;
    const k = kinds[ki], so = sideAt(t), sd = so === 2 ? (R() < 0.5 ? -1 : 1) : so, lat = sd * Math.min(HW - k.R - 2.5, 3.4 + R() * 3.2), p = scSea_at(t, lat);
    crs.push({ kind: ki, idx: used[ki]++, R: k.R, t, lat, x: p.x, y: p.y + 0.03, z: p.z, yaw: Math.atan2(p.s.dx, p.s.dz) + (R() - 0.5) * 0.6, active: true, timer: 0, grow: 1 });
  });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const draw = (c) => {
    const s = c.active ? (c.grow < 1 ? 0.2 + 0.8 * scSea_sm(0, 1, c.grow) : 1) : 0;
    Q.setFromAxisAngle(UP, c.yaw); M.compose(V.set(c.x, c.active ? c.y : -500, c.z), Q, SC.set(s, s, s));
    ims[c.kind].setMatrixAt(c.idx, M); ims[c.kind].instanceMatrix.needsUpdate = true;
  };
  kinds.forEach((k, ki) => { for (let i = used[ki]; i < k.n; i++) { ims[ki].setMatrixAt(i, M.makeScale(0, 0, 0)); } });
  crs.forEach(draw);

  // --- debris pools: chunks (boxes), balls, rings, boards (one InstancedMesh each) + coloured puff particles ---
  const pools = {};
  const mkPool = (name, geo, n, colorBaked) => {
    const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: !!colorBaked, roughness: 0.55 }), n);
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = true;
    const ps = []; for (let i = 0; i < n; i++) { ps.push({ life: 0 }); im.setMatrixAt(i, M.makeScale(0, 0, 0)); im.setColorAt(i, new THREE.Color(0xffffff)); }
    S.root.add(im); pools[name] = { im, ps, next: 0, live: 0 };
  };
  mkPool('chunk', new THREE.BoxGeometry(1, 1, 1), 140, false);
  mkPool('ball', opt.ballGeo, 36, true);
  mkPool('ring', opt.ringGeo, 24, true);
  mkPool('board', opt.boardGeo, 24, false);
  const tc = new THREE.Color();
  const spawn = (pool, x, y, z, gy, vx, vz, col, sx, sy, sz, spd, up, bounce) => {
    const P = pools[pool], i = P.next, d = P.ps[i]; P.next = (i + 1) % P.ps.length;
    const a = R() * 6.283, v = spd * (0.35 + R() * 0.8);
    Object.assign(d, { life: 2.6 + R() * 1.4, x, y, z, gy, vx: vx + Math.cos(a) * v, vz: vz + Math.sin(a) * v, vy: up * (0.5 + R() * 0.8),
      rx: R() * 6, ry: R() * 6, rz: R() * 6, wx: (R() - 0.5) * 16, wy: (R() - 0.5) * 10, wz: (R() - 0.5) * 16, sx, sy, sz, h: Math.min(sx, sy, sz) * 0.5, bounce: bounce || 0.35 });
    P.im.setColorAt(i, tc.set(col == null ? 0xffffff : col)); P.im.instanceColor.needsUpdate = true;
  };
  const PN = 700, pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pv = [];
  for (let i = 0; i < PN; i++) { pPos[i * 3 + 1] = -500; pv.push({ life: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 0 }); }
  const pG = new THREE.BufferGeometry(); pG.setAttribute('position', new THREE.BufferAttribute(pPos, 3)); pG.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
  const pts = new THREE.Points(pG, new THREE.PointsMaterial({ size: opt.puffSize || 0.7, vertexColors: true, map: api.glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), transparent: true, depthWrite: false }));
  pts.frustumCulled = false; S.root.add(pts);
  let pNext = 0;
  const puff = (x, y, z, n, cols, spd, up, grav, drag, vx, vz) => {
    for (let k = 0; k < n; k++) {
      const i = pNext, d = pv[i]; pNext = (i + 1) % PN;
      const a = R() * 6.283, v = spd * R();
      d.life = 0.9 + R() * 1.1; d.vx = (vx || 0) * 0.4 + Math.cos(a) * v; d.vz = (vz || 0) * 0.4 + Math.sin(a) * v; d.vy = up * (0.3 + R()); d.g = grav; d.drag = drag || 0;
      pPos[i * 3] = x + (R() - 0.5) * 1.2; pPos[i * 3 + 1] = y + R() * 1.2; pPos[i * 3 + 2] = z + (R() - 0.5) * 1.2;
      tc.set(cols[k % cols.length]); pCol[i * 3] = tc.r; pCol[i * 3 + 1] = tc.g; pCol[i * 3 + 2] = tc.b;
    }
    pG.attributes.color.needsUpdate = true;
  };
  const D = { spawn, puff, R };
  const E = new THREE.Euler();
  const stepDebris = (dt) => {
    for (const name in pools) {
      const P = pools[name]; let any = false;
      for (let i = 0; i < P.ps.length; i++) {
        const d = P.ps[i]; if (d.life <= 0) continue;
        any = true; d.life -= dt; d.vy -= 17 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        if (d.y < d.gy + d.h) { d.y = d.gy + d.h; if (d.vy < 0) d.vy = -d.vy * d.bounce; d.vx *= 0.72; d.vz *= 0.72; d.wx *= 0.6; d.wy *= 0.6; d.wz *= 0.6; if (Math.abs(d.vy) < 1) d.vy = 0; }
        d.rx += d.wx * dt; d.ry += d.wy * dt; d.rz += d.wz * dt;
        const k = d.life < 0.5 ? Math.max(0, d.life / 0.5) : 1;
        E.set(d.rx, d.ry, d.rz); Q.setFromEuler(E);
        P.im.setMatrixAt(i, M.compose(V.set(d.x, d.y, d.z), Q, SC.set(d.sx * k, d.sy * k, d.sz * k)));
        if (d.life <= 0) P.im.setMatrixAt(i, M.makeScale(0, 0, 0));
      }
      if (any || P.live) P.im.instanceMatrix.needsUpdate = true;
      P.live = any;
    }
    let anyP = false;
    for (let i = 0; i < PN; i++) {
      const d = pv[i]; if (d.life <= 0) continue;
      anyP = true; d.life -= dt; const dr = Math.max(0, 1 - d.drag * dt);
      d.vx *= dr; d.vz *= dr; d.vy = d.vy * dr - d.g * dt;
      pPos[i * 3] += d.vx * dt; pPos[i * 3 + 1] += d.vy * dt; pPos[i * 3 + 2] += d.vz * dt;
      if (d.life <= 0) pPos[i * 3 + 1] = -500;
    }
    if (anyP || S.crPLive) pG.attributes.position.needsUpdate = true;
    S.crPLive = anyP;
  };

  // --- crash detection (race steps) ---
  let toastT = 0, player = null;
  const smash = (c, car, nitro) => {
    c.active = false; c.timer = 0; draw(c);
    kinds[c.kind].burst(D, c, car.vx * (nitro ? 0.75 : 0.45), car.vz * (nitro ? 0.75 : 0.45), nitro);
  };
  S.crStep = (dt, cars, fx) => {
    toastT -= dt; player = fx.player || player;
    for (const c of crs) {
      if (!c.active || c.grow < 1) continue;
      for (const car of cars) {
        if (!car || car.finished || car.ghostT > 0 || car.held) continue;
        const dx = car.x - c.x, dz = car.z - c.z, r = c.R + 1.3;
        if (dx * dx + dz * dz > r * r || Math.abs(car.y - c.y) > 3.5) continue;
        const nitro = car.nitroT > 0, k = kinds[c.kind];
        smash(c, car, nitro);
        const near = car.isPlayer || (player && Math.hypot(player.x - c.x, player.z - c.z) < 70);
        if (near) fx.cue(opt.cue + (nitro ? 'Smash' : 'Bump') + c.kind);
        if (nitro) { if (car.isPlayer) fx.score(car, 50, 'SMASHED ' + k.name, k.col); }
        else {
          car.vx *= 0.6; car.vz *= 0.6; car.speed = car.vx * Math.sin(car.angle) + car.vz * Math.cos(car.angle);
          if (car.isPlayer && toastT <= 0) { toastT = 5; fx.toast(car, 'CRASHED ' + k.name + ' - hit it with nitro for +50', k.col); }
        }
        break;
      }
    }
  };
  // --- re-forming + debris (every frame) ---
  S.upd.push((dt, time, focus) => {
    dt = Math.min(dt, 0.05);
    const P = player || focus; let pq = null;
    for (const c of crs) {
      if (c.active) { if (c.grow < 1) { c.grow = Math.min(1, c.grow + dt * 1.5); draw(c); } continue; }
      c.timer += dt;
      if (c.timer < 12) continue;
      if (P) {
        if (Math.hypot(P.x - c.x, P.z - c.z) < 120) continue;
        pq = pq || trackQuery(P.x, P.z);
        const ahead = ((c.t - pq.t) % 1 + 1) % 1 * L;
        if (ahead < 260) continue;
      }
      c.active = true; c.grow = 0; draw(c);
    }
    stepDebris(dt);
  });
  S.crReset = () => {
    for (const c of crs) { c.active = true; c.timer = 0; c.grow = 1; draw(c); }
    for (const name in pools) { const P = pools[name]; for (let i = 0; i < P.ps.length; i++) { P.ps[i].life = 0; P.im.setMatrixAt(i, M.makeScale(0, 0, 0)); } P.im.instanceMatrix.needsUpdate = true; }
    for (let i = 0; i < PN; i++) { pv[i].life = 0; pPos[i * 3 + 1] = -500; } pG.attributes.position.needsUpdate = true;
    toastT = 0;
  };
  S.crs = crs;
  return crs;
}

// per-triangle colour helpers for vertex-coloured props (geometry must be non-indexed)
function scSea_triCF(g, fn) {
  const p = g.attributes.position;
  return (i) => { const b = Math.floor(i / 3) * 3; return fn((p.getX(b) + p.getX(b + 1) + p.getX(b + 2)) / 3, (p.getY(b) + p.getY(b + 1) + p.getY(b + 2)) / 3, (p.getZ(b) + p.getZ(b + 1) + p.getZ(b + 2)) / 3); };
}
const scSea_BALLC = [0xe8402a, 0xffffff, 0x2f7fc0, 0xffd040, 0xffffff, 0x2fae6a];
function scSea_ballGeo(r) {
  const g = new THREE.SphereGeometry(r, 12, 8).toNonIndexed();
  return scSea_merge([[g, scSea_triCF(g, (x, y, z) => (Math.abs(y) > r * 0.86 ? 0xffffff : scSea_BALLC[Math.floor((Math.atan2(z, x) + Math.PI) / (2 * Math.PI) * 6) % 6])), null]]);
}
function scSea_ringGeo(r, tube) {   // life-buoy: orange with four white bands (torus in the XY plane)
  const g = new THREE.TorusGeometry(r, tube, 8, 16).toNonIndexed();
  return scSea_merge([[g, scSea_triCF(g, (x, y) => (Math.floor((Math.atan2(y, x) + Math.PI) / (Math.PI / 4)) % 2 ? 0xff6a1a : 0xf8f8f4)), null]]);
}
// ---- the six seashore crashables (local frame: origin on the road, +z = driving direction) ----
function scSea_crSandcastle() {
  const S1 = 0xead39c, S2 = 0xd8bc80, P = [];
  P.push([new THREE.CylinderGeometry(1.35, 1.6, 0.55, 14), S2, scSea_m4(0, 0.27, 0, 0, 1)]);
  P.push([new THREE.CylinderGeometry(0.62, 0.82, 1.5, 12), S1, scSea_m4(0, 1.3, 0, 0, 1)]);
  P.push([new THREE.CylinderGeometry(0.42, 0.56, 0.75, 12), S1, scSea_m4(0, 2.42, 0, 0, 1)]);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4, x = Math.cos(a) * 1.0, z = Math.sin(a) * 1.0;
    P.push([new THREE.CylinderGeometry(0.28, 0.38, 1.15, 10), S1, scSea_m4(x, 1.1, z, 0, 1)]);
    for (let j = 0; j < 4; j++) { const b = j * Math.PI / 2; P.push([new THREE.BoxGeometry(0.13, 0.16, 0.13), S2, scSea_m4(x + Math.cos(b) * 0.22, 1.74, z + Math.sin(b) * 0.22, 0, 1)]); }
  }
  for (let j = 0; j < 8; j++) { const b = j * Math.PI / 4; P.push([new THREE.BoxGeometry(0.15, 0.18, 0.15), S2, scSea_m4(Math.cos(b) * 0.38, 2.88, Math.sin(b) * 0.38, 0, 1)]); }
  P.push([new THREE.CylinderGeometry(0.025, 0.025, 1.0, 4), 0xf4f4f4, scSea_m4(0, 3.3, 0, 0, 1)]);
  P.push([new THREE.BoxGeometry(0.03, 0.3, 0.5), 0xe8302a, scSea_m4(0, 3.62, 0.25, 0, 1)]);
  P.push([new THREE.CylinderGeometry(0.3, 0.24, 0.5, 10), 0x2f8fe0, scSea_m4(1.55, 0.25, 0.75, 0, 1)]);       // bucket
  P.push([new THREE.BoxGeometry(0.22, 0.04, 0.6), 0xffc020, scSea_m4(-1.5, 0.35, 0.4, 0.6, 1, 0, 0.5)]);       // spade
  for (let k = 0; k < 5; k++) P.push([new THREE.SphereGeometry(0.1, 6, 4), k % 2 ? 0xffd8e0 : 0xffffff, scSea_m4(Math.cos(k * 1.3) * 1.25, 0.56, Math.sin(k * 1.3) * 1.25, 0, 1)]);
  return scSea_merge(P);
}
function scSea_crFlamingo() {
  const PK = 0xff7fb4, PK2 = 0xff5a9e, P = [];
  P.push([new THREE.TorusGeometry(0.95, 0.44, 10, 22), PK, scSea_m4(0, 0.45, 0, 0, 1, Math.PI / 2)]);
  const neck = new THREE.CatmullRomCurve3([[0, 0.7, 0.95], [0, 1.6, 1.15], [0, 2.4, 0.75], [0, 2.95, 0.85], [0, 3.05, 1.15]].map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  P.push([new THREE.TubeGeometry(neck, 18, 0.22, 8, false), PK, null]);
  P.push([new THREE.SphereGeometry(0.33, 12, 8), PK, scSea_m4(0, 3.05, 1.2, 0, 1)]);
  P.push([new THREE.ConeGeometry(0.14, 0.42, 8), 0xfff0e0, scSea_m4(0, 2.95, 1.58, 0, 1, Math.PI / 2 + 0.5)]);
  P.push([new THREE.ConeGeometry(0.08, 0.16, 8), 0x1a1a1a, scSea_m4(0, 2.82, 1.76, 0, 1, Math.PI / 2 + 0.5)]);
  for (const sx of [-1, 1]) {
    P.push([new THREE.SphereGeometry(0.06, 6, 4), 0x111111, scSea_m4(sx * 0.27, 3.15, 1.3, 0, 1)]);
    P.push([new THREE.SphereGeometry(1, 10, 6), PK2, scSea_m4(sx * 0.98, 0.95, -0.1, 0, new THREE.Vector3(0.16, 0.42, 0.75))]);
  }
  P.push([new THREE.ConeGeometry(0.3, 0.8, 8), PK2, scSea_m4(0, 0.95, -1.25, 0, 1, -1.1)]);
  return scSea_merge(P);
}
function scSea_crBalls() {
  const P = [], ball = scSea_ballGeo(0.46);
  const at = (x, y, z, ry) => P.push([ball, (i) => new THREE.Color().fromBufferAttribute(ball.attributes.color, i), scSea_m4(x, y, z, ry || 0, 1)]);
  for (let k = 0; k < 3; k++) { const a = k * 2.094; at(Math.cos(a) * 0.55, 0.46, Math.sin(a) * 0.55, k); }
  at(0, 1.2, 0, 1.3); at(1.3, 0.46, 0.7, 2); at(-1.2, 0.46, 0.9, 0.5);
  const can = new THREE.ConeGeometry(1.7, 0.7, 10, 1, true).toNonIndexed();
  P.push([can, (i) => (Math.floor(i / 6) % 2 ? 0xff5a3c : 0xffffff), scSea_m4(-0.5, 2.95, -0.5, 0, 1, 0.12, 0.18)]);
  P.push([new THREE.CylinderGeometry(0.05, 0.05, 3.1, 5), 0xf0f0f0, scSea_m4(-0.36, 1.5, -0.32, 0, 1, 0.12, 0.18)]);
  P.push([new THREE.SphereGeometry(0.12, 6, 4), 0xff5a3c, scSea_m4(-0.78, 3.35, -0.82, 0, 1)]);
  return scSea_merge(P);
}
function scSea_crBuoys() {
  const P = [], ring = scSea_ringGeo(0.55, 0.18), rc = (i) => new THREE.Color().fromBufferAttribute(ring.attributes.color, i);
  P.push([new THREE.CylinderGeometry(0.08, 0.1, 3.0, 6), 0xf6f6f2, scSea_m4(0, 1.5, 0, 0, 1)]);
  P.push([new THREE.BoxGeometry(0.75, 0.5, 0.06), 0xe8302a, scSea_m4(0, 2.75, 0.1, 0, 1)]);
  P.push([new THREE.BoxGeometry(0.5, 0.12, 0.07), 0xffffff, scSea_m4(0, 2.75, 0.11, 0, 1)]);
  P.push([new THREE.BoxGeometry(0.12, 0.38, 0.07), 0xffffff, scSea_m4(0, 2.75, 0.11, 0, 1)]);
  for (let k = 0; k < 4; k++) P.push([ring, rc, scSea_m4(0, 0.19 + k * 0.36, 0, k * 0.4, 1, Math.PI / 2)]);
  P.push([ring, rc, scSea_m4(0, 1.95, 0.2, 0, 1)]);
  P.push([new THREE.TorusGeometry(0.3, 0.06, 5, 12), 0xd8c088, scSea_m4(0.7, 0.07, 0.6, 0, 1, Math.PI / 2)]);   // rope coil
  return scSea_merge(P);
}
function scSea_crCrates() {
  const P = [], W1 = 0x9a6a3a, W2 = 0x6e4a28;
  const crate = (x, y, z, ry) => {
    P.push([new THREE.BoxGeometry(0.95, 0.8, 0.95), W1, scSea_m4(x, y + 0.4, z, ry, 1)]);
    P.push([new THREE.BoxGeometry(1.0, 0.12, 1.0), W2, scSea_m4(x, y + 0.12, z, ry, 1)]);
    P.push([new THREE.BoxGeometry(1.0, 0.12, 1.0), W2, scSea_m4(x, y + 0.68, z, ry, 1)]);
  };
  crate(-0.52, 0, 0, 0.05); crate(0.52, 0, 0.05, -0.08); crate(0.05, 0.8, 0.02, 0.35); crate(-0.2, 0, -1.05, 0.2);
  P.push([new THREE.BoxGeometry(1.5, 0.08, 1.2), 0x2f7a5a, scSea_m4(0.25, 1.62, 0.05, 0.3, 1, 0.08, -0.12)]);   // net
  P.push([new THREE.BoxGeometry(0.08, 0.7, 1.0), 0x2f7a5a, scSea_m4(1.02, 1.25, 0.05, 0.3, 1, 0, 0.12)]);
  for (let k = 0; k < 4; k++) P.push([new THREE.SphereGeometry(0.16, 8, 6), 0xff7a1a, scSea_m4(-0.5 + k * 0.42, 1.68, 0.62, 0, 1)]);
  P.push([new THREE.TorusGeometry(0.42, 0.08, 6, 14), 0xd8c088, scSea_m4(1.15, 0.08, -0.8, 0, 1, Math.PI / 2)]);
  P.push([new THREE.CylinderGeometry(0.03, 0.03, 2.6, 4), 0x333333, scSea_m4(-0.9, 1.3, 0.5, 0, 1, 0.3, 0.2)]);   // fishing rod
  return scSea_merge(P);
}
const scSea_BOARDC = [0xff6a3a, 0x2fb8d8, 0xffd040, 0x7ad05a, 0xff5fa8];
function scSea_crBoards() {
  const P = [], WD = 0x8a6a48;
  for (const sx of [-1.25, 1.25]) {
    P.push([new THREE.BoxGeometry(0.12, 2.1, 0.12), WD, scSea_m4(sx, 1.0, -0.45, 0, 1, 0.22)]);
    P.push([new THREE.BoxGeometry(0.12, 2.1, 0.12), WD, scSea_m4(sx, 1.0, 0.45, 0, 1, -0.22)]);
  }
  P.push([new THREE.BoxGeometry(2.7, 0.1, 0.1), WD, scSea_m4(0, 1.95, 0, 0, 1)]);
  P.push([new THREE.BoxGeometry(2.7, 0.1, 0.1), WD, scSea_m4(0, 0.35, -0.75, 0, 1)]);
  P.push([new THREE.BoxGeometry(2.7, 0.1, 0.1), WD, scSea_m4(0, 0.35, 0.75, 0, 1)]);
  for (let k = 0; k < 5; k++) {
    const x = -1.0 + k * 0.5, sd = k % 2 ? 1 : -1;
    P.push([new THREE.SphereGeometry(1, 14, 8), scSea_BOARDC[k], scSea_m4(x, 1.25, sd * 0.42, 0, new THREE.Vector3(0.26, 1.2, 0.05), sd * -0.3)]);
    P.push([new THREE.SphereGeometry(1, 10, 6), 0xffffff, scSea_m4(x, 1.25, sd * 0.42 + sd * 0.012, 0, new THREE.Vector3(0.05, 1.18, 0.052), sd * -0.3)]);
  }
  return scSea_merge(P);
}
function scSea_crashables(S) {
  const SAND = [0xead39c, 0xd8bc80, 0xf2e2b8], k = [
    { name: 'A SANDCASTLE', n: 3, R: 1.6, geo: scSea_crSandcastle(), col: '#ffd890', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 12; i++) D.spawn('chunk', c.x, c.y + 0.5 + D.R() * 2, c.z, c.y, vx, vz, SAND[i % 3], 0.35 + D.R() * 0.4, 0.3 + D.R() * 0.3, 0.35 + D.R() * 0.4, 6, 7, 0.1);
      D.spawn('chunk', c.x, c.y + 3, c.z, c.y, vx, vz, 0xe8302a, 0.04, 0.35, 0.5, 4, 10, 0.3);
      D.spawn('chunk', c.x, c.y + 0.5, c.z, c.y, vx, vz, 0x2f8fe0, 0.5, 0.5, 0.5, 6, 8, 0.5);
      D.puff(c.x, c.y + 0.6, c.z, 110, SAND, 7, 5, 6, 1.6, vx, vz);
    } },
    { name: 'AN INFLATABLE FLAMINGO', n: 2, R: 1.5, geo: scSea_crFlamingo(), col: '#ff8fc4', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 9; i++) D.spawn('chunk', c.x, c.y + 0.6 + D.R() * 2.4, c.z, c.y, vx, vz, i % 3 ? 0xff7fb4 : 0xff5a9e, 0.6 + D.R() * 0.6, 0.04, 0.4 + D.R() * 0.6, 7, 9, 0.2);
      D.spawn('chunk', c.x, c.y + 3, c.z, c.y, vx, vz, 0xff7fb4, 0.4, 0.4, 0.45, 5, 13, 0.5);
      D.puff(c.x, c.y + 1.2, c.z, 90, [0xff7fb4, 0xffffff, 0xffd0e4], 10, 7, 5, 1.2, vx, vz);
    } },
    { name: 'A BEACH-BALL STACK', n: 3, R: 1.6, geo: scSea_crBalls(), col: '#ffe060', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 6; i++) D.spawn('ball', c.x, c.y + 0.6 + D.R(), c.z, c.y, vx * 1.2, vz * 1.2, null, 0.92, 0.92, 0.92, 9, 9, 0.72);
      D.spawn('chunk', c.x, c.y + 2.6, c.z, c.y, vx, vz, 0xff5a3c, 1.5, 0.05, 1.5, 4, 8, 0.2);
      D.spawn('chunk', c.x, c.y + 1.5, c.z, c.y, vx, vz, 0xf0f0f0, 0.08, 2.4, 0.08, 4, 8, 0.3);
      D.puff(c.x, c.y + 1, c.z, 60, [0xffd040, 0xe8402a, 0x2f7fc0, 0xffffff], 9, 6, 9, 0.5, vx, vz);
    } },
    { name: 'A BUOY STACK', n: 2, R: 1.4, geo: scSea_crBuoys().scale(1.25, 1.25, 1.25), col: '#ff9a40', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 5; i++) D.spawn('ring', c.x, c.y + 0.4 + i * 0.4, c.z, c.y, vx * 1.1, vz * 1.1, null, 1, 1, 1, 8, 8, 0.55);
      D.spawn('chunk', c.x, c.y + 1.5, c.z, c.y, vx, vz, 0xf6f6f2, 0.18, 2.8, 0.18, 4, 7, 0.3);
      D.spawn('chunk', c.x, c.y + 2.7, c.z, c.y, vx, vz, 0xe8302a, 0.75, 0.5, 0.08, 5, 9, 0.3);
      D.puff(c.x, c.y + 1, c.z, 50, [0xff6a1a, 0xffffff], 8, 6, 9, 0.6, vx, vz);
    } },
    { name: 'FISHING CRATES', n: 2, R: 1.5, geo: scSea_crCrates(), col: '#d8a060', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 16; i++) D.spawn('chunk', c.x, c.y + 0.4 + D.R() * 1.4, c.z, c.y, vx, vz, i % 2 ? 0x9a6a3a : 0x6e4a28, 0.9 + D.R() * 0.3, 0.1, 0.18, 8, 8, 0.3);
      for (let i = 0; i < 4; i++) D.spawn('ball', c.x, c.y + 1.6, c.z, c.y, vx, vz, 0xff9a40, 0.34, 0.34, 0.34, 7, 8, 0.6);
      D.spawn('chunk', c.x, c.y + 1.6, c.z, c.y, vx, vz, 0x2f7a5a, 1.4, 0.05, 1.1, 4, 6, 0.1);
      D.puff(c.x, c.y + 0.8, c.z, 80, [0xbfe8ff, 0xffffff, 0x8fd0f0], 8, 6, 9, 0.6, vx, vz);   // melt-water from the fish boxes
    } },
    { name: 'A SURFBOARD RACK', n: 2, R: 1.6, geo: scSea_crBoards(), col: '#60d8ff', burst: (D, c, vx, vz) => {
      for (let i = 0; i < 5; i++) D.spawn('board', c.x, c.y + 1.2, c.z, c.y, vx * 1.1, vz * 1.1, scSea_BOARDC[i], 0.52, 0.1, 2.4, 8, 10, 0.35);
      for (let i = 0; i < 7; i++) D.spawn('chunk', c.x, c.y + 1, c.z, c.y, vx, vz, 0x8a6a48, 0.12, 0.12, 1.4 + D.R(), 7, 7, 0.3);
      D.puff(c.x, c.y + 1, c.z, 50, [0xffffff, 0xd8d0c0], 7, 5, 8, 0.8, vx, vz);
    } }
  ];
  scSea_crashEngine(S, k, { seed: 1225, cue: 'sea', zoneTypes: null, avoid: [[scSea_WAVE_T, 40]], ballGeo: scSea_ballGeo(0.5), ringGeo: scSea_ringGeo(0.5, 0.17), boardGeo: new THREE.SphereGeometry(0.5, 12, 8), glow: 0.08 });
}

// ---------- the scene ----------
worldRegisterScene({
  id: 'seashore', name: 'Seashore',
  desc: 'Sunny tropical coast: beachfront straight, lighthouse headland jump, crashing waves',
  sw: ['#1f8fe0', '#3fe0d0', '#f2dfae', '#4f9a35', '#ff5a3c'],
  pts: [[-120, 3, 195], [0, 3, 200], [100, 4, 188], [175, 13, 140], [222, 29, 60], [230, 42, -30], [180, 37, -112],
    [95, 23, -160], [-5, 14, -195], [-110, 10, -175], [-185, 8, -110], [-175, 12, -20], [-225, 6, 80], [-200, 3, 172]],
  layout: {
    crests: [[0.345, 0.010, 3.5], [0.785, 0.010, 2.0]],
    zones: [
      { type: 'nitro', t0: 0.038, t1: 0.050, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.128, t1: 0.140, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.262, t1: 0.274, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.452, t1: 0.464, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.552, t1: 0.564, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.700, t1: 0.712, l0: -5, l1: 5 },
      { type: 'nitro', t0: 0.900, t1: 0.912, l0: -5, l1: 5 },
      { type: 'water', t0: 0.160, t1: 0.176, l0: -2, l1: 11 },   // tide pools
      { type: 'water', t0: 0.826, t1: 0.844, l0: -11, l1: 3 },
      { type: 'water', t0: 0.930, t1: 0.948, l0: -4, l1: 11 },
      { type: 'snow', t0: 0.070, t1: 0.088, l0: 2, l1: 11 },     // wind-blown sand drifts
      { type: 'snow', t0: 0.748, t1: 0.766, l0: -11, l1: -1 }
    ],
    obst: [[0.058, -6, 1], [0.098, 6, 0], [0.118, -6, 2], [0.212, -6, 1], [0.238, 5, 0], [0.300, 6, 2], [0.368, -6, 1],
      [0.410, 5, 0], [0.482, -6, 2], [0.520, 6, 1], [0.592, -5, 0], [0.640, 6, 2], [0.680, -6, 0], [0.735, 6, 1],
      [0.802, -6, 2], [0.872, 5, 0], [0.966, -6, 1]],
    cans: [[0.108, -3], [0.108, 3], [0.228, 0], [0.345, 0], [0.430, -3], [0.500, 3], [0.575, 0], [0.660, -4], [0.660, 4],
      [0.785, 0], [0.882, -3], [0.962, 3]],
    peaks: null, hs: 0.45, baseK: 0.6
  },
  theme: {
    sky: 0x9ad8f6, fog: [0xc4ecf8, 170, 1150], road: 'default', roadTex: scSea_roadTex, roadVS: 28, edge: 'white', shoulder: 0xead9a8,
    skyDome: [0x1a78d6, 0xc4ecf8], sunGlow: [0xfff6d8, 1.0],
    hemi: [0xe2f5ff, 0xcdb98a, 1.15], amb: [0xffffff, 0.28], sun: [0xfff2dc, 2.3, [160, 360, 380]],
    ramp: { grass: 0x5fa83c, grass2: 0x86c24a, rock: 0x8d7b68, rock2: 0x675a4e, snow: 0xffffff, rockH: [999, 1000], rockHK: 0, rockSlope: [0.6, 1.0], snowH: [999, 1000], snowKill: 0 },
    roadRough: 0.75, roadMetal: 0.02, hideTerrain: true,
    skin: { body: 0xf4f4f0, metal: 0, tip: 0xff5a1f, ring: 0xff5a1f, crate: 0xb07a45, band: 0x2f7fc0, beam: 0xff6a3a, post: 0xe8e0d0, cap: null }
  },
  build(root, api) {
    const S = { root, api, upd: [], col: [], res: [], rnd: scSea_rng(20261221) };
    const sunDir = new THREE.Vector3(160, 360, 380);
    scSea_terrain(root, S);
    scSea_ocean(root, S, sunDir);
    scSea_arch(S);
    scSea_pier(S);
    scSea_lighthouse(S);
    scSea_beach(S);
    scSea_rail(S, 0.228, 0.455, 12.9, [0.45, 0.85], 0xc8ccd2, 0x8a8f96, 4);
    scSea_seawall(S);
    scSea_rocks(S);
    scSea_palms(S);
    scSea_bushes(S);
    scSea_zoneSkins(S);
    scSea_spray(S);
    scSea_waveHazard(S);
    scSea_boats(S);
    scSea_surfers(S);
    scSea_dolphins(S);
    scSea_gulls(S);
    scSea_clouds(S);
    scSea_crashables(S);
    return {
      colliders: S.col, crashables: S.crs,
      update(dt, time, focus) {
        for (const m of S.waterMats) m.uniforms.uTime.value = time;
        for (const f of S.upd) f(dt, time, focus);
      },
      step(dt, cars, fx) { if (S.step) S.step(dt, cars, fx); if (S.crStep) S.crStep(dt, cars, fx); },
      reset() { if (S.reset) S.reset(); if (S.crReset) S.crReset(); },
      dispose() { if (S.hTex) S.hTex.dispose(); }   // v6.3: the height map lives only in ShaderMaterial uniforms
    };
  }
});
