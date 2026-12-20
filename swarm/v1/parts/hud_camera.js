// ---- hud_camera.js ----
let hud_camPlaced = false;
const hud_camPos = new THREE.Vector3();
const hud_camLook = new THREE.Vector3();
const hud_camTarget = new THREE.Vector3();

function updateCamera(camera, car, dt) {
  const fx = Math.sin(car.angle), fz = Math.cos(car.angle);
  hud_camTarget.set(car.x - fx * 10, 5, car.z - fz * 10);
  const lookX = car.x + fx * 4, lookZ = car.z + fz * 4;
  if (!hud_camPlaced) {
    hud_camPos.copy(hud_camTarget);
    hud_camLook.set(lookX, 1, lookZ);
    hud_camPlaced = true;
  } else {
    const t = 1 - Math.exp(-5 * dt);
    hud_camPos.lerp(hud_camTarget, t);
    hud_camLook.lerp(new THREE.Vector3(lookX, 1, lookZ), 1 - Math.exp(-8 * dt));
  }
  camera.position.copy(hud_camPos);
  camera.lookAt(hud_camLook);
}

function formatTime(seconds) {
  if (!isFinite(seconds) || seconds < 0) seconds = 0;
  const totalMs = Math.floor(seconds * 1000);
  const m = Math.floor(totalMs / 60000);
  const s = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return m + ':' + String(s).padStart(2, '0') + '.' + String(ms).padStart(3, '0');
}

function createHUD() {
  const style = document.createElement('style');
  style.textContent = `
    #hud_root{position:fixed;inset:0;pointer-events:none;font-family:ui-monospace,Menlo,Consolas,monospace;color:#fff;z-index:10;user-select:none}
    #hud_root .hud_pill{position:absolute;background:rgba(0,0,0,.5);border-radius:14px;padding:6px 16px;text-shadow:0 2px 4px #000}
    #hud_time{top:14px;left:50%;transform:translateX(-50%);font-size:44px;font-weight:bold}
    #hud_speed{bottom:20px;right:20px;font-size:36px;font-weight:bold}
    #hud_info{top:14px;left:14px;font-size:20px}
    #hud_best{top:14px;right:14px;font-size:20px}
    #hud_msg{top:50%;left:50%;transform:translate(-50%,-50%);font-size:34px;text-align:center;white-space:pre-line;padding:20px 32px;display:none;line-height:1.4}
  `;
  document.head.appendChild(style);
  const root = document.createElement('div');
  root.id = 'hud_root';
  const mk = (id, text) => {
    const d = document.createElement('div');
    d.id = id;
    d.className = 'hud_pill';
    d.textContent = text;
    root.appendChild(d);
    return d;
  };
  const hud = {
    root,
    time: mk('hud_time', formatTime(0)),
    speed: mk('hud_speed', '0 km/h'),
    info: mk('hud_info', ''),
    best: mk('hud_best', 'Best: --:--.---'),
    msg: mk('hud_msg', ''),
  };
  document.body.appendChild(root);
  return hud;
}

function hudSetTime(hud, seconds) { hud.time.textContent = formatTime(seconds); }
function hudSetSpeed(hud, speed) { hud.speed.textContent = Math.round(Math.abs(speed) * 3.6) + ' km/h'; }
function hudSetInfo(hud, text) { hud.info.textContent = text; }
function hudSetBest(hud, seconds) {
  hud.best.textContent = 'Best: ' + (seconds == null ? '--:--.---' : formatTime(seconds));
}
function hudShowMessage(hud, text) { hud.msg.textContent = text; hud.msg.style.display = 'block'; }
function hudHideMessage(hud) { hud.msg.style.display = 'none'; }
