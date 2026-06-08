#!/usr/bin/env python3
"""
Scrapling-based Instagram reel resolver.
Replaces the fragile raw HTML fetch fallback with a stealthy browser-based approach.

Usage:  python3 scrapling_resolve.py <instagram_reel_url>
Output: JSON on stdout — {videoUrl, thumbnail, username, views, likes, comments}
        or {"error": "<reason>"} on failure / when Scrapling is not installed.

Setup:
    pip install scrapling
    scrapling install   # installs Playwright + Chromium (needed for DynamicFetcher)
"""

import sys
import json
import re
from typing import Optional


# ── helpers ────────────────────────────────────────────────────────────────────

def get_html(page) -> str:
    """Get HTML content from a Scrapling response, trying all known attributes."""
    for attr in ("html_content", "text", "body"):
        try:
            val = getattr(page, attr, None)
            if val and len(val) > 100:
                return val if isinstance(val, str) else val.decode("utf-8", errors="replace")
        except Exception:
            pass
    return ""


def extract_from_html(html: str) -> Optional[dict]:
    """Extract Instagram reel metadata from page HTML.

    Instagram embeds JSON data in the page with forward-slashes escaped as \\/.
    We try several patterns in priority order.
    """
    video_url = None

    # 1. video_versions array (Instagram's internal JSON, slashes escaped as \\/)
    m = re.search(r'"video_versions":\[.*?"url":"(https:\\/\\/[^"]+\.mp4[^"]*)"', html, re.DOTALL)
    if m:
        video_url = m.group(1).replace("\\/", "/")

    # 2. video_url field (older Instagram embed format)
    if not video_url:
        m = re.search(r'"video_url"\s*:\s*"(https:[^"]+)"', html)
        if m:
            video_url = m.group(1).replace("\\/", "/")

    # 3. contentUrl (JSON-LD / Schema.org)
    if not video_url:
        m = re.search(r'"contentUrl"\s*:\s*"(https:[^"]+\.mp4[^"]*)"', html)
        if m:
            video_url = m.group(1).replace("\\/", "/")

    # 4. og:video meta tag (legacy, sometimes still present)
    if not video_url:
        m = re.search(r'<meta\s+property="og:video(?::secure_url)?"\s+content="([^"]+)"', html)
        if m:
            video_url = m.group(1).replace("&amp;", "&")

    if not video_url:
        return None

    video_url = video_url.replace("\\u0026", "&").replace("&amp;", "&")

    username = "unknown"
    m = re.search(r'"username"\s*:\s*"([^"]+)"', html)
    if m:
        username = m.group(1)

    thumbnail = ""
    m = re.search(r'<meta\s+property="og:image"\s+content="([^"]+)"', html)
    if m:
        thumbnail = m.group(1).replace("&amp;", "&")
    if not thumbnail:
        # Try image_versions2 in JSON
        m = re.search(r'"image_versions2":\{.*?"url":"(https:\\/\\/[^"]+)"', html, re.DOTALL)
        if m:
            thumbnail = m.group(1).replace("\\/", "/")

    def _int(pattern):
        m = re.search(pattern, html)
        return int(m.group(1)) if m else 0

    return {
        "videoUrl": video_url,
        "thumbnail": thumbnail,
        "username": username,
        "views": _int(r'"play_count"\s*:\s*(\d+)') or _int(r'"ig_play_count"\s*:\s*(\d+)'),
        "likes": _int(r'"like_count"\s*:\s*(\d+)'),
        "comments": _int(r'"comment_count"\s*:\s*(\d+)'),
    }


# ── fetchers ───────────────────────────────────────────────────────────────────

def try_stealthy(url: str) -> Optional[dict]:
    from scrapling.fetchers import StealthyFetcher

    fetcher = StealthyFetcher()
    page = fetcher.fetch(url, stealthy_headers=True, follow_redirects=True)

    if not page or page.status not in (200, 301, 302):
        return None

    return extract_from_html(get_html(page))


def try_dynamic(url: str) -> Optional[dict]:
    from scrapling.fetchers import DynamicFetcher

    captured: dict = {}

    def on_response(response):
        # Intercept Instagram's private media/info API that the page calls internally
        if "/media/" in response.url and "/info/" in response.url:
            try:
                data = response.json()
                items = data.get("items", [])
                if not items:
                    return
                item = items[0]
                versions = item.get("video_versions", [])
                if versions:
                    captured["videoUrl"] = versions[0].get("url", "")
                captured["views"] = item.get("play_count", item.get("ig_play_count", 0))
                captured["likes"] = item.get("like_count", 0)
                captured["comments"] = item.get("comment_count", 0)
                user = item.get("user", {})
                captured["username"] = user.get("username", "unknown")
                imgs = item.get("image_versions2", {}).get("candidates", [])
                captured["thumbnail"] = imgs[0].get("url", "") if imgs else ""
            except Exception:
                pass

    fetcher = DynamicFetcher(headless=True)

    # Some Scrapling versions use on_response kwarg; others use a different signature.
    # We try both and fall back to plain fetch.
    try:
        page = fetcher.fetch(url, network_idle=True, on_response=on_response, wait=3000)
    except TypeError:
        page = fetcher.fetch(url, network_idle=True, wait=3000)

    if captured.get("videoUrl"):
        return {
            "videoUrl": captured["videoUrl"],
            "thumbnail": captured.get("thumbnail", ""),
            "username": captured.get("username", "unknown"),
            "views": captured.get("views", 0),
            "likes": captured.get("likes", 0),
            "comments": captured.get("comments", 0),
        }

    # Fallback: extract from rendered HTML
    if page:
        return extract_from_html(get_html(page))

    return None


# ── main ───────────────────────────────────────────────────────────────────────

def main():
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No URL provided"}))
        sys.exit(1)

    url = sys.argv[1].strip()

    # Detect available fetchers
    has_stealthy = False
    has_dynamic = False

    try:
        from scrapling.fetchers import StealthyFetcher  # noqa: F401
        has_stealthy = True
    except ImportError:
        pass

    try:
        from scrapling.fetchers import DynamicFetcher  # noqa: F401
        has_dynamic = True
    except ImportError:
        pass

    if not has_stealthy and not has_dynamic:
        print(json.dumps({"error": "scrapling_not_installed"}))
        sys.exit(1)

    # 1. Try StealthyFetcher (fast — HTTP + TLS fingerprint, no browser)
    if has_stealthy:
        try:
            result = try_stealthy(url)
            if result and result.get("videoUrl"):
                print(json.dumps(result))
                return
        except Exception:
            pass

    # 2. Try DynamicFetcher (Playwright headless browser — slower but renders JS)
    if has_dynamic:
        try:
            result = try_dynamic(url)
            if result and result.get("videoUrl"):
                print(json.dumps(result))
                return
        except Exception as e:
            print(json.dumps({"error": str(e)}))
            sys.exit(1)

    print(json.dumps({"error": "Video URL not found in page"}))
    sys.exit(1)


if __name__ == "__main__":
    main()
