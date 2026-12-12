// =====================================================
//  keeper.js — воротар (ШІ). Після удару передбачає, куди прилетить м'яч,
//  чекає час реакції, біжить/пірнає. Рівень гри робить його кращим.
// =====================================================
(function () {
  const C = FB.CONFIG, K = C.keeper, G = C.goal;
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };

  function Keeper() { this.reset(); }

  Keeper.prototype.reset = function () {
    this.x = 0; this.y = 0.975; this.tilt = 0;     // tilt: -1..1 — нахил (стрибок убік)
    this.armed = false; this.wait = 0;
    this.tx = 0; this.ty = 1; this.diveMag = 0; this.dir = 0; this.speed = 5; this.time = 0;
    this.collider = { kind: "keeper", rest: 0.35, minx: -0.5, maxx: 0.5, miny: 0, maxy: 2, minz: -0.15, maxz: 0.65 };
    this.updateCollider();
  };

  Keeper.prototype.trigger = function (ball, level) {
    const p = FB.Physics.predict(ball);
    let tx = 0, ty = 1;
    if (p.ok) { tx = p.x; ty = p.y; }
    const err = Math.max(K.errMin, K.errBase - K.errPerLevel * (level - 1));
    tx += (Math.random() * 2 - 1) * err;
    ty += (Math.random() * 2 - 1) * err * 0.5;
    this.tx = clamp(tx, -G.width / 2 - 0.5, G.width / 2 + 0.5);
    this.ty = clamp(ty, 0.5, 2.3);
    this.wait = Math.max(K.reactMin, K.reactBase - K.reactPerLevel * (level - 1));
    this.speed = Math.min(K.speedMax, K.speedBase + K.speedPerLevel * (level - 1));
    const dx = this.tx - this.x;
    this.dir = dx >= 0 ? 1 : -1;
    this.diveMag = clamp((Math.abs(dx) - 0.7) / 2.2, 0, 1);
    this.armed = true;
  };

  Keeper.prototype.update = function (dt) {
    this.time += dt;
    if (!this.armed) {
      // чекає на удар, злегка погойдується
      this.x = Math.sin(this.time * 1.6) * 0.6;
      this.tilt += (0 - this.tilt) * Math.min(1, dt * 8);
      this.y = 0.975;
      return;
    }
    if (this.wait > 0) { this.wait -= dt; return; }

    const dx = this.tx - this.x;
    const step = this.speed * dt;
    this.x += Math.abs(dx) < step ? dx : Math.sign(dx) * step;

    this.tilt += (this.dir * this.diveMag - this.tilt) * Math.min(1, dt * 7);
    const yT = this.diveMag > 0.3
      ? clamp(this.ty, 0.6, 2.2)
      : 0.975 + Math.max(0, this.ty - 1.7) * 0.8;
    this.y += (yT - this.y) * Math.min(1, dt * 9);
  };

  Keeper.prototype.updateCollider = function () {
    const a = Math.abs(this.tilt);
    const hw = lerp(0.5, 1.15, a);
    const hh = lerp(1.1, 0.5, a);
    const c = this.collider;
    c.minx = this.x - hw; c.maxx = this.x + hw;
    c.miny = this.y - hh; c.maxy = this.y + hh;
  };

  FB.Keeper = Keeper;
})();
