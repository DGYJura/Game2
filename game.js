// =====================================================
//  game.js — логіка гри: стани (меню → приціл → удар → політ → результат),
//  рахунок, рівні, інтерфейс (HUD), головний цикл.
// =====================================================
(function () {
  const C = FB.CONFIG, Gc = C.goal, R = C.ball.radius;
  const W = FB.World, P = FB.Physics, Input = FB.Input;
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };
  const rnd = function (a, b) { return a + Math.random() * (b - a); };
  const $ = function (id) { return document.getElementById(id); };

  const S = {
    state: "menu",           // menu | aim | kicking | flight | result | over
    ball: new P.Ball(),
    keeper: new FB.Keeper(),
    colliders: [],
    shotNo: 0, goals: 0, points: 0, level: 1,
    results: [], wallOn: true, best: 0,
    acc: 0, flightT: 0, kickT: 0, timer: 0,
    pending: null, pendingCurve: 0,
    scored: false, scoreT: 0, goalInfo: null,
    touchT: null, touched: {}, lastSfx: -1
  };

  // ---------- інтерфейс ----------
  let toastTimer = 0;
  function toast(text, ms) {
    const t = $("toast");
    t.textContent = text; t.classList.add("show");
    toastTimer = ms || 1400;
  }
  function showBanner(main, sub, cls) {
    $("bannerMain").textContent = main;
    $("bannerSub").innerHTML = sub || "";
    $("banner").className = "show " + (cls || "");
  }
  function hideBanner() { $("banner").className = ""; }

  function updateHud() {
    $("score").textContent = S.points;
    $("level").textContent = S.level;
    const el = $("shots");
    el.innerHTML = "";
    for (let i = 0; i < C.round.shots; i++) {
      const d = document.createElement("i");
      const r = S.results[i];
      if (r) d.className = r === "goal" ? "g" : "m";
      else if (i === S.results.length && S.state !== "over" && S.state !== "menu") d.className = "cur";
      el.appendChild(d);
    }
  }

  FB.Game = {};
  FB.Game.refreshText = function () {
    $("btnWall").textContent = FB.t(S.wallOn ? "wallOn" : "wallOff");
    $("btnLang").textContent = FB.t("langBtn");
    $("hint").textContent = FB.t("hint");
    $("menuBest").textContent = S.best;
  };

  // ---------- збереження рекорду ----------
  function loadBest() { try { S.best = parseInt(localStorage.getItem("fb_best") || "0", 10) || 0; } catch (e) { S.best = 0; } }
  function saveBest() { try { localStorage.setItem("fb_best", String(S.best)); } catch (e) {} }

  // ---------- хід гри ----------
  function startGame() {
    FB.Sfx.unlock();
    S.shotNo = 0; S.goals = 0; S.points = 0; S.level = 1; S.results = [];
    $("menu").classList.add("hidden");
    $("over").classList.add("hidden");
    FB.Sfx.whistle();
    newShot();
  }

  function newShot() {
    S.shotNo++;
    const x = rnd(C.spot.xMin, C.spot.xMax), z = rnd(C.spot.distMin, C.spot.distMax);
    S.ball.reset(x, z);
    S.keeper.reset();
    const n = S.wallOn ? Math.min(4, 2 + Math.floor((S.level - 1) / 3)) : 0;
    const wallCols = W.buildWall(x, z, n);
    S.colliders = W.goalColliders.concat(wallCols, [S.keeper.collider]);
    W.placeKicker(x, z);
    W.aimCamera(x, z);
    S.scored = false; S.touchT = null; S.touched = {}; S.goalInfo = null;
    S.state = "aim";
    Input.clear();
    Input.enabled = true;
    hideBanner();
    const h = $("hint");
    h.classList.toggle("hidden", S.shotNo > 2);
    updateHud();
  }

  function onSwipe(r) {
    if (S.state !== "aim") return;
    if (r.error) { toast(FB.t(r.error === "short" ? "tooShort" : "wrongDir")); return; }
    const tgt = W.screenToGoal(r.endX, r.endY);
    const tx = clamp(tgt.x, -8, 8), ty = clamp(tgt.y, 0.12, 4.2);
    const hv = lerp(C.power.min, C.power.max, r.power);
    const curve = r.curve * C.swipe.curveForce;
    S.pending = P.solveShot(S.ball.x, S.ball.z, tx, ty, hv, curve);
    S.pendingCurve = curve;
    Input.enabled = false;
    $("hint").classList.add("hidden");
    toast(FB.t("power", { p: Math.round(r.power * 100) }), 900);
    S.state = "kicking"; S.kickT = 0;
    W.startKick();
  }

  function launch() {
    const b = S.ball, p = S.pending;
    b.vx = p.vx; b.vy = p.vy; b.vz = p.vz; b.curve = S.pendingCurve; b.live = true;
    S.keeper.trigger(b, S.level);
    FB.Sfx.kick();
    S.state = "flight"; S.flightT = 0; S.acc = 0; S.lastSfx = -1;
  }

  function onContact(kind) {
    const b = S.ball;
    if (kind === "goal") {
      if (!S.scored) { S.scored = true; S.scoreT = S.flightT; S.goalInfo = { x: b.x, y: b.y }; FB.Sfx.goal(); }
      return;
    }
    S.touched[kind] = S.flightT;
    if (S.touchT === null) S.touchT = S.flightT;
    if (S.flightT - S.lastSfx > 0.12) {
      S.lastSfx = S.flightT;
      if (kind === "post") FB.Sfx.post();
      else if (kind === "keeper") FB.Sfx.save();
      else FB.Sfx.thud();
    }
  }

  function stepPhysics(dt) {
    const step = C.physics.step, b = S.ball, k = S.keeper;
    S.acc += dt;
    let n = 0;
    while (S.acc >= step && n < 20) {
      b.step(step, S.colliders, onContact);
      k.update(step); k.updateCollider();
      S.acc -= step; S.flightT += step; n++;
    }
  }

  function checkEnd() {
    const b = S.ball;
    if (S.scored) { if (S.flightT - S.scoreT > 1.0) finish(); return; }
    const out = b.z < -1.0 || b.z > 45 || Math.abs(b.x) > 40;
    const stopped = b.y <= R + 0.01 && b.speed() < 0.8 && S.flightT > 0.5;
    const touchDone = S.touchT !== null && S.flightT - S.touchT > 1.0;
    if (out || stopped || touchDone || S.flightT > C.physics.maxFlight) finish();
  }

  function finish() {
    let res = "miss";
    if (S.scored) res = "goal";
    else if (S.touched.keeper !== undefined) res = "saved";
    else if (S.touched.wall !== undefined) res = "wall";
    else if (S.touched.post !== undefined) res = "post";

    let sub = "";
    if (res === "goal") {
      let pts = 100;
      const gi = S.goalInfo || { x: 0, y: 1 };
      const corner = Math.abs(gi.x) > Gc.width / 2 - 0.9;
      const top = gi.y > Gc.height - 0.75;
      if (corner && top) { pts += 100; sub += FB.t("bonusTop") + "<br>"; }
      else if (corner) { pts += 50; sub += FB.t("bonusCorner") + "<br>"; }
      if (Math.abs(S.pendingCurve) > 12) { pts += 30; sub += FB.t("bonusCurve") + "<br>"; }
      S.points += pts; S.goals++;
      const lv = Math.min(C.round.maxLevel, 1 + Math.floor(S.goals / C.round.levelEvery));
      if (lv > S.level) { S.level = lv; sub += "<br>" + FB.t("levelUp", { l: lv }); }
      S.results.push("goal");
      showBanner(FB.t("goal"), sub, "goal");
      S.timer = 2.6;
    } else {
      S.results.push("miss");
      showBanner(FB.t(res), "", "bad");
      if (res === "miss") FB.Sfx.miss();
      S.timer = 1.9;
    }
    S.state = "result";
    updateHud();
  }

  function gameOver() {
    S.state = "over";
    const isBest = S.points > S.best;
    if (isBest) { S.best = S.points; saveBest(); }
    $("overGoals").textContent = FB.t("overGoals", { g: S.goals, n: C.round.shots });
    $("overScore").textContent = FB.t("overScore", { p: S.points });
    $("overBest").textContent = isBest ? FB.t("newBest") : FB.t("overBest", { b: S.best });
    $("over").classList.remove("hidden");
    updateHud();
    FB.Game.refreshText();
  }

  // ---------- головний цикл ----------
  function update(dt) {
    W.updateClouds(dt);
    W.updateKicker(dt);
    const k = S.keeper;

    if (toastTimer > 0) { toastTimer -= dt * 1000; if (toastTimer <= 0) $("toast").classList.remove("show"); }

    switch (S.state) {
      case "aim":
        k.update(dt); k.updateCollider();
        break;
      case "kicking":
        k.update(dt); k.updateCollider();
        S.kickT += dt;
        if (S.kickT >= 0.18) launch();
        break;
      case "flight":
        stepPhysics(dt);
        checkEnd();
        W.follow(dt, S.ball);
        break;
      case "result":
        stepPhysics(dt);
        W.follow(dt, S.ball);
        S.timer -= dt;
        if (S.timer <= 0) {
          hideBanner();
          if (S.results.length >= C.round.shots) gameOver(); else newShot();
        }
        break;
      default:
        k.update(dt); k.updateCollider();
    }
    W.setBall(S.ball);
    W.setKeeper(k);
  }

  FB.Game.init = function () {
    W.init($("scene"));
    Input.init($("trail"), onSwipe);
    loadBest();
    FB.applyLang();

    $("btnPlay").addEventListener("click", startGame);
    $("btnAgain").addEventListener("click", startGame);
    $("btnWall").addEventListener("click", function () { S.wallOn = !S.wallOn; FB.Game.refreshText(); });
    $("btnLang").addEventListener("click", function () { FB.toggleLang(); });

    // фон для меню: стартова сцена з м'ячем
    S.ball.reset(0, 18);
    W.buildWall(0, 18, 0);
    W.placeKicker(0, 18);
    W.aimCamera(0, 18);
    updateHud();

    let last = performance.now();
    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      update(dt);
      W.render();
      Input.draw(now);
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  };
})();
