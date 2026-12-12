// =====================================================
//  main.js — точка входу. Запускає гру, коли сторінка завантажилась.
// =====================================================
window.addEventListener("load", function () {
  if (typeof THREE === "undefined") {
    document.body.innerHTML =
      '<p style="color:#fff;padding:24px;font-family:monospace;line-height:1.8">' +
      "Не вдалось завантажити Three.js. Потрібен інтернет (або завантаж three.min.js поруч і підключи його в index.html)." +
      "</p>";
    return;
  }
  FB.Game.init();
});
