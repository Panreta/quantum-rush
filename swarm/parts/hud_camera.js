// ---- hud_camera.js ----
let hud_camPlaced = false;
let hud_fov = 65;
const hud_camPos = new THREE.Vector3();
const hud_camLook = new THREE.Vector3();
const hud_camTarget = new THREE.Vector3();
const hud_lookTarget = new THREE.Vector3();

// [orchestrator v6.11] cameraSnap(): the next updateCamera jumps straight to the car instead of easing in.
// Used after a teleport (portal gates), so the camera does not swoop across the map for half a second.
function cameraSnap() { hud_camPlaced = false; }
function updateCamera(camera, car, dt) {
  const fx = Math.sin(car.angle), fz = Math.cos(car.angle);
  const cy = car.y || 0;
  hud_camTarget.set(car.x - fx * 10, cy + 4.5, car.z - fz * 10);
  hud_lookTarget.set(car.x + fx * 4, cy + 1, car.z + fz * 4);
  let first = false;
  if (!hud_camPlaced) {
    hud_camPos.copy(hud_camTarget);
    hud_camLook.copy(hud_lookTarget);
    hud_camPlaced = true;
    first = true;
    if (camera.far < 1600) { camera.far = 1600; camera.updateProjectionMatrix(); }
  } else {
    const k = 1 - Math.exp(-5 * dt);
    const ky = 1 - Math.exp(-(car.airborne ? 2.2 : 5) * dt);
    hud_camPos.x += (hud_camTarget.x - hud_camPos.x) * k;
    hud_camPos.z += (hud_camTarget.z - hud_camPos.z) * k;
    hud_camPos.y += (hud_camTarget.y - hud_camPos.y) * ky;
    hud_camLook.lerp(hud_lookTarget, 1 - Math.exp(-(car.airborne ? 4 : 8) * dt));
  }
  // clamp after smoothing so the camera never dips into hills
  const hud_minY = groundHeight(hud_camPos.x, hud_camPos.z) + 1.5;
  if (hud_camPos.y < hud_minY) hud_camPos.y = hud_minY;
  camera.position.copy(hud_camPos);
  if (car.stun > 0) {
    const k = Math.min(1, car.stun) * 0.6;
    camera.position.x += (Math.random() - 0.5) * k;
    camera.position.y += (Math.random() - 0.5) * k;
    camera.position.z += (Math.random() - 0.5) * k;
  }
  camera.lookAt(hud_camLook);
  // FOV
  const target = car.nitroT > 0 ? 82 : 65 + 13 * Math.min(1, Math.abs(car.speed || 0) / 72);
  hud_fov = first ? target : hud_fov + (target - hud_fov) * (1 - Math.exp(-4 * dt));
  if (first || Math.abs(camera.fov - hud_fov) > 0.05) {
    camera.fov = hud_fov;
    camera.updateProjectionMatrix();
  }
}

function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) seconds = 0;
  const totalMs = Math.floor(seconds * 1000);
  const m = Math.floor(totalMs / 60000);
  const s = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return m + ':' + String(s).padStart(2, '0') + '.' + String(ms).padStart(3, '0');
}

function hud_ordinal(n) {
  const m100 = n % 100;
  if (m100 >= 11 && m100 <= 13) return n + 'th';
  const m = n % 10;
  return n + (m === 1 ? 'st' : m === 2 ? 'nd' : m === 3 ? 'rd' : 'th');
}

function hud_css(color) {
  if (typeof color === 'string') return color;
  return '#' + (((color == null ? 0xffffff : color) >>> 0) & 0xffffff).toString(16).padStart(6, '0');
}

const HUD_CHIPS = {
  'ICE': '#9fe6ff', 'WATER': '#3d8bff', 'BURNING': '#ff8a1f', 'NITRO': '#9fe8ff', 'AIRBORNE': '#ffffff', 'PENALTY': '#ff4d4d', 'GHOST': '#c9a8ff',
  'SNOW': '#ffffff', 'STUNNED': '#ffe433', 'WRONG WAY': '#ff3030'
};
const HUD_ZONE_COL = { ice: '#9fe6ff', water: '#3d8bff', fire: '#ff8a1f', nitro: '#9fe8ff' };
const HUD_MM = 200;

