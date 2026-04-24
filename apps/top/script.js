(function () {
  "use strict";

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGlobalNav);
  } else {
    initGlobalNav();
  }
})();
