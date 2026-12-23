# VeritEd replica: rules

## Main rule: small edits directly, everything else to a separate agent

- Small edits (one or two lines: a text, a token, a line, a spacing, a link) the main session makes itself, right away, in the shared layer. They never wait for a running agent or get bundled into its task.
- For every other edit the main session does not touch `replica/`. It finds the place, writes the brief, starts an agent, reviews the diff and commits.
- Pick the model by the difficulty of the edit:
  - `haiku`: one obvious change (a text, a token, one CSS property, a link).
  - `sonnet`: one component with its states, markup plus CSS plus a little JS.
  - `opus`: several components at once, tricky behaviour, or a new screen that needs design judgement.
- Pass only what the edit needs: the goal, the files and lines, the rules that touch it, and how to check it. No product history, no list of other tasks, no whole-project context.
- Edits always run in parallel, never in a queue. If two edits touch the same files, each extra agent works in its own git worktree (made from a snapshot that includes uncommitted changes) and the main session merges the results.

## Component layer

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

- `.claude/hooks/sync-ds.py` runs after every Write/Edit/Bash and returns at once. `components.css` changed: `build-ds-states.py`. Always: `build-ds-nav.py`.
- In the background, after 20 s without edits, `build-ds-specimens.mjs` (Playwright, allowed for the design system only) refreshes the specimens of the changed pages, or all of them when `components.css` or `components.js` changed. One run at a time, never commits.
- A specimen names its source in `data-ds-src="page.html?state=x >> selector"`; `data-ds-keep` marks a hand-written one.
- A component gone from its page keeps its old specimen and the hook names it: re-point or delete it by hand. Log: `~/.cache/verited-ds-sync/log`.
- An edit asked for on an instance goes into the component. The design system then picks it up by itself.

## Empty states (one component)

- Every "nothing here" screen, tab, card or list is `<template data-part="empty-state" data-kind="…">` (or `UI.empty()` from JS). No other markup, and no plain "No … yet" paragraph in place of content.
- What it holds, in this order: illustration, title, one line, one action.
  - Title: up to 5 words, says what is missing ("No classes yet"). No full stop.
  - Line: says what will appear here or what to do next. Up to two short sentences; B2B access screens may use three.
  - Action: one primary button, only if the person can fix the state from here. Two buttons (inside the template) only on access and setup screens.
- Sizes: default in a card, `data-size="fill"` for a whole pane or tab, `data-size="sm"` inside a filled card, list, drawer or narrow column.
- An empty screen or tab always fills the full height of the page, with the content centred (the shared layer does it).
- The card around an empty state has no header. The title of the empty state is the title.
- One illustration per screen at a time. Two different states never share a scene on the same page.
- One muted line instead of an illustration only: inside a modal or a filled card where one row is missing (`.bx-modal__empty`, `.date-set__none`), in a select menu ("No results"), and the new chat with a person's photo.
- New kind: add a line to `EMPTY` in `components.js`. Reuse a scene of `EMPTY_ART` if the subject is the same, otherwise make a new one.
- New scene (the gallery is in `design-system.html`, "Empty state"):
  - Soft 3D clay render, gentle natural colours (realistic skin, hair and material tones; teal, yellow, lilac and peach accents), one clear subject, no text.
  - Transparent WebP 540 x 360, about 30 KB; the subject about 88% wide, standing 8px above the bottom.
  - It must read at the small size, and its silhouette differs from every other scene.
  - Save it in `replica/assets/site/images/empty/`, then add its key to `EMPTY_ART` and to the gallery in the same change.

## Everything sits in a block

- On app pages no design element sits on the page background: tabs, filters, counters, notes and buttons go inside a white block (`.block`, `.page-head`).
- On a grey background a block is only white or a darker grey. No teal, cyan or other tinted panels on grey (small icon tiles inside a white card are fine). Tinted blocks stand only on white.
- Tabs that switch the content of a card go in that card's header.
- In a block header the status pill follows the title and the actions stand at the right edge. Nothing floats in the middle.

## Public pages: style what exists

- A redesign of a public page only styles the texts and sections it already has. Nothing invented is added: no product fragments, forms, chats, receipts, prices, progress steps, statuses or extra navigation.
- All public pages share one hero, one section title scale, one card style and one closing band.
- Photos show online lessons.

## Titles (no repeats)

- A card never repeats the page title, in any of its states.
  - The header held only that title: remove the header and keep `aria-label` on the section.
  - The header also holds a subtitle, filter or action: give the card its own specific name ("Payouts", "Open exceptions", "Student data activity").
- The same card keeps the same name in its filled, empty and loading variants.
- In a step form the stepper names the step. The content never opens with a block that repeats the step name; it starts with the first real card (keep the step name as a visually hidden heading).
- Breadcrumbs hold only the parents ("Home › Programs"). The current page is the title above them.
- A page with one card: the card joins the page header (`data-join` on the `page-head` template), split by a line only, no gap and no second title.
  - Its header row, if there is one, holds only tabs (left) and filters (right), without an icon: `block__header--tools`. One or two filters with no tabs or counter get no row: they stand in the page header, left of its button.
  - `.block--fill` makes that card reach the bottom of the screen without page scroll.
- Counters in a row use `.scholar-rewards-stats` (neutral strip with an icon per label). No large coloured numbers or labels.

## Tables: second line is smaller

- In every table the secondary line under a cell's main text (email, scope, time, "Sign-in code on") is `.data-table__subtitle`: 12px, muted, 2px smaller than the 14px main text.
- The size lives in one token, `--data-table-sub-size`. No table, breakpoint or page sets its own.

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
  - `header-gap`: the space under a card header or its tabs comes from one place, the header margin. No gap, padding or margin on top of it.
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
