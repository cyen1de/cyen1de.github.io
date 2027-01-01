/* ==========================================================================
   Second Thought Financial — Article Utilities (TOC Scroll-Spy, Back-to-Top,
   & Automatic Per-Page Last-Updated Dates for Resources & Blog Posts)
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

    var longDisplay = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    }).format(date);

    return {
      iso: values.year + '-' + values.month + '-' + values.day,
      shortDisplay: values.month + '/' + values.day + '/' + values.year.slice(-2),
      longDisplay: longDisplay
    };
  }

  function getPageFilename(sectionName) {
    var segments = window.location.pathname.split('/').filter(Boolean);
    var segment = (segments.pop() || '').trim();
    if (!segment || segment === 'index.html' || segment === sectionName) {
      return null;
    }
    return segment.endsWith('.html') ? segment : segment + '.html';
  }

  function fetchFileLastCommit(repoPath, cacheKey, onFormatted) {
    var cacheTtlMs = 10 * 60 * 1000;

    try {
      var cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        var cached = JSON.parse(cachedRaw);
        if (
          cached &&
          cached.iso &&
          cached.shortDisplay &&
          cached.longDisplay &&
          Date.now() - cached.savedAt < cacheTtlMs
        ) {
          onFormatted(cached);
          return;
        }
      }
    } catch (e) {
      // Ignore storage access errors
    }

    var apiUrl =
      'https://api.github.com/repos/cyen1de/cyen1de.github.io/commits?path=' +
      encodeURIComponent(repoPath) +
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

        onFormatted(formatted);

        try {
          sessionStorage.setItem(
            cacheKey,
            JSON.stringify({
              iso: formatted.iso,
              shortDisplay: formatted.shortDisplay,
              longDisplay: formatted.longDisplay,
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

  function initResourceLastUpdated() {
    if (document.body.getAttribute('data-nav') !== 'resources') {
      return;
    }

    var timeEl = document.querySelector('.last-updated-date');
    if (!timeEl) {
      return;
    }

    var filename = getPageFilename('resources');
    if (!filename) {
      return;
    }

    var repoPath = 'second-thought-financial/resources/' + filename;
    var cacheKey = 'stf_resource_updated_' + filename;

    fetchFileLastCommit(repoPath, cacheKey, function (formatted) {
      timeEl.setAttribute('datetime', formatted.iso);
      timeEl.textContent = formatted.shortDisplay;
    });
  }

  function initBlogLastUpdated() {
    if (document.body.getAttribute('data-nav') !== 'blog') {
      return;
    }

    var datesEl = document.querySelector('.article-meta--byline .article-byline-dates');
    if (!datesEl) {
      return;
    }

    var filename = getPageFilename('blog');
    if (!filename) {
      return;
    }

    var firstSpan = datesEl.firstElementChild;
    var publishedTimeEl = firstSpan ? firstSpan.querySelector('time') : null;
    var publishedIso = publishedTimeEl ? (publishedTimeEl.getAttribute('datetime') || '').trim() : '';

    var repoPath = 'second-thought-financial/blog/' + filename;
    var cacheKey = 'stf_blog_updated_' + filename;

    fetchFileLastCommit(repoPath, cacheKey, function (formatted) {
      if (publishedIso && formatted.iso <= publishedIso) {
        return;
      }

      var updatedWrap = datesEl.querySelector('.article-byline-updated');
      var updatedTimeEl = updatedWrap ? updatedWrap.querySelector('time') : null;

      if (!updatedTimeEl) {
        var sep = document.createElement('span');
        sep.className = 'article-meta-sep';
        sep.setAttribute('aria-hidden', 'true');

        updatedWrap = document.createElement('span');
        updatedWrap.className = 'article-byline-updated';

        var desktopLabel = document.createElement('span');
        desktopLabel.className = 'updated-label-desktop';
        desktopLabel.textContent = 'Updated';

        var mobileLabel = document.createElement('span');
        mobileLabel.className = 'updated-label-mobile';
        mobileLabel.textContent = 'Last updated';

        updatedTimeEl = document.createElement('time');

        updatedWrap.appendChild(desktopLabel);
        updatedWrap.appendChild(mobileLabel);
        updatedWrap.appendChild(document.createTextNode(' '));
        updatedWrap.appendChild(updatedTimeEl);

        datesEl.appendChild(sep);
        datesEl.appendChild(updatedWrap);
      }

      updatedTimeEl.setAttribute('datetime', formatted.iso);
      updatedTimeEl.textContent = formatted.longDisplay;
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    initBackToTop();
    initTocScrollSpy();
    initResourceLastUpdated();
    initBlogLastUpdated();
  });
})();
