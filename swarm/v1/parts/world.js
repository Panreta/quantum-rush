// ---- world.js ----
const TRACK = { innerRadius: 40, outerRadius: 60 };

function isOnTrack(x, z) {
  const d = Math.sqrt(x * x + z * z);
  return d >= TRACK.innerRadius && d <= TRACK.outerRadius;
}

function world_flatRing(inner, outer, color, y, segments) {
  const geo = new THREE.RingGeometry(inner, outer, segments || 128);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95, metalness: 0.0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

function world_curb(scene, radius, y) {
  // alternating red/white segments along a thin ring
  const n = 64, width = 1.2;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const geo = new THREE.RingGeometry(radius - width / 2, radius + width / 2, 4, 1, a0, (Math.PI * 2) / n);
    const mat = new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffffff : 0xd62828, roughness: 0.8 });
    const m = new THREE.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = y;
    m.receiveShadow = true;
    scene.add(m);
  }
}

function world_checkerTexture() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  const s = 32;
  for (let r = 0; r < 8; r++) {
    for (let col = 0; col < 2; col++) {
      g.fillStyle = (r + col) % 2 ? '#111111' : '#ffffff';
      g.fillRect(col * s, r * s, s, s);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWorld(scene) {
  // sky + fog
  scene.background = new THREE.Color(0x87ceeb);
  scene.fog = new THREE.Fog(0x87ceeb, 80, 260);

  // lights
  scene.add(new THREE.HemisphereLight(0xbfdfff, 0x4a7a3a, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.0);
  sun.position.set(40, 80, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -80; sc.right = 80; sc.top = 80; sc.bottom = -80;
  sc.near = 1; sc.far = 220;
  scene.add(sun);

  // ground
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1000),
    new THREE.MeshStandardMaterial({ color: 0x3f8f3a, roughness: 1 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // asphalt ring + curbs
  scene.add(world_flatRing(TRACK.innerRadius, TRACK.outerRadius, 0x2b2b2f, 0.03, 128));
  world_curb(scene, TRACK.innerRadius + 0.6, 0.05);
  world_curb(scene, TRACK.outerRadius - 0.6, 0.05);

  // start/finish line on +X axis, spanning x in [40,60], z=0
  const startLine = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 20),
    new THREE.MeshStandardMaterial({ map: world_checkerTexture(), roughness: 0.8 })
  );
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = Math.PI / 2; // long side along X
  startLine.position.set(50, 0.07, 0);
  startLine.receiveShadow = true;
  scene.add(startLine);

  // obstacles: [angle, radius, type]
  const defs = [
    [0.7, 46, 'box'], [1.1, 54, 'cone'], [1.6, 50, 'cone'], [2.2, 44, 'box'],
    [2.7, 56, 'cone'], [3.3, 49, 'box'], [3.9, 43, 'cone'], [4.4, 55, 'box'],
    [5.0, 47, 'cone'], [5.6, 52, 'box']
  ];
  const obstacles = [];
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.8 });
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff7a00, roughness: 0.6 });
  for (const [a, r, type] of defs) {
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    let mesh, radius;
    if (type === 'box') {
      mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), boxMat);
      mesh.position.set(x, 1, z);
      mesh.rotation.y = a * 3;
      radius = 1.5;
    } else {
      mesh = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 16), coneMat);
      mesh.position.set(x, 1, z);
      radius = 0.9;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    obstacles.push({ mesh, x, z, radius });
  }

  const checkpoints = [
    { x: 0, z: -50, radius: 12 },
    { x: -50, z: 0, radius: 12 },
    { x: 0, z: 50, radius: 12 },
    { x: 50, z: 0, radius: 12 }
  ];

  return { obstacles, checkpoints, startLine };
}
