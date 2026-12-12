// =====================================================
//  i18n.js — тексти гри (українська / англійська)
// =====================================================
(function () {
  const D = {
    uk: {
      title: "БЛОЧНИЙ ФУТБОЛ",
      subtitle: "Штрафні удари",
      how1: "Проведи пальцем або мишкою від м'яча вгору — твоя лінія і є траєкторією удару!",
      how2: "Швидший порух = сильніший удар.",
      how3: "Зігни лінію — м'яч підкрутиться і обійде стінку.",
      play: "ГРАТИ",
      wallOn: "Стінка: ТАК",
      wallOff: "Стінка: НІ",
      again: "ЩЕ РАЗ",
      score: "ОЧКИ",
      shotsLbl: "УДАРИ",
      level: "РІВЕНЬ",
      best: "РЕКОРД",
      hint: "Проведи лінію вгору до воріт. Швидко = сильно. Вигин = підкрутка!",
      tooShort: "Проведи довшу лінію!",
      wrongDir: "Веди лінію вгору, до воріт!",
      power: "Сила: {p}%",
      goal: "ГОЛ!",
      saved: "ВОРОТАР ВІДБИВ!",
      wall: "СТІНКА!",
      post: "ШТАНГА!",
      miss: "МИМО!",
      bonusCorner: "Куток! +50",
      bonusTop: "ДЕВ'ЯТКА! +100",
      bonusCurve: "Підкрутка! +30",
      levelUp: "Рівень {l}! Воротар став сильнішим",
      overTitle: "КІНЕЦЬ РАУНДУ",
      overGoals: "Голів: {g} / {n}",
      overScore: "Очки: {p}",
      newBest: "НОВИЙ РЕКОРД!",
      overBest: "Рекорд: {b}",
      langBtn: "EN"
    },
    en: {
      title: "BLOCKY FOOTBALL",
      subtitle: "Free kicks",
      how1: "Swipe or drag from the ball upwards — your line IS the kick trajectory!",
      how2: "Faster swipe = harder kick.",
      how3: "Bend the line — the ball curves around the wall.",
      play: "PLAY",
      wallOn: "Wall: ON",
      wallOff: "Wall: OFF",
      again: "AGAIN",
      score: "SCORE",
      shotsLbl: "SHOTS",
      level: "LEVEL",
      best: "BEST",
      hint: "Swipe up towards the goal. Fast = power. Bend = curve!",
      tooShort: "Draw a longer line!",
      wrongDir: "Swipe upwards, towards the goal!",
      power: "Power: {p}%",
      goal: "GOAL!",
      saved: "SAVED!",
      wall: "BLOCKED!",
      post: "POST!",
      miss: "MISS!",
      bonusCorner: "Corner! +50",
      bonusTop: "TOP BIN! +100",
      bonusCurve: "Curler! +30",
      levelUp: "Level {l}! The keeper got better",
      overTitle: "ROUND OVER",
      overGoals: "Goals: {g} / {n}",
      overScore: "Score: {p}",
      newBest: "NEW RECORD!",
      overBest: "Best: {b}",
      langBtn: "UA"
    }
  };

  let lang = "uk";
  try { lang = localStorage.getItem("fb_lang") || "uk"; } catch (e) {}

  FB.t = function (key, vars) {
    let s = (D[lang] && D[lang][key]) || D.en[key] || key;
    if (vars) for (const k in vars) s = s.replace("{" + k + "}", vars[k]);
    return s;
  };

  FB.applyLang = function () {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      el.textContent = FB.t(el.getAttribute("data-i18n"));
    });
    if (FB.Game && FB.Game.refreshText) FB.Game.refreshText();
  };

  FB.toggleLang = function () {
    lang = lang === "uk" ? "en" : "uk";
    try { localStorage.setItem("fb_lang", lang); } catch (e) {}
    FB.applyLang();
  };
})();
