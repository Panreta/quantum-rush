// ---- landmarks.js (v4: Moscow + Great Wall landmark builder) ----
// Public: buildLandmarks(themeId, group) -> { update(dt, time), dispose() }

const LM_Q = new THREE.Quaternion(), LM_P = new THREE.Vector3(), LM_SC = new THREE.Vector3(), LM_UP = new THREE.Vector3(0, 1, 0);

// ---------- small helpers ----------
function lm_rng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0; let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function lm_m4(x, y, z, ry, sx, sy, sz) {
  LM_Q.setFromAxisAngle(LM_UP, ry || 0); LM_P.set(x, y, z);
  LM_SC.set(sx == null ? 1 : sx, sy == null ? (sx == null ? 1 : sx) : sy, sz == null ? (sx == null ? 1 : sx) : sz);
  return new THREE.Matrix4().compose(LM_P, LM_Q, LM_SC);
}
function lm_hex(h) { return [(h >> 16) & 255, (h >> 8) & 255, h & 255]; }
function lm_canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function lm_tex(c, rx, ry) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  if (rx) t.repeat.set(rx, ry || rx);
  return t;
}
function lm_lerp(a, b, k) { return a + (b - a) * k; }

// BoxGeometry whose UVs are in metres / tile (so textures keep their scale on any box). Base sits at y = 0.
function lm_boxGeo(w, h, d, tx, ty) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const a = [d, d, w, w, w, w], b = [h, h, d, d, h, h];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    uv.setXY(i, uv.getX(i) * a[f] / tx, uv.getY(i) * b[f] / (f === 2 || f === 3 ? tx : (ty || tx)));
  }
  g.translate(0, h / 2, 0);
  return g;
}
function lm_scaleUV(g, s) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * s, uv.getY(i) * s); return g; }

// merge geometries (non-indexed, vertex colours, optional flat normals)
function lm_merge(parts, flat) {
  const P = [], N = [], C = [];
  const nm = new THREE.Matrix3(), v = new THREE.Vector3(), c = new THREE.Color();
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
    const m = p.m || new THREE.Matrix4(); nm.getNormalMatrix(m);
    c.set(p.c == null ? 0xffffff : p.c);
    const pa = g.attributes.position, na = g.attributes.normal;
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(m); P.push(v.x, v.y, v.z);
      v.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z);
      C.push(c.r, c.g, c.b);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  if (flat) out.computeVertexNormals();
  return out;
}

// ---------- terrain / track helpers ----------
function lm_frame(t, lat) {
  const s = trackSample(t), rx = -s.dz, rz = s.dx;
  return { x: s.x + rx * lat, z: s.z + rz * lat, y: s.y, dx: s.dx, dz: s.dz, rx, rz, ang: Math.atan2(s.dx, s.dz) };
}
function lm_minDist(cx, cz, w, d, ang, n) {
  const ca = Math.cos(ang), sa = Math.sin(ang), k = n || 2; let md = 1e9;
  for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) {
    const lx = a / k * w / 2, lz = b / k * d / 2;
    const q = trackQuery(cx + lx * ca + lz * sa, cz - lx * sa + lz * ca);
    if (q.dist < md) md = q.dist;
  }
  return md;
}
function lm_ground(cx, cz, w, d, ang) {
  const ca = Math.cos(ang), sa = Math.sin(ang); let mn = 1e9, mx = -1e9, sum = 0, n = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const lx = a * w / 2, lz = b * d / 2;
    const g = groundHeight(cx + lx * ca + lz * sa, cz - lx * sa + lz * ca);
    if (g < mn) mn = g; if (g > mx) mx = g; sum += g; n++;
  }
  return { mn, mx, avg: sum / n };
}
function lm_resample(pts, step) {
  const out = [pts[0]]; let acc = 0;
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1], b = pts[i], l = Math.hypot(b.x - a.x, b.z - a.z);
    while (acc + l >= step) {
      const k = (step - acc) / l; a = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
      out.push(a); l = Math.hypot(b.x - a.x, b.z - a.z); acc = 0;
    }
    acc += l;
  }
  return out;
}


// ---------- track-relative site finders ----------
function lm_skySites(S, n, dmin, dmax, range, spacing) {
  const c = [];
  for (let x = -680; x <= 680; x += 20) for (let z = -680; z <= 680; z += 20) {
    const q = trackQuery(x, z); if (q.dist < dmin || q.dist > dmax || lm_reserved(S, x, z, 50)) continue;
    const g = lm_ground(x, z, 40, 40, 0), r = g.mx - g.mn; if (r > range) continue;
    c.push({ x, z, sc: r + Math.abs(q.dist - (dmin + dmax) / 2) * 0.05 });
  }
  c.sort((a, b) => a.sc - b.sc);
  const out = [];
  for (const p of c) { if (out.length >= n) break; if (out.every(o => Math.hypot(o.x - p.x, o.z - p.z) >= spacing)) out.push(p); }
  return out;
}
function lm_cathSite(S) {
  let best = null;
  for (let t = 0.0; t <= 0.3; t += 0.01) for (const sd of [-1, 1]) for (let lat = 84; lat <= 150; lat += 6) {
    const f = lm_frame(t, sd * lat);
    if (lm_minDist(f.x, f.z, 124, 124, 0, 3) < TRACK.halfWidth + 9) continue;
    let mn = 1e9, mx = -1e9, s = 0, n = 0;
    for (let a = 0; a < 8; a++) for (const r of [0, 22, 44]) { const g = groundHeight(f.x + Math.cos(a * 0.785) * r, f.z + Math.sin(a * 0.785) * r); mn = Math.min(mn, g); mx = Math.max(mx, g); s += g; n++; }
    const sc = (mx - mn) + lat * 0.12 + (sd < 0 ? 0 : 6) + Math.abs(t - 0.12) * 40;
    if (!best || sc < best.sc) best = { sc, x: f.x, z: f.z, sd };
  }
  return best || { x: -240, z: 0, sd: -1 };
}

// ---------- context ----------
function lm_ctx(group, themeId) {
  const root = new THREE.Group(); root.name = 'landmarks'; group.add(root);
  return {
    col: [], root, theme: themeId, winter: themeId === 'moscow_winter', rnd: lm_rng(20240611), mats: {}, tex: {},
    reserve: [], swal: [], cren: [], caps: [], domes: {}, spikes: [], starPts: [], stars: [], anim: [], count: 0,
    lampHeads: null, fountain: null, sil: null, glowPts: []
  };
}
function lm_reserve(S, x, z, r) { S.reserve.push({ x, z, r }); }
function lm_reserved(S, x, z, pad) {
  for (let i = 0; i < S.reserve.length; i++) {
    const r = S.reserve[i], dx = x - r.x, dz = z - r.z, rr = r.r + (pad || 0);
    if (dx * dx + dz * dz < rr * rr) return true;
  }
  return false;
}
function lm_cc(S, x, z, r, top) { const c = { kind: 'circle', x, z, r, top }; S.col.push(c); return c; }
function lm_cs(S, ax, az, bx, bz, r, top, extra) { const c = { kind: 'seg', ax, az, bx, bz, r, top }; if (extra) Object.assign(c, extra); S.col.push(c); return c; }
function lm_cbox(S, cx, cz, w, d, ang, top) {
  const ca = Math.cos(ang), sa = Math.sin(ang); let len = w, r = d / 2, ux = ca, uz = -sa;
  if (d > w) { len = d; r = w / 2; ux = sa; uz = ca; }
  const h = len / 2 - r;
  if (h < 0.6) return lm_cc(S, cx, cz, Math.max(w, d) * 0.55, top);
  return lm_cs(S, cx - ux * h, cz - uz * h, cx + ux * h, cz + uz * h, r, top);
}
function lm_cchain(S, fr, step, r, topFn, extra) { for (let i = 0; i + step < fr.length; i += step) lm_cs(S, fr[i].x, fr[i].z, fr[i + step].x, fr[i + step].z, r, topFn(fr[i]), extra); }
function lm_mesh(S, geo, mat, x, y, z, ry, allow) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry || 0;
  if (allow) m.userData.lmAllow = true;
  S.root.add(m); S.count++; return m;
}
function lm_inst(S, geo, mat, mats, colors, allow) {
  if (!mats.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, mats.length);
  for (let i = 0; i < mats.length; i++) im.setMatrixAt(i, mats[i]);
  if (colors) for (let i = 0; i < mats.length; i++) im.setColorAt(i, colors[i]);
  im.instanceMatrix.needsUpdate = true;
  if (allow) im.userData.lmAllow = true;
  S.root.add(im); S.count++; return im;
}
function lm_cache(S, k, fn) { return S.mats[k] || (S.mats[k] = fn()); }

