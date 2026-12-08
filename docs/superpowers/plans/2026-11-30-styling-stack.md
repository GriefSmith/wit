# Styling Stack Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make a wit token file and `docs/style-guide.md` the source for engine color, type, and chrome, and take Pico's stylesheet off the app.

**Architecture:** `frontend/src/tokens.css` holds the default palette and one alias block where each `--pico-*` name points at a wit token. Typeface, size, light, dark, accent, and named-background selectors stay in `frontend/src/index.css` and assign `--wit-*` values. `frontend/src/chrome.css` replaces the element rules Pico still supplies. Mantine stays on BlockNote. `index.css` stays last so its component rules win.

**Tech Stack:** React 19, TypeScript, Vite 8, existing CSS. `npm --prefix frontend run build` (`tsc -b && vite build`). `make test` runs backend pytest and the node:test files named in the Makefile.

**Spec:** `docs/superpowers/specs/2026-11-30-styling-stack-design.md`

## Global Constraints

- React 19, Vite 8, TypeScript, FastAPI, BlockNote, Mantine, Arborist, Fuse, and react-icons stay. Backend language, replacing the editor, splitting `App.tsx`, rewriting `index.css` component rules, and new features are out.
- `frontend/src/tokens.css` holds the default palette and one alias block. Each `--pico-*` name the app reads is set once, as a pointer to a wit token.
- Theme selectors stay in `index.css`: typeface, size bump, light, dark, `prefers-color-scheme`, accent, and named background. They assign `--wit-*` values. A raw color that today sits on a `--pico-*` name in those selectors moves onto a wit name in that same selector.
- `index.css` component rules stay and may still read `var(--pico-*)`. Reload's `#3d5688` and `#4a679c` stay on their rules. `.wit-app-header-save button.secondary` keeps its local `--pico-secondary-*` assignments.
- Import order in `frontend/src/main.tsx`, once Pico is gone: `tokens.css`, `chrome.css`, `@blocknote/mantine/style.css`, `index.css`.
- `frontend/src/chrome.css` covers box-sizing, the body margin, unclassed `button`, `button.secondary`, `.container`, `article` (Pico styles every `article` as a card; `article.contrast` has no extra Pico rule), `a`, text inputs, `select`, `textarea`, and `:focus-visible`. `dialog` stays transparent. Disabled buttons stay at opacity `0.45`. Radius stays `2px`.
- Selectors under `.bn-editor`, `.bn-root`, and Mantine portals stay out of `chrome.css`.
- `witAppearance.ts` keeps setting `data-accent`, `data-typeface`, `data-size-bump`, `data-bg-theme`, and `data-hide-ui`. System is the absence of `data-bg-theme`. A named background forces the dark scheme.
- Do not run `git commit` or `git push`. The commit blocks are for the human.

---

### Task 1: Token file and the alias contract

**Files:**
- Create: `frontend/src/tokens.css`
- Create: `frontend/test/tokens.test.ts`
- Modify: `Makefile` (the `node --test` line in the `test` target)

**Interfaces:**
- Consumes: the palette now in `frontend/src/index.css` lines 4–67, and every `--pico-*` name read or set under `frontend/src/`
- Produces: `frontend/src/tokens.css`, with the palette names and the alias block below. Later tasks import this file and stop assigning `--pico-*` in the theme selectors.

- [ ] **Step 1: Write the failing test**

Create `frontend/test/tokens.test.ts`:

```ts
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const tokens = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8')

const aliases = [
  'background-color',
  'border-radius',
  'border-width',
  'box-shadow',
  'card-background-color',
  'card-border-color',
  'card-sectioning-background-color',
  'code-background-color',
  'code-color',
  'color',
  'contrast',
  'contrast-background',
  'contrast-hover-background',
  'contrast-inverse',
  'del-color',
  'dropdown-background-color',
  'dropdown-border-color',
  'dropdown-hover-background-color',
  'font-family',
  'font-family-monospace',
  'font-weight',
  'form-element-active-background-color',
  'form-element-background-color',
  'form-element-border-color',
  'form-element-color',
  'form-element-selected-background-color',
  'h1-color',
  'h2-color',
  'h3-color',
  'h4-color',
  'h5-color',
  'h6-color',
  'inverse',
  'line-height',
  'mark-background-color',
  'mark-color',
  'modal-overlay-background-color',
  'muted-border-color',
  'muted-color',
  'outline-width',
  'primary',
  'primary-background',
  'primary-focus',
  'primary-hover',
  'primary-hover-background',
  'primary-inverse',
  'secondary',
  'secondary-background',
  'secondary-border',
  'secondary-hover-background',
  'secondary-hover-border',
  'secondary-inverse',
  'spacing',
  'text-selection-color',
]

test('the palette defines the metrics Pico used to own', () => {
  assert.match(tokens, /--wit-radius:\s*2px\s*;/)
  assert.match(tokens, /--wit-line-height:\s*1\.65\s*;/)
  assert.match(tokens, /--wit-border-width:\s*0\.0625rem\s*;/)
  assert.match(tokens, /--wit-spacing:\s*1rem\s*;/)
  assert.match(tokens, /--wit-inverse:\s*#fff\s*;/)
  assert.match(tokens, /--wit-paper:\s*#f7f4eb\s*;/)
  assert.match(tokens, /--wit-font-sidebar:/)
  assert.match(tokens, /--wit-font-editor:/)
  assert.match(tokens, /--wit-font-code:/)
})

test('every Pico alias points at a wit token', () => {
  for (const name of aliases) {
    const rule = tokens.match(new RegExp(`--pico-${name}\\s*:\\s*([^;]+);`))
    assert.ok(rule, `missing --pico-${name}`)
    assert.match(rule[1], /^var\(--wit-[a-z0-9-]+\)$/, `--pico-${name} is ${rule[1]}`)
  }
})
```

