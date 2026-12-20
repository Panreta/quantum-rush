# Interface Contract — 3D Box Car Game (three.js)

Final product: ONE file `index.html`. Integrator (orchestrator) concatenates the parts
below, in this order, inside a single `<script type="module">`:

    import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
    // parts/world.js
    // parts/car.js
    // parts/hud_camera.js
    // integrator's main loop

Each part is a plain JS fragment (NO imports, NO exports, NO <script> tags). `THREE` is in scope.
Use only `const`/`function` declarations with the exact names below; prefix any private
helpers with your module prefix (`world_`, `car_`, `hud_`) to avoid name collisions.

## World constants (shared, defined by world.js)
- `const TRACK = { innerRadius: 40, outerRadius: 60 }`  — ring-shaped track centered at origin on XZ plane, y=0 ground.

## Coordinate / heading convention
- Y is up. Car heading `angle` in radians; forward vector = (Math.sin(angle), 0, Math.cos(angle)).
- Start: position (50, 0, 0), angle = Math.PI (facing -Z, i.e. driving counter-clockwise viewed from above).

## world.js must define
- `function createWorld(scene)` → returns `{ obstacles, checkpoints, startLine }`
  - adds lights, sky color/fog, ground plane, ring track (visible road + edge markings), start/finish line at angle 0 (the +X axis, crossing x∈[40,60], z=0)
  - `obstacles`: array of `{ mesh, x, z, radius }` (8–12 boxes/cones on the road, NOT within 8 units of start point (50,0,0))
  - `checkpoints`: EXACTLY this array, in this order (order the car reaches them driving from start toward -Z):
    `[{x:0,z:-50,radius:12},{x:-50,z:0,radius:12},{x:0,z:50,radius:12},{x:50,z:0,radius:12}]` (last = start/finish).
- `function isOnTrack(x, z)` → boolean, true if innerRadius ≤ sqrt(x²+z²) ≤ outerRadius.

## car.js must define
- `function createCar(scene)` → returns `car` object:
  `{ mesh (THREE.Group, box body + 4 wheels + something showing the front), x, z, angle, speed }`
  initialized per start convention.
- `function updateCar(car, input, dt, obstacles)`:
  - `input` = `{ up, down, left, right }` booleans
  - arcade physics: accelerate/brake/reverse, friction, max ~40 units/s forward, ~12 reverse,
    steering scaled by speed (no turning when stopped, reversed steering in reverse)
  - off track (`isOnTrack` false) → strong drag (max speed ~12)
  - obstacle collision: circle-vs-circle (car radius 1.5) → push car out and set speed *= -0.3
  - sync `car.mesh.position` / `rotation.y = car.angle`
- `function createInput()` → returns a live `{ up, down, left, right }` object fed by keydown/keyup
  on ArrowUp/Down/Left/Right (also WASD), calling preventDefault for arrow keys.

## hud_camera.js must define
- `function updateCamera(camera, car, dt)` — smooth chase cam behind & above car (≈ 10 behind, 5 up),
  lerp-based, looking slightly ahead of car. Frame-rate independent smoothing.
- `function createHUD()` → returns `hud` object; injects its own DOM + CSS:
  big timer top-center (format `M:SS.mmm`), speed readout, lap/checkpoint info, best lap,
  and a center message overlay.
- `function hudSetTime(hud, seconds)`, `hudSetSpeed(hud, speed)`,
  `hudSetInfo(hud, text)`, `hudSetBest(hud, seconds|null)`,
  `hudShowMessage(hud, text)` / `hudHideMessage(hud)`.
- `function formatTime(seconds)` → 'M:SS.mmm'.

## Integrator main loop (orchestrator writes)
- renderer/scene/camera/resize; state machine: READY ("Press ↑ to start") → RACING (timer runs)
  → FINISHED after passing all checkpoints in order and returning to start → shows lap time, best lap,
  "Press R to restart". R resets anytime.
