// ---- vehicles.js ---- cars, drift physics, input, AI
const VEH_MAX_ROAD = 50;
const VEH_MAX_REV = 15;
const VEH_MAX_NITRO = 80;
const VEH_G = 28;
const VEH_MAX_SNOW = 40;
const VEH_GRIP_SNOW = 3.0;
const VEH_G_AIR = 55; // [orchestrator] heavier in the air → shorter, controllable jumps
const VEH_MAX_GRASS = 18;
const VEH_MAX_WATER = 25;
const VEH_ACCEL = 32;
const VEH_NITRO_ACCEL = 45;
const VEH_BRAKE = 58;
const VEH_FRICTION = 7;
const VEH_GRIP_ROAD = 8;
const VEH_GRIP_ICE = 8 * 0.08;
const VEH_STEER = 1.9;
const VEH_CAR_R = 1.5;
const VEH_CARCAR_R = 1.6;
const VEH_NOINPUT = { up: false, down: false, left: false, right: false, nitro: false };
const veh_geo = {};
const veh_obsLat = new WeakMap();

function veh_g(key, make) {
  return veh_geo[key] || (veh_geo[key] = make());
}

function veh_wrapPi(a) {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
}

function createCar(scene, opts) {
  opts = opts || {};
  const color = opts.color !== undefined ? opts.color : 0xd02020;
  const mesh = new THREE.Group();
  const body = new THREE.Group();
  mesh.add(body);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: color, roughness: 0.35, metalness: 0.5, emissive: color, emissiveIntensity: 0.18
  });
  const hull = new THREE.Mesh(veh_g('hull', () => new THREE.BoxGeometry(2, 0.9, 4.2)), bodyMat);
  hull.position.y = 0.85;
  hull.castShadow = true;
  body.add(hull);

  const cabin = new THREE.Mesh(
    veh_g('cabin', () => new THREE.BoxGeometry(1.5, 0.7, 1.9)),
    new THREE.MeshStandardMaterial({ color: 0x142233, roughness: 0.15, metalness: 0.8, emissive: 0x0a2a40, emissiveIntensity: 0.6 })
  );
  cabin.position.set(0, 1.62, -0.3);
  cabin.castShadow = true;
  body.add(cabin);

  // glowing front strip + headlights (+Z forward)
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: color, emissiveIntensity: 2.2 });
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffee, emissive: 0xffffcc, emissiveIntensity: 1.5 });
  const stripe = new THREE.Mesh(veh_g('stripe', () => new THREE.BoxGeometry(2.04, 0.16, 0.12)), glowMat);
  stripe.position.set(0, 1.0, 2.1);
  body.add(stripe);
  for (const sx of [-0.7, 0.7]) {
    const hl = new THREE.Mesh(veh_g('hl', () => new THREE.BoxGeometry(0.4, 0.26, 0.1)), lightMat);
    hl.position.set(sx, 0.72, 2.12);
    body.add(hl);
  }

  // sci-fi fins (rear) in the car colour
  for (const sx of [-1, 1]) {
    const fin = new THREE.Mesh(veh_g('fin', () => new THREE.BoxGeometry(0.12, 0.9, 1.1)), glowMat);
    fin.position.set(sx * 0.95, 1.55, -1.75);
    fin.rotation.z = sx * 0.18;
    fin.rotation.x = -0.25;
    body.add(fin);
  }
  const wing = new THREE.Mesh(veh_g('wing', () => new THREE.BoxGeometry(2.2, 0.1, 0.6)), bodyMat);
  wing.position.set(0, 2.05, -1.9);
  body.add(wing);

  // wheels
  const wheelGeo = veh_g('wheel', () => {
    const g = new THREE.CylinderGeometry(0.5, 0.5, 0.4, 14);
    g.rotateZ(Math.PI / 2);
    return g;
  });
  const wheelMat = veh_g('wheelMat', () => new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }));
  const wheels = [];
  for (const sx of [-1.1, 1.1]) {
    for (const sz of [-1.35, 1.35]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(sx, 0.5, sz);
      w.castShadow = true;
      body.add(w);
      wheels.push(w);
    }
  }
  mesh.userData.wheels = wheels;

  // burn flames (hidden unless burn > 0)
  const flames = new THREE.Group();
  const flameMat = new THREE.MeshStandardMaterial({ color: 0xffaa22, emissive: 0xff5500, emissiveIntensity: 2.5, transparent: true, opacity: 0.9 });
  const flameSpots = [[-0.8, 1.35, 1.2], [0.8, 1.35, 0.4], [-0.6, 1.35, -1.0], [0.7, 1.35, -1.6], [0, 2.1, -0.3]];
  const flameList = [];
  for (let i = 0; i < flameSpots.length; i++) {
    const c = new THREE.Mesh(veh_g('flame', () => new THREE.ConeGeometry(0.28, 1.0, 6)), flameMat);
    c.position.set(flameSpots[i][0], flameSpots[i][1] + 0.4, flameSpots[i][2]);
    flames.add(c);
    flameList.push(c);
  }
  flames.visible = false;
  body.add(flames);

  // nitro exhaust flames (hidden unless nitroT > 0)
  const nitroGlow = new THREE.Group();
  const exMat = new THREE.MeshBasicMaterial({ color: 0xaaeeff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const exGeo = veh_g('exhaust', () => {
    const g = new THREE.ConeGeometry(0.4, 2.0, 8);
    g.rotateX(-Math.PI / 2); // apex toward -Z
    return g;
  });
  for (const sx of [-0.6, 0.6]) {
    const e = new THREE.Mesh(exGeo, exMat);
    e.position.set(sx, 0.85, -3.2);
    nitroGlow.add(e);
  }
  nitroGlow.visible = false;
  body.add(nitroGlow);

  // underglow: emissive plane (cheap alternative to a PointLight)
  const glowPlane = new THREE.Mesh(
    veh_g('under', () => new THREE.PlaneGeometry(3.4, 5.8)),
    new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  glowPlane.rotation.x = -Math.PI / 2;
  glowPlane.position.y = 0.07;
  mesh.add(glowPlane);

  const car = {
    mesh: mesh, body: body,
    x: 0, y: 0, z: 0, vy: 0, airborne: false, pitch: 0, angle: 0, speed: 0, vx: 0, vz: 0,
    name: opts.name || 'CAR', color: color, isPlayer: !!opts.isPlayer,
    stun: 0, burn: 0, nitro: 0, nitroT: 0, surface: 'road',
    aiLane: (Math.random() * 2 - 1) * 5,
    aiSkill: 0.85 + Math.random() * 0.15,
    _t: Math.random() * 10, _spin: 0, _lean: 0, _pitch: 0, _dip: 0, wallHit: 0, _wallT: 0,
    _flames: flames, _flameList: flameList, _boostGlow: nitroGlow, _exMat: exMat,
    _underMat: glowPlane.material, _wheels: wheels, _ai: null
  };
  mesh.position.set(car.x, 0, car.z);
  mesh.rotation.y = car.angle;
  scene.add(mesh);
  return car;
}

function placeCar(car, x, z, angle) {
  car.x = x; car.z = z; car.angle = angle;
  car.y = groundHeight(x, z); car.vy = 0; car.airborne = false; car.pitch = 0;
  car.speed = 0; car.vx = 0; car.vz = 0;
  car.stun = 0; car.burn = 0; car.nitro = 0; car.nitroT = 0;
  car.surface = 'road';
  car._spin = 0; car._lean = 0; car._pitch = 0; car._dip = 0;
  car._ai = null;
  car.body.rotation.order = 'YXZ';
  car.body.rotation.set(0, 0, 0);
  car.body.position.y = 0;
  car._flames.visible = false;
  car._boostGlow.visible = false;
  car.mesh.position.set(x, car.y, z);
  car.mesh.rotation.y = angle;
}

function createInput() {
  const input = { up: false, down: false, left: false, right: false, nitro: false };
  const map = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ShiftLeft: 'nitro', ShiftRight: 'nitro', KeyN: 'nitro'
  };
  const set = (e, v) => {
    const k = map[e.code];
    if (!k) return;
    input[k] = v;
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  };
  window.addEventListener('keydown', (e) => set(e, true));
  window.addEventListener('keyup', (e) => set(e, false));
  // avoid stuck keys when focus is lost while a key is held
  window.addEventListener('blur', () => { for (const k in input) input[k] = false; });
  return input;
}

// solid structures: push the car out of circle/seg colliders; returns the max normal impact speed (0 = no contact)
function veh_walls(car) {
  if (typeof collidersNear !== 'function') return 0;
  let hit = 0;
  for (let pass = 0; pass < 2; pass++) {
    const list = collidersNear(car.x, car.z);
    if (!list) return hit;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (car.y >= c.top - 0.3) continue;
      let px, pz;
      if (c.kind === 'seg') {
        const ex = c.bx - c.ax, ez = c.bz - c.az;
        const l2 = ex * ex + ez * ez;
        let u = l2 > 1e-9 ? ((car.x - c.ax) * ex + (car.z - c.az) * ez) / l2 : 0;
        u = u < 0 ? 0 : u > 1 ? 1 : u;
        px = c.ax + ex * u; pz = c.az + ez * u;
      } else { px = c.x; pz = c.z; }
      const R = c.r + VEH_CAR_R;
      const dx = car.x - px, dz = car.z - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      const d = Math.sqrt(d2);
      let nx, nz;
      if (d > 1e-5) { nx = dx / d; nz = dz / d; }
      else if (c.kind === 'seg') { const el = Math.hypot(c.bx - c.ax, c.bz - c.az) || 1; nx = -(c.bz - c.az) / el; nz = (c.bx - c.ax) / el; }
      else { nx = 1; nz = 0; }
      // [orchestrator v6.7] breakable collider: smash(car, impactSpeed) returns true -> it broke, the car drives through
      if (c.smash && c.smash(car, Math.max(0, -(car.vx * nx + car.vz * nz)))) continue;
      car.x = px + nx * R; car.z = pz + nz * R;
      const vn = car.vx * nx + car.vz * nz;
      if (vn < 0) {
        const tx = car.vx - vn * nx, tz = car.vz - vn * nz;
        car.vx = tx * 0.85 - vn * 0.25 * nx;
        car.vz = tz * 0.85 - vn * 0.25 * nz;
        if (-vn > hit) hit = -vn;
      }
      car._wallT = 0.2;
    }
  }
  return hit;
}

