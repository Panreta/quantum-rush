// ===== ORCHESTRATOR: renderer, race control, main loop =====
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 2000);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const input = createInput();

// ---- Music: browsers only allow audio after a user gesture, so start on the first key/click ----
const music = createMusic();
function main_unlockAudio() {
  musicStart(music);
  window.removeEventListener('keydown', main_unlockAudio, true);
  window.removeEventListener('pointerdown', main_unlockAudio, true);
}
window.addEventListener('keydown', main_unlockAudio, true);     // registered before the menu's capture listener
window.addEventListener('pointerdown', main_unlockAudio, true);

// ---- Settings menu (laps + music volume), shown before every race ----
const menu = createMenu({ laps: 3, musicVolume: 0.6 });
const main_initial = menuGetSettings(menu);
musicSetVolume(music, main_initial.musicVolume);
menu.onChange = (st) => {
  musicSetVolume(music, st.musicVolume);
  // live preview of the scene behind the menu (debounced so cycling quickly doesn't rebuild every step)
  clearTimeout(main_themeTimer);
  main_themeTimer = setTimeout(() => main_setTheme(st.theme), 250);
};
menu.onStart = (st) => { startRace(st); };
let main_themeTimer = 0;

// ---- World: one per scene; switching scenes disposes the old one (track layout is identical in all scenes) ----
const MAIN_THEMES = ['alien', 'moscow_winter', 'desert', 'greatwall'].concat(WORLD_SCENE_LIST.map((d) => d.id)); // v6: + registered scenes
let world = createWorld(scene, MAIN_THEMES.includes(main_initial.theme) ? main_initial.theme : 'alien');
const hud = createHUD(world);
musicSetTheme(music, world.theme);
function main_setTheme(theme) {
  if (!MAIN_THEMES.includes(theme) || theme === world.theme) return;
  world.dispose();
  world = createWorld(scene, theme);   // also switches the track (each scene has its own)
  main_checkTrackVer(theme);           // v6.8: forget records from an older version of this track
  rlSetWorld(rl, world);               // v5: brains + stats are per scene
  musicSetTheme(music, theme);         // music style follows the scene (Chinese-style score on the Great Wall)
  hudSetWorld(hud, world);             // redraw the minimap for the new track
  if (race.state === 'MENU') main_placeGrid(); // cars onto the new track's grid
}

// ---- High scores per scene + lap count ----
const MAIN_BEST_KEY = 'quantumRushBest2'; // v2: per-scene tracks (old bests were for the shared track)
function main_loadBest() { try { return JSON.parse(localStorage.getItem(MAIN_BEST_KEY)) || {}; } catch (e) { return {}; } }
function main_saveBest(map) { try { localStorage.setItem(MAIN_BEST_KEY, JSON.stringify(map)); } catch (e) { /* storage unavailable */ } }
let main_best = main_loadBest();
menuSetHighScores(menu, main_best);
// [orchestrator v6.8] a scene that reshapes its track bumps `ver` in its worldRegisterScene def. Everything earned on the
// old track (rival brains, their stats and lap records, the player's best scores for that map) is then forgotten ONCE.
// Maps without `ver` count as version 0, so nothing changes for them.
const MAIN_TRKVER_KEY = 'quantumRushTrackVer';
function main_checkTrackVer(theme) {
  const def = WORLD_SCENES[theme], ver = (def && def.ver) | 0;
  let m = {}; try { m = JSON.parse(localStorage.getItem(MAIN_TRKVER_KEY)) || {}; } catch (e) { m = {}; }
  if ((m[theme] | 0) === ver) return false;
  rlForgetTheme(rl, theme);
  let n = 0; for (const k of Object.keys(main_best)) if (k.indexOf(theme + '-') === 0) { delete main_best[k]; n++; }
  if (n) { main_saveBest(main_best); menuSetHighScores(menu, main_best); }
  m[theme] = ver; try { localStorage.setItem(MAIN_TRKVER_KEY, JSON.stringify(m)); } catch (e) { /* storage unavailable */ }
  return true;
}

const RACERS = [
  { name: 'VORTEX',  color: 0x38e8ff },
  { name: 'SOLARIS', color: 0xffb400 },
  { name: 'YOU',     color: 0xff2a2a, isPlayer: true },
  { name: 'HEXA',    color: 0xb04dff },
  { name: 'NOVA',    color: 0x3dff8a },
  { name: 'ZENITH',  color: 0xff3df0 },
];
const cars = RACERS.map((r) => createCar(scene, { color: r.color, name: r.name, isPlayer: !!r.isPlayer }));
const player = cars.find((c) => c.isPlayer);

