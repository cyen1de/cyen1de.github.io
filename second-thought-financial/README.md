# Second Thought Financial

Static website for **Second Thought Financial**, a free, personalized financial education and coaching initiative for teenagers and young adults (ages 13–22), founded by Cye Stackhouse.

**Live Preview:** https://cyen1de.github.io/second-thought-financial/

## Architecture

- **Tech stack:** Modular static HTML5, CSS3, and vanilla JavaScript (no frameworks or build step required).
- **Relative paths:** All page links and asset references are depth-aware and relative (`data-root=""` at root, `data-root="../"` in subdirectories) so the site works both under `/second-thought-financial/` on GitHub Pages and at a custom domain root.
- **Shared partials:** `partials/header.html` and `partials/footer.html` are loaded dynamically by `js/components.js`.
- **Accessibility:** Designed for WCAG 2.1 AA compliance (keyboard navigation, skip-to-content link, visible focus states, semantic landmarks, high-contrast color pairings, and `prefers-reduced-motion` support).

## Folder Structure

```text
second-thought-financial/
├── index.html
├── about.html
├── services.html
├── robots.txt
├── sitemap.xml
├── partials/
│   ├── header.html
│   └── footer.html
├── css/
│   ├── tokens.css
│   ├── base.css
│   ├── layout.css
│   └── components.css
├── js/
│   ├── components.js
│   ├── navigation.js
│   └── article.js
├── assets/images/
│   ├── logos/
│   ├── icons/
│   ├── charts/
│   ├── headshots/
│   ├── blog/
│   └── thumbnails/
├── resources/    # Phase 2: Landing page + 9 topic guides
└── blog/         # Phase 3: Landing page + 8 blog posts
```

## Local Preview

Because `js/components.js` fetches `partials/header.html` and `partials/footer.html`, preview the site over a local HTTP server rather than opening `.html` files via `file://`:

```bash
cd second-thought-financial
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.
