// =====================================================
//  config.js — ВСІ налаштування гри в одному місці
//  Хочеш легшу/складнішу гру — міняй числа тут.
// =====================================================
window.FB = window.FB || {};

FB.CONFIG = {
  // Ворота (метри). Позиція: лінія воріт на z = 0, центр x = 0.
  goal: { width: 8, height: 2.6, post: 0.25, depth: 2.4 },

  // М'яч (радіус для фізики, voxel — розмір кубика, з яких він складений)
  ball: { radius: 0.25, voxel: 0.1667 },

  // Раунд
  round: { shots: 5, levelEvery: 2, maxLevel: 8 },

  // Де випадково ставиться м'яч (x — вбік, z — відстань до воріт)
  spot: { distMin: 15, distMax: 23, xMin: -10, xMax: 10 },

  // Стінка
  wall: { dist: 9.15, spacing: 0.75, half: 0.4, height: 1.95 },

  // Фізика
  physics: {
    gravity: 9.8,
    drag: 0.003,          // опір повітря
    restitution: 0.55,    // відскок від землі
    rollFriction: 1.3,    // гальмування на траві
    step: 1 / 120,        // крок симуляції
    maxFlight: 6          // максимум секунд польоту
  },

  // Жест (довжини в частках висоти екрана, швидкість — екранів за секунду)
  swipe: {
    minLenFrac: 0.12,
    minSpeed: 0.9,        // повільніше — слабкий удар
    maxSpeed: 4.2,        // швидше — максимальна сила
    curveMax: 0.4,        // вигин лінії для максимальної підкрутки
    curveDead: 0.04,      // дрібне тремтіння руки ігнорується
    curveForce: 26,       // бічне прискорення м'яча при повній підкрутці (м/с²)
    trailLifeMs: 450
  },

  // Горизонтальна швидкість м'яча (м/с) від слабкого до сильного удару
  power: { min: 15, max: 31 },

  // Воротар: рівень гри робить його швидшим і точнішим
  keeper: {
    speedBase: 4.2, speedPerLevel: 0.6, speedMax: 9,
    reactBase: 0.34, reactPerLevel: 0.025, reactMin: 0.14,
    errBase: 1.7, errPerLevel: 0.2, errMin: 0.15
  },

  colors: {
    sky: '#8fd3ff',
    grassA: '#3f9d3b', grassB: '#49ab44', dirt: '#2f7d2c',
    white: '#f4f4f4',
    kickShirt: '#ffd500', kickShorts: '#0057b7', kickSocks: '#ffd500',
    wallShirt: '#d93a3a', wallShorts: '#ffffff', wallSocks: '#d93a3a',
    keeperShirt: '#2fb84f', keeperShorts: '#1f1f1f', keeperSocks: '#1f1f1f', gloves: '#ff7a1a',
    skin: '#f1c27d', hair: '#4a2f1b'
  }
};