// ---------- textures ----------
function lm_brickCanvas(base, mortar, rows, cols, jit, seed) {
  const c = lm_canvas(256, 256), g = c.getContext('2d'), r = lm_rng(seed || 7);
  g.fillStyle = mortar; g.fillRect(0, 0, 256, 256);
  const ch = 256 / rows, cw = 256 / cols, b = lm_hex(base);
  for (let y = 0; y < rows; y++) for (let x = -1; x < cols; x++) {
    const j = (r() - 0.5) * jit, off = (y % 2) * cw / 2;
    g.fillStyle = 'rgb(' + Math.max(0, Math.min(255, b[0] + j)) + ',' + Math.max(0, Math.min(255, b[1] + j * 0.8)) + ',' + Math.max(0, Math.min(255, b[2] + j * 0.7)) + ')';
    g.fillRect(x * cw + off + 1.5, y * ch + 1.5, cw - 3, ch - 3);
  }
  return c;
}
function lm_patTex(kind) {
  const W = 128, c = lm_canvas(W, W), g = c.getContext('2d'), im = g.createImageData(W, W);
  const PAL = { stripes: [0x1f9a45, 0xf4c62a, 0xf6f1e6], spiral: [0xd6282a, 0xf6f1e6, 0xf4c62a], zigzag: [0x2b62d0, 0xf6f1e6, 0xd6282a],
    diamond: [0x1f9a45, 0xd6282a, 0xf4c62a], scales: [0xf4c62a, 0x2b62d0, 0xd6282a] }[kind];
  const A = lm_hex(PAL[0]), B = lm_hex(PAL[1]), C = lm_hex(PAL[2]);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = 1 - y / W; let col = A;
    if (kind === 'stripes') { const k = Math.floor(u * 16) % 4; col = k === 0 || k === 2 ? A : k === 1 ? B : C; }
    else if (kind === 'spiral') { const f = (u * 8 + v * 3) % 1; col = f < 0.42 ? A : f < 0.5 ? C : f < 0.92 ? B : C; }
    else if (kind === 'zigzag') { const tri = Math.abs(((u * 8) % 1) * 2 - 1); const k = Math.floor(v * 9 + tri * 1.3) % 2; col = k ? B : A; if (Math.abs(((v * 9 + tri * 1.3) % 1)) < 0.08) col = C; }
    else if (kind === 'diamond') { const k = (Math.floor(u * 8 + v * 5) + Math.floor(u * 8 - v * 5 + 10)) % 2; col = k ? A : B; const fu = (u * 8) % 1, fv = (v * 5) % 1; if (Math.hypot(fu - 0.5, fv - 0.5) < 0.12) col = C; }
    else { const row = Math.floor(v * 10), fu = (u * 8 + (row % 2) * 0.5) % 1, fv = (v * 10) % 1, d = Math.hypot(fu - 0.5, fv - 0.1); col = d < 0.42 ? A : d < 0.55 ? C : B; }
    const i = (y * W + x) * 4; im.data[i] = col[0]; im.data[i + 1] = col[1]; im.data[i + 2] = col[2]; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return lm_tex(c);
}
function lm_tentTex(base, rib, n) {
  const c = lm_canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.fillStyle = rib;
  for (let i = 0; i < n; i++) g.fillRect(i * 256 / n - 3, 0, 6, 256);
  g.globalAlpha = 0.35;
  for (let k = 0; k < 8; k++) g.fillRect(0, k * 32 + 14, 256, 4);
  g.globalAlpha = 1;
  return lm_tex(c);
}
function lm_tileTex(base, line, rows) {
  const c = lm_canvas(128, 128), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128); g.strokeStyle = line; g.lineWidth = 3;
  for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * 8 + 4, 0); g.lineTo(i * 8 + 4, 128); g.stroke(); }
  g.globalAlpha = 0.5; g.lineWidth = 2;
  for (let j = 0; j < rows; j++) { g.beginPath(); g.moveTo(0, j * 128 / rows); g.lineTo(128, j * 128 / rows); g.stroke(); }
  return lm_tex(c);
}
// lit-window facade: tile of 12 x 9 cells (48 m x 27 m)
function lm_windowTex(base, frame, glass, lit, litP, seed) {
  const cw = 32, ch = 32, cols = 12, rows = 9, W = cw * cols, H = ch * rows;
  const c = lm_canvas(W, H), g = c.getContext('2d'), e = lm_canvas(W, H), eg = e.getContext('2d'), r = lm_rng(seed);
  g.fillStyle = base; g.fillRect(0, 0, W, H); eg.fillStyle = '#000'; eg.fillRect(0, 0, W, H);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * cw + 6, y = j * ch + 6, w = cw - 12, h = ch - 11;
    g.fillStyle = frame; g.fillRect(x - 2, y - 2, w + 4, h + 4);
    const on = r() < litP;
    g.fillStyle = on ? lit : glass; g.fillRect(x, y, w, h);
    if (on) { eg.fillStyle = lit; eg.fillRect(x, y, w, h); }
    g.fillStyle = frame; g.fillRect(x + w / 2 - 1, y, 2, h);
  }
  return { map: lm_tex(c), emi: lm_tex(e) };
}
function lm_archTex(base, dark, n) {
  const c = lm_canvas(256, 256), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  g.globalAlpha = 0.22; g.fillStyle = '#000';
  for (let y = 0; y < 256; y += 28) g.fillRect(0, y, 256, 2);
  g.globalAlpha = 1; g.fillStyle = dark;
  const w = 256 / n * 0.42, step = 256 / n;
  for (let i = 0; i < n; i++) {
    const x = i * step + step / 2;
    g.beginPath(); g.moveTo(x - w / 2, 214); g.lineTo(x - w / 2, 110); g.arc(x, 110, w / 2, Math.PI, 0); g.lineTo(x + w / 2, 214); g.closePath(); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function lm_checkTex(cols, rows) {
  const c = lm_canvas(cols * 16, rows * 16), g = c.getContext('2d');
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { g.fillStyle = (i + j) % 2 ? '#f5f5f5' : '#161616'; g.fillRect(i * 16, j * 16, 16, 16); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function lm_glowTex() {
  const c = lm_canvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// ---------- shared geometry factories ----------
function lm_onionGeo() {
  const pts = [new THREE.Vector2(0.001, 0)], N = 20;
  for (let i = 0; i <= N; i++) {
    const s = i / N; let r;
    if (s < 0.32) r = 0.58 + 0.42 * Math.sin(s / 0.32 * Math.PI / 2);
    else { const u = (s - 0.32) / 0.68; r = Math.pow(Math.cos(u * Math.PI / 2), 1.5); }
    pts.push(new THREE.Vector2(Math.max(0.001, r), s));
  }
  return new THREE.LatheGeometry(pts, 24);
}
function lm_starGeo() {
  const sh = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.42 : 1;
    if (i === 0) sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 1 });
  g.translate(0, 0, -0.15);
  return lm_merge([{ g }, { g, m: new THREE.Matrix4().makeRotationY(Math.PI / 2) }], true);
}
function lm_swalGeo() {
  const sh = new THREE.Shape();
  sh.moveTo(-1.1, 0); sh.lineTo(1.1, 0); sh.lineTo(1.1, 2.1); sh.lineTo(0.0, 1.2); sh.lineTo(-1.1, 2.1); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 1.0, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  return g;
}
function lm_crenGeo() { const g = new THREE.BoxGeometry(1.7, 1.3, 0.8); g.translate(0, 0.65, 0); return g; }
function lm_hipRoof(A, B, R, H, up, uvs) {
  const nu = 10, nv = 6, pos = [], uv = [], idx = [];
  const panels = [
    [[-A, B], [A, B], [-R, 0], [R, 0]], [[A, B], [A, -B], [R, 0], [R, 0]],
    [[A, -B], [-A, -B], [R, 0], [-R, 0]], [[-A, -B], [-A, B], [-R, 0], [-R, 0]]];
  for (const p of panels) {
    const base = pos.length / 3, L = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
    const Ls = Math.hypot(Math.min(A, B), H);
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv;
      const ex = lm_lerp(p[0][0], p[1][0], u), ez = lm_lerp(p[0][1], p[1][1], u);
      const rx = lm_lerp(p[2][0], p[3][0], u), rz = lm_lerp(p[2][1], p[3][1], u);
      pos.push(lm_lerp(ex, rx, v), H * Math.pow(v, 1.7) + up * Math.pow(1 - v, 2.2) * Math.pow(Math.abs(2 * u - 1), 3), lm_lerp(ez, rz, v));
      uv.push(u * L / uvs, v * Ls / uvs);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// wall ribbon following the ground; sides + top (groups 0/1)
function lm_ribbon(pts, o) {
  const n = pts.length, w = o.w, h = o.h, sink = o.sink == null ? 3 : o.sink, tile = o.tile || 6, fr = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], p = pts[i];
    let tx = b.x - a.x, tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const nx = -tz, nz = tx;
    fr.push({ x: p.x, z: p.z, tx, tz, nx, nz, gc: groundHeight(p.x, p.z), gl: groundHeight(p.x - nx * w, p.z - nz * w), gr: groundHeight(p.x + nx * w, p.z + nz * w) });
  }
  for (let i = 0; i < n; i++) {
    const f = fr[i], p = fr[Math.max(0, i - 1)], q = fr[Math.min(n - 1, i + 1)];
    f.bot = Math.min(f.gl, f.gr, f.gc, p.gc, q.gc) - sink; f.top = f.gc + h;
  }
  const S = [], T = [], su = [], tu = [];
  const push = (arr, uvs, a, b, c, d, ua, ub, uc, ud) => {
    arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], a[0], a[1], a[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    uvs.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1], ua[0], ua[1], uc[0], uc[1], ud[0], ud[1]);
  };
  let s = 0;
  const V = (f, side, y) => [f.x + f.nx * w * side, y, f.z + f.nz * w * side];
  for (let i = 0; i < n - 1; i++) {
    const f = fr[i], g = fr[i + 1], l = Math.hypot(g.x - f.x, g.z - f.z), s0 = s / tile, s1 = (s + l) / tile; s += l;
    for (const sd of [-1, 1]) {
      push(S, su, V(f, sd, f.bot), V(f, sd, f.top), V(g, sd, g.top), V(g, sd, g.bot), [s0, f.bot / tile], [s0, f.top / tile], [s1, g.top / tile], [s1, g.bot / tile]);
    }
    push(T, tu, V(f, -1, f.top), V(f, 1, f.top), V(g, 1, g.top), V(g, -1, g.top), [s0, 0], [s0, 2 * w / tile], [s1, 2 * w / tile], [s1, 0]);
  }
  for (const k of [0, n - 1]) {
    const f = fr[k];
    push(S, su, V(f, -1, f.bot), V(f, -1, f.top), V(f, 1, f.top), V(f, 1, f.bot), [0, 0], [0, 1], [1, 1], [1, 0]);
  }
  const pos = new Float32Array(S.length + T.length), uv = new Float32Array(su.length + tu.length);
  pos.set(S, 0); pos.set(T, S.length); uv.set(su, 0); uv.set(tu, su.length);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  g.addGroup(0, S.length / 3, 0); g.addGroup(S.length / 3, T.length / 3, 1);
  return { geo: g, frames: fr };
}
function lm_strip(t0, t1, l0, l1, yo, segs, vs) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = t0 + (t1 - t0) * i / segs, s = trackSample(t), rx = -s.dz, rz = s.dx;
    pos.push(s.x + rx * l0, s.y + yo, s.z + rz * l0, s.x + rx * l1, s.y + yo, s.z + rz * l1);
    const v = (t1 - t0) * TRACK.length * i / segs / vs; uv.push(0, v, 1, v);
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------- shared materials ----------
function lm_mats(S) {
  const M = S.mats, gw = S.theme === 'greatwall';
  const L = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {}));
  M.brick = new THREE.MeshLambertMaterial({ map: lm_tex(lm_brickCanvas(0xa3392a, '#4a1d17', 16, 8, 40, 3)), color: 0xffffff });
  const des = S.theme === 'desert';
  M.stone = new THREE.MeshLambertMaterial({ map: lm_tex(lm_brickCanvas(des ? 0xd8b57a : gw ? 0x8f8a7c : 0xb9ad96, des ? '#a58352' : gw ? '#4b473f' : '#6d6454', 8, 4, 34, 5)) });
  M.cream = L(0xe9dcb8); M.white = L(0xf4f6fa); M.gold = new THREE.MeshStandardMaterial({ color: 0xffd25a, metalness: 0.6, roughness: 0.35, emissive: 0x442200, emissiveIntensity: 0.35 });
  M.snow = L(0xf6f8ff); M.dark = L(0x2a2a2e);
  M.found = L(des ? 0xb8905c : gw ? 0x77705f : 0x8b8171);
  M.starMat = new THREE.MeshStandardMaterial({ color: 0xd6201a, emissive: 0xff2a14, emissiveIntensity: 1.5, roughness: 0.5 });
  M.green = new THREE.MeshLambertMaterial({ map: lm_tileTex('#1f7a4a', '#145a34', 8), side: THREE.DoubleSide });
  M.swal = M.brick; M.cren = M.stone;
  return M;
}