// minimap static layer (auto-fits to the current track); sets h.mx / h.my
function hud_renderMap(h, world) {
  const N = 240, pts = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < N; i++) {
    const p = trackSample(i / N);
    pts.push(p);
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z; if (p.z > maxZ) maxZ = p.z;
  }
  const pad = 16;
  const scale = (HUD_MM - pad * 2) / Math.max(maxX - minX, maxZ - minZ, 1);
  const ox = HUD_MM / 2 - ((minX + maxX) / 2) * scale;
  const oy = HUD_MM / 2 - ((minZ + maxZ) / 2) * scale;
  // map: x right, z up (screen y = -z) so heading looks natural from above
  const mx = (x) => ox + x * scale;
  const my = (z) => HUD_MM - (oy + z * scale);
  h.mx = mx; h.my = my;
  const g = h.mapStatic.getContext('2d');
  g.clearRect(0, 0, HUD_MM, HUD_MM);
  g.fillStyle = 'rgba(5,8,18,.6)';
  g.fillRect(0, 0, HUD_MM, HUD_MM);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const path = () => {
    g.beginPath();
    for (let i = 0; i < N; i++) { if (i) g.lineTo(mx(pts[i].x), my(pts[i].z)); else g.moveTo(mx(pts[i].x), my(pts[i].z)); }
    g.closePath();
  };
  g.strokeStyle = 'rgba(56,232,255,.35)'; g.lineWidth = 9; path(); g.stroke();
  g.strokeStyle = '#2a3550'; g.lineWidth = 6; path(); g.stroke();
  g.strokeStyle = '#38e8ff'; g.lineWidth = 1; path(); g.stroke();
  const zones = (world && world.zones) || [];
  // snow: white strokes along the track between t0..t1
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3;
  for (const z of zones) {
    if (z.type !== 'snow') continue;
    if (z.t0 == null || z.t1 == null) continue;
    let a = z.t0, b = z.t1;
    if (b < a) b += 1;
    const steps = Math.max(2, Math.ceil((b - a) * N));
    g.beginPath();
    for (let i = 0; i <= steps; i++) {
      const p = trackSample(a + (b - a) * i / steps);
      if (i) g.lineTo(mx(p.x), my(p.z)); else g.moveTo(mx(p.x), my(p.z));
    }
    g.stroke();
  }
  for (const z of zones) {
    if (z.type === 'snow') continue;
    g.fillStyle = HUD_ZONE_COL[z.type] || '#fff';
    g.shadowColor = g.fillStyle; g.shadowBlur = 6;
    g.beginPath(); g.arc(mx(z.x), my(z.z), 4, 0, Math.PI * 2); g.fill();
  }
  g.shadowBlur = 0;
  const nitros = (world && world.nitros) || [];
  g.fillStyle = '#fff'; g.shadowColor = '#9fe8ff'; g.shadowBlur = 5;
  for (const n of nitros) { if (n.active === false) continue; g.beginPath(); g.arc(mx(n.x), my(n.z), 2, 0, Math.PI * 2); g.fill(); }
  g.shadowBlur = 0;
  const s0 = pts[0];
  g.strokeStyle = '#fff'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(mx(s0.x) - s0.dz * 5, my(s0.z) - s0.dx * 5);
  g.lineTo(mx(s0.x) + s0.dz * 5, my(s0.z) + s0.dx * 5); g.stroke();
}

function hudSetWorld(hud, world) { hud_renderMap(hud, world); }