function updateCar(car, input, dt, obstacles) {
  dt = Math.min(Math.max(dt, 0), 0.05);
  if (dt <= 0) return;
  car._t += dt;
  // [orchestrator v6.15] what the DRIVER is asking for this step, recorded for every car alike (player keys, classic
  // AI, RL agent) so a scene can tell "coasting" from "slow". Read it through fx.throttle(car), never from here.
  car._thr = !!(input && input.up); car._brk = !!(input && input.down);
  // [orchestrator v6.4] held by a scene creature (e.g. a Hell demon carrying the car): the scene sets car.held = {x, y, z, angle?}
  // every step and the car simply sits there (no driving physics). fx.release() clears it; the car then falls normally.
  if (car.held) {
    const h = car.held;
    car.x = h.x; car.y = h.y; car.z = h.z; if (h.angle != null) car.angle = h.angle;
    car.speed = 0; car.vx = 0; car.vz = 0; car.vy = 0; car.airborne = true; car.nitroT = 0;
    car.mesh.position.set(car.x, car.y, car.z); car.mesh.rotation.y = car.angle;
    return;
  }
  const stunned = car.stun > 0;
  const inp = stunned ? VEH_NOINPUT : input;
  const air = car.airborne;

  // surface effects
  const surf = surfaceAt(car.x, car.z);
  car.surface = surf;
  if (!air) {
    if (surf === 'fire') car.burn = 1.5;
    if (surf === 'nitro') car.nitroT = Math.max(car.nitroT, 1.2);
  }
  // nitro charge -> burst
  if (inp.nitro && car.nitro > 0 && car.nitroT <= 0) { car.nitro--; car.nitroT = 2.0; }

  // surface limits
  let cap = VEH_MAX_ROAD, revCap = VEH_MAX_REV, grip = VEH_GRIP_ROAD, drag = 22, accelMul = 1;
  if (surf === 'grass') { cap = VEH_MAX_GRASS; revCap = 8; grip = 6; drag = 85; accelMul = 0.5; }
  else if (surf === 'water') { cap = VEH_MAX_WATER; revCap = 10; grip = 5; drag = 40; accelMul = 0.7; }
  else if (surf === 'ice') { grip = VEH_GRIP_ICE; }
  else if (surf === 'snow') { cap = VEH_MAX_SNOW; grip = VEH_GRIP_SNOW; accelMul = 0.8; drag = 30; }
  const nitroOn = car.nitroT > 0;
  if (nitroOn && cap >= VEH_MAX_ROAD) cap = VEH_MAX_NITRO;
  if (car.burn > 0) cap *= 0.7;
  // [orchestrator v5.8] Easy: during a nitro burst car.nitroScale (if set) replaces capScale, so nitro gets a bigger boost
  const kScale = (nitroOn && car.nitroScale) ? car.nitroScale : (car.capScale || 0);
  if (kScale) cap *= kScale; // [orchestrator v5.4] rival difficulty (AI Lab "Rival top speed"); the player's car never has it

  const sp0 = car.speed;
  const steer = stunned ? 0 : (inp.left ? 1 : 0) - (inp.right ? 1 : 0);
  let slope = 0;
  let fx, fz;

  if (!air) {
    // steering (scaled by speed, reversed when reversing)
    const sFactor = Math.min(Math.abs(sp0) / 10, 1) * Math.sign(sp0);
    const rate = VEH_STEER * (1 - 0.35 * Math.min(Math.abs(sp0) / VEH_MAX_NITRO, 1));
    car.angle += steer * rate * sFactor * dt;
    if (surf === 'snow' && Math.abs(sp0) > 5) car.angle += (Math.random() - 0.5) * 0.35 * dt * Math.min(Math.abs(sp0) / 30, 1);
    if (surf === 'water' && Math.abs(sp0) > 3) {
      const wob = Math.sin(car._t * 9) * 0.5 + (Math.random() - 0.5);
      car.angle += wob * 0.9 * dt * Math.min(Math.abs(sp0) / 20, 1);
    }
  }
  if (stunned) car._spin += 5.5 * dt;

  fx = Math.sin(car.angle); fz = Math.cos(car.angle);
  let f = car.vx * fx + car.vz * fz;
  const f0 = f;

  if (!air) {
    // slope gravity (along heading)
    slope = (groundHeight(car.x + fx * 1.5, car.z + fz * 1.5) - groundHeight(car.x - fx * 1.5, car.z - fz * 1.5)) / 3;
    slope = Math.max(-0.7, Math.min(0.7, slope));
    // [orchestrator] hills matter: climbs lower the top speed (much less with nitro), descents raise it
    if (slope > 0) cap *= Math.max(0.4, 1 - (nitroOn ? 1.0 : 2.6) * slope);
    else cap *= Math.min(1.15, 1 - 0.8 * slope);

    // throttle / brake / coast along heading
    if (stunned) {
      const d = 26 * dt;
      f = Math.abs(f) <= d ? 0 : f - Math.sign(f) * d;
    } else {
      if ((inp.up || nitroOn) && !(inp.down && f > 0)) { // [QA] brake overrides a nitro burst
        const a = (f < 0 ? VEH_BRAKE : (nitroOn ? VEH_NITRO_ACCEL : VEH_ACCEL * accelMul)) * (f < 0 ? 1 : (kScale || 1)); // [orchestrator v5.5] difficulty scales acceleration with top speed
        if (f < cap || f < 0) f += a * dt;
      } else if (inp.down) {
        f -= (f > 0 ? VEH_BRAKE : VEH_ACCEL * 0.6 * accelMul) * dt;
      } else {
        const fr = (surf === 'ice' ? VEH_FRICTION * 0.3 : VEH_FRICTION) * dt;
        f = Math.abs(f) <= fr ? 0 : f - Math.sign(f) * fr;
      }
    }
    const ks = kScale || 1; // [orchestrator v5.5] difficulty: the whole speed profile scales (slope pull, bleed, ceiling)
    f -= VEH_G * slope * dt * ks;
    // gradual bleed down to the surface cap (no snapping)
    if (f > cap) f = Math.max(cap, f - drag * dt * ks);
    if (f < -revCap) f = Math.min(-revCap, f + drag * dt);
    if (f > (VEH_MAX_NITRO + 8) * ks) f = (VEH_MAX_NITRO + 8) * ks;

    // apply forward change, then blend the velocity toward the heading (grip)
    const df = f - f0;
    car.vx += fx * df;
    car.vz += fz * df;
    const k = 1 - Math.exp(-grip * dt);
    car.vx += (fx * f - car.vx) * k;
    car.vz += (fz * f - car.vz) * k;
  } else {
    const ad = Math.exp(-0.02 * dt);
    car.vx *= ad; car.vz *= ad;
    // [orchestrator] limited air control: turn the car and bend its flight path a little
    const d = steer * VEH_STEER * 0.5 * dt;
    car.angle += d;
    const dv = d * 0.7, c = Math.cos(dv), sn = Math.sin(dv);
    const nvx = car.vx * c + car.vz * sn, nvz = car.vz * c - car.vx * sn;
    car.vx = nvx; car.vz = nvz;
  }
  const vm = Math.hypot(car.vx, car.vz);
  const vMax = 90 * (kScale || 1); // [orchestrator v5.8] the hard speed clamp scales too (it silently capped Easy at 90)
  if (vm > vMax) { car.vx *= vMax / vm; car.vz *= vMax / vm; }

  // move in sub-steps of <= 1.2 units so walls can't be tunnelled, resolving walls each step
  let wallImpact = 0;
  {
    const mv = Math.hypot(car.vx, car.vz) * dt;
    const n = Math.max(1, Math.min(8, Math.ceil(mv / 1.2)));
    for (let i = 0; i < n; i++) {
      car.x += car.vx * dt / n;
      car.z += car.vz * dt / n;
      const h = veh_walls(car);
      if (h > wallImpact) wallImpact = h;
    }
  }

  // obstacle collisions (push out, bounce)
  if (obstacles) {
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.off) continue; // [orchestrator v6.7] a smashed obstacle (scene sets o.off) has no collision until restored
      if (o.y !== undefined && Math.abs(car.y - o.y) > 3) continue;
      const dx = car.x - o.x, dz = car.z - o.z;
      const minD = VEH_CAR_R + o.radius;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD) {
        const d = Math.sqrt(d2);
        const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
        if (o.smash && o.smash(car, Math.max(0, -(car.vx * nx + car.vz * nz)))) continue; // v6.7: breakable obstacle
        car.x = o.x + nx * minD;
        car.z = o.z + nz * minD;
        const vn = car.vx * nx + car.vz * nz;
        if (vn < 0) {
          car.vx -= 1.3 * vn * nx;
          car.vz -= 1.3 * vn * nz;
          car.vx *= 0.85; car.vz *= 0.85;
        }
      }
    }
  }

  { const h = veh_walls(car); if (h > wallImpact) wallImpact = h; }
  car.wallHit = wallImpact > 22 ? wallImpact : 0;
  if (car._wallT > 0) car._wallT = Math.max(0, car._wallT - dt);

  // vertical motion
  const gy = groundHeight(car.x, car.z);
  if (!air) {
    const ballistic = car.y + car.vy * dt - 0.5 * VEH_G_AIR * dt * dt;
    if (gy < ballistic - 0.25) { // [orchestrator] stickier: small lips don't launch
      car.airborne = true;
      car.vy = Math.min(car.vy, 12);
      car.y = car.y + car.vy * dt - 0.5 * VEH_G_AIR * dt * dt;
      car.vy -= VEH_G_AIR * dt;
    } else {
      car.vy = Math.max(-40, Math.min(40, (gy - car.y) / dt));
      car.y = gy;
    }
  } else {
    car.y += car.vy * dt - 0.5 * VEH_G_AIR * dt * dt;
    car.vy -= VEH_G_AIR * dt;
    if (car.y <= gy) {
      const lv = car.vy;
      car.y = gy; car.vy = 0; car.airborne = false;
      car._dip = Math.min(0.6, Math.max(0, -lv) * 0.03);
      if (lv < -18) { car.vx *= 0.85; car.vz *= 0.85; }
    }
  }

  car.speed = car.vx * fx + car.vz * fz;

  // timers
  if (car.burn > 0) car.burn = Math.max(0, car.burn - dt);
  if (car.nitroT > 0) car.nitroT = Math.max(0, car.nitroT - dt);
  if (stunned) car.stun = Math.max(0, car.stun - dt);

  // sync mesh + visuals
  car.mesh.position.set(car.x, car.y, car.z);
  car.mesh.rotation.y = car.angle;
  const body = car.body;
  body.rotation.order = 'YXZ';
  let tilt = 0;
  if (car.stun > 0) {
    body.rotation.y = car._spin;
    tilt = 0.12 * Math.sin(car._spin * 2);
  } else {
    car._spin = veh_wrapPi(car._spin);
    car._spin *= Math.max(0, 1 - 12 * dt); // ease back to 0 after stun
    if (Math.abs(car._spin) < 0.001) car._spin = 0;
    body.rotation.y = car._spin;
  }
  const slip = -(car.vx * fz - car.vz * fx); // + means sliding to the car's left
  const leanT = Math.max(-0.2, Math.min(0.2, steer * Math.abs(car.speed) / 50 * 0.14 + slip * 0.012));
  const sm = 1 - Math.exp(-10 * dt);
  car._lean += (leanT - car._lean) * sm;
  if (!car.airborne) {
    // nose UP on climbs = negative rotation.x (forward is +Z)
    const accPitch = Math.max(-0.05, Math.min(0.05, (f - f0) / dt * -0.0012));
    const pitchT = -Math.atan(slope) + accPitch;
    car._pitch += (pitchT - car._pitch) * sm;
  } else {
    car._pitch = Math.min(0.5, car._pitch + 0.3 * dt); // nose drops slowly
  }
  car.pitch = car._pitch;
  car._dip *= Math.max(0, 1 - 8 * dt);
  body.position.y = -car._dip;
  body.rotation.z = car._lean + tilt;
  body.rotation.x = car._pitch;

  const spin = car.speed * dt / 0.5;
  const ws = car._wheels;
  for (let i = 0; i < ws.length; i++) ws[i].rotation.x += spin;

  const fl = car.burn > 0;
  car._flames.visible = fl;
  if (fl) {
    const list = car._flameList;
    for (let i = 0; i < list.length; i++) {
      const s = 0.7 + 0.5 * Math.abs(Math.sin(car._t * 14 + i * 1.9)) + Math.random() * 0.2;
      list[i].scale.set(s, s * 1.2, s);
    }
  }
  const bo = car.nitroT > 0;
  car._boostGlow.visible = bo;
  if (bo) {
    const s = 1.0 + Math.random() * 0.7;
    car._boostGlow.scale.set(0.8 + Math.random() * 0.4, 0.8 + Math.random() * 0.4, s);
    car._exMat.color.setHex(Math.random() < 0.5 ? 0xaaeeff : 0xffffff);
  }
  car._underMat.opacity = 0.4 + 0.12 * Math.sin(car._t * 4) + (bo ? 0.2 : 0);
}