// ---- v5 AI LAB: each rival drives with a chosen algorithm (rl_core.js / rl_nets.js); the Lab UI trains + compares them ----
const MAIN_HEX = (n) => '#' + n.toString(16).padStart(6, '0');
const rivals = cars.filter((c) => !c.isPlayer);
const rl = createRL();
main_checkTrackVer(world.theme);
rlSetWorld(rl, world);
const lab = createLab(rl, rivals.map((c, i) => ({ name: c.name, color: MAIN_HEX(RACERS.filter((r) => !r.isPlayer)[i].color) })));
function main_algoDef(id) { return (RL_ALGOS && RL_ALGOS[id]) || { id, name: id, short: id }; }
function main_makeTag(car) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  spr.scale.set(6.4, 1.6, 1); spr.position.y = 3.6; spr.renderOrder = 5;
  car.mesh.add(spr);
  car._tag = { cv, tex, spr };
}
function main_drawTag(car) {
  const { cv, tex } = car._tag, g = cv.getContext('2d'), def = main_algoDef(car.rlAlgo);
  g.clearRect(0, 0, 256, 64);
  g.fillStyle = 'rgba(8,12,28,0.72)'; g.beginPath(); g.roundRect(4, 8, 248, 48, 14); g.fill();
  g.strokeStyle = def.color || '#9fe8ff'; g.lineWidth = 3; g.stroke();
  g.font = 'bold 28px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = def.color || '#ffffff'; g.fillText((car.isBest ? '★ ' : '') + (def.name || def.id) + (car.isBest ? ' · LEADER' : ''), 128, 33);
  tex.needsUpdate = true;
}
function main_applySlots(ids) {
  rivals.forEach((c, i) => { c.rlAlgo = ids[i] || 'classic'; c._rl = null; if (!c._tag) main_makeTag(c); main_drawTag(c); });
  menuSetRivals(menu, rivals.map((c, i) => ({ name: c.name, color: MAIN_HEX(RACERS.filter((r) => !r.isPlayer)[i].color), algo: c.rlAlgo, short: main_algoDef(c.rlAlgo).short || c.rlAlgo })));
}
main_applySlots(rlGetSlots(rl));
let main_bestT = 0;
lab.onSlotsChange = (ids) => main_applySlots(ids);
lab.onClose = () => { labHide(lab); menu.root.style.visibility = ''; main_applySlots(rlGetSlots(rl)); };
menu.onLab = () => { menu.root.style.visibility = 'hidden'; labShow(lab); }; // the Lab replaces the menu while open
// ---- v5.1 (user request): always mark the BEST model so you can see where it is (minimap + 3D tag) ----
// Best = the rival algorithm with the fastest measured lap on this scene: its benchmark lap, its best race lap, or
// (if it has only trained) the lap time implied by its training pace. Every car using that algorithm is marked.
function main_algoLap(st) {
  if (!st) return Infinity;
  let lap = Infinity;
  if (st.bench && st.bench.lapTime) lap = Math.min(lap, st.bench.lapTime);
  if (st.race && st.race.bestLap) lap = Math.min(lap, st.race.bestLap);
  if (st.recentPace > 1 && st.episodes >= 5) lap = Math.min(lap, TRACK.length / st.recentPace);
  return lap;
}
// [orchestrator v6.10] user: "the first car to be star means the first car in each game, not keeping the last one".
// The star now marks the rival LEADING THIS RACE (live, by current place), not the model with the best saved lap.
// Outside a race there is no leader yet, so nothing is starred.
function main_updateBest() {
  let lead = null;
  if (race.state !== 'MENU') {
    for (const c of cars) { // v6.11 user: the star belongs to whoever is 1st, INCLUDING the player
      if (!lead) { lead = c; continue; }
      const a = c.place || 99, b = lead.place || 99;
      if (a < b || (a === b && (c.prog || 0) > (lead.prog || 0))) lead = c;
    }
  }
  race.bestModel = lead ? { name: lead.isPlayer ? 'YOU' : main_algoDef(lead.rlAlgo).name, car: lead.name,
    isPlayer: !!lead.isPlayer, color: lead.isPlayer ? '#ffd24a' : (main_algoDef(lead.rlAlgo).color || '#ffd24a') } : null;
  for (const c of cars) {
    const on = c === lead;
    if (on === !!c.isBest) continue;
    c.isBest = on;
    if (!c.isPlayer && c._tag) main_drawTag(c); // v6.11b: the star lives on the minimap only (user: the one on the car was ugly)
  }
}
const MAIN_DIFF_SCALE = { easy: 1.3, standard: 0, hard: 0.8 };
const MAIN_DIFF_NITRO = { easy: 1.6 }; // v5.8: Easy = 1.3× speed, but nitro bursts boost to 1.6×
function main_diffName() { return (race.difficulty || 'standard').toUpperCase(); }
// ---- v5.6 (user request): NITRO TAKEDOWNS. A car with nitro burning that rams another car hard enough makes it crash
// (spin-out: 1.4 s without control, most speed lost, knocked away). Your nitro rams always work; a rival's nitro ram
// crashes you (or another rival) with probability MAIN_CRASH_P. Each victim gets a short cooldown so one hit = one roll.
const MAIN_RAM_SPEED = 6, MAIN_CRASH_P = 0.5, MAIN_CRASH_STUN = 1.4, MAIN_TAKEDOWN_PTS = 150;
function main_crash(vic, att, nx, nz, rel) {
  vic.stun = MAIN_CRASH_STUN;
  vic.vx = vic.vx * 0.3 + nx * rel * 0.6; vic.vz = vic.vz * 0.3 + nz * rel * 0.6;
  vic.speed = vic.vx * Math.sin(vic.angle) + vic.vz * Math.cos(vic.angle);
  vic.nitroT = 0;
  if (att.isPlayer) {
    race.nTakedowns++; main_addScore(MAIN_TAKEDOWN_PTS, 'takedown', `TAKEDOWN ${vic.name}`, '#ff9a3d');
    hudToast(hud, 'TAKEDOWN!', '#ff9a3d'); musicCue(music, 'go');
  } else if (vic.isPlayer) {
    hudToast(hud, `CRASHED BY ${att.name}!`, '#ff4d4d');
  }
}
function main_checkRams() {
  for (let i = 0; i < cars.length; i++) {
    const a = cars[i];
    for (let j = i + 1; j < cars.length; j++) {
      const b = cars[j];
      if (a.ghostT > 0 || b.ghostT > 0 || a.penaltyT > 0 || b.penaltyT > 0 || a.held || b.held || Math.abs(a.y - b.y) >= 3) continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d > VEH_CARCAR_R * 2 + 0.4 || d < 1e-4) continue;
      for (const [att, vic, s] of [[a, b, 1], [b, a, -1]]) {
        if (!(att.nitroT > 0) || vic.crashCD > 0 || vic.stun > 0 || vic.finished) continue;
        const nx = s * dx / d, nz = s * dz / d; // attacker → victim
        const va = att.vx * nx + att.vz * nz;              // the rammer must be driving INTO the victim
        const rel = va - (vic.vx * nx + vic.vz * nz);      // closing speed
        if (va <= 0 || rel < MAIN_RAM_SPEED) continue;      // (being rear-ended while on nitro is not a ram)
        vic.crashCD = 2.0;
        if (att.isPlayer || Math.random() < MAIN_CRASH_P) main_crash(vic, att, nx, nz, rel);
        else if (vic.isPlayer) hudToast(hud, `DODGED ${att.name}'S RAM`, '#9fe8ff');
      }
    }
  }
}
// ---- v6: helpers a scene's step() may use on cars (CONTRACT v6) ----
const main_sceneFx = {
  // knock a car: stun seconds, push (m/s) along (nx, nz), keep = fraction of its speed kept. Returns false if immune right now.
  hit(car, o) {
    o = o || {};
    if (!car || car.finished || car.ghostT > 0 || car.penaltyT > 0 || car.stun > 0 || car.crashCD > 0) return false;
    const keep = o.keep != null ? o.keep : 0.35, push = o.push || 0;
    car.stun = o.stun != null ? o.stun : 1.0;
    car.vx = car.vx * keep + (o.nx || 0) * push; car.vz = car.vz * keep + (o.nz || 0) * push;
    if (o.vy) { car.vy = (car.vy || 0) + o.vy; car.airborne = true; }
    car.speed = car.vx * Math.sin(car.angle) + car.vz * Math.cos(car.angle);
    car.nitroT = 0; car.crashCD = o.cooldown != null ? o.cooldown : 2.0;
    if (car.isPlayer && o.label) hudToast(hud, o.label, o.color || '#ff4d4d');
    return true;
  },
  toast(car, text, color) { if (car && car.isPlayer) hudToast(hud, text, color || '#ffffff'); },
  // v6.15: is this car's driver on the accelerator right now? True for a held key, an AI's throttle or an RL action
  // alike, so a scene can punish COASTING rather than guessing from speed. throttle() is intent, not motion: a car
  // pinned against a wall with the key held reads true, and one freewheeling at 80 m/s reads false.
  throttle(car) { return !!(car && car._thr); },
  braking(car) { return !!(car && car._brk); },
  // v6.1: points for the player (e.g. crushing a crab); shows a score popup. Ignored for rivals.
  score(car, pts, label, color) { if (car && car.isPlayer && race.state === 'RACING') main_addScore(pts | 0, 'scene', label || 'BONUS', color); },
  cue(name) { musicCue(music, name); },
  // v6.4 ---------------------------------------------------------------------------------------------------------
  // hold(car, {x, y, z, angle?}): a creature carries the car; call every step while carrying (driving physics paused).
  hold(car, p) { if (car && p && !car.finished) { car.held = { x: p.x, y: p.y, z: p.z, angle: p.angle }; car.offT = 0; } },
  // release(car, vy): let go; the car falls from where it is (vy = initial vertical speed, negative = thrown down).
  release(car, vy) { if (car && car.held) { car.held = null; car.airborne = true; car.vy = vy || 0; } },
  // respawn(car, label, opts): put the car back on the centre line a little behind its last good spot (off-track rules:
  // short freeze + ghost, −150 for the player). label replaces the toast, e.g. 'FELL INTO THE LAVA'.
  // [orchestrator v6.12] opts.freeze = seconds frozen on the road (default MAIN_PENALTY; 0 = the car drives the instant
  // it is back, which is what a scene wants after a fall that was already slow enough to be a punishment);
  // opts.roll = the speed in m/s it rolls away with (default 0). The ghost window is always kept, so a car cannot be
  // rammed while it blinks back in, and a 0-freeze respawn still costs the player the usual −150.
  respawn(car, label, opts) { if (!car || car.finished || car.penaltyT > 0) return false; car.held = null; car._keepNitro = car.nitro; main_respawn(car, label, opts); return true; },
  // status(key, text, color): a persistent HUD chip for the player (text null removes it), e.g. ('crush', '☠ 1/3', '#ff4d4d').
  status(key, text, color) { if (!race.sceneChips) race.sceneChips = {}; if (text == null) delete race.sceneChips[key]; else race.sceneChips[key] = { text: String(text), color }; },
  // fail(car, reason): the PLAYER loses the race right now (scene rule, e.g. crushed three times). Ignored for rivals.
  fail(car, reason) { if (car && car.isPlayer && race.state === 'RACING' && !race.failReason) race.failReason = String(reason || 'Race failed'); },
  // v6.11: teleport(car, x, z, angle) — move a car along the track (portal gates) without breaking lap bookkeeping.
  // Keeps prog consistent with the jump, so no lap is gained or lost, and snaps the camera for the player.
  // Passes made BY the jump earn no overtake points (same rule as an off-track reset). Returns the metres gained.
  teleport(car, x, z, angle) {
    if (!car || car.finished || car.failed) return 0;
    const before = trackQuery(car.x, car.z).t;
    car.x = x; car.z = z;
    if (angle != null) car.angle = angle;
    const q = trackQuery(x, z);
    car.y = Math.max(car.y, groundHeight(x, z));
    car.mesh.position.set(car.x, car.y, car.z); car.mesh.rotation.y = car.angle;
    const d = main_wrapT(q.t - car.lastT);
    car.prog += d; car.lastT = q.t; car.lastGoodT = q.t;
    car.offT = 0; car.stuckT = 0;
    car.portalT = 2.0;                       // no overtake points from the jump itself
    if (car.isPlayer && typeof cameraSnap === 'function') cameraSnap();
    return main_wrapT(q.t - before) * TRACK.length;
  },
  get raceTime() { return race.time; },
  get player() { return player; },
};
function main_learnersInSlots() { return [...new Set(rivals.map((c) => c.rlAlgo))].filter((id) => id !== 'classic'); }

