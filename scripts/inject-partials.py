#!/usr/bin/env python3
"""Inject shared header and footer partials into all HTML pages at build time."""

from datetime import datetime, timezone
from pathlib import Path
import re

SITE_DIR = Path("second-thought-financial")
PARTIALS_DIR = SITE_DIR / "partials"


def rewrite_partial(html: str, root: str, active_nav: str) -> str:
    def replace_href(match: re.Match) -> str:
        raw = match.group(1)
        target = (root or "./") if raw == "" else f"{root}{raw}"
        return f'data-root-href="{raw}" href="{target}"'

    def replace_src(match: re.Match) -> str:
        raw = match.group(1)
        target = f"{root}{raw}"
        return f'data-root-src="{raw}" src="{target}"'

    result = re.sub(
        r'data-root-href="([^"]*)"\s+href="[^"]*"',
        replace_href,
        html,
    )
    result = re.sub(
        r'data-root-src="([^"]*)"\s+src="[^"]*"',
        replace_src,
        result,
    )

    if active_nav:
        nav_pattern = rf'(<a\b[^>]*class="[^"]*nav-link[^"]*"[^>]*data-nav="{re.escape(active_nav)}"[^>]*)(>)'
        result = re.sub(
            nav_pattern,
            lambda m: m.group(0)
            if "aria-current=" in m.group(1)
            else f'{m.group(1)} aria-current="page"{m.group(2)}',
            result,
            count=1,
        )

    year = str(datetime.now(timezone.utc).year)
    result = re.sub(
        r'(<span id="footer-year">)[^<]*(</span>)',
        rf"\g<1>{year}\g<2>",
        result,
    )
    return result


def main() -> None:
    header_tpl = (PARTIALS_DIR / "header.html").read_text(encoding="utf-8").strip()
    footer_tpl = (PARTIALS_DIR / "footer.html").read_text(encoding="utf-8").strip()

    updated = 0
    for html_file in sorted(SITE_DIR.rglob("*.html")):
        if PARTIALS_DIR in html_file.parents:
            continue

        content = html_file.read_text(encoding="utf-8")
        body_match = re.search(r"<body\b[^>]*>", content)
        if not body_match:
            continue

        body_tag = body_match.group(0)
        root_match = re.search(r'data-root="([^"]*)"', body_tag)
        nav_match = re.search(r'data-nav="([^"]*)"', body_tag)

        root = root_match.group(1) if root_match else ""
        if root and not root.endswith("/"):
            root += "/"
        active_nav = nav_match.group(1) if nav_match else ""

        header_html = rewrite_partial(header_tpl, root, active_nav)
        footer_html = rewrite_partial(footer_tpl, root, active_nav)

        new_content = content.replace(
            '<div id="site-header"></div>',
            f'<div id="site-header">\n{header_html}\n  </div>',
            1,
        )
        new_content = new_content.replace(
            '<div id="site-footer"></div>',
            f'<div id="site-footer">\n{footer_html}\n  </div>',
            1,
        )

        if new_content != content:
            html_file.write_text(new_content, encoding="utf-8")
            updated += 1

    print(f"Injected header and footer partials into {updated} HTML pages.")


if __name__ == "__main__":
    main()