function resolveCarCollisions(cars) {
  const minD = VEH_CARCAR_R * 2;
  for (let i = 0; i < cars.length; i++) {
    const a = cars[i];
    for (let j = i + 1; j < cars.length; j++) {
      const b = cars[j];
      if (Math.abs(a.y - b.y) >= 3) continue;
      const dx = a.x - b.x, dz = a.z - b.z;
      const d2 = dx * dx + dz * dz;
      if (d2 >= minD * minD) continue;
      const d = Math.sqrt(d2);
      const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
      const push = (minD - d) * 0.5;
      a.x += nx * push; a.z += nz * push;
      b.x -= nx * push; b.z -= nz * push;
      const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (rel < 0) {
        const j2 = -(1 + 0.35) * rel * 0.5;
        a.vx += nx * j2; a.vz += nz * j2;
        b.vx -= nx * j2; b.vz -= nz * j2;
        a.vx *= 0.98; a.vz *= 0.98; b.vx *= 0.98; b.vz *= 0.98;
      }
      a.speed = a.vx * Math.sin(a.angle) + a.vz * Math.cos(a.angle);
      b.speed = b.vx * Math.sin(b.angle) + b.vz * Math.cos(b.angle);
      a.mesh.position.set(a.x, a.y, a.z);
      b.mesh.position.set(b.x, b.y, b.z);
    }
  }
}