const race = { state: 'MENU', laps: main_initial.laps, prevNitroT: 0, time: 0, countdown: 3.5, lapStart: 0, best: null, lastLap: null,
               wrongWayT: 0, resultsTimer: 0, goShownT: 0, offMsg: null, warmMsgT: 0, recorded: false,
               // score
               score: 0, combo: 1, comboT: 0, lapResets: 0, result: null,
               pts: { overtakes: 0, lapping: 0, takedown: 0, scene: 0, overtaken: 0, nitro: 0, clean: 0, resets: 0, finish: 0 },
               nOvertakes: 0, nLapped: 0, nTakedowns: 0, nOvertaken: 0, nNitro: 0, nClean: 0, nResets: 0 };

// ---- Score ----
const MAIN_FINISH_BONUS = [1000, 700, 500, 300, 150, 50];
const MAIN_COMBO_WINDOW = 4;      // seconds to chain the next overtake
const MAIN_PASS_HYST = 0.0015;    // laps (~2 m): avoids flip-flopping when side by side
const MAIN_START_GRACE = 3;        // s: the launch off the grid doesn't count as passing / being passed
function main_addScore(points, bucket, label, color) {
  race.score += points;
  race.pts[bucket] += points;
  hudScorePopup(hud, `${points >= 0 ? '+' : '−'}${Math.abs(points)} ${label}`, color || (points >= 0 ? '#3dff8a' : '#ff4d4d'));
}
function main_resetScore() {
  race.score = 0; race.combo = 1; race.comboT = 0; race.lapResets = 0; race.result = null;
  for (const k in race.pts) race.pts[k] = 0;
  race.nOvertakes = race.nLapped = race.nTakedowns = race.nOvertaken = race.nNitro = race.nClean = race.nResets = 0;
}
const MAIN_REGAIN_WINDOW = 5;     // s: [QA] retaking a place you just lost to the same car only refunds the −50 (no farming)
// v5 (user request): passing a car you are already x FULL laps ahead of is worth b + k·x (×combo).
// Lead level = floor(player.prog − car.prog): −1 = car ahead of you on the same lap, 0 = you're ahead, 1 = lapped once…
const MAIN_PASS_B = 100, MAIN_PASS_K = 150;
function main_initPassState() { for (const c of cars) if (!c.isPlayer) { c._lead = Math.floor(player.prog - c.prog); c._lostAt = null; } }
function main_checkOvertakes(dt) {
  if (race.comboT > 0) { race.comboT = Math.max(0, race.comboT - dt); if (race.comboT === 0) race.combo = 1; }
  if (player.finished) return;
  // a pass doesn't count while either car is frozen/ghosted after an off-track reset (that's a jump, not a pass)
  const playerClean = !(player.penaltyT > 0) && !(player.ghostT > 0) && !(player.portalT > 0); // v6.11: a portal jump is not a pass
  for (const c of cars) {
    if (c.isPlayer || c.finished) continue;
    const d = player.prog - c.prog; // laps you are ahead of this car
    const fair = playerClean && !(c.penaltyT > 0) && !(c.ghostT > 0) && !(c.portalT > 0) && race.time >= MAIN_START_GRACE;
    if (d > c._lead + 1 + MAIN_PASS_HYST) {
      c._lead++;
      const x = Math.max(0, c._lead); // full laps you were already ahead of it when you passed it
      if (fair && c._lostAt != null && race.time - c._lostAt < MAIN_REGAIN_WINDOW) {
        // [QA] position regained from the car that just passed you: refund the −50, no overtake points/combo,
        // so side-by-side swapping or brake-and-repass can't farm +100/−50 cycles
        c._lostAt = null; race.nOvertaken--;
        main_addScore(50, 'overtaken', `PLACE BACK ${c.name}`, '#9fe8ff');
      } else if (fair) {
        c._lostAt = null;
        const mult = race.comboT > 0 ? Math.min(4, race.combo + 1) : 1;
        race.combo = mult; race.comboT = MAIN_COMBO_WINDOW; race.nOvertakes++;
        race.pts.overtakes += MAIN_PASS_B * mult; race.score += MAIN_PASS_B * mult;
        if (x > 0) { race.nLapped++; race.pts.lapping += MAIN_PASS_K * x * mult; race.score += MAIN_PASS_K * x * mult; }
        const pts = (MAIN_PASS_B + MAIN_PASS_K * x) * mult;
        const what = x > 0 ? `LAPPED ${c.name}${x > 1 ? ' ×' + x : ''}` : `OVERTAKE ${c.name}`;
        hudScorePopup(hud, `+${pts} ${what}${mult > 1 ? ' ×' + mult + ' COMBO' : ''}`, x > 0 ? '#ff9a3d' : '#38e8ff');
        musicCue(music, 'lap');
      }
    } else if (d < c._lead - MAIN_PASS_HYST) {
      c._lead--;
      if (fair) { race.combo = 1; race.comboT = 0; race.nOvertaken++; c._lostAt = race.time; main_addScore(-50, 'overtaken', `PASSED BY ${c.name}`); }
    }
  }
}
// v5 grades: B → A → S → S+ → S++ (r = 1.0 ≈ 1st place with every lap clean)
function main_grade(score, laps) {
  const r = score / (laps * 200 + 1000);
  return r >= 2.2 ? 'S++' : r >= 1.7 ? 'S+' : r >= 1.3 ? 'S' : r >= 1.0 ? 'A' : 'B';
}
function main_buildResult(order) {
  return {
    place: player.place, total: cars.length,
    rows: order.map((c) => ({ place: c.place, name: c.isPlayer ? c.name : `${c.name} · ${main_algoDef(c.rlAlgo).name}`, time: c.finished ? c.finishTime : null /* [QA] raw seconds; hudShowResults formats it */, isPlayer: c.isPlayer, dnf: c.isPlayer && !!c.failed })),
    failed: race.failReason || null, // v6.4
    breakdown: race.result.breakdown, score: race.score, best: race.result.best, isNewBest: race.result.isNewBest,
    grade: race.result.grade, theme: world.theme, laps: race.laps,
  };
}
function main_finishScore() {
  const failed = !!race.failReason;
  const bonus = failed ? 0 : (MAIN_FINISH_BONUS[player.place - 1] || 0);
  race.score += bonus; race.pts.finish = bonus;
  const key = `${world.theme}-${race.laps}${race.difficulty && race.difficulty !== 'standard' ? '-' + race.difficulty : ''}`; // best scores per difficulty
  const prev = main_best[key];
  const isNewBest = !failed && (prev === undefined || race.score > prev); // v6.4: a failed race never sets a best
  if (isNewBest) { main_best[key] = race.score; main_saveBest(main_best); menuSetHighScores(menu, main_best); }
  race.result = {
    grade: failed ? 'F' : main_grade(race.score, race.laps), isNewBest, best: isNewBest ? race.score : prev,
    breakdown: [
      { label: `Overtakes ×${race.nOvertakes}`, points: race.pts.overtakes },
      { label: `Lapping bonus ×${race.nLapped} (150 × laps ahead)`, points: race.pts.lapping },
      { label: `Nitro takedowns ×${race.nTakedowns}`, points: race.pts.takedown },
      ...(race.pts.scene ? [{ label: 'Scene bonus', points: race.pts.scene }] : []),
      { label: `Overtaken ×${race.nOvertaken}`, points: race.pts.overtaken },
      { label: `Nitro canisters ×${race.nNitro}`, points: race.pts.nitro },
      { label: `Clean laps ×${race.nClean}`, points: race.pts.clean },
      { label: `Off-track resets ×${race.nResets}`, points: race.pts.resets },
      failed ? { label: 'Did not finish', points: 0 } : { label: `Finish ${main_ordinal(player.place)}`, points: bonus },
    ],
  };
}