// ---------- building blocks ----------
function lm_site(S, cx, cz, w, d, ang, mat) {
  const g = lm_ground(cx, cz, w, d, ang), y0 = g.avg + 0.3, bot = g.mn - 3;
  lm_mesh(S, lm_boxGeo(w + 0.8, y0 + 0.4 - bot, d + 0.8, 6), mat || S.mats.found, cx, bot, cz, ang);
  return y0;
}
function lm_boxAt(S, mat, w, h, d, x, y, z, ang, tx, ty, allow) {
  return lm_mesh(S, lm_boxGeo(w, h, d, tx || 6, ty || tx || 6), mat, x, y, z, ang, allow);
}
function lm_cone(S, mat, r, h, seg, x, y, z, ang, allow, rot) {
  const g = new THREE.ConeGeometry(r, h, seg, 1, true); g.translate(0, h / 2, 0);
  if (rot) g.rotateY(rot);
  return lm_mesh(S, g, mat, x, y, z, ang, allow);
}
function lm_cyl(S, mat, r0, r1, h, seg, x, y, z, allow) {
  const g = new THREE.CylinderGeometry(r1, r0, h, seg); g.translate(0, h / 2, 0);
  return lm_mesh(S, g, mat, x, y, z, 0, allow);
}
function lm_dome(S, kind, x, y, z, r, h) {
  (S.domes[kind] = S.domes[kind] || []).push(lm_m4(x, y, z, S.rnd() * 6.28, r, h, r));
  const k = Math.max(0.6, Math.min(1.4, r * 0.2));
  S.spikes.push(lm_m4(x, y + h - 0.15, z, 0, k, k, k));
}
function lm_star(S, x, y, z, sc, allow) {
  if (!S.starGeo) S.starGeo = lm_starGeo();
  const m = lm_mesh(S, S.starGeo, S.mats.starMat, x, y, z, 0, allow); m.scale.setScalar(sc);
  S.starPts.push(x, y, z, sc);
}
function lm_pushSwal(S, x, y, z, ang, s) {
  S.swal.push(lm_m4(x, y, z, ang, s || 1));
  if (S.winter) {
    const c = Math.cos(ang), sn = Math.sin(ang), k = s || 1;
    for (const o of [-0.75, 0.75]) S.caps.push(lm_m4(x + c * o * k, y + 2.08 * k, z - sn * o * k, ang, k));
  }
}
function lm_finishInstanced(S) {
  const M = S.mats;
  const swal = lm_inst(S, lm_swalGeo(), M.swal, S.swal);
  if (swal) swal.userData.lmAllow = true;
  const cren = lm_inst(S, lm_crenGeo(), M.cren, S.cren, null, true);
  if (S.triFort && S.triFort.length) lm_inst(S, lm_triGeo(), M.mud, S.triFort);
  if (S.triG && S.triG.length) lm_inst(S, lm_triGeo(), M.stone, S.triG, null, true);
  if (S.caps.length) { const g = new THREE.BoxGeometry(0.8, 0.26, 1.2); g.translate(0, 0.13, 0); lm_inst(S, g, M.snow, S.caps, null, true); }
  if (S.winter && S.cren.length) { /* snow on stone crenellations */
    const g = new THREE.BoxGeometry(1.8, 0.22, 0.9); g.translate(0, 1.3 + 0.11, 0);
    lm_inst(S, g, M.snow, S.cren, null, true);
  }
  const onion = lm_onionGeo();
  for (const k in S.domes) {
    const tx = lm_patTex(k);
    const mat = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 0.28, roughness: 0.42, metalness: 0.25 });
    lm_inst(S, onion, mat, S.domes[k]);
  }
  if (S.spikes.length) {
    const sp = lm_merge([{ g: new THREE.SphereGeometry(0.5, 8, 6), m: new THREE.Matrix4().makeTranslation(0, 0.25, 0), c: 0xffd25a },
      { g: new THREE.ConeGeometry(0.17, 4, 6), m: new THREE.Matrix4().makeTranslation(0, 2.4, 0), c: 0xffd25a }], false);
    lm_inst(S, sp, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.3, emissive: 0x553300, emissiveIntensity: 0.4 }), S.spikes);
  }
  if (S.starPts.length) {
    const n = S.starPts.length / 4, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pos[i * 3] = S.starPts[i * 4]; pos[i * 3 + 1] = S.starPts[i * 4 + 1]; pos[i * 3 + 2] = S.starPts[i * 4 + 2]; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    S.starGlow = new THREE.PointsMaterial({ map: lm_glowTex(), color: 0xff3a22, size: 26, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    const p = new THREE.Points(g, S.starGlow); p.frustumCulled = false; S.root.add(p);
  }
}

// gate arching over the road at track parameter t. st = 'moscow' | 'gw'
function lm_gate(S, t, st, full) {
  const M = S.mats, f = lm_frame(t, 0), mos = st === 'moscow', des = st === 'desert', TOP = mos ? 22 : des ? 17 : 19, HH = 13.2, DEP = 8, BW = 18.5;
  const sh = new THREE.Shape();
  sh.moveTo(-BW, -8); sh.lineTo(-HH, -8); sh.lineTo(-HH, 8); sh.absellipse(0, 8, HH, 5.5, Math.PI, 0, true); sh.lineTo(HH, -8); sh.lineTo(BW, -8); sh.lineTo(BW, TOP); sh.lineTo(-BW, TOP); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: DEP, bevelEnabled: false, curveSegments: 16 });
  geo.translate(0, 0, -DEP / 2); lm_scaleUV(geo, 1 / 6);
  lm_mesh(S, geo, mos ? M.brick : M.stone, f.x, f.y, f.z, f.ang, true);
  if (des) S.triG = S.triG || [];
  for (const sd of [-1, 1]) { const pc = (HH + BW) / 2, hr = (BW - HH) / 2, cx = f.x + f.rx * sd * pc, cz = f.z + f.rz * sd * pc, hl = DEP / 2 - hr;
    lm_cs(S, cx - f.dx * hl, cz - f.dz * hl, cx + f.dx * hl, cz + f.dz * hl, hr, f.y + TOP); }
  // crown
  for (let l = -17.4; l <= 17.5; l += 3.2) for (const dz of [-3.3, 3.3]) {
    const x = f.x + f.rx * l + f.dx * dz, z = f.z + f.rz * l + f.dz * dz, th = Math.atan2(-f.rz, f.rx);
    if (mos) lm_pushSwal(S, x, f.y + TOP, z, th, 1); else if (des) S.triG.push(lm_m4(x, f.y + TOP, z, th, 1)); else S.cren.push(lm_m4(x, f.y + TOP, z, th, 1));
  }
  const y = f.y + TOP;
  const A = (w, h, d, yy, mat, tx) => lm_boxAt(S, mat, w, h, d, f.x, yy, f.z, f.ang, tx || 6, tx || 6, true);
  if (des) {
    lm_desertGateTop(S, f, y);
  } else if (mos) {
    if (!M.archCream) M.archCream = new THREE.MeshLambertMaterial({ map: lm_archTex('#eadfc4', '#4b2a22', 3) });
    if (!M.tent) M.tent = new THREE.MeshLambertMaterial({ map: lm_tentTex('#1d8a4c', '#e8e4d2', 4), side: THREE.DoubleSide });
    A(9.6, 12, 9.6, y - 0.5, M.brick);
    A(11.6, 1.0, 11.6, y + 11.5, M.brick);
    A(7.4, 6.5, 7.4, y + 12.5, M.archCream);
    lm_cone(S, M.tent, 5.4, 15, 4, f.x, y + 19, f.z, f.ang, true, Math.PI / 4);
    lm_cyl(S, M.gold, 0.12, 0.3, 3, 6, f.x, y + 33.5, f.z, true);
    lm_star(S, f.x, y + 37.4, f.z, 2.8, true);
    if (S.winter) lm_boxAt(S, M.snow, 11.9, 0.3, 11.9, f.x, y + 12.45, f.z, f.ang, 6, 6, true);
    for (const sd of [-1, 1]) {
      const x = f.x + f.rx * sd * 15.9, z = f.z + f.rz * sd * 15.9;
      lm_boxAt(S, M.brick, 4.4, 8, 4.4, x, y - 0.5, z, f.ang, 6, 6, true);
      lm_cone(S, M.tent, 3.3, 8, 4, x, y + 7.5, z, f.ang, true, Math.PI / 4);
    }
    // banner on both faces above the arch
    if (!M.banner) M.banner = new THREE.MeshBasicMaterial({ map: lm_checkTex(22, 2), side: THREE.DoubleSide });
    for (const sd of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(22, 2.6), M.banner);
      b.position.set(f.x + f.dx * sd * (DEP / 2 + 0.06), f.y + 16.4, f.z + f.dz * sd * (DEP / 2 + 0.06));
      b.rotation.y = f.ang + (sd < 0 ? Math.PI : 0); b.userData.lmAllow = true; S.root.add(b); S.count++;
    }
  } else {
    if (!M.redArch) M.redArch = new THREE.MeshLambertMaterial({ map: lm_archTex('#9c3426', '#2b1612', 4) });
    if (!M.redArch2) M.redArch2 = new THREE.MeshLambertMaterial({ map: lm_archTex('#a63a2a', '#2b1612', 3) });
    if (!M.roofTile) M.roofTile = new THREE.MeshLambertMaterial({ map: lm_tileTex('#56646b', '#2f3a40', 10), emissive: 0x2a3338, side: THREE.DoubleSide });
    A(15, 6.8, 8.4, y - 0.2, M.redArch);
    lm_mesh(S, lm_hipRoof(11.5, 7.4, 4.6, 3.6, 1.8, 3), M.roofTile, f.x, y + 6.6, f.z, f.ang, true);
    A(9.4, 5.2, 5.8, y + 10.2, M.redArch2);
    lm_mesh(S, lm_hipRoof(9.0, 6.2, 3.2, 4.2, 1.8, 3), M.roofTile, f.x, y + 15.2, f.z, f.ang, true);
    lm_cyl(S, M.gold, 0.1, 0.5, 2.6, 6, f.x, y + 19.2, f.z, true);
    for (const sd of [-1, 1]) {
      const x = f.x + f.rx * sd * 15.9, z = f.z + f.rz * sd * 15.9;
      lm_boxAt(S, M.stone, 4.6, 5.5, 4.6, x, y - 0.5, z, f.ang, 6, 6, true);
    }
    if (S.winter) lm_boxAt(S, M.snow, 15.4, 0.3, 8.8, f.x, y + 6.55, f.z, f.ang, 6, 6, true);
  }
  if (full) {
    if (!M.checker) {
      const tx = lm_checkTex(22, 2);
      M.checker = new THREE.MeshLambertMaterial({ map: tx, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    }
    const m = new THREE.Mesh(lm_strip(0.0008, 0.0034, -11, 11, 0.07, 6, 4.5), M.checker);
    m.userData.lmAllow = true; S.root.add(m); S.count++;
  }
}

function lm_fortTower(S, x, z, ang) {
  const M = S.mats, y0 = lm_site(S, x, z, 9.4, 9.4, ang, S.mats.brick);
  if (!M.archCream) M.archCream = new THREE.MeshLambertMaterial({ map: lm_archTex('#eadfc4', '#4b2a22', 3) });
  if (!M.tent) M.tent = new THREE.MeshLambertMaterial({ map: lm_tentTex('#1d8a4c', '#e8e4d2', 4), side: THREE.DoubleSide });
  lm_boxAt(S, M.brick, 9, 23, 9, x, y0 - 1, z, ang, 6);
  lm_boxAt(S, M.cream, 7.4, 5, 7.4, x, y0 + 22, z, ang, 6);
  lm_boxAt(S, M.archCream, 7.4, 5, 7.4, x, y0 + 22, z, ang, 6);
  lm_boxAt(S, M.brick, 10.2, 1.1, 10.2, x, y0 + 27, z, ang, 6);
  lm_boxAt(S, M.archCream, 6.2, 4.5, 6.2, x, y0 + 28.1, z, ang, 6);
  lm_cone(S, M.tent, 5.2, 13.5, 4, x, y0 + 32.6, z, ang, false, Math.PI / 4);
  lm_cyl(S, M.gold, 0.1, 0.28, 2.4, 6, x, y0 + 46, z);
  lm_star(S, x, y0 + 49.4, z, 2.5);
  if (S.winter) lm_boxAt(S, M.snow, 10.5, 0.3, 10.5, x, y0 + 28.1, z, ang, 6);
  lm_reserve(S, x, z, 9);
  lm_cc(S, x, z, 5.6, y0 + 27);
}

function lm_fortWall(S, avoidSide) {
  const M = S.mats, step = 3.2, off = 31, hw = TRACK.halfWidth;
  let best = null;
  for (const sd of [avoidSide ? -avoidSide : 1, avoidSide || -1]) for (let t0 = -0.03; t0 < 0.6; t0 += 0.02) {
    const t1 = t0 + 500 / TRACK.length; let ok = true, sl = 0, pg = null;
    for (let t = t0; t <= t1; t += 8 / TRACK.length) {
      const f = lm_frame(t, sd * off); if (trackQuery(f.x, f.z).dist < hw + 15 || lm_reserved(S, f.x, f.z, 4)) { ok = false; break; }
      const g = groundHeight(f.x, f.z); if (pg != null) sl += Math.abs(g - pg); pg = g;
    }
    if (!ok) continue;
    const sc = sl + (sd === (avoidSide ? -avoidSide : 1) ? 0 : 40) + Math.abs(t0 + 0.03) * 60;
    if (!best || sc < best.sc) best = { sc, t0, t1, sd };
  }
  if (!best) return;
  const pts = [];
  for (let t = best.t0; t <= best.t1; t += step / TRACK.length) { const f = lm_frame(t, best.sd * off); pts.push({ x: f.x, z: f.z }); }
  const rb = lm_ribbon(pts, { w: 2.2, h: 10, sink: 3, tile: 6 });
  const top = new THREE.MeshLambertMaterial({ color: S.winter ? 0xf2f5ff : 0x8c3326, side: THREE.DoubleSide });
  const brick = M.brick.clone(); brick.side = THREE.DoubleSide;
  lm_mesh(S, rb.geo, [brick, top], 0, 0, 0, 0, false).userData.ribbon = true;
  const fr = rb.frames;
  for (let i = 0; i < fr.length; i++) {
    const f = fr[i], th = Math.atan2(-f.tz, f.tx);
    for (const sd of [-1.5, 1.5]) lm_pushSwal(S, f.x + f.nx * sd, f.top, f.z + f.nz * sd, th, 1);
    lm_reserve(S, f.x, f.z, 5);
  }
  lm_cchain(S, fr, 2, 2.4, f => f.top);
  for (let i = 20; i < fr.length - 8; i += 37) lm_fortTower(S, fr[i].x, fr[i].z, Math.atan2(fr[i].tx, fr[i].tz));
}

function lm_cathedral(S, cx, cz) {
  const M = S.mats; let sum = 0, n = 0, mn = 1e9;
  for (let a = 0; a < 12; a++) for (const r of [0, 15, 30, 45]) {
    const g = groundHeight(cx + Math.cos(a / 12 * 6.283) * r, cz + Math.sin(a / 12 * 6.283) * r); sum += g; n++; mn = Math.min(mn, g);
  }
  const P = sum / n + 5, bot = mn - 4;
  if (!M.ribbed) M.ribbed = new THREE.MeshLambertMaterial({ map: lm_tex(lm_brickCanvas(0xf1e9d2, '#c9bda0', 6, 12, 16, 9)) });
  if (!M.tentRed) M.tentRed = new THREE.MeshLambertMaterial({ map: lm_tentTex('#b8321f', '#f4eee0', 8), side: THREE.DoubleSide });
  // citadel mound
  const mg = new THREE.CylinderGeometry(46, 58, P - bot, 24, 1); mg.translate(0, (P - bot) / 2, 0); lm_scaleUV(mg, 0.12);
  const topM = new THREE.MeshLambertMaterial({ color: S.winter ? 0xf2f5ff : 0x4f8a3a });
  lm_mesh(S, mg, [M.stone, topM, M.stone], cx, bot, cz, 0);
  lm_reserve(S, cx, cz, 66);
  lm_cc(S, cx, cz, 57, P); lm_cc(S, cx, cz, 31.5, P + 9); lm_cc(S, cx, cz, 17, P + 70);
  // base gallery
  const bg = new THREE.CylinderGeometry(31, 31, 9, 24); bg.translate(0, 4.5, 0); lm_scaleUV(bg, 0.12);
  lm_mesh(S, bg, [M.brick, S.winter ? M.snow : M.found, M.brick], cx, P, cz, 0);
  lm_cyl(S, M.cream, 31.6, 31.6, 1.1, 24, cx, P + 7.2, cz);
  const Y = P + 9;
  // central tented tower
  lm_boxAt(S, M.brick, 15, 14, 15, cx, Y, cz, 0.0, 6);
  lm_cyl(S, M.ribbed, 8.3, 7.4, 12, 8, cx, Y + 14, cz);
  lm_cyl(S, M.cream, 8.9, 8.9, 1.0, 8, cx, Y + 25.2, cz);
  lm_cone(S, M.tentRed, 8.3, 30, 8, cx, Y + 26.2, cz, 0, false);
  lm_cyl(S, M.ribbed, 2.6, 2.6, 3.2, 10, cx, Y + 56, cz);
  lm_dome(S, 'stripes', cx, Y + 59.2, cz, 3.7, 7.5);
  // ring of 8 drum towers
  const kinds = ['spiral', 'zigzag', 'diamond', 'scales', 'stripes', 'spiral', 'diamond', 'zigzag'];
  const hs = [27, 19, 24, 17, 30, 21, 26, 18], big = [1, 0, 1, 0, 1, 0, 1, 0];
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4 + Math.PI / 8, rr = 23.5, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr;
    const r = big[k] ? 6.2 : 5.0, h = hs[k];
    lm_cyl(S, k % 2 ? M.brick : M.ribbed, r, r, h, 12, x, Y, z);
    lm_cyl(S, M.cream, r + 0.6, r + 0.6, 1.2, 12, x, Y + h * 0.55, z);
    lm_cyl(S, M.cream, r + 0.5, r + 0.5, 0.9, 12, x, Y + h - 0.6, z);
    lm_cyl(S, M.ribbed, r * 0.55, r * 0.55, 3.6, 10, x, Y + h, z);
    lm_dome(S, kinds[k], x, Y + h + 3.4, z, r * 1.13, r * 2.0);
    // small chapel cube linking drum to the central block
    if (big[k]) lm_boxAt(S, M.ribbed, 7, 9, 7, cx + Math.cos(a) * 14.5, Y, cz + Math.sin(a) * 14.5, -a, 6);
  }
  // Dome on each linking chapel (diagonals)
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 8, x = cx + Math.cos(a) * 14.5, z = cz + Math.sin(a) * 14.5;
    lm_dome(S, kinds[(k * 2 + 3) % 5], x, Y + 9, z, 3.2, 6.4);
  }
}

