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
  - Any page or component changed: nothing runs automatically. `build-ds-specimens.mjs` uses Playwright, which is banned, so the hook no longer calls it (since 2026-12-01).
  - Always: `build-ds-nav.py` adds one nav link per component.
- An edit asked for on an instance goes into the component. The design system then picks it up by itself.

## Component gate (everything is built from components)

- `.claude/hooks/component-gate.py` runs after every Write/Edit/MultiEdit/Bash.
- All rules, thresholds, allowlists and exempt paths live in `.claude/gates/component-rules.toml`. The script holds no rules of its own.
- Each rule has an `id`, a one-line `description`, `enabled`, a `mode` and `params`:
  - `block`: a new violation stops the tool call.
  - `warn`: a new violation is shown but nothing is blocked.
  - `off`: the rule does not run.
- Rules (ids):
  - `undefined-class`: every class on a page or emitted by `components.js` is defined in `components.css`.
  - `missing-specimen`: every component in `components.css` has a specimen in `design-system.html`.
  - `page-scoped-class`: no one-off page-prefixed classes (`ta-`, `set-`, `bk-` …) missing from the DS.
  - `duplicate-markup`: no repeated nested markup that is not a component.
  - `token-drift` (warn): undefined or unused tokens.
  - `orphan-css` (warn): component classes nothing uses.
- Commands:
  - `python3 .claude/hooks/component-gate.py --rules` prints the active rules.
  - `--scan` prints the full report.
  - `--baseline` writes the accepted debt.
- The accepted debt lives in `.claude/gates/component-baseline.json`.
  - Only NEW violations block, and the message names the rule id.
  - Fixed violations drop out of the baseline automatically, so it only goes down.
  - Never re-run `--baseline` to accept new debt without the user's OK.

## Gates and rules

| Gate | When it runs | Where its rules live |
|------|--------------|----------------------|
| `no-page-overrides.py` | before Write/Edit, after Bash | hardcoded in the script (shell pages, allowed CSS, colour and selector regexes) |
| `sync-ds.py` | after Write/Edit/Bash | hardcoded in the script (which DS build steps run) |
| `component-gate.py` | after Write/Edit/MultiEdit/Bash | `.claude/gates/component-rules.toml` |

- Gate rules change **only when the user asks** (for example "turn off rule X", "make X a warning" or "raise min_depth to 4").
  - Make the change in the config, then run `--rules` to confirm it.
  - Re-run `--baseline` if the rule became stricter or was switched on.
- Never loosen a rule or re-baseline on your own just to get past a block.