function main_wrapT(d) { return d > 0.5 ? d - 1 : d < -0.5 ? d + 1 : d; }
function main_ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

// ---- Off-track rule: off the road for 3 s without getting back → put back on the road,
//      frozen briefly (penalty), then ghosted. Getting back within 3 s costs nothing. ----
const MAIN_OFF_GRACE = 3.0; // seconds allowed off the road before the reset
const MAIN_PENALTY = 1.5;   // seconds frozen on the road
const MAIN_GHOST = 2.5;     // seconds see-through, no collisions, after the freeze
const MAIN_OFF_MARGIN = 2;  // grace beyond the road edge (curbs)

function main_setGhost(car, on) {
  car.mesh.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    if (!o.userData.ghostReady) { // clone once so other cars sharing the material are unaffected
      o.material = o.material.clone();
      o.userData.baseOpacity = o.material.opacity;
      o.userData.baseTransparent = o.material.transparent;
      o.userData.baseDepthWrite = o.material.depthWrite; // [QA] additive glow/exhaust materials start with depthWrite=false
      o.userData.ghostReady = true;
    }
    const tr = on ? true : o.userData.baseTransparent;
    if (o.material.transparent !== tr) { o.material.transparent = tr; o.material.needsUpdate = true; } // [QA] r160 bakes OPAQUE into the shader
    o.material.opacity = on ? 0.3 * o.userData.baseOpacity : o.userData.baseOpacity;
    o.material.depthWrite = on ? false : o.userData.baseDepthWrite;
  });
  car.ghostOn = on;
}

