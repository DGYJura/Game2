// =====================================================
//  sfx.js — прості звуки через WebAudio (без файлів)
// =====================================================
(function () {
  let ctx = null;

  function ac() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(f, d, type, vol, slide, delay) {
    const a = ac(); if (!a) return;
    const t = a.currentTime + (delay || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d);
    g.gain.setValueAtTime(vol || 0.1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + d + 0.02);
  }

  function noise(d, vol, delay) {
    const a = ac(); if (!a) return;
    const n = Math.floor(a.sampleRate * d);
    const buf = a.createBuffer(1, n, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = a.createBufferSource(); s.buffer = buf;
    const g = a.createGain(); g.gain.value = vol;
    s.connect(g); g.connect(a.destination);
    s.start(a.currentTime + (delay || 0));
  }

  FB.Sfx = {
    unlock: ac,
    kick: function () { tone(160, 0.12, "square", 0.2, 0.4); noise(0.07, 0.18); },
    goal: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.2, "square", 0.12, null, i * 0.09); }); },
    save: function () { tone(220, 0.2, "sawtooth", 0.14, 0.5); noise(0.08, 0.1); },
    post: function () { tone(1200, 0.4, "triangle", 0.22, 0.5); },
    thud: function () { tone(110, 0.12, "square", 0.18, 0.5); },
    miss: function () { tone(300, 0.35, "triangle", 0.1, 0.4); },
    whistle: function () { tone(1900, 0.25, "sine", 0.1); }
  };
})();
