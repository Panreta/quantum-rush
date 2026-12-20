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
const MAIN_THEMES = ['alien', 'moscow_winter', 'desert', 'greatwall'];
let world = createWorld(scene, MAIN_THEMES.includes(main_initial.theme) ? main_initial.theme : 'alien');
const hud = createHUD(world);
musicSetTheme(music, world.theme);
function main_setTheme(theme) {
  if (!MAIN_THEMES.includes(theme) || theme === world.theme) return;
  world.dispose();
  world = createWorld(scene, theme);   // also switches the track (each scene has its own)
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

const race = { state: 'MENU', laps: main_initial.laps, prevNitroT: 0, time: 0, countdown: 3.5, lapStart: 0, best: null, lastLap: null,
               wrongWayT: 0, resultsTimer: 0, goShownT: 0, offMsg: null,
               // score
               score: 0, combo: 1, comboT: 0, lapResets: 0, result: null,
               pts: { overtakes: 0, overtaken: 0, nitro: 0, clean: 0, resets: 0, finish: 0 },
               nOvertakes: 0, nOvertaken: 0, nNitro: 0, nClean: 0, nResets: 0 };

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
  race.nOvertakes = race.nOvertaken = race.nNitro = race.nClean = race.nResets = 0;
}
const MAIN_REGAIN_WINDOW = 5;     // s: [QA] retaking a place you just lost to the same car only refunds the −50 (no farming)
function main_initPassState() { for (const c of cars) if (!c.isPlayer) { c._ahead = c.prog > player.prog; c._lostAt = null; } }
function main_checkOvertakes(dt) {
  if (race.comboT > 0) { race.comboT = Math.max(0, race.comboT - dt); if (race.comboT === 0) race.combo = 1; }
  if (player.finished) return;
  // a pass doesn't count while either car is frozen/ghosted after an off-track reset (that's a jump, not a pass)
  const playerClean = !(player.penaltyT > 0) && !(player.ghostT > 0);
  for (const c of cars) {
    if (c.isPlayer || c.finished) continue;
    const diff = c.prog - player.prog;
    const fair = playerClean && !(c.penaltyT > 0) && !(c.ghostT > 0) && race.time >= MAIN_START_GRACE;
    if (c._ahead && diff < -MAIN_PASS_HYST) {
      c._ahead = false;
      if (fair && c._lostAt != null && race.time - c._lostAt < MAIN_REGAIN_WINDOW) {
        // [QA] position regained from the car that just passed you: refund the −50, no overtake points/combo,
        // so side-by-side swapping or brake-and-repass can't farm +100/−50 cycles
        c._lostAt = null; race.nOvertaken--;
        main_addScore(50, 'overtaken', `PLACE BACK ${c.name}`, '#9fe8ff');
      } else if (fair) {
        c._lostAt = null;
        const mult = race.comboT > 0 ? Math.min(4, race.combo + 1) : 1;
        race.combo = mult; race.comboT = MAIN_COMBO_WINDOW; race.nOvertakes++;
        main_addScore(100 * mult, 'overtakes', `OVERTAKE ${c.name}${mult > 1 ? ' ×' + mult : ''}`, '#38e8ff');
        musicCue(music, 'lap');
      }
    } else if (!c._ahead && diff > MAIN_PASS_HYST) {
      c._ahead = true;
      if (fair) { race.combo = 1; race.comboT = 0; race.nOvertaken++; c._lostAt = race.time; main_addScore(-50, 'overtaken', `PASSED BY ${c.name}`); }
    }
  }
}
function main_grade(score, laps) {
  const r = score / (laps * 200 + 1000); // 1st place + all clean laps = 1.0
  return r >= 1.3 ? 'S' : r >= 1.0 ? 'A' : r >= 0.7 ? 'B' : r >= 0.4 ? 'C' : 'D';
}
function main_buildResult(order) {
  return {
    place: player.place, total: cars.length,
    rows: order.map((c) => ({ place: c.place, name: c.name, time: c.finished ? c.finishTime : null /* [QA] raw seconds; hudShowResults formats it */, isPlayer: c.isPlayer })),
    breakdown: race.result.breakdown, score: race.score, best: race.result.best, isNewBest: race.result.isNewBest,
    grade: race.result.grade, theme: world.theme, laps: race.laps,
  };
}
function main_finishScore() {
  const bonus = MAIN_FINISH_BONUS[player.place - 1] || 0;
  race.score += bonus; race.pts.finish = bonus;
  const key = `${world.theme}-${race.laps}`;
  const prev = main_best[key];
  const isNewBest = prev === undefined || race.score > prev;
  if (isNewBest) { main_best[key] = race.score; main_saveBest(main_best); menuSetHighScores(menu, main_best); }
  race.result = {
    grade: main_grade(race.score, race.laps), isNewBest, best: isNewBest ? race.score : prev,
    breakdown: [
      { label: `Overtakes ×${race.nOvertakes}`, points: race.pts.overtakes },
      { label: `Overtaken ×${race.nOvertaken}`, points: race.pts.overtaken },
      { label: `Nitro canisters ×${race.nNitro}`, points: race.pts.nitro },
      { label: `Clean laps ×${race.nClean}`, points: race.pts.clean },
      { label: `Off-track resets ×${race.nResets}`, points: race.pts.resets },
      { label: `Finish ${main_ordinal(player.place)}`, points: bonus },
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

function main_respawn(car) {
  const tBack = car.lastGoodT - 6 / TRACK.length; // a little behind the last good spot, on the centerline
  const s = trackSample(tBack);
  placeCar(car, s.x, s.z, Math.atan2(s.dx, s.dz));
  // keep lap progress consistent with the jump back (no lost or gained progress)
  const newT = trackQuery(car.x, car.z).t;
  car.prog += main_wrapT(newT - car.lastT);
  car.lastT = newT;
  car.offT = 0;
  car.nitro = car._keepNitro;          // placeCar clears charges; keep what was earned
  car.penaltyT = MAIN_PENALTY;
  car.ghostT = MAIN_PENALTY + MAIN_GHOST;
  main_setGhost(car, true);
  if (car.isPlayer) {
    hudToast(hud, `TOO LONG OFF TRACK: ${MAIN_PENALTY}s PENALTY`, '#ff4d4d');
    race.lapResets++; race.nResets++; race.combo = 1; race.comboT = 0;
    main_addScore(-150, 'resets', 'OFF-TRACK RESET');
  }
}

function main_checkOffTrack(car, dt) {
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
  });
}

function resetRace() {
  main_placeGrid();
  main_resetScore();
  main_initPassState();
  hudHideResults(hud);
  race.prevNitroT = 0;
  musicSetMode(music, 'race');
  musicSetIntensity(music, race.laps === 1 ? 1 : 0);
  race.state = 'COUNTDOWN'; race.time = 0; race.countdown = 3.5; race.lapStart = 0;
  race.lastLap = null; race.wrongWayT = 0; race.offMsg = null; race.goShownT = 0;
  hudShowMessage(hud, `QUANTUM RUSH: MOUNTAIN PASS\n${race.laps} lap${race.laps === 1 ? '' : 's'} · 6 racers\n↑↓←→ drive · SHIFT nitro`);
}

function startRace(settings) {
  clearTimeout(main_themeTimer);
  main_setTheme(settings.theme);
  race.laps = settings.laps;
  musicSetVolume(music, settings.musicVolume);
  musicStart(music);
  menuHide(menu);
  resetRace();
}

function openMenu() {
  race.state = 'MENU';
  main_placeGrid();
  hudHideMessage(hud);
  hudHideResults(hud);
  race.offMsg = null;
  musicSetMode(music, 'menu');
  menuShow(menu);
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if ((e.key === 'r' || e.key === 'R') && race.state !== 'MENU') resetRace();
  else if (e.key === 'Escape' && race.state !== 'MENU') openMenu();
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

function collectNitros() {
  for (const car of cars) {
    if (car.nitro < 3 && world.collectNitro(car)) {
      car.nitro++;
      if (car.isPlayer) { hudToast(hud, `+NITRO (${car.nitro}/3)`, '#9fe8ff'); race.nNitro++; main_addScore(25, 'nitro', 'NITRO', '#9fe8ff'); }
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
  return st;
}

function step(dt) {
  if (race.state === 'MENU') return; // cars wait on the grid while you pick settings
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
    if (car.ghostT > 0) {
      car.ghostT -= dt;
      // blink during the last 0.6 s so it's clear the ghost is about to end
      if (car.ghostT <= 0) main_setGhost(car, false);
      else if (car.ghostT < 0.6) { const vis = Math.floor(car.ghostT * 10) % 2 === 0; if (vis === car.ghostOn) main_setGhost(car, !vis); }
    }
    if (car.penaltyT > 0) { car.penaltyT -= dt; continue; } // frozen on the road
    let inp;
    if (car.isPlayer && !car.finished) inp = input;
    else inp = updateAIInput(car, cars, world.obstacles, player); // AI, and autopilot after the player finishes
    updateCar(car, inp, dt, car.ghostT > 0 ? [] : world.obstacles);
    main_checkOffTrack(car, dt);
    if (car.isPlayer && car.wallHit > 22 && !(race.wallToastT > 0)) { hudToast(hud, 'WALL!', '#ffb24d'); race.wallToastT = 1.0; }
  }
  resolveCarCollisions(cars.filter((c) => !(c.ghostT > 0)));
  collectNitros();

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

  if (player.finished && race.state === 'RACING') {
    race.state = 'FINISHED';
    race.resultsTimer = 0;
    musicCue(music, 'finish');
    musicSetMode(music, 'finish');
    main_finishScore();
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

window.__game = { cars, player, race, get world() { return world; }, input, resetRace, startRace, openMenu, menu, music, main_setTheme };

// Menu camera: slow orbit around the starting grid, kept above the terrain
function main_menuCamera(time) {
  const a = time * 0.12, r = 26;
  const cx = player.x + Math.sin(a) * r, cz = player.z + Math.cos(a) * r;
  camera.position.set(cx, Math.max(player.y + 9, groundHeight(cx, cz) + 3), cz);
  camera.lookAt(player.x, player.y + 1.5, player.z);
}

const clock = new THREE.Clock();
let elapsed = 0;
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  step(dt);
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
    cars,
  });
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
