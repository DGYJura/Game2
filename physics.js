// =====================================================
//  physics.js — фізика м'яча: гравітація, опір, підкрутка (ефект Магнуса),
//  відскоки, зіткнення зі штангами/стінкою/воротарем, детектор голу
//  і розрахунок удару (solveShot) за точкою, куди цілиться гравець.
//  Світ: лінія воріт z = 0, м'яч у позитивних z, ворота дивляться в -z.
// =====================================================
(function () {
  const C = FB.CONFIG, P = C.physics, G = C.goal, R = C.ball.radius;

  function Ball() { this.reset(0, 20); }

  Ball.prototype.reset = function (x, z) {
    this.x = x; this.y = R; this.z = z;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.curve = 0;           // бічне прискорення (+ вправо, - вліво)
    this.rotX = 0; this.rotZ = 0;
    this.live = false; this.inGoal = false;
    this.prevZ = z; this.t = 0;
  };

  Ball.prototype.clone = function () {
    const b = new Ball();
    ["x", "y", "z", "vx", "vy", "vz", "curve", "rotX", "rotZ", "live", "inGoal", "prevZ", "t"]
      .forEach(function (k) { b[k] = this[k]; }, this);
    return b;
  };

  Ball.prototype.speed = function () { return Math.hypot(this.vx, this.vy, this.vz); };

  // сфера проти коробки (AABB)
  function collideBox(b, c) {
    const cx = b.x < c.minx ? c.minx : (b.x > c.maxx ? c.maxx : b.x);
    const cy = b.y < c.miny ? c.miny : (b.y > c.maxy ? c.maxy : b.y);
    const cz = b.z < c.minz ? c.minz : (b.z > c.maxz ? c.maxz : b.z);
    const dx = b.x - cx, dy = b.y - cy, dz = b.z - cz;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= R * R) return false;
    let nx, ny, nz, pen;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      nx = dx / d; ny = dy / d; nz = dz / d; pen = R - d;
    } else {
      // центр м'яча всередині коробки — виштовхуємо через найближчу грань
      const faces = [
        [b.x - c.minx, -1, 0, 0], [c.maxx - b.x, 1, 0, 0],
        [b.y - c.miny, 0, -1, 0], [c.maxy - b.y, 0, 1, 0],
        [b.z - c.minz, 0, 0, -1], [c.maxz - b.z, 0, 0, 1]
      ];
      let best = faces[0];
      for (let i = 1; i < faces.length; i++) if (faces[i][0] < best[0]) best = faces[i];
      nx = best[1]; ny = best[2]; nz = best[3]; pen = best[0] + R;
    }
    b.x += nx * pen; b.y += ny * pen; b.z += nz * pen;
    const vn = b.vx * nx + b.vy * ny + b.vz * nz;
    if (vn < 0) {
      const e = c.rest !== undefined ? c.rest : 0.5;
      b.vx -= (1 + e) * vn * nx;
      b.vy -= (1 + e) * vn * ny;
      b.vz -= (1 + e) * vn * nz;
      b.curve *= 0.4;
    }
    return true;
  }

  Ball.prototype.constrainNet = function () {
    if (this.z - R < -G.depth) {
      this.z = -G.depth + R;
      if (this.vz < 0) { this.vz *= -0.12; this.vx *= 0.4; this.vy *= 0.4; }
    }
    const lim = G.width / 2 - 0.02;
    if (this.x > lim) { this.x = lim; if (this.vx > 0) this.vx *= -0.15; }
    if (this.x < -lim) { this.x = -lim; if (this.vx < 0) this.vx *= -0.15; }
    if (this.y > G.height - R) { this.y = G.height - R; if (this.vy > 0) this.vy *= -0.15; }
    this.curve = 0;
  };

  // cols — масив коробок-колайдерів, cb(kind, collider) — подія зіткнення
  Ball.prototype.step = function (dt, cols, cb) {
    const wasIn = this.inGoal;
    this.prevZ = this.z; this.t += dt;
    const air = this.y > R + 0.02;

    // опір повітря
    const sp = this.speed();
    if (sp > 0.001) {
      const k = P.drag * sp * dt;
      this.vx -= this.vx * k; this.vy -= this.vy * k; this.vz -= this.vz * k;
    }
    // підкрутка: бічна сила перпендикулярно до напрямку польоту
    if (this.curve !== 0) {
      const h = Math.hypot(this.vx, this.vz);
      if (h > 1) {
        const hx = this.vx / h, hz = this.vz / h;
        const f = this.curve * (air ? 1 : 0.2) * Math.min(1, h / 8);
        this.vx += -hz * f * dt;
        this.vz += hx * f * dt;
      }
    }
    this.vy -= P.gravity * dt;

    this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt;

    // земля
    if (this.y < R) {
      this.y = R;
      if (this.vy < -1.0) {
        this.vy = -this.vy * P.restitution;
        this.vx *= 0.9; this.vz *= 0.9; this.curve *= 0.6;
      } else if (this.vy < 0) {
        this.vy = 0;
      }
    }
    if (this.y <= R + 0.0001 && this.vy === 0) {
      const f = Math.exp(-P.rollFriction * dt);
      this.vx *= f; this.vz *= f; this.curve *= 0.97;
    }

    // обертання (для візуалу)
    this.rotX += this.vz * dt / R;
    this.rotZ -= this.vx * dt / R;

    // зіткнення
    for (let i = 0; i < cols.length; i++) {
      if (collideBox(this, cols[i]) && cb) cb(cols[i].kind, cols[i]);
    }

    // гол / сітка
    if (wasIn) {
      this.constrainNet();
    } else if (this.prevZ > 0 && this.z <= 0 && Math.abs(this.x) < G.width / 2 && this.y < G.height) {
      this.inGoal = true;
      if (cb) cb("goal", null);
    }
  };

  // Куди прилетить м'яч на лінії воріт (без колізій) — для воротаря і розрахунку удару
  function predict(ball) {
    const b = ball.clone();
    let t = 0;
    while (t < 4) {
      b.step(P.step, [], null);
      t += P.step;
      if (b.z <= 0) return { ok: true, x: b.x, y: b.y, t: t };
    }
    return { ok: false };
  }

  // Знаходимо початкову швидкість, щоб м'яч з урахуванням підкрутки,
  // гравітації та опору прийшов у точку (tx, ty) на лінії воріт.
  function solveShot(x0, z0, tx, ty, hv, curve) {
    const b = new Ball();
    const t0 = z0 / hv;
    let vx = (tx - x0) / t0;
    let vy = (ty - R + 0.5 * P.gravity * t0 * t0) / t0;
    for (let i = 0; i < 7; i++) {
      b.reset(x0, z0);
      b.vx = vx; b.vy = vy; b.vz = -hv; b.curve = curve; b.live = true;
      const p = predict(b);
      if (!p.ok) break;
      vx += (tx - p.x) / p.t;
      vy += (ty - p.y) / p.t;
    }
    vy = Math.max(-2, Math.min(vy, 14));
    return { vx: vx, vy: vy, vz: -hv };
  }

  FB.Physics = { Ball: Ball, predict: predict, solveShot: solveShot };
})();
