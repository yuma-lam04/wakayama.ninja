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

    toggle.setAttribute("aria-expanded", "false");
    var navScrollPosition = null;
    var savedBodyTop = "";

    function lockNavScroll() {
      if (navScrollPosition !== null) return;

      navScrollPosition = window.scrollY || window.pageYOffset || 0;
      savedBodyTop = document.body.style.top;
      document.body.style.top = "-" + navScrollPosition + "px";
      document.body.classList.add("nav-open");
    }

    function unlockNavScroll() {
      if (navScrollPosition === null) return;

      var scrollPosition = navScrollPosition;
      navScrollPosition = null;
      document.body.classList.remove("nav-open");
      document.body.style.top = savedBodyTop;
      savedBodyTop = "";
      window.scrollTo(0, scrollPosition);
    }

    function closeNav() {
      if (nav) nav.classList.remove("is-open");
      overlay.classList.remove("is-open");
      unlockNavScroll();
      toggle.classList.remove("is-hidden");
      toggle.setAttribute("aria-expanded", "false");
      toggle.focus();
    }

    function openNav() {
      if (nav) nav.classList.add("is-open");
      overlay.classList.add("is-open");
      lockNavScroll();
      toggle.classList.add("is-hidden");
      toggle.setAttribute("aria-expanded", "true");
      if (close) close.focus();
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

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && overlay.classList.contains("is-open")) {
        closeNav();
      }
    });
  }

  /*
   * setupInfoModal — 情報モーダルの共通開閉ヘルパー
   *
   * options:
   *   modal       — .info-modal 要素(必須)
   *   backdrop    — .info-modal-backdrop 要素(任意)
   *   closeButton — .info-modal-close 要素(任意)
   *   panel       — フォーカス移動先の代替(任意, 既定は closeButton)
   *   onOpen      — open() 実行時に呼ばれるコールバック(任意)
   *
   * 戻り値: { open, close, isOpen }
   *   open(trigger)  — trigger を明示すると閉じた時にそこへフォーカス復帰。
   *                    省略時は呼び出し時点の document.activeElement を記憶。
   */
  function setupInfoModal(options) {
    options = options || {};
    var modal = options.modal;
    if (!modal) return null;

    var backdrop = options.backdrop || modal.querySelector(".info-modal-backdrop");
    var closeButton = options.closeButton || modal.querySelector(".info-modal-close");
    var panel = options.panel || modal.querySelector(".info-modal-panel");
    var focusTarget = closeButton || panel;
    var lastTrigger = null;

    function isOpen() {
      return !modal.classList.contains("hidden");
    }

    function open(trigger) {
      lastTrigger = trigger || document.activeElement;
      if (typeof options.onOpen === "function") {
        options.onOpen();
      }
      modal.classList.remove("hidden");
      document.body.classList.add("modal-open");
      if (focusTarget && typeof focusTarget.focus === "function") {
        if (panel && focusTarget === panel && !panel.hasAttribute("tabindex")) {
          panel.setAttribute("tabindex", "-1");
        }
        focusTarget.focus();
      }
    }

    function close() {
      modal.classList.add("hidden");
      document.body.classList.remove("modal-open");
      if (lastTrigger && typeof lastTrigger.focus === "function") {
        lastTrigger.focus();
      }
      lastTrigger = null;
    }

    if (backdrop) {
      backdrop.addEventListener("click", close);
    }
    if (closeButton) {
      closeButton.addEventListener("click", close);
    }
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && isOpen()) {
        close();
      }
    });

    return { open: open, close: close, isOpen: isOpen };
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
  window.setupInfoModal = setupInfoModal;
})();
