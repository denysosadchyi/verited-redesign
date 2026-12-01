# VeritEd replica: rules

- **Fix in the component, not on the page.** Every visual change in `replica/` goes into the shared layer:
  - tokens: `replica/assets/tokens.css`
  - components and modifiers: `replica/assets/components.css`
  - shared markup: `replica/assets/components.js`

  Pages only use classes.
- **No overrides in page markup:**
  - no `style=` attributes
  - no `<style>` blocks
  - no page-specific stylesheets
  - no `body.page-x …` or `[data-page]` selectors
  - no raw colours outside `tokens.css`
- **Enforced by a gate:** `.claude/hooks/no-page-overrides.py`.
  - Write/Edit calls are blocked before they land.
  - After every Bash command the whole `replica/` tree is scanned.
  - Manual check: `python3 .claude/hooks/no-page-overrides.py --scan`
- **Exemptions:**
  - `app.html` and `nav.html` are the prototype shell.
  - Vendor folders under `replica/assets/*/` (fontawesome, ext, site) are exempt.
  - `design-system.html` may also load `design-system.css` and `ds-states.css`.

## Preview

- Run `python3 dev-server.py` to serve `replica/` on :8786.
- No caching, and pages live-reload whenever files change.
- Restart it after edits if it is not running.

## Design system follows the components (gate)

- `.claude/hooks/sync-ds.py` runs after every Write/Edit/Bash.
  - `components.css` changed: `build-ds-states.py` regenerates the forced states.
  - Any page or component changed: `build-ds-specimens.mjs` runs in the background and refreshes every specimen from its source page. It also rebuilds the full state matrix: hover, focus, active, disabled, every `--modifier` and `open`.
  - Always: `build-ds-nav.py` adds one nav link per component.
- An edit asked for on an instance goes into the component. The design system then picks it up by itself.