function createHUD(world) {
  const style = document.createElement('style');
  style.textContent = `
    #hud_root{position:fixed;inset:0;pointer-events:none;font-family:ui-monospace,Menlo,Consolas,monospace;color:#e8fbff;z-index:10;user-select:none;text-shadow:0 0 8px rgba(56,232,255,.7)}
    #hud_root .hud_glass{position:absolute;background:rgba(10,15,30,.55);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);border:1px solid rgba(56,232,255,.35);border-radius:12px;padding:8px 16px;box-shadow:0 0 14px rgba(56,232,255,.18),inset 0 0 10px rgba(255,61,240,.08)}
    #hud_timeBox{top:14px;left:50%;transform:translateX(-50%);text-align:center;min-width:200px}
    #hud_time{font-size:38px;font-weight:bold;color:#38e8ff;letter-spacing:2px}
    #hud_laps{font-size:13px;color:#ff9af6;text-shadow:0 0 6px rgba(255,61,240,.8);margin-top:2px;white-space:pre}
    #hud_posBox{top:14px;left:14px}
    #hud_pos{font-size:54px;font-weight:bold;line-height:1;color:#fff;text-shadow:0 0 12px #38e8ff,0 0 24px rgba(56,232,255,.6)}
    #hud_pos small{font-size:22px;color:#ff3df0;text-shadow:0 0 8px #ff3df0;margin-left:6px}
    #hud_lap{font-size:16px;color:#38e8ff;margin-top:4px;letter-spacing:2px}
    #hud_chips{position:absolute;top:128px;right:14px;display:flex;flex-direction:column;align-items:flex-end;gap:6px}
    .hud_chip{padding:4px 12px;border-radius:999px;font-weight:bold;font-size:15px;letter-spacing:2px;background:rgba(10,15,30,.6);border:1px solid currentColor;box-shadow:0 0 10px currentColor;text-shadow:0 0 6px currentColor}
    .hud_blink{animation:hud_blink .5s steps(2,start) infinite}
    @keyframes hud_blink{to{opacity:.2}}
    #hud_speedBox{bottom:20px;right:20px;width:230px;text-align:right}
    #hud_speed{font-size:48px;font-weight:bold;color:#fff;text-shadow:0 0 12px #38e8ff}
    #hud_speed small{font-size:16px;color:#38e8ff;margin-left:6px}
    #hud_alt{font-size:12px;letter-spacing:2px;color:#9fe8ff;margin-top:2px}
    #hud_pips{display:flex;gap:6px;justify-content:flex-end;margin-top:6px}
    .hud_pip{width:12px;height:26px;border-radius:7px;border:1px solid rgba(159,232,255,.45);background:rgba(0,0,0,.35);box-shadow:none}
    .hud_pip.on{background:linear-gradient(#fff,#9fe8ff);border-color:#fff;box-shadow:0 0 10px #9fe8ff,0 0 18px rgba(56,232,255,.7)}
    #hud_pips.pulse .hud_pip.on{animation:hud_pulse .45s ease-in-out infinite alternate}
    @keyframes hud_pulse{from{filter:brightness(.8)}to{filter:brightness(1.6);box-shadow:0 0 16px #fff,0 0 28px #38e8ff}}
    .hud_glow{animation:hud_pulse .45s ease-in-out infinite alternate}
    #hud_mapBox{bottom:20px;left:20px;padding:4px;line-height:0}
    #hud_map{width:200px;height:200px;border-radius:8px}
    #hud_help{white-space:nowrap;position:absolute;bottom:8px;left:50%;transform:translateX(-50%);font-size:12px;color:rgba(200,240,255,.65);text-shadow:0 0 4px #000;letter-spacing:1px}
    #hud_toasts{position:absolute;top:30%;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:6px}
    .hud_toast{font-size:28px;font-weight:bold;letter-spacing:3px;animation:hud_fade 1.2s ease-out forwards;text-shadow:0 0 12px currentColor,0 2px 4px #000}
    @keyframes hud_fade{0%{opacity:0;transform:translateY(8px) scale(.9)}12%{opacity:1;transform:translateY(0) scale(1.05)}55%{opacity:1}100%{opacity:0;transform:translateY(-22px)}}

    #hud_scoreBox{top:14px;right:14px;width:240px;text-align:right;padding:6px 16px 8px;box-sizing:border-box}
    #hud_scoreLbl{font-size:11px;letter-spacing:4px;color:#ff9af6;text-shadow:0 0 6px rgba(255,61,240,.8)}
    #hud_score{font-size:36px;font-weight:bold;line-height:1.1;color:#fff;font-variant-numeric:tabular-nums;text-shadow:0 0 12px #38e8ff,0 0 24px rgba(56,232,255,.5)}
    #hud_comboRow{height:24px;margin-top:2px;display:flex;align-items:center;justify-content:flex-end;gap:10px;visibility:hidden}
    #hud_comboBar{flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.12);overflow:hidden}
    #hud_comboFill{height:100%;width:100%;background:#ff3df0;box-shadow:0 0 8px #ff3df0;border-radius:3px}
    #hud_combo{font-size:22px;font-weight:bold;color:#ff3df0;padding:0 10px;border:1px solid currentColor;border-radius:8px;background:rgba(10,15,30,.6);line-height:22px;animation:hud_cpulse .5s ease-in-out infinite alternate}
    @keyframes hud_cpulse{from{transform:scale(1)}to{transform:scale(1.1)}}
    #hud_pops{position:absolute;top:118px;right:270px;width:300px;display:flex;flex-direction:column;align-items:flex-end;gap:4px}
    .hud_pop{font-size:18px;font-weight:bold;letter-spacing:1px;white-space:nowrap;animation:hud_pop 1.4s ease-out forwards;text-shadow:0 0 10px currentColor,0 2px 4px #000}
    @keyframes hud_pop{0%{opacity:0;transform:translateY(14px) scale(.8)}12%{opacity:1;transform:translateY(0) scale(1.1)}60%{opacity:1}100%{opacity:0;transform:translateY(-26px)}}
    #hud_results{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:min(640px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow-y:auto;box-sizing:border-box;display:none;padding:18px 28px 14px;text-align:center;background:rgba(10,15,30,.78);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid #ff3df0;border-radius:16px;box-shadow:0 0 28px rgba(255,61,240,.4),0 0 18px rgba(56,232,255,.3);scrollbar-width:none}
    #hud_results h1{margin:0;font-size:30px;letter-spacing:5px;color:#fff;text-shadow:0 0 14px #38e8ff}
    #hud_results .r_sub{font-size:16px;letter-spacing:3px;color:#ff9af6;margin:4px 0 10px;text-shadow:0 0 8px rgba(255,61,240,.8)}
    #hud_results .r_cols{display:flex;gap:24px;text-align:left}
    #hud_results .r_col{flex:1;min-width:0}
    #hud_results .r_h{font-size:11px;letter-spacing:3px;color:#38e8ff;border-bottom:1px solid rgba(56,232,255,.35);padding-bottom:3px;margin-bottom:4px}
    #hud_results table{width:100%;border-collapse:collapse;font-size:14px}
    #hud_results td{padding:2px 4px;white-space:nowrap;color:#e8fbff}
    #hud_results td.n{text-align:right;width:28px;color:#9fe8ff}
    #hud_results td.nm{color:#e8fbff;width:100%}
    #hud_results td.t{text-align:right;font-variant-numeric:tabular-nums}
    #hud_results tr.me{background:rgba(56,232,255,.18);color:#fff;font-weight:bold;box-shadow:inset 0 0 0 1px rgba(56,232,255,.6)}
    #hud_results .r_bd{display:flex;justify-content:space-between;font-size:14px;padding:2px 0;gap:8px}
    #hud_results .r_bd span:last-child{font-variant-numeric:tabular-nums;font-weight:bold}
    #hud_results .r_fin{display:flex;align-items:center;justify-content:center;gap:28px;margin:12px 0 4px}
    #hud_results .r_big{font-size:60px;font-weight:bold;line-height:1;color:#fff;font-variant-numeric:tabular-nums;text-shadow:0 0 16px #38e8ff,0 0 32px rgba(56,232,255,.6)}
    #hud_results .r_grade{font-size:64px;font-weight:bold;line-height:1;width:84px;height:84px;display:flex;align-items:center;justify-content:center;border:3px solid currentColor;border-radius:16px;text-shadow:0 0 16px currentColor;box-shadow:0 0 18px currentColor,inset 0 0 14px rgba(255,255,255,.1)}
    #hud_results .r_best{font-size:14px;letter-spacing:3px;color:#9fe8ff;margin-top:2px}
    #hud_results .r_new{display:inline-block;font-size:16px;font-weight:bold;letter-spacing:4px;color:#ff3df0;padding:3px 14px;border:2px solid #ff3df0;border-radius:999px;text-shadow:0 0 10px #ff3df0;animation:hud_newp .6s ease-in-out infinite alternate}
    @keyframes hud_newp{from{box-shadow:0 0 6px #ff3df0;transform:scale(1)}to{box-shadow:0 0 22px #ff3df0,inset 0 0 8px rgba(255,61,240,.5);transform:scale(1.07)}}
    #hud_results .r_foot{margin-top:10px;font-size:12px;letter-spacing:2px;color:rgba(200,240,255,.7)}
    @media (max-width:760px),(max-height:660px){#hud_results{padding:10px 18px 8px}#hud_results h1{font-size:22px}#hud_results .r_sub{font-size:13px;margin:2px 0 6px}#hud_results .r_cols{gap:14px}#hud_results table,#hud_results .r_bd{font-size:12px}#hud_results .r_big{font-size:40px}#hud_results .r_grade{font-size:42px;width:56px;height:56px}#hud_results .r_fin{margin:6px 0 2px;gap:18px}}
    #hud_msg{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font-size:34px;text-align:center;white-space:pre-line;padding:20px 36px;display:none;line-height:1.4;background:rgba(10,15,30,.6);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border:1px solid #ff3df0;border-radius:16px;box-shadow:0 0 28px rgba(255,61,240,.4),0 0 18px rgba(56,232,255,.3);color:#fff;text-shadow:0 0 12px #38e8ff}
  `;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'hud_root';
  root.innerHTML =
    '<div id="hud_timeBox" class="hud_glass"><div id="hud_time">0:00.000</div><div id="hud_laps"></div></div>' +
    '<div id="hud_posBox" class="hud_glass"><div id="hud_pos">1st<small>/ 6</small></div><div id="hud_lap">LAP 1/3</div></div>' +
    '<div id="hud_scoreBox" class="hud_glass"><div id="hud_scoreLbl">SCORE</div><div id="hud_score">0</div>' +
    '<div id="hud_comboRow"><div id="hud_comboBar"><div id="hud_comboFill"></div></div><div id="hud_combo">×2</div></div></div>' +
    '<div id="hud_chips"></div><div id="hud_pops"></div>' +
    '<div id="hud_speedBox" class="hud_glass"><div id="hud_speed">0<small>km/h</small></div>' +
    '<div id="hud_alt">ALT 0 m</div><div id="hud_pips"><div class="hud_pip"></div><div class="hud_pip"></div><div class="hud_pip"></div></div></div>' +
    '<div id="hud_mapBox" class="hud_glass"><canvas id="hud_map" width="' + HUD_MM + '" height="' + HUD_MM + '"></canvas></div>' +
    '<div id="hud_help">↑↓←→ drive · SHIFT nitro · R restart · ESC pause · M music</div>' +
    '<div id="hud_toasts"></div><div id="hud_msg"></div><div id="hud_results"></div>';
  document.body.appendChild(root);
  const q = (id) => root.querySelector('#' + id);

  const off = document.createElement('canvas');
  off.width = off.height = HUD_MM;
  const hudObj = { mapStatic: off, mx: null, my: null };
  hud_renderMap(hudObj, world);

  const mapCanvas = q('hud_map');
  return {
    root, mapCtx: mapCanvas.getContext('2d'), mapStatic: off, mx: hudObj.mx, my: hudObj.my,
    time: q('hud_time'), laps: q('hud_laps'), pos: q('hud_pos'), lap: q('hud_lap'),
    chips: q('hud_chips'), speed: q('hud_speed'), alt: q('hud_alt'), pips: q('hud_pips'), pipEls: Array.from(root.querySelectorAll('.hud_pip')),
    toasts: q('hud_toasts'), msg: q('hud_msg'), results: q('hud_results'),
    score: q('hud_score'), comboRow: q('hud_comboRow'), combo: q('hud_combo'), comboFill: q('hud_comboFill'), pops: q('hud_pops'),
    scoreShown: 0, scoreFrom: 0, scoreTarget: 0, scoreT0: 0, scoreTxt: '0', comboVal: 1, comboW: -1,
    last: { time: '', laps: '', pos: '', lap: '', chips: null, speed: '', alt: '', nitro: -1, pulse: null }
  };
}

