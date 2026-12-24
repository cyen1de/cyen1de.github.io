/* ==========================================================================
   Second Thought Financial — Article Utilities (TOC Scroll-Spy & Back-to-Top)
   ========================================================================== */

(function () {
  'use strict';

  function initBackToTop() {
    var btn = document.getElementById('back-to-top');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'back-to-top';
      btn.className = 'back-to-top';
      btn.setAttribute('aria-label', 'Back to top');
      btn.innerHTML = '<span aria-hidden="true">&#8593;</span>';
      document.body.appendChild(btn);
    }

    function updateVisibility() {
      if (window.scrollY > 400) {
        btn.classList.add('is-visible');
      } else {
        btn.classList.remove('is-visible');
      }
    }

    window.addEventListener('scroll', updateVisibility, { passive: true });
    updateVisibility();

    btn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  function initTocScrollSpy() {
    var tocLinks = Array.prototype.slice.call(
      document.querySelectorAll('.article-toc-list a[href^="#"]')
    );
    if (!tocLinks.length) {
      return;
    }

    // Auto-open target <details> accordion when clicked from TOC
    tocLinks.forEach(function (link) {
      link.addEventListener('click', function () {
        var id = link.getAttribute('href').slice(1);
        var target = document.getElementById(id);
        if (target && target.tagName === 'DETAILS') {
          target.open = true;
        }
      });
    });

    if (typeof IntersectionObserver === 'undefined') {
      return;
    }

    var sections = tocLinks
      .map(function (link) {
        var id = link.getAttribute('href').slice(1);
        var el = document.getElementById(id);
        return el ? { link: link, el: el } : null;
      })
      .filter(Boolean);

    if (!sections.length) return;

    function setActive(activeLink) {
      tocLinks.forEach(function (link) {
        link.classList.toggle('is-active', link === activeLink);
      });
    }

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            var match = sections.find(function (item) {
              return item.el === entry.target;
            });
            if (match) {
              setActive(match.link);
            }
          }
        });
      },
      { rootMargin: '-18% 0px -70% 0px', threshold: 0 }
    );

    sections.forEach(function (item) {
      observer.observe(item.el);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initBackToTop();
    initTocScrollSpy();
  });
})();
