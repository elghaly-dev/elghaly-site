#!/usr/bin/env python3
"""UI checks for elghaly.dev (stdlib only; Playwright used when available).

Checks:
  1. Horizontal overflow at 375/768/1280 if a headless browser is available.
     Without a browser it degrades to static checks: fixed/min widths > 375px
     outside a max-width, and the known long-URL overflow rule
     (main.policy .build__text must set overflow-wrap on pages that link to
     policies.google.com/technologies/partner-sites).
  2. Every local href/src resolves to an existing file.
  3. The six Arabic pages carry the Arabic consent banner, the /ar/ privacy
     link in the banner, the /ar/ header brand, the /ar/#products nav link
     (brand and nav are n/a on ar/index.html), and /gpp-stub.js.

Exit code 0 when everything passes, 1 with a list of failures otherwise.
"""
import http.server
import os
import pathlib
import re
import socketserver
import sys
import threading
from html.parser import HTMLParser
from urllib.parse import urlsplit

ROOT = pathlib.Path(__file__).resolve().parent.parent

SKIP_DIRS = {".git", ".github", "tools", "fonts", "assets", "media"}
VIEWPORTS = [(375, 812), (768, 1024), (1280, 900)]
# Pages gated for overflow (same set as the PR 1 verification matrix).
# Other pages (iris/index.html, chatting.html, consult.html) have pre-existing
# overflow and are not gated here.
CHECK_PAGES = [
    "ar/index.html",
    "ar/about.html",
    "ar/privacy.html",
    "ar/terms.html",
    "ar/refund.html",
    "ar/delivery.html",
    "index.html",
    "privacy.html",
    "plumb.html",
]
AR_PAGES = [
    "ar/index.html",
    "ar/about.html",
    "ar/privacy.html",
    "ar/terms.html",
    "ar/refund.html",
    "ar/delivery.html",
]
LONG_URL = "policies.google.com/technologies/partner-sites"

failures = []


def fail(msg):
    failures.append(msg)


def site_pages():
    pages = []
    for path in sorted(ROOT.rglob("*.html")):
        rel = path.relative_to(ROOT)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        raw = path.read_text(encoding="utf-8", errors="replace")
        if not re.search(r"<!DOCTYPE\s+html|<html\b", raw, re.I):
            continue
        pages.append(rel.as_posix())
    return pages


