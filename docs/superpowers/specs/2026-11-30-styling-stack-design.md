# Styling stack

This branch decides the engine's styling architecture and tries it. React 19, Vite 8, TypeScript, FastAPI, BlockNote, Mantine, Arborist, Fuse, and react-icons stay. Pico's stylesheet leaves the app chrome. A wit token file and `docs/style-guide.md` become the source for color, type, and chrome surfaces. Mantine stays on BlockNote.

Backend language, replacing the editor, splitting `App.tsx`, rewriting `index.css` component rules, and new features are out of this branch.

## Tokens

`frontend/src/tokens.css` holds two things.

The default palette, moved out of the `:root` block in `frontend/src/index.css`:

- the font tokens (`--wit-font-editor`, `--wit-font-sidebar`, `--wit-font-code`, `--wit-font-mono`) and `--wit-editor-body-font-size`
- the paper tokens, the default dark tokens, and the default accent pairs
- the rail and frame metrics (`--wit-sidebar-rail-inner`, `--wit-sidebar-rail-width`, `--wit-sidebar-rail-gap`, `--wit-editor-frame`)
- `--wit-radius` (`2px`) and `--wit-line-height` (`1.65`), which replace the raw `--pico-border-radius` and `--pico-line-height` values

One alias block. Each `--pico-*` name the app reads is set once, as a pointer to a wit token.

Theme selectors stay in `index.css`: typeface, size bump, light, dark, `prefers-color-scheme`, accent, and named background. They assign `--wit-*` values. A raw color that today sits on a `--pico-*` name moves onto a wit name in that same selector. That includes secondary, contrast, the heading steps, mark, code ink, form active, card surfaces, dropdown hover, modal overlay, and delete.

`index.css` component rules stay there and may still read `var(--pico-*)`. A component color that an existing chrome spec names as a literal, including Reload's `#3d5688` and `#4a679c`, stays on that rule.

`witAppearance.ts` keeps setting `data-accent`, `data-typeface`, `data-size-bump`, `data-bg-theme`, and `data-hide-ui` on `<html>`. System is the absence of `data-bg-theme`. A named background forces the dark scheme. The theme selectors change wit tokens, and the alias list makes every Pico name follow.

Import order in `frontend/src/main.tsx`:

1. `tokens.css`
2. `chrome.css`
3. `@blocknote/mantine/style.css`
4. `index.css`

`index.css` stays last, so its component rules still win over Mantine and the chrome base. `@picocss/pico/css/pico.min.css` is removed.

## Chrome base

`frontend/src/chrome.css` replaces the element and class rules Pico still supplies:

- `box-sizing: border-box` and the body margin
- unclassed `button`
- `button.secondary`
- `.container`
- `article.contrast`. The header and both main articles use `container`. Those articles and the editor article use `contrast`. Cancel and close use `secondary`
- `a`
- `input`, `select`, and `textarea`
- `:focus-visible`

`dialog` stays transparent. Pico paints `dialog` as a full-viewport flex overlay with a solid tint, and that paint hides the editor behind the pin preview. The pin-preview card keeps its own class.

A rule is added when the running app loses padding, border, color, or focus. Selectors under `.bn-editor`, `.bn-root`, and Mantine portals stay out of this file. Component rules already in `index.css` stay there and win on specificity. Disabled buttons stay at opacity `0.45`. Radius stays the `2px` token (`--pico-border-radius`, aliased from the wit radius).

## Style guide

`docs/style-guide.md` is the living source for engine UI work. The README links it from More docs, beside Working on the engine.

Sections:

- the files that own the look: `tokens.css`, `chrome.css`, `index.css`, and `frontend/src/lib/witAppearance.ts`
- color: paper, matte dark, the accents Default, Pine, Mint, Cyan, Violet, Scarlet, and Amber, the landscapes Forest, Steppe, Mountain, Ocean, Dune, and Wasteland, and System as the OS scheme
- type: the editor face, the sidebar face, the presets literary, document, and blog, size bump on the editor body only, and JetBrains Mono for code
- chrome principles already in force: `2px` radius, disabled opacity `0.45`, Reload's fixed steel blue, and Save's accent fill on a named background, with links to the chrome specs
- the rule for a new color: add a wit token, then an alias if a component still reads a Pico name

Control-specific behavior stays in the chrome specs. This spec points at the guide.

## Check

- `npm --prefix frontend run build`
- `make test` (backend pytest, `pageStyle.test.ts`, and `openerSidecar.test.ts`)
- in the running app: the header, the sidebar, settings, search, Save and Reload on System and on a named background, the delete dialog, and the pin preview with the page still visible behind it
- the editor in light, in dark, with one accent, and with one landscape, still wearing the Mantine stylesheet

A missing padding, border, color, or focus ring becomes a `chrome.css` rule. A wrong theme color is fixed on the wit token or the alias.

The `@picocss/pico` package leaves `frontend/package.json` after that pass.

If the chrome cannot be matched, put the Pico import back ahead of `tokens.css`, remove `chrome.css`, and keep `tokens.css`, the theme-selector edits, and the style guide. The package stays in that case.
