# Interface Contract v3: "QUANTUM RUSH: Mountain Pass" (three.js r160)

`assemble.sh` concatenates, in this order, inside ONE `<script type="module">` that starts with
`import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';`:

    parts/world.js → parts/vehicles.js → parts/hud_camera.js → parts/main.js

Fragments have NO import/export/script tags. Top-level names are only the public names below, plus private
helpers prefixed with your module prefix (`world_`/`WORLD_`, `veh_`/`VEH_`, `hud_`/`HUD_`). A duplicated
top-level name breaks the game. Each part already exists from v2: EDIT it into v3, don't start over.

Input is driving + nitro only. Fire *zones* on the ground are terrain hazards.

Theme: an alien MOUNTAIN PASS at dusk. Snowy peaks, rock and grass, plus the existing sci-fi touches (neon road edges,
portal arch at the start, a ringed planet in the sky). Original designs only. The track climbs and dives, and hills and
mountains hide parts of the track, so the player never sees the whole course at once.

## Coordinates
Y up. Heading `angle`: forward = (sin a, 0, cos a). `mesh.rotation.y = angle`. The right vector of forward (fx,fz) is
(-fz, fx). Heading from a direction: `Math.atan2(dx, dz)`.

## world.js (WORLD builder)
- `TRACK` (top-level, ready at load): `{ halfWidth: 11, curve, length, laps: 3 }`. The curve is a closed centripetal
  CatmullRom through these (x, y, z) points, in driving order, with t=0 at the first:
  (-150,0,100) (-150,28,-124) (-118,40,-236) (-6,34,-284) (106,52,-236) (122,30,-124) (42,14,-44) (58,22,52)
  (154,38,116) (122,30,212) (-6,12,228) (-102,4,196)
  ADD 3–4 short "jump crests" (bumps, height ~3–4, length ~30 units) on straight-ish sections via an extra
  height term on top of the curve's y. At racing speed (≥40) the car should briefly leave the ground there.
- `trackSample(t)` → `{ x, y, z, dx, dz }` (t wraps; (dx,dz) is the horizontal unit tangent; y = road height incl. crests).
- `trackQuery(x, z)` → `{ t, dist, lateral, onTrack, y }` (nearest centerline sample in XZ; y = road height there).
- `groundHeight(x, z)`: the drivable surface height, continuous everywhere. On the road it's the road height. Off the road
  it blends (smoothstep over ~25 units beyond the edge) into natural terrain. The terrain never covers the road.
- `surfaceAt(x, z)` → `'road' | 'grass' | 'ice' | 'water' | 'fire' | 'nitro'` ('boost' is renamed 'nitro').
- `createWorld(scene)` → `{ obstacles, zones, nitros, update(dt, time), collectNitro(car) }`
  - Terrain: a heightfield mesh (~1400×1400, ~200×200 segments, vertex colors grass→rock→snow by height) from a
    deterministic function: tall peaks (60–140 high) in the infield and around the outside, so views of other track
    parts get blocked, plus gentle noise. Near the road, use the blend above (cliffs/embankments beside the road look great).
  - The road ribbon follows the 3D height. Neon edges follow it too. Zones/obstacles sit on the road height.
  - Fog: dense enough to hide far track (e.g. Fog near 60, far 380), with dusk sky colors, the starfield and the ringed planet kept.
  - `zones`: keep ice ×2, water ×2, fire ×2. NITRO PADS ×4 (glowing chevron strips on the ground), placed at the BOTTOM of
    climbs so they help you power over the hill. Keep `{type, x, z, t0, t1, l0, l1}` plus a `y`.
  - `nitros`: 8–10 floating NITRO CANISTERS (glowing blue/white cylinders, spin + bob) placed ON hill crests and summits
    (jump crests and high points of the curve), so you have to go over a hill to get them. Each is
    `{ x, y, z, mesh, active, timer }`. `collectNitro(car)` → true if an active canister is within 3.5 (XZ) and
    |car.y - canister.y| < 5. It then deactivates it (hidden) with an 8 s respawn handled in update().
  - `obstacles`: keep 12–16, sitting on the road height. Same rules as before (|lateral| ≥ 4, none at t∈[0.95,0.05]).
  - Shadows: one directional light, with the shadow camera following nothing (fixed, covering about ±400). Accept softer shadows.

## vehicles.js (VEHICLES builder)
- Car fields you OWN: `mesh, body, x, y, z, vy, airborne, pitch, angle, speed, vx, vz, name, color, isPlayer, stun, burn,
  nitro /*charges 0..3*/, nitroT /*active burst timer*/, surface, aiLane, aiSkill`. `stun` remains for hard crashes only (optional).
- `createCar(scene, {color, name, isPlayer})`, `placeCar(car, x, z, angle)`: sets y = groundHeight and resets vy, airborne,
  timers, nitro = 0, nitroT = 0.