function main_respawn(car, label, opts) {
  // v6.12: a scene may ask for no freeze (opts.freeze = 0) and a rolling restart (opts.roll m/s)
  const freeze = opts && opts.freeze != null ? Math.max(0, opts.freeze) : MAIN_PENALTY;
  const tBack = car.lastGoodT - 6 / TRACK.length; // a little behind the last good spot, on the centerline
  const s = trackSample(tBack);
  placeCar(car, s.x, s.z, Math.atan2(s.dx, s.dz));
  // keep lap progress consistent with the jump back (no lost or gained progress)
  const newT = trackQuery(car.x, car.z).t;
  car.prog += main_wrapT(newT - car.lastT);
  car.lastT = newT;
  car.offT = 0;
  car.nitro = car._keepNitro;          // placeCar clears charges; keep what was earned
  car.penaltyT = freeze;
  car.resets = (car.resets || 0) + 1;
  car.ghostT = freeze + MAIN_GHOST;
  main_setGhost(car, true);
  if (opts && opts.roll > 0) { // v6.12: back on the road already moving, so it is never a standing start
    car.speed = opts.roll; car.vx = Math.sin(car.angle) * opts.roll; car.vz = Math.cos(car.angle) * opts.roll;
  }
  if (car.isPlayer) {
    hudToast(hud, freeze > 0 ? (label ? `${label}: ${freeze}s PENALTY` : `TOO LONG OFF TRACK: ${MAIN_PENALTY}s PENALTY`) : (label || 'BACK ON THE ROAD'), '#ff4d4d');
    race.lapResets++; race.nResets++; race.combo = 1; race.comboT = 0;
    main_addScore(-150, 'resets', label || 'OFF-TRACK RESET');
  }
}

function main_checkOffTrack(car, dt) {
  if (car.held) { car.offT = 0; return; } // v6.4: carried by a creature
  const q = trackQuery(car.x, car.z);
  if (q.dist <= TRACK.halfWidth && !car.airborne) car.lastGoodT = q.t;
  if (q.dist > TRACK.halfWidth + MAIN_OFF_MARGIN) car.offT = (car.offT || 0) + dt; // off the road (flying counts too)
  else car.offT = 0;                                                               // made it back in time
  if (car.offT >= MAIN_OFF_GRACE && !car.airborne && car.penaltyT <= 0) {          // reset only once on the ground
    car._keepNitro = car.nitro;
    main_respawn(car);
  }
}

// Player feedback while off the road: a big centered countdown, hidden as soon as they're back.
function main_offTrackMessage() {
  const show = race.state === 'RACING' && !player.finished && player.offT > 0 && race.goShownT <= 0;
  if (show) {
    const left = Math.max(0, MAIN_OFF_GRACE - player.offT).toFixed(1);
    if (race.offMsg !== left) { race.offMsg = left; hudShowMessage(hud, `OFF TRACK\nBack to the road: ${left}`); }
  } else if (race.offMsg !== null) {
    race.offMsg = null;
    if (race.state === 'RACING' && race.goShownT <= 0) hudHideMessage(hud);
  }
}

function main_placeGrid() {
  // 2 columns x 3 rows behind the start line (t = 0)
  cars.forEach((car, i) => {
    const row = Math.floor(i / 2), col = i % 2;
    const s = trackSample(-(8 + row * 9) / TRACK.length);
    const lat = col === 0 ? -4.5 : 4.5;
    const rx = -s.dz, rz = s.dx; // right vector
    placeCar(car, s.x + rx * lat, s.z + rz * lat, Math.atan2(s.dx, s.dz));
    const t = trackQuery(car.x, car.z).t;
    car.lastT = t;
    car.prog = t > 0.5 ? t - 1 : t;
    car.lap = 1; car.finished = false; car.finishTime = null; car.place = i + 1;
    car.lastGoodT = t; car.penaltyT = 0; car.ghostT = 0; car.offT = 0; main_setGhost(car, false);
    car.lapStartT = 0; car.bestLap = null; car.resets = 0; car.stuckT = 0; car._rl = null; car.crashCD = 0;
  });
}

