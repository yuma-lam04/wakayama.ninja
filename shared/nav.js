(function () {
  "use strict";

  function onReady(callback) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", callback, { once: true });
    } else {
      callback();
    }
  }

  function initGlobalNav() {
    var nav = document.getElementById("globalNav");
    var toggle = document.getElementById("navToggle");
    var overlay = document.getElementById("navOverlay");
    var close = document.getElementById("navClose");

    if (!toggle || !overlay) return;
    if (overlay.dataset.navBound === "true") return;
    overlay.dataset.navBound = "true";

    function closeNav() {
      if (nav) nav.classList.remove("is-open");
      overlay.classList.remove("is-open");
      toggle.classList.remove("is-hidden");
    }

    function openNav() {
      if (nav) nav.classList.add("is-open");
      overlay.classList.add("is-open");
      toggle.classList.add("is-hidden");
    }

    toggle.addEventListener("click", openNav);

    if (close) {
      close.addEventListener("click", closeNav);
    }

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) {
        closeNav();
      }
    });
  }

  function initFooterYear() {
    var el = document.getElementById("footerYear");
    if (el) {
      el.textContent = String(new Date().getFullYear());
    }
  }

  onReady(initGlobalNav);
  onReady(initFooterYear);
  window.onReady = onReady;
  window.initGlobalNav = initGlobalNav;
})();
