#!/usr/bin/env python3
"""Pre-deploy check for favicon tags, canonical tags, and internal links."""

from pathlib import Path
import re
import sys

SITE_DIR = Path("second-thought-financial").resolve()
PARTIALS_DIR = SITE_DIR / "partials"

HREF_RE = re.compile(r'<a\b[^>]*\bhref="([^"]+)"', re.IGNORECASE)
FAVICON_RE = re.compile(r'<link\b[^>]*\brel="icon"[^>]*>', re.IGNORECASE)
CANONICAL_RE = re.compile(
    r'<link\b[^>]*\brel="canonical"[^>]*\bhref="https://[^"]+"[^>]*>',
    re.IGNORECASE,
)


def is_external(href: str) -> bool:
    lower = href.lower()
    return (
        lower.startswith("http://")
        or lower.startswith("https://")
        or lower.startswith("mailto:")
        or lower.startswith("tel:")
        or lower.startswith("javascript:")
        or lower.startswith("#")
    )


def target_exists(base_dir: Path, raw_href: str) -> bool:
    clean = raw_href.split("#", 1)[0].split("?", 1)[0].strip()
    if not clean:
        return True

    if clean.startswith("/"):
        candidate = (SITE_DIR / clean.lstrip("/")).resolve()
    else:
        candidate = (base_dir / clean).resolve()

    try:
        candidate.relative_to(SITE_DIR)
    except ValueError:
        return False

    if candidate.is_file():
        return True
    if candidate.is_dir() and (candidate / "index.html").is_file():
        return True
    if candidate.suffix == "" and candidate.with_suffix(".html").is_file():
        return True
    return False


def main() -> int:
    errors: list[str] = []
    checked_pages = 0

    for html_file in sorted(SITE_DIR.rglob("*.html")):
        if PARTIALS_DIR in html_file.parents:
            continue

        checked_pages += 1
        rel_path = html_file.relative_to(SITE_DIR)
        content = html_file.read_text(encoding="utf-8")

        if not FAVICON_RE.search(content):
            errors.append(f"{rel_path}: missing favicon link tag")

        if html_file.name != "404.html" and not CANONICAL_RE.search(content):
            errors.append(f"{rel_path}: missing canonical link tag")

        for match in HREF_RE.finditer(content):
            href = match.group(1).strip()
            if is_external(href):
                continue
            if not target_exists(html_file.parent, href):
                errors.append(f"{rel_path}: broken internal link '{href}'")

    if errors:
        print("Pre-deploy check failed:")
        for err in errors:
            print(f"  - {err}")
        return 1

    print(f"Pre-deploy check passed across {checked_pages} HTML pages.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