- `createInput()` → live `{ up, down, left, right, nitro }`. Arrows/WASD; NITRO = Shift or N. preventDefault arrows and Space
  (so the page doesn't scroll). Release all on blur.
- `updateCar(car, input, dt, obstacles)`: v2 drift physics plus:
  - Slope gravity: along-heading slope s from groundHeight(x ± f*1.5). Accelerate by `-G*s` with G ≈ 28, so climbs slow
    you and descents speed you up.
  - Vertical: when grounded, y = groundHeight and vy = Δy/dt (clamp ±40). If the ground falls away below the ballistic path
    (y + vy*dt − ½G dt²) by > 0.05, become airborne: keep the horizontal velocity, no steering/throttle, vy −= G*dt, and land
    when y ≤ ground (small landing dip on the body).
  - Pitch the body to the slope (smoothed). In the air, keep the pitch and nose down slowly.
  - Nitro: if `input.nitro` and `nitro > 0` and `nitroT <= 0` → `nitro--`, `nitroT = 2.0`. A 'nitro' surface sets `nitroT = max(nitroT, 1.2)`
    for free. While nitroT>0: max 80, accel 45, blue-white exhaust flames. Max road speed is still 50.
  - Surfaces as in v2 (ice, water, fire/burn, grass bleed).
- `resolveCarCollisions(cars)` as before (only when |Δy| < 3).
- `updateAIInput(car, cars, obstacles, player)` → `{ up, down, left, right, nitro }`. Same following/dodging/rubber-band as v2,
  with all firing removed. Uses nitro when it has a charge AND the track ahead (~60 units) climbs or is straight, never
  right before a sharp turn. Must still finish laps on its own.

## hud_camera.js (HUD builder)
- `updateCamera(camera, car, dt)`: chase cam that follows car.y too. Target = car − forward*10 + up 4.5. Keep it ≥ groundHeight(cam)+1.5
  so it never clips into the hills. Look at (car.y + 1). FOV widens with speed, max when nitroT>0. The stun shake stays. far ≥ 1600.
- `createHUD(world)`, `hudUpdate(hud, s)`, where `s = { time, lap, laps, place, total, speed, nitro, nitroT, altitude, status, best, lastLap, cars }`.
  Shows 3 nitro canister pips (filled = charge) next to the speed. A NITRO chip shows while
  nitroT>0. AIRBORNE chip (white). Altitude `ALT 34 m` small under the speed. The minimap stays (also shows nitro canisters as
  small white dots if world.nitros is given; static is fine). Help line: `↑↓←→ drive · SHIFT nitro · R restart`.
- `hudShowMessage`, `hudHideMessage`, `hudToast`, `formatTime`: unchanged.

## main.js (ORCHESTRATOR)
Per car per frame: if `car.nitro < 3 && world.collectNitro(car)` → `car.nitro++` (toast "+NITRO" for the player).
Status chips: ICE, WATER, BURNING, NITRO, AIRBORNE, WRONG WAY. Everything else is as in v2. Exposes `window.__game`.

### Off-track rule (orchestrator, added after user feedback)
A car beyond `halfWidth + 2` starts a 3 s grace timer (counting in the air too; the player sees a centered countdown).
Back on the road within 3 s → nothing happens. Otherwise, once it's on the ground, it is put back on the centerline slightly behind
its last on-road spot, frozen 1.5 s (PENALTY), then 2.5 s GHOST (translucent, no car/obstacle collisions; blinks before
ending). Lap progress is adjusted by the jump back.

---
# v3.2 additions: settings menu + music (Trial 05)

New assembly order: `world → vehicles → hud_camera → audio → menu → main`.

## audio.js (AUDIO builder): prefix `aud_` / `AUD_`
Original, procedurally generated music with the Web Audio API. No audio files, no external URLs, and no copying of
existing songs (use generic chord progressions/patterns only). Style: driving neon synthwave that fits a sci-fi
mountain race.
- `createMusic()` → music. Builds nothing audible until started (a browser autoplay policy).
- `musicStart(music)`: create/resume the AudioContext. It is called from inside a user gesture. Safe to call repeatedly.
- `musicSetMode(music, mode)`, with `mode ∈ 'menu' | 'race' | 'finish'`. Crossfade (~1 s) between:
  - menu: calm pads + a slow arpeggio, ~90–100 BPM feel
  - race: full groove (~128 BPM: kick, clap/snare, hats, bass, lead arp, pads), 8–16 bar sections so it doesn't feel too repetitive
  - finish: a short victory phrase, then a calm outro loop
- `musicSetIntensity(music, x)` (0..1): race-mode energy (e.g. opens a filter or adds a layer). Main sets 1 on the final lap.
- `musicSetVolume(music, v)` (0..1, master gain, smoothed), `musicToggleMute(music)` → returns muted (boolean).
- `musicCue(music, name)`, `name ∈ 'count' | 'go' | 'lap' | 'finish' | 'nitro'`: short one-shot sounds (countdown beep,
  a higher GO beep, a lap chime, a finish fanfare stab, a nitro whoosh). They are allowed even when the music volume is low (they have their own gain).
- Use a look-ahead scheduler (timer every ~25 ms, schedule ~0.12 s ahead on `ctx.currentTime`). Light on CPU: no
  per-note allocation storms, and a compressor/limiter on the master so it never clips.

## menu.js (MENU builder): prefix `menu_` / `MENU_`
A pre-race settings screen. A full-screen overlay in the same style as the HUD (glass panels, neon cyan #38e8ff /
magenta #ff3df0, monospace numbers), over the live 3D scene (semi-transparent so the mountains show through).
- `createMenu(initial)` → menu, where `initial = { laps, musicVolume }`. Injects DOM/CSS and starts hidden.
- Settings rows:
  - **Laps (rounds):** 1–10, default 3, shown big.
  - **Music:** volume steps 0 (OFF), 1–10.
  - A big **START RACE** button.
  - A short controls panel: `↑↓←→ drive · SHIFT/N nitro · R restart · ESC menu · M mute music`.
  - Title: "QUANTUM RUSH: MOUNTAIN PASS".
- Keyboard: ↑/↓ move between rows (focused row highlighted), ←/→ change the value, Enter/Space = START.
  Mouse: −/+ buttons and the START button. Key handling ONLY while the menu is visible (call preventDefault +
  stopImmediatePropagation on handled keys, and register your listener with capture so the game doesn't also react).
- `menuShow(menu)`, `menuHide(menu)`, `menuIsOpen(menu)`.
- Callbacks set by main: `menu.onChange = (settings) => {}` (every value change), `menu.onStart = (settings) => {}`.
  `settings = { laps, musicVolume /*0..1*/ }`.
- Persist settings in localStorage key `quantumRushSettings` (wrapped in try/catch). `createMenu` merges the stored
  values over `initial`.

## main.js changes (ORCHESTRATOR)
Starts in state `MENU`. On START: `race.laps = settings.laps` → countdown → race. `race.laps` replaces `TRACK.laps`
everywhere in main. ESC → back to MENU. The first user gesture → `musicStart`. Countdown/go/lap/finish/nitro → `musicCue`.
Final lap → intensity 1. Menu camera: a slow orbit around the grid.

---
# v4 additions: selectable scenes + score (Trial 06)

Assembly order: `world → landmarks → vehicles → hud_camera → audio → menu → main`.

## Scenes (themes)
Theme ids: `'alien'` (the current Alien Pass, default), `'moscow_winter'`, `'moscow_summer'`, `'greatwall'`.
The track curve, crests, terrain HEIGHT function, zones, obstacles and nitro canisters are IDENTICAL in every theme
(same positions), so physics/AI/minimap don't change. Only the LOOK changes. Landmarks are original, stylized low-poly
designs *inspired by* the real architecture. Do not attempt exact replicas or any logos.

### world.js (WORLD builder): theme plumbing
- `createWorld(scene, themeId = 'alien')` → same object as before, plus `world.theme`, `world.dispose()`.
  - ALL objects the world adds go under one `THREE.Group` (`world.root`), plus the lights (also tracked). `dispose()` removes
    them from the scene and disposes geometries/materials/textures it created. Calling createWorld again afterwards must work
    (main switches themes by dispose → create). No leaks: renderer.info.memory.geometries must return to roughly the same value.
  - It sets `scene.background` and `scene.fog` per theme.
  - `const WORLD_THEMES = { alien: {...}, moscow_winter: {...}, moscow_summer: {...}, greatwall: {...} }`: palettes for sky,
    fog color/near/far, hemisphere + sun colors/intensity, a terrain vertex-color ramp (low/mid/high/peak), road color/roughness,
    edge-line colors (neon only for alien; painted white/yellow/red-white curbs for the others), and an optional ringed planet/starfield (alien only).
  - moscow_winter: terrain almost all snow (white/blue-grey), a pale low sun, light falling SNOW particles (a THREE.Points that
    follows the camera area; cheap; animated in update), and the road a dark wet grey with snowy shoulders.
  - moscow_summer: lush green, warm sun, blue sky, light haze.
  - greatwall: green/ochre mountains, misty layers (fog), soft golden light. The road surface looks like grey stone paving
    (a procedural CanvasTexture of bricks is fine).
  - alien: unchanged from now.
  - Start gate: the world builds the PORTAL ARCH only for alien. For other themes, landmarks.js builds the start gate.
  - It calls `const lm = buildLandmarks(themeId, world.root)` and calls `lm.update(dt, time)` from world.update.
  - Optional: per-theme skins for obstacles (e.g. stone blocks on greatwall, wooden crates + snow caps in winter).
    Same positions and radii.

### landmarks.js (LANDMARKS builder): NEW file, prefix `lm_` / `LM_`
- `function buildLandmarks(themeId, group)` → `{ update(dt, time) }`. Adds everything to `group` (so world.dispose cleans
  it). For 'alien' it returns a no-op. It may call `trackSample`, `trackQuery`, `groundHeight`, `TRACK`.
- Placement rule: nothing solid within `halfWidth + 6` of the centerline except the start gate / over-track arches, which
  must leave ≥ 7 m of clearance above the road and their pillars ≥ halfWidth + 2 from the centerline. Bases sit on
  `groundHeight` (sink them a bit so they never float). Big buildings go where they're visible from the track (within
  ~40–250 of the road) and don't block the chase camera on the road.
- moscow_winter and moscow_summer share the same buildings (a season flag: snow caps/snowy roofs and snowy pines in winter;
  green trees, flower beds and fountains in summer):
  - a cathedral cluster with several colorful striped/patterned ONION DOMES on drum towers (the signature landmark; place it
    prominently, e.g. visible from the start straight)
  - a long red-brick FORTRESS WALL with swallowtail (M-shaped) merlons and several tall TOWERS with tent roofs and glowing
    red stars on top, running along part of the track
  - 2–3 tall stepped "wedding-cake" HIGH-RISES (setbacks, a central spire with a star)
  - rows of classic apartment blocks with lit windows (a canvas texture), street lamps along a stretch of track
  - Start gate: a red-brick tower gate arching over the road with a tent roof + star, and a checkered line
- greatwall:
  - the WALL: a continuous crenellated stone wall following the RIDGES of the terrain (sample high points, and run long
    segments along them via groundHeight), several km of it visible across the mountains
  - WATCHTOWERS: square two-level towers with arched windows and crenellations every ~150–250 units along the wall
  - along 2–3 track sections (≥ 150 units each), low crenellated PARAPETS line both road edges (visual only, at
    lateral ±(halfWidth+1.5)), so it feels like racing ON the wall, with tower-gates arching over the road in those sections
  - pine trees, distant layered mountain silhouettes
  - Start gate: a fortress gate tower with a sweeping tiled roof over the road
- Budget: ≤ ~600 meshes per theme. Merge or instance repeated pieces (InstancedMesh for merlons, windows, trees, lamps).
  Load time < 1.5 s.

## Score (orchestrator logic, HUD display)
Main computes `race.score` and sends it to the HUD each frame as `s.score`, `s.combo` (multiplier 1–4, 1 = none),
and `s.comboT` (seconds left in the combo window, 0..4). Events:
- Overtake (+100 × combo): you pass a car that was ahead. Each overtake within 4 s of the last raises the combo (max ×4).
- Overtaken: −50, and the combo resets.
- Nitro canister: +25. Clean lap (no off-track reset that lap): +200. Off-track reset: −150.
- Finish bonus by place: 1000 / 700 / 500 / 300 / 150 / 50.
- The best score per `theme + laps` is saved in localStorage `quantumRushBest`. The results screen shows a breakdown,
  the final score, NEW BEST and a grade (S/A/B/C/D).

### hud_camera.js (HUD builder) additions
- A score panel top-right (big number with thousands separators, plus a combo badge `×3` that glows/pulses and a thin bar
  showing comboT/4). Move the status chips just below it.
- `hudScorePopup(hud, text, color)`: floating text near the score panel that rises and fades (e.g. "+200 OVERTAKE ×2",
  "−50", "+25 NITRO", "CLEAN LAP +200"). Up to 4 visible.
- `hudShowResults(hud, r)`: a dedicated results panel (replaces the plain-text message for results), where
  `r = { place, total, rows:[{place,name,time|null,isPlayer}], breakdown:[{label,points}], score, best, isNewBest, grade, theme, laps }`.
  A table with aligned columns, the breakdown list, a huge score, the grade letter, and a NEW BEST badge.
  `hudHideResults(hud)`. Footer: "R race again · ESC settings".

### menu.js (MENU builder) additions
- A new top row: **SCENE** with ←/→ to cycle the 4 scenes, showing the name + a one-line description + a small color swatch strip.
  Names: "Alien Pass", "Moscow · Winter", "Moscow · Summer", "Great Wall".
- `settings.theme` (persisted). The title becomes "QUANTUM RUSH", with the subtitle showing the scene name.
- `menuSetHighScores(menu, map)` where `map = { 'moscow_winter-3': 4250, ... }`. The menu shows "BEST: 4,250" for the
  currently selected theme + laps (or "BEST: none").
- `menuGetSettings` / `onChange` / `onStart` now include `theme`.

## v4.1 change (user request): the summer scene is the ARABIAN DESERT, not Moscow
Theme id `'moscow_summer'` is REMOVED and replaced by `'desert'` everywhere (world, landmarks, menu, main).
Theme ids are now: `'alien'`, `'moscow_winter'`, `'desert'`, `'greatwall'`. Moscow is winter-only (drop the summer season code).
- world.js `desert` palette: a pale golden sand terrain ramp (low: warm sand, mid: ochre/orange rock, high: red-brown rock,
  NO snow), a hot bright sun (warm white, high), a hazy pale-blue → cream sky, a light warm haze fog (far ~420), sun-bleached
  grey asphalt with sandy shoulders, and red-white curbs. Optional: drifting sand particles (cheap Points, like the snow).
  Obstacle skins: sandstone blocks / wooden crates / barrels.
- landmarks.js `desert` (original, stylized, respectful: no religious buildings, no real logos):
  - CACTI everywhere off-road: tall saguaro-style columns with arms (merged cylinders+spheres), plus prickly-pear clusters
    (flattened ellipsoid pads), some with pink/yellow flowers. InstancedMesh or merged, 150–300 total.
  - OASES: at the water zones' surroundings (off-road) and 2–3 extra spots: palm tree groves (curved trunks of segments,
    a crown of drooping fronds), a small pond, green shrubs.
  - A MUD-BRICK FORT: tapered earthen walls with triangular crenellations, round + square corner towers, a big wooden gate.
    Place it prominently near the start straight. Several smaller mud-brick houses with flat roofs and wind-catcher towers,
    plus some white domed houses.
  - Dunes: sand-dune silhouettes and a few big standalone dunes off-road (smooth stretched hemispheres, sand colored).
  - A camel caravan (5–7 low-poly camels walking slowly along a path off-road; animate in update).
  - A distant modern skyline: 4–6 sleek generic futuristic towers (tapered, glass-blue) far away (250–400). No replicas
    of specific real buildings.
  - Start gate: a sandstone arch gate with crenellations and two small towers over the road (same clearance rules).
- menu.js scene list: `{ id:'desert', name:'Arabian Desert', desc:'Dunes, cacti, palm oases and mud-brick forts' }`
  in place of Moscow · Summer (with a sand/sky/cactus swatch). Rename "Moscow · Winter" → "Moscow" (desc unchanged).

## v4.2 change (user request): EVERY SCENE HAS ITS OWN TRACK; Moscow has snow + ice on the ground
The "identical track in every theme" rule above is REPLACED. Each theme has its own closed track (centripetal
CatmullRom, (x,y,z), t=0 at the first point, driving order). The orchestrator validated these (no self-crossing,
corner radius, grade) with a validation script:
- alien (unchanged): (-150,0,100) (-150,28,-124) (-118,40,-236) (-6,34,-284) (106,52,-236) (122,30,-124) (42,14,-44) (58,22,52) (154,38,116) (122,30,212) (-6,12,228) (-102,4,196)
- moscow_winter: city circuit, rolling hills up to 30 m, the start straight is long and flat-ish.
  (-161,0,150) (-161,2,-46) (-138,8,-150) (-46,22,-195) (69,30,-172) (138,24,-92) (98,12,-12) (138,6,63) (207,14,126) (172,20,230) (46,10,241) (-69,4,218)   (len ≈1388, min radius 29)
- desert: fast, wide sweeping dune run, many DUNE-JUMP crests.
  (-200,0,60) (-200,12,-110) (-130,24,-220) (0,10,-250) (130,26,-200) (210,10,-90) (200,22,50) (110,8,160) (-20,20,200) (-140,6,170)   (len ≈1397, min radius 97)
- greatwall: mountain switchbacks, the highest track (up to 62 m), steepest.
  (-130,0,150) (-160,14,20) (-130,30,-90) (-50,44,-150) (40,54,-150) (85,60,-100) (70,62,-45) (110,58,-5) (165,48,-25) (210,38,20) (215,30,85) (160,22,150) (60,30,125) (-20,14,205)   (len ≈1258, min radius 21)

### world.js (WORLD builder)
- The API is unchanged, but TRACK/trackSample/trackQuery/groundHeight/surfaceAt now reflect the CURRENT theme.
  `createWorld(scene, themeId)` first switches the track (keep the SAME `TRACK` object and mutate its fields: curve, length,
  points; recompute the sample table, crest bumps and terrain height cache). Pure functions read module state.
  At load time (before any createWorld), TRACK must already hold the alien track (other modules may read it at create).
- Per-theme crests: alien = current 4; moscow_winter = 2 gentle (h≈2.5); desert = 6 dune jumps (h≈4, len≈35);
  greatwall = 2. Never within t∈[0.95,0.05].
- Per-theme layout of zones/obstacles/nitro pads/canisters, expressed in t-ranges/lateral offsets for each track, with the same
  rules as before (start window clear, no overlaps, obstacles |lateral| ≥ 4, pads at the foot of climbs, canisters on crests/summits).
  Avoid the trap pattern from Trial 03 (never ice right after a nitro pad before a tight bend).
  - moscow_winter: SNOW AND ICE everywhere. A new surface type `'snow'` (packed snow: white, slightly bumpy, with tyre-track
    streaks) covering long stretches (≥ 35% of the lap, often full-width or one side), 4–5 ice sheets (glossy blue-white),
    1 water zone (slushy meltwater), 0 fire, and 3 nitro pads. Snowbanks along the road edges (visual) and white road shoulders.
  - desert: 0 ice, 2 water (oases), 3 fire (sun-scorched vents), 4 pads. No new surface types beyond 'snow'.
  - greatwall: 2 ice (shaded high passes), 2 water, 1 fire, 4 pads.
  - alien: unchanged.
- `surfaceAt` may now return `'snow'`.
- Validate each track in Node: crest heights, groundHeight continuity, road never buried by terrain (peaks carved),
  create/dispose per theme, load time < 1 s.

### vehicles.js (VEHICLES builder)
- The new surface `'snow'`: grip ≈ 3.0 (road 8, ice 0.64), cap ≈ 40, accelMul 0.8, a light random micro-wobble, and AI
  speed −10% on snow. Slope rules unchanged.
- After the world builder lands per-theme tracks: run the AI on ALL FOUR tracks (in your harness, or headless via
  `window.__game.startRace(...)` with theme/laps:1/musicVolume:0) and tune the curve braking so all 5 AIs finish laps with
  ~0 off-track resets on every track, especially greatwall's tight switchbacks (radius ~21) and Moscow's snow/ice.

### hud_camera.js (HUD builder)
- `hudSetWorld(hud, world)`: re-render the cached minimap (track path, zones, canisters) for a new world/track. main calls it
  after every theme switch. Add the 'SNOW' status chip (white, frosty glow) and white snow zones on the minimap.

### landmarks.js (LANDMARKS builder)
- All placements must be RELATIVE TO THE CURRENT TRACK (use trackSample/trackQuery/groundHeight at build time; avoid
  hard-coded world coordinates or verify them against the corridor). Re-run the corridor check on the new tracks.
  The start gate is still at t=0.

### main.js (ORCHESTRATOR)
- Calls `hudSetWorld` after a theme switch. Adds the SNOW status chip. Best scores use the key `quantumRushBest2` (old
  bests were for the old tracks).

## v4.3 change (user request): SOLID WALLS + Chinese-style music on the Great Wall (Trial 07)

### Solid structures: cars must never pass through walls/buildings (all themes)
Collider shapes (XZ plane, plus a height):
- `{ kind: 'circle', x, z, r, top }`: towers, round buildings, pillars, tree/cactus/palm trunks (r ≈ trunk radius + 0.3)
- `{ kind: 'seg', ax, az, bx, bz, r, top }`: a wall segment with half-thickness `r`. Rotated boxes are 4 segs
  (or 1 seg along the long axis with r = half the short side if the box is thin).
- `top` = the world-space y of the top of the solid. A car is blocked only if `car.y < top - 0.3` (a car flying higher passes over).

**landmarks.js (LANDMARKS builder):** `buildLandmarks` also returns `colliders: [...]` for every solid it builds in every theme:
Great Wall parapets along the road (continuous segs at lateral ±(halfWidth+1.5); merlons don't need their own), ridge walls,
watchtowers, gate pillars, start-gate pillars, Moscow fortress wall + towers, cathedral, high-rises, apartment blocks,
lamp posts (small circles), desert fort walls + towers, houses, palm/cactus trunks, and a camel caravan (moving: update
their circle x/z each frame in update()). Skip pure decoration (flowers, distant silhouettes, banners overhead).
Gate ARCHES: only the pillars collide, never the span over the road.

**world.js (WORLD builder):**
- The world's own solids (the alien portal arch pillars, snowbanks only if they are tall, any other walls) go in the list too.
- A uniform grid over all colliders (cell ≈ 16): `function collidersNear(x, z)` (top-level, reads the CURRENT world like the
  other track functions) returns the candidates in the 3×3 cells around (x,z) without allocating per call (a reused
  array). Static colliders are inserted at createWorld. MOVING ones (camels) are kept in a small separate list that is
  always returned. Cleared on dispose. Before any createWorld it returns [].

**vehicles.js (VEHICLES builder):**
- In updateCar, after moving and after obstacle collisions, resolve against `collidersNear(car.x, car.z)`:
  for circle: push out to r + 1.5; for seg: the closest point on the segment, push out to r + 1.5. Then remove the velocity
  component INTO the wall (restitution 0.25, so it bounces a bit), keep 85% of the tangential velocity (a scrape), and
  sync car.speed. Ghost cars are blocked too (walls are physics, not cars). Two passes for corners. No tunnelling at 80 u/s
  (sub-step the collision if the move > 1.2 per frame, or sweep).
- Hard hits (normal speed > 22): set `car.wallHit = normal speed` for one frame (main may shake the camera / play a sound).
- AI: if blocked by a wall (low speed while pressing up near a collider), use the existing stuck recovery. It should never
  drive along a parapet forever.

### Music (audio.js, AUDIO builder)
- `musicSetTheme(music, themeId)`: the musical STYLE follows the scene. 'greatwall' uses an original CHINESE-STYLE score;
  all other themes keep the current synthwave. Store it before start; switch with the same ~1 s crossfade; applies to the
  menu, race and finish modes.
- Chinese style (original; no existing melodies): the pentatonic scale (宫商角徵羽, e.g. D–E–F#–A–B), a GUZHENG-like plucked
  string (a short bright pluck with a fast decay, plus tremolo/glissando runs on the 5-note scale), an ERHU-like bowed lead
  (saw/triangle through a bandpass with slow vibrato ~5.5 Hz and portamento slides between notes), a DIZI-like flute (sine
  + breathy filtered noise, ornaments), percussion: a deep tanggu drum, a wood block, small cymbals, and a big GONG
  (inharmonic partials, long decay) at section starts. Race: ~112 BPM, energetic, with sections A/B/C/D like the synthwave.
  Menu: calm guzheng + dizi. Finish: a triumphant phrase, then a calm outro. Intensity/cues still work (cues may use the
  wood block/gong timbre in greatwall).

### main.js (ORCHESTRATOR)
- Calls `musicSetTheme(music, theme)` at startup and on every theme switch. A small camera shake + the cue on a hard wall hit is optional.

## v5 change (user request): AI LAB with learning rivals + Arabic music (desert) + Russian music (Moscow) (Trial 08)

Assembly order is now: world → landmarks → vehicles → hud_camera → audio → **audio_arabic → audio_russian → rl_core →
rl_nets** → menu → **lab_ui** → main. `sh swarm/assemble.sh /tmp/<you>/index.html` writes a private copy for your own tests
(missing parts are skipped), so parallel builders never clobber each other. Never edit a file you don't own.
Test hook: main exposes `window.__game.rl` (the RL lab object) and `window.__game.lab` (the Lab UI).

### Today's rival AI (baseline, unchanged): "Classic" = `updateAIInput` in vehicles.js
Pure pursuit to a point (12 + 0.6·speed) m ahead on its own lane, obstacle-dodge lane shifts, corner slow-down from the
track's heading change 40/90 m ahead, rubber band to the player, stuck → reverse, nitro on straights/climbs. No learning.

### Shared RL definitions (owned by rl_core.js; everything else uses them)
- Decision rate: one decision every `RL_DT = 1/15` s; the chosen input is held in between. Training physics step is
  `1/30` s (2 physics steps per decision). In races, `rlDrive` accumulates the real frame dt and decides when ≥ RL_DT.
- Actions `RL_ACTIONS` (12): index = steer*4 + thr. steer: 0 left, 1 straight, 2 right. thr: 0 gas, 1 coast, 2 brake,
  3 gas+nitro. Each maps to an input `{up,down,left,right,nitro}` (booleans, same as the keyboard).
- Observation `rlObserve(car)` → Float32Array(RL_OBS_N = 14), all roughly in [-1, 1]:
  0 lateral offset / halfWidth (clip ±2) · 1 heading error vs track tangent / (π/2) (clip ±2; + = car points LEFT of the
  track direction, i.e. the side `input.left` turns towards) · 2 speed / 50 · 3 sideways (drift) velocity / 20 ·
  4,5,6 signed track heading change from here to 15/35/70 m ahead, radians clip ±1.5 (+ = track turns left) ·
  7 slope: (roadY(+30 m) − roadY(here))/30 × 4, clip ±1 · 8 grip under the car: ice 1, snow/water 0.5, else 0 ·
  9 hazard 20 m ahead at the current lateral offset: ice/water/fire/grass +1, nitro pad −1, road 0 ·
  10 nitro charges / 3 · 11 nitro burning (0/1) · 12 airborne (0/1) · 13 off-road distance: max(0, dist − halfWidth)/5, clip 1.
- Reward per decision (identical in training and evaluation): `0.1 × Δprogress (m along the track, signed)`
  − `0.05` if off the road (dist > halfWidth) − `0.3` on a wall hit (car._wallT just set) − `5` on a failure termination.
- Tabular state `rlStateIndex(obs)` → 0..999: lateral 5 bins × heading error 5 × speed 4 × curve@35 m 5 × grip 2.
- Training episode: start at a random t, random lateral ±(halfWidth−3), heading noise ±0.25 rad, speed 0–35, nitro
  charges 0–3; up to 20 s sim (300 decisions). Fail-terminate if off the road by > 2 m for > 1.0 s, stuck (speed < 2 for
  3 s after the first 2 s), or wrong way (heading error > 100° for 1.5 s). No other cars in training.
- Metric "pace" = metres of track progress per sim second over the episode. Curves are pace vs env steps (and vs compute s).

### Agent interface (every algorithm, both rl_core.js and rl_nets.js)
`rlRegisterAlgo(def)` at top level of your file, where `def = { id, name, short, family, color, desc, how, create() }`
- `id`: 'classic' 'bandit' 'qlearn' 'sarsa' 'cem' (rl_core) · 'reinforce' 'ppo' 'dqn' (rl_nets).
- `name` e.g. 'PPO', `short` ≤ 6 chars for tags, `family` ('baseline'|'bandit'|'tabular'|'evolution'|'policy gradient'|
  'value network'), `color` css hex, `desc` one plain-English sentence, `how` 2–3 sentences "how it learns" for the Lab.
- `create()` → agent:
  - `act(obs, info, explore)` → an action index 0..11 OR an input object (classic/bandit may return inputs).
    `info = { car, t (track 0..1), sector (0..15), dist, lateral, obstacles, cars, player }`. explore=true while
    training, false in races and benchmarks (greedy / mean policy).
  - `learn(tr)` (training only) with `tr = { obs, a, r, obs2, done, info }`; `a` is what act returned.
  - `endEpisode(ret)` optional, `save()` → plain JSON (≤ 150 KB when stringified; round floats to 4 decimals),
    `load(json)`, `params()` → number of learned numbers (shown in the comparison).
- Brains are per scene: one shared brain per (algorithm, theme); every rival car using that algorithm drives with it.
- Races never learn (they are fair evaluations); learning happens in the Lab and in the pre-race warm-up.

### rl_core.js (RL CORE builder) public API (prefix `rl_` / `RL_` for privates)
`createRL()` → lab; `rlSetWorld(lab, world)` (theme switch: stop training, save, load that scene's brains);
`rlGetSlots(lab)` / `rlSetSlots(lab, ids[5])` (algorithm per rival, persisted in localStorage `quantumRushLab`, default
['classic','bandit','qlearn','ppo','dqn']); `rlTrainStart(lab, ids, secondsEach)` (Infinity = until stopped; all ids are
trained round-robin with EQUAL compute time); `rlTrainStop(lab)`; `rlTrainTick(lab, budgetMs)` (main calls it every frame
while in the menu/warm-up; must never exceed the budget by much) → `{ active, progress, current }`;
`rlBenchStart(lab, ids)` (one greedy lap from the start line per id, with the race's off-track rule: 3 s grace, then
respawn on the road + 1.5 s penalty; results in stats); `rlIsBusy(lab)`; `rlResetBrain(lab, id)`;
`rlNeedsWarmup(lab, ids)` → ids with < `RL_WARM_STEPS` (default 40000) env steps on this scene;
`rlDrive(lab, car, dt, ctx)` → input for `car` using algorithm `car.rlAlgo` (ctx = { cars, player, obstacles });
`rlRecordRace(lab, rows)` rows = [{ algo, place, finished, time, bestLap, resets }] (persist per theme);
`rlGetStats(lab)` → `{ theme, algos: { [id]: { def, episodes, steps, computeMs, curve:[{steps, ms, pace}] (≤ 300 pts),
recentPace, bestPace, failRate, bench: {lapTime|null, resets, walls, done} | null, race: {races, wins, avgPlace, bestLap} } } }`;
`RL_ALGOS` (registry object keyed by id, in registration order).
Persistence: brains `quantumRushRL:<theme>:<id>`, stats `quantumRushRLStats` (wrap all storage in try/catch; drop
oldest data if quota is hit). The env cars are created with `createCar(new THREE.Group(), …)` (never added to the scene).

### rl_nets.js (NEURAL builder) — prefix `rln_` / `RLN_`
A tiny dependency-free MLP (Float32Array weights, tanh/relu, Adam, manual backprop). Registers 'reinforce' (policy
gradient with a value baseline), 'ppo' (clipped PPO actor-critic, GAE), 'dqn' (small Double DQN, replay buffer, target
net, ε-greedy). Laptop budget: hidden ≤ 64, PPO rollout ≈ 2048, DQN train every 4 steps with batch 32.

### lab_ui.js + menu.js (LAB UI builder) — prefix `lab_` / `LAB_`
Menu gets a RIVALS row (summary of the 5 algorithms) whose button opens the AI LAB. `menu.onLab` callback, and
`menuSetRivals(menu, rivals)` with rivals = [{ name, color (css), algo (id), short }] × 5. `createLab(rl, rivals)` → ui
(rivals = [{ name, color }] in slot order); `labShow(ui)`, `labHide(ui)`, `labIsOpen(ui)`, `labUpdate(ui)` (main
calls every frame while open; redraw ≤ 4 Hz); `ui.onClose`, `ui.onSlotsChange(ids)`. Contents: 5 rival slots (car name +
color + algorithm picker), train buttons (10 s / 30 s / 60 s each, continuous, stop), benchmark, reset brain, warm-up
setting (`ui.warmupSeconds`, 0/5/10/20, default 5, stored in `quantumRushLab`), a live learning-curve chart (pace vs
env steps, one coloured line per algorithm), and a comparison table (episodes, env steps, compute s, recent pace, best
pace, fail %, benchmark lap, races / wins / avg place, learned numbers). Plain-language "how it learns" text per algorithm.

### main.js (ORCHESTRATOR)
Owns `car.rlAlgo` (from the slots), the WARMUP race state (trains untrained selected algorithms before the countdown,
skippable), per-car lap timing for AI cars, `rlRecordRace` at race end, algorithm tags above rival cars and in results.

### Music: audio_arabic.js (ARABIC builder, prefix `aud_ar` / `AUD_AR`), audio_russian.js (RUSSIAN builder, `aud_ru` / `AUD_RU`)
audio.js (orchestrator-edited) already routes the scene to the style: desert → 'ar_' modes, moscow_winter → 'ru_'
modes, with buses/sends `m.buses.ar_race` etc. Each style file defines exactly:
`aud_XxRaceStep(m, t, s)`, `aud_XxCalmStep(m, t, s, bright, bus, send)`, `aud_XxFinishStep(m, t, s)` (each schedules
step `s` at time `t` and returns the step duration in seconds, so tempo changes are allowed) and `aud_XxCue(m, name, t, bus)`
(returns true if it played the cue: 'count' 'go' 'lap' 'finish' 'nitro'). Use the shared helpers `aud_tone`, `aud_noise`,
`aud_mtof`, `m.intensity` (0..1, rises on the last lap). Race bus sends: ar 108 BPM, ru 136 BPM; menu ar 76 / ru 72;
finish ar 108 / ru 120. Keep private state on `m.ar` / `m.ru`. ORIGINAL melodies only: no existing songs or folk tunes
(no Kalinka, Korobeiniki, Katyusha, Misirlou, etc.).

### Score v5 (main.js only, user request): lapping bonus + new grade scale
An overtake is worth `(b + k·x) × combo`, with b = 100 (the old overtake score), k = 150, and x = how many FULL laps you
were already ahead of that car when you passed it (x = 0 the first time you pass it, x = 1 when you lap it, x = 2 when you
lap it twice…). Detected by `floor(player.prog − car.prog)` going up by one (with the same small hysteresis); going down
by one = you were passed (−50, the existing rule). Grades now go B → A → S → S+ → S++ (B is the floor).

### v5.1 (user requests, orchestrator alone)
- **Fire penalty for learning rivals only:** the RL reward subtracts `RL_FIRE_PEN = 0.4` per decision while the car touches
  fire (on the ground). The player's score is unchanged; the physics of fire (burn slow-down) is unchanged for everyone.
  Existing brains keep training under the new reward (the fire sensor is the "hazard ahead" reading, index 9).
- **Best model marker:** main picks the rival algorithm with the fastest measured lap on this scene (benchmark lap, best race
  lap, or track length ÷ training pace), sets `car.isBest` on every car using it, and passes `bestModel {name, color, lap}`
  to `hudUpdate`. The minimap draws a pulsing gold ring + ★ on those cars and a "★ BEST MODEL: …" label; their 3D tag reads "★ NAME · BEST".

### v5.2 (user request, orchestrator alone): ESC = pause
ESC toggles a pause panel during the warm-up, countdown, race and results (the race clock, physics, AI and training freeze;
music is quieter). Panel buttons: Resume (ESC), Restart (R), Main menu (Q). The race also pauses when the window loses focus.
Q on the results screen returns to the menu. Help texts say "ESC pause".

### v5.3 (user request, orchestrator alone): optional "start from scratch" before every race
Lab setting `ui.freshEachRace` (stored in `quantumRushLabUI.fresh`, default false). When on, every race start (START, R,
pause → Restart) calls `rlResetBrain` for each learning algorithm in the slots, then the warm-up trains them from zero
(with warm-up Off they race untrained). Race records survive a reset; curves and brains do not.

### v5.4 (user report "can't beat Double DQN"): analysis + rival difficulty
A read-only QA analyst found no exploit: trained DQN/PPO hold top speed through corners on inside lines, use all nitro pads,
the post-nitro fade and downhill gain, which are all available to the player. Fix (fair and visible): Lab setting `ui.rivalStrength`
(1 / 0.9 / 0.8, `quantumRushLabUI.strength`). main sets `car.capScale` on rival cars; `updateCar` multiplies its speed cap
by `car.capScale` when set (vehicles.js, orchestrator edit). Player and training cars never have it.

### v5.5 (user request, orchestrator alone): DIFFICULTY = the player's speed
Menu row DIFFICULTY (Easy / Standard / Hard, saved in `quantumRushSettings.difficulty`, default Standard). main sets
`player.capScale` = 1.5 / unset / 0.8. In `updateCar`, `car.capScale` (also used by the Lab's Rival top speed) scales the speed
caps, acceleration, slope pull, the bleed above the cap and the absolute ceiling, so the whole speed profile scales. Rivals are
unchanged by difficulty. Best scores are kept per difficulty (key suffix `-easy` / `-hard`; Standard keeps the old key).

### v5.6 (user request, orchestrator alone): more nitro on Alien Pass + nitro takedowns
- world.js alien layout: 8 nitro pads (was 4) and 16 canisters (was 8), on clean road between hazards.
- main.js `main_checkRams` (before `resolveCarCollisions`): a car with nitro burning that drives INTO another car with closing speed
  ≥ 6 makes it crash: `stun` 1.4 s (spin-out, no control), speed ×0.3 plus a knock away, its nitro cancelled. The player's rams always
  work (+150 "takedown"); a rival's ram crashes its victim (including the player) with probability 0.5. Victim cooldown 2 s (one
  hit = one roll). Being rear-ended while on nitro is not a ram. Results breakdown gains "Nitro takedowns ×n".

### v5.7 (user request, orchestrator alone): random nitro canisters (all scenes)
- world.js: canisters start at the layout's `cans` spots. A picked-up canister re-appears after 1.5 s (was 8 s, same spot) at a
  random clean spot: with probability 0.65, 50–160 m ahead of a random car that was behind the taker (a chaser gets the next one), otherwise anywhere on the lap. main passes the field: `collectNitro(car, cars)`. The chaser is the car right behind the taker 60% of the time (else a random chaser), and the taker cannot
  collect that canister for 8 s after it re-appears.
  Lateral ±3 m (rivals do not steer for canisters). "Clean" = not in fire/water (±2 m), ≥ 5 m from an obstacle's edge, ≥ 25 m from another live canister; after 24
  failed tries it goes back to its layout spot. New canisters pop in (scale-up).
- world API gains `resetNitros()` (all canisters back to the layout spots); main `resetRace` calls it. Each `nitros[i]` also carries
  `t`, `lat`, `active`. The minimap shows only live canisters.

## v6: seven new scenes (Trial 09), each a self-contained part

User request: Japan, seashore, African animals, Mars, undersea (giant bizarre sea creatures incl. Cthulhu, tentacles in the
gameplay), Heaven, Hell: each its own map and its own music.

### Ownership (one builder per scene; a builder owns exactly two files)
| Scene id | Menu name | Scene file | Music file | Private prefixes | Music style prefix |
|---|---|---|---|---|---|
| `japan` | Sakura Japan | `parts/scene_japan.js` | `parts/audio_japan.js` | `scJp_` / `aud_jp` | `jp_` |
| `seashore` | Seashore | `parts/scene_seashore.js` | `parts/audio_seashore.js` | `scSea_` / `aud_sea` | `sea_` |
| `savanna` | African Savanna | `parts/scene_savanna.js` | `parts/audio_savanna.js` | `scSav_` / `aud_sav` | `sav_` |
| `mars` | Mars | `parts/scene_mars.js` | `parts/audio_mars.js` | `scMars_` / `aud_mars` | `mars_` |
| `undersea` | Deep Sea | `parts/scene_undersea.js` | `parts/audio_undersea.js` | `scDeep_` / `aud_deep` | `deep_` |
| `heaven` | Heaven | `parts/scene_heaven.js` | `parts/audio_heaven.js` | `scHvn_` / `aud_hvn` | `hvn_` |
| `hell` | Hell | `parts/scene_hell.js` | `parts/audio_hell.js` | `scHel_` / `aud_hel` | `hel_` |

Every top-level name in your files starts with your prefix (except the two registration calls). Never edit another file;
ask the orchestrator for any change to shared code. Assembly order: world → landmarks → scene_* → vehicles → hud_camera →
audio → audio_arabic → audio_russian → audio_* → rl_core → rl_nets → menu → lab_ui → main. So at load time a scene file can
use everything in world.js (THREE, WORLD_*, trackSample, world_* helpers) and an audio file everything in audio.js.

### Scene file: `worldRegisterScene(def)` (called once at top level)
```js
worldRegisterScene({
  id: 'japan', name: 'Sakura Japan', desc: 'one line for the menu', sw: ['#hex', x5],   // menu colour swatches
  pts: [[x, y, z], ...],      // closed loop control points (centripetal Catmull-Rom), pts[0] = start/finish, pts[0]→pts[1] = start straight
  layout: { crests, zones, obst, cans, peaks: null, hs, baseK },   // same format as WORLD_LAYOUT entries in world.js
  theme: { ... },             // same fields as WORLD_THEMES entries + the v6 extras below
  build(root, api) { ...; return { colliders, update, step, reset, dispose }; }   // optional, see below
});
```
**Track rules** (checked by /tmp/scenekit/check.js; reference: existing maps length 1267–1503 m, min radius 19–95 m,
max 30 m-grade 14–29 % incl. jump crests, min separation 67–78 m):
- 10–14 control points, |x|, |z| ≤ 260, y in 0–70. Length 1200–1600 m. Min radius (10 m window) ≥ 25 m.
- Max grade over 30 m ≤ 25 % (crests may push it to ~29 %). Non-adjacent sections ≥ 60 m apart (road is 22 m wide).
- No self-intersection. A fairly straight first ~60 m (the starting grid).
- Give it a shape and elevation profile that suit the scene; don't copy an existing track.
**Layout rules:**
- zones: types `nitro` / `ice` / `snow` / `water` / `fire` only (their physics are shared); at least 4 nitro pads.
- obst: [t, lateral, kind 0–2] are the standard obstacles (re-skinned by `theme.skin`). Keep them at |lateral| ≥ 5.
- cans: ≥ 8 nitro canisters, |lateral| ≤ 6. Canisters respawn at random spots during the race (v5.7).
- Hazards must leave a drivable line. Learning rivals get a −0.4 penalty in fire (so fire zones also steer the AI).
**Theme:** the WORLD_THEMES fields are sky, fog [col, near, far], hemi, amb, sun [col, k, [x, y, z]], ramp (terrain
colours), road ('stone' | 'winter' | 'desert' | default), edge ('neon' | 'white' | 'curb' | 'stone'), shoulder, skyDome
[top, horizon], sunGlow [col, k], snow / sand (particles), sci (alien beacons + portal + planet), roadRough, roadMetal and
skin {body, metal, tip, ring, crate, band, beam, post, cap}. Read createWorld in world.js for exactly what each does. v6 extras:
- `roadTex: () => THREE.Texture` replaces the road texture; `roadVS` sets its v-repeat scale.
- `roadEmissive` (colour) + `roadEmissiveK` give a glowing road.
- `edge: 'custom'` + `edgeColors: [left, right]` give two glowing edge strips.
- `hideTerrain: true` hides the terrain mesh. The ground height still exists (e.g. for a cloud sea the scene draws itself).
**build(root, api)** runs inside createWorld after the shared world (road, zones, obstacles, canisters, terrain) is built.
- Add everything to `root`; it is disposed for you.
- `api` = { scene, theme, layout, TRACK, trackSample(t) → {x, y, z, dx, dz}, trackQuery(x, z) → {t, lateral, dist, onTrack, y},
  groundHeight(x, z), surfaceAt, obstacles, zones, nitros, glowTex(inner, outer), canvas(w, h), tex(canvas, rx, ry),
  strip(t0, t1, l0, l1, y, segs, vScale) → road-following ribbon geometry, polyOff(mat, n) }.
- Lateral sign: + = right of the driving direction. Point at (t, lat) = (s.x − s.dz·lat, s.z + s.dx·lat).
- Return any of:
  - `colliders`: solid things cars bounce off: {kind: 'circle', x, z, r, top} or {kind: 'seg', ax, az, bx, bz, r, top}.
    Add `moving: true` if you move it every frame. Never put a collider on the road surface (|lateral| < 12) unless it is a
    deliberate, dodgeable hazard.
  - `update(dt, time, focusCar)`: every rendered frame (menu preview too). Animate creatures, particles, water here.
  - `step(dt, cars, fx)`: every RACE physics step (not in the menu, not in AI training). Scene hazards that act on cars go
    here. `fx.hit(car, {stun, push, nx, nz, keep, vy, label, color, cooldown})` knocks a car: stun seconds, push m/s along
    (nx, nz), keep = speed fraction kept (default 0.35), vy = upward kick. It returns false while that car is immune (ghost,
    stunned, recent hit). `fx.toast(car, text, color)` shows text only if `car.isPlayer`. Also `fx.cue(name)`, `fx.raceTime`,
    `fx.player`. Car fields you may read: x, y, z, vx, vz, speed, angle, isPlayer, name, prog, finished, ghostT, stun, burn.
    You may set `car.burn = 1.5` (fire effect).
  - `reset()`: at every race start (put hazards back in their start state).
  - `dispose()`: extra cleanup beyond `root` (rarely needed).
- **Budget** (measured by check.js on swiftshader): scene build ≤ 1500 ms; draw calls ≤ 330 at the start grid (the existing
  maps use 178–324). Use InstancedMesh or merged geometry for anything repeated. Keep FPS within ~20% of the existing maps.
- Keep big scenery ≥ 15 m from the road centre-line unless it is an arch over the road (posts at |lateral| ≥ 13). Walls and
  guard rails along the edge are allowed (lateral ±12…±14), as on the Great Wall.

### Music file: `audRegisterStyle(prefix, def)` (called once at top level)
```js
audRegisterStyle('jp_', {
  scenes: ['japan'],
  bpm: { race: 120, menu: 80, finish: 120 },    // used for the delay send
  race(m, t, step, bus, send)   { ...; return secondsUntilNextStep; },  // one 16th-note step scheduled at time t
  menu(m, t, step, bus, send)   { ... },        // calm music behind the menu
  finish(m, t, step, bus, send) { ... },        // results screen
  cue(m, name, t, bus) { return false; },       // optional: 'count' | 'go' | 'nitro' | 'lap' | 'finish'...; true = handled
  send: { race: [wet, cutoffHz], menu: [...], finish: [...] }     // optional delay-send settings
});
```
- Write to `bus`, and to `send` for echo. Use the audio.js helpers `aud_tone(m, dest, {type, f, f2, fd, t, dur, vol, a, r,
  cut, cut2, q})`, `aud_noise(m, dest, {...})`, `aud_kick(m, bus, t, vol)` and `aud_mtof`. Read audio.js and
  audio_arabic.js (a complete style) first.
- `m.intensity` (0–1) rises in the final lap; the race music should build with it.
- Original melodies only, recognisably in the requested style, and clearly different from the other ten styles. Match the
  loudness of the existing styles (A/B against audio_arabic.js), with no clipping and no runaway voice counts.

### Testing (every builder)
- `ONLY=<id> sh swarm/assemble.sh /tmp/<id>/index.html` builds the game with only your scene and music.
- `node /tmp/scenekit/check.js /tmp/<id>/index.html <id> /tmp/<id>/shots` prints errors, track geometry, build time, draw
  calls and FPS, and saves screenshots (grid, 30 s of automatic driving, an 8-point tour of the lap). LOOK at the screenshots.
- Pass: zero page errors, track rules met, budget met, the automatic driver gets round without being stuck, and the scene
  reads clearly in the screenshots.
- `window.__game` = { cars, player, race, world, input, startRace, main_setTheme, music, renderer, lab, _test: { trackSample,
  trackQuery, TRACK, groundHeight } }. world.sceneX is what your build() returned (+ buildMs).

### v5.8 (user request, orchestrator alone): Easy = 1.3× speed, nitro bursts 1.6×
main sets `player.capScale` = 1.3 and `player.nitroScale` = 1.6 on Easy. In `updateCar`, `kScale` = nitroScale while a nitro burst
is on (if set), otherwise capScale; it scales caps, acceleration, slope pull, bleed, ceiling and now also the hard velocity clamp
(was a fixed 90 m/s, which silently capped Easy).

### v6.1 (user request on Deep Sea): per-scene road width + scene score
- `layout.halfWidth` (optional, default 11) sets the road half-width for that scene. world_setTrack sets `TRACK.halfWidth` and
  the terrain flattening (`WORLD_FLAT`) from it. Everything else already reads `TRACK.halfWidth` live (road, edges, off-track
  rule, AI, RL observations, landmarks). Scene builders must read `api.TRACK.halfWidth`, never hard-code 11.
- `fx.score(car, pts, label, color)`: points for the player only (bucket `scene`, shown as "Scene bonus" in the results when
  non-zero). `fx.cue(name)` passes any name to the scene's music style `cue()` first, so a style can add its own sounds
  (e.g. 'crunch').

### v6.2 (user: "sometimes when I change the map, the music just disappears"): audio robustness + mixer trims
- `AUD_LOOK` 0.12 → 0.5 s look-ahead (main-thread stalls after a map switch / during AI warm-up starved the scheduler).
- A fading-out style keeps scheduling for `AUD_FADE_SCHED` = 0.6 s (was 1.6 s, so two full styles overlapped on every switch).
- `AUD_VOICE_CAP` = 280 live voices: new notes are skipped above it (audio-thread overload valve).
- `AUD_TRIM[prefix + mode]` multiplies that bus's active gain (0.85 × trim). Set from offline renders measured above 150 Hz
  (what laptop speakers reproduce): hel_menu 2.3, deep_menu 2.2, mars_menu 1.7, mars_race 1.8, deep_race 1.5, hvn_race 1.5.
- Style authors: make the music audible in the 150 Hz+ band from its first second; a sub-bass drone alone is silence on a laptop.
- Test hook `window.__game._test.sim(n, dt, cb)` runs n physics steps without rendering. `swarm/tools/hotspots.js` uses it.

## v6.3 (2026-12-24): scene cleanup of uniform textures
- The world's dispose frees geometries, materials and textures held directly on material properties (`map`, `emissiveMap`, …).
  It does NOT see textures held only in `ShaderMaterial` uniforms. A scene that creates such textures must dispose them in its
  own `dispose()` (returned from `build`). Check with several round trips into the scene: `renderer.info.memory.textures` must stay flat.
- Fog may hide scenery, never hazards: anything a player must react to needs an emissive/glow cue readable through the scene's fog.

## v6.4 (2026-12-24): scene rules that can carry cars, respawn them, show HUD chips and fail the race
New `fx` helpers for a scene's `step(dt, cars, fx)` (main.js; `window.__game._test.sceneFx` for tests):
- `fx.hold(car, {x, y, z, angle?})`: a creature carries the car. Call it every step while carrying. Driving physics, off-track
  timers, car-car collisions and rams are paused for a held car, and the mesh follows the given position.
- `fx.release(car, vy)`: let go. The car falls from where it is (vy = starting vertical speed, negative = thrown down) and
  lands with the normal physics. Detect the landing yourself (`!car.airborne`) for crush effects.
- `fx.respawn(car, label)`: off-track style reset: back on the centre line a little behind the last good spot, short freeze
  plus ghost. For the player, −150 and the toast `label: 1.5s PENALTY` (e.g. 'FELL INTO THE LAVA'). Returns false if
  the car is already frozen.
- `fx.status(key, text, color)`: a persistent HUD chip for the player (top right, beside NITRO/GHOST). `text = null` removes
  it. Cleared on every race reset.
- `fx.fail(car, reason)`: the PLAYER loses the race now (ignored for rivals). The race ends as **RACE FAILED** with the
  reason, a DNF row, grade F and no finish bonus; it doesn't count as a best score or a rival record. R restarts.
- Music: a generic `fail` cue (a falling minor sting); a style's own `cue` may override it.

## v6.5 (2026-12-24): nitro director (catch-up nitro for the player)
- `world.nitroDirector(dt, cars)` is called by main.js every race step (before the canister pickups). It measures the
  player's gap to the leading rival (`world.nitroState` = { gapM, k, leading }) and steers where canisters reappear (see
  world.js: leading → 10 s respawn and none in the 400 m ahead of the player; behind → faster, more often ahead of the player,
  plus gold player-only catch-up canisters).
- `collectNitro` returns `'bonus'` for a catch-up canister (main shows "+CATCH-UP NITRO").

## v6.6 (2026-12-24): extending a built-in map (alien creatures)
- `worldExtendScene(id, { build })` gives a BUILT-IN map (alien, moscow_winter, desert, greatwall) a scene builder with the same
  `build(root, api)` contract and `fx` helpers as a registered scene. The map keeps its own track, layout, theme, nitro and
  menu entry.
- `audRegisterCues(sceneId, fn)` adds cues (`fn(m, name, t, bus)` returns true if handled) for a map that keeps its existing
  music. The alien map's music theme is 'default'.
- Files: `scene_alien.js` (prefix `scAln_`) and `audio_alien.js` (prefix `aud_aln`). assemble.sh includes them, and
  `ONLY=alien` builds just them.

## v6.7 (2026-12-25): breakable obstacles and colliders
- World obstacles (`api.obstacles`, each `{ mesh, x, y, z, radius }`) may be given two fields by a scene:
  - `o.off = true`: the obstacle has no collision, and the classic AI and every RL rival ignore it. Set `o.off = false` to
    restore it.
  - `o.smash(car, impact)`: called by the car physics when a car touches the obstacle (`impact` = approach speed in m/s,
    ≥ 0). Return true → it broke: no bounce this step. The scene then sets `o.off`, hides or swaps the mesh and spawns
    debris. Return false → the normal bounce.
- Scene colliders (`colliders` from `build`) may carry the same `smash(car, impact)`. Return true → no push-out this step.
  Disable the collider afterwards the usual way for moving colliders (move it away, `top: -999`).
- The hook runs inside `updateCar`. Only record the event there and, if you want an instant slowdown, scale
  `car.vx`/`car.vz` (and `car.speed`) by the same factor. Score, toasts, cues and stuns go in the scene's `step()`.
- A scene that hides or replaces `o.mesh` must keep the obstacle readable at speed (glow), and restore every obstacle in
  `reset()`.

## v6.8 (2026-12-25): reshaping a track; runtime sky and lights; crashables on every map
- Track version: a scene that reshapes its track (new `pts` or a different length) adds `ver: N` to its
  `worldRegisterScene` def (no `ver` = 0).
  - On the first load of a new version, main.js forgets everything earned on the old track, once: rival brains, their
    stats and lap records (`rlForgetTheme`) and the player's best scores for that map.
  - Stored in localStorage `quantumRushTrackVer`.
- Runtime sky and lights: a scene may change `api.scene.fog`, `api.scene.background` and the world's lights while racing
  (e.g. a day-to-night district). createWorld rebuilds them on every map load, so no restore is needed. Keep cars and
  hazards readable.
- Built-in maps now extended by scenes (v6.6): alien, moscow_winter, desert and greatwall
  (`scene_<id>.js` / `audio_<id>.js`, all in the assemble.sh SCENES list).
- Crashables, a shared rule for every map:
  - With nitro: smash through at full speed, +50 and a type-specific burst and sound.
  - Without nitro: the object still breaks (never blocks the road), but the car keeps about 60% of its speed and gets
    no points.
  - Rivals follow the same rules.
  - Broken objects re-form out of the player's sight; `reset()` restores them all.
  - Exception: the alien creatures (v6.6) still block without nitro.

## v6.9 (2026-12-25): scene-owned road obstacles
- A scene may append its own entries to `api.obstacles` (same shape as the world's: `{ mesh, x, y, z, radius }`, plus
  the v6.7 `off` and `smash`). Car collisions, the classic AI and every RL rival then treat them like world obstacles: the
  rivals steer around anything that isn't `off`.
- Keep each entry at a FIXED position, because the rivals cache an obstacle's lateral position. Toggle `o.off` to make it
  appear or disappear. Never move an entry; use several fixed entries instead.
- Each entry's radius is at most about 3.5 m (a circle). Cover a wider block with several entries.
- Nothing to clean up: the array belongs to the world and goes away with it.

## v6.10 (2026-12-25): the star follows the race leader
- **Engine sound (REMOVED 2026-12-26).** `audio_engine.js`, `audRegisterEngine` and `musicEngine` existed for one day and
  were deleted at the user's request ("The engine sound is so weird. Cancel them all in this game. I still want to enjoy
  the music."). Do not re-add an engine note without asking: the game's sound is the music alone.
- **The star marks the rival leading the race**, live by `car.place`, not the algorithm with the best saved lap
  (user: "the first car in each game, not keeping the last one"). `race.bestModel` now carries `{ name, car, color, lap }`
  and is null outside a race; the HUD calls it "LEADING RIVAL" and the 3D tag says "· LEADER".

## v6.11 (2026-12-26): teleporting a car, and the star on whoever is 1st
- **`fx.teleport(car, x, z, angle)`** moves a car along the track (portal gates) and keeps the bookkeeping right:
  `prog` advances by exactly the distance jumped, `lastT`/`lastGoodT` follow, the off-track and stuck timers clear, and
  the mesh moves with it. Returns the metres gained. For the player it also snaps the chase camera (`cameraSnap()` in
  hud_camera.js) instead of letting it swoop across the map.
  - It sets `car.portalT = 2`, a window in which passes earn NO overtake points, the same rule as an off-track reset:
    you did not drive past them, the portal did.
  - Scenes must still choose a SAFE exit themselves (no obstacle, hazard, jump, tunnel wall or other car) and apply their
    own cooldown so two gates cannot ping-pong a car.
  - Never teleport across the finish line: keep gates inside the lap so a jump cannot credit a lap that was not driven.
- **The star marks whoever is 1st, the player included** (user: "when I'm the first car, I didn't have any star on my
  hat"). It lives on the MINIMAP only: a gold star on the leader's dot plus the label "★ 1st: <name>", showing "YOU"
  when it is the player. A star sprite over the player's own car was tried and removed the same day ("sooooo ugly. Just
  put on the map"). Rivals keep the "· LEADER" text in their name tag.

## v6.12 (2026-12-28): respawning without the freeze, and no jump scares
- **`fx.respawn(car, label, opts)`** takes a third argument:
  - `opts.freeze` — seconds frozen on the road, default `1.5` (`MAIN_PENALTY`). **`0` means the car drives the instant
    it is back.** Use it when the fall was already its own punishment (a slow sink animation plus all the lost speed),
    so the player is not also parked for a second and a half. The ghost window (2.5 s, see-through, no collisions) is
    always added on top, so a car can never be rammed while it blinks back in.
  - `opts.roll` — the speed in m/s the car rolls away with, default `0`. A respawn in the middle of a straight should
    never be a standing start.
  - Everything else is unchanged: it goes back 6 m behind its last good spot on the centre line, lap progress stays
    consistent, nitro charges are kept, and the player still pays −150 and a reset.
  - In use: Hell's lava and Heaven's holy water both respawn with `{ freeze: 0, roll: 18 }` (user: "every time I come
    out from the lava or water from heaven, my car will directly be able to run, not stuck there"). The ordinary
    off-track reset still freezes for 1.5 s — that rule did not change.
- **No jump scares.** Deep Sea's drowned face that lunged at the camera has been deleted, with its `scare` audio cue
  (user: "delete the jump scare in Deep Sea. That's not what I want"). Dread is built from what is always there —
  silhouettes in the murk, red eyes at the roadside, scale — never from something thrown at the camera. Do not add a
  startle effect to any scene.

## v6.13 (2026-12-28): the race leader is no longer starved of nitro
User: "When I'm the first one in every map, the nitrogen is not enough to always do acceleration. That's not right."

The v6.5 nitro director gave the player catch-up help when behind, and paid for it by starving them when ahead.
Three separate rules did it, and the third was the big one:
- taken canisters came back after **10 s** while leading, against 1.5 s otherwise;
- no canister could be placed within **400 m** ahead of a leading player;
- on every respawn the director picked a target to place the canister in front of, and while the player led, that target
  was always a CHASER — that is, always behind the leader. A leading player was collecting 6.8 canisters a minute on
  Hell against 17.3 on Alien Pass, and was boosting only 45% of the time with dry spells of 8.6 s.

That is the wrong shape for a game whose hardest map punishes the leader and makes nitro the only escape. Now:

| rule | was | is |
|---|---|---|
| `NIT_LEAD_RESPAWN` | 10 s | 1.5 s (the same as everybody) |
| `NIT_LEAD_CLEAR` | 400 m | 120 m — only enough that a canister is never seen appearing |
| `NIT_LEAD_SHARE` | — (0%) | 0.8: while the player leads, 80% of respawned canisters are placed ahead of THEM |
| `NIT_LEAD_AHEAD0/1` | — | 120–260 m ahead, so a leader's canister is always far enough up the road |

Being behind is still better: faster returns, more placements aimed at you as the gap grows, and the gold catch-up
canisters, which remain catch-up only and are still never given to a leader. Measured on the shipped build, three races
per map, player leading 80–92% of the time:

| map | boosting while 1st | longest dry spell | canisters/min |
|---|---|---|---|
| Hell | 45% → 59% | 8.6 → 5.0 s | 6.8 → 12.6 |
| Japan | 56% → 61% | 9.2 → 9.7 s | 13.5 → 14.6 |
| Alien Pass | 78% → 83% | 4.1 → 2.8 s | 17.3 → 20.2 |
| Deep Sea | 59% → 66% | 9.0 → 6.6 s | 12.2 → 15.0 |
| Mars | 68% → 74% | 3.0 → 1.9 s | 14.6 → 16.8 |

**Rule for scenes:** never design a punishment that needs nitro to escape without checking what the director is doing
to that car's supply first.

## v6.14 (2026-12-28): more portal gates on Alien Pass, and more random
User: "Set the portal in alien map more random and set more."

The v6.11 trial shipped three pairs with narrow settings, and measurement showed how thin that was: across 8 races only
**1.88 pairs were open at any moment** (of three), a race averaged **3.0 jumps**, and one race in eight had **no jump at
all**. Every jump was 100–140 m, which is 13 distinct lengths — the gates were effectively interchangeable.

| setting | was | is |
|---|---|---|
| pairs (colours) | 3 — cyan, magenta, amber | **5** — plus lime and violet |
| `gain` (metres jumped) | 100–140 | **70–210** |
| `life` (seconds open) | 20–30 | **10–34** |
| `gap` (seconds closed) | 2–5 | **1–7** |
| start of each pair's clock | a fixed 3 s ladder | a random 0–9 s per pair |

Measured over 8 races each, same seeds of behaviour:

| | 3 pairs | 5 pairs |
|---|---|---|
| gates opened | 32 | 72 |
| open at once (avg / max) | 1.88 / 2 | 4.07 / 5 |
| jump lengths seen | 100–210 m, 13 distinct | 70–210 m, **39 distinct** |
| jumps per race | 3.0 (one race had 0) | **10.5** (lowest race 7) |
| draw calls on the map | 199 | 221 |

Everything that made the gates safe is unchanged and was re-verified: no gate within 45 m of another, no overlapping
arches in 8 races, exits still clear of zones, jumps, obstacles, blind crests and other cars, no gate appearing within
110 m in front of the player, `fx.teleport` keeping the bookkeeping right (the player finished **exactly 3.00 laps in
every one of 6 full races** with 7–14 jumps each), 0 off-track resets and 0 errors.

## v6.15 (2026-12-28): fx.throttle(car) — reading the driver's intent
- **`fx.throttle(car)`** → true while that car's driver is on the accelerator this step, and **`fx.braking(car)`** for the
  brake. `updateCar` records both on every car from whatever input drove it, so the player's keys, a classic AI's
  throttle and an RL agent's action all read the same way.
- It is **intent, not motion**. A car pinned against a wall with the key held reads `true`; a car freewheeling at
  80 m/s reads `false`. That distinction is the whole point: it lets a scene punish a driver who has stopped trying
  without punishing a driver who is merely slow, which guessing from `car.speed` cannot do.
- Written for Hell's three-second rule, which was otherwise reading `window.__game.input` for the player and inferring
  the classic AI's throttle from physics. A scene must never reach into `window.__game` for input.

## v6.16 (2026-12-29): obstacles may move
- A scene **may move any entry of `world.obstacles` at any time**: set `o.x`, `o.y`, `o.z` (keep `o.mesh.position`
  in sync if the mesh is visible) and `o.radius` if the new obstacle is a different size. `o.off = true` takes it
  out of play entirely (v6.7 already did this for a smashed obstacle): collisions and every dodge skip it.
- **Both obstacle-dodge caches are now keyed to the obstacle's current place.** `veh_obsLat` (the classic AI, in
  `vehicles.js`) and `rl_obsLat` (the bandit's pure-pursuit, in `rl_core.js`) used to compute an obstacle's lateral
  once and keep it for the lifetime of the page. A moved obstacle would have been dodged where it used to be and
  hit where it now is. They store `{x, z, lat}` and recompute when the position changes.
- **The fairness rule for a moving obstacle: it must never become solid within 120 m ahead of any car.** Nothing
  materialises in front of a driver. A scene that moves obstacles places them out of sight — well ahead of the
  nearest car approaching that spot, or behind everyone — and only clears `o.off` once that still holds.
- Written for Deep Sea (user: *"for the deep sea, I actually want the obstacles to exist quite randomly"*), whose
  field is re-rolled at every race start and keeps shifting while the race runs. Every other map keeps its fixed
  layout: this is a power a scene opts into, not a change to `world.js`.