function lm_highrise(S, cx, cz, ang, sc) {
  const M = S.mats, win = S.winter;
  if (!M.winCream) {
    const w = lm_windowTex('#e4d6b4', '#6e6046', '#3a4a5e', '#ffd88a', win ? 0.35 : 0.12, 11);
    M.winCream = new THREE.MeshLambertMaterial({ map: w.map, emissive: 0xffffff, emissiveMap: w.emi, emissiveIntensity: win ? 1.1 : 0.35 });
    M.teal = new THREE.MeshLambertMaterial({ color: 0x4b7a6c, side: THREE.DoubleSide });
  }
  const y0 = lm_site(S, cx, cz, 64 * sc, 64 * sc, ang), W = M.winCream, T = 48, TY = 27;
  const B = (w, h, d, x, y, z, mat) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    return lm_mesh(S, lm_boxGeo(w * sc, h * sc, d * sc, T, TY), mat || W, cx + (x * c + z * s) * sc, y0 + y * sc, cz + (-x * s + z * c) * sc, ang);
  };
  B(64, 40, 26, 0, -1, 0); B(26, 40, 64, 0, -1, 0);
  B(34, 92, 34, 0, -1, 0); B(24, 22, 24, 0, 91, 0); B(16, 16, 16, 0, 113, 0);
  for (const [x, z] of [[25, 0], [-25, 0], [0, 25], [0, -25]]) {
    B(14, 62, 14, x, -1, z); B(9, 12, 9, x, 61, z);
    const g = new THREE.ConeGeometry(6.6 * sc, 9 * sc, 4, 1, true); g.translate(0, 4.5 * sc, 0); g.rotateY(Math.PI / 4);
    const c = Math.cos(ang), s = Math.sin(ang);
    lm_mesh(S, g, M.teal, cx + (x * c + z * s) * sc, y0 + 73 * sc, cz + (-x * s + z * c) * sc, ang);
  }
  const g = new THREE.ConeGeometry(11.5 * sc, 17 * sc, 4, 1, true); g.translate(0, 8.5 * sc, 0); g.rotateY(Math.PI / 4);
  lm_mesh(S, g, M.teal, cx, y0 + 129 * sc, cz, ang);
  lm_cyl(S, M.gold, 0.25 * sc, 1.0 * sc, 24 * sc, 6, cx, y0 + 145 * sc, cz);
  lm_star(S, cx, y0 + 172 * sc, cz, 4.6 * sc);
  if (win) {
    lm_boxAt(S, M.snow, 64.6 * sc, 0.5, 26.6 * sc, cx, y0 + 39.2 * sc, cz, ang, 6);
    lm_boxAt(S, M.snow, 26.6 * sc, 0.5, 64.6 * sc, cx, y0 + 39.3 * sc, cz, ang, 6);
  }
  lm_reserve(S, cx, cz, 50 * sc);
  lm_cbox(S, cx, cz, 64 * sc, 26 * sc, ang, y0 + 40 * sc); lm_cbox(S, cx, cz, 26 * sc, 64 * sc, ang, y0 + 40 * sc); lm_cc(S, cx, cz, 19 * sc, y0 + 120 * sc);
}

function lm_slabs(S, count) {
  const M = S.mats, win = S.winter, D = 13, H = 27, Ls = [48, 60, 72], hw = TRACK.halfWidth;
  if (!M.winSlab) {
    const w = lm_windowTex('#c9bfa8', '#5a5242', '#2f3b4c', '#ffcf7a', win ? 0.45 : 0.14, 23);
    M.winSlab = new THREE.MeshLambertMaterial({ map: w.map, emissive: 0xffffff, emissiveMap: w.emi, emissiveIntensity: win ? 1.0 : 0.3 });
    M.roofCap = new THREE.MeshLambertMaterial({ color: win ? 0xf2f5ff : 0x55575c });
  }
  const lists = [[], [], []], found = [], caps = [], placed = [];
  const unit = new THREE.BoxGeometry(1, 1, 1); unit.translate(0, 0.5, 0);
  for (let k = 0; k < 4000 && placed.length < count; k++) {
    const x = (S.rnd() - 0.5) * 1100, z = (S.rnd() - 0.5) * 1100, q = trackQuery(x, z);
    if (q.dist < 46 || q.dist > 175) continue;
    const s = trackSample(q.t), vi = Math.floor(S.rnd() * 3), L = Ls[vi];
    const ang = Math.atan2(-s.dz, s.dx) + (S.rnd() < 0.3 ? Math.PI / 2 : 0);
    if (lm_reserved(S, x, z, L / 2 + 4)) continue;
    if (lm_minDist(x, z, L, D, ang, 3) < hw + 16) continue;
    const g = lm_ground(x, z, L, D, ang); if (g.mx - g.mn > 9) continue;
    let ok = true;
    for (const p of placed) if (Math.hypot(p.x - x, p.z - z) < (p.L + L) / 2 * 0.85 + 16) { ok = false; break; }
    if (!ok) continue;
    const y0 = g.avg + 1;
    placed.push({ x, z, L }); lm_reserve(S, x, z, L / 2 + 2);
    lm_cbox(S, x, z, L, D, ang, g.avg + 1 + H);
    lists[vi].push(lm_m4(x, y0, z, ang));
    found.push(lm_m4(x, g.mn - 3, z, ang, L + 0.8, y0 + 0.3 - (g.mn - 3), D + 0.8));
    caps.push(lm_m4(x, y0 + H, z, ang, L + 1, 0.7, D + 1));
  }
  for (let v = 0; v < 3; v++) lm_inst(S, lm_boxGeo(Ls[v], H, D, 48, 27), M.winSlab, lists[v]);
  lm_inst(S, unit, M.found, found); lm_inst(S, unit, M.roofCap, caps);
  return placed.length;
}

