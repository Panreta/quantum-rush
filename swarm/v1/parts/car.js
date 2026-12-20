// ---- car.js ----
const CAR_MAX_FWD = 40;
const CAR_MAX_REV = 12;
const CAR_OFF_MAX = 12;
const CAR_ACCEL = 30;
const CAR_BRAKE = 55;
const CAR_FRICTION = 8;
const CAR_OFF_DRAG = 30;
const CAR_STEER_RATE = 1.8;
const CAR_RADIUS = 1.5;

function createCar(scene) {
  const mesh = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd02020, roughness: 0.5 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), bodyMat);
  body.position.y = 0.8;
  body.castShadow = true;
  mesh.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.8, 1.8),
    new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.3 })
  );
  cabin.position.set(0, 1.7, -0.3);
  cabin.castShadow = true;
  mesh.add(cabin);

  // front stripe + headlights (+Z is forward)
  const lightMat = new THREE.MeshStandardMaterial({ color: 0xffffcc, emissive: 0xffffaa, emissiveIntensity: 1 });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.15, 0.1), lightMat);
  stripe.position.set(0, 1.1, 2.0);
  mesh.add(stripe);
  for (const sx of [-0.7, 0.7]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.3, 0.1), lightMat);
    hl.position.set(sx, 0.8, 2.02);
    mesh.add(hl);
  }

  const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.4, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
  const wheels = [];
  for (const sx of [-1.1, 1.1]) {
    for (const sz of [-1.3, 1.3]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(sx, 0.5, sz);
      w.castShadow = true;
      mesh.add(w);
      wheels.push(w);
    }
  }
  mesh.userData.wheels = wheels;

  const car = { mesh, x: 50, z: 0, angle: Math.PI, speed: 0 };
  mesh.position.set(car.x, 0, car.z);
  mesh.rotation.y = car.angle;
  scene.add(mesh);
  return car;
}

function updateCar(car, input, dt, obstacles) {
  dt = Math.min(Math.max(dt, 0), 0.05);
  const onTrack = isOnTrack(car.x, car.z);
  const maxFwd = onTrack ? CAR_MAX_FWD : CAR_OFF_MAX;

  if (input.up) {
    car.speed += (car.speed < 0 ? CAR_BRAKE : CAR_ACCEL) * dt;
  } else if (input.down) {
    car.speed -= (car.speed > 0 ? CAR_BRAKE : CAR_ACCEL * 0.6) * dt;
  } else {
    const f = CAR_FRICTION * dt;
    car.speed = Math.abs(car.speed) <= f ? 0 : car.speed - Math.sign(car.speed) * f;
  }
  if (!onTrack) {
    // strong drag: decay toward 0 plus the lower speed cap
    const d = (CAR_OFF_DRAG + CAR_ACCEL) * dt; // outweighs throttle so speed bleeds off over ~0.5s
    if (Math.abs(car.speed) > maxFwd) {
      const s = Math.sign(car.speed);
      car.speed = s * Math.max(maxFwd, Math.abs(car.speed) - d);
    }
  }
  car.speed = Math.max(-CAR_MAX_REV, Math.min(CAR_MAX_FWD, car.speed)); // hard caps; off-track limit applied gradually above

  // steering scaled by speed, reversed when reversing
  const steer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  const factor = Math.min(Math.abs(car.speed) / 10, 1) * Math.sign(car.speed);
  car.angle += steer * CAR_STEER_RATE * factor * dt;

  car.x += Math.sin(car.angle) * car.speed * dt;
  car.z += Math.cos(car.angle) * car.speed * dt;

  if (obstacles) {
    for (const o of obstacles) {
      const dx = car.x - o.x, dz = car.z - o.z;
      const minD = CAR_RADIUS + o.radius;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < minD) {
        const nx = d > 1e-6 ? dx / d : 1, nz = d > 1e-6 ? dz / d : 0;
        car.x = o.x + nx * minD;
        car.z = o.z + nz * minD;
        car.speed *= -0.3;
      }
    }
  }

  car.mesh.position.set(car.x, 0, car.z);
  car.mesh.rotation.y = car.angle;
  const spin = car.speed * dt / 0.5;
  for (const w of car.mesh.userData.wheels) w.rotation.x += spin;
}

function createInput() {
  const input = { up: false, down: false, left: false, right: false };
  const map = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right'
  };
  const set = (e, v) => {
    const k = map[e.code];
    if (!k) return;
    input[k] = v;
    if (e.code.startsWith('Arrow')) e.preventDefault();
  };
  window.addEventListener('keydown', (e) => set(e, true));
  window.addEventListener('keyup', (e) => set(e, false));
  // avoid stuck keys when focus is lost while a key is held
  window.addEventListener('blur', () => { for (const k in input) input[k] = false; });
  return input;
}
