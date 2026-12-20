// ===== Integrator: renderer, game state machine, main loop =====
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 500);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const world = createWorld(scene);
const car = createCar(scene);
const input = createInput();
const hud = createHUD();

const game = { state: 'READY', time: 0, nextCp: 0, best: null, leftStart: false };

function resetGame() {
  car.x = 50; car.z = 0; car.angle = Math.PI; car.speed = 0;
  car.mesh.position.set(car.x, 0, car.z);
  car.mesh.rotation.y = car.angle;
  game.state = 'READY'; game.time = 0; game.nextCp = 0; game.leftStart = false;
  hudSetTime(hud, 0);
  hudSetSpeed(hud, 0);
  hudSetBest(hud, game.best);
  hudSetInfo(hud, `Checkpoint 0 / ${world.checkpoints.length}`);
  hudShowMessage(hud, 'BOX CAR RACER\nArrow keys / WASD to drive\nPress ↑ to start');
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') resetGame();
});

function updateGame(dt) {
  if (game.state === 'READY') {
    if (input.up) { game.state = 'RACING'; hudHideMessage(hud); }
    else return; // car frozen until start
  }
  if (game.state === 'FINISHED') {
    // let the car coast to a stop, no input
    updateCar(car, { up: false, down: false, left: false, right: false }, dt, world.obstacles);
    hudSetSpeed(hud, car.speed);
    return;
  }

  // RACING
  updateCar(car, input, dt, world.obstacles);
  game.time += dt;
  hudSetTime(hud, game.time);
  hudSetSpeed(hud, car.speed);

  const cp = world.checkpoints[game.nextCp];
  const d = Math.hypot(car.x - cp.x, car.z - cp.z);
  // final checkpoint (start/finish) only counts once the car actually crosses the line at z=0
  const isFinish = game.nextCp === world.checkpoints.length - 1;
  if (d < cp.radius && (!isFinish || car.z <= 0)) {
    game.nextCp++;
    if (game.nextCp >= world.checkpoints.length) {
      game.state = 'FINISHED';
      const isBest = game.best === null || game.time < game.best;
      if (isBest) game.best = game.time;
      hudSetBest(hud, game.best);
      hudSetInfo(hud, 'Lap complete!');
      hudShowMessage(hud, `FINISH!\nTime: ${formatTime(game.time)}${isBest ? '\nNEW BEST!' : ''}\nPress R to race again`);
    } else {
      hudSetInfo(hud, `Checkpoint ${game.nextCp} / ${world.checkpoints.length}`);
    }
  }
}

resetGame();
updateCamera(camera, car, 1 / 60);

const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  updateGame(dt);
  updateCamera(camera, car, dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
