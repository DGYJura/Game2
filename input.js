// =====================================================
//  input.js — малювання лінії пальцем/мишкою і перетворення її в параметри удару:
//   • кінець лінії  -> куди цілимося (визначається в game.js через камеру)
//   • швидкість руху -> сила удару
//   • вигин лінії    -> підкрутка
//  Лінія малюється пікселями-кубиками на окремому canvas.
// =====================================================
(function () {
  const S = FB.CONFIG.swipe;
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const I = { pts: [], dragging: false, enabled: false, releaseT: 0, onSwipe: null };

  function resize() {
    I.canvas.width = window.innerWidth;
    I.canvas.height = window.innerHeight;
  }

  function evaluate() {
    const pts = I.pts;
    if (pts.length < 2) return { error: "short" };
    const h = window.innerHeight;
    const p0 = pts[0], p1 = pts[pts.length - 1];
    const cx = p1.x - p0.x, cy = p1.y - p0.y;
    const L = Math.hypot(cx, cy);
    if (L < S.minLenFrac * h) return { error: "short" };
    if (cy > -0.06 * h) return { error: "dir" };

    // швидкість: по всій лінії і найшвидший відрізок за ~120 мс
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    const dur = Math.max(0.03, (p1.t - p0.t) / 1000);
    let speed = L / dur / h;
    let j = 0;
    for (let i = 1; i < pts.length; i++) {
      while (j < i && pts[i].t - pts[j].t > 120) j++;
      const dt = (pts[i].t - pts[j].t) / 1000;
      if (dt >= 0.04) {
        const v = (cum[i] - cum[j]) / dt / h;
        if (v * 0.95 > speed) speed = v * 0.95;
      }
    }
    const power = clamp((speed - S.minSpeed) / (S.maxSpeed - S.minSpeed), 0, 1);

    // вигин: найбільше відхилення від прямої (старт -> кінець)
    let best = 0;
    for (let i = 0; i < pts.length; i++) {
      const cross = (cx * (pts[i].y - p0.y) - cy * (pts[i].x - p0.x)) / L;
      if (Math.abs(cross) > Math.abs(best)) best = cross;
    }
    const ratio = best / L;               // > 0: лінія прогнута вправо
    let norm = 0;
    if (Math.abs(ratio) > S.curveDead) {
      norm = Math.sign(ratio) * clamp((Math.abs(ratio) - S.curveDead) / (S.curveMax - S.curveDead), 0, 1);
    }
    // лінія прогнута вправо -> м'яч стартує вправо і закручується вліво
    return { endX: p1.x, endY: p1.y, power: power, curve: -norm, speed: speed };
  }

  function down(e) {
    if (!I.enabled) return;
    if (e.clientY < window.innerHeight * 0.3) return;
    e.preventDefault();
    try { I.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    I.dragging = true;
    I.pts = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
  }
  function move(e) {
    if (!I.dragging) return;
    e.preventDefault();
    I.pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (I.pts.length > 500) I.pts.shift();
  }
  function up(e) {
    if (!I.dragging) return;
    I.dragging = false;
    I.pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    I.releaseT = performance.now();
    const res = evaluate();
    if (I.onSwipe) I.onSwipe(res);
  }

  I.init = function (canvas, cb) {
    I.canvas = canvas; I.ctx = canvas.getContext("2d"); I.onSwipe = cb;
    resize();
    window.addEventListener("resize", resize);
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  };

  I.clear = function () { I.pts = []; I.dragging = false; };

  // малюємо лінію з квадратних "пікселів"
  I.draw = function (now) {
    const ctx = I.ctx;
    ctx.clearRect(0, 0, I.canvas.width, I.canvas.height);
    const pts = I.pts;
    if (!pts.length) return;
    let alpha = 1;
    if (!I.dragging) {
      alpha = 1 - (now - I.releaseT) / S.trailLifeMs;
      if (alpha <= 0) { I.pts = []; return; }
    }
    const cell = Math.max(8, Math.round(window.innerHeight / 64));
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(0,0,0,0.55)";
    const seen = {}, n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[i];
      const dist = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(dist / (cell * 0.5)));
      for (let s = 1; s <= steps; s++) {
        const x = a.x + (b.x - a.x) * s / steps, y = a.y + (b.y - a.y) * s / steps;
        const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
        const key = gx + "," + gy;
        if (seen[key]) continue;
        seen[key] = true;
        const f = i / n;
        ctx.fillStyle = "rgb(255," + Math.round(150 + 105 * f) + "," + Math.round(40 + 215 * f) + ")";
        ctx.fillRect(gx * cell, gy * cell, cell, cell);
        ctx.strokeRect(gx * cell, gy * cell, cell, cell);
      }
    }
    ctx.globalAlpha = 1;
  };

  FB.Input = I;
})();