function updateAIInput(car, cars, obstacles, player) {
  const input = { up: false, down: false, left: false, right: false, nitro: false };
  if (car.stun > 0) return input;

  const now = (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  let ai = car._ai;
  if (!ai) {
    ai = car._ai = { last: now, age: 0, laneT: 0, laneCur: car.aiLane, stuck: 0, rev: 0, revSteer: 1, moved: false };
  }
  const dt = Math.min(Math.max(now - ai.last, 0), 0.1);
  ai.last = now;
  ai.age += dt;

  // occasionally pick a new personal lane
  ai.laneT -= dt;
  if (ai.laneT <= 0) {
    ai.laneT = 3 + Math.random() * 5;
    car.aiLane = (Math.random() * 2 - 1) * 5;
  }

  const L = TRACK.length;
  const hw = TRACK.halfWidth;
  const q = trackQuery(car.x, car.z);
  const sp = Math.max(car.speed, 0);
  const fx = Math.sin(car.angle), fz = Math.cos(car.angle);

  // obstacle dodge: nearest obstacle within 25 units ahead that blocks the current lane
  let laneTarget = car.aiLane;
  const laneLim = hw - 2.5;
  // [QA] look further ahead at speed: the steering lookahead is 12+0.6*sp, so a 26-unit window left no time to change lane
  let bestAhead = 22 + sp * 0.9;
  if (obstacles) {
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.off) continue; // v6.7: smashed
      const ox = o.x - car.x, oz = o.z - car.z;
      const ahead = ox * fx + oz * fz;
      if (ahead < 0 || ahead >= bestAhead) continue;
      // [orchestrator v6.16] the cached lateral is keyed to WHERE the obstacle is: a scene may move an obstacle
      // (Deep Sea re-rolls its field every race and swaps one out mid-race), and a stale lane would dodge thin air.
      let oc = veh_obsLat.get(o);
      if (!oc || oc.x !== o.x || oc.z !== o.z) { oc = { x: o.x, z: o.z, lat: trackQuery(o.x, o.z).lateral }; veh_obsLat.set(o, oc); }
      const lat = oc.lat;
      const dLane = lat - ai.laneCur;
      if (Math.abs(dLane) < o.radius + 3.0) {
        let t = lat - (dLane >= 0 ? 1 : -1) * (o.radius + 3.4);
        if (Math.abs(t) > laneLim) t = lat + (dLane >= 0 ? 1 : -1) * (o.radius + 3.4);
        laneTarget = Math.max(-laneLim, Math.min(laneLim, t));
        bestAhead = ahead;
      }
    }
  }
  ai.laneCur += (laneTarget - ai.laneCur) * (1 - Math.exp(-5 * dt));

  // lookahead target, shifted along the right vector
  const look = (12 + sp * 0.6) / L;
  const s = trackSample(q.t + look);
  const tx = s.x + (-s.dz) * ai.laneCur;
  const tz = s.z + s.dx * ai.laneCur;
  const ex = tx - car.x, ez = tz - car.z;
  const el = Math.hypot(ex, ez) || 1;
  const leftness = (ex * Math.cos(car.angle) - ez * Math.sin(car.angle)) / el; // + target on the left
  const fwdDot = (ex * fx + ez * fz) / el;
  let want = 0;
  const dead = 0.04;
  if (fwdDot < 0.2 && Math.abs(leftness) < 0.5) want = leftness >= 0 ? 1 : -1;
  else if (leftness > dead) want = 1;
  else if (leftness < -dead) want = -1;

  // curve slowdown
  const t0 = trackSample(q.t), t1 = trackSample(q.t + 40 / L);
  const t2 = trackSample(q.t + 90 / L);
  const angFar = Math.acos(Math.max(-1, Math.min(1, t0.dx * t2.dx + t0.dz * t2.dz)));
  const ang = Math.acos(Math.max(-1, Math.min(1, t0.dx * t1.dx + t0.dz * t1.dz)));
  let maxSp = VEH_MAX_ROAD;
  if (ang > 0.15) maxSp = Math.max(20, VEH_MAX_ROAD - (ang - 0.15) * 65);
  if (car.nitroT > 0 && ang < 0.15 && angFar < 0.3) maxSp = VEH_MAX_NITRO;
  maxSp *= 1 - 0.35 * Math.min(Math.abs(leftness), 1);
  if (car.surface === 'ice') maxSp *= 0.7;
  else if (car.surface === 'snow') maxSp *= 0.9;

  // rubber band (prog may be undefined before the race starts)
  const pp = player && player !== car ? (player.prog || 0) : (car.prog || 0);
  const gap = (pp - (car.prog || 0)) * L; // + : player is ahead of this car
  const adj = Math.max(-1, Math.min(1, gap / 300)) * 0.08;
  const factor = Math.max(0.82, Math.min(1, car.aiSkill + adj));
  const target = maxSp * factor;

  const f = car.speed;
  let up = f < target;
  let down = f > target + 8;

  // stuck recovery: reverse briefly while steering the nose toward the target
  if (ai.rev > 0) {
    ai.rev -= dt;
    up = false; down = true;
    want = -want || -ai.revSteer; // steering inverts in reverse
    if (ai.rev <= 0) ai.stuck = 0;
  } else {
    if (f > 6) ai.moved = true;
    const racing = ai.moved || ai.age > 8;
    const wallDrag = car._wallT > 0 && f < target * 0.5;
    if (racing && ((f < 2 && up) || wallDrag)) ai.stuck += dt; else if (f >= 2 && !(car._wallT > 0)) ai.stuck = 0;
    if (ai.stuck > 1.5) {
      ai.rev = 0.9 + Math.random() * 0.4;
      ai.revSteer = Math.random() < 0.5 ? 1 : -1;
    }
  }

  // nitro: charge available, climbing or straight ahead, never before a sharp turn
  const climb = trackSample(q.t + 60 / L).y - (car.y || 0) > 1.0;
  if (car.nitro > 0 && car.nitroT <= 0 && !car.airborne && f > 15 && ang < 0.12 && angFar < 0.25 &&
      (climb || ang < 0.05) && Math.abs(leftness) < 0.3) input.nitro = true;

  input.up = up; input.down = down;
  input.left = want > 0; input.right = want < 0;

  return input;
}