class _Refs(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []

    def handle_starttag(self, tag, attrs):
        for k, v in attrs:
            if k in ("href", "src") and v:
                self.refs.append(v)


def is_external(ref):
    return ref.startswith(("http://", "https://", "//", "mailto:", "tel:", "data:", "javascript:"))


def resolve_local(page_rel, ref):
    clean = urlsplit(ref).path
    if not clean:
        return None
    if clean.startswith("/"):
        target = clean.lstrip("/")
    else:
        target = os.path.normpath(os.path.join(os.path.dirname(page_rel), clean))
    if clean.endswith("/") or target == ".":
        target = os.path.join(target, "index.html")
    return target


def target_exists(target):
    if not target or target.startswith(".."):
        return False
    p = ROOT / target
    if p.is_file():
        return True
    if not p.suffix and (ROOT / (target + ".html")).is_file():
        return True
    return False


def check_links(pages):
    for rel in pages:
        raw = (ROOT / rel).read_text(encoding="utf-8", errors="replace")
        parser = _Refs()
        parser.feed(raw)
        for ref in parser.refs:
            if is_external(ref) or ref.startswith("#"):
                continue
            target = resolve_local(rel, ref)
            if target is None:
                continue
            if not target_exists(target):
                fail("broken link: %s -> %s" % (rel, ref))


def banner_block(raw):
    """Return the consent-banner innerHTML section of a page, or None."""
    m = re.search(r"bar\.innerHTML\s*=(.*?);\s*\n\s*bar\.addEventListener", raw, re.S)
    return m.group(1) if m else None


def check_arabic():
    for rel in AR_PAGES:
        raw = (ROOT / rel).read_text(encoding="utf-8", errors="replace")
        block = banner_block(raw)
        if block is None:
            fail("arabic: %s has no consent banner block" % rel)
            continue
        # (a) Arabic banner: Arabic aria-label and Arabic buttons
        if "aria-label', 'موافقة ملفات تعريف الارتباط'" not in raw:
            fail("arabic: %s banner aria-label is not Arabic" % rel)
        for word in ("رفض", "قبول"):
            if word not in block:
                fail("arabic: %s banner missing Arabic button %r" % (rel, word))
        if re.search(r">\s*(Reject|Accept)\s*<", block):
            fail("arabic: %s banner still has English buttons" % rel)
        # (b) banner privacy href
        m = re.search(r'<a href="([^"]+)">الخصوصية</a>', block)
        if not m:
            fail("arabic: %s banner has no Arabic privacy link" % rel)
        elif m.group(1) != "/ar/privacy.html":
            fail("arabic: %s banner privacy href is %s (want /ar/privacy.html)" % (rel, m.group(1)))
        # (c)/(d) header brand and Products nav (n/a on ar/index.html)
        if rel != "ar/index.html":
            brand = re.search(r'<a class="brand" href="([^"]*)"', raw)
            if not brand:
                fail("arabic: %s has no header brand link" % rel)
            elif brand.group(1) != "/ar/":
                fail("arabic: %s header brand href is %s (want /ar/)" % (rel, brand.group(1)))
            prod = re.search(r'<a href="([^"]*)">المنتجات</a>', raw)
            if not prod:
                fail("arabic: %s has no Products nav link" % rel)
            elif prod.group(1) != "/ar/#products":
                fail("arabic: %s Products href is %s (want /ar/#products)" % (rel, prod.group(1)))
        # (e) /gpp-stub.js in head
        head = raw.split("</head>", 1)[0]
        if not re.search(r'<script\s+src="/gpp-stub\.js"></script>', head):
            fail("arabic: %s missing /gpp-stub.js in <head>" % rel)


def css_sources(raw):
    """Return CSS text from <style> blocks and local stylesheet links."""
    chunks = []
    for m in re.finditer(r"<style\b[^>]*>(.*?)</style>", raw, re.I | re.S):
        chunks.append(m.group(1))
    for m in re.finditer(r'<link\b[^>]*rel=["\']stylesheet["\'][^>]*>', raw, re.I):
        tag = m.group(0)
        hm = re.search(r'href=["\']([^"\']+)["\']', tag)
        if not hm or is_external(hm.group(1)):
            continue
        p = ROOT / hm.group(1).lstrip("/")
        if p.is_file():
            chunks.append(p.read_text(encoding="utf-8", errors="replace"))
    return "\n".join(chunks)


def strip_minwidth_media(css):
    """Drop @media blocks whose condition uses min-width (they don't apply at 375)."""
    out = []
    i = 0
    while i < len(css):
        m = re.search(r"@media[^{]*\{", css[i:])
        if not m:
            out.append(css[i:])
            break
        start = i + m.start()
        out.append(css[i:start])
        prelude = css[start:i + m.end()]
        depth = 1
        j = i + m.end()
        while j < len(css) and depth:
            if css[j] == "{":
                depth += 1
            elif css[j] == "}":
                depth -= 1
            j += 1
        if "min-width" not in prelude:
            out.append(css[start:j])
        i = j
    return "".join(out)


def check_static_overflow(pages):
    for rel in pages:
        raw = (ROOT / rel).read_text(encoding="utf-8", errors="replace")
        css = strip_minwidth_media(css_sources(raw))
        for block in re.findall(r"\{([^{}]*)\}", css):
            has_max = re.search(r"max-width\s*:", block)
            for prop in ("min-width", "width"):
                for m in re.finditer(r"(?<![-\w])%s\s*:\s*(\d+)px" % prop, block):
                    val = int(m.group(1))
                    if val > 375 and not has_max:
                        fail("static overflow: %s has %s:%dpx without max-width" % (rel, prop, val))
        # known long-URL overflow rule
        if LONG_URL in raw:
            has_rule = False
            for m in re.finditer(r"([^{}]*)\{([^{}]*)\}", css):
                sel, body = m.group(1), m.group(2)
                if "main.policy .build__text" in sel and re.search(
                    r"overflow-wrap\s*:\s*(anywhere|break-word)", body
                ):
                    has_rule = True
                    break
            if not has_rule:
                fail(
                    "static overflow: %s links to %s but main.policy .build__text "
                    "lacks overflow-wrap" % (rel, LONG_URL)
                )


def check_browser_overflow(pages):
    try:
        from playwright.sync_api import sync_playwright
    except Exception:
        return False

    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    old = os.getcwd()
    os.chdir(ROOT)
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), Handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for rel in pages:
                for w, h in VIEWPORTS:
                    last = None
                    for attempt in range(2):
                        ctx = browser.new_context(viewport={"width": w, "height": h})
                        page = ctx.new_page()
                        try:
                            page.goto(
                                "http://127.0.0.1:%d/%s" % (port, rel),
                                wait_until="load",
                                timeout=15000,
                            )
                            page.wait_for_timeout(200)
                            sw = page.evaluate("document.documentElement.scrollWidth")
                            iw = page.evaluate("window.innerWidth")
                            if sw > iw:
                                fail(
                                    "overflow: %s at %dx%d scrollWidth=%d innerWidth=%d"
                                    % (rel, w, h, sw, iw)
                                )
                            last = None
                            ctx.close()
                            break
                        except Exception as exc:
                            last = exc
                            ctx.close()
                    if last is not None:
                        fail("overflow check failed to load %s at %dx%d: %s" % (rel, w, h, last))
            browser.close()
    except Exception as exc:  # browser missing/broken -> degrade to static only
        print("note: headless browser unavailable (%s); static checks only" % exc)
        return False
    finally:
        srv.shutdown()
        os.chdir(old)
    return True


def main():
    pages = site_pages()
    if not pages:
        fail("no HTML pages found")
    check_links(pages)
    check_arabic()
    used_browser = check_browser_overflow([p for p in CHECK_PAGES if p in pages])
    if not used_browser:
        check_static_overflow(pages)
    if failures:
        for msg in failures:
            print("FAIL", msg)
        print("%d failure(s)" % len(failures))
        sys.exit(1)
    mode = "browser + static" if used_browser else "static (no browser)"
    print("ok: UI checks passed on %d pages [%s]" % (len(pages), mode))


if __name__ == "__main__":
    main()
