/* ==========================================================================
   Second Thought Financial — Shared Header & Footer Component Loader
   Loads partials/header.html, partials/footer.html, and the AI chat widget
   with depth-aware paths and clean extensionless URLs across all pages.
   ========================================================================== */

(function () {
  'use strict';

  var IS_HTTP = window.location.protocol === 'http:' || window.location.protocol === 'https:';

  function getRootPrefix() {
    var root = document.body.getAttribute('data-root');
    if (root === null || root === '') {
      return '';
    }
    return root.endsWith('/') ? root : root + '/';
  }

  function cleanHref(href) {
    if (!IS_HTTP || !href) return href;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href)) return href;

    var hashSplit = href.split('#');
    var querySplit = hashSplit[0].split('?');
    var path = querySplit[0];
    var query = querySplit.length > 1 ? '?' + querySplit.slice(1).join('?') : '';
    var hash = hashSplit.length > 1 ? '#' + hashSplit.slice(1).join('#') : '';

    if (path === 'index.html') {
      path = './';
    } else if (path.endsWith('/index.html')) {
      path = path.slice(0, -'index.html'.length);
    } else if (path.endsWith('.html')) {
      path = path.slice(0, -'.html'.length);
    } else {
      return href;
    }

    return path + query + hash;
  }

  function cleanAddressBar() {
    if (!IS_HTTP || !window.history || typeof window.history.replaceState !== 'function') return;
    var path = window.location.pathname;
    var cleanPath = path;

    if (path.endsWith('/index.html')) {
      cleanPath = path.slice(0, -'index.html'.length);
    } else if (path.endsWith('.html')) {
      cleanPath = path.slice(0, -'.html'.length);
    }

    if (cleanPath !== path) {
      window.history.replaceState(null, '', cleanPath + window.location.search + window.location.hash);
    }
  }

  function cleanInternalLinks(container) {
    if (!IS_HTTP || !container) return;
    container.querySelectorAll('a[href]').forEach(function (link) {
      var href = link.getAttribute('href');
      var cleaned = cleanHref(href);
      if (cleaned !== href) {
        link.setAttribute('href', cleaned);
      }
    });
  }

  function rewritePaths(container, root) {
    container.querySelectorAll('[data-root-href]').forEach(function (el) {
      var raw = el.getAttribute('data-root-href');
      var target = raw === '' ? (root || './') : root + raw;
      el.setAttribute('href', cleanHref(target));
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
    cleanAddressBar();
    cleanInternalLinks(document);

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
