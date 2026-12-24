# CI check: 375px overflow, broken links, Arabic assertions

`scripts/check_ui.py` (Python 3, stdlib only; uses Playwright when available)
checks:

1. **375px horizontal overflow** — every gated page at 375x812, 768x1024 and
   1280x900 with headless Chromium if a browser is available. Without a
   browser it degrades to static checks: fixed/min widths over 375px outside a
   `max-width`, and the known long-URL rule (`main.policy .build__text` must
   set `overflow-wrap` on pages linking to
   `policies.google.com/technologies/partner-sites`).
2. **Broken internal links** — every local `href`/`src` on every HTML page
   must resolve to an existing file (extensionless `/plumb` -> `plumb.html`).
3. **Six Arabic assertions** on `ar/index.html`, `ar/about.html`,
   `ar/privacy.html`, `ar/terms.html`, `ar/refund.html`, `ar/delivery.html`:
   Arabic consent banner, banner privacy href `/ar/privacy.html`, header brand
   href `/ar/`, Products href `/ar/#products` (brand/Products n/a on
   `ar/index.html`), and `/gpp-stub.js` in `<head>`.

Exits 0 on success, 1 with a list of `FAIL ...` lines otherwise.

## Wiring into CI

The Creao GitHub App cannot modify `.github/workflows/` (missing GitHub
Workflows permission), so the workflow edit must be applied by someone with
workflow-write access. Add these two lines as a new step at the end of the
`rules` job in `.github/workflows/site-check.yml`:

```yaml
      - name: UI checks (375px overflow, broken links, Arabic)
        run: python3 scripts/check_ui.py
```

That is the only change needed; no extra permissions, secrets or packages.
GitHub's `ubuntu-latest` runner has no Playwright, so CI runs the static
fallback automatically. To get the full browser check locally:

```bash
python3 -m pip install --user playwright && python3 -m playwright install chromium
python3 scripts/check_ui.py
```