In `Makefile`, change the node test line to:

```make
	node --experimental-strip-types --test $(FRONTEND_DIR)/test/pageStyle.test.ts $(FRONTEND_DIR)/test/openerSidecar.test.ts $(FRONTEND_DIR)/test/tokens.test.ts
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --experimental-strip-types --test frontend/test/tokens.test.ts`

Expected: FAIL, because `frontend/src/tokens.css` does not exist.

- [ ] **Step 3: Write the token file**

Create `frontend/src/tokens.css` with the palette moved from `:root` and the alias block. Do not edit `index.css` in this task. Pico's stylesheet and the theme blocks still override these names, so the running app does not change yet.

```css
/* Typography + palette: minimal editor / markdown notebook */

:root {
  --wit-font-code: 'JetBrains Mono', ui-monospace, 'SF Mono', 'Menlo', 'Consolas', monospace;
  --wit-font-mono: var(--wit-font-code);
  /* Read/edit vs chrome: two distinct families; every preset overrides both. */
  --wit-font-editor:
    'Atkinson Hyperlegible', 'Inter', system-ui, 'Segoe UI', sans-serif;
  --wit-font-sidebar:
    'IBM Plex Sans', system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  --wit-editor-body-font-size: 1rem;
  --wit-font-weight: 400;
  --wit-radius: 2px;
  --wit-line-height: 1.65;
  --wit-border-width: 0.0625rem;
  --wit-outline-width: 0.125rem;
  --wit-spacing: 1rem;
  --wit-inverse: #fff;

  --wit-paper: #f7f4eb;
  --wit-paper-ink: #252219;
  --wit-paper-muted: #5c574e;
  --wit-paper-border: color-mix(in srgb, var(--wit-paper-ink) 14%, transparent);
  --wit-paper-input: #fdfcf7;
  --wit-paper-code-bg: #ebe4d4;

  /* Matte charcoal (not pure black) — improves contrast vs warm ink. */
  --wit-dark-bg: #1c1c1c;
  --wit-dark-ink: #d8d3ca;
  --wit-dark-muted: #8a8580;
  --wit-dark-border: #3a3a3a;
  --wit-dark-input: #141414;
  --wit-dark-code-bg: #252525;
  --wit-dark-surface-card: #222222;
  --wit-dark-surface-section: #2a2a2a;
  --wit-dark-surface-dropdown: #1f1f1f;
  --wit-dark-surface-active: #242424;
  --wit-dark-surface-hover: #2e2e2e;
  --wit-dark-heading-1: #ece9e4;
  --wit-dark-heading-2: #e3dfd8;
  --wit-dark-heading-4: #cec9c2;
  --wit-dark-heading-5: #b8b3ac;
  --wit-dark-code-ink: #b5b0a8;
  --wit-dark-mark-bg: rgba(80, 120, 90, 0.35);
  --wit-dark-mark-ink: #eef1ee;

  /* Accent defaults (light + dark) */
  --wit-accent-ink-light: #3d5a4a;
  --wit-accent-bg-light: #3d5a4a;
  --wit-accent-bg-hover-light: #334e41;
  --wit-accent-focus-light: rgba(61, 90, 74, 0.35);
  --wit-accent-inverse-light: #fdfcf7;
  --wit-accent-tint-light: rgba(180, 140, 60, 0.28);
  --wit-accent-selected-light: rgba(61, 90, 74, 0.16);

  --wit-accent-ink-dark: #b8c2d4;
  --wit-accent-bg-dark: #3f4a5c;
  --wit-accent-bg-hover-dark: #4b576b;
  --wit-accent-focus-dark: rgba(184, 194, 212, 0.44);
  --wit-accent-inverse-dark: #0b0e13;
  --wit-accent-tint-dark: rgba(120, 136, 164, 0.31);
  --wit-accent-selected-dark: #323c4c;

  --wit-sidebar-rail-inner: 2rem;
  --wit-sidebar-rail-width: calc(var(--wit-sidebar-rail-inner) + 0.55rem);
  --wit-sidebar-rail-gap: 0.35rem;
  --wit-editor-frame: 1px;

  --pico-font-family: var(--wit-font-sidebar);
  --pico-font-family-monospace: var(--wit-font-code);
  --pico-font-weight: var(--wit-font-weight);
  --pico-line-height: var(--wit-line-height);
  --pico-border-radius: var(--wit-radius);
  --pico-border-width: var(--wit-border-width);
  --pico-outline-width: var(--wit-outline-width);
  --pico-spacing: var(--wit-spacing);
  --pico-inverse: var(--wit-inverse);

  --pico-background-color: var(--wit-bg);
  --pico-color: var(--wit-ink);
  --pico-muted-color: var(--wit-muted);
  --pico-muted-border-color: var(--wit-border);
  --pico-text-selection-color: var(--wit-selection);
  --pico-primary: var(--wit-primary);
  --pico-primary-background: var(--wit-primary-bg);
  --pico-primary-hover: var(--wit-primary-hover);
  --pico-primary-hover-background: var(--wit-primary-bg-hover);
  --pico-primary-focus: var(--wit-primary-focus);
  --pico-primary-inverse: var(--wit-primary-inverse);
  --pico-secondary: var(--wit-secondary);
  --pico-secondary-background: var(--wit-secondary-bg);
  --pico-secondary-hover-background: var(--wit-secondary-bg-hover);
  --pico-secondary-inverse: var(--wit-secondary-inverse);
  --pico-secondary-border: var(--wit-secondary-bg);
  --pico-secondary-hover-border: var(--wit-secondary-bg-hover);
  --pico-contrast: var(--wit-contrast);
  --pico-contrast-background: var(--wit-contrast-bg);
  --pico-contrast-hover-background: var(--wit-contrast-bg-hover);
  --pico-contrast-inverse: var(--wit-contrast-inverse);
  --pico-h1-color: var(--wit-heading-1);
  --pico-h2-color: var(--wit-heading-2);
  --pico-h3-color: var(--wit-heading-3);
  --pico-h4-color: var(--wit-heading-4);
  --pico-h5-color: var(--wit-heading-5);
  --pico-h6-color: var(--wit-heading-6);
  --pico-mark-background-color: var(--wit-mark-bg);
  --pico-mark-color: var(--wit-mark-ink);
  --pico-code-background-color: var(--wit-code-bg);
  --pico-code-color: var(--wit-code-ink);
  --pico-form-element-background-color: var(--wit-form-bg);
  --pico-form-element-border-color: var(--wit-form-border);
  --pico-form-element-color: var(--wit-form-ink);
  --pico-form-element-active-background-color: var(--wit-form-active);
  --pico-form-element-selected-background-color: var(--wit-form-selected);
  --pico-card-background-color: var(--wit-card-bg);
  --pico-card-sectioning-background-color: var(--wit-card-section);
  --pico-card-border-color: var(--wit-card-border);
  --pico-dropdown-background-color: var(--wit-dropdown-bg);
  --pico-dropdown-border-color: var(--wit-dropdown-border);
  --pico-dropdown-hover-background-color: var(--wit-dropdown-hover);
  --pico-box-shadow: var(--wit-shadow);
  --pico-modal-overlay-background-color: var(--wit-modal-overlay);
  --pico-del-color: var(--wit-del);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `node --experimental-strip-types --test frontend/test/tokens.test.ts`

Expected: PASS, 2 tests.

- [ ] **Step 5: Hand off the commit**

```bash
git add frontend/src/tokens.css frontend/test/tokens.test.ts Makefile
git commit -m "Add the wit token file and the Pico alias contract."
```

---

### Task 2: Point the app at the token file

**Files:**
- Modify: `frontend/src/index.css` (the `:host, :root` block at the top)
- Modify: `frontend/src/main.tsx`

**Interfaces:**
- Consumes: `frontend/src/tokens.css` from Task 1
- Produces: `main.tsx` imports `./tokens.css` after Pico and before Mantine. The `:root` block in `index.css` is gone. Typeface, size, theme, accent, and background selectors are untouched.

- [ ] **Step 1: Import the token file while Pico is still present**

Pico's own light-theme selector is more specific than `:root`, so it must stay ahead of `tokens.css` until Task 3 removes it. Replace `frontend/src/main.tsx` with:

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@picocss/pico/css/pico.min.css'
import './tokens.css'
import '@blocknote/mantine/style.css'
import './index.css'
import { WitPinsProvider } from './context/WitPinsContext'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WitPinsProvider>
      <App />
    </WitPinsProvider>
  </StrictMode>,
)
```