function lm_lamps(S, t0, t1) {
  const M = S.mats, step = 24 / TRACK.length, body = [], heads = [], gl = [], hw = TRACK.halfWidth, lat = hw + 7;
  const bodyG = lm_merge([
    { g: new THREE.CylinderGeometry(0.15, 0.22, 8.6, 6), m: new THREE.Matrix4().makeTranslation(0, 4.3, 0), c: 0x2d3036 },
    { g: new THREE.BoxGeometry(2.4, 0.18, 0.18), m: new THREE.Matrix4().makeTranslation(1.2, 8.5, 0), c: 0x2d3036 },
    { g: new THREE.CylinderGeometry(0.4, 0.4, 0.5, 6), m: new THREE.Matrix4().makeTranslation(0, 0.25, 0), c: 0x2d3036 }], false);
  const headG = new THREE.BoxGeometry(1.1, 0.32, 0.55); headG.translate(2.2, 8.3, 0);
  for (let t = t0; t < t1; t += step) {
    for (const sd of [-1, 1]) {
      const f = lm_frame(t, lat * sd), th = Math.atan2(f.rz * sd, -f.rx * sd), gy = groundHeight(f.x, f.z);
      body.push(lm_m4(f.x, gy - 0.3, f.z, th)); heads.push(lm_m4(f.x, gy - 0.3, f.z, th));
      gl.push(f.x - f.rx * sd * 2.2, gy + 8.0, f.z - f.rz * sd * 2.2);
      S.reserve.push({ x: f.x, z: f.z, r: 2 }); lm_cc(S, f.x, f.z, 0.55, gy + 9);
    }
  }
  lm_inst(S, bodyG, new THREE.MeshLambertMaterial({ vertexColors: true }), body, null, true); // poles stand at hw+7; only the arm reaches over the verge, 8 m up
  S.lampMat = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
  lm_inst(S, headG, S.lampMat, heads, null, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(gl, 3));
  S.lampGlow = new THREE.PointsMaterial({ map: lm_glowTex(), color: 0xffc27a, size: 11, sizeAttenuation: true, transparent: true, opacity: S.winter ? 0.8 : 0.18, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = new THREE.Points(g, S.lampGlow); p.frustumCulled = false; S.root.add(p);
}

// ---------- vegetation ----------
function lm_pineGeo(snow, tint) {
  const parts = [{ g: new THREE.CylinderGeometry(0.35, 0.5, 2.2, 5), m: new THREE.Matrix4().makeTranslation(0, 1.1, 0), c: 0x5a3d26 }];
  const tiers = [[3.3, 4.2, 1.6], [2.5, 3.6, 4.0], [1.7, 3.2, 6.3]];
  for (const [r, h, y] of tiers) {
    parts.push({ g: new THREE.ConeGeometry(r, h, 7), m: new THREE.Matrix4().makeTranslation(0, y + h / 2, 0), c: tint });
    if (snow) { const f = 0.62; parts.push({ g: new THREE.ConeGeometry(r * f * 1.05, h * f, 7), m: new THREE.Matrix4().makeTranslation(0, y + h - h * f / 2 + 0.02, 0), c: 0xf4f7ff }); }
  }
  return lm_merge(parts, true);
}
function lm_forest(S, geo, count, o) {
  const hw = TRACK.halfWidth, mats = [], cols = [], R = S.rnd;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  let guard = 0;
  while (mats.length < count && guard++ < count * 40) {
    // cluster centres give groves
    if (!S.grove || S.groveLeft <= 0) {
      const x = (R() - 0.5) * 1000, z = (R() - 0.5) * 1000, q = trackQuery(x, z);
      if (q.dist < hw + 14 || q.dist > (o.maxD || 180)) continue;
      S.grove = { x, z }; S.groveLeft = 10 + Math.floor(R() * 14);
    }
    const a = R() * 6.283, r = Math.sqrt(R()) * 22, x = S.grove.x + Math.cos(a) * r, z = S.grove.z + Math.sin(a) * r;
    S.groveLeft--;
    const q = trackQuery(x, z), s = o.s0 + R() * o.s1;
    if (q.dist < hw + 6.5 + 4.8 * s || q.dist > (o.maxD || 180) + 20 || lm_reserved(S, x, z, 3)) continue;
    const gy = groundHeight(x, z);
    if (gy > (o.maxY || 85)) continue;
    mats.push(lm_m4(x, gy - 0.4, z, R() * 6.28, s, s * (0.9 + R() * 0.35), s));
    if (o.colR) lm_cc(S, x, z, o.colR * s + 0.3, gy + o.colH * s);
    if (o.tint) { const c = new THREE.Color(1, 1, 1); c.offsetHSL((R() - 0.5) * 0.05, 0, (R() - 0.5) * 0.25); cols.push(c); }
  }
  S.grove = null;
  lm_inst(S, geo, mat, mats, o.tint ? cols : null);
  return mats.length;
}
function lm_snowbanks(S, n) {
  const mats = [], hw = TRACK.halfWidth, R = S.rnd, g = new THREE.IcosahedronGeometry(1, 1); g.scale(1, 0.4, 1);
  for (let i = 0; i < n; i++) {
    const t = R(), sd = R() < 0.5 ? -1 : 1, f = lm_frame(t, sd * (hw + 13 + R() * 6));
    if (lm_reserved(S, f.x, f.z, 2)) continue;
    mats.push(lm_m4(f.x, groundHeight(f.x, f.z) - 0.2, f.z, f.ang + (R() - 0.5) * 0.5, 3 + R() * 3, 1.2 + R(), 2 + R() * 1.5));
  }
  lm_inst(S, g, S.mats.snow, mats);
}
// ---------- Great Wall ----------
function lm_ridgePath(a, b) {
  const len = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(4, Math.ceil(len / 10)), p = [];
  for (let i = 0; i <= n; i++) p.push({ x: lm_lerp(a.x, b.x, i / n), z: lm_lerp(a.z, b.z, i / n) });
  for (let it = 0; it < 8; it++) {
    const q = p.map(v => ({ x: v.x, z: v.z }));
    for (let i = 1; i < n; i++) {
      let tx = p[i + 1].x - p[i - 1].x, tz = p[i + 1].z - p[i - 1].z; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
      let best = -1e9, bo = 0;
      for (let o = -15; o <= 15; o += 3) {
        const h = groundHeight(p[i].x - tz * o, p[i].z + tx * o) - Math.abs(o) * 0.12;
        if (h > best) { best = h; bo = o; }
      }
      q[i].x = p[i].x - tz * bo * 0.6; q[i].z = p[i].z + tx * bo * 0.6;
    }
    for (let i = 1; i < n; i++) { p[i].x = q[i].x * 0.7 + (q[i - 1].x + q[i + 1].x) * 0.15; p[i].z = q[i].z * 0.7 + (q[i - 1].z + q[i + 1].z) * 0.15; }
  }
  return p;
}
function lm_ridgeLines() {
  const hw = TRACK.halfWidth, N = 54, st = 24, x0 = -636, H = new Float32Array(N * N), D = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = x0 + i * st, z = x0 + j * st; H[j * N + i] = groundHeight(x, z); D[j * N + i] = trackQuery(x, z).dist;
  }
  let peaks = [];
  for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
    const h = H[j * N + i], d = D[j * N + i];
    if (h < 38 || d < hw + 35 || d > 380) continue;
    let ok = true;
    for (let dj = -1; dj <= 1 && ok; dj++) for (let di = -1; di <= 1; di++) if ((dj || di) && H[(j + dj) * N + i + di] > h) { ok = false; break; }
    if (ok) peaks.push({ x: x0 + i * st, z: x0 + j * st, h });
  }
  peaks.sort((a, b) => b.h - a.h);
  const kept = [];
  for (const p of peaks) if (!kept.some(k => Math.hypot(k.x - p.x, k.z - p.z) < 90)) kept.push(p);
  peaks = kept;
  const lines = [], used = {};
  let total = 0;
  for (const pass of [[2, 0.4, 330], [3, 0.25, 420], [4, 0.15, 520]]) {
    for (let ai = 0; ai < peaks.length; ai++) {
      const a = peaks[ai];
      const nb = peaks.map((b, bi) => ({ b, bi, d: Math.hypot(a.x - b.x, a.z - b.z) })).filter(o => o.bi !== ai && o.d < pass[2]).sort((u, v) => u.d - v.d).slice(0, pass[0]);
      for (const o of nb) {
        const key = Math.min(ai, o.bi) + '_' + Math.max(ai, o.bi);
        if (used[key]) continue;
        const path = lm_ridgePath(a, o.b); let ok = true, mh = 1e9;
        for (const v of path) {
          if (trackQuery(v.x, v.z).dist < hw + 32) { ok = false; break; }
          mh = Math.min(mh, groundHeight(v.x, v.z));
        }
        if (!ok || mh < Math.max(24, pass[1] * Math.min(a.h, o.b.h))) continue;
        used[key] = 1; lines.push(path); total += o.d;
      }
    }
    if (total > 1900) break;
  }
  return { lines, total, peaks: peaks.length };
}

function lm_watchtower(S, x, z, ang) {
  const M = S.mats, y0 = lm_site(S, x, z, 9.4, 9.4, ang, S.mats.stone);
  if (!M.stoneArch) M.stoneArch = new THREE.MeshLambertMaterial({ map: lm_archTex('#9b9585', '#241f1a', 3) });
  if (!M.stoneArch2) M.stoneArch2 = new THREE.MeshLambertMaterial({ map: lm_archTex('#b0a995', '#241f1a', 2) });
  if (!M.roofTile) M.roofTile = new THREE.MeshLambertMaterial({ map: lm_tileTex('#56646b', '#2f3a40', 10), emissive: 0x2a3338, side: THREE.DoubleSide });
  lm_boxAt(S, M.stone, 9, 9, 9, x, y0 - 1, z, ang, 6);
  lm_boxAt(S, M.stoneArch, 9, 6.5, 9, x, y0 + 8, z, ang, 6);
  lm_boxAt(S, M.stoneArch2, 7.8, 5, 7.8, x, y0 + 14.5, z, ang, 6);
  const ty = y0 + 19.5, c = Math.cos(ang), s = Math.sin(ang);
  for (let k = -2; k <= 2; k++) for (const [ox, oz, th] of [[k * 1.7, 3.9, 0], [k * 1.7, -3.9, 0], [3.9, k * 1.7, Math.PI / 2], [-3.9, k * 1.7, Math.PI / 2]])
    S.cren.push(lm_m4(x + ox * c + oz * s, ty, z - ox * s + oz * c, ang + th, 1));
  lm_boxAt(S, M.redArch2 || M.stoneArch2, 4.2, 3, 4.2, x, ty, z, ang, 6);
  lm_mesh(S, lm_hipRoof(3.6, 3.6, 0.6, 2.2, 0.9, 3), M.roofTile, x, ty + 3, z, ang);
  lm_reserve(S, x, z, 9);
  lm_cc(S, x, z, 5.6, y0 + 22);
}

function lm_greatWall(S) {
  const M = S.mats, hw = TRACK.halfWidth;
  M.redArch2 = new THREE.MeshLambertMaterial({ map: lm_archTex('#a63a2a', '#2b1612', 3) });
  // ---- ridge walls ----
  const rl = lm_ridgeLines(); S.ridge = { lines: rl.lines.length, length: 0 };
  const topM = new THREE.MeshLambertMaterial({ color: 0xa79f8c, side: THREE.DoubleSide });
  const stone = M.stone.clone(); stone.side = THREE.DoubleSide;
  let towers = 0;
  for (const line of rl.lines) {
    const pts = lm_resample(line, 3.2); if (pts.length < 4) continue;
    const rb = lm_ribbon(pts, { w: 3, h: 7, sink: 3, tile: 6 });
    lm_mesh(S, rb.geo, [stone, topM], 0, 0, 0, 0, false).userData.ribbon = true;
    const fr = rb.frames; S.ridge.length += pts.length * 3.2;
    lm_cchain(S, fr, 2, 3.2, f => f.top);
    for (let i = 0; i < fr.length; i++) {
      const f = fr[i], th = Math.atan2(-f.tz, f.tx);
      for (const sd of [-2.65, 2.65]) S.cren.push(lm_m4(f.x + f.nx * sd, f.top, f.z + f.nz * sd, th, 1));
      lm_reserve(S, f.x, f.z, 5);
    }
    for (let i = 8; i < fr.length - 4; i += 56) {
      const f = fr[i], ang = Math.atan2(f.tx, f.tz);
      if (lm_minDist(f.x, f.z, 9.4, 9.4, ang, 2) < hw + 8) continue;
      lm_watchtower(S, f.x, f.z, ang); towers++;
    }
  }
  S.ridge.towers = towers;
  // ---- racing on the wall ----
  const L0 = Math.max(0.11, 170 / TRACK.length), cand = [];
  for (let t0 = 0.07; t0 + L0 <= 0.93; t0 += 0.01) {
    let turn = 0, ph = null;
    for (let k = 0; k <= 12; k++) { const s = trackSample(t0 + L0 * k / 12), h = Math.atan2(s.dx, s.dz); if (ph != null) { let d = h - ph; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; turn += Math.abs(d); } ph = h; }
    cand.push({ t0, sc: Math.abs(trackSample(t0 + L0).y - trackSample(t0).y) - 30 * turn });
  }
  cand.sort((a, b) => b.sc - a.sc);
  const secs = [], gates = [], pm = [];
  for (const c of cand) { if (secs.length >= 3) break; if (secs.every(s => Math.abs(s[0] - c.t0) > L0 + 0.02)) { secs.push([c.t0, c.t0 + L0]); gates.push(c.t0 + L0 / 2); } }
  S.sections = secs;
  const par = M.stone.clone(); par.side = THREE.DoubleSide;
  for (const sec of secs) for (const sd of [-1, 1]) {
    const pts = [];
    for (let t = sec[0]; t <= sec[1]; t += 3.2 / TRACK.length) {
      if (gates.some(g => Math.abs(t - g) * TRACK.length < 7)) { if (pts.length > 2) { /* flush below */ } }
      const f = lm_frame(t, sd * (hw + 1.5)); pts.push({ x: f.x, z: f.z, t });
    }
    // split around the gates so parapets do not poke through the gate bodies
    let run = [];
    const flush = () => {
      if (run.length > 3) {
        const rb = lm_ribbon(run, { w: 0.5, h: 1.2, sink: 2, tile: 3 });
        lm_mesh(S, rb.geo, [par, topM], 0, 0, 0, 0, true).userData.ribbon = true;
        lm_cchain(S, rb.frames, 2, 0.6, f => f.top, { parapet: true });
        for (const f of rb.frames) pm.push(lm_m4(f.x, f.top, f.z, Math.atan2(-f.tz, f.tx), 0.8));
      }
      run = [];
    };
    for (const p of pts) { if (gates.some(g => Math.abs(p.t - g) * TRACK.length < 8)) flush(); else run.push(p); }
    flush();
  }
  const pg = lm_crenGeo(); const pmesh = lm_inst(S, pg, M.stone, pm, null, true);
  for (const g of gates) lm_gate(S, g, 'gw', false);
  lm_gate(S, 0, 'gw', true);
  S.parapets = pm.length;
  // ---- trees ----
  lm_forest(S, lm_pineGeo(false, 0x2f6b3a), 380, { colR: 0.5, colH: 9, s0: 0.9, s1: 0.9, maxD: 200, maxY: 95 });
  lm_silhouettes(S);
}

