/* ==========================================================================
   Second Thought Financial — Accessible Mobile Navigation Controller
   ========================================================================== */

(function () {
  'use strict';

  function initSTFNavigation() {
    var toggle = document.getElementById('menu-toggle');
    var nav = document.getElementById('primary-nav');

    if (!toggle || !nav || toggle.dataset.bound === 'true') {
      return;
    }

    toggle.dataset.bound = 'true';

    function closeMenu(returnFocus) {
      toggle.setAttribute('aria-expanded', 'false');
      nav.classList.remove('is-open');
      if (returnFocus) {
        toggle.focus();
      }
    }

    toggle.addEventListener('click', function () {
      var expanded = toggle.getAttribute('aria-expanded') === 'true';
      if (expanded) {
        closeMenu(false);
      } else {
        toggle.setAttribute('aria-expanded', 'true');
        nav.classList.add('is-open');
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && nav.classList.contains('is-open')) {
        closeMenu(true);
      }
    });

    document.addEventListener('click', function (event) {
      if (
        nav.classList.contains('is-open') &&
        !nav.contains(event.target) &&
        !toggle.contains(event.target)
      ) {
        closeMenu(false);
      }
    });

    nav.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        closeMenu(false);
      });
    });
  }

  window.initSTFNavigation = initSTFNavigation;
  document.addEventListener('DOMContentLoaded', initSTFNavigation);
})();