- [ ] **Step 2: Delete the palette block from index.css**

Delete from `frontend/src/index.css` the opening comment and the whole `:host, :root { ... }` block (through the closing `}` before the typeface comment). The file now starts with:

```css
/* Optional typefaces: `data-typeface` on <html> (set by Settings). */
html[data-typeface='literary'] {
```

Leave every later rule in the file as it is, including the light, dark, accent, and background selectors that still assign `--pico-*`.

- [ ] **Step 3: Build**

Run: `npm --prefix frontend run build`

Expected: exit 0.

Run: `node --experimental-strip-types --test frontend/test/tokens.test.ts`

Expected: PASS, 2 tests.

- [ ] **Step 4: Hand off the commit**

```bash
git add frontend/src/main.tsx frontend/src/index.css
git commit -m "Load wit tokens and remove the duplicated root palette."
```

---

### Task 3: Theme selectors assign wit names, and the chrome base replaces Pico

Pico's light and dark selectors set `--pico-*` themselves. The moment `index.css` stops assigning those names, Pico's values win unless the Pico import is removed in this same task. `chrome.css` lands here so the element rules do not disappear with that import.

**Files:**
- Modify: `frontend/src/index.css` (the light block, the `prefers-color-scheme: dark` block, and `[data-theme='dark']`)
- Create: `frontend/src/chrome.css`
- Modify: `frontend/src/main.tsx`
- Modify: `frontend/test/tokens.test.ts`