function hudUpdate(hud, s) {
  const L = hud.last;
  let v = formatTime(s.time);
  if (v !== L.time) { L.time = v; hud.time.textContent = v; }
  v = 'BEST ' + (s.best == null ? '--:--.---' : formatTime(s.best)) + '   LAST ' + (s.lastLap == null ? '--:--.---' : formatTime(s.lastLap));
  if (v !== L.laps) { L.laps = v; hud.laps.textContent = v; }
  v = hud_ordinal(s.place) + '|' + s.total;
  if (v !== L.pos) {
    L.pos = v;
    hud.pos.textContent = hud_ordinal(s.place);
    const sm = document.createElement('small');
    sm.textContent = '/ ' + s.total;
    hud.pos.appendChild(sm);
  }
  v = 'LAP ' + Math.min(s.lap, s.laps) + '/' + s.laps;
  if (v !== L.lap) { L.lap = v; hud.lap.textContent = v; }

  const st = s.status || [];
  const key = st.map((n) => typeof n === 'string' ? n : n.text + '|' + (n.color || '')).join(',');
  if (key !== L.chips) {
    L.chips = key;
    hud.chips.textContent = '';
    for (const ent of st) {
      const name = typeof ent === 'string' ? ent : ent.text; // v6.4: scene chips are {text, color}
      const c = document.createElement('div');
      c.className = 'hud_chip' + (name === 'WRONG WAY' ? ' hud_blink' : name === 'NITRO' ? ' hud_glow' : '');
      c.style.color = (typeof ent === 'string' ? HUD_CHIPS[name] : ent.color) || '#fff';
      if (name === 'SNOW') c.style.boxShadow = '0 0 12px #dff6ff,0 0 22px rgba(190,235,255,.7),inset 0 0 8px rgba(255,255,255,.35)';
      c.textContent = name;
      hud.chips.appendChild(c);
    }
  }

  const kmh = Math.round(Math.abs(s.speed) * 3.6);
  if (kmh !== L.speed) {
    L.speed = kmh;
    hud.speed.textContent = kmh;
    const sm = document.createElement('small'); sm.textContent = 'km/h'; hud.speed.appendChild(sm);
  }
  v = 'ALT ' + Math.round(s.altitude || 0) + ' m';
  if (v !== L.alt) { L.alt = v; hud.alt.textContent = v; }
  const nc = Math.max(0, Math.min(3, s.nitro | 0));
  if (nc !== L.nitro) {
    L.nitro = nc;
    for (let i = 0; i < 3; i++) hud.pipEls[i].classList.toggle('on', i < nc);
  }
  const pulse = (s.nitroT || 0) > 0;
  if (pulse !== L.pulse) { L.pulse = pulse; hud.pips.classList.toggle('pulse', pulse); }

  // score
  const tgt = Math.round(s.score || 0);
  const now = performance.now();
  if (tgt !== hud.scoreTarget) { hud.scoreFrom = hud.scoreShown; hud.scoreTarget = tgt; hud.scoreT0 = now; }
  if (hud.scoreShown !== hud.scoreTarget) {
    const k = Math.min(1, (now - hud.scoreT0) / 400);
    const e = 1 - (1 - k) * (1 - k);
    hud.scoreShown = k >= 1 ? hud.scoreTarget : Math.round(hud.scoreFrom + (hud.scoreTarget - hud.scoreFrom) * e);
    const txt = hud.scoreShown.toLocaleString('en-US');
    if (txt !== hud.scoreTxt) { hud.scoreTxt = txt; hud.score.textContent = txt; }
  }
  const cb = Math.max(1, Math.min(4, Math.round(s.combo || 1)));
  if (cb !== hud.comboVal) {
    hud.comboVal = cb;
    hud.comboRow.style.visibility = cb > 1 ? 'visible' : 'hidden';
    if (cb > 1) {
      const a = (cb - 1) / 3, c = hud.combo;
      c.textContent = '×' + cb;
      c.style.boxShadow = '0 0 ' + Math.round(8 + 22 * a) + 'px rgba(255,61,240,' + (0.5 + 0.5 * a).toFixed(2) + '),inset 0 0 ' + Math.round(4 + 8 * a) + 'px rgba(255,61,240,.4)';
      c.style.textShadow = '0 0 ' + Math.round(6 + 14 * a) + 'px #ff3df0';
      c.style.fontSize = (20 + 4 * cb) + 'px';
      c.style.animationDuration = (0.6 - 0.1 * cb).toFixed(2) + 's';
    }
  }
  if (cb > 1) {
    const w = Math.round(Math.max(0, Math.min(1, (s.comboT || 0) / 4)) * 100);
    if (w !== hud.comboW) { hud.comboW = w; hud.comboFill.style.width = w + '%'; }
  }

  // minimap
  const ctx = hud.mapCtx;
  ctx.clearRect(0, 0, HUD_MM, HUD_MM);
  ctx.drawImage(hud.mapStatic, 0, 0);
  const cars = s.cars || [];
  let player = null;
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (c.isPlayer) { player = c; continue; }
    ctx.fillStyle = hud_css(c.color);
    ctx.beginPath(); ctx.arc(hud.mx(c.x), hud.my(c.z), 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // [orchestrator v5.1] the best model's car(s): pulsing gold ring + star, drawn on top
  const bm = s.bestModel, bmPulse = 0.5 + 0.5 * Math.sin(performance.now() / 180);
  for (let i = 0; i < cars.length; i++) {
    const c = cars[i];
    if (!c.isBest) continue; // v6.11: the player gets the star too when they lead
    const x = hud.mx(c.x), y = hud.my(c.z);
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2; ctx.shadowColor = '#ffd24a'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(x, y, 6 + 3 * bmPulse, 0, Math.PI * 2); ctx.stroke(); ctx.shadowBlur = 0;
    ctx.fillStyle = hud_css(c.color); ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd24a'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText('★', x, y - 8);
  }
  if (bm) {
    ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
    const txt = '★ 1st: ' + bm.name, w = ctx.measureText(txt).width; // v6.11: whoever leads right now, 'YOU' included
    ctx.fillStyle = 'rgba(8,12,28,0.75)'; ctx.fillRect(4, HUD_MM - 20, w + 10, 16);
    ctx.fillStyle = '#ffd24a'; ctx.fillText(txt, 9, HUD_MM - 6);
  }
  if (player) {
    const px = hud.mx(player.x), py = hud.my(player.z);
    ctx.fillStyle = hud_css(player.color);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.sin(player.angle) * 13, py - Math.cos(player.angle) * 13);
    ctx.stroke();
  }
}

