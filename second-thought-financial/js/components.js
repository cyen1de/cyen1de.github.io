/* ==========================================================================
   Second Thought Financial — Shared Header & Footer Component Loader
   Loads partials/header.html, partials/footer.html, and the AI chat widget
   with depth-aware paths across all pages.
   ========================================================================== */

(function () {
  'use strict';

  function getRootPrefix() {
    var root = document.body.getAttribute('data-root');
    if (root === null || root === '') {
      return '';
    }
    return root.endsWith('/') ? root : root + '/';
  }

  function rewritePaths(container, root) {
    container.querySelectorAll('[data-root-href]').forEach(function (el) {
      el.setAttribute('href', root + el.getAttribute('data-root-href'));
    });

    container.querySelectorAll('[data-root-src]').forEach(function (el) {
      el.setAttribute('src', root + el.getAttribute('data-root-src'));
    });
  }

  function highlightActiveNav(container) {
    var activeKey = document.body.getAttribute('data-nav');
    if (!activeKey) return;

    var activeLink = container.querySelector('.nav-link[data-nav="' + activeKey + '"]');
    if (activeLink) {
      activeLink.setAttribute('aria-current', 'page');
    }
  }

  function loadPartial(targetId, partialPath, root, onLoaded) {
    var target = document.getElementById(targetId);
    if (!target) return Promise.resolve();

    return fetch(root + partialPath)
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Failed to load ' + partialPath + ' (' + response.status + ')');
        }
        return response.text();
      })
      .then(function (html) {
        target.innerHTML = html;
        rewritePaths(target, root);
        if (typeof onLoaded === 'function') {
          onLoaded(target);
        }
      })
      .catch(function (err) {
        console.error(err);
      });
  }

  function setFavicon(root) {
    var iconLink = document.querySelector('link[rel="icon"]');
    if (iconLink) {
      iconLink.href = root + 'assets/images/logos/logo-square-navy.svg';
    }
  }

  function loadChatWidget(root) {
    if (!document.querySelector('link[data-stf-chat-css]')) {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = root + 'css/chat-widget.css?v=5';
      link.setAttribute('data-stf-chat-css', 'true');
      document.head.appendChild(link);
    }
    if (!document.querySelector('script[data-stf-chat-js]')) {
      var script = document.createElement('script');
      script.src = root + 'js/chat-widget.js?v=5';
      script.defer = true;
      script.setAttribute('data-stf-chat-js', 'true');
      document.body.appendChild(script);
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var root = getRootPrefix();
    setFavicon(root);
    loadChatWidget(root);

    Promise.all([
      loadPartial('site-header', 'partials/header.html', root, function (el) {
        highlightActiveNav(el);
        if (typeof window.initSTFNavigation === 'function') {
          window.initSTFNavigation();
        }
      }),
      loadPartial('site-footer', 'partials/footer.html', root, function (el) {
        var yearEl = el.querySelector('#footer-year');
        if (yearEl) {
          yearEl.textContent = String(new Date().getFullYear());
        }
      })
    ]).then(function () {
      document.dispatchEvent(new CustomEvent('stf:partials-loaded'));
    });
  });
})();