function lm_silhouettes(S) {
  const layers = [[880, 150, 0.55], [1080, 190, 0.35], [1280, 230, 0.18]], rg = [];
  const rr = lm_rng(99), segs = 200;
  S.sil = [];
  layers.forEach((L, li) => {
    const pos = [], idx = [], ph = [rr() * 6, rr() * 6, rr() * 6];
    for (let i = 0; i <= segs; i++) {
      const a = i / segs * Math.PI * 2;
      const h = L[1] * (0.35 + 0.35 * Math.pow(Math.abs(Math.sin(a * 5 + ph[0])), 1.3) + 0.2 * Math.abs(Math.sin(a * 11 + ph[1])) + 0.1 * Math.sin(a * 23 + ph[2]));
      pos.push(Math.cos(a) * L[0], -60, Math.sin(a) * L[0], Math.cos(a) * L[0], h, Math.sin(a) * L[0]);
      if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ color: 0x8fa5ad, fog: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.lmAllow = true; mesh.userData.far = true; S.root.add(mesh); S.count++;
    S.sil.push({ m, k: L[2] });
  });
}


// ---------- Desert ----------
function lm_taperBox(w, h, d, topK, tx, ty) {
  const g = lm_boxGeo(w, h, d, tx || 6, ty || tx || 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > h * 0.5) { p.setX(i, p.getX(i) * topK); p.setZ(i, p.getZ(i) * topK); }
  g.computeVertexNormals(); return g;
}
function lm_triGeo() {
  const sh = new THREE.Shape(); sh.moveTo(-0.85, 0); sh.lineTo(0.85, 0); sh.lineTo(0, 1.7); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.7, bevelEnabled: false }); g.translate(0, 0, -0.35); return g;
}
function lm_desertGateTop(S, f, y) {
  const M = S.mats;
  if (!M.sandDark) M.sandDark = new THREE.MeshLambertMaterial({ color: 0xa8784a });
  if (!M.archSand) M.archSand = new THREE.MeshLambertMaterial({ map: lm_archTex('#dcbb82', '#4a3220', 2) });
  for (const sd of [-1, 1]) {
    const x = f.x + f.rx * sd * 15.9, z = f.z + f.rz * sd * 15.9, g = lm_taperBox(5.6, 15, 5.6, 0.82, 6);
    lm_mesh(S, g, M.stone, x, y - 17.5, z, f.ang, true);
    lm_mesh(S, lm_taperBox(6.6, 1.2, 6.6, 1, 6), M.sandDark, x, y - 3 + 0.2, z, f.ang, true);
    lm_mesh(S, lm_boxGeo(4.6, 4.6, 4.6, 6), M.archSand, x, y - 2.2 + 0.2, z, f.ang, true);
    for (let k = -1; k <= 1; k++) for (const [ox, oz, th] of [[k * 1.6, 2.4, 0], [k * 1.6, -2.4, 0], [2.4, k * 1.6, Math.PI / 2], [-2.4, k * 1.6, Math.PI / 2]]) {
      const c = Math.cos(f.ang), s = Math.sin(f.ang);
      S.triG.push(lm_m4(x + ox * c + oz * s, y + 2.4 + 0.2, z - ox * s + oz * c, f.ang + th, 1));
    }
  }
  if (!M.banner) M.banner = new THREE.MeshBasicMaterial({ map: lm_checkTex(22, 2), side: THREE.DoubleSide });
  for (const sd of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(20, 2.4), M.banner);
    b.position.set(f.x + f.dx * sd * 4.06, f.y + 11.6 + 5.5 - 5.5, f.z + f.dz * sd * 4.06);
    b.position.y = f.y + 14.3; b.rotation.y = f.ang + (sd < 0 ? Math.PI : 0); b.userData.lmAllow = true; S.root.add(b); S.count++;
  }
}
function lm_saguaroGeo(arms) {
  const G = 0x4f8a45, D = 0x3f7339, P = [];
  const cyl = (r, h, x, y, z, c, rz) => P.push({ g: new THREE.CylinderGeometry(r, r * 1.05, h, 8), m: new THREE.Matrix4().makeRotationZ(rz || 0).setPosition(x, y, z), c });
  const ball = (r, x, y, z, c) => P.push({ g: new THREE.SphereGeometry(r, 8, 6), m: new THREE.Matrix4().makeTranslation(x, y, z), c });
  cyl(0.55, 7, 0, 3.5, 0, G); ball(0.55, 0, 7, 0, G);
  const arm = (sd, y, up) => { cyl(0.38, 1.6, sd * 1.0, y, 0, D, Math.PI / 2); cyl(0.38, up, sd * 1.8, y + up / 2, 0, D); ball(0.38, sd * 1.8, y + up, 0, D); };
  arm(1, 3.3, 2.7); if (arms > 1) arm(-1, 4.4, 2.0);
  return lm_merge(P, true);
}
function lm_pearGeo() {
  const P = [], ball = new THREE.SphereGeometry(1, 8, 6);
  const pads = [[0, 0.7, 0, 0.0, 1.0], [0.8, 1.5, 0.1, -0.5, 0.8], [-0.8, 1.4, 0, 0.5, 0.8], [0.2, 2.3, 0.1, 0.2, 0.7], [-1.5, 0.7, 0.2, 1.1, 0.6], [1.5, 0.7, 0, -1.1, 0.6]];
  for (const [x, y, z, rot, s] of pads) {
    const m = new THREE.Matrix4().makeRotationZ(rot).multiply(new THREE.Matrix4().makeScale(0.75 * s, 0.95 * s, 0.17 * s)); m.setPosition(x, y, z);
    P.push({ g: ball, m, c: s > 0.9 ? 0x5c9a4a : 0x4f8a43 });
  }
  for (const [x, y] of [[0.2, 3.0], [-0.9, 2.1], [1.0, 2.2]]) P.push({ g: ball, m: new THREE.Matrix4().makeScale(0.2, 0.2, 0.2).setPosition(x, y, 0.2), c: Math.abs(x) > 0.5 ? 0xf2d04a : 0xe84a8a });
  return lm_merge(P, true);
}
function lm_palmGeo() {
  const P = [], tr = 0x8a6a42, bend = 0.9;
  let pos = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < 7; i++) {
    const a = pos.clone(), th = 0.05 + i * 0.05, b = new THREE.Vector3(a.x + Math.sin(th * 1.5) * 1.1 * bend, a.y + Math.cos(th) * 1.15, 0);
    const d = b.clone().sub(a), l = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    const g = new THREE.CylinderGeometry(0.2 - i * 0.012, 0.26 - i * 0.012, l, 6);
    P.push({ g, m: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), c: i % 2 ? tr : 0x7a5c38 });
    pos = b;
  }
  for (let k = 0; k < 10; k++) {
    const yaw = k / 10 * Math.PI * 2 + (k % 2) * 0.2;
    let p = pos.clone(), pitch = 0.55 - (k % 2) * 0.25;
    for (let s = 0; s < 4; s++) {
      const dir = new THREE.Vector3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)), l = 1.35;
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      const w = 0.7 - s * 0.14;
      P.push({ g: new THREE.BoxGeometry(w, 0.05, l), m: new THREE.Matrix4().compose(p.clone().addScaledVector(dir, l / 2), q, new THREE.Vector3(1, 1, 1)), c: s % 2 ? 0x3da048 : 0x2f8a3a });
      p.addScaledVector(dir, l); pitch -= 0.38;
    }
  }
  return lm_merge(P, true);
}
function lm_houseGeo(mud) {
  const P = [], c = mud ? 0xc79563 : 0xf4f1ea, d = mud ? 0xa87a4c : 0xdedad0;
  const box = (w, h, dd, x, y, z, col) => P.push({ g: new THREE.BoxGeometry(w, h, dd), m: new THREE.Matrix4().makeTranslation(x, y + h / 2, z), c: col });
  if (mud) {
    box(8, 4.6, 8, 0, 0, 0, c); box(8.5, 0.5, 0.6, 0, 4.6, 3.95, d); box(8.5, 0.5, 0.6, 0, 4.6, -3.95, d); box(0.6, 0.5, 8, 3.95, 4.6, 0, d); box(0.6, 0.5, 8, -3.95, 4.6, 0, d);
    box(2, 4.5, 2, -2.4, 4.6, -2.4, c); box(2.3, 0.4, 2.3, -2.4, 9.0, -2.4, d);
    for (const [x, z, w, dd] of [[-2.4, -1.4, 1.3, 0.1], [-2.4, -3.4, 1.3, 0.1], [-1.4, -2.4, 0.1, 1.3], [-3.4, -2.4, 0.1, 1.3]]) box(w, 2.2, dd, x, 6.2, z, 0x2a1c14);
    box(1.6, 2.6, 0.2, 1.5, 0, 4.0, 0x4a2e1c); box(1.2, 1.2, 0.2, -2, 2, 4.0, 0x2a1c14); box(1.2, 1.2, 0.2, 2.5, 2.2, -4.0, 0x2a1c14);
  } else {
    box(6.4, 4.2, 6.4, 0, 0, 0, c); box(7, 0.4, 7, 0, 4.2, 0, d);
    P.push({ g: new THREE.SphereGeometry(3.1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), m: new THREE.Matrix4().makeTranslation(0, 4.6, 0), c });
    box(1.3, 2.4, 0.2, 0, 0, 3.25, 0x2d6a8a); box(1.1, 1.3, 0.2, -2, 1.9, 3.25, 0x2d6a8a); box(1.1, 1.3, 0.2, 2, 1.9, 3.25, 0x2d6a8a);
  }
  return lm_merge(P, false);
}
function lm_findFlat(S, minD, maxD, w, range, tries, spread) {
  for (let k = 0; k < tries; k++) {
    const x = (S.rnd() - 0.5) * 1000, z = (S.rnd() - 0.5) * 1000, q = trackQuery(x, z);
    if (q.dist < minD || q.dist > maxD || lm_reserved(S, x, z, w)) continue;
    const g = lm_ground(x, z, w, w, 0); if (g.mx - g.mn > range) continue;
    if (lm_minDist(x, z, w, w, 0, 2) < minD - 4) continue;
    return { x, z, g };
  }
  return null;
}