function hudShowMessage(hud, text) { hud.msg.textContent = text; hud.msg.style.display = 'block'; }
function hudHideMessage(hud) { hud.msg.style.display = 'none'; }

function hudToast(hud, text, color) {
  const d = document.createElement('div');
  d.className = 'hud_toast';
  d.style.color = color == null ? '#38e8ff' : hud_css(color);
  d.textContent = text;
  hud.toasts.appendChild(d);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 1250);
  while (hud.toasts.children.length > 5) hud.toasts.removeChild(hud.toasts.firstChild);
}


function hudScorePopup(hud, text, color) {
  const d = document.createElement('div');
  d.className = 'hud_pop';
  d.style.color = color == null ? '#38e8ff' : hud_css(color);
  d.textContent = text;
  hud.pops.appendChild(d);
  setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 1450);
  while (hud.pops.children.length > 4) hud.pops.removeChild(hud.pops.firstChild);
}

const HUD_GRADE_COL = { 'S++': '#ff5cf0', 'S+': '#ffb02e', S: '#ffd24a', A: '#38e8ff', B: '#5dff8a', C: '#ffffff', D: '#8a93a6', F: '#ff4d4d' }; // [orchestrator v5] B → S++

function hudShowResults(hud, r) {
  const el = hud.results;
  el.textContent = '';
  const add = (parent, tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    parent.appendChild(e);
    return e;
  };
  if (r.failed) { // v6.4: the scene ended the race (e.g. crushed by a demon three times)
    const h = add(el, 'h1', '', 'RACE FAILED'); h.style.textShadow = '0 0 14px #ff3030'; h.style.color = '#ffd0d0';
    add(el, 'div', 'r_sub', String(r.failed).toUpperCase());
  } else {
    add(el, 'h1', '', 'RACE COMPLETE');
    add(el, 'div', 'r_sub', 'YOU FINISHED ' + hud_ordinal(r.place).toUpperCase() + ' / ' + r.total);
  }
  const cols = add(el, 'div', 'r_cols');
  const c1 = add(cols, 'div', 'r_col');
  add(c1, 'div', 'r_h', 'PLACE · DRIVER · TIME');
  const tb = add(add(c1, 'table'), 'tbody');
  for (const row of (r.rows || [])) {
    const tr = add(tb, 'tr', row.isPlayer ? 'me' : '');
    add(tr, 'td', 'n', String(row.place));
    add(tr, 'td', 'nm', row.name);
    add(tr, 'td', 't', row.dnf ? 'DNF' : row.time == null ? 'racing…' : formatTime(row.time));
  }
  const c2 = add(cols, 'div', 'r_col');
  add(c2, 'div', 'r_h', 'SCORE BREAKDOWN');
  for (const b of (r.breakdown || [])) {
    const p = b.points || 0;
    const line = add(c2, 'div', 'r_bd');
    add(line, 'span', '', b.label);
    const v = add(line, 'span', '', (p >= 0 ? '+' : '−') + Math.abs(p).toLocaleString('en-US'));
    v.style.color = p >= 0 ? '#5dff8a' : '#ff5a5a';
  }
  const fin = add(el, 'div', 'r_fin');
  const mid = add(fin, 'div');
  add(mid, 'div', 'r_big', Math.round(r.score || 0).toLocaleString('en-US'));
  if (r.isNewBest) add(add(mid, 'div', 'r_best'), 'span', 'r_new', 'NEW BEST');
  else add(mid, 'div', 'r_best', 'BEST ' + Math.round(r.best || 0).toLocaleString('en-US'));
  const g = add(fin, 'div', 'r_grade', r.grade || 'B');
  if ((r.grade || '').length > 1) { g.style.width = 'auto'; g.style.padding = '0 14px'; g.style.minWidth = '84px'; } // S+ / S++
  g.style.color = HUD_GRADE_COL[r.grade] || '#fff';
  add(el, 'div', 'r_foot', 'R race again · Q main menu');
  el.scrollTop = 0;
  el.style.display = 'block';
}
function hudHideResults(hud) { hud.results.style.display = 'none'; }
