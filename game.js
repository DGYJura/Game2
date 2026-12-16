// game.js: кар'єра (клуб → сезон → таблиця), паси, захисники, удари
(function () {
  const C = FB.CONFIG, R = C.ball.radius;
  const W = FB.World, P = FB.Physics, Input = FB.Input;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const $ = (id) => document.getElementById(id);

  // [назва, футболка, шорти]
  const CLUBS = [
    ["Динамо", "#ffffff", "#0057b7"], ["Шахтар", "#ff7a00", "#111111"],
    ["Полісся", "#2fb84f", "#ffd500"], ["Карпати", "#0a7d3b", "#ffffff"],
    ["Зоря", "#222222", "#ffffff"], ["Кривбас", "#d93a3a", "#ffffff"]
  ];

  const S = {
    state: "menu", ball: new P.Ball(), keeper: new FB.Keeper(),
    my: 0, str: [], table: [], fixtures: [], round: 0, opp: 1,
    chance: 0, g: 0, og: 0, mates: [], defs: [], carrier: null,
    target: null, acc: 0, t: 0, timer: 0, goalT: 0, touched: null
  };

  let toastTimer = 0;
  function toast(text, ms) {
    $("toast").textContent = text; $("toast").classList.add("show");
    toastTimer = ms || 1500;
  }
  function banner(main, sub, cls) {
    $("bannerMain").textContent = main;
    $("bannerSub").textContent = sub || "";
    $("banner").className = main ? "show " + cls : "";
  }

  // ---------- гравці з кубиків ----------
  const box = new THREE.BoxGeometry(1, 1, 1);
  function man(shirt, shorts) {
    const g = new THREE.Group();
    [[.3, .75, .3, shorts, -.17, .375], [.3, .75, .3, shorts, .17, .375],
     [.72, .75, .38, shirt, 0, 1.125], [.22, .7, .24, shirt, -.48, 1.1],
     [.22, .7, .24, shirt, .48, 1.1], [.46, .46, .46, "#f1c27d", 0, 1.73],
     [.5, .16, .5, "#4a2f1b", 0, 1.96]].forEach((p) => {
      const m = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color: p[3] }));
      m.scale.set(p[0], p[1], p[2]); m.position.set(p[4], p[5], 0); g.add(m);
    });
    W.scene.add(g);
    return g;
  }
  function place(p) { p.mesh.position.set(p.x, 0, p.z); }
  function moveTo(p, x, z, speed, dt) {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
    if (d > 0.05) {
      const s = Math.min(d, speed * dt);
      p.x += dx / d * s; p.z += dz / d * s;
      p.mesh.rotation.y = Math.atan2(dx, dz);
    }
    place(p);
  }
  function clearPeople() {
    S.mates.concat(S.defs, S.carrier ? [S.carrier] : []).forEach((p) => W.scene.remove(p.mesh));
    S.mates = []; S.defs = []; S.carrier = null;
  }
  const half = () => (window.innerWidth < window.innerHeight ? 4 : 9);

  // ---------- меню і сезон ----------
  function panel(id, title, html) {
    const el = $(id).querySelector(".panel");
    el.style.maxHeight = "96vh";
    el.innerHTML = "<h1>" + title + "</h1>" + html;
    $(id).classList.remove("hidden");
    return el;
  }

  function chooseClub() {
    S.state = "menu";
    clearPeople(); banner("");
    $("over").classList.add("hidden");
    const el = panel("menu", "ОБЕРИ КЛУБ",
      '<p class="how">Проведи до партнера: пас. Проведи у ворота: удар.</p>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">' +
      CLUBS.map((c) => '<button class="small" style="border-bottom:10px solid ' + c[1] + '">' + c[0] + "</button>").join("") +
      "</div>");
    el.querySelectorAll("button").forEach((b, i) => { b.onclick = () => startSeason(i); });
  }

  function startSeason(i) {
    FB.Sfx.unlock();
    S.my = i; S.round = 0;
    S.str = CLUBS.map(() => 1 + Math.floor(Math.random() * 8));   // випадкові рівні
    S.table = CLUBS.map((c, n) => ({ n: n, pts: 0, gf: 0, ga: 0 }));
    const others = CLUBS.map((c, n) => n).filter((n) => n !== i).sort(() => Math.random() - 0.5);
    S.fixtures = others.concat(others);                           // два кола
    $("menu").classList.add("hidden");
    startMatch();
  }

  function startMatch() {
    $("over").classList.add("hidden");
    S.opp = S.fixtures[S.round];
    S.chance = 0; S.g = 0; S.og = 0;
    FB.Sfx.whistle();
    newChance();
    toast(CLUBS[S.opp][0] + ", рівень " + S.str[S.opp], 2200);
  }

  function hud() {
    $("score").textContent = S.g + ":" + S.og;
    $("level").textContent = (S.round + 1) + "/" + S.fixtures.length;
    let h = "";
    for (let i = 0; i < C.round.shots; i++) h += '<i class="' + (i < S.chance - 1 ? "g" : i === S.chance - 1 ? "cur" : "") + '"></i>';
    $("shots").innerHTML = h;
  }

  // випадковий момент: ти з м'ячем, 2-3 партнери, захисники, воротар
  function newChance() {
    clearPeople(); banner("");
    S.chance++;
    const me = CLUBS[S.my], him = CLUBS[S.opp], w = half();
    const x = rnd(-w, w) * 0.7, z = rnd(17, 23);
    S.ball.reset(x, z); S.keeper.reset();
    S.carrier = { x: x + 0.7, z: z + 0.4, mesh: man(me[1], me[2]) };
    place(S.carrier); S.carrier.mesh.rotation.y = Math.PI;
    const n = 2 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const m = { x: -w + 2 * w * (i + rnd(0.2, 0.8)) / n, z: rnd(9, z - 4), mesh: man(me[1], me[2]) };
      m.tx = clamp(m.x + rnd(-2, 2), -w, w); m.tz = rnd(5, 9);
      m.mesh.rotation.y = Math.PI; place(m); S.mates.push(m);
    }
    // перший захисник пресингує, решта опікають партнерів
    const count = S.str[S.opp] > 4 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const m = S.mates[i - 1];
      const d = { x: m ? m.x + rnd(-1.5, 1.5) : x + rnd(-3, 3), z: m ? m.z - 2.5 : z - 7, mesh: man(him[1], him[2]) };
      place(d); S.defs.push(d);
    }
    aim();
  }

  function aim() {
    const b = S.ball;
    W.camera.position.set(b.x * 0.5, 6.5, b.z + 9);
    W.camera.lookAt(b.x * 0.2, 0, b.z * 0.4);
    W.camera.updateMatrixWorld();
    S.state = "aim"; S.target = null; S.touched = null;
    Input.clear(); Input.enabled = true;
    hud();
  }

  // ---------- пас або удар ----------
  function onSwipe(r) {
    if (S.state !== "aim") return;
    if (r.error) { toast(FB.t(r.error === "short" ? "tooShort" : "wrongDir")); return; }
    const v = new THREE.Vector3(), h = window.innerHeight;
    let mate = null, best = 0.09 * h;
    S.mates.forEach((m) => {
      v.set(m.x, 1, m.z).project(W.camera);
      const d = Math.hypot((v.x + 1) / 2 * window.innerWidth - r.endX, (1 - v.y) / 2 * h - r.endY);
      if (d < best) { best = d; mate = m; }
    });
    const b = S.ball;
    if (mate) {
      const dx = mate.x - b.x, dz = mate.z - b.z, d = Math.hypot(dx, dz), sp = 7 + 1.4 * d;
      b.vx = dx / d * sp; b.vz = dz / d * sp; b.vy = 0; b.curve = 0;
      S.target = mate;
    } else {
      const g = W.screenToGoal(r.endX, r.endY);
      const hv = C.power.min + (C.power.max - C.power.min) * r.power;
      const curve = r.curve * C.swipe.curveForce;
      const s = P.solveShot(b.x, b.z, clamp(g.x, -8, 8), clamp(g.y, 0.12, 4.2), hv, curve);
      b.vx = s.vx; b.vy = s.vy; b.vz = s.vz; b.curve = curve;
      S.keeper.trigger(b, S.str[S.opp]);
    }
    b.live = true; Input.enabled = false;
    S.state = "flight"; S.t = 0; S.acc = 0;
    FB.Sfx.kick();
  }

  function onContact(kind) {
    if (kind === "goal") {
      if (!S.goalT) { S.goalT = S.t || 0.01; FB.Sfx.goal(); }
    } else if (!S.touched) {
      S.touched = kind;
      if (kind === "post") FB.Sfx.post(); else if (kind === "keeper") FB.Sfx.save(); else FB.Sfx.thud();
    }
  }

  function physics(dt) {
    const cols = W.goalColliders.concat([S.keeper.collider], S.defs.map((d) => ({
      kind: "def", rest: 0.4, minx: d.x - 0.4, maxx: d.x + 0.4, miny: 0, maxy: 1.95, minz: d.z - 0.4, maxz: d.z + 0.4
    })));
    const step = C.physics.step;
    S.acc += dt;
    for (let n = 0; S.acc >= step && n < 20; n++) {
      S.ball.step(step, cols, onContact);
      S.keeper.update(step); S.keeper.updateCollider();
      S.acc -= step; S.t += step;
    }
  }

  // кінець моменту; суперник теж може забити
  function finish(text, goal) {
    if (goal) S.g++;
    let sub = "";
    if (Math.random() < 0.05 + 0.04 * S.str[S.opp]) { S.og++; sub = "А тим часом суперник забив"; }
    banner(text, sub, goal ? "goal" : "bad");
    S.state = "result"; S.timer = 2.2; S.goalT = 0; Input.enabled = false; Input.clear();
    hud();
  }

  function record(a, b, ga, gb) {
    const x = S.table[a], y = S.table[b];
    x.gf += ga; x.ga += gb; y.gf += gb; y.ga += ga;
    if (ga > gb) x.pts += 3; else if (gb > ga) y.pts += 3; else { x.pts++; y.pts++; }
  }

  function endMatch() {
    S.state = "over";
    record(S.my, S.opp, S.g, S.og);
    // інші матчі туру: сильніші забивають частіше
    const rest = S.table.map((t) => t.n).filter((n) => n !== S.my && n !== S.opp).sort(() => Math.random() - 0.5);
    const goals = (n) => [0, 1, 2, 3, 4].filter(() => Math.random() < 0.08 + 0.05 * S.str[n]).length;
    for (let i = 0; i + 1 < rest.length; i += 2) record(rest[i], rest[i + 1], goals(rest[i]), goals(rest[i + 1]));
    S.round++;
    const sorted = S.table.slice().sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
    const last = S.round >= S.fixtures.length;
    const place1 = sorted.findIndex((t) => t.n === S.my) + 1;
    const title = last ? (place1 === 1 ? "ТИ ЧЕМПІОН!" : "СЕЗОН: " + place1 + " МІСЦЕ") : CLUBS[S.my][0] + " " + S.g + ":" + S.og + " " + CLUBS[S.opp][0];
    const rows = sorted.map((t, i) => '<p class="how" style="' + (t.n === S.my ? "color:#ffd84a" : "") + '">' +
      (i + 1) + ". " + CLUBS[t.n][0] + " " + t.pts + " (" + t.gf + ":" + t.ga + ")</p>").join("");
    const el = panel("over", title, rows + "<button>" + (last ? "НОВИЙ СЕЗОН" : "НАСТУПНИЙ МАТЧ") + "</button>");
    el.querySelector("button").onclick = last ? chooseClub : startMatch;
  }

  // ---------- головний цикл ----------
  function update(dt) {
    W.updateClouds(dt);
    if (toastTimer > 0) { toastTimer -= dt * 1000; if (toastTimer <= 0) $("toast").classList.remove("show"); }
    const b = S.ball, k = S.keeper, lvl = S.str[S.opp] || 1;

    if (S.state === "aim" || S.state === "flight") {
      S.mates.forEach((m) => {
        if (m === S.target) moveTo(m, b.x, b.z, 5, dt);
        else moveTo(m, m.tx, m.tz, 1.6, dt);
      });
      S.defs.forEach((d, i) => {
        const m = S.mates[i - 1];
        if (!m) moveTo(d, b.x, b.z, 1.1 + 0.18 * lvl, dt);
        else moveTo(d, m.x * 0.85, m.z - 1.8, 0.8 + 0.15 * lvl, dt);
      });
    }

    if (S.state === "aim") {
      k.update(dt); k.updateCollider();
      if (S.defs.some((d) => Math.hypot(d.x - b.x, d.z - b.z) < 0.8)) finish("ВІДІБРАЛИ!");
    } else if (S.state === "flight") {
      physics(dt);
      const m = S.target;
      if (S.goalT) { if (S.t - S.goalT > 0.8) finish("ГОЛ!", true); }
      else if (m && !S.touched && Math.hypot(m.x - b.x, m.z - b.z) < 0.9) {
        // партнер прийняв пас: тепер ти граєш за нього
        S.mates.splice(S.mates.indexOf(m), 1);
        S.mates.push(S.carrier);
        S.carrier.tx = clamp(S.carrier.x, -half(), half()); S.carrier.tz = Math.max(6, m.z - 2);
        S.carrier = m;
        b.reset(m.x, m.z - 0.6);
        m.x += 0.7; m.z += 0.4; place(m); m.mesh.rotation.y = Math.PI;
        aim();
      } else if (S.t > 0.5 && (b.speed() < 1 || S.t > C.physics.maxFlight || b.z < -1 || Math.abs(b.x) > 30 ||
                 (S.touched && S.t > 1.5))) {
        const names = { keeper: "ВОРОТАР ВІДБИВ!", def: "ЗАХИСНИК!", post: "ШТАНГА!" };
        finish(names[S.touched] || (m ? "ВТРАТА!" : "МИМО!"));
      }
    } else if (S.state === "result") {
      physics(dt);
      S.timer -= dt;
      if (S.timer <= 0) {
        if (S.chance >= C.round.shots) { banner(""); endMatch(); } else newChance();
      }
    } else {
      k.update(dt); k.updateCollider();
    }
    W.setBall(b);
    W.setKeeper(k);
  }

  FB.Game = { refreshText: function () {} };
  FB.Game.init = function () {
    W.init($("scene"));
    Input.init($("trail"), onSwipe);
    FB.applyLang();
    W.kicker.group.visible = false;
    const labels = document.querySelectorAll("#topbar .box span");
    ["РАХУНОК", "МОМЕНТИ", "ТУР"].forEach((t, i) => { labels[i].textContent = t; });
    $("hint").classList.add("hidden");
    S.ball.reset(0, 18);
    W.aimCamera(0, 18);
    chooseClub();

    let last = performance.now();
    (function loop(now) {
      const dt = clamp((now - last) / 1000, 0, 0.05);
      last = now;
      update(dt);
      W.render();
      Input.draw(now);
      requestAnimationFrame(loop);
    })(last);
  };
})();
