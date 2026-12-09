// Mobile menu toggle.
(function () {
  var burger = document.querySelector(".burger");
  var menu = document.querySelector(".mobile-menu");
  if (!burger || !menu) return;
  burger.addEventListener("click", function () {
    var open = menu.classList.toggle("open");
    burger.setAttribute("aria-expanded", open ? "true" : "false");
  });
  menu.addEventListener("click", function (e) {
    if (e.target.tagName === "A") menu.classList.remove("open");
  });
})();
