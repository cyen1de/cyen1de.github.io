/* ==========================================================================
   Second Thought Financial — Article Utilities (TOC Scroll-Spy, Back-to-Top,
   & Automatic Resource Last-Updated Dates)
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

  function formatEasternDate(isoTimestamp) {
    var date = new Date(isoTimestamp);
    if (isNaN(date.getTime())) {
      return null;
    }

    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);

    var values = {};
    parts.forEach(function (part) {
      values[part.type] = part.value;
    });

    return {
      iso: values.year + '-' + values.month + '-' + values.day,
      display: values.month + '/' + values.day + '/' + values.year.slice(-2)
    };
  }

  function initResourceLastUpdated() {
    if (document.body.getAttribute('data-nav') !== 'resources') {
      return;
    }

    var timeEl = document.querySelector('.last-updated-date');
    if (!timeEl) {
      return;
    }

    var segment = (window.location.pathname.split('/').pop() || '').trim();
    if (!segment || segment === 'index.html') {
      return;
    }
    var filename = segment.endsWith('.html') ? segment : segment + '.html';

    var cacheKey = 'stf_resource_updated_' + filename;
    var cacheTtlMs = 10 * 60 * 1000;

    function applyDate(formatted) {
      if (!formatted) return;
      timeEl.setAttribute('datetime', formatted.iso);
      timeEl.textContent = formatted.display;
    }

    try {
      var cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        var cached = JSON.parse(cachedRaw);
        if (cached && cached.iso && cached.display && Date.now() - cached.savedAt < cacheTtlMs) {
          applyDate(cached);
          return;
        }
      }
    } catch (e) {
      // Ignore storage access errors
    }

    var repoPath = 'second-thought-financial/resources/' + encodeURIComponent(filename);
    var apiUrl =
      'https://api.github.com/repos/cyen1de/cyen1de.github.io/commits?path=' +
      repoPath +
      '&per_page=1';

    fetch(apiUrl, { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (commits) {
        if (!Array.isArray(commits) || !commits.length) return;
        var commit = commits[0].commit;
        var timestamp =
          (commit && commit.committer && commit.committer.date) ||
          (commit && commit.author && commit.author.date);
        if (!timestamp) return;

        var formatted = formatEasternDate(timestamp);
        if (!formatted) return;

        applyDate(formatted);

        try {
          sessionStorage.setItem(
            cacheKey,
            JSON.stringify({
              iso: formatted.iso,
              display: formatted.display,
              savedAt: Date.now()
            })
          );
        } catch (e) {
          // Ignore storage write errors
        }
      })
      .catch(function () {
        // Keep static HTML date as fallback
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initBackToTop();
    initTocScrollSpy();
    initResourceLastUpdated();
  });
})();
