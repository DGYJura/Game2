// =====================================================
//  world.js — 3D-світ з кубиків (Three.js): поле, ворота з сіткою, трибуни,
//  дерева, хмари, м'яч, гравці (стінка, воротар, виконавець), камера.
// =====================================================
(function () {
  const C = FB.CONFIG, G = C.goal, R = C.ball.radius, Col = C.colors;
  const W = {};
  let renderer, scene, camera;1
  const camStart = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();

  const UNIT = new THREE.BoxGeometry(1, 1, 1);
  const mats = {};
  function mat(c) { return mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c })); }
  function cube(w, h, d, c, x, y, z) {
    const m = new THREE.Mesh(UNIT, mat(c));
    m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
  function shadow(w, d) {
    const m = new THREE.Mesh(UNIT, shadowMat);
    m.scale.set(w, 0.01, d); m.position.y = 0.03;
    return m;
  }
  const rnd = function (a, b) { return a + Math.random() * (b - a); };
  const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };

  // багато кубиків одним викликом: list = [x,y,z,sx,sy,sz,(колір)]
  function instanced(list, color) {
    const hasCol = list.length && list[0][6] !== undefined;
    const m = new THREE.InstancedMesh(UNIT, new THREE.MeshLambertMaterial({ color: hasCol ? 0xffffff : color }), list.length);
    const mt = new THREE.Matrix4(), cc = new THREE.Color();
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      mt.makeScale(b[3], b[4], b[5]); mt.setPosition(b[0], b[1], b[2]);
      m.setMatrixAt(i, mt);
      if (hasCol) { cc.set(b[6]); m.setColorAt(i, cc); }
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.frustumCulled = false;
    return m;
  }

  // ---------- поле ----------
  function buildPitch() {
    scene.add(cube(400, 1, 400, Col.dirt, 0, -0.55, 0));
    const tiles = [], cc = new THREE.Color();
    for (let x = -32; x < 32; x++) {
      for (let z = -8; z < 38; z++) {
        const stripe = Math.floor((z + 8) / 3) % 2 === 0;
        cc.set(stripe ? Col.grassA : Col.grassB);
        cc.offsetHSL(0, (Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.035);
        tiles.push([x + 0.5, -0.5, z + 0.5, 1, 1, 1, cc.getHex()]);
      }
    }
    scene.add(instanced(tiles));

    const L = [], lw = 0.16;
    const hl = function (x1, x2, z) { L.push([(x1 + x2) / 2, 0.02, z, Math.abs(x2 - x1) + lw, 0.04, lw]); };
    const vl = function (x, z1, z2) { L.push([x, 0.02, (z1 + z2) / 2, lw, 0.04, Math.abs(z2 - z1) + lw]); };
    hl(-30.5, 30.5, 0);
    vl(-30.5, 0, 37.5); vl(30.5, 0, 37.5);
    hl(-20.16, 20.16, 16.5); vl(-20.16, 0, 16.5); vl(20.16, 0, 16.5);
    hl(-9.16, 9.16, 5.5); vl(-9.16, 0, 5.5); vl(9.16, 0, 5.5);
    L.push([0, 0.02, 11, 0.3, 0.04, 0.3]);
    scene.add(instanced(L, 0xffffff));
  }

  // ---------- трибуни, рекламні щити, дерева, небо ----------
  function buildSurroundings() {
    const shirts = ['#e84a4a', '#3a7bd5', '#f2c744', '#ffffff', '#44b36b', '#9b59b6', '#ff8c3a'];
    const skins = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
    const seats = [], bodies = [], heads = [];
    for (let r = 0; r < 7; r++) {
      const z = -9.5 - r * 1.1, h = (r + 1) * 0.8;
      seats.push([0, h / 2, z, 74, h, 1.1, '#6b6f76']);
      for (let x = -35; x <= 35; x += 0.9) {
        bodies.push([x + rnd(-0.1, 0.1), h + 0.3, z, 0.6, 0.6, 0.5, pick(shirts)]);
        heads.push([x + rnd(-0.1, 0.1), h + 0.75, z, 0.38, 0.38, 0.38, pick(skins)]);
      }
    }
    scene.add(instanced(seats)); scene.add(instanced(bodies)); scene.add(instanced(heads));

    const ads = [], adCols = ['#d93a3a', '#f2c744', '#3a7bd5', '#ffffff', '#2fb84f'];
    let i = 0;
    for (let x = -32; x < 32; x += 4.5) ads.push([x + 2.25, 0.5, -6.8, 4.4, 1, 0.25, adCols[i++ % adCols.length]]);
    scene.add(instanced(ads));

    const trunks = [], leaves = [];
    for (let k = 0; k < 24; k++) {
      const side = k % 2 ? 1 : -1;
      const x = side * rnd(36, 44), z = rnd(-6, 34), h = rnd(3, 4.5);
      trunks.push([x, h / 2, z, 1, h, 1, '#6b4a2b']);
      leaves.push([x, h + 1, z, 3.4, 2, 3.4, '#2e8b3a']);
      leaves.push([x, h + 2.5, z, 2.2, 1.4, 2.2, '#3aa047']);
    }
    scene.add(instanced(trunks)); scene.add(instanced(leaves));

    // сонце і хмари
    const sun = new THREE.Mesh(UNIT, new THREE.MeshBasicMaterial({ color: 0xfff27a, fog: false }));
    sun.scale.set(8, 8, 1); sun.position.set(-40, 55, -110); scene.add(sun);
    W.clouds = [];
    const cm = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let c = 0; c < 10; c++) {
      const g = new THREE.Group(), n = 3 + Math.floor(Math.random() * 4);
      for (let j = 0; j < n; j++) {
        const m = new THREE.Mesh(UNIT, cm);
        m.scale.set(rnd(4, 9), 2, rnd(3, 6));
        m.position.set(j * 4 + rnd(0, 2), rnd(0, 1.2), rnd(0, 3));
        g.add(m);
      }
      g.position.set(rnd(-80, 80), rnd(30, 40), rnd(-90, -40));
      scene.add(g); W.clouds.push(g);
    }
  }

  // ---------- ворота ----------
  function buildGoal() {
    const w = G.width, h = G.height, p = G.post, d = G.depth, wc = Col.white, t = 0.1;
    scene.add(cube(p, h + p, p, wc, -(w / 2 + p / 2), (h + p) / 2, 0));
    scene.add(cube(p, h + p, p, wc, (w / 2 + p / 2), (h + p) / 2, 0));
    scene.add(cube(w + 2 * p, p, p, wc, 0, h + p / 2, 0));
    scene.add(cube(t, h, t, wc, -(w / 2 + p / 2), h / 2, -d));
    scene.add(cube(t, h, t, wc, (w / 2 + p / 2), h / 2, -d));
    scene.add(cube(w + 2 * p, t, t, wc, 0, h, -d));
    scene.add(cube(t, t, d, wc, -(w / 2 + p / 2), h, -d / 2));
    scene.add(cube(t, t, d, wc, (w / 2 + p / 2), h, -d / 2));

    const N = [], s = 0.5, th = 0.04;
    for (let x = -w / 2 + s; x < w / 2 - 0.01; x += s) {
      N.push([x, h / 2, -d, th, h, th]);
      N.push([x, h, -d / 2, th, th, d]);
    }
    for (let y = s; y < h; y += s) {
      N.push([0, y, -d, w, th, th]);
      N.push([-w / 2, y, -d / 2, th, th, d]);
      N.push([w / 2, y, -d / 2, th, th, d]);
    }
    for (let z = -s; z > -d; z -= s) {
      N.push([0, h, z, w, th, th]);
      N.push([-w / 2, h / 2, z, th, h, th]);
      N.push([w / 2, h / 2, z, th, h, th]);
    }
    scene.add(instanced(N, 0xeeeeee));

    W.goalColliders = [
      { kind: "post", rest: 0.6, minx: -(w / 2 + p), maxx: -w / 2, miny: 0, maxy: h + p, minz: -p / 2, maxz: p / 2 },
      { kind: "post", rest: 0.6, minx: w / 2, maxx: w / 2 + p, miny: 0, maxy: h + p, minz: -p / 2, maxz: p / 2 },
      { kind: "post", rest: 0.6, minx: -(w / 2 + p), maxx: w / 2 + p, miny: h, maxy: h + p, minz: -p / 2, maxz: p / 2 }
    ];
  }

  // ---------- м'яч з кубиків ----------
  function buildBall() {
    const v = C.ball.voxel, grp = new THREE.Group();
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const nz = (i !== 0) + (j !== 0) + (k !== 0);
      if (nz === 3 || nz === 0) continue;
      grp.add(cube(v * 1.03, v * 1.03, v * 1.03, nz === 1 ? '#222222' : '#ffffff', i * v, j * v, k * v));
    }
    W.ballRot = grp;
    W.ballPos = new THREE.Group();
    W.ballPos.add(grp);
    scene.add(W.ballPos);
    W.ballShadow = shadow(0.6, 0.6);
    scene.add(W.ballShadow);
  }

  // ---------- гравці-блоки (Minecraft-стиль) ----------
  function makePlayer(o) {
    const g = new THREE.Group();
    const legL = new THREE.Group(), legR = new THREE.Group();
    [[legL, -0.17], [legR, 0.17]].forEach(function (a) {
      const leg = a[0];
      leg.position.set(a[1], 0.75, 0);
      leg.add(cube(0.3, 0.3, 0.3, o.shorts, 0, -0.15, 0));
      leg.add(cube(0.28, 0.35, 0.28, o.socks, 0, -0.475, 0));
      leg.add(cube(0.3, 0.1, 0.38, '#1b1b1b', 0, -0.7, 0.04));
      g.add(leg);
    });
    g.add(cube(0.72, 0.75, 0.38, o.shirt, 0, 1.125, 0));
    const armL = new THREE.Group(), armR = new THREE.Group();
    [[armL, -0.49], [armR, 0.49]].forEach(function (a) {
      const arm = a[0];
      arm.position.set(a[1], 1.4, 0);
      arm.add(cube(0.26, 0.3, 0.26, o.shirt, 0, -0.15, 0));
      arm.add(cube(0.24, 0.45, 0.24, o.skin, 0, -0.525, 0));
      if (o.gloves) arm.add(cube(0.3, 0.22, 0.3, o.gloves, 0, -0.66, 0));
      g.add(arm);
    });
    g.add(cube(0.46, 0.46, 0.46, o.skin, 0, 1.73, 0));
    g.add(cube(0.5, 0.16, 0.5, o.hair, 0, 1.92, 0));
    g.add(cube(0.5, 0.3, 0.1, o.hair, 0, 1.78, -0.2));
    g.add(cube(0.07, 0.07, 0.02, '#222222', -0.11, 1.75, 0.235));
    g.add(cube(0.07, 0.07, 0.02, '#222222', 0.11, 1.75, 0.235));
    if (!o.noShadow) g.add(shadow(0.95, 0.6));
    return { group: g, legL: legL, legR: legR, armL: armL, armR: armR };
  }

  function buildPeople() {
    // виконавець
    W.kicker = makePlayer({ shirt: Col.kickShirt, shorts: Col.kickShorts, socks: Col.kickSocks, skin: Col.skin, hair: Col.hair });
    W.kicker.group.rotation.y = Math.PI;
    scene.add(W.kicker.group);
    W.kickT = -1;

    // воротар: центр обертання посередині тіла
    W.keeperP = makePlayer({ shirt: Col.keeperShirt, shorts: Col.keeperShorts, socks: Col.keeperSocks, skin: Col.skin, hair: '#222222', gloves: Col.gloves, noShadow: true });
    W.keeperP.group.position.y = -0.975;
    W.keeperPivot = new THREE.Group();
    W.keeperPivot.add(W.keeperP.group);
    scene.add(W.keeperPivot);
    W.keeperShadow = shadow(1.0, 0.6);
    scene.add(W.keeperShadow);

    W.wallMeshes = [];
  }

  W.buildWall = function (bx, bz, n) {
    W.wallMeshes.forEach(function (m) { scene.remove(m); });
    W.wallMeshes = [];
    const cols = [];
    if (n <= 0) return cols;
    let dx = -bx, dz = -bz;
    const len = Math.hypot(dx, dz); dx /= len; dz /= len;
    const cx = bx + dx * C.wall.dist, cz = bz + dz * C.wall.dist;
    const px = -dz, pz = dx;
    const hw = C.wall.half;
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * C.wall.spacing;
      const x = cx + px * o, z = cz + pz * o;
      const p = makePlayer({ shirt: Col.wallShirt, shorts: Col.wallShorts, socks: Col.wallSocks, skin: Col.skin, hair: Col.hair });
      p.group.position.set(x, 0, z);
      p.group.rotation.y = Math.atan2(bx - x, bz - z);
      p.armL.rotation.x = -1.0; p.armR.rotation.x = -1.0;
      p.armL.rotation.z = 0.25; p.armR.rotation.z = -0.25;
      scene.add(p.group);
      W.wallMeshes.push(p.group);
      cols.push({ kind: "wall", rest: 0.4, minx: x - hw, maxx: x + hw, miny: 0, maxy: C.wall.height, minz: z - hw, maxz: z + hw });
    }
    return cols;
  };

  W.placeKicker = function (bx, bz) {
    W.kicker.group.position.set(bx + 0.95, 0, bz + 0.5);
    W.kicker.legR.rotation.x = 0;
    W.kickT = -1;
  };
  W.startKick = function () { W.kickT = 0; };
  W.updateKicker = function (dt) {
    if (W.kickT < 0) return;
    W.kickT += dt;
    const t = W.kickT;
    let r;
    if (t < 0.1) r = 0.9 * (t / 0.1);
    else if (t < 0.18) r = 0.9 - 2.1 * ((t - 0.1) / 0.08);
    else if (t < 0.6) r = -1.2 * (1 - (t - 0.18) / 0.42);
    else { r = 0; W.kickT = -1; }
    W.kicker.legR.rotation.x = r;
    W.kicker.armL.rotation.x = -r * 0.5;
    W.kicker.armR.rotation.x = r * 0.5;
  };

  // ---------- синхронізація стану з картинкою ----------
  W.setBall = function (b) {
    W.ballPos.position.set(b.x, b.y, b.z);
    W.ballRot.rotation.set(b.rotX, 0, b.rotZ);
    W.ballShadow.position.set(b.x, 0.03, b.z);
    const s = 1 / (1 + Math.max(0, b.y - R) * 0.25);
    W.ballShadow.scale.set(0.6 * s, 0.01, 0.6 * s);
  };

  W.setKeeper = function (k) {
    W.keeperPivot.position.set(k.x, k.y, 0.25);
    W.keeperPivot.rotation.z = -k.tilt * 1.25;
    const raise = Math.min(1, 0.25 + (k.armed ? 0.6 : 0) + Math.abs(k.tilt) * 0.3);
    const a = 0.5 + raise * 2.2;
    W.keeperP.armR.rotation.z = a;
    W.keeperP.armL.rotation.z = -a;
    W.keeperShadow.position.set(k.x, 0.03, 0.25);
    W.keeperShadow.scale.set(1.0 + Math.abs(k.tilt) * 1.0, 0.01, 0.6);
  };

  W.updateClouds = function (dt) {
    for (let i = 0; i < W.clouds.length; i++) {
      const c = W.clouds[i];
      c.position.x += dt * 1.2;
      if (c.position.x > 100) c.position.x = -100;
    }
  };

  // ---------- камера ----------
  W.aimCamera = function (bx, bz) {
    camStart.set(bx * 0.8, 1.75, bz + 5.2);
    camera.position.copy(camStart);
    lookTarget.set(bx * 0.12, 1.15, 0);
    camera.lookAt(lookTarget);
    camera.updateMatrixWorld();
  };

  W.follow = function (dt, ball) {
    const tz = Math.min(Math.max(ball.z + 7, 6), camStart.z);
    const tx = camStart.x * 0.6 + ball.x * 0.4;
    const k = Math.min(1, dt * 2);
    camera.position.z += (tz - camera.position.z) * k;
    camera.position.x += (tx - camera.position.x) * k;
    camera.lookAt(lookTarget);
  };

  // точка екрана -> точка на площині воріт (z = 0)
  W.screenToGoal = function (sx, sy) {
    camera.updateMatrixWorld();
    const nx = (sx / window.innerWidth) * 2 - 1;
    const ny = -((sy / window.innerHeight) * 2 - 1);
    raycaster.setFromCamera({ x: nx, y: ny }, camera);
    const o = raycaster.ray.origin, d = raycaster.ray.direction;
    if (d.z >= -1e-4) return { x: o.x, y: 4.5 };
    const t = -o.z / d.z;
    return { x: o.x + d.x * t, y: o.y + d.y * t };
  };

  W.render = function () { renderer.render(scene, camera); };

  W.resize = function () {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.fov = camera.aspect < 1 ? 62 : 50;
    camera.updateProjectionMatrix();
  };

  W.init = function (container) {
    renderer = new THREE.WebGLRenderer({ antialias: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);
    scene = new THREE.Scene();
    scene.background = new THREE.Color(Col.sky);
    scene.fog = new THREE.Fog(Col.sky, 70, 150);
    camera = new THREE.PerspectiveCamera(50, 1, 0.1, 300);
    W.scene = scene; W.camera = camera;

    scene.add(new THREE.AmbientLight(0xffffff, 0.8));
    const sun = new THREE.DirectionalLight(0xffffff, 0.55);
    sun.position.set(-10, 30, 20);
    scene.add(sun);

    buildPitch();
    buildSurroundings();
    buildGoal();
    buildBall();
    buildPeople();
    W.resize();
    window.addEventListener("resize", W.resize);
  };

  FB.World = W;
})();