function resetRace() {
  if (race.state === 'WARMUP') rlTrainStop(rl);
  race.recorded = false;
  race.failReason = null; race.sceneChips = {}; // v6.4
  for (const c of cars) { c.held = null; c.failed = false; c.isBest = false; c.portalT = 0; } // v6.11: clear the leader star
  main_placeGrid();
  if (world.resetNitros) world.resetNitros();
  if (world.resetScene) world.resetScene(); // v6: scene hazards back to their start state // [v5.7] random canisters: each race starts from the layout spots
  main_resetScore();
  main_initPassState();
  hudHideResults(hud);
  race.prevNitroT = 0;
  musicSetMode(music, 'race');
  musicSetIntensity(music, race.laps === 1 ? 1 : 0);
  race.state = 'COUNTDOWN'; race.time = 0; race.countdown = 3.5; race.lapStart = 0;
  race.lastLap = null; race.wrongWayT = 0; race.offMsg = null; race.goShownT = 0;
  hudShowMessage(hud, `QUANTUM RUSH: MOUNTAIN PASS\n${race.laps} lap${race.laps === 1 ? '' : 's'} · 6 racers · ${main_diffName()}\n↑↓←→ drive · SHIFT nitro`);
}

function startRace(settings) {
  clearTimeout(main_themeTimer);
  main_setTheme(settings.theme);
  race.laps = settings.laps;
  race.difficulty = settings.difficulty || 'standard';
  // v5.5 (user request): difficulty = YOUR car's speed. Easy 1.3× (nitro bursts 1.6×, v5.8), Standard 1×, Hard 0.8× (top speeds + acceleration).
  player.capScale = MAIN_DIFF_SCALE[race.difficulty] || 0;
  player.nitroScale = MAIN_DIFF_NITRO[race.difficulty] || 0;
  musicSetVolume(music, settings.musicVolume);
  musicStart(music);
  menuHide(menu);
  if (labIsOpen(lab)) labHide(lab);
  menu.root.style.visibility = '';
  main_beginRace();
}
// Every race start (menu START, R restart, pause → Restart) goes through here.
function main_beginRace() {
  if (race.state === 'WARMUP') rlTrainStop(rl);
  resetRace();
  // v5.3 (user request): optional "start from scratch" — wipe every learning rival's brain before each race
  race.fresh = !!lab.freshEachRace;
  if (race.fresh) for (const id of main_learnersInSlots()) rlResetBrain(rl, id);
  // v5 warm-up: learning rivals that have never practised this scene (or were just wiped) train first (skippable)
  const need = rlNeedsWarmup(rl, main_learnersInSlots());
  const secs = lab.warmupSeconds == null ? 5 : lab.warmupSeconds;
  if (need.length && secs > 0) {
    rlTrainStart(rl, need, secs);
    race.state = 'WARMUP'; race.warmNames = need.map((id) => main_algoDef(id).name).join(' · ');
    race.warmMsgT = 0;
  }
  main_updateBest();
}
function main_warmupMessage(pr) {
  hudShowMessage(hud, `${race.fresh ? 'RIVALS START FROM SCRATCH' : 'RIVALS ARE LEARNING THIS TRACK'}\n${race.warmNames}  ${Math.round((pr || 0) * 100)}%\n${race.fresh ? '(fresh brains every race)' : '(until they have practised this scene)'} · SPACE to skip`);
}

function openMenu() {
  main_setPaused(false);
  if (race.state === 'WARMUP') rlTrainStop(rl);
  race.state = 'MENU';
  main_placeGrid();
  hudHideMessage(hud);
  hudHideResults(hud);
  race.offMsg = null;
  musicSetMode(music, 'menu');
  menuShow(menu);
}

// ---- v5.2 (user request): ESC pauses (it no longer leaves the race). The pause panel offers resume / restart / main menu ----
const main_pauseEl = document.createElement('div');
main_pauseEl.id = 'main_pause';
main_pauseEl.innerHTML = `<style>
  #main_pause{position:fixed;inset:0;display:none;align-items:center;justify-content:center;z-index:40;background:rgba(4,6,18,.55);backdrop-filter:blur(3px);font-family:system-ui,sans-serif}
  #main_pause .p_box{min-width:300px;padding:26px 34px;border:2px solid #38e8ff;border-radius:18px;background:rgba(8,12,30,.88);box-shadow:0 0 30px rgba(56,232,255,.35);text-align:center;color:#dff8ff}
  #main_pause h1{margin:0 0 18px;font-size:42px;letter-spacing:6px;color:#38e8ff;text-shadow:0 0 14px #38e8ff}
  #main_pause button{display:block;width:100%;margin:10px 0;padding:11px 0;font:bold 17px system-ui,sans-serif;letter-spacing:1px;color:#dff8ff;background:rgba(56,232,255,.08);border:1px solid rgba(56,232,255,.6);border-radius:10px;cursor:pointer}
  #main_pause button:hover{background:rgba(56,232,255,.25)}
  #main_pause small{opacity:.6;font-weight:normal;margin-left:8px}
</style><div class="p_box"><h1>PAUSED</h1>
  <button data-p="resume" type="button">RESUME<small>ESC</small></button>
  <button data-p="restart" type="button">RESTART RACE<small>R</small></button>
  <button data-p="menu" type="button">MAIN MENU<small>Q</small></button></div>`;
document.body.appendChild(main_pauseEl);
function main_canPause() { return race.state === 'COUNTDOWN' || race.state === 'RACING' || race.state === 'FINISHED' || race.state === 'WARMUP'; }
function main_setPaused(on) {
  on = !!on && main_canPause();
  if (on === !!race.paused) return;
  race.paused = on;
  main_pauseEl.style.display = on ? 'flex' : 'none';
  if (on) for (const k in input) input[k] = false; // no stuck keys after resuming
  musicSetVolume(music, menuGetSettings(menu).musicVolume * (on ? 0.35 : 1)); // quieter while paused
}
main_pauseEl.addEventListener('click', (e) => {
  const b = e.target.closest('[data-p]'); if (!b) return;
  const a = b.dataset.p;
  main_setPaused(false);
  if (a === 'restart') main_beginRace(); else if (a === 'menu') openMenu();
});
window.addEventListener('blur', () => { if (race.state === 'RACING' || race.state === 'COUNTDOWN') main_setPaused(true); }); // auto-pause when you switch windows

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === 'Escape' && race.state !== 'MENU') { main_setPaused(!race.paused); e.preventDefault(); return; }
  if (race.paused) {
    if (e.key === 'r' || e.key === 'R') { main_setPaused(false); main_beginRace(); }
    else if (e.key === 'q' || e.key === 'Q') { main_setPaused(false); openMenu(); }
    else if (e.key === 'm' || e.key === 'M') { const muted = musicToggleMute(music); hudToast(hud, muted ? 'MUSIC OFF' : 'MUSIC ON', '#ff3df0'); }
    return; // driving keys do nothing while paused
  }
  if (race.state === 'WARMUP' && (e.key === ' ' || e.key === 'Enter')) { rlTrainStop(rl); resetRace(); e.preventDefault(); return; }
  if ((e.key === 'r' || e.key === 'R') && race.state !== 'MENU' && race.state !== 'WARMUP') main_beginRace();
  else if ((e.key === 'q' || e.key === 'Q') && race.state === 'FINISHED') openMenu();
  else if (e.key === 'm' || e.key === 'M') {
    const muted = musicToggleMute(music);
    hudToast(hud, muted ? 'MUSIC OFF' : 'MUSIC ON', '#ff3df0');
  }
});