**Interfaces:**
- Consumes: the alias names from Task 1. `--pico-background-color` follows `--wit-bg`, and the rest of the alias block follows the same way. `--pico-secondary-border` follows `--wit-secondary-bg`.
- Produces: the three theme selectors assign the `--wit-*` names listed in Step 3. `main.tsx` no longer imports Pico. `chrome.css` is the element baseline.

- [ ] **Step 1: Extend the test so theme blocks may not assign Pico names**

Append to `frontend/test/tokens.test.ts`:

```ts
const indexCss = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8')
const chromeCss = readFileSync(new URL('../src/chrome.css', import.meta.url), 'utf8')

test('theme selectors assign wit names, and the header secondary override may still assign Pico names', () => {
  const withoutHeaderOverride = indexCss.replace(
    /\.wit-app-header-save button\.secondary\s*\{[^}]*\}/,
    '',
  )
  assert.equal(withoutHeaderOverride.match(/--pico-[a-z0-9-]+\s*:/g), null)
})

test('chrome.css only reads Pico names that tokens.css aliases', () => {
  const reads = [...chromeCss.matchAll(/var\(--pico-([a-z0-9-]+)/g)].map((match) => match[1])
  for (const name of reads) {
    assert.match(tokens, new RegExp(`--pico-${name}\\s*:`), `chrome.css reads --pico-${name}`)
  }
})

test('Pine still sets the dark accent fill directly', () => {
  assert.match(indexCss, /--wit-accent-bg-dark:\s*#1f6a44\s*;/)
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `node --experimental-strip-types --test frontend/test/tokens.test.ts`

Expected: FAIL, because `chrome.css` is missing and the theme blocks still assign `--pico-*`.

- [ ] **Step 3: Retarget the three theme selectors**

In `frontend/src/index.css`, replace the light block with:

```css
/* Light — warm paper */
:root:not([data-theme='dark']),
[data-theme='light'] {
  color-scheme: light;
  --wit-bg: var(--wit-paper);
  --wit-ink: var(--wit-paper-ink);
  --wit-muted: var(--wit-paper-muted);
  --wit-border: var(--wit-paper-border);
  --wit-selection: var(--wit-accent-tint-light);

  --wit-primary: var(--wit-accent-ink-light);
  --wit-primary-bg: var(--wit-accent-bg-light);
  --wit-primary-hover: color-mix(in srgb, var(--wit-accent-ink-light) 78%, black);
  --wit-primary-bg-hover: var(--wit-accent-bg-hover-light);
  --wit-primary-focus: var(--wit-accent-focus-light);
  --wit-primary-inverse: var(--wit-accent-inverse-light);

  --wit-secondary: #6b6458;
  --wit-secondary-bg: #8a8174;
  --wit-secondary-bg-hover: #756c61;
  --wit-secondary-inverse: #fff;

  --wit-contrast: var(--wit-paper-ink);
  --wit-contrast-bg: #2a2620;
  --wit-contrast-bg-hover: #1a1815;
  --wit-contrast-inverse: var(--wit-paper);

  --wit-heading-1: #1e1c18;
  --wit-heading-2: #252219;
  --wit-heading-3: var(--wit-paper-ink);
  --wit-heading-4: #2f2c26;
  --wit-heading-5: #3a362f;
  --wit-heading-6: var(--wit-paper-muted);

  --wit-mark-bg: rgba(220, 190, 120, 0.35);
  --wit-mark-ink: var(--wit-paper-ink);
  --wit-code-bg: var(--wit-paper-code-bg);
  --wit-code-ink: #4a453d;

  --wit-form-bg: var(--wit-paper-input);
  --wit-form-border: color-mix(in srgb, var(--wit-paper-ink) 18%, transparent);
  --wit-form-ink: var(--wit-paper-ink);
  --wit-form-active: #fffefc;
  --wit-form-selected: #dfe3eb;

  --wit-card-bg: color-mix(in srgb, var(--wit-paper) 70%, #dcd3c4);
  --wit-card-section: color-mix(in srgb, var(--wit-paper) 55%, #d4cbb8);
  --wit-card-border: var(--wit-paper-border);

  --wit-dropdown-bg: var(--wit-paper-input);
  --wit-dropdown-border: var(--wit-paper-border);
  --wit-dropdown-hover: rgba(90, 80, 60, 0.08);

  --wit-shadow: none;
  --wit-modal-overlay: rgba(60, 52, 40, 0.35);
  --wit-chrome-surface: color-mix(in srgb, var(--wit-paper) 82%, #c9bdad);
  --wit-del: #934038;
}
```

`--wit-form-selected: #dfe3eb` and `--wit-secondary-inverse: #fff` are the Pico light defaults this file never overrode. Replace the `prefers-color-scheme: dark` inner block with:

```css
@media (prefers-color-scheme: dark) {
  :root:not([data-theme]) {
    color-scheme: dark;
    --wit-bg: var(--wit-dark-bg);
    --wit-ink: var(--wit-dark-ink);
    --wit-muted: var(--wit-dark-muted);
    --wit-border: var(--wit-dark-border);
    --wit-selection: var(--wit-accent-tint-dark);

    --wit-primary: var(--wit-accent-ink-dark);
    --wit-primary-bg: var(--wit-accent-bg-dark);
    --wit-primary-hover: color-mix(in srgb, var(--wit-accent-ink-dark) 82%, white);
    --wit-primary-bg-hover: var(--wit-accent-bg-hover-dark);
    --wit-primary-focus: var(--wit-accent-focus-dark);
    /* Filled buttons: light label on saturated accent (not wit-accent-inverse-dark). */
    --wit-primary-inverse: #fff;
    --wit-secondary-inverse: #fff;

    --wit-secondary: #9ca398;
    --wit-secondary-bg: #4a5248;
    --wit-secondary-bg-hover: #5c665a;

    --wit-contrast: var(--wit-dark-ink);
    --wit-contrast-bg: #eae6df;
    --wit-contrast-bg-hover: #ffffff;
    --wit-contrast-inverse: #0d0d0d;

    --wit-heading-1: var(--wit-dark-heading-1);
    --wit-heading-2: var(--wit-dark-heading-2);
    --wit-heading-3: var(--wit-dark-ink);
    --wit-heading-4: var(--wit-dark-heading-4);
    --wit-heading-5: var(--wit-dark-heading-5);
    --wit-heading-6: var(--wit-dark-muted);

    --wit-mark-bg: var(--wit-dark-mark-bg);
    --wit-mark-ink: var(--wit-dark-mark-ink);
    --wit-code-bg: var(--wit-dark-code-bg);
    --wit-code-ink: var(--wit-dark-code-ink);

    --wit-form-bg: var(--wit-dark-input);
    --wit-form-border: var(--wit-dark-border);
    --wit-form-ink: var(--wit-dark-ink);
    --wit-form-active: var(--wit-dark-surface-active);
    --wit-form-selected: color-mix(
      in srgb,
      var(--wit-accent-selected-dark) 58%,
      var(--wit-dark-bg)
    );

    --wit-card-bg: var(--wit-dark-surface-card);
    --wit-card-section: var(--wit-dark-surface-section);
    --wit-card-border: var(--wit-dark-border);

    --wit-dropdown-bg: var(--wit-dark-surface-dropdown);
    --wit-dropdown-border: var(--wit-dark-border);
    --wit-dropdown-hover: var(--wit-dark-surface-hover);

    --wit-shadow: none;
    --wit-modal-overlay: rgba(0, 0, 0, 0.55);
    --wit-chrome-surface: var(--wit-dark-bg);
    --wit-del: #c9665c;
  }
}
```

Replace `[data-theme='dark']` with the same declarations:

```css
[data-theme='dark'] {
  color-scheme: dark;
  --wit-bg: var(--wit-dark-bg);
  --wit-ink: var(--wit-dark-ink);
  --wit-muted: var(--wit-dark-muted);
  --wit-border: var(--wit-dark-border);
  --wit-selection: var(--wit-accent-tint-dark);

  --wit-primary: var(--wit-accent-ink-dark);
  --wit-primary-bg: var(--wit-accent-bg-dark);
  --wit-primary-hover: color-mix(in srgb, var(--wit-accent-ink-dark) 82%, white);
  --wit-primary-bg-hover: var(--wit-accent-bg-hover-dark);
  --wit-primary-focus: var(--wit-accent-focus-dark);
  --wit-primary-inverse: #fff;
  --wit-secondary-inverse: #fff;

  --wit-secondary: #9ca398;
  --wit-secondary-bg: #4a5248;
  --wit-secondary-bg-hover: #5c665a;

  --wit-contrast: var(--wit-dark-ink);
  --wit-contrast-bg: #eae6df;
  --wit-contrast-bg-hover: #ffffff;
  --wit-contrast-inverse: #0d0d0d;

  --wit-heading-1: var(--wit-dark-heading-1);
  --wit-heading-2: var(--wit-dark-heading-2);
  --wit-heading-3: var(--wit-dark-ink);
  --wit-heading-4: var(--wit-dark-heading-4);
  --wit-heading-5: var(--wit-dark-heading-5);
  --wit-heading-6: var(--wit-dark-muted);

  --wit-mark-bg: var(--wit-dark-mark-bg);
  --wit-mark-ink: var(--wit-dark-mark-ink);
  --wit-code-bg: var(--wit-dark-code-bg);
  --wit-code-ink: var(--wit-dark-code-ink);

  --wit-form-bg: var(--wit-dark-input);
  --wit-form-border: var(--wit-dark-border);
  --wit-form-ink: var(--wit-dark-ink);
  --wit-form-active: var(--wit-dark-surface-active);
  --wit-form-selected: color-mix(
    in srgb,
    var(--wit-accent-selected-dark) 58%,
    var(--wit-dark-bg)
  );

  --wit-card-bg: var(--wit-dark-surface-card);
  --wit-card-section: var(--wit-dark-surface-section);
  --wit-card-border: var(--wit-dark-border);

  --wit-dropdown-bg: var(--wit-dark-surface-dropdown);
  --wit-dropdown-border: var(--wit-dark-border);
  --wit-dropdown-hover: var(--wit-dark-surface-hover);

  --wit-shadow: none;
  --wit-modal-overlay: rgba(0, 0, 0, 0.55);
  --wit-chrome-surface: var(--wit-dark-bg);
  --wit-del: #c9665c;
}
```

Leave accent presets, named backgrounds, typeface presets, size bumps, and `.wit-app-header-save button.secondary` unchanged. That header rule is the Reload steel-blue override and still assigns `--pico-secondary-background: #3d5688` and `--pico-secondary-hover-background: #4a679c`.

- [ ] **Step 4: Add the chrome base**

Create `frontend/src/chrome.css`:

```css
*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--pico-background-color);
  color: var(--pico-color);
  font-family: var(--pico-font-family);
  font-weight: var(--pico-font-weight);
  line-height: var(--pico-line-height);
}

.container {
  width: 100%;
  margin-right: auto;
  margin-left: auto;
  padding-right: var(--pico-spacing);
  padding-left: var(--pico-spacing);
}

@media (min-width: 576px) {
  .container {
    max-width: 510px;
    padding-right: 0;
    padding-left: 0;
  }
}

@media (min-width: 768px) {
  .container {
    max-width: 700px;
  }
}

@media (min-width: 1024px) {
  .container {
    max-width: 950px;
  }
}

@media (min-width: 1280px) {
  .container {
    max-width: 1200px;
  }
}

@media (min-width: 1536px) {
  .container {
    max-width: 1450px;
  }
}

a {
  color: var(--pico-primary);
  text-underline-offset: 0.15em;
}

a:hover {
  color: var(--pico-primary-hover);
}

button,
[type='submit'],
[type='reset'],
[type='button'] {
  margin: 0;
  padding: 0.75rem 1rem;
  border: var(--pico-border-width) solid var(--pico-primary-background);
  border-radius: var(--pico-border-radius);
  background: var(--pico-primary-background);
  color: var(--pico-primary-inverse);
  font: inherit;
  font-weight: var(--pico-font-weight);
  line-height: var(--wit-line-height);
  text-align: center;
  cursor: pointer;
}

button:hover:not(:disabled),
[type='submit']:hover:not(:disabled),
[type='button']:hover:not(:disabled) {
  background: var(--pico-primary-hover-background);
  border-color: var(--pico-primary-hover-background);
}

button:disabled,
[type='submit']:disabled,
[type='button']:disabled {
  opacity: 0.45;
  cursor: default;
}

button.secondary,
[type='submit'].secondary,
[type='button'].secondary {
  background: var(--pico-secondary-background);
  border-color: var(--pico-secondary-border);
  color: var(--pico-secondary-inverse);
}

button.secondary:hover:not(:disabled),
[type='submit'].secondary:hover:not(:disabled),
[type='button'].secondary:hover:not(:disabled) {
  background: var(--pico-secondary-hover-background);
  border-color: var(--pico-secondary-hover-border);
}

input:not(
    [type='button'],
    [type='submit'],
    [type='reset'],
    [type='checkbox'],
    [type='radio'],
    [type='file'],
    [type='image'],
    [type='range'],
    [type='color']
  ),
select,
textarea {
  width: 100%;
  margin: 0;
  padding: 0.5rem 0.75rem;
  border: var(--pico-border-width) solid var(--pico-form-element-border-color);
  border-radius: var(--pico-border-radius);
  background: var(--pico-form-element-background-color);
  color: var(--pico-form-element-color);
  font: inherit;
  line-height: 1.35;
}

input[type='checkbox'] {
  width: 1rem;
  height: 1rem;
  accent-color: var(--pico-primary);
}

button:focus-visible,
[type='button']:focus-visible,
[type='submit']:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible,
a:focus-visible,
summary:focus-visible {
  outline: var(--wit-outline-width) solid var(--pico-primary-focus);
  outline-offset: 2px;
}

/* Pico's article rule. Class `contrast` on these articles adds nothing in Pico. */
article {
  margin-bottom: var(--pico-spacing);
  padding: var(--pico-spacing);
  border-radius: var(--pico-border-radius);
  background: var(--pico-card-background-color);
  color: var(--pico-color);
}

dialog {
  margin: 0;
  border: 0;
  padding: 0;
  background: transparent;
  color: inherit;
  max-width: none;
  max-height: none;
}
```

Do not add rules for `.bn-editor`, `.bn-root`, or Mantine classes.

- [ ] **Step 5: Remove the Pico import**

Replace `frontend/src/main.tsx` with:

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './tokens.css'
import './chrome.css'
import '@blocknote/mantine/style.css'
import './index.css'
import { WitPinsProvider } from './context/WitPinsContext'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WitPinsProvider>
      <App />
    </WitPinsProvider>
  </StrictMode>,
)
```

Leave `@picocss/pico` in `frontend/package.json` until Task 5.

- [ ] **Step 6: Run the tests and the build**

Run: `node --experimental-strip-types --test frontend/test/tokens.test.ts`

Expected: PASS, 5 tests.

Run: `npm --prefix frontend run build`

Expected: exit 0.

- [ ] **Step 7: Hand off the commit**

```bash
git add frontend/src/index.css frontend/src/chrome.css frontend/src/main.tsx frontend/test/tokens.test.ts
git commit -m "Replace Pico's stylesheet with wit theme tokens and a chrome base."
```

---

### Task 4: Style guide

**Files:**
- Create: `docs/style-guide.md`
- Modify: `README.md` (the More docs list)

**Interfaces:**
- Consumes: the file names and token roles from Tasks 1–3. Accents are Default, Pine, Mint, Cyan, Violet, Scarlet, and Amber. Landscapes are Forest, Steppe, Mountain, Ocean, Dune, and Wasteland. Type presets are literary, document, and blog. Size bumps are none, x1.15, x1.3, and x1.5, and they change `--wit-editor-body-font-size` only.
- Produces: `docs/style-guide.md`, linked from the README.

- [ ] **Step 1: Write the guide**

Create `docs/style-guide.md`:

```markdown
# Engine style

This guide is the source for the engine chrome. Page measure, opener, and scene break stay in the inherited style sheet. Control-specific behavior stays in the chrome specs.

## Files

- `frontend/src/tokens.css` — default palette, type metrics, and the alias block. Each `--pico-*` name points at one wit token.
- `frontend/src/index.css` — typeface, size, light, dark, accent, and named-background selectors, plus component rules. Theme selectors assign `--wit-*` names.
- `frontend/src/chrome.css` — element baseline for buttons, links, fields, articles, containers, focus, and a transparent `dialog`.
- `frontend/src/lib/witAppearance.ts` — settings. It sets `data-accent`, `data-typeface`, `data-size-bump`, `data-bg-theme`, and `data-hide-ui` on `<html>`.

Mantine styles BlockNote only. It is not a source of chrome color.

## Color

Paper is warm (`--wit-paper` `#f7f4eb`, ink `#252219`). Dark is matte charcoal (`--wit-dark-bg` `#1c1c1c`), not pure black.

Accents: Default, Pine, Mint, Cyan, Violet, Scarlet, Amber. Default is the absence of `data-accent`. A named accent sets `data-accent`.

Landscapes: Forest, Steppe, Mountain, Ocean, Dune, Wasteland. Each sets `data-bg-theme` and forces the dark scheme. System is the absence of `data-bg-theme` and follows the OS.

## Type

The editor face and the sidebar face are different. Presets are literary, document, and blog, via `data-typeface`. The unset preset is Atkinson Hyperlegible for the editor and IBM Plex Sans for the sidebar.

Size bump (`none`, `x1.15`, `x1.3`, `x1.5`) changes the editor body only. Chrome keeps its rem steps.

Code is JetBrains Mono (`--wit-font-code`).

## Chrome

- Radius is `2px` (`--wit-radius`).
- A disabled button stays at opacity `0.45`.
- Reload's fill and border are `#3d5688` on every background. Enabled hover is `#4a679c`. The label is `--wit-paper`.
- Save stays outlined on System. On a named background its fill is the dark accent.
- Focus rings on the existing chrome controls stay as those controls define them.

See [the chrome bar](superpowers/specs/2026-11-15-chrome-bar-design.md), [the chrome layout](superpowers/specs/2026-11-15-chrome-layout-design.md), and [the path and button fills](superpowers/specs/2026-11-15-chrome-path-and-button-fills-design.md).

## A new color

Add a `--wit-*` token. Put the default on `:root` in `tokens.css`. Put theme-specific values on the light or dark selector in `index.css`. If a component still reads a `--pico-*` name, add one alias in `tokens.css`: `--pico-…: var(--wit-…)`. A component rule does not introduce a raw color of its own. Reload's steel blue is the exception already named in the path spec, and it stays on that rule.
```

- [ ] **Step 2: Link it from the README**

In `README.md`, under `## More docs`, add this bullet after the Working on the engine bullet:

```markdown
- **Style guide** — [docs/style-guide.md](docs/style-guide.md) is the source for engine color, type, and chrome.
```

- [ ] **Step 3: Hand off the commit**

```bash
git add docs/style-guide.md README.md
git commit -m "Document the engine style guide."
```

---

### Task 5: Check the running app, then drop the package

**Files:**
- Modify: `frontend/package.json` and `frontend/package-lock.json` only after the browser pass

**Interfaces:**
- Consumes: the chrome from Task 3 and the guide from Task 4
- Produces: `@picocss/pico` gone from `frontend/package.json` when the pass matches. If it does not match, Pico's import returns and the package stays.

- [ ] **Step 1: Build and test**

Run: `npm --prefix frontend run build`

Expected: exit 0.

Run: `make test`

Expected: exit 0. The node line includes `tokens.test.ts`, `pageStyle.test.ts`, and `openerSidecar.test.ts`.

- [ ] **Step 2: Check the running app**

With `make dev` running, open `http://localhost:5173`.

- Header, sidebar, settings, and search still have their padding, borders, type, and focus rings.
- System, OS light and OS dark: Reload's fill and border are `#3d5688` and its label is `#f7f4eb`. Save stays outlined. Hovering Save does not fill it.
- A named background, Default accent: Reload is unchanged. Save's fill is `#3f4a5c`, its label is white, and an enabled hover fill is `#4b576b`.
- The same named background, Pine: Save's fill is `#1f6a44` and an enabled hover fill is `#287a52`.
- The delete dialog and the pin preview open. The page stays visible behind the pin preview. The dialog element itself is transparent.
- The editor in light, in dark, with one accent, and with one landscape still wears the Mantine stylesheet. Block handles and the formatting toolbar still appear.
- Error and duplicate-id articles, when shown, keep the card surface and the centered container width. The header stays full width (`max-width: none` on `.wit-app-header`).
- A disabled Save or Reload stays at opacity `0.45`.

A missing padding, border, color, or focus ring is fixed by a rule in `chrome.css`. A wrong theme color is fixed on the wit token or the alias.

If the chrome cannot be matched, put `@picocss/pico/css/pico.min.css` back as the first import in `main.tsx`, delete `frontend/src/chrome.css`, and keep `tokens.css`, the theme-selector edits, and `docs/style-guide.md`. Stop before Step 3.

- [ ] **Step 3: Remove the package**

Run: `npm uninstall @picocss/pico --prefix frontend`

Expected: `frontend/package.json` has no `@picocss/pico` entry. `npm --prefix frontend run build` exits 0.

- [ ] **Step 4: Hand off the commit**

```bash
git add frontend/package.json frontend/package-lock.json
git commit -m "Remove Pico now that the chrome base covers the app."
```
