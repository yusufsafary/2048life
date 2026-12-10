// Store badges are coming-soon placeholders: clicks go nowhere.
(function () {
  document.querySelectorAll(".store-badge").forEach(function (badge) {
    badge.addEventListener("click", function (e) { e.preventDefault(); });
  });
})();

// Living collage video: reduced motion means poster only, no playback.
(function () {
  var video = document.querySelector(".collage-frame video");
  if (!video) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    video.removeAttribute("autoplay");
    video.pause();
    var src = video.querySelector("source");
    if (src) src.remove();
    video.load();
  }
})();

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
  var targets = document.querySelectorAll(".card, .step, .ladder-row, details, .art-band, .game-shell, .score-box, .rail-card, .app-panel, .collage-panel");
  if (!targets.length) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        var el = entry.target;
        el.classList.add("in");
        io.unobserve(el);
        // Once revealed, drop reveal classes and inline delay so a card's
        // own hover transitions run at natural speed.
        setTimeout(function () {
          el.classList.remove("rv", "in");
          el.style.transitionDelay = "";
        }, 900);
      }
    });
  }, { threshold: 0.12 });
  targets.forEach(function (el, i) {
    el.classList.add("rv");
    el.style.transitionDelay = (i % 4) * 60 + "ms";
    io.observe(el);
  });
})();