function lm_fort(S) {
  const M = S.mats, hw = TRACK.halfWidth;
  if (!M.mud) M.mud = new THREE.MeshLambertMaterial({ map: lm_tex(lm_brickCanvas(0xb98558, '#8a6240', 10, 5, 36, 12)) });
  if (!M.wood) M.wood = new THREE.MeshLambertMaterial({ map: lm_tileTex('#5a3a22', '#2c1b0f', 2) });
  let best = null;
  for (let t = -0.05; t <= 0.14; t += 0.01) for (const sd of [-1, 1]) for (let lat = 46; lat <= 100; lat += 6) {
    const f = lm_frame(t, sd * lat);
    if (lm_reserved(S, f.x, f.z, 40)) continue;
    const md = lm_minDist(f.x, f.z, 62, 62, f.ang, 3); if (md < hw + 9) continue;
    const g = lm_ground(f.x, f.z, 56, 56, f.ang), r = g.mx - g.mn, sc = r + lat * 0.05 + (sd < 0 ? 0 : 1);
    if (!best || sc < best.sc) best = { sc, f, g, sd };
  }
  if (!best) return;
  const f = best.f, g = best.g, ang = f.ang, c = Math.cos(ang), s = Math.sin(ang), y0 = g.avg + 0.5, bot = g.mn - 3, H = y0 + 9 - bot, HF = 24;
  S.fort = { x: f.x, z: f.z, range: g.mx - g.mn };
  const L = (lx, lz) => [f.x + lx * c + lz * s, f.z - lx * s + lz * c];
  const piece = (geo, mat, lx, lz, y, rot) => { const p = L(lx, lz); return lm_mesh(S, geo, mat, p[0], y, p[1], ang + (rot || 0)); };
  // direction to road decides the gate side
  const q = trackQuery(f.x, f.z), ts = trackSample(q.t), vx = ts.x - f.x, vz = ts.z - f.z;
  const lx = vx * c - vz * s, lz = vx * s + vz * c;
  const front = Math.abs(lx) > Math.abs(lz) ? (lx > 0 ? 'px' : 'nx') : (lz > 0 ? 'pz' : 'nz');
  const tri = [];
  const wall = (cx, cz, len, alongX, gate) => {
    const rot = alongX ? 0 : Math.PI / 2;
    const add = (o, l) => { piece(lm_taperBox(l, H, 4.2, 0.66, 6), M.mud, alongX ? cx + o : cx, alongX ? cz : cz + o, bot, rot);
      { const A = alongX ? L(cx + o - l / 2, cz) : L(cx, cz + o - l / 2), B = alongX ? L(cx + o + l / 2, cz) : L(cx, cz + o + l / 2); lm_cs(S, A[0], A[1], B[0], B[1], 2.4, y0 + 9); }
      for (let u = -l / 2 + 1.2; u <= l / 2 - 0.8; u += 2.4) { const ax = alongX ? cx + o + u : cx, az = alongX ? cz : cz + o + u, p = L(ax, az); tri.push(lm_m4(p[0], y0 + 9, p[1], ang + rot, 1)); } };
    if (!gate) add(0, len);
    else { const gw = 8, l = (len - gw) / 2; add(-(gw / 2 + l / 2), l); add(gw / 2 + l / 2, l);
      piece(lm_boxGeo(gw + 1.6, 2.6, 4.4, 6), M.stone, alongX ? cx : cx, alongX ? cz : cz, y0 + 6.6, rot);
      const d = piece(lm_boxGeo(gw - 0.8, 6.4, 0.7, 4), M.wood, cx, cz, y0 - 0.1, rot); d.userData.door = true;
      { const A = alongX ? L(cx - gw / 2, cz) : L(cx, cz - gw / 2), B = alongX ? L(cx + gw / 2, cz) : L(cx, cz + gw / 2); lm_cs(S, A[0], A[1], B[0], B[1], 0.8, y0 + 6.3); }
      const off = 2.35, sgn = (alongX ? (cz > 0 ? 1 : -1) : (cx > 0 ? 1 : -1));
      for (const u of [-1, 1]) piece(lm_boxGeo(1.0, 7, 1.0, 6), M.stone, alongX ? cx + u * gw / 2 : cx + sgn * 0, alongX ? cz : cz + u * gw / 2, y0 - 0.1, rot);
      for (let u = -gw / 2 - 0.5; u <= gw / 2 + 0.6; u += 2.4) { const ax = alongX ? cx + u : cx, az = alongX ? cz : cz + u, p = L(ax, az); tri.push(lm_m4(p[0], y0 + 7.9, p[1], ang + rot, 1)); }
    }
  };
  wall(0, HF, 2 * HF - 6, true, front === 'pz'); wall(0, -HF, 2 * HF - 6, true, front === 'nz');
  wall(HF, 0, 2 * HF - 6, false, front === 'px'); wall(-HF, 0, 2 * HF - 6, false, front === 'nx');
  // towers: two round, two square
  const tower = (cx, cz, round) => {
    const p = L(cx, cz), hh = y0 + 14.5 - bot; lm_cc(S, p[0], p[1], round ? 5.4 : 5.6, y0 + 14.5);
    if (round) { const g2 = new THREE.CylinderGeometry(3.9, 5.3, hh, 14); g2.translate(0, hh / 2, 0); lm_scaleUV(g2, 0.15); lm_mesh(S, g2, M.mud, p[0], bot, p[1], ang);
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; tri.push(lm_m4(p[0] + Math.cos(a) * 3.5, y0 + 14.5, p[1] + Math.sin(a) * 3.5, -a + Math.PI / 2, 1)); } }
    else { lm_mesh(S, lm_taperBox(9.4, hh, 9.4, 0.78, 6), M.mud, p[0], bot, p[1], ang);
      for (let k = -2; k <= 2; k++) for (const [ox, oz, th] of [[k * 1.7, 3.5, 0], [k * 1.7, -3.5, 0], [3.5, k * 1.7, Math.PI / 2], [-3.5, k * 1.7, Math.PI / 2]]) {
        const w = L(cx + ox, cz + oz); tri.push(lm_m4(w[0], y0 + 14.5, w[1], ang + th, 1)); } }
  };
  tower(HF, HF, true); tower(-HF, -HF, true); tower(HF, -HF, false); tower(-HF, HF, false);
  // keep
  piece(lm_taperBox(16, y0 + 13 - (g.mn - 3), 16, 0.85, 6), M.mud, 0, 0, g.mn - 3, 0);
  piece(lm_taperBox(9, 6, 9, 0.8, 6), M.mud, 0, 0, y0 + 13, 0);
  piece(lm_boxGeo(2.2, 4.5, 2.2, 6), M.mud, 5, 5, y0 + 13, 0);
  for (let k = -2; k <= 2; k++) for (const [ox, oz, th] of [[k * 1.6, 6.5, 0], [k * 1.6, -6.5, 0], [6.5, k * 1.6, Math.PI / 2], [-6.5, k * 1.6, Math.PI / 2]]) {
    const w = L(ox, oz); tri.push(lm_m4(w[0], y0 + 13, w[1], ang + th, 1)); }
  const pole = L(0, 0); lm_cc(S, pole[0], pole[1], 9.6, y0 + 19);
  lm_cyl(S, M.dark, 0.12, 0.12, 6, 5, pole[0], y0 + 19, pole[1]);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.6), new THREE.MeshLambertMaterial({ color: 0xb8321f, side: THREE.DoubleSide }));
  fl.position.set(pole[0] + 1.5, y0 + 23.2, pole[1]); fl.rotation.y = ang; S.root.add(fl); S.count++; S.flag = fl;
  S.triFort = tri;
  lm_reserve(S, f.x, f.z, 44);
}

function lm_oasis(S, x, z, r, palms, shrubs, pm, sm) {
  const g = lm_ground(x, z, 12, 12, 0), R = S.rnd, hw = TRACK.halfWidth;
  const pg = new THREE.CylinderGeometry(6.2, 6.6, 0.5, 20);
  if (!S.pondMat) { S.pondMat = new THREE.MeshStandardMaterial({ color: 0x2f9ec8, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88 }); S.grassMat = new THREE.MeshLambertMaterial({ color: 0x5f9a3a }); }
  const ring = new THREE.CylinderGeometry(9.5, 10.5, 0.4, 20);
  lm_mesh(S, ring, S.grassMat, x, g.mx - 0.15, z, 0); (S.oasisPos = S.oasisPos || []).push([x, g.mx, z]);
  lm_mesh(S, pg, S.pondMat, x, g.mx - 0.05, z, 0);
  lm_reserve(S, x, z, r + 6);
  let n = 0;
  for (let k = 0; k < palms * 6 && n < palms; k++) {
    const a = R() * 6.283, rr = 8 + R() * (r - 6), px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr, s = 0.8 + R() * 0.7;
    if (trackQuery(px, pz).dist < hw + 6 + 5.5 * s) continue;
    { const gp = groundHeight(px, pz); pm.push(lm_m4(px, gp - 0.3, pz, R() * 6.28, s)); lm_cc(S, px, pz, 0.45 * s + 0.3, gp + 7 * s); } n++;
  }
  n = 0;
  for (let k = 0; k < shrubs * 6 && n < shrubs; k++) {
    const a = R() * 6.283, rr = 7.5 + R() * (r - 4), px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr, s = 0.9 + R() * 0.9;
    if (trackQuery(px, pz).dist < hw + 6 + 2 * s) continue;
    sm.push(lm_m4(px, groundHeight(px, pz) - 0.2, pz, R() * 6.28, s * 1.3, s * 0.9, s * 1.3)); n++;
  }
}

function lm_camelGeo() {
  const C = 0xc9a26a, P = [];
  const bx = (w, h, d, x, y, z, rx, c) => P.push({ g: new THREE.BoxGeometry(w, h, d), m: new THREE.Matrix4().makeRotationX(rx || 0).setPosition(x, y, z), c: c || C });
  bx(1.0, 1.1, 2.6, 0, 2.2, 0);
  P.push({ g: new THREE.SphereGeometry(0.5, 8, 6), m: new THREE.Matrix4().makeScale(1, 1.1, 1.2).setPosition(0, 3.0, -0.2), c: 0xb98f58 });
  bx(0.38, 1.7, 0.4, 0, 3.1, 1.45, -0.45, 0xbf965f); bx(0.34, 0.4, 0.85, 0, 3.95, 2.0, 0, 0xc9a26a); bx(0.12, 0.7, 0.12, 0, 1.9, -1.4, 0.2, 0x8a6a40);
  bx(0.9, 0.12, 1.4, 0, 2.85, -0.1, 0, 0xb04a3a);
  return lm_merge(P, true);
}
function lm_caravan(S) {
  const hw = TRACK.halfWidth;
  let best = null;
  for (let t0 = 0.02; t0 < 0.92; t0 += 0.02) for (const sd of [-1, 1]) {
    const pts = []; let ok = true, sl = 0;
    for (let k = 0; k <= 26; k++) { const f = lm_frame(t0 + k * 7 / TRACK.length, sd * 40); if (trackQuery(f.x, f.z).dist < hw + 24 || lm_reserved(S, f.x, f.z, 4)) { ok = false; break; } pts.push({ x: f.x, z: f.z, g: groundHeight(f.x, f.z) }); }
    if (!ok) continue;
    for (let i = 1; i < pts.length; i++) sl += Math.abs(pts[i].g - pts[i - 1].g);
    const sc = sl + (t0 > 0.3 && t0 < 0.9 ? 25 : 0);
    if (!best || sc < best.sc) best = { sc, pts };
  }
  if (!best) return;
  const pts = best.pts, cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  const body = lm_camelGeo(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), leg = new THREE.BoxGeometry(0.22, 1.5, 0.24); leg.translate(0, -0.75, 0);
  const legMat = new THREE.MeshLambertMaterial({ color: 0xb8915c }), cs = [];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); g.scale.setScalar(1.2);
    const b = new THREE.Mesh(body, mat); g.add(b);
    const legs = [[0.35, 1.0], [-0.35, 1.0], [0.35, -0.95], [-0.35, -0.95]].map(([x, z]) => { const m = new THREE.Mesh(leg, legMat); m.position.set(x, 1.7, z); g.add(m); return m; });
    S.root.add(g); S.count += 5; cs.push({ g, b, legs, d: -i * 8, col: lm_cc(S, 0, 0, 1.5, 3.6) });
    cs[cs.length - 1].col.moving = true; (S.movCol = S.movCol || []).push(cs[cs.length - 1].col);
  }
  S.camels = { pts, cum, total: cum[cum.length - 1], cs, v: 1.7 };
  lm_camelStep(S, 0, 0);
}
function lm_camelStep(S, dt, time) {
  const C = S.camels; if (!C) return;
  for (let i = 0; i < C.cs.length; i++) {
    const c = C.cs[i]; c.d += C.v * dt;
    let d = ((c.d % (C.total + 16)) + (C.total + 16)) % (C.total + 16); if (d > C.total) { c.g.visible = false; c.col.x = 1e7; continue; } c.g.visible = true;
    let k = 1; while (k < C.cum.length - 1 && C.cum[k] < d) k++;
    const a = C.pts[k - 1], b = C.pts[k], u = (d - C.cum[k - 1]) / Math.max(0.001, C.cum[k] - C.cum[k - 1]);
    const x = lm_lerp(a.x, b.x, u), z = lm_lerp(a.z, b.z, u);
    c.g.position.set(x, groundHeight(x, z) + 0.05 + 0.04 * Math.abs(Math.sin(time * 3 + i)), z);
    c.g.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); c.col.x = x; c.col.z = z; c.col.top = c.g.position.y + 3.6;
    for (let j = 0; j < 4; j++) c.legs[j].rotation.x = Math.sin(time * 3 + i * 0.7 + (j === 0 || j === 3 ? 0 : Math.PI)) * 0.5;
    c.b.rotation.z = Math.sin(time * 1.5 + i) * 0.02;
  }
}

