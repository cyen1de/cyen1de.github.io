/**
 * Second Thought Financial - Dynamic Blog Topic Filter
 * Scans all .blog-card elements on the page, extracts unique topic categories
 * from data-category or .category-pill, sorts them alphabetically, populates
 * the "Filter by Topic" dropdown, and filters visible cards on change.
 */
(function () {
  'use strict';

  function initBlogFilter() {
    var select = document.getElementById('blog-topic-filter');
    var countEl = document.getElementById('blog-filter-count');
    var cards = Array.prototype.slice.call(document.querySelectorAll('.blog-card'));

    if (!select || cards.length === 0) {
      return;
    }

    function getCardCategory(card) {
      var dataCat = card.getAttribute('data-category');
      if (dataCat && dataCat.trim()) {
        return dataCat.trim();
      }
      var pill = card.querySelector('.category-pill');
      return pill ? pill.textContent.trim() : '';
    }

    // Collect unique non-empty categories and sort alphabetically
    var categorySet = {};
    cards.forEach(function (card) {
      var category = getCardCategory(card);
      if (category) {
        categorySet[category] = true;
      }
    });

    var categories = Object.keys(categorySet).sort(function (a, b) {
      return a.localeCompare(b, undefined, { sensitivity: 'base' });
    });

    // Clear any non-default options before populating
    while (select.options.length > 1) {
      select.remove(1);
    }

    // Populate dropdown options dynamically (preserving the default "All Topics" option)
    categories.forEach(function (category) {
      var option = document.createElement('option');
      option.value = category;
      option.textContent = category;
      select.appendChild(option);
    });

    function applyFilter(selectedCategory) {
      var visibleCount = 0;

      cards.forEach(function (card) {
        var cardCategory = getCardCategory(card);
        var isMatch = selectedCategory === 'all' || cardCategory === selectedCategory;
        card.hidden = !isMatch;
        card.style.display = isMatch ? '' : 'none';
        card.setAttribute('aria-hidden', isMatch ? 'false' : 'true');
        if (isMatch) {
          visibleCount += 1;
        }
      });

      if (countEl) {
        var noun = visibleCount === 1 ? 'article' : 'articles';
        if (selectedCategory === 'all') {
          countEl.textContent = 'Showing all ' + visibleCount + ' ' + noun;
        } else {
          countEl.textContent = 'Showing ' + visibleCount + ' ' + noun + ' in ' + selectedCategory;
        }
      }
    }

    select.addEventListener('change', function () {
      applyFilter(select.value);
    });

    // Support optional ?topic= query parameter if linked directly
    try {
      var params = new URLSearchParams(window.location.search);
      var initialTopic = params.get('topic');
      if (initialTopic && categorySet[initialTopic]) {
        select.value = initialTopic;
      }
    } catch (e) {
      // Ignore if URLSearchParams is unavailable
    }

    applyFilter(select.value);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBlogFilter);
  } else {
    initBlogFilter();
  }
})();
