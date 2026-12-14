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

## Empty states (one component)

- Every "nothing here" screen, tab, card or list is `<template data-part="empty-state" data-kind="…">` (or `UI.empty()` from JS). No other markup, and no plain "No … yet" paragraph in place of content.
- What it holds, in this order: illustration, title, one line, one action.
  - Title: up to 5 words, says what is missing ("No classes yet"). No full stop.
  - Line: says what will appear here or what to do next. Up to two short sentences; B2B access screens may use three.
  - Action: one primary button, only if the person can fix the state from here. Two buttons (inside the template) only on access and setup screens.
- Sizes: default in a card, `data-size="fill"` for a whole pane or tab, `data-size="sm"` inside a filled card, list, drawer or narrow column.
- The card around an empty state has no header. The title of the empty state is the title.
- One illustration per screen at a time. Two different states never share a scene on the same page.
- One muted line instead of an illustration only: inside a modal or a filled card where one row is missing (`.bx-modal__empty`, `.date-set__none`), in a select menu ("No results"), and the new chat with a person's photo.
- New kind: add a line to `EMPTY` in `components.js`. Reuse a scene of `EMPTY_ART` if the subject is the same, otherwise draw a new one.
- New scene (the set was drawn by Astra through Codex; the gallery is in `design-system.html`, "Empty state"):
  - SVG 240 x 160, flat shapes, no text, no gradients, no shadow filters, under 3.5 KB.
  - One clear object or person that names the subject, about 180 wide, standing on a `__ground` ellipse. It must read at 126px.
  - Its silhouette differs from every other scene. No "icon on a card" pictures.
  - Colours only through the `.empty-art__*` classes: teal for the object, one yellow accent, red only for off, cancelled or locked.
  - Add it to the gallery in the same change.

## Titles (no repeats)

- A card never repeats the page title, in any of its states.
  - The header held only that title: remove the header and keep `aria-label` on the section.
  - The header also holds a subtitle, filter or action: give the card its own specific name ("Payouts", "Open exceptions", "Student data activity").
- The same card keeps the same name in its filled, empty and loading variants.
- Counters in a row use `.scholar-rewards-stats` (neutral strip with an icon per label). No large coloured numbers or labels.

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
