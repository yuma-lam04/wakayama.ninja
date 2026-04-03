(function () {
  "use strict";

  function initGlobalNav() {
    var toggle = document.getElementById("navToggle");
    var overlay = document.getElementById("navOverlay");
    var close = document.getElementById("navClose");

    if (!toggle || !overlay) return;

    toggle.addEventListener("click", function () {
      overlay.classList.add("is-open");
      toggle.classList.add("is-hidden");
    });

    close.addEventListener("click", function () {
      overlay.classList.remove("is-open");
      toggle.classList.remove("is-hidden");
    });

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) {
        overlay.classList.remove("is-open");
        toggle.classList.remove("is-hidden");
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGlobalNav);
  } else {
    initGlobalNav();
  }
})();
