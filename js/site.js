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

// Scroll reveal: blocks rise in as a page scrolls. Runs only with JS and
// IntersectionObserver, so no-JS visits still see everything.
(function () {
  if (!("IntersectionObserver" in window)) return;
  var targets = document.querySelectorAll(".card, .step, .ladder-row, details, .art-band, .game-shell, .score-box");
  if (!targets.length) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  targets.forEach(function (el, i) {
    el.classList.add("rv");
    el.style.transitionDelay = (i % 4) * 60 + "ms";
    io.observe(el);
  });
})();