function updateProgress(car) {
  if (car.finished) return;
  const t = trackQuery(car.x, car.z).t;
  let d = main_wrapT(t - car.lastT);
  if (Math.abs(d) > 0.05) d = 0; // nearest-point jump (e.g. cutting across grass): ignore
  car.lastT = t;
  const prevLap = Math.floor(car.prog);
  car.prog += d;
  const newLap = Math.floor(car.prog);
  if (newLap > prevLap && newLap >= 1) { // v5: lap times for every car (Lab race records)
    const lt = race.time - (car.lapStartT || 0); car.lapStartT = race.time;
    if (car.bestLap == null || lt < car.bestLap) car.bestLap = lt;
  }
  if (car.isPlayer && newLap > prevLap && newLap >= 1) {
    if (race.lapResets === 0) { race.nClean++; main_addScore(200, 'clean', 'CLEAN LAP', '#ffd24d'); }
    race.lapResets = 0;
    race.lastLap = race.time - race.lapStart;
    race.lapStart = race.time;
    if (race.best === null || race.lastLap < race.best) race.best = race.lastLap;
    if (newLap < race.laps) {
      const final = newLap === race.laps - 1;
      hudToast(hud, final ? 'FINAL LAP!' : `LAP ${newLap + 1}`, '#38e8ff');
      musicCue(music, 'lap');
      if (final) musicSetIntensity(music, 1);
    }
  }
  car.lap = Math.min(race.laps, Math.max(1, newLap + 1));
  if (car.prog >= race.laps) { car.finished = true; car.finishTime = race.time; }
}

function rankCars() {
  const order = cars.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    return b.prog - a.prog;
  });
  order.forEach((c, i) => { c.place = i + 1; });
  return order;
}

function collectNitros(dt) {
  if (world.nitroDirector) world.nitroDirector(dt, cars); // v6.5: catch-up nitro for a player who is behind
  for (const car of cars) {
    const got = car.nitro < 3 && world.collectNitro(car, cars);
    if (got) {
      car.nitro++;
      if (car.isPlayer) { hudToast(hud, got === 'bonus' ? `+CATCH-UP NITRO (${car.nitro}/3)` : `+NITRO (${car.nitro}/3)`, got === 'bonus' ? '#ffd36a' : '#9fe8ff'); race.nNitro++; main_addScore(25, 'nitro', 'NITRO', '#9fe8ff'); }
    }
  }
}

function playerStatus() {
  const st = [];
  if (player.surface === 'ice') st.push('ICE');
  if (player.surface === 'water') st.push('WATER');
  if (player.surface === 'snow') st.push('SNOW');
  if (player.burn > 0) st.push('BURNING');
  if (player.nitroT > 0) st.push('NITRO');
  if (player.airborne) st.push('AIRBORNE');
  if (player.penaltyT > 0) st.push('PENALTY');
  else if (player.ghostT > 0) st.push('GHOST');
  if (race.wrongWayT > 0.8 && !player.finished) st.push('WRONG WAY');
  if (race.sceneChips) for (const k in race.sceneChips) st.push(race.sceneChips[k]); // v6.4
  return st;
}