function lm_skyline(S) {
  const M = S.mats, hw = TRACK.halfWidth;
  const w = lm_windowTex('#3b86b4', '#a8d6ee', '#1c4f7a', '#d8f4ff', 0.25, 31);
  const glass = new THREE.MeshStandardMaterial({ map: w.map, emissive: 0xffffff, emissiveMap: w.emi, emissiveIntensity: 0.55, metalness: 0.55, roughness: 0.25 });
  let found = lm_skySites(S, 6, 230, 420, 30, 60);
  if (found.length < 4) found = found.concat(lm_skySites(S, 6 - found.length, 150, 420, 40, 60));
  const HS = [180, 130, 200, 150, 170, 120], sites = found.map((p, i) => [p.x, p.z, HS[i % 6], i % 4]);
  sites.forEach(([x, z, h, kind]) => {
    const q = trackQuery(x, z); if (q.dist < hw + 40 || lm_reserved(S, x, z, 20)) return;
    const ang = S.rnd() * 3, y0 = lm_site(S, x, z, 30, 30, ang), B = (geo, yy, mat) => lm_mesh(S, geo, mat || glass, x, y0 + yy, z, ang);
    if (kind === 0) { B(lm_taperBox(24, h, 24, 0.45, 48, 27), -1); lm_mesh(S, new THREE.ConeGeometry(0.4, 26, 6), M.gold, x, y0 + h - 1 + 13, z, 0); }
    else if (kind === 1) { B(lm_taperBox(20, h * 0.6, 20, 0.8, 48, 27), -1); B(lm_taperBox(15, h * 0.4, 15, 0.5, 48, 27), h * 0.6 - 1); }
    else if (kind === 2) { B(lm_taperBox(22, h, 22, 0.35, 48, 27), -1); const t = new THREE.Mesh(new THREE.TorusGeometry(15, 0.9, 6, 28), new THREE.MeshBasicMaterial({ color: 0x8fe6ff })); t.position.set(x, y0 + h * 0.62, z); t.rotation.x = Math.PI / 2; S.root.add(t); S.count++; }
    else { B(lm_taperBox(16, h * 0.75, 16, 0.7, 48, 27), -1); B(lm_taperBox(10, h * 0.25, 10, 0.3, 48, 27), h * 0.75 - 1); }
    lm_cc(S, x, z, [13, 11, 12, 9][kind], y0 + h);
    lm_reserve(S, x, z, 30);
  });
}

function lm_desert(S) {
  const hw = TRACK.halfWidth, R = S.rnd; lm_mats(S); const M = S.mats;
  S.triFort = []; S.triG = S.triG || [];
  lm_fort(S);
  // oases: around water zones + 3 extra spots
  const pm = [], sm = [], spots = [];
  let run = null;
  if (typeof surfaceAt === 'function') for (let t = 0; t < 1.0001; t += 0.002) {
    const s = trackSample(t), w = surfaceAt(s.x, s.z) === 'water';
    if (w) { if (!run) run = { a: t, b: t }; run.b = t; } else if (run) { spots.push((run.a + run.b) / 2); run = null; }
  }
  if (run) spots.push((run.a + run.b) / 2);
  for (const tc of spots.slice(0, 3)) {
    let best = null;
    for (const sd of [-1, 1]) for (let lat = 28; lat <= 52; lat += 4) for (let dt = -0.02; dt <= 0.02; dt += 0.01) {
      const f = lm_frame(tc + dt, sd * lat);
      if (lm_reserved(S, f.x, f.z, 18) || lm_minDist(f.x, f.z, 24, 24, 0, 2) < hw + 8) continue;
      const g = lm_ground(f.x, f.z, 20, 20, 0), sc = (g.mx - g.mn) + lat * 0.05;
      if (!best || sc < best.sc) best = { sc, x: f.x, z: f.z };
    }
    if (best) lm_oasis(S, best.x, best.z, 16, 11, 9, pm, sm);
  }
  for (let i = 0; i < 3; i++) { const p = lm_findFlat(S, 46, 130, 28, 4.5, 600); if (p) lm_oasis(S, p.x, p.z, 16, 11, 9, pm, sm); }
  S.oases = pm.length;
  lm_inst(S, lm_palmGeo(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), pm);
  const sh = new THREE.IcosahedronGeometry(1, 0); sh.translate(0, 0.6, 0);
  lm_inst(S, sh, new THREE.MeshLambertMaterial({ color: 0x4c8a38, flatShading: true }), sm);
  // houses
  const mh = [], mc = [], dh = [], found = [], fu = new THREE.BoxGeometry(1, 1, 1); fu.translate(0, 0.5, 0);
  for (let v = 0; v < 4; v++) {
    const cpt = lm_findFlat(S, 52, 140, 30, 9, 600); if (!cpt) continue;
    for (let k = 0; k < 30 && (v % 2 ? dh.length : mh.length) < 40; k++) {
      const a = R() * 6.28, r = 6 + R() * 28, x = cpt.x + Math.cos(a) * r, z = cpt.z + Math.sin(a) * r;
      if (lm_reserved(S, x, z, 6) || trackQuery(x, z).dist < hw + 16) continue;
      const g = lm_ground(x, z, 9, 9, 0); if (g.mx - g.mn > 3.5) continue;
      if (lm_minDist(x, z, 9, 9, 0, 2) < hw + 14) continue;
      const ang = R() * 6.28, mud = v % 2 === 0, sc = 0.85 + R() * 0.4, y0 = g.avg + 0.2;
      (mud ? mh : dh).push(lm_m4(x, y0, z, ang, sc));
      if (mud) { const c = new THREE.Color(1, 1, 1); c.offsetHSL((R() - 0.5) * 0.04, 0, (R() - 0.5) * 0.18); mc.push(c); }
      found.push(lm_m4(x, g.mn - 3, z, ang, 8.4 * sc, y0 + 0.2 - (g.mn - 3), 8.4 * sc));
      lm_reserve(S, x, z, 7);
      lm_cc(S, x, z, (mud ? 5.3 : 3.8) * sc, y0 + (mud ? 9 : 7.5) * sc);
    }
  }
  S.houses = mh.length + dh.length;
  lm_inst(S, lm_houseGeo(true), new THREE.MeshLambertMaterial({ vertexColors: true }), mh, mc);
  lm_inst(S, lm_houseGeo(false), new THREE.MeshLambertMaterial({ vertexColors: true }), dh);
  lm_inst(S, fu, M.found, found);
  // cacti
  lm_forest(S, lm_saguaroGeo(2), 70, { colR: 0.6, colH: 7, s0: 0.8, s1: 0.9, maxD: 230, maxY: 120 });
  lm_forest(S, lm_saguaroGeo(1), 60, { colR: 0.6, colH: 7, s0: 0.7, s1: 0.8, maxD: 230, maxY: 120 });
  lm_forest(S, lm_pearGeo(), 110, { colR: 1.2, colH: 2.5, s0: 0.8, s1: 0.8, maxD: 230, maxY: 120 });
  // dunes
  const dm = [], dc = [], hs = new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let k = 0; k < 400 && dm.length < 26; k++) {
    const x = (R() - 0.5) * 1100, z = (R() - 0.5) * 1100, sx = 28 + R() * 40, sz = sx * (0.5 + R() * 0.4), sy = 7 + R() * 12;
    const q = trackQuery(x, z); if (q.dist < hw + 6 + sx * 1.45 + 4 || q.dist > 260 || lm_reserved(S, x, z, sx * 0.8)) continue;
    const gg = lm_ground(x, z, sx, sz, 0); if (gg.mx > 75 || gg.mx - gg.mn > 7) continue;
    { const rot = R() * 3.1; dm.push(lm_m4(x, gg.mn - 0.8, z, rot, sx, sy, sz));
      const hl = Math.max(0, sx - sz) * 0.85, ux = Math.cos(rot), uz = -Math.sin(rot);
      lm_cs(S, x - ux * hl, z - uz * hl, x + ux * hl, z + uz * hl, sz * 0.8, gg.mn + sy * 0.55); }
    const c = new THREE.Color(0xe6c48a); c.offsetHSL((R() - 0.5) * 0.03, 0, (R() - 0.5) * 0.1); dc.push(c);
  }
  lm_inst(S, hs, new THREE.MeshLambertMaterial({ color: 0xffffff }), dm, dc);
  lm_skyline(S);
  lm_caravan(S);
  S.silFar = 0xcfa66a; lm_silhouettes(S);
  lm_gate(S, 0, 'desert', true);
}

// ---------- Moscow ----------
function lm_moscow(S) {
  const hw = TRACK.halfWidth;
  const cs = lm_cathSite(S); lm_cathedral(S, cs.x, cs.z);
  const hs = lm_skySites(S, 3, 140, 270, 26, 150);
  for (const [i, p] of hs.entries()) {
    const x = p.x, z = p.z, sc = [1.0, 1.05, 0.95][i], q = trackQuery(x, z), s = trackSample(q.t);
    lm_highrise(S, x, z, Math.atan2(-s.dz, s.dx) + 0.4, sc);
  }
  lm_fortWall(S, cs.sd);
  S.slabCount = lm_slabs(S, 16);
  lm_lamps(S, 0.935, 1.23);
  lm_forest(S, lm_pineGeo(true, 0x215239), 340, { colR: 0.5, colH: 9, s0: 0.9, s1: 0.9, maxD: 190, maxY: 95 });
  lm_snowbanks(S, 46);
  lm_gate(S, 0, 'moscow', true);
}

function buildLandmarks(themeId, group) {
  const noop = { update() {}, dispose() {} };
  if (themeId !== 'moscow_winter' && themeId !== 'desert' && themeId !== 'greatwall') return noop;
  const S = lm_ctx(group, themeId);
  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  try {
    lm_mats(S);
    if (themeId === 'greatwall') lm_greatWall(S); else if (themeId === 'desert') lm_desert(S); else lm_moscow(S);
    lm_finishInstanced(S);
  } catch (e) { console.error('landmarks build failed', e); }
  S.buildMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  let silInit = false;
  const fogC = new THREE.Color(), base = new THREE.Color(), far = new THREE.Color(0x56707c);
  return {
    stats: S, root: S.root, colliders: S.col, movingColliders: S.movCol || [],
    update(dt, time) {
      if (S.starGlow) {
        const p = 0.5 + 0.5 * Math.sin(time * 2.3 + 0.6);
        S.mats.starMat.emissiveIntensity = 1.1 + 0.8 * p; S.starGlow.opacity = 0.5 + 0.4 * p;
      }
      if (S.lampMat) {
        const f = 0.92 + 0.05 * Math.sin(time * 11) + 0.03 * Math.sin(time * 27.3 + 1);
        S.lampMat.color.setRGB(f, 0.89 * f, 0.66 * f); S.lampGlow.opacity = (S.winter ? 0.8 : 0.18) * f;
      }
      if (S.camels) lm_camelStep(S, dt, time);
      if (S.sil && !silInit) {
        const sc = S.root.parent && S.root.parent.parent, fog = (sc && sc.fog) || (S.root.parent && S.root.parent.fog);
        fogC.set(fog && fog.color ? fog.color : 0xb8c8d0);
        far.set(S.silFar || 0x56707c); for (const L of S.sil) L.m.color.copy(fogC).lerp(far, L.k);
        silInit = true;
      }
    },
    dispose() {
      S.root.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        const ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
        for (const m of ms) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); }
      });
      if (S.root.parent) S.root.parent.remove(S.root);
    }
  };
}