function step(dt) {
  if (race.paused) return;           // v5.2: frozen while paused
  if (race.state === 'MENU') return; // cars wait on the grid while you pick settings
  if (race.state === 'WARMUP') {
    const st = rlTrainTick(rl, 40);
    race.warmMsgT -= dt;
    if (race.warmMsgT <= 0) { race.warmMsgT = 0.2; main_warmupMessage(st && st.progress); }
    if (!st || !st.active) resetRace(); // trained: start the countdown
    return;
  }
  if (race.state === 'COUNTDOWN') {
    const before = Math.ceil(race.countdown);
    race.countdown -= dt;
    const n = Math.ceil(race.countdown);
    if (n !== before && n >= 1 && n <= 3) { hudShowMessage(hud, String(n)); musicCue(music, 'count'); }
    if (race.countdown <= 0) {
      race.state = 'RACING'; race.goShownT = 0.8;
      hudShowMessage(hud, 'GO!');
      musicCue(music, 'go');
    }
    return;
  }
  race.time += dt;
  if (race.wallToastT > 0) race.wallToastT -= dt;
  if (race.goShownT > 0) { race.goShownT -= dt; if (race.goShownT <= 0) hudHideMessage(hud); }

  for (const car of cars) {
    if (car.portalT > 0) car.portalT -= dt; // v6.11: window where a pass earns no points
    if (car.ghostT > 0) {
      car.ghostT -= dt;
      // blink during the last 0.6 s so it's clear the ghost is about to end
      if (car.ghostT <= 0) main_setGhost(car, false);
      else if (car.ghostT < 0.6) { const vis = Math.floor(car.ghostT * 10) % 2 === 0; if (vis === car.ghostOn) main_setGhost(car, !vis); }
    }
    if (car.failed) continue; // v6.4: the player failed the race (scene rule): the car stays where it is
    if (car.penaltyT > 0) { car.penaltyT -= dt; continue; } // frozen on the road
    let inp;
    if (car.isPlayer && !car.finished) inp = input;
    else if (car.isPlayer) inp = updateAIInput(car, cars, world.obstacles, player); // autopilot after the player finishes
    else {
      inp = rlDrive(rl, car, dt, { cars, player, obstacles: world.obstacles }); // v5: the rival's chosen algorithm
      // v5.4 difficulty (user: "can't beat DQN"): the rival's speed caps (road, nitro, downhill) scale by the AI Lab's
      // "Rival top speed". The player's car and the training cars are never scaled, so learning is unchanged.
      car.capScale = lab.rivalStrength && lab.rivalStrength < 1 ? lab.rivalStrength : 0;
    }
    updateCar(car, inp, dt, car.ghostT > 0 ? [] : world.obstacles);
    main_checkOffTrack(car, dt);
    // v5: a rival stuck on the road (e.g. nosed into a wall by an untrained policy) is reset like an off-track car
    if (!car.isPlayer && race.state !== 'COUNTDOWN') {
      car.stuckT = Math.abs(car.speed) < 2 && !car.finished && !car.held ? (car.stuckT || 0) + dt : 0;
      if (car.stuckT > 5 && car.penaltyT <= 0) { car.stuckT = 0; car._keepNitro = car.nitro; main_respawn(car); }
    }
    if (car.isPlayer && car.wallHit > 22 && !(race.wallToastT > 0)) { hudToast(hud, 'WALL!', '#ffb24d'); race.wallToastT = 1.0; }
  }
  for (const c of cars) if (c.crashCD > 0) c.crashCD -= dt;
  main_checkRams(); // v5.6: before the bounce, so the closing speed is the real impact speed
  resolveCarCollisions(cars.filter((c) => !(c.ghostT > 0) && !c.held));
  collectNitros(dt);
  world.sceneStep(dt, cars, main_sceneFx); // v6: scene hazards (e.g. undersea tentacles)

  for (const car of cars) updateProgress(car);
  const order = rankCars();
  main_checkOvertakes(dt);

  // wrong-way detection for the player
  const q = trackQuery(player.x, player.z), s = trackSample(q.t);
  const along = Math.sin(player.angle) * s.dx + Math.cos(player.angle) * s.dz;
  race.wrongWayT = (along < -0.3 && Math.abs(player.speed) > 3) ? race.wrongWayT + dt : 0;

  main_offTrackMessage();

  // nitro whoosh when the player's burst starts (charge or pad)
  if (player.nitroT > 0 && race.prevNitroT <= 0) musicCue(music, 'nitro');
  race.prevNitroT = player.nitroT;

  if (race.failReason && race.state === 'RACING' && !player.finished) { // v6.4: scene rule failed the player
    race.state = 'FINISHED'; race.resultsTimer = 0;
    player.failed = true; player.held = null; player.speed = 0; player.vx = 0; player.vz = 0;
    musicCue(music, 'fail');
    musicSetMode(music, 'finish');
    main_finishScore();
    race.recorded = true; // a failed race doesn't count toward the rivals' records
    hudHideMessage(hud);
    hudShowResults(hud, main_buildResult(order));
  }
  if (player.finished && race.state === 'RACING') {
    race.state = 'FINISHED';
    race.resultsTimer = 0;
    musicCue(music, 'finish');
    musicSetMode(music, 'finish');
    main_finishScore();
    if (!race.recorded) {
      race.recorded = true;
      rlRecordRace(rl, order.filter((c) => !c.isPlayer).map((c) => ({ algo: c.rlAlgo, place: c.place, finished: !!c.finished,
        time: c.finished ? c.finishTime : null, bestLap: c.bestLap, resets: c.resets || 0 })));
    }
    hudHideMessage(hud);
    hudShowResults(hud, main_buildResult(order));
  }
  if (race.state === 'FINISHED') {
    race.resultsTimer += dt;
    if (race.resultsTimer > 0.5) { race.resultsTimer = 0; hudShowResults(hud, main_buildResult(order)); } // AI finish times fill in
  }
}

openMenu();
updateCamera(camera, player, 1 / 60);

window.__game = { cars, player, race, get world() { return world; }, input, resetRace, startRace, openMenu, menu, music, main_setTheme, rl, lab, renderer, _test: { main_checkOvertakes, main_grade, main_updateBest, trackSample, trackQuery, TRACK, groundHeight, sceneFx: main_sceneFx,
  // v6.1 test hook: run n physics steps of dt without rendering (fast, deterministic measurements). cb() runs before each step
  // (e.g. a scripted driver setting window.__game.input). Rendering and real time are not involved.
  sim(n, dt, cb) { dt = dt || 1 / 60; for (let i = 0; i < n; i++) { if (cb) cb(); step(dt); elapsed += dt; world.update(dt, elapsed, player); } } } };

// Menu camera: slow orbit around the starting grid, kept above the terrain
function main_menuCamera(time) {
  const a = time * 0.12, r = 26;
  const cx = player.x + Math.sin(a) * r, cz = player.z + Math.cos(a) * r;
  camera.position.set(cx, Math.max(player.y + 9, groundHeight(cx, cz) + 3), cz);
  camera.lookAt(player.x, player.y + 1.5, player.z);
}

const clock = new THREE.Clock();
let elapsed = 0;
let main_frameN = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  step(dt);
  const labOpen = labIsOpen(lab);
  if (race.state === 'MENU' && rlIsBusy(rl)) rlTrainTick(rl, labOpen ? 22 : 12); // Lab training / benchmark runs between frames
  if (labOpen) labUpdate(lab);
  main_bestT -= dt; if (race.state !== 'MENU' || main_bestT <= 0) { main_bestT = 1; main_updateBest(); } // v6.10: the leader can change any moment
  world.update(dt, elapsed, player);
  if (race.state === 'MENU') main_menuCamera(elapsed);
  else updateCamera(camera, player, dt);
  hudUpdate(hud, {
    time: race.time,
    lap: player.lap, laps: race.laps,
    place: player.place, total: cars.length,
    speed: player.speed, nitro: player.nitro, nitroT: player.nitroT, altitude: player.y,
    status: playerStatus(),
    best: race.best, lastLap: race.lastLap,
    score: race.score, combo: race.combo, comboT: race.comboT,
    cars, bestModel: race.bestModel,
  });
  main_frameN = (main_frameN + 1) % 4;
  // the Lab covers the scene and the warm-up is a still frame: render less, train more
  // v6: a rival right beside the camera had a name tag filling the screen -> fade tags out closer than 12 m
  for (const c of rivals) if (c._tag) {
    const d = camera.position.distanceTo(c.mesh.position), k = Math.max(0, Math.min(1, (d - 7) / 5));
    c._tag.spr.material.opacity = k; c._tag.spr.visible = k > 0.02;
  }
  if ((!labOpen && race.state !== 'WARMUP') || main_frameN === 0) renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
